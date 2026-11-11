/**
 * Production Rive Button Generator (`generate_buttons.mjs`)
 *
 * Builds all Roadmap stepping-stone & Boss Battle buttons from ZERO in pure
 * vector Rive v7 format (`.riv`) based on the reference artwork in
 * `apps/jahat_app/assets/world/buttons/`, with true 3D cylinder cap-depression
 * mechanics, multi-layer radial auras, twinkling sparkles, and locked rattle physics.
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRiv } from "./riv_compiler.mjs";

const DEG = Math.PI / 180;

function circleToD(cx, cy, r) {
  return ellipseToD(cx, cy, r, r);
}

function ellipseToD(cx, cy, rx, ry, rotDeg = 0) {
  const k = 0.5522847498;
  const ox = rx * k;
  const oy = ry * k;
  const pts = [
    [cx + rx, cy, cx + rx, cy - oy, cx + rx, cy + oy],
    [cx, cy + ry, cx + ox, cy + ry, cx - ox, cy + ry],
    [cx - rx, cy, cx - rx, cy + oy, cx - rx, cy - oy],
    [cx, cy - ry, cx - ox, cy - ry, cx + ox, cy - ry],
  ];
  if (rotDeg !== 0) {
    const rad = rotDeg * DEG;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rot = (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      return [
        +(cx + dx * cos - dy * sin).toFixed(3),
        +(cy + dx * sin + dy * cos).toFixed(3),
      ];
    };
    for (const p of pts) {
      [p[0], p[1]] = rot(p[0], p[1]);
      [p[2], p[3]] = rot(p[2], p[3]);
      [p[4], p[5]] = rot(p[4], p[5]);
    }
  }
  return [
    `M ${pts[0][0]} ${pts[0][1]}`,
    `C ${pts[0][4]} ${pts[0][5]} ${pts[1][2]} ${pts[1][3]} ${pts[1][0]} ${pts[1][1]}`,
    `C ${pts[1][4]} ${pts[1][5]} ${pts[2][2]} ${pts[2][3]} ${pts[2][0]} ${pts[2][1]}`,
    `C ${pts[2][4]} ${pts[2][5]} ${pts[3][2]} ${pts[3][3]} ${pts[3][0]} ${pts[3][1]}`,
    `C ${pts[3][4]} ${pts[3][5]} ${pts[0][2]} ${pts[0][3]} ${pts[0][0]} ${pts[0][1]} Z`,
  ].join(" ");
}

function roundedRectToD(x, y, w, h, r) {
  const rx = Math.min(r, w / 2, h / 2);
  const k = 0.5522847498 * rx;
  return [
    `M ${x + rx} ${y}`,
    `L ${x + w - rx} ${y}`,
    `C ${x + w - rx + k} ${y} ${x + w} ${y + rx - k} ${x + w} ${y + rx}`,
    `L ${x + w} ${y + h - rx}`,
    `C ${x + w} ${y + h - rx + k} ${x + w - rx + k} ${y + h} ${x + w - rx} ${y + h}`,
    `L ${x + rx} ${y + h}`,
    `C ${x + rx - k} ${y + h} ${x} ${y + h - rx + k} ${x} ${y + h - rx}`,
    `L ${x} ${y + rx}`,
    `C ${x} ${y + rx - k} ${x + rx - k} ${y} ${x + rx} ${y} Z`,
  ].join(" ");
}

function starPolygonPoints(rOuter, rInner) {
  return [
    { x: 0, y: -rOuter },
    { x: rInner, y: -rInner },
    { x: rOuter, y: 0 },
    { x: rInner, y: rInner },
    { x: 0, y: rOuter },
    { x: -rInner, y: rInner },
    { x: -rOuter, y: 0 },
    { x: -rInner, y: -rInner },
  ];
}

// ============================================================
// 1. SHARED STATE MACHINE & 3D TACTILE ANIMATION BUILDERS
// ============================================================

function createStateMachine(name, hitTargetId = "hit_target") {
  return {
    name,
    inputs: [
      { name: "isPressed", type: "bool", initial: false },
      { name: "isHovered", type: "bool", initial: false },
      { name: "isCurrent", type: "bool", initial: false },
    ],
    layers: [
      {
        name: "Motion",
        states: [
          { name: "Idle", animation: "idle" },
          { name: "Hover", animation: "hover" },
          { name: "Press", animation: "press" },
          { name: "Release", animation: "release" },
        ],
        transitions: [
          { from: "entry", to: "Idle" },
          { from: "Idle", to: "Hover", durationMs: 120, condition: { input: "isHovered", value: true } },
          { from: "Hover", to: "Idle", durationMs: 140, condition: { input: "isHovered", value: false } },
          { from: "Idle", to: "Press", durationMs: 60, condition: { input: "isPressed", value: true } },
          { from: "Hover", to: "Press", durationMs: 60, condition: { input: "isPressed", value: true } },
          { from: "Press", to: "Release", durationMs: 80, condition: { input: "isPressed", value: false } },
          { from: "Release", to: "Idle", durationMs: 120, exitTimeMs: 333 },
        ],
      },
    ],
    listeners: [
      {
        target: hitTargetId,
        type: "enter",
        actions: [{ input: "isHovered", value: true }],
      },
      {
        target: hitTargetId,
        type: "down",
        actions: [{ input: "isPressed", value: true }],
      },
      {
        target: hitTargetId,
        type: "up",
        actions: [{ input: "isPressed", value: false }],
      },
      {
        target: hitTargetId,
        type: "exit",
        actions: [
          { input: "isPressed", value: false },
          { input: "isHovered", value: false },
        ],
      },
    ],
  };
}

/**
 * True 3D Cylinder Tactile Motion:
 * - In `idle`: gentle breathing hover (`button_group` floats -3px, `top_cap_group` breathes).
 * - In `press`: `top_cap_group` physically depresses (`y: +11px`) into `cylinder_base_group`
 *   while `button_group` squashes (`scaleX: 1.05, scaleY: 0.94`)!
 * - In `release`: spring overshoot rebound (`ease-out-back`)!
 */
function create3DCylinderAnimations({ capPressY = 11, bodyPressY = 4, duration = 120, extraIdleTracks = [] }) {
  const half = Math.floor(duration / 2);
  return [
    {
      name: "idle",
      fps: 60,
      duration,
      loop: "loop",
      tracks: [
        {
          target: "button_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: half, value: -3.5, easing: "ease-in-out" },
            { frame: duration, value: 0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 1.02, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 1.02, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: half, value: -1.5, easing: "ease-in-out" },
            { frame: duration, value: 0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 0.94, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.78 },
            { frame: half, value: 0.58, easing: "ease-in-out" },
            { frame: duration, value: 0.78, easing: "ease-in-out" },
          ],
        },
        ...extraIdleTracks,
      ],
    },
    {
      name: "hover",
      fps: 60,
      duration: 10,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 10, value: -4, easing: "ease-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.03, easing: "ease-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.03, easing: "ease-out" },
          ],
        },
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 10, value: -2, easing: "ease-out" },
          ],
        },
      ],
    },
    {
      name: "press",
      fps: 60,
      duration: 6,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 6, value: bodyPressY, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 1.05, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 0.94, easing: "ease-in" },
          ],
        },
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 6, value: capPressY, easing: "ease-in" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 1.06, easing: "ease-in" },
          ],
        },
        {
          target: "shadow_group",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.78 },
            { frame: 6, value: 0.95, easing: "ease-in" },
          ],
        },
      ],
    },
    {
      name: "release",
      fps: 60,
      duration: 20,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "y",
          keyframes: [
            { frame: 0, value: bodyPressY },
            { frame: 13, value: -3, easing: "ease-out-back" },
            { frame: 20, value: 0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.05 },
            { frame: 13, value: 0.97, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.94 },
            { frame: 13, value: 1.04, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: capPressY },
            { frame: 13, value: -3.5, easing: "ease-out-back" },
            { frame: 20, value: 0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.06 },
            { frame: 13, value: 0.95, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
      ],
    },
  ];
}

// ============================================================
// 2. REUSABLE 3D ISOMETRIC CYLINDER BUILDER
// ============================================================
function build3DCylinderButton({
  artboardName,
  stateMachineName,
  palette,
  iconShapes,
  extraIdleTracks = [],
}) {
  // palette: { shadow, baseDark, baseMid, baseLight, facet1, facet2, rimGlow, capOuter1, capOuter2, capInner1, capInner2, lipHighlight }
  const groups = [
    { id: "root_group", x: 128, y: 128 },
    { id: "shadow_group", parent: "root_group", x: 0, y: 74, opacity: 0.78 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
    { id: "cylinder_base_group", parent: "button_group", x: 0, y: 0 },
    { id: "top_cap_group", parent: "button_group", x: 0, y: 0 },
    { id: "icon_group", parent: "top_cap_group", x: 0, y: -14 },
  ];

  // Clip path for the 3D cylinder side wall so vertical facet bands stay inside the cylinder silhouette
  const cylinderWallD =
    "M -96 -14 L 96 -14 L 96 14 C 96 62 53 96 0 96 C -53 96 -96 62 -96 14 Z";

  const shapes = [
    // 1. Ground Shadow
    {
      id: "ground_shadow",
      parent: "shadow_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 198,
      height: 56,
      fill: { color: palette.shadow, opacity: 0.36 },
    },

    // 2. Cylinder Base Wall + Clip Mask
    {
      id: "clip_cylinder_wall",
      parent: "cylinder_base_group",
      type: "path",
      d: cylinderWallD,
      fill: { color: palette.baseDark },
    },
    {
      id: "cylinder_wall_main",
      parent: "cylinder_base_group",
      type: "path",
      d: cylinderWallD,
      clipBy: "clip_cylinder_wall",
      fill: {
        gradient: {
          type: "linear",
          start: { x: -96, y: 0 },
          end: { x: 96, y: 0 },
          stops: [
            { color: palette.baseDark, position: 0 },
            { color: palette.baseMid, position: 0.28 },
            { color: palette.baseLight, position: 0.5 },
            { color: palette.baseMid, position: 0.72 },
            { color: palette.baseDark, position: 1 },
          ],
        },
      },
    },
    // Vertical 3D facet bands (matching reference play.png & checked.png)
    {
      id: "cylinder_facet_l",
      parent: "cylinder_base_group",
      type: "path",
      d: "M -68 -14 L -38 -14 L -30 96 L -58 96 Z",
      clipBy: "clip_cylinder_wall",
      opacity: 0.35,
      fill: { color: palette.facet1 },
    },
    {
      id: "cylinder_facet_c",
      parent: "cylinder_base_group",
      type: "path",
      d: "M -18 -14 L 18 -14 L 14 96 L -14 96 Z",
      clipBy: "clip_cylinder_wall",
      opacity: 0.3,
      fill: { color: palette.facet2 },
    },
    {
      id: "cylinder_facet_r",
      parent: "cylinder_base_group",
      type: "path",
      d: "M 38 -14 L 68 -14 L 58 96 L 30 96 Z",
      clipBy: "clip_cylinder_wall",
      opacity: 0.35,
      fill: { color: palette.facet1 },
    },
    // Lower cylinder bevel shadow
    {
      id: "cylinder_bottom_bevel",
      parent: "cylinder_base_group",
      type: "path",
      d: "M -96 14 C -96 62 -53 96 0 96 C 53 96 96 62 96 14 C 96 54 53 84 0 84 C -53 84 -96 54 -96 14 Z",
      clipBy: "clip_cylinder_wall",
      opacity: 0.45,
      fill: { color: "#000000" },
    },

    // 3. Depressible 3D Top Cap
    // 3a. Outer beveled cap rim
    {
      id: "cap_outer_rim",
      parent: "top_cap_group",
      type: "ellipse",
      x: 0,
      y: -14,
      width: 192,
      height: 162,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -95 },
          end: { x: 0, y: 67 },
          stops: [
            { color: palette.capOuter1, position: 0 },
            { color: palette.capOuter2, position: 0.7 },
            { color: palette.rimGlow, position: 1 },
          ],
        },
      },
    },
    // 3b. Inner main glossy cap surface
    {
      id: "cap_inner_surface",
      parent: "top_cap_group",
      type: "ellipse",
      x: 0,
      y: -17,
      width: 180,
      height: 150,
      fill: {
        gradient: {
          type: "radial",
          start: { x: 0, y: -32 },
          end: { x: 92, y: 58 },
          stops: [
            { color: palette.capInner1, position: 0 },
            { color: palette.capInner2, position: 1 },
          ],
        },
      },
    },
    // 3c. Top glass crescent specular reflection
    {
      id: "cap_top_gloss",
      parent: "top_cap_group",
      type: "path",
      d: "M -58 -68 C -28 -88 28 -88 58 -68 C 66 -62 62 -52 50 -55 C 22 -64 -22 -64 -50 -55 C -62 -52 -66 -62 -58 -68 Z",
      opacity: 0.24,
      fill: { color: "#ffffff" },
    },
    // 3d. Front lower neon lip highlight crescent
    {
      id: "cap_bottom_lip_glow",
      parent: "top_cap_group",
      type: "path",
      d: "M -78 24 C -44 62 44 62 78 24 C 82 20 84 24 80 30 C 44 70 -44 70 -80 30 C -84 24 -82 20 -78 24 Z",
      opacity: 0.85,
      fill: { color: palette.lipHighlight },
    },

    // 4. Center Icon Shapes (in icon_group)
    ...iconShapes,

    // 5. Interactive Hit Target
    {
      id: "hit_target",
      parent: "button_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 210,
      height: 210,
      fill: { color: "0x00000001" },
    },
  ];

  return {
    artboard: { name: artboardName, width: 256, height: 256 },
    groups,
    shapes,
    animations: create3DCylinderAnimations({ extraIdleTracks }),
    stateMachine: createStateMachine(stateMachineName),
  };
}

// ============================================================
// 3. SCENE SPECIFICATIONS FOR ALL ROADMAP BUTTONS
// ============================================================

// 3.1 PLAY BUTTON (`play.riv` — Video / Standard Active Lesson)
const playSpec = build3DCylinderButton({
  artboardName: "PlayButton",
  stateMachineName: "PlayButtonStateMachine",
  palette: {
    shadow: "#0c1e3e",
    baseDark: "#003996",
    baseMid: "#0052d4",
    baseLight: "#0a66ff",
    facet1: "#0047b3",
    facet2: "#1a75ff",
    rimGlow: "#38bdf8",
    capOuter1: "#0066ff",
    capOuter2: "#0052d4",
    capInner1: "#1e88ff",
    capInner2: "#0062e6",
    lipHighlight: "#5ce1e6",
  },
  iconShapes: [
    // 3D Extruded Play Triangle Shadow
    {
      id: "play_icon_shadow",
      parent: "icon_group",
      type: "path",
      d: "M -14 -24 C -14 -31 -6 -35 0 -31 L 34 -9 C 40 -5 40 3 34 7 L 0 29 C -6 33 -14 29 -14 22 Z",
       fill: { color: "#003d99" },
    },
    // Crisp White Rounded Play Triangle
    {
      id: "play_icon_main",
      parent: "icon_group",
      type: "path",
      d: "M -14 -29 C -14 -36 -6 -40 0 -36 L 34 -14 C 40 -10 40 -2 34 2 L 0 24 C -6 28 -14 24 -14 17 Z",
      fill: { color: "#ffffff" },
    },
  ],
});

// 3.2 CHECKED BUTTON (`checked.riv` — Completed Lesson Node)
const checkedSpec = build3DCylinderButton({
  artboardName: "CheckedButton",
  stateMachineName: "CheckedButtonStateMachine",
  palette: {
    shadow: "#062e22",
    baseDark: "#046c4e",
    baseMid: "#059669",
    baseLight: "#10b981",
    facet1: "#047857",
    facet2: "#34d399",
    rimGlow: "#4ade80",
    capOuter1: "#10b981",
    capOuter2: "#059669",
    capInner1: "#18c98e",
    capInner2: "#059e6f",
    lipHighlight: "#6ee7b7",
  },
  iconShapes: [
    // 3D Extruded Checkmark Shadow
    {
      id: "check_icon_shadow",
      parent: "icon_group",
      type: "path",
      d: "M -32 0 L -8 24 L 36 -20",
      stroke: { color: "#046c4e", width: 22, cap: "round", join: "round" },
    },
    // Crisp White 3D Checkmark
    {
      id: "check_icon_main",
      parent: "icon_group",
      type: "path",
      d: "M -32 -5 L -8 19 L 36 -25",
      stroke: { color: "#ffffff", width: 22, cap: "round", join: "round" },
    },
  ],
});

// 3.3 LOCKED BUTTON (`locked.riv` — Carved Stone Cylinder with 3D Padlock)
const lockedGroups = [
  { id: "root_group", x: 128, y: 128 },
  { id: "shadow_group", parent: "root_group", x: 0, y: 74, opacity: 0.78 },
  { id: "button_group", parent: "root_group", x: 0, y: 0 },
  { id: "cylinder_base_group", parent: "button_group", x: 0, y: 0 },
  { id: "top_cap_group", parent: "button_group", x: 0, y: 0 },
  { id: "padlock_group", parent: "top_cap_group", x: 0, y: -14 },
];

const lockedCylinderWallD =
  "M -96 -14 L 96 -14 L 96 14 C 96 62 53 96 0 96 C -53 96 -96 62 -96 14 Z";

const lockedShapes = [
  {
    id: "ground_shadow",
    parent: "shadow_group",
    type: "ellipse",
    x: 0,
    y: 0,
    width: 198,
    height: 56,
    fill: { color: "#0f172a", opacity: 0.35 },
  },
  {
    id: "clip_stone_wall",
    parent: "cylinder_base_group",
    type: "path",
    d: lockedCylinderWallD,
    fill: { color: "#475569" },
  },
  {
    id: "stone_wall_main",
    parent: "cylinder_base_group",
    type: "path",
    d: lockedCylinderWallD,
    clipBy: "clip_stone_wall",
    fill: {
      gradient: {
        type: "linear",
        start: { x: -96, y: 0 },
        end: { x: 96, y: 0 },
        stops: [
          { color: "#475569", position: 0 },
          { color: "#64748b", position: 0.35 },
          { color: "#475569", position: 0.7 },
          { color: "#334155", position: 1 },
        ],
      },
    },
  },
  // Stone chiseled facets
  {
    id: "stone_facet_1",
    parent: "cylinder_base_group",
    type: "path",
    d: "M -65 -14 L -25 -14 L -18 96 L -58 96 Z",
    clipBy: "clip_stone_wall",
    opacity: 0.3,
    fill: { color: "#334155" },
  },
  {
    id: "stone_facet_2",
    parent: "cylinder_base_group",
    type: "path",
    d: "M 20 -14 L 62 -14 L 54 96 L 14 96 Z",
    clipBy: "clip_stone_wall",
    opacity: 0.35,
    fill: { color: "#1e293b" },
  },
  // Chiseled Stone Top Cap
  {
    id: "stone_cap_bevel",
    parent: "top_cap_group",
    type: "ellipse",
    x: 0,
    y: -14,
    width: 192,
    height: 162,
    fill: {
      gradient: {
        type: "linear",
        start: { x: 0, y: -95 },
        end: { x: 0, y: 67 },
        stops: [
          { color: "#94a3b8", position: 0 },
          { color: "#64748b", position: 1 },
        ],
      },
    },
  },
  {
    id: "stone_cap_face",
    parent: "top_cap_group",
    type: "ellipse",
    x: 0,
    y: -17,
    width: 176,
    height: 146,
    fill: {
      gradient: {
        type: "radial",
        start: { x: -16, y: -34 },
        end: { x: 92, y: 56 },
        stops: [
          { color: "#9fb0c0", position: 0 },
          { color: "#7c8f9e", position: 1 },
        ],
      },
    },
  },
  // 3D Sculpted Metallic Padlock
  {
    id: "padlock_drop_shadow",
    parent: "padlock_group",
    type: "path",
    d: roundedRectToD(-42, -10, 84, 58, 14),
    opacity: 0.35,
    fill: { color: "#334155" },
  },
  {
    id: "padlock_shackle_shadow",
    parent: "padlock_group",
    type: "path",
    d: "M -24 -12 L -24 -30 C -24 -54 24 -54 24 -30 L 24 -12",
    stroke: { color: "#64748b", width: 16, cap: "round" },
  },
  {
    id: "padlock_shackle_main",
    parent: "padlock_group",
    type: "path",
    d: "M -24 -14 L -24 -32 C -24 -56 24 -56 24 -32 L 24 -14",
    stroke: { color: "#cbd5e1", width: 13, cap: "round" },
  },
  {
    id: "padlock_shackle_shine",
    parent: "padlock_group",
    type: "path",
    d: "M -21 -20 L -21 -32 C -21 -51 21 -51 21 -32 L 21 -20",
    stroke: { color: "#f1f5f9", width: 4, cap: "round" },
  },
  {
    id: "padlock_body_bevel",
    parent: "padlock_group",
    type: "path",
    d: roundedRectToD(-42, -16, 84, 58, 13),
    fill: { color: "#64748b" },
  },
  {
    id: "padlock_body_face",
    parent: "padlock_group",
    type: "path",
    d: roundedRectToD(-42, -20, 84, 55, 13),
    fill: {
      gradient: {
        type: "linear",
        start: { x: 0, y: -20 },
        end: { x: 0, y: 35 },
        stops: [
          { color: "#e2e8f0", position: 0 },
          { color: "#cbd5e1", position: 0.5 },
          { color: "#94a3b8", position: 1 },
        ],
      },
    },
  },
  // Keyhole
  {
    id: "padlock_keyhole_rim",
    parent: "padlock_group",
    type: "path",
    d: `${circleToD(0, 1, 10)} M -5 6 L 5 6 L 9 23 L -9 23 Z`,
    fill: { color: "#f8fafc" },
  },
  {
    id: "padlock_keyhole_core",
    parent: "padlock_group",
    type: "path",
    d: `${circleToD(0, 0, 9)} M -4 5 L 4 5 L 8 21 L -8 21 Z`,
    fill: { color: "#475569" },
  },
  {
    id: "hit_target",
    parent: "button_group",
    type: "ellipse",
    x: 0,
    y: 0,
    width: 210,
    height: 210,
    fill: { color: "0x00000001" },
  },
];

const lockedSpec = {
  artboard: { name: "LockedButton", width: 256, height: 256 },
  groups: lockedGroups,
  shapes: lockedShapes,
  animations: [
    ...create3DCylinderAnimations({
      capPressY: 4,
      bodyPressY: 2,
      duration: 120,
    }).slice(0, 2), // idle & hover
    // Custom locked press rattle + depression
    {
      name: "press",
      fps: 60,
      duration: 8,
      loop: "oneShot",
      tracks: [
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 8, value: 4, easing: "ease-in" },
          ],
        },
        {
          target: "padlock_group",
          property: "rotation",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 3, value: -6 * DEG, easing: "ease-out" },
            { frame: 6, value: 6 * DEG, easing: "ease-in-out" },
            { frame: 8, value: -3 * DEG, easing: "ease-in" },
          ],
        },
      ],
    },
    {
      name: "release",
      fps: 60,
      duration: 18,
      loop: "oneShot",
      tracks: [
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 4 },
            { frame: 10, value: -1, easing: "ease-out-back" },
            { frame: 18, value: 0, easing: "ease-in-out" },
          ],
        },
        {
          target: "padlock_group",
          property: "rotation",
          keyframes: [
            { frame: 0, value: -3 * DEG },
            { frame: 8, value: 3 * DEG, easing: "ease-out" },
            { frame: 18, value: 0, easing: "ease-in-out" },
          ],
        },
      ],
    },
  ],
  stateMachine: createStateMachine("LockedButtonStateMachine"),
};

// ============================================================
// 3.4 BOSS BATTLE ACTIVE BUTTON (`boss-batle.riv` — Winged Sword, Crown & Amethyst Gem)
// ============================================================
const bossBattleGroups = [
  { id: "root_group", x: 128, y: 128 },
  { id: "aura_group", parent: "root_group", x: 0, y: 4 },
  { id: "button_group", parent: "root_group", x: 0, y: 4 },
  { id: "wings_group", parent: "button_group", x: 0, y: 6 },
  { id: "sword_group", parent: "button_group", x: 0, y: 6 },
  { id: "crown_group", parent: "button_group", x: 0, y: -76 },
  { id: "sparkle_group", parent: "root_group", x: 0, y: 0 },
];

const bossBattleShapes = [
  // 1. Radiant Pink / Amethyst Outer Aura
  {
    id: "aura_glow_soft",
    parent: "aura_group",
    type: "ellipse",
    x: 0,
    y: 0,
    width: 244,
    height: 244,
    opacity: 0.45,
    fill: {
      gradient: {
        type: "radial",
        start: { x: 0, y: 0 },
        end: { x: 122, y: 122 },
        stops: [
          { color: "#f0abfc", opacity: 0.85, position: 0 },
          { color: "#c084fc", opacity: 0.45, position: 0.6 },
          { color: "#7c3aed", opacity: 0.0, position: 1 },
        ],
      },
    },
  },
  {
    id: "aura_glow_core",
    parent: "aura_group",
    type: "ellipse",
    x: 0,
    y: 0,
    width: 208,
    height: 208,
    opacity: 0.55,
    fill: {
      gradient: {
        type: "radial",
        start: { x: 0, y: 0 },
        end: { x: 104, y: 104 },
        stops: [
          { color: "#ffffff", opacity: 0.75, position: 0 },
          { color: "#e879f9", opacity: 0.5, position: 0.55 },
          { color: "#9333ea", opacity: 0.0, position: 1 },
        ],
      },
    },
  },

  // 2. Side Golden Filigree Scroll Ornaments
  {
    id: "filigree_left",
    parent: "button_group",
    type: "path",
    d: "M -84 -24 C -96 -20 -98 -6 -90 0 L -102 8 L -90 16 C -98 22 -96 36 -84 40 L -76 20 L -76 -4 Z",
    fill: {
      gradient: {
        type: "linear",
        start: { x: -102, y: -24 },
        end: { x: -76, y: 40 },
        stops: [
          { color: "#fde047", position: 0 },
          { color: "#f59e0b", position: 0.5 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
  },
  {
    id: "filigree_right",
    parent: "button_group",
    type: "path",
    d: "M 84 -24 C 96 -20 98 -6 90 0 L 102 8 L 90 16 C 98 22 96 36 84 40 L 76 20 L 76 -4 Z",
    fill: {
      gradient: {
        type: "linear",
        start: { x: 76, y: -24 },
        end: { x: 102, y: 40 },
        stops: [
          { color: "#fde047", position: 0 },
          { color: "#f59e0b", position: 0.5 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
  },

  // 3. Golden Circular Frame
  {
    id: "gold_frame_outer",
    parent: "button_group",
    type: "ellipse",
    x: 0,
    y: 4,
    width: 180,
    height: 180,
    fill: {
      gradient: {
        type: "linear",
        start: { x: -60, y: -86 },
        end: { x: 60, y: 94 },
        stops: [
          { color: "#fef08a", position: 0 },
          { color: "#f59e0b", position: 0.5 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
  },
  {
    id: "gold_frame_inner",
    parent: "button_group",
    type: "ellipse",
    x: 0,
    y: 4,
    width: 164,
    height: 164,
    fill: {
      gradient: {
        type: "linear",
        start: { x: 0, y: -78 },
        end: { x: 0, y: 86 },
        stops: [
          { color: "#b45309", position: 0 },
          { color: "#facc15", position: 1 },
        ],
      },
    },
  },

  // 4. Faceted Amethyst Gemstone Interior
  {
    id: "amethyst_core",
    parent: "button_group",
    type: "ellipse",
    x: 0,
    y: 4,
    width: 152,
    height: 152,
    fill: {
      gradient: {
        type: "radial",
        start: { x: 0, y: 4 },
        end: { x: 76, y: 80 },
        stops: [
          { color: "#a855f7", position: 0 },
          { color: "#6b21a8", position: 0.65 },
          { color: "#3b0764", position: 1 },
        ],
      },
    },
  },
  // Polygonal Crystal Facets
  {
    id: "facet_top_l",
    parent: "button_group",
    type: "path",
    d: "M 0 -70 L -52 -46 L -28 -18 L 0 -34 Z",
    opacity: 0.55,
    fill: { color: "#e879f9" },
  },
  {
    id: "facet_top_r",
    parent: "button_group",
    type: "path",
    d: "M 0 -70 L 52 -46 L 28 -18 L 0 -34 Z",
    opacity: 0.35,
    fill: { color: "#c084fc" },
  },
  {
    id: "facet_mid_l",
    parent: "button_group",
    type: "path",
    d: "M -52 -46 L -74 4 L -38 12 L -28 -18 Z",
    opacity: 0.4,
    fill: { color: "#d8b4fe" },
  },
  {
    id: "facet_mid_r",
    parent: "button_group",
    type: "path",
    d: "M 52 -46 L 74 4 L 38 12 L 28 -18 Z",
    opacity: 0.3,
    fill: { color: "#7e22ce" },
  },
  {
    id: "facet_bot_l",
    parent: "button_group",
    type: "path",
    d: "M -74 4 L -48 58 L 0 78 L -38 12 Z",
    opacity: 0.35,
    fill: { color: "#9333ea" },
  },
  {
    id: "facet_bot_r",
    parent: "button_group",
    type: "path",
    d: "M 74 4 L 48 58 L 0 78 L 38 12 Z",
    opacity: 0.45,
    fill: { color: "#581c87" },
  },
  // Inner Magenta Energy Burst behind sword
  {
    id: "sword_energy_glow",
    parent: "button_group",
    type: "ellipse",
    x: 0,
    y: 12,
    width: 96,
    height: 96,
    opacity: 0.7,
    fill: {
      gradient: {
        type: "radial",
        start: { x: 0, y: 12 },
        end: { x: 48, y: 60 },
        stops: [
          { color: "#ffffff", position: 0 },
          { color: "#f0abfc", opacity: 0.7, position: 0.5 },
          { color: "#a855f7", opacity: 0.0, position: 1 },
        ],
      },
    },
  },

  // 5. Golden Angel / Valkyrie Wings (Left & Right)
  {
    id: "wing_left_outer",
    parent: "wings_group",
    type: "path",
    d: "M -12 8 C -36 -2 -58 -18 -66 -38 C -68 -22 -56 -8 -42 0 C -58 -4 -66 6 -52 14 C -60 14 -60 24 -44 26 C -50 30 -44 38 -30 36 L -12 24 Z",
    fill: {
      gradient: {
        type: "linear",
        start: { x: -68, y: -38 },
        end: { x: -12, y: 38 },
        stops: [
          { color: "#fef08a", position: 0 },
          { color: "#f59e0b", position: 0.65 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
    stroke: { color: "#92400e", width: 1.5, join: "round" },
  },
  {
    id: "wing_right_outer",
    parent: "wings_group",
    type: "path",
    d: "M 12 8 C 36 -2 58 -18 66 -38 C 68 -22 56 -8 42 0 C 58 -4 66 6 52 14 C 60 14 60 24 44 26 C 50 30 44 38 30 36 L 12 24 Z",
    fill: {
      gradient: {
        type: "linear",
        start: { x: 68, y: -38 },
        end: { x: 12, y: 38 },
        stops: [
          { color: "#fef08a", position: 0 },
          { color: "#f59e0b", position: 0.65 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
    stroke: { color: "#92400e", width: 1.5, join: "round" },
  },

  // 6. Central Golden Broadsword with Neon Magenta Channels
  {
    id: "sword_blade",
    parent: "sword_group",
    type: "path",
    d: "M 0 -22 L 15 -8 L 11 48 L 0 70 L -11 48 L -15 -8 Z",
    fill: {
      gradient: {
        type: "linear",
        start: { x: -15, y: 0 },
        end: { x: 15, y: 0 },
        stops: [
          { color: "#fde047", position: 0 },
          { color: "#f59e0b", position: 0.5 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
    stroke: { color: "#78350f", width: 1.5, join: "round" },
  },
  // Glowing neon-magenta blade channels
  {
    id: "sword_channel_l",
    parent: "sword_group",
    type: "path",
    d: "M -6 -4 L -5 44",
    stroke: { color: "#f0abfc", width: 3.5, cap: "round" },
  },
  {
    id: "sword_channel_r",
    parent: "sword_group",
    type: "path",
    d: "M 6 -4 L 5 44",
    stroke: { color: "#f0abfc", width: 3.5, cap: "round" },
  },
  // Sword Grip & Pommel
  {
    id: "sword_grip",
    parent: "sword_group",
    type: "path",
    d: roundedRectToD(-5, -48, 10, 30, 4),
    fill: { color: "#d97706" },
    stroke: { color: "#78350f", width: 1.5 },
  },
  {
    id: "sword_pommel",
    parent: "sword_group",
    type: "path",
    d: circleToD(0, -52, 7.5),
    fill: { color: "#fde047" },
    stroke: { color: "#92400e", width: 1.5 },
  },
  // Scrolled Crossguard + Gem
  {
    id: "sword_crossguard",
    parent: "sword_group",
    type: "path",
    d: "M -28 -18 C -20 -24 -10 -20 0 -12 C 10 -20 20 -24 28 -18 C 32 -14 28 -8 22 -10 L 0 -2 L -22 -10 C -28 -8 -32 -14 -28 -18 Z",
    fill: { color: "#facc15" },
    stroke: { color: "#92400e", width: 1.5, join: "round" },
  },
  {
    id: "sword_guard_gem",
    parent: "sword_group",
    type: "path",
    d: "M 0 -20 L 6 -12 L 0 -4 L -6 -12 Z",
    fill: { color: "#c084fc" },
    stroke: { color: "#581c87", width: 1 },
  },

  // 7. Royal Golden Crown at Top (`crown_group`)
  {
    id: "crown_body",
    parent: "crown_group",
    type: "path",
    d: "M -34 12 L -40 -14 L -18 -2 L 0 -28 L 18 -2 L 40 -14 L 34 12 C 14 7 -14 7 -34 12 Z",
    fill: {
      gradient: {
        type: "linear",
        start: { x: 0, y: -28 },
        end: { x: 0, y: 12 },
        stops: [
          { color: "#fef08a", position: 0 },
          { color: "#f59e0b", position: 0.65 },
          { color: "#b45309", position: 1 },
        ],
      },
    },
    stroke: { color: "#78350f", width: 1.8, join: "round" },
  },
  {
    id: "crown_gem_center",
    parent: "crown_group",
    type: "path",
    d: "M 0 -16 L 9 -3 L 0 8 L -9 -3 Z",
    fill: { color: "#a855f7" },
    stroke: { color: "#581c87", width: 1.2 },
  },
  {
    id: "crown_gem_left",
    parent: "crown_group",
    type: "path",
    d: "M -24 -5 L -19 2 L -24 8 L -29 2 Z",
    fill: { color: "#c084fc" },
  },
  {
    id: "crown_gem_right",
    parent: "crown_group",
    type: "path",
    d: "M 24 -5 L 29 2 L 24 8 L 19 2 Z",
    fill: { color: "#c084fc" },
  },

  // 8. Twinkling Star Sparkles
  {
    id: "sparkle_tl",
    parent: "sparkle_group",
    type: "polygon",
    x: -74,
    y: -66,
    opacity: 0.85,
    points: starPolygonPoints(7, 1.8),
    fill: { color: "#ffffff" },
  },
  {
    id: "sparkle_tr",
    parent: "sparkle_group",
    type: "polygon",
    x: 76,
    y: -62,
    opacity: 0.75,
    points: starPolygonPoints(6, 1.5),
    fill: { color: "#ffffff" },
  },
  {
    id: "sparkle_bl",
    parent: "sparkle_group",
    type: "polygon",
    x: -80,
    y: 62,
    opacity: 0.7,
    points: starPolygonPoints(5.5, 1.4),
    fill: { color: "#f0abfc" },
  },
  {
    id: "sparkle_br",
    parent: "sparkle_group",
    type: "polygon",
    x: 80,
    y: 60,
    opacity: 0.7,
    points: starPolygonPoints(5.5, 1.4),
    fill: { color: "#f0abfc" },
  },

  // 9. Hit Target
  {
    id: "hit_target",
    parent: "button_group",
    type: "ellipse",
    x: 0,
    y: 0,
    width: 224,
    height: 224,
    fill: { color: "0x00000001" },
  },
];

const bossBattleSpec = {
  artboard: { name: "BossBattleButton", width: 256, height: 256 },
  groups: bossBattleGroups,
  shapes: bossBattleShapes,
  animations: [
    {
      name: "idle",
      fps: 60,
      duration: 120,
      loop: "loop",
      tracks: [
        {
          target: "button_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 4 },
            { frame: 60, value: -2, easing: "ease-in-out" },
            { frame: 120, value: 4, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 60, value: 1.035, easing: "ease-in-out" },
            { frame: 120, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 60, value: 1.035, easing: "ease-in-out" },
            { frame: 120, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "aura_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 0.95 },
            { frame: 60, value: 1.08, easing: "ease-in-out" },
            { frame: 120, value: 0.95, easing: "ease-in-out" },
          ],
        },
        {
          target: "aura_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.95 },
            { frame: 60, value: 1.08, easing: "ease-in-out" },
            { frame: 120, value: 0.95, easing: "ease-in-out" },
          ],
        },
        {
          target: "wings_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 60, value: 1.05, easing: "ease-in-out" },
            { frame: 120, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "sparkle_tl",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.2 },
            { frame: 40, value: 0.95, easing: "ease-in-out" },
            { frame: 80, value: 0.15, easing: "ease-in-out" },
            { frame: 120, value: 0.2, easing: "ease-in-out" },
          ],
        },
        {
          target: "sparkle_tr",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.85 },
            { frame: 50, value: 0.15, easing: "ease-in-out" },
            { frame: 95, value: 0.95, easing: "ease-in-out" },
            { frame: 120, value: 0.85, easing: "ease-in-out" },
          ],
        },
      ],
    },
    {
      name: "hover",
      fps: 60,
      duration: 10,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.05, easing: "ease-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.05, easing: "ease-out" },
          ],
        },
      ],
    },
    {
      name: "press",
      fps: 60,
      duration: 6,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 0.91, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 0.91, easing: "ease-in" },
          ],
        },
      ],
    },
    {
      name: "release",
      fps: 60,
      duration: 20,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 0.91 },
            { frame: 13, value: 1.06, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.91 },
            { frame: 13, value: 1.06, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
      ],
    },
  ],
  stateMachine: createStateMachine("BossBattleStateMachine"),
};

// ============================================================
// 3.5 BOSS BATTLE LOCKED BUTTON (`boss-battle-locked.riv` — Spiked Shield & Molten Chains)
// ============================================================
const bossLockedGroups = [
  { id: "root_group", x: 128, y: 128 },
  { id: "glow_group", parent: "root_group", x: 0, y: 0 },
  { id: "button_group", parent: "root_group", x: 0, y: 0 },
  { id: "chains_group", parent: "button_group", x: 0, y: 0 },
  { id: "boss_lock_group", parent: "button_group", x: 0, y: 4 },
];

// Generate 16 perimeter spikes around r=90..112
const spikeSubpaths = [];
for (let i = 0; i < 16; i++) {
  const a = (i * 22.5 - 90) * DEG;
  const da = 6.5 * DEG;
  const x1 = +(Math.cos(a - da) * 88).toFixed(2);
  const y1 = +(Math.sin(a - da) * 88).toFixed(2);
  const xTip = +(Math.cos(a) * 112).toFixed(2);
  const yTip = +(Math.sin(a) * 112).toFixed(2);
  const x2 = +(Math.cos(a + da) * 88).toFixed(2);
  const y2 = +(Math.sin(a + da) * 88).toFixed(2);
  spikeSubpaths.push(`M ${x1} ${y1} L ${xTip} ${yTip} L ${x2} ${y2} Z`);
}

// Generate 6 radial golden chains at 30, 90, 150, 210, 270, 330 deg
const chainShapes = [];
const chainAngles = [25, 90, 155, 205, 270, 335];
chainAngles.forEach((degAngle, idx) => {
  const rad = degAngle * DEG;
  const xEnd = +(Math.cos(rad) * 82).toFixed(2);
  const yEnd = +(Math.sin(rad) * 82).toFixed(2);
  chainShapes.push(
    {
      id: `chain_glow_${idx}`,
      parent: "chains_group",
      type: "path",
      d: `M 0 0 L ${xEnd} ${yEnd}`,
      stroke: { color: "#f59e0b", opacity: 0.45, width: 18, cap: "round" },
    },
    {
      id: `chain_core_${idx}`,
      parent: "chains_group",
      type: "path",
      d: `M 0 0 L ${xEnd} ${yEnd}`,
      stroke: { color: "#fbbf24", width: 10, cap: "round" },
    },
    {
      id: `chain_shine_${idx}`,
      parent: "chains_group",
      type: "path",
      d: `M 0 0 L ${xEnd} ${yEnd}`,
      stroke: { color: "#fef08a", width: 3.5, cap: "round" },
    }
  );
});

const bossBattleLockedSpec = {
  artboard: { name: "BossBattleLockedButton", width: 256, height: 256 },
  groups: bossLockedGroups,
  shapes: [
    // 1. Molten Amber Back Glow
    {
      id: "chain_glow_soft",
      parent: "glow_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 224,
      height: 224,
      opacity: 0.4,
      fill: {
        gradient: {
          type: "radial",
          start: { x: 0, y: 0 },
          end: { x: 112, y: 112 },
          stops: [
            { color: "#f59e0b", opacity: 0.6, position: 0 },
            { color: "#d97706", opacity: 0.25, position: 0.65 },
            { color: "#78350f", opacity: 0.0, position: 1 },
          ],
        },
      },
    },
    // 2. 16 Outer Iron Spikes
    {
      id: "iron_spikes",
      parent: "button_group",
      type: "path",
      d: spikeSubpaths.join(" "),
      fill: { color: "#334155" },
      stroke: { color: "#64748b", width: 1.5, join: "round" },
    },
    // 3. Dark Iron Outer Shield Ring
    {
      id: "iron_shield_outer",
      parent: "button_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 184,
      height: 184,
      fill: {
        gradient: {
          type: "linear",
          start: { x: -60, y: -90 },
          end: { x: 60, y: 90 },
          stops: [
            { color: "#64748b", position: 0 },
            { color: "#334155", position: 0.5 },
            { color: "#0f172a", position: 1 },
          ],
        },
      },
    },
    // 4. Bronze Inner Ring
    {
      id: "bronze_ring",
      parent: "button_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 160,
      height: 160,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -80 },
          end: { x: 0, y: 80 },
          stops: [
            { color: "#f59e0b", position: 0 },
            { color: "#b45309", position: 0.6 },
            { color: "#78350f", position: 1 },
          ],
        },
      },
    },
    // 5. Fractured Dark Obsidian Core
    {
      id: "obsidian_core",
      parent: "button_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 144,
      height: 144,
      fill: {
        gradient: {
          type: "radial",
          start: { x: -16, y: -16 },
          end: { x: 72, y: 72 },
          stops: [
            { color: "#334155", position: 0 },
            { color: "#1e293b", position: 0.6 },
            { color: "#0f172a", position: 1 },
          ],
        },
      },
    },
    // 6. 6 Radial Glowing Golden Chains
    ...chainShapes,
    // 7. Central Bronze Padlock
    {
      id: "boss_lock_shackle",
      parent: "boss_lock_group",
      type: "path",
      d: "M -16 -10 L -16 -26 C -16 -44 16 -44 16 -26 L 16 -10",
      stroke: { color: "#94a3b8", width: 9, cap: "round" },
    },
    {
      id: "boss_lock_body",
      parent: "boss_lock_group",
      type: "path",
      d: roundedRectToD(-26, -12, 52, 44, 9),
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -12 },
          end: { x: 0, y: 32 },
          stops: [
            { color: "#fde047", position: 0 },
            { color: "#d97706", position: 0.55 },
            { color: "#78350f", position: 1 },
          ],
        },
      },
      stroke: { color: "#451a03", width: 2 },
    },
    {
      id: "boss_lock_keyhole",
      parent: "boss_lock_group",
      type: "path",
      d: `${circleToD(0, 4, 6.5)} M -3 8 L 3 8 L 6 22 L -6 22 Z`,
      fill: { color: "#1c1917" },
    },
    {
      id: "hit_target",
      parent: "button_group",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 224,
      height: 224,
      fill: { color: "0x00000001" },
    },
  ],
  animations: [
    {
      name: "idle",
      fps: 60,
      duration: 120,
      loop: "loop",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 60, value: 1.025, easing: "ease-in-out" },
            { frame: 120, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 60, value: 1.025, easing: "ease-in-out" },
            { frame: 120, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "glow_group",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.6 },
            { frame: 60, value: 1.0, easing: "ease-in-out" },
            { frame: 120, value: 0.6, easing: "ease-in-out" },
          ],
        },
      ],
    },
    {
      name: "hover",
      fps: 60,
      duration: 10,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.04, easing: "ease-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.04, easing: "ease-out" },
          ],
        },
      ],
    },
    {
      name: "press",
      fps: 60,
      duration: 8,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 8, value: 0.94, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 8, value: 0.94, easing: "ease-in" },
          ],
        },
        {
          target: "boss_lock_group",
          property: "rotation",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 3, value: -7 * DEG, easing: "ease-out" },
            { frame: 6, value: 7 * DEG, easing: "ease-in-out" },
            { frame: 8, value: -4 * DEG, easing: "ease-in" },
          ],
        },
      ],
    },
    {
      name: "release",
      fps: 60,
      duration: 20,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 0.94 },
            { frame: 13, value: 1.04, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.94 },
            { frame: 13, value: 1.04, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "boss_lock_group",
          property: "rotation",
          keyframes: [
            { frame: 0, value: -4 * DEG },
            { frame: 10, value: 3 * DEG, easing: "ease-out" },
            { frame: 20, value: 0, easing: "ease-in-out" },
          ],
        },
      ],
    },
  ],
  stateMachine: createStateMachine("BossBattleLockedStateMachine"),
};

// ============================================================
// 3.6 BOSS BATTLE COMPLETED BUTTON (`boss-battle-completed.riv` — Emerald Cylinder + Golden Shield + Sword + Check)
// ============================================================
const bossBattleCompletedSpec = build3DCylinderButton({
  artboardName: "BossBattleCompletedButton",
  stateMachineName: "BossBattleCompletedStateMachine",
  palette: {
    shadow: "#062e22",
    baseDark: "#065f46",
    baseMid: "#059669",
    baseLight: "#10b981",
    facet1: "#047857",
    facet2: "#34d399",
    rimGlow: "#6ee7b7",
    capOuter1: "#34d399",
    capOuter2: "#059669",
    capInner1: "#6ee7b7",
    capInner2: "#10b981",
    lipHighlight: "#a7f3d0",
  },
  iconShapes: [
    // 1. Golden Heater Shield
    {
      id: "victory_shield_outer",
      parent: "icon_group",
      type: "path",
      d: "M 0 -56 L 48 -32 C 48 12 30 46 0 64 C -30 46 -48 12 -48 -32 Z",
      fill: {
        gradient: {
          type: "linear",
          start: { x: -48, y: -56 },
          end: { x: 48, y: 64 },
          stops: [
            { color: "#fef9c3", position: 0 },
            { color: "#facc15", position: 0.45 },
            { color: "#d97706", position: 1 },
          ],
        },
      },
      stroke: { color: "#92400e", width: 2, join: "round" },
    },
    {
      id: "victory_shield_inner",
      parent: "icon_group",
      type: "path",
      d: "M 0 -44 L 38 -25 C 38 10 23 36 0 51 C -23 36 -38 10 -38 -25 Z",
      fill: {
        gradient: {
          type: "linear",
          start: { x: -38, y: 0 },
          end: { x: 38, y: 0 },
          stops: [
            { color: "#fbbf24", position: 0 },
            { color: "#d97706", position: 1 },
          ],
        },
      },
    },
    // 2. Diagonal Silver & Gold Broadsword across Shield
    {
      id: "victory_sword_hilt",
      parent: "icon_group",
      type: "path",
      d: "M -62 -66 L -38 -42",
      stroke: { color: "#78350f", width: 12, cap: "round" },
    },
    {
      id: "victory_sword_pommel",
      parent: "icon_group",
      type: "path",
      d: circleToD(-66, -70, 9),
      fill: { color: "#facc15" },
      stroke: { color: "#92400e", width: 2 },
    },
    {
      id: "victory_sword_guard",
      parent: "icon_group",
      type: "path",
      d: "M -54 -22 L -20 -56",
      stroke: { color: "#fde047", width: 9, cap: "round" },
    },
    {
      id: "victory_sword_blade",
      parent: "icon_group",
      type: "path",
      d: "M -38 -30 L -28 -40 L 48 36 L 54 54 L 36 48 Z",
      fill: {
        gradient: {
          type: "linear",
          start: { x: -38, y: -40 },
          end: { x: 54, y: 54 },
          stops: [
            { color: "#f8fafc", position: 0 },
            { color: "#cbd5e1", position: 0.6 },
            { color: "#94a3b8", position: 1 },
          ],
        },
      },
      stroke: { color: "#475569", width: 1.5, join: "round" },
    },
    // 3. Bold 3D White Victory Checkmark over Shield & Sword
    {
      id: "victory_check_shadow",
      parent: "icon_group",
      type: "path",
      d: "M -24 4 L -4 24 L 32 -14",
      stroke: { color: "#92400e", opacity: 0.55, width: 20, cap: "round", join: "round" },
    },
    {
      id: "victory_check_main",
      parent: "icon_group",
      type: "path",
      d: "M -24 0 L -4 20 L 32 -18",
      stroke: { color: "#ffffff", width: 19, cap: "round", join: "round" },
    },
  ],
});

// ============================================================
// 3.7 ADDITIONAL PRODUCTION NODE-TYPE BUTTONS (Reading, MiniExam/Quiz, Task, Consultation, FinalExam)
// ============================================================

// Reading Lesson Button (`reading.riv` — Indigo/Teal 3D Cylinder with Open Book Icon)
const readingSpec = build3DCylinderButton({
  artboardName: "ReadingButton",
  stateMachineName: "ReadingButtonStateMachine",
  palette: {
    shadow: "#0c1e3e",
    baseDark: "#0284c7",
    baseMid: "#0ea5e9",
    baseLight: "#38bdf8",
    facet1: "#0369a1",
    facet2: "#38bdf8",
    rimGlow: "#7dd3fc",
    capOuter1: "#0ea5e9",
    capOuter2: "#0284c7",
    capInner1: "#38bdf8",
    capInner2: "#0284c7",
    lipHighlight: "#bae6fd",
  },
  iconShapes: [
    {
      id: "book_shadow",
      parent: "icon_group",
      type: "path",
      d: "M 0 -22 C -12 -28 -26 -28 -36 -22 L -36 18 C -26 12 -12 12 0 18 C 12 12 26 12 36 18 L 36 -22 C 26 -28 12 -28 0 -22 Z",
      fill: { color: "#0369a1" },
    },
    {
      id: "book_pages",
      parent: "icon_group",
      type: "path",
      d: "M 0 -26 C -12 -32 -26 -32 -36 -26 L -36 14 C -26 8 -12 8 0 14 C 12 8 26 8 36 14 L 36 -26 C 26 -32 12 -32 0 -26 Z",
      fill: { color: "#ffffff" },
    },
    {
      id: "book_spine",
      parent: "icon_group",
      type: "path",
      d: "M 0 -24 L 0 14",
      stroke: { color: "#0284c7", width: 4, cap: "round" },
    },
  ],
});

// Mini-Exam / Checkpoint Quiz Button (`quiz.riv` — Golden Amber 3D Cylinder with Lightning Bolt Icon)
const quizSpec = build3DCylinderButton({
  artboardName: "QuizButton",
  stateMachineName: "QuizButtonStateMachine",
  palette: {
    shadow: "#451a03",
    baseDark: "#b45309",
    baseMid: "#d97706",
    baseLight: "#f59e0b",
    facet1: "#92400e",
    facet2: "#fbbf24",
    rimGlow: "#fde047",
    capOuter1: "#f59e0b",
    capOuter2: "#d97706",
    capInner1: "#fbbf24",
    capInner2: "#d97706",
    lipHighlight: "#fef08a",
  },
  iconShapes: [
    {
      id: "bolt_shadow",
      parent: "icon_group",
      type: "path",
      d: "M 6 -34 L -24 2 L -2 2 L -8 34 L 24 -4 L 2 -4 Z",
      fill: { color: "#92400e" },
    },
    {
      id: "bolt_main",
      parent: "icon_group",
      type: "path",
      d: "M 6 -38 L -24 -2 L -2 -2 L -8 30 L 24 -8 L 2 -8 Z",
      fill: { color: "#ffffff" },
    },
  ],
});


// Task / Assignment Button (`task.riv` — Indigo/Violet 3D Cylinder with Clipboard Check Icon)
const taskSpec = build3DCylinderButton({
  artboardName: "TaskButton",
  stateMachineName: "TaskButtonStateMachine",
  palette: {
    shadow: "#1e1b4b",
    baseDark: "#3730a3",
    baseMid: "#4f46e5",
    baseLight: "#6366f1",
    facet1: "#4338ca",
    facet2: "#818cf8",
    rimGlow: "#a5b4fc",
    capOuter1: "#6366f1",
    capOuter2: "#4f46e5",
    capInner1: "#818cf8",
    capInner2: "#4f46e5",
    lipHighlight: "#c7d2fe",
  },
  iconShapes: [
    {
      id: "task_board_shadow",
      parent: "icon_group",
      type: "path",
      d: roundedRectToD(-24, -26, 48, 56, 8),
      fill: { color: "#312e81" },
    },
    {
      id: "task_board_body",
      parent: "icon_group",
      type: "path",
      d: roundedRectToD(-24, -30, 48, 56, 8),
      fill: { color: "#ffffff" },
    },
    {
      id: "task_board_clip",
      parent: "icon_group",
      type: "path",
      d: roundedRectToD(-12, -36, 24, 10, 4),
      fill: { color: "#c7d2fe" },
    },
    {
      id: "task_line_1",
      parent: "icon_group",
      type: "path",
      d: "M -12 -10 L -4 -2 L 14 -16",
      stroke: { color: "#4f46e5", width: 5, cap: "round", join: "round" },
    },
    {
      id: "task_line_2",
      parent: "icon_group",
      type: "path",
      d: "M -12 10 L 12 10",
      stroke: { color: "#818cf8", width: 5, cap: "round" },
    },
  ],
});

// Consultation / Advisor Button (`consultation.riv` — Teal/Cyan 3D Cylinder with Mentor Chat/Headset Icon)
const consultationSpec = build3DCylinderButton({
  artboardName: "ConsultationButton",
  stateMachineName: "ConsultationButtonStateMachine",
  palette: {
    shadow: "#042f2e",
    baseDark: "#0f766e",
    baseMid: "#0d9488",
    baseLight: "#14b8a6",
    facet1: "#115e59",
    facet2: "#2dd4bf",
    rimGlow: "#5eead4",
    capOuter1: "#14b8a6",
    capOuter2: "#0d9488",
    capInner1: "#2dd4bf",
    capInner2: "#0d9488",
    lipHighlight: "#99f6e4",
  },
  iconShapes: [
    {
      id: "consult_bubble_shadow",
      parent: "icon_group",
      type: "path",
      d: "M -28 -22 L 28 -22 C 33 -22 36 -18 36 -12 L 36 12 C 36 18 33 22 28 22 L -6 22 L -22 34 L -18 22 L -28 22 C -33 22 -36 18 -36 12 L -36 -12 C -36 -18 -33 -22 -28 -22 Z",
      fill: { color: "#115e59" },
    },
    {
      id: "consult_bubble_main",
      parent: "icon_group",
      type: "path",
      d: "M -28 -26 L 28 -26 C 33 -26 36 -22 36 -16 L 36 8 C 36 14 33 18 28 18 L -6 18 L -22 30 L -18 18 L -28 18 C -33 18 -36 14 -36 8 L -36 -16 C -36 -22 -33 -26 -28 -26 Z",
      fill: { color: "#ffffff" },
    },
    {
      id: "consult_dots",
      parent: "icon_group",
      type: "path",
      d: `${circleToD(-14, -4, 4)} ${circleToD(0, -4, 4)} ${circleToD(14, -4, 4)}`,
      fill: { color: "#0d9488" },
    },
  ],
});

// Final Exam Button (`final-exam.riv` — Royal Gold 3D Cylinder with Championship Trophy Cup)
const finalExamSpec = build3DCylinderButton({
  artboardName: "FinalExamButton",
  stateMachineName: "FinalExamStateMachine",
  palette: {
    shadow: "#451a03",
    baseDark: "#92400e",
    baseMid: "#b45309",
    baseLight: "#d97706",
    facet1: "#78350f",
    facet2: "#f59e0b",
    rimGlow: "#fde047",
    capOuter1: "#facc15",
    capOuter2: "#d97706",
    capInner1: "#fde047",
    capInner2: "#eab308",
    lipHighlight: "#fef9c3",
  },
  iconShapes: [
    {
      id: "trophy_shadow",
      parent: "icon_group",
      type: "path",
      d: "M -22 -26 L 22 -26 L 18 0 C 16 14 6 20 0 20 C -6 20 -16 14 -18 0 Z M -6 18 L 6 18 L 6 30 L -6 30 Z M -18 28 L 18 28 L 20 36 L -20 36 Z",
      fill: { color: "#92400e" },
    },
    {
      id: "trophy_handles",
      parent: "icon_group",
      type: "path",
      d: "M -20 -22 C -34 -22 -34 -2 -16 2 M 20 -22 C 34 -22 34 -2 16 2",
      stroke: { color: "#ffffff", width: 6, cap: "round" },
    },
    {
      id: "trophy_cup",
      parent: "icon_group",
      type: "path",
      d: "M -22 -30 L 22 -30 L 18 -4 C 16 10 6 16 0 16 C -6 16 -16 10 -18 -4 Z M -6 14 L 6 14 L 6 26 L -6 26 Z M -18 24 L 18 24 L 20 32 L -20 32 Z",
      fill: { color: "#ffffff" },
    },
  ],
});

// ============================================================
// 4. COMPILE AND WRITE ALL RIVE FILES
// ============================================================
const targets = [
  { name: "play.riv", spec: playSpec },
  { name: "checked.riv", spec: checkedSpec },
  { name: "locked.riv", spec: lockedSpec },
  { name: "boss-battle.riv", spec: bossBattleSpec },
  { name: "boss-batle.riv", spec: bossBattleSpec },
  { name: "boss-battle-locked.riv", spec: bossBattleLockedSpec },
  { name: "boss-battle-completed.riv", spec: bossBattleCompletedSpec },
  { name: "reading.riv", spec: readingSpec },
  { name: "quiz.riv", spec: quizSpec },
  { name: "task.riv", spec: taskSpec },
  { name: "consultation.riv", spec: consultationSpec },
  { name: "final-exam.riv", spec: finalExamSpec },
];

console.log("Building production pure-vector Rive buttons from zero...");
for (const target of targets) {
  const { bytes, warnings } = createRiv(target.spec);
  const outPath = resolve(`apps/jahat_app/assets/world/buttons/${target.name}`);
  writeFileSync(outPath, Buffer.from(bytes));
  console.log(`✅ ${target.name} (${(bytes.length / 1024).toFixed(1)} KB, pure vector Rive v7)`);
  if (warnings?.length) console.log("   ⚠️ Warnings:", warnings);
}
console.log("Done! All roadmap buttons generated.");

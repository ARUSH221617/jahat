import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const rivWriterUrl = pathToFileURL(
  "C:/Users/reza2/AppData/Roaming/npm/node_modules/rive-mcp-server/dist/rivWriter.js"
).href;
const { createRiv } = await import(rivWriterUrl);

function createMotionAnimations({
  topCapRestY = 110,
  topCapPressY = 124,
  duration = 120,
}) {
  return [
    {
      name: "idle",
      fps: 60,
      duration: duration,
      loop: "loop",
      tracks: [
        {
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: topCapRestY, easing: "ease-in-out" },
            { frame: Math.floor(duration / 2), value: topCapRestY - 3, easing: "ease-in-out" },
            { frame: duration, value: topCapRestY, easing: "ease-in-out" },
          ],
        },
        {
          target: "specular_highlight",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.45, easing: "ease-in-out" },
            { frame: Math.floor(duration / 2), value: 0.75, easing: "ease-in-out" },
            { frame: duration, value: 0.45, easing: "ease-in-out" },
          ],
        },
        {
          target: "base_shadow",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0, easing: "ease-in-out" },
            { frame: Math.floor(duration / 2), value: 0.96, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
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
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: topCapRestY, easing: "ease-in" },
            { frame: 6, value: topCapPressY, easing: "linear" },
          ],
        },
        {
          target: "top_cap_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0, easing: "ease-in" },
            { frame: 6, value: 1.04, easing: "linear" },
          ],
        },
        {
          target: "top_cap_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0, easing: "ease-in" },
            { frame: 6, value: 0.96, easing: "linear" },
          ],
        },
        {
          target: "cylinder_base",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0, easing: "ease-in" },
            { frame: 6, value: 0.9, easing: "linear" },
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
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: topCapPressY, easing: "ease-out-back" },
            { frame: 14, value: topCapRestY - 2, easing: "ease-in-out" },
            { frame: 20, value: topCapRestY, easing: "linear" },
          ],
        },
        {
          target: "top_cap_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.04, easing: "ease-out" },
            { frame: 14, value: 0.98, easing: "ease-in-out" },
            { frame: 20, value: 1.0, easing: "linear" },
          ],
        },
        {
          target: "top_cap_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.96, easing: "ease-out" },
            { frame: 14, value: 1.02, easing: "ease-in-out" },
            { frame: 20, value: 1.0, easing: "linear" },
          ],
        },
        {
          target: "cylinder_base",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.9, easing: "ease-out" },
            { frame: 14, value: 1.02, easing: "ease-in-out" },
            { frame: 20, value: 1.0, easing: "linear" },
          ],
        },
      ],
    },
  ];
}

function createStateMachine(name, domeId = "cap_dome") {
  return {
    name,
    inputs: [
      { name: "isPressed", type: "bool", initial: false },
      { name: "isHovered", type: "bool", initial: false },
    ],
    layers: [
      {
        name: "Motion",
        states: [
          { name: "Idle", animation: "idle" },
          { name: "Press", animation: "press" },
          { name: "Release", animation: "release" },
        ],
        transitions: [
          { from: "entry", to: "Idle" },
          { from: "Idle", to: "Press", condition: { input: "isPressed", value: true } },
          { from: "Press", to: "Release", condition: { input: "isPressed", value: false } },
          { from: "Release", to: "Idle", exitTimeMs: 333 },
        ],
      },
    ],
    listeners: [
      {
        target: domeId,
        type: "down",
        actions: [{ input: "isPressed", value: true }],
      },
      {
        target: domeId,
        type: "up",
        actions: [{ input: "isPressed", value: false }],
      },
      {
        target: domeId,
        type: "exit",
        actions: [{ input: "isPressed", value: false }],
      },
    ],
  };
}

// -------------------------------------------------------------
// 1. LOCKED BUTTON SPEC (locked.riv matching locked.png)
// -------------------------------------------------------------
const lockedSpec = {
  artboard: {
    name: "LockedButton",
    width: 256,
    height: 256,
  },
  groups: [
    { id: "top_cap_group", x: 128, y: 110 },
    { id: "lock_icon_group", parent: "top_cap_group", x: 0, y: -4 },
  ],
  shapes: [
    // Ambient ground shadow
    {
      id: "base_shadow",
      type: "ellipse",
      x: 128,
      y: 202,
      width: 180,
      height: 44,
      fill: { color: "#1e293b40" },
    },
    // Cylinder 3D body (extrusion wall)
    {
      id: "cylinder_base",
      type: "ellipse",
      x: 128,
      y: 154,
      width: 194,
      height: 86,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -43 },
          end: { x: 0, y: 43 },
          stops: [
            { color: "#505c65", position: 0 },
            { color: "#38434a", position: 0.6 },
            { color: "#22292e", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#161c20",
        thickness: 3,
      },
    },
    // Cylinder mid-connect wall
    {
      id: "cylinder_mid",
      type: "rect",
      x: 128,
      y: 132,
      width: 194,
      height: 46,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -23 },
          end: { x: 0, y: 23 },
          stops: [
            { color: "#697782", position: 0 },
            { color: "#38434a", position: 1 },
          ],
        },
      },
    },
    // Glossy rim accent highlight (front bottom edge)
    {
      id: "rim_glow",
      type: "ellipse",
      x: 128,
      y: 178,
      width: 176,
      height: 34,
      stroke: {
        color: "#94a3b8",
        thickness: 3.5,
      },
    },
    // Top cap outer bevel rim
    {
      id: "cap_outer_rim",
      type: "ellipse",
      parent: "top_cap_group",
      x: 0,
      y: 0,
      width: 192,
      height: 144,
      fill: { color: "#38434a" },
    },
    // Top cap main dome surface
    {
      id: "cap_dome",
      type: "ellipse",
      parent: "top_cap_group",
      x: 0,
      y: -2,
      width: 186,
      height: 138,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -69 },
          end: { x: 0, y: 69 },
          stops: [
            { color: "#94a3b8", position: 0 },
            { color: "#64748b", position: 0.5 },
            { color: "#475569", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#cbd5e1",
        thickness: 2,
      },
    },
    // Top specular glare curve
    {
      id: "specular_highlight",
      type: "ellipse",
      parent: "top_cap_group",
      x: -25,
      y: -36,
      width: 100,
      height: 40,
      rotation: -12,
      opacity: 0.45,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -20 },
          end: { x: 0, y: 20 },
          stops: [
            { color: "#ffffff", position: 0 },
            { color: "#ffffff00", position: 1 },
          ],
        },
      },
    },
    // Lock shackle depth shadow
    {
      id: "shackle_shadow",
      type: "polygon",
      parent: "lock_icon_group",
      closed: false,
      points: [
        { x: -16, y: 5 },
        { x: -16, y: -18, radius: 16 },
        { x: 16, y: -18, radius: 16 },
        { x: 16, y: 5 },
      ],
      stroke: {
        color: "#1e293b",
        thickness: 9.5,
      },
    },
    // Lock shackle face
    {
      id: "shackle_face",
      type: "polygon",
      parent: "lock_icon_group",
      closed: false,
      points: [
        { x: -16, y: 2 },
        { x: -16, y: -21, radius: 16 },
        { x: 16, y: -21, radius: 16 },
        { x: 16, y: 2 },
      ],
      stroke: {
        color: "#f1f5f9",
        thickness: 8,
      },
    },
    // Lock body depth shadow
    {
      id: "lock_body_shadow",
      type: "rect",
      parent: "lock_icon_group",
      x: 0,
      y: 11,
      width: 58,
      height: 44,
      cornerRadius: 8,
      fill: { color: "#1e293b" },
    },
    // Lock body front face
    {
      id: "lock_body_face",
      type: "rect",
      parent: "lock_icon_group",
      x: 0,
      y: 7,
      width: 56,
      height: 42,
      cornerRadius: 7,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -21 },
          end: { x: 0, y: 21 },
          stops: [
            { color: "#ffffff", position: 0 },
            { color: "#cbd5e1", position: 0.5 },
            { color: "#94a3b8", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#ffffff",
        thickness: 1.5,
      },
    },
    // Keyhole circle
    {
      id: "keyhole_circle",
      type: "ellipse",
      parent: "lock_icon_group",
      x: 0,
      y: 4,
      width: 10,
      height: 10,
      fill: { color: "#1e293b" },
    },
    // Keyhole slot
    {
      id: "keyhole_slot",
      type: "polygon",
      parent: "lock_icon_group",
      points: [
        { x: -3, y: 5 },
        { x: 3, y: 5 },
        { x: 4.5, y: 13, radius: 1.5 },
        { x: -4.5, y: 13, radius: 1.5 },
      ],
      fill: { color: "#1e293b" },
    },
  ],
  animations: createMotionAnimations({ topCapRestY: 110, topCapPressY: 122 }),
  stateMachine: createStateMachine("LockedButtonStateMachine"),
};

// -------------------------------------------------------------
// 2. BOSS BATTLE ACTIVE BUTTON SPEC (boss-batle.riv matching boss-batle.png)
// -------------------------------------------------------------
const bossBattleSpec = {
  artboard: {
    name: "BossBattleButton",
    width: 256,
    height: 256,
  },
  groups: [
    { id: "top_cap_group", x: 128, y: 110 },
    { id: "boss_crest_group", parent: "top_cap_group", x: 0, y: 0 },
    { id: "boss_icon_group", parent: "top_cap_group", x: 0, y: -4 },
  ],
  shapes: [
    // Ambient ground shadow
    {
      id: "base_shadow",
      type: "ellipse",
      x: 128,
      y: 206,
      width: 204,
      height: 50,
      fill: { color: "#2d003660" },
    },
    // Cylinder 3D body (extrusion wall)
    {
      id: "cylinder_base",
      type: "ellipse",
      x: 128,
      y: 154,
      width: 206,
      height: 94,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -47 },
          end: { x: 0, y: 47 },
          stops: [
            { color: "#a855f7", position: 0 },
            { color: "#7e22ce", position: 0.5 },
            { color: "#3b0764", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#2e0854",
        thickness: 3.5,
      },
    },
    // Cylinder mid-connect wall
    {
      id: "cylinder_mid",
      type: "rect",
      x: 128,
      y: 132,
      width: 206,
      height: 48,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -24 },
          end: { x: 0, y: 24 },
          stops: [
            { color: "#c084fc", position: 0 },
            { color: "#6b21a8", position: 1 },
          ],
        },
      },
    },
    // Glossy rim accent highlight (front bottom edge)
    {
      id: "rim_glow",
      type: "ellipse",
      x: 128,
      y: 178,
      width: 188,
      height: 36,
      stroke: {
        color: "#f472b6",
        thickness: 4.5,
      },
    },
    // Left Wing / Horn (behind dome)
    {
      id: "horn_left",
      type: "polygon",
      parent: "boss_crest_group",
      points: [
        { x: -48, y: -20 },
        { x: -75, y: -34, radius: 6 },
        { x: -86, y: -56, radius: 3 },
        { x: -64, y: -42, radius: 6 },
        { x: -38, y: -28 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: -86, y: -56 },
          end: { x: -38, y: -20 },
          stops: [
            { color: "#f5d0fe", position: 0 },
            { color: "#a855f7", position: 0.5 },
            { color: "#6b21a8", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#fdf4ff",
        thickness: 2,
      },
    },
    // Right Wing / Horn (behind dome)
    {
      id: "horn_right",
      type: "polygon",
      parent: "boss_crest_group",
      points: [
        { x: 48, y: -20 },
        { x: 75, y: -34, radius: 6 },
        { x: 86, y: -56, radius: 3 },
        { x: 64, y: -42, radius: 6 },
        { x: 38, y: -28 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: 86, y: -56 },
          end: { x: 38, y: -20 },
          stops: [
            { color: "#f5d0fe", position: 0 },
            { color: "#a855f7", position: 0.5 },
            { color: "#6b21a8", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#fdf4ff",
        thickness: 2,
      },
    },
    // Crown Spikes Crest (behind dome)
    {
      id: "crown_crest",
      type: "polygon",
      parent: "boss_crest_group",
      points: [
        { x: -24, y: -18 },
        { x: -32, y: -38, radius: 3 },
        { x: -14, y: -28 },
        { x: 0, y: -58, radius: 4 },
        { x: 14, y: -28 },
        { x: 32, y: -38, radius: 3 },
        { x: 24, y: -18 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -58 },
          end: { x: 0, y: -18 },
          stops: [
            { color: "#c084fc", position: 0 },
            { color: "#9333ea", position: 0.5 },
            { color: "#581c87", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#f5d0fe",
        thickness: 2,
      },
    },
    // Center peak jewel
    {
      id: "crest_jewel_center",
      type: "ellipse",
      parent: "boss_crest_group",
      x: 0,
      y: -58,
      width: 11,
      height: 11,
      fill: { color: "#fef08a" },
      stroke: { color: "#ffffff", thickness: 1.5 },
    },
    // Left prong jewel
    {
      id: "crest_jewel_left",
      type: "ellipse",
      parent: "boss_crest_group",
      x: -32,
      y: -38,
      width: 8,
      height: 8,
      fill: { color: "#fde047" },
      stroke: { color: "#ffffff", thickness: 1 },
    },
    // Right prong jewel
    {
      id: "crest_jewel_right",
      type: "ellipse",
      parent: "boss_crest_group",
      x: 32,
      y: -38,
      width: 8,
      height: 8,
      fill: { color: "#fde047" },
      stroke: { color: "#ffffff", thickness: 1 },
    },
    // Top cap outer bevel rim
    {
      id: "cap_outer_rim",
      type: "ellipse",
      parent: "top_cap_group",
      x: 0,
      y: 0,
      width: 202,
      height: 148,
      fill: { color: "#b45309" },
    },
    // Top cap main dome surface
    {
      id: "cap_dome",
      type: "ellipse",
      parent: "top_cap_group",
      x: 0,
      y: -2,
      width: 194,
      height: 142,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -71 },
          end: { x: 0, y: 71 },
          stops: [
            { color: "#fef08a", position: 0 },
            { color: "#fbbf24", position: 0.35 },
            { color: "#f59e0b", position: 0.7 },
            { color: "#b45309", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#fde047",
        thickness: 2.5,
      },
    },
    // Top specular glare curve
    {
      id: "specular_highlight",
      type: "ellipse",
      parent: "top_cap_group",
      x: -26,
      y: -38,
      width: 106,
      height: 42,
      rotation: -12,
      opacity: 0.65,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -21 },
          end: { x: 0, y: 21 },
          stops: [
            { color: "#ffffff", position: 0 },
            { color: "#ffffff00", position: 1 },
          ],
        },
      },
    },
    // Boss Crest Shield Shadow
    {
      id: "crest_shield_shadow",
      type: "polygon",
      parent: "boss_icon_group",
      x: 0,
      y: 11,
      points: [
        { x: -28, y: -15, radius: 4 },
        { x: 28, y: -15, radius: 4 },
        { x: 25, y: 6 },
        { x: 0, y: 28, radius: 5 },
        { x: -25, y: 6 },
      ],
      fill: { color: "#3b0764" },
    },
    // Boss Crest Shield Face
    {
      id: "crest_shield_face",
      type: "polygon",
      parent: "boss_icon_group",
      x: 0,
      y: 7,
      points: [
        { x: -28, y: -15, radius: 4 },
        { x: 28, y: -15, radius: 4 },
        { x: 25, y: 6 },
        { x: 0, y: 28, radius: 5 },
        { x: -25, y: 6 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -15 },
          end: { x: 0, y: 28 },
          stops: [
            { color: "#a855f7", position: 0 },
            { color: "#7e22ce", position: 0.5 },
            { color: "#581c87", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#fdf4ff",
        thickness: 2,
      },
    },
    // Central Golden Boss Sparkle / Star Emblem
    {
      id: "boss_star",
      type: "polygon",
      parent: "boss_icon_group",
      x: 0,
      y: 7,
      points: [
        { x: 0, y: -14 },
        { x: 3.5, y: -3.5 },
        { x: 14, y: 0 },
        { x: 3.5, y: 3.5 },
        { x: 0, y: 14 },
        { x: -3.5, y: 3.5 },
        { x: -14, y: 0 },
        { x: -3.5, y: -3.5 },
      ],
      fill: { color: "#fef08a" },
      stroke: {
        color: "#ffffff",
        thickness: 1,
      },
    },
  ],
  animations: createMotionAnimations({ topCapRestY: 110, topCapPressY: 124 }),
  stateMachine: createStateMachine("BossBattleStateMachine"),
};

// -------------------------------------------------------------
// 3. BOSS BATTLE LOCKED BUTTON SPEC (boss-battle-locked.riv matching boss-battle-locked.png)
// -------------------------------------------------------------
const bossBattleLockedSpec = {
  artboard: {
    name: "BossBattleLockedButton",
    width: 256,
    height: 256,
  },
  groups: [
    { id: "top_cap_group", x: 128, y: 110 },
    { id: "locked_boss_crest", parent: "top_cap_group", x: 0, y: 0 },
    { id: "locked_boss_group", parent: "top_cap_group", x: 0, y: -4 },
  ],
  shapes: [
    // Ambient ground shadow
    {
      id: "base_shadow",
      type: "ellipse",
      x: 128,
      y: 206,
      width: 204,
      height: 50,
      fill: { color: "#00000075" },
    },
    // Cylinder 3D body (extrusion wall)
    {
      id: "cylinder_base",
      type: "ellipse",
      x: 128,
      y: 154,
      width: 206,
      height: 94,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -47 },
          end: { x: 0, y: 47 },
          stops: [
            { color: "#33383f", position: 0 },
            { color: "#1e2227", position: 0.6 },
            { color: "#121518", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#0d0f11",
        thickness: 3.5,
      },
    },
    // Cylinder mid-connect wall
    {
      id: "cylinder_mid",
      type: "rect",
      x: 128,
      y: 132,
      width: 206,
      height: 48,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -24 },
          end: { x: 0, y: 24 },
          stops: [
            { color: "#3f4752", position: 0 },
            { color: "#1b1e23", position: 1 },
          ],
        },
      },
    },
    // Glossy bronze rim accent highlight (front bottom edge)
    {
      id: "rim_glow",
      type: "ellipse",
      x: 128,
      y: 178,
      width: 188,
      height: 36,
      stroke: {
        color: "#8c5725",
        thickness: 3.5,
      },
    },
    // Left Wing / Horn in dark forged iron (behind dome)
    {
      id: "horn_left_dark",
      type: "polygon",
      parent: "locked_boss_crest",
      points: [
        { x: -48, y: -20 },
        { x: -75, y: -34, radius: 6 },
        { x: -86, y: -56, radius: 3 },
        { x: -64, y: -42, radius: 6 },
        { x: -38, y: -28 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: -86, y: -56 },
          end: { x: -38, y: -20 },
          stops: [
            { color: "#4b5563", position: 0 },
            { color: "#374151", position: 0.5 },
            { color: "#1f2937", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#8c5725",
        thickness: 2,
      },
    },
    // Right Wing / Horn in dark forged iron (behind dome)
    {
      id: "horn_right_dark",
      type: "polygon",
      parent: "locked_boss_crest",
      points: [
        { x: 48, y: -20 },
        { x: 75, y: -34, radius: 6 },
        { x: 86, y: -56, radius: 3 },
        { x: 64, y: -42, radius: 6 },
        { x: 38, y: -28 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: 86, y: -56 },
          end: { x: 38, y: -20 },
          stops: [
            { color: "#4b5563", position: 0 },
            { color: "#374151", position: 0.5 },
            { color: "#1f2937", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#8c5725",
        thickness: 2,
      },
    },
    // Crown Spikes Crest in dark forged iron (behind dome)
    {
      id: "crown_crest_dark",
      type: "polygon",
      parent: "locked_boss_crest",
      points: [
        { x: -24, y: -18 },
        { x: -32, y: -38, radius: 3 },
        { x: -14, y: -28 },
        { x: 0, y: -58, radius: 4 },
        { x: 14, y: -28 },
        { x: 32, y: -38, radius: 3 },
        { x: 24, y: -18 },
      ],
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -58 },
          end: { x: 0, y: -18 },
          stops: [
            { color: "#4b5563", position: 0 },
            { color: "#374151", position: 0.5 },
            { color: "#1f2937", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#8c5725",
        thickness: 2,
      },
    },
    // Bronze peak jewel
    {
      id: "crest_jewel_center_bronze",
      type: "ellipse",
      parent: "locked_boss_crest",
      x: 0,
      y: -58,
      width: 11,
      height: 11,
      fill: { color: "#b68b56" },
      stroke: { color: "#f5e78f", thickness: 1.5 },
    },
    // Bronze left jewel
    {
      id: "crest_jewel_left_bronze",
      type: "ellipse",
      parent: "locked_boss_crest",
      x: -32,
      y: -38,
      width: 8,
      height: 8,
      fill: { color: "#8c5725" },
      stroke: { color: "#b68b56", thickness: 1 },
    },
    // Bronze right jewel
    {
      id: "crest_jewel_right_bronze",
      type: "ellipse",
      parent: "locked_boss_crest",
      x: 32,
      y: -38,
      width: 8,
      height: 8,
      fill: { color: "#8c5725" },
      stroke: { color: "#b68b56", thickness: 1 },
    },
    // Top cap outer bevel rim
    {
      id: "cap_outer_rim",
      type: "ellipse",
      parent: "top_cap_group",
      x: 0,
      y: 0,
      width: 202,
      height: 148,
      fill: { color: "#181b20" },
    },
    // Top cap main dome surface
    {
      id: "cap_dome",
      type: "ellipse",
      parent: "top_cap_group",
      x: 0,
      y: -2,
      width: 194,
      height: 142,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -71 },
          end: { x: 0, y: 71 },
          stops: [
            { color: "#4b5563", position: 0 },
            { color: "#374151", position: 0.5 },
            { color: "#1f2937", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#6b7280",
        thickness: 2,
      },
    },
    // Top specular glare curve
    {
      id: "specular_highlight",
      type: "ellipse",
      parent: "top_cap_group",
      x: -26,
      y: -38,
      width: 106,
      height: 42,
      rotation: -12,
      opacity: 0.3,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -21 },
          end: { x: 0, y: 21 },
          stops: [
            { color: "#ffffff", position: 0 },
            { color: "#ffffff00", position: 1 },
          ],
        },
      },
    },
    // Diagonal Chain 1
    {
      id: "chain_1",
      type: "rect",
      parent: "locked_boss_group",
      x: 0,
      y: 0,
      width: 144,
      height: 14,
      rotation: -28,
      cornerRadius: 4,
      fill: { color: "#1f2937" },
      stroke: {
        color: "#475569",
        thickness: 2,
      },
    },
    // Diagonal Chain 2
    {
      id: "chain_2",
      type: "rect",
      parent: "locked_boss_group",
      x: 0,
      y: 0,
      width: 144,
      height: 14,
      rotation: 28,
      cornerRadius: 4,
      fill: { color: "#1e242e" },
      stroke: {
        color: "#475569",
        thickness: 2,
      },
    },
    // Lock shackle depth shadow
    {
      id: "boss_shackle_shadow",
      type: "polygon",
      parent: "locked_boss_group",
      closed: false,
      points: [
        { x: -16, y: 5 },
        { x: -16, y: -17, radius: 16 },
        { x: 16, y: -17, radius: 16 },
        { x: 16, y: 5 },
      ],
      stroke: {
        color: "#0f172a",
        thickness: 9.5,
      },
    },
    // Lock shackle face
    {
      id: "boss_shackle_face",
      type: "polygon",
      parent: "locked_boss_group",
      closed: false,
      points: [
        { x: -16, y: 2 },
        { x: -16, y: -20, radius: 16 },
        { x: 16, y: -20, radius: 16 },
        { x: 16, y: 2 },
      ],
      stroke: {
        color: "#e2e8f0",
        thickness: 8,
      },
    },
    // Golden Boss Lock body depth shadow
    {
      id: "boss_lock_shadow",
      type: "rect",
      parent: "locked_boss_group",
      x: 0,
      y: 11,
      width: 58,
      height: 44,
      cornerRadius: 8,
      fill: { color: "#451a03" },
    },
    // Golden Boss Lock body front face
    {
      id: "boss_lock_face",
      type: "rect",
      parent: "locked_boss_group",
      x: 0,
      y: 7,
      width: 56,
      height: 42,
      cornerRadius: 7,
      fill: {
        gradient: {
          type: "linear",
          start: { x: 0, y: -21 },
          end: { x: 0, y: 21 },
          stops: [
            { color: "#fef08a", position: 0 },
            { color: "#f59e0b", position: 0.4 },
            { color: "#b45309", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#ffffff",
        thickness: 1.5,
      },
    },
    // Keyhole circle
    {
      id: "boss_keyhole_circle",
      type: "ellipse",
      parent: "locked_boss_group",
      x: 0,
      y: 4,
      width: 10,
      height: 10,
      fill: { color: "#170e09" },
    },
    // Keyhole slot
    {
      id: "boss_keyhole_slot",
      type: "polygon",
      parent: "locked_boss_group",
      points: [
        { x: -2.5, y: 5 },
        { x: 2.5, y: 5 },
        { x: 4, y: 12, radius: 1 },
        { x: -4, y: 12, radius: 1 },
      ],
      fill: { color: "#170e09" },
    },
  ],
  animations: createMotionAnimations({ topCapRestY: 110, topCapPressY: 122 }),
  stateMachine: createStateMachine("BossBattleLockedStateMachine"),
};

// -------------------------------------------------------------
// GENERATE ALL 3 BUTTONS
// -------------------------------------------------------------
const targets = [
  { name: "locked.riv", spec: lockedSpec },
  { name: "boss-batle.riv", spec: bossBattleSpec },
  { name: "boss-battle-locked.riv", spec: bossBattleLockedSpec },
];

for (const target of targets) {
  const { bytes, warnings } = createRiv(target.spec);
  const outPath = resolve(`apps/jahat_app/assets/world/buttons/${target.name}`);
  writeFileSync(outPath, Buffer.from(bytes));
  console.log(`Generated ${target.name} (${bytes.length} bytes)`);
  if (warnings && warnings.length) {
    console.log(`Warnings for ${target.name}:`, warnings);
  }
}

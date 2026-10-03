import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const rivWriterUrl = pathToFileURL("C:/Users/reza2/AppData/Roaming/npm/node_modules/rive-mcp-server/dist/rivWriter.js").href;
const { createRiv } = await import(rivWriterUrl);

const sceneSpec = {
  artboard: {
    name: "PlayButton",
    width: 256,
    height: 256,
  },
  groups: [
    { id: "top_cap_group", x: 128, y: 110 },
    { id: "play_icon_group", parent: "top_cap_group", x: 4, y: -2 },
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
      fill: { color: "#18002040" },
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
            { color: "#0052cc", position: 0 },
            { color: "#003ba8", position: 0.6 },
            { color: "#00267a", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#001f66",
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
            { color: "#0062eb", position: 0 },
            { color: "#003ea8", position: 1 },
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
        color: "#00e5ff",
        thickness: 4.5,
        cap: "round",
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
      fill: { color: "#0052cc" },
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
            { color: "#38aaff", position: 0 },
            { color: "#0077ff", position: 0.5 },
            { color: "#0055e0", position: 1 },
          ],
        },
      },
      stroke: {
        color: "#52b8ff",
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
      opacity: 0.6,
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
    // 3D Play icon depth shadow
    {
      id: "play_depth",
      type: "polygon",
      parent: "play_icon_group",
      x: 0,
      y: 5,
      points: [
        { x: -20, y: -27, radius: 7 },
        { x: -20, y: 27, radius: 7 },
        { x: 30, y: 0, radius: 7 },
      ],
      fill: { color: "#a0cbfa" },
    },
    // 3D Play icon crisp white face
    {
      id: "play_face",
      type: "polygon",
      parent: "play_icon_group",
      x: 0,
      y: 0,
      points: [
        { x: -20, y: -27, radius: 7 },
        { x: -20, y: 27, radius: 7 },
        { x: 30, y: 0, radius: 7 },
      ],
      fill: { color: "#ffffff" },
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
          target: "top_cap_group",
          property: "y",
          keyframes: [
            { frame: 0, value: 110, easing: "ease-in-out" },
            { frame: 60, value: 107, easing: "ease-in-out" },
            { frame: 120, value: 110, easing: "ease-in-out" },
          ],
        },
        {
          target: "specular_highlight",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.5, easing: "ease-in-out" },
            { frame: 60, value: 0.8, easing: "ease-in-out" },
            { frame: 120, value: 0.5, easing: "ease-in-out" },
          ],
        },
        {
          target: "base_shadow",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0, easing: "ease-in-out" },
            { frame: 60, value: 0.96, easing: "ease-in-out" },
            { frame: 120, value: 1.0, easing: "ease-in-out" },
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
            { frame: 0, value: 110, easing: "ease-in" },
            { frame: 6, value: 124, easing: "linear" },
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
            { frame: 0, value: 124, easing: "ease-out-back" },
            { frame: 14, value: 108, easing: "ease-in-out" },
            { frame: 20, value: 110, easing: "linear" },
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
  ],
  stateMachine: {
    name: "PlayButtonStateMachine",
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
        target: "cap_dome",
        type: "down",
        actions: [{ input: "isPressed", value: true }],
      },
      {
        target: "cap_dome",
        type: "up",
        actions: [{ input: "isPressed", value: false }],
      },
      {
        target: "cap_dome",
        type: "exit",
        actions: [{ input: "isPressed", value: false }],
      },
    ],
  },
};

const { bytes, warnings } = createRiv(sceneSpec);
const outPath = resolve("apps/jahat_app/assets/world/buttons/play.riv");
writeFileSync(outPath, Buffer.from(bytes));

console.log(`Successfully generated ${outPath} (${bytes.length} bytes)`);
if (warnings && warnings.length) {
  console.log("Warnings:", warnings);
}

import { writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const rivWriterUrl = pathToFileURL(
  "C:/Users/reza2/AppData/Roaming/npm/node_modules/rive-mcp-server/dist/rivWriter.js"
).href;
const { createRiv } = await import(rivWriterUrl);

const playwrightUrl = pathToFileURL(
  "C:/Users/reza2/AppData/Roaming/npm/node_modules/rive-mcp-server/node_modules/playwright-core/index.mjs"
).href;
const { chromium } = await import(playwrightUrl);

// ============================================================
// 1. HIGH-QUALITY PNG RESIZING (512x512 with bicubic filtering)
// ============================================================
console.log("Launching headless browser to optimize image assets...");
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const page = await browser.newPage();

async function optimizePng(inputPath, targetSize = 512) {
  const rawBase64 = readFileSync(inputPath).toString("base64");
  const resizedBase64 = await page.evaluate(
    async ({ base64, size }) => {
      const img = new Image();
      await new Promise((r) => {
        img.onload = r;
        img.src = "data:image/png;base64," + base64;
      });
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, size, size);
      return canvas.toDataURL("image/png").split(",")[1];
    },
    { base64: rawBase64, size: targetSize }
  );
  return Buffer.from(resizedBase64, "base64");
}

const playPng = await optimizePng("apps/jahat_app/assets/world/buttons/play.png");
console.log(`✓ play.png optimized (${(playPng.length / 1024).toFixed(1)} KB)`);

const checkedPng = await optimizePng("apps/jahat_app/assets/world/buttons/checked.png");
console.log(`✓ checked.png optimized (${(checkedPng.length / 1024).toFixed(1)} KB)`);

const lockedPng = await optimizePng("apps/jahat_app/assets/world/buttons/locked.png");
console.log(`✓ locked.png optimized (${(lockedPng.length / 1024).toFixed(1)} KB)`);

const bossBattlePng = await optimizePng("apps/jahat_app/assets/world/buttons/boss-batle.png");
console.log(`✓ boss-batle.png optimized (${(bossBattlePng.length / 1024).toFixed(1)} KB)`);

const bossBattleLockedPng = await optimizePng("apps/jahat_app/assets/world/buttons/boss-battle-locked.png");
console.log(`✓ boss-battle-locked.png optimized (${(bossBattleLockedPng.length / 1024).toFixed(1)} KB)`);

const bossBattleCompletedPng = await optimizePng("apps/jahat_app/assets/world/buttons/boss-battle-completed.png");
console.log(`✓ boss-battle-completed.png optimized (${(bossBattleCompletedPng.length / 1024).toFixed(1)} KB)`);

await browser.close();

// ============================================================
// 2. ANIMATION & STATE MACHINE BUILDERS
// ============================================================

function createCylinderMotionAnimations({ pressY = 7, duration = 120 }) {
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
            { frame: half, value: -3, easing: "ease-in-out" },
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
          target: "shadow_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 0.95, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 0.95, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.8 },
            { frame: half, value: 0.6, easing: "ease-in-out" },
            { frame: duration, value: 0.8, easing: "ease-in-out" },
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
          property: "y",
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 10, value: -3, easing: "ease-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.025, easing: "ease-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 1.025, easing: "ease-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 0.94, easing: "ease-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 10, value: 0.94, easing: "ease-out" },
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
            { frame: 6, value: pressY, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 1.06, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 0.93, easing: "ease-in" },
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
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: 1.06, easing: "ease-in" },
          ],
        },
        {
          target: "shadow_group",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 0.8 },
            { frame: 6, value: 1.0, easing: "ease-in" },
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
            { frame: 0, value: pressY },
            { frame: 14, value: -2, easing: "ease-out-back" },
            { frame: 20, value: 0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.06 },
            { frame: 14, value: 0.97, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 0.93 },
            { frame: 14, value: 1.04, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.06 },
            { frame: 14, value: 0.95, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.06 },
            { frame: 14, value: 0.95, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "shadow_group",
          property: "opacity",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 14, value: 0.75, easing: "ease-out" },
            { frame: 20, value: 0.8, easing: "ease-in-out" },
          ],
        },
      ],
    },
  ];
}

function createMedalMotionAnimations({ extraIdleTracks = [], pressScale = 0.92, duration = 120 }) {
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
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 1.03, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: half, value: 1.03, easing: "ease-in-out" },
            { frame: duration, value: 1.0, easing: "ease-in-out" },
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
      duration: 6,
      loop: "oneShot",
      tracks: [
        {
          target: "button_group",
          property: "scaleX",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: pressScale, easing: "ease-in" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: 1.0 },
            { frame: 6, value: pressScale, easing: "ease-in" },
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
            { frame: 0, value: pressScale },
            { frame: 14, value: 1.05, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
        {
          target: "button_group",
          property: "scaleY",
          keyframes: [
            { frame: 0, value: pressScale },
            { frame: 14, value: 1.05, easing: "ease-out-back" },
            { frame: 20, value: 1.0, easing: "ease-in-out" },
          ],
        },
      ],
    },
  ];
}

function createStateMachine(name, hitTargetId = "hit_target") {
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
          { name: "Hover", animation: "hover" },
          { name: "Press", animation: "press" },
          { name: "Release", animation: "release" },
        ],
        transitions: [
          { from: "entry", to: "Idle" },
          { from: "Idle", to: "Hover", condition: { input: "isHovered", value: true } },
          { from: "Hover", to: "Idle", condition: { input: "isHovered", value: false } },
          { from: "Idle", to: "Press", condition: { input: "isPressed", value: true } },
          { from: "Hover", to: "Press", condition: { input: "isPressed", value: true } },
          { from: "Press", to: "Release", condition: { input: "isPressed", value: false } },
          { from: "Release", to: "Idle", exitTimeMs: 333 },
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

// ============================================================
// 3. SCENE SPECIFICATIONS
// ============================================================

// 3.1 PlayButton
const playSpec = {
  artboard: { name: "PlayButton", width: 256, height: 256 },
  groups: [
    { id: "root_group", x: 128, y: 128 },
    { id: "shadow_group", parent: "root_group", x: 0, y: 78 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
  ],
  shapes: [
    {
      id: "ground_shadow",
      type: "ellipse",
      parent: "shadow_group",
      x: 0,
      y: 0,
      width: 196,
      height: 48,
      fill: { color: "#10284838" },
    },
    {
      id: "hit_target",
      type: "ellipse",
      parent: "button_group",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      fill: { color: "#00000001" },
    },
  ],
  images: [
    {
      id: "play_img",
      parent: "button_group",
      bytes: playPng,
      x: 0,
      y: 0,
      scale: 256 / 512,
    },
  ],
  animations: createCylinderMotionAnimations({ pressY: 8, duration: 120 }),
  stateMachine: createStateMachine("PlayButtonStateMachine"),
};

// 3.2 CheckedButton (Completed Roadmap Node)
const checkedSpec = {
  artboard: { name: "CheckedButton", width: 256, height: 256 },
  groups: [
    { id: "root_group", x: 128, y: 128 },
    { id: "shadow_group", parent: "root_group", x: 0, y: 78 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
  ],
  shapes: [
    {
      id: "ground_shadow",
      type: "ellipse",
      parent: "shadow_group",
      x: 0,
      y: 0,
      width: 196,
      height: 48,
      fill: { color: "#10284838" },
    },
    {
      id: "hit_target",
      type: "ellipse",
      parent: "button_group",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      fill: { color: "#00000001" },
    },
  ],
  images: [
    {
      id: "checked_img",
      parent: "button_group",
      bytes: checkedPng,
      x: 0,
      y: 0,
      scale: 256 / 512,
    },
  ],
  animations: createCylinderMotionAnimations({ pressY: 8, duration: 120 }),
  stateMachine: createStateMachine("CheckedButtonStateMachine"),
};

// 3.3 LockedButton
const lockedSpec = {
  artboard: { name: "LockedButton", width: 256, height: 256 },
  groups: [
    { id: "root_group", x: 128, y: 128 },
    { id: "shadow_group", parent: "root_group", x: 0, y: 78 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
  ],
  shapes: [
    {
      id: "ground_shadow",
      type: "ellipse",
      parent: "shadow_group",
      x: 0,
      y: 0,
      width: 196,
      height: 48,
      fill: { color: "#18243038" },
    },
    {
      id: "hit_target",
      type: "ellipse",
      parent: "button_group",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      fill: { color: "#00000001" },
    },
  ],
  images: [
    {
      id: "locked_img",
      parent: "button_group",
      bytes: lockedPng,
      x: 0,
      y: 0,
      scale: 256 / 512,
    },
  ],
  animations: createCylinderMotionAnimations({ pressY: 6, duration: 120 }),
  stateMachine: createStateMachine("LockedButtonStateMachine"),
};

// 3.3 BossBattleButton
const bossBattleSpec = {
  artboard: { name: "BossBattleButton", width: 256, height: 256 },
  groups: [
    { id: "root_group", x: 128, y: 128 },
    { id: "aura_group", parent: "root_group", x: 0, y: 0 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
    { id: "sparkle_group", parent: "root_group", x: 0, y: 0 },
  ],
  shapes: [
    // Soft outer radial aura
    {
      id: "aura_glow_soft",
      type: "ellipse",
      parent: "aura_group",
      x: 0,
      y: 0,
      width: 248,
      height: 248,
      opacity: 0.35,
      fill: {
        gradient: {
          type: "radial",
          start: { x: 0, y: 0 },
          end: { x: 124, y: 124 },
          stops: [
            { color: "#ff80f070", position: 0 },
            { color: "#c084fc35", position: 0.6 },
            { color: "#7c3aed00", position: 1 },
          ],
        },
      },
    },
    // Core radial glow
    {
      id: "aura_glow_core",
      type: "ellipse",
      parent: "aura_group",
      x: 0,
      y: 0,
      width: 216,
      height: 216,
      opacity: 0.4,
      fill: {
        gradient: {
          type: "radial",
          start: { x: 0, y: 0 },
          end: { x: 108, y: 108 },
          stops: [
            { color: "#ffffff60", position: 0 },
            { color: "#e879f930", position: 0.5 },
            { color: "#a855f700", position: 1 },
          ],
        },
      },
    },
    // Magical twinkling star sparkles
    {
      id: "sparkle_tl",
      type: "polygon",
      parent: "sparkle_group",
      x: -74,
      y: -68,
      opacity: 0.8,
      points: [
        { x: 0, y: -6 }, { x: 1.5, y: -1.5 },
        { x: 6, y: 0 }, { x: 1.5, y: 1.5 },
        { x: 0, y: 6 }, { x: -1.5, y: 1.5 },
        { x: -6, y: 0 }, { x: -1.5, y: -1.5 },
      ],
      fill: { color: "#ffffff" },
    },
    {
      id: "sparkle_tr",
      type: "polygon",
      parent: "sparkle_group",
      x: 74,
      y: -68,
      opacity: 0.7,
      points: [
        { x: 0, y: -5 }, { x: 1.2, y: -1.2 },
        { x: 5, y: 0 }, { x: 1.2, y: 1.2 },
        { x: 0, y: 5 }, { x: -1.2, y: 1.2 },
        { x: -5, y: 0 }, { x: -1.2, y: -1.2 },
      ],
      fill: { color: "#ffffff" },
    },
    {
      id: "sparkle_br",
      type: "polygon",
      parent: "sparkle_group",
      x: 82,
      y: 58,
      opacity: 0.6,
      points: [
        { x: 0, y: -4 }, { x: 1, y: -1 },
        { x: 4, y: 0 }, { x: 1, y: 1 },
        { x: 0, y: 4 }, { x: -1, y: 1 },
        { x: -4, y: 0 }, { x: -1, y: -1 },
      ],
      fill: { color: "#ffffff" },
    },
    {
      id: "sparkle_bl",
      type: "polygon",
      parent: "sparkle_group",
      x: -82,
      y: 58,
      opacity: 0.6,
      points: [
        { x: 0, y: -4 }, { x: 1, y: -1 },
        { x: 4, y: 0 }, { x: 1, y: 1 },
        { x: 0, y: 4 }, { x: -1, y: 1 },
        { x: -4, y: 0 }, { x: -1, y: -1 },
      ],
      fill: { color: "#ffffff" },
    },
    {
      id: "hit_target",
      type: "ellipse",
      parent: "button_group",
      x: 0,
      y: 0,
      width: 220,
      height: 220,
      fill: { color: "#00000001" },
    },
  ],
  images: [
    {
      id: "boss_img",
      parent: "button_group",
      bytes: bossBattlePng,
      x: 0,
      y: 0,
      scale: 256 / 512,
    },
  ],
  animations: createMedalMotionAnimations({
    duration: 120,
    pressScale: 0.92,
    extraIdleTracks: [
      {
        target: "aura_group",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 0.96 },
          { frame: 60, value: 1.08, easing: "ease-in-out" },
          { frame: 120, value: 0.96, easing: "ease-in-out" },
        ],
      },
      {
        target: "aura_group",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 0.96 },
          { frame: 60, value: 1.08, easing: "ease-in-out" },
          { frame: 120, value: 0.96, easing: "ease-in-out" },
        ],
      },
      {
        target: "aura_glow_soft",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.25 },
          { frame: 60, value: 0.55, easing: "ease-in-out" },
          { frame: 120, value: 0.25, easing: "ease-in-out" },
        ],
      },
      {
        target: "aura_glow_core",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.3 },
          { frame: 60, value: 0.65, easing: "ease-in-out" },
          { frame: 120, value: 0.3, easing: "ease-in-out" },
        ],
      },
      {
        target: "sparkle_tl",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.2 },
          { frame: 40, value: 0.95, easing: "ease-in-out" },
          { frame: 80, value: 0.1, easing: "ease-in-out" },
          { frame: 120, value: 0.2, easing: "ease-in-out" },
        ],
      },
      {
        target: "sparkle_tr",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.8 },
          { frame: 50, value: 0.15, easing: "ease-in-out" },
          { frame: 90, value: 0.9, easing: "ease-in-out" },
          { frame: 120, value: 0.8, easing: "ease-in-out" },
        ],
      },
      {
        target: "sparkle_br",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.3 },
          { frame: 60, value: 0.85, easing: "ease-in-out" },
          { frame: 120, value: 0.3, easing: "ease-in-out" },
        ],
      },
      {
        target: "sparkle_bl",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.7 },
          { frame: 45, value: 0.15, easing: "ease-in-out" },
          { frame: 100, value: 0.8, easing: "ease-in-out" },
          { frame: 120, value: 0.7, easing: "ease-in-out" },
        ],
      },
    ],
  }),
  stateMachine: createStateMachine("BossBattleStateMachine"),
};

// 3.4 BossBattleLockedButton
const bossBattleLockedSpec = {
  artboard: { name: "BossBattleLockedButton", width: 256, height: 256 },
  groups: [
    { id: "root_group", x: 128, y: 128 },
    { id: "glow_group", parent: "root_group", x: 0, y: 0 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
  ],
  shapes: [
    // Molten chain glow aura behind shield
    {
      id: "chain_glow_soft",
      type: "ellipse",
      parent: "glow_group",
      x: 0,
      y: 0,
      width: 220,
      height: 220,
      opacity: 0.35,
      fill: {
        gradient: {
          type: "radial",
          start: { x: 0, y: 0 },
          end: { x: 110, y: 110 },
          stops: [
            { color: "#f59e0b55", position: 0 },
            { color: "#d9770625", position: 0.6 },
            { color: "#b4530900", position: 1 },
          ],
        },
      },
    },
    {
      id: "hit_target",
      type: "ellipse",
      parent: "button_group",
      x: 0,
      y: 0,
      width: 220,
      height: 220,
      fill: { color: "#00000001" },
    },
  ],
  images: [
    {
      id: "boss_locked_img",
      parent: "button_group",
      bytes: bossBattleLockedPng,
      x: 0,
      y: 0,
      scale: 256 / 512,
    },
  ],
  animations: createMedalMotionAnimations({
    duration: 120,
    pressScale: 0.94,
    extraIdleTracks: [
      {
        target: "chain_glow_soft",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.25 },
          { frame: 60, value: 0.55, easing: "ease-in-out" },
          { frame: 120, value: 0.25, easing: "ease-in-out" },
        ],
      },
      {
        target: "glow_group",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 0.96 },
          { frame: 60, value: 1.05, easing: "ease-in-out" },
          { frame: 120, value: 0.96, easing: "ease-in-out" },
        ],
      },
      {
        target: "glow_group",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 0.96 },
          { frame: 60, value: 1.05, easing: "ease-in-out" },
          { frame: 120, value: 0.96, easing: "ease-in-out" },
        ],
      },
    ],
  }),
  stateMachine: createStateMachine("BossBattleLockedStateMachine"),
};

// 3.5 BossBattleCompletedButton (Victorious Defeated Boss with Sword & Shield)
const bossBattleCompletedSpec = {
  artboard: { name: "BossBattleCompletedButton", width: 256, height: 256 },
  groups: [
    { id: "root_group", x: 128, y: 128 },
    { id: "shadow_group", parent: "root_group", x: 0, y: 78 },
    { id: "button_group", parent: "root_group", x: 0, y: 0 },
  ],
  shapes: [
    {
      id: "ground_shadow",
      type: "ellipse",
      parent: "shadow_group",
      x: 0,
      y: 0,
      width: 196,
      height: 48,
      fill: { color: "#10284838" },
    },
    {
      id: "hit_target",
      type: "ellipse",
      parent: "button_group",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      fill: { color: "#00000001" },
    },
  ],
  images: [
    {
      id: "boss_completed_img",
      parent: "button_group",
      bytes: bossBattleCompletedPng,
      x: 0,
      y: 0,
      scale: 256 / 512,
    },
  ],
  animations: createCylinderMotionAnimations({ pressY: 8, duration: 120 }),
  stateMachine: createStateMachine("BossBattleCompletedStateMachine"),
};

// ============================================================
// 4. GENERATE AND SAVE ALL BUTTONS
// ============================================================
const targets = [
  { name: "play.riv", spec: playSpec },
  { name: "checked.riv", spec: checkedSpec },
  { name: "locked.riv", spec: lockedSpec },
  { name: "boss-batle.riv", spec: bossBattleSpec },
  { name: "boss-battle-locked.riv", spec: bossBattleLockedSpec },
  { name: "boss-battle-completed.riv", spec: bossBattleCompletedSpec },
];

console.log("\nBuilding Rive files...");
for (const target of targets) {
  try {
    const { bytes, warnings } = createRiv(target.spec);
    const outPath = resolve(`apps/jahat_app/assets/world/buttons/${target.name}`);
    writeFileSync(outPath, Buffer.from(bytes));
    console.log(`✅ ${target.name} (${bytes.length} bytes)`);
    if (warnings?.length) console.log(`   ⚠️ Warnings:`, warnings);
  } catch (err) {
    console.error(`❌ ${target.name}: ${err.message}`);
  }
}

console.log("\nDone! All buttons generated successfully.");

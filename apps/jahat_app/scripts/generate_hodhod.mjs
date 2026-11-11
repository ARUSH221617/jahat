/**
 * Generates the production Rive character file (`hodhod.riv` & `hodhod_welcome.riv`)
 * from the authentic 1000x1000 Hodhod SVG vector layers and rigging specification
 * (`docs/hodhod-animations.md` & `public/hodhod*.svg`).
 *
 * Includes all 9 canonical poses + aliases in a unified Rive State Machine:
 * - `wave` (Greeting / Waving)
 * - `jump` (Celebrating / Confetti Jump)
 * - `talk` (Speaking / Lip-sync Teaching)
 * - `curious` (Thinking / Chin Wing)
 * - `reading` (Studying Tablet with Glasses)
 * - `point` (Pointing / Presenting Right)
 * - `thumbsup` (Happy / Thumbs-Up + Wink)
 * - `crest` (Tickle / Excited 9-Feather Crown Fan)
 * - `neutral` (Idle / Calm Breathing with Classic Hoopoe Beak)
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRiv } from "./riv_compiler.mjs";

const DEG = Math.PI / 180;

// Helper to create a 3-node anatomical joint (anchor -> animated joint -> svg un-offset)
function makeJoint(id, parentSvgId, px, py, initialProps = {}) {
  return [
    { id: `${id}_anchor`, parent: parentSvgId, x: px, y: py },
    {
      id,
      parent: `${id}_anchor`,
      x: initialProps.x ?? 0,
      y: initialProps.y ?? 0,
      rotation: initialProps.rotation ?? 0,
      scaleX: initialProps.scaleX ?? 1,
      scaleY: initialProps.scaleY ?? 1,
      opacity: initialProps.opacity ?? 1,
    },
    { id: `${id}_svg`, parent: id, x: -px, y: -py },
  ];
}

// Helper for circle/ellipse SVG path approximation when inside compound paths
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

// ============================================================
// 1. ANATOMICAL JOINT HIERARCHY (1000x1000 Coordinate Space)
// ============================================================
const groups = [
  { id: "stage_root", x: 0, y: 0 },

  // Ground Shadow Joint (pivot 520, 924)
  ...makeJoint("ground_shadow_joint", "stage_root", 520, 924, { opacity: 0.22 }),

  // Confetti Layer Joint (pivot 500, 500)
  ...makeJoint("confetti_joint", "stage_root", 500, 500, { opacity: 0 }),

  // Root Character Joint (pivot 520, 890)
  ...makeJoint("root_joint", "stage_root", 520, 890),

  // Feet Joints
  ...makeJoint("left_foot_joint", "root_joint_svg", 439, 890),
  ...makeJoint("right_foot_joint", "root_joint_svg", 601, 890),

  // Upper Body Joint (pivot 525, 720)
  ...makeJoint("upper_body_joint", "root_joint_svg", 525, 720),

  // 9-Feather Rigged Crown Group (pivot 525, 360)
  ...makeJoint("crest_joint", "upper_body_joint_svg", 525, 360),
];

// Individual Feather Joints (f0..f8 around pivot 525, 380)
for (let i = 0; i < 9; i++) {
  groups.push(...makeJoint(`feather_${i}_joint`, "crest_joint_svg", 525, 380));
}

// Torso, Cheeks, Wings, Face, Eyes, Glasses, Beak
groups.push(
  { id: "torso_group", parent: "upper_body_joint_svg", x: 0, y: 0 },
  { id: "cheeks_group", parent: "upper_body_joint_svg", x: 0, y: 0, opacity: 0.35 },

  // Dynamic Wing Joints
  ...makeJoint("wing_right_rest_joint", "upper_body_joint_svg", 722, 600, { opacity: 1 }),
  ...makeJoint("wing_left_rest_joint", "upper_body_joint_svg", 322, 608, { opacity: 1 }),
  ...makeJoint("wing_left_think_joint", "upper_body_joint_svg", 430, 680, { opacity: 0 }),
  ...makeJoint("wing_right_point_joint", "upper_body_joint_svg", 720, 640, { opacity: 0 }),
  ...makeJoint("wing_left_thumb_joint", "upper_body_joint_svg", 250, 600, { opacity: 0 }),
  ...makeJoint("tablet_wings_joint", "upper_body_joint_svg", 526, 730, { opacity: 0 }),

  // Eyebrows
  ...makeJoint("left_brow_joint", "upper_body_joint_svg", 415, 405),
  { id: "left_brow_normal_group", parent: "left_brow_joint_svg", x: 0, y: 0, opacity: 1 },
  { id: "left_brow_think_group", parent: "left_brow_joint_svg", x: 0, y: 0, opacity: 0 },
  ...makeJoint("right_brow_joint", "upper_body_joint_svg", 635, 405),

  // Left Eye & Pupil
  ...makeJoint("left_eye_joint", "upper_body_joint_svg", 423, 512),
  { id: "left_pupil_group", parent: "left_eye_joint_svg", x: 0, y: 0 },

  // Right Eye, Pupil & Wink
  ...makeJoint("right_eye_joint", "upper_body_joint_svg", 627, 512, { opacity: 1 }),
  { id: "right_pupil_group", parent: "right_eye_joint_svg", x: 0, y: 0 },
  { id: "right_eye_wink_group", parent: "upper_body_joint_svg", x: 0, y: 0, opacity: 0 },

  // Reading Glasses
  { id: "reading_glasses_group", parent: "upper_body_joint_svg", x: 0, y: 0, opacity: 0 },

  // Beak Variants (pivot 527, 522)
  ...makeJoint("beak_joint", "upper_body_joint_svg", 527, 522),
  { id: "beak_smile_group", parent: "beak_joint_svg", x: 0, y: 0, opacity: 1 },
  { id: "beak_closed_group", parent: "beak_joint_svg", x: 0, y: 0, opacity: 0 },
  { id: "beak_side_group", parent: "beak_joint_svg", x: 0, y: 0, opacity: 0 },
  { id: "beak_long_group", parent: "beak_joint_svg", x: 0, y: 0, opacity: 0 }
);

// ============================================================
// 2. VECTOR SHAPES (Painter's Order: Back-to-Front)
// ============================================================
const shapes = [];

// 2.1 Ground Shadow
shapes.push({
  id: "ground_shadow",
  parent: "ground_shadow_joint_svg",
  type: "path",
  d: ellipseToD(520, 924, 185, 24),
  fill: { color: "#0f172a" },
});

// 2.2 Confetti & Sparkles (Active in Jump)
const confettiPaths = [
  { id: "conf_star_tl", d: "M185 95 L185 112 M185 138 L185 155 M155 125 L172 125 M198 125 L215 125 M164 104 L174 114 M196 136 L206 146", stroke: { color: "#ffd166", width: 4, cap: "round" } },
  { id: "conf_star_tr", d: "M805 78 L805 114 M787 96 L823 96", stroke: { color: "#ffffff", width: 4, cap: "round" } },
  { id: "conf_star_bl", d: "M178 628 L178 660 M162 644 L194 644", stroke: { color: "#ffd166", width: 3.5, cap: "round" } },
  { id: "conf_dot_1", d: circleToD(480, 72, 9), fill: { color: "#f4a261" } },
  { id: "conf_dot_2", d: circleToD(295, 122, 7), fill: { color: "#e76f51" } },
  { id: "conf_dot_3", d: circleToD(142, 348, 9), fill: { color: "#4ea8de" } },
  { id: "conf_dot_4", d: circleToD(888, 345, 8), fill: { color: "#4ea8de" } },
  { id: "conf_dot_5", d: circleToD(268, 692, 8), fill: { color: "#e76f51" } },
  { id: "conf_rib_1", d: "M132 225 C145 215 158 235 170 225 L164 242 C152 252 139 232 126 242 Z", fill: { color: "#fa8100" } },
  { id: "conf_rib_2", d: "M895 218 C908 208 920 228 932 218 L926 235 C914 245 902 225 889 235 Z", fill: { color: "#f05a74" } },
  { id: "conf_rib_3", d: "M875 655 L902 668 L892 684 L865 671 Z", fill: { color: "#fa8100" } },
  { id: "conf_rib_4", d: "M822 708 L832 692 L842 708 L832 724 Z", fill: { color: "#ffe5bc" } },
];
for (const c of confettiPaths) {
  shapes.push({
    id: c.id,
    parent: "confetti_joint_svg",
    type: "path",
    d: c.d,
    fill: c.fill,
    stroke: c.stroke,
  });
}

// 2.3 Feet
shapes.push(
  {
    id: "left_foot_base",
    parent: "left_foot_joint_svg",
    type: "path",
    d: "M415.5 862 L462.5 862 C477.688 862 490 874.312 490 889.5 C490 904.688 477.688 917 462.5 917 L415.5 917 C400.312 917 388 904.688 388 889.5 C388 874.312 400.312 862 415.5 862 Z",
    fill: { color: "#fa8100" },
  },
  {
    id: "left_foot_shadow",
    parent: "left_foot_joint_svg",
    type: "path",
    d: "M393 873 C423.667 875.667 454.333 875.667 485 873 L485 864 L393 864 Z",
    fill: { color: "#d46500" },
  },
  {
    id: "right_foot_base",
    parent: "right_foot_joint_svg",
    type: "path",
    d: "M577.5 862 L624.5 862 C639.688 862 652 874.312 652 889.5 C652 904.688 639.688 917 624.5 917 L577.5 917 C562.312 917 550 904.688 550 889.5 C550 874.312 562.312 862 577.5 862 Z",
    fill: { color: "#fa8100" },
  },
  {
    id: "right_foot_shadow",
    parent: "right_foot_joint_svg",
    type: "path",
    d: "M555 873 C585.667 875.667 616.333 875.667 647 873 L647 864 L555 864 Z",
    fill: { color: "#d46500" },
  }
);

// 2.4 9 Individually Rigged Crown Feathers
const featherSpecs = [
  {
    // Feather 0 (Leftmost lower, cf1)
    clip: "M335.134 449.687 C275.134 445.687 222.134 433.687 200.134 413.687 C184.134 398.687 186.134 369.687 212.134 360.687 C242.134 350.687 290.134 373.687 340.134 393.687 Z",
    orange: "M170.134 343.687 L350.134 343.687 L350.134 463.687 L170.134 463.687 Z",
    cream: "M282.134 358.687 C256.134 385.687 254.134 419.687 268.134 455.687 L170.134 455.687 L170.134 343.687 Z",
    black: "M250.134 351.687 C224.134 379.687 222.134 413.687 236.134 451.687 L170.134 451.687 L170.134 343.687 Z",
    spot: null,
    outline: "M335.134 449.687 C275.134 445.687 222.134 433.687 200.134 413.687 C184.134 398.687 186.134 369.687 212.134 360.687 C242.134 350.687 290.134 373.687 340.134 393.687",
  },
  {
    // Feather 1 (cf2)
    clip: "M352.131 414.86 C280.131 390.86 220.131 364.86 194.131 332.86 C174.131 308.86 182.131 270.86 217.131 262.86 C257.131 252.86 317.131 296.86 382.131 340.86 Z",
    orange: "M162.131 245.86 L392.131 245.86 L392.131 430.86 L162.131 430.86 Z",
    cream: "M306.131 278.86 C264.131 305.86 250.131 348.86 258.131 392.86 L162.131 392.86 L162.131 245.86 Z",
    black: "M266.131 260.86 C226.131 286.86 214.131 328.86 222.131 370.86 L162.131 370.86 L162.131 245.86 Z",
    spot: "M322.841 358.855 C331.665 366.8 333.576 379.064 327.109 386.246 C320.642 393.429 308.246 392.811 299.422 384.865 C290.598 376.92 288.687 364.656 295.154 357.474 C301.621 350.291 314.017 350.91 322.841 358.855 Z",
    outline: "M352.131 414.86 C280.131 390.86 220.131 364.86 194.131 332.86 C174.131 308.86 182.131 270.86 217.131 262.86 C257.131 252.86 317.131 296.86 382.131 340.86",
  },
  {
    // Feather 2 (cf3)
    clip: "M395.78 369.978 C325.78 319.978 260.78 275.978 244.78 233.978 C232.78 201.978 254.78 171.978 292.78 177.978 C338.78 185.978 395.78 253.978 452.78 332.978 Z",
    orange: "M220.78 157.978 L460.78 157.978 L460.78 382.978 L220.78 382.978 Z",
    cream: "M386.78 211.978 C336.78 221.978 304.78 257.978 300.78 303.978 L228.78 303.978 L228.78 149.978 Z",
    black: "M344.78 189.978 C294.78 199.978 264.78 233.978 260.78 277.978 L220.78 277.978 L220.78 157.978 Z",
    spot: "M406.368 308.978 C412.72 319.979 410.889 332.927 402.28 337.897 C393.671 342.868 381.543 337.979 375.191 326.978 C368.84 315.978 370.671 303.03 379.28 298.06 C387.889 293.089 400.017 297.978 406.368 308.978 Z",
    outline: "M395.78 369.978 C325.78 319.978 260.78 275.978 244.78 233.978 C232.78 201.978 254.78 171.978 292.78 177.978 C338.78 185.978 395.78 253.978 452.78 332.978",
  },
  {
    // Feather 3 (cf4)
    clip: "M444.847 358.78 C388.847 278.78 340.847 211.78 336.847 167.78 C333.847 131.78 364.847 115.78 400.847 133.78 C440.847 153.78 476.847 248.78 502.847 338.78 Z",
    orange: "M318.847 103.78 L513.847 103.78 L513.847 368.78 L318.847 368.78 Z",
    cream: "M472.847 209.78 C422.847 195.78 380.847 221.78 364.847 265.78 L318.847 265.78 L318.847 103.78 L472.847 103.78 Z",
    black: "M450.847 165.78 C400.847 151.78 358.847 175.78 342.847 219.78 L318.847 219.78 L318.847 103.78 L450.847 103.78 Z",
    spot: "M477.234 301.121 C480.593 313.658 475.532 325.906 465.929 328.479 C456.327 331.052 445.819 322.975 442.46 310.439 C439.101 297.902 444.162 285.654 453.765 283.081 C463.367 280.508 473.874 288.585 477.234 301.121 Z",
    outline: "M444.847 358.78 C388.847 278.78 340.847 211.78 336.847 167.78 C333.847 131.78 364.847 115.78 400.847 133.78 C440.847 153.78 476.847 248.78 502.847 338.78",
  },
  {
    // Feather 4 (Center Crown Feather, cf5)
    clip: "M485.024 345.536 C467.024 255.536 455.024 178.536 465.024 138.536 C475.024 104.536 514.024 100.536 539.024 130.536 C564.024 160.536 574.024 255.536 579.024 345.536 Z",
    orange: "M449.024 95.536 L589.024 95.536 L589.024 355.536 L449.024 355.536 Z",
    cream: "M461.024 234.536 C497.024 192.536 541.024 192.536 573.024 226.536 L584.024 95.536 L449.024 95.536 Z",
    black: "M459.024 182.536 C495.024 142.536 537.024 142.536 567.024 176.536 L584.024 95.536 L449.024 95.536 Z",
    spot: "M547.98 284.28 C548.905 297.503 541.615 308.784 531.698 309.477 C521.781 310.171 512.992 300.014 512.068 286.791 C511.143 273.569 518.433 262.288 528.35 261.594 C538.267 260.901 547.055 271.058 547.98 284.28 Z",
    outline: "M485.024 345.536 C467.024 255.536 455.024 178.536 465.024 138.536 C475.024 104.536 514.024 100.536 539.024 130.536 C564.024 160.536 574.024 255.536 579.024 345.536",
  },
  {
    // Feather 5 (cf6)
    clip: "M564.801 345.536 C568.801 255.536 570.801 175.536 588.801 138.536 C606.801 108.536 644.801 114.536 660.801 152.536 C674.801 186.536 660.801 275.536 647.801 360.536 Z",
    orange: "M557.801 100.536 L682.801 100.536 L682.801 365.536 L557.801 365.536 Z",
    cream: "M562.801 226.536 C600.801 204.536 638.801 214.536 670.801 252.536 L682.801 100.536 L557.801 100.536 Z",
    black: "M566.801 180.536 C604.801 158.536 642.801 168.536 672.801 206.536 L682.801 100.536 L557.801 100.536 Z",
    spot: "M631.626 299.041 C629.82 311.893 620.375 321.191 610.531 319.807 C600.687 318.424 594.17 306.883 595.977 294.031 C597.783 281.178 607.228 271.881 617.072 273.265 C626.916 274.648 633.433 286.189 631.626 299.041 Z",
    outline: "M564.801 345.536 C568.801 255.536 570.801 175.536 588.801 138.536 C606.801 108.536 644.801 114.536 660.801 152.536 C674.801 186.536 660.801 275.536 647.801 360.536",
  },
  {
    // Feather 6 (cf7)
    clip: "M610.356 351.89 C646.356 258.89 684.356 184.89 724.356 162.89 C758.356 144.89 790.356 168.89 786.356 210.89 C782.356 254.89 735.356 314.89 690.356 376.89 Z",
    orange: "M605.356 141.89 L800.356 141.89 L800.356 386.89 L605.356 386.89 Z",
    cream: "M650.356 222.89 C696.356 224.89 732.356 254.89 744.356 302.89 L800.356 302.89 L800.356 141.89 L650.356 141.89 Z",
    black: "M682.356 178.89 C728.356 182.89 760.356 214.89 770.356 262.89 L800.356 262.89 L800.356 141.89 L682.356 141.89 Z",
    spot: "M684.046 325.633 C679.391 337.154 668.145 343.476 658.928 339.752 C649.711 336.028 646.012 323.669 650.667 312.147 C655.322 300.625 666.568 294.304 675.785 298.028 C685.002 301.752 688.701 314.111 684.046 325.633 Z",
    outline: "M610.356 351.89 C646.356 258.89 684.356 184.89 724.356 162.89 C758.356 144.89 790.356 168.89 786.356 210.89 C782.356 254.89 735.356 314.89 690.356 376.89",
  },
  {
    // Feather 7 (cf8)
    clip: "M683.311 349.555 C740.311 291.555 790.311 253.555 823.311 259.555 C852.311 265.555 858.311 303.555 832.311 337.555 C808.311 369.555 763.311 396.555 723.311 421.555 Z",
    orange: "M678.311 246.555 L863.311 246.555 L863.311 431.555 L678.311 431.555 Z",
    cream: "M736.311 273.555 C774.311 297.555 790.311 341.555 780.311 393.555 L863.311 393.555 L863.311 246.555 L736.311 246.555 Z",
    black: "M772.311 255.555 C808.311 281.555 822.311 321.555 814.311 365.555 L863.311 365.555 L863.311 246.555 L772.311 246.555 Z",
    spot: "M751.064 375.547 C744.247 384.93 732.563 388.063 724.967 382.544 C717.372 377.026 716.741 364.946 723.558 355.563 C730.375 346.18 742.059 343.047 749.654 348.566 C757.25 354.084 757.881 366.164 751.064 375.547 Z",
    outline: "M683.311 349.555 C740.311 291.555 790.311 253.555 823.311 259.555 C852.311 265.555 858.311 303.555 832.311 337.555 C808.311 369.555 763.311 396.555 723.311 421.555",
  },
  {
    // Feather 8 (Rightmost lower, cf9)
    clip: "M714.4 400.665 C764.4 374.665 804.4 362.665 827.4 374.665 C846.4 384.665 842.4 416.665 814.4 432.665 C788.4 446.665 750.4 454.665 714.4 460.665 Z",
    orange: "M707.4 359.665 L852.4 359.665 L852.4 469.665 L707.4 469.665 Z",
    cream: "M752.4 376.665 C776.4 400.665 778.4 432.665 762.4 460.665 L852.4 460.665 L852.4 359.665 L752.4 359.665 Z",
    black: "M782.4 366.665 C806.4 390.665 808.4 422.665 792.4 450.665 L852.4 450.665 L852.4 359.665 L782.4 359.665 Z",
    spot: null,
    outline: "M714.4 400.665 C764.4 374.665 804.4 362.665 827.4 374.665 C846.4 384.665 842.4 416.665 814.4 432.665 C788.4 446.665 750.4 454.665 714.4 460.665",
  },
];

// Render order for feathers: outer feathers in back, center feather (4) in front
const featherRenderOrder = [0, 8, 1, 7, 2, 6, 3, 5, 4];
for (const idx of featherRenderOrder) {
  const f = featherSpecs[idx];
  const p = `feather_${idx}_joint_svg`;
  const clipId = `clip_feather_${idx}`;
  shapes.push({
    id: clipId,
    parent: p,
    type: "path",
    d: f.clip,
    fill: { color: "#fa8100" },
  });
  shapes.push({
    id: `feather_${idx}_orange`,
    parent: p,
    type: "path",
    d: f.orange,
    clipBy: clipId,
    fill: { color: "#fa8100" },
  });
  shapes.push({
    id: `feather_${idx}_cream`,
    parent: p,
    type: "path",
    d: f.cream,
    clipBy: clipId,
    fill: { color: "#ffe5bc" },
  });
  shapes.push({
    id: `feather_${idx}_black`,
    parent: p,
    type: "path",
    d: f.black,
    clipBy: clipId,
    fill: { color: "#181a1b" },
  });
  if (f.spot) {
    shapes.push({
      id: `feather_${idx}_spot`,
      parent: p,
      type: "path",
      d: f.spot,
      clipBy: clipId,
      fill: { color: "#181a1b" },
    });
  }
  shapes.push({
    id: `feather_${idx}_outline`,
    parent: p,
    type: "path",
    d: f.outline,
    stroke: { color: "#8c4304", opacity: 0.45, width: 2 },
  });
}

// 2.5 Body Core (Belly, Head Base, Jahat Bandana & Graduation Cap Emblem)
shapes.push(
  {
    id: "belly",
    parent: "torso_group",
    type: "path",
    d: "M322 600 L718 600 L718 795 C718 842 682 868 632 868 L408 868 C358 868 322 842 322 795 Z",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "head_base",
    parent: "torso_group",
    type: "path",
    d: "M382 343 L456 343 C448 332 443 322 444 315 C462 318 482 328 498 340 C506 314 516 294 525 288 C535 294 545 314 552 340 C568 326 584 316 596 313 C598 322 596 333 592 343 L662 343 C702 343 730 370 730 408 L730 595 C670 646 595 674 525 674 C455 674 375 646 314 595 L314 408 C314 370 342 343 382 343 Z",
    fill: { color: "#fa961b" },
  },
  {
    id: "bandana_cloth",
    parent: "torso_group",
    type: "path",
    d: "M328 598 C392 648 462 673 525 673 C588 673 660 645 726 594 L702 648 L542 809 C533 818 519 818 510 809 L350 650 Z",
    fill: { color: "#104b8c" },
    stroke: { color: "#1e2836", width: 2.5, join: "round" },
  },
  {
    id: "bandana_cap_top",
    parent: "torso_group",
    type: "path",
    d: "M528.104 688 L536.179 693.265 L486.8 718.88 L501.531 726.694 L550.719 700.732 L559.337 706.329 L510.867 731.099 L527.194 739.758 L576.031 713.872 L585 718.382 L528.104 748.93 L475.517 720.871 L471 718.458 Z",
    fill: { color: "#ffffff" },
  },
  {
    id: "bandana_cap_tassel",
    parent: "torso_group",
    type: "path",
    d: "M476.65 721.475 L476.65 750.182 C476.65 750.771 476.315 751.314 475.788 751.6 C475.644 751.676 475.501 751.812 475.341 751.947 C474.447 752.868 474.112 754.24 474.623 755.387 C474.91 756.051 475.389 756.624 476.043 757.001 L476.075 757.016 C477.176 757.469 478.469 757.333 479.427 756.624 L479.586 756.473 C479.682 756.382 479.778 756.292 479.858 756.171 C480.943 754.768 480.512 752.777 479.092 751.676 L478.964 751.57 C478.565 751.269 478.341 750.801 478.341 750.318 L478.533 722.44 L476.65 721.429 Z",
    fill: { color: "#ffffff" },
  },
  {
    id: "bandana_cap_base",
    parent: "torso_group",
    type: "path",
    d: "M488.987 734.358 L497.429 739.381 L497.429 754.557 L528.008 770.518 L559.018 754.044 L559.018 739.381 L566.024 734.358 L566.024 759.309 L529.205 778 L526.332 778 L488.987 758.796 Z",
    fill: { color: "#ffffff" },
  }
);

// 2.6 Rosy Cheeks
shapes.push(
  {
    id: "cheek_left",
    parent: "cheeks_group",
    type: "path",
    d: ellipseToD(362, 562, 28, 15),
    fill: { color: "#f43f5e" },
  },
  {
    id: "cheek_right",
    parent: "cheeks_group",
    type: "path",
    d: ellipseToD(688, 562, 28, 15),
    fill: { color: "#f43f5e" },
  }
);

// 2.7 Dynamic Wings
// 2.7a Right Wing Resting
shapes.push(
  {
    id: "clip_wing_right_rest",
    parent: "wing_right_rest_joint_svg",
    type: "path",
    d: "M728 590 C770 618 806 698 808 782 C810 832 778 854 738 842 C698 828 670 758 672 682 C674 630 700 602 728 590 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_right_rest_s1",
    parent: "wing_right_rest_joint_svg",
    type: "path",
    d: "M792 688 C778.667 670.667 765.667 670 753 686 C737.667 666 722.667 665.333 708 684 C694.667 668 680.667 669.333 666 688 L666 748 L815 748 Z",
    clipBy: "clip_wing_right_rest",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_right_rest_s2",
    parent: "wing_right_rest_joint_svg",
    type: "path",
    d: "M805 738 C791.667 719.333 778 718.333 764 735 C748 714.333 732 714 716 734 C701.333 716.667 686 717.333 670 736 L670 796 L815 796 Z",
    clipBy: "clip_wing_right_rest",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_right_rest_s3",
    parent: "wing_right_rest_joint_svg",
    type: "path",
    d: "M810 786 C796.667 768.667 783.667 767.667 771 783 C755.667 763.667 740 763.333 724 782 C710.667 767.333 696.667 768 682 784 L682 836 L815 836 Z",
    clipBy: "clip_wing_right_rest",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_right_rest_s4",
    parent: "wing_right_rest_joint_svg",
    type: "path",
    d: "M810 802 C800 803.333 790 808.667 780 818 C764 800.667 748 800 732 816 C720.667 806.667 709.333 807.333 698 818 L698 865 L815 865 Z",
    clipBy: "clip_wing_right_rest",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_right_rest_outline",
    parent: "wing_right_rest_joint_svg",
    type: "path",
    d: "M728 590 C770 618 806 698 808 782 C810 832 778 854 738 842 C698 828 670 758 672 682 C674 630 700 602 728 590 Z",
    stroke: { color: "#8c4304", opacity: 0.4, width: 2 },
  }
);

// 2.7b Left Wing Resting
shapes.push(
  {
    id: "clip_wing_left_rest",
    parent: "wing_left_rest_joint_svg",
    type: "path",
    d: "M316 590 C274 618 230 698 220 782 C214 832 246 854 288 842 C332 828 368 758 370 682 C372 630 345 602 316 590 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_left_rest_s1",
    parent: "wing_left_rest_joint_svg",
    type: "path",
    d: "M242 688 C256 670.667 269.667 670 283 686 C299 666 314.667 665.333 330 684 C344.667 668 359.667 669.333 375 688 L375 748 L215 748 Z",
    clipBy: "clip_wing_left_rest",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_left_rest_s2",
    parent: "wing_left_rest_joint_svg",
    type: "path",
    d: "M225 738 C239.667 719.333 254.333 718.333 269 735 C286.333 714.333 303.333 714 320 734 C335.333 716.667 351.333 717.333 368 736 L368 796 L215 796 Z",
    clipBy: "clip_wing_left_rest",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_left_rest_s3",
    parent: "wing_left_rest_joint_svg",
    type: "path",
    d: "M218 786 C232 768.667 245.667 767.667 259 783 C275.667 763.667 292.333 763.333 309 782 C323 767.333 337.333 768 352 784 L352 836 L215 836 Z",
    clipBy: "clip_wing_left_rest",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_left_rest_s4",
    parent: "wing_left_rest_joint_svg",
    type: "path",
    d: "M218 802 C228.667 803.333 239 808.667 249 818 C266.333 800.667 283.667 800 301 816 C312.333 806.667 324 807.333 336 818 L336 865 L215 865 Z",
    clipBy: "clip_wing_left_rest",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_left_rest_outline",
    parent: "wing_left_rest_joint_svg",
    type: "path",
    d: "M316 590 C274 618 230 698 220 782 C214 832 246 854 288 842 C332 828 368 758 370 682 C372 630 345 602 316 590 Z",
    stroke: { color: "#8c4304", opacity: 0.4, width: 2 },
  }
);

// 2.7c Thinking Left Wing (Curious Pose)
shapes.push(
  {
    id: "clip_wing_think",
    parent: "wing_left_think_joint_svg",
    type: "path",
    d: "M318 592 C275 630 268 745 318 776 C368 805 462 790 508 725 C532 690 544 635 532 606 C524 588 502 588 492 608 C484 594 466 598 462 618 C452 608 436 616 436 636 C408 665 376 668 358 638 C346 616 334 598 318 592 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_think_s1",
    parent: "wing_left_think_joint_svg",
    type: "path",
    d: "M358 580 C344 625 344 665 362 700 C344 730 344 765 362 805 L412 805 L412 580 Z",
    clipBy: "clip_wing_think",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_think_s2",
    parent: "wing_left_think_joint_svg",
    type: "path",
    d: "M402 580 C388 625 388 665 406 700 C388 730 388 765 406 805 L458 805 L458 580 Z",
    clipBy: "clip_wing_think",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_think_s3",
    parent: "wing_left_think_joint_svg",
    type: "path",
    d: "M446 580 C432 625 432 665 450 700 C432 730 432 765 450 805 L502 805 L502 580 Z",
    clipBy: "clip_wing_think",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_think_s4",
    parent: "wing_left_think_joint_svg",
    type: "path",
    d: "M488 580 C476 620 476 655 492 690 C476 720 476 755 492 805 L555 805 L555 580 Z",
    clipBy: "clip_wing_think",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_think_outline",
    parent: "wing_left_think_joint_svg",
    type: "path",
    d: "M318 592 C275 630 268 745 318 776 C368 805 462 790 508 725 C532 690 544 635 532 606 C524 588 502 588 492 608 C484 594 466 598 462 618 C452 608 436 616 436 636 C408 665 376 668 358 638 C346 616 334 598 318 592 Z",
    stroke: { color: "#8c4304", opacity: 0.45, width: 2.5 },
  }
);

// 2.7d Pointing Right Wing (Point Pose)
shapes.push(
  {
    id: "clip_wing_point",
    parent: "wing_right_point_joint_svg",
    type: "path",
    d: "M718 602 C770 596 848 576 924 550 C946 542 958 558 942 574 C926 590 906 598 892 602 C914 606 922 628 900 640 C912 650 908 672 886 680 C840 698 776 706 718 696 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_point_s1",
    parent: "wing_right_point_joint_svg",
    type: "path",
    d: "M815 540 C802 568 804 592 818 615 C804 638 804 668 820 705 L872 705 C856 668 856 638 870 615 C856 592 854 568 868 540 Z",
    clipBy: "clip_wing_point",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_point_s2",
    parent: "wing_right_point_joint_svg",
    type: "path",
    d: "M895 540 C884 568 886 592 898 615 C886 638 886 668 900 705 L936 705 L936 540 Z",
    clipBy: "clip_wing_point",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_point_outline",
    parent: "wing_right_point_joint_svg",
    type: "path",
    d: "M718 602 C770 596 848 576 924 550 C946 542 958 558 942 574 C926 590 906 598 892 602 C914 606 922 628 900 640 C912 650 908 672 886 680 C840 698 776 706 718 696 Z",
    stroke: { color: "#8c4304", opacity: 0.45, width: 2.5 },
  }
);

// 2.7e Thumbs-Up Left Wing (Thumbsup / Happy Pose)
shapes.push(
  {
    id: "clip_wing_thumb",
    parent: "wing_left_thumb_joint_svg",
    type: "path",
    d: "M322 608 C294 592 268 564 256 516 C250 486 232 478 220 498 C210 516 212 544 218 562 C188 552 166 572 178 598 C162 608 164 634 184 646 C176 662 186 684 208 692 C248 708 292 710 324 696 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "wing_thumb_s1",
    parent: "wing_left_thumb_joint_svg",
    type: "path",
    d: "M160 615 C195 595 235 595 270 615 L315 565 C275 545 235 545 190 565 Z",
    clipBy: "clip_wing_thumb",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_thumb_s2",
    parent: "wing_left_thumb_joint_svg",
    type: "path",
    d: "M185 685 C225 660 270 660 315 680 L335 630 C290 610 245 610 205 635 Z",
    clipBy: "clip_wing_thumb",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "wing_thumb_outline",
    parent: "wing_left_thumb_joint_svg",
    type: "path",
    d: "M322 608 C294 592 268 564 256 516 C250 486 232 478 220 498 C210 516 212 544 218 562 C188 552 166 572 178 598 C162 608 164 634 184 646 C176 662 186 684 208 692 C248 708 292 710 324 696 Z",
    stroke: { color: "#8c4304", opacity: 0.45, width: 2.5 },
  }
);

// 2.7f Tablet & Both Wings (Reading Pose)
shapes.push(
  {
    id: "tablet_body_top",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: roundedRectToD(412, 618, 228, 224, 18),
    fill: { color: "#ffffff" },
    stroke: { color: "#232629", width: 4 },
  },
  {
    id: "tablet_body_back",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: roundedRectToD(412, 630, 228, 216, 16),
    fill: { color: "#4f5459" },
    stroke: { color: "#232629", width: 4 },
  },
  {
    id: "tablet_glare",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M428 842 L624 646 L636 646 L636 830 C636 838 630 842 622 842 Z",
    opacity: 0.65,
    fill: { color: "#3e4347" },
  },
  {
    id: "tablet_logo",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: circleToD(526, 738, 18),
    opacity: 0.6,
    fill: { color: "#8d949b" },
  },
  {
    id: "clip_tablet_wing_l",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M318 592 C258 630 236 725 270 792 C298 846 376 868 434 838 C454 828 462 808 446 796 C464 786 466 764 446 754 C460 740 456 718 434 714 C394 708 368 672 356 632 C348 608 334 596 318 592 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "tablet_wing_l_s1",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M310 590 C295 660 295 740 315 860 L358 860 C338 740 338 660 356 590 Z",
    clipBy: "clip_tablet_wing_l",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "tablet_wing_l_s2",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M385 590 C368 660 368 740 388 860 L428 860 C408 740 408 660 426 590 Z",
    clipBy: "clip_tablet_wing_l",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "tablet_wing_l_outline",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M318 592 C258 630 236 725 270 792 C298 846 376 868 434 838 C454 828 462 808 446 796 C464 786 466 764 446 754 C460 740 456 718 434 714 C394 708 368 672 356 632 C348 608 334 596 318 592 Z",
    stroke: { color: "#8c4304", opacity: 0.45, width: 2.5 },
  },
  {
    id: "clip_tablet_wing_r",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M726 592 C786 630 808 725 774 792 C746 846 668 868 610 838 C590 828 582 808 598 796 C580 786 578 764 598 754 C584 740 588 718 610 714 C650 708 676 672 688 632 C696 608 710 596 726 592 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "tablet_wing_r_s1",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M734 590 C749 660 749 740 729 860 L686 860 C706 740 706 660 688 590 Z",
    clipBy: "clip_tablet_wing_r",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "tablet_wing_r_s2",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M659 590 C676 660 676 740 656 860 L616 860 C636 740 636 660 618 590 Z",
    clipBy: "clip_tablet_wing_r",
    fill: { color: "#ffe5bc" },
  },
  {
    id: "tablet_wing_r_outline",
    parent: "tablet_wings_joint_svg",
    type: "path",
    d: "M726 592 C786 630 808 725 774 792 C746 846 668 868 610 838 C590 828 582 808 598 796 C580 786 578 764 598 754 C584 740 588 718 610 714 C650 708 676 672 688 632 C696 608 710 596 726 592 Z",
    stroke: { color: "#8c4304", opacity: 0.45, width: 2.5 },
  }
);

// 2.8 Eyebrows
shapes.push(
  {
    id: "left_brow_normal",
    parent: "left_brow_normal_group",
    type: "path",
    d: "M366 424 C372 384 424 366 454 398 C458 403 456 411 449 410 C420 402 390 408 372 426 C368 429 365 427 366 424 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "left_brow_think",
    parent: "left_brow_think_group",
    type: "path",
    d: "M368 430 C382 406 426 402 454 418 C458 421 456 429 449 428 C422 420 392 422 374 434 C370 436 367 434 368 430 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "right_brow",
    parent: "right_brow_joint_svg",
    type: "path",
    d: "M685 424 C679 384 627 366 597 398 C593 403 595 411 602 410 C631 402 661 408 679 426 C683 429 686 427 685 424 Z",
    fill: { color: "#181a1b" },
  }
);

// 2.9 Eyes & Pupils
shapes.push(
  // Left Eye
  {
    id: "left_eye_sclera",
    parent: "left_eye_joint_svg",
    type: "path",
    d: "M419 439 L428 439 C457.823 439 482 463.177 482 493 L482 530 C482 559.823 457.823 584 428 584 L419 584 C389.177 584 365 559.823 365 530 L365 493 C365 463.177 389.177 439 419 439 Z",
    fill: { color: "#ffffff" },
    stroke: { color: "#e58917", width: 2 },
  },
  {
    id: "left_pupil_base",
    parent: "left_pupil_group",
    type: "path",
    d: "M434 468 C450.016 468 463 480.984 463 497 L463 524 C463 540.016 450.016 553 434 553 C417.984 553 405 540.016 405 524 L405 497 C405 480.984 417.984 468 434 468 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "left_pupil_hl1",
    parent: "left_pupil_group",
    type: "path",
    d: circleToD(411, 493, 13.5),
    fill: { color: "#ffffff" },
  },
  {
    id: "left_pupil_hl2",
    parent: "left_pupil_group",
    type: "path",
    d: circleToD(445, 534, 5.5),
    opacity: 0.85,
    fill: { color: "#ffffff" },
  },

  // Right Eye
  {
    id: "right_eye_sclera",
    parent: "right_eye_joint_svg",
    type: "path",
    d: "M623 439 L632 439 C661.823 439 686 463.177 686 493 L686 530 C686 559.823 661.823 584 632 584 L623 584 C593.177 584 569 559.823 569 530 L569 493 C569 463.177 593.177 439 623 439 Z",
    fill: { color: "#ffffff" },
    stroke: { color: "#e58917", width: 2 },
  },
  {
    id: "right_pupil_base",
    parent: "right_pupil_group",
    type: "path",
    d: "M620 468 C636.016 468 649 480.984 649 497 L649 524 C649 540.016 636.016 553 620 553 C603.984 553 591 540.016 591 524 L591 497 C591 480.984 603.984 468 620 468 Z",
    fill: { color: "#181a1b" },
  },
  {
    id: "right_pupil_hl1",
    parent: "right_pupil_group",
    type: "path",
    d: circleToD(597, 493, 13.5),
    fill: { color: "#ffffff" },
  },
  {
    id: "right_pupil_hl2",
    parent: "right_pupil_group",
    type: "path",
    d: circleToD(631, 534, 5.5),
    opacity: 0.85,
    fill: { color: "#ffffff" },
  },

  // Winking Right Eye Arc (Thumbsup / Happy Pose)
  {
    id: "right_eye_wink_arc",
    parent: "right_eye_wink_group",
    type: "path",
    d: "M582 524 C602 484 652 484 672 524",
    stroke: { color: "#181a1b", width: 16, cap: "round" },
  }
);

// 2.10 Reading Glasses (Reading Pose)
shapes.push(
  {
    id: "glasses_lens_l",
    parent: "reading_glasses_group",
    type: "path",
    d: circleToD(468, 544, 34),
    fill: { color: "#d8f3dc", opacity: 0.28 },
    stroke: { color: "#282a2c", width: 7 },
  },
  {
    id: "glasses_lens_r",
    parent: "reading_glasses_group",
    type: "path",
    d: circleToD(584, 544, 34),
    fill: { color: "#d8f3dc", opacity: 0.28 },
    stroke: { color: "#282a2c", width: 7 },
  },
  {
    id: "glasses_glare_l",
    parent: "reading_glasses_group",
    type: "path",
    d: "M448 526 L464 516 L474 522 L454 536 Z",
    opacity: 0.65,
    fill: { color: "#ffffff" },
  },
  {
    id: "glasses_glare_r",
    parent: "reading_glasses_group",
    type: "path",
    d: "M564 526 L580 516 L590 522 L570 536 Z",
    opacity: 0.65,
    fill: { color: "#ffffff" },
  },
  {
    id: "glasses_bridge",
    parent: "reading_glasses_group",
    type: "path",
    d: "M502 540 C514 526 538 526 550 540",
    stroke: { color: "#282a2c", width: 6, cap: "round" },
  }
);

// 2.11 Beak Variants
// Variant A: Smile Beak
shapes.push(
  {
    id: "beak_smile_lower",
    parent: "beak_smile_group",
    type: "path",
    d: "M482 566 C482 602 506 632 522 644 C525 646 529 646 532 644 C548 632 572 602 572 566 Z",
    fill: { color: "#2c2f31" },
    stroke: { color: "#202224", width: 2.5, join: "round" },
  },
  {
    id: "beak_smile_throat",
    parent: "beak_smile_group",
    type: "path",
    d: "M490 570 C492 598 510 622 524 633 C526 635 528 635 530 633 C544 622 562 598 564 570 Z",
    fill: { color: "#5e1726" },
  },
  {
    id: "beak_smile_tongue",
    parent: "beak_smile_group",
    type: "path",
    d: "M500 598 C514 586 540 586 554 598 C547 615 536 627 527 633 C518 627 507 615 500 598 Z",
    fill: { color: "#f05a74" },
  },
  {
    id: "beak_smile_upper",
    parent: "beak_smile_group",
    type: "path",
    d: "M527 522 C500 522 480 546 480 570 C502 552 552 552 574 570 C574 546 554 522 527 522 Z",
    fill: { color: "#3b3e40" },
    stroke: { color: "#282a2c", width: 2.5, join: "round" },
  },
  {
    id: "beak_smile_shade",
    parent: "beak_smile_group",
    type: "path",
    d: "M527 522 C528 538 528 556 528 556 C546 556 562 561 574 570 C574 546 554 522 527 522 Z",
    fill: { color: "#323537" },
  },
  {
    id: "beak_smile_ridge",
    parent: "beak_smile_group",
    type: "path",
    d: "M527 525 L527 556",
    stroke: { color: "#4a4e50", width: 2, cap: "round" },
  },
  {
    id: "beak_smile_nostril_l",
    parent: "beak_smile_group",
    type: "path",
    d: ellipseToD(506, 548, 3.2, 6.5, 14),
    fill: { color: "#202224" },
  },
  {
    id: "beak_smile_nostril_r",
    parent: "beak_smile_group",
    type: "path",
    d: ellipseToD(548, 548, 3.2, 6.5, -14),
    fill: { color: "#202224" },
  }
);

// Variant B: Closed Beak
shapes.push(
  {
    id: "beak_closed_base",
    parent: "beak_closed_group",
    type: "path",
    d: "M526 522 C500 522 482 548 482 572 C482 594 506 618 522 632 C525 635 529 635 532 632 C548 618 572 594 572 572 C572 548 552 522 526 522 Z",
    fill: { color: "#3b3e40" },
    stroke: { color: "#282a2c", width: 2.5 },
  },
  {
    id: "beak_closed_shade",
    parent: "beak_closed_group",
    type: "path",
    d: "M526 522 C528 560 528 598 528 634 C530 634 531 633 532 632 C548 618 572 594 572 572 C572 548 552 522 526 522 Z",
    fill: { color: "#323537" },
  },
  {
    id: "beak_closed_ridge",
    parent: "beak_closed_group",
    type: "path",
    d: "M526 525 C527 560 528 595 528 630",
    stroke: { color: "#4a4e50", width: 2, cap: "round" },
  },
  {
    id: "beak_closed_nostril_l",
    parent: "beak_closed_group",
    type: "path",
    d: ellipseToD(505, 554, 3.5, 7, 14),
    fill: { color: "#202224" },
  },
  {
    id: "beak_closed_nostril_r",
    parent: "beak_closed_group",
    type: "path",
    d: ellipseToD(547, 554, 3.5, 7, -14),
    fill: { color: "#202224" },
  }
);

// Variant C: Sideways Speaking Beak
shapes.push(
  {
    id: "beak_side_lower",
    parent: "beak_side_group",
    type: "path",
    d: "M484 568 C482 604 506 634 538 646 C544 648 548 644 548 638 C548 616 554 596 566 582 Z",
    fill: { color: "#2c2f31" },
    stroke: { color: "#202224", width: 2.5, join: "round" },
  },
  {
    id: "beak_side_throat",
    parent: "beak_side_group",
    type: "path",
    d: "M492 574 C492 602 512 626 538 636 C540 616 546 598 556 584 Z",
    fill: { color: "#5e1726" },
  },
  {
    id: "beak_side_tongue",
    parent: "beak_side_group",
    type: "path",
    d: "M502 602 C516 592 534 594 544 606 C542 618 540 628 538 635 C520 628 508 616 502 602 Z",
    fill: { color: "#f05a74" },
  },
  {
    id: "beak_side_upper",
    parent: "beak_side_group",
    type: "path",
    d: "M522 522 C496 522 480 546 482 572 C512 562 556 570 596 594 C600 596 604 592 602 586 C590 548 556 522 522 522 Z",
    fill: { color: "#3b3e40" },
    stroke: { color: "#282a2c", width: 2.5, join: "round" },
  },
  {
    id: "beak_side_shade",
    parent: "beak_side_group",
    type: "path",
    d: "M522 522 C542 544 568 568 598 593 C601 594 603 591 602 586 C590 548 556 522 522 522 Z",
    fill: { color: "#323537" },
  },
  {
    id: "beak_side_ridge",
    parent: "beak_side_group",
    type: "path",
    d: "M524 525 C546 546 570 568 596 588",
    stroke: { color: "#4a4e50", width: 2, cap: "round" },
  },
  {
    id: "beak_side_nostril_l",
    parent: "beak_side_group",
    type: "path",
    d: ellipseToD(506, 550, 3.2, 6.5, 12),
    fill: { color: "#202224" },
  },
  {
    id: "beak_side_nostril_r",
    parent: "beak_side_group",
    type: "path",
    d: ellipseToD(550, 548, 3.2, 6.5, -22),
    fill: { color: "#202224" },
  }
);

// Variant D: Long Natural Hoopoe Beak
shapes.push(
  {
    id: "beak_long_base",
    parent: "beak_long_group",
    type: "path",
    d: "M526 524 C502 524 482 554 482 576 C482 593 496 608 504 634 C512 660 518 694 524 722 C526 729 533 729 535 722 C541 694 546 660 553 634 C560 608 573 593 573 576 C573 554 550 524 526 524 Z",
    fill: { color: "#3b3e40" },
    stroke: { color: "#282a2c", width: 2.5 },
  },
  {
    id: "beak_long_shade",
    parent: "beak_long_group",
    type: "path",
    d: "M526 524 C528 586 530 656 530 727 C532 727 534 725 535 722 C541 694 546 660 553 634 C560 608 573 593 573 576 C573 554 550 524 526 524 Z",
    fill: { color: "#323537" },
  },
  {
    id: "beak_long_ridge",
    parent: "beak_long_group",
    type: "path",
    d: "M526 527 C528 592.333 529.333 657.667 530 723",
    stroke: { color: "#4a4e50", width: 2, cap: "round" },
  },
  {
    id: "beak_long_nostril_l",
    parent: "beak_long_group",
    type: "path",
    d: "M508.366 561.089 C507.364 565.108 504.597 567.878 502.186 567.277 C499.774 566.676 498.632 562.93 499.634 558.911 C500.636 554.892 503.403 552.122 505.814 552.723 C508.226 553.324 509.368 557.07 508.366 561.089 Z",
    fill: { color: "#202224" },
  },
  {
    id: "beak_long_nostril_r",
    parent: "beak_long_group",
    type: "path",
    d: "M552.366 558.911 C553.368 562.93 552.226 566.676 549.814 567.277 C547.403 567.878 544.636 565.108 543.634 561.089 C542.632 557.07 543.774 553.324 546.186 552.723 C548.597 552.122 551.364 554.892 552.366 558.911 Z",
    fill: { color: "#202224" },
  }
);

// Interactive Hit Target covering the mascot stage
shapes.push({
  id: "hodhod_hit_target",
  parent: "stage_root",
  type: "ellipse",
  x: 520,
  y: 540,
  width: 680,
  height: 760,
  fill: { color: "0x00000001" },
});

// ============================================================
// 3. POSE VISIBILITY & RIG HELPERS FOR ALL 9 CANONICAL POSES
// ============================================================
const FAN_ANGLES_DEG = [-14.0, -10.0, -7.0, -3.5, 0.0, 3.5, 7.0, 10.0, 14.0];
const FAN_DY = [-8.0, -10.0, -12.0, -14.0, -16.0, -14.0, -12.0, -10.0, -8.0];

function basePoseVisibilityTracks({
  duration,
  beak = "smile", // smile | closed | side | long
  wings = "rest", // rest | think | point | thumb | tablet
  wink = false,
  glasses = false,
  thinkBrow = false,
  confetti = 0,
  cheekOpacity = 0.35,
  fannedCrown = true,
  pupilLeftX = 0,
  pupilLeftY = 0,
  pupilRightX = 0,
  pupilRightY = 0,
  enableBlink = true,
}) {
  const holdKf = (val) => [
    { frame: 0, value: val, hold: true },
    { frame: duration, value: val, hold: true },
  ];

  const tracks = [
    // Beak visibility
    { target: "beak_smile_group", property: "opacity", keyframes: holdKf(beak === "smile" ? 1 : 0) },
    { target: "beak_closed_group", property: "opacity", keyframes: holdKf(beak === "closed" ? 1 : 0) },
    { target: "beak_side_group", property: "opacity", keyframes: holdKf(beak === "side" ? 1 : 0) },
    { target: "beak_long_group", property: "opacity", keyframes: holdKf(beak === "long" ? 1 : 0) },

    // Wings visibility
    {
      target: "wing_left_rest_joint",
      property: "opacity",
      keyframes: holdKf(wings === "rest" || wings === "point" ? 1 : 0),
    },
    {
      target: "wing_right_rest_joint",
      property: "opacity",
      keyframes: holdKf(wings === "rest" || wings === "think" || wings === "thumb" ? 1 : 0),
    },
    { target: "wing_left_think_joint", property: "opacity", keyframes: holdKf(wings === "think" ? 1 : 0) },
    { target: "wing_right_point_joint", property: "opacity", keyframes: holdKf(wings === "point" ? 1 : 0) },
    { target: "wing_left_thumb_joint", property: "opacity", keyframes: holdKf(wings === "thumb" ? 1 : 0) },
    { target: "tablet_wings_joint", property: "opacity", keyframes: holdKf(wings === "tablet" ? 1 : 0) },

    // Wink & Glasses & Brow
    { target: "right_eye_joint", property: "opacity", keyframes: holdKf(wink ? 0 : 1) },
    { target: "right_eye_wink_group", property: "opacity", keyframes: holdKf(wink ? 1 : 0) },
    { target: "reading_glasses_group", property: "opacity", keyframes: holdKf(glasses ? 1 : 0) },
    { target: "left_brow_normal_group", property: "opacity", keyframes: holdKf(thinkBrow ? 0 : 1) },
    { target: "left_brow_think_group", property: "opacity", keyframes: holdKf(thinkBrow ? 1 : 0) },

    // Cheeks & Confetti
    { target: "cheeks_group", property: "opacity", keyframes: holdKf(cheekOpacity) },
    { target: "confetti_joint", property: "opacity", keyframes: holdKf(confetti) },

    // Pupil default gaze
    { target: "left_pupil_group", property: "x", keyframes: holdKf(pupilLeftX) },
    { target: "left_pupil_group", property: "y", keyframes: holdKf(pupilLeftY) },
    { target: "right_pupil_group", property: "x", keyframes: holdKf(pupilRightX) },
    { target: "right_pupil_group", property: "y", keyframes: holdKf(pupilRightY) },
  ];

  // 9 Crown Feathers base fan
  for (let i = 0; i < 9; i++) {
    const rad = fannedCrown ? FAN_ANGLES_DEG[i] * DEG : 0;
    const dy = fannedCrown ? FAN_DY[i] : 0;
    tracks.push(
      { target: `feather_${i}_joint`, property: "rotation", keyframes: holdKf(rad) },
      { target: `feather_${i}_joint`, property: "y", keyframes: holdKf(dy) }
    );
  }

  // Natural Eyelid Blink mid-cycle
  if (enableBlink && duration >= 60) {
    const bStart = Math.floor(duration * 0.46);
    const bMid = bStart + 4;
    const bEnd = bStart + 9;
    const blinkKfs = [
      { frame: 0, value: 1.0, hold: true },
      { frame: bStart, value: 1.0, easing: "ease-in" },
      { frame: bMid, value: 0.08, easing: "ease-out" },
      { frame: bEnd, value: 1.0, hold: true },
      { frame: duration, value: 1.0 },
    ];
    tracks.push({ target: "left_eye_joint", property: "scaleY", keyframes: blinkKfs });
    if (!wink) {
      tracks.push({ target: "right_eye_joint", property: "scaleY", keyframes: blinkKfs });
    }
  }

  return tracks;
}

// ============================================================
// 4. ALL 9 CANONICAL POSE ANIMATIONS (§3.1 in docs/hodhod-animations.md)
// ============================================================
const animations = [
  // 1. WAVE (greeting, 114 frames @ 60fps = 1900ms full back-and-forth cycle)
  {
    name: "wave",
    fps: 60,
    duration: 114,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 114,
        beak: "smile",
        wings: "rest",
        cheekOpacity: 0.35,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 57, value: -10, easing: "ease-in-out" },
          { frame: 114, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 57, value: 0.985, easing: "ease-in-out" },
          { frame: 114, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 57, value: 1.018, easing: "ease-in-out" },
          { frame: 114, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 94 * DEG },
          { frame: 28, value: 122 * DEG, easing: "ease-in-out" },
          { frame: 57, value: 94 * DEG, easing: "ease-in-out" },
          { frame: 85, value: 122 * DEG, easing: "ease-in-out" },
          { frame: 114, value: 94 * DEG, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 57, value: -5 * DEG, easing: "ease-in-out" },
          { frame: 114, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 57, value: -4, easing: "ease-in-out" },
          { frame: 114, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: -2 * DEG },
          { frame: 57, value: 2.5 * DEG, easing: "ease-in-out" },
          { frame: 114, value: -2 * DEG, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 57, value: 1.035, easing: "ease-in-out" },
          { frame: 114, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 57, value: 1.035, easing: "ease-in-out" },
          { frame: 114, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "left_brow_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 57, value: -10, easing: "ease-in-out" },
          { frame: 114, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "right_brow_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 57, value: -10, easing: "ease-in-out" },
          { frame: 114, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "ground_shadow_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 57, value: 0.91, easing: "ease-in-out" },
          { frame: 114, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "ground_shadow_joint",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.22 },
          { frame: 57, value: 0.15, easing: "ease-in-out" },
          { frame: 114, value: 0.22, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 2. JUMP (celebrating / excited / evolving, 81 frames @ 60fps = 1350ms)
  {
    name: "jump",
    fps: 60,
    duration: 81,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 81,
        beak: "smile",
        wings: "rest",
        confetti: 0.9,
        cheekOpacity: 0.65,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 16, value: 16, easing: "ease-in" },
          { frame: 40, value: -94, easing: "ease-out" },
          { frame: 53, value: -88, easing: "ease-in-out" },
          { frame: 69, value: 12, easing: "ease-in" },
          { frame: 81, value: 0, easing: "ease-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 16, value: 1.08, easing: "ease-in" },
          { frame: 40, value: 0.92, easing: "ease-out" },
          { frame: 53, value: 0.96, easing: "ease-in-out" },
          { frame: 69, value: 1.08, easing: "ease-in" },
          { frame: 81, value: 1.0, easing: "ease-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 16, value: 0.90, easing: "ease-in" },
          { frame: 40, value: 1.12, easing: "ease-out" },
          { frame: 53, value: 1.06, easing: "ease-in-out" },
          { frame: 69, value: 0.94, easing: "ease-in" },
          { frame: 81, value: 1.0, easing: "ease-out" },
        ],
      },
      {
        target: "wing_left_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 20 * DEG },
          { frame: 16, value: 20 * DEG, easing: "ease-in" },
          { frame: 40, value: 126 * DEG, easing: "ease-out" },
          { frame: 53, value: 134 * DEG, easing: "ease-in-out" },
          { frame: 69, value: 15 * DEG, easing: "ease-in" },
          { frame: 81, value: 20 * DEG, easing: "ease-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: -20 * DEG },
          { frame: 16, value: -20 * DEG, easing: "ease-in" },
          { frame: 40, value: -126 * DEG, easing: "ease-out" },
          { frame: 53, value: -134 * DEG, easing: "ease-in-out" },
          { frame: 69, value: -15 * DEG, easing: "ease-in" },
          { frame: 81, value: -20 * DEG, easing: "ease-out" },
        ],
      },
      {
        target: "left_foot_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 16, value: 0 },
          { frame: 40, value: 24 * DEG, easing: "ease-out" },
          { frame: 53, value: 24 * DEG },
          { frame: 69, value: 0, easing: "ease-in" },
          { frame: 81, value: 0 },
        ],
      },
      {
        target: "right_foot_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 16, value: 0 },
          { frame: 40, value: -24 * DEG, easing: "ease-out" },
          { frame: 53, value: -24 * DEG },
          { frame: 69, value: 0, easing: "ease-in" },
          { frame: 81, value: 0 },
        ],
      },
      {
        target: "crest_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.04 },
          { frame: 40, value: 1.09, easing: "ease-out" },
          { frame: 81, value: 1.04, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.04 },
          { frame: 40, value: 1.09, easing: "ease-out" },
          { frame: 81, value: 1.04, easing: "ease-in-out" },
        ],
      },
      {
        target: "confetti_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 0.92 },
          { frame: 45, value: 1.06, easing: "ease-out" },
          { frame: 81, value: 0.92, easing: "ease-in-out" },
        ],
      },
      {
        target: "confetti_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 0.92 },
          { frame: 45, value: 1.06, easing: "ease-out" },
          { frame: 81, value: 0.92, easing: "ease-in-out" },
        ],
      },
      {
        target: "ground_shadow_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 16, value: 1.15, easing: "ease-in" },
          { frame: 45, value: 0.75, easing: "ease-out" },
          { frame: 69, value: 1.10, easing: "ease-in" },
          { frame: 81, value: 1.0, easing: "ease-out" },
        ],
      },
      {
        target: "ground_shadow_joint",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0.22 },
          { frame: 16, value: 0.26, easing: "ease-in" },
          { frame: 45, value: 0.11, easing: "ease-out" },
          { frame: 69, value: 0.24, easing: "ease-in" },
          { frame: 81, value: 0.22, easing: "ease-out" },
        ],
      },
    ],
  },

  // 3. TALK (teaching / lip-sync, 66 frames @ 60fps = 1100ms cycle)
  {
    name: "talk",
    fps: 60,
    duration: 66,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 66,
        beak: "side",
        wings: "rest",
        cheekOpacity: 0.40,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 33, value: -8, easing: "ease-in-out" },
          { frame: 66, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 33, value: 1.015, easing: "ease-in-out" },
          { frame: 66, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 96 * DEG },
          { frame: 16, value: 114 * DEG, easing: "ease-in-out" },
          { frame: 33, value: 96 * DEG, easing: "ease-in-out" },
          { frame: 50, value: 114 * DEG, easing: "ease-in-out" },
          { frame: 66, value: 96 * DEG, easing: "ease-in-out" },
        ],
      },
      {
        target: "beak_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 0.85 },
          { frame: 11, value: 1.10, easing: "ease-in-out" },
          { frame: 22, value: 0.85, easing: "ease-in-out" },
          { frame: 33, value: 1.12, easing: "ease-in-out" },
          { frame: 44, value: 0.86, easing: "ease-in-out" },
          { frame: 55, value: 1.08, easing: "ease-in-out" },
          { frame: 66, value: 0.85, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: -1 * DEG },
          { frame: 33, value: 2 * DEG, easing: "ease-in-out" },
          { frame: 66, value: -1 * DEG, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 4. CURIOUS (thinking / challenge, 108 frames @ 60fps = 1800ms)
  {
    name: "curious",
    fps: 60,
    duration: 108,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 108,
        beak: "closed",
        wings: "think",
        thinkBrow: true,
        cheekOpacity: 0.30,
        pupilLeftX: 16,
        pupilLeftY: -14,
        pupilRightX: 16,
        pupilRightY: -14,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 54, value: -7, easing: "ease-in-out" },
          { frame: 108, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "upper_body_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: -4.5 * DEG },
          { frame: 54, value: -3.3 * DEG, easing: "ease-in-out" },
          { frame: 108, value: -4.5 * DEG, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 54, value: -4 * DEG, easing: "ease-in-out" },
          { frame: 108, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "right_brow_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: -8 },
          { frame: 54, value: -14, easing: "ease-in-out" },
          { frame: 108, value: -8, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: -2.5 * DEG },
          { frame: 54, value: -1.0 * DEG, easing: "ease-in-out" },
          { frame: 108, value: -2.5 * DEG, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 5. READING (studying tablet with glasses, 96 frames @ 60fps = 1600ms)
  {
    name: "reading",
    fps: 60,
    duration: 96,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 96,
        beak: "closed",
        wings: "tablet",
        glasses: true,
        cheekOpacity: 0.30,
        pupilLeftX: 10,
        pupilLeftY: 20,
        pupilRightX: -10,
        pupilRightY: 20,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 48, value: -7, easing: "ease-in-out" },
          { frame: 96, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 48, value: 1.012, easing: "ease-in-out" },
          { frame: 96, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "tablet_wings_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 48, value: -4, easing: "ease-in-out" },
          { frame: 96, value: 0, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 6. POINT (presenting / guiding right, 90 frames @ 60fps = 1500ms)
  {
    name: "point",
    fps: 60,
    duration: 90,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 90,
        beak: "side",
        wings: "point",
        cheekOpacity: 0.40,
        pupilLeftX: 12,
        pupilLeftY: 0,
        pupilRightX: 12,
        pupilRightY: 0,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 45, value: -9, easing: "ease-in-out" },
          { frame: 90, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.015 },
          { frame: 45, value: 1.0, easing: "ease-in-out" },
          { frame: 90, value: 1.015, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 15 * DEG },
          { frame: 45, value: 20 * DEG, easing: "ease-in-out" },
          { frame: 90, value: 15 * DEG, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_point_joint",
        property: "x",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 45, value: 6, easing: "ease-in-out" },
          { frame: 90, value: 0, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 7. THUMBSUP (happy / approving + wink, 84 frames @ 60fps = 1400ms)
  {
    name: "thumbsup",
    fps: 60,
    duration: 84,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 84,
        beak: "smile",
        wings: "thumb",
        wink: true,
        cheekOpacity: 0.60,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 42, value: -12, easing: "ease-in-out" },
          { frame: 84, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 42, value: 1.02, easing: "ease-in-out" },
          { frame: 84, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_thumb_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 42, value: 1.05, easing: "ease-out-back" },
          { frame: 84, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_thumb_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 42, value: 1.05, easing: "ease-out-back" },
          { frame: 84, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 42, value: -6 * DEG, easing: "ease-in-out" },
          { frame: 84, value: 0, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 8. CREST (tickle / excited crown fan reaction, 60 frames @ 60fps = 1000ms)
  {
    name: "crest",
    fps: 60,
    duration: 60,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 60,
        beak: "smile",
        wings: "rest",
        cheekOpacity: 0.75,
        fannedCrown: true,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 15, value: 10, easing: "ease-in" },
          { frame: 39, value: -36, easing: "ease-out" },
          { frame: 60, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 15, value: 1.05, easing: "ease-in" },
          { frame: 39, value: 0.96, easing: "ease-out" },
          { frame: 60, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 15, value: 0.94, easing: "ease-in" },
          { frame: 39, value: 1.05, easing: "ease-out" },
          { frame: 60, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 94 * DEG },
          { frame: 15, value: 124 * DEG, easing: "ease-in-out" },
          { frame: 45, value: 64 * DEG, easing: "ease-in-out" },
          { frame: 60, value: 94 * DEG, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 30, value: -38 * DEG, easing: "ease-out" },
          { frame: 60, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 30, value: 1.08, easing: "ease-out-back" },
          { frame: 60, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "crest_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 30, value: 1.08, easing: "ease-out-back" },
          { frame: 60, value: 1.0, easing: "ease-in-out" },
        ],
      },
    ],
  },

  // 9. NEUTRAL / IDLE (calm breathing with classic long wild hoopoe beak, 120 frames @ 60fps = 2000ms)
  {
    name: "neutral",
    fps: 60,
    duration: 120,
    loop: "loop",
    tracks: [
      ...basePoseVisibilityTracks({
        duration: 120,
        beak: "long",
        wings: "rest",
        cheekOpacity: 0.25,
        fannedCrown: true,
      }),
      {
        target: "root_joint",
        property: "y",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 60, value: -6, easing: "ease-in-out" },
          { frame: 120, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "root_joint",
        property: "scaleY",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 60, value: 1.012, easing: "ease-in-out" },
          { frame: 120, value: 1.0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_left_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 60, value: 2 * DEG, easing: "ease-in-out" },
          { frame: 120, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "wing_right_rest_joint",
        property: "rotation",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 60, value: -2 * DEG, easing: "ease-in-out" },
          { frame: 120, value: 0, easing: "ease-in-out" },
        ],
      },
      {
        target: "ground_shadow_joint",
        property: "scaleX",
        keyframes: [
          { frame: 0, value: 1.0 },
          { frame: 60, value: 0.95, easing: "ease-in-out" },
          { frame: 120, value: 1.0, easing: "ease-in-out" },
        ],
      },
    ],
  },
];

// ============================================================
// 5. STATE MACHINE SPECIFICATION
// ============================================================
const poseNames = [
  "wave",
  "jump",
  "talk",
  "curious",
  "reading",
  "point",
  "thumbsup",
  "crest",
  "neutral",
];

function cap(s) {
  return s[0].toUpperCase() + s.slice(1);
}

const stateMachine = {
  name: "HodhodStateMachine",
  inputs: [
    // Boolean pose selectors (used by HodhodAnimationWidget)
    ...poseNames.map((p) => ({
      name: `is${cap(p)}`,
      type: "bool",
      initial: p === "wave",
    })),
    // Trigger inputs for imperative firing & web compatibility
    ...poseNames.map((p) => ({ name: p, type: "trigger" })),
    { name: "isPressed", type: "bool", initial: false },
    { name: "isHovered", type: "bool", initial: false },
  ],
  layers: [
    {
      name: "MainLayer",
      states: poseNames.map((p) => ({ name: cap(p), animation: p })),
      transitions: [
        { from: "entry", to: "Wave" },
        // AnyState transitions via boolean inputs or triggers
        ...poseNames.map((p) => ({
          from: "any",
          to: cap(p),
          durationMs: 160,
          condition: { input: `is${cap(p)}`, value: true },
        })),
        ...poseNames.map((p) => ({
          from: "any",
          to: cap(p),
          durationMs: 160,
          condition: { input: p },
        })),
      ],
    },
  ],
  listeners: [
    {
      target: "hodhod_hit_target",
      type: "enter",
      actions: [{ input: "isHovered", value: true }],
    },
    {
      target: "hodhod_hit_target",
      type: "exit",
      actions: [
        { input: "isHovered", value: false },
        { input: "isPressed", value: false },
      ],
    },
    {
      target: "hodhod_hit_target",
      type: "down",
      actions: [{ input: "isPressed", value: true }],
    },
    {
      target: "hodhod_hit_target",
      type: "up",
      actions: [{ input: "isPressed", value: false }],
    },
  ],
};

const hodhodSpec = {
  artboard: { name: "HodhodArtboard", width: 1000, height: 1000 },
  groups,
  shapes,
  animations,
  stateMachine,
};

console.log("Compiling Hodhod Rive character file (9 poses + full anatomical rig)...");
const { bytes } = createRiv(hodhodSpec);
const buf = Buffer.from(bytes);

const outPaths = [
  resolve("apps/jahat_app/assets/images/hodhod.riv"),
  resolve("apps/jahat_app/assets/images/hodhod_welcome.riv"),
  resolve("public/hodhod_welcome.riv"),
  resolve("apps/web/public/hodhod_welcome.riv"),
];

for (const outPath of outPaths) {
  writeFileSync(outPath, buf);
  console.log(`✅ Wrote ${outPath} (${(buf.length / 1024).toFixed(1)} KB)`);
}

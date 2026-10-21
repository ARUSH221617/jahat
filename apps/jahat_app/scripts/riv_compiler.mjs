/**
 * Self-contained Rive v7.0 Binary Compiler (`riv_compiler.mjs`)
 *
 * Compiles declarative vector scenes, SVG path data, clipping masks,
 * linear/radial gradients, keyframe animations, and interactive state machines
 * directly into valid Rive v7 (`.riv`) binary buffers with zero external dependencies.
 */

// Property backing types in Rive v7 TOC:
// 0 = varuint / bool
// 1 = string / bytes
// 2 = float32
// 3 = color32 (0xAARRGGBB)
const PROPERTY_TYPES = {
  4: 1,   // Component.name (string)
  5: 0,   // Component.parentId (uint)
  7: 2,   // Artboard.width (float)
  8: 2,   // Artboard.height (float)
  13: 2,  // TransformComponent.x (float)
  14: 2,  // TransformComponent.y (float)
  15: 2,  // TransformComponent.rotation (float, radians)
  16: 2,  // TransformComponent.scaleX (float)
  17: 2,  // TransformComponent.scaleY (float)
  18: 2,  // WorldTransformComponent.opacity (float)
  20: 2,  // ParametricPath.width (float)
  21: 2,  // ParametricPath.height (float)
  24: 2,  // PathVertex.x (float)
  25: 2,  // PathVertex.y (float)
  26: 2,  // StraightVertex.radius (float)
  32: 0,  // PointsPath.isClosed (uint: 0 or 1)
  33: 2,  // LinearGradient.startY (float)
  34: 2,  // LinearGradient.endX (float)
  35: 2,  // LinearGradient.endY (float)
  37: 3,  // SolidColor.colorValue (color32)
  38: 3,  // GradientStop.colorValue (color32)
  39: 2,  // GradientStop.position (float)
  40: 0,  // ShapePaint.isVisible (uint)
  42: 2,  // LinearGradient.startX (float)
  47: 2,  // Stroke.thickness (float)
  48: 0,  // Stroke.cap (uint: 0=butt, 1=round, 2=square)
  49: 0,  // Stroke.join (uint: 0=miter, 1=round, 2=bevel)
  51: 0,  // KeyedObject.objectId (uint)
  53: 0,  // KeyedProperty.propertyKey (uint)
  55: 1,  // Animation.name / StateMachine.name (string)
  56: 0,  // LinearAnimation.fps (uint)
  57: 0,  // LinearAnimation.duration (uint)
  59: 0,  // LinearAnimation.loopValue (uint: 0=oneShot, 1=loop, 2=pingPong)
  63: 2,  // CubicEaseInterpolator.x1 (float)
  64: 2,  // CubicEaseInterpolator.y1 (float)
  65: 2,  // CubicEaseInterpolator.x2 (float)
  66: 2,  // CubicEaseInterpolator.y2 (float)
  67: 0,  // KeyFrame.frame (uint)
  68: 0,  // InterpolatingKeyFrame.interpolationType (uint: 0=hold, 1=linear, 2=cubic)
  69: 0,  // InterpolatingKeyFrame.interpolatorId (uint)
  70: 2,  // KeyFrameDouble.value (float)
  84: 2,  // CubicDetachedVertex.inRotation (float, radians)
  85: 2,  // CubicDetachedVertex.inDistance (float)
  86: 2,  // CubicDetachedVertex.outRotation (float, radians)
  87: 2,  // CubicDetachedVertex.outDistance (float)
  92: 0,  // ClippingShape.sourceId (uint)
  138: 1, // StateMachineComponent.name (string)
  140: 2, // StateMachineNumber.value (float)
  141: 0, // StateMachineBool.value (uint)
  149: 0, // AnimationState.animationId (uint)
  151: 0, // StateTransition.stateToId (uint)
  152: 0, // StateTransition.flags (uint)
  155: 0, // TransitionPropertyCondition.inputId (uint)
  156: 0, // TransitionValueCondition.opValue (uint)
  158: 0, // StateTransition.duration (uint, ms)
  160: 0, // StateTransition.exitTime (uint, ms)
  203: 1, // Asset.name (string)
  206: 0, // DrawableAsset.assetId (uint)
  207: 2, // DrawableAsset.height (float)
  208: 2, // DrawableAsset.width (float)
  212: 1, // FileAssetContents.bytes (bytes)
  224: 0, // StateMachineListener.targetId (uint)
  225: 0, // StateMachineListener.listenerTypeValue (uint)
  227: 0, // ListenerInputChange.inputId (uint)
  228: 0, // ListenerBoolChange.value (uint)
};

const EASING_PRESETS = {
  "linear": null,
  "hold": null,
  "ease-in-out": [0.42, 0.0, 0.58, 1.0],
  "ease-out": [0.0, 0.0, 0.58, 1.0],
  "ease-in": [0.42, 0.0, 1.0, 1.0],
  "ease-out-back": [0.34, 1.56, 0.64, 1.0],
  "ease-in-back": [0.36, 0.0, 0.66, -0.56],
  "ease-out-cubic": [0.22, 1.0, 0.36, 1.0],
  "spring": [0.05, 0.7, 0.1, 1.0],
  "smooth": [0.4, 0.0, 0.2, 1.0],
};

/**
 * Parses a CSS/hex color string into Rive 32-bit ARGB uint32 (`0xAARRGGBB`).
 * Supports:
 * - `#RGB`
 * - `#RRGGBB` (+ optional `opacity` multiplier 0..1)
 * - `#RRGGBBAA` (standard CSS 8-digit hex where last 2 digits are alpha!)
 * - `0xAARRGGBB` (explicit Rive ARGB hex)
 */
export function parseColorARGB(colorStr, opacityMultiplier = 1.0) {
  if (typeof colorStr === "number") return colorStr >>> 0;
  const s = String(colorStr).trim();
  if (s.startsWith("0x") || s.startsWith("0X")) {
    return parseInt(s.slice(2), 16) >>> 0;
  }
  const hex = s.startsWith("#") ? s.slice(1) : s;
  let r = 0, g = 0, b = 0, a = 255;
  if (hex.length === 3) {
    r = parseInt(hex[0] + hex[0], 16);
    g = parseInt(hex[1] + hex[1], 16);
    b = parseInt(hex[2] + hex[2], 16);
  } else if (hex.length === 6) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else if (hex.length === 8) {
    // Standard CSS #RRGGBBAA -> convert to Rive 0xAARRGGBB
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
    a = parseInt(hex.slice(6, 8), 16);
  }
  a = Math.max(0, Math.min(255, Math.round(a * opacityMultiplier)));
  return (((a & 0xff) << 24) | ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff)) >>> 0;
}

/**
 * Parses an SVG path `d` string into subpaths of Rive vertices (`StraightVertex` or `CubicDetachedVertex`).
 */
export function parseSvgPathToSubpaths(d) {
  const tokenRegex = /([MmLlHhVvCcSsQqTtZz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi;
  const tokens = [];
  let match;
  while ((match = tokenRegex.exec(d)) !== null) {
    tokens.push(match[0]);
  }

  const subpaths = [];
  let currentSegments = [];
  let curX = 0, curY = 0;
  let startX = 0, startY = 0;
  let prevCtrlX = null, prevCtrlY = null;
  let i = 0;
  let cmd = "";

  const isCmd = (t) => /^[MmLlHhVvCcSsQqTtZz]$/.test(t);
  const nextNum = () => parseFloat(tokens[i++]);

  function finishSubpath(closed) {
    if (currentSegments.length === 0) return;
    subpaths.push(segmentsToRiveVertices(currentSegments, closed));
    currentSegments = [];
  }

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    }
    switch (cmd) {
      case "M":
      case "m": {
        finishSubpath(false);
        const nx = nextNum();
        const ny = nextNum();
        curX = cmd === "m" ? curX + nx : nx;
        curY = cmd === "m" ? curY + ny : ny;
        startX = curX;
        startY = curY;
        prevCtrlX = curX;
        prevCtrlY = curY;
        cmd = cmd === "m" ? "l" : "L";
        break;
      }
      case "L":
      case "l": {
        const nx = nextNum();
        const ny = nextNum();
        const x2 = cmd === "l" ? curX + nx : nx;
        const y2 = cmd === "l" ? curY + ny : ny;
        currentSegments.push({
          type: "line",
          x0: curX, y0: curY,
          x1: x2, y1: y2,
        });
        curX = x2;
        curY = y2;
        prevCtrlX = curX;
        prevCtrlY = curY;
        break;
      }
      case "H":
      case "h": {
        const nx = nextNum();
        const x2 = cmd === "h" ? curX + nx : nx;
        currentSegments.push({
          type: "line",
          x0: curX, y0: curY,
          x1: x2, y1: curY,
        });
        curX = x2;
        prevCtrlX = curX;
        prevCtrlY = curY;
        break;
      }
      case "V":
      case "v": {
        const ny = nextNum();
        const y2 = cmd === "v" ? curY + ny : ny;
        currentSegments.push({
          type: "line",
          x0: curX, y0: curY,
          x1: curX, y1: y2,
        });
        curY = y2;
        prevCtrlX = curX;
        prevCtrlY = curY;
        break;
      }
      case "C":
      case "c": {
        const c1x = nextNum(), c1y = nextNum();
        const c2x = nextNum(), c2y = nextNum();
        const nx = nextNum(), ny = nextNum();
        const absC1x = cmd === "c" ? curX + c1x : c1x;
        const absC1y = cmd === "c" ? curY + c1y : c1y;
        const absC2x = cmd === "c" ? curX + c2x : c2x;
        const absC2y = cmd === "c" ? curY + c2y : c2y;
        const x2 = cmd === "c" ? curX + nx : nx;
        const y2 = cmd === "c" ? curY + ny : ny;
        currentSegments.push({
          type: "cubic",
          x0: curX, y0: curY,
          c1x: absC1x, c1y: absC1y,
          c2x: absC2x, c2y: absC2y,
          x1: x2, y1: y2,
        });
        prevCtrlX = absC2x;
        prevCtrlY = absC2y;
        curX = x2;
        curY = y2;
        break;
      }
      case "S":
      case "s": {
        const c2x = nextNum(), c2y = nextNum();
        const nx = nextNum(), ny = nextNum();
        const absC1x = prevCtrlX !== null ? 2 * curX - prevCtrlX : curX;
        const absC1y = prevCtrlY !== null ? 2 * curY - prevCtrlY : curY;
        const absC2x = cmd === "s" ? curX + c2x : c2x;
        const absC2y = cmd === "s" ? curY + c2y : c2y;
        const x2 = cmd === "s" ? curX + nx : nx;
        const y2 = cmd === "s" ? curY + ny : ny;
        currentSegments.push({
          type: "cubic",
          x0: curX, y0: curY,
          c1x: absC1x, c1y: absC1y,
          c2x: absC2x, c2y: absC2y,
          x1: x2, y1: y2,
        });
        prevCtrlX = absC2x;
        prevCtrlY = absC2y;
        curX = x2;
        curY = y2;
        break;
      }
      case "Q":
      case "q": {
        const qx = nextNum(), qy = nextNum();
        const nx = nextNum(), ny = nextNum();
        const absQx = cmd === "q" ? curX + qx : qx;
        const absQy = cmd === "q" ? curY + qy : qy;
        const x2 = cmd === "q" ? curX + nx : nx;
        const y2 = cmd === "q" ? curY + ny : ny;
        const c1x = curX + (2 / 3) * (absQx - curX);
        const c1y = curY + (2 / 3) * (absQy - curY);
        const c2x = x2 + (2 / 3) * (absQx - x2);
        const c2y = y2 + (2 / 3) * (absQy - y2);
        currentSegments.push({
          type: "cubic",
          x0: curX, y0: curY,
          c1x, c1y, c2x, c2y,
          x1: x2, y1: y2,
        });
        prevCtrlX = absQx;
        prevCtrlY = absQy;
        curX = x2;
        curY = y2;
        break;
      }
      case "Z":
      case "z": {
        if (Math.hypot(curX - startX, curY - startY) > 0.01) {
          currentSegments.push({
            type: "line",
            x0: curX, y0: curY,
            x1: startX, y1: startY,
          });
        }
        curX = startX;
        curY = startY;
        finishSubpath(true);
        break;
      }
      default:
        i++;
        break;
    }
  }
  finishSubpath(false);
  return subpaths;
}

function segmentsToRiveVertices(segments, closed) {
  const n = segments.length;
  const vertices = [];
  const hasCubic = segments.some((s) => s.type === "cubic");

  // Build raw anchor points + in/out handle vectors
  const count = closed ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const x = i < n ? segments[i].x0 : segments[n - 1].x1;
    const y = i < n ? segments[i].y0 : segments[n - 1].y1;

    // Incoming segment is segments[i - 1] (or segments[n - 1] if closed and i == 0)
    let inSeg = null;
    if (i > 0) inSeg = segments[i - 1];
    else if (closed) inSeg = segments[n - 1];

    // Outgoing segment is segments[i] (if i < n)
    let outSeg = i < n ? segments[i] : null;

    if (!hasCubic) {
      vertices.push({ kind: "straight", x, y, radius: 0 });
    } else {
      let inDx = 0, inDy = 0;
      if (inSeg && inSeg.type === "cubic") {
        inDx = inSeg.c2x - x;
        inDy = inSeg.c2y - y;
      }
      let outDx = 0, outDy = 0;
      if (outSeg && outSeg.type === "cubic") {
        outDx = outSeg.c1x - x;
        outDy = outSeg.c1y - y;
      }
      const inDist = Math.hypot(inDx, inDy);
      const inRot = inDist > 1e-5 ? Math.atan2(inDy, inDx) : 0;
      const outDist = Math.hypot(outDx, outDy);
      const outRot = outDist > 1e-5 ? Math.atan2(outDy, outDx) : 0;
      vertices.push({
        kind: "cubic",
        x,
        y,
        inRotation: inRot,
        inDistance: inDist,
        outRotation: outRot,
        outDistance: outDist,
      });
    }
  }

  return { isClosed: closed, vertices };
}

function writeVarUint(val) {
  const out = [];
  let v = Math.max(0, Math.floor(Number(val) || 0)) >>> 0;
  while (true) {
    const b = v & 0x7f;
    v >>>= 7;
    if (v > 0) {
      out.push(b | 0x80);
    } else {
      out.push(b);
      break;
    }
  }
  return Buffer.from(out);
}

function writeFloat32(val) {
  const buf = Buffer.alloc(4);
  buf.writeFloatLE(Number(val) || 0, 0);
  return buf;
}

function writeUint32(val) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE((Number(val) || 0) >>> 0, 0);
  return buf;
}

function mapPropertyKey(propName) {
  switch (propName) {
    case "x": return 13;
    case "y": return 14;
    case "rotation": return 15;
    case "scaleX": return 16;
    case "scaleY": return 17;
    case "opacity": return 18;
    case "width": return 20;
    case "height": return 21;
    case "color": return 37;
    case "strokeWidth": return 47;
    default:
      throw new Error(`Unsupported animated property: ${propName}`);
  }
}

/**
 * Compiles a scene specification into a Rive v7 `.riv` binary `Uint8Array`.
 */
export function createRiv(spec) {
  const warnings = [];
  const objs = []; // Array of { typeKey, props: [[pk, val], ...] }

  // 0. Backboard (file-level object, not part of artboard index)
  objs.push({ typeKey: 23, props: [] });

  // Optional file-level ImageAssets (before Artboard)
  const imageAssetMap = new Map();
  if (spec.images && spec.images.length > 0) {
    spec.images.forEach((img, idx) => {
      imageAssetMap.set(img.id, idx);
      objs.push({
        typeKey: 105,
        props: [
          [203, img.id],
          [208, img.width || 512],
          [207, img.height || 512],
        ],
      });
      objs.push({
        typeKey: 106,
        props: [[212, Buffer.isBuffer(img.bytes) ? img.bytes : Buffer.from(img.bytes)]],
      });
    });
  }

  // Artboard objects start here (0-indexed within the Artboard)
  const abObjs = [];
  const idToAbIndex = new Map();

  function addAbObj(typeKey, props, id = null) {
    const abIndex = abObjs.length;
    abObjs.push({ typeKey, props });
    if (id) {
      idToAbIndex.set(id, abIndex);
    }
    return abIndex;
  }

  // 1. Artboard (abIndex = 0)
  const abName = spec.artboard?.name || "Artboard";
  const abWidth = spec.artboard?.width || 500;
  const abHeight = spec.artboard?.height || 500;
  addAbObj(1, [
    [4, abName],
    [7, abWidth],
    [8, abHeight],
  ], "__artboard__");

  // 2. Groups / Nodes (typeKey = 2)
  for (const g of spec.groups || []) {
    const parentIdx = g.parent ? idToAbIndex.get(g.parent) : 0;
    if (parentIdx === undefined) {
      throw new Error(`Unknown parent group "${g.parent}" for group "${g.id}"`);
    }
    const props = [
      [4, g.id],
      [5, parentIdx],
      [13, g.x ?? 0],
      [14, g.y ?? 0],
    ];
    if (g.rotation !== undefined && g.rotation !== 0) props.push([15, g.rotation]);
    if (g.scaleX !== undefined && g.scaleX !== 1) props.push([16, g.scaleX]);
    if (g.scaleY !== undefined && g.scaleY !== 1) props.push([17, g.scaleY]);
    if (g.opacity !== undefined && g.opacity !== 1) props.push([18, g.opacity]);
    addAbObj(2, props, g.id);
  }

  // 3. Optional Image Drawables (typeKey = 100)
  for (const img of spec.images || []) {
    const parentIdx = img.parent ? idToAbIndex.get(img.parent) : 0;
    const assetIdx = imageAssetMap.get(img.id) ?? 0;
    const sx = img.scaleX ?? img.scale ?? 1.0;
    const sy = img.scaleY ?? img.scale ?? 1.0;
    const props = [
      [4, img.id],
      [5, parentIdx],
      [13, img.x ?? 0],
      [14, img.y ?? 0],
      [206, assetIdx],
      [16, sx],
      [17, sy],
    ];
    if (img.opacity !== undefined && img.opacity !== 1) props.push([18, img.opacity]);
    addAbObj(100, props, img.id);
  }

  // 4. Shapes (typeKey = 3)
  // Remember: Rive draws the FIRST shape in the Artboard ON TOP and the LAST shape AT THE BACK.
  // Unless spec.preserveShapeOrder is true, we reverse `spec.shapes` so that authoring in standard
  // painter's order (back-to-front, like SVG) renders back-to-front in Rive!
  const shapesList = spec.preserveShapeOrder
    ? (spec.shapes || [])
    : [...(spec.shapes || [])].reverse();

  const pendingClips = []; // { targetShapeIdx, clipSourceId }

  for (const s of shapesList) {
    const parentIdx = s.parent ? idToAbIndex.get(s.parent) : 0;
    if (parentIdx === undefined) {
      throw new Error(`Unknown parent "${s.parent}" for shape "${s.id}"`);
    }
    const shapeProps = [
      [4, s.id],
      [5, parentIdx],
      [13, s.x ?? 0],
      [14, s.y ?? 0],
    ];
    if (s.rotation !== undefined && s.rotation !== 0) shapeProps.push([15, s.rotation]);
    if (s.scaleX !== undefined && s.scaleX !== 1) shapeProps.push([16, s.scaleX]);
    if (s.scaleY !== undefined && s.scaleY !== 1) shapeProps.push([17, s.scaleY]);
    if (s.opacity !== undefined && s.opacity !== 1) shapeProps.push([18, s.opacity]);

    const shapeIdx = addAbObj(3, shapeProps, s.id);

    if (s.clipBy) {
      pendingClips.push({ targetShapeIdx: shapeIdx, clipSourceId: s.clipBy });
    }

    // Geometry children of Shape
    if (s.type === "ellipse") {
      const elProps = [[5, shapeIdx]];
      if (s.elX) elProps.push([13, s.elX]);
      if (s.elY) elProps.push([14, s.elY]);
      elProps.push([20, s.width ?? 100]);
      elProps.push([21, s.height ?? 100]);
      addAbObj(4, elProps, `${s.id}__path`);
    } else if (s.type === "polygon" || s.points) {
      const pathIdx = addAbObj(16, [
        [5, shapeIdx],
        [32, s.closed === false ? 0 : 1],
      ], `${s.id}__path`);
      for (const pt of s.points || []) {
        if (pt.kind === "cubic") {
          addAbObj(6, [
            [5, pathIdx],
            [24, pt.x ?? 0],
            [25, pt.y ?? 0],
            [84, pt.inRotation ?? 0],
            [85, pt.inDistance ?? 0],
            [86, pt.outRotation ?? 0],
            [87, pt.outDistance ?? 0],
          ]);
        } else {
          const vProps = [
            [5, pathIdx],
            [24, pt.x ?? 0],
            [25, pt.y ?? 0],
          ];
          if (pt.radius) vProps.push([26, pt.radius]);
          addAbObj(5, vProps);
        }
      }
    } else if (s.type === "path" || s.d || s.subpaths) {
      const subpaths = s.subpaths || parseSvgPathToSubpaths(s.d || "");
      const ox = s.originX ?? 0;
      const oy = s.originY ?? 0;
      for (const sp of subpaths) {
        const pathIdx = addAbObj(16, [
          [5, shapeIdx],
          [32, sp.isClosed ? 1 : 0],
        ]);
        for (const v of sp.vertices) {
          const vx = (v.x ?? 0) - ox;
          const vy = (v.y ?? 0) - oy;
          if (v.kind === "cubic") {
            addAbObj(6, [
              [5, pathIdx],
              [24, vx],
              [25, vy],
              [84, v.inRotation ?? 0],
              [85, v.inDistance ?? 0],
              [86, v.outRotation ?? 0],
              [87, v.outDistance ?? 0],
            ]);
          } else {
            const vProps = [
              [5, pathIdx],
              [24, vx],
              [25, vy],
            ];
            if (v.radius) vProps.push([26, v.radius]);
            addAbObj(5, vProps);
          }
        }
      }
    }

    // Fill (typeKey = 20)
    if (s.fill) {
      const fillIdx = addAbObj(20, [[5, shapeIdx]]);
      if (s.fill.gradient) {
        const grad = s.fill.gradient;
        const isRadial = grad.type === "radial";
        const gradIdx = addAbObj(isRadial ? 17 : 22, [
          [5, fillIdx],
          [42, grad.start?.x ?? 0],
          [33, grad.start?.y ?? 0],
          [34, grad.end?.x ?? 100],
          [35, grad.end?.y ?? 100],
        ]);
        for (const stop of grad.stops || []) {
          addAbObj(19, [
            [5, gradIdx],
            [38, parseColorARGB(stop.color, stop.opacity ?? 1.0)],
            [39, stop.position ?? 0],
          ]);
        }
      } else if (s.fill.color) {
        addAbObj(18, [
          [5, fillIdx],
          [37, parseColorARGB(s.fill.color, s.fill.opacity ?? 1.0)],
        ], `${s.id}__fill_color`);
      }
    }

    // Stroke (typeKey = 24)
    if (s.stroke) {
      const capMap = { butt: 0, round: 1, square: 2 };
      const joinMap = { miter: 0, round: 1, bevel: 2 };
      const strokeProps = [
        [5, shapeIdx],
        [47, s.stroke.width ?? 1.0],
      ];
      if (s.stroke.cap !== undefined) {
        strokeProps.push([48, typeof s.stroke.cap === "number" ? s.stroke.cap : (capMap[s.stroke.cap] ?? 1)]);
      }
      if (s.stroke.join !== undefined) {
        strokeProps.push([49, typeof s.stroke.join === "number" ? s.stroke.join : (joinMap[s.stroke.join] ?? 1)]);
      }
      const strokeIdx = addAbObj(24, strokeProps, `${s.id}__stroke`);
      if (s.stroke.gradient) {
        const grad = s.stroke.gradient;
        const isRadial = grad.type === "radial";
        const gradIdx = addAbObj(isRadial ? 17 : 22, [
          [5, strokeIdx],
          [42, grad.start?.x ?? 0],
          [33, grad.start?.y ?? 0],
          [34, grad.end?.x ?? 100],
          [35, grad.end?.y ?? 100],
        ]);
        for (const stop of grad.stops || []) {
          addAbObj(19, [
            [5, gradIdx],
            [38, parseColorARGB(stop.color, stop.opacity ?? 1.0)],
            [39, stop.position ?? 0],
          ]);
        }
      } else if (s.stroke.color) {
        addAbObj(18, [
          [5, strokeIdx],
          [37, parseColorARGB(s.stroke.color, s.stroke.opacity ?? 1.0)],
        ], `${s.id}__stroke_color`);
      }
    }
  }

  // 5. ClippingShapes (typeKey = 42)
  for (const clip of pendingClips) {
    const sourceIdx = idToAbIndex.get(clip.clipSourceId);
    if (sourceIdx === undefined) {
      throw new Error(`Unknown clipBy shape "${clip.clipSourceId}"`);
    }
    addAbObj(42, [
      [5, clip.targetShapeIdx],
      [92, sourceIdx],
    ]);
  }

  // 6. Collect & deduplicate CubicEaseInterpolators (typeKey = 28) across animations
  const interpolatorKeyToAbIndex = new Map();
  function getInterpolatorAbIndex(easing) {
    if (!easing || easing === "linear" || easing === "hold") return null;
    const coords = Array.isArray(easing) ? easing : EASING_PRESETS[easing];
    if (!coords) return null;
    const key = coords.map((n) => Number(n).toFixed(4)).join(",");
    if (!interpolatorKeyToAbIndex.has(key)) {
      const idx = addAbObj(28, [
        [63, coords[0]],
        [64, coords[1]],
        [65, coords[2]],
        [66, coords[3]],
      ]);
      interpolatorKeyToAbIndex.set(key, idx);
    }
    return interpolatorKeyToAbIndex.get(key);
  }

  // Pre-register all interpolators before LinearAnimations so their abIndex is fixed
  for (const anim of spec.animations || []) {
    for (const track of anim.tracks || []) {
      const kfs = track.keyframes || [];
      for (let i = 0; i < kfs.length; i++) {
        // Easing on segment i -> i+1 can be specified on kfs[i+1].easing OR kfs[i].easing
        const segEasing = (i + 1 < kfs.length ? kfs[i + 1].easing : null) || kfs[i].easing;
        if (segEasing) getInterpolatorAbIndex(segEasing);
      }
    }
  }

  // 7. LinearAnimations (typeKey = 31)
  const animNameToIndex = new Map();
  const loopMap = { oneShot: 0, loop: 1, pingPong: 2 };

  (spec.animations || []).forEach((anim, animIdx) => {
    animNameToIndex.set(anim.name, animIdx);
    addAbObj(31, [
      [55, anim.name],
      [56, anim.fps ?? 60],
      [57, anim.duration ?? 60],
      [59, typeof anim.loop === "number" ? anim.loop : (loopMap[anim.loop] ?? 1)],
    ]);

    for (const track of anim.tracks || []) {
      const targetIdx = idToAbIndex.get(track.target);
      if (targetIdx === undefined) {
        throw new Error(`Animation "${anim.name}" references unknown target "${track.target}"`);
      }
      const propKey = typeof track.property === "number" ? track.property : mapPropertyKey(track.property);
      addAbObj(25, [[51, targetIdx]]);
      addAbObj(26, [[53, propKey]]);

      const kfs = track.keyframes || [];
      for (let i = 0; i < kfs.length; i++) {
        const kf = kfs[i];
        const nextKf = i + 1 < kfs.length ? kfs[i + 1] : null;
        // In Rive, interpolationType and interpolatorId on KeyFrame[i] control the curve FROM KeyFrame[i] TO KeyFrame[i+1]!
        const segEasing = nextKf?.easing ?? kf.outEasing ?? null;
        let interpType = 1; // linear
        let interpId = null;
        if (kf.hold || segEasing === "hold") {
          interpType = 0;
        } else if (segEasing && segEasing !== "linear") {
          interpId = getInterpolatorAbIndex(segEasing);
          if (interpId !== null) interpType = 2;
        }
        const kfProps = [[68, interpType]];
        if (kf.frame !== undefined && kf.frame !== 0) {
          kfProps.push([67, kf.frame]);
        }
        if (interpType === 2 && interpId !== null) {
          kfProps.push([69, interpId]);
        }
        kfProps.push([70, kf.value ?? 0]);
        addAbObj(30, kfProps);
      }
    }
  });

  // 8. StateMachine (typeKey = 53)
  if (spec.stateMachine) {
    const sm = spec.stateMachine;
    addAbObj(53, [[55, sm.name || "State Machine 1"]]);

    const inputNameToIndex = new Map();
    const inputNameToType = new Map();
    (sm.inputs || []).forEach((inp, idx) => {
      inputNameToIndex.set(inp.name, idx);
      inputNameToType.set(inp.name, inp.type);
      if (inp.type === "trigger") {
        addAbObj(58, [[138, inp.name]]);
      } else if (inp.type === "bool") {
        addAbObj(59, [
          [138, inp.name],
          [141, inp.initial ? 1 : 0],
        ]);
      } else if (inp.type === "number") {
        addAbObj(56, [
          [138, inp.name],
          [140, inp.initial ?? 0],
        ]);
      }
    });

    for (const layer of sm.layers || []) {
      addAbObj(57, [[138, layer.name || "MainLayer"]]);

      // Map state names to layer state indices:
      // 0 = entry, 1 = any, 2 = exit, 3..N = AnimationStates
      const stateNameToLayerIdx = new Map([
        ["entry", 0],
        ["any", 1],
        ["exit", 2],
      ]);
      (layer.states || []).forEach((st, i) => {
        stateNameToLayerIdx.set(st.name, 3 + i);
      });

      const transitionsByFrom = new Map();
      for (const tr of layer.transitions || []) {
        const list = transitionsByFrom.get(tr.from) || [];
        list.push(tr);
        transitionsByFrom.set(tr.from, list);
      }

      function emitTransitionsFor(stateName) {
        const trs = transitionsByFrom.get(stateName) || [];
        for (const tr of trs) {
          const toIdx = stateNameToLayerIdx.get(tr.to);
          if (toIdx === undefined) {
            throw new Error(`Transition targets unknown state "${tr.to}"`);
          }
          const trProps = [[151, toIdx]];
          if (tr.durationMs) trProps.push([158, tr.durationMs]);
          if (tr.exitTimeMs !== undefined) {
            trProps.push([160, tr.exitTimeMs]);
            trProps.push([152, 4]); // enableExitTime flag
          }
          addAbObj(65, trProps);

          const conds = tr.conditions || (tr.condition ? [tr.condition] : []);
          for (const cond of conds) {
            const inpIdx = inputNameToIndex.get(cond.input);
            const inpType = inputNameToType.get(cond.input);
            if (inpIdx === undefined) {
              throw new Error(`Transition references unknown input "${cond.input}"`);
            }
            if (inpType === "trigger") {
              addAbObj(68, [[155, inpIdx]]);
            } else if (inpType === "bool") {
              addAbObj(71, [
                [155, inpIdx],
                [156, cond.value ? 0 : 1], // 0 = isTrue, 1 = isFalse
              ]);
            }
          }
        }
      }

      // 0: EntryState (63)
      addAbObj(63, []);
      emitTransitionsFor("entry");

      // 1: AnyState (62)
      addAbObj(62, []);
      emitTransitionsFor("any");

      // 2: ExitState (64)
      addAbObj(64, []);
      emitTransitionsFor("exit");

      // 3..N: AnimationStates (61)
      for (const st of layer.states || []) {
        const animIdx = animNameToIndex.get(st.animation);
        if (animIdx === undefined) {
          throw new Error(`State "${st.name}" references unknown animation "${st.animation}"`);
        }
        addAbObj(61, [[149, animIdx]]);
        emitTransitionsFor(st.name);
      }
    }

    // Listeners (typeKey = 114, ListenerBoolChange = 117)
    const listenerTypeMap = { enter: 0, exit: 1, down: 2, up: 3 };
    for (const l of sm.listeners || []) {
      const targetIdx = idToAbIndex.get(l.target);
      if (targetIdx === undefined) {
        throw new Error(`Listener references unknown target "${l.target}"`);
      }
      addAbObj(114, [
        [138, l.target],
        [224, targetIdx],
        [225, listenerTypeMap[l.type] ?? 0],
      ]);
      for (const act of l.actions || []) {
        const inpIdx = inputNameToIndex.get(act.input);
        if (inpIdx === undefined) {
          throw new Error(`Listener action references unknown input "${act.input}"`);
        }
        addAbObj(117, [
          [227, inpIdx],
          [228, act.value ? 1 : 0],
        ]);
      }
    }
  }

  const allObjs = [...objs, ...abObjs];

  // Collect TOC property keys in order of appearance
  const toc = [];
  const tocSet = new Set();
  for (const o of allObjs) {
    for (const [pk] of o.props) {
      if (!tocSet.has(pk)) {
        tocSet.add(pk);
        toc.push(pk);
      }
    }
  }

  // Serialize Rive v7 binary
  const chunks = [
    Buffer.from("RIVE", "ascii"),
    writeVarUint(7), // major
    writeVarUint(0), // minor
    writeVarUint(0), // file_id
  ];

  for (const pk of toc) {
    chunks.push(writeVarUint(pk));
  }
  chunks.push(writeVarUint(0)); // end of TOC

  // 2-bit property backing types (4 properties per uint32)
  for (let i = 0; i < toc.length; i += 4) {
    let bits = 0;
    for (let j = 0; j < 4 && i + j < toc.length; j++) {
      const pk = toc[i + j];
      const ptype = PROPERTY_TYPES[pk];
      if (ptype === undefined) {
        throw new Error(`Unknown property backing type for key ${pk}`);
      }
      bits |= (ptype & 3) << (j * 2);
    }
    chunks.push(writeUint32(bits));
  }

  // Write all objects
  for (const o of allObjs) {
    chunks.push(writeVarUint(o.typeKey));
    for (const [pk, val] of o.props) {
      chunks.push(writeVarUint(pk));
      const ptype = PROPERTY_TYPES[pk];
      if (ptype === 0) {
        chunks.push(writeVarUint(val));
      } else if (ptype === 1) {
        const buf = Buffer.isBuffer(val) ? val : Buffer.from(String(val), "utf-8");
        chunks.push(writeVarUint(buf.length));
        chunks.push(buf);
      } else if (ptype === 2) {
        chunks.push(writeFloat32(val));
      } else if (ptype === 3) {
        chunks.push(writeUint32(val));
      }
    }
    chunks.push(writeVarUint(0)); // end of object properties
  }

  const finalBuffer = Buffer.concat(chunks);
  return { bytes: new Uint8Array(finalBuffer), warnings };
}

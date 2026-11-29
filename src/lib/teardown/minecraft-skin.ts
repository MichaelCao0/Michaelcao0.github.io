import * as THREE from "three";

export type MinecraftSkinId = "naiwa" | "naiwa-laugh" | "nailong" | "steve";

export type MinecraftSkinPreset = {
  id: MinecraftSkinId;
  label: string;
  badge: string;
  src: string | null;
  credit: string;
};

export const MINECRAFT_SKINS: MinecraftSkinPreset[] = [
  {
    id: "naiwa",
    label: "奶蛙",
    badge: "Naiwa 64×64 · 3D Belly",
    src: "/skins/naiwa-classic.png",
    credit: "LittleSkin #910454 (bbxiaoyuan)",
  },
  {
    id: "naiwa-laugh",
    label: "咧嘴奶蛙",
    badge: "Grinning Naiwa · 64×64",
    src: "/skins/naiwa-laugh.png",
    credit: "LittleSkin #928924 (Lubaba007)",
  },
  {
    id: "nailong",
    label: "奶龙",
    badge: "Nailong 64×64 · 3D Tail",
    src: "/skins/nailong.png",
    credit: "MCSkin #65665 (i914900K)",
  },
  {
    id: "steve",
    label: "Steve",
    badge: "Classic Steve · 64×64",
    src: null,
    credit: "Procedural Classic 64×64",
  },
];

// 1 Minecraft pixel = 0.0625 m (16 px per 1.0 m block, total character height 32 px = 2.00 m)
export const MC_PX = 0.0625;

export type BodyPartUVSpec = {
  innerSize: [number, number, number];
  innerUV: [number, number, number, number, number];
  outerSize: [number, number, number];
  outerUV: [number, number, number, number, number];
};

/**
 * Exact Minecraft 64x64 Classic Steve (4px arms) part sizes (in px) & UV origins.
 * Character faces +Z:
 *  - Character's Right limb is on -X (viewer's left)
 *  - Character's Left limb is on +X (viewer's right)
 */
export const MC_BODY_SPECS: Record<
  "head" | "torso" | "charRightArm" | "charLeftArm" | "charRightLeg" | "charLeftLeg",
  BodyPartUVSpec
> = {
  head: {
    innerSize: [8, 8, 8],
    innerUV: [0, 0, 8, 8, 8],
    outerSize: [9, 9, 9],
    outerUV: [32, 0, 8, 8, 8],
  },
  torso: {
    innerSize: [8, 12, 4],
    innerUV: [16, 16, 8, 12, 4],
    outerSize: [8.5, 12.5, 4.5],
    outerUV: [16, 32, 8, 12, 4],
  },
  charRightArm: {
    innerSize: [4, 12, 4],
    innerUV: [40, 16, 4, 12, 4],
    outerSize: [4.5, 12.5, 4.5],
    outerUV: [40, 32, 4, 12, 4],
  },
  charLeftArm: {
    innerSize: [4, 12, 4],
    innerUV: [32, 48, 4, 12, 4],
    outerSize: [4.5, 12.5, 4.5],
    outerUV: [48, 48, 4, 12, 4],
  },
  charRightLeg: {
    innerSize: [4, 12, 4],
    innerUV: [0, 16, 4, 12, 4],
    outerSize: [4.5, 12.5, 4.5],
    outerUV: [0, 32, 4, 12, 4],
  },
  charLeftLeg: {
    innerSize: [4, 12, 4],
    innerUV: [16, 48, 4, 12, 4],
    outerSize: [4.5, 12.5, 4.5],
    outerUV: [0, 48, 4, 12, 4],
  },
};

/**
 * Maps standard Minecraft 64×64 skin UV rectangles onto a Three.js BoxGeometry.
 * Ported from bs-community/skinview3d (MIT), accounting for WebGL bottom-left V origin
 * and Three.js BoxGeometry's [+X, -X, +Y, -Y, +Z, -Z] face ordering & -Y flip.
 */
export function setMinecraftBoxUVs(
  box: THREE.BoxGeometry,
  u: number,
  v: number,
  w: number,
  h: number,
  d: number,
): THREE.BoxGeometry {
  const rect = (x1: number, y1: number, x2: number, y2: number): [number, number][] => [
    [x1 / 64, 1 - y2 / 64], // 0: bottom-left
    [x2 / 64, 1 - y2 / 64], // 1: bottom-right
    [x2 / 64, 1 - y1 / 64], // 2: top-right
    [x1 / 64, 1 - y1 / 64], // 3: top-left
  ];

  const top = rect(u + d, v, u + w + d, v + d);
  const bottom = rect(u + w + d, v, u + w * 2 + d, v + d);
  const rightSide = rect(u, v + d, u + d, v + d + h); // character right = -X
  const front = rect(u + d, v + d, u + w + d, v + d + h); // +Z
  const leftSide = rect(u + w + d, v + d, u + w + d * 2, v + d + h); // character left = +X
  const back = rect(u + w + d * 2, v + d, u + w * 2 + d * 2, v + d + h); // -Z

  const faces = [
    [leftSide[3], leftSide[2], leftSide[0], leftSide[1]], // +X
    [rightSide[3], rightSide[2], rightSide[0], rightSide[1]], // -X
    [top[3], top[2], top[0], top[1]], // +Y
    [bottom[0], bottom[1], bottom[3], bottom[2]], // -Y (flipped vertically)
    [front[3], front[2], front[0], front[1]], // +Z
    [back[3], back[2], back[0], back[1]], // -Z
  ];

  const uvData = new Float32Array(faces.flat(2));
  const uvAttr = box.attributes.uv as THREE.BufferAttribute;
  uvAttr.set(uvData);
  uvAttr.needsUpdate = true;
  return box;
}

export function createMinecraftPartGeometry(
  spec: BodyPartUVSpec,
  layer: "inner" | "outer",
): THREE.BoxGeometry {
  const [sx, sy, sz] = layer === "inner" ? spec.innerSize : spec.outerSize;
  const [u, v, w, h, d] = layer === "inner" ? spec.innerUV : spec.outerUV;
  const box = new THREE.BoxGeometry(sx * MC_PX, sy * MC_PX, sz * MC_PX);
  return setMinecraftBoxUVs(box, u, v, w, h, d);
}

/**
 * Strips opaque background pixels from 2nd-layer UV areas if the source PNG has no alpha channel,
 * preventing solid black boxes over Hat / Jacket / Sleeves / Pants.
 */
export function normalizeMinecraftSkinCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const scale = srcW >= 128 ? Math.floor(srcW / 64) : 1;
  const outSize = 64 * scale;

  const canvas = document.createElement("canvas");
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, outSize, outSize);

  const isLegacy64x32 = srcW === srcH * 2;
  if (isLegacy64x32) {
    ctx.drawImage(source, 0, 0, outSize, outSize / 2);
    // Copy right leg -> left leg and right arm -> left arm for legacy 64x32 skins
    ctx.drawImage(canvas, 0, 16 * scale, 16 * scale, 16 * scale, 16 * scale, 48 * scale, 16 * scale, 16 * scale);
    ctx.drawImage(canvas, 40 * scale, 16 * scale, 16 * scale, 16 * scale, 32 * scale, 48 * scale, 16 * scale, 16 * scale);
  } else {
    ctx.drawImage(source, 0, 0, outSize, outSize);
  }

  // Check if skin contains any transparency; if fully opaque, clear 2nd-layer regions
  const imgData = ctx.getImageData(0, 0, outSize, outSize);
  const pixels = imgData.data;
  let hasAlpha = false;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < 255) {
      hasAlpha = true;
      break;
    }
  }
  if (!hasAlpha) {
    // Clear Hat (32,0,32,16), Pants/Jacket/RightSleeve (0,32,56,16), LeftPants (0,48,16,16), LeftSleeve (48,48,16,16)
    ctx.clearRect(32 * scale, 0, 32 * scale, 16 * scale);
    ctx.clearRect(0, 32 * scale, 56 * scale, 16 * scale);
    ctx.clearRect(0, 48 * scale, 16 * scale, 16 * scale);
    ctx.clearRect(48 * scale, 48 * scale, 16 * scale, 16 * scale);
  }

  return canvas;
}

export function createPixelSkinTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an authentic 64×64 Classic Steve skin texture directly in standard Minecraft UV space.
 */
export function createClassicSteveSkinCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // ── Head (0, 0, 8x8x8) ──
  // Top (8,0,8,8) - hair
  fill(8, 0, 8, 8, "#2b1d12");
  fill(9, 1, 2, 2, "#392719");
  fill(13, 3, 2, 3, "#362517");
  // Bottom (16,0,8,8) - chin/neck skin
  fill(16, 0, 8, 8, "#b7825f");
  // Right (0,8,8,8) & Left (16,8,8,8) - sideburns + skin
  for (const sx of [0, 16]) {
    fill(sx, 8, 8, 8, "#c99672");
    fill(sx, 8, 8, 2, "#2b1d12");
    fill(sx === 0 ? sx : sx + 5, 10, 3, 2, "#2b1d12");
    fill(sx === 0 ? sx : sx + 6, 12, 2, 1, "#392719");
  }
  // Back (24,8,8,8) - hair + nape
  fill(24, 8, 8, 8, "#2b1d12");
  fill(24, 14, 8, 2, "#b8825e");
  fill(25, 10, 2, 3, "#382618");
  // Front face (8,8,8,8)
  fill(8, 8, 8, 8, "#c99672");
  fill(8, 8, 8, 2, "#2b1d12"); // hairline
  fill(8, 10, 1, 1, "#2b1d12");
  fill(15, 10, 1, 1, "#2b1d12");
  // Eyes
  fill(9, 12, 1, 1, "#ffffff");
  fill(10, 12, 1, 1, "#4c3fb2");
  fill(13, 12, 1, 1, "#4c3fb2");
  fill(14, 12, 1, 1, "#ffffff");
  // Nose & goatee
  fill(11, 13, 2, 1, "#a77151");
  fill(10, 14, 4, 2, "#6c452d");
  fill(11, 14, 2, 1, "#8d5b3e");

  // ── Torso (16, 16, 8x12x4) ──
  // Top (20,16,8,4), Bottom (28,16,8,4), Right (16,20,4,12), Front (20,20,8,12), Left (28,20,4,12), Back (32,20,8,12)
  fill(20, 16, 16, 4, "#0ea8b5");
  fill(16, 20, 24, 12, "#0ea8b5");
  // Shirt collar & shading on front (20,20,8,12)
  fill(22, 20, 4, 1, "#c99672");
  fill(23, 21, 2, 1, "#b7825f");
  fill(20, 20, 1, 12, "#0b8d99");
  fill(27, 20, 1, 12, "#0b8d99");
  fill(20, 30, 8, 2, "#097d88");
  // Back shading (32,20,8,12)
  fill(32, 20, 8, 12, "#0d9ca8");
  fill(32, 30, 8, 2, "#097d88");

  // ── Arms: Right (40,16) & Left (32,48) ──
  const paintArm = (u: number, v: number) => {
    fill(u + 4, v, 4, 4, "#0ea8b5"); // top shoulder
    fill(u + 8, v, 4, 4, "#c6906c"); // bottom palm
    fill(u, v + 4, 16, 4, "#0ea8b5"); // short cyan sleeve
    fill(u, v + 7, 16, 1, "#0b8d99"); // sleeve hem
    fill(u, v + 8, 16, 8, "#c99672"); // bare forearm & hand
    fill(u, v + 14, 16, 2, "#b7825f"); // fist shade
  };
  paintArm(40, 16);
  paintArm(32, 48);

  // ── Legs: Right (0,16) & Left (16,48) ──
  const paintLeg = (u: number, v: number) => {
    fill(u + 4, v, 4, 4, "#3b479e"); // hip top
    fill(u + 8, v, 4, 4, "#4b4d52"); // shoe sole
    fill(u, v + 4, 16, 10, "#3b479e"); // indigo jeans
    fill(u, v + 4, 16, 1, "#303a85"); // waistband
    fill(u + 5, v + 6, 2, 6, "#4553b5"); // thigh highlight
    fill(u, v + 14, 16, 2, "#62656b"); // gray sneakers
    fill(u, v + 15, 16, 1, "#4e5056");
  };
  paintLeg(0, 16);
  paintLeg(16, 48);

  return canvas;
}

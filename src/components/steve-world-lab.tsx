"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import {
  playMcBlockBreak,
  playMcJumpLand,
  playMcMineHit,
  playMcPlace,
  playMcStep,
  playNaidanAndi,
  playNaishuSqueak,
} from "@/lib/sound-fx";
import {
  createClassicSteveSkinCanvas,
  createMinecraftPartGeometry,
  createPixelSkinTexture,
  MC_BODY_SPECS,
  MINECRAFT_SKINS,
  normalizeMinecraftSkinCanvas,
  type MinecraftSkinId,
} from "@/lib/teardown/minecraft-skin";
import {
  CODE_WORLD_MODEL_LINES,
  sampleSteveWorld,
  STEVE_CAMERA_PRESETS,
  STEVE_SUBSYSTEMS,
  type SteveAction,
  type SteveCameraPreset,
  type SteveSubsystem,
  type SteveViewMode,
  type SteveWorldState,
} from "@/lib/teardown/steve-world-model";

type TelemetrySnapshot = {
  y: number;
  vy: number;
  gaitPhase: number;
  blockProgress: number;
  latentNorm: number;
  reward: number;
  activeCodeLine: number;
  transitionSummary: string;
};

function readIsDarkTheme() {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.theme === "dark";
}

function makePixelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pixel-accurate Minecraft voxel diorama textures */
function createWorldTextures() {
  const grassTop = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = "#5ea84c";
    ctx.fillRect(0, 0, 16, 16);
    const specks: Array<[number, number, string]> = [
      [1, 2, "#4f963f"],
      [4, 5, "#6fb95b"],
      [9, 1, "#4f963f"],
      [12, 4, "#74bf60"],
      [3, 11, "#4f963f"],
      [7, 9, "#6fb95b"],
      [13, 12, "#4f963f"],
      [10, 14, "#74bf60"],
      [6, 13, "#4f963f"],
      [14, 7, "#6fb95b"],
    ];
    specks.forEach(([x, y, col]) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 2, 2);
    });
  });

  const grassSide = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = "#8a603e";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#765032";
    ctx.fillRect(2, 6, 3, 2);
    ctx.fillRect(9, 10, 3, 3);
    ctx.fillRect(4, 13, 2, 2);
    ctx.fillStyle = "#9b704b";
    ctx.fillRect(12, 7, 2, 2);
    ctx.fillRect(1, 10, 2, 2);
    // Grass overhang top
    ctx.fillStyle = "#5ea84c";
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillStyle = "#4f963f";
    ctx.fillRect(2, 4, 3, 2);
    ctx.fillRect(8, 4, 2, 2);
    ctx.fillRect(13, 4, 2, 1);
  });

  const emeraldOre = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = "#7a8083";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#666c6f";
    ctx.fillRect(1, 2, 4, 2);
    ctx.fillRect(10, 12, 4, 3);
    ctx.fillStyle = "#8e9497";
    ctx.fillRect(9, 2, 4, 2);
    // Crisp emerald ore crystal clusters
    ctx.fillStyle = "#19995a";
    ctx.fillRect(3, 4, 4, 4);
    ctx.fillRect(9, 8, 4, 4);
    ctx.fillStyle = "#2ee38b";
    ctx.fillRect(4, 5, 2, 2);
    ctx.fillRect(10, 9, 2, 2);
    ctx.fillStyle = "#aefad2";
    ctx.fillRect(4, 5, 1, 1);
    ctx.fillRect(10, 9, 1, 1);
  });

  return { grassTop, grassSide, emeraldOre };
}

/** Authentic stepped voxel Minecraft Diamond Pickaxe centered at grip (0,0,0) */
function createVoxelPickaxe(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  handleMat: THREE.Material,
  diamondMat: THREE.Material,
  diamondEdgeMat: THREE.Material,
) {
  const group = new THREE.Group();
  const px = 0.048;
  const voxelGeo = trackGeo(new THREE.BoxGeometry(px, px, px));

  const handleCells: Array<[number, number]> = [
    [-1, -1],
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
    [5, 5],
    [6, 6],
    [7, 7],
  ];
  for (const [gz, gy] of handleCells) {
    const m = new THREE.Mesh(voxelGeo, handleMat);
    m.position.set(0, gy * px, gz * px);
    group.add(m);
  }

  const diamondCells: Array<[number, number, boolean]> = [
    [4, 8, true],
    [5, 8, false],
    [6, 8, false],
    [7, 8, true],
    [8, 7, false],
    [8, 6, false],
    [8, 5, false],
    [8, 4, true],
    [7, 6, false],
    [6, 7, false],
  ];
  for (const [gz, gy, isEdge] of diamondCells) {
    const m = new THREE.Mesh(voxelGeo, isEdge ? diamondEdgeMat : diamondMat);
    m.position.set(0, gy * px, gz * px);
    group.add(m);
  }

  return group;
}

export function SteveWorldLab() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [skinId, setSkinId] = useState<MinecraftSkinId>("naiwa");
  const [action, setAction] = useState<SteveAction>("walk");
  const [viewMode, setViewMode] = useState<SteveViewMode>("solid");
  const [subsystem, setSubsystem] = useState<SteveSubsystem>("all");
  const [cameraPreset, setCameraPreset] = useState<SteveCameraPreset>("studio");
  // Default OFF so the character stays 100% solidly assembled unless user activates Auto Tour or Exploded
  const [autoTour, setAutoTour] = useState(false);
  // Default OFF so opening the page in a lab/library is always silent
  const [sfxOn, setSfxOn] = useState(false);
  const [rareDrop, setRareDrop] = useState<{ id: "naidan" | "naishu"; name: string; img: string } | null>(null);
  const rareDropTimerRef = useRef<number | null>(null);
  const [gravity, setGravity] = useState(9.8);
  const [speed, setSpeed] = useState(1.0);
  const [explodeSlider, setExplodeSlider] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const applySkinRef = useRef<((id: MinecraftSkinId) => void) | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    y: 0,
    vy: 0,
    gaitPhase: 0,
    blockProgress: 0,
    latentNorm: 1.18,
    reward: 0.42,
    activeCodeLine: 3,
    transitionSummary: "walk · φ=0.00 rad",
  });

  const stateRef = useRef({
    action: "walk" as SteveAction,
    viewMode: "solid" as SteveViewMode,
    subsystem: "all" as SteveSubsystem,
    gravity: 9.8,
    speed: 1.0,
    explode: 0,
    autoTour: false,
    sfxOn: false,
  });

  const orbitRef = useRef({
    theta: STEVE_CAMERA_PRESETS.studio.theta,
    phi: STEVE_CAMERA_PRESETS.studio.phi,
    radius: STEVE_CAMERA_PRESETS.studio.radius,
    targetY: STEVE_CAMERA_PRESETS.studio.targetY,
    desiredTheta: STEVE_CAMERA_PRESETS.studio.theta,
    desiredPhi: STEVE_CAMERA_PRESETS.studio.phi,
    desiredRadius: STEVE_CAMERA_PRESETS.studio.radius,
    desiredTargetY: STEVE_CAMERA_PRESETS.studio.targetY,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    stateRef.current = {
      action,
      viewMode,
      subsystem,
      gravity,
      speed,
      explode: explodeSlider,
      autoTour,
      sfxOn,
    };
  }, [action, viewMode, subsystem, gravity, speed, explodeSlider, autoTour, sfxOn]);

  useEffect(() => {
    applySkinRef.current?.(skinId);
  }, [skinId]);

  const applyCameraPreset = (preset: SteveCameraPreset, manual = true) => {
    if (manual) setAutoTour(false);
    setCameraPreset(preset);
    const p = STEVE_CAMERA_PRESETS[preset];
    orbitRef.current.desiredTheta = p.theta;
    orbitRef.current.desiredPhi = p.phi;
    orbitRef.current.desiredRadius = p.radius;
    orbitRef.current.desiredTargetY = p.targetY;
  };

  const handleViewModeChange = (next: SteveViewMode) => {
    setAutoTour(false);
    setViewMode(next);
    if (next === "exploded") {
      setExplodeSlider(1);
      applyCameraPreset("exploded", false);
    } else if (next === "xray") {
      setExplodeSlider(0);
      applyCameraPreset("latent", false);
    } else {
      setExplodeSlider(0);
      applyCameraPreset("studio", false);
    }
  };

  useEffect(() => {
    if (!autoTour) return;
    const sequence: Array<{
      action: SteveAction;
      view: SteveViewMode;
      explode: number;
      preset: SteveCameraPreset;
    }> = [
      { action: "walk", view: "solid", explode: 0, preset: "studio" },
      { action: "mine", view: "solid", explode: 0, preset: "voxel" },
      { action: "mine", view: "exploded", explode: 1, preset: "exploded" },
      { action: "place", view: "xray", explode: 0, preset: "latent" },
      { action: "jump", view: "solid", explode: 0, preset: "studio" },
    ];
    let idx = 0;
    const interval = window.setInterval(() => {
      idx = (idx + 1) % sequence.length;
      const step = sequence[idx];
      setAction(step.action);
      setViewMode(step.view);
      setExplodeSlider(step.explode);
      setCameraPreset(step.preset);
      const p = STEVE_CAMERA_PRESETS[step.preset];
      orbitRef.current.desiredTheta = p.theta;
      orbitRef.current.desiredPhi = p.phi;
      orbitRef.current.desiredRadius = p.radius;
      orbitRef.current.desiredTargetY = p.targetY;
    }, 4200);

    return () => window.clearInterval(interval);
  }, [autoTour]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    let disposed = false;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    const worldTex = createWorldTextures();
    Object.values(worldTex).forEach((t) => textures.push(t));

    // Pre-build Classic Steve 64×64 skin synchronously so first frame is never blank
    const skinCache = new Map<MinecraftSkinId, THREE.CanvasTexture>();
    const steveSkinTex = createPixelSkinTexture(createClassicSteveSkinCanvas());
    skinCache.set("steve", steveSkinTex);
    textures.push(steveSkinTex);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 45);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Warm neutral lighting so bright yellow Naiwa/Nailong skins stay clean & luminous
    const hemi = new THREE.HemisphereLight(0xfffef8, 0x9c8e78, 1.32);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
    keyLight.position.set(4.0, 6.2, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd4b2, 0.56);
    rimLight.position.set(-4.2, 3.2, -3.6);
    scene.add(rimLight);

    const gridHelper = new THREE.GridHelper(6.0, 12, 0x86a396, 0xd4ddd7);
    gridHelper.position.y = -0.505;
    scene.add(gridHelper);

    const applyTheme = () => {
      const dark = readIsDarkTheme();
      scene.background = new THREE.Color(dark ? 0x101814 : 0xf4f3ec);
      hemi.intensity = dark ? 1.08 : 1.32;
      rimLight.intensity = dark ? 0.82 : 0.54;
      const gMat = gridHelper.material;
      if (Array.isArray(gMat)) {
        gMat.forEach((m) => {
          m.transparent = true;
          m.opacity = dark ? 0.24 : 0.42;
        });
      }
    };
    applyTheme();

    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    // Subsystem material helper
    type TaggedMaterial = {
      mat: THREE.MeshStandardMaterial;
      group: Exclude<SteveSubsystem, "all">;
      isOuterLayer?: boolean;
    };
    const taggedMaterials: TaggedMaterial[] = [];
    const makeTaggedMat = (
      group: Exclude<SteveSubsystem, "all">,
      opts: THREE.MeshStandardMaterialParameters,
      isOuterLayer = false,
    ) => {
      const m = trackMat(
        new THREE.MeshStandardMaterial({
          roughness: 0.76,
          metalness: 0.02,
          transparent: true,
          opacity: 1,
          ...opts,
        }),
      );
      taggedMaterials.push({ mat: m, group, isOuterLayer });
      return m;
    };

    // ── Dual-Layer Minecraft 64×64 Skin Materials ──
    const headInnerMat = makeTaggedMat("perception", {
      map: steveSkinTex,
      side: THREE.FrontSide,
    });
    const headOuterMat = makeTaggedMat(
      "perception",
      {
        map: steveSkinTex,
        side: THREE.DoubleSide,
        alphaTest: 1e-5,
      },
      true,
    );
    const bodyInnerMat = makeTaggedMat("policy", {
      map: steveSkinTex,
      side: THREE.FrontSide,
    });
    const bodyOuterMat = makeTaggedMat(
      "policy",
      {
        map: steveSkinTex,
        side: THREE.DoubleSide,
        alphaTest: 1e-5,
      },
      true,
    );
    const limbInnerMat = makeTaggedMat("policy", {
      map: steveSkinTex,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: 1.0,
      polygonOffsetUnits: 1.0,
    });
    const limbOuterMat = makeTaggedMat(
      "policy",
      {
        map: steveSkinTex,
        side: THREE.DoubleSide,
        alphaTest: 1e-5,
        polygonOffset: true,
        polygonOffsetFactor: 1.0,
        polygonOffsetUnits: 1.0,
      },
      true,
    );

    const allSkinMaterials = [
      headInnerMat,
      headOuterMat,
      bodyInnerMat,
      bodyOuterMat,
      limbInnerMat,
      limbOuterMat,
    ];

    const bindSkinTexture = (tex: THREE.CanvasTexture) => {
      for (const m of allSkinMaterials) {
        m.map = tex;
        m.needsUpdate = true;
      }
    };

    let activeSkinRequest = 0;
    const loadAndApplySkin = (id: MinecraftSkinId) => {
      activeSkinRequest += 1;
      const reqId = activeSkinRequest;

      const cached = skinCache.get(id);
      if (cached) {
        bindSkinTexture(cached);
        return;
      }

      const preset = MINECRAFT_SKINS.find((s) => s.id === id);
      if (!preset?.src) {
        bindSkinTexture(steveSkinTex);
        return;
      }

      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (disposed) return;
        const normalized = normalizeMinecraftSkinCanvas(img);
        const tex = createPixelSkinTexture(normalized);
        skinCache.set(id, tex);
        textures.push(tex);
        if (reqId === activeSkinRequest) {
          bindSkinTexture(tex);
        }
      };
      img.onerror = () => {
        if (!disposed && reqId === activeSkinRequest) {
          bindSkinTexture(steveSkinTex);
        }
      };
      img.src = preset.src;
    };

    applySkinRef.current = loadAndApplySkin;
    loadAndApplySkin(skinId);

    // ── Voxel Diorama Base (exact top at y = 0.000) ──
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const grassTopMat = makeTaggedMat("world", { map: worldTex.grassTop });
    const grassSideMat = makeTaggedMat("world", { map: worldTex.grassSide });
    const dirtMat = makeTaggedMat("world", { color: 0x7a5436 });
    const tileGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.5, 0.5));
    const grassCubeMats = [grassSideMat, grassSideMat, grassTopMat, dirtMat, grassSideMat, grassSideMat];

    for (let gx = -2; gx <= 2; gx += 1) {
      for (let gz = -2; gz <= 2; gz += 1) {
        const tile = new THREE.Mesh(tileGeo, grassCubeMats);
        tile.position.set(gx * 0.5, -0.25, gz * 0.5);
        worldGroup.add(tile);
      }
    }

    // Target Emerald Ore Voxel sitting flush on y = 0.000 in front of character
    const targetOreMat = makeTaggedMat("world", {
      map: worldTex.emeraldOre,
      emissive: 0x16a361,
      emissiveIntensity: 0.14,
    });
    const targetOre = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.5, 0.5)), targetOreMat);
    targetOre.position.set(0.08, 0.25, 0.88);
    worldGroup.add(targetOre);

    // Debris cubes for mining burst
    const debrisMat = makeTaggedMat("world", { color: 0x2fd384 });
    const debrisGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.095, 0.095));
    const debrisPieces = Array.from({ length: 8 }).map((_, idx) => {
      const m = new THREE.Mesh(debrisGeo, debrisMat);
      m.visible = false;
      const angle = (idx / 8) * Math.PI * 2;
      m.userData.dirX = Math.cos(angle) * 0.42;
      m.userData.dirZ = Math.sin(angle) * 0.42;
      m.userData.speedY = 0.72 + (idx % 3) * 0.22;
      worldGroup.add(m);
      return m;
    });

    // ── Exact Minecraft 16px-per-block Classic Dual-Layer Hierarchy (Total height = 2.000m, zero gaps!) ──
    const steveRoot = new THREE.Group();
    scene.add(steveRoot);

    const outerMeshes: THREE.Mesh[] = [];

    // Legs: 4×12×4 px = 0.25 × 0.75 × 0.25m, flush at x = ±0.125, soles at y = 0.000, hip pivot at y = 0.750
    // (-X is Character's Right Leg, +X is Character's Left Leg when facing +Z)
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.125, 0.75, 0);
    const charRightLegInner = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charRightLeg, "inner")),
      limbInnerMat,
    );
    charRightLegInner.position.y = -0.375;
    const charRightLegOuter = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charRightLeg, "outer")),
      limbOuterMat,
    );
    charRightLegOuter.position.y = -0.375;
    outerMeshes.push(charRightLegOuter);
    leftLegPivot.add(charRightLegInner, charRightLegOuter);
    steveRoot.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.125, 0.75, 0);
    const charLeftLegInner = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charLeftLeg, "inner")),
      limbInnerMat,
    );
    charLeftLegInner.position.y = -0.375;
    const charLeftLegOuter = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charLeftLeg, "outer")),
      limbOuterMat,
    );
    charLeftLegOuter.position.y = -0.375;
    outerMeshes.push(charLeftLegOuter);
    rightLegPivot.add(charLeftLegInner, charLeftLegOuter);
    steveRoot.add(rightLegPivot);

    // Torso: 8×12×4 px = 0.50 × 0.75 × 0.25m, PIVOTED AT HIPS (0, 0.750, 0) so bending NEVER detaches torso!
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.75, 0);
    steveRoot.add(torsoGroup);

    const torsoInnerMesh = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.torso, "inner")),
      bodyInnerMat,
    );
    torsoInnerMesh.position.y = 0.375;
    const torsoOuterMesh = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.torso, "outer")),
      bodyOuterMat,
    );
    torsoOuterMesh.position.y = 0.375;
    outerMeshes.push(torsoOuterMesh);
    torsoGroup.add(torsoInnerMesh, torsoOuterMesh);

    // Latent Core z_t nested strictly inside torso chest (0, 0.375, 0)
    const latentGroup = new THREE.Group();
    latentGroup.position.set(0, 0.375, 0);
    torsoGroup.add(latentGroup);

    const latentCoreMat = makeTaggedMat("latent", {
      color: 0x3be8a6,
      emissive: 0x19b87c,
      emissiveIntensity: 0.75,
      roughness: 0.28,
      metalness: 0.15,
    });
    const latentCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.105, 0)), latentCoreMat);
    latentGroup.add(latentCore);

    const latentRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67f2c0,
        wireframe: true,
        transparent: true,
        opacity: 0.75,
      }),
    );
    const latentRing1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.01, 8, 24)), latentRingMat);
    latentRing1.rotation.x = Math.PI / 3;
    latentGroup.add(latentRing1);

    const latentRing2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.175, 0.009, 8, 24)), latentRingMat);
    latentRing2.rotation.y = Math.PI / 3;
    latentGroup.add(latentRing2);

    // Head (Perception o_t): 8×8×8 px inner + 9×9×9 px Hat outer, child of torsoGroup at neck (0, 0.750, 0)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.75, 0);
    torsoGroup.add(headPivot);

    const headInnerMesh = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.head, "inner")),
      headInnerMat,
    );
    headInnerMesh.position.y = 0.25;
    const headOuterMesh = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.head, "outer")),
      headOuterMat,
    );
    headOuterMesh.position.y = 0.25;
    outerMeshes.push(headOuterMesh);
    headPivot.add(headInnerMesh, headOuterMesh);

    // Arms: 4×12×4 px inner + 4.5×12.5×4.5 px Sleeve outer, children of torsoGroup at flush shoulders (±0.375, 0.625, 0)
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.375, 0.625, 0);
    const charRightArmInner = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charRightArm, "inner")),
      limbInnerMat,
    );
    charRightArmInner.position.y = -0.25;
    const charRightArmOuter = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charRightArm, "outer")),
      limbOuterMat,
    );
    charRightArmOuter.position.y = -0.25;
    outerMeshes.push(charRightArmOuter);
    leftArmPivot.add(charRightArmInner, charRightArmOuter);
    torsoGroup.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.375, 0.625, 0);
    const charLeftArmInner = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charLeftArm, "inner")),
      limbInnerMat,
    );
    charLeftArmInner.position.y = -0.25;
    const charLeftArmOuter = new THREE.Mesh(
      trackGeo(createMinecraftPartGeometry(MC_BODY_SPECS.charLeftArm, "outer")),
      limbOuterMat,
    );
    charLeftArmOuter.position.y = -0.25;
    outerMeshes.push(charLeftArmOuter);
    rightArmPivot.add(charLeftArmInner, charLeftArmOuter);
    torsoGroup.add(rightArmPivot);

    // Voxel Diamond Pickaxe snugly held in fist, pointing FORWARD toward emerald ore!
    const handleMat = makeTaggedMat("policy", { color: 0x754c29 });
    const diamondMat = makeTaggedMat("policy", {
      color: 0x3ad7e6,
      emissive: 0x138894,
      emissiveIntensity: 0.2,
      roughness: 0.38,
    });
    const diamondEdgeMat = makeTaggedMat("policy", {
      color: 0x1ea7b5,
      roughness: 0.42,
    });
    const pickaxeGroup = createVoxelPickaxe(trackGeo, handleMat, diamondMat, diamondEdgeMat);
    pickaxeGroup.position.set(0, -0.54, 0.11);
    pickaxeGroup.rotation.x = Math.PI * 0.42;
    rightArmPivot.add(pickaxeGroup);

    // CAD Explode Connector Lines
    const guidePositions = new Float32Array(12 * 3);
    const guideGeo = trackGeo(new THREE.BufferGeometry());
    guideGeo.setAttribute("position", new THREE.BufferAttribute(guidePositions, 3));
    const guideMat = trackMat(
      new THREE.LineDashedMaterial({
        color: 0x157a58,
        dashSize: 0.045,
        gapSize: 0.03,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const explodeGuides = new THREE.LineSegments(guideGeo, guideMat);
    explodeGuides.visible = false;
    steveRoot.add(explodeGuides);

    // Resize (guarded so redundant ResizeObserver pings never wipe WebGL drawing buffer)
    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    const handleResize = () => {
      const w = Math.max(container.clientWidth, 220);
      const h = Math.max(container.clientHeight, 260);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w === lastW && h === lastH && dpr === lastDpr) return;
      lastW = w;
      lastH = h;
      lastDpr = dpr;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    };
    handleResize();

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let isVisible = true;
    const checkInViewport = () => {
      const r = container.getBoundingClientRect();
      return r.bottom > -40 && r.top < window.innerHeight + 40 && r.width > 0 && r.height > 0;
    };
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 },
    );
    io.observe(container);

    let rafId = 0;
    let smoothExplode = 0;
    let lastHudUpdate = 0;
    let simTime = 0;
    let lastAction: SteveAction = stateRef.current.action;
    let prevTime: number | null = null;
    let prevWalkStep = -1;
    let prevMineSwing = -1;
    let prevDebrisActive = false;
    let prevPlaceDone = false;
    let prevGrounded = true;
    let breakCounter = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (!isVisible && !checkInViewport()) {
        prevTime = now;
        return;
      }

      if (prevTime === null) {
        prevTime = now;
      }
      const dt = Math.max(0, Math.min((now - prevTime) / 1000, 0.05));
      prevTime = now;
      const current = stateRef.current;

      // Reset action cycle cleanly on action switch and always advance interactive 3D simulator
      if (current.action !== lastAction) {
        lastAction = current.action;
        simTime = 0;
        prevWalkStep = -1;
        prevMineSwing = -1;
        prevDebrisActive = false;
        prevPlaceDone = false;
        prevGrounded = true;
      } else {
        simTime += dt;
      }
      const elapsed = simTime;

      smoothExplode += (current.explode - smoothExplode) * Math.min(1, dt * 8);

      // Smooth orbit damping
      const orb = orbitRef.current;
      if (!orb.dragging) {
        orb.theta += (orb.desiredTheta - orb.theta) * Math.min(1, dt * 7);
        orb.phi += (orb.desiredPhi - orb.phi) * Math.min(1, dt * 7);
        orb.radius += (orb.desiredRadius - orb.radius) * Math.min(1, dt * 7);
        orb.targetY += (orb.desiredTargetY - orb.targetY) * Math.min(1, dt * 7);
      }
      camera.position.set(
        orb.radius * Math.sin(orb.phi) * Math.sin(orb.theta),
        orb.targetY + orb.radius * Math.cos(orb.phi),
        orb.radius * Math.sin(orb.phi) * Math.cos(orb.theta),
      );
      camera.lookAt(0, orb.targetY, 0.1);

      const ws: SteveWorldState = sampleSteveWorld(elapsed, current.action, {
        gravity: current.gravity,
        speed: current.speed,
        explode: smoothExplode,
      });

      // Frame-synchronized Minecraft Web Audio SFX & rare Nai-Family block-break drop
      if (current.action === "walk") {
        const stepBucket = Math.floor(ws.gaitPhase / Math.PI);
        if (prevWalkStep !== -1 && stepBucket !== prevWalkStep && current.sfxOn && !document.hidden) {
          playMcStep(stepBucket % 2 === 0 ? "left" : "right");
        }
        prevWalkStep = stepBucket;
      } else if (current.action === "mine") {
        const debrisActive = ws.debrisPhase > 0;
        if (debrisActive && !prevDebrisActive) {
          breakCounter += 1;
          const isRare = breakCounter % 3 === 2;
          if (current.sfxOn && !document.hidden) {
            playMcBlockBreak(isRare);
          }
          if (isRare) {
            const pick =
              breakCounter % 6 === 2
                ? { id: "naidan" as const, name: "奶蛋 · Andi～!", img: "/naiwa/naidan.png" }
                : { id: "naishu" as const, name: "奶鼠 · 奶鼠！", img: "/naiwa/naishu.png" };
            setRareDrop(pick);
            if (current.sfxOn && !document.hidden) {
              if (pick.id === "naidan") {
                playNaidanAndi(0.62);
              } else {
                playNaishuSqueak();
              }
            }
            if (rareDropTimerRef.current !== null) window.clearTimeout(rareDropTimerRef.current);
            rareDropTimerRef.current = window.setTimeout(() => setRareDrop(null), 3200);
          }
        } else if (!debrisActive) {
          const swingBucket = Math.floor(ws.gaitPhase * 3.8);
          if (prevMineSwing !== -1 && swingBucket !== prevMineSwing && current.sfxOn && !document.hidden) {
            playMcMineHit();
          }
          prevMineSwing = swingBucket;
        }
        prevDebrisActive = debrisActive;
      } else if (current.action === "place") {
        const placeDone = ws.blockProgress >= 0.92;
        if (placeDone && !prevPlaceDone && current.sfxOn && !document.hidden) {
          playMcPlace();
        }
        prevPlaceDone = placeDone;
      } else if (current.action === "jump") {
        if (ws.grounded && !prevGrounded && current.sfxOn && !document.hidden) {
          playMcJumpLand();
        }
        prevGrounded = ws.grounded;
      }

      // Exact flush rig at smoothExplode = 0, intentional CAD separation when exploded
      steveRoot.position.set(ws.x, ws.y, ws.z);

      torsoGroup.position.set(0, 0.75 + smoothExplode * 0.14, 0);
      torsoGroup.rotation.x = ws.torsoPitch;

      headPivot.position.set(0, 0.75 + smoothExplode * 0.36, 0);
      headPivot.rotation.set(ws.headPitch, ws.headYaw, 0);

      leftArmPivot.position.set(-0.375 - smoothExplode * 0.32, 0.625 + smoothExplode * 0.06, 0);
      leftArmPivot.rotation.x = ws.leftArmPitch;

      rightArmPivot.position.set(0.375 + smoothExplode * 0.32, 0.625 + smoothExplode * 0.06, 0);
      rightArmPivot.rotation.set(ws.rightArmPitch, 0, ws.rightArmRoll);
      pickaxeGroup.visible = current.action === "mine" || smoothExplode > 0.1;

      leftLegPivot.position.set(-0.125 - smoothExplode * 0.12, 0.75 - smoothExplode * 0.16, 0);
      leftLegPivot.rotation.x = ws.leftLegPitch;

      rightLegPivot.position.set(0.125 + smoothExplode * 0.12, 0.75 - smoothExplode * 0.16, 0);
      rightLegPivot.rotation.x = ws.rightLegPitch;

      // Subtle exoskeleton shell expansion on 2nd Minecraft skin layer during Exploded teardown
      const shellScale = 1 + smoothExplode * 0.045;
      for (const om of outerMeshes) {
        om.scale.setScalar(shellScale);
      }

      // Latent Core z_t: hidden in solid mode so it never clips through torso
      const showLatent =
        smoothExplode > 0.03 || current.viewMode === "xray" || current.subsystem === "latent";
      latentGroup.visible = showLatent;
      latentGroup.position.set(0, 0.375, smoothExplode * 0.42);
      latentCore.rotation.y = ws.latentSpin;
      latentCore.rotation.x = ws.latentSpin * 0.55;
      latentRing1.rotation.z = ws.latentSpin * 0.9;
      latentRing2.rotation.x = -ws.latentSpin * 0.75;
      const coreScale = 0.88 + Math.sin(elapsed * 3.2) * 0.06 + (ws.latentNorm - 1.1) * 0.18;
      latentGroup.scale.setScalar(coreScale);

      // Update CAD explode guide lines
      if (smoothExplode > 0.03) {
        explodeGuides.visible = true;
        const arr = guideGeo.attributes.position.array as Float32Array;
        const tY = torsoGroup.position.y;
        arr.set([0, tY + 0.75, 0, 0, tY + headPivot.position.y, 0], 0);
        arr.set([-0.22, tY + 0.625, 0, leftArmPivot.position.x + 0.125, tY + leftArmPivot.position.y, 0], 6);
        arr.set([0.22, tY + 0.625, 0, rightArmPivot.position.x - 0.125, tY + rightArmPivot.position.y, 0], 12);
        arr.set([0, tY + 0.375, 0, 0, tY + 0.375, latentGroup.position.z], 18);
        arr.set([-0.125, tY, 0, leftLegPivot.position.x, leftLegPivot.position.y, 0], 24);
        arr.set([0.125, tY, 0, rightLegPivot.position.x, rightLegPivot.position.y, 0], 30);
        guideGeo.attributes.position.needsUpdate = true;
        explodeGuides.computeLineDistances();
      } else {
        explodeGuides.visible = false;
      }

      // Target Voxel & Debris
      worldGroup.position.y = -smoothExplode * 0.24;
      if (ws.blockMode === "mining") {
        targetOre.visible = ws.debrisPhase === 0;
        const shrink = 1 - ws.blockProgress * 0.2;
        targetOre.scale.set(shrink, shrink, shrink);
        targetOre.position.y = 0.25 * shrink;
        debrisPieces.forEach((d, idx) => {
          d.visible = ws.debrisPhase > 0;
          if (d.visible) {
            const dp = ws.debrisPhase;
            d.position.set(
              0.08 + d.userData.dirX * dp * 1.3,
              0.25 + d.userData.speedY * dp - 1.2 * dp * dp,
              0.88 + d.userData.dirZ * dp * 1.3,
            );
            d.rotation.set(dp * 4 + idx, dp * 3, 0);
          }
        });
      } else if (ws.blockMode === "placed") {
        targetOre.visible = true;
        const pScale = 0.25 + ws.blockProgress * 0.75;
        targetOre.scale.set(pScale, pScale, pScale);
        targetOre.position.y = 0.25 * pScale + (1 - ws.blockProgress) * 0.16;
        debrisPieces.forEach((d) => {
          d.visible = false;
        });
      } else {
        targetOre.visible = true;
        targetOre.scale.set(1, 1, 1);
        targetOre.position.y = 0.25;
        debrisPieces.forEach((d) => {
          d.visible = false;
        });
      }

      // X-Ray & Subsystem isolation opacities
      const isXray = current.viewMode === "xray";
      const activeSub = current.subsystem;
      for (const item of taggedMaterials) {
        let targetOpacity = 1;
        if (isXray && item.group !== "latent" && item.group !== "world") {
          targetOpacity = 0.22;
        }
        if (activeSub !== "all" && item.group !== activeSub) {
          targetOpacity = Math.min(targetOpacity, 0.14);
        }
        item.mat.opacity = targetOpacity;
        item.mat.depthWrite = targetOpacity > 0.5;
        if (item.isOuterLayer) {
          item.mat.alphaTest = targetOpacity > 0.5 ? 1e-5 : 0;
        }
      }
      latentRingMat.opacity = activeSub === "all" || activeSub === "latent" ? 0.78 : 0.16;

      renderer.render(scene, camera);

      if (now - lastHudUpdate > 85) {
        lastHudUpdate = now;
        setTelemetry({
          y: ws.y,
          vy: ws.vy,
          gaitPhase: ws.gaitPhase,
          blockProgress: ws.blockProgress,
          latentNorm: ws.latentNorm,
          reward: ws.reward,
          activeCodeLine: ws.activeCodeLine,
          transitionSummary: ws.transitionSummary,
        });
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      if (rareDropTimerRef.current !== null) window.clearTimeout(rareDropTimerRef.current);
      applySkinRef.current = null;
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    setAutoTour(false);
    orbitRef.current.dragging = true;
    orbitRef.current.lastX = event.clientX;
    orbitRef.current.lastY = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!orbitRef.current.dragging) return;
    const dx = event.clientX - orbitRef.current.lastX;
    const dy = event.clientY - orbitRef.current.lastY;
    orbitRef.current.lastX = event.clientX;
    orbitRef.current.lastY = event.clientY;
    orbitRef.current.theta -= dx * 0.009;
    orbitRef.current.phi = Math.max(0.35, Math.min(1.46, orbitRef.current.phi - dy * 0.008));
    orbitRef.current.desiredTheta = orbitRef.current.theta;
    orbitRef.current.desiredPhi = orbitRef.current.phi;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    orbitRef.current.dragging = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const adjustZoom = (delta: number) => {
    setAutoTour(false);
    orbitRef.current.desiredRadius = Math.max(
      2.6,
      Math.min(8.2, orbitRef.current.desiredRadius + delta),
    );
  };

  const jumpToWorldModelPapers = () => {
    window.dispatchEvent(
      new CustomEvent("filter-publication-topic", { detail: { topic: "World Models" } }),
    );
    const el = document.getElementById("publications");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const activeSkinMeta = MINECRAFT_SKINS.find((s) => s.id === skinId) ?? MINECRAFT_SKINS[0];

  return (
    <div
      className="world-lab-card"
      role="region"
      aria-label="Interactive Minecraft Naiwa and Steve World Model and Code World Model Teardown"
    >
      <div className="world-lab-topbar">
        <div className="world-lab-status">
          <span className="world-lab-dot" aria-hidden="true" />
          <span className="world-lab-kicker">3D Teardown · World &amp; Code World Model</span>
          <span className="world-lab-summary">{telemetry.transitionSummary}</span>
        </div>

        <div className="world-lab-top-actions">
          <div className="world-view-tabs" role="tablist" aria-label="3D view mode">
            {(["solid", "exploded", "xray"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={viewMode === m}
                className={`world-view-btn ${viewMode === m ? "is-active" : ""}`}
                onClick={() => handleViewModeChange(m)}
              >
                {m === "solid" ? "Solid" : m === "exploded" ? "Exploded" : "X-Ray zₜ"}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`world-tour-btn ${sfxOn ? "is-active" : ""}`}
            aria-pressed={sfxOn}
            title="Toggle procedural Minecraft footsteps & mining SFX"
            onClick={() => {
              setSfxOn((prev) => {
                const next = !prev;
                if (next) playMcPlace();
                return next;
              });
            }}
          >
            {sfxOn ? "🔊 SFX · On" : "🔇 SFX · Off"}
          </button>

          <button
            type="button"
            className={`world-tour-btn ${autoTour ? "is-active" : ""}`}
            aria-pressed={autoTour}
            onClick={() => setAutoTour((prev) => !prev)}
          >
            {autoTour ? "Auto Tour · On" : "Auto Tour · Off"}
          </button>
        </div>
      </div>

      <div className="world-lab-grid">
        {/* Left 3D Stage */}
        <div className="world-lab-stage">
          <div ref={containerRef} className="world-lab-canvas-wrap">
            {webglFailed ? (
              <div className="webgl-fallback">
                <span className="webgl-fallback-badge">Minecraft 3D World Model</span>
                <p className="webgl-fallback-text">
                  Interactive 3D simulator requires WebGL. Live symbolic transition code remains active on the right.
                </p>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className="world-lab-canvas"
                aria-label={`Minecraft ${activeSkinMeta.label} 3D World Model canvas — drag to orbit`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
            )}

            <div className="world-cam-presets" role="group" aria-label="Camera presets">
              {(Object.keys(STEVE_CAMERA_PRESETS) as SteveCameraPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`world-cam-pill ${cameraPreset === key ? "is-active" : ""}`}
                  onClick={() => applyCameraPreset(key, true)}
                >
                  {STEVE_CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>

            <div className="world-zoom-controls" aria-label="Zoom controls">
              <button type="button" className="world-zoom-btn" onClick={() => adjustZoom(-0.7)} aria-label="Zoom in">
                +
              </button>
              <button type="button" className="world-zoom-btn" onClick={() => adjustZoom(0.7)} aria-label="Zoom out">
                −
              </button>
              <button
                type="button"
                className="world-zoom-btn"
                onClick={() => applyCameraPreset("studio", true)}
                aria-label="Reset camera"
                title="Reset camera"
              >
                ↺
              </button>
            </div>
          </div>

          <div className="world-lab-dock">
            <div className="world-skin-row" role="group" aria-label="Minecraft character skin">
              <span className="world-skin-label">Skin 64×64</span>
              <div className="world-skin-pills">
                {MINECRAFT_SKINS.map((skin) => (
                  <button
                    key={skin.id}
                    type="button"
                    aria-pressed={skinId === skin.id}
                    title={`${skin.badge} · ${skin.credit}`}
                    className={`world-skin-pill ${skinId === skin.id ? "is-active" : ""}`}
                    onClick={() => setSkinId(skin.id)}
                  >
                    {skin.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="world-explode-row">
              <span>Teardown Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explodeSlider}
                onChange={(e) => {
                  setAutoTour(false);
                  const val = Number(e.target.value);
                  setExplodeSlider(val);
                  if (val > 0.25 && viewMode === "solid") setViewMode("exploded");
                  if (val === 0 && viewMode === "exploded") setViewMode("solid");
                }}
              />
              <span className="world-mono-val">{Math.round(explodeSlider * 100)}%</span>
            </label>

            <div className="world-subsystem-pills" role="group" aria-label="Isolate subsystem">
              {STEVE_SUBSYSTEMS.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  aria-pressed={subsystem === sub.id}
                  className={`world-sub-pill ${subsystem === sub.id ? "is-active" : ""}`}
                  onClick={() => {
                    setAutoTour(false);
                    setSubsystem(sub.id);
                    if (sub.id === "latent") {
                      setViewMode("xray");
                      setExplodeSlider(0);
                      applyCameraPreset("latent", false);
                    }
                  }}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Telemetry + Code World Model */}
        <div className="world-lab-inspector">
          <div className="world-action-row" role="group" aria-label="Agent action">
            {(["walk", "mine", "place", "jump"] as const).map((act) => (
              <button
                key={act}
                type="button"
                aria-pressed={action === act}
                className={`world-action-btn ${action === act ? "is-active" : ""}`}
                onClick={() => {
                  setAutoTour(false);
                  stateRef.current.action = act;
                  setAction(act);
                }}
              >
                {act === "walk" ? "Walk" : act === "mine" ? "Mine" : act === "place" ? "Place" : "Jump"}
              </button>
            ))}
          </div>

          <div className="world-sliders">
            <label className="world-slider-row">
              <span>Gravity g</span>
              <input
                type="range"
                min={3.7}
                max={18.0}
                step={0.1}
                value={gravity}
                onChange={(e) => {
                  setAutoTour(false);
                  setGravity(Number(e.target.value));
                }}
              />
              <span className="world-mono-val">{gravity.toFixed(1)} m/s²</span>
            </label>

            <label className="world-slider-row">
              <span>Rollout Speed v</span>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={speed}
                onChange={(e) => {
                  setAutoTour(false);
                  setSpeed(Number(e.target.value));
                }}
              />
              <span className="world-mono-val">{speed.toFixed(1)}×</span>
            </label>
          </div>

          <div className="world-telemetry-grid" aria-label="Live world-model state readouts">
            <div className="world-tel-cell">
              <span className="world-tel-lbl">Height y</span>
              <strong className="world-tel-val">{telemetry.y.toFixed(2)}m</strong>
            </div>
            <div className="world-tel-cell">
              <span className="world-tel-lbl">Vel v<sub>y</sub></span>
              <strong className="world-tel-val">{telemetry.vy.toFixed(1)}</strong>
            </div>
            <div className="world-tel-cell">
              <span className="world-tel-lbl">‖z_t‖</span>
              <strong className="world-tel-val">{telemetry.latentNorm.toFixed(2)}</strong>
            </div>
            <div className="world-tel-cell">
              <span className="world-tel-lbl">Reward</span>
              <strong className="world-tel-val">+{telemetry.reward.toFixed(2)}</strong>
            </div>
          </div>

          <div className="world-code-panel" aria-label="Code World Model symbolic transition">
            <div className="world-code-header">
              <span>world_step.py · Symbolic Transition</span>
              <span className="world-code-badge">line {telemetry.activeCodeLine + 1}</span>
            </div>
            <pre className="world-code-body">
              {CODE_WORLD_MODEL_LINES.map((line, idx) => (
                <div
                  key={idx}
                  className={`world-code-line ${telemetry.activeCodeLine === idx ? "is-active" : ""}`}
                >
                  <span className="world-code-ln">{String(idx + 1).padStart(2, "0")}</span>
                  <code>{line}</code>
                </div>
              ))}
            </pre>
          </div>

          <div className="world-lab-footer">
            {rareDrop ? (
              <button
                type="button"
                className="world-rare-drop"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("nai-family-codex", { detail: { highlight: rareDrop.id } }),
                  )
                }
                title="Hidden Nai-Family Easter egg — click to open Codex"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={rareDrop.img} alt={rareDrop.name} width={22} height={22} />
                <span>Rare drop: {rareDrop.name} (+100 sanity)</span>
              </button>
            ) : null}
            <button
              type="button"
              className="world-papers-link"
              onClick={jumpToWorldModelPapers}
            >
              Related: World Models Papers ↓
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { NailongMode } from "@/lib/teardown/nailong-kin";

const LAYER_EXPLODE_OFFSETS: Record<string, [number, number, number]> = {
  FrogYellow: [0, 0, -0.06],
  BellyCream: [0, -0.03, 0.56],
  EyeGreen: [0, 0.13, 0.34],
  EyeBlack: [0, 0.17, 0.56],
  EyeSpark: [0, 0.2, 0.72],
  MouthDark: [0, -0.06, 0.46],
  HandOlive: [0, -0.18, 0.14],
};

function readIsDarkTheme() {
  if (typeof document === "undefined") return false;
  return document.documentElement.getAttribute("data-theme") === "dark";
}

function createContactShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
    grad.addColorStop(0, "rgba(18, 28, 22, 0.24)");
    grad.addColorStop(0.6, "rgba(18, 28, 22, 0.10)");
    grad.addColorStop(1, "rgba(18, 28, 22, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type ExplodableLayer = {
  mesh: THREE.Mesh;
  name: string;
  offset: THREE.Vector3;
  material: THREE.MeshStandardMaterial;
  baseOpacity: number;
};

export function NailongAvatar() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<NailongMode>("idle");
  const [wireframe, setWireframe] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const modeRef = useRef<NailongMode>("idle");
  const wireframeRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const orbitRef = useRef({
    yaw: -0.14,
    pitch: 0.04,
    userDragged: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    wireframeRef.current = wireframe;
  }, [wireframe]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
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
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.set(0, 0.12, 3.95);
    camera.lookAt(0, 0.02, 0);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Warm studio 3-point lighting tuned for Naiwa's golden-yellow + frog-green PBR materials
    const hemiLight = new THREE.HemisphereLight(0xfffef8, 0xffc68a, 1.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.25);
    keyLight.position.set(2.2, 3.4, 3.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffeed8, 0.72);
    fillLight.position.set(-2.4, 1.2, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfff1d0, 0.58);
    rimLight.position.set(-1.8, 2.6, -2.8);
    scene.add(rimLight);

    const applyTheme = () => {
      const dark = readIsDarkTheme();
      scene.background = new THREE.Color(dark ? 0x121b17 : 0xf6f4ed);
      hemiLight.intensity = dark ? 1.32 : 1.55;
      rimLight.intensity = dark ? 0.76 : 0.58;
      rimLight.color.setHex(dark ? 0xffe4ad : 0xfff1d0);
    };
    applyTheme();

    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const orbitRoot = new THREE.Group();
    scene.add(orbitRoot);

    // Contact shadow disc grounded below Naiwa
    const shadowTex = trackTex(createContactShadowTexture());
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.75, 1.75)), shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, -0.84, 0);
    orbitRoot.add(shadowDisc);

    // Container normalized to GLB coordinate space
    const rigHolder = new THREE.Group();
    orbitRoot.add(rigHolder);

    // Glowing emerald core inside Naiwa's belly (revealed during Explode or Wireframe)
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, -0.14, 0.02);
    coreGroup.visible = false;
    rigHolder.add(coreGroup);

    const coreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3be8a6,
        emissive: 0x16a86c,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.12,
      }),
    );
    const coreMesh = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), coreMat);
    coreGroup.add(coreMesh);

    const coreRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x5df2ba,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const coreRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.018, 8, 28)), coreRingMat);
    coreRing.rotation.x = Math.PI / 3;
    coreGroup.add(coreRing);

    // CAD Explode dashed guide lines (6 rails: 2 eyes, mouth, belly, 2 hands)
    const guidePositions = new Float32Array(12 * 3);
    const guideGeo = trackGeo(new THREE.BufferGeometry());
    guideGeo.setAttribute("position", new THREE.BufferAttribute(guidePositions, 3));
    const guideMat = trackMat(
      new THREE.LineDashedMaterial({
        color: 0x157a58,
        dashSize: 0.06,
        gapSize: 0.04,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const explodeGuides = new THREE.LineSegments(guideGeo, guideMat);
    explodeGuides.visible = false;
    rigHolder.add(explodeGuides);

    // Runtime GLB animation + layer references
    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let duangAction: THREE.AnimationAction | null = null;
    let activeClip: "idle" | "duang" = "idle";
    let bodyLayer: ExplodableLayer | null = null;
    const layers: ExplodableLayer[] = [];

    const loader = new GLTFLoader();
    loader.load(
      "/models/naifrog.glb",
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry?.dispose();
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => m?.dispose());
            }
          });
          return;
        }

        const modelRoot = gltf.scene;
        // Measure native bounding box and fit cleanly inside the avatar frame
        modelRoot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(modelRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetHeight = 1.62;
        const normScale = size.y > 0.01 ? targetHeight / size.y : 0.85;
        rigHolder.scale.setScalar(normScale);
        rigHolder.position.set(-center.x * normScale, -center.y * normScale + 0.03, -center.z * normScale);
        shadowDisc.position.y = -targetHeight * 0.5 - 0.02;

        // Wire each primitive mesh for clean zero-tear CAD explode + wireframe support
        modelRoot.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          trackGeo(obj.geometry);

          const rawMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (!(rawMat instanceof THREE.MeshStandardMaterial)) return;
          trackMat(rawMat);

          const matName = rawMat.name || obj.name;
          rawMat.transparent = true;
          rawMat.opacity = 1;

          // Brighten FrogYellow slightly under ACES Filmic so it pops like classic Naiwa cream-yellow
          if (matName === "FrogYellow") {
            rawMat.emissive.setHex(0xffb81c);
            rawMat.emissiveIntensity = 0.08;
          } else if (matName === "EyeGreen") {
            rawMat.emissive.setHex(0x2da844);
            rawMat.emissiveIntensity = 0.12;
          } else if (matName === "EyeSpark") {
            rawMat.emissive.setHex(0xffffff);
            rawMat.emissiveIntensity = 0.35;
          }

          // Allow rigid CAD layer translation on SkinnedMesh without stretching skeleton weights
          if (obj instanceof THREE.SkinnedMesh) {
            obj.frustumCulled = false;
            obj.updateMatrixWorld = function (force?: boolean) {
              THREE.SkinnedMesh.prototype.updateMatrixWorld.call(this, force);
              if (this.parent) {
                this.bindMatrixInverse.copy(this.parent.matrixWorld).invert();
              }
            };
          }

          const offsetTuple = LAYER_EXPLODE_OFFSETS[matName] ?? [0, 0, 0.2];
          const layer: ExplodableLayer = {
            mesh: obj,
            name: matName,
            offset: new THREE.Vector3(...offsetTuple),
            material: rawMat,
            baseOpacity: 1,
          };
          layers.push(layer);
          if (matName === "FrogYellow") {
            bodyLayer = layer;
          }
        });

        rigHolder.add(modelRoot);

        // Set up native skeletal AnimationMixer
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(modelRoot);
          const idleClip =
            gltf.animations.find((c) => c.name === "Idle") ?? gltf.animations[0];
          const actionClip =
            gltf.animations.find((c) => c.name === "Run") ??
            gltf.animations.find((c) => c.name === "Attack") ??
            gltf.animations[0];

          idleAction = mixer.clipAction(idleClip);
          idleAction.setLoop(THREE.LoopRepeat, Infinity);
          idleAction.play();

          duangAction = mixer.clipAction(actionClip);
          duangAction.setLoop(THREE.LoopRepeat, Infinity);
          duangAction.timeScale = 1.15;
          activeClip = "idle";
        }

        setModelLoaded(true);
      },
      undefined,
      () => {
        if (!disposed) setWebglFailed(true);
      },
    );

    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    const handleResize = () => {
      const w = Math.max(container.clientWidth, 160);
      const h = Math.max(container.clientHeight, 160);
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
    let explodeProgress = 0;
    let duangBlend = 0;
    let duangClock = 0;
    const startTime = performance.now();
    let prevTime = startTime;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (!isVisible && !checkInViewport()) {
        prevTime = now;
        return;
      }

      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      const elapsed = reducedMotion ? 0 : (now - startTime) / 1000;
      const currentMode = modeRef.current;

      // Crossfade native skeletal clips between Idle and Duang (Run)
      const wantClip = currentMode === "wave" ? "duang" : "idle";
      if (mixer && idleAction && duangAction && wantClip !== activeClip) {
        const from = activeClip === "idle" ? idleAction : duangAction;
        const to = wantClip === "idle" ? idleAction : duangAction;
        to.reset().setEffectiveTimeScale(wantClip === "duang" ? 1.2 : 1.0).setEffectiveWeight(1).play();
        if (wantClip === "duang") {
          // Jump straight into an expressive mid-stride frame so Duang is immediately visible
          to.time = 0.16;
        }
        from.crossFadeTo(to, 0.18, false);
        activeClip = wantClip;
      }
      // Respect reducedMotion for passive idle, but always animate when user explicitly activates Duang
      if (mixer) {
        if (!reducedMotion || currentMode === "wave") {
          mixer.update(dt);
        }
      }
      if (currentMode === "wave") {
        duangClock += dt;
      }

      const targetExplode = currentMode === "explode" ? 1 : 0;
      explodeProgress += (targetExplode - explodeProgress) * Math.min(1, dt * 8.5);

      const targetDuang = currentMode === "wave" ? 1 : 0;
      duangBlend += (targetDuang - duangBlend) * Math.min(1, dt * 9.0);

      // Clean top clearance below the badge in Idle + smooth dolly-out in Explode
      camera.position.set(0, 0.14 + explodeProgress * 0.08, 4.28 + explodeProgress * 0.92);
      camera.lookAt(0, 0.11 + explodeProgress * 0.02, 0);

      // Gentle gaze tilt + automatic 3/4 CAD showcase turn when exploding (unless user dragged)
      const autoCadYaw = orbitRef.current.userDragged ? 0 : -0.44 * explodeProgress;
      const gazeYaw = pointerRef.current.x * 0.22;
      const gazePitch = pointerRef.current.y * 0.12;
      const duangWiggle = duangBlend * Math.sin(duangClock * 8.4 + 0.7) * 0.11;
      orbitRoot.rotation.y = orbitRef.current.yaw + autoCadYaw + gazeYaw + duangWiggle * 1.4;
      orbitRoot.rotation.x = orbitRef.current.pitch + gazePitch;
      orbitRoot.rotation.z = duangWiggle;

      // Elastic Duang squash-and-stretch bounce layered smoothly over skeletal animation
      const bounceWave = Math.sin(duangClock * 9.2 + 0.9);
      const squashY = 1 + duangBlend * bounceWave * 0.1;
      const squashXZ = 1 - duangBlend * bounceWave * 0.065;
      orbitRoot.scale.set(squashXZ, squashY, squashXZ);
      orbitRoot.position.y = duangBlend * (0.04 + Math.max(0, bounceWave) * 0.09);

      // Apply Explode layer offsets + wireframe + translucent body shell
      const wf = wireframeRef.current;
      for (const layer of layers) {
        if (layer.material.wireframe !== wf) {
          layer.material.wireframe = wf;
        }
        layer.mesh.position.copy(layer.offset).multiplyScalar(explodeProgress);
      }

      if (bodyLayer) {
        bodyLayer.material.opacity = 1 - explodeProgress * 0.62;
        bodyLayer.material.depthWrite = explodeProgress < 0.12;
      }

      // Reveal glowing internal energy core during Explode or Wireframe
      coreGroup.visible = explodeProgress > 0.04 || wf;
      coreMesh.rotation.y = elapsed * 1.5;
      coreMesh.rotation.x = elapsed * 0.9;
      coreRing.rotation.z = -elapsed * 1.2;

      // Update CAD dashed guide lines connecting layers back to body
      if (explodeProgress > 0.04) {
        explodeGuides.visible = true;
        const e = explodeProgress;
        const arr = guideGeo.attributes.position.array as Float32Array;
        // Left eye optical stack rail
        arr.set([-0.22, 0.46, 0.34, -0.22, 0.46 + 0.2 * e, 0.34 + 0.72 * e], 0);
        // Right eye optical stack rail
        arr.set([0.22, 0.46, 0.34, 0.22, 0.46 + 0.2 * e, 0.34 + 0.72 * e], 6);
        // Mouth rail
        arr.set([0, 0.25, 0.42, 0, 0.25 - 0.06 * e, 0.42 + 0.46 * e], 12);
        // Belly cream plate rail
        arr.set([0, -0.18, 0.4, 0, -0.18 - 0.03 * e, 0.4 + 0.56 * e], 18);
        // Left olive glove rail
        arr.set([-0.72, -0.5, 0.06, -0.72, -0.5 - 0.18 * e, 0.06 + 0.14 * e], 24);
        // Right olive glove rail
        arr.set([0.72, -0.5, 0.06, 0.72, -0.5 - 0.18 * e, 0.06 + 0.14 * e], 30);
        guideGeo.attributes.position.needsUpdate = true;
        explodeGuides.computeLineDistances();
      } else {
        explodeGuides.visible = false;
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      mixer?.stopAllAction();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    orbitRef.current.dragging = true;
    orbitRef.current.userDragged = true;
    orbitRef.current.lastX = event.clientX;
    orbitRef.current.lastY = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerRef.current.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    }

    if (orbitRef.current.dragging) {
      const dx = event.clientX - orbitRef.current.lastX;
      const dy = event.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;
      orbitRef.current.yaw += dx * 0.012;
      orbitRef.current.pitch = Math.max(-0.45, Math.min(0.45, orbitRef.current.pitch + dy * 0.008));
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    orbitRef.current.dragging = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className="nailong-avatar-shell">
      <div
        ref={containerRef}
        className="nailong-canvas-frame"
        title="3D Naiwa GLB (OStonefishO/NaiwaSurvival) · drag to orbit"
      >
        {webglFailed ? (
          <div className="webgl-fallback">
            <span className="webgl-fallback-badge">ZC · 3D Avatar</span>
            <p className="webgl-fallback-text">Naiwa 3D Avatar (WebGL unavailable)</p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="nailong-canvas"
            aria-label="Interactive 3D Naiwa character avatar — drag to rotate"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              pointerRef.current.x = 0;
              pointerRef.current.y = 0;
            }}
          />
        )}

        <span className="nailong-top-badge" aria-hidden="true">
          {!modelLoaded
            ? "Loading 3D…"
            : mode === "explode"
              ? "7 layers · exploded"
              : mode === "wave"
                ? "Duang! · rigged"
                : "Naiwa · 3D GLB"}
        </span>
      </div>

      <div className="nailong-controls" role="group" aria-label="Naiwa 3D avatar controls">
        <button
          type="button"
          className={`nailong-pill ${mode === "wave" ? "is-active" : ""}`}
          aria-pressed={mode === "wave"}
          onClick={() => setMode((prev) => (prev === "wave" ? "idle" : "wave"))}
        >
          Duang
        </button>
        <button
          type="button"
          className={`nailong-pill ${mode === "explode" ? "is-active" : ""}`}
          aria-pressed={mode === "explode"}
          onClick={() => setMode((prev) => (prev === "explode" ? "idle" : "explode"))}
        >
          Explode
        </button>
        <button
          type="button"
          className={`nailong-pill ${wireframe ? "is-active" : ""}`}
          aria-pressed={wireframe}
          onClick={() => setWireframe((prev) => !prev)}
        >
          Wire
        </button>
      </div>
    </div>
  );
}

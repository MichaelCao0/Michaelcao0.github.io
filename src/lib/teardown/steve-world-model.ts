export type SteveAction = "walk" | "mine" | "place" | "jump";
export type SteveViewMode = "solid" | "exploded" | "xray";
export type SteveSubsystem = "all" | "perception" | "latent" | "policy" | "world";
export type SteveCameraPreset = "studio" | "exploded" | "latent" | "voxel";

export type SteveParams = {
  gravity: number;
  speed: number;
  explode: number;
};

export type SteveWorldState = {
  x: number;
  y: number;
  z: number;
  vy: number;
  gaitPhase: number;
  torsoPitch: number;
  headYaw: number;
  headPitch: number;
  rightArmPitch: number;
  rightArmRoll: number;
  leftArmPitch: number;
  rightLegPitch: number;
  leftLegPitch: number;
  pickaxeSwing: number;
  grounded: boolean;
  blockProgress: number;
  blockMode: "intact" | "mining" | "placed";
  debrisPhase: number;
  latentSpin: number;
  latentNorm: number;
  reward: number;
  activeCodeLine: number;
  transitionSummary: string;
};

export const STEVE_SUBSYSTEMS: Array<{ id: SteveSubsystem; label: string }> = [
  { id: "all", label: "All Parts" },
  { id: "perception", label: "Head · Perception o_t" },
  { id: "latent", label: "Core · Latent z_t" },
  { id: "policy", label: "Body · Policy π(a_t|z_t)" },
  { id: "world", label: "Grid · World s_{t+1}" },
];

export const STEVE_CAMERA_PRESETS: Record<
  SteveCameraPreset,
  { label: string; theta: number; phi: number; radius: number; targetY: number }
> = {
  studio: { label: "3/4 Studio", theta: 0.54, phi: 1.15, radius: 5.1, targetY: 0.96 },
  exploded: { label: "Exploded", theta: 0.86, phi: 1.07, radius: 6.25, targetY: 1.12 },
  latent: { label: "Latent z_t", theta: 0.28, phi: 1.16, radius: 4.35, targetY: 1.02 },
  voxel: { label: "Voxel Env", theta: -0.62, phi: 0.98, radius: 5.35, targetY: 0.74 },
};

export const CODE_WORLD_MODEL_LINES: string[] = [
  "def step(s_t, a_t, g, v):",
  "  z_t = encode(o_t, s_t)  # latent state",
  "  if a_t == 'walk':",
  "    dx = v*cos(phi); gait = (phi+dt*v)%2π",
  "  elif a_t == 'mine':",
  "    hp -= swing(z_t); debris(hp <= 0)",
  "  elif a_t == 'place':",
  "    grid[target] = EmeraldBlock(rise)",
  "  elif a_t == 'jump':",
  "    y = max(0, v0*u - .5*g*u**2); vy=v0-g*u",
  "  s_next = integrate(s_t, z_t, g, v)",
  "  return s_next, reward(s_next, target)",
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function sampleSteveWorld(
  t: number,
  action: SteveAction,
  params: SteveParams,
): SteveWorldState {
  const safeT = Number.isFinite(t) ? t : 0;
  const g = clamp(Number.isFinite(params.gravity) ? params.gravity : 9.8, 3.7, 18.0);
  const v = clamp(Number.isFinite(params.speed) ? params.speed : 1.0, 0.4, 2.0);
  const latentSpin = safeT * 1.45;

  if (action === "walk") {
    const gaitPhase = (safeT * 4.4 * v) % (Math.PI * 2);
    const swing = Math.sin(gaitPhase) * 0.62;
    // Keep bounce subtle and >= 0 so soles stay cleanly grounded
    const bounce = Math.abs(Math.sin(gaitPhase)) * 0.018;
    const stepCycle = Math.floor((safeT * 2.2) % 3);
    const activeCodeLine = stepCycle === 0 ? 3 : stepCycle === 1 ? 11 : 1;

    return {
      x: 0,
      y: bounce,
      z: 0,
      vy: 0,
      gaitPhase,
      torsoPitch: 0.04,
      headYaw: Math.sin(safeT * 1.5 * v) * 0.24,
      headPitch: Math.sin(safeT * 2.0 * v) * 0.04,
      rightArmPitch: -swing * 0.82,
      rightArmRoll: 0.04,
      leftArmPitch: swing * 0.82,
      rightLegPitch: swing,
      leftLegPitch: -swing,
      pickaxeSwing: 0,
      grounded: true,
      blockProgress: 0,
      blockMode: "intact",
      debrisPhase: 0,
      latentSpin,
      latentNorm: 1.18 + Math.abs(Math.sin(gaitPhase)) * 0.16,
      reward: 0.42,
      activeCodeLine,
      transitionSummary: `walk · φ=${gaitPhase.toFixed(2)} rad`,
    };
  }

  if (action === "mine") {
    const cycle = (safeT * 1.35 * v) % 2.4;
    const hitPhase = (cycle * 3.8) % 1;
    const swingWave = Math.sin(hitPhase * Math.PI * 2);
    const blockProgress = clamp(cycle / 2.05, 0, 1);
    const shattered = cycle >= 2.05;
    const debrisPhase = shattered ? clamp((cycle - 2.05) / 0.35, 0, 1) : 0;
    const activeCodeLine = shattered ? 5 : hitPhase > 0.78 ? 1 : 5;

    return {
      x: 0,
      y: 0,
      z: 0.04,
      vy: 0,
      gaitPhase: cycle,
      torsoPitch: 0.1 + Math.max(0, swingWave) * 0.07,
      headYaw: 0.1,
      headPitch: 0.22,
      rightArmPitch: -1.05 - swingWave * 0.7,
      rightArmRoll: -0.14,
      leftArmPitch: -0.18,
      rightLegPitch: -0.08,
      leftLegPitch: 0.08,
      pickaxeSwing: swingWave,
      grounded: true,
      blockProgress,
      blockMode: "mining",
      debrisPhase,
      latentSpin,
      latentNorm: 1.46 + (shattered ? 0.24 : Math.abs(swingWave) * 0.18),
      reward: shattered ? 1.0 : Number((blockProgress * 0.65).toFixed(2)),
      activeCodeLine,
      transitionSummary: shattered
        ? "mine · block broken (+1.00)"
        : `mine · hp=${Math.round((1 - blockProgress) * 100)}%`,
    };
  }

  if (action === "place") {
    const cycle = (safeT * 1.15 * v) % 2.2;
    const blockProgress = clamp(cycle / 1.4, 0, 1);
    const armDip = Math.sin(clamp(cycle / 0.9, 0, 1) * Math.PI);
    const activeCodeLine = cycle < 1.5 ? 7 : cycle < 1.9 ? 11 : 1;

    return {
      x: 0,
      y: 0,
      z: 0.02,
      vy: 0,
      gaitPhase: cycle,
      torsoPitch: 0.08 * armDip,
      headYaw: 0.08,
      headPitch: 0.25 * armDip + 0.06,
      rightArmPitch: -0.35 - armDip * 0.82,
      rightArmRoll: -0.1,
      leftArmPitch: -0.1,
      rightLegPitch: 0,
      leftLegPitch: 0,
      pickaxeSwing: 0,
      grounded: true,
      blockProgress,
      blockMode: "placed",
      debrisPhase: 0,
      latentSpin,
      latentNorm: 1.32 + armDip * 0.15,
      reward: blockProgress >= 1 ? 0.85 : Number((blockProgress * 0.7).toFixed(2)),
      activeCodeLine,
      transitionSummary: `place · voxel=${Math.round(blockProgress * 100)}%`,
    };
  }

  // "jump" — exact projectile parabola driven by g, never sinking below y = 0
  const v0 = 5.4;
  const airTime = (2 * v0) / g;
  const settleTime = 0.24;
  const period = airTime + settleTime;
  const uRaw = (safeT * v) % period;

  if (uRaw <= airTime) {
    const u = uRaw;
    const yPhys = Math.max(0, v0 * u - 0.5 * g * u * u);
    const vy = v0 - g * u;
    const airRatio = u / airTime;
    const activeCodeLine = airRatio > 0.88 ? 10 : 9;

    return {
      x: 0,
      y: yPhys * 0.5,
      z: 0,
      vy,
      gaitPhase: airRatio * Math.PI,
      torsoPitch: clamp(-vy * 0.015, -0.09, 0.1),
      headYaw: 0,
      headPitch: clamp(-vy * 0.025, -0.16, 0.14),
      rightArmPitch: -0.78 - Math.sin(airRatio * Math.PI) * 0.52,
      rightArmRoll: 0.16,
      leftArmPitch: -0.78 - Math.sin(airRatio * Math.PI) * 0.52,
      rightLegPitch: Math.sin(airRatio * Math.PI) * 0.34,
      leftLegPitch: -Math.sin(airRatio * Math.PI) * 0.24,
      pickaxeSwing: 0,
      grounded: false,
      blockProgress: 0,
      blockMode: "intact",
      debrisPhase: 0,
      latentSpin,
      latentNorm: 1.35 + clamp(yPhys / 3.0, 0, 0.6),
      reward: Number((0.5 + yPhys * 0.18).toFixed(2)),
      activeCodeLine,
      transitionSummary: `jump · y=${yPhys.toFixed(2)}m vy=${vy.toFixed(1)}`,
    };
  }

  // Brief landing absorb at exact ground level y = 0
  const settleU = (uRaw - airTime) / settleTime;
  const crouch = Math.sin(settleU * Math.PI);
  return {
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    gaitPhase: 0,
    torsoPitch: 0.11 * crouch,
    headYaw: 0,
    headPitch: 0.07 * crouch,
    rightArmPitch: 0.14 * crouch,
    rightArmRoll: 0.05,
    leftArmPitch: 0.14 * crouch,
    rightLegPitch: -0.12 * crouch,
    leftLegPitch: 0.12 * crouch,
    pickaxeSwing: 0,
    grounded: true,
    blockProgress: 0,
    blockMode: "intact",
    debrisPhase: 0,
    latentSpin,
    latentNorm: 1.15,
    reward: 0.5,
    activeCodeLine: 11,
    transitionSummary: "jump · landed (s_{t+1})",
  };
}

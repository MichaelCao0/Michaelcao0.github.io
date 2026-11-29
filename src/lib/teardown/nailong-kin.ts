export type NailongMode = "idle" | "wave" | "explode";

export type NailongPartId = "head" | "eyes" | "bellyCore" | "limbs" | "tail";

export type NailongPose = {
  breathScaleX: number;
  breathScaleY: number;
  bellyJiggleX: number;
  bellyJiggleY: number;
  bellyJiggleZ: number;
  bodyY: number;
  headYaw: number;
  headPitch: number;
  headBob: number;
  blinkScaleY: number;
  leftArmZ: number;
  rightArmZ: number;
  rightArmWaveX: number;
  tailYaw: number;
  tailPitch: number;
  leftFootY: number;
  rightFootY: number;
  explodeOffsets: Record<NailongPartId, [number, number, number]>;
};

export const NAILONG_PARTS: Array<{ id: NailongPartId; label: string }> = [
  { id: "head", label: "Round Head" },
  { id: "eyes", label: "Emerald Eyes" },
  { id: "bellyCore", label: "Soft-Body Belly" },
  { id: "limbs", label: "Stubby Limbs" },
  { id: "tail", label: "Plump Tail" },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function cleanZero(value: number) {
  return Object.is(value, -0) ? 0 : value;
}

export function sampleNailongPose(
  t: number,
  mode: NailongMode,
  explodeProgress: number,
  pointerX: number,
  pointerY: number,
): NailongPose {
  const safeT = Number.isFinite(t) ? t : 0;
  const exp = clamp(Number.isFinite(explodeProgress) ? explodeProgress : 0, 0, 1);
  const px = clamp(Number.isFinite(pointerX) ? pointerX : 0, -1, 1);
  const py = clamp(Number.isFinite(pointerY) ? pointerY : 0, -1, 1);

  const breath = Math.sin(safeT * 2.5);
  const isWave = mode === "wave";
  const hopWave = isWave ? Math.abs(Math.sin(safeT * 5.6)) : 0;
  const jiggleWave = isWave ? Math.sin(safeT * 11.2) : Math.sin(safeT * 2.5) * 0.14;

  // Natural blink every 3.2s (~0.14s blink duration)
  const blinkCycle = safeT % 3.2;
  let blinkScaleY = 1;
  if (blinkCycle < 0.14) {
    const phase = blinkCycle / 0.14;
    blinkScaleY = 1 - Math.sin(phase * Math.PI) * 0.9;
  }

  const headYaw = px * 0.28 + Math.sin(safeT * 1.15) * 0.04;
  const headPitch = -py * 0.14 + breath * 0.018;
  const headBob = breath * 0.01 + hopWave * 0.04;

  // Left arm (-X): positive Z lifts slightly outward/up; Right arm (+X): positive Z lifts UP cheerfully!
  const leftArmZ = isWave
    ? -0.78 - Math.sin(safeT * 5.6) * 0.18
    : 0.42 + breath * 0.04;
  const rightArmZ = isWave
    ? 1.95 + Math.sin(safeT * 10.2) * 0.34
    : -0.42 - breath * 0.04;
  const rightArmWaveX = isWave ? -0.22 : 0.14;

  const tailYaw = isWave
    ? Math.sin(safeT * 11.0) * 0.42
    : Math.sin(safeT * 2.6) * 0.16;
  const tailPitch = isWave ? Math.abs(Math.sin(safeT * 5.5)) * 0.14 : breath * 0.04;

  const leftFootY = isWave ? Math.max(0, Math.sin(safeT * 5.6)) * 0.045 : 0;
  const rightFootY = isWave ? Math.max(0, -Math.sin(safeT * 5.6)) * 0.045 : 0;

  const explodeOffsets: Record<NailongPartId, [number, number, number]> = {
    head: [0, cleanZero(0.3 * exp), cleanZero(0.02 * exp)],
    eyes: [0, cleanZero(0.01 * exp), cleanZero(0.22 * exp)],
    bellyCore: [0, cleanZero(-0.02 * exp), cleanZero(0.58 * exp)],
    limbs: [cleanZero(0.28 * exp), cleanZero(-0.14 * exp), 0],
    tail: [cleanZero(0.2 * exp), cleanZero(-0.08 * exp), cleanZero(-0.24 * exp)],
  };

  return {
    breathScaleX: 1 + breath * 0.016,
    breathScaleY: 1 - breath * 0.014,
    bellyJiggleX: 1 + jiggleWave * (isWave ? 0.095 : 0.014),
    bellyJiggleY: 1 - jiggleWave * (isWave ? 0.08 : 0.012),
    bellyJiggleZ: 1 + jiggleWave * (isWave ? 0.105 : 0.016),
    bodyY: breath * 0.008 + hopWave * 0.085,
    headYaw,
    headPitch,
    headBob,
    blinkScaleY,
    leftArmZ,
    rightArmZ,
    rightArmWaveX,
    tailYaw,
    tailPitch,
    leftFootY,
    rightFootY,
    explodeOffsets,
  };
}

"use client";

/**
 * Lightweight client-side audio & procedural Web Audio SFX helper.
 * - Never autoplays on page load; all sounds fire strictly in response to user gestures or opt-in toggles.
 * - Naiwa laugh clips use MIT-licensed local files under /naiwa/.
 * - Minecraft World Model Lab SFX are synthesized procedurally via Web Audio API (0 KB audio assets, copyright-free).
 */

let sharedCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;
let activeLaughAudio: HTMLAudioElement | null = null;
const cachedClips = new Map<string, HTMLAudioElement>();

function getOrCreateClip(src: string): HTMLAudioElement {
  let audio = cachedClips.get(src);
  if (!audio) {
    audio = new Audio(src);
    audio.preload = "auto";
    cachedClips.set(src, audio);
  }
  return audio;
}

/** Warm browser audio cache for instant playback when the Nai-Family Codex opens. */
export function preloadNaiwaAudio(): void {
  if (typeof window === "undefined") return;
  for (const src of ["/naiwa/laugh.wav", "/naiwa/laugh-long.mp3", "/naiwa/andi.mp3"]) {
    try {
      const clip = getOrCreateClip(src);
      if (clip.readyState === 0) clip.load();
    } catch {
      // ignore audio preload errors
    }
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.35);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

export function stopNaiwaLaugh(): void {
  if (activeLaughAudio) {
    try {
      activeLaughAudio.pause();
      activeLaughAudio.currentTime = 0;
    } catch {
      // ignore media cleanup errors
    }
    activeLaughAudio = null;
  }
}

export function playNaiwaLaugh(variant: "short" | "long" = "short", volume = 0.62): void {
  if (typeof window === "undefined") return;
  stopNaiwaLaugh();
  const src = variant === "long" ? "/naiwa/laugh-long.mp3" : "/naiwa/laugh.wav";
  try {
    const audio = getOrCreateClip(src);
    audio.currentTime = 0;
    audio.volume = Math.max(0, Math.min(1, volume));
    activeLaughAudio = audio;
    audio.addEventListener(
      "ended",
      () => {
        if (activeLaughAudio === audio) activeLaughAudio = null;
      },
      { once: true },
    );
    void audio.play().catch(() => {
      if (activeLaughAudio === audio) activeLaughAudio = null;
    });
  } catch {
    // Audio unavailable in restricted environments
  }
}

/** Play Naidan's iconic "Andi~" voice clip (/naiwa/andi.mp3). */
export function playNaidanAndi(volume = 0.72): void {
  if (typeof window === "undefined") return;
  stopNaiwaLaugh();
  try {
    const audio = getOrCreateClip("/naiwa/andi.mp3");
    audio.currentTime = 0;
    audio.volume = Math.max(0, Math.min(1, volume));
    activeLaughAudio = audio;
    audio.addEventListener(
      "ended",
      () => {
        if (activeLaughAudio === audio) activeLaughAudio = null;
      },
      { once: true },
    );
    void audio.play().catch(() => {
      if (activeLaughAudio === audio) activeLaughAudio = null;
    });
  } catch {
    // Audio unavailable in restricted environments
  }
}

/** Playful high-pitched double-squeak chirp for Naishu ("奶鼠!"). */
export function playNaishuSqueak(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const chirps: Array<[number, number, number]> = [
    [0, 1080, 1620],
    [0.13, 1240, 1860],
  ];
  chirps.forEach(([offset, startHz, endHz]) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(startHz * 1.12, t + 0.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  });
}

/** Crisp Minecraft-inspired grass/stone footstep. */
export function playMcStep(foot: "left" | "right"): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const jitter = 0.92 + Math.random() * 0.16;
  const baseFreq = foot === "left" ? 560 : 640;

  // Filtered noise crunch
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(baseFreq * jitter, now);
  filter.Q.setValueAtTime(2.2, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);

  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.075);

  // Subtle grounded thud
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(125 * jitter, now);
  osc.frequency.exponentialRampToValueAtTime(58, now + 0.055);
  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.11, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.connect(oscGain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.065);
}

/** Pickaxe strike against an emerald/stone voxel block. */
export function playMcMineHit(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const jitter = 0.9 + Math.random() * 0.22;

  // Woody/stone knock transient
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1350 * jitter, now);
  filter.Q.setValueAtTime(3.2, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);

  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.064);

  // Stone clack resonance
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(240 * jitter, now);
  osc.frequency.exponentialRampToValueAtTime(92, now + 0.045);
  const oscFilter = ctx.createBiquadFilter();
  oscFilter.type = "lowpass";
  oscFilter.frequency.setValueAtTime(620, now);
  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.09, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  osc.connect(oscFilter).connect(oscGain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

/** Voxel shatter + bright crystalline XP-orb pickup chime. */
export function playMcBlockBreak(isRareDrop = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Chunky stone crumble burst
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(920, now);
  filter.frequency.exponentialRampToValueAtTime(320, now + 0.16);
  filter.Q.setValueAtTime(1.4, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.32, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.18);

  // Two-note emerald / XP chime (or sparkly 3-note chime on rare drop)
  const notes = isRareDrop ? [784, 1046.5, 1568] : [880, 1318.5];
  notes.forEach((freq, idx) => {
    const t = now + 0.06 + idx * 0.055;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(isRareDrop ? 0.14 : 0.1, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

/** Solid block placement thud. */
export function playMcPlace(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(195, now);
  osc.frequency.exponentialRampToValueAtTime(98, now + 0.075);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

/** Soft cushioned jump landing tap. */
export function playMcJumpLand(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(135, now);
  osc.frequency.exponentialRampToValueAtTime(56, now + 0.08);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.095);
}

/** Short playful retro chime when a Nai-Family Easter egg triggers. */
export function playEasterEggChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.055;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  });
}

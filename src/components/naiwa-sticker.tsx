"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { playNaiwaLaugh, stopNaiwaLaugh } from "@/lib/sound-fx";

/**
 * 2D Naiwa (奶蛙) sticker avatar.
 * Assets: MIT-licensed desktop-pet frames + laugh audio from Nailong-Studio/NaiWa-Wallpaper (see /naiwa/CREDITS.md).
 * Tap plays the animated laughing frames + 1.8s laugh clip (with an optional mute corner toggle).
 * Rapid 5x tap secretly summons the Nai-Family (奶家人) bottom parade Easter egg.
 */
export function NaiwaSticker() {
  const [laughing, setLaughing] = useState(false);
  const [laughFrame, setLaughFrame] = useState<0 | 1>(0);
  const [muted, setMuted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef<number | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const tapTimesRef = useRef<number[]>([]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (frameIntervalRef.current !== null) window.clearInterval(frameIntervalRef.current);
      stopNaiwaLaugh();
    },
    [],
  );

  const laugh = useCallback(() => {
    setLaughing(true);
    setLaughFrame(0);
    if (!muted) {
      playNaiwaLaugh("short");
    }

    if (frameIntervalRef.current !== null) window.clearInterval(frameIntervalRef.current);
    if (!reducedMotion) {
      frameIntervalRef.current = window.setInterval(() => {
        setLaughFrame((prev) => (prev === 0 ? 1 : 0));
      }, 240);
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setLaughing(false);
      setLaughFrame(0);
      if (frameIntervalRef.current !== null) {
        window.clearInterval(frameIntervalRef.current);
        frameIntervalRef.current = null;
      }
    }, 1850);

    // Track 5 rapid taps within 4s to trigger the hidden Nai-Family parade Easter egg
    const now = Date.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 4000);
    recent.push(now);
    if (recent.length >= 5) {
      tapTimesRef.current = [];
      window.dispatchEvent(new CustomEvent("nai-family-parade", { detail: { trigger: "combo" } }));
    } else {
      tapTimesRef.current = recent;
    }
  }, [muted, reducedMotion]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next) stopNaiwaLaugh();
      return next;
    });
  }, []);

  const src = laughing
    ? laughFrame === 1
      ? "/naiwa/laugh-up.png"
      : "/naiwa/laugh.png"
    : reducedMotion
      ? "/naiwa/listen.png"
      : "/naiwa/idle.gif";

  return (
    <div className="nailong-avatar-shell">
      <div
        className="nailong-canvas-frame naiwa-sticker-frame"
        title="Naiwa 奶蛙 · tap to laugh (sound on)"
      >
        <button
          type="button"
          className={`naiwa-sticker ${laughing ? "is-laughing" : ""}`}
          onClick={laugh}
          aria-label="Naiwa mascot — tap to make it laugh"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Naiwa, a round yellow frog mascot" width={180} height={180} draggable={false} />
        </button>
        <span className="naiwa-sticker-shadow" aria-hidden="true" />
        <span className="nailong-top-badge" aria-hidden="true">
          {laughing ? "Haha!" : "Naiwa"}
        </span>
        <button
          type="button"
          className={`naiwa-mute-btn ${muted ? "is-muted" : ""}`}
          aria-pressed={muted}
          aria-label={muted ? "Unmute Naiwa laugh sound" : "Mute Naiwa laugh sound"}
          title={muted ? "Unmute laugh SFX" : "Mute laugh SFX"}
          onClick={toggleMute}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>
      <p className="naiwa-sticker-hint">{muted ? "tap me (muted)" : "tap to laugh ♪"}</p>
    </div>
  );
}

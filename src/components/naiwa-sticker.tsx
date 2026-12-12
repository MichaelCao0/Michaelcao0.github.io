"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 2D Naiwa (奶蛙) sticker avatar.
 * Assets: MIT-licensed desktop-pet frames from Nailong-Studio/NaiWa-Wallpaper (see /naiwa/CREDITS.md).
 * Idle loop is the community "桌宠 · 待机" GIF; tapping plays the "大笑" frame with a squash-and-stretch hop.
 */
export function NaiwaSticker() {
  const [laughing, setLaughing] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef<number | null>(null);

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
    },
    [],
  );

  const laugh = useCallback(() => {
    setLaughing(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setLaughing(false), 1500);
  }, []);

  const src = laughing ? "/naiwa/laugh.png" : reducedMotion ? "/naiwa/listen.png" : "/naiwa/idle.gif";

  return (
    <div className="nailong-avatar-shell">
      <div
        className="nailong-canvas-frame naiwa-sticker-frame"
        title="Naiwa 奶蛙 · tap to make it laugh"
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
          {laughing ? "Hehe!" : "Naiwa"}
        </span>
      </div>
      <p className="naiwa-sticker-hint">tap me</p>
    </div>
  );
}

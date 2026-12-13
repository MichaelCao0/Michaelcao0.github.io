"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  playEasterEggChime,
  playNaidanAndi,
  playNaishuSqueak,
  playNaiwaLaugh,
  preloadNaiwaAudio,
  stopNaiwaLaugh,
} from "@/lib/sound-fx";

type FamilyMemberId = "naiwa" | "naidan" | "naishu";

const NAI_FAMILY_MEMBERS: Array<{
  id: FamilyMemberId;
  zh: string;
  en: string;
  img: string;
  activeImg: string;
  cry: string;
  tagline: string;
  note: string;
}> = [
  {
    id: "naiwa",
    zh: "奶蛙",
    en: "Naiwa",
    img: "/naiwa/idle.gif",
    activeImg: "/naiwa/laugh.png",
    cry: "哈哈哈！",
    tagline: "The Laughing Pear",
    note: "Cream-yellow body, iconic green frog eyes, and unstoppable laughter.",
  },
  {
    id: "naidan",
    zh: "奶蛋",
    en: "Naidan",
    img: "/naiwa/naidan.png",
    activeImg: "/naiwa/naidan.png",
    cry: "Andi～!",
    tagline: "“Andi～” · 奶蛋",
    note: "圆滚滚的奶家族蛋形态，开口经典名台词就是喊一声「Andi～！」",
  },
  {
    id: "naishu",
    zh: "奶鼠",
    en: "Naishu",
    img: "/naiwa/naishu.png",
    activeImg: "/naiwa/naishu-laugh.png",
    cry: "奶鼠！",
    tagline: "“奶鼠！” · 奶家鼠鼠",
    note: "大圆耳配细长尾巴的调皮小黄鼠，一戳就咧嘴喊「奶鼠！」",
  },
];

/**
 * Zero-footprint global hidden Easter egg layer for the Nai-Family (奶家人: 奶蛙 / 奶蛋 / 奶鼠).
 * Renders nothing until discovered via:
 *   1. Rapid 5x tap on the Naiwa avatar -> bottom parade
 *   2. Stepping zhe_cao.py all the way to the final return statement -> celebration parade
 *   3. Mining rare drops (奶蛋 / 奶鼠) in the 3D World Model Lab
 *   4. Typing "naiwa" on the keyboard or searching 奶家人/奶蛙/奶鼠/奶蛋 in Research Copilot
 */
export function NaiFamilyEasterEgg() {
  const [paradeMsg, setParadeMsg] = useState<string | null>(null);
  const [paradeKey, setParadeKey] = useState(0);
  const [codexOpen, setCodexOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<FamilyMemberId | null>(null);
  const [playingLong, setPlayingLong] = useState(false);
  const [speakingId, setSpeakingId] = useState<FamilyMemberId | null>(null);

  const paradeTimerRef = useRef<number | null>(null);
  const longTimerRef = useRef<number | null>(null);
  const shortTimerRef = useRef<number | null>(null);
  const keyBufferRef = useRef("");

  const triggerParade = useCallback((message: string, chime = true) => {
    setParadeMsg(message);
    setParadeKey((k) => k + 1);
    if (chime) playEasterEggChime();
    if (paradeTimerRef.current !== null) window.clearTimeout(paradeTimerRef.current);
    paradeTimerRef.current = window.setTimeout(() => {
      setParadeMsg(null);
      paradeTimerRef.current = null;
    }, 5200);
  }, []);

  const openCodex = useCallback((highlight: FamilyMemberId | null = null) => {
    setHighlightId(highlight);
    setCodexOpen(true);
    preloadNaiwaAudio();
    playEasterEggChime();
  }, []);

  const closeCodex = useCallback(() => {
    setCodexOpen(false);
    setPlayingLong(false);
    setSpeakingId(null);
    stopNaiwaLaugh();
    if (longTimerRef.current !== null) window.clearTimeout(longTimerRef.current);
    if (shortTimerRef.current !== null) window.clearTimeout(shortTimerRef.current);
  }, []);

  useEffect(() => {
    const onParade = (event: Event) => {
      const detail = (event as CustomEvent<{ trigger?: string }>).detail;
      const msg =
        detail?.trigger === "trace-complete"
          ? "return Portfolio() · 奶家人祝贺通关!"
          : "5× 狂笑连击 · 奶家人出没!";
      triggerParade(msg, true);
    };

    const onCodex = (event: Event) => {
      const detail = (event as CustomEvent<{ highlight?: FamilyMemberId }>).detail;
      openCodex(detail?.highlight ?? null);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && codexOpen) {
        closeCodex();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.length === 1 && /[a-z]/i.test(e.key)) {
        keyBufferRef.current = (keyBufferRef.current + e.key.toLowerCase()).slice(-8);
        if (keyBufferRef.current.endsWith("naiwa")) {
          keyBufferRef.current = "";
          openCodex("naiwa");
        } else if (keyBufferRef.current.endsWith("andi")) {
          keyBufferRef.current = "";
          openCodex("naidan");
        }
      }
    };

    window.addEventListener("nai-family-parade", onParade);
    window.addEventListener("nai-family-codex", onCodex);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("nai-family-parade", onParade);
      window.removeEventListener("nai-family-codex", onCodex);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeCodex, codexOpen, openCodex, triggerParade]);

  useEffect(
    () => () => {
      if (paradeTimerRef.current !== null) window.clearTimeout(paradeTimerRef.current);
      if (longTimerRef.current !== null) window.clearTimeout(longTimerRef.current);
      if (shortTimerRef.current !== null) window.clearTimeout(shortTimerRef.current);
      stopNaiwaLaugh();
    },
    [],
  );

  const handleShortLaugh = () => {
    setPlayingLong(false);
    setHighlightId("naiwa");
    setSpeakingId("naiwa");
    playNaiwaLaugh("short", 0.65);
    if (shortTimerRef.current !== null) window.clearTimeout(shortTimerRef.current);
    shortTimerRef.current = window.setTimeout(() => setSpeakingId(null), 1850);
  };

  const handleNaidanAndi = () => {
    setPlayingLong(false);
    setHighlightId("naidan");
    setSpeakingId("naidan");
    playNaidanAndi(0.75);
    if (shortTimerRef.current !== null) window.clearTimeout(shortTimerRef.current);
    shortTimerRef.current = window.setTimeout(() => setSpeakingId(null), 1400);
  };

  const handleNaishuCall = () => {
    setPlayingLong(false);
    setHighlightId("naishu");
    setSpeakingId("naishu");
    playNaishuSqueak();
    if (shortTimerRef.current !== null) window.clearTimeout(shortTimerRef.current);
    shortTimerRef.current = window.setTimeout(() => setSpeakingId(null), 1400);
  };

  const handleToggleLongLaugh = () => {
    if (playingLong) {
      stopNaiwaLaugh();
      setPlayingLong(false);
      setSpeakingId(null);
      if (longTimerRef.current !== null) window.clearTimeout(longTimerRef.current);
      return;
    }
    setPlayingLong(true);
    setHighlightId("naiwa");
    setSpeakingId("naiwa");
    playNaiwaLaugh("long", 0.58);
    if (longTimerRef.current !== null) window.clearTimeout(longTimerRef.current);
    longTimerRef.current = window.setTimeout(() => {
      setPlayingLong(false);
      setSpeakingId(null);
    }, 11500);
  };

  if (!paradeMsg && !codexOpen) return null;

  return (
    <>
      {paradeMsg ? (
        <div key={paradeKey} className="nai-parade-stage" aria-live="polite">
          <div className="nai-parade-runners" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/naiwa/laugh.png" alt="" className="nai-parade-sprite is-1" width={64} height={64} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/naiwa/naidan.png" alt="" className="nai-parade-sprite is-2" width={60} height={60} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/naiwa/naishu.png" alt="" className="nai-parade-sprite is-3" width={62} height={62} />
          </div>
          <button
            type="button"
            className="nai-parade-banner"
            onClick={() => {
              setParadeMsg(null);
              openCodex("naiwa");
            }}
          >
            <span>{paradeMsg}</span>
            <span className="nai-parade-cta">打开奶家人图鉴 →</span>
          </button>
        </div>
      ) : null}

      {codexOpen ? (
        <div
          className="nai-codex-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Nai-Family Easter Egg Codex"
          onClick={closeCodex}
        >
          <div className="nai-codex-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="nai-codex-head">
              <div>
                <p className="nai-codex-kicker">HIDDEN EASTER EGG · 奶家宇宙</p>
                <h2 className="nai-codex-title">Nai-Family Codex (奶家人)</h2>
              </div>
              <button
                type="button"
                className="nai-codex-close"
                aria-label="Close Nai-Family Codex"
                onClick={closeCodex}
              >
                ✕
              </button>
            </div>

            <div className="nai-codex-grid">
              {NAI_FAMILY_MEMBERS.map((member) => {
                const isSpeaking = speakingId === member.id;
                const imgSrc = isSpeaking ? member.activeImg : member.img;
                return (
                  <div
                    key={member.id}
                    className={`nai-codex-card ${highlightId === member.id ? "is-highlighted" : ""}`}
                  >
                    {isSpeaking ? (
                      <span className="nai-codex-bubble" aria-live="polite">
                        {member.cry}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className={`nai-codex-sprite-btn ${isSpeaking ? "is-speaking" : ""}`}
                      onClick={() => {
                        if (member.id === "naiwa") {
                          handleShortLaugh();
                        } else if (member.id === "naidan") {
                          handleNaidanAndi();
                        } else {
                          handleNaishuCall();
                        }
                      }}
                      title={`Tap ${member.zh} (${member.cry})`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imgSrc} alt={`${member.zh} (${member.en})`} width={92} height={92} />
                    </button>
                    <div className="nai-codex-meta">
                      <strong>
                        {member.zh} <span className="nai-codex-en">{member.en}</span>
                      </strong>
                      <span className="nai-codex-tag">{member.tagline}</span>
                      <p>{member.note}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="nai-codex-actions">
              <button type="button" className="nai-codex-btn" onClick={handleShortLaugh}>
                🔊 奶蛙短笑 (1.8s)
              </button>
              <button type="button" className="nai-codex-btn" onClick={handleNaidanAndi}>
                🥚 奶蛋喊 Andi～
              </button>
              <button type="button" className="nai-codex-btn" onClick={handleNaishuCall}>
                🐭 奶鼠！
              </button>
              <button
                type="button"
                className={`nai-codex-btn ${playingLong ? "is-active" : ""}`}
                onClick={handleToggleLongLaugh}
              >
                {playingLong ? "⏹ 停止爆笑" : "🤣 爆笑原声 (11s)"}
              </button>
              <button
                type="button"
                className="nai-codex-btn"
                onClick={() => {
                  closeCodex();
                  triggerParade("奶家人返场巡游!", true);
                }}
              >
                🎉 再来一次巡游
              </button>
            </div>

            <p className="nai-codex-foot">
              Secret triggers: 5× tap Naiwa · mine emerald ore in Sim Lab · finish zhe_cao.py · type &quot;naiwa&quot; or &quot;andi&quot;.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}

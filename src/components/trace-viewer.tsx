"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { NailongAvatar } from "@/components/nailong-avatar";
import { SteveWorldLab } from "@/components/steve-world-lab";
import { ThemeToggle } from "@/components/theme-toggle";
import type { Publication } from "@/data/site";
import {
  findStepForLine,
  stepIntoBack,
  stepIntoForward,
  stepOut,
  stepOverBack,
  stepOverForward,
  type PortfolioTrace,
  type TraceBlock,
  type TraceEnvValue,
} from "@/lib/trace/build-portfolio-trace";
import { tokenizePythonLine } from "@/lib/trace/python-highlight";

function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return (
            <em key={idx} className="trace-em">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

function AuthorLine({ authors }: { authors: string }) {
  const list = authors
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  const maxShown = 10;
  const zheIdx = list.findIndex((a) => a.toLowerCase().includes("zhe cao"));

  let displayList = list;
  let omitted = 0;
  if (list.length > maxShown) {
    if (zheIdx >= 0 && zheIdx < 8) {
      displayList = list.slice(0, 8);
      omitted = list.length - 8;
    } else if (zheIdx >= 8) {
      displayList = [...list.slice(0, 4), "…", list[zheIdx], ...list.slice(-2)];
      omitted = 0;
    } else {
      displayList = list.slice(0, 8);
      omitted = list.length - 8;
    }
  }

  return (
    <p className="trace-paper-authors">
      {displayList.map((name, idx) => {
        const isSelf = name.toLowerCase().includes("zhe cao");
        return (
          <span key={`${name}-${idx}`}>
            {idx > 0 ? ", " : ""}
            {isSelf ? <strong className="trace-author-self">{name}</strong> : name}
          </span>
        );
      })}
      {omitted > 0 ? <span className="trace-author-more"> (+{omitted} more)</span> : null}
    </p>
  );
}

function PythonCodeLine({ code }: { code: string }) {
  if (!code) return <span className="trace-empty-line">&nbsp;</span>;
  const tokens = tokenizePythonLine(code);
  return (
    <code className="trace-code-text">
      {tokens.map((tok, idx) =>
        tok.kind === "plain" ? (
          <span key={idx}>{tok.text}</span>
        ) : (
          <span key={idx} className={`tok-${tok.kind}`}>
            {tok.text}
          </span>
        ),
      )}
    </code>
  );
}

function EnvValueView({ value }: { value: TraceEnvValue }) {
  if (typeof value === "boolean") {
    return <span className="env-prim env-bool">{value ? "True" : "False"}</span>;
  }
  if (typeof value === "number") {
    return <span className="env-prim env-num">{value}</span>;
  }
  if (typeof value === "string") {
    return <span className="env-prim env-str">&quot;{value}&quot;</span>;
  }
  if (Array.isArray(value)) {
    return (
      <div className="env-matrix">
        {value.map((item, idx) => (
          <span key={idx} className="env-matrix-cell">
            {typeof item === "string" || typeof item === "number" || typeof item === "boolean"
              ? String(item)
              : JSON.stringify(item)}
          </span>
        ))}
      </div>
    );
  }
  const entries = Object.entries(value);
  return (
    <table className="env-dict">
      <tbody>
        {entries.map(([k, v]) => (
          <tr key={k}>
            <td className="env-dict-key">{k}</td>
            <td className="env-dict-val">
              <EnvValueView value={v} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function venueTone(venue: string) {
  const lower = venue.toLowerCase();
  if (lower.includes("oral") || lower.includes("spotlight")) return "is-oral";
  if (lower.includes("icml") || lower.includes("neurips") || lower.includes("iclr") || lower.includes("emnlp") || lower.includes("cvpr")) {
    return "is-top";
  }
  return "is-preprint";
}

function RenderedTraceBlock({
  block,
  copiedBibId,
  onCopyBib,
  onZoomImage,
}: {
  block: TraceBlock;
  copiedBibId: string | null;
  onCopyBib: (pub: Publication) => void;
  onZoomImage: (src: string, alt: string) => void;
}) {
  switch (block.kind) {
    case "hero":
      return (
        <div className="trace-hero-block">
          <div className="trace-hero-head">
            <span className="trace-hero-eyebrow">{block.eyebrow}</span>
            <span className="trace-hero-affil">{block.affiliation}</span>
          </div>
          <h1 className="trace-hero-title">
            {block.name} <span className="trace-hero-role">· {block.role}</span>
          </h1>
          <p className="trace-hero-lead">{block.lead}</p>
          <p className="trace-hero-intro">{block.intro}</p>
          <div className="trace-hero-links">
            {block.links
              .filter((l) => l.active && l.href)
              .map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  className="trace-link-pill"
                  target={l.href?.startsWith("http") ? "_blank" : undefined}
                  rel={l.href?.startsWith("http") ? "noreferrer" : undefined}
                >
                  {l.label}
                  {l.href?.startsWith("http") ? " ↗" : ""}
                </a>
              ))}
          </div>
        </div>
      );

    case "heading":
      return block.level === 2 ? (
        <div className="trace-h2-row">
          <h2 className="trace-h2">{block.title}</h2>
          {block.meta ? <span className="trace-h2-meta">{block.meta}</span> : null}
        </div>
      ) : (
        <h3 className="trace-h3">{block.title}</h3>
      );

    case "metrics":
      return (
        <div className="trace-metrics-grid">
          {block.items.map((item) => (
            <div key={item.label} className="trace-metric-cell">
              <strong className="trace-metric-val">{item.value}</strong>
              <span className="trace-metric-lbl">{item.label}</span>
              <span className="trace-metric-det">{item.detail}</span>
            </div>
          ))}
        </div>
      );

    case "pillars":
      return (
        <div className="trace-pillars-grid">
          {block.items.map((it) => (
            <div key={it.title} className="trace-pillar-card">
              <div className="trace-pillar-top">
                <strong>{it.title}</strong>
                {it.count > 0 ? <span className="trace-pillar-cnt">{it.count} works</span> : null}
              </div>
              <p>{it.detail}</p>
            </div>
          ))}
        </div>
      );

    case "widget-naiwa":
      return (
        <div className="trace-widget-naiwa">
          <div className="trace-widget-naiwa-box">
            <NailongAvatar />
          </div>
          <div className="trace-widget-naiwa-info">
            <span className="trace-widget-tag">3D GLB · 420 KB · 8 Bones</span>
            <p className="trace-widget-title">Interactive 3D Naiwa (naifrog.glb)</p>
            <p className="trace-widget-caption">{block.caption}</p>
          </div>
        </div>
      );

    case "news":
      return (
        <div className={`trace-news-row ${block.latest ? "is-latest" : ""}`}>
          <span className="trace-news-date">{block.date}</span>
          <span className="trace-news-text">
            <RichText text={block.text} />
          </span>
        </div>
      );

    case "widget-world-lab":
      return (
        <div className="trace-widget-lab">
          <SteveWorldLab />
        </div>
      );

    case "paper": {
      const pub = block.publication;
      const isCopied = copiedBibId === pub.id;
      return (
        <article className={`trace-paper-card ${pub.featured ? "is-featured" : ""}`}>
          {pub.image ? (
            <button
              type="button"
              className="trace-paper-thumb"
              onClick={() => onZoomImage(pub.image!, pub.shortTitle)}
              title="Click to inspect figure"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pub.image} alt={pub.shortTitle} loading="lazy" />
            </button>
          ) : (
            <div className="trace-paper-thumb is-text-thumb">
              <span>{pub.imageLabel ?? pub.shortTitle}</span>
            </div>
          )}
          <div className="trace-paper-body">
            <div className="trace-paper-venues">
              {pub.featured ? <span className="trace-venue-badge is-rep">★ Representative</span> : null}
              {pub.venues.map((v) => (
                <span key={v} className={`trace-venue-badge ${venueTone(v)}`}>
                  {v}
                </span>
              ))}
              <span className="trace-topic-chip">{pub.topic}</span>
            </div>
            <h4 className="trace-paper-title">{pub.title}</h4>
            <AuthorLine authors={pub.authors} />
            {pub.note ? <p className="trace-paper-note">{pub.note}</p> : null}
            <div className="trace-paper-actions">
              {pub.links.map((lk) => (
                <a
                  key={lk.label}
                  href={lk.href}
                  target="_blank"
                  rel="noreferrer"
                  className="trace-paper-link"
                >
                  {lk.label} ↗
                </a>
              ))}
              <button
                type="button"
                className={`trace-paper-link is-btn ${isCopied ? "is-copied" : ""}`}
                onClick={() => onCopyBib(pub)}
              >
                {isCopied ? "BibTeX Copied ✓" : "BibTeX"}
              </button>
            </div>
          </div>
        </article>
      );
    }

    case "experience":
      return (
        <div className="trace-exp-row">
          <div className="trace-exp-left">
            <span className="trace-exp-date">{block.item.date}</span>
            {block.item.date.toLowerCase().includes("present") ? (
              <span className="trace-exp-now">Current</span>
            ) : null}
          </div>
          <div className="trace-exp-right">
            <strong className="trace-exp-title">{block.item.title}</strong>
            <p className="trace-exp-desc">{block.item.text}</p>
          </div>
        </div>
      );

    case "oss":
      return (
        <div className="trace-oss-row">
          <a href={block.item.href} target="_blank" rel="noreferrer" className="trace-oss-proj">
            {block.item.project} ↗
          </a>
          <span className="trace-oss-desc">{block.item.summary}</span>
          <span className="trace-oss-prs">
            {block.item.prs.map((p) => (
              <a key={p.label} href={p.href} target="_blank" rel="noreferrer" className="trace-oss-pr">
                {p.label}
              </a>
            ))}
          </span>
        </div>
      );
  }
}

export function TraceViewer({ trace }: { trace: PortfolioTrace }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rawMode, setRawMode] = useState(false);
  const [animateMode, setAnimateMode] = useState(false);
  const [showEnv, setShowEnv] = useState(true);
  const [showNotes, setShowNotes] = useState(false);
  const [hydratedUrl, setHydratedUrl] = useState(false);
  const [copiedBibId, setCopiedBibId] = useState<string | null>(null);
  const [copiedEnvBib, setCopiedEnvBib] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const shouldScrollRef = useRef(false);

  const totalSteps = trace.steps.length;
  const activeStep = trace.steps[Math.min(Math.max(0, stepIndex), totalSteps - 1)];

  // Map each lineNumber -> earliest stepIndex that reaches it, propagating to non-steppable lines
  // (e.g. `return`, subheadings, `if __name__`) so Animate [A] dims future blocks uniformly.
  const lineReachStep = useMemo(() => {
    const map = new Map<number, number>();
    for (const s of trace.steps) {
      if (!map.has(s.lineNumber)) {
        map.set(s.lineNumber, s.step);
      }
    }
    let lastReach = 0;
    for (const line of trace.lines) {
      const explicit = map.get(line.lineNumber);
      if (explicit !== undefined) {
        lastReach = explicit;
      } else {
        map.set(line.lineNumber, lastReach);
      }
    }
    return map;
  }, [trace.lines, trace.steps]);

  // Hydrate initial state from URL query params on mount (deferred via microtask for React 19 lint hygiene)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stepParam = Number(params.get("step"));
    const initRaw = params.get("raw") === "1";
    const initAnimate = params.get("animate") === "1";
    const initHideEnv = params.get("hideEnv") === "1";
    const initShowNotes = params.get("showNotes") === "1";
    queueMicrotask(() => {
      if (Number.isInteger(stepParam) && stepParam >= 0 && stepParam < totalSteps) {
        setStepIndex(stepParam);
        shouldScrollRef.current = stepParam > 0;
      }
      if (initRaw) setRawMode(true);
      if (initAnimate) setAnimateMode(true);
      if (initHideEnv) setShowEnv(false);
      if (initShowNotes) setShowNotes(true);
      setHydratedUrl(true);
    });
  }, [totalSteps]);

  // Sync state cleanly back to URL without dropping pathname/trailing slash
  useEffect(() => {
    if (!hydratedUrl) return;
    const params = new URLSearchParams();
    if (stepIndex > 0) params.set("step", String(stepIndex));
    if (rawMode) params.set("raw", "1");
    if (animateMode) params.set("animate", "1");
    if (!showEnv) params.set("hideEnv", "1");
    if (showNotes) params.set("showNotes", "1");
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", nextUrl);
  }, [stepIndex, rawMode, animateMode, showEnv, showNotes, hydratedUrl]);

  // Scroll active line comfortably into view when user steps
  useEffect(() => {
    if (!shouldScrollRef.current) return;
    shouldScrollRef.current = false;
    const el = lineRefs.current[activeStep.lineNumber];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const outOfView = rect.top < 110 || rect.bottom > window.innerHeight - 60;
    if (outOfView) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    }
  }, [activeStep.lineNumber, stepIndex]);

  const jumpToStep = useCallback(
    (next: number, scroll = true) => {
      const clamped = Math.max(0, Math.min(totalSteps - 1, next));
      shouldScrollRef.current = scroll;
      setStepIndex(clamped);
    },
    [totalSteps],
  );

  const runStepTransform = useCallback(
    (fn: (curr: number) => number) => {
      shouldScrollRef.current = true;
      setStepIndex((curr) => Math.max(0, Math.min(totalSteps - 1, fn(curr))));
    },
    [totalSteps],
  );

  // Authentic CS336 edtrace keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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

      if (e.key === "Escape" && lightbox) {
        setLightbox(null);
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === "r") {
        e.preventDefault();
        setRawMode((prev) => !prev);
      } else if (lower === "a") {
        e.preventDefault();
        setAnimateMode((prev) => !prev);
      } else if (lower === "e") {
        e.preventDefault();
        setShowEnv((prev) => !prev);
      } else if (lower === "n") {
        e.preventDefault();
        setShowNotes((prev) => !prev);
      } else if (e.key === "ArrowLeft" && e.shiftKey) {
        e.preventDefault();
        runStepTransform((curr) => stepOverBack(trace.steps, curr));
      } else if (e.key === "ArrowRight" && e.shiftKey) {
        e.preventDefault();
        runStepTransform((curr) => stepOverForward(trace.steps, curr));
      } else if (e.key === "ArrowLeft" || lower === "h") {
        e.preventDefault();
        runStepTransform((curr) => stepIntoBack(curr));
      } else if (e.key === "ArrowRight" || lower === "l") {
        e.preventDefault();
        runStepTransform((curr) => stepIntoForward(trace.steps, curr));
      } else if (lower === "k") {
        e.preventDefault();
        runStepTransform((curr) => stepOverBack(trace.steps, curr));
      } else if (lower === "j") {
        e.preventDefault();
        runStepTransform((curr) => stepOverForward(trace.steps, curr));
      } else if (lower === "u") {
        e.preventDefault();
        runStepTransform((curr) => stepOut(trace.steps, curr));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightbox, runStepTransform, trace.steps]);

  const copyBibtex = useCallback((pub: Publication) => {
    navigator.clipboard?.writeText(pub.bibtex).catch(() => {});
    setCopiedBibId(pub.id);
    window.setTimeout(() => {
      setCopiedBibId((curr) => (curr === pub.id ? null : curr));
    }, 1600);
  }, []);

  const copyEnvBibtex = useCallback((bibtex: string) => {
    navigator.clipboard?.writeText(bibtex).catch(() => {});
    setCopiedEnvBib(true);
    window.setTimeout(() => setCopiedEnvBib(false), 1600);
  }, []);

  const progressPct = ((stepIndex + 1) / totalSteps) * 100;

  return (
    <div className="trace-page">
      {/* Sticky CS336 edtrace Header + 4px Green Step Progress Bar */}
      <header className="trace-header">
        <div className="trace-header-inner">
          <div className="trace-header-left">
            <Link href="/" className="trace-back-classic" title="Return to Classic Academic Homepage">
              ← Classic
            </Link>
            <div className="trace-file-title">
              <span className="trace-file-dot" aria-hidden="true" />
              <span className="trace-filename">{trace.filename}</span>
              <span className="trace-step-counter" title={`Step ${stepIndex + 1} of ${totalSteps}`}>
                {stepIndex + 1} / {totalSteps}
              </span>
            </div>
          </div>

          <div className="trace-toolbar" role="toolbar" aria-label="Trace debugger controls">
            <div className="trace-btn-group" role="group" aria-label="Display toggles">
              <button
                type="button"
                className={`trace-ctrl-btn ${animateMode ? "is-active" : ""}`}
                aria-pressed={animateMode}
                title="Toggle progressive reveal [shortcut: A]"
                onClick={() => setAnimateMode((prev) => !prev)}
              >
                Animate <kbd>A</kbd>
              </button>
              <button
                type="button"
                className={`trace-ctrl-btn ${rawMode ? "is-active" : ""}`}
                aria-pressed={rawMode}
                title="Toggle raw Python source [shortcut: R]"
                onClick={() => setRawMode((prev) => !prev)}
              >
                Raw <kbd>R</kbd>
              </button>
              <button
                type="button"
                className={`trace-ctrl-btn ${showEnv ? "is-active" : ""}`}
                aria-pressed={showEnv}
                title="Toggle live environment inspector [shortcut: E]"
                onClick={() => setShowEnv((prev) => !prev)}
              >
                Env <kbd>E</kbd>
              </button>
              <button
                type="button"
                className={`trace-ctrl-btn ${showNotes ? "is-active" : ""}`}
                aria-pressed={showNotes}
                title="Toggle author notes [shortcut: N]"
                onClick={() => setShowNotes((prev) => !prev)}
              >
                Notes <kbd>N</kbd>
              </button>
            </div>

            <div className="trace-btn-group trace-step-group" role="group" aria-label="Execution stepping">
              <button
                type="button"
                className="trace-step-btn"
                disabled={stepIndex <= 0}
                title="Step backward into functions [shortcut: h or ←]"
                aria-label="Step backward"
                onClick={() => runStepTransform((curr) => stepIntoBack(curr))}
              >
                ←
              </button>
              <button
                type="button"
                className="trace-step-btn"
                disabled={stepIndex >= totalSteps - 1}
                title="Step forward into functions [shortcut: l or →]"
                aria-label="Step forward"
                onClick={() => runStepTransform((curr) => stepIntoForward(trace.steps, curr))}
              >
                →
              </button>
              <button
                type="button"
                className="trace-step-btn"
                disabled={stepIndex <= 0}
                title="Step over backward [shortcut: k or Shift+←]"
                aria-label="Step over backward"
                onClick={() => runStepTransform((curr) => stepOverBack(trace.steps, curr))}
              >
                ↖
              </button>
              <button
                type="button"
                className="trace-step-btn"
                disabled={stepIndex >= totalSteps - 1}
                title="Step over forward [shortcut: j or Shift+→]"
                aria-label="Step over forward"
                onClick={() => runStepTransform((curr) => stepOverForward(trace.steps, curr))}
              >
                ↗
              </button>
              <button
                type="button"
                className="trace-step-btn"
                disabled={stepIndex >= totalSteps - 1}
                title="Step out of current function [shortcut: u]"
                aria-label="Step out"
                onClick={() => runStepTransform((curr) => stepOut(trace.steps, curr))}
              >
                ⤴
              </button>
            </div>

            <ThemeToggle />
          </div>
        </div>

        {/* Quick Section Jump Strip */}
        <div className="trace-section-strip" role="navigation" aria-label="Jump to function">
          {trace.sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              className={`trace-sec-pill ${activeStep.sectionId === sec.id ? "is-active" : ""}`}
              onClick={() => jumpToStep(sec.stepIndex, true)}
            >
              {sec.fnName}
            </button>
          ))}
        </div>

        {/* Signature CS336 4px Green Step Progress Bar */}
        <div className="trace-progress-track" title={`${stepIndex + 1} / ${totalSteps}`}>
          <div className="trace-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      {/* Responsive Split Stage: Left Numbered Script Stream + Right Non-Overlapping Cyan Env Inspector */}
      <div className={`trace-layout ${showEnv ? "has-env" : "no-env"}`}>
        <main className="trace-lines-panel" aria-label="Executable portfolio trace">
          {trace.lines.map((line) => {
            const isCurrent = line.lineNumber === activeStep.lineNumber;
            const reachStep = lineReachStep.get(line.lineNumber);
            const isCloaked = animateMode && reachStep !== undefined && reachStep > stepIndex;
            const targetStep = findStepForLine(trace.steps, line.lineNumber);
            const showRendered = !rawMode && Boolean(line.render);

            return (
              <div
                key={line.lineNumber}
                ref={(el) => {
                  lineRefs.current[line.lineNumber] = el;
                }}
                className={`trace-line ${isCurrent ? "is-current" : ""} ${isCloaked ? "is-cloaked" : ""} ${showRendered ? "is-rendered" : "is-code"}`}
              >
                {targetStep !== null ? (
                  <button
                    type="button"
                    className="trace-ln is-clickable"
                    title={`Jump to line ${line.lineNumber} (step ${targetStep + 1})`}
                    onClick={() => jumpToStep(targetStep, false)}
                  >
                    {line.lineNumber}
                  </button>
                ) : (
                  <span className="trace-ln" aria-hidden="true">
                    {line.lineNumber}
                  </span>
                )}

                <div
                  className="trace-line-content"
                  style={
                    showRendered && line.indent > 0
                      ? { paddingLeft: `${Math.min(line.indent, 4) * 0.45}rem` }
                      : undefined
                  }
                >
                  {showRendered && line.render ? (
                    <RenderedTraceBlock
                      block={line.render}
                      copiedBibId={copiedBibId}
                      onCopyBib={copyBibtex}
                      onZoomImage={(src, alt) => setLightbox({ src, alt })}
                    />
                  ) : (
                    <PythonCodeLine code={line.code} />
                  )}

                  {showNotes && line.note ? (
                    <p className="trace-note">
                      <span className="trace-note-tag">note</span> {line.note}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </main>

        {showEnv ? (
          <aside className="trace-env-column" aria-label="Live execution environment">
            <div className="trace-env-card">
              <div className="trace-env-head">
                <span className="trace-env-title">Environment · Frame Locals</span>
                <span className="trace-env-depth">
                  line {activeStep.lineNumber} · depth {activeStep.depth}
                </span>
              </div>

              <div className="trace-stack-bar" aria-label="Call stack">
                {activeStep.stack.map((frame, idx) => (
                  <span key={`${frame}-${idx}`} className="trace-stack-frame">
                    {idx > 0 ? <span className="trace-stack-sep">›</span> : null}
                    <code>{frame}</code>
                  </span>
                ))}
              </div>

              <div className="trace-env-vars">
                {activeStep.env.map((entry) => (
                  <div key={entry.name} className="trace-env-var">
                    <div className="trace-env-var-head">
                      <code className="trace-env-var-name">{entry.name}</code>
                      <span className="trace-env-var-type">{entry.typeTag}</span>
                    </div>
                    <div className="trace-env-var-body">
                      <EnvValueView value={entry.value} />
                    </div>
                  </div>
                ))}
              </div>

              {activeStep.bibtex ? (
                <div className="trace-env-action">
                  <button
                    type="button"
                    className="trace-env-bib-btn"
                    onClick={() => copyEnvBibtex(activeStep.bibtex!)}
                  >
                    {copiedEnvBib ? "Copied BibTeX to clipboard ✓" : "Copy current paper BibTeX"}
                  </button>
                </div>
              ) : null}

              <div className="trace-env-footer">
                <span>
                  <kbd>h</kbd>/<kbd>l</kbd> into · <kbd>k</kbd>/<kbd>j</kbd> over · <kbd>u</kbd> out
                </span>
                <span>
                  <kbd>R</kbd> raw · <kbd>A</kbd> animate · <kbd>N</kbd> notes · click any line #
                </span>
              </div>
            </div>
          </aside>
        ) : null}
      </div>

      {/* Lightbox for clicking publication figures */}
      {lightbox ? (
        <div
          className="trace-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt}
          onClick={() => setLightbox(null)}
        >
          <div className="trace-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="trace-lightbox-head">
              <span>{lightbox.alt}</span>
              <button type="button" onClick={() => setLightbox(null)} aria-label="Close preview">
                ✕
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.src} alt={lightbox.alt} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

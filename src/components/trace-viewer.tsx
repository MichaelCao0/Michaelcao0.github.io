"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PaperLink } from "@/components/paper-link";
import { VisitorMap } from "@/components/visitor-map";
import { NEWS_PREVIEW_COUNT, highlights } from "@/lib/research";
import { NaiwaSticker } from "@/components/naiwa-sticker";
import { SteveWorldLab } from "@/components/steve-world-lab";
import { ThemeToggle } from "@/components/theme-toggle";
import type { Publication } from "@/data/site";
import {
  citationSource,
  findPaperCitation,
  formatPaperSourceTooltip,
  formatSnapshotDate,
  formatSourceBreakdown,
  SCHOLAR_PROFILE_URL,
  useLiveCitations,
  type CiteBeatSnapshot,
} from "@/lib/citations";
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
  const parts = text.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
        if (linkMatch) {
          return (
            <a
              key={idx}
              href={linkMatch[2]}
              target="_blank"
              rel="noreferrer"
              className="trace-news-link"
            >
              {linkMatch[1]} ↗
            </a>
          );
        }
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
    return <span className="env-prim env-str">&apos;{value}&apos;</span>;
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
  if (
    lower.includes("icml") ||
    lower.includes("neurips") ||
    lower.includes("iclr") ||
    lower.includes("emnlp") ||
    lower.includes("cvpr") ||
    lower.includes("acl") ||
    lower.includes("arrsi")
  ) {
    return "is-top";
  }
  return "is-preprint";
}

function RenderedTraceBlock({
  block,
  jumpToSection,
  jumpToPaper,
  citationSnapshot,
  copiedBibId,
  onCopyBib,
  onZoomImage,
}: {
  block: TraceBlock;
  jumpToSection: (id: string) => void;
  jumpToPaper: (id: string) => void;
  citationSnapshot: CiteBeatSnapshot;
  copiedBibId: string | null;
  onCopyBib: (pub: Publication) => void;
  onZoomImage: (src: string, alt: string) => void;
}) {
  switch (block.kind) {
    case "hero": {
      const links = block.links.filter((l) => l.active && l.href);
      const readme = links.find((link) => link.label === "GitHub README");
      return (
        <div className="trace-hero-block">
          <div className="trace-hero-avatar">
            <NaiwaSticker />
          </div>
          <div className="trace-hero-head">
            <span className="trace-hero-eyebrow">{block.eyebrow}</span>
            <span className="trace-hero-dot" aria-hidden="true">
              ·
            </span>
            <span className="trace-hero-affil">{block.affiliation}</span>
          </div>
          <h1 className="trace-hero-title">
            {block.name} <span className="trace-hero-role">{block.role}</span>
          </h1>
          <p className="trace-hero-lead">{block.intro}</p>
          <div className="trace-hero-links">
            <button type="button" className="trace-link-pill trace-papers-cta" onClick={() => jumpToSection("publications")}>
              Papers ↓
            </button>
            {links
              .filter((l) => l !== readme)
              .map((l) => (
                <div key={l.label} className="trace-profile-link">
                  <a
                    href={l.href}
                    className="trace-link-pill"
                    target={l.href?.startsWith("http") ? "_blank" : undefined}
                    rel={l.href?.startsWith("http") ? "noreferrer" : undefined}
                  >
                    {l.label}
                    {l.href?.startsWith("http") ? " ↗" : ""}
                  </a>
                  {l.label === "GitHub" && readme && (
                    <details className="trace-github-more">
                      <summary aria-label="More GitHub links">▾</summary>
                      <a href={readme.href} target="_blank" rel="noreferrer">Profile README ↗</a>
                    </details>
                  )}
                </div>
              ))}
          </div>
        </div>
      );

    }
    case "heading":
      return block.level === 2 ? (
        <div className="trace-h2-row">
          <h2 className="trace-h2">{block.title}</h2>
          {block.meta ? <span className="trace-h2-meta">{block.meta}</span> : null}
        </div>
      ) : (
        <h3 className="trace-h3">{block.title}</h3>
      );

    case "metrics": {
      const { citations, hIndex, i10Index } = citationSnapshot.metrics;
      const delta = citationSnapshot.period.citationDelta;
      const sourceSummary = formatSourceBreakdown(citationSnapshot);
      const idxText = [hIndex !== null ? `h-index ${hIndex}` : null, i10Index !== null ? `i10 ${i10Index}` : null]
        .filter(Boolean)
        .join(" · ");
      return (
        <div className="trace-metrics-strip">
          <a
            href={citationSnapshot.source.profileUrl || SCHOLAR_PROFILE_URL}
            target="_blank"
            rel="noreferrer"
            className="trace-metric-cell trace-metric-live"
            title={`${citationSource(citationSnapshot)} (${sourceSummary} · ${formatSnapshotDate(citationSnapshot)})`}
          >
            <div className="trace-metric-head">
              <strong className="trace-metric-val">{citations}</strong>
              {delta && delta > 0 ? <span className="trace-metric-delta">+{delta}</span> : null}
              <span className="trace-metric-lbl">Citations</span>
            </div>
            <span className="trace-metric-det">{idxText}</span>
            <span className="trace-metric-det">{citationSource(citationSnapshot)}</span>
            <time className="trace-metric-det" dateTime={formatSnapshotDate(citationSnapshot)}>
              Updated {formatSnapshotDate(citationSnapshot)}
            </time>
          </a>
          {block.items.map((item) => (
            <div key={item.label} className="trace-metric-cell">
              <div className="trace-metric-head">
                <strong className="trace-metric-val">{item.value}</strong>
                <span className="trace-metric-lbl">{item.label}</span>
              </div>
              <span className="trace-metric-det">{item.detail}</span>
            </div>
          ))}
        </div>
      );
    }

    case "pillars":
      return (
        <div className="trace-pillars-grid">
          {block.items.map((it) => {
            const work = highlights[it.title];
            return (
              <a
                key={it.title}
                className="trace-pillar-card"
                data-topic={it.title}
                href={work ? `?paper=${work.id}` : undefined}
                onClick={(event) => {
                  if (!work || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                  event.preventDefault();
                  jumpToPaper(work.id);
                }}
              >
                <div className="trace-pillar-top">
                  <strong>{it.title}</strong>
                  {it.count > 0 && <span className="trace-pillar-cnt">{it.count}</span>}
                </div>
                <p>{it.detail}</p>
                {work && <strong className="trace-work">{work.title} ↓</strong>}
                {work && <p>{work.venue}</p>}
              </a>
            );
          })}
        </div>
      );

    case "widget-naiwa":
      return (
        <div className="trace-widget-naiwa is-info-only">
          <div className="trace-widget-naiwa-info">
            <span className="trace-widget-tag">2D sticker · MIT</span>
            <p className="trace-widget-title">Naiwa 奶蛙 — the mascot next to my name</p>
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
      const cite = findPaperCitation(citationSnapshot, pub);
      return (
        <article id={`pub-${pub.id}`} data-topic={pub.topic} className={`trace-paper-row ${pub.featured ? "is-featured" : ""}`}>
          {pub.image ? (
            <button
              type="button"
              className="trace-paper-thumb"
              onClick={() => onZoomImage(pub.image!, pub.shortTitle)}
              title="Click to zoom figure"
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
              <PaperLink id={pub.id} className="trace-paper-link" />
              {pub.id === "3d-coding" && (
                <button className="trace-paper-link" type="button" onClick={() => jumpToSection("lab")}>
                  Try the lab ↓
                </button>
              )}
              {cite && cite.citations > 0 ? (
                <a
                  href={cite.url}
                  target="_blank"
                  rel="noreferrer"
                  className="trace-cite-pill"
                  title={formatPaperSourceTooltip(cite)}
                >
                  Cited {cite.citations}
                  {cite.delta && cite.delta > 0 ? ` (+${cite.delta})` : ""}
                </a>
              ) : null}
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
  const { snapshot: citationSnapshot } = useLiveCitations();
  const [stepIndex, setStepIndex] = useState(0);
  const [rawMode, setRawMode] = useState(false);
  const [animateMode, setAnimateMode] = useState(false);
  const [showEnv, setShowEnv] = useState(false);
  const [newsExpanded, setNewsExpanded] = useState(false);
  const [jumpRequest, setJumpRequest] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [foldedDefs, setFoldedDefs] = useState<Set<number>>(
    // Start with main() collapsed so identity (about) is visible on the first screen; stepping auto-unfolds it
    () => new Set(trace.lines.filter((l) => l.fnSignature === "main()").map((l) => l.lineNumber)),
  );
  const [peekedLines, setPeekedLines] = useState<Set<number>>(() => new Set());
  const [hydratedUrl, setHydratedUrl] = useState(false);
  const [copiedBibId, setCopiedBibId] = useState<string | null>(null);
  const [copiedEnvBib, setCopiedEnvBib] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollRef = useRef<boolean | "start">(false);
  const headerRef = useRef<HTMLElement>(null);
  const celebratedRef = useRef(false);

  const totalSteps = trace.steps.length;
  const activeStep = trace.steps[Math.min(Math.max(0, stepIndex), totalSteps - 1)];

  const reading = !showEnv && !rawMode && !animateMode && !showNotes;
  const activeBlock = trace.lines[activeStep.lineNumber - 1]?.render;
  const activePaper = activeBlock?.kind === "paper" ? activeBlock.publication.id : undefined;
  const showAllNews = newsExpanded || (activeBlock?.kind === "news" && activeBlock.index >= NEWS_PREVIEW_COUNT);
  const paperSteps = useMemo(() => {
    const index = new Map<string, number>();
    for (const line of trace.lines) {
      if (line.render?.kind === "paper" && line.stepIndex !== undefined) {
        index.set(line.render.publication.id, line.stepIndex);
      }
    }
    return index;
  }, [trace.lines]);

  // Hidden Easter egg: celebrate with a brief Nai-Family bottom parade when stepping to the final return statement
  useEffect(() => {
    if (stepIndex === totalSteps - 1 && totalSteps > 1 && !celebratedRef.current) {
      celebratedRef.current = true;
      window.dispatchEvent(new CustomEvent("nai-family-parade", { detail: { trigger: "trace-complete" } }));
    } else if (stepIndex < totalSteps - 1) {
      celebratedRef.current = false;
    }
  }, [stepIndex, totalSteps]);

  // Enrich active debugger locals with real-time CiteBeat citations
  const liveEnv = useMemo(() => {
    const activeLine = trace.lines[activeStep.lineNumber - 1];
    const isPaperStep = activeLine?.render?.kind === "paper";
    const paperCite =
      isPaperStep && activeLine.render?.kind === "paper"
        ? findPaperCitation(citationSnapshot, activeLine.render.publication)
        : null;

    const base = activeStep.env.map((entry) => {
      if (entry.name === "current_paper" && paperCite && typeof entry.value === "object" && !Array.isArray(entry.value)) {
        return {
          ...entry,
          value: {
            ...entry.value,
            citations: paperCite.citations,
            ...(typeof paperCite.gsCitations === "number" ? { gs_cites: paperCite.gsCitations } : {}),
            ...(typeof paperCite.s2Citations === "number" ? { s2_cites: paperCite.s2Citations } : {}),
            ...(paperCite.delta && paperCite.delta > 0 ? { delta: `+${paperCite.delta}` } : {}),
          },
        };
      }
      if (entry.name === "metrics" && typeof entry.value === "object" && !Array.isArray(entry.value)) {
        return {
          ...entry,
          value: {
            citations: citationSnapshot.metrics.citations,
            sources: formatSourceBreakdown(citationSnapshot),
            ...(citationSnapshot.metrics.hIndex !== null ? { h_index: citationSnapshot.metrics.hIndex } : {}),
            ...entry.value,
          },
        };
      }
      return entry;
    });

    if (activeStep.sectionId === "main" || activeStep.sectionId === "about") {
      const hasLive = base.some((e) => e.name === "scholar_live");
      if (!hasLive) {
        return [
          ...base,
          {
            name: "scholar_live",
            typeTag: citationSnapshot.source.provider === "combined" ? "GS + S2" : "CiteBeat",
            value: {
              citations: citationSnapshot.metrics.citations,
              ...(typeof citationSnapshot.metrics.gsCitations === "number"
                ? { gs_cites: citationSnapshot.metrics.gsCitations }
                : {}),
              ...(typeof citationSnapshot.metrics.s2Citations === "number"
                ? { s2_cites: citationSnapshot.metrics.s2Citations }
                : {}),
              ...(citationSnapshot.metrics.hIndex !== null ? { h_index: citationSnapshot.metrics.hIndex } : {}),
              synced: formatSnapshotDate(citationSnapshot),
            },
          },
        ];
      }
    }
    return base;
  }, [activeStep, citationSnapshot, trace.lines]);

  // Propagate step reach indices cleanly across non-steppable lines so Animate [A] dims future blocks uniformly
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

  // Compute which lines are currently hidden inside folded `def ...():` ranges
  const hiddenByFold = useMemo(() => {
    const hidden = new Set<number>();
    for (const defLn of foldedDefs) {
      const defLine = trace.lines[defLn - 1];
      if (!defLine?.foldEndLine) continue;
      for (let ln = defLn + 1; ln <= defLine.foldEndLine; ln += 1) {
        hidden.add(ln);
      }
    }
    return hidden;
  }, [foldedDefs, trace.lines]);

  // Auto-unfold if active execution line lands inside a folded function
  useEffect(() => {
    if (!hiddenByFold.has(activeStep.lineNumber)) return;
    queueMicrotask(() => {
      setFoldedDefs((prev) => {
        const next = new Set(prev);
        for (const defLn of prev) {
          const defLine = trace.lines[defLn - 1];
          if (defLine?.foldEndLine && activeStep.lineNumber > defLn && activeStep.lineNumber <= defLine.foldEndLine) {
            next.delete(defLn);
          }
        }
        return next;
      });
    });
  }, [activeStep.lineNumber, hiddenByFold, trace.lines]);

  // Live auto-stepping ▶ Run timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      shouldScrollRef.current = true;
      setStepIndex((curr) => {
        if (curr >= totalSteps - 1) {
          setIsPlaying(false);
          return curr;
        }
        return curr + 1;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalSteps]);

  // Hydrate initial state from URL query params on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stepParam = paperSteps.get(params.get("paper") ?? "") ?? Number(params.get("step"));
    const initRaw = params.get("raw") === "1";
    const initAnimate = params.get("animate") === "1";
    const initEnv = params.get("env") === "1";
    const initShowNotes = params.get("showNotes") === "1";
    queueMicrotask(() => {
      if (Number.isInteger(stepParam) && stepParam >= 0 && stepParam < totalSteps) {
        setStepIndex(stepParam);
        shouldScrollRef.current = stepParam > 0 ? "start" : false;
      }
      if (initRaw) setRawMode(true);
      if (initAnimate) setAnimateMode(true);
      if (initEnv) setShowEnv(true);
      if (initShowNotes) setShowNotes(true);
      setHydratedUrl(true);
    });
  }, [paperSteps, totalSteps]);

  // Sync state cleanly back to URL
  useEffect(() => {
    if (!hydratedUrl) return;
    const params = new URLSearchParams();
    if (activePaper) params.set("paper", activePaper);
    else if (stepIndex > 0) params.set("step", String(stepIndex));
    if (rawMode) params.set("raw", "1");
    if (animateMode) params.set("animate", "1");
    if (showEnv) params.set("env", "1");
    if (showNotes) params.set("showNotes", "1");
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", nextUrl);
  }, [activePaper, stepIndex, rawMode, animateMode, showEnv, showNotes, hydratedUrl]);

  // Scroll active line comfortably into view when user steps
  useEffect(() => {
    const request = shouldScrollRef.current;
    if (!request) return;
    const el = lineRefs.current[activeStep.lineNumber];
    if (!el) return; // Wait for the folded section to reopen.
    shouldScrollRef.current = false;
    const rect = el.getBoundingClientRect();
    const inset = (headerRef.current?.offsetHeight ?? 115) + 14;
    if (request === "start" || rect.top < inset || rect.bottom > window.innerHeight - 60) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const offset = request === "start" ? inset : Math.max(inset, (window.innerHeight - rect.height) / 2);
      window.scrollTo({ top: window.scrollY + rect.top - offset, behavior: reduced ? "instant" : "smooth" });
    }
  }, [activeStep.lineNumber, stepIndex, jumpRequest, hiddenByFold]);

  const jumpToStep = useCallback(
    (next: number, scroll = true) => {
      setIsPlaying(false);
      const clamped = Math.max(0, Math.min(totalSteps - 1, next));
      shouldScrollRef.current = scroll ? "start" : false;
      if (scroll) setJumpRequest((n) => n + 1);
      setStepIndex(clamped);
    },
    [totalSteps],
  );

  const jumpToSection = (id: string) => {
    const section = trace.sections.find((entry) => entry.id === id);
    if (section) jumpToStep(section.stepIndex);
  };
  const jumpToPaper = (id: string) => {
    const target = paperSteps.get(id);
    if (target !== undefined) jumpToStep(target);
  };

  const runStepTransform = useCallback(
    (fn: (curr: number) => number) => {
      setIsPlaying(false);
      shouldScrollRef.current = true;
      setStepIndex((curr) => Math.max(0, Math.min(totalSteps - 1, fn(curr))));
    },
    [totalSteps],
  );

  const togglePlay = useCallback(() => {
    if (!isPlaying) {
      setShowEnv(true);
      if (stepIndex >= totalSteps - 1) {
        shouldScrollRef.current = true;
        setStepIndex(0);
      }
    }
    setIsPlaying(!isPlaying);
  }, [isPlaying, stepIndex, totalSteps]);

  const toggleFold = useCallback((lineNumber: number) => {
    setFoldedDefs((prev) => {
      const next = new Set(prev);
      if (next.has(lineNumber)) next.delete(lineNumber);
      else next.add(lineNumber);
      return next;
    });
  }, []);

  const togglePeekLine = useCallback((lineNumber: number) => {
    setPeekedLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineNumber)) next.delete(lineNumber);
      else next.add(lineNumber);
      return next;
    });
  }, []);

  // Keyboard shortcuts (CS336 edtrace + Space to Play/Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.isContentEditable)
      ) {
        // Still allow shortcuts unless space/enter on focused button/link
        if (e.key === " " || e.key === "Enter") return;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
          return;
        }
      }

      if (e.key === "Escape" && lightbox) {
        setLightbox(null);
        return;
      }

      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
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
  }, [lightbox, runStepTransform, togglePlay, trace.steps]);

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

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = progressBarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    jumpToStep(Math.round(ratio * (totalSteps - 1)), true);
  };

  const jumpToStackFrame = (frameName: string) => {
    const sec = trace.sections.find((s) => s.fnName === frameName);
    if (sec) {
      jumpToStep(sec.stepIndex, true);
    }
  };

  const progressPct = ((stepIndex + 1) / totalSteps) * 100;
  const lineDigits = Math.max(2, String(trace.lines.length).length);

  return (
    <div className="trace-page">
      {/* Sticky IDE + CS336 Debugger Header */}
      <header className="trace-header" ref={headerRef}>
        <div className="trace-header-inner">
          <div className="trace-header-left">
            <Link href="/classic" className="trace-back-classic" title="Switch to the classic academic homepage layout">
              Classic View <span aria-hidden="true">↗</span>
            </Link>
            <div className="trace-file-tab">
              <span className="trace-py-badge" aria-hidden="true">
                PY
              </span>
              <span className="trace-filename">{trace.filename}</span>
              <span className="trace-step-counter" title={`Step ${stepIndex + 1} of ${totalSteps}`}>
                {String(stepIndex + 1).padStart(2, "0")} / {totalSteps}
              </span>
            </div>
          </div>

          <div className="trace-toolbar" role="toolbar" aria-label="Trace debugger controls">
            <button
              type="button"
              className={`trace-run-btn ${isPlaying ? "is-running" : ""}`}
              aria-pressed={isPlaying}
              title="Auto-step execution [shortcut: Space]"
              onClick={togglePlay}
            >
              <span>{isPlaying ? "⏸ Pause" : "▶ Run"}</span>
            </button>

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
                title="Toggle live debugger inspector [shortcut: E]"
                onClick={() => setShowEnv((prev) => !prev)}
              >
                Env <kbd>E</kbd>
              </button>
              <button
                type="button"
                className={`trace-ctrl-btn ${showNotes ? "is-active" : ""}`}
                aria-pressed={showNotes}
                title="Toggle author commentary [shortcut: N]"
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

        {/* Function Symbol Breadcrumb Strip */}
        <div className="trace-section-strip" role="navigation" aria-label="Jump to function">
          {trace.sections.map((sec) => (
            <button
              key={sec.id}
              data-section={sec.id}
              aria-label={sec.label}
              type="button"
              className={`trace-sec-pill ${activeStep.sectionId === sec.id ? "is-active" : ""}`}
              onClick={() => jumpToStep(sec.stepIndex, true)}
            >
              <span className="trace-sec-long"><span className="trace-sec-def">def</span> {sec.fnName}</span>
              <span className="trace-sec-short">{sec.label}</span>
            </button>
          ))}
        </div>

        {/* Scrubbable CS336 Green Execution Timeline Bar */}
        <div
          ref={progressBarRef}
          className="trace-progress-track"
          role="slider"
          aria-label="Execution trace progress"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={stepIndex + 1}
          tabIndex={0}
          title={`Click anywhere to scrub (${stepIndex + 1} / ${totalSteps} · ${activeStep.stack[activeStep.stack.length - 1]})`}
          onClick={handleScrub}
        >
          <div className="trace-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      {/* Main Split Stage: Editor Buffer + Docked Debugger Inspector */}
      <div className={`trace-layout ${showEnv ? "has-env" : "no-env"}`}>
        <main className="trace-editor-surface" aria-label="Executable portfolio trace">
          {trace.lines.map((line) => {
            if (hiddenByFold.has(line.lineNumber)) return null;
            // Keep declarations and content in reading mode. Raw and Run retain the entire trace.
            if (reading && line.lineNumber !== activeStep.lineNumber) {
              if (!line.sectionId || line.code.startsWith("@trace.") || line.render?.kind === "widget-naiwa") return null;
              if (line.sectionId !== "main" && !line.render && !line.fnSignature) return null;
            }
            const update = line.render?.kind === "news" ? line.render : null;
            if (!rawMode && !showAllNews && update && update.index >= NEWS_PREVIEW_COUNT) return null;

            const isCurrent = line.lineNumber === activeStep.lineNumber;
            const reachStep = lineReachStep.get(line.lineNumber);
            const isCloaked = animateMode && reachStep !== undefined && reachStep > stepIndex;
            const targetStep = findStepForLine(trace.steps, line.lineNumber);
            const showRendered = !rawMode && Boolean(line.render);
            const isFoldable = Boolean(line.foldEndLine);
            const isFolded = foldedDefs.has(line.lineNumber);
            const foldedCount = line.foldEndLine ? line.foldEndLine - line.lineNumber : 0;
            const isPeeked = peekedLines.has(line.lineNumber);
            const hasScopeRail = line.indent >= 4;

            return (
              <div
                key={line.lineNumber}
                ref={(el) => {
                  lineRefs.current[line.lineNumber] = el;
                }}
                className={[
                  "trace-line",
                  isCurrent ? "is-current" : "",
                  isCloaked ? "is-cloaked" : "",
                  showRendered ? "is-rendered" : "is-code",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {/* True IDE Gutter: Playhead / Fold Chevron + Padded Line Number */}
                <div className="trace-gutter">
                  {isFoldable ? (
                    <button
                      type="button"
                      className="trace-fold-btn"
                      aria-label={isFolded ? "Expand function" : "Fold function"}
                      title={isFolded ? `Expand (${foldedCount} lines)` : "Fold function body"}
                      onClick={() => toggleFold(line.lineNumber)}
                    >
                      {isFolded ? "▸" : "▾"}
                    </button>
                  ) : (
                    <span className={`trace-playhead ${isCurrent ? "is-visible" : ""}`} aria-hidden="true">
                      ▸
                    </span>
                  )}

                  {targetStep !== null ? (
                    <button
                      type="button"
                      className="trace-ln is-clickable"
                      title={`Jump to line ${line.lineNumber} (step ${targetStep + 1})`}
                      onClick={() => jumpToStep(targetStep, false)}
                    >
                      {String(line.lineNumber).padStart(lineDigits, "0")}
                    </button>
                  ) : (
                    <span className="trace-ln" aria-hidden="true">
                      {String(line.lineNumber).padStart(lineDigits, "0")}
                    </span>
                  )}
                </div>

                {/* Code or Inline Rendered Document Stream with Python Scope Indent Rail */}
                <div className={`trace-line-content ${hasScopeRail ? "has-scope-rail" : ""}`}>
                  {showRendered && line.render ? (
                    <div className="trace-rendered-wrap">
                      <button
                        type="button"
                        className={`trace-peek-btn ${isPeeked ? "is-open" : ""}`}
                        title={isPeeked ? "Hide Python call" : `Peek Python: ${line.code.trim()}`}
                        onClick={() => togglePeekLine(line.lineNumber)}
                      >
                        &lt;/&gt;
                      </button>

                      {isPeeked ? (
                        <div className="trace-inline-peek">
                          <PythonCodeLine code={line.code.trim()} />
                        </div>
                      ) : null}

                      <RenderedTraceBlock
                        block={line.render}
                        jumpToSection={jumpToSection}
                        jumpToPaper={jumpToPaper}
                        citationSnapshot={citationSnapshot}
                        copiedBibId={copiedBibId}
                        onCopyBib={copyBibtex}
                        onZoomImage={(src, alt) => setLightbox({ src, alt })}
                      />
                      {update && update.total > NEWS_PREVIEW_COUNT &&
                        update.index === (showAllNews ? update.total : NEWS_PREVIEW_COUNT) - 1 && (
                        <button
                          type="button"
                          className="trace-news-toggle"
                          aria-expanded={showAllNews}
                          onClick={() => {
                            if (showAllNews) jumpToSection("news");
                            setNewsExpanded(!showAllNews);
                          }}
                        >
                          {showAllNews ? "Show fewer updates ↑" : `Show all ${update.total} updates ↓`}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="trace-code-row">
                      <PythonCodeLine code={line.code} />
                      {isFolded ? (
                        <button
                          type="button"
                          className="trace-folded-pill"
                          onClick={() => toggleFold(line.lineNumber)}
                        >
                          ⋯ {foldedCount} lines folded
                        </button>
                      ) : null}
                    </div>
                  )}

                  {showNotes && line.note ? (
                    <p className="trace-note">
                      <span className="trace-note-tag"># note</span> {line.note}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </main>

        {showEnv ? (
          <aside className="trace-env-column" aria-label="Live debugger inspector">
            <div className="trace-env-card">
              <div className="trace-env-head">
                <span className={`trace-status-pill ${isPlaying ? "is-running" : "is-paused"}`}>
                  <span className="trace-status-dot" aria-hidden="true" />
                  {isPlaying ? "RUNNING" : "PAUSED"}
                </span>
                <span className="trace-env-depth">
                  ln {activeStep.lineNumber} · depth {activeStep.depth}
                </span>
              </div>

              <div className="trace-env-section">
                <span className="trace-env-sec-label">Call Stack</span>
                <div className="trace-stack-bar" aria-label="Call stack">
                  {activeStep.stack.map((frame, idx) => {
                    const isJumpable = trace.sections.some((s) => s.fnName === frame);
                    return (
                      <span key={`${frame}-${idx}`} className="trace-stack-frame">
                        {idx > 0 ? <span className="trace-stack-sep">›</span> : null}
                        {isJumpable ? (
                          <button
                            type="button"
                            className="trace-stack-chip is-btn"
                            title={`Jump to ${frame}`}
                            onClick={() => jumpToStackFrame(frame)}
                          >
                            {frame}
                          </button>
                        ) : (
                          <code className="trace-stack-chip">{frame}</code>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="trace-env-section">
                <span className="trace-env-sec-label">Frame Locals</span>
                <div className="trace-env-vars">
                  {liveEnv.map((entry) => (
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
              </div>

              {activeStep.stdout ? (
                <div className="trace-env-stdout">
                  <span className="trace-stdout-prompt">&gt;&gt;&gt;</span>
                  <span>{activeStep.stdout}</span>
                </div>
              ) : null}

              {activeStep.bibtex ? (
                <div className="trace-env-action">
                  <button
                    type="button"
                    className="trace-env-bib-btn"
                    onClick={() => copyEnvBibtex(activeStep.bibtex!)}
                  >
                    {copiedEnvBib ? "Copied BibTeX ✓" : "Copy current paper BibTeX"}
                  </button>
                </div>
              ) : null}

              <div className="trace-env-footer">
                <span>
                  <kbd>Space</kbd> run · <kbd>h</kbd>/<kbd>l</kbd> into · <kbd>k</kbd>/<kbd>j</kbd> over · <kbd>u</kbd> out
                </span>
                <span>
                  <kbd>R</kbd> raw · <kbd>A</kbd> animate · <kbd>N</kbd> notes · hover &lt;/&gt; peek
                </span>
              </div>
            </div>
          </aside>
        ) : null}
      </div>

      <footer className="trace-readership">
        <VisitorMap />
      </footer>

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

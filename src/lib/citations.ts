"use client";

import { useEffect, useState } from "react";

import type { Publication } from "@/data/site";

export type CiteBeatPaper = {
  id: string;
  title: string;
  citations: number;
  gsCitations?: number | null;
  s2Citations?: number | null;
  delta: number | null;
  url: string;
  s2Url?: string;
};

export type CiteBeatSnapshot = {
  schema: "citation.snapshot";
  schemaVersion: 1;
  generatedAt: string;
  source: {
    provider: string;
    authorId: string;
    s2AuthorId?: string;
    profileUrl: string;
    fetchedAt: string;
  };
  metrics: {
    citations: number;
    gsCitations?: number | null;
    s2Citations?: number | null;
    hIndex: number | null;
    i10Index: number | null;
    paperCount: number;
  };
  period: {
    mode: string;
    startedAt: string | null;
    citationDelta: number | null;
  };
  papers: CiteBeatPaper[];
  trend: Array<{ at: string; citations: number }>;
};

export const SCHOLAR_PROFILE_URL =
  "https://scholar.google.com/citations?user=p-Rt0KUAAAAJ&hl=en";

const CITEBEAT_SOURCES = [
  "https://raw.githubusercontent.com/MichaelCao0/MichaelCao0/main/research/citations.json",
  "https://cdn.jsdelivr.net/gh/MichaelCao0/MichaelCao0@main/research/citations.json",
  "https://raw.githubusercontent.com/MichaelCao0/MichaelCao0/main/research/citebeat.json",
  "https://cdn.jsdelivr.net/gh/MichaelCao0/MichaelCao0@main/research/citebeat.json",
];

/** Build-time fallback baseline so first paint has zero layout shift before live fetch completes. */
export const FALLBACK_CITATIONS_SNAPSHOT: CiteBeatSnapshot = {
  schema: "citation.snapshot",
  schemaVersion: 1,
  generatedAt: "2027-01-02T12:08:46Z",
  source: {
    provider: "combined",
    authorId: "p-Rt0KUAAAAJ",
    s2AuthorId: "2345895060",
    profileUrl: SCHOLAR_PROFILE_URL,
    fetchedAt: "2027-01-02T12:08:46Z",
  },
  metrics: {
    citations: 301,
    gsCitations: 301,
    s2Citations: 256,
    hIndex: 8,
    i10Index: 6,
    paperCount: 12,
  },
  period: {
    mode: "combined",
    startedAt: null,
    citationDelta: 21,
  },
  papers: [
    {
      id: "p-Rt0KUAAAAJ:2osOgNQ5qMEC",
      title: "OmniVideoBench: Towards Audio-Visual Understanding Evaluation for Omni MLLMs",
      citations: 100,
      gsCitations: 100,
      s2Citations: 90,
      delta: 8,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=14608674073757441090,17812424618293257815,2738140945755848585",
      s2Url: "https://www.semanticscholar.org/paper/b74307e11deeda40470b20685bb9808379e18cb2",
    },
    {
      id: "p-Rt0KUAAAAJ:u5HHmVD_uO8C",
      title: "SafeDialBench: A Fine-Grained Safety Evaluation Benchmark for Large Language Models in Multi-Turn Dialogues with Diverse Jailbreak Attacks",
      citations: 55,
      gsCitations: 55,
      s2Citations: 35,
      delta: 1,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=956542987779571029,11174377281617190894",
      s2Url: "https://www.semanticscholar.org/paper/aa52e7a225c53f40e28a84626a369e25b3bc37a3",
    },
    {
      id: "p-Rt0KUAAAAJ:Y0pCki6q_DkC",
      title: "The Latent Space: Foundation, Evolution, Mechanism, Ability, and Outlook",
      citations: 52,
      gsCitations: 52,
      s2Citations: 50,
      delta: 2,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=5981428289540025412,756074371881393365,11551412551554389963",
      s2Url: "https://www.semanticscholar.org/paper/ac3f8973d4e7fba2f7c071b220f3b67b25c96d9a",
    },
    {
      id: "p-Rt0KUAAAAJ:zYLM7Y9cAGgC",
      title: "T2AV-Compass: Towards Unified Evaluation for Text-to-Audio-Video Generation",
      citations: 33,
      gsCitations: 33,
      s2Citations: 32,
      delta: 1,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=13949479954395574661",
      s2Url: "https://www.semanticscholar.org/paper/e2d3e10c56d185113ff4376b8b923cf92cccb1b7",
    },
    {
      id: "p-Rt0KUAAAAJ:W7OEmFMy1HYC",
      title: "Frontier-Eng: Benchmarking Self-Evolving Agents on Real-World Engineering Tasks with Generative Optimization",
      citations: 28,
      gsCitations: 28,
      s2Citations: 25,
      delta: 5,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=1765953663516271874",
      s2Url: "https://www.semanticscholar.org/paper/79751c9c6ec72a5d6cef9f47178646f22d068e4a",
    },
    {
      id: "p-Rt0KUAAAAJ:_FxGoFyzp5QC",
      title: "RoboRouter: Training-Free Policy Routing for Robotic Manipulation",
      citations: 13,
      gsCitations: 13,
      s2Citations: 10,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=8308896708102648776",
      s2Url: "https://www.semanticscholar.org/paper/cc98561fddf03e2713332a39c83894cc7d2cd7e5",
    },
    {
      id: "p-Rt0KUAAAAJ:roLk4NBRz8UC",
      title: "AVSCap: Orchestrating Audio-Visual Synergy for Omni-modal Video Captioning",
      citations: 9,
      gsCitations: 9,
      s2Citations: 8,
      delta: 1,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=17713668957479554074",
      s2Url: "https://www.semanticscholar.org/paper/9114866a88038273e9c83240736fea8550f5ec92",
    },
    {
      id: "p-Rt0KUAAAAJ:YsMSGLbcyi4C",
      title: "OmniHalluc-L: Counterfactual Benchmarking and Modality-Perturbation Reliability Calibration for Long-Form Omni Hallucination",
      citations: 9,
      gsCitations: 9,
      s2Citations: 5,
      delta: 3,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=2950978931883678230",
      s2Url: "https://www.semanticscholar.org/paper/e290a53f70d7bd71e59450096bc752db6a92c9b8",
    },
    {
      id: "p-Rt0KUAAAAJ:hqOjcs7Dif8C",
      title: "From Prediction to Control: A Survey of Closed-Loop World Models for Robot Learning",
      citations: 1,
      gsCitations: 1,
      s2Citations: null,
      delta: 1,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=16431809632511750166",
    },
    {
      id: "p-Rt0KUAAAAJ:UebtZRa9Y70C",
      title: "Stabilizing Language Models under Continual Learning via Condition-Anchored Distillation",
      citations: 1,
      gsCitations: 1,
      s2Citations: 1,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=12965736311673186828",
      s2Url: "https://www.semanticscholar.org/paper/7fb05ad81763ec73ed6c159ca07de76145146164",
    },
    {
      id: "p-Rt0KUAAAAJ:lvsg-bench",
      title: "LVSG-Bench: Grounded Long-Form Video-to-Script Generation with Scene and Event Diagnostics",
      citations: 0,
      gsCitations: 0,
      s2Citations: null,
      delta: 0,
      url: "https://ar-rsi.github.io/",
    },
    {
      id: "p-Rt0KUAAAAJ:3d-coding",
      title: "3D Coding: Foundations, Representations, Methods, Benchmarks, and Applications",
      citations: 0,
      gsCitations: 0,
      s2Citations: 0,
      delta: 0,
      url: "https://scholar.google.com/citations?view_op=view_citation&hl=en&user=p-Rt0KUAAAAJ&citation_for_view=p-Rt0KUAAAAJ%3A0EnyYjriUFMC",
      s2Url: "https://www.semanticscholar.org/paper/90b92dbc20c6cb22a042c4d7dda3468532327577",
    },
  ],
  trend: [{ at: "2027-01-02T12:08:46Z", citations: 301 }],
};

export function normalizeCitationTitle(raw: string): string {
  return raw
    .replace(/,\s*\d{4}[a-z]?\s*$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function parseCiteBeatSnapshot(raw: unknown): CiteBeatSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schema !== "citation.snapshot" || obj.schemaVersion !== 1) return null;

  const metrics = obj.metrics as Record<string, unknown> | undefined;
  const source = obj.source as Record<string, unknown> | undefined;
  const period = (obj.period as Record<string, unknown> | undefined) ?? {};
  const papersRaw = obj.papers;

  if (!metrics || typeof metrics.citations !== "number" || !Number.isFinite(metrics.citations) || metrics.citations < 0) {
    return null;
  }
  if (!Array.isArray(papersRaw)) return null;

  const papers: CiteBeatPaper[] = papersRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: String(item.id ?? ""),
      title: String(item.title ?? ""),
      citations: typeof item.citations === "number" && item.citations >= 0 ? Math.floor(item.citations) : 0,
      gsCitations:
        typeof item.gsCitations === "number" && item.gsCitations >= 0 ? Math.floor(item.gsCitations) : null,
      s2Citations:
        typeof item.s2Citations === "number" && item.s2Citations >= 0 ? Math.floor(item.s2Citations) : null,
      delta: typeof item.delta === "number" ? Math.floor(item.delta) : null,
      url: typeof item.url === "string" && item.url.startsWith("https://") ? item.url : SCHOLAR_PROFILE_URL,
      ...(typeof item.s2Url === "string" && item.s2Url.startsWith("https://") ? { s2Url: item.s2Url } : {}),
    }));

  const trendRaw = Array.isArray(obj.trend) ? obj.trend : [];
  const trend = trendRaw
    .filter((pt): pt is Record<string, unknown> => Boolean(pt && typeof pt === "object"))
    .map((pt) => ({
      at: String(pt.at ?? ""),
      citations: typeof pt.citations === "number" ? pt.citations : 0,
    }))
    .filter((pt) => Boolean(pt.at));

  return {
    schema: "citation.snapshot",
    schemaVersion: 1,
    generatedAt: String(obj.generatedAt ?? ""),
    source: {
      provider: String(source?.provider ?? "scholar"),
      authorId: String(source?.authorId ?? "p-Rt0KUAAAAJ"),
      ...(typeof source?.s2AuthorId === "string" && source.s2AuthorId ? { s2AuthorId: source.s2AuthorId } : {}),
      profileUrl:
        typeof source?.profileUrl === "string" && source.profileUrl.startsWith("https://")
          ? source.profileUrl
          : SCHOLAR_PROFILE_URL,
      fetchedAt: String(source?.fetchedAt ?? obj.generatedAt ?? ""),
    },
    metrics: {
      citations: Math.floor(metrics.citations),
      gsCitations:
        typeof metrics.gsCitations === "number" && metrics.gsCitations >= 0
          ? Math.floor(metrics.gsCitations)
          : null,
      s2Citations:
        typeof metrics.s2Citations === "number" && metrics.s2Citations >= 0
          ? Math.floor(metrics.s2Citations)
          : null,
      hIndex: typeof metrics.hIndex === "number" ? Math.floor(metrics.hIndex) : null,
      i10Index: typeof metrics.i10Index === "number" ? Math.floor(metrics.i10Index) : null,
      paperCount: typeof metrics.paperCount === "number" ? Math.floor(metrics.paperCount) : papers.length,
    },
    period: {
      mode: String(period.mode ?? "manual"),
      startedAt: typeof period.startedAt === "string" ? period.startedAt : null,
      citationDelta: typeof period.citationDelta === "number" ? Math.floor(period.citationDelta) : null,
    },
    papers,
    trend,
  };
}

export function findPaperCitation(
  snapshot: CiteBeatSnapshot,
  pub: Pick<Publication, "title" | "shortTitle">,
): CiteBeatPaper | null {
  const fullNorm = normalizeCitationTitle(pub.title);
  const shortNorm = normalizeCitationTitle(pub.shortTitle);
  const colonPrefix = normalizeCitationTitle(pub.title.split(":", 1)[0] ?? "");

  for (const p of snapshot.papers) {
    const pNorm = normalizeCitationTitle(p.title);
    if (!pNorm) continue;
    if (pNorm === fullNorm) return p;
  }

  for (const p of snapshot.papers) {
    const pNorm = normalizeCitationTitle(p.title);
    if (!pNorm) continue;
    if (colonPrefix.length >= 6 && (pNorm.startsWith(colonPrefix) || fullNorm.startsWith(pNorm))) {
      return p;
    }
    if (shortNorm.length >= 6 && pNorm.startsWith(shortNorm)) {
      return p;
    }
  }

  return null;
}

export function formatSnapshotDate(snapshot: CiteBeatSnapshot): string {
  const iso = snapshot.source.fetchedAt || snapshot.generatedAt || "";
  return iso.length >= 10 ? iso.slice(0, 10) : "Unknown";
}

export function citationSource(snapshot: CiteBeatSnapshot) {
  return snapshot.source.provider === "combined" || typeof snapshot.metrics.s2Citations === "number"
    ? "Google Scholar + Semantic Scholar"
    : "Google Scholar";
}

export function formatSourceBreakdown(snapshot: CiteBeatSnapshot): string {
  const { gsCitations, s2Citations } = snapshot.metrics;
  if (typeof gsCitations === "number" && typeof s2Citations === "number") {
    return `GS ${gsCitations} · S2 ${s2Citations}`;
  }
  return snapshot.source.provider === "combined" ? "Google Scholar + Semantic Scholar" : "Google Scholar";
}

export function formatPaperSourceTooltip(paper: CiteBeatPaper): string {
  const gs = typeof paper.gsCitations === "number" ? paper.gsCitations : paper.citations;
  if (typeof paper.s2Citations === "number") {
    return `Google Scholar: ${gs} · Semantic Scholar: ${paper.s2Citations} (fused max)`;
  }
  return `Google Scholar: ${gs}`;
}

let sharedFetchPromise: Promise<CiteBeatSnapshot | null> | null = null;
let sharedLiveSnapshot: CiteBeatSnapshot | null = null;

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<CiteBeatSnapshot | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    return parseCiteBeatSnapshot(json);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function loadLiveCitationsOnce(): Promise<CiteBeatSnapshot | null> {
  if (sharedLiveSnapshot) return Promise.resolve(sharedLiveSnapshot);
  if (sharedFetchPromise) return sharedFetchPromise;

  sharedFetchPromise = (async () => {
    for (const url of CITEBEAT_SOURCES) {
      const parsed = await fetchWithTimeout(url);
      // A CDN or secondary feed can lag behind the deployed snapshot.
      if (!parsed) continue;
      const fetchedAt = Date.parse(parsed.source.fetchedAt || parsed.generatedAt);
      if (fetchedAt >= Date.parse(FALLBACK_CITATIONS_SNAPSHOT.source.fetchedAt)) {
        sharedLiveSnapshot = parsed;
        return parsed;
      }
    }
    return null;
  })();

  return sharedFetchPromise;
}

export function useLiveCitations(): { snapshot: CiteBeatSnapshot; isLive: boolean } {
  const [state, setState] = useState<{ snapshot: CiteBeatSnapshot; isLive: boolean }>(() => ({
    snapshot: sharedLiveSnapshot ?? FALLBACK_CITATIONS_SNAPSHOT,
    isLive: Boolean(sharedLiveSnapshot),
  }));

  useEffect(() => {
    let active = true;
    loadLiveCitationsOnce().then((live) => {
      if (active && live) {
        setState({ snapshot: live, isLive: true });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}

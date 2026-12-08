"use client";

import { useEffect, useState } from "react";

import type { Publication } from "@/data/site";

export type CiteBeatPaper = {
  id: string;
  title: string;
  citations: number;
  delta: number | null;
  url: string;
};

export type CiteBeatSnapshot = {
  schema: "citation.snapshot";
  schemaVersion: 1;
  generatedAt: string;
  source: {
    provider: string;
    authorId: string;
    profileUrl: string;
    fetchedAt: string;
  };
  metrics: {
    citations: number;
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
  "https://raw.githubusercontent.com/MichaelCao0/MichaelCao0/main/research/citebeat.json",
  "https://cdn.jsdelivr.net/gh/MichaelCao0/MichaelCao0@main/research/citebeat.json",
];

/** Build-time fallback baseline so first paint has zero layout shift before live fetch completes. */
export const FALLBACK_CITATIONS_SNAPSHOT: CiteBeatSnapshot = {
  schema: "citation.snapshot",
  schemaVersion: 1,
  generatedAt: "2026-11-23T00:00:00.000Z",
  source: {
    provider: "scholar",
    authorId: "p-Rt0KUAAAAJ",
    profileUrl: SCHOLAR_PROFILE_URL,
    fetchedAt: "2026-11-23T00:00:00.000Z",
  },
  metrics: {
    citations: 245,
    hIndex: 6,
    i10Index: 6,
    paperCount: 10,
  },
  period: {
    mode: "manual",
    startedAt: "2026-11-23T00:00:00.000Z",
    citationDelta: 0,
  },
  papers: [
    {
      id: "p-Rt0KUAAAAJ:2osOgNQ5qMEC",
      title: "OmniVideoBench: Towards Audio-Visual Understanding Evaluation for Omni MLLMs",
      citations: 78,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=14608674073757441090,17812424618293257815,2738140945755848585",
    },
    {
      id: "p-Rt0KUAAAAJ:u5HHmVD_uO8C",
      title: "SafeDialBench: A Fine-Grained Safety Evaluation Benchmark for Large Language Models in Multi-Turn Dialogues with Diverse Jailbreak Attacks",
      citations: 51,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=956542987779571029,11174377281617190894",
    },
    {
      id: "p-Rt0KUAAAAJ:Y0pCki6q_DkC",
      title: "The Latent Space: Foundation, Evolution, Mechanism, Ability, and Outlook",
      citations: 47,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=5981428289540025412,756074371881393365,11551412551554389963",
    },
    {
      id: "p-Rt0KUAAAAJ:zYLM7Y9cAGgC",
      title: "T2AV-Compass: Towards Unified Evaluation for Text-to-Audio-Video Generation",
      citations: 28,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=13949479954395574661",
    },
    {
      id: "p-Rt0KUAAAAJ:W7OEmFMy1HYC",
      title: "Frontier-Eng: Benchmarking Self-Evolving Agents on Real-World Engineering Tasks with Generative Optimization",
      citations: 19,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=1765953663516271874",
    },
    {
      id: "p-Rt0KUAAAAJ:_FxGoFyzp5QC",
      title: "RoboRouter: Training-Free Policy Routing for Robotic Manipulation",
      citations: 11,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=8308896708102648776",
    },
    {
      id: "p-Rt0KUAAAAJ:roLk4NBRz8UC",
      title: "AVSCap: Orchestrating Audio-Visual Synergy for Omni-modal Video Captioning",
      citations: 5,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=17713668957479554074",
    },
    {
      id: "p-Rt0KUAAAAJ:YsMSGLbcyi4C",
      title: "OmniHalluc-L: Counterfactual Benchmarking and Modality-Perturbation Reliability Calibration for Long-Form Omni Hallucination",
      citations: 5,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=2950978931883678230",
    },
    {
      id: "p-Rt0KUAAAAJ:UebtZRa9Y70C",
      title: "Stabilizing Language Models under Continual Learning via Condition-Anchored Distillation",
      citations: 1,
      delta: 0,
      url: "https://scholar.google.com/scholar?oi=bibs&hl=en&cites=12965736311673186828",
    },
    {
      id: "p-Rt0KUAAAAJ:hqOjcs7Dif8C",
      title: "From Prediction to Control: A Survey of Closed-Loop World Models for Robot Learning",
      citations: 0,
      delta: 0,
      url: "https://scholar.google.com/citations?view_op=view_citation&hl=en&user=p-Rt0KUAAAAJ&pagesize=100&citation_for_view=p-Rt0KUAAAAJ:hqOjcs7Dif8C",
    },
  ],
  trend: [{ at: "2026-11-23T00:00:00.000Z", citations: 245 }],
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
      delta: typeof item.delta === "number" ? Math.floor(item.delta) : null,
      url: typeof item.url === "string" && item.url.startsWith("https://") ? item.url : SCHOLAR_PROFILE_URL,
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
      profileUrl:
        typeof source?.profileUrl === "string" && source.profileUrl.startsWith("https://")
          ? source.profileUrl
          : SCHOLAR_PROFILE_URL,
      fetchedAt: String(source?.fetchedAt ?? obj.generatedAt ?? ""),
    },
    metrics: {
      citations: Math.floor(metrics.citations),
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
  return iso.length >= 10 ? iso.slice(0, 10) : "2026-11-23";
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
      if (parsed) {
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

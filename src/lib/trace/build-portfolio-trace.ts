import type {
  Experience,
  ExperienceGroup,
  InterestItem,
  LinkItem,
  Publication,
} from "@/data/site";

export type TraceEnvValue =
  | string
  | number
  | boolean
  | TraceEnvValue[]
  | { [key: string]: TraceEnvValue };

export type TraceEnvEntry = {
  name: string;
  typeTag: string;
  value: TraceEnvValue;
};

export type TraceOssItem = {
  project: string;
  href: string;
  summary: string;
  prs: Array<{ label: string; href: string }>;
};

export type TraceBlock =
  | {
      kind: "hero";
      name: string;
      affiliation: string;
      role: string;
      line: string;
      eyebrow: string;
      lead: string;
      intro: string;
      links: LinkItem[];
    }
  | {
      kind: "heading";
      level: 2 | 3;
      title: string;
      meta?: string;
    }
  | {
      kind: "metrics";
      items: Array<{ value: string; label: string; detail: string }>;
    }
  | {
      kind: "pillars";
      items: Array<{ title: string; detail: string; count: number }>;
    }
  | {
      kind: "widget-naiwa";
      caption: string;
    }
  | {
      kind: "news";
      date: string;
      text: string;
      latest?: boolean;
    }
  | {
      kind: "widget-world-lab";
      caption: string;
    }
  | {
      kind: "paper";
      publication: Publication;
    }
  | {
      kind: "experience";
      groupTitle: string;
      item: Experience;
    }
  | {
      kind: "oss";
      item: TraceOssItem;
    };

export type TraceLine = {
  lineNumber: number;
  code: string;
  indent: number;
  stepIndex?: number;
  note?: string;
  render?: TraceBlock;
  sectionId?: string;
  /** Present on `def ...():` lines; defines inclusive end line of the collapsible function body */
  foldEndLine?: number;
  fnSignature?: string;
};

export type TraceStep = {
  step: number;
  lineNumber: number;
  depth: number;
  stack: string[];
  sectionId: string;
  sectionLabel: string;
  env: TraceEnvEntry[];
  stdout?: string;
  bibtex?: string;
};

export type TraceSectionAnchor = {
  id: string;
  label: string;
  fnName: string;
  stepIndex: number;
  lineNumber: number;
};

export type PortfolioTrace = {
  filename: string;
  lines: TraceLine[];
  steps: TraceStep[];
  sections: TraceSectionAnchor[];
};

const OPEN_SOURCE_ITEMS: TraceOssItem[] = [
  {
    project: "vLLM-Omni",
    href: "https://github.com/vllm-project/vllm-omni",
    summary: "Preserved static KV staging inputs for CUDA Graph capture in AR-Diffusion",
    prs: [{ label: "#7921", href: "https://github.com/vllm-project/vllm-omni/pull/7921" }],
  },
  {
    project: "RL-Kernel",
    href: "https://github.com/RL-Align/RL-Kernel",
    summary: "Fixed indexed writes into noncontiguous output views and isolated inactive logits before normalization",
    prs: [
      { label: "#454", href: "https://github.com/RL-Align/RL-Kernel/pull/454" },
      { label: "#465", href: "https://github.com/RL-Align/RL-Kernel/pull/465" },
    ],
  },
  {
    project: "Libra",
    href: "https://github.com/libra-tools/libra",
    summary: "Contributed an operation history layer with CLI integration and validation coverage",
    prs: [{ label: "#407", href: "https://github.com/libra-tools/libra/pull/407" }],
  },
];

function pyQuote(text: string, maxLen = 78): string {
  const compact = text.replace(/\s+/g, " ").trim();
  const clipped = compact.length > maxLen ? `${compact.slice(0, maxLen - 1)}…` : compact;
  return JSON.stringify(clipped);
}

function plainNewsText(text: string): string {
  return text.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1").replace(/\*/g, "");
}

function paperNote(pub: Publication): string {
  if (pub.id === "vision-s-last-exam") {
    return "Core contributor · 122-task native multimodal benchmark testing micro-perception, hyper-capacity tracking, and super-decoding.";
  }
  if (pub.id === "3d-coding") {
    return "Unified survey of 3D coding—connecting executable 3D programs, CAD/physics kernels, coding agents, and Code World Models.";
  }
  if (pub.id === "lvsg-bench") {
    return "2nd author · grounded long-form video-to-script generation benchmark with scene and event diagnostics.";
  }
  if (pub.id === "t2av-compass") {
    return "Co-first author · unified benchmark for text-to-audio-video instruction following, realism, and cross-modal sync.";
  }
  if (pub.id === "frontier-eng") {
    return "Benchmarks self-evolving coding/engineering agents with iterative generative optimization.";
  }
  if (pub.id === "omnivideobench") {
    return "Audio-visual understanding benchmark exposing modality-gap failure modes in Omni MLLMs.";
  }
  if (pub.id === "safedialbench") {
    return "Fine-grained multi-turn safety benchmark covering diverse jailbreak trajectories.";
  }
  if (pub.id === "from-prediction-to-control") {
    return "Closed-loop robot world models survey connecting prediction fidelity directly to downstream control.";
  }
  if (pub.id === "roborouter") {
    return "2nd author · training-free routing across specialist manipulation policies at inference time.";
  }
  if (pub.id === "stabilizing-language-models-under-continual") {
    return "2nd author · condition-anchored distillation to mitigate catastrophic forgetting under continual updates.";
  }
  return `${pub.topic} · ${pub.meta} (${pub.status}).`;
}

export function buildPortfolioTrace(input: {
  profile: { name: string; affiliation: string; role: string; line: string; note: string };
  preface: { eyebrow: string; title: string; text: string };
  intro: string;
  profileLinks: LinkItem[];
  interests: InterestItem[];
  news: Array<{ date: string; text: string }>;
  publications: Publication[];
  experienceGroups: ExperienceGroup[];
}): PortfolioTrace {
  const {
    profile,
    preface,
    intro,
    profileLinks,
    interests,
    news,
    publications,
    experienceGroups,
  } = input;

  const accepted = publications.filter((p) => p.status === "accepted");
  const workshopOnly = accepted.filter(
    (p) => p.meta.toLowerCase().includes("workshop") && !/(icml|neurips|iclr|emnlp)/i.test(p.meta),
  );
  const conferenceCount = accepted.length - workshopOnly.length;
  const preprints = publications.filter((p) => p.status === "preprint");
  const topicCounts = publications.reduce<Record<string, number>>((acc, p) => {
    acc[p.topic] = (acc[p.topic] ?? 0) + 1;
    return acc;
  }, {});

  const lines: TraceLine[] = [];
  const steps: TraceStep[] = [];
  const sections: TraceSectionAnchor[] = [];

  const addLine = (
    code: string,
    opts?: {
      render?: TraceBlock;
      note?: string;
      sectionId?: string;
      fnSignature?: string;
    },
  ): number => {
    const indentMatch = code.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1].length : 0;
    const lineNumber = lines.length + 1;
    lines.push({
      lineNumber,
      code,
      indent,
      render: opts?.render,
      note: opts?.note,
      sectionId: opts?.sectionId,
      fnSignature: opts?.fnSignature,
    });
    return lineNumber;
  };

  const markFold = (defLine: number, endLine: number) => {
    const target = lines[defLine - 1];
    if (target) target.foldEndLine = endLine;
  };

  const recordStep = (params: {
    lineNumber: number;
    depth: number;
    stack: string[];
    sectionId: string;
    sectionLabel: string;
    env: TraceEnvEntry[];
    stdout?: string;
    bibtex?: string;
  }): number => {
    const step = steps.length;
    steps.push({ step, ...params });
    const lineObj = lines[params.lineNumber - 1];
    if (lineObj && lineObj.stepIndex === undefined) {
      lineObj.stepIndex = step;
    }
    return step;
  };

  // ── Module Header & Imports (Idiomatic Python 3.12) ──
  addLine('"""zhe_cao.py — Executable Research Portfolio (Stanford CS336 edtrace format)."""');
  addLine("from edtrace import trace, text, paper, widget, metric, pillar, news_item, role, pr");
  addLine("from portfolio import Profile, Paper, Portfolio, NaiwaSticker, WorldModelLab");
  addLine("");

  // ── def main() -> Portfolio ──
  addLine("@trace.entry", { sectionId: "main" });
  const mainDefLine = addLine("def main() -> Portfolio:", {
    note: "Entry point — click ▶ Run (Space), step with h/l/k/j/u, fold functions with ▾, or hover any block to peek its Python call.",
    sectionId: "main",
    fnSignature: "main()",
  });
  const callAboutLine = addLine("    me: Profile = about()", { sectionId: "about" });
  const callPillarsLine = addLine("    pillars: list[str] = research_pillars(me)", { sectionId: "pillars" });
  const callNewsLine = addLine("    recent_news()", { sectionId: "news" });
  const callLabLine = addLine("    world_model_lab(skin='naiwa', action='walk')", { sectionId: "lab" });
  const callPubsLine = addLine("    papers: list[Paper] = selected_publications()", { sectionId: "publications" });
  const callExpLine = addLine("    experience_and_systems()", { sectionId: "experience" });
  const mainReturnLine = addLine("    return Portfolio(profile=me, pillars=pillars, papers=papers)", {
    sectionId: "main",
  });
  markFold(mainDefLine, mainReturnLine);
  addLine("");

  // ── Section 1: def about() -> Profile ──
  addLine("@trace.section('01 · Identity')", { sectionId: "about" });
  const aboutDefLine = addLine("def about() -> Profile:", {
    note: "Core identity, affiliation, research focus, and verified external academic profiles.",
    sectionId: "about",
    fnSignature: "about()",
  });
  const aboutHeroLine = addLine(
    `    text(${pyQuote(`# ${profile.name} · ${profile.affiliation} (${profile.role})`)})`,
    {
      sectionId: "about",
      note: "Press R at any time to flip the entire page into raw syntax-highlighted Python source.",
      render: {
        kind: "hero",
        name: profile.name,
        affiliation: profile.affiliation,
        role: profile.role,
        line: profile.line,
        eyebrow: preface.eyebrow,
        lead: preface.text,
        intro,
        links: profileLinks,
      },
    },
  );
  const aboutMetricsLine = addLine(
    `    metric(works=${publications.length}, conf=${conferenceCount}, workshops=2, venues=4)`,
    {
      sectionId: "about",
      render: {
        kind: "metrics",
        items: [
          {
            value: String(publications.length),
            label: "Selected Works",
            detail: `${conferenceCount} conf · ${workshopOnly.length} wksp · ${preprints.length} preprints`,
          },
          {
            value: "4",
            label: "Major Venues",
            detail: "ICML · NeurIPS · ICLR · EMNLP",
          },
          {
            value: "2",
            label: "Workshops",
            detail: "CVPR VGBE Oral · AACL ARRSI",
          },
        ],
      },
    },
  );
  const aboutReturnLine = addLine(
    `    return Profile(name=${pyQuote(profile.name)}, school=${pyQuote(profile.affiliation)}, cohort=2027)`,
    { sectionId: "about" },
  );
  markFold(aboutDefLine, aboutReturnLine);
  addLine("");

  // ── Section 2: def research_pillars() -> list[str] ──
  addLine("@trace.section('02 · Pillars & 3D')", { sectionId: "pillars" });
  const pillarsDefLine = addLine("def research_pillars(me: Profile) -> list[str]:", {
    note: "Three coupled threads: omni-modal perception, reliable self-evolving agents, and closed-loop world models.",
    sectionId: "pillars",
    fnSignature: "research_pillars()",
  });
  const pillarsHeadingLine = addLine('    text("## Research Pillars & 3D Mascot")', {
    sectionId: "pillars",
    render: {
      kind: "heading",
      level: 2,
      title: "Research Pillars & Interactive Mascot",
      meta: "Multimodal LLMs · Agentic AI · World Models",
    },
  });
  const pillarsGridLine = addLine(
    `    pillar(${interests.map((it) => pyQuote(it.title)).join(", ")})`,
    {
      sectionId: "pillars",
      render: {
        kind: "pillars",
        items: interests.map((it) => ({
          title: it.title,
          detail: it.detail,
          count: topicCounts[it.title] ?? 0,
        })),
      },
    },
  );
  const naiwaWidgetLine = addLine(
    "    widget(NaiwaSticker, asset='/naiwa/idle.gif', modes=['laugh'])",
    {
      sectionId: "pillars",
      note: "2D Naiwa sticker (MIT community frames) docked in the hero beside the name.",
      render: {
        kind: "widget-naiwa",
        caption: "Community 2D desktop-pet frames (MIT) · tap the mascot to make it laugh",
      },
    },
  );
  const pillarsEndLine = addLine("    return ['Multimodal LLMs', 'Agentic AI', 'World Models']", {
    sectionId: "pillars",
  });
  markFold(pillarsDefLine, pillarsEndLine);
  addLine("");

  // ── Section 3: def recent_news() -> None ──
  addLine("@trace.section('03 · Timeline')", { sectionId: "news" });
  const newsDefLine = addLine("def recent_news() -> None:", {
    note: "Chronological research milestones and paper acceptances.",
    sectionId: "news",
    fnSignature: "recent_news()",
  });
  const newsHeadingLine = addLine('    text("## Recent Updates")', {
    sectionId: "news",
    render: {
      kind: "heading",
      level: 2,
      title: "Recent Updates",
      meta: "2026 Milestones",
    },
  });
  const topNews = news;
  const newsLines: number[] = [];
  topNews.forEach((item, idx) => {
    const ln = addLine(`    news_item(${pyQuote(item.date)}, ${pyQuote(plainNewsText(item.text), 66)})`, {
      sectionId: "news",
      render: {
        kind: "news",
        date: item.date,
        text: item.text,
        latest: idx === 0,
      },
    });
    newsLines.push(ln);
  });
  markFold(newsDefLine, newsLines[newsLines.length - 1] ?? newsHeadingLine);
  addLine("");

  // ── Section 4: def world_model_lab() -> None ──
  addLine("@trace.section('04 · Interactive Simulator')", { sectionId: "lab" });
  const labDefLine = addLine("def world_model_lab(skin: str = 'naiwa', action: str = 'walk') -> None:", {
    note: "Couples dual-layer 64×64 Minecraft skins with live symbolic world_step.py dynamics.",
    sectionId: "lab",
    fnSignature: "world_model_lab()",
  });
  const labHeadingLine = addLine('    text("## World Model & Code World Model Lab")', {
    sectionId: "lab",
    render: {
      kind: "heading",
      level: 2,
      title: "World Model & Code World Model Lab",
      meta: "Three.js teardown · 64×64 dual-layer Naiwa skins · live world_step.py",
    },
  });
  const labWidgetLine = addLine(
    "    widget(WorldModelLab, skins=['奶蛙', '咧嘴奶蛙', '奶龙', 'Steve'], views=['solid', 'exploded', 'xray'])",
    {
      sectionId: "lab",
      note: "Switch skins, drag Teardown Explode, or toggle X-Ray zₜ directly inside the trace buffer.",
      render: {
        kind: "widget-world-lab",
        caption: "Interactive 3D simulator · drag to orbit · switch skins & actions",
      },
    },
  );
  markFold(labDefLine, labWidgetLine);
  addLine("");

  // ── Section 5: def selected_publications() -> list[Paper] ──
  addLine("@trace.section('05 · Publications')", { sectionId: "publications" });
  const pubsDefLine = addLine("def selected_publications() -> list[Paper]:", {
    note: `${publications.length} selected works — ${conferenceCount} main conference + ${workshopOnly.length} workshop + ${preprints.length} preprints/surveys.`,
    sectionId: "publications",
    fnSignature: "selected_publications()",
  });
  const pubsHeadingLine = addLine(
    `    text("## Selected Publications (${accepted.length} Accepted · ${preprints.length} Preprints)")`,
    {
      sectionId: "publications",
      render: {
        kind: "heading",
        level: 2,
        title: "Selected Publications",
        meta: `${accepted.length} Accepted · ${preprints.length} Preprints · * equal contribution`,
      },
    },
  );
  addLine("    papers: list[Paper] = []", { sectionId: "publications" });

  const pubLineEntries: Array<{ lineNumber: number; pub: Publication }> = [];

  const acceptedSubLine = addLine(`    text("### Accepted Conference & Workshop Papers (${accepted.length})")`, {
    sectionId: "publications",
    render: { kind: "heading", level: 3, title: `Accepted Conference & Workshop Papers (${accepted.length})` },
  });
  accepted.forEach((pub) => {
    const flags = [
      `venue=${pyQuote(pub.meta, 38)}`,
      `topic=${pyQuote(pub.topic)}`,
      pub.featured ? "workshop_oral=True" : null,
    ]
      .filter(Boolean)
      .join(", ");
    const ln = addLine(`    papers.append(paper(${pyQuote(pub.shortTitle, 28)}, ${flags}))`, {
      sectionId: "publications",
      note: paperNote(pub),
      render: { kind: "paper", publication: pub },
    });
    pubLineEntries.push({ lineNumber: ln, pub });
  });

  const preprintSubLine = addLine(`    text("### Preprints & Surveys (${preprints.length})")`, {
    sectionId: "publications",
    render: { kind: "heading", level: 3, title: `Preprints & Surveys (${preprints.length})` },
  });
  preprints.forEach((pub) => {
    const ln = addLine(
      `    papers.append(paper(${pyQuote(pub.shortTitle, 28)}, venue=${pyQuote(pub.meta, 24)}, topic=${pyQuote(pub.topic)}))`,
      {
        sectionId: "publications",
        note: paperNote(pub),
        render: { kind: "paper", publication: pub },
      },
    );
    pubLineEntries.push({ lineNumber: ln, pub });
  });
  const pubsEndLine = addLine("    return papers", { sectionId: "publications" });
  markFold(pubsDefLine, pubsEndLine);
  addLine("");

  // ── Section 6: def experience_and_systems() -> None ──
  addLine("@trace.section('06 · Experience & Open Source')", { sectionId: "experience" });
  const expDefLine = addLine("def experience_and_systems() -> None:", {
    note: "Education, research labs, industry internships, and merged upstream open-source PRs.",
    sectionId: "experience",
    fnSignature: "experience_and_systems()",
  });
  const expHeadingLine = addLine('    text("## Experience & Open-Source Systems")', {
    sectionId: "experience",
    render: {
      kind: "heading",
      level: 2,
      title: "Experience & Open-Source Systems",
      meta: "Education · Research · Industry · Merged PRs",
    },
  });

  const expLineEntries: Array<{ lineNumber: number; groupTitle: string; item: Experience }> = [];
  experienceGroups.forEach((group) => {
    addLine(`    text("### ${group.title}")`, {
      sectionId: "experience",
      render: { kind: "heading", level: 3, title: group.title },
    });
    group.items.forEach((item) => {
      const ln = addLine(`    role(${pyQuote(item.date)}, ${pyQuote(item.title, 48)})`, {
        sectionId: "experience",
        render: { kind: "experience", groupTitle: group.title, item },
      });
      expLineEntries.push({ lineNumber: ln, groupTitle: group.title, item });
    });
  });

  addLine('    text("### Merged Open-Source Contributions")', {
    sectionId: "experience",
    render: { kind: "heading", level: 3, title: "Merged Open-Source Systems Contributions" },
  });
  const ossLineEntries: Array<{ lineNumber: number; item: TraceOssItem }> = [];
  OPEN_SOURCE_ITEMS.forEach((item) => {
    const prIds = item.prs.map((p) => p.label).join(", ");
    const ln = addLine(
      `    pr(${pyQuote(item.project)}, prs=${pyQuote(prIds)}, fix=${pyQuote(item.summary, 44)})`,
      {
        sectionId: "experience",
        render: { kind: "oss", item },
      },
    );
    ossLineEntries.push({ lineNumber: ln, item });
  });
  const expEndLine = ossLineEntries[ossLineEntries.length - 1]?.lineNumber ?? expHeadingLine;
  markFold(expDefLine, expEndLine);
  addLine("");
  addLine('if __name__ == "__main__":');
  addLine("    main()");

  // ── Execution Trace Steps ──
  const baseProfileEnv: TraceEnvValue = {
    name: profile.name,
    school: profile.affiliation,
    role: `${profile.role} (CS '27)`,
    focus: interests.map((i) => i.title),
  };

  const mainStep = recordStep({
    lineNumber: mainDefLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "main",
    sectionLabel: "main()",
    stdout: `Initialized executable trace: 6 sections, ${publications.length} publications, 2 WebGL modules.`,
    env: [
      { name: "__file__", typeTag: "str", value: "zhe_cao.py" },
      {
        name: "pipeline",
        typeTag: "list[6]",
        value: [
          "about()",
          "research_pillars()",
          "recent_news()",
          "world_model_lab()",
          "selected_publications()",
          "experience_and_systems()",
        ],
      },
    ],
  });
  sections.push({ id: "main", label: "main()", fnName: "main()", stepIndex: mainStep, lineNumber: mainDefLine });

  const aboutCallStep = recordStep({
    lineNumber: callAboutLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "about",
    sectionLabel: "about()",
    stdout: "Calling about() -> Profile...",
    env: [
      { name: "next_call", typeTag: "Callable", value: "about() -> Profile" },
      { name: "links_ready", typeTag: "int", value: profileLinks.filter((l) => l.active).length },
    ],
  });
  sections.push({ id: "about", label: "About", fnName: "about()", stepIndex: aboutCallStep, lineNumber: aboutDefLine });

  recordStep({
    lineNumber: aboutDefLine,
    depth: 1,
    stack: ["main()", "about()"],
    sectionId: "about",
    sectionLabel: "about()",
    stdout: "Entered @trace.section('01 · Identity')",
    env: [{ name: "me", typeTag: "Profile", value: baseProfileEnv }],
  });
  recordStep({
    lineNumber: aboutHeroLine,
    depth: 1,
    stack: ["main()", "about()"],
    sectionId: "about",
    sectionLabel: "about()",
    stdout: `Rendered identity card for ${profile.name} (${profile.affiliation})`,
    env: [
      { name: "me", typeTag: "Profile", value: baseProfileEnv },
      {
        name: "profiles",
        typeTag: "list",
        value: profileLinks.filter((l) => l.active).map((l) => l.label),
      },
    ],
  });
  recordStep({
    lineNumber: aboutMetricsLine,
    depth: 1,
    stack: ["main()", "about()"],
    sectionId: "about",
    sectionLabel: "about()",
    stdout: `Summary metrics: ${publications.length} works (${conferenceCount} conf, ${workshopOnly.length} wksp), 4 major venues.`,
    env: [
      {
        name: "metrics",
        typeTag: "dict",
        value: {
          selected_works: publications.length,
          conference_papers: conferenceCount,
          workshops: ["CVPR 2026 VGBE Oral", "AACL-IJCNLP 2026 ARRSI"],
          preprints: preprints.length,
          major_venues: ["ICML", "NeurIPS", "ICLR", "EMNLP"],
        },
      },
    ],
  });
  recordStep({
    lineNumber: aboutReturnLine,
    depth: 1,
    stack: ["main()", "about()"],
    sectionId: "about",
    sectionLabel: "about()",
    stdout: "Returned Profile(name='Zhe Cao', cohort=2027)",
    env: [{ name: "return", typeTag: "Profile", value: baseProfileEnv }],
  });

  const pillarsCallStep = recordStep({
    lineNumber: callPillarsLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    stdout: "Calling research_pillars(me)...",
    env: [
      { name: "me", typeTag: "Profile", value: baseProfileEnv },
      { name: "next_call", typeTag: "Callable", value: "research_pillars(me)" },
    ],
  });
  sections.push({
    id: "pillars",
    label: "Pillars & 3D",
    fnName: "research_pillars()",
    stepIndex: pillarsCallStep,
    lineNumber: pillarsDefLine,
  });

  recordStep({
    lineNumber: pillarsDefLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    stdout: "Entered @trace.section('02 · Pillars & 3D')",
    env: [{ name: "topic_counts", typeTag: "dict[str, int]", value: topicCounts }],
  });
  recordStep({
    lineNumber: pillarsHeadingLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    env: [{ name: "topic_counts", typeTag: "dict[str, int]", value: topicCounts }],
  });
  recordStep({
    lineNumber: pillarsGridLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    stdout: "Mounted 3 research directions: MLLMs, Agentic AI, World Models.",
    env: [
      { name: "pillars", typeTag: "list[3]", value: interests.map((i) => i.title) },
      { name: "topic_counts", typeTag: "dict[str, int]", value: topicCounts },
    ],
  });
  recordStep({
    lineNumber: naiwaWidgetLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    stdout: "Mounted NaiwaSticker /naiwa/idle.gif (19-frame idle loop, MIT).",
    env: [
      { name: "widget", typeTag: "WebGLScene", value: "NaiwaSticker (idle.gif)" },
      {
        name: "rig_spec",
        typeTag: "dict",
        value: {
          size_kb: 420,
          bones: 8,
          pbr_layers: 7,
          teardown: "zero-tear CAD explode",
        },
      },
    ],
  });

  const newsCallStep = recordStep({
    lineNumber: callNewsLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "news",
    sectionLabel: "recent_news()",
    stdout: "Calling recent_news()...",
    env: [
      { name: "next_call", typeTag: "Callable", value: "recent_news()" },
      { name: "total_logged", typeTag: "int", value: news.length },
    ],
  });
  sections.push({
    id: "news",
    label: "News",
    fnName: "recent_news()",
    stepIndex: newsCallStep,
    lineNumber: newsDefLine,
  });

  recordStep({
    lineNumber: newsDefLine,
    depth: 1,
    stack: ["main()", "recent_news()"],
    sectionId: "news",
    sectionLabel: "recent_news()",
    stdout: `Streaming all ${topNews.length} milestones...`,
    env: [{ name: "count", typeTag: "int", value: topNews.length }],
  });
  recordStep({
    lineNumber: newsHeadingLine,
    depth: 1,
    stack: ["main()", "recent_news()"],
    sectionId: "news",
    sectionLabel: "recent_news()",
    env: [{ name: "dates", typeTag: `list[${topNews.length}]`, value: topNews.map((n) => n.date) }],
  });
  newsLines.forEach((ln, idx) => {
    const item = topNews[idx];
    recordStep({
      lineNumber: ln,
      depth: 2,
      stack: ["main()", "recent_news()", `news[${idx}]`],
      sectionId: "news",
      sectionLabel: "recent_news()",
      stdout: `[${item.date}] ${plainNewsText(item.text)}`,
      env: [
        { name: "idx", typeTag: "int", value: idx },
        { name: "date", typeTag: "str", value: item.date },
        { name: "event", typeTag: "str", value: plainNewsText(item.text) },
      ],
    });
  });

  const labCallStep = recordStep({
    lineNumber: callLabLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "lab",
    sectionLabel: "world_model_lab()",
    stdout: "Calling world_model_lab(skin='naiwa', action='walk')...",
    env: [
      { name: "next_call", typeTag: "Callable", value: "world_model_lab()" },
      { name: "skins", typeTag: "list[4]", value: ["奶蛙", "咧嘴奶蛙", "奶龙", "Steve"] },
    ],
  });
  sections.push({
    id: "lab",
    label: "Sim Lab",
    fnName: "world_model_lab()",
    stepIndex: labCallStep,
    lineNumber: labDefLine,
  });

  recordStep({
    lineNumber: labDefLine,
    depth: 1,
    stack: ["main()", "world_model_lab()"],
    sectionId: "lab",
    sectionLabel: "world_model_lab()",
    stdout: "Entered @trace.section('04 · Interactive Simulator')",
    env: [
      { name: "skin", typeTag: "str", value: "naiwa (64×64 dual-layer)" },
      { name: "actions", typeTag: "list[4]", value: ["walk", "mine", "place", "jump"] },
    ],
  });
  recordStep({
    lineNumber: labHeadingLine,
    depth: 1,
    stack: ["main()", "world_model_lab()"],
    sectionId: "lab",
    sectionLabel: "world_model_lab()",
    env: [
      { name: "renderer", typeTag: "str", value: "Three.js WebGL + NearestFilter UV" },
      { name: "views", typeTag: "list[3]", value: ["solid", "exploded", "xray_zt"] },
    ],
  });
  recordStep({
    lineNumber: labWidgetLine,
    depth: 1,
    stack: ["main()", "world_model_lab()"],
    sectionId: "lab",
    sectionLabel: "world_model_lab()",
    stdout: "Running symbolic world_step.py rollout synced to 3D voxel stage.",
    env: [
      {
        name: "world_step",
        typeTag: "dict",
        value: {
          state_space: "(x, y, vy, phi, z_t)",
          gravity: "3.7 – 18.0 m/s²",
          skin_layers: "Inner + Hat/Jacket/Sleeves/Pants",
          cad_teardown: true,
        },
      },
    ],
  });

  const pubsCallStep = recordStep({
    lineNumber: callPubsLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "publications",
    sectionLabel: "selected_publications()",
    stdout: "Calling selected_publications() -> list[Paper]...",
    env: [
      { name: "next_call", typeTag: "Callable", value: "selected_publications()" },
      { name: "accepted", typeTag: "int", value: accepted.length },
      { name: "preprints", typeTag: "int", value: preprints.length },
    ],
  });
  sections.push({
    id: "publications",
    label: "Papers",
    fnName: "selected_publications()",
    stepIndex: pubsCallStep,
    lineNumber: pubsDefLine,
  });

  recordStep({
    lineNumber: pubsDefLine,
    depth: 1,
    stack: ["main()", "selected_publications()"],
    sectionId: "publications",
    sectionLabel: "selected_publications()",
    stdout: `Collecting ${publications.length} publications...`,
    env: [
      { name: "accepted_count", typeTag: "int", value: accepted.length },
      { name: "preprint_count", typeTag: "int", value: preprints.length },
      { name: "by_topic", typeTag: "dict[str, int]", value: topicCounts },
    ],
  });
  recordStep({
    lineNumber: pubsHeadingLine,
    depth: 1,
    stack: ["main()", "selected_publications()"],
    sectionId: "publications",
    sectionLabel: "selected_publications()",
    env: [{ name: "by_topic", typeTag: "dict[str, int]", value: topicCounts }],
  });
  recordStep({
    lineNumber: acceptedSubLine,
    depth: 1,
    stack: ["main()", "selected_publications()"],
    sectionId: "publications",
    sectionLabel: "selected_publications()",
    env: [
      { name: "group", typeTag: "str", value: "Accepted Conference Papers" },
      { name: "venues", typeTag: "list", value: accepted.map((p) => p.meta) },
    ],
  });

  pubLineEntries.forEach(({ lineNumber, pub }, idx) => {
    if (idx === accepted.length) {
      recordStep({
        lineNumber: preprintSubLine,
        depth: 1,
        stack: ["main()", "selected_publications()"],
        sectionId: "publications",
        sectionLabel: "selected_publications()",
        env: [
          { name: "group", typeTag: "str", value: "Preprints & Surveys" },
          { name: "count", typeTag: "int", value: preprints.length },
        ],
      });
    }
    const authorList = pub.authors.split(",").map((a) => a.trim()).filter(Boolean);
    const zheIdx = authorList.findIndex((a) => a.toLowerCase().includes("zhe cao"));
    const roleStr =
      zheIdx === 0
        ? authorList[0].includes("*")
          ? "Co-First Author*"
          : "First Author"
        : zheIdx === 1
          ? "2nd Author"
          : zheIdx >= 0
            ? `Author #${zheIdx + 1} / ${authorList.length}`
            : `${authorList.length} authors`;

    recordStep({
      lineNumber,
      depth: 2,
      stack: ["main()", "selected_publications()", `paper('${pub.shortTitle}')`],
      sectionId: "publications",
      sectionLabel: "selected_publications()",
      stdout: `papers[${idx}] = Paper('${pub.shortTitle}', venue='${pub.meta}')`,
      bibtex: pub.bibtex,
      env: [
        { name: "papers_len", typeTag: "int", value: idx + 1 },
        {
          name: "current_paper",
          typeTag: "Paper",
          value: {
            title: pub.shortTitle,
            venue: pub.meta,
            status: pub.status,
            topic: pub.topic,
            date: pub.date,
            role: roleStr,
          },
        },
        { name: "links", typeTag: "list", value: pub.links.map((l) => l.label) },
      ],
    });
  });

  const expCallStep = recordStep({
    lineNumber: callExpLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "experience",
    sectionLabel: "experience_and_systems()",
    stdout: "Calling experience_and_systems()...",
    env: [
      { name: "next_call", typeTag: "Callable", value: "experience_and_systems()" },
      { name: "tracks", typeTag: "list", value: experienceGroups.map((g) => g.title) },
    ],
  });
  sections.push({
    id: "experience",
    label: "Experience",
    fnName: "experience_and_systems()",
    stepIndex: expCallStep,
    lineNumber: expDefLine,
  });

  recordStep({
    lineNumber: expDefLine,
    depth: 1,
    stack: ["main()", "experience_and_systems()"],
    sectionId: "experience",
    sectionLabel: "experience_and_systems()",
    env: [{ name: "tracks", typeTag: "list", value: experienceGroups.map((g) => g.title) }],
  });
  recordStep({
    lineNumber: expHeadingLine,
    depth: 1,
    stack: ["main()", "experience_and_systems()"],
    sectionId: "experience",
    sectionLabel: "experience_and_systems()",
    env: [{ name: "current_role", typeTag: "str", value: "Research Assistant, FreedomAI, CUHK-Shenzhen" }],
  });
  expLineEntries.forEach(({ lineNumber, groupTitle, item }) => {
    recordStep({
      lineNumber,
      depth: 2,
      stack: ["main()", "experience_and_systems()", groupTitle],
      sectionId: "experience",
      sectionLabel: "experience_and_systems()",
      stdout: `[${item.date}] ${item.title}`,
      env: [
        {
          name: "role",
          typeTag: "dict",
          value: {
            track: groupTitle,
            period: item.date,
            title: item.title,
            focus: item.text,
          },
        },
      ],
    });
  });
  ossLineEntries.forEach(({ lineNumber, item }) => {
    recordStep({
      lineNumber,
      depth: 2,
      stack: ["main()", "experience_and_systems()", `pr('${item.project}')`],
      sectionId: "experience",
      sectionLabel: "experience_and_systems()",
      stdout: `Merged upstream PRs in ${item.project}: ${item.prs.map((p) => p.label).join(", ")}`,
      env: [
        {
          name: "upstream_pr",
          typeTag: "dict",
          value: {
            project: item.project,
            prs: item.prs.map((p) => p.label),
            fix: item.summary,
          },
        },
      ],
    });
  });

  recordStep({
    lineNumber: mainReturnLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "main",
    sectionLabel: "main()",
    stdout: "Process finished with exit code 0 — Portfolio ready.",
    env: [
      {
        name: "return",
        typeTag: "Portfolio",
        value: {
          name: profile.name,
          papers: publications.length,
          accepted: accepted.length,
          current_lab: "FreedomAI, CUHK-Shenzhen",
          exit_code: 0,
        },
      },
    ],
  });

  return {
    filename: "zhe_cao.py",
    lines,
    steps,
    sections,
  };
}

// ── Authentic CS336 edtrace stepping primitives ──

export function stepIntoForward(steps: TraceStep[], current: number): number {
  return Math.min(steps.length - 1, current + 1);
}

export function stepIntoBack(current: number): number {
  return Math.max(0, current - 1);
}

export function stepOverForward(steps: TraceStep[], current: number): number {
  if (current >= steps.length - 1) return current;
  const depth = steps[current].depth;
  for (let i = current + 1; i < steps.length; i += 1) {
    if (steps[i].depth <= depth) return i;
  }
  return steps.length - 1;
}

export function stepOverBack(steps: TraceStep[], current: number): number {
  if (current <= 0) return 0;
  const depth = steps[current].depth;
  for (let i = current - 1; i >= 0; i -= 1) {
    if (steps[i].depth <= depth) return i;
  }
  return 0;
}

export function stepOut(steps: TraceStep[], current: number): number {
  if (current >= steps.length - 1) return current;
  const depth = steps[current].depth;
  if (depth === 0) return stepOverForward(steps, current);
  for (let i = current + 1; i < steps.length; i += 1) {
    if (steps[i].depth < depth) return i;
  }
  return steps.length - 1;
}

export function findStepForLine(steps: TraceStep[], lineNumber: number): number | null {
  const exact = steps.find((s) => s.lineNumber === lineNumber);
  return exact ? exact.step : null;
}

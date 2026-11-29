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
};

export type TraceStep = {
  step: number;
  lineNumber: number;
  depth: number;
  stack: string[];
  sectionId: string;
  sectionLabel: string;
  env: TraceEnvEntry[];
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

function paperNote(pub: Publication): string {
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
    });
    return lineNumber;
  };

  const recordStep = (params: {
    lineNumber: number;
    depth: number;
    stack: string[];
    sectionId: string;
    sectionLabel: string;
    env: TraceEnvEntry[];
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

  // ── Header imports ──
  addLine('"""Executable academic homepage for Zhe Cao (Stanford CS336 edtrace style)."""');
  addLine("from edtrace import text, link, paper, widget, metric, pillar, news_item, role, pr");
  addLine("from portfolio import NaiwaAvatar, WorldModelLab");
  addLine("");

  // ── def main() overview ──
  const mainDefLine = addLine("def main():", {
    note: "Entry point — step through with ←/→ (into), ↖/↗ (over), ⤴ (out), or click any line number.",
    sectionId: "main",
  });
  const callAboutLine = addLine("    profile = about()", { sectionId: "about" });
  const callPillarsLine = addLine("    pillars = research_pillars(profile)", { sectionId: "pillars" });
  const callNewsLine = addLine("    recent_news(limit=4)", { sectionId: "news" });
  const callLabLine = addLine("    world_model_lab(skin='naiwa', action='walk')", { sectionId: "lab" });
  const callPubsLine = addLine("    pubs = selected_publications()", { sectionId: "publications" });
  const callExpLine = addLine("    experience_and_systems()", { sectionId: "experience" });
  const mainReturnLine = addLine("    return {'profile': profile, 'papers': len(pubs), 'status': 'open_to_collab'}", {
    sectionId: "main",
  });
  addLine("");

  // ── Section 1: def about() ──
  const aboutDefLine = addLine("def about():", {
    note: "Core identity, affiliation, bio, and external research profiles.",
    sectionId: "about",
  });
  const aboutHeroLine = addLine(
    `    text(${pyQuote(`# ${profile.name} — ${profile.affiliation} (${profile.role})`)})`,
    {
      sectionId: "about",
      note: "Toggle Raw [R] to inspect the raw Python trace calls behind every rendered card.",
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
    `    metric(works=${publications.length}, accepted=${accepted.length}, venues=5, oral="CVPR 2026 VGBE")`,
    {
      sectionId: "about",
      render: {
        kind: "metrics",
        items: [
          {
            value: String(publications.length),
            label: "Selected Works",
            detail: `${accepted.length} peer-reviewed · ${preprints.length} preprints`,
          },
          {
            value: "5",
            label: "Major Venues",
            detail: "ICML · NeurIPS · ICLR · EMNLP · CVPR",
          },
          {
            value: "Oral",
            label: "Oral Highlight",
            detail: "T2AV-Compass · CVPR 2026 VGBE",
          },
        ],
      },
    },
  );
  const aboutReturnLine = addLine(
    `    return {'name': ${pyQuote(profile.name)}, 'affiliation': ${pyQuote(profile.affiliation)}, 'grad': 2027}`,
    { sectionId: "about" },
  );
  addLine("");

  // ── Section 2: def research_pillars() ──
  const pillarsDefLine = addLine("def research_pillars(profile):", {
    note: "Three interconnected threads: omni-modal perception, reliable agents, and closed-loop world models.",
    sectionId: "pillars",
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
    "    widget(NaiwaAvatar, glb='/models/naifrog.glb', modes=['Duang', 'Explode', 'Wire'])",
    {
      sectionId: "pillars",
      note: "Interactive rigged 420KB Three.js GLB with 7-layer zero-tear CAD explode and native skeletal animations.",
      render: {
        kind: "widget-naiwa",
        caption: "Live Three.js GLB widget · drag to orbit · click Duang / Explode / Wire",
      },
    },
  );
  addLine("    return ['Multimodal LLMs', 'Agentic AI', 'World Models']", { sectionId: "pillars" });
  addLine("");

  // ── Section 3: def recent_news() ──
  const newsDefLine = addLine("def recent_news(limit=4):", {
    note: "Selected recent acceptances and research milestones.",
    sectionId: "news",
  });
  const newsHeadingLine = addLine('    text("## Recent Updates")', {
    sectionId: "news",
    render: {
      kind: "heading",
      level: 2,
      title: "Recent Updates",
      meta: "2026 Timeline",
    },
  });
  const topNews = news.slice(0, 6);
  const newsLines: number[] = [];
  topNews.forEach((item, idx) => {
    const ln = addLine(`    news_item(${pyQuote(item.date)}, ${pyQuote(item.text, 68)})`, {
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
  addLine("");

  // ── Section 4: def world_model_lab() ──
  const labDefLine = addLine("def world_model_lab(skin='naiwa', action='walk'):", {
    note: "Interactive 3D simulator coupling dual-layer 64×64 Minecraft skins with live symbolic world_step.py rollout.",
    sectionId: "lab",
  });
  const labHeadingLine = addLine('    text("## World Model & Code World Model Teardown")', {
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
      note: "Try switching skins, dragging Teardown Explode, or toggling X-Ray z_t right inside the trace stream!",
      render: {
        kind: "widget-world-lab",
        caption: "Interactive 3D simulator · drag to orbit · switch skins & actions",
      },
    },
  );
  addLine("");

  // ── Section 5: def selected_publications() ──
  const pubsDefLine = addLine("def selected_publications():", {
    note: "10 selected works — 6 peer-reviewed across ICML, NeurIPS, ICLR, EMNLP, CVPR + 4 preprints/surveys.",
    sectionId: "publications",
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

  const pubLineEntries: Array<{ lineNumber: number; pub: Publication }> = [];

  const acceptedSubLine = addLine(`    text("### Accepted Conference Papers (${accepted.length})")`, {
    sectionId: "publications",
    render: { kind: "heading", level: 3, title: `Accepted Conference Papers (${accepted.length})` },
  });
  accepted.forEach((pub) => {
    const flags = [
      `venue=${pyQuote(pub.meta, 38)}`,
      `topic=${pyQuote(pub.topic)}`,
      pub.featured ? "representative=True" : null,
    ]
      .filter(Boolean)
      .join(", ");
    const ln = addLine(`    paper(${pyQuote(pub.shortTitle, 32)}, ${flags})`, {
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
      `    paper(${pyQuote(pub.shortTitle, 32)}, venue=${pyQuote(pub.meta, 28)}, topic=${pyQuote(pub.topic)})`,
      {
        sectionId: "publications",
        note: paperNote(pub),
        render: { kind: "paper", publication: pub },
      },
    );
    pubLineEntries.push({ lineNumber: ln, pub });
  });
  addLine("    return papers", { sectionId: "publications" });
  addLine("");

  // ── Section 6: def experience_and_systems() ──
  const expDefLine = addLine("def experience_and_systems():", {
    note: "Education, research labs, industry internships, and merged upstream open-source PRs.",
    sectionId: "experience",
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
      const ln = addLine(
        `    role(${pyQuote(item.date)}, ${pyQuote(item.title, 48)})`,
        {
          sectionId: "experience",
          render: { kind: "experience", groupTitle: group.title, item },
        },
      );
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
    const ln = addLine(`    pr(${pyQuote(item.project)}, prs=${pyQuote(prIds)}, summary=${pyQuote(item.summary, 46)})`, {
      sectionId: "experience",
      render: { kind: "oss", item },
    });
    ossLineEntries.push({ lineNumber: ln, item });
  });
  addLine("");
  addLine('if __name__ == "__main__":');
  addLine("    main()");

  // ── Build Authentic Execution Trace Order (main -> into each section -> back to main) ──
  const baseProfileEnv: TraceEnvValue = {
    name: profile.name,
    affiliation: profile.affiliation,
    role: `${profile.role} (CS '27)`,
    focus: interests.map((i) => i.title),
  };

  // Step 0: Enter main()
  const mainStep = recordStep({
    lineNumber: mainDefLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "main",
    sectionLabel: "main()",
    env: [
      { name: "script", typeTag: "str", value: "zhe_cao.py" },
      { name: "mode", typeTag: "str", value: "edtrace · executable_portfolio" },
      {
        name: "sections",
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
      {
        name: "shortcuts",
        typeTag: "dict",
        value: {
          step_into: "← / → (h / l)",
          step_over: "↖ / ↗ (k / j)",
          step_out: "⤴ (u)",
          toggles: "R raw · A animate · E env · N notes",
        },
      },
    ],
  });
  sections.push({ id: "main", label: "main()", fnName: "main()", stepIndex: mainStep, lineNumber: mainDefLine });

  // Call about()
  const aboutCallStep = recordStep({
    lineNumber: callAboutLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "about",
    sectionLabel: "about()",
    env: [
      { name: "next_call", typeTag: "fn", value: "about()" },
      { name: "active_links", typeTag: "int", value: profileLinks.filter((l) => l.active).length },
    ],
  });
  sections.push({ id: "about", label: "About", fnName: "about()", stepIndex: aboutCallStep, lineNumber: aboutDefLine });

  recordStep({
    lineNumber: aboutDefLine,
    depth: 1,
    stack: ["main()", "about()"],
    sectionId: "about",
    sectionLabel: "about()",
    env: [{ name: "profile", typeTag: "Profile", value: baseProfileEnv }],
  });
  recordStep({
    lineNumber: aboutHeroLine,
    depth: 1,
    stack: ["main()", "about()"],
    sectionId: "about",
    sectionLabel: "about()",
    env: [
      { name: "profile", typeTag: "Profile", value: baseProfileEnv },
      {
        name: "links",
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
    env: [
      {
        name: "metrics",
        typeTag: "dict",
        value: {
          selected_works: publications.length,
          peer_reviewed: accepted.length,
          preprints: preprints.length,
          venues: ["ICML", "NeurIPS", "ICLR", "EMNLP", "CVPR Oral"],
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
    env: [{ name: "return_val", typeTag: "dict", value: baseProfileEnv }],
  });

  // Call research_pillars()
  const pillarsCallStep = recordStep({
    lineNumber: callPillarsLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    env: [
      { name: "profile", typeTag: "Profile", value: baseProfileEnv },
      { name: "next_call", typeTag: "fn", value: "research_pillars(profile)" },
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
    env: [{ name: "topic_counts", typeTag: "dict", value: topicCounts }],
  });
  recordStep({
    lineNumber: pillarsHeadingLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    env: [{ name: "topic_counts", typeTag: "dict", value: topicCounts }],
  });
  recordStep({
    lineNumber: pillarsGridLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    env: [
      { name: "pillars", typeTag: "list[3]", value: interests.map((i) => i.title) },
      { name: "topic_counts", typeTag: "dict", value: topicCounts },
    ],
  });
  recordStep({
    lineNumber: naiwaWidgetLine,
    depth: 1,
    stack: ["main()", "research_pillars()"],
    sectionId: "pillars",
    sectionLabel: "research_pillars()",
    env: [
      { name: "widget", typeTag: "ThreeJS", value: "NaiwaAvatar (naifrog.glb)" },
      {
        name: "glb_spec",
        typeTag: "dict",
        value: {
          size_kb: 420,
          rig_bones: 8,
          pbr_layers: 7,
          explode_mode: "zero-tear CAD",
        },
      },
    ],
  });

  // Call recent_news()
  const newsCallStep = recordStep({
    lineNumber: callNewsLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "news",
    sectionLabel: "recent_news()",
    env: [
      { name: "next_call", typeTag: "fn", value: "recent_news(limit=6)" },
      { name: "total_updates", typeTag: "int", value: news.length },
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
    env: [{ name: "latest", typeTag: "str", value: `${topNews[0]?.date ?? ""} · ${topNews[0]?.text.replace(/\*/g, "").slice(0, 64) ?? ""}` }],
  });
  recordStep({
    lineNumber: newsHeadingLine,
    depth: 1,
    stack: ["main()", "recent_news()"],
    sectionId: "news",
    sectionLabel: "recent_news()",
    env: [{ name: "items", typeTag: "list", value: topNews.map((n) => n.date) }],
  });
  newsLines.forEach((ln, idx) => {
    const item = topNews[idx];
    recordStep({
      lineNumber: ln,
      depth: 2,
      stack: ["main()", "recent_news()", `item[${idx}]`],
      sectionId: "news",
      sectionLabel: "recent_news()",
      env: [
        { name: "idx", typeTag: "int", value: idx },
        { name: "date", typeTag: "str", value: item.date },
        { name: "milestone", typeTag: "str", value: item.text.replace(/\*/g, "") },
      ],
    });
  });

  // Call world_model_lab()
  const labCallStep = recordStep({
    lineNumber: callLabLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "lab",
    sectionLabel: "world_model_lab()",
    env: [
      { name: "next_call", typeTag: "fn", value: "world_model_lab()" },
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
    env: [
      {
        name: "world_step",
        typeTag: "dict",
        value: {
          state_space: "(x, y, vy, phi, z_t)",
          gravity_range: "3.7 – 18.0 m/s²",
          skin_layers: "Inner + Hat/Jacket/Sleeves/Pants",
          cad_teardown: true,
        },
      },
    ],
  });

  // Call selected_publications()
  const pubsCallStep = recordStep({
    lineNumber: callPubsLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "publications",
    sectionLabel: "selected_publications()",
    env: [
      { name: "next_call", typeTag: "fn", value: "selected_publications()" },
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
    env: [
      { name: "accepted_count", typeTag: "int", value: accepted.length },
      { name: "preprint_count", typeTag: "int", value: preprints.length },
      { name: "by_topic", typeTag: "dict", value: topicCounts },
    ],
  });
  recordStep({
    lineNumber: pubsHeadingLine,
    depth: 1,
    stack: ["main()", "selected_publications()"],
    sectionId: "publications",
    sectionLabel: "selected_publications()",
    env: [{ name: "by_topic", typeTag: "dict", value: topicCounts }],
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
      bibtex: pub.bibtex,
      env: [
        { name: "paper", typeTag: "str", value: pub.shortTitle },
        {
          name: "metadata",
          typeTag: "dict",
          value: {
            venue: pub.meta,
            status: pub.status,
            topic: pub.topic,
            date: pub.date,
            role: roleStr,
            representative: pub.featured,
          },
        },
        { name: "artifacts", typeTag: "list", value: pub.links.map((l) => l.label) },
      ],
    });
  });

  // Call experience_and_systems()
  const expCallStep = recordStep({
    lineNumber: callExpLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "experience",
    sectionLabel: "experience_and_systems()",
    env: [
      { name: "next_call", typeTag: "fn", value: "experience_and_systems()" },
      { name: "groups", typeTag: "list", value: experienceGroups.map((g) => g.title) },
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
    env: [{ name: "groups", typeTag: "list", value: experienceGroups.map((g) => g.title) }],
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
      env: [
        {
          name: "upstream_pr",
          typeTag: "dict",
          value: {
            project: item.project,
            prs: item.prs.map((p) => p.label),
            summary: item.summary,
          },
        },
      ],
    });
  });

  // Final return in main()
  recordStep({
    lineNumber: mainReturnLine,
    depth: 0,
    stack: ["main()"],
    sectionId: "main",
    sectionLabel: "main()",
    env: [
      {
        name: "return_val",
        typeTag: "dict",
        value: {
          name: profile.name,
          papers: publications.length,
          accepted: accepted.length,
          current_lab: "FreedomAI, CUHK-Shenzhen",
          status: "open_to_collaboration",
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

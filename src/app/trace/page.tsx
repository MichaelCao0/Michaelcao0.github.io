import type { Metadata } from "next";

import "@/app/trace.css";
import { TraceViewer } from "@/components/trace-viewer";
import {
  experienceGroups,
  getPublications,
  interests,
  intro,
  news,
  preface,
  profile,
  profileLinks,
} from "@/data/site";
import { buildPortfolioTrace } from "@/lib/trace/build-portfolio-trace";

export const metadata: Metadata = {
  title: "zhe_cao.py · Executable Portfolio Trace (CS336 Style)",
  description:
    "Interactive Stanford CS336 edtrace-style executable portfolio for Zhe Cao — step through publications, 3D world model lab, and experience as live Python.",
};

export default function TracePage() {
  const publications = getPublications();
  const trace = buildPortfolioTrace({
    profile,
    preface,
    intro,
    profileLinks,
    interests,
    news,
    publications,
    experienceGroups,
  });

  return <TraceViewer trace={trace} />;
}

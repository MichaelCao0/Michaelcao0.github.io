import type { Metadata } from "next";

import { PortfolioTracePage } from "@/components/portfolio-trace-page";

export const metadata: Metadata = {
  title: "zhe_cao.py · Executable Portfolio Trace (CS336 Style)",
  description:
    "Interactive Stanford CS336 edtrace-style executable portfolio for Zhe Cao — step through publications, 3D world model lab, and experience as live Python.",
};

export default function TracePage() {
  return <PortfolioTracePage />;
}

import type { Publication } from "@/data/site";

export const NEWS_PREVIEW_COUNT = 3;

export const highlights: Record<string, { id: string; title: string; venue: string }> = {
  MLLMs: { id: "t2av-compass", title: "T2AV-Compass", venue: "ICML 2026 · Co-first author" },
  "Agentic AI": { id: "frontier-eng", title: "Frontier-Eng", venue: "NeurIPS 2026" },
  "World Models": { id: "3d-coding", title: "3D Coding", venue: "Survey" },
};

export function publicationStats(publications: Publication[]) {
  const accepted = publications.filter((paper) => paper.status === "accepted");
  const preprints = publications.filter((paper) => paper.status === "preprint");
  // The primary venue determines the count. A workshop presentation of
  // a conference paper (e.g. T2AV-Compass) is an additional distinction.
  const workshopOnly = accepted.filter((paper) => /workshop/i.test(paper.venues[0] ?? ""));
  const conferenceCount = accepted.length - workshopOnly.length;
  const metrics = [
    { value: String(publications.length), label: "Works", detail: "Selected research" },
    {
      value: String(accepted.length),
      label: "Accepted",
      detail: `${conferenceCount} conference · ${workshopOnly.length} workshop`,
    },
    { value: String(preprints.length), label: "Preprints & releases", detail: "Including surveys" },
  ];
  return { accepted, preprints, conferenceCount, workshopOnly, metrics };
}

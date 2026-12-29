"use client";

import {
  citationSource,
  formatSnapshotDate,
  formatSourceBreakdown,
  SCHOLAR_PROFILE_URL,
  useLiveCitations,
} from "@/lib/citations";

type StaticMetric = {
  value: string;
  label: string;
  detail: string;
};

export function LiveMetricStrip({ staticMetrics }: { staticMetrics: StaticMetric[] }) {
  const { snapshot, isLive } = useLiveCitations();
  const { citations, hIndex, i10Index } = snapshot.metrics;
  const delta = snapshot.period.citationDelta;
  const updated = formatSnapshotDate(snapshot);
  const sourceSummary = formatSourceBreakdown(snapshot);

  const indexParts = [
    hIndex !== null ? `h-index ${hIndex}` : null,
    i10Index !== null ? `i10 ${i10Index}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="metric-strip" aria-label="Research highlights">
      <a
        href={snapshot.source.profileUrl || SCHOLAR_PROFILE_URL}
        target="_blank"
        rel="noreferrer"
        className="metric-card metric-card-live"
        title={`${citationSource(snapshot)} (${sourceSummary} · ${updated}${isLive ? " · live" : ""})`}
      >
        <div className="metric-value-row">
          <strong className="metric-value">{citations}</strong>
          {delta && delta > 0 ? <span className="metric-delta">+{delta}</span> : null}
        </div>
        <span className="metric-label">
          Citations
          <span className={`metric-live-dot ${isLive ? "is-live" : ""}`} aria-hidden="true" />
        </span>
        <span className="metric-detail">{indexParts}</span>
        <span className="metric-detail">{citationSource(snapshot)} · <time dateTime={updated} className="whitespace-nowrap">Updated {updated}</time></span>
      </a>

      {staticMetrics.map((metric) => (
        <div key={metric.label} className="metric-card">
          <strong className="metric-value">{metric.value}</strong>
          <span className="metric-label">{metric.label}</span>
          <span className="metric-detail">{metric.detail}</span>
        </div>
      ))}
    </div>
  );
}

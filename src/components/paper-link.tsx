"use client";

import { useState } from "react";

export function PaperLink({ id, className }: { id: string; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <a
      className={className}
      href={`/?paper=${encodeURIComponent(id)}`}
      onClick={async (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !navigator.clipboard) return;
        event.preventDefault();
        const url = event.currentTarget.href;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          window.prompt("Copy this paper link", url);
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied ✓" : "Copy link"}</span>
    </a>
  );
}

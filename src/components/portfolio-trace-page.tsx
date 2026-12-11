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

export function PortfolioTracePage() {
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

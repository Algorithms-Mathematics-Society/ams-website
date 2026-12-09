import { createPageMetadata } from "@/lib/metadata";
import { ResultsBoard } from "@/components/sections/ascent/ResultsBoard";
import { ResultsIntro } from "@/components/sections/ascent/ResultsIntro";

export const metadata = createPageMetadata({
  title: "Ascent 2026 Round 2 results",
  description:
    "Final standings from Ascent 2026 Round 2, the team implementation round held on 6 December 2026. Lynx finished first at 164.05 ms. Individual results and finals selection are available through the certificate portal.",
  path: "/ascent/results",
  image: {
    url: "/ascent/og-results.png",
    width: 1200,
    height: 630,
    alt: "AMS Ascent '26 Round 2: team implementation results",
  },
});

export default function AscentResultsPage() {
  return (
    <div data-ascent-page>
      <ResultsIntro />
      <ResultsBoard />
    </div>
  );
}

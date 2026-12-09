import { createPageMetadata } from "@/lib/metadata";
import { AscentClosing } from "@/components/sections/ascent/AscentClosing";
import { AscentRegistration } from "@/components/sections/ascent/AscentRegistration";
import { AscentHero } from "@/components/sections/ascent/AscentHero";
import { AscentPillars } from "@/components/sections/ascent/AscentPillars";
import { AscentStandard } from "@/components/sections/ascent/AscentStandard";

export const metadata = createPageMetadata({
  title: "Ascent: the C++ performance competition",
  description:
    "Ascent 2026 Round 2 results are available. Find results, certificates, and details of the 20 December finals at IIT Bombay.",
  path: "/ascent",
});

export default function AscentPage() {
  return (
    <div data-ascent-page>
      <AscentHero />
      <AscentPillars />
      <AscentStandard />
      <AscentRegistration />
      <AscentClosing />
    </div>
  );
}

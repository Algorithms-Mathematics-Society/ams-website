import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/metadata";
import { QuickMathRound } from "@/components/sections/quick-math/QuickMathRound";
import { QUICK_MATH } from "@/content/quickMath";

/** Event page: kept out of search, the sitemap and llms.txt on purpose. */
export const metadata: Metadata = {
  ...createPageMetadata({ title: QUICK_MATH.title, description: QUICK_MATH.description, path: "/quick-math" }),
  robots: { index: false, follow: false },
};

export default function QuickMathPage() {
  return <QuickMathRound />;
}

import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/metadata";
import { QuickMathPresenter } from "@/components/sections/quick-math/QuickMathPresenter";
import { QUICK_MATH_BOARD } from "@/content/quickMath";

/** Host screen: kept out of search, the sitemap and llms.txt on purpose. */
export const metadata: Metadata = {
  ...createPageMetadata({ title: QUICK_MATH_BOARD.title, description: QUICK_MATH_BOARD.description, path: "/quick-math/board" }),
  robots: { index: false, follow: false },
};

export default function QuickMathBoardPage() {
  return <QuickMathPresenter />;
}

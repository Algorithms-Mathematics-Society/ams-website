import { EB_Garamond } from "next/font/google";

/** The rules deck's face, for the live round only. */
export const garamond = EB_Garamond({
  subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap", variable: "--font-garamond",
});

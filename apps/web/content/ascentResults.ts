/** Ascent 2026 Round 2 result, as measured. Facts only: see the fact sync map. */

export interface ResultTeam {
  rank: number;
  /** Team name, which is also the constellation it is drawn from. */
  team: string;
  /** Median of 100 timed repetitions of the team's best accepted revision. */
  milliseconds: number;
  /** Interquartile range of the same 100 repetitions, in milliseconds. */
  spread: number;
  members: readonly string[];
  /** Historical top-five team timing cohort; individual finals selection is separate. */
  qualified: boolean;
}

export const ASCENT_RESULTS = {
  eyebrow: "Ascent 2026 · Round 2",
  title: "Team implementation results",
  lede:
    "Ascent Round 2 was a team implementation round held on 6 December 2026. Twenty five teams split one C++ project four ways, and a team was ranked only once all four parts passed the shared integration suite on the team's own code.",
  congratulations:
    "Congratulations to every team that put a complete project together under the clock, and to the selected finalists meeting at IIT Bombay on 20 December 2026.",
  method:
    "Each team's best accepted revision was re-measured after the round over 100 repetitions on identical hardware, against the same input, with the same part substituted for nobody. The figure below each team is the median of those repetitions.",
  qualifiedNote:
    "These standings compare team timings. Check your individual rank and finals selection in the certificate portal using your registered email.",
  badges: { topFive: "Top-five team timing", individual: "Team timing result" },
  resultLink: { label: "View my result and certificates", href: "https://ascent.amshq.in/certificate" },
  teams: [
    {
      rank: 1,
      team: "Lynx",
      milliseconds: 164.05,
      spread: 1.86,
      members: ["Prerak Jain", "Ghruank Kothare", "Saurabh Kumar", "Nidhi Pal"],
      qualified: true,
    },
    {
      rank: 2,
      team: "Virgo",
      milliseconds: 173.9,
      spread: 1.85,
      members: ["Vishnupriya", "Deepit Gupta", "Abhay Upadhyay", "Harsh Kumar Sah"],
      qualified: true,
    },
    {
      rank: 3,
      team: "Draco",
      milliseconds: 179.64,
      spread: 0.93,
      members: ["Tanmay Gupta", "Praval Venkata Shiv Sai Jiddu", "Pratyush Kumar Sethy", "Rahul Kumar Sahoo"],
      qualified: true,
    },
    {
      rank: 4,
      team: "Perseus",
      milliseconds: 184.55,
      spread: 2.75,
      members: ["Samyak Jain", "Karyampudi Meghana Sai", "Soham Mukherjee", "Karyampudi Komal"],
      qualified: true,
    },
    {
      rank: 5,
      team: "Octans",
      milliseconds: 186.79,
      spread: 1.34,
      members: ["Akshit Chhabra", "Mayank Arya", "Heet Panchal", "Dhruv Punekar"],
      qualified: true,
    },
    {
      rank: 6,
      team: "Cancer",
      milliseconds: 199.19,
      spread: 3.51,
      members: ["Kaustav Bose Chowdhury", "Ankan Dey", "Prayas Dey", "Deeptam Bhar"],
      qualified: false,
    },
  ] as const satisfies readonly ResultTeam[],
} as const;

/**
 * The plate shown beside each team, named for the constellation the team is.
 *
 * Five are hand-coloured cards from Urania's Mirror (Sidney Hall, 1824) and
 * Octans, a southern constellation that set never covered, is Hadley's own
 * engraving of the instrument it is named for. All six are public domain;
 * they are credited anyway, because the page is a record.
 */
export interface Plate {
  src: string;
  width: number;
  height: number;
  alt: string;
}

export const PLATES: Record<string, Plate> = {
  Lynx: {
    src: "/ascent/constellations/lynx.webp",
    width: 320,
    height: 223,
    alt: "The constellation Lynx drawn as a lynx on a nineteenth century star card",
  },
  Virgo: {
    src: "/ascent/constellations/virgo.webp",
    width: 320,
    height: 225,
    alt: "The constellation Virgo drawn as a robed maiden on a nineteenth century star card",
  },
  Draco: {
    src: "/ascent/constellations/draco.webp",
    width: 320,
    height: 455,
    alt: "The constellation Draco drawn as a coiled dragon on a nineteenth century star card",
  },
  Perseus: {
    src: "/ascent/constellations/perseus.webp",
    width: 320,
    height: 224,
    alt: "The constellation Perseus drawn as an armed figure on a nineteenth century star card",
  },
  Octans: {
    src: "/ascent/constellations/octans.webp",
    width: 320,
    height: 250,
    alt: "An eighteenth century engraving of the octant, the instrument the constellation Octans is named for",
  },
  Cancer: {
    src: "/ascent/constellations/cancer.webp",
    width: 320,
    height: 457,
    alt: "The constellation Cancer drawn as a crab on a nineteenth century star card",
  },
};

export const PLATE_CREDIT =
  "Constellation cards from Urania's Mirror, Sidney Hall, 1824. Octant engraving by John Hadley. All public domain.";

/** Ascent 2026 Round 2 result, as measured. Facts only: see the fact sync map. */

export interface ResultTeam {
  rank: number;
  /** Team name, which is also the constellation it is drawn from. */
  team: string;
  /** Mean of 100 timed repetitions of the team's best accepted revision. */
  milliseconds: number;
  /** Interquartile range of the same 100 repetitions, in milliseconds. */
  spread: number;
  members: readonly string[];
  /** Through to the finale. The sixth team is listed but not selected. */
  qualified: boolean;
}

export const ASCENT_RESULTS = {
  eyebrow: "Ascent 2026 · Round 2",
  title: "Team implementation results",
  lede:
    "Ascent Round 2 was a team implementation round held on 6 December 2026. Twenty five teams split one C++ project four ways, and a team was ranked only once all four parts passed the shared integration suite on the team's own code.",
  congratulations:
    "Congratulations to every team that put a complete project together under the clock, and to the five teams going through to the codebase finale.",
  method:
    "Each team's best accepted revision was re-measured after the round over 100 repetitions on identical hardware, against the same input, with the same part substituted for nobody. The figure below each team is the median of those repetitions.",
  qualifiedNote: "Five teams qualify directly. Individual selections are announced separately.",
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
 * Where each team's stars sit, in a 0-100 box, with the lines that join them.
 *
 * Drawn rather than photographed: a star field is a handful of coordinates,
 * where an image of one is hundreds of kilobytes against a budget measured in
 * tens, and these scale to any card size without a second crop.
 */
export const CONSTELLATIONS: Record<string, { stars: readonly (readonly [number, number, number])[]; lines: readonly (readonly [number, number])[] }> = {
  Lynx: {
    stars: [[10, 72, 1.6], [28, 58, 1.2], [44, 64, 1.9], [62, 40, 1.3], [78, 46, 1.5], [92, 24, 2.1]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
  },
  Virgo: {
    stars: [[14, 30, 1.3], [34, 44, 1.7], [52, 34, 1.2], [58, 62, 2.2], [78, 54, 1.4], [88, 76, 1.2]],
    lines: [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5]],
  },
  Draco: {
    stars: [[8, 80, 1.4], [26, 66, 1.2], [40, 74, 1.5], [56, 58, 1.3], [68, 34, 1.8], [86, 26, 1.4], [94, 46, 1.2]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
  },
  Perseus: {
    stars: [[16, 24, 1.5], [32, 46, 2.0], [50, 36, 1.3], [48, 66, 1.4], [70, 58, 1.6], [86, 36, 1.2]],
    lines: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5]],
  },
  Octans: {
    stars: [[22, 34, 1.3], [46, 24, 1.5], [74, 40, 1.2], [56, 66, 1.8], [28, 70, 1.3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
  },
  Cancer: {
    stars: [[20, 36, 1.3], [44, 50, 1.9], [66, 38, 1.2], [60, 72, 1.4], [86, 66, 1.3]],
    lines: [[0, 1], [1, 2], [1, 3], [3, 4]],
  },
};

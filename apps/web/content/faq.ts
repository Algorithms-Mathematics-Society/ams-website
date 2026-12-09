import { OFFICIAL_PROFILES } from "@/content/site";

export const FAQ_PAGE = {
  eyebrow: "FAQ",
  title: "About the contests and working with AMS.",
  body: "Answers for participants, recruiters, and potential partners.",
} as const;

export interface FaqItem {
  question: string;
  answer: string;
  links?: ReadonlyArray<{ label: string; href: string }>;
}

/** Answers describe the organization, the recorded edition, and ways to take part. */
export const FAQ: FaqItem[] = [
  {
    question: "What is AMS?",
    links: [{ label: "Meet the AMS team", href: "/team" }],
    answer:
      "AMS stands for Algorithms & Mathematics Society. It is an Indian organization that runs Derive, a quantitative reasoning contest, and Ascent, a systems engineering contest. AMS also builds Access, a desktop platform for proctored assessments.",
  },
  {
    question: "Who founded AMS?",
    answer: "Tilak Jain founded AMS (Algorithms & Mathematics Society) and organizes its national competitions in quantitative reasoning and systems engineering. His engineering work includes C++, native desktop assessment software, and Python market-data research tools.",
    links: [{ label: "Tilak Jain: biography and engineering work", href: "/team/tilak-jain" }],
  },
  {
    question: "Where are the Ascent 2026 Round 2 results?",
    answer: "AMS publishes team timing standings for Ascent 2026 Round 2, held on 6 December 2026, on its results page. Participants can check their individual rank and finals selection in the certificate portal using their registered email.",
    links: [{ label: "Ascent Round 2 results and methodology", href: "/ascent/results" }],
  },
  {
    question: "Is this the AMS previously at amsociety.in?",
    answer:
      "Yes. AMS (Algorithms & Mathematics Society), previously at amsociety.in, now publishes its competitions, team, and partnership information at www.amshq.in. The Ascent registration platform is at ascent.amshq.in.",
    links: [{ label: "AMS on LinkedIn", href: OFFICIAL_PROFILES.linkedin }],
  },
  {
    question: "Is registration open for AMS Ascent 2026?",
    answer:
      "Registration for Ascent 2026 is closed, and Round 2 took place online on 6 December. Participants can view their individual results and certificates using their registered email at ascent.amshq.in/certificate. Finals attendance on 20 December at IIT Bombay is by invitation.",
    links: [{ label: "Results and certificates", href: "https://ascent.amshq.in/certificate" }, { label: "Finals and participation details", href: "/ascent" }],
  },
  {
    question: "What is AMS Derive?",
    links: [{ label: "Explore Derive", href: "/derive" }, { label: "See the finals", href: "/gallery" }],
    answer:
      "Derive is AMS's national contest in probability, markets, and mathematical reasoning. In 2026, 2,500+ participants entered, 150 advanced to Round 2, and 50 qualified for the finals. Thirty-three competed in person at IIT Bombay in July 2026.",
  },
  {
    question: "What is AMS Ascent?",
    links: [{ label: "Ascent results and finals", href: "/ascent" }],
    answer:
      "Ascent is AMS's systems engineering contest, covering C++, optimization, and performance engineering. It begins with an individual qualifier, followed by an online team implementation round and an in-person codebase finale. The 2026 finals take place on 20 December at IIT Bombay.",
  },
  {
    question: "What is AMS Access?",
    links: [{ label: "Hiring assessments", href: "/access#assessments" }],
    answer:
      "Access is AMS's desktop platform for proctored assessments. It combines timed problem solving with session checks and records that hiring teams can review alongside interviews. Contact AMS to discuss the assessment format, available features, and any benchmarking requirements.",
  },
  {
    question: "Who supported Derive '26?",
    links: [{ label: "Derive 2026 partners", href: "/derive#partners" }],
    answer:
      "Jane Street was the Apex Partner of Derive '26. QRT was the Convergence Partner of its finals at IIT Bombay. These partnerships relate to the 2026 edition of Derive.",
  },
  {
    question: "Who can compete in AMS contests?",
    links: [{ label: "Derive 2026 rules", href: "https://amsderive.in/rules" }, { label: "Ascent eligibility", href: "https://ascent.amshq.in/#faq" }],
    answer:
      "Eligibility depends on the contest and edition. Check the current registration page and rules before entering. The Derive and Ascent pages explain the formats and point to the relevant next steps.",
  },
  {
    question: "How can firms work with AMS?",
    links: [{ label: "Sponsorship opportunities", href: "/access#sponsor" }, { label: "Discuss a partnership", href: "/access#contact" }],
    answer:
      "The current partnership focus is sponsorship of Ascent, AMS's systems engineering competition. Firms can also discuss Derive sponsorship and ways to meet participants. For separate hiring assessments, AMS can discuss evaluation requirements through Access.",
  },
  {
    question: "Is AMS the same as the American Mathematical Society?",
    answer:
      "No. On amshq.in, AMS stands for Algorithms & Mathematics Society, an Indian contest and assessment organization. It is unrelated to the American Mathematical Society (ams.org), the American Meteorological Society, and other organizations that share the acronym.",
  },
];

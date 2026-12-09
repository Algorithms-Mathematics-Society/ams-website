export interface NavLink {
  label: string;
  href: string;
  /** Opens in a new tab (external platforms). */
  external?: boolean;
}

export const SITE = {
  name: "AMS",
  tagline:
    "National competitions in quantitative finance and systems programming. Partnerships that bring firms and competitors together.",
  description:
    "AMS (Algorithms & Mathematics Society) runs Derive and Ascent, competitions in quantitative finance and systems programming. Explore our contests, people, and sponsorship opportunities.",
  legalName: "Algorithms & Mathematics Society",
  url: "https://www.amshq.in",
  copyright: "© 2026 AMS (Algorithms & Mathematics Society) · amshq.in",
} as const;

/** Approved public profiles. LinkedIn verified via redirect; YouTube supplied by AMS. */
export const OFFICIAL_PROFILES = {
  linkedin: "https://www.linkedin.com/company/amshq/",
  youtube: "https://www.youtube.com/@amsalphaofficial",
} as const;

export const COMPETITION_NAV = {
  label: "Competitions",
  links: [
    { label: "Ascent", href: "/ascent" },
    { label: "Derive", href: "/derive" },
  ],
} as const;

export const NAV_LINKS: NavLink[] = [
  ...COMPETITION_NAV.links,
  { label: "Partnerships", href: "/access" },
  { label: "Gallery", href: "/gallery" },
  { label: "Team", href: "/team" },
  { label: "Blog", href: "/blog" },
];

export const DERIVE_OVERVIEW_LINK = {
  label: "Explore Derive",
  href: "/derive",
} as const satisfies NavLink;

/** Evergreen navigation action; registration availability belongs to each edition. */
export const HEADER_ACTION = {
  label: "Explore competitions",
  href: "/#competitions",
} as const satisfies NavLink;

/** Primary CTA. Links out to the contest platform, never into this repo. */
export const COMPETE_LINK: NavLink = {
  label: "View Ascent results",
  href: "https://ascent.amshq.in/certificate",
};

export const FOOTER_COLUMNS: Array<{ heading: string; links: NavLink[] }> = [
  {
    heading: "Compete",
    links: [
      { label: "Derive", href: "/derive" },
      { label: "Ascent", href: "/ascent" },
      { label: "AMS Monthly", href: "/monthly" },
      { label: "Competition updates", href: "/updates" },
    ],
  },
  {
    heading: "Partner with AMS",
    links: [
      { label: "Sponsor a competition", href: "/access#sponsor" },
      { label: "Discuss a partnership", href: "/access#contact" },
      { label: "Hiring assessments", href: "/access#assessments" },
    ],
  },
  {
    heading: "AMS",
    links: [
      { label: "Gallery", href: "/gallery" },
      { label: "Team", href: "/team" },
      { label: "Blog", href: "/blog" },
      { label: "Write for AMS", href: "/blog/contribute" },
      { label: "FAQ", href: "/faq" },
    ],
  },
];

/** Footer-only contact and utility links, separate from site navigation. */
export const FOOTER = {
  contactLabel: "Get in touch",
  contacts: [
    { label: "team@amshq.in", href: "mailto:team@amshq.in" },
    { label: "partners@amshq.in", href: "mailto:partners@amshq.in" },
  ],
  socialLabel: "AMS social profiles",
  socialLinks: [
    { label: "LinkedIn", href: OFFICIAL_PROFILES.linkedin },
    { label: "YouTube", href: OFFICIAL_PROFILES.youtube },
  ],
  backToTop: "Back to top",
} as const;

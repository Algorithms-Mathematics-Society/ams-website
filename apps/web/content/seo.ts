import { OFFICIAL_PROFILES, SITE } from "@/content/site";
import type { BreadcrumbItem } from "@/content/breadcrumbs";
import { TEAM, FOUNDER_PROFILE, type TeamMember } from "@/content/team";

const ORGANIZATION_ID = `${SITE.url}/#organization`;
const WEBSITE_ID = `${SITE.url}/#website`;

/** One organization identity, shared by the website, team, and publications. */
export const ORGANIZATION_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: SITE.legalName,
  alternateName: [SITE.name, "AMS (Algorithms & Mathematics Society)"],
  url: SITE.url,
  logo: `${SITE.url}/brand/logo.png`,
  description: SITE.description,
  foundingDate: "2026",
  founder: { "@type": "Person", "@id": `${SITE.url}/team#tilak-jain`, name: "Tilak Jain", url: `${SITE.url}/team/tilak-jain` },
  location: { "@type": "Country", name: "India" },
  sameAs: Object.values(OFFICIAL_PROFILES),
} as const;

export const WEBSITE_JSONLD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: SITE.name,
  alternateName: SITE.legalName,
  url: SITE.url,
  inLanguage: "en-IN",
  publisher: { "@id": ORGANIZATION_ID },
} as const;

/** One identity per member, reused by biographies, team pages, and articles. */
export function personJsonLd(member: TeamMember) {
  return {
    "@type": "Person",
    "@id": `${SITE.url}/team#${member.id}`,
    name: member.name,
    url: `${SITE.url}${member.pagePath ?? `/team#${member.id}`}`,
    jobTitle: member.role,
    memberOf: { "@id": ORGANIZATION_ID },
    ...(member.id === "tilak-jain" ? { sameAs: FOUNDER_PROFILE.profiles.map(profile => profile.href) }
      : member.profile ? { sameAs: [member.profile.href] } : {}),
    ...(member.image ? { image: `${SITE.url}${member.image.src}` } : {}),
    ...(member.bio ? { description: member.bio } : {}),
  };
}

export function breadcrumbJsonLd(items: readonly BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.path, SITE.url).toString(),
    })),
  };
}

/** Only the roles and identity links published in the visible team roster. */
export const TEAM_JSONLD = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": `${SITE.url}/team#webpage`,
  url: `${SITE.url}/team`,
  name: "The AMS team",
  isPartOf: { "@id": WEBSITE_ID },
  about: { "@id": ORGANIZATION_ID },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: TEAM.map((member, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: personJsonLd(member),
    })),
  },
} as const;


/** Keep the established person ID stable while giving the biography its own URL. */
export const FOUNDER_PROFILE_JSONLD = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "@id": `${SITE.url}/team/tilak-jain#webpage`,
  url: `${SITE.url}/team/tilak-jain`,
  name: FOUNDER_PROFILE.title,
  dateModified: FOUNDER_PROFILE.updatedDate,
  description: FOUNDER_PROFILE.description,
  isPartOf: { "@id": WEBSITE_ID },
  mainEntity: {
    ...personJsonLd(TEAM.find(member => member.id === "tilak-jain")!),
    description: FOUNDER_PROFILE.description,
    sameAs: FOUNDER_PROFILE.profiles.map(profile => profile.href),
    mainEntityOfPage: { "@id": `${SITE.url}/team/tilak-jain#webpage` },
  },
};

/** The answers are also rendered as visible text on /faq. */
export function faqPageJsonLd(
  faq: ReadonlyArray<{ question: string; answer: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${SITE.url}/faq#webpage`,
    url: `${SITE.url}/faq`,
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORGANIZATION_ID },
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function blogPostingJsonLd(post: {
  slug: string;
  title: string;
  description: string;
  pubDate: Date;
  updatedDate?: Date;
  author: string;
  cover: { full: string; alt: string };
}) {
  const member = TEAM.find((person) => person.name === post.author);
  const author = post.author === "AMS Team"
    ? { "@type": "Organization", "@id": ORGANIZATION_ID, name: SITE.legalName, url: SITE.url }
    : member ? personJsonLd(member) : { "@type": "Person", name: post.author };

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${SITE.url}/blog/${post.slug}#article`,
    headline: post.title,
    description: post.description,
    datePublished: post.pubDate.toISOString(),
    ...(post.updatedDate ? { dateModified: post.updatedDate.toISOString() } : {}),
    inLanguage: "en-IN",
    author,
    publisher: { "@id": ORGANIZATION_ID },
    image: `${SITE.url}${post.cover.full}`,
    url: `${SITE.url}/blog/${post.slug}`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE.url}/blog/${post.slug}`,
      isPartOf: { "@id": WEBSITE_ID },
    },
  };
}

/** Derive '26: the verified first edition. Rendered on /derive. */
export const DERIVE_EVENT_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Event",
  "@id": `${SITE.url}/derive#event-2026`,
  name: "AMS Derive 2026",
  description:
    "National quant contest: probability, markets, and mathematical reasoning. 2,500+ participants, 150 advanced to Round 2, 50 qualified for the finals, and 33 finalists competed in person at IIT Bombay in July 2026.",
  startDate: "2026-05-23",
  endDate: "2026-07-11",
  eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
  eventStatus: "https://schema.org/EventScheduled",
  location: {
    "@type": "Place",
    name: "IIT Bombay",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Mumbai",
      addressCountry: "IN",
    },
  },
  organizer: { "@id": ORGANIZATION_ID },
  url: `${SITE.url}/derive`,
} as const;

const MONTHLY_SERIES_ID = `${SITE.url}/monthly#series`;

/** AMS Monthly as a series; problems and solutions point back to it. */
export function monthlySeriesJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWorkSeries",
    "@id": MONTHLY_SERIES_ID,
    name: "AMS Monthly",
    description:
      "A free monthly problem from AMS (Algorithms & Mathematics Society), alternating quantitative reasoning and systems engineering.",
    url: `${SITE.url}/monthly`,
    inLanguage: "en-IN",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/** A released Monthly problem. Only ever called for released problems. */
export function monthlyProblemJsonLd(problem: { number: number; title: string; description: string; releaseAt: Date }) {
  const url = `${SITE.url}/monthly/${problem.number}`;
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    "@id": `${url}#problem`,
    name: problem.title,
    description: problem.description,
    learningResourceType: "Problem",
    datePublished: problem.releaseAt.toISOString(),
    inLanguage: "en-IN",
    url,
    isPartOf: { "@id": MONTHLY_SERIES_ID },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/** The solution article for a released problem, published at the next drop. */
export function monthlySolutionJsonLd(
  problem: { number: number; title: string },
  solution: { solutionAt: Date },
) {
  const url = `${SITE.url}/monthly/${problem.number}/solution`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: `Solution: ${problem.title}`,
    datePublished: solution.solutionAt.toISOString(),
    inLanguage: "en-IN",
    url,
    about: { "@id": `${SITE.url}/monthly/${problem.number}#problem` },
    author: { "@id": ORGANIZATION_ID },
    publisher: { "@id": ORGANIZATION_ID },
    isPartOf: { "@id": MONTHLY_SERIES_ID },
    mainEntityOfPage: { "@type": "WebPage", "@id": url, isPartOf: { "@id": WEBSITE_ID } },
  };
}

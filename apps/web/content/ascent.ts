/** Schedule reviewed 9 December 2026 against the official Ascent site and organizer-confirmed results. */
export const ASCENT_HERO = {
  eyebrow: "Ascent · 2026",
  title: "The C++ performance competition.",
  body: "Test your C++ knowledge, debug unfamiliar code, and work on implementations where performance matters.",
  statusLabel: "2026 edition",
  status: "Round 2 results are out",
  statusDetail: "Finals take place on 20 December 2026 at IIT Bombay. Check your individual result and finals selection on the competition site.",
  focusLabel: "At a glance",
  focusAreas: ["C++20", "Free entry", "Individual qualifier, online team round, on-site finals"],
  secondaryAction: { label: "See the rounds", href: "#ascent-format" },
} as const;

export const ASCENT_PILLARS_HEADING = "What you will work on";
export const ASCENT_PILLARS = [
  { title: "C++ and correctness", body: "Reason about object lifetimes, memory, and library behaviour. Identify bugs and understand what a program will do." },
  { title: "Implementation", body: "Round 2 teams split a C++ project into four parts and combined their work to pass a shared integration suite." },
  { title: "Profiling and tools", body: "The final-round outline covers live C++ work with build systems, profilers, and debuggers." },
] as const;
export const ASCENT_SYLLABUS = { label: "Read the official syllabus", href: "https://ascent.amshq.in/syllabus" } as const;

export const ASCENT_STANDARD = {
  title: "Three rounds",
  body: "The qualifier is individual. Competitors who advance move into team implementation, then a codebase finale.",
  note: "The rescheduled qualifier was held on 1 November 2026. The online team round took place on 6 December. Selected finalists meet at IIT Bombay on 20 December.",
  scoring: "Qualifier ranking considers correct answers and submission speed. Round 2 team standings compare the measured runtime of complete, correct projects. Individual results and finals selection are available separately in the participant portal.",
  linkLabel: "Check the official schedule",
  linkHref: "https://ascent.amshq.in/#timeline",
  rounds: [
    { number: "01", title: "Online qualifier", date: "1 November 2026 · Rescheduled round held", setting: "Individual · AMS Access", body: "The qualifier covers C++ proficiency, puzzles, and debugging. After disruption to the 24 October attempt, the rescheduled round was held on 1 November." },
    { number: "02", title: "Team implementation", date: "6 December 2026 · Complete", setting: "Teams · Online in AMS Access", body: "Teams implemented and optimized a four-part C++ project. View the published team standings or sign in for your individual result.", resultHref: "/ascent/results", resultLabel: "Results" },
    { number: "03", title: "Codebase finale", date: "20 December 2026", setting: "On site · IIT Bombay", body: "Work on a real codebase while preserving its required behaviour." },
  ],
} as const;

export const ASCENT_REGISTRATION = {
  title: "Participation details",
  facts: [
    { label: "Who the edition is for", detail: "Candidates in India and the Asia-Pacific region. The published eligibility policy limits places outside India to 100." },
    { label: "Entry routes", detail: "Listed campuses have a direct route to Round 1. Applicants from other institutions go through profile review. Review and waitlist decisions do not confirm a place." },
    { label: "Results and certificates", detail: "Registration is closed and both qualifying rounds are complete. Sign in with your registered email and an emailed code to see your Round 2 result and the certificates available to your account." },
    { label: "Finals attendance", detail: "Finals are by invitation on 20 December at IIT Bombay. Selected finalists and reserves should follow their emailed instructions and confirm availability with the competition team. A certificate alone does not confirm a finals place." },
  ],
  links: [
    { label: "Eligibility policy", href: "https://ascent.amshq.in/eligibility" },
    { label: "Round 2 team standings", href: "https://ascent.amshq.in/results/round-2" },
    { label: "Finals details", href: "https://ascent.amshq.in/#finals" },
  ],
} as const;

export const ASCENT_CTA = {
  title: "Your result and certificates",
  body: "Sign in with your registered email to see your individual Round 2 result, finals selection, and available certificates. For help with your record, contact the competition team.",
  buttonLabel: "View my result",
  buttonHref: "https://ascent.amshq.in/certificate",
  support: { label: "Email the competition team", href: "mailto:team@amshq.in" },
  monthly: { label: "Practise with AMS Monthly between editions", href: "/monthly" },
} as const;

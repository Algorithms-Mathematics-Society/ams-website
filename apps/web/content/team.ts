export interface TeamMember {
  id: string;
  name: string;
  role: string;
  affiliation?: string;
  bio?: string;
  profile?: { label: string; href: string };
  image?: { src: string; alt: string };
  pagePath?: string;
}

export const TEAM_PAGE = {
  eyebrow: "Team",
  title: "The people behind AMS.",
  rosterLabel: "AMS team members",
  body: "AMS brings people together through quantitative and systems competitions. Meet the people building the contests, assessment tools, partnerships, and community around that work.",
  cta: {
    title: "Interested in contributing?",
    body: "AMS works with problem setters, judges, operations volunteers, and platform contributors. Email us with your area of interest and a little about your experience.",
    buttonLabel: "Discuss contributing",
    buttonHref: "mailto:team@amshq.in?subject=Volunteering%20with%20AMS",
    emailLabel: "team@amshq.in",
    emailHref: "mailto:team@amshq.in",
  },
} as const;

export const TEAM: TeamMember[] = [
  {
    id: "tilak-jain",
    pagePath: "/team/tilak-jain",
    name: "Tilak Jain",
    role: "Founder",
    affiliation: "University of Mumbai",
    bio: "Tilak founded AMS and organizes its national contests in quantitative reasoning and systems engineering.",
    profile: {
      label: "Tilak on LinkedIn",
      href: "https://www.linkedin.com/in/tilak-jain/",
    },
  },
  {
    id: "kartik-agrawal",
    name: "Kartik Agrawal",
    role: "Head of Problem Design · AMS Derive 2026",
    affiliation: "IIT Kanpur",
    profile: {
      label: "Kartik on LinkedIn",
      href: "https://www.linkedin.com/in/kartik-agrawal-4b71192b7/",
    },
  },
  {
    id: "ayush-shukla",
    name: "Ayush Shukla",
    role: "Head of Community",
    affiliation: "University of Mumbai",
    profile: {
      label: "Ayush on LinkedIn",
      href: "https://www.linkedin.com/in/awyushshukla/",
    },
  },
  {
    id: "quasar-chunawala",
    name: "Quasar Chunawala",
    role: "Head of Problem Design · AMS Ascent 2026",
    affiliation: "CME Group",
    profile: {
      label: "Quasar on LinkedIn",
      href: "https://www.linkedin.com/in/quasar-chunawala/",
    },
  },
  {
    id: "sahil",
    name: "Sahil",
    role: "Head of Partnerships · AMS Derive 2026",
    affiliation: "IIT Kharagpur",
    profile: {
      label: "Sahil on LinkedIn",
      href: "https://www.linkedin.com/in/sahil-4a7830281/",
    },
  },
  {
    id: "shubhranil-paul",
    name: "Shubhranil Paul",
    role: "Software Engineering Intern · Winter 2026",
    affiliation: "University of Mumbai",
    profile: {
      label: "Shubhranil on LinkedIn",
      href: "https://www.linkedin.com/in/shubhranil-paul/",
    },
  },
  {
    id: "rasesh-shetty",
    name: "Rasesh Shetty",
    role: "Software Engineering Intern · Winter 2026",
    affiliation: "IIT (BHU) Varanasi",
    profile: {
      label: "Rasesh on LinkedIn",
      href: "https://www.linkedin.com/in/rasesh-shetty/",
    },
  },
];

/** Editorial purpose, grounded in the sales audience brief and published AMS introduction. */
export const TEAM_STORY = {
  workLabel: "What we work on",
  work: [
    { name: "Derive", detail: "Quantitative reasoning", href: "/derive" },
    { name: "Ascent", detail: "Systems engineering", href: "/ascent" },
    { name: "AMS Access", detail: "Coding assessments", href: "/access#assessments" },
  ],
  vision: {
    label: "Our vision",
    title: "Give ability a place to be seen.",
    paragraphs: [
      "We want people to have meaningful opportunities to test their ideas, show their work, and meet others who take the same problems seriously.",
      "For AMS, that starts with competitions in quantitative reasoning and systems engineering: shared problems, clear rules, and room for discussion beyond the score. A contest result is a starting point for understanding someone’s work, alongside their other experience and a conversation about how they think.",
    ],
  },
  founderId: "tilak-jain",
  founderContext: "In his introduction to AMS, Tilak describes the starting point: a good problem gives people something concrete to work on together. The competitions put that idea into practice through timed rounds, shared rules, and in-person finals.",
  founderEssay: { label: "Read why AMS runs competitions", href: "/blog/welcome-to-ams" },
  teamTitle: "Our team",
  teamBody: "Working across problem design, software development, partnerships, and community.",
} as const;

/** Sources: team roster, founder essay, personal-linkedin/post-archive.md (P3/P5),
 * the public Tilak2006/Order-Book and iicpc-proctor-lockdown repositories,
 * and Resume/resume-v2.tex with its Access and research interview-prep notes.
 * Sales framing: relevant work, inspectable evidence, a matching next step.
 * Book-guided work stays attributed. Research is described at project level,
 * without strategy details, benchmark claims, or private operational information. */
export const FOUNDER_PROFILE = {
  title: "Tilak Jain | AMS Founder & Systems Engineering",
  socialImage: {
    url: "/images/team/tilak-jain.png",
    width: 1200,
    height: 630,
    alt: "Tilak Jain, founder of AMS. Systems engineering, quantitative programming, and writing.",
  },
  updatedDate: "2026-12-07",
  updatedLabel: "Updated",
  description: "Tilak Jain founded AMS and works on C++, quantitative programming, and Linux systems projects. Explore his engineering work, competitions, and writing.",
  backLabel: "Meet the AMS team",
  profileLabel: "About Tilak Jain",
  role: "Founder · Algorithms & Mathematics Society",
  paragraphs: [
    "Tilak Jain is the founder of AMS (Algorithms & Mathematics Society). His engineering work spans C++, Rust desktop applications, and Python research tools, with an interest in turning mathematical ideas into working software.",
    "At AMS, he organizes national competitions in quantitative reasoning and systems engineering, bringing together competitors, problem setters, engineers, and industry partners. He is affiliated with the University of Mumbai.",
  ],
  engineeringTitle: "Selected engineering work",
  projects: [
    {
      name: "C++ order-book matching engine",
      body: "A C++20 engine for matching limit and market orders with price-time priority. Work on the project includes examining allocation costs, moving resting orders into a preallocated pool, and testing behaviour against a simpler reference book. The repository documents the design and benchmark setup.",
      link: { label: "Explore the code and design decisions", href: "https://github.com/Tilak2006/Order-Book" },
    },
    {
      name: "Access desktop assessment client",
      body: "As part of the AMS team, Tilak works on the Rust/Tauri native layer: Linux and macOS network controls, event recording, and recovery when a session is interrupted. His contributions include keeping disk writes off input hooks and tracking server acknowledgments so recorded events can be retried after a disruption.",
      link: { label: "Explore Access and its assessment workflow", href: "https://www.amsaccess.com/" },
    },
    {
      name: "Market-data recording and replay",
      body: "A Python/asyncio research project for recording NIFTY market data in SQLite and replaying it through paper-execution experiments. The work focuses on when information became available, how interrupted runs are handled, and whether recorded inputs reproduce the same decisions. One debugging task traced missing recent observations to how readers accessed SQLite’s write-ahead log.",
    },
    {
      name: "Linux application and network controls",
      body: "Built for the IICPC technical challenge using Go and eBPF. The project explores application allowlisting and network restrictions through Linux security hooks and DNS filtering, including the boundary between user-space policy and kernel enforcement.",
      link: { label: "Explore the implementation and setup", href: "https://github.com/Tilak2006/iicpc-proctor-lockdown" },
    },
  ],
  learningTitle: "Financial mathematics in C++",
  learningBody: "While working through John Armstrong’s C++ for Financial Mathematics, Tilak built a Monte Carlo option pricer, a matrix class, and a portfolio simulation with delta hedging. He has written about that learning process on LinkedIn, focusing on the step from understanding a mathematical model to implementing and testing it.",
  skillsTitle: "Technical focus",
  skillsBody: "C++ for matching logic and memory layout; Rust and Tauri for native desktop behaviour; Python, asyncio, and SQL for data recording and replay; Go, C, and eBPF for Linux controls. Across these projects, the recurring work is testing correctness, profiling bottlenecks, managing concurrent work, and making recovery paths explicit.",
  technicalContact: { label: "Connect with Tilak about engineering work", href: "https://www.linkedin.com/in/tilak-jain/" },
  workTitle: "What AMS makes possible",
  workBody: "AMS connects opportunities to compete with tools for running and reviewing technical assessments.",
  work: [
    { name: "Derive", detail: "For students interested in quantitative finance: problems in probability, markets, and mathematical reasoning, with opportunities to discuss the work with peers and partner firms.", href: "/derive" },
    { name: "Ascent", detail: "For systems programmers: C++ problems that ask whether an implementation is correct and how profiling, debugging, and optimization affect its performance.", href: "/ascent" },
    { name: "Access", detail: "For assessment teams: a workflow to prepare coding rounds, let candidates work in a desktop application, and review submission results.", href: "/access#assessments" },
  ],
  recordTitle: "From competition to in-person finals",
  recordBody: "AMS Derive 2026 concluded with 33 competitors at the in-person finals at IIT Bombay in July, from 50 who qualified. Jane Street was the edition’s Apex Partner, and Qube Research & Technologies (QRT) was the Convergence Partner for the finals. The event combined the contest with conversations among finalists and people from partner firms.",
  recordLink: { label: "Explore the Derive 2026 record", href: "/derive" },
  approachTitle: "The idea behind the work",
  approachBody: "In his introduction to AMS, Tilak describes competitions as a way to put skills into practice and give people concrete work to discuss. A result can start a technical conversation; understanding someone’s ability also calls for their projects, experience, and explanation of how they think.",
  contactTitle: "Work with AMS",
  contactBody: "For a competition partnership or a coding assessment, tell the AMS team which skills and audience matter to you and what you want to achieve. That gives the conversation a concrete starting point.",
  contact: { label: "Discuss a partnership or assessment", href: "/access#contact" },
  writingTitle: "Writing by Tilak",
  profilesTitle: "Elsewhere",
  profiles: [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/tilak-jain/" },
    { label: "GitHub", href: "https://github.com/Tilak2006" },
    { label: "Codeforces", href: "https://codeforces.com/profile/tee_01" },
  ],
} as const;

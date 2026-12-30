export type Project = {
  slug: string;
  name: string;
  /** Two or three words for the closed row. */
  kind: string;
  /** What it is for whoever uses it. */
  what: string;
  /** Who I am on it, not a list of tasks. */
  role: string;
  made: string[];
  href?: string;
  source?: string;
};

/** Each project's landing page lives at public/craft/<slug>.webp, 960 by 540. */
export const landing = (project: Project) => `/craft/${project.slug}.webp`;

export const PROJECTS: Project[] = [
  {
    slug: "redmond-life",
    name: "redmond life",
    kind: "commerce",
    what: "the home of real salt and re-lyte. i've been part of it for more than three years, through every step of its evolution.",
    role: "backend, frontend and user experience",
    made: ["shopify", "liquid", "hydrogen", "react"],
    href: "https://living.redmond.com",
  },
  {
    slug: "redmond-equine",
    name: "redmond equine",
    kind: "commerce",
    what: "minerals and supplements for horses.",
    role: "backend, frontend and user experience",
    made: ["hydrogen", "react"],
    href: "https://equine.redmond.com",
  },
  {
    slug: "redmond-hunt",
    name: "redmond hunt",
    kind: "commerce",
    what: "deer minerals, and the home of trophy rock.",
    role: "backend, frontend and user experience",
    made: ["hydrogen", "react"],
    href: "https://hunt.redmond.com",
  },
  {
    slug: "redmond-agriculture",
    name: "redmond agriculture",
    kind: "commerce",
    what: "natural minerals for livestock, soil and crops.",
    role: "backend, frontend and user experience",
    made: ["hydrogen", "react"],
    href: "https://agriculture.redmond.com",
  },
  {
    slug: "nebular",
    name: "nebular",
    kind: "commerce engine",
    what: "one storefront engine, many brands. swap the brand and the whole shop changes its design, copy and catalog. kerb, instantánea and flight sim run on it.",
    role: "system design, architecture, frontend and backend",
    made: ["next.js", "graphql", "woocommerce"],
  },
  {
    slug: "kerb",
    name: "kerb sim racing",
    kind: "commerce",
    what: "racing simulators, and a short test that finds the right one for you.",
    role: "system design and frontend, on nebular",
    made: ["next.js", "woocommerce"],
    href: "https://kerbsrs.com",
  },
  {
    slug: "instantanea",
    name: "instantánea",
    kind: "commerce",
    what: "instant, digital and film cameras, with the film to feed them.",
    role: "system design and frontend, on nebular",
    made: ["next.js", "woocommerce"],
    href: "https://instantanea.gt",
  },
  {
    slug: "flight-sim",
    name: "flight sim store",
    kind: "commerce",
    what: "flight simulators, from a first joystick to a full cabin.",
    role: "system design and frontend, on nebular",
    made: ["next.js", "woocommerce"],
    href: "https://flightsim-store.com",
  },
  {
    slug: "kurage",
    name: "kurage",
    kind: "studio",
    what: "a creative engineering studio. design and engineering, woven together.",
    role: "design and engineering",
    made: ["next.js", "motion"],
    href: "https://www.kurage.studio",
  },
  {
    slug: "yerin-art",
    name: "yerin.art",
    kind: "art",
    what: "a home for one artist's painting, printmaking, photography and poetry.",
    role: "everything, from design to deploy",
    made: ["next.js", "sanity", "motion"],
    href: "https://yerin.art",
  },
  {
    slug: "sentinell",
    name: "sentinell",
    kind: "security",
    what: "explains every ssh attack on your server. it groups attempts into incidents and links each claim to a log line.",
    role: "design and frontend",
    made: ["next.js", "typescript"],
    href: "https://sentinell.xyz",
    source: "https://github.com/jordidimass/sentinell",
  },
  {
    slug: "this-place",
    name: "this place",
    kind: "home",
    what: "a blog, a gallery, a terminal you can talk to, and a light drawn in type. an older version is still in here somewhere.",
    role: "everything",
    made: ["next.js", "webgl", "ai sdk", "supabase"],
    source: "https://github.com/jordidimass/jordidimass",
  },
];

export type Project = {
  slug: string;
  name: string;
  /** Two or three words for the closed row. */
  kind: string;
  /** What it is for whoever uses it. */
  what: string;
  /** What I did on it. */
  part: string;
  made: string[];
  href?: string;
  source?: string;
};

export type Chapter = { name: string; projects: Project[] };

/** Each project's landing page lives at public/craft/<slug>.webp, 960 by 540. */
export const landing = (project: Project) => `/craft/${project.slug}.webp`;

export const CHAPTERS: Chapter[] = [
  {
    name: "at redmond life",
    projects: [
      {
        slug: "redmond-life",
        name: "redmond life",
        kind: "store",
        what: "the main redmond store, home of real salt and re-lyte.",
        part: "navigation and mega menu, cart, product bundles, gift tiers and landing pages, with the redmond team",
        made: ["shopify", "liquid"],
        href: "https://living.redmond.com",
      },
      {
        slug: "redmond-equine",
        name: "redmond equine",
        kind: "store",
        what: "minerals and supplements for horses.",
        part: "pages and components, product bundles and the cart, with the redmond team",
        made: ["hydrogen", "react"],
        href: "https://equine.redmond.com",
      },
      {
        slug: "redmond-hunt",
        name: "redmond hunt",
        kind: "store",
        what: "deer minerals, and the home of trophy rock.",
        part: "product bundles, the cart and the home slider, with the redmond team",
        made: ["hydrogen", "react"],
        href: "https://hunt.redmond.com",
      },
      {
        slug: "redmond-agriculture",
        name: "redmond agriculture",
        kind: "store",
        what: "natural minerals for livestock, soil and crops.",
        part: "product bundles, the cart and discount codes, with the redmond team",
        made: ["hydrogen", "react"],
        href: "https://agriculture.redmond.com",
      },
    ],
  },
  {
    name: "at kurage",
    projects: [
      {
        slug: "kurage",
        name: "kurage",
        kind: "studio",
        what: "a creative engineering studio. design and engineering, woven together.",
        part: "the studio's site",
        made: ["next.js", "motion"],
        href: "https://www.kurage.studio",
      },
      {
        slug: "nebular",
        name: "nebular",
        kind: "commerce engine",
        what: "one storefront engine, many brands. swap the brand and the whole shop changes its design, copy and catalog. it runs the three shops below.",
        part: "most of the engine, with a small team",
        made: ["next.js", "graphql", "woocommerce"],
      },
      {
        slug: "kerb",
        name: "kerb sim racing",
        kind: "store",
        what: "racing simulators, and a short test that finds the right one for you.",
        part: "the storefront, on nebular",
        made: ["next.js", "woocommerce"],
        href: "https://kerbsrs.com",
      },
      {
        slug: "instantanea",
        name: "instantánea",
        kind: "store",
        what: "instant, digital and film cameras, with the film to feed them.",
        part: "the storefront, on nebular",
        made: ["next.js", "woocommerce"],
        href: "https://instantanea.gt",
      },
      {
        slug: "flight-sim",
        name: "flight sim store",
        kind: "store",
        what: "flight simulators, from a first joystick to a full cabin.",
        part: "the storefront, on nebular",
        made: ["next.js", "woocommerce"],
        href: "https://flightsim-store.com",
      },
    ],
  },
  {
    name: "independent",
    projects: [
      {
        slug: "kaikei",
        name: "kaikei",
        kind: "finance",
        what: "turns every company's budget into one group figure you can defend, and opens any number down to the cell it came from.",
        part: "the landing page",
        made: ["next.js", "typescript"],
        href: "https://kaikei.io",
        source: "https://github.com/jordidimass/kaikei",
      },
      {
        slug: "sentinell",
        name: "sentinell",
        kind: "security",
        what: "explains every ssh attack on your server. it groups attempts into incidents and links each claim to a log line.",
        part: "the website",
        made: ["next.js", "typescript"],
        href: "https://sentinell.xyz",
        source: "https://github.com/jordidimass/sentinell",
      },
      {
        slug: "climatifai",
        name: "climatifai",
        kind: "climate",
        what: "compares past, present and projected climate so farmers in latin america can decide what to plant, and when.",
        part: "built with a small team",
        made: ["next.js", "mapbox", "ai sdk"],
        href: "https://climatifai.com",
        source: "https://github.com/jordidimass/climatifai",
      },
      {
        slug: "aura-engine",
        name: "aura engine",
        kind: "content",
        what: "takes a competitor's post, finds the weak point in its argument, scores it, and drafts your reply.",
        part: "built with a small team",
        made: ["next.js", "convex", "exa"],
        href: "https://auraengine.xyz",
        source: "https://github.com/jordidimass/auraengine",
      },
      {
        slug: "tripon",
        name: "tripon",
        kind: "marketplace",
        what: "helps people find their first car with confidence.",
        part: "built as a pair",
        made: ["next.js", "typescript"],
        href: "https://tripon-one.vercel.app",
        source: "https://github.com/jordidimass/tripon",
      },
      {
        slug: "this-place",
        name: "this place",
        kind: "home",
        what: "a blog, a gallery, a terminal you can talk to, and a light drawn in type. an older version is still in here somewhere.",
        part: "all of it",
        made: ["next.js", "webgl", "ai sdk", "supabase"],
        source: "https://github.com/jordidimass/jordidimass",
      },
    ],
  },
];

export const PROJECTS: Project[] = CHAPTERS.flatMap((chapter) => chapter.projects);

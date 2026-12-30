import type { Shape } from "@/components/light/lightField";

export type Project = {
  slug: string;
  name: string;
  /** One or two sentences: what it does for whoever uses it. */
  what: string;
  /** What I did, or who I did it with. */
  part: string;
  made: string[];
  href: string;
  source?: string;
  /** The form the light takes for it. */
  shape: Shape;
};

export const PROJECTS: Project[] = [
  {
    slug: "kaikei",
    name: "kaikei",
    what: "turns every company's budget into one group figure you can defend, and opens any number down to the cell it came from.",
    part: "the landing page",
    made: ["next.js", "typescript"],
    href: "https://kaikei.io",
    source: "https://github.com/jordidimass/kaikei",
    shape: "cell",
  },
  {
    slug: "sentinell",
    name: "sentinell",
    what: "explains every ssh attack on your server. it groups attempts into incidents and links each claim to a log line.",
    part: "the website",
    made: ["next.js", "typescript"],
    href: "https://sentinell.xyz",
    source: "https://github.com/jordidimass/sentinell",
    shape: "watch",
  },
  {
    slug: "climatifai",
    name: "climatifai",
    what: "compares past, present and projected climate so farmers in latin america can decide what to plant, and when.",
    part: "built with a small team",
    made: ["next.js", "mapbox", "ai sdk"],
    href: "https://climatifai.com",
    source: "https://github.com/jordidimass/climatifai",
    shape: "planet",
  },
  {
    slug: "aura-engine",
    name: "aura engine",
    what: "takes a competitor's post, finds the weak point in its argument, scores it, and drafts your reply.",
    part: "built with a small team",
    made: ["next.js", "convex", "exa"],
    href: "https://auraengine.xyz",
    source: "https://github.com/jordidimass/auraengine",
    shape: "burst",
  },
  {
    slug: "tripon",
    name: "tripon",
    what: "helps people find their first car with confidence.",
    part: "built as a pair",
    made: ["next.js", "typescript"],
    href: "https://tripon-one.vercel.app",
    source: "https://github.com/jordidimass/tripon",
    shape: "wheel",
  },
  {
    slug: "this-place",
    name: "this place",
    what: "a blog, a gallery, a terminal you can talk to, and a light drawn in type. an older version is still in here somewhere.",
    part: "all of it",
    made: ["next.js", "webgl", "ai sdk", "supabase"],
    href: "https://github.com/jordidimass/jordidimass",
    shape: "star",
  },
];

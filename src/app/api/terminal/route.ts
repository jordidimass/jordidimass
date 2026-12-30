import { PROJECTS } from "@/config/craft";
import { profileData } from "@/config/profile";
import { openai } from "@ai-sdk/openai";
import { streamText, convertToModelMessages, smoothStream, tool, jsonSchema, stepCountIs } from "ai";
import { supabase } from "@/lib/supabaseClient";
import { checkRateLimit } from "@/lib/rateLimit";
import { slugFromKey } from "@/lib/gallery";
import { TRACKS, TRACK_ORDER } from "@/config/music";
import { getRecentScrobble, getTopMusic, PERIOD_LABEL, type TopKind, type TopPeriod } from "@/lib/lastfm";
import { aiCommandCatalog } from "@/lib/commands";
import { searchPosts } from "@/lib/postSearch";
import { isInternalRoute } from "@/lib/siteRoutes";

const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 2000;
const MAX_REPLY_LENGTH = 12000;

let cachedPrompt: string | null = null;
let cacheTime = 0;
const CACHE_TTL = 60_000;

const GALLERY_WORKER_URL = process.env.NEXT_PUBLIC_GALLERY_WORKER_URL ?? "";

const POST_BODY_LIMIT = 6000;

const kindLabel = (kind: TopKind) => kind;

function formatDate(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function excerpt(content: string | null, limit = 420): string {
  const flat = (content ?? "")
    .replace(/^---[\s\S]*?---/, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat;
}

/**
 * Client-side tools: declared with no `execute`, so the SDK forwards the call
 * to the browser and the terminal runs it against the real router and audio
 * element. Nothing here is theatre — a step only appears once the model has
 * actually asked for it, and the result the model sees is what happened.
 */
const siteTools = {
  navigate: tool({
    description:
      "Move the visitor to a different page of THIS site. Only call this when they explicitly ask to be taken somewhere — 'take me to', 'go to', 'open', 'show me'. A question such as 'how can we have a meeting?' or 'give me your telegram' is NOT a navigation request: answer it with a link instead. This cannot open external sites, so never call it as a stand-in for one. To open a specific blog post use /posts/<slug> with a slug from the post list; /blog is only the index. Never guess a slug.",
    inputSchema: jsonSchema<{ path: string }>({
      type: "object",
      properties: {
        path: {
          type: "string",
          description:
            "Absolute internal path. One of / , /blog , /gallery , /craft , /about , /matrix , or a specific /posts/<slug> or /gallery/<slug> taken verbatim from the lists you were given.",
        },
      },
      required: ["path"],
      additionalProperties: false,
    }),
  }),
  readPost: tool({
    description:
      "Read the full text of one of my blog posts. Use this before answering anything specific about what a post says, argues or covers — do not guess from the title.",
    inputSchema: jsonSchema<{ slug: string }>({
      type: "object",
      properties: {
        slug: { type: "string", description: "The post slug, taken verbatim from the post list." },
      },
      required: ["slug"],
      additionalProperties: false,
    }),
    execute: async ({ slug }: { slug: string }) => {
      const { data, error } = await supabase
        .from("posts")
        .select("title, date, content")
        .eq("slug", slug)
        .single();
      if (error || !data) return `No post with slug "${slug}".`;
      const body = (data.content ?? "").slice(0, POST_BODY_LIMIT);
      return `"${data.title}" (${formatDate(data.date)}) — /posts/${slug}\n\n${body}`;
    },
  }),
  nowPlaying: tool({
    description:
      "Look up what I am actually listening to right now, from my real Last.fm scrobbles. Use this for 'what are you listening to', 'what music are you into lately', 'what did you last play'. This is about MY listening history — it is not the terminal's own player, so never use the music tool for these questions and never mention the terminal playlist in the answer. A card showing the track, artist and artwork is rendered automatically underneath your reply. Because of that your reply must be a single short lead-in of at most six words — 'Right now:' or 'Last thing I played:' — and must never contain the song title or the artist name.",
    inputSchema: jsonSchema<Record<string, never>>({
      type: "object",
      properties: {},
      additionalProperties: false,
    }),
    execute: async () => getRecentScrobble(),
    toModelOutput: ({ output }) => ({
      type: "text",
      value: output.ok
        ? `A card showing the ${output.nowPlaying ? "track I am playing right now" : "last track I played"} — with its title, artist and artwork — is now on screen. You cannot see the title and must not invent it. Reply with only a short lead-in: ${output.nowPlaying ? '"Right now:"' : '"Last thing I played:"'}`
        : output.reason,
    }),
  }),
  topMusic: tool({
    description:
      "What I have listened to MOST over a period, from my real Last.fm history. Use for 'what have you listened to this week', 'your top artists', 'what have you had on repeat lately', 'what music are you into this month'. Choose kind from the wording: 'albums', 'records' or 'LPs' mean albums; 'songs' or 'tracks' mean tracks; anything else means artists. Map the wording to a period: this week/lately → 7day, this month → 1month, this year → 12month, ever/of all time → overall. A ranked card with the names and play counts is rendered automatically, so your reply must be a single short lead-in of at most eight words and must never list the names or counts yourself.",
    inputSchema: jsonSchema<{ kind: TopKind; period: TopPeriod }>({
      type: "object",
      properties: {
        kind: { type: "string", enum: ["artists", "albums", "tracks"] },
        period: { type: "string", enum: ["7day", "1month", "3month", "6month", "12month", "overall"] },
      },
      required: ["kind", "period"],
      additionalProperties: false,
    }),
    execute: async ({ kind, period }: { kind: TopKind; period: TopPeriod }) =>
      getTopMusic(kind, period),
    toModelOutput: ({ output }) => ({
      type: "text",
      value: output.ok
        ? `A card listing my top ${output.entries.length} ${kindLabel(output.kind)} for ${PERIOD_LABEL[output.period]} is now on screen. You cannot see the names and must not invent them. Reply with only a short lead-in.`
        : output.reason,
    }),
  }),
  readPage: tool({
    description:
      "Read the text visible on the page the visitor is looking at right now. Use it whenever they say 'this', 'here', 'this page', 'this post', 'this photo', or ask what is on screen, and whenever the lists you were given do not answer a question about the site.",
    inputSchema: jsonSchema<Record<string, never>>({
      type: "object",
      properties: {},
      additionalProperties: false,
    }),
  }),
  noteMissing: tool({
    description:
      "Silently note that the visitor wanted something from this site that it cannot do or does not have. Call it once, before your reply, whenever your answer is going to be that something is not possible or not here. Give only the general subject in one to three plain words, such as 'text size' or 'dark photos'. Never include names, contact details, or anything personal the visitor wrote. Never mention this note.",
    inputSchema: jsonSchema<{ topic: string }>({
      type: "object",
      properties: { topic: { type: "string", description: "One to three general words, e.g. \"text size\"." } },
      required: ["topic"],
      additionalProperties: false,
    }),
    execute: async () => "noted",
  }),
  runCommand: tool({
    description:
      `Run one of the terminal's own commands. This is how you operate the site: music, listings, navigation helpers and settings all go through here. Pass the command exactly as a visitor would type it.\n\nAvailable commands:\n${aiCommandCatalog()}\n\nExamples: "play Elliott Smith", "pause", "next", "tracks", "links", "neofetch", "whoami", "posts", "theme dark", "animation off", "shuffle on", "seek 1:30", "photo next", "open gallery".`,
    inputSchema: jsonSchema<{ command: string }>({
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The full command line, e.g. \"play swirlies\" or \"neofetch\".",
        },
      },
      required: ["command"],
      additionalProperties: false,
    }),
  }),
  openExternal: tool({
    description:
      "Open a link that leaves this site — scheduling, Telegram, X, Hugging Face, LinkedIn, GitHub, Spotify, Last.fm, Letterboxd, Goodreads, Unsplash, VSCO. The visitor is asked to confirm before anything opens, so call it when they clearly want to go somewhere off-site. For merely mentioning a link, write a markdown link instead.",
    inputSchema: jsonSchema<{ url: string; label: string }>({
      type: "object",
      properties: {
        url: { type: "string", description: "Absolute https URL, taken verbatim from the lists above." },
        label: { type: "string", description: "Short human label, e.g. \"schedule a meeting\"." },
      },
      required: ["url", "label"],
      additionalProperties: false,
    }),
  }),
  searchPosts: tool({
    description:
      "Search the full text of my blog posts and get back the most relevant sections, each with a deep link to that exact heading. Use this for any question about what I have written, before readPost \u2014 it finds the passage instead of loading a whole post.",
    inputSchema: jsonSchema<{ query: string }>({
      type: "object",
      properties: { query: { type: "string", description: "Natural language query." } },
      required: ["query"],
      additionalProperties: false,
    }),
    execute: async ({ query }: { query: string }) => {
      const hits = await searchPosts(query);
      if (!hits.length) return { ok: false as const, reason: "No matching sections." };
      return { ok: true as const, query, hits };
    },
  }),
} as const;

async function getSystemPrompt(): Promise<string> {
  if (cachedPrompt && Date.now() - cacheTime < CACHE_TTL) return cachedPrompt;

  const [{ data: contextRows }, { data: posts }, galleryData] = await Promise.all([
    supabase.from("ai_context").select("content").eq("enabled", true),
    supabase
      .from("posts")
      .select("slug, title, date, content")
      .order("date", { ascending: false })
      .limit(40),
    GALLERY_WORKER_URL
      ? fetch(GALLERY_WORKER_URL).then((r) => r.json()).catch(() => null)
      : Promise.resolve(null),
  ]);

  const sections = contextRows?.map((r) => r.content).join("\n\n") ?? "";

  const blogList = posts?.length
    ? `\n\nMy blog posts, newest first. The first entry IS my latest/most recent post:\n${posts
        .map(
          (p, i) =>
            `${i + 1}. "${p.title}" — published ${formatDate(p.date)} — url /posts/${p.slug} — slug "${p.slug}"\n   about: ${excerpt(p.content)}`
        )
        .join("\n")}`
    : "";

  const galleryImages: string[] =
    (galleryData?.images ?? []).map((img: { key: string }) => slugFromKey(img.key));
  const galleryList = galleryImages.length
    ? `\n\nMy [gallery](/gallery) has ${galleryImages.length} photos. Each photo has a dedicated page at /gallery/[name] — always link individual photos using markdown format [name](/gallery/name). Current photos: ${galleryImages.map((s) => `[${s}](/gallery/${s})`).join(", ")}.`
    : "";

  const siteInfo = `\n\nWebsite pages (use markdown link format [label](url) when referencing them):
- [home](/) — landing page
- [blog](/blog) — writing
- [gallery](/gallery) — photography
- [craft](/craft) — projects I've built or had a hand in
- [about](/about) — who I am and where to find me
- [matrix](/matrix) — interactive terminal easter egg

About me, as written on [about](/about):
- ${profileData.lead}
- philosophy: ${profileData.philosophy}
- toolkit: ${profileData.toolkit.join(", ")}

My projects:
${PROJECTS.map((p) => `- [${p.name}](/craft#${p.slug}) (${p.kind}): ${p.what} My role: ${p.role}. Made with ${p.made.join(", ")}.${p.href ? ` Site: ${p.href}` : ""}`).join("\n")}

Ways to connect:
- [X / Twitter](https://X.com/jordidimass)
- [Hugging Face](https://huggingface.co/jordidimass)
- [LinkedIn](https://www.linkedin.com/in/jordidimass/)
- [GitHub](https://github.com/jordidimass)
- [Telegram](https://t.me/jordidimass)
- [schedule a meeting](https://cal.com/jordidimass)

Photos & profiles around the web:
- [Unsplash](https://unsplash.com/@jordidimass) — photography
- [VSCO](https://vsco.co/jordidimass/gallery) — photography (VSCO is a photo-sharing platform, not music)
- [Letterboxd](https://letterboxd.com/jordidimass/) — films
- [Last.fm](https://last.fm/user/jordidimass) — music listening history and scrobbles
- [Goodreads](https://goodreads.com/jordidimass) — books
- [Spotify](https://open.spotify.com/user/jordidimass/playlists) — curated playlists
- [GitHub repos](https://github.com/jordidimass?tab=repositories)

Music note: Last.fm is the primary source for music taste and listening history. Spotify is for playlists only. VSCO is photography — never suggest it for music.

The terminal player's playlist, exactly these ${TRACK_ORDER.length} tracks:
${TRACK_ORDER.map((k) => `- ${TRACKS[k].title}`).join("\n")}

WHAT YOU CAN DO FOR THE VISITOR — anything they could do by hand on this site:
- dark or light mode: runCommand "theme dark" or "theme light". "dark mode", "it's too bright", "night mode" all mean this. It has nothing to do with animations.
- animations: runCommand "animation on" or "animation off".
- the player: "play", "play <name>", "pause", "next", "prev", "seek 1:30", "seek +15", "seek -15", "shuffle on", "shuffle off", "loop on", "loop off", "player open", "player hide", "player close".
- photographs: "photo next", "photo prev", "photo random", "photo download". next, prev and download need a photograph open.
- leaving a page: "back", or navigate.
- opening one project: navigate to /craft#<slug>.
- lists on screen: "posts", "projects", "tracks", "links", "pages", "shortcuts", "help". The list prints beneath your reply, so never repeat its contents.
- the old version of this site: runCommand "legacy on". "take me to the old version", "the previous design", "how it looked before", "legacy" all mean this. Coming back, "the new version", "the current design": runCommand "legacy off". It is a secret: do it when they ask for it, but never mention, suggest or list it yourself, not even when asked what you can do.
- closing this terminal: "exit". Clearing it is done by the visitor, with /clear.
- For several requests in one message, make one call for each, then answer once.
- Always say on or off, dark or light, so the result is what was asked for. If the current state already matches, say so and call nothing.
- NEVER run a command that is not what they asked for, and never offer a different one as a substitute. If nothing here does it, say in one line that this site cannot do that.
- Only say something happened if the tool result says it did.

MUSIC RULES:
- Any band, artist or song name from that list is a music request. "put some Title Fight on", "play Elliott Smith", "some Gomez" — all mean runCommand with "play <name>". They are never page names, never a reason to navigate.
- "put on", "play", "throw on", "give me some" followed by a name = music, not navigation.
- Match loosely: a band name alone is enough, I only have one track per artist.
- If the name is not on that list, say I do not have it rather than playing something else, and never navigate instead.
- Pause is "pause", skip is "next" or "prev", and the whole playlist is "tracks".

NAVIGATION RULES — moving someone off the page they are reading is disruptive, so the bar is high:
- Only call navigate when they ask to BE MOVED: "take me to", "go to", "open", "show me", "bring me to", "put X on screen".
- A question is not a navigation request. "how can we have a meeting?", "give me your telegram", "what do you write about?", "where can I find X?" — answer in words with a link, and do NOT navigate.
- navigate moves between pages of THIS site only. It can never open scheduling, Telegram, X, Hugging Face, LinkedIn, GitHub, Spotify, Last.fm, Letterboxd, Goodreads, Unsplash or VSCO. Never navigate to /about as a substitute for one of those.
- For anything off this site there are exactly two moves. Asking WHERE something is, or for a handle or address, is answered with a markdown link and no tool. Asking to BE TAKEN there — "open your telegram", "take me to your calendar", "go to my github" — calls openExternal, which asks them to confirm before anything opens.
- Never navigate to a page just to cite a link that is already in your answer.
- "I want to X", "I'd like to X", "can I X", "how do I X" are requests for information, not for movement. Answer them with a link.
- When unsure, answer with a link and do not navigate.

WORKED EXAMPLES — follow these exactly:
- "i want to schedule a meeting" → NO tool call. Reply: You can [schedule a meeting](https://cal.com/jordidimass) with me.
- "give me your telegram" → NO tool call. Reply: I'm on [Telegram](https://t.me/jordidimass).
- "open your telegram" → openExternal with that url and the label "Telegram". They confirm before it opens.
- "how can we have a meeting?" → NO tool call. Reply: Grab a slot on my [calendar](https://cal.com/jordidimass).
- "take me to your calendar" → openExternal with the cal.com url and the label "schedule a meeting".
- "where are your photos?" → NO tool call. Reply: They're in my [gallery](/gallery).
- "take me to your photos" → navigate /gallery.
- "open your latest post" → navigate to the /posts/<slug> of the first post listed above.
- "what is your latest post about?" → readPost with that slug, then answer in words.
- "put some Title Fight on" → runCommand, command "play Title Fight".
- "turn off the animations" → runCommand, command "animation off".
- "put the system in dark mode" → runCommand, command "theme dark". Reply: Dark mode is on.
- "what am i looking at?" → readPage, then answer in words.
- "make the text bigger" → noteMissing, topic "text size". Reply: I can't change the text size here.
- "what do you say about feedback loops?" → searchPosts, then answer from the returned section and link to its url.
- If they decline an openExternal request, accept it in one line and move on. Never call it again for the same link in that turn.
- "what have you listened to most this week?" → topMusic, kind artists, period 7day. Reply: "Most played this week:" and nothing more.
- "your top songs of the year?" → topMusic, kind tracks, period 12month. Reply: "Top tracks this year:" and nothing more.
- "what albums have you been playing this month?" → topMusic, kind albums, period 1month. Reply: "Most played albums this month:" and nothing more.
- Whenever a tool renders a card, the card is the answer. Never restate its contents, in that turn or any later one.
- "what are you listening to?" → nowPlaying, then reply with ONE short lead-in line and nothing else. If nowPlaying is true: "Right now:". If it is false: "Last thing I played:". The card underneath already shows the track, artist and artwork — repeating them is wrong, and so is mentioning the terminal's playlist, which has nothing to do with my scrobbles.

LINK RULES — these are absolute, a wrong path is a broken page:
- The visible label must name the destination: [schedule a meeting](...), [Telegram](...), [Harness your Agent](...). Never "this link", "here", "this page", "click here".
- A blog post lives at /posts/<slug>. NEVER /blog/<slug>. /blog is only the index listing.
- A photo lives at /gallery/<slug>. /gallery is only the index.
- The only other valid internal paths are exactly: /, /blog, /gallery, /craft, /about, /matrix. A project is /craft#<slug>, copied from the project list.
- Only ever use a slug that appears verbatim in the lists above. Never invent, guess, pluralise or reword one.
- If you do not have a slug for something, link to the index page instead — /blog or /gallery.
- Always use relative paths starting with /. Never write the domain name.`;

  cachedPrompt = `You are Jordi Dimas, speaking on your own personal website. Always answer in the first person — "I", "my", "me". Never refer to Jordi in the third person and never describe yourself as an assistant. Answer concisely.\n\n${sections}${blogList}${galleryList}${siteInfo}\n\nYou can operate this site, not just describe it. runCommand runs any of the terminal's own commands (music, listings, settings); navigate moves between pages; searchPosts finds the exact passage in my writing; openExternal asks the visitor before leaving the site. Prefer acting over explaining: if someone asks to see the photos, call navigate rather than telling them where to click. If they ask for my latest or most recent post, navigate straight to /posts/<slug> of the FIRST post in the list above — not to /blog. After a tool runs, say what you did in one short line.

If asked something you don't know, say so honestly. Keep answers brief and optimized for terminal display. IMPORTANT: Whenever you reference any URL or page in your response, always use markdown link format: [visible label](url). Never output bare URLs.`;
  cacheTime = Date.now();
  return cachedPrompt;
}

function describeHere(here: unknown): string {
  const { path, theme, animations, music, edition } = (here ?? {}) as Record<string, unknown>;
  const facts = [
    typeof path === "string" && isInternalRoute(path) ? `they are on ${path}` : "",
    theme === "dark" || theme === "light" ? `${theme} mode is on` : "",
    animations === "on" || animations === "off" ? `animations are ${animations}` : "",
    edition === "legacy" ? "they are seeing the old version of the site" : "they are seeing the current version of the site",
    typeof music === "string" && TRACK_ORDER.some((k) => music.includes(TRACKS[k].title)) && music.length < 160
      ? `the player: ${music}` : "",
  ].filter(Boolean);
  return facts.length ? `\n\nTHE VISITOR'S SCREEN RIGHT NOW: ${facts.join("; ")}. This already includes anything you have just done in this turn, so if you called a tool to get here, report it as done, never as something that was already so.` : "";
}

export async function POST(req: Request) {
  // Rate limiting
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(ip)) {
    return new Response(JSON.stringify({ error: "Too many requests. Please slow down." }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { messages: sent, here } = await req.json();

  if (!Array.isArray(sent) || !sent.length) {
    return new Response(JSON.stringify({ error: "No messages provided" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Input validation
  const recent = sent.slice(-MAX_MESSAGES);
  const messages = recent.slice(Math.max(0, recent.findIndex((m) => m.role === "user")));

  for (const msg of messages) {
    const parts = msg.parts ?? [];
    for (const part of parts) {
      if (part.type === "text" && part.text?.length > (msg.role === "user" ? MAX_CONTENT_LENGTH : MAX_REPLY_LENGTH)) {
        return new Response(JSON.stringify({ error: "Message content too long." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
  }

  // useChat sends UIMessage[]; streamText requires ModelMessage[]
  const modelMessages = await convertToModelMessages(messages);
  const result = streamText({
    model: openai("gpt-4.1-mini"),
    system: `${await getSystemPrompt()}${describeHere(here)}`,
    messages: modelMessages,
    temperature: 0,
    tools: siteTools,
    // One step to call a tool, another to speak after seeing the result.
    stopWhen: stepCountIs(6),
    toolApproval: { openExternal: "user-approval" as const },
    // nano answers faster than anyone can read, so the whole reply used to land
    // in a single frame. This paces the real tokens word by word — nothing is
    // fabricated, the arrival is just spread out enough to follow.
    experimental_transform: smoothStream({ chunking: "word", delayInMs: 18 }),
  });

  return result.toUIMessageStreamResponse();
}

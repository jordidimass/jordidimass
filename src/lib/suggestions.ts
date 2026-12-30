import { COMMANDS, completionsFor, lookup, type CommandContext } from "@/lib/commands";

const MOST = 40;

const needsMore = (input: string) => !input.includes(" ") && !!lookup(input)?.args?.some((a) => a.required);

function forPage(ctx: CommandContext, path: string): string[] {
  const photo = path.startsWith("/gallery/");
  return [
    ...(photo ? ["photo next", "photo download"] : []),
    ...(path.startsWith("/posts/") ? ["ask what is this post about?"] : []),
    ...(path === "/craft" ? [] : ["projects"]),
    "posts",
    "links",
    ...(photo ? [] : ["photo random"]),
    ...(ctx.music.playing() ? ["next", "pause"] : ["play"]),
    ctx.theme.current() === "dark" ? "theme light" : "theme dark",
  ];
}

function questionsFor(ctx: CommandContext, path: string): string[] {
  return [
    ...(path.startsWith("/posts/") ? ["what is this post about?"] : []),
    "what are you working on?",
    "what should i read first?",
    "what are you listening to?",
    `put it in ${ctx.theme.current() === "dark" ? "light" : "dark"} mode`,
  ];
}

export function suggest(raw: string, ctx: CommandContext, path: string, asking: boolean): string[] {
  const slash = asking && raw.startsWith("/");
  if (asking && !slash) return raw.trim() ? [] : questionsFor(ctx, path);
  const input = (slash ? raw.slice(1) : raw).trimStart().toLowerCase();
  const names = COMMANDS.filter((c) => !c.hidden && c.name.startsWith(input)).map((c) => c.name);
  const found = !input
    ? forPage(ctx, path)
    : input.includes(" ") || (names.length === 1 && names[0] === input)
      ? argumentsFor(input, ctx)
      : names.filter((name) => name !== input);
  const only = found.length === 1 && needsMore(found[0]) ? [`${found[0]} `] : found;
  return only.slice(0, MOST).map((s) => (slash ? `/${s}` : s));
}

function argumentsFor(input: string, ctx: CommandContext): string[] {
  const [name, ...rest] = input.split(" ");
  const cmd = lookup(name);
  if (!cmd || cmd.hidden) return [];
  const wanted = rest.join(" ");
  const all = [...new Set(completionsFor(`${name} `, ctx))];
  const starts = all.filter((v) => v.toLowerCase().startsWith(wanted));
  const holds = all.filter((v) => !starts.includes(v) && v.toLowerCase().includes(wanted));
  return [...starts, ...holds].filter((v) => v.toLowerCase() !== wanted).map((v) => `${name} ${v}`);
}

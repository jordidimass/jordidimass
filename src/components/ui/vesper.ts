// ─── Vesper palette ────────────────────────────────────────────────────────────
// Shared by every terminal surface (FloatingTerminal, AskSurface, MusicPlayer).
export const C = {
  bg: "var(--term-bg)",
  border: "var(--term-border)",
  text: "var(--term-text)",
  muted: "var(--term-muted)",
  accent: "var(--color-ember)",
  dim: "var(--term-dim)",
  link: "var(--term-link)",
} as const;

export const TEXT = "var(--term-size)";
export const GUTTER = "var(--term-gutter)";

export const CARD = {
  marginLeft: GUTTER,
  marginTop: 2,
  borderStyle: "solid",
  borderColor: C.border,
  borderWidth: "var(--term-card-line)",
  borderRadius: "var(--term-card-radius)",
  background: "var(--term-card)",
} as const;

export const PILL = {
  borderStyle: "solid",
  borderColor: C.border,
  borderWidth: "var(--term-pill-line)",
  borderRadius: "var(--term-pill-radius)",
} as const;

export const MONO =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

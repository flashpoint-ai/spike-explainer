// Every source plug-in returns the same shape: one number per day.
// Spike detection and the Flashpoint brief only ever see this shape,
// so adding a new source means writing one small fetcher.

export type SourceId = "github" | "hn" | "news" | "wikipedia";

export type Point = { date: string; value: number }; // date is YYYY-MM-DD (UTC)

export type Series = {
  source: SourceId;
  /** What was counted, for people. */
  label: string;
  /** Unit for one day's value, e.g. "new stars". */
  unit: string;
  points: Point[];
  /** Where to see it yourself. */
  link?: string;
  /** Anything the reader should know (caps, rate limits). */
  note?: string;
};

export type Watch = {
  /** What you're watching, in plain words. */
  topic: string;
  /** Who Flashpoint should ask. */
  audience: string;
  /** owner/repo, e.g. "vercel/next.js" */
  github?: string;
  /** Hacker News search words. */
  hn?: string;
  /** News search words (GDELT). Quote exact phrases. */
  news?: string;
  /** English Wikipedia article title, e.g. "PostgreSQL". */
  wikipedia?: string;
  /** Days of history to compare against. Default 21. */
  days?: number;
};

export type FetchOpts = { days: number; now?: Date; fetchImpl?: typeof fetch };

export const SOURCE_NAMES: Record<SourceId, string> = {
  github: "GitHub stars",
  hn: "Hacker News",
  news: "News coverage",
  wikipedia: "Wikipedia views",
};

/** YYYY-MM-DD for a Date, in UTC. */
export const day = (d: Date) => d.toISOString().slice(0, 10);

/** Every day from start to end (inclusive), filled with 0, so gaps are real zeros. */
export function emptyDays(days: number, now = new Date()): Map<string, number> {
  const m = new Map<string, number>();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  for (let i = days; i >= 1; i--) m.set(day(new Date(end.getTime() - i * 86_400_000)), 0);
  return m; // ends yesterday: today is never complete
}

export const toPoints = (m: Map<string, number>): Point[] => [...m.entries()].map(([date, value]) => ({ date, value }));

/** A User-Agent that names the app, as Wikimedia and GDELT ask. Override with SOURCE_USER_AGENT. */
export const userAgent = () =>
  process.env.SOURCE_USER_AGENT?.trim() || "spike-explainer/0.1 (+https://github.com/flashpoint-ai/mcp-examples)";

export async function getJson(url: string, opts: FetchOpts, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await (opts.fetchImpl ?? fetch)(url, { headers: { "user-agent": userAgent(), accept: "application/json", ...headers } });
  if (res.status === 429) throw new Error(`Rate limited by ${new URL(url).host}. Wait a bit and try again.`);
  if (!res.ok) throw new Error(`${new URL(url).host} answered HTTP ${res.status}.`);
  return res.json();
}

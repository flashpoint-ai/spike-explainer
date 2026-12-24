// Worldwide news articles per day that match the search words, from GDELT.
// Free, no key. GDELT asks for at most one call every 5 seconds.
// https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/
import { emptyDays, getJson, toPoints, type FetchOpts, type Series } from "./types";

export async function fetchNews(query: string, opts: FetchOpts): Promise<Series> {
  const days = emptyDays(opts.days, opts.now);
  const url =
    `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}` +
    `&mode=timelinevolraw&format=json&timespan=${opts.days + 1}d`;
  const body = (await getJson(url, opts)) as { timeline?: { data?: { date?: string; value?: number }[] }[] };
  // Dates look like 20261215T000000Z; finer steps are summed into days.
  for (const p of body.timeline?.[0]?.data ?? []) {
    const m = p.date?.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m || typeof p.value !== "number") continue;
    const d = `${m[1]}-${m[2]}-${m[3]}`;
    if (days.has(d)) days.set(d, days.get(d)! + p.value);
  }
  return {
    source: "news",
    label: `News articles about ${query}`,
    unit: "articles",
    points: toPoints(days),
    link: `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&timespan=3d`,
    note: "From GDELT, which monitors news worldwide.",
  };
}

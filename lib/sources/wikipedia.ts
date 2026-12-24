// Daily views of an English Wikipedia article (people, not bots). Free, no key.
// Wikimedia asks every client to send a User-Agent that names it.
import { emptyDays, getJson, toPoints, type FetchOpts, type Series } from "./types";

const compact = (d: string) => d.replaceAll("-", "");

export async function fetchWikipedia(article: string, opts: FetchOpts): Promise<Series> {
  const days = emptyDays(opts.days, opts.now);
  const keys = [...days.keys()];
  const title = encodeURIComponent(article.trim().replaceAll(" ", "_"));
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${title}/daily/${compact(keys[0])}/${compact(keys.at(-1)!)}`;
  const body = (await getJson(url, opts)) as { items?: { timestamp?: string; views?: number }[] };
  for (const it of body.items ?? []) {
    const m = it.timestamp?.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m || typeof it.views !== "number") continue;
    const d = `${m[1]}-${m[2]}-${m[3]}`;
    if (days.has(d)) days.set(d, it.views);
  }
  return {
    source: "wikipedia",
    label: `Views of the "${article}" Wikipedia article`,
    unit: "views",
    points: toPoints(days),
    link: `https://en.wikipedia.org/wiki/${title}`,
  };
}

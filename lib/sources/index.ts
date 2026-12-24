import { fetchGithub } from "./github";
import { fetchHn } from "./hn";
import { fetchNews } from "./news";
import { fetchWikipedia } from "./wikipedia";
import { sampleSeries } from "./sample";
import type { FetchOpts, Series, SourceId, Watch } from "./types";

export * from "./types";

const FETCHERS: Record<SourceId, (q: string, o: FetchOpts) => Promise<Series>> = {
  github: fetchGithub,
  hn: fetchHn,
  news: fetchNews,
  wikipedia: fetchWikipedia,
};

/** The sources this watch has filled in, in display order. */
export const sourcesOf = (w: Watch): SourceId[] => (["github", "hn", "news", "wikipedia"] as SourceId[]).filter((s) => w[s]?.trim());

/**
 * Daily numbers for every source on the watch.
 * live=false returns made-up sample numbers (no network). live=true calls the free APIs.
 * A source that fails is reported in `errors` and the rest still come back.
 */
export async function collectSeries(
  watch: Watch,
  opts: { live: boolean; now?: Date; fetchImpl?: typeof fetch },
): Promise<{ series: Series[]; errors: { source: SourceId; error: string }[] }> {
  const days = Math.max(8, Math.min(60, watch.days ?? 21));
  const ids = sourcesOf(watch);
  if (!opts.live) return { series: ids.map((s) => sampleSeries(s, watch, days, opts.now)), errors: [] };
  const settled = await Promise.allSettled(ids.map((s) => FETCHERS[s](watch[s]!.trim(), { days, now: opts.now, fetchImpl: opts.fetchImpl })));
  const series: Series[] = [];
  const errors: { source: SourceId; error: string }[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") series.push(r.value);
    else errors.push({ source: ids[i], error: r.reason instanceof Error ? r.reason.message : String(r.reason) });
  });
  return { series, errors };
}

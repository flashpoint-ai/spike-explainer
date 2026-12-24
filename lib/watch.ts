// One call that does the free part: fetch every source and check each for a spike.
import { collectSeries, sourcesOf, type Watch, type Series, type SourceId } from "./sources";
import { checkAll, type SpikeCheck } from "./spike";
import { isSample } from "@/data/watch";

export type WatchReport = {
  watch: Watch;
  live: boolean;
  checkedAt: string;
  series: Series[];
  checks: SpikeCheck[];
  spikes: SpikeCheck[];
  errors: { source: SourceId; error: string }[];
};

export async function checkWatch(watch: Watch, opts: { live?: boolean; threshold?: number; now?: Date; fetchImpl?: typeof fetch } = {}): Promise<WatchReport> {
  if (!watch.topic?.trim()) throw new Error("Name the topic first.");
  if (!sourcesOf(watch).length) throw new Error("Fill in at least one source: a GitHub repo, Hacker News words, news words or a Wikipedia article.");
  const live = opts.live || !isSample(watch); // a real topic never gets made-up numbers
  const { series, errors } = await collectSeries(watch, { live, now: opts.now, fetchImpl: opts.fetchImpl });
  const checks = checkAll(series, opts.threshold ?? Number(process.env.SPIKE_THRESHOLD ?? 3));
  return { watch, live, checkedAt: new Date().toISOString(), series, checks, spikes: checks.filter((c) => c.isSpike), errors };
}

/** Reads a watch from URL query params (for agents and curl). */
export function watchFromParams(p: URLSearchParams, fallback: Watch): Watch {
  const pick = (k: string) => p.get(k)?.trim() || undefined;
  if (!pick("topic")) return fallback;
  return {
    topic: pick("topic")!,
    audience: pick("audience") ?? fallback.audience,
    github: pick("github"),
    hn: pick("hn"),
    news: pick("news"),
    wikipedia: pick("wikipedia"),
    days: Number(pick("days") ?? 21),
  };
}

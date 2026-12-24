// Spike detection: is yesterday far above a normal day?
// Plain math, no AI, so the same numbers always give the same answer.
import { SOURCE_NAMES, type Series, type SourceId } from "./sources/types";

export type SpikeCheck = {
  source: SourceId;
  label: string;
  unit: string;
  date: string;
  /** Yesterday's number. */
  latest: number;
  /** A normal day: the median of the days before. */
  baseline: number;
  /** latest / baseline (baseline floored so tiny numbers don't explode). */
  ratio: number;
  isSpike: boolean;
};

/** Below these, a jump is noise (2 HN stories instead of 0 is not a spike). */
const FLOOR: Record<SourceId, { baseline: number; delta: number }> = {
  github: { baseline: 5, delta: 30 },
  hn: { baseline: 1, delta: 3 },
  news: { baseline: 2, delta: 5 },
  wikipedia: { baseline: 50, delta: 300 },
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function checkSpike(series: Series, threshold = 3): SpikeCheck | undefined {
  const pts = series.points;
  if (pts.length < 8) return undefined;
  const last = pts.at(-1)!;
  // Leave out the 2 days just before, so a spike that started the day before doesn't hide itself.
  const before = pts.slice(0, -3).map((p) => p.value);
  const baseline = median(before);
  const floor = FLOOR[series.source];
  const ratio = Math.round((last.value / Math.max(baseline, floor.baseline)) * 10) / 10;
  return {
    source: series.source,
    label: series.label,
    unit: series.unit,
    date: last.date,
    latest: last.value,
    baseline: Math.round(baseline * 10) / 10,
    ratio,
    isSpike: ratio >= threshold && last.value - baseline >= floor.delta,
  };
}

export function checkAll(series: Series[], threshold = 3): SpikeCheck[] {
  return series.map((s) => checkSpike(s, threshold)).filter((c): c is SpikeCheck => !!c);
}

/** One line per spike, for people and for the Flashpoint brief. */
export const describe = (c: SpikeCheck) =>
  `${SOURCE_NAMES[c.source]}: ${c.latest.toLocaleString("en-US")} ${c.unit} on ${c.date} vs a usual ${c.baseline.toLocaleString("en-US")} a day (${c.ratio}x)`;

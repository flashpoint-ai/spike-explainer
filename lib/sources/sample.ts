// Made-up daily numbers for demo mode, shaped like a real launch spike.
// Dates roll with the calendar so the demo always ends "yesterday".
import { emptyDays, SOURCE_NAMES, type Series, type SourceId, type Watch } from "./types";

// A small wobble so the baseline doesn't look fake-flat. Same every run.
const wobble = (i: number, amp: number) => Math.round(Math.sin(i * 1.7) * amp + Math.cos(i * 0.6) * amp * 0.5);

const SHAPES: Record<SourceId, { base: number; amp: number; tail: number[]; unit: string }> = {
  github: { base: 31, amp: 7, tail: [64, 212, 846], unit: "new stars" },
  hn: { base: 0, amp: 0.8, tail: [1, 4, 11], unit: "stories" },
  news: { base: 4, amp: 2, tail: [5, 7, 19], unit: "articles" },
  wikipedia: { base: 140, amp: 22, tail: [151, 166, 171], unit: "views" },
};

export function sampleSeries(source: SourceId, watch: Watch, days: number, now?: Date): Series {
  const m = emptyDays(days, now);
  const keys = [...m.keys()];
  const s = SHAPES[source];
  keys.forEach((k, i) => {
    const fromEnd = keys.length - 1 - i;
    const v = fromEnd < s.tail.length ? s.tail[s.tail.length - 1 - fromEnd] : s.base + wobble(i, s.amp);
    m.set(k, Math.max(0, v));
  });
  const what = { github: watch.github, hn: watch.hn, news: watch.news, wikipedia: watch.wikipedia }[source];
  return {
    source,
    label: `${SOURCE_NAMES[source]}: ${what}`,
    unit: s.unit,
    points: [...m.entries()].map(([date, value]) => ({ date, value })),
    note: "Sample data (made up).",
  };
}

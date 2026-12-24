// Checks spike detection, every source parser (with recorded API answers) and the
// Flashpoint flow in demo mode. No network, no spend.
//   npm test
process.env.FLASHPOINT_MODE = "mock";
process.env.MOCK_DELAY_MS = "0";

import { checkWatch } from "../lib/watch";
import { checkSpike } from "../lib/spike";
import { explainSpike, buildBrief } from "../lib/explain";
import { isSample, REAL_WATCHES, SAMPLE_WATCH } from "../data/watch";
import { runStep } from "../lib/explain";
import { checkPanelArgs } from "../lib/mock";
import type { Series } from "../lib/sources/types";

let failures = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failures++;
};

const NOW = new Date("2026-12-16T15:00:00Z"); // yesterday = 2026-12-15

// 1. Sample data: GitHub, HN and news spike; Wikipedia doesn't.
const r = await checkWatch(SAMPLE_WATCH, { live: false, now: NOW });
check(r.series.length === 4 && r.errors.length === 0, "sample data covers all 4 sources");
check(r.series.every((s) => s.points.at(-1)!.date === "2026-12-15" && s.points.length === 21), "series end yesterday and cover 21 days");
const spiked = r.spikes.map((s) => s.source).sort().join(",");
check(spiked === "github,hn,news", `github, hn and news spike; wikipedia doesn't (got ${spiked})`);

// 2. Detection rules.
const mk = (source: Series["source"], values: number[]): Series => ({
  source,
  label: "x",
  unit: "u",
  points: values.map((value, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, value })),
});
check(checkSpike(mk("hn", [0, 0, 0, 0, 0, 0, 0, 0, 0, 2]))?.isSpike === false, "2 HN stories after a run of zeros is noise, not a spike");
check(checkSpike(mk("hn", [0, 1, 0, 0, 1, 0, 0, 0, 1, 6]))?.isSpike === true, "6 HN stories after a quiet run is a spike");
check(checkSpike(mk("github", [30, 32, 28, 31, 29, 33, 30, 120, 300, 310]))?.isSpike === true, "a spike that started 2 days ago still counts");
check(checkSpike(mk("wikipedia", [900, 1000, 950, 980, 1010, 990, 970, 1000, 1020, 1500]))?.isSpike === false, "1.5x Wikipedia views is not a spike");
check(checkSpike(mk("github", [1, 2, 3]))?.isSpike === undefined, "too little history gives no verdict");

// 3. Source parsers, with answers shaped like the real APIs (checked Dec 16, 2026).
const ts = (d: string) => Math.floor(new Date(`${d}T12:00:00Z`).getTime() / 1000);
const recorded: Record<string, unknown> = {
  "hn.algolia.com": { hits: [{ created_at_i: ts("2026-12-15") }, { created_at_i: ts("2026-12-15") }, { created_at_i: ts("2026-12-10") }] },
  "wikimedia.org": { items: [{ timestamp: "2026121400", views: 1030 }, { timestamp: "2026121500", views: 1087 }] },
  "api.gdeltproject.org": { timeline: [{ series: "Article Count", data: [{ date: "20261215T000000Z", value: 7 }, { date: "20261215T120000Z", value: 5 }] }] },
};
let hnUrl: URL | undefined;
const fakeFetch = (async (input: string | URL) => {
  const url = new URL(String(input));
  if (url.host === "hn.algolia.com") hnUrl = url;
  if (url.host === "api.github.com") {
    if (url.pathname.endsWith("/stargazers")) {
      return Response.json([{ starred_at: "2026-11-01T00:00:00Z" }, { starred_at: "2026-12-15T09:00:00Z" }, { starred_at: "2026-12-15T10:00:00Z" }, { starred_at: "2026-12-14T10:00:00Z" }]);
    }
    return Response.json({ stargazers_count: 4 });
  }
  return Response.json(recorded[url.host] ?? {});
}) as typeof fetch;
process.env.GITHUB_TOKEN = "test";
const live = await checkWatch({ ...SAMPLE_WATCH, github: "a/b" }, { live: true, now: NOW, fetchImpl: fakeFetch });
const last = (s: string) => live.series.find((x) => x.source === s)?.points.at(-1)?.value;
check(live.errors.length === 0, `live parsers ran without errors ${live.errors.map((e) => e.error).join("; ")}`);
check(last("github") === 2, "GitHub: counts stars by the day they were given");
check(last("hn") === 2, "Hacker News: counts stories per day");
check(hnUrl?.searchParams.get("typoTolerance") === "false" && hnUrl.searchParams.get("restrictSearchableAttributes") === "title", "Hacker News: counts exact words in titles, not typos");
check(last("wikipedia") === 1087, "Wikipedia: reads daily views");
check(last("news") === 12, "GDELT: sums finer time steps into days");

// GitHub shows star dates only to a repo's admins and collaborators.
const onlyGithub = { topic: "x", audience: "y", github: "a/b", days: 21 };
const starsAnswer = (r: () => Response) => (async (u: string | URL) => (String(u).includes("/stargazers") ? r() : Response.json({ stargazers_count: 4 }))) as typeof fetch;
for (const [what, answer] of [["a refusal", () => new Response("", { status: 403 })], ["an empty list", () => Response.json([])]] as const) {
  const g = await checkWatch(onlyGithub, { live: true, now: NOW, fetchImpl: starsAnswer(answer) });
  check(!g.series.length && /can't see star dates/.test(g.errors[0]?.error ?? ""), `GitHub: ${what} is explained, not counted as zero stars`);
}
delete process.env.GITHUB_TOKEN;
const noToken = await checkWatch(onlyGithub, { live: true, now: NOW, fetchImpl: fakeFetch });
check(/add GITHUB_TOKEN/.test(noToken.errors[0]?.error ?? ""), "GitHub: without a token, says which key to add and where");

const failing = (async () => new Response("slow down", { status: 429 })) as unknown as typeof fetch;
const partial = await checkWatch({ ...SAMPLE_WATCH, github: undefined, news: undefined, wikipedia: undefined }, { live: true, now: NOW, fetchImpl: failing });
check(partial.errors.length === 1 && /Rate limited/.test(partial.errors[0].error), "a rate-limited source is reported, not thrown");

// 4. Flashpoint flow (demo mode).
const x = await explainSpike({ watch: SAMPLE_WATCH, spikes: r.spikes });
check(x.costUsdc === 0 && x.steps.every((s) => s.mode === "mock"), `explain: 4 steps, mock, no spend (${x.steps.map((s) => s.tool).join(", ")})`);
check(!!x.explanation && x.explanation.awareness > 0 && x.explanation.reasons.length > 0, "explanation has awareness and reasons");
check(x.explanation?.spikes.length === 3, "explanation carries the spike evidence");
check(/GitHub stars: 846 new stars/.test(buildBrief("design", { watch: SAMPLE_WATCH, spikes: r.spikes })), "the survey brief quotes the spike numbers");
check(/DRAFT/.test(buildBrief("design", { watch: SAMPLE_WATCH, spikes: r.spikes })), "design step stays a draft");
const real = buildBrief("real", { watch: SAMPLE_WATCH, spikes: r.spikes });
check(/QUOTE ONLY/.test(real) && /Do NOT confirm/.test(real), "real-people step is quote only");

let threw = false;
try {
  await explainSpike({ watch: SAMPLE_WATCH, spikes: [] });
} catch {
  threw = true;
}
check(threw, "nothing to explain without a spike (so nothing is spent)");

// Panel actions were renamed (create_and_run -> synth_create_and_run, Dec 2026).
let oldNameRejected = false;
try { checkPanelArgs({ action: "create_and_run", name: "x", num_respondents: 10, research_objective: "x" }); } catch { oldNameRejected = true; }
check(oldNameRejected, "panel rejects the old create_and_run action name");

// A real topic never gets made-up numbers or made-up answers.
const realWatch = { ...SAMPLE_WATCH, topic: "Something real", github: "a/b" };
check(isSample({ ...SAMPLE_WATCH, audience: "someone else" }) && !isSample(realWatch) && REAL_WATCHES.every((w) => !isSample(w.watch)), "only the made-up project counts as the sample");
check((await checkWatch(realWatch, { live: false, now: NOW, fetchImpl: fakeFetch })).live, "a real topic always uses live data");
for (const step of ["design", "synthetic", "results", "real"] as const) {
  const h = await runStep(step, { watch: realWatch, spikes: r.spikes, conversationId: "c", surveyId: "s" });
  check(!!h.handoff && h.costUsdc === 0 && !h.explanation, `${step}: survey prompt instead of made-up answers`);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);

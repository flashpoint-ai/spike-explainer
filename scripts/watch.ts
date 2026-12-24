// Check a topic for spikes from your terminal, and optionally ask Flashpoint why.
//   npm run watch                                   sample data, demo answers
//   npm run watch -- --topic "Bun" --hn "bun" --wikipedia "Bun (software)"
//   npm run watch -- --topic ... --explain          also explain a spike (paid when FLASHPOINT_MODE=live)
//   npm run watch -- --json                         print JSON only (for agents and scripts)
// Writes the full report to spike-report.json.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const args = process.argv.slice(2);
const flag = (k: string) => args.includes(`--${k}`);
const opt = (k: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : undefined;
};

const { checkWatch } = await import("../lib/watch");
const { describe } = await import("../lib/spike");
const { explainSpike } = await import("../lib/explain");
const { SAMPLE_WATCH } = await import("../data/watch");

const custom = opt("topic");
const watch = custom
  ? { topic: custom, audience: opt("audience") ?? SAMPLE_WATCH.audience, github: opt("github"), hn: opt("hn"), news: opt("news"), wikipedia: opt("wikipedia"), days: Number(opt("days") ?? 21) }
  : SAMPLE_WATCH;
const json = flag("json");
const log = (...a: unknown[]) => !json && console.log(...a);

const report = await checkWatch(watch, { threshold: opt("threshold") ? Number(opt("threshold")) : undefined });
log(`${watch.topic}\n${report.live ? "Live data from the free APIs" : "Sample data (made up). Add --topic for real numbers."}\n`);
for (const c of report.checks) log(`  ${c.isSpike ? "SPIKE" : "  ok "}  ${describe(c)}`);
for (const e of report.errors) log(`  error  ${e.source}: ${e.error}`);

let explained;
let surveyPrompt: string | undefined;
if (report.spikes.length && flag("explain")) {
  log(`\nAsking why...`);
  explained = await explainSpike({ watch, spikes: report.spikes });
  const x = explained.explanation;
  surveyPrompt = explained.steps.find((s) => s.handoff)?.handoff;
  if (surveyPrompt) log(`\nThese numbers are real, so demo answers would be misleading. Paste this into an agent with the Flashpoint MCP to ask real people:\n\n${surveyPrompt}`);
  if (x) {
    log(`\n${x.headline}`);
    log(`Noticed it: ${x.awareness}%. Lasting or fad: ${x.staying.verdict}.`);
    for (const r of x.reasons) log(`  ${String(r.pct).padStart(3)}%  ${r.reason}  "${r.quote}"`);
    log(`Next moves:\n${x.nextMoves.map((m) => `  - ${m}`).join("\n")}`);
    log(`Spent: ${explained.costUsdc.toFixed(2)} USDC (${explained.steps[0].mode === "mock" ? "demo mode" : "live"})`);
  }
} else if (report.spikes.length) {
  log(`\n${report.spikes.length} spike(s). Add --explain to ask real people why.`);
} else if (!report.checks.length) {
  log(`\nNo source answered, so there's nothing to check yet. Try again in a minute.`);
} else {
  log(`\nNo spikes. Nothing to explain, nothing spent.`);
}

const out = { ...report, explanation: explained?.explanation, surveyPrompt, costUsdc: explained?.costUsdc ?? 0 };
writeFileSync("spike-report.json", JSON.stringify(out, null, 2));
if (json) console.log(JSON.stringify(out, null, 2));
else log("\nSaved spike-report.json");

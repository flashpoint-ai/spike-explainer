// Canned answers shaped like Flashpoint's agent replies, used when
// FLASHPOINT_MODE=mock. No wallet, no network, no spend.
// Every number here is made up. The topic name is filled in from the brief.

type MockResult = { text: string; data?: Record<string, unknown>; conversationId?: string; surveyId?: string };

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fakeId = (prefix: string) => `${prefix}_demo_${Math.random().toString(36).slice(2, 10)}`;

/** "Driftwood, an open-source ..." -> "Driftwood" */
const nameFrom = (brief: string) => (brief.match(/(?:jumped suddenly|Topic): ([^,\n]+)/)?.[1] ?? "it").trim();

// Current panel actions (flashpoint.ai/llms.txt, Dec 2026). The old names
// create, run and create_and_run were renamed, so demo mode rejects them too.
export const PANEL_ACTIONS = ["synth_create", "synth_run", "synth_create_and_run", "recruit"];

export function checkPanelArgs(args: Record<string, unknown>) {
  const action = String(args.action ?? "");
  if (!PANEL_ACTIONS.includes(action)) {
    throw new Error(`panel: unknown action "${action}". Use one of ${PANEL_ACTIONS.join(", ")}.`);
  }
  if (action.startsWith("synth_create")) {
    for (const key of ["name", "num_respondents", "research_objective"]) {
      if (args[key] === undefined || args[key] === "") throw new Error(`panel ${action}: missing ${key}`);
    }
  }
}

export async function mockCallTool(name: string, args: Record<string, unknown>): Promise<MockResult> {
  if (name === "panel") checkPanelArgs(args);
  await delay(Number(process.env.MOCK_DELAY_MS ?? 700));
  const brief = String(args.brief ?? args.research_objective ?? "");

  if (name === "panel") {
    const size = Number(args.size ?? args.num_respondents ?? 150);
    return {
      text: `Synthetic panel created (panel_id: syn_demo_01): ${size} personas matching the audience, 46% at companies under 200 people. Fit score vs target population: 0.83.\nRan ${size} personas through survey ${String(args.survey_id ?? "srv_demo")}. ${size} completes, tagged source=synthetic. No real people were contacted.`,
    };
  }
  if (name !== "tool_survey") return { text: `(mock) ${name} called.` };

  const conversationId = (args.conversation_id as string) || fakeId("conv");
  const surveyId = (args.survey_id as string) || fakeId("srv");
  const topic = nameFrom(brief);
  if (brief.startsWith("Spike check")) {
    return {
      conversationId,
      surveyId,
      text: `Draft ready: "Why people are looking at ${topic}" (8 questions, about 2 minutes). Nothing has been sent.\n\n1. Screener: role, involvement in tool choices\n2. Seen or heard about ${topic} in the last few days?\n3. Where did you see it?\n4. What made you look? (open end)\n5. How do you feel about it? (open end)\n6. What will you do next?\n7. Will you still care in 3 months?\n8. Role and company size\n\nsurveycheck: passed. Publish readiness: ready (draft, not published).\nsurvey_id: ${surveyId}`,
    };
  }
  if (brief.startsWith("Analyze the spike survey")) return { conversationId, surveyId, text: results(topic, brief) };
  if (brief.startsWith("We want real people")) {
    return {
      conversationId,
      surveyId,
      text: `Quote for 150 real respondents matching the audience, same survey:\n\n- Panel: Prolific (good fit for working developers)\n- Feasibility: high. First results in about 4 hours, full sample within 1 day\n- Estimated cost: $480 (incentives plus panel fee)\n\nThis is a quote only. Nothing has been confirmed or charged.`,
    };
  }
  return { conversationId, surveyId, text: "(mock) Done." };
}

function results(topic: string, brief: string): string {
  const fromHn = /Hacker News:/.test(brief);
  const fromGithub = /GitHub stars:/.test(brief);
  const json = {
    source: "synthetic",
    n: 150,
    headline: `${topic} spiked because a benchmark post showed it syncing 4x faster than the tools people use today; 61% of those who looked came for that number.`,
    awareness: 29,
    channels: [
      ...(fromHn ? [{ label: "Hacker News", pct: 44 }] : []),
      ...(fromGithub ? [{ label: "GitHub trending", pct: 27 }] : []),
      { label: "A colleague or team chat", pct: 18 },
      { label: "Social media", pct: 11 },
    ],
    reasons: [
      { reason: "The speed benchmark", pct: 61, quote: "4x faster sync is the kind of number you have to check for yourself." },
      { reason: "Works offline without extra setup", pct: 34, quote: "We keep rebuilding offline mode by hand. If this does it for us, that's weeks saved." },
      { reason: "Curious, nothing specific", pct: 22, quote: "Everyone was talking about it, so I clicked." },
      { reason: "Doubt the benchmark", pct: 17, quote: "Benchmarks from the authors always look great. I want to see it on real data." },
    ],
    sentiment: { positive: 52, neutral: 33, negative: 15 },
    intent: [
      { label: "Will try it on a side project", pct: 31 },
      { label: "Will tell a colleague", pct: 24 },
      { label: "Will wait for a stable release", pct: 29 },
      { label: "Nothing", pct: 16 },
    ],
    segments: [
      { segment: "Developers at companies under 200 people", awareness: 41, note: "Most likely to try it this month. Offline sync is a real pain for them." },
      { segment: "Developers at companies over 1,000 people", awareness: 17, note: "Noticed it, but want security reviews and a company behind it first." },
      { segment: "Engineering managers", awareness: 12, note: "Mostly missed it. They hear about tools a few weeks later, from their team." },
    ],
    staying: {
      verdict: "lasting",
      why: "Interest is tied to a pain people have every week (offline sync), not just a launch-day headline. The doubters want proof, not a different tool.",
    },
    nextMoves: [
      "Publish the benchmark script so doubters can run it themselves. It's the top objection.",
      "Write a \"from your current setup in 10 minutes\" guide for small teams, the group most likely to try it now.",
      "Reach engineering managers in 2 to 3 weeks, when their teams start asking about it.",
    ],
    caveats: [
      "Demo answer with made-up numbers. Live mode asks real Flashpoint panels.",
      "Synthetic personas are an early read. Use the real-people step before acting on it.",
    ],
  };
  return `Why ${topic} spiked (150 synthetic respondents).\n\nAbout 29% of the audience noticed it. Most came for a speed benchmark, and most of the rest for offline support. Sentiment is positive but cautious: people want to verify the benchmark themselves.\n\n\`\`\`json\n${JSON.stringify(json, null, 2)}\n\`\`\``;
}

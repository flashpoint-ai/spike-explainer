// Asking real people why something spiked. Each step is one Flashpoint MCP call.
//
//   design    -> tool_survey drafts a short "why did you look?" survey. Draft only.
//   synthetic -> panel runs AI personas matching the audience through it. An early read.
//   results   -> tool_survey returns the explanation as JSON (see Explanation below)
//   real      -> tool_survey QUOTE to ask real people. Quote only. The call costs 0.50 USDC. Nobody is recruited.
//
// Live cost (public wallet prices): 0.50 + up to 0.60 + 0.50 = about 1.60 USDC per
// spike explained, plus 0.50 for the quote. Spike checks themselves are free.

import { getClient, getMode, type ToolResult } from "./flashpoint";
import { handoffPrompt } from "./handoff";
import { cleanReply } from "./reply";
import { describe, type SpikeCheck } from "./spike";
import type { Watch } from "./sources/types";
import { isSample } from "@/data/watch";

export type ExplainStep = "design" | "synthetic" | "results" | "real";
export const EXPLAIN_STEPS: ExplainStep[] = ["design", "synthetic", "results", "real"];

export type Explanation = {
  topic: string;
  audience: string;
  source: "synthetic" | "real";
  n: number;
  /** Why it spiked, in one sentence with a number. */
  headline: string;
  /** % of the audience who noticed it at all. */
  awareness: number;
  /** Where people who noticed it saw it. */
  channels: { label: string; pct: number }[];
  /** Why they looked, among people who noticed. */
  reasons: { reason: string; pct: number; quote: string }[];
  sentiment: { positive: number; neutral: number; negative: number };
  /** What they say they'll do next. */
  intent: { label: string; pct: number }[];
  /** Who it reached most, and who it missed. */
  segments: { segment: string; awareness: number; note: string }[];
  /** Will the interest last? */
  staying: { verdict: "lasting" | "fad" | "unclear"; why: string };
  /** What to do about it this week. */
  nextMoves: string[];
  caveats: string[];
  spikes: SpikeCheck[];
  survey_id?: string;
  updated_at: string;
};

export const EXPLANATION_SCHEMA_EXAMPLE = `{
  "source": "synthetic", "n": 150,
  "headline": "One sentence with a number.",
  "awareness": 34,
  "channels": [ { "label": "Hacker News", "pct": 41 } ],
  "reasons": [ { "reason": "...", "pct": 38, "quote": "..." } ],
  "sentiment": { "positive": 55, "neutral": 30, "negative": 15 },
  "intent": [ { "label": "Will try it in the next month", "pct": 27 } ],
  "segments": [ { "segment": "...", "awareness": 52, "note": "..." } ],
  "staying": { "verdict": "lasting", "why": "..." },
  "nextMoves": ["..."],
  "caveats": ["..."]
}`;

export type ExplainInput = {
  watch: Watch;
  spikes: SpikeCheck[];
  syntheticSize?: number;
  realSize?: number;
  conversationId?: string;
  surveyId?: string;
};

export type StepResult = ToolResult & {
  step: ExplainStep;
  tool: string;
  brief: string;
  mode: "mock" | "live";
  explanation?: Explanation;
  /** Set instead of made-up answers when the numbers are real and Flashpoint isn't connected. */
  handoff?: string;
};

const evidence = (spikes: SpikeCheck[]) => spikes.map((s) => `- ${describe(s)}`).join("\n");

export function buildBrief(step: ExplainStep, input: ExplainInput): string {
  const { watch, spikes } = input;
  const syn = Math.min(200, input.syntheticSize ?? 150);
  switch (step) {
    case "design":
      return [
        `Spike check. Interest in this jumped suddenly: ${watch.topic}`,
        `What the data shows:`,
        evidence(spikes),
        `Audience to ask: ${watch.audience}`,
        ``,
        `Design a short survey (at most 9 questions) to find out why. Keep it a DRAFT. Do not publish, recruit or send anything.`,
        `- Screen for the audience above.`,
        `- Have you seen or heard about ${watch.topic.split(",")[0]} in the last few days? (yes, not sure, no)`,
        `- If yes: where did you see it? (pick all: the sources above, social media, a colleague, a newsletter, a podcast, other)`,
        `- What made you look? (open end)`,
        `- How do you feel about it? (open end, coded positive, neutral or negative)`,
        `- What will you do next? (try it, tell a colleague, keep watching, nothing, other)`,
        `- Will you still care about this in 3 months? (5-point)`,
        `- End with role and company size so we can split results.`,
        `Run surveycheck and publish readiness. Reply with the question list and the survey_id.`,
      ].join("\n");
    case "synthetic":
      return [
        `Create a synthetic panel of ${syn} personas matching: ${watch.audience}.`,
        `Run them through survey ${input.surveyId ?? "(the draft from this conversation)"}. Tag responses as synthetic. Do not recruit real people.`,
      ].join("\n");
    case "results":
      return [
        `Analyze the spike survey so far (synthetic, plus real if any were fielded, reported separately).`,
        `Topic: ${watch.topic}`,
        `The spike:`,
        evidence(spikes),
        `Explain why interest jumped, in one sentence with a number. Give awareness %, where people saw it, the top reasons they looked (with a short quote each), sentiment, what they'll do next, which segments it reached and missed, and whether the interest looks lasting or a fad, with why.`,
        `List 2 to 4 things the team should do this week because of it.`,
        `Flag anything synthetic results can't tell us, and anything with too few responses to trust.`,
        "End with one ```json code block in exactly this shape (percentages 0 to 100):",
        EXPLANATION_SCHEMA_EXAMPLE,
      ].join("\n");
    case "real":
      return [
        `We want real people's answers before we act on this spike.`,
        `Audience: ${input.realSize ?? 150} real respondents matching: ${watch.audience}.`,
        `Get a price QUOTE ONLY to recruit them (Prolific or Dynata, whichever fits) for this same survey, with feasibility and field time. Speed matters: say how fast results could come back.`,
        `Do NOT confirm, check out or charge anything.`,
      ].join("\n");
  }
}

const TOOL_FOR: Record<ExplainStep, string> = { design: "tool_survey", synthetic: "panel", results: "tool_survey", real: "tool_survey" };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function extractExplanation(text: string, input: ExplainInput, surveyId?: string): Explanation | undefined {
  const raw = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].at(-1)?.[1];
  if (!raw) return undefined;
  try {
    const j = JSON.parse(raw) as Partial<Explanation>;
    if (typeof j.headline !== "string" || !isNum(j.awareness) || !Array.isArray(j.reasons)) return undefined;
    return {
      topic: input.watch.topic,
      audience: input.watch.audience,
      source: j.source === "real" ? "real" : "synthetic",
      n: isNum(j.n) ? j.n : 0,
      headline: j.headline,
      awareness: j.awareness,
      channels: (j.channels ?? []).filter((c) => c.label && isNum(c.pct)),
      reasons: j.reasons.filter((r) => r.reason && isNum(r.pct)),
      sentiment: j.sentiment ?? { positive: 0, neutral: 0, negative: 0 },
      intent: (j.intent ?? []).filter((i) => i.label && isNum(i.pct)),
      segments: j.segments ?? [],
      staying: j.staying ?? { verdict: "unclear", why: "" },
      nextMoves: j.nextMoves ?? [],
      caveats: j.caveats ?? [],
      spikes: input.spikes,
      survey_id: surveyId,
      updated_at: new Date().toISOString(),
    };
  } catch {
    return undefined;
  }
}

export const stripJson = (text: string) => text.replace(/```json[\s\S]*?```\s*$/, "").trim();

export async function runStep(step: ExplainStep, input: ExplainInput): Promise<StepResult> {
  if (!input.watch?.topic?.trim() || !input.watch.audience?.trim()) throw new Error("Describe the topic and who to ask first.");
  if (!input.spikes?.length) throw new Error("No spike to explain. Check for spikes first.");
  if (step !== "design" && !input.conversationId) throw new Error("Run the design step first.");

  if (!isSample(input.watch) && getMode() === "mock") {
    const prompt = buildBrief("design", input);
    return { text: "Survey prompt ready. Nothing was sent.", costUsdc: 0, step, tool: TOOL_FOR[step], brief: prompt, mode: "mock", handoff: handoffPrompt(prompt) };
  }

  const client = await getClient();
  const brief = buildBrief(step, input);
  const tool = TOOL_FOR[step];
  const args: Record<string, unknown> =
    tool === "panel"
      ? {
          action: "synth_create_and_run",
          name: `Spike: ${input.watch.topic.split(",")[0]}`,
          num_respondents: Math.min(200, input.syntheticSize ?? 150),
          research_objective: brief,
          survey_id: input.surveyId,
        }
      : { brief, ...(input.conversationId ? { conversation_id: input.conversationId } : {}), ...(input.surveyId ? { survey_id: input.surveyId } : {}) };

  const res = await client.callTool(tool, args);
  const text = cleanReply(res.text);
  const surveyId = (tool === "tool_survey" && res.surveyId) || input.surveyId;
  const explanation = step === "results" ? extractExplanation(text, input, surveyId) : undefined;
  return {
    ...res,
    text: explanation ? stripJson(text) : text,
    conversationId: tool === "tool_survey" ? (res.conversationId ?? input.conversationId) : input.conversationId,
    surveyId,
    step,
    tool,
    brief,
    mode: client.mode,
    explanation,
  };
}

/** Runs all four steps in order. Used by the terminal command and the agent API. */
export async function explainSpike(input: ExplainInput): Promise<{ steps: StepResult[]; explanation?: Explanation; costUsdc: number }> {
  const steps: StepResult[] = [];
  let state = { ...input };
  for (const step of EXPLAIN_STEPS) {
    const r = await runStep(step, state);
    steps.push(r);
    if (r.handoff) break;
    state = { ...state, conversationId: r.conversationId, surveyId: r.surveyId };
  }
  return {
    steps,
    explanation: steps.find((s) => s.explanation)?.explanation,
    costUsdc: Number(steps.reduce((a, s) => a + s.costUsdc, 0).toFixed(4)),
  };
}

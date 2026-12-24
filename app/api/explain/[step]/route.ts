import { NextResponse } from "next/server";
import { runStep, EXPLAIN_STEPS, type ExplainInput, type ExplainStep } from "@/lib/explain";

// Paid in live mode (about 1.60 USDC for a full explanation). Free in demo mode.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ step: string }> }) {
  const { step } = await ctx.params;
  if (!EXPLAIN_STEPS.includes(step as ExplainStep)) return NextResponse.json({ error: `Unknown step "${step}".` }, { status: 404 });
  try {
    return NextResponse.json(await runStep(step as ExplainStep, (await req.json()) as ExplainInput));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}

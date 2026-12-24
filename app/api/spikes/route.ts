import { NextResponse } from "next/server";
import { checkWatch, watchFromParams } from "@/lib/watch";
import { SAMPLE_WATCH } from "@/data/watch";
import type { Watch } from "@/lib/sources/types";

// Free: live numbers from the public data APIs, or made-up ones for the sample topic. No Flashpoint calls, no spend.
//   GET  /api/spikes?topic=...&github=owner/repo&hn=...&news=...&wikipedia=...
//   POST /api/spikes  { watch }
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(watch: Watch) {
  try {
    return NextResponse.json(await checkWatch(watch));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return handle(watchFromParams(p, SAMPLE_WATCH));
}

export async function POST(req: Request) {
  const body = (await req.json()) as { watch: Watch };
  return handle(body.watch);
}

// A made-up project for demo mode. "Driftwood" is not a real product.
// Any other topic uses live numbers from the free APIs.
import type { Watch } from "@/lib/sources/types";

export const SAMPLE_WATCH: Watch = {
  topic: "Driftwood, an open-source local-first database (made up for the demo)",
  audience: "US software developers who pick or influence database choices at work",
  github: "driftwood-db/driftwood",
  hn: "driftwood database",
  news: "\"driftwood database\"",
  wikipedia: "Driftwood (database)",
  days: 21,
};

/** True only for the made-up project above. Everything else is real, so it never gets made-up numbers. */
export const isSample = (w: Watch) => (["topic", "github", "hn", "news", "wikipedia"] as const).every((k) => (w[k] ?? "") === (SAMPLE_WATCH[k] ?? ""));

const DEVS = "US software developers who pick or influence the tools their team uses";

/** Real topics to try. Live numbers, free, no key. */
export const REAL_WATCHES: { label: string; watch: Watch }[] = [
  { label: "Rattle", watch: { topic: "Rattle, Anthropic's programming language", audience: DEVS, hn: "rattle", news: "\"anthropic rattle\"", days: 21 } },
  { label: "SQLite", watch: { topic: "SQLite, the embedded database", audience: DEVS, github: "sqlite/sqlite", hn: "sqlite", wikipedia: "SQLite", days: 21 } },
  { label: "PostgreSQL", watch: { topic: "PostgreSQL, the open-source database", audience: DEVS, github: "postgres/postgres", hn: "postgres", wikipedia: "PostgreSQL", days: 21 } },
];

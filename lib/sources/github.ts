// New GitHub stars per day, from the stargazers list with timestamps.
// GitHub shows star dates only to a repo's admins and collaborators, so this works for
// your own repos, with a free GITHUB_TOKEN.
// https://github.blog/changelog/2026-06-30-upcoming-access-restrictions-to-public-api-endpoints-and-ui-views/
import { emptyDays, getJson, toPoints, type FetchOpts, type Series } from "./types";

const MAX_PAGES = 10; // 1,000 most recent stars is plenty to see a spike

export async function fetchGithub(repo: string, opts: FetchOpts): Promise<Series> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`GitHub repo should look like owner/name, got "${repo}".`);
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) throw new Error(`GitHub shows star dates only to a repo's admins and collaborators. For your own repo, add GITHUB_TOKEN to .env.local.`);
  const auth: Record<string, string> = { authorization: `Bearer ${token}` };
  const noAccess = `This GITHUB_TOKEN can't see star dates for ${repo}. Use a token from one of its admins or collaborators.`;
  const info = (await getJson(`https://api.github.com/repos/${repo}`, opts, auth)) as { stargazers_count?: number };
  const total = Number(info.stargazers_count ?? 0);
  if (total > 40_000) {
    throw new Error(`${repo} has ${total.toLocaleString("en-US")} stars. GitHub only lists the first 40,000 with dates, so daily new stars can't be counted for it.`);
  }
  const days = emptyDays(opts.days, opts.now);
  const start = [...days.keys()][0];
  // GitHub lists stars oldest first and stops at page 400, so walk back from the last page.
  const lastPage = Math.min(400, Math.max(1, Math.ceil(total / 100)));
  let capped = false;
  for (let page = lastPage, n = 0; page >= 1; page--, n++) {
    if (n >= MAX_PAGES) {
      capped = true;
      break;
    }
    const stars = (await getJson(`https://api.github.com/repos/${repo}/stargazers?per_page=100&page=${page}`, opts, {
      ...auth,
      accept: "application/vnd.github.star+json",
    }).catch((e: Error) => {
      throw /HTTP (401|403|404)/.test(e.message) ? new Error(noAccess) : e;
    })) as { starred_at?: string }[];
    // Without access GitHub can also answer with an empty list. That isn't "no new stars".
    if (!n && total > 0 && !stars.length) throw new Error(noAccess);
    let older = false;
    for (const s of stars) {
      const d = s.starred_at?.slice(0, 10);
      if (!d) continue;
      if (d < start) older = true;
      else if (days.has(d)) days.set(d, days.get(d)! + 1);
    }
    if (older || !stars.length) break;
  }
  return {
    source: "github",
    label: `New stars on ${repo}`,
    unit: "new stars",
    points: toPoints(days),
    link: `https://github.com/${repo}`,
    note: capped ? `Counts the ${MAX_PAGES * 100} most recent stars only. Total today: ${total.toLocaleString("en-US")}.` : undefined,
  };
}


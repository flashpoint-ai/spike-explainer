# Spike Explainer

**See when interest in something jumps, then find out why from people who noticed.**

![Click Rattle, see its Hacker News stories jump, then get a survey that asks people why](docs/demo.gif)

**[Try the live demo](https://spike-explainer.vercel.app)** (made-up data to start, live data for any real topic, no keys, no spend)

## The problem

Your repo gets 800 stars in a day, or a competitor is suddenly everywhere. The chart shows you it happened. It doesn't tell you what made people look, whether they'll stay, or what to do about it. So you guess, and by the time you know, the moment has passed.

## A better way

You see the jump the next morning, and you know what brought people in, what they doubt, and which groups never heard about it. You spend the week on the thing that will keep them.

## How Spike Explainer gets you there

1. **Watch a topic for free.** Hacker News, worldwide news and Wikipedia views, side by side, with no key. Stars on your own GitHub repo too, with a free token.
2. **Catch the spike.** Plain math compares yesterday with a normal day, so the same numbers always give the same answer.
3. **Ask people why.** It turns the spike into a short survey: did you see it, where, what made you look, will you still care in 3 months. You approve the price before any real person is asked.

## Example output

**This is the demo, with made-up data.** Driftwood isn't a real project, and no real people were asked.

| Source | Yesterday | A normal day |
| --- | --- | --- |
| GitHub stars | 846 | 31 |
| Hacker News stories | 11 | 0 |
| News articles | 19 | 4 |

| Why they looked | |
| --- | --- |
| The speed benchmark | 61% |
| Works offline without extra setup | 34% |
| Curious, nothing specific | 22% |
| Doubt the benchmark | 17% |

**Do this week:** publish the benchmark script, so doubters can run it themselves.

![Demo: four charts for a made-up project, three of them spiking](docs/screenshot.png)

**A real one, checked Dec 24, 2026.** Free, no key, no survey. Anthropic released its Rattle programming language on Dec 18.

| Hacker News stories with "rattle" in the title | |
| --- | --- |
| A normal day | 0 |
| The peak, Dec 20 | 11 |
| Dec 23, when we checked | 5, still a spike |

Try it: `npm run watch -- --topic "Rattle" --hn rattle`

## Next steps

### What works now, and what needs a key

| | What you get | What you need |
| --- | --- | --- |
| **Now** | Live spike checks for any topic, a survey ready to run when there's a spike, and a demo with made-up answers | Nothing. No key at all |
| **Add a free GitHub token** | Daily stars on repos you run | A [read-only token](https://github.com/settings/personal-access-tokens/new) |
| **Ask people** | Why it spiked, who noticed, and whether it will last | A [Flashpoint](https://docs.flashpoint.ai) wallet with a little USDC, and `FLASHPOINT_MODE=live`. About 1.60 USDC a spike. Real people cost extra, at a price you approve first |

### Run it on your computer

You need Node.js 20 or newer.

```bash
git clone https://github.com/flashpoint-ai/spike-explainer.git
cd spike-explainer
npm install
npm run dev       # the web app at http://localhost:3000
npm run watch -- --topic "SQLite" --hn sqlite --wikipedia SQLite
npm test          # spike math, source parsers and the Flashpoint flow, no network, no spend
```

### Where to put your keys

You don't need one to start. To add one:

1. Copy `.env.example` to `.env.local`.
2. For daily stars on your own repo, paste a GitHub token after `GITHUB_TOKEN=`.
3. Restart `npm run dev`, and put your repo in **Your GitHub repo**.

`.env.local` stays on your computer. Git ignores it.

### Ask real people

Asking costs about 1.60 USDC per spike in Flashpoint calls. Real people cost extra, at a price you approve first.

<!-- tagline:start (edit docs/tagline.md in flashpoint-ai/mcp-examples) -->
**[Flashpoint MCP](https://docs.flashpoint.ai):** Survey real people from any AI agent, and pay per call in USDC.

```bash
claude mcp add --transport http flashpoint https://api.flashpoint.ai/mcp
```
<!-- tagline:end -->

### Deploy in one click

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fflashpoint-ai%2Fspike-explainer&project-name=spike-explainer&repository-name=spike-explainer)

1. Click **Deploy with Vercel**.
2. Pick a name and click **Deploy**. You don't need to set any variables.
3. Open your new URL and click **Run the whole demo**.

---

## Use it from an agent

The spike check is free and returns JSON, so an agent can check every morning and only ask people when something happens.

```bash
# Free: is anything spiking?
curl "https://your-app.vercel.app/api/spikes?topic=SQLite&hn=sqlite&wikipedia=SQLite"

# From the terminal, with a survey prompt when there's a spike
npm run watch -- --topic "SQLite" --hn sqlite --wikipedia SQLite --explain --json
```

`npm run watch` saves the full report to `spike-report.json`. Run it on a schedule (cron, a GitHub Action, Vercel Cron) to watch a topic every day.

## The sources

| Source | What it counts per day | Key needed | Limits |
| --- | --- | --- | --- |
| GitHub | New stars on your own repo | `GITHUB_TOKEN` | GitHub [shows star dates only to admins and collaborators](https://github.blog/changelog/2026-06-30-upcoming-access-restrictions-to-public-api-endpoints-and-ui-views/). Repos over 40,000 stars can't be counted by day. |
| Hacker News | Stories with your words in the title | No | Generous ([HN Search API](https://hn.algolia.com/api)) |
| News (GDELT) | Worldwide news articles that match your words | No | One call every 5 seconds. Busy times can return "rate limited". |
| Wikipedia | Views of an English article, people only | No | Send a User-Agent that names your app (`SOURCE_USER_AGENT`) |

Each source is one small file in `lib/sources/` that returns one number per day. Adding a source (Reddit, Bluesky, App Store charts, YouTube) means writing one fetcher with the same shape.

**What counts as a spike:** yesterday is at least 3 times a normal day (the median of the earlier days), and the jump is big enough to matter for that source. Two Hacker News stories after a run of zeros is noise, not a spike. It's plain math in `lib/spike.ts`, no AI, so the same numbers always give the same answer. Change the threshold with `SPIKE_THRESHOLD`.

## Asking people why

| Step | What happens | MCP tool | Live cost (USDC) |
| --- | --- | --- | --- |
| 1. Draft | A short survey: did you notice it, where, why you looked, how you feel, what you'll do next, will you care in 3 months. Draft only. | `tool_survey` | 0.50 |
| 2. Early read | AI personas matching your audience answer in minutes | `panel` | up to 0.60 |
| 3. Explain | Why it spiked, who noticed, where, sentiment, lasting or fad, and what to do this week, as JSON | `tool_survey` | 0.50 |
| 4. Ask real people | Quote to run the same survey with real people, with how fast results come back. Quote only. | `tool_survey` | 0.50 |

About **1.60 USDC per spike explained**, plus 0.50 for the quote. Prices are the public per-call prices for wallet agents in [llms.txt](https://flashpoint.ai/llms.txt). Every brief is shown in the app under **Agent reply > Brief sent to Flashpoint**.

## Environment variables

None are needed. See `.env.example` for the full list.

| Variable | What it does |
| --- | --- |
| `GITHUB_TOKEN` | Optional. Daily stars on repos you're an admin or collaborator of. |
| `SOURCE_USER_AGENT` | Optional. Names your app to Wikimedia and GDELT. |
| `SPIKE_THRESHOLD` | How many times a normal day counts as a spike. Default 3. |
| `FLASHPOINT_MODE` | `mock` (default) or `live` |
| `WALLET_PRIVATE_KEY` | Live mode only. A test wallet with a little USDC on Base. |
| `MAX_USDC_PER_CALL`, `MAX_USDC_PER_SESSION` | Spend caps for live mode. |

## Go live safely

1. Create a fresh wallet just for this app and put a small amount of USDC on Base in it.
2. In Vercel, open **Settings > Environment Variables** and add `FLASHPOINT_MODE` = `live`, `WALLET_PRIVATE_KEY` (mark it sensitive), and the caps.
3. Redeploy.

The app signs in with the wallet and pays per call with [x402](https://docs.flashpoint.ai/authentication). It never confirms a quote or recruits real people for you.

**Protect a live deployment.** Anyone who can open the URL can spend from the wallet up to your caps. Turn on Vercel's Deployment Protection, or keep live mode on your own computer.

## Project layout

```
app/
  page.tsx               the one-page UI
  spike-view.tsx         source charts and the explanation
  handoff.tsx            the survey prompt for real topics
  api/spikes/            free spike check (GET or POST, JSON)
  api/explain/[step]/    one Flashpoint step
lib/
  sources/               one fetcher per source, plus made-up sample data
  spike.ts               spike math
  watch.ts               fetch every source and check it
  explain.ts             the prompts and the explanation JSON
  flashpoint.ts          MCP client: mock mode, or live with wallet sign-in + x402 and spend caps
  handoff.ts             turns a survey into a prompt you can copy
  reply.ts               cleans Flashpoint replies before parsing
  mock.ts                demo answers (made-up data)
data/watch.ts            the sample project and the real topics to try
scripts/watch.ts         terminal command (npm run watch)
scripts/self-test.ts     npm test
```

## Known gaps

- The Flashpoint steps haven't had a live run in this app yet. The `panel` arguments match the ones that worked in [Desk to Field](https://github.com/flashpoint-ai/desk-to-field).
- GitHub stars are tested with recorded answers, not a real token yet.
- Spikes are checked on whole days (UTC). A spike that starts this morning shows up tomorrow.
- The free sources limit shared servers, so a deployed copy can get "rate limited" where your own computer doesn't. The app says which source didn't answer and shows the rest.

[Open an issue](https://github.com/flashpoint-ai/spike-explainer/issues) with a source you'd like it to watch. If it catches something for you, star the repo so you can find it the next time a chart jumps.

## License

[MIT](LICENSE)

## More examples

This app is one of the [Flashpoint MCP examples](https://github.com/flashpoint-ai/mcp-examples). See that repo for the full list and the guide to using the Flashpoint MCP.

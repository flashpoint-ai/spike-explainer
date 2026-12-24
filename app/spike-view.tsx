"use client";

import { useState } from "react";
import type { Series } from "@/lib/sources/types";
import type { SpikeCheck } from "@/lib/spike";
import type { Explanation } from "@/lib/explain";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

/** One small bar chart per source: a bar per day, the normal day as a dashed line, yesterday highlighted. */
export function SeriesCard({ s, c }: { s: Series; c?: SpikeCheck }) {
  const W = 320;
  const H = 110;
  const pad = { l: 4, r: 4, t: 10, b: 18 };
  const max = Math.max(1, ...s.points.map((p) => p.value));
  const bw = (W - pad.l - pad.r) / s.points.length;
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  return (
    <div className={`series-card${c?.isSpike ? " spiking" : ""}`}>
      <div className="series-head">
        <strong>{s.label}</strong>
        {c?.isSpike ? <span className="pill pill-warn">Spike {c.ratio}x</span> : <span className="pill">Normal</span>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={c ? `${s.label}: ${c.latest} yesterday vs a usual ${c.baseline}` : s.label}>
        {s.points.map((p, i) => (
          <rect
            key={p.date}
            x={pad.l + i * bw + 1}
            y={y(p.value)}
            width={Math.max(1, bw - 2)}
            height={H - pad.b - y(p.value)}
            className={i === s.points.length - 1 ? (c?.isSpike ? "bar-last spike" : "bar-last") : "bar"}
          />
        ))}
        {c && <line x1={pad.l} x2={W - pad.r} y1={y(c.baseline)} y2={y(c.baseline)} className="baseline" />}
        <text x={pad.l} y={H - 4} className="axis">
          {s.points[0]?.date.slice(5)}
        </text>
        <text x={W - pad.r} y={H - 4} textAnchor="end" className="axis">
          yesterday
        </text>
      </svg>
      {c && (
        <p className="series-note">
          <strong>{fmt(c.latest)}</strong> {s.unit} yesterday vs a usual {fmt(c.baseline)} a day.
          {s.note && <span className="muted"> {s.note}</span>}
        </p>
      )}
      {s.link && (
        <a className="muted small-link" href={s.link} target="_blank" rel="noreferrer">
          See the source
        </a>
      )}
    </div>
  );
}

function Bars({ rows, top }: { rows: { label: string; pct: number }[]; top?: boolean }) {
  const best = Math.max(...rows.map((r) => r.pct));
  return (
    <>
      {rows.map((r) => (
        <div className={`bar-row compact${top !== false && r.pct === best ? " top" : ""}`} key={r.label}>
          <span className="bar-label">{r.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${Math.min(100, r.pct)}%` }} />
          </span>
          <span className="bar-value">{r.pct}%</span>
        </div>
      ))}
    </>
  );
}

export function ExplanationView({ x }: { x: Explanation }) {
  const [copied, setCopied] = useState(false);
  const s = x.sentiment;
  return (
    <div className="feed scorecard">
      <div className="feed-head">
        <div>
          <p className="eyebrow">Why it spiked</p>
          <div className="summary">{x.headline}</div>
        </div>
        <span className={`pill ${x.source === "synthetic" ? "pill-warn" : "pill-safe"}`}>
          {x.source === "synthetic" ? `Early read: ${x.n} synthetic people` : `${x.n} real people`}
        </span>
      </div>

      <div className="kpis">
        <div>
          <div className="kpi-value">{x.awareness}%</div>
          <div className="kpi-label">of the audience noticed it</div>
        </div>
        <div>
          <div className="kpi-value">{s.positive}%</div>
          <div className="kpi-label">feel positive ({s.negative}% negative)</div>
        </div>
        <div>
          <div className="kpi-value cap">{x.staying.verdict}</div>
          <div className="kpi-label">{x.staying.why}</div>
        </div>
      </div>

      <div className="why-grid feed-section">
        <div>
          <p className="eyebrow">Where they saw it</p>
          <Bars rows={x.channels} />
        </div>
        <div>
          <p className="eyebrow">What they&apos;ll do next</p>
          <Bars rows={x.intent} />
        </div>
      </div>

      <div className="feed-section">
        <p className="eyebrow">Why they looked, in their words</p>
        <ul className="themes">
          {x.reasons.map((r) => (
            <li key={r.reason} className={/doubt|skeptic|not sure/i.test(r.reason) ? "theme-negative" : "theme-positive"}>
              <div className="theme-head">
                <strong>{r.reason}</strong>
                <span className="muted">{r.pct}%</span>
              </div>
              <blockquote>“{r.quote}”</blockquote>
            </li>
          ))}
        </ul>
      </div>

      {x.segments.length > 0 && (
        <div className="feed-section">
          <p className="eyebrow">Who it reached, and who it missed</p>
          <div className="table-wrap">
            <table className="mini">
              <thead>
                <tr>
                  <th>Group</th>
                  <th>Noticed</th>
                  <th>What it means</th>
                </tr>
              </thead>
              <tbody>
                {x.segments.map((g) => (
                  <tr key={g.segment}>
                    <td>{g.segment}</td>
                    <td>
                      <strong>{g.awareness}%</strong>
                    </td>
                    <td>{g.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {x.nextMoves.length > 0 && (
        <div className="recap">
          <div className="step-head">
            <p className="eyebrow">Do this week</p>
            <button
              className="ghost small"
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(x, null, 2));
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy JSON"}
            </button>
          </div>
          <ul className="tips">
            {x.nextMoves.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {x.caveats.length > 0 && (
        <p className="feed-note">
          <em>Keep in mind:</em> {x.caveats.join(" ")}
        </p>
      )}
    </div>
  );
}

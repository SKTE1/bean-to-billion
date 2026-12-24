import { useState } from "react";
/**
 * Two-way slider: the marker is where you stand now. Slide left to sell / pay back,
 * right to buy / borrow. `value` runs from −left to +right.
 */
export function MoveSlider({ left, right, value, onChange, leftLabel, rightLabel, name = "Sell or buy" }: {
  left: number; right: number; value: number; onChange: (v: number) => void; leftLabel: string; rightLabel: string; /** For screen readers. */ name?: string;
}) {
  const total = left + right;
  const m = total > 0 ? (1000 * left) / total : 500;
  const pos = value < 0 ? m - (m * -value) / Math.max(1, left) : m + ((1000 - m) * value) / Math.max(1, right);
  const toValue = (p: number) => {
    if (Math.abs(p - m) < 6) return 0;
    return p < m ? -Math.round((left * (m - p)) / Math.max(1, m)) : Math.round((right * (p - m)) / Math.max(1, 1000 - m));
  };
  const a = Math.min(pos, m) / 10, b = Math.max(pos, m) / 10;
  return (
    <div className="move">
      <div className="move-track">
        <div className="move-fill" style={{ left: `${a}%`, width: `${b - a}%` }} />
        <div className="move-mark" style={{ left: `${m / 10}%` }} />
        <input type="range" min={0} max={1000} step={1} value={Math.round(pos)} disabled={total <= 0}
          onChange={(e) => onChange(toValue(Number(e.target.value)))} aria-label={name} />
      </div>
      <div className="row between small muted"><span>{leftLabel}</span><span>{rightLabel}</span></div>
    </div>
  );
}

/** Slider plus one button: left takes money back / pays back, right puts in / borrows. */
export function MoveMoney({ left, right, leftLabel, rightLabel, leftVerb, rightVerb, after, onGo, fmt }: {
  left: number; right: number; leftLabel: string; rightLabel: string; leftVerb: string; rightVerb: string;
  after?: (v: number) => import("react").ReactNode; onGo: (v: number) => void; fmt: (v: number) => string;
}) {
  const [raw, setRaw] = useState(0);
  const v = Math.max(-left, Math.min(right, raw));
  return (
    <div className="stack" style={{ gap: 8 }}>
      <MoveSlider left={left} right={right} value={v} onChange={setRaw} leftLabel={leftLabel} rightLabel={rightLabel} name={`${leftVerb} or ${rightVerb.toLowerCase()}`} />
      {after?.(v)}
      <button className="btn primary" disabled={v === 0} onClick={() => { onGo(v); setRaw(0); }}>
        {v > 0 ? `${rightVerb} ${fmt(v)}` : v < 0 ? `${leftVerb} ${fmt(-v)}` : `Slide: left ${leftVerb.toLowerCase()}, right ${rightVerb.toLowerCase()}`}
      </button>
    </div>
  );
}

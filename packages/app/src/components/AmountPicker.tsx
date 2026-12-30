import { Step } from "../ui/Step";
import { usd0 } from "../lib/format";

/** A round step for the − and + buttons: about a twentieth of the room, at least $1,000. */
const stepFor = (room: number) => { const raw = Math.max(100_000, room / 20), p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= raw - 1)!; };

/** An amount of money: slider for speed, − and + for exact steps, and shortcuts. */
export function AmountPicker({ label, value, min = 0, max, onChange, grain = 100_000, quick = true }: {
  label: string; value: number; min?: number; max: number; onChange: (v: number) => void; /** Amounts are whole multiples of this, except the largest one. */ grain?: number; quick?: boolean;
}) {
  const step = stepFor(max - min), put = (v: number) => onChange(v >= max ? max : Math.max(min, Math.round(v / grain) * grain)), off = max <= min;
  const f = off ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <div className="amount">
      <div className="row between">
        <Step label={`Less, ${usd0(step)}`} disabled={off || value <= min} onStep={() => put(Math.ceil(value / step - 1) * step)}>−</Step>
        <div className={usd0(value).length > 13 ? "amount-now long" : "amount-now"}><small>{label}</small><b>{usd0(value)}</b></div>
        <Step label={`More, ${usd0(step)}`} disabled={off || value >= max} onStep={() => put(Math.floor(value / step + 1) * step)}>+</Step>
      </div>
      <div className="move"><div className="move-track">
        <div className="move-fill" style={{ left: 0, width: `${f}%` }} />
        <input type="range" min={0} max={1000} value={Math.round(f * 10)} disabled={off} aria-label={label} aria-valuetext={usd0(value)} onChange={(e) => put(min + ((max - min) * Number(e.target.value)) / 1000)} />
      </div></div>
      {quick && !off && <div className="amount-quick">{[0.25, 0.5, 0.75, 1].map((q) => <button key={q} className={value === (q === 1 ? max : Math.round((max * q) / grain) * grain) ? "on" : ""} onClick={() => put(max * q)}>{q === 1 ? "All" : `${q * 100}%`}</button>)}</div>}
    </div>
  );
}

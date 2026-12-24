import { METERS, meters, type Startup } from "@b2b/engine";

const tone = (v: number) => (v >= 75 ? "pos" : v < 35 ? "neg" : "");

/** The five startup meters as bars, with the change since last quarter. */
export function MeterBars({ st }: { st: Startup }) {
  const m = meters(st);
  return (
    <div className="mbars">
      {METERS.map(({ id, label }) => {
        const d = m[id] - (st.lastQuarter?.[id] ?? m[id]);
        return (
          <div key={id} className="mbar">
            <small>{label}</small>
            <span className="meter thin"><span style={{ width: `${m[id]}%`, background: m[id] >= 75 ? "var(--pos)" : m[id] < 35 ? "var(--neg)" : undefined }} /></span>
            <b className={tone(m[id])}>{m[id]}{d !== 0 && <em className={d > 0 ? "pos" : "neg"}> {d > 0 ? "+" : ""}{d}</em>}</b>
          </div>
        );
      })}
    </div>
  );
}


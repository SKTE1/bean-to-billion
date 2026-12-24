import { MACHINES, MACHINE_TIERS, SEGMENTS, type DistrictKind, type MachineTier, type SegmentId, type StyleDef } from "@b2b/engine";
import { usd0 } from "../lib/format";
import { artUrl } from "../ui/Art";
import { useTheme } from "../lib/settings";
import { Icon } from "../ui/Icon";

const Picture = ({ name }: { name: string }) => <img className="pick-art" src={artUrl(name, useTheme())} alt="" draggable={false} loading="lazy" />;
const who = (st: StyleDef, good: boolean) => (Object.entries(st.guests) as [SegmentId, number][]).filter(([, v]) => v > 0 === good).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k]) => SEGMENTS[k].label.toLowerCase().replace("office workers", "office").replace("coffee snobs", "coffee lovers")).join(", ");

/** Pictures of all styles; `side` is part of the names of the pictures. */
export function StyleGrid({ styles, side, value, kind, price, now, onPick }: {
  styles: StyleDef[]; side: "out" | "in"; value: string; kind: DistrictKind; price: (st: StyleDef) => number; /** What the café has already. */ now?: string; onPick: (id: string) => void;
}) {
  return (
    <div className="picks" role="radiogroup">
      {styles.map((st) => {
        const p = price(st);
        return (
          <button key={st.id} role="radio" aria-checked={value === st.id} className={`pick ${value === st.id ? "on" : ""}`} onClick={() => onPick(st.id)}>
            <span className="pick-pic"><Picture name={`cafe-${side}-${st.id}`} />{st.suits.includes(kind) && <em><Icon name="pin" size={11} /> fits this street</em>}{value === st.id && <i aria-hidden><Icon name="check" size={14} /></i>}</span>
            <b>{st.label}</b>
            <span className="pick-line">{st.line}</span>
            <span className="pick-who"><span className="up">More {who(st, true)}</span>{who(st, false) && <span>Fewer {who(st, false)}</span>}</span>
            <span className="pick-price">{now === st.id ? "What you have now" : p > 0 ? `+ ${usd0(p)}` : "In the price"}</span>
          </button>
        );
      })}
    </div>
  );
}

const Bar = ({ label, v, text }: { label: string; v: number; text: string }) => <span className="mbar"><span>{label}</span><i><u style={{ width: `${Math.round(Math.min(1, v) * 100)}%` }} /></i><span>{text}</span></span>;
/** The six coffee machines. */
export function MachineGrid({ value, now, price, onPick }: { value: MachineTier; now?: MachineTier; price: (t: MachineTier) => number; onPick: (t: MachineTier) => void }) {
  return (
    <div className="picks" role="radiogroup">
      {MACHINE_TIERS.map((t) => {
        const m = MACHINES[t];
        return (
          <button key={t} role="radio" aria-checked={value === t} className={`pick machine ${value === t ? "on" : ""}`} onClick={() => onPick(t)}>
            <span className="pick-pic"><Picture name={`machine-${t}`} />{value === t && <i aria-hidden><Icon name="check" size={14} /></i>}</span>
            <b>{m.label}</b>
            <span className="pick-line">{m.line}</span>
            <Bar label="Speed" v={m.drinksPerHour / 210} text={`${m.drinksPerHour}/h`} />
            <Bar label="Taste" v={m.quality} text={`${Math.round(m.quality * 100)}`} />
            {m.needsSkill && <span className="pick-who">Full taste from crew skill {Math.round(m.needsSkill * 100)}</span>}
            <span className="pick-price">{now === t ? "What you have now" : usd0(price(t))}<small>{usd0(m.maintenancePerWeek * 100)}/wk upkeep</small></span>
          </button>
        );
      })}
    </div>
  );
}

import type { ReactNode } from "react";
import { PlaceFrame } from "../components/PlaceFrame";
import type { Tone } from "../ui/Icon";
import { Item, NeedsCard, Promise, type Need } from "./parts";

const INFO: Record<"exchange" | "hub" | "funds", { title: string; icon: string; tone: Tone; headline: string; promises: [string, string, string][] }> = {
  exchange: { title: "Stock exchange", icon: "chart", tone: "teal", headline: "Own a piece of other companies", promises: [["coins", "Shares that pay you", "Dividends every quarter, and a price that can rise"], ["vote", "A seat at the table", "From 5% you vote on their board"], ["bell", "Your own bell one day", "Take your company public and sell shares yourself"]] },
  hub: { title: "Startup hub", icon: "hub", tone: "violet", headline: "Be there when something big is small", promises: [["bulb", "Founders pitch to you", "Buy a part of a startup in its first rounds"], ["vote", "Help them decide", "From 10% you sit on their board"], ["party", "The big day", "When it is sold or listed, your part pays out"]] },
  funds: { title: "Fund house", icon: "fund", tone: "blue", headline: "Invest with other people's money", promises: [["handshake", "Investors bring the money", "Pension funds and trusts fill your fund"], ["receipt", "Paid for the work", "2% of the fund a year, whatever happens"], ["trophy", "Paid for being right", "20% of the gains when it does well"]] },
};

/** A page that is not open yet: a promise of what it will bring, and how far you are. */
export function LockedPlace({ which, needs = [], when, subtitle = "Not open yet", children }: { which: keyof typeof INFO; needs?: Need[]; when?: string; subtitle?: string; children?: ReactNode }) {
  const i = INFO[which];
  return (
    <PlaceFrame title={i.title} subtitle={subtitle} icon={i.icon}>
      <section className="stack">
        <Promise icon={i.icon} tone={i.tone} headline={i.headline} promises={i.promises} />
        {needs.length > 0 && <NeedsCard needs={needs} />}
        {when && <div className="card lines"><Item icon="calendar" tone="gold" title="Almost there" sub={when} /></div>}
        {children}
      </section>
    </PlaceFrame>
  );
}

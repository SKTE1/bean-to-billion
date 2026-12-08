import { PlaceFrame } from "../components/PlaceFrame";

const INFO = {
  exchange: { title: "Stock exchange", icon: "📈", text: "Buy and sell shares of listed companies, collect dividends, take over rivals by buying their stock — and one day take your own companies public.", when: "Opens in a later update (M6), once your company is big enough." },
  hub: { title: "Startup hub", icon: "🚀", text: "Founders pitch here. Invest per funding round, sit on boards, steer startups through pivots, follow-on rounds and exits.", when: "Opens in a later update (M7)." },
};

export function LockedPlace({ which }: { which: keyof typeof INFO }) {
  const i = INFO[which];
  return (
    <PlaceFrame title={i.title} subtitle="Locked" icon={i.icon}>
      <section className="stack center">
        <div className="locked-hero">{i.icon}<span>🔒</span></div>
        <p className="small">{i.text}</p>
        <p className="tiny muted">{i.when}</p>
      </section>
    </PlaceFrame>
  );
}

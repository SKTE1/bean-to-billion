import { useEffect, useRef, useState } from "react";
import { airportName, auctionOpen, challenger, type CityId } from "@b2b/engine";
import { AirportSize, BidRoom, airportPic } from "../places/AirportPlace";
import { useApp } from "../store";
import { Art } from "../ui/Art";
import { Icon } from "../ui/Icon";
import { Confetti } from "./Confetti";
import "../css/moments.css";
import "../css/nights.css";
import "../css/air.css";

/** The sale you put away: it waits on the page of the airport, and comes back in the last week. */
let away = "";

/** The hammer: a city sells its airport and you sit in the room. `ready`: nothing else is on the screen. */
export function Hammer({ ready }: { ready: boolean }) {
  const game = useApp((s) => s.game)!, open = useApp((s) => s.open), [won, setWon] = useState<CityId | null>(null), [, again] = useState(0), box = useRef<HTMLDivElement>(null);
  const x = auctionOpen(game), key = x ? `${x.city}:${x.opens}:${x.until - game.week <= 1 ? "last" : ""}` : "", show = ready && (won !== null || (!!x && key !== away && !challenger(game)));
  useEffect(() => { if (show) box.current?.focus({ preventScroll: true }); }, [show]);
  if (!show) return null;
  const city = won ?? x!.city, a = game.air!, close = () => { away = key; setWon(null); again((n) => n + 1); };
  return (
    <div ref={box} tabIndex={-1} className="mom mom-hammer" role="dialog" aria-modal="true" aria-label={`${airportName(city)} is for sale`}>
      {won && <Confetti count={110} />}
      <button className="mom-x" aria-label="Not now" onClick={close}><Icon name="close" size={20} /></button>
      <div className="mom-card hm-card">
        <div className="hm-art"><Art name={airportPic(city)} /></div>
        {won ? <><h2>{airportName(city)} is yours</h2><p>The hammer fell. From today every plane that lands here pays you.</p><button className="btn primary block" onClick={() => { close(); open({ kind: "airport", city }); }}>Have a look around</button></>
          : <><span className="mom-tag">{x!.until - game.week <= 1 ? "The last week to bid" : "The city sells its airport"}</span><h2>{airportName(city)}</h2><div className="air-room hm-room"><BidRoom x={x!} onWon={() => setWon(city)} onLeave={close} /></div>
            <button className="du-more" onClick={() => { close(); open({ kind: "airport", city }); }}>Everything about this airport<Icon name="next" size={16} /></button></>}
      </div>
    </div>
  );
}

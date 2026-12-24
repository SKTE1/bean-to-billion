import { useState, type ReactNode } from "react";
import { spotOf } from "../map/scene";
import { useApp } from "../store";
import { Art } from "../ui/Art";
import { Icon } from "../ui/Icon";

/**
 * A page about a place. At the top you see the place itself: the live map, moved to that spot (CityMap does this for every
 * page that `spotOf` knows). Pages without a spot can give a picture (`art`) or draw something themselves (`hero`).
 * The bar has a cross back to the map; an arrow only when `onBack` leads to another page.
 * Then a sheet of paper with the title and the content, and an optional footer with the main action.
 */
export function PlaceFrame({ title, subtitle, icon, art, hero, children, footer, onBack }: {
  title: string; subtitle?: string; /** Icon name (see ui/Icon). */ icon?: string;
  /** Picture for a page without a spot on the map (name in public/art). */ art?: string;
  /** Own drawing instead of the map or a picture, as high as the strip (`--band`). */ hero?: ReactNode;
  children: ReactNode; footer?: ReactNode; onBack?: () => void;
}) {
  const open = useApp((s) => s.open), game = useApp((s) => s.game), place = useApp((s) => s.place), city = useApp((s) => s.viewCity);
  const live = !hero && !!game && !!spotOf(game, place, city ?? game.startCity);
  const view = live || !!hero || !!art;
  // The bar gets a background and the title once the page is scrolled past its own title.
  const [stuck, setStuck] = useState(false);
  return (
    <div className={`place ${view ? "has-view" : ""} ${live ? "live" : ""} ${stuck ? "stuck" : ""}`}>
      <div className="place-bar">
        {onBack ? <button className="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" size={20} /></button> : <i className="bar-gap" aria-hidden />}
        <strong aria-hidden={!stuck}>{title}</strong>
        <button className="icon-btn" onClick={() => open(null)} aria-label="Close"><Icon name="close" size={18} /></button>
      </div>
      <div className="place-scroll" onScroll={(e) => { const el = e.currentTarget, p = el.querySelector<HTMLElement>(".place-title"); if (p) setStuck(el.scrollTop > p.offsetTop + p.offsetHeight - 70); }}>
        {view && <div className="place-view">{live ? null : hero ?? <Art name={art!} />}</div>}
        <div className="place-paper">
          <header className="place-title">
            {icon && <span className="place-icon" aria-hidden><Icon name={icon} size={26} /></span>}
            <div><h2>{title}</h2>{subtitle && <div className="small muted">{subtitle}</div>}</div>
          </header>
          <div className="place-body">{children}</div>
        </div>
      </div>
      {footer && <footer className="place-foot">{footer}</footer>}
    </div>
  );
}

import { palette as p } from "./palette";

/** Small isometric café building used on the city map and title screen. */
export function IsoShop({ width = 160, awning = p.tomato }: { width?: number; awning?: string }) {
  return (
    <svg width={width} viewBox="0 0 160 140" role="img" aria-label="Café">
      {/* ground tile */}
      <polygon points="80,96 150,120 80,140 10,120" fill={p.mint} opacity="0.35" />
      {/* left wall */}
      <polygon points="30,60 80,78 80,128 30,110" fill={p.crema} />
      {/* right wall */}
      <polygon points="80,78 130,60 130,110 80,128" fill={p.caramel} />
      {/* roof */}
      <polygon points="30,60 80,42 130,60 80,78" fill={p.mocha} />
      {/* awning */}
      <polygon points="34,76 80,92 80,100 34,84" fill={awning} />
      <polygon points="34,84 80,100 80,103 34,87" fill={p.foam} opacity="0.7" />
      {/* window + door */}
      <polygon points="40,88 58,94 58,110 40,104" fill={p.sky} />
      <polygon points="64,97 76,101 76,124 64,120" fill={p.roast} />
      {/* right window */}
      <polygon points="92,90 118,80 118,96 92,106" fill={p.sky} opacity="0.9" />
      {/* sign cup */}
      <circle cx="105" cy="68" r="7" fill={p.foam} />
      <circle cx="105" cy="68" r="4" fill={p.mocha} />
    </svg>
  );
}

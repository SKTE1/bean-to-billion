const COLORS = ["var(--rose)", "var(--gold)", "var(--teal)", "var(--blue)", "var(--violet)", "var(--green)"], ROWS = 3, COLS = 15;
/** The shelves of a supermarket, as full as they are now: 1 is a usual week. */
export function ShelfArt({ full }: { full: number }) {
  const all = ROWS * COLS, left = Math.round(Math.max(0, Math.min(1, full)) * all), W = 330, H = 126, w = W / COLS;
  // Packets go in a fixed, untidy order, so that the same ones are gone every time.
  const order = Array.from({ length: all }, (_, i) => i).sort((a, b) => ((a * 47 + 13) % all) - ((b * 47 + 13) % all)), there = new Set(order.slice(0, left));
  return (
    <svg className="shelf-art" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The shelves are ${Math.round(full * 100)}% full`}>
      <rect width={W} height={H} rx="14" className="sh-back" />
      {Array.from({ length: all }, (_, i) => {
        if (!there.has(i)) return null;
        const row = Math.floor(i / COLS), col = i % COLS, h = 20 + ((i * 7) % 3) * 4, y = 38 + row * 39 - h, x = col * w + 2.5, kind = Math.floor(col / 3) + row * 2, fill = COLORS[kind % COLORS.length];
        return <g key={i}><rect x={x} y={y} width={w - 5} height={h} rx={kind % 2 ? 7 : 3} fill={fill} /><rect x={x + 3} y={y + h * 0.36} width={w - 11} height={h * 0.3} rx="2" fill="#fffaf0" opacity=".85" /></g>;
      })}
      {Array.from({ length: ROWS }, (_, r) => <rect key={r} x="0" y={38 + r * 39} width={W} height="6" className="sh-board" />)}
    </svg>
  );
}

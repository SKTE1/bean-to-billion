/**
 * The game's own icons. `name` is one of the names below; anything else (an emoji from an
 * older text, a flag) is printed as it is, so pages can switch over one by one.
 */
const EMOJI = {
  cup: "☕", restaurant: "🍽️", hotel: "🏨", building: "🏢", homes: "🏘️", mall: "🛍️", crane: "🏗️", land: "🪧", key: "🔑", tag: "🏷️", monument: "🏛️", ticket: "🎟️", camera: "📷",
  bank: "🏦", exchange: "📈", hub: "🚀", fund: "💼", law: "⚖️", ai: "🤖", property: "🏢", dining: "🍽️", roastery: "🔥", farm: "🌱", server: "🖥️",
  money: "💰", wallet: "👛", price: "💲", spend: "💸", receipt: "🧾", chart: "📊", up: "▲", down: "▼", trend_down: "📉", percent: "％",
  star: "⭐", trophy: "🏆", target: "🎯", spark: "✨", party: "🎉", bolt: "⚡", fire: "🔥", burst: "💥", heart: "❤️",
  person: "👤", team: "👥", suit: "👔", chef: "🍳", barista: "🧑‍🍳", handshake: "🤝", walk: "🚶", megaphone: "📣", flask: "🧪", microscope: "🔬", bulb: "💡", cap: "🎓",
  lock: "🔒", bell: "🔔", mail: "📨", warning: "⚠️", check: "✓", close: "✕", plus: "＋", minus: "−", back: "‹", next: "›", more: "▾", info: "ⓘ", search: "🔍",
  gear: "⚙️", hammer: "🔨", box: "📦", shield: "🛡️", swords: "⚔️", paper: "📄", news: "📰", scroll: "📜", calendar: "📅", clock: "🕰️", vote: "🗳️",
  sun: "☀️", moon: "🌙", auto: "🌗", world: "🌍", compass: "🧭", pin: "📍", plane: "✈️", train: "🚆", tree: "🌳", plug: "🔌", machine: "☕", chair: "🪑", brush: "🖌️", beans: "🫘",
  safe: "🔐", coins: "🪙", card: "💳", crown: "👑", medal: "🏅", hourglass: "⏳", eye: "👁️", link: "🔗", phone: "📱", chip: "🧠", gavel: "🔨", bed: "🛏️", suitcase: "🧳",
  sofa: "🛋️", leaf: "🌿", grinder: "⚙️", palette: "🎨", door: "🚪", home: "🏠", truck: "🚚", ship: "🚢", play: "▶", refresh: "↻", trash: "🗑️", edit: "✎", download: "⬇", upload: "⬆",
  filter: "☰", zoom_in: "⊕", zoom_out: "⊖", smile: "🙂", frown: "🙁", rain: "🌧️", snow: "❄️",
} as const;

export type IconName = keyof typeof EMOJI;
export const isIcon = (n: string): n is IconName => n in EMOJI;

export function Icon({ name, size = 22, className }: { name: IconName | (string & {}); size?: number; className?: string }) {
  return <span className={`ico ${className ?? ""}`} style={{ fontSize: size * 0.82, width: size, height: size }} aria-hidden>{isIcon(name) ? EMOJI[name] : name}</span>;
}

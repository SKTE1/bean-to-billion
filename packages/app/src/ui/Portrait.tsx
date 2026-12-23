/** The face of a person in the game: always the same for the same name. */
export function Portrait({ name, size = 44, role }: { name: string; size?: number; /** Job, for clothes and backdrop: "manager", "cfo", "chef", "banker"… */ role?: string }) {
  const h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
  return (
    <span className="portrait" data-role={role} style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${h} 42% 78%)`, color: `hsl(${h} 45% 26%)` }} aria-hidden>
      {name.split(/\s+/).slice(0, 2).map((x) => x[0]).join("")}
    </span>
  );
}

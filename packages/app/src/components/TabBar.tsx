import { useApp, type Tab } from "../store";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "desk", label: "Desk", icon: "M4 6h16v10H4z M8 20h8 M12 16v4" },
  { id: "shop", label: "Shop", icon: "M4 10l2-5h12l2 5 M5 10v9h14v-9 M10 19v-5h4v5" },
  { id: "city", label: "City", icon: "M3 20V9l5-3v14 M8 20V4l8 3v13 M16 20V11l5 2v7 M2 20h20" },
  { id: "finance", label: "Finance", icon: "M4 19V5 M4 19h16 M8 15l4-4 3 3 5-6" },
];

export function TabBar() {
  const tab = useApp((s) => s.tab);
  const setTab = useApp((s) => s.setTab);
  return (
    <nav className="tabbar safe-bottom">
      {TABS.map((t) => (
        <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={t.icon} />
          </svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

import type { ReactNode } from "react";
import { useApp } from "../store";

/**
 * Full-screen page for a building on the map: fixed header, scrolling body,
 * optional fixed footer for the main action (always reachable above the home bar).
 */
export function PlaceFrame({ title, subtitle, icon, children, footer, onBack }: {
  title: string; subtitle?: string; icon?: string; children: ReactNode; footer?: ReactNode; onBack?: () => void;
}) {
  const open = useApp((s) => s.open);
  return (
    <div className="place">
      <header className="place-head">
        <button className="back" onClick={onBack ?? (() => open(null))} aria-label="Back to the city">‹ City</button>
        <div className="place-title">
          {icon && <span className="place-icon" aria-hidden>{icon}</span>}
          <div>
            <h2>{title}</h2>
            {subtitle && <div className="tiny muted">{subtitle}</div>}
          </div>
        </div>
      </header>
      <div className="place-body">{children}</div>
      {footer && <footer className="place-foot">{footer}</footer>}
    </div>
  );
}

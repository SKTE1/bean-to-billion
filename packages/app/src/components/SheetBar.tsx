import type { ReactNode } from "react";
import { Icon } from "../ui/Icon";

/** Top bar for every sheet: back arrow on the left, close cross on the right. */
export function SheetBar({ title, subtitle, onClose, onBack }: { title: ReactNode; subtitle?: ReactNode; onClose: () => void; onBack?: () => void }) {
  return (
    <div className="sheet-bar">
      <button className="icon-btn" onClick={onBack ?? onClose} aria-label="Back"><Icon name="back" size={20} /></button>
      <div className="sheet-bar-title"><h2>{title}</h2>{subtitle && <small className="muted">{subtitle}</small>}</div>
      <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
    </div>
  );
}

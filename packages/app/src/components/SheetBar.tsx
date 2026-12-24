import type { ReactNode } from "react";
import { Icon } from "../ui/Icon";

/** Top bar for every sheet: a cross on the right. An arrow on the left only when there is another page to go back to. */
export function SheetBar({ title, subtitle, onClose, onBack }: { title: ReactNode; subtitle?: ReactNode; onClose: () => void; onBack?: () => void }) {
  return (
    <div className="sheet-bar">
      {onBack ? <button className="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" size={20} /></button> : <i className="bar-gap" aria-hidden />}
      <div className="sheet-bar-title"><h2>{title}</h2>{subtitle && <small className="muted">{subtitle}</small>}</div>
      <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
    </div>
  );
}

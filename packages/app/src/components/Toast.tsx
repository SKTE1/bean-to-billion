import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { splitLead } from "../ui/Rich";

export function Toast() {
  const toast = useApp((s) => s.toast);
  if (!toast) return null;
  const { lead, rest } = splitLead(toast.text);
  return <div className={`toast ${toast.tone}`} role="status"><Icon name={lead ?? (toast.tone === "bad" ? "warning" : "check")} /><span>{rest}</span></div>;
}

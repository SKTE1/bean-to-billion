import { useApp } from "../store";
import { Icon } from "../ui/Icon";
import { splitLead } from "../ui/Rich";
import { saveCopy } from "./BackupCard";

export function Toast() {
  const toast = useApp((s) => s.toast);
  if (!toast) return null;
  const { lead, rest } = splitLead(toast.text);
  return <div className={`toast ${toast.tone}`} role="status"><Icon name={lead ?? (toast.tone === "bad" ? "warning" : "check")} /><span>{rest}</span></div>;
}

/** The phone does not keep the game: say so at once, not when it is gone. */
export function Unsaved() {
  const off = useApp((s) => s.unsaved), game = useApp((s) => s.game);
  if (!off || !game) return null;
  return (
    <div className="toast bad unsaved" role="alert"><Icon name="warning" />
      <span><b>Your phone is not saving the game.</b> Save a copy, then close the app and open it again.</span>
      <button className="btn small" onClick={() => { saveCopy(game); useApp.setState({ unsaved: false }); }}>Save a copy</button>
    </div>
  );
}

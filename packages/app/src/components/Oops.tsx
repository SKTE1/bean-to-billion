import { Component, type ReactNode } from "react";
import { useApp } from "../store";

/** Catches a page that breaks, so that the game goes on instead of a white screen. */
export class Oops extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  back = (screen: "game" | "title") => { useApp.setState({ screen, place: null, menuOpen: false, citySheet: false, showWeekReport: false }); this.setState({ error: null }); };
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="screen oops" role="alert">
        <div className="card">
          <h2>This page spilled its coffee</h2>
          <p className="muted">Your game is saved. Go back to the map and play on. If it happens again, a picture of this screen helps to fix it.</p>
          <p className="small muted oops-why">{error.message.slice(0, 200)}<br />{(error.stack ?? "").split("\n").slice(1, 3).map((l) => l.trim().replace(/https?:\/\/[^/]+/, "")).join(" · ").slice(0, 200)}</p>
          <button className="btn primary" onClick={() => this.back("game")}>Back to the map</button>
          <button className="btn" onClick={() => this.back("title")}>Title screen</button>
        </div>
      </main>
    );
  }
}

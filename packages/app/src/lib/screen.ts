/**
 * An app on the iPhone home screen is sometimes told that its screen ends above the real edge (short by the height of the
 * clock bar), which leaves an empty strip at the bottom. Then `--full` holds the real height; `#root` uses it.
 */
export function realHeight(standalone: boolean, inner: { w: number; h: number }, screen: { w: number; h: number }): number | null {
  const gap = screen.h - inner.h;
  return standalone && inner.w === screen.w && gap > 0 && gap <= 120 ? screen.h : null;
}

export function fillScreen(): void {
  const standalone = (navigator as { standalone?: boolean }).standalone === true;
  if (!standalone) return;
  const set = () => {
    const h = realHeight(true, { w: innerWidth, h: innerHeight }, { w: screen.width, h: screen.height });
    if (h) document.documentElement.style.setProperty("--full", `${h}px`); else document.documentElement.style.removeProperty("--full");
  };
  set();
  addEventListener("resize", set); addEventListener("pageshow", set); addEventListener("orientationchange", set);
}

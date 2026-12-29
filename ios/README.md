# The iPhone app (trial)

A thin shell around the website. New versions of the game arrive by themselves; this app only changes when something in this folder changes.

What it does that the Home Screen icon cannot:

- The map reaches every edge. iOS lays a haze over the top of a web app and leaves a strip at the bottom; here both are off (`reachTheEdges`).
- "Save a copy" opens the normal share sheet.
- The page can give a small tap in the hand: `window.webkit.messageHandlers.haptic.postMessage("light" | "heavy" | "success" | "warning")`. Nothing uses it yet.

The app has its own saved game, separate from the one behind the Home Screen icon. Move a game with "Save a copy" and "Load a copy" in Settings.

## Build

No Mac needed: GitHub builds it on every change in `ios/` (`.github/workflows/ios.yml`), plays it in the iPhone simulator, and puts `BeanToBillion.ipa` and `pictures.zip` in the draft release `ios-test`. The file is not signed; AltStore signs it with your own Apple account when it installs it, for 7 days at a time.

On a Mac: `brew install xcodegen && cd ios && xcodegen && open BeanToBillion.xcodeproj`.

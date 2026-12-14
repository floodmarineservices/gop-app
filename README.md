# GOP Yamaha Parts app (iOS + Android)

New app for **genuineoutboardparts.com**, replacing "FMS - Yamaha Parts Guide" v1 (hand-built, January 2026).
Parts schematics come first; the shop is secondary.

## Store identities (must not change, so existing users get this as an update)
| | Value |
|---|---|
| Android package | `com.floodmarine.yamahadiagrams` (Play developer account "Ulster Radar", 1k+ installs, v1.0) |
| iPhone app | App Store id `6758353941`. Bundle ID still to confirm from App Store Connect; `capacitor.config.json` uses the Android ID until then |
| Version | 2.0.0. The build number must be higher than v1's |

## How it works
- A Capacitor shell loads `https://genuineoutboardparts.com/?gop_app=1` and appends `GOPApp/2.0` to the user agent.
- In that mode the site hides its web header and footer and draws the app tabs: Diagrams, Search, My Garage, Favourites and Basket.
- Navigation is limited to genuineoutboardparts.com. Other links open in the system browser.
- Push goes through Firebase Cloud Messaging for both platforms. Notifications are written and sent from the yamahadiagrams.com admin panel ("App notifications"). The app registers its device token with yamahadiagrams.com.
- Diagrams for My Garage machines and Favourites are kept for offline use. `www/offline.html` lists them when there is no signal.
- Universal Links and App Links let genuineoutboardparts.com links open in the app.

## Building (no Mac needed)
1. **Actions → "Create native projects" → Run workflow** (once). This makes `android/` and `ios/` with the GOP settings and commits them.
2. Release builds (workflow added later) need these repository **secrets**. The owner adds them; they are never committed:
   - Android: upload keystore (base64), its passwords, and the Play service-account JSON;
   - iOS: App Store Connect API key (`.p8`, key id, issuer id), distribution certificate and profile, or fastlane match;
   - Firebase: `google-services.json` and `GoogleService-Info.plist` (base64).

Plan: see the GOP project doc `claude/gop-app-plan-2026-12-14.md`.

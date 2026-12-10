# CUYARA Core — Known Issues & Environment Blockers

## 1. Environment & Infrastructure Blockers (Not Application Bugs)
1. **No `.git` Metadata in Sandbox**:
   - The imported workspace snapshot in AI Studio lacks a `.git` folder and GitHub authentication credentials. Changes cannot be committed or pushed directly from this container.
2. **No Android Build Toolchain in Sandbox**:
   - `JAVA_HOME`, Android SDK (`platforms;android-36`, `build-tools;36.0.0`), and `android/gradlew` wrapper JAR are absent inside this container. `gradle assembleDebug` / `assembleRelease` cannot run here and must execute in GitHub Actions or local Android Studio.
3. **Public Distribution Repo Pending Creation & Secrets Setup**:
   - `https://github.com/itsmecuya/CUYARA-Core` must exist (and `CUYARA_CORE_RELEASE_TOKEN`, `CUYARA_CORE_KEYSTORE_BASE64`, `CUYARA_CORE_STORE_PASSWORD`, `CUYARA_CORE_KEY_ALIAS`, `CUYARA_CORE_KEY_PASSWORD` must be set in `itsmecuya/SC-CUYARA-Core`) before CI can sign Release APKs and publish releases.

## 2. Operational Limitations & Security Notes
1. **Physical Network & Hardware Peripherals Unverified in Sandbox**:
   - While deterministic mock socket, atomic file recovery, and localhost Express `POST /api/bots/network-state` / `network-recovered` verification passed (`276/276`), real Android `ConnectivityManager.NetworkCallback` Wi-Fi ↔ Cellular switches, Android Doze soak (`BotForegroundService`), and physical Bluetooth SPP / LAN thermal printer hardware require physical Android verification (`DEVICE_TEST_PLAN.md` Scenarios A–K).
2. **External Session Replacement (`440`) Semantics**:
   - When WhatsApp returns `440 connectionReplaced`, CUYARA Core intentionally pauses auto-reconnect while keeping `creds.json` and `creds.json.bak` intact so two sockets do not fight in a conflict loop; tap **Reconnect** when ready to reclaim the session locally.
3. **A4 PDF Printing on Android WebView**:
   - Desktop browsers render A4 HTML invoices via hidden `<iframe srcdoc>` (`printHtmlViaHiddenIframe`). Inside Android WebView, if a WebView client strips iframe print calls on certain OEM ROMs, fallback preview/download or Android native `PrintManager` integration may be helpful in a future native polish update.
4. **Host Workspace Default RBAC Header Behavior**:
   - In non-auth local desktop dev mode (`CUYARA_REQUIRE_AUTH=false`), client requests supply `x-business-role` up to `serverMaxRole` (capped by authenticated user role when auth is enabled). Attempts to spoof above `serverMaxRole` are rejected with HTTP `403 RBAC_ESCALATION_BLOCKED` and logged to telemetry/audit.
5. **Bundle Size Notice**:
   - Vite production bundle (`dist/assets/index-*.js`, ~3.1 MB un-split) triggers Vite's >500 KB chunk warning; functional, with optional code-splitting improvement available later.

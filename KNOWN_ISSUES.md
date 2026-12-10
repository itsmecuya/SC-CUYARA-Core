# CUYARA Core — Known Issues & Environment Blockers

## 1. Environment & Infrastructure Blockers (Not Application Bugs)
1. **No `.git` Metadata in Sandbox**:
   - The imported workspace snapshot in AI Studio lacks a `.git` folder and GitHub authentication credentials. Changes cannot be committed or pushed directly from this container.
2. **No Android Build Toolchain in Sandbox**:
   - `JAVA_HOME`, Android SDK (`platforms;android-36`, `build-tools;36.0.0`), and `android/gradlew` wrapper JAR are absent inside this container. `gradle assembleDebug` / `assembleRelease` cannot run here and must execute in GitHub Actions or local Android Studio.
3. **Public Distribution Repo Pending Creation / Sync & Secrets Setup**:
   - `https://github.com/itsmecuya/CUYARA-Core` must exist (and `CUYARA_CORE_RELEASE_TOKEN`, `CUYARA_CORE_KEYSTORE_BASE64`, `CUYARA_CORE_STORE_PASSWORD`, `CUYARA_CORE_KEY_ALIAS`, `CUYARA_CORE_KEY_PASSWORD` must be set in `itsmecuya/SC-CUYARA-Core`) before CI can sign Release APKs, publish releases, and automatically sync `docs/distribution/*` (`README.md`, `CHANGELOG.md`, and `assets/**`) to `itsmecuya/CUYARA-Core`.

## 2. Operational Limitations & Security Notes
1. **Physical Network, Reboot, Kotlin Compilation & Hardware Peripherals Unverified in Sandbox (`NOT VERIFIED`)**:
   - While deterministic mock socket recovery, `startBot()` DNS resilience, `resolveAuthSessionStatus()` state accuracy, `BotDashboardView` / `MultiBotView` / `StatusPrimitives` UI logic, and localhost Express verification passed (`287/287` across `56` test files), Kotlin changes in `BotForegroundService.kt`, Android APK compilation (`assembleDebug`/`assembleRelease`), and physical Android tests (**Internet OFF/ON**, **Start Bot/Stop Bot**, **HP Restart**, **OEM Doze soak**, and **Dashboard reopen**) remain unverified until executed outside this sandbox (`DEVICE_TEST_PLAN.md`).
2. **Android 14–16 `dataSync` Foreground Service Limit**:
   - Android 15+ enforces a cumulative 6-hour/24h quota for `FOREGROUND_SERVICE_TYPE_DATA_SYNC` and may restrict silent FGS starts from `BOOT_COMPLETED` on strict OEM ROMs; when OS denies background start, `BootCompletedReceiver` posts a 1-tap high-priority notification to resume CUYARA Core cleanly without losing the saved WhatsApp session.
3. **External Session Replacement (`440`) Semantics**:
   - When WhatsApp returns `440 connectionReplaced`, CUYARA Core intentionally pauses auto-reconnect while keeping `creds.json` and `creds.json.bak` intact so two sockets do not fight in a conflict loop; tap **Reconnect** when ready to reclaim the session locally.
4. **A4 PDF Printing on Android WebView**:
   - Desktop browsers render A4 HTML invoices via hidden `<iframe srcdoc>` (`printHtmlViaHiddenIframe`). Inside Android WebView, if a WebView client strips iframe print calls on certain OEM ROMs, fallback preview/download or Android native `PrintManager` integration may be helpful in a future native polish update.
5. **Host Workspace Default RBAC Header Behavior**:
   - In non-auth local desktop dev mode (`CUYARA_REQUIRE_AUTH=false`), client requests supply `x-business-role` up to `serverMaxRole` (capped by authenticated user role when auth is enabled). Attempts to spoof above `serverMaxRole` are rejected with HTTP `403 RBAC_ESCALATION_BLOCKED` and logged to telemetry/audit.
6. **Bundle Size Notice**:
   - Vite production bundle (`dist/assets/index-*.js`, ~3.1 MB un-split) triggers Vite's >500 KB chunk warning; functional, with optional code-splitting improvement available later.

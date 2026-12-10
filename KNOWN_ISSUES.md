# CUYARA Core — Known Issues & Environment Blockers

## 1. Environment & Infrastructure Blockers (Not Application Bugs)
1. **No `.git` Metadata in Sandbox**:
   - The imported workspace snapshot in AI Studio lacks a `.git` folder and GitHub authentication credentials. Changes cannot be committed or pushed directly from this container.
2. **No Android Build Toolchain in Sandbox**:
   - `JAVA_HOME`, Android SDK (`platforms;android-36`, `build-tools;36.0.0`), and `android/gradlew` wrapper JAR are absent inside this container. `gradle assembleDebug` / `assembleRelease` cannot run here and must execute in GitHub Actions or local Android Studio.
3. **Public Distribution Repo Pending Creation & Secrets Setup**:
   - `https://github.com/itsmecuya/CUYARA-Core` must exist (and `CUYARA_CORE_RELEASE_TOKEN`, `CUYARA_CORE_KEYSTORE_BASE64`, `CUYARA_CORE_STORE_PASSWORD`, `CUYARA_CORE_KEY_ALIAS`, `CUYARA_CORE_KEY_PASSWORD` must be set in `itsmecuya/SC-CUYARA-Core`) before CI can sign Release APKs and publish releases.

## 2. Operational Limitations & Security Notes
1. **Physical Thermal Printer Hardware Unverified**:
   - TCP raw socket ESC/POS dispatch was verified via local loopback `net.createServer`, and Bluetooth SPP Kotlin code compiles conceptually per Android API 26–36 specs, but neither has been tested against physical 58mm/80mm Bluetooth or LAN thermal printer hardware or compiled with `kotlinc`/Gradle yet.
2. **A4 PDF Printing on Android WebView**:
   - Desktop browsers render A4 HTML invoices via hidden `<iframe srcdoc>` (`printHtmlViaHiddenIframe`). Inside Android WebView, if a WebView client strips iframe print calls on certain OEM ROMs, fallback preview/download or Android native `PrintManager` integration may be helpful in a future native polish update.
3. **Host Workspace Default RBAC Header Behavior**:
   - In non-auth local desktop dev mode (`CUYARA_REQUIRE_AUTH=false`), client requests supply `x-business-role` up to `serverMaxRole` (capped by authenticated user role when auth is enabled). Attempts to spoof above `serverMaxRole` are rejected with HTTP `403 RBAC_ESCALATION_BLOCKED` and logged to telemetry/audit.
4. **Bundle Size Notice**:
   - Vite production bundle (`dist/assets/index-*.js`, ~3.10 MB un-split / ~688 KB gzip) triggers Vite's >500 KB chunk warning; functional, with optional code-splitting improvement available later.

# CUYARA Core — Known Issues & Environment Blockers

## 1. Environment & Infrastructure Blockers (Not Application Bugs)
1. **No `.git` Metadata in Sandbox**:
   - The imported workspace snapshot in AI Studio lacks a `.git` folder and GitHub authentication credentials. Changes cannot be committed or pushed directly from this container.
2. **No Android Build Toolchain in Sandbox**:
   - `JAVA_HOME`, Android SDK (`platforms;android-36`, `build-tools;36.0.0`), and `android/gradlew` wrapper JAR are absent inside this container. `gradle assembleDebug` / `assembleRelease` cannot run here and must execute in GitHub Actions or local Android Studio.
3. **Public Distribution Repo Pending Creation / Sync & Secrets Setup**:
   - `https://github.com/itsmecuya/CUYARA-Core` must exist (and `CUYARA_CORE_RELEASE_TOKEN`, `CUYARA_CORE_KEYSTORE_BASE64`, `CUYARA_CORE_STORE_PASSWORD`, `CUYARA_CORE_KEY_ALIAS`, `CUYARA_CORE_KEY_PASSWORD` must be set in `itsmecuya/SC-CUYARA-Core`) before CI can sign Release APKs, publish releases, and automatically sync `docs/distribution/*` (`README.md`, `CHANGELOG.md`, and `assets/**`) to `itsmecuya/CUYARA-Core`.

## 2. Operational Limitations & Security Notes
1. **CI APK Build, R8/ProGuard Verification & P2 Hardening Still Pending (`Not Release Ready`)**:
   - Deterministic Node/Web checks (**`301/301 PASS`** across `58` runnable test files, including `p0SecurityPrivacy.test.ts` and `p1SecurityAccessControl.test.ts`), `npm run lint` (`0` errors), and Vite `npm run build` pass in the sandbox after `CORE-SECURITY-ACCESS-CONTROL-P1-01`.
   - Checked-in `android/app/src/main/assets/{web,bot-runtime}` snapshots were kept frozen (so `6` assertions in `embeddedRuntime.test.ts` and `fix007RuntimeAndSigning.test.ts` requiring `server-bundle.cjs` did not pass here); `.github/workflows/ci-build.yml` runs `npm run build && npm run bundle:android-assets` cleanly before compiling APKs.
   - Final Gradle APK compilation (`assembleDebug`/`assembleRelease` verifying the 5 P1-updated Kotlin files + `cuyara-core` signing keystore and ProGuard/R8 rules), physical Android pairing/Keystore/printer verification, and remaining **P2** audit items (upload/XLSX parser limits, dead UI cleanup, asset hygiene) must complete before any `v1.0.0` release tag.
2. **Android 14–16 `dataSync` Foreground Service Limit**:
   - Android 15+ enforces a cumulative 6-hour/24h quota for `FOREGROUND_SERVICE_TYPE_DATA_SYNC` and may restrict silent FGS starts from `BOOT_COMPLETED` on strict OEM ROMs; when OS denies background start, `BootCompletedReceiver` posts a 1-tap high-priority notification to resume CUYARA Core cleanly without losing the saved WhatsApp session.
3. **External Session Replacement (`440`) Semantics**:
   - When WhatsApp returns `440 connectionReplaced`, CUYARA Core intentionally pauses auto-reconnect while keeping `creds.json` and `creds.json.bak` intact so two sockets do not fight in a conflict loop; tap **Reconnect** when ready to reclaim the session locally.
4. **A4 PDF Printing on Android WebView**:
   - Desktop browsers render A4 HTML invoices via hidden `<iframe srcdoc>` (`printHtmlViaHiddenIframe`). Inside Android WebView, if a WebView client strips iframe print calls on certain OEM ROMs, fallback preview/download or Android native `PrintManager` integration may be helpful in a future native polish update.
5. **TCP Printer Private LAN Policy (RFC1918 + IPv6 ULA)**:
   - As hardened in `CORE-SECURITY-ACCESS-CONTROL-P1-01`, `TCP_LAN` thermal printers are strictly restricted to RFC1918 IPv4 (`10/8`, `172.16/12`, `192.168/16`) and IPv6 ULA (`fc00::/7` minus cloud metadata) destinations with all-record DNS validation and socket IP pinning; loopback (`127.0.0.1`, `::1`, `localhost`), link-local, multicast, CGNAT, and non-LAN public IPs are blocked.
6. **External Image Hosting Availability (`cdn.zass.in`)**:
   - `Zass CDN` (`https://cdn.zass.in/upload`) is an external third-party hosting endpoint; if unreachable, rate-limited, or requiring custom credentials in the future, upload fails cleanly without generating a fake URL, preserves the original image in `qr_preserved_media/`, and allows switching to any `custom` hosting provider via QR Maker settings or `CUYARA_IMAGE_HOST_*` env vars.
7. **WhatsApp Unmapped `@lid` Identifiers**:
   - When WhatsApp delivers an `@lid` without a `remoteJidAlt`/`participantAlt` or stored Baileys `lidMapping` PN entry, `PrivateChatForwarder` intentionally displays `Tidak tersedia` rather than guessing or inventing a phone number from `pushName`.
8. **Bundle Size Notice**:
   - Vite production bundle (`dist/assets/index-*.js`, ~3.1 MB un-split) triggers Vite's >500 KB chunk warning; functional, with optional code-splitting improvement available later.

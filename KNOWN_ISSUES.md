# CUYARA Core — Known Issues & Environment Blockers

## 1. Environment & Infrastructure Blockers (Not Application Bugs)
1. **No `.git` Metadata in Sandbox**:
   - The imported workspace snapshot in AI Studio lacks a `.git` folder and GitHub authentication credentials. Changes cannot be committed or pushed directly from this container.
2. **No Android Build Toolchain in Sandbox**:
   - `JAVA_HOME`, Android SDK (`platforms;android-36`, `build-tools;36.0.0`), and `android/gradlew` wrapper JAR are absent inside this container. `gradle assembleDebug` / `assembleRelease` cannot run here and must execute in GitHub Actions or local Android Studio.
3. **Public Distribution Repo Pending Creation / Sync & Secrets Setup**:
   - `https://github.com/itsmecuya/CUYARA-Core` must exist (and `CUYARA_CORE_RELEASE_TOKEN`, `CUYARA_CORE_KEYSTORE_BASE64`, `CUYARA_CORE_STORE_PASSWORD`, `CUYARA_CORE_KEY_ALIAS`, `CUYARA_CORE_KEY_PASSWORD` must be set in `itsmecuya/SC-CUYARA-Core`) before CI can sign Release APKs, publish releases, and automatically sync `docs/distribution/*` (`README.md`, `CHANGELOG.md`, and `assets/**`) to `itsmecuya/CUYARA-Core`.

## 2. Operational Limitations, Preflight Gaps & Security Notes
1. **Handover Preflight Discrepancies (`WS1–WS4`, `WS7`) & Release Freeze (`Not Release Ready`)**:
   - Deterministic Workstream 8 and Node/Web checks pass cleanly (`npm run lint` `0` errors, Vite `npm run build`, ephemeral `esbuild` server build `2.3mb`, `src/core` `9/9` files `37/37 PASS`, and `42/45` `server/*.test.ts` files `249/249 PASS` including `p1SecurityAccessControl.test.ts` `6/6 PASS`).
   - However, preflight verification showed prior handover Workstreams 1–4 and 7 are still incomplete on disk:
     - **WS1 (Dependencies & Lockfiles)**: `package.json` retains `"name": "react-example"`, keeps unused `mammoth` and vulnerable `xlsx`, omits `jszip`/`@xmldom/xmldom`/`@hapi/boom`, and lacks `package-lock.json` (`npm audit` fails with `ENOLOCK`).
     - **WS2 (QR Hosting & Disk Eviction)**: `server/qrPdfPlugin.ts:518` slices `qrRecords` to 100 without deleting evicted files (`server/qrMakerHosting.test.ts:696` fails `4 !== 2`).
     - **WS3 (Plugin Sandbox & Monolith)**: `server/openPluginHost.ts:1573-1612` still executes external plugins in-process via `node:vm` + dynamic `import()`; duplicated engines (`forwardingRouter.ts`/`privateChatForwarder.ts`, `pluginManager.ts`/`openPluginHost.ts`) and monoliths (`apiController.ts`, `whatsappRuntime.ts`) remain.
     - **WS4 (Startup Bundle & Perf)**: `src/App.tsx:71-112` eagerly imports 28 views without `React.lazy()` and `scripts/bundle-project-zip.mjs:273` keeps `minify: false`.
     - **WS7 (Developer Hub Manifests)**: `docs/distribution/developer-hub/product.json` and `docs/distribution/cuyara-welcome.json` are not yet staged in `docs/distribution/`.
   - Checked-in `android/app/src/main/assets/{web,bot-runtime}` snapshots were kept frozen (so `6` assertions in `embeddedRuntime.test.ts` and `fix007RuntimeAndSigning.test.ts` requiring `server-bundle.cjs` fail in container).
2. **LAN Dashboard Transport & Remote Access Limits (`CORE-LAN-DASHBOARD-AUDIT-01`)**:
   - The optional `#DASBOR` LAN listener (`0.0.0.0`) operates over plaintext **HTTP/WS** inside private Wi-Fi/LAN subnets validated by `isPrivateLanIp()`. Without an encrypted private overlay or TLS reverse proxy, Wi-Fi traffic on untrusted shared networks is unencrypted at transport level — do not expose `#DASBOR` via router port forwarding or public networks.
   - **Tailscale Remote Access Limitation (Rp0 Architecture Note)**: Tailscale assigns CGNAT IPv4 addresses (`100.64.0.0/10`), which `isPrivateLanIp()` intentionally blocks and `detectLanIpv4Addresses()` excludes (`tun*`/`wg*`). To extend access safely off-LAN at Rp0 using Tailscale on Android, configure **Tailscale Serve** (HTTPS/WSS terminated onto `127.0.0.1` loopback with strict reverse-proxy verification without bypassing Owner PIN/`userAuth`), rather than loosening `isPrivateLanIp()` globally.
3. **Android 14–16 `dataSync` Foreground Service Limit**:
   - Android 15+ enforces a cumulative 6-hour/24h quota for `FOREGROUND_SERVICE_TYPE_DATA_SYNC` and may restrict silent FGS starts from `BOOT_COMPLETED` on strict OEM ROMs; when OS denies background start, `BootCompletedReceiver` posts a 1-tap high-priority notification to resume CUYARA Core cleanly without losing the saved WhatsApp session.
4. **External Session Replacement (`440`) Semantics**:
   - When WhatsApp returns `440 connectionReplaced`, CUYARA Core intentionally pauses auto-reconnect while keeping `creds.json` and `creds.json.bak` intact so two sockets do not fight in a conflict loop; tap **Reconnect** when ready to reclaim the session locally.
5. **A4 PDF Printing on Android WebView**:
   - Desktop browsers render A4 HTML invoices via hidden `<iframe srcdoc>` (`printHtmlViaHiddenIframe`). Inside Android WebView, if a WebView client strips iframe print calls on certain OEM ROMs, fallback preview/download or Android native `PrintManager` integration may be helpful in a future native polish update.
6. **TCP Printer Private LAN Policy (RFC1918 + IPv6 ULA)**:
   - As hardened in `CORE-SECURITY-ACCESS-CONTROL-P1-01`, `TCP_LAN` thermal printers are strictly restricted to RFC1918 IPv4 (`10/8`, `172.16/12`, `192.168/16`) and IPv6 ULA (`fc00::/7` minus cloud metadata) destinations with all-record DNS validation and socket IP pinning; loopback (`127.0.0.1`, `::1`, `localhost`), link-local, multicast, CGNAT, and non-LAN public IPs are blocked.
7. **External Image Hosting Availability (`cdn.zass.in`)**:
   - `Zass CDN` (`https://cdn.zass.in/upload`) is an external third-party hosting endpoint; if unreachable, rate-limited, or requiring custom credentials in the future, upload fails cleanly without generating a fake URL, preserves the original image in `qr_preserved_media/`, and allows switching to any `custom` hosting provider via QR Maker settings or `CUYARA_IMAGE_HOST_*` env vars.
8. **WhatsApp Unmapped `@lid` Identifiers**:
   - When WhatsApp delivers an `@lid` without a `remoteJidAlt`/`participantAlt` or stored Baileys `lidMapping` PN entry, `PrivateChatForwarder` intentionally displays `Tidak tersedia` rather than guessing or inventing a phone number from `pushName`.
9. **Bundle Size Notice**:
   - Vite production bundle (`dist/assets/index-*.js`, ~3.1 MB un-split) triggers Vite's >500 KB chunk warning; pending WS4 `React.lazy()` code-splitting.

# CUYARA Core — Developer Source Repository (`itsmecuya/SC-CUYARA-Core`)

On-device Android WhatsApp automation platform &amp; All-in-One Business Center (`com.cuyara.core`, `arm64-v8a`) built with React 19 + TypeScript + Tailwind CSS, Node.js/Express + WebSocket + `@whiskeysockets/baileys` 7.0.2, and a native Kotlin Android host (`BotForegroundService`, Javet `6.0.4`, FFmpegKit `8.1.9`, Bluetooth Classic SPP &amp; TCP 9100 ESC/POS bridge).

> **Proprietary License Notice (`CCPL v1.0`):**  
> **CUYARA Core** is proprietary software — **Created and Founded by SURYA ALFARIZKY (`@ITSME.CUYA`)**. Public visibility of source code or release artifacts does **not** grant open-source rights to reuse, modify, decompile, commercially exploit, or redistribute this project. See [`LICENSE`](LICENSE) for full terms and [`NOTICE`](NOTICE) for third-party component attributions.
>
> **Strict Separation Policy:** `CUYARA Core` (`com.cuyara.core`, repos `itsmecuya/SC-CUYARA-Core` / `itsmecuya/CUYARA-Core`) is completely isolated from `CUYARA Lite` (`com.cuyara.lite`). Never share signing keystores, WhatsApp `auth_info_baileys` sessions, or user credentials between Core and Lite.
>
> **Distribution &amp; Developer Hub:**
> - **Public Distribution Repository:** [`itsmecuya/CUYARA-Core`](https://github.com/itsmecuya/CUYARA-Core) (user-facing README, assets, and changelog staged in [`docs/distribution/`](docs/distribution/README.md))
> - **Official Developer Hub:** [`itsmecuya.vercel.app`](https://itsmecuya.vercel.app/)
> - **Controlled Migration Manifest (`v1.2.0`):** [`docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`](docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md)

---

## Technical Architecture

| Layer | Key Modules | Purpose |
| :--- | :--- | :--- |
| **Android Native Host** | `android/app/src/main/java/com/cuyara/core/` | `MainActivity` (scoped runtime permissions incl. Android 12+ Bluetooth Nearby Devices &amp; opt-in location), `BotForegroundService` (`dataSync` + debounced `ConnectivityManager` callbacks), `LocalNodeRuntimeEngine` (Javet `6.0.4`), `BridgeShimInjector`, `AndroidBotBridgeHost` (`__CuyaraCoreNativeRpc` for RFCOMM SPP &amp; TCP ESC/POS printing). |
| **Core Backend &amp; WhatsApp** | `server/whatsappRuntime.ts`, `server/authManager.ts`, `server/userAuthManager.ts`, `server/connectionResilience.ts`, `server/runtimeIntelligence.ts`, `server/telemetryEventBus.ts`, `server/automationEngine.ts`, `server/forwardingCore.ts`, `server/openPluginHost.ts`, `server/localSecurityManager.ts`, `server/remoteControlManager.ts`, `server/geminiClient.ts` | Baileys 7.0.2 connection lifecycle (QR + Pairing Code), atomic `0600`+`fsync` session saves with `.bak` auto-heal &amp; anti-downgrade guard, network-aware `NETWORK_OFFLINE` recovery without re-pairing, non-destructive `startBot()`, fail-closed user &amp; LAN auth, `CoreTelemetryBus`, `IF`/`ELSE-IF`/`ELSE` automation engine, capability-scoped `node:vm` plugin host, AES-256-GCM config migration. |
| **Business Center Engine** | `server/businessTypes.ts`, `server/businessStoreEngine.ts`, `server/storeManager.ts`, `server/businessWhatsappHandler.ts`, `server/businessAiAssistant.ts` | Multi-store management, POS checkout + idempotency deduplication, WAL (`business-center.wal.jsonl`) + `.bak` recovery + exclusive transaction mutex, server-enforced RBAC (`OWNER`..`AUDITOR`), WhatsApp storefront, P&amp;L financial analytics, validated JSON Backup/Restore (`MERGE`/`REPLACE`). |
| **Thermal Printer &amp; Invoice** | `server/businessPrinterEngine.ts` | ESC/POS binary generator (`58MM`/`80MM`/`CUSTOM` columns, CP437 sanitization, `GS ( k` QR Code, auto-cut, cash drawer kick), HTML-escaped A4 invoice renderer, SSRF-protected LAN TCP `9100` dispatch, and print queue retry/ack. |
| **Frontend Console** | `src/components/`, `src/core/controlApiClient.ts`, `src/core/nativePrinterBridge.ts`, `src/core/posOfflineQueue.ts` | `React.lazy` code-split Obsidian Emerald Core UI (`#070B12` / `#0E1523` / `#10B981` / `#06B6D4`), guided `NETWORK_OFFLINE` &amp; recovery banners, POS with offline sync queue, Inventory, Orders &amp; Refunds, Printer &amp; Invoice Manager, RBAC &amp; Backup Restore. |

---

## Documentation &amp; Governance Index

| Category | Key Files |
| :--- | :--- |
| **Legal &amp; Governance** | [`LICENSE`](LICENSE) · [`NOTICE`](NOTICE) · [`SECURITY.md`](SECURITY.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) |
| **User &amp; Technical Guides** | [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) · [`docs/PLUGIN_DEVELOPER_GUIDE.md`](docs/PLUGIN_DEVELOPER_GUIDE.md) · [`docs/ANDROID-RELEASE-SIGNING.md`](docs/ANDROID-RELEASE-SIGNING.md) · [`docs/ASSET_IMAGE_CONFIG.md`](docs/ASSET_IMAGE_CONFIG.md) · [`docs/remote-relay/README.md`](docs/remote-relay/README.md) |
| **Public Distribution &amp; Migration** | [`docs/distribution/README.md`](docs/distribution/README.md) · [`docs/distribution/CHANGELOG.md`](docs/distribution/CHANGELOG.md) · [`docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`](docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md) |
| **Internal Development &amp; Audits** | [`docs/development/`](docs/development/PROJECT_STATUS.md) (`PROJECT_STATUS`, `DEVICE_TEST_PLAN`, `KNOWN_ISSUES`, `NEXT_TASKS`) · [`docs/audits/`](docs/audits/CORE_FULL_APPLICATION_AUDIT_REPORT.md) · [`docs/archive/`](docs/archive/GITHUB_SYNC_GUIDE_LITE_LEGACY.md) |

---

## Development &amp; Verification Commands

```bash
# 1. Install dependencies (authoritative lockfile: bun.lock; npm install also supported)
bun install --frozen-lockfile

# 2. TypeScript type-check (tsc --noEmit)
npm run lint

# 3. Run unit & integration test suites (sequential file concurrency)
npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts

# 4. Production frontend build & Android asset bundling (server-bundle.cjs, web/, project.zip)
npm run build
npm run bundle:android-assets
```

---

## Android Signing &amp; CI Workflow (`.github/workflows/ci-build.yml`)

- **Signing Scheme:** APK Signature Scheme v2 &amp; v3, `arm64-v8a` only, 16 KB ELF page-size aligned (`minSdk 26`, `targetSdk 36`, `versionCode = 1`, `versionName = "1.0.0"`).
- **Expected Release Certificate SHA-256 (enforced fail-closed by default in CI):**  
  `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`
- **Required GitHub Secrets (`itsmecuya/SC-CUYARA-Core`):**
  - `CUYARA_CORE_KEYSTORE_BASE64`: Base64-encoded PKCS12/JKS keystore (must NEVER be committed to Git)
  - `CUYARA_CORE_STORE_PASSWORD`: Keystore password
  - `CUYARA_CORE_KEY_ALIAS`: `cuyara-core`
  - `CUYARA_CORE_KEY_PASSWORD`: Key password
  - `CUYARA_CORE_RELEASE_TOKEN`: GitHub PAT (`contents: write` on `itsmecuya/CUYARA-Core`) for stable tag `vX.Y.Z` publishing &amp; public distribution asset sync (`docs/distribution/` → `itsmecuya/CUYARA-Core`)
- **Optional GitHub Secrets (Debug CI APK updates):** `CUYARA_CORE_DEBUG_KEYSTORE_BASE64`, `CUYARA_CORE_DEBUG_STORE_PASSWORD`, `CUYARA_CORE_DEBUG_KEY_ALIAS`, `CUYARA_CORE_DEBUG_KEY_PASSWORD`.

---

## Honest Current Verification Boundary

- **Verified in Node/Web Sandbox:** TypeScript compilation (`tsc --noEmit`), Vite production bundle, Android asset bundling (`server-bundle.cjs`, `web/`, `project.zip`), dependency vulnerability audit (`bun audit`), and full backend/core unit &amp; integration test suites (`src/core/*.test.ts`, `server/*.test.ts`).
- **Pending External CI / Physical Hardware:** Android Gradle Kotlin compilation &amp; APK packaging (`assembleDebug` / `assembleRelease` — no JDK/Android SDK in Linux container), R8 release minification verification (`isMinifyEnabled = false` at present), `apksigner` / 16 KB ELF verification in GitHub Actions, and physical Android pairing tests with real Bluetooth SPP &amp; TCP thermal printers.

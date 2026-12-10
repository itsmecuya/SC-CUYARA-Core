# CUYARA Core — Project Checkpoint

Single source of truth for resuming **CUYARA Core** (`com.cuyara.core`, `v1.0.0`, `versionCode = 1`) across AI Studio sessions, developer machines, and CI runners.

## 1. Architecture & Security Locks (Do Not Break)
- **Android Application ID**: `com.cuyara.core` (`com.cuyara.core.debug` for debug builds). Never merge or revert to `com.cuyara.lite`.
- **Storage & Secret Isolation**: App storage (`core_bot/`, `core_data/`, `core_downloads/`, host `data/core/`), keystore wrapper (`.keystore_core_master.enc`), and secret salt (`cuyara-core-secret-salt-v1`). Business Center persists atomically to `business-center.json`, `.bak`, and `business-center.wal.jsonl`.
- **Release Signing Identity**: Alias `cuyara-core`; expected Release certificate SHA-256 fingerprint:
  `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`.
  Configured strictly via `android/keystore.properties` (untracked) or `CUYARA_CORE_*` GitHub Actions Secrets.

## 2. Completed Implementation Inventory (Verified on Disk)
1. **Connection Resilience & Persistent WhatsApp Auth (`CORE-CONNECTION-RESILIENCE-01`)**:
   - `server/connectionResilience.ts`: Pure state resolvers (`resolveConnectionSessionState`, `resolveUnifiedConnectionState`), disconnect classifier (`LOGGED_OUT` 401 vs `SESSION_REPLACED` 440 vs `RESTART_REQUIRED` 515 vs `NETWORK_OUTAGE` vs `TRANSIENT_SOCKET`), bounded backoff curves (normal 2s→60s ±jitter, offline 30–60s), and atomic `0o600` + `fsyncSync` file writer.
   - `server/authManager.ts`: Serialized `saveWriteChain`, `clearEpoch` stale-write guard, `.bak` backup auto-heal (`restoreCredsFromBackupIfNeeded`), and anti-downgrade guard preventing unregistered overwrite of valid registered `creds.json`.
   - `server/whatsappRuntime.ts`: Non-destructive `startBot()` during `CONNECTING`/`RECONNECTING`/`NETWORK_OFFLINE`, continuous bounded reconnect loop past 12 attempts without wiping creds, debounced `notifyNetworkState()` / `recoverAfterNetworkChange()`, and dependency-injectable test probes (`createSocket`, `socketHealthProbe`, `networkConnectivityProbe`).
   - `server/runtimeIntelligence.ts`, `server/multiBotManager.ts`, `server/apiController.ts`: `NETWORK_LOSS` crash-loop exclusion, `waOfflineAccounts` metric, and `POST /api/bots/network-state` + `POST /api/bots/network-recovered`.
   - `android/.../BotForegroundService.kt`: Debounced dual-transition Android `ConnectivityManager` callbacks syncing offline/online transport transitions + initial ready-state sync with local Express server.
   - Native & UI Obsidian Emerald consistency: Replaced leftover `#E92E9A` magenta hues in Kotlin (`MainActivity.kt`, `AndroidNativeMediaBridge.kt`, `themes.xml`, `ic_launcher_*`) and React UI (`PulseStatusDot` cyan + `NETWORK_OFFLINE` guided status banners across Dashboard, Technical Drawer, System Control, Pairing, Multi-Bot, and Logs views).
2. **Master Roadmap Modules (6/6) + `CoreTelemetryBus`**:
   - `server/runtimeIntelligence.ts`, `server/telemetryEventBus.ts`, `server/automationEngine.ts`, `server/forwardingRouter.ts`, `server/openPluginHost.ts`, `server/localSecurityManager.ts`, `server/geminiClient.ts`.
3. **All-in-One Business Center (`CORE-BUSINESS-*`)**:
   - `server/businessTypes.ts`, `server/businessStoreEngine.ts`, `server/storeManager.ts`, `server/businessWhatsappHandler.ts`, `server/businessAiAssistant.ts`.
   - `src/components/BusinessStoreView.tsx`, `src/components/business/*`, `src/core/posOfflineQueue.ts`.
4. **Post-Business Hardening (`CORE-BUSINESS-HARDENING`)**:
   - `runExclusiveTransaction` mutex serializing concurrent mutating `/api/business/*` requests (`server/businessStoreEngine.ts`, `server/apiController.ts`).
   - Crash-safe SHA-256 WAL + unique tmp `fsyncSync` rename + `.bak` fallback + quarantine (`business-center.corrupt-<ts>.json`).
   - Non-double-restock guard (`order.stockRestocked`), branch/store isolation checks, fail-closed RBAC escalation blocking (`403 RBAC_ESCALATION_BLOCKED`), and validated JSON backup restore (`MERGE` / `REPLACE`).
5. **Thermal Printer 58/80mm/Custom/A4 & ESC/POS (`CORE-PRINTER-01/02`)**:
   - Backend: `server/businessPrinterEngine.ts`, `server/storeManager.ts`, `/api/business/printers/*` in `server/apiController.ts`.
   - Frontend: `src/core/nativePrinterBridge.ts`, `src/components/business/printerDispatchHelper.ts`, `src/components/business/BusinessPrinterTab.tsx`, POS checkout print modal, Order detail reprint/A4 preview, Settings JSON Backup Import/Restore & WAL warning banner.
   - Android Native: `AndroidManifest.xml` (`BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN` w/ `neverForLocation`, legacy `maxSdkVersion="30"`), `MainActivity.kt` runtime permission launcher, `AndroidBotBridgeHost.kt` (`getPrinterCapabilities`, `requestBluetoothPermission`, `listPairedBluetoothPrinters`, `testBluetoothPrinter`, `printBluetoothEscPos`, `printTcpEscPos`).
6. **Documentation, Visual Assets & Release CI (`CORE-DISTRIBUTION-DOCS-01`)**:
   - Developer root `README.md` (`itsmecuya/SC-CUYARA-Core`) kept technical with pointer to `docs/distribution/`.
   - User-facing `docs/distribution/README.md` + `docs/distribution/CHANGELOG.md` + `docs/distribution/assets/` (`brand/`, `banners/`, `screenshots/` with 10 real Chromium captures from `http://127.0.0.1:3000`, `features/`, `icons/`) staged for `itsmecuya/CUYARA-Core` using Obsidian Emerald Core palette (`#070B12`, `#0E1523`, `#131D2E`, `#10B981`, `#34D399`, `#06B6D4`), honest `VERIFIED` vs `TESTING` vs `PLANNED` badges, and zero leaked secrets/keys/internal paths.
   - `.github/workflows/ci-build.yml`: upgraded `publish-public-release` to source user-facing notes from `docs/distribution/CHANGELOG.md` and recursively sync `README.md`, `CHANGELOG.md`, and all `docs/distribution/assets/**` (`svg`/`png`/`jpg`/`webp`) to `itsmecuya/CUYARA-Core` with git-blob SHA deduplication.
7. **Critical Session Persistence, Auto-Reconnect & Boot Recovery (`CORE-SESSION-PERSISTENCE-RECOVERY-02`)**:
   - Fixed `WhatsAppBotRuntime.shutdown()` bug writing `stoppedByUser = true` alongside `desiredState = 'STARTED'`, added `loadPersistedLifecycle()` self-healing, and flushed pending `creds.json` + signal keys writes cleanly before socket teardown.
   - Added directory `fsync` (`fsyncDirectorySafe`), versioned `session-meta.json` (`schemaVersion: 2`), corrupt `creds.json` quarantine + `.bak` auto-heal, `SESSION_RESTORING` unified state & UI telemetry, DNS pre-check in `startBot()`, and `MultiBotManager` self-healing for offline/disconnected sessions.
   - Aligned `server/connectionNotifier.ts` with Section 7A `[CUYARA CORE — BOT ONLINE]` delivered to Owner & `628172300004` (deduped, idempotent per `recoveryEventKey`, bounded retries) alongside restored Phase 6 initial/6h Owner notice.
   - Upgraded Android `BootCompletedReceiver.kt`, `BotForegroundService.kt`, `AndroidManifest.xml`, `AppStorageLayout.kt`, `AndroidBotBridgeHost.kt`, and `MainActivity.kt` (`USER_UNLOCKED`, `KEY_DESIRED_RUNNING`, `onTaskRemoved`, expanded session scan, and high-priority debounced local notifications).
8. **Auto-Recovery, Start Bot Responsiveness & Auth State Accuracy (`CORE-AUTO-RECOVERY-AND-STATE-ACCURACY-03`) — IMPLEMENTED & TESTED**:
   - **Root Causes Resolved**:
     1. **Start Bot unresponsive while Reconnect worked**: UI buttons (`App.tsx`, `BotDashboardView.tsx`, `MultiBotView.tsx`) disabled Start Bot whenever `unifiedConnectionState === 'SESSION_RESTORING'` or `connectionState === 'CONNECTING'`; additionally `WhatsAppBotRuntime.startBot()` executed `networkConnectivityProbe()` (2.5s DNS lookup on `web.whatsapp.com`) even from `DISCONNECTED`/`ERROR`, stalling into `NETWORK_OFFLINE` without throwing while `reconnectBot()` opened the socket directly. Also stale `pairingSocketPendingCode` could linger after recovery.
     2. **False `Belum ada sesi` / `AUTH_SESSION_RESTORING` ambiguity**: `resolveAuthSessionStatus()` returned `AUTH_SESSION_RESTORING` even when `runtimeState === 'STOPPED' && connectionState === 'DISCONNECTED'` with saved creds; `StatusPrimitives.tsx`, `MultiBotView.tsx`, `TechnicalDrawer.tsx`, and `EncryptedBackupPanel.tsx` still checked raw `sessionExists` instead of `authSessionViewModel`.
     3. **Internet `OFF → ON` edge misses**: `WhatsAppBotRuntime.performNetworkRecovery()` returned `'HEALTHY'` on a half-dead `CONNECTING` socket (`ws.isOpen === false`), and Android `BotForegroundService.syncActiveNetworkNow()` wiped `validatedNetworks` whenever `cm.activeNetwork` switched to a newly connecting (not yet validated) transport.
   - **Changes Applied**:
     - `server/connectionResilience.ts`: `resolveAuthSessionStatus()` returns `AUTH_SESSION_RESTORING` only when actively `STARTING`/`RECONNECTING`/`CONNECTING` (or non-stopped/non-disconnected), returning `AUTH_SESSION_VALID` when registered creds exist before handshake start.
     - `server/whatsappRuntime.ts`: `startBot()` narrows DNS pre-probe to offline/waiting-network states (aligned with `openSocket()`), self-clears stale `pairingSocketPendingCode` when a registered session exists, and `performNetworkRecovery()` reopens stale closed `CONNECTING` sockets.
     - `src/core/authSessionViewModel.ts`, `src/App.tsx`, `src/components/BotDashboardView.tsx`, `src/components/MultiBotView.tsx`, `src/components/StatusPrimitives.tsx`, `src/components/TechnicalDrawer.tsx`, `src/components/EncryptedBackupPanel.tsx`: added `isStartBotButtonDisabled()`, surfaced informative offline notice after `Start Bot`, and unified all badges/tiles on `hasPersistedBotSession` + `resolveAuthSessionDisplay`.
     - `android/app/src/main/java/com/cuyara/core/service/BotForegroundService.kt`: rebuilt validated network snapshots across `cm.allNetworks`, preserved surviving secondary transport failover in `onCapabilitiesChanged`/`onLost`, and added watchdog mismatch heal when Android is online while Node reports `NETWORK_OFFLINE`/`ERROR`/`DISCONNECTED` in `STARTED` state.

## 3. Workspace Sandbox Constraints
- **No `.git` directory**: This AI Studio workspace snapshot does not contain `.git` (no local commit hash exists in this container). Sync modified files to your local clone of `itsmecuya/SC-CUYARA-Core` before committing/pushing.
- **No Android Toolchain**: JDK, Android SDK, `gradlew` wrapper JAR, `apksigner`, and release keystore `.jks` are absent in this Linux sandbox; Gradle APK builds were NOT run here and must run in GitHub Actions or local Android Studio.
- **Physical Device Verification Pending (`NOT VERIFIED`)**: Automated checks passed (`56/56` files, `287/287` cases via `npx tsx --test`), plus Vite production build (`dist/`) and `npm run bundle:android-assets` (`server-bundle.cjs` + `project.zip`), **but real APK Test A (Internet OFF/ON), Test B (HP Restart), and Dashboard reopen behavior MUST be verified on physical Android hardware before `RELEASE READY`**.
- **Public Distribution Sync Pending**: `docs/distribution/` is ready on disk, but `itsmecuya/CUYARA-Core` updates only once pushed from `SC-CUYARA-Core` or released via a stable `v*` tag.

# CUYARA Core — Project Checkpoint

Single source of truth for resuming **CUYARA Core** (`com.cuyara.core`, `v1.0.0`, `versionCode = 1`) across AI Studio sessions, developer machines, and CI runners.

## 1. Architecture & Security Locks (Do Not Break)
- **Android Application ID**: `com.cuyara.core` (`com.cuyara.core.debug` for debug builds). Never merge or revert to `com.cuyara.lite`.
- **Storage & Secret Isolation**: App storage (`core_bot/`, `core_data/`, `core_downloads/`, host `data/core/`), keystore wrapper (`.keystore_core_master.enc`), and secret salt (`cuyara-core-secret-salt-v1`). Business Center persists atomically to `business-center.json`, `.bak`, and `business-center.wal.jsonl`.
- **Release Signing Identity**: Alias `cuyara-core`; expected Release certificate SHA-256 fingerprint:
  `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`.
  Configured strictly via `android/keystore.properties` (untracked) or `CUYARA_CORE_*` GitHub Actions Secrets.

## 2. Completed Implementation Inventory (Verified on Disk)
1. **Master Roadmap Modules (6/6) + `CoreTelemetryBus`**:
   - `server/runtimeIntelligence.ts`, `server/telemetryEventBus.ts`, `server/automationEngine.ts`, `server/forwardingRouter.ts`, `server/openPluginHost.ts`, `server/localSecurityManager.ts`, `server/geminiClient.ts`.
2. **All-in-One Business Center (`CORE-BUSINESS-*`)**:
   - `server/businessTypes.ts`, `server/businessStoreEngine.ts`, `server/storeManager.ts`, `server/businessWhatsappHandler.ts`, `server/businessAiAssistant.ts`.
   - `src/components/BusinessStoreView.tsx`, `src/components/business/*`, `src/core/posOfflineQueue.ts`.
3. **Post-Business Hardening (`CORE-BUSINESS-HARDENING`)**:
   - `runExclusiveTransaction` mutex serializing concurrent mutating `/api/business/*` requests (`server/businessStoreEngine.ts`, `server/apiController.ts`).
   - Crash-safe SHA-256 WAL + unique tmp `fsyncSync` rename + `.bak` fallback + quarantine (`business-center.corrupt-<ts>.json`).
   - Non-double-restock guard (`order.stockRestocked`), branch/store isolation checks, fail-closed RBAC escalation blocking (`403 RBAC_ESCALATION_BLOCKED`), and validated JSON backup restore (`MERGE` / `REPLACE`).
4. **Thermal Printer 58/80mm/Custom/A4 & ESC/POS (`CORE-PRINTER-01/02`)**:
   - Backend: `server/businessPrinterEngine.ts`, `server/storeManager.ts`, `/api/business/printers/*` in `server/apiController.ts`.
   - Frontend: `src/core/nativePrinterBridge.ts`, `src/components/business/printerDispatchHelper.ts`, `src/components/business/BusinessPrinterTab.tsx`, POS checkout print modal, Order detail reprint/A4 preview, Settings JSON Backup Import/Restore & WAL warning banner.
   - Android Native: `AndroidManifest.xml` (`BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN` w/ `neverForLocation`, legacy `maxSdkVersion="30"`), `MainActivity.kt` runtime permission launcher, `AndroidBotBridgeHost.kt` (`getPrinterCapabilities`, `requestBluetoothPermission`, `listPairedBluetoothPrinters`, `testBluetoothPrinter`, `printBluetoothEscPos`, `printTcpEscPos`).
5. **Documentation & Release CI**:
   - Root source `README.md`, distribution `docs/distribution/README.md`, `docs/distribution/assets/cuyara-core-hero.svg`, `docs/distribution/assets/cuyara-core-architecture.svg`, and updated `.github/workflows/ci-build.yml` (SHA-256 certificate verification + public README/SVG sync on stable release).

## 3. Workspace Sandbox Constraints
- **No `.git` directory**: This AI Studio workspace snapshot does not contain `.git`. Sync modified source files to local clone of `itsmecuya/SC-CUYARA-Core` before pushing to GitHub.
- **No Android Toolchain**: JDK, Android SDK, `gradlew` wrapper JAR, `apksigner`, and release keystore `.jks` are absent in this Linux sandbox; Gradle APK builds run cleanly in GitHub Actions or local Android Studio.
- **No Hardware Peripherals**: Loopback mock TCP sockets verified ESC/POS bytes locally, while real Bluetooth SPP RFCOMM and LAN thermal printer hardware must be tested on physical Android devices.

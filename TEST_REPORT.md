# CUYARA Core — Test & Build Verification Report

## 1. Automated Verification Executed (Latest Run)

| Check | Command | Result | Scope & Notes |
|---|---|---|---|
| **TypeScript Typecheck** | `npm run lint` (`tsc --noEmit`) | **PASS (`0` errors)** | Full `src/`, `server/`, `server.ts`, and test files. |
| **Frontend Unit Tests** | `npx tsx --test --test-concurrency=1 src/core/*.test.ts` | **PASS (`53/53`)** | Analytics, API base, automation, Control Center, GitHub README, identity polish, media gallery, POS offline queue (`posOfflineQueue.test.ts`), release notifier, reliability bridge, runtime manager, scheduler, encrypted session backup, V2 adapter. |
| **Backend & Integration Tests** | `npx tsx --test --test-concurrency=1 server/*.test.ts` | **PASS (`219/219`)** | Auth, config migration, docx/pdf, Baileys runtime, Master Roadmap modules (`masterRoadmapModules.test.ts`), Business Center + hardening (`businessCenter.test.ts`), Thermal Printer ESC/POS + HTTP RBAC (`businessPrinter.test.ts`), local security, pairing recovery, lifecycle, contacts/media, plugins. |
| **Full Unified Regression Suite** | `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` | **PASS (`272/272`, `0` fail, `0` skip, `0` cancel)** | Combined full regression across core and server (~171.8s total execution). |
| **Vite Production Bundle** | `npm run build` | **PASS** | `vite v8.4.2`, `2483` modules transformed -> `dist/index.html`, CSS, JS bundle. |
| **Android Asset Bundling & Leak Scan** | `npm run bundle:android-assets` | **PASS** | Bundles `server-bundle.cjs`, `build-stamp.json` (`com.cuyara.core`, `1.0.0#1`), `android/app/src/main/assets/web/`, `android/app/src/main/assets/bot-runtime/docs/`, and `project.zip`, enforcing fail-closed check against `.jks`/`.keystore`/`.env` leaks. |
| **Live HTTP Runtime Check** | `curl` against local server (`http://127.0.0.1:3000`) | **PASS** | Verified `/api/health`, `/api/system/intelligence`, `/api/system/telemetry`, `/api/business/snapshot`, `/api/business/printers`, and RBAC `403` enforcement. |

## 2. Checks Blocked in Current Container (Must Run Outside Sandbox)
- **Android Gradle Build (`gradle assembleDebug`, `gradle assembleRelease`)**: **BLOCKED** — JDK, Android SDK, `android/gradlew` wrapper JAR, and `cuyara-core` signing keystore are unavailable in this container.
- **`apksigner` / `aapt2` / `readelf` 16 KB ELF Verification**: **BLOCKED** — Executed automatically inside `.github/workflows/ci-build.yml` on GitHub Actions Linux runners.
- **Physical Android + Real Printer Hardware Tests**: **NOT EXECUTED** — Co-install next to `com.cuyara.lite`, real Android RFCOMM SPP Bluetooth thermal printing (58/80mm), real Wi-Fi/LAN thermal ESC/POS printing, and WhatsApp live session pairing must be verified on real hardware.

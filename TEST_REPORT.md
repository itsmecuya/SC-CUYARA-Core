# CUYARA Core — Test & Build Verification Report

## 1. Automated Verification Executed (Latest Run)

| Check | Command | Result | Scope & Notes |
|---|---|---|---|
| **TypeScript Typecheck** | `npm run lint` (`tsc --noEmit`) | **PASS (`0` errors)** | Full `src/`, `server/`, `server.ts`, and test files. |
| **Frontend Unit Tests** | `npx --yes tsx --test --test-concurrency=1 src/core/*.test.ts` | **PASS (`53/53`)** | Analytics, API base, automation, Control Center (zero magenta check, v1.0.0 baseline), GitHub README, identity polish, media gallery, POS offline queue (`posOfflineQueue.test.ts`), release notifier, reliability bridge, runtime manager, scheduler, encrypted session backup, V2 adapter. |
| **Backend & Integration Tests** | `npx --yes tsx --test --test-concurrency=1 server/*.test.ts` | **PASS (`223/223`)** | Auth, connection resilience (`connectionResilience.test.ts`: atomic `0600` + `fsyncSync`, `.bak` auto-heal, anti-downgrade guard, prolonged offline wait + auto-recovery without re-pairing, non-destructive `startBot()`, `440`/`515`/`401` disconnect semantics, MultiBot isolation, HTTP `/api/bots/network-state` & `/api/bots/network-recovered`), continuous Phase 10 bounded backoff (`phase9_11.test.ts`), Master Roadmap modules, Business Center + WAL hardening, Thermal Printer ESC/POS + RBAC, local security, contacts/media, plugins. |
| **Full Unified Regression Suite** | `npx --yes tsx --test --test-concurrency=1 server/*.test.ts src/core/*.test.ts` | **PASS (`276/276`, `0` fail, `0` skip, `0` cancel)** | Combined full regression across `server/*.test.ts` and `src/core/*.test.ts` (~175.5s total execution). |
| **Vite Production Bundle** | `npm run build` | **PASS** | Production CSS/JS bundle under `dist/`. |
| **Android Asset Bundling & Leak Scan** | `npm run bundle:android-assets` | **PASS** | Bundles `server-bundle.cjs`, `build-stamp.json` (`com.cuyara.core`, `1.0.0#1`), `android/app/src/main/assets/web/`, `android/app/src/main/assets/bot-runtime/docs/`, and `project.zip`, enforcing fail-closed check against `.jks`/`.keystore`/`.env` leaks. |
| **Chromium Browser Inspection** | `playwright-cli` against `http://localhost:3000` (`1440x900` & `390x844`) | **PASS** | Verified Obsidian Emerald Core UI, Technical Inspector `Transport WA` tab, zero magenta theme leftovers, zero console/page errors, and zero horizontal overflow on mobile. |

## 2. Checks Blocked in Current Container (Must Run Outside Sandbox)
- **Android Gradle Build (`gradle assembleDebug`, `gradle assembleRelease`)**: **BLOCKED** — JDK, Android SDK, `android/gradlew` wrapper JAR, and `cuyara-core` signing keystore are unavailable in this container.
- **`apksigner` / `aapt2` / `readelf` 16 KB ELF Verification**: **BLOCKED** — Executed automatically inside `.github/workflows/ci-build.yml` on GitHub Actions Linux runners.
- **Physical Android + Real Network & Printer Hardware Tests**: **NOT EXECUTED** — Co-install next to `com.cuyara.lite`, real Wi-Fi ↔ Cellular network loss/restore via Android `ConnectivityManager`, Android Doze soak (`BotForegroundService`), Bluetooth RFCOMM SPP printing, and LAN TCP 9100 thermal printer receipt dispatch require physical Android hardware (`DEVICE_TEST_PLAN.md` Scenarios A–K).

# CUYARA Core — Test & Build Verification Report

## 1. Automated Verification Executed (Latest Run)

| Check | Command | Result | Scope & Notes |
|---|---|---|---|
| **TypeScript Typecheck** | `npm run lint` (`tsc --noEmit`) | **PASS (`0` errors)** | Full `src/`, `server/`, `server.ts`, and test files (including `CORE-03` fixes). |
| **Frontend Unit Tests** | `npx tsx --test src/core/*.test.ts` (`15` files) | **PASS (`57/57`)** | Added `shouldShowDisconnectAlertBanner` & `isIntentionalBotStop` regression test alongside analytics, API base, authSessionViewModel, automation, Control Center, GitHub README, identity polish, media gallery, POS offline queue, release notifier, reliability bridge, runtime manager, scheduler, encrypted session backup, V2 adapter. |
| **Backend & Integration Tests** | `npx tsx --test server/*.test.ts` (`41` files) | **PASS (`232/232`)** | Includes `CORE-FINAL-BUGFIX-01 Scenarios A–F` + `CORE-03` tests in `server/coreAutoRecovery03.test.ts` (Stop Bot dashboard clean + stale `lastError` cleanup, app close/reopen, phone reboot while `STOPPED`, Start Bot saved session restore, internet `OFF→ON` reconnect, phone reboot while `RUNNING`), plus all lifecycle, persistence, Business Center WAL hardening, Thermal Printer ESC/POS + RBAC, security, media, and plugin suites. |
| **Full Unified Regression Suite** | `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` (`56` files) | **PASS (`289/289`, `56/56` files, `0` fail, `0` skip)** | Executed sequentially after `npm run lint && npm run build && npm run bundle:android-assets`. |
| **Vite Production Bundle** | `npm run build` | **PASS** | Production CSS/JS bundle under `dist/` (`2484` modules). |
| **Android Asset Bundling & Leak Scan** | `npm run bundle:android-assets` | **PASS** | Built `server-bundle.cjs` (`17.17 MB`, SHA `9307d98347e19349...`), `build-stamp.json` (`com.cuyara.core`, `1.0.0#1`), `android/app/src/main/assets/web/`, `project.zip` (`107` entries), enforcing fail-closed check against `.jks`/`.keystore`/`.env` leaks. |
| **Live Browser Dashboard UI Verification** | Playwright Chromium (`playwright-cli` against `http://127.0.0.1:3000/?autostart=1`) | **PASS (`0` page errors)** | Verified normal load, intentional `STOPPED` + saved session shows zero `"Koneksi WhatsApp terputus"` / `"Peringatan / Error Terakhir"` strips (`"Bot dihentikan · Sesi tersimpan"` + `"Sesi Tersimpan — Siap Dijalankan"` displayed), and unexpected `DISCONNECTED` (`desiredState=STARTED`) still alerts accurately. |

## 2. Checks Blocked in Current Container (`NOT RUN` — Mandatory Outside Sandbox)
- **Android Gradle / Kotlin Compilation (`gradle assembleDebug`, `gradle assembleRelease`)**: **NOT RUN IN SANDBOX** — JDK, Android SDK, `apksigner`, and `cuyara-core` release keystore are absent in this Linux container. Must run via `.github/workflows/ci-build.yml` or local Android Studio.
- **`apksigner` / `aapt2` / `readelf` 16 KB ELF Verification**: **NOT RUN IN SANDBOX** — Executed in `.github/workflows/ci-build.yml` on GitHub Actions Linux runners.
- **Physical Android Real-Device Status**: **PRIOR `CORE-03` TESTS CONFIRMED BY USER; POST-FIX APK RE-CHECK PENDING** — User confirmed Internet `OFF→ON`, reboot while `RUNNING`, `Stop Bot`, reboot while `STOPPED`, and `Start Bot` / `Reconnect` without re-pairing; once the updated APK containing `CORE-FINAL-BUGFIX-AND-PUBLIC-RELEASE-01` is built in CI/Android Studio, verify `Stop Bot` → Dashboard reopen → reboot Dashboard clean before publishing `v1.0.0`.


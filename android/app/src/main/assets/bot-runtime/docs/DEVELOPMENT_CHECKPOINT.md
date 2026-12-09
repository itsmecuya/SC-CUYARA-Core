# CUYARA Lite — Development Checkpoint

> **Purpose**: Single source of truth for workspace continuation across AI Studio / GitHub sessions without restarting the project or re-auditing resolved features.

## 1. Application Identity & Repositories
- **App Name**: CUYARA Lite
- **Package ID**: `com.cuyara.lite` (Debug suffix: `.debug`)
- **Previous Public Release Baseline**: `1.0.0` (`versionCode = 5`, migrated target repo `itsmecuya/CUYARA-Lite`, originally published under previous owner `itsme-cuya`)
- **Promoted Stable Release Target**: `1.1.0` (`versionCode = 7`, promoted from `1.1.0-rc.1` Build `6`, in-place upgrade compatible)
- **Canonical Release Artifact Name**: `CUYARA.Lite.v1.1.0.7.apk`
- **Development Repository**: `https://github.com/itsmecuya/SC-CUYARA-Lite` (branch `main`, base commit `afe924dd881283345fd996b3ffba623c814bde7a`)
- **Public Release Repository**: `https://github.com/itsmecuya/CUYARA-Lite` (`https://github.com/itsmecuya/CUYARA-Lite/releases`, tag target `v1.1.0`)
- **Developer**: SURYA ALFARIZKY (`@ITSME.CUYA`)
- **Runtime Architecture**: Android Kotlin WebView + `BotForegroundService` + embedded Node.js (Javet 6.0.4 ARM64) + `@whiskeysockets/baileys` 7.0.2 + Express REST/WS on `127.0.0.1` + optional Node VPS multi-user mode.

---

## 2. Active Milestone State (`CUYARA-LITE-STABLE-RELEASE-1.1.0`)

| Phase | Scope | Implementation Status | Verification Status |
|---|---|---|---|
| **Tahap 1–5** | Direct Dashboard entry + Pairing route, GitHub In-App Update + `AppUpdateManager.kt`, `#sa` & `#pdf` repair, Static & Local EMVCo Dynamic QRIS (`#qris`), beginner UX polish | Completed | Preserved & verified within full regression suite |
| **Phase 1–6** | Private Chat Forwarder (multi-dest + edit), **Personal Tools** (`#jadwal` Scheduler, `#ingat`/`#todo` Reminder & To-Do, `#save`/`#vault` Personal Vault — zero Gemini key), Dashboard **Feature Readiness Matrix** | Completed | Verified in full regression suite |
| **Phase 9–11 & CI Security** | Flexible command trigger (`PREFIX_OPTIONAL`, `#`/`.`/`/`/`!`, anti-false-positive), reconnect recovery (`backoff + jitter`, `network-recovered`), official WhatsApp privacy, Welcome Popup dismissal decoupling, `.github/workflows/ci-build.yml` leak scans & fail-closed `verifyBundledAssetsSecurity()` | Completed | Verified via unit/integration tests & asset security scans |
| **CUYARA-COMPLETE-GROUP-AUTOMATION-SUITE-01** | 34-feature `CUYARA_FEATURE_REGISTRY`, `GroupAutomationManager` (`Global < Account < Group < Feature`), 14 REST endpoints, `GroupManagementCenterPanel.tsx`, AES-256-GCM Local ChatBackup, Javet non-ICU regex safety | Completed | Verified via `groupAutomationSuite.test.ts` & full suite |
| **CUYARA-ADVANCED-GROUP-INTELLIGENCE-01** | Six Group Intelligence scopes (`Reliability & Capability Center`, `Advanced Audit & Recovery`, `Multi-Account Automation Manager`, `Smart Moderation Intelligence`, `Visual Automation Builder`, `Advanced Group Dashboard`), `effectivePolicy` isolation, Bun-to-npm `.env.example` cleanup | Completed | Verified via `groupIntelligence.test.ts` & full suite |
| **CUYARA-LITE-STABLE-RELEASE-1.1.0** | Promoted `1.1.0-rc.1` (Build 6) → stable `1.1.0` (Build 7) across `android/app/build.gradle.kts`, `src/core/releaseNotifier.ts`, `AppUpdateManager.kt`, `cuyara-welcome.json`, `build-stamp.json`, and all UI surfaces (`App`, `AboutView`, `BotDashboardView`, `GitHubPage`, `WelcomePopupModal`, `UpdateAvailableModal`); removed RC/beta badges automatically via stable SemVer; configured `.github/workflows/ci-build.yml` for canonical `CUYARA.Lite.v1.1.0.7.apk` artifact + `.sha256`; updated `README.md`, `README-RILIS.MD`, `CHANGELOG.md`, and `docs/*` | **DONE (Source & Assets Ready for Sync)** | Automated checks PASS (`npm run lint`, `npm run build`, `npm run bundle:android-assets`, security leak scan `0`, `253/253` tests PASS); physical device & live WhatsApp verification **confirmed complete & safe by project owner** (not automated AI Studio tests) |
| **CUYARA-GITHUB-IDENTITY-MIGRATION-01** | Migrated all active GitHub owner references from old username `itsme-cuya` to `itsmecuya` (2026-12-09) across source (`releaseNotifier.ts`, `githubReadme.ts`, `botBridge.ts`, `App.tsx`, UI views, `whatsappRuntime.ts`, `qrPdfPlugin.ts`), Android Kotlin (`AppUpdateManager.kt` `/itsmecuya/cuyara-lite/releases/download/`, `AndroidBotBridgeHost.kt`), `index.html`, `metadata.json`, `cuyara-welcome.json`, unit/server tests, documentation (`README.md`, `README-RILIS.MD`, `BRANDING_SPEC.md`, `docs/*`, sync/deploy/roadmap guides), and regenerated `bot-runtime/`, `web/`, and `project.zip`; preserved `com.cuyara.lite`, `1.1.0` (`versionCode = 7`), signing certificate fingerprint, personal developer identity (`SURYA ALFARIZKY`, `@ITSME.CUYA`, YouTube `@ITSME-CUYA`, Instagram/Trakteer `itsme.cuya`, Saweria `halocuya`, WhatsApp community), and historical CI run archive | **DONE (Workspace Ready for Sync)** | Workspace grep (`0` active `itsme-cuya` hits; only intentional historical record & migration note retained), `npm run lint`, `npm run build`, `npm run bundle:android-assets`, security leak scan (`0`), and `253/253` unit/server tests PASS; live GitHub API checked: `itsmecuya/SC-CUYARA-Lite` HTTP `200`, `itsmecuya/CUYARA-Lite` HTTP `404` (public release repo must be created/verified before publishing `v1.1.0`) |

---

## 3. Truthful Verification Matrix
- **DONE / PASS (Verified in Workspace After Stable Promotion)**:
  - `npm run lint` (`tsc --noEmit`) — exit code `0`
  - `npm run build` (`vite build`) — exit code `0`
  - `npm run bundle:android-assets` (`android/app/src/main/assets/bot-runtime/server-bundle.cjs`, `build-stamp.json` with `appVersionName: "1.1.0"`, `appVersionCode: 7`, `android/app/src/main/assets/web/`, `project.zip`, plus fail-closed `verifyBundledAssetsSecurity`) — exit code `0`
  - Security leak scan across `android/app/src/main/assets/` and `project.zip` — `0` forbidden keystores/properties/envs/secrets found
  - `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` — full regression suite PASS (`253/253`, `0` failed, `0` skipped)
  - Owner-confirmed physical verification: physical Android device and live WhatsApp testing reported completed and safe by the project owner prior to `1.1.0` promotion (recorded per owner confirmation, not executed inside this AI Studio container).
- **BLOCKED (Environment Limitation in AI Studio Container)**:
  - `gradle assembleDebug` / `gradle assembleRelease` & signed `CUYARA.Lite.v1.1.0.7.apk` build: Android SDK, Gradle binary, and the permanent release keystore (`273a5e0f60529062b0a81863138ca2463b4914d406b2d1057be809be8fe075fe`) are not present in this Linux web container.
  - Direct GitHub push / tag / release creation from container: imported workspace has no `.git` metadata or GitHub credentials.
- **PENDING (Next Required Actions After Sync)**:
  1. Owner runs **Save → Pull Changes → Sync** to `itsmecuya/SC-CUYARA-Lite` (`main`) with commit message `fix: migrate GitHub identity from itsme-cuya to itsmecuya`.
  2. GitHub Actions (`CUYARA Lite CI & Android Build`) builds Debug APK + signed Release APK (`CUYARA.Lite.v1.1.0.7.apk`) verified against permanent certificate SHA-256 `273a5e0f60529062b0a81863138ca2463b4914d406b2d1057be809be8fe075fe`, ARM64 ABI, and 16 KB ELF alignment.
  3. Ensure public release repository `https://github.com/itsmecuya/CUYARA-Lite` exists and is public (currently returned HTTP `404` on live check).
  4. Only after signed Release APK `1.1.0` (`versionCode = 7`) passes CI verification: publish tag `v1.1.0` (`CUYARA Lite v1.1.0`) to `itsmecuya/CUYARA-Lite` with `CUYARA.Lite.v1.1.0.7.apk` + `.sha256` (preserving `v1.0.0`, never uploading RC/old APKs).

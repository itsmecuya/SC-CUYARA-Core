# CUYARA Core — Development Checkpoint

> **Purpose**: Single source of truth for **CUYARA Core** (`com.cuyara.core`) workspace continuation across AI Studio / GitHub sessions.

## 1. Application Identity & Target Repositories
- **App Name**: `CUYARA Core`
- **Android Package / Application ID**: `com.cuyara.core` (Debug suffix: `.debug` -> `com.cuyara.core.debug`)
- **Version Baseline**: `1.0.0` (`versionCode = 1`)
- **Source Repository**: `https://github.com/itsmecuya/SC-CUYARA-Core` (branch `main`)
- **Public Release Repository (Pending Creation)**: `https://github.com/itsmecuya/CUYARA-Core`
- **Designated Release Keystore Alias**: `cuyara-core` (managed strictly via untracked `android/keystore.properties` or `CUYARA_CORE_*` CI secrets; never stored in repo)
- **Developer**: `SURYA ALFARIZKY` (`@ITSME.CUYA`)
- **Independent Sibling App (Unmodified)**: `CUYARA Lite` (`com.cuyara.lite`, `itsmecuya/SC-CUYARA-Lite`, `itsmecuya/CUYARA-Lite`, v1.1.0 Build 7 commit `dc2dea38d3794d0c80e25a57ab4812da7afc32b4`).

---

## 2. Active Milestone State (`CORE-FOUNDATION-01` & `CORE-CONTROL-CENTER-01`)

| Milestone / Workstream | Scope | Implementation Status | Verification Status |
|---|---|---|---|
| **`CORE-FOUNDATION-01`: Identity, Storage, Crypto & Signing Separation** | Renamed all 16 Kotlin sources & manifests to `com.cuyara.core`; isolated directories (`core_bot/`, `core_data/`, `core_downloads/`, `data/core/`), keystore wrapper (`.keystore_core_master.enc`), crypto salt (`cuyara-core-secret-salt-v1`), `server/configMigration.ts` (`CUYARA_CORE_CONFIG_MIGRATION_V1`), and `CUYARA_CORE_*` Gradle/CI signing (`cuyara-core`). | **Done** | TypeScript `npm run lint` (`0` errors), `260/260` tests PASS (`server-bundle.cjs` generated); Gradle/`apksigner` **BLOCKED** in sandbox (no JDK/Android SDK/keystore) |
| **`CORE-CONTROL-CENTER-01`: Obsidian Emerald Core Design System** | Locked & applied **Obsidian Emerald Core** (`src/core/designTokens.ts`, `src/components/CorePrimitives.tsx`, `#070B12` canvas, `#0E1523` surface, `#131D2E` elevated, `#10B981` emerald primary, `#06B6D4` cyan telemetry, zero Lite `#E92E9A` pink). | **Done** | Verified via `npm run lint`, `src/core/coreControlCenter.test.ts`, Vite production build, and Chromium headless render (`bodyBg=rgb(7, 11, 18)`) |
| **`CORE-CONTROL-CENTER-01`: Dashboard, Beginner Mode & Technical Drawer** | Live telemetry `BotDashboardView.tsx`, Progressive Disclosure (`BEGINNER` / `ADVANCED` in `corePreferences.ts` + `App.tsx` + `OnboardingGuideModal.tsx`), and 5-tab `TechnicalDrawer.tsx` (`runtime`, `whatsapp`, `plugins`, `bridge`, `reliability`) with honest bridge/reliability status and `12` max reconnect parity. | **Done** | Verified in headless Chromium against live `http://127.0.0.1:3000` Express server (zero `pageerror`, zero API `5xx`) |
| **`CORE-CONTROL-CENTER-01`: Runtime Control, Multi-Bot, Pairing & Plugins** | `SystemControlView.tsx` (Monitor & Analytics with loading/retry guards), `MultiBotView.tsx`, `PairingSessionView.tsx` (QR + 8-digit pairing), `PluginEcosystemView.tsx` (`1.0.0` version alignment), `AutomationStudioView.tsx`, `SchedulerBroadcastView.tsx`, `GroupManagementCenterPanel.tsx`. | **Done** | Verified in headless Chromium + `260/260` backend/core test suite |
| **`CORE-CONTROL-CENTER-01`: Activity Monitor, Terminal Console, Recovery, Settings & Encrypted Migration UI** | `ActivityRecoveryPanel.tsx` (WIB timestamps via `timeFormat.ts`, error boundary on probe/reconnect, `12` reconnect limit), `LogsBridgeView.tsx` (interactive CLI prompt `onExecuteCommand={handleExecuteCommand}` + `#menu`/`#status`/`#ping`/`#fitur` + `CommandExecutionResult`), `CoreSettingsPanel.tsx`, and `EncryptedConfigMigrationPanel.tsx` (`/api/bot/migration/{export,preview,import}`). | **Done** | Verified in headless Chromium (`#status` CLI execution, migration UI) + live API round-trip (`#menu`, AES-256-GCM export/preview) |
| **`CORE-GITHUB-IDENTITY-AUDIT-01` & `CORE-GITHUB-SETUP-01`** | Fixed all `33` source/doc/test/Kotlin/CI occurrences of typo `itsmeecuya` -> `itsmecuya` (verified `0` remaining hits across source & generated bundles); initialized local Git on branch `main` with remote `origin -> https://github.com/itsmecuya/SC-CUYARA-Core.git`. | **Done (Local)** | `itsmecuya/SC-CUYARA-Core` confirmed HTTP `200`; `itsmecuya/CUYARA-Core` HTTP `404`; push & public repo creation require owner auth |

---

## 3. Truthful Verification Matrix (Current Workspace)
- **PASS / VERIFIED IN WORKSPACE**:
  - **GitHub Identity Audit**: `0` occurrences of `itsmeecuya` across source, Kotlin, tests, docs, `dist/`, `android/app/src/main/assets/web/`, and `server-bundle.cjs`; zero stale Lite runtime bleed in generated assets.
  - **`npm run lint` (`tsc --noEmit`)**: **PASS (`0` errors)**.
  - **`npm run build` (`vite build`)**: **PASS** (`dist/index.html`, `dist/assets/index-DUMJb6sf.css`, `dist/assets/index-Bo88wiM1.js`, `2470` modules transformed).
  - **`npm run bundle:android-assets`**: **PASS** — generated Core v1.0.0 `server-bundle.cjs` (`17,566,964` bytes / `16.75 MB`, sha256 `1e91c921b877dc3a...`), `build-stamp.json` (`com.cuyara.core`, `1.0.0#1`), `android/app/src/main/assets/web/`, and `project.zip` (`97` entries, `5432.3 KB`), with fail-closed security check (`0` leaked keystores/secrets).
  - **`npx --yes tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts`**: **260/260 PASS (`0` failed, `0` skipped, `0` cancelled)**.
  - **Browser E2E (`CORE-BROWSER-VERIFICATION-01`)**: Headless Chromium verified all **14 Control Center areas** (Dashboard, Beginner Guided Mode, Advanced Technical Drawer, Runtime Monitor, Analytics, WhatsApp Account Manager, QR & Pairing Code UI, Plugin & Automation Center, Activity Monitor, Terminal & Command Execution `#status`, Logs, Error & Recovery, Settings, Encrypted Config Migration), mobile viewport `390x844` (`horizontalOverflow=false`), zero `pageerror`, zero API `5xx`; live `/api/bot/commands/execute` (`#menu`) and `/api/bot/migration/{export,preview}` verified `200 OK`. *(Only console 404s were expected GitHub API lookups for the not-yet-created `itsmecuya/CUYARA-Core` public repo.)*
- **BLOCKED / PENDING OUTSIDE SANDBOX**:
  - **GitHub Remote Push & Public Repo Creation**: No GitHub CLI/PAT in container; owner must push `main` to `itsmecuya/SC-CUYARA-Core`, create public repo `itsmecuya/CUYARA-Core`, and configure `CUYARA_CORE_*` signing secrets.
  - **Android Gradle Build, Signing (`cuyara-core`) & 16 KB Check (`CORE-ANDROID-VERIFICATION-01`)**: **BLOCKED in sandbox** (no JDK/`JAVA_HOME`, no Android SDK, no `android/gradlew` JAR, no `apksigner`, and no `cuyara-core` keystore). Ready to run in GitHub Actions or local Android Studio/SDK environment, followed by physical Android co-install testing alongside `com.cuyara.lite`.

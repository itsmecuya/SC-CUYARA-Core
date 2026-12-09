# CUYARA Core — Development Checkpoint

> **Purpose**: Single source of truth for **CUYARA Core** (`com.cuyara.core`) workspace continuation across AI Studio / GitHub sessions.

## 1. Application Identity & Target Repositories
- **App Name**: `CUYARA Core`
- **Android Package / Application ID**: `com.cuyara.core` (Debug suffix: `.debug` -> `com.cuyara.core.debug`)
- **Version Baseline**: `1.0.0` (`versionCode = 1`)
- **Target Source Repository (NOT created yet)**: `https://github.com/itsmeecuya/SC-CUYARA-Core` (branch `main`)
- **Target Public Release Repository (NOT created yet)**: `https://github.com/itsmeecuya/CUYARA-Core`
- **Designated Release Keystore Alias**: `cuyara-core` (managed strictly via untracked `android/keystore.properties` or `CUYARA_CORE_*` CI secrets; never stored in repo)
- **Developer**: `SURYA ALFARIZKY` (`@ITSME.CUYA`)
- **Independent Sibling App (Unmodified)**: `CUYARA Lite` (`com.cuyara.lite`, `itsmecuya/SC-CUYARA-Lite`, `itsmecuya/CUYARA-Lite`, v1.1.0 Build 7 commit `dc2dea38d3794d0c80e25a57ab4812da7afc32b4`).

---

## 2. Active Milestone State (`CORE-FOUNDATION-01`)

| Workstream | Scope | Implementation Status | Verification Status |
|---|---|---|---|
| **Identity & Package Isolation** | Renamed all 16 Kotlin sources & manifests to `com.cuyara.core`; isolated notification channel (`cuyara_core_runtime`), FileProvider (`${applicationId}.fileprovider`), Intent actions (`com.cuyara.core.action.*`), JS bridge (`__CuyaraCoreSystemBridge`), native RPC (`__CuyaraCoreNativeRpc`), frontend metadata (`metadata.json`, `index.html`), and backend identifiers (`1.0.0`, Build `1`). | **Done** | Verified via TypeScript `tsc --noEmit`, grep identity scan, and unit/server test suites |
| **Storage, Session & Crypto Separation** | Isolated Android directories (`filesDir/core_bot`, `core_data`, `core_downloads`), host workspace (`data/core`), keystore wrapper (`.keystore_core_master.enc`), and `SecretCrypto` salt (`cuyara-core-secret-salt-v1`). Zero sharing or reading of Lite sessions. | **Done** | Verified in unit/server tests and path-isolation audits; on-device Android storage creation pending authorized build |
| **Encrypted Config Migration** | Added `server/configMigration.ts` (`CUYARA_CORE_CONFIG_MIGRATION_V1`, AES-256-GCM + scrypt) and `/api/bot/migration/{export,preview,import}`. Rejects WhatsApp session keys (`auth_info_baileys`, `creds`, Noise/PreKeys), tokens, and API keys; supports 1-way Lite `CUYARA_ENC_BACKUP_V1` import with conflict preview and 4 merge strategies. | **Done** | Verified via `server/configMigration.test.ts` and `npm run lint` |
| **Signing & CI Pipeline Separation** | Migrated `android/app/build.gradle.kts`, `android/keystore.properties.example`, and `.github/workflows/ci-build.yml` to `CUYARA_CORE_*` variables/secrets and key alias `cuyara-core` with fail-closed Release guards and zero Lite fallback. | **Done** | Verified via `server/fix007RuntimeAndSigning.test.ts` and secret-file absence checks; actual `apksigner` APK verification **PENDING** authorized build |
| **UI/UX Proposal, Migration Matrix & Runtime Map** | Delivered `docs/UI_UX_PROPOSAL.md` with 5-category feature migration matrix, 8-layer Android runtime & recovery map, 9-area Control Center architecture, and 3 theme options awaiting user approval (dark-console baseline kept interim). | **Done** | Documented truthfully; final Core theme intentionally unlocked pending owner approval |

---

## 3. Truthful Verification Matrix (`CORE-FOUNDATION-01`)
- **DONE / PASS (Executed in Workspace)**:
  - `npm run lint` (`tsc --noEmit`) — verify 0 type errors across frontend & backend.
  - `npx --yes tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` — full TypeScript test suite on Core modules, API routing, migration encryption/conflict resolution, Gradle/CI config invariants, and Android Kotlin source contracts.
  - Security & identity audits (`grep` for stray Lite references and `find` for `.jks`/`.keystore`/`.p12`/`.pfx`/`keystore.properties` files = 0).
- **INTENTIONALLY NOT EXECUTED IN THIS STAGE (Per Scope Rules)**:
  - `npm run build`, `npm run bundle:android-assets`, `gradle assembleDebug`, `gradle assembleRelease`, GitHub repository creation, and `git push`/tag creation were **NOT** run during `CORE-FOUNDATION-01`.
  - Consequence: `android/app/src/main/assets/` (`server-bundle.cjs`, `build-stamp.json`, `web/`, `project.zip`) still contains pre-existing Lite v1.1.0 bundled artifacts until an authorized build/bundle step is approved in Stage 2+.
- **PENDING REAL-WORLD VERIFICATION**:
  1. Owner approval on `docs/UI_UX_PROPOSAL.md` theme selection & confirmation of target repo slug (`itsmeecuya` vs `itsmecuya`).
  2. Creating `itsmeecuya/SC-CUYARA-Core` & `itsmeecuya/CUYARA-Core` and configuring `CUYARA_CORE_*` GitHub Secrets (with alias `cuyara-core`).
  3. Running `npm run build`, `npm run bundle:android-assets`, Debug/Release APK compilation + `apksigner` check, and physical Android device testing (co-install alongside `com.cuyara.lite`, crash recovery, network recovery, reboot policy).

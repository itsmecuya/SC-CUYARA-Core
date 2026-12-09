# CUYARA Core

On-device Android WhatsApp automation platform (`com.cuyara.core`, `arm64-v8a`) combining a native Kotlin Android host (`BotForegroundService`, Javet `6.0.4` embedded Node.js runtime, FFmpegKit `8.1.9`) with a React + TypeScript control console, Express REST/WS API, `@whiskeysockets/baileys` 7.0.2, and encrypted config migration.

> **Foundation Stage Notice (`CORE-FOUNDATION-01`):** CUYARA Core is initialized from the stable CUYARA Lite v1.1.0 baseline (`commit dc2dea38d3794d0c80e25a57ab4812da7afc32b4`) with completely isolated application identity, storage, session directories, signing variables, and encrypted config migration. Pre-compiled Android bundle assets (`android/app/src/main/assets/`), APK compilation, and physical device testing await authorization in subsequent stages.

- **Application Name**: `CUYARA Core`
- **Target Application ID**: `com.cuyara.core` (Debug: `com.cuyara.core.debug`)
- **Kotlin Namespace**: `com.cuyara.core`
- **Foundation Version**: `1.0.0` (`versionCode = 1`)
- **Target Release Artifact**: `CUYARA.Core.v1.0.0.1.apk` (`arm64-v8a`, 16 KB ELF page-size aligned, APK Signature v2 & v3, keystore alias `cuyara-core`)
- **Target Source Repository (not yet created)**: `https://github.com/itsmeecuya/SC-CUYARA-Core` (`main`)
- **Target Public Releases Repository (not yet created)**: `https://github.com/itsmeecuya/CUYARA-Core`
- **Developer**: **SURYA ALFARIZKY** (`@ITSME.CUYA`)

## Key Foundation Architecture

1. **Full Co-Install Isolation from CUYARA Lite (`com.cuyara.lite`)**:
   - Separate Android application ID, Kotlin package `com.cuyara.core.*`, notification channel (`cuyara_core_runtime`), FileProvider authority (`${applicationId}.fileprovider`), Android intent actions (`com.cuyara.core.action.*`), WebView bridge (`__CuyaraCoreSystemBridge`), and native RPC (`__CuyaraCoreNativeRpc`).
   - Independent storage paths (`filesDir/core_bot/`, `filesDir/core_data/`, `filesDir/core_downloads/`, host `data/core/`) and isolated cryptographic wrappers (`.keystore_core_master.enc`, `cuyara-core-secret-salt-v1`). Never reads or copies Lite WhatsApp sessions.
2. **Encrypted Configuration & Workflow Migration (`CUYARA_CORE_CONFIG_MIGRATION_V1`)**:
   - Implemented in `server/configMigration.ts` and exposed at `/api/bot/migration/{export,preview,import}` using AES-256-GCM + scrypt key derivation.
   - Allows exporting/importing Core settings, priority/alert lists, templates, profiles, forwarding rules, declarative workflows, and plugin settings while strictly rejecting WhatsApp sessions (`auth_info_baileys`, `creds`), PINs, tokens, or API keys.
   - Supports one-way import from CUYARA Lite encrypted config backups (`CUYARA_ENC_BACKUP_V1`) with conflict preview and resolution strategies (`SKIP_EXISTING`, `OVERWRITE`, `RENAME_DUPLICATES`, `REPLACE_ALL`).
3. **Core Release Signing Separation**:
   - Configured in `android/app/build.gradle.kts` and `.github/workflows/ci-build.yml` using dedicated `CUYARA_CORE_*` environment variables and GitHub Secrets with alias `cuyara-core`, fail-closed Release signing guards, and zero hardcoded secrets or fallback to Lite keys.
4. **Control Center & Core Capabilities**:
   - Preserves the modular Core runtime engine (`RuntimeLifecycleSupervisor`, `RuntimeRecoveryCoordinator`), Multi-Bot isolation, Group Automation Suite (34 features), Group Intelligence, Personal Tools (`#jadwal`, `#ingat`, `#todo`, `#save`, `#vault`), Media/Sticker/PDF/QR engines, Business Store, and Diagnostics.
   - See `docs/UI_UX_PROPOSAL.md` for the 5-category feature migration matrix, Android runtime/recovery map, and 3 UI/UX design proposals awaiting owner approval.

## Workspace Checks (No-Build Foundation Stage)

```bash
npm run lint
npx --yes tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts
```

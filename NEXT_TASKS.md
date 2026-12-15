# CUYARA Core — Next Tasks

## Immediate Actions Required by Project Owner (Outside Sandbox)

1. **Proceed to Remaining P2 Audit Remediation (`CORE-SECURITY-P2-01`)**:
   - Address remaining **P2** findings from `project-docs/audits/CORE_FULL_APPLICATION_AUDIT_REPORT.md` (upload/XLSX parser bounds, dead UI cleanup, and asset hygiene) before release packaging.

2. **Sync Workspace Files to Git (`itsmecuya/SC-CUYARA-Core`)**:
   - Copy modified/created files (including P0 and P1 security changes) into your local clone of `https://github.com/itsmecuya/SC-CUYARA-Core` (`main` branch, baseline `d491794a9e9c`).
   - Run `npm run build && npm run bundle:android-assets` locally or via CI so `android/app/src/main/assets/{web,bot-runtime}` include all P0 & P1 updates and `embeddedRuntime.test.ts` / `fix007RuntimeAndSigning.test.ts` pass completely.
   - Verify `.gitignore` keeps `data/`, `.env`, `android/keystore.properties`, and Baileys sessions untracked.
   - Commit checkpoint and push to `origin main`. *(Do NOT create a `v*` release tag yet until P2 remediation, CI Debug/Release APKs, and device checks pass.)*

3. **Prepare Public Release Repository & Signing Secrets**:
   - Create public repository `https://github.com/itsmecuya/CUYARA-Core` if not yet created.
   - Ensure the permanent `cuyara-core` release keystore matches SHA-256 fingerprint:
     `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`
   - Configure GitHub Secrets in `itsmecuya/SC-CUYARA-Core`:
     - `CUYARA_CORE_KEYSTORE_BASE64`
     - `CUYARA_CORE_STORE_PASSWORD`
     - `CUYARA_CORE_KEY_ALIAS` (`cuyara-core`)
     - `CUYARA_CORE_KEY_PASSWORD`
     - `CUYARA_CORE_RELEASE_TOKEN` (fine-grained PAT with write access to `itsmecuya/CUYARA-Core`)
     - Optional persistent debug secrets (`CUYARA_CORE_DEBUG_*`).

4. **Run Android CI / Gradle Verification & Verify APK Checksum / Signature**:
   - Trigger GitHub Actions workflow `.github/workflows/ci-build.yml` when ready (`main` push or `workflow_dispatch` with `require_release_signing: true`).
   - Confirm Debug and signed Release APKs (`CUYARA.Core.v1.0.0.1.apk` + `.apk.sha256`) compile all Kotlin updates (`AndroidKeystoreSecretStore`, `AppStorageLayout`, `BotForegroundService`, `LocalNodeRuntimeEngine`, `AndroidBotBridgeHost`), pass `apksigner` SHA-256, ship `arm64-v8a` only, and pass 16 KB ELF page alignment.

5. **Physical Device Verification & Approved `v1.0.0` Public Tag**:
   - Install the updated APK cleanly alongside `com.cuyara.lite` (confirm zero conflicts/shared data) and verify `AndroidManifest` grants no location permissions while Bluetooth printer permissions work normally.
   - Verify `#dasbor` LAN clients are gated by Owner PIN + `userAuth` (when enabled), cannot escalate scope or perform loopback SSRF on TCP printers, multi-bot session deletion wipes cleanly without affecting sibling bots, and Keystore errors fail closed without plaintext fallback.
   - Verify **Fresh-Install First-Time Pairing**, **Stop Bot**, **QR Maker Image Hosting**, and **WhatsApp Forwarding Format** (`#forward`).
   - Only after the above checks pass and you explicitly approve releasing, create & push tag `v1.0.0` so `.github/workflows/ci-build.yml` publishes to `itsmecuya/CUYARA-Core`.


# CUYARA Core — Next Tasks

## Immediate Actions Required by Project Owner (Outside Sandbox)

1. **Sync Workspace Files to Git (`itsmecuya/SC-CUYARA-Core`)**:
   - Copy modified/created files into your local clone of `https://github.com/itsmecuya/SC-CUYARA-Core` (`main` branch).
   - Verify `.gitignore` keeps `data/`, `.env`, `android/keystore.properties`, and Baileys sessions untracked.
   - Commit checkpoint and push to `origin main`. *(Do NOT create a `v*` release tag yet until CI Debug APK & signing secrets are verified and you explicitly approve releasing.)*

2. **Prepare Public Release Repository & Signing Secrets**:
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

3. **Run Android CI / Gradle Verification**:
   - Trigger GitHub Actions workflow `.github/workflows/ci-build.yml` (`main` push or `workflow_dispatch` with `require_release_signing: true`).
   - Confirm Kotlin compilation (`BotForegroundService.kt`, `MainActivity.kt`, `AndroidBotBridgeHost.kt`, `AndroidNativeMediaBridge.kt`), Debug/Release APK packaging, `apksigner` SHA-256 match, `arm64-v8a` ABI, and 16 KB ELF page alignment pass cleanly.

4. **Physical Android Device Connection Resilience & Printer QA (`DEVICE_TEST_PLAN.md`)**:
   - Side-by-side install `com.cuyara.core` alongside `com.cuyara.lite` (confirm zero conflicts and zero shared sessions/storage).
   - Execute **Scenarios A–K** in `DEVICE_TEST_PLAN.md`: brief & prolonged offline recovery without re-pairing, Wi-Fi ↔ Cellular seamless switch, Start Bot during reconnect, app restart `.bak` heal, `440`/`401`/`515` codes, Doze soak, Multi-Bot isolation, and physical Bluetooth SPP / LAN thermal printing.
   - Approve and push tag `v1.0.0` only after physical device QA passes.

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

3. **Run Android CI / Gradle Verification & Verify APK Checksum / Signature**:
   - Trigger GitHub Actions workflow `.github/workflows/ci-build.yml` (`main` push or `workflow_dispatch` with `require_release_signing: true`).
   - Confirm Debug and signed Release APKs (`CUYARA.Core.v1.0.0.1.apk` + `.apk.sha256`) build cleanly, pass `apksigner` SHA-256 (`5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`), ship `arm64-v8a` only, and pass 16 KB ELF page alignment.

4. **Physical Device Verification (First-Time Pairing, Stop Bot, QR Hosting & Forwarding) & Approved `v1.0.0` Public Tag**:
   - Install the updated APK cleanly alongside `com.cuyara.lite` (confirm zero conflicts/shared data).
   - Verify **Fresh-Install First-Time Pairing**: press Start/QR/Pairing Code on first launch without ever needing manual **Reconnect**; confirm zero `[backend] backend_timeout ... /api/bot/plugins/registry : signal is aborted without reason` logs and confirm Plugin Registry shows actual loading/error/ready state on the Dashboard.
   - Re-verify **Stop Bot** behavior on device: press **Stop Bot** → confirm Dashboard shows zero disconnect/error banner at the top → close/reopen app → reboot phone → confirm bot remains `STOPPED` and Dashboard stays clean → press **Start Bot** → confirm saved session reconnects without re-pairing.
   - Verify **QR Maker Image Hosting** via Dashboard & `#qrmedia` reply on a live WhatsApp chat (JPEG/PNG/WebP auto-upload to Zass CDN, verified hosted URL in QR result, Copy URL/Share UI, non-image rejection, and encrypted custom provider config if needed).
   - Verify **WhatsApp Forwarding Format** on live private messages and owner `#forward` command (distinct `Sender Number` vs `Recipient Number` in `+62...` format, `📨 *CUYARA MESSAGE FORWARD*` template, media/quoted/group context, and `Tidak tersedia` on unmapped JIDs).
   - Only after the above checks pass and you explicitly approve releasing, create & push tag `v1.0.0` so `.github/workflows/ci-build.yml` publishes `CUYARA.Core.v1.0.0.1.apk` + `.apk.sha256` and syncs `docs/distribution/README.md`, `docs/distribution/CHANGELOG.md`, and `docs/distribution/assets/**` to `itsmecuya/CUYARA-Core`.


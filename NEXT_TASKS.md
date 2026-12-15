# CUYARA Core — Next Tasks

## Immediate Actions Required by Project Owner (Outside Sandbox)

1. **Close Remaining Preflight Discrepancies from Workstreams 1–4 & 7 (`CORE-PRE-RELEASE-HYGIENE-01`)**:
   - **WS1 (Dependencies & Lockfiles)**: Fix `package.json` name, declare missing runtime deps (`jszip`, `@xmldom/xmldom`, `@hapi/boom`), remove unused `mammoth`, replace/upgrade vulnerable `xlsx`, generate/commit `package-lock.json`, and run `npm audit`.
   - **WS2 (QR Disk Eviction)**: Update `server/qrPdfPlugin.ts:518` so evicted QR/PDF files are unlinked from disk when `qrRecords` is capped at 100 (`qrMakerHosting.test.ts:696` pass).
   - **WS3 & WS4 (Plugin Isolation, Bundle Splitting & Asset Hygiene)**: Address remaining `OpenPluginHost` isolation, dual subsystem consolidation, `React.lazy()` code-splitting in `src/App.tsx`, and `minify: true` in `scripts/bundle-project-zip.mjs`.
   - **WS7 (Developer Hub Staging)**: Stage `docs/distribution/developer-hub/product.json` and `docs/distribution/cuyara-welcome.json` alongside CI sync.

2. **Optional Rp0 Off-LAN Remote Access Hardening (Future Extension)**:
   - Keep zero router port forwarding and zero paid relay services. If off-LAN remote access is desired later on Android, implement **Tailscale Serve** (HTTPS/WSS terminating onto loopback `127.0.0.1` with strict proxy identity verification and full Owner PIN + `userAuth` enforcement, never granting implicit Owner/loopback bypass).

3. **Sync Workspace Files to Git (`itsmecuya/SC-CUYARA-Core`)**:
   - Copy modified/created files (including P0, P1, and Workstream 8 LAN dashboard hardening changes) into your local clone of `https://github.com/itsmecuya/SC-CUYARA-Core` (`main` branch, baseline `d491794a9e9c`).
   - After closing item 1, run `npm run build && npm run bundle:android-assets` locally or via CI so `android/app/src/main/assets/{web,bot-runtime}` match and `embeddedRuntime.test.ts` / `fix007RuntimeAndSigning.test.ts` pass completely.
   - Verify `.gitignore` keeps `data/`, `.env`, `android/keystore.properties`, and Baileys sessions untracked.
   - Commit checkpoint and push to `origin main`. *(Do NOT create a `v*` release tag yet until item 1, CI Debug/Release APKs, and device checks pass.)*

4. **Prepare Public Release Repository & Signing Secrets**:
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

5. **Run Android CI / Gradle Verification & Verify APK Checksum / Signature**:
   - Trigger GitHub Actions workflow `.github/workflows/ci-build.yml` when ready (`main` push or `workflow_dispatch` with `require_release_signing: true`).
   - Confirm Debug and signed Release APKs (`CUYARA.Core.v1.0.0.1.apk` + `.apk.sha256`) compile cleanly, pass `apksigner` SHA-256, ship `arm64-v8a` only, and pass 16 KB ELF page alignment.

6. **Physical Device Verification & Approved `v1.0.0` Public Tag**:
   - Install the updated APK cleanly alongside `com.cuyara.lite` (confirm zero conflicts/shared data) and verify `AndroidManifest` grants no location permissions while Bluetooth printer permissions work normally.
   - Verify `#dasbor` LAN clients require Owner PIN + `userAuth`, mask pairing codes on LAN, reject LAN QR hosting key mutations, enforce bot-scoped REST/WS telemetry, close active `/ws/bot` sockets immediately on revoke/stop/lock, block loopback SSRF on TCP printers, wipe multi-bot sessions cleanly, and fail closed on Keystore errors.
   - Verify **Fresh-Install First-Time Pairing**, **Stop Bot**, **QR Maker Image Hosting**, and **WhatsApp Forwarding Format** (`#forward`).
   - Only after all checks pass and you explicitly approve releasing, create & push tag `v1.0.0` so `.github/workflows/ci-build.yml` publishes to `itsmecuya/CUYARA-Core`.


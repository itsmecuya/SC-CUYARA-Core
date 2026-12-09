# CUYARA Lite — Next Steps (Sync, CI Build & Publish `v1.1.0` Build 7)

Source preparation, asset bundling, automated tests, and release documentation for **CUYARA Lite v1.1.0 (Build 7)** are complete, and physical device / live WhatsApp verification has been confirmed complete by the project owner. Because this Linux web container has no Git remote credentials, Android SDK, Gradle binary, or permanent release keystore, follow the steps below to build and publish `v1.1.0`:

## 1. Sync Workspace to `itsmecuya/SC-CUYARA-Lite` (`main`)
1. In AI Studio, execute **Save → Pull Changes → Sync** to push the `CUYARA-LITE-STABLE-RELEASE-1.1.0` + `CUYARA-GITHUB-IDENTITY-MIGRATION-01` changes from base commit `afe924dd881283345fd996b3ffba623c814bde7a` to `itsmecuya/SC-CUYARA-Lite` branch `main` (recommended commit message: `fix: migrate GitHub identity from itsme-cuya to itsmecuya`).
2. Ensure the permanent release signing secrets (`273a5e0f60529062b0a81863138ca2463b4914d406b2d1057be809be8fe075fe`) are intact in repository secrets:
   - `CUYARA_LITE_KEYSTORE_BASE64` (or `CUYARA_KEYSTORE_BASE64`)
   - `CUYARA_LITE_STORE_PASSWORD` (or `CUYARA_STORE_PASSWORD`)
   - `CUYARA_LITE_KEY_ALIAS` (or `CUYARA_KEY_ALIAS`)
   - `CUYARA_LITE_KEY_PASSWORD` (or `CUYARA_KEY_PASSWORD`)

## 2. Verify GitHub Actions CI Run (`CUYARA Lite CI & Android Build`)
1. Wait for `.github/workflows/ci-build.yml` on the synced `main` commit (or trigger manually via `workflow_dispatch` with `require_release_signing = true`).
2. Confirm both jobs pass:
   - `Web Build, Tests & Asset Bundle` (`backend-and-frontend`)
   - `Build Android Debug & Release APK` (`android-apk`)
3. Download artifact **`cuyara-lite-release-apk`** containing:
   - `CUYARA.Lite.v1.1.0.7.apk`
   - `CUYARA.Lite.v1.1.0.7.apk.sha256`
4. Confirm in CI logs / Step Summary:
   - Package ID: `com.cuyara.lite`
   - Version: `v1.1.0` (`versionCode: 7`)
   - ABI: `arm64-v8a` only & 16 KB ELF LOAD alignment verified
   - APK Signature Scheme v2 & v3 verified against permanent certificate SHA-256 `273a5e0f60529062b0a81863138ca2463b4914d406b2d1057be809be8fe075fe`
   - Zero leaked keystores/secrets in APK assets

## 3. Ensure Public Release Repository Exists & Publish `v1.1.0` on `itsmecuya/CUYARA-Lite`
1. Confirm [`https://github.com/itsmecuya/CUYARA-Lite`](https://github.com/itsmecuya/CUYARA-Lite) exists and is set to **Public** (during live verification on 2026-12-09, `itsmecuya/CUYARA-Lite` returned HTTP `404` while `itsmecuya/SC-CUYARA-Lite` returned HTTP `200`).
2. **Only after** `CUYARA.Lite.v1.1.0.7.apk` passes Step 2 verification, open [`https://github.com/itsmecuya/CUYARA-Lite/releases/new`](https://github.com/itsmecuya/CUYARA-Lite/releases/new).
3. Configure the release:
   - **Tag**: `v1.1.0`
   - **Title**: `CUYARA Lite v1.1.0`
   - **Artifacts**: Upload `CUYARA.Lite.v1.1.0.7.apk` and `CUYARA.Lite.v1.1.0.7.apk.sha256` ONLY (never upload `1.1.0-rc.1` or old APKs).
   - **Pre-release**: Unchecked (mark as latest stable release).
   - **Existing Releases**: Keep `v1.0.0` untouched.
4. Paste the `v1.1.0` release notes (including `versionCode: 7`, APK SHA-256 checksum, feature highlights from `CHANGELOG.md` / `README-RILIS.MD`, and in-place upgrade instructions), update `cuyara-welcome.json` & `README.md` on `itsmecuya/CUYARA-Lite` if needed, and publish.

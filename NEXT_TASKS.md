# CUYARA Core — Next Tasks

## Summary of Completed Workstreams (In Source Workspace)
- **WS1 (`DONE & VERIFIED`)**: Dependencies remediated (`xlsx` -> `exceljs`, `mammoth` removed, `jszip`/`@xmldom/xmldom`/`@hapi/boom` declared), `bun.lock` active (`bun audit`: `0` vulnerabilities across `498` packages).
- **WS2 (`DONE & VERIFIED`)**: Bounded QR/PDF disk eviction & corrupt-index recovery verified (`server/qrMakerHosting.test.ts`: `14/14 PASS`).
- **WS3 (`DONE & VERIFIED`)**: Fail-closed plugin trust model (`server/pluginTrust.ts`, `OpenPluginHost`, `PluginManager`, Owner PIN reauth + risk confirmation) and consolidated forwarding core (`server/forwardingCore.ts` shared across `ForwardingRouter`, `PrivateChatForwarder`, `#tujuan`, `AutomationEngine`, and `WhatsAppBotRuntime`) verified (`ws3TrustAndRouting.test.ts` + full routing/security suites passing).
- **WS4 (`DONE & VERIFIED`)**: `React.lazy` + `Suspense` route splitting across 22 views + Rolldown vendor chunking reduced initial entry JS from `3,160.29 kB` (`702.29 kB` gzip) to `457.01 kB` (`101.50 kB` gzip) with `0` chunk warnings; Android/Javet server bundle minification benchmarked and documented (`minify: false` preserved intentionally in `scripts/bundle-project-zip.mjs`).
- **WS5 (`DONE & VERIFIED`)**: Developer Hub manifest (`docs/distribution/developer-hub/product.json`) and synced `docs/distribution/cuyara-welcome.json` + `docs/distribution/assets/welcome-banner.jpg` staged & validated against official schema; `.github/workflows/ci-build.yml` updated to publish both on release.
- **WS6 (`DONE & VERIFIED IN CONTAINER`)**: `tsc --noEmit` (`0` errors), `vite build`, `bun audit`, and `53/55` runnable test files (`287/287` active tests PASS; remaining `6` failures are solely frozen `server-bundle.cjs` checks requiring Android asset bundle rebuild outside sandbox).
- **Comprehensive Security Audit (`CORE-COMPREHENSIVE-SECURITY-AUDIT-01` — `DONE & REGRESSION TESTED`)**: Completed full 10-domain, 18-scenario audit (`project-docs/audits/CORE_COMPREHENSIVE_SECURITY_AUDIT_REPORT.md`), remediated 8 confirmed server vulnerabilities (`F-01`–`F-08`), verified `server/securityAuditRegression.test.ts` (`8/8 PASS`) and full suite (`302/308 PASS`, `0` active failures).

## Remaining Owner Actions Outside Sandbox (Before Tagging Public Release)
1. **Fix Android `BridgeShimInjector` & Host Hardening (`F-09`, `F-11`, `F-17`)**:
   - Restore/remove `com.cuyara.core.webview.BridgeShimInjector` referenced by `MainActivity.kt` and `BotWebViewClient.kt`, enable `isMinifyEnabled = true` for Release APKs, add `shouldOverrideUrlLoading` allowlisting in `BotWebViewClient`, restrict `setBackendUrl` `http://` to loopback/LAN, and require 64-char SHA-256 in `AppUpdateManager`.
2. **Sync Workspace Edits to `itsmecuya/SC-CUYARA-Core` (`main`) & Pin CI Lockfile (`F-18`)**:
   - Verify `.gitignore` keeps `data/`, `.env`, `android/keystore.properties`, and Baileys sessions untracked, pin CI installs (`bun install --frozen-lockfile` or committed `package-lock.json`), then commit and push to `main`.
3. **Rebuild Android Assets & Execute CI APK Pipeline (`F-10`)**:
   - Run `npm run build && npm run bundle:android-assets` locally or in GitHub Actions `.github/workflows/ci-build.yml` (`main` / `workflow_dispatch` with `require_release_signing: true`), verifying `embeddedRuntime.test.ts` + `fix007RuntimeAndSigning.test.ts` pass (`13/13`), Debug + signed Release APKs (`CUYARA.Core.v1.0.0.1.apk` + `.apk.sha256`) pass `apksigner` SHA-256 (`5C:60:...52:DE`), ship `arm64-v8a` only, and pass 16 KB ELF alignment.
4. **Physical Device & Hardware Verification (`DEVICE_TEST_PLAN.md`)**:
   - Verify clean side-by-side install alongside `com.cuyara.lite`, Owner PIN + LAN `#DASBOR` security, plugin approve/revoke flow, `#forward`/`#tujuan` routing, QR Maker + PDF eviction, thermal printer hardware, and fresh-install WhatsApp pairing/reconnect.
5. **Approved Release Tag (`v1.0.0` or next semver) -> `itsmecuya/CUYARA-Core`**:
   - Only after all CI and physical device gates pass, push the approved release tag so `ci-build.yml` publishes APK + docs + `developer-hub/product.json` + `cuyara-welcome.json` to `itsmecuya/CUYARA-Core` and triggers Developer Hub sync.

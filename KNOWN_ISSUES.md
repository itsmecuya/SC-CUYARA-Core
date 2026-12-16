# CUYARA Core — Known Issues & Environment Blockers

## 1. Environment & Infrastructure Blockers (Not Application Bugs)
1. **No `.git` Metadata in Sandbox (`NOT RUN`)**:
   - The imported workspace lacks `.git` history and GitHub credentials; commits and pushes to `itsmecuya/SC-CUYARA-Core` must happen from the owner's local environment or synced GitHub workflow.
2. **No Android Build Toolchain & Asset Freeze (`BLOCKED` / `NOT RUN`)**:
   - JDK, Android SDK (`platforms;android-36`, `build-tools;36.0.0`), `apksigner`, and release `.jks` keystores are absent in this container, and Gradle/R8/APK/`npm run bundle:android-assets` were intentionally skipped per workspace constraints.
   - As a direct consequence, `6` assertions across `server/embeddedRuntime.test.ts` and `server/fix007RuntimeAndSigning.test.ts` fail in-container because `android/app/src/main/assets/bot-runtime/server-bundle.cjs` is absent/unbundled.
3. **Public Distribution Repo & Developer Hub Sync (`STAGED` / `NOT RUN`)**:
   - Distribution manifests (`docs/distribution/developer-hub/product.json`, `docs/distribution/cuyara-welcome.json`, `docs/distribution/assets/welcome-banner.jpg`, `docs/distribution/README.md`) and `.github/workflows/ci-build.yml` sync rules are staged locally in source only; actual push to `itsmecuya/CUYARA-Core` and Vercel Developer Hub redeploy are deferred until a tagged release build runs in CI.

## 2. Architecture & Security Design Boundaries
1. **Untrusted Plugin Isolation Strategy (`WS3`)**:
   - Because CUYARA Core runs plugins inside an embedded Android Javet single-process Node host (`ALLOW_EVAL` needed for Express/Baileys dependencies, without isolated worker/OS containerization safe against arbitrary V8 prototype-chain escape), `node:vm` is explicitly treated as **NOT** a security boundary.
   - Trusted execution is restricted to integrity-verified bundled plugins (`BUNDLED_VERIFIED`) or plugins explicitly approved by Owner PIN re-authentication (`OWNER_APPROVED` with `acceptUntrustedRisk: true`); unapproved custom/external plugins (`UNTRUSTED`) fail closed and never load.
2. **Routing Consolidation Scope (`WS3`)**:
   - `server/forwardingCore.ts` consolidates endpoint normalization, `@broadcast`/`@newsletter` blocking, `:device` canonical deduplication, `@lid`/PN loop detection, and multi-bot scoped dedup across `ForwardingRouter` (`server/forwardingRouter.ts`), `PrivateChatForwarder` (`server/privateChatForwarder.ts`), `CommandHandler` (`#tujuan`), `AutomationEngine`, and `WhatsAppBotRuntime`. Legacy wrapper APIs on `ForwardingRouter` and `PrivateChatForwarder` remain preserved via incremental adapters to maintain backward compatibility with existing REST routes and tests.
3. **Server Bundle Minification Boundary (`WS4`)**:
   - `scripts/bundle-project-zip.mjs` intentionally retains `minify: false` for `server-bundle.cjs` after empirical analysis (`15.61 MiB` / `352,778` lines unminified vs `11.86 MiB` / `1,207` lines `ws+syntax+keepNames` vs `9.42 MiB` / `1,207` lines full minify) because collapsing line structure alters the `server-bundle.cjs:20` stack trace checked by `embeddedRuntime.test.ts` and degrades Javet runtime diagnostics (`formatRuntimeError`).
   - Frontend production JS is code-split via `React.lazy` + `Suspense` and Rolldown vendor chunking (`457.01 kB` entry JS, zero chunk size warnings).
4. **LAN Dashboard Transport & Remote Access Limits (`WS8`)**:
   - Optional `#DASBOR` LAN access operates over plaintext HTTP/WS on verified private LAN subnets (`isPrivateLanIp()`). Do not expose `#DASBOR` via router port forwarding; off-LAN access requires an encrypted loopback-terminated tunnel such as Tailscale Serve configured outside the app.
5. **Android 14–16 `dataSync` Limit, `440` Replacement, TCP Printer LAN Policy, Zass CDN & Unmapped `@lid`**:
   - Unchanged design behaviors: Android 15+ 6h `dataSync` quota fallback notification; manual Reconnect pause on WhatsApp `440 connectionReplaced`; strict RFC1918/ULA + DNS-pinned TCP thermal printer policy; external `cdn.zass.in` availability fallback (`qr_preserved_media/`); `Tidak tersedia` display when Baileys lacks a PN mapping for `@lid`.

## 3. Android Integration, Security Audit & Validation Status (`CORE-ANDROID-VALIDATION-01`)
1. **Source Remediations & `/tmp` Bundle Verified; External Gradle/Kotlin Build Blocked (`F-09`, `F-10`, `F-17`, `F-18`)**:
   - Verified `com.cuyara.core.webview.BridgeShimInjector`, `BotWebViewClient`, `MainActivity`, `BackgroundReliabilityManager`, `AppUpdateManager`, `UpdateAvailableModal.tsx`, `android/app/build.gradle.kts` asset guard, and `.github/workflows/ci-build.yml` (`bun install --frozen-lockfile`, `bun 1.4.5`).
   - Rebuilt `server-bundle.cjs` cleanly in `/tmp` (`16,372,025` bytes / `15.61 MiB`, `352,942` lines) and passed all `6/6` isolated CJS/`vm.runInThisContext`/non-ICU/security checks without altering frozen `android/app/src/main/assets/`, while workspace `build-stamp.json` retains an older `18,072,294`-byte stamp without `server-bundle.cjs` on disk.
   - Because `java`, `javac`, `gradle`, `./gradlew`/`gradle-wrapper.jar`, `sdkmanager`, `ANDROID_HOME`, `adb`, `apksigner`, `keytool`, and `aapt2` are absent in this container, Gradle/Kotlin compilation and 16 KB `.so` alignment verification remain **`BLOCKED`**.
2. **Release R8 Minification Remains Disabled (`F-11` — `ACCEPTED RISK` Temporarily / Open Release Blocker)**:
   - `android/app/proguard-rules.pro` preserves `@JavascriptInterface`, `@V8Function`/`@V8Property`, `com.caoccao.javet.**`, `com.arthenica.ffmpegkit.**`, and Manifest components (`MainActivity`, `BotForegroundService`, `BootCompletedReceiver`, `StudentAlarmReceiver`). Advisory before enabling R8 full mode: consider adding `-keep class com.cuyara.core.runtime.AndroidNativeMediaBridge` alongside its `-keepclassmembers` rule so `hostObj.bind(mediaBridge)` cannot be impacted by R8 class merging. `android/app/build.gradle.kts:218` intentionally preserves `isMinifyEnabled = false` until CI/physical `arm64-v8a` R8 testing runs.
3. **Remaining Low/Architectural Items (`F-12`, `F-13`, `F-15`, `F-16`) & Physical Device QA (`Phase E`)**:
   - Outside Android local runtime, default boot (`0.0.0.0:3000` with `0` users and `CUYARA_REQUIRE_AUTH` unset) leaves auth unenforced until first admin bootstrap; `validateSafeExternalUrl` checks DNS prior to Node `fetch()` without IP-pinned sockets (unlike `businessPrinterEngine.ts`); and all `12` physical device QA scenarios (`DEVICE_TEST_PLAN.md`) remain **`NOT RUN`** (`adb` absent). See `project-docs/audits/CORE_COMPREHENSIVE_SECURITY_AUDIT_REPORT.md`, `project-docs/audits/CORE_ANDROID_INTEGRATION_RELEASE_BLOCKERS_REPORT.md`, and `project-docs/audits/CORE_ANDROID_VALIDATION_REPORT.md`.

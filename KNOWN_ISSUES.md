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

# CUYARA Core — Project Status

- **Product**: `CUYARA Core` (`com.cuyara.core`, Debug `com.cuyara.core.debug`)
- **Version Baseline**: `v1.0.0` (`versionCode = 1`)
- **Developer**: `SURYA ALFARIZKY` (`@ITSME.CUYA`)
- **Source Repository**: `https://github.com/itsmecuya/SC-CUYARA-Core` (branch `main`)
- **Public Release Repository**: `https://github.com/itsmecuya/CUYARA-Core`
- **Sibling Product (Strict Separation)**: `CUYARA Lite` (`com.cuyara.lite`) — untouched; zero shared storage, keys, signing, or WhatsApp session.

## Current Milestone Summary

| Workstream | Status | Evidence / Verification |
|---|---|---|
| Core Foundation (`CORE-FOUNDATION-01`) & Identity Separation | **DONE** | Package `com.cuyara.core`, isolated dirs (`core_bot/`, `core_data/`, `core_downloads/`, `data/core/`), `.keystore_core_master.enc`, `cuyara-core-secret-salt-v1`, AES-256-GCM config migration (`CUYARA_CORE_CONFIG_MIGRATION_V1`). |
| Control Center Obsidian Emerald Core (`CORE-CONTROL-CENTER-01`) | **DONE** | Complete 9-pillar UI, Guided/Advanced modes, Technical Inspector Drawer, live CLI console, and encrypted config migration UI. |
| **Connection Resilience & Auto-Recovery (`CORE-CONNECTION-RESILIENCE-01`)** | **DONE** | Persistent atomic `0600` + `fsyncSync` session saves, `.bak` auto-heal, anti-downgrade guard, unified connection state machine (`NETWORK_OFFLINE` / `WAITING_NETWORK`), non-destructive Start Bot during handshake/reconnect, continuous bounded backoff (>12 attempts without wiping creds), clean `401`/`440`/`515` handling, Android debounced `ConnectivityManager` callbacks (`POST /api/bots/network-state`), and Obsidian Emerald UI banners + cyan status badges. |
| Master Roadmap 6 Core Modules + `CoreTelemetryBus` | **DONE** | Intelligence, Visual Automation, WhatsApp Intelligence, Plugin Security, LAN Remote Control, and AI Workflow Drafts all verified. |
| All-in-One Business Center (`CORE-BUSINESS-*`) | **DONE** | Multi-store, catalog/HPP, stock movements/transfers, split/partial/refund, POS shift & offline queue, WhatsApp storefront/commands, Profit & Loss, CRM, promos, resellers, RBAC, and AI Business Assistant. |
| Post-Business Security Hardening & Persistence | **DONE** | Exclusive transaction mutex (`runExclusiveTransaction`), SHA-256 WAL + `.bak` snapshot + quarantine recovery, double-restock guard (`stockRestocked`), fail-closed RBAC escalation rejection (`403 RBAC_ESCALATION_BLOCKED`), and validated JSON backup import/restore (`MERGE`/`REPLACE`). |
| Thermal Printer 58/80mm/Custom/A4 & ESC/POS Engine | **DONE** | `BusinessPrinterEngine` (ESC/POS binary, QR `GS ( k`, CP437 sanitization, XSS-safe A4 HTML, SSRF-safe TCP LAN dispatch, queue, retry, reprint invariance) + Android Bluetooth SPP/TCP Kotlin RPC bridge + `BusinessPrinterTab.tsx`. |
| Documentation, Visuals & CI/CD Release Automation | **DONE** | Source `README.md`, distribution `docs/distribution/README.md`, 2 SVGs, updated `.github/workflows/ci-build.yml` (fail-closed SHA-256 `5C:60:50:...52:DE` verification + public README/SVG sync on release), and `DEVICE_TEST_PLAN.md` updated to `com.cuyara.core`. |
| TypeScript Lint, Vite Build, Asset Bundle & Regression Suite | **DONE (PASS)** | `tsc --noEmit` (`0` errors), Vite production build, `npx tsx --test` (`276/276 PASS`), and `bundle:android-assets` PASS. |
| GitHub Commit/Push (`itsmecuya/SC-CUYARA-Core`) | **BLOCKED IN SANDBOX** | Current AI Studio container has no `.git` metadata or GitHub credentials; manual `git add`/`commit`/`push` required from local git clone or developer workstation. |
| Android APK Build (`assembleDebug`/`assembleRelease`) & Physical Device Test | **BLOCKED IN SANDBOX** | Container lacks JDK, Android SDK, `gradlew` wrapper JAR, `apksigner`, `cuyara-core` release keystore, and physical Android + Bluetooth/LAN thermal printer hardware. |

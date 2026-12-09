# assets/bot-runtime (CUYARA Core v1.0.0)

Direktori ini dibangkitkan otomatis oleh `npm run bundle:android-assets` untuk runtime lokal **CUYARA Core** (`com.cuyara.core`):
1. `server-bundle.cjs` — Bundle backend standalone Node.js (Javet 6.0.4 ARM64) berisi engine bot Baileys `7.0.2`, multi-bot manager, Personal Tools, Business Store & QRIS, Plugin Host, serta local HTTP/WebSocket bridge.
2. `build-stamp.json` — Metadata versi (`appPackageId: com.cuyara.core`, `appVersionName: 1.0.0`, `appVersionCode: 1`), ukuran bundle, dan SHA-256 checksum.
3. `cuyara-welcome.json`, `plugins/`, `server/assets/`, dan `docs/` — Aset runtime non-TS pendukung untuk operasi mandiri di Android `arm64-v8a` dengan `FFmpegKit Full 8.1.9`.

Sumber resmi CUYARA Core: `@ITSME.CUYA` / `https://github.com/itsmecuya/CUYARA-Core` (source privat: `itsmecuya/SC-CUYARA-Core`).

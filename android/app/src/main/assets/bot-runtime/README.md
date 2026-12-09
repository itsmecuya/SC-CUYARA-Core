# assets/bot-runtime (Placeholder Persiapan Fase 2)

Direktori ini disiapkan untuk menampung:
1. Source upstream read-only `vendor/cuyara-lite-engine/` (`@ITSME.CUYA` / `https://github.com/itsmecuya/CUYARA-Lite`).
2. `bridge-adapter.mjs` sebagai pembungkus kompatibilitas CommonJS `require()` vs ESM `@whiskeysockets/baileys`.
3. `package.json` runtime bot dengan versi dependency terkunci (`@whiskeysockets/baileys`, `pino`, `moment-timezone`, `colors`) setelah diuji langsung di perangkat Android `arm64-v8a`.

**Status Saat Ini:** Belum terintegrasi. Jangan menyalin versi dependency yang belum diuji di ARM64.

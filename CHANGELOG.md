# Changelog — CUYARA Core

Semua perubahan rilis **CUYARA Core** (`com.cuyara.core`) pada branch pengembangan (`itsmeecuya/SC-CUYARA-Core`) dan rilis publik (`itsmeecuya/CUYARA-Core`) dicatat di dokumen ini.

---

## [v1.0.0] — Fondasi Awal CUYARA Core (`versionCode: 1`, Artefak target `CUYARA.Core.v1.0.0.1.apk`)

> Baseline teknis yang diadaptasi dari fondasi stabil **CUYARA Lite v1.1.0** (`versionCode: 7`, commit `dc2dea38d3794d0c80e25a57ab4812da7afc32b4`) dengan pemisahan total identitas aplikasi, penyimpanan, session WhatsApp, dan konfigurasi signing dari CUYARA Lite (`com.cuyara.lite`).

### Perubahan Fondasi (CORE-FOUNDATION-01)
- **Identitas Produk & Isolasi Paket Android:**
  - `applicationId` & `namespace` ditetapkan menjadi `com.cuyara.core` (Debug build: `com.cuyara.core.debug`).
  - Seluruh 16 sumber Kotlin Android dipindahkan ke paket `com.cuyara.core.*` serta channel notifikasi, intent action (`com.cuyara.core.action.*`), FileProvider authority (`${applicationId}.fileprovider`), JS WebView bridge (`__CuyaraCoreSystemBridge`), dan native RPC (`__CuyaraCoreNativeRpc`) diisolasi agar dapat berjalan berdampingan dengan CUYARA Lite.
- **Pemisahan Penyimpanan & Sesi:**
  - Direktori data backend/runtime Android diisolasi ke `core_bot`, `core_data`, `core_downloads`, dan default workspace host di `data/core/`.
  - Keystore master encryption wrapper diisolasi menjadi `.keystore_core_master.enc` (`cuyara_core_master_wrap_v1`) dan salt enkripsi rahasia di `server/secretCrypto.ts` (`cuyara-core-secret-salt-v1`).
- **Migrasi Konfigurasi Terenkripsi (`CUYARA_CORE_CONFIG_MIGRATION_V1`):**
  - Penambahan modul `server/configMigration.ts` serta endpoint `/api/bot/migration/{export,preview,import}` untuk ekspor/impor konfigurasi dan workflow terenkripsi AES-256-GCM + scrypt dengan validasi ketat penolak sesi WhatsApp (`auth_info_baileys`, `creds`), kunci API, dan kredensial sensitif, lengkap dengan pratinjau konflik dan 4 strategi resolusi (`SKIP_EXISTING`, `OVERWRITE`, `RENAME_DUPLICATES`, `REPLACE_ALL`).
  - Mendukung impor satu arah dari format backup terenkripsi CUYARA Lite (`CUYARA_ENC_BACKUP_V1`) tanpa memindahkan sesi WhatsApp Lite.
- **Konfigurasi Signing & CI Khusus Core:**
  - Pipeline CI `.github/workflows/ci-build.yml` dan `android/app/build.gradle.kts` dikonfigurasi menggunakan variabel/secret khusus Core (`CUYARA_CORE_*`) dengan key alias `cuyara-core` dan fail-closed guard untuk Release build, tanpa fallback ke kunci Lite maupun secret hardcode.
- **Keterbatasan Saat Ini (`CORE-FOUNDATION-01`):**
  - Artefak terkompilasi pada `android/app/src/main/assets/` masih menunggu siklus build dan pengujian perangkat fisik/CI pada tahap berikutnya.
  - Desain visual akhir dashboard masih mempertahankan tema dasar dark-console sambil menunggu persetujuan pengguna atas `docs/UI_UX_PROPOSAL.md`.

### Spesifikasi Target CUYARA Core v1.0.0
| Parameter | Nilai Target |
| :--- | :--- |
| **Versi Fondasi** | `v1.0.0` |
| **Application ID** | `com.cuyara.core` |
| **Version Code** | `1` |
| **Nama Artefak Target APK** | `CUYARA.Core.v1.0.0.1.apk` |
| **Minimum Android** | Android 8.0 Oreo (`minSdk 26`) |
| **Target SDK** | Android 16 (`targetSdk 36`) |
| **Arsitektur (ABI)** | `arm64-v8a` |
| **Kompatibilitas Native** | 16 KB ELF Page-Size Aligned (Android 15+) |
| **Signing Scheme** | APK Signature Scheme v2 & v3 (Key alias `cuyara-core`) |

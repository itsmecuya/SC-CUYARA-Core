# CUYARA Core — Next Steps (Post-Foundation Approval & Stage 2 Readiness)

Status saat ini: **Fondasi Awal (`CORE-FOUNDATION-01`) selesai di workspace lokal.** Belum ada build APK/AAB, pembuatan repository GitHub, ataupun push kode yang dijalankan pada tahap ini.

## 1. Review & Persetujuan Pemilik (Sebelum Tahap 2)
1. **Persetujuan Desain UI/UX (`docs/UI_UX_PROPOSAL.md`):**
   - Tinjau struktur 9 modul Control Center, mode Pemula vs Lanjutan, serta pilih **Opsi 1 (Obsidian Cyan-Emerald)**, **Opsi 2 (Graphite Cobalt-Gold)**, **Opsi 3 (Evolved Core Slate-Rose)**, atau tentukan palet khusus untuk mengunci sistem desain CUYARA Core.
2. **Konfirmasi Username Repository GitHub Tujuan:**
   - Master Prompt #01 mencantumkan target `itsmeecuya/SC-CUYARA-Core` dan `itsmeecuya/CUYARA-Core` (sedangkan akun GitHub Lite sebelumnya `itsmecuya`). Konfirmasi apakah repo Core memang memakai `itsmeecuya` atau `itsmecuya`.

## 2. Persiapan Repository & Signing Secrets (Ketika Diizinkan)
1. Buat repository baru secara terpisah dari Lite:
   - Source repository: `itsmeecuya/SC-CUYARA-Core` (branch `main`)
   - Public release repository: `itsmeecuya/CUYARA-Core`
2. Siapkan keystore permanen Core tersendiri dengan alias **`cuyara-core`** (jangan pernah memakai keystore Lite `com.cuyara.lite`).
3. Konfigurasikan GitHub Secrets khusus Core di repository source:
   - `CUYARA_CORE_KEYSTORE_BASE64`
   - `CUYARA_CORE_STORE_PASSWORD`
   - `CUYARA_CORE_KEY_ALIAS` (`cuyara-core`)
   - `CUYARA_CORE_KEY_PASSWORD`
   - `CUYARA_CORE_RELEASE_TOKEN`
   - *(Opsional setelah rilis pertama terverifikasi)* `CUYARA_CORE_EXPECTED_CERT_SHA256` pada GitHub Variables.

## 3. Build, Bundling & Verifikasi Nyata (Tahap Berikutnya Saat Diizinkan)
1. Terapkan desain UI/UX Core yang disetujui + UI modal/halaman **Encrypted Config Migration** di frontend untuk memanggil `/api/bot/migration/{export,preview,import}`.
2. Jalankan bundling & kompilasi terotorisasi agar `android/app/src/main/assets/` (`web/`, `bot-runtime/server-bundle.cjs`, `build-stamp.json`, `project.zip`) sepenuhnya memuat kode CUYARA Core v1.0.0 Build 1:
   - `npm run lint`
   - `npm run build`
   - `npm run bundle:android-assets`
3. Kompilasi Debug & Release APK di GitHub Actions / lingkungan Android SDK dan verifikasi dengan `apksigner` + `aapt2`:
   - `packageName === "com.cuyara.core"` (`versionCode = 1`, `versionName = "1.0.0"`)
   - Signature v2 & v3 valid dari keystore alias `cuyara-core`
   - ABI `arm64-v8a` + 16 KB ELF alignment + 0 kebocoran keystore di APK.
4. Uji di perangkat Android fisik bersama CUYARA Lite (`com.cuyara.lite`) untuk memverifikasi:
   - Pemasangan berdampingan (*side-by-side install*) tanpa konflik provider/service/channel.
   - Isolasi total penyimpanan (`filesDir/core_bot/`) & session WhatsApp Core.
   - Siklus `BootCompletedReceiver`, crash recovery, network recovery, dan migrasi konfigurasi terenkripsi (`CUYARA_ENC_BACKUP_V1` -> Core).

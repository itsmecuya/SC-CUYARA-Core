# CUYARA CORE — V1.2.0 MIGRATION READINESS MANIFEST

**Product:** CUYARA Core (`com.cuyara.core`, Debug `com.cuyara.core.debug`)  
**Developer & Original Creator:** SURYA ALFARIZKY (`@ITSME.CUYA`)  
**License Policy:** CUYARA Core Proprietary License (`CCPL v1.0`) — **Bukan Open-Source**  
**Current Baseline Version:** `v1.0.0` (`versionCode = 1`) — *tidak dinaikkan sebelum perintah rilis resmi*  
**Target Public Release:** `v1.2.0` (`versionCode = 2`)  
**Status Dokumen:** Readiness Manifest & Pre-Migration Audit (Belum ada push, tag, release, atau build APK yang dijalankan)

---

## 1. Repository Sumber & Branch

- **Source Repository (Source of Truth):** `https://github.com/itsmecuya/SC-CUYARA-Core`
- **Branch Sumber Utama:** `main`
- **Peran:** Menyimpan kode sumber penuh (React/TypeScript/Tailwind frontend, Express/Node.js backend, host Kotlin/Gradle Android, test suite, audit keamanan, catatan pengembangan internal, serta pipeline GitHub Actions CI/CD).
- **Catatan Lingkungan Audit:** Direktori `.git/` tidak disertakan pada workspace kontainer AI Studio ini, sehingga pemeriksaan `git status`, `git diff`, maupun `git log` langsung terhadap remote `origin` wajib dijalankan oleh pemilik di workstation sebelum sinkronisasi.

---

## 2. Repository Target Distribusi & Branch

- **Distribution Repository (Target Publik):** `https://github.com/itsmecuya/CUYARA-Core`
- **Branch Target Utama:** `main`
- **Developer Hub Terhubung:** `https://itsmecuya.vercel.app/` (memuat metadata dari `developer-hub/product.json` pada repository distribusi).
- **Kebijakan Isolasi:** `CUYARA Core` (`com.cuyara.core`) terpisah sepenuhnya dari `CUYARA Lite` (`com.cuyara.lite` / `itsmecuya/CUYARA`). Tidak ada penyimpanan, kunci keystore, sesi WhatsApp, maupun riwayat aplikasi yang dibagi.

---

## 3. Daftar File & Folder yang Harus Dimigrasi (`itsmecuya/SC-CUYARA-Core` → `itsmecuya/CUYARA-Core`)

> Kebijakan distribusi publik `itsmecuya/CUYARA-Core` menampung berkas tata kelola, dokumentasi rilis, manifes produk, aset visual Obsidian Emerald, dan lampiran GitHub Releases (`.apk` + `.apk.sha256`), bukan rahasia maupun direktori audit internal.

| Path di Source (`SC-CUYARA-Core`) | Klasifikasi | Target di Distribusi (`CUYARA-Core`) | Catatan Penting |
| :--- | :--- | :--- | :--- |
| `/LICENSE` | **B (Wajib Migrasi)** | `/LICENSE` | CUYARA Core Proprietary License (`CCPL v1.0`). |
| `/NOTICE` | **B (Wajib Migrasi)** | `/NOTICE` | Atribusi komponen pihak ketiga (`package.json`, `bun.lock`, `build.gradle.kts`, FFmpegKit LGPL, font). |
| `/SECURITY.md` | **B (Wajib Migrasi)** | `/SECURITY.md` | Kebijakan keamanan, cert SHA-256 resmi, pengungkapan jujur (`628172300004` & izin lokasi opt-in), kontak pelaporan kerentanan. |
| `/CONTRIBUTING.md` | **B (Wajib Migrasi)** | `/CONTRIBUTING.md` | Aturan kontribusi komunitas dengan klausa proprietary assignment & atribusi `@ITSME.CUYA`. |
| `/CODE_OF_CONDUCT.md` | **B (Wajib Migrasi)** | `/CODE_OF_CONDUCT.md` | Standar etika kolaborasi & larangan redistribusi tidak sah. |
| `docs/distribution/README.md` | **B (Staged → Target README)** | `/README.md` | Konten Obsidian Emerald siap pakai + tambahan baris galeri `background-optimization.png`. *Jangan menimpa struktur visual target secara membabi buta.* |
| `docs/distribution/CHANGELOG.md` | **B (Wajib Migrasi)** | `/CHANGELOG.md` | Changelog publik khusus pengguna (bebas detail internal developer). |
| `docs/distribution/cuyara-welcome.json` | **B (Wajib Migrasi)** | `/cuyara-welcome.json` | Konfigurasi welcome banner & pemeriksaan versi dalam aplikasi. |
| `docs/distribution/developer-hub/product.json` | **B (Wajib Migrasi)** | `/developer-hub/product.json` | Manifes Developer Hub (`itsmecuya.vercel.app`), kini mencakup screenshot `background-optimization`. |
| `docs/distribution/assets/brand/**` | **B (Wajib Migrasi)** | `/assets/brand/**` | `cuyara-core-logo.svg`. |
| `docs/distribution/assets/banners/**` | **B (Wajib Migrasi)** | `/assets/banners/**` | `cuyara-core-hero.svg`, `cuyara-core-architecture.svg`, `cuyara-core-quickstart.svg`. |
| `docs/distribution/assets/features/**` | **B (Wajib Migrasi)** | `/assets/features/**` | `feature-showcase-whatsapp.svg`, `feature-showcase-business.svg`, `feature-showcase-printer.svg`. |
| `docs/distribution/assets/icons/**` | **B (Wajib Migrasi)** | `/assets/icons/**` | 5 ikon SVG (`whatsapp`, `automation`, `business`, `printer`, `security`). |
| `docs/distribution/assets/screenshots/*.png` | **B (Wajib Migrasi)** | `/assets/screenshots/*.png` | Seluruh **11** screenshot aktual (`10` existing + **`background-optimization.png`** baru). |
| `docs/distribution/assets/welcome-banner.jpg` | **B (Wajib Migrasi)** | `/assets/welcome-banner.jpg` | Banner dialog sambutan resmi. |
| `docs/USER_GUIDE.md`, `docs/PLUGIN_DEVELOPER_GUIDE.md`, `docs/ANDROID-RELEASE-SIGNING.md`, `docs/ASSET_IMAGE_CONFIG.md`, `docs/remote-relay/**` | **A (Pertahankan di Source)** *(atau opsional `docs/` publik jika dikehendaki)* | Tetap di `SC-CUYARA-Core` | Referensi teknis & panduan developer/admin. |
| `docs/development/**`, `docs/audits/**`, `docs/archive/**`, `docs/migration/**` | **C (Internal Only)** | **TIDAK dimigrasikan** ke root publik | Laporan audit, rencana tes perangkat, checkpoint, dan arsip Lite legacy. |
| `src/**`, `server/**`, `server.ts`, `android/**`, `plugins/**`, `scripts/**`, `package.json`, `bun.lock`, `.github/workflows/ci-build.yml` | **A (Source of Truth)** | Tetap di `SC-CUYARA-Core` | Kode sumber inti dan workflow build APK/CI. |
| `data/**`, `.env`, `*.jks`, `keystore.properties`, `auth_info_baileys/`, `creds.json*`, `node_modules/`, `dist/`, `android/app/build/` | **D / DILARANG KERAS** | **NEVER COMMIT / NEVER SYNC** | Data runtime, rahasia lokal, keystore, dan artefak build sementara. |

---

## 4. Daftar File Target (`itsmecuya/CUYARA-Core`) yang Harus Dipertahankan

1. **Desain Visual `README.md` Obsidian Emerald** di `itsmecuya/CUYARA-Core` (header centered hero + logo, 5 badge `for-the-badge`, nav links, peringatan proprietary CCPL v1.0, arsitektur diagram, showcase modul ber-ikon SVG, galeri screenshot, tabel status fitur jujur, panduan pemula, link Developer Hub + Trakteer + Saweria).
2. **Seluruh 12 SVG + `welcome-banner.jpg` + 10 Screenshot Existing** (agar tautan RAW dari `itsmecuya.vercel.app/` dan aplikasi Android tidak pernah putus).
3. **Workflow Sinkronisasi Hub:** `.github/workflows/notify-developer-hub.yml` di `itsmecuya/CUYARA-Core`.
4. **GitHub Releases & Git Tags Historis** yang sudah ada pada repository `itsmecuya/CUYARA-Core`.

---

## 5. Daftar File yang TIDAK BOLEH Ditimpa Secara Membabi Buta

1. `.github/workflows/notify-developer-hub.yml` di `itsmecuya/CUYARA-Core` — **wajib dipertahankan**; jangan pernah memakai `--delete` atau force-push branch yang menghapus workflow target.
2. **Git Tags & GitHub Releases Existing** di `itsmecuya/CUYARA-Core` — `.github/workflows/ci-build.yml` sudah menolak menimpa tag/release yang sudah terbit.
3. **Tata Letak & Identitas Obsidian Emerald pada `README.md` Target** — jangan ditimpa dengan `README.md` teknis root dari `SC-CUYARA-Core`.
4. **Daftar Screenshot Existing di `assets/screenshots/`** — pertahankan seluruh 10 nama berkas lama secara persis, tambahkan `background-optimization.png` sebagai aset ke-11.
5. **Keystore & Rahasia Lokal/CI** — `android/keystore.properties`, `.cuyara_*.key`, `CUYARA_CORE_*` secrets, serta direktori `data/` dan `auth_info_baileys/`.

---

## 6. Dokumen Tata Kelola & Lisensi yang Harus Disinkronkan ke Target

Semua dokumen tata kelola berikut berada di root `SC-CUYARA-Core`, sudah diaudit agar **konsisten 100%** dengan **CUYARA Core Proprietary License (`CCPL v1.0`)**, mencantumkan **`SURYA ALFARIZKY (@ITSME.CUYA)`**, bebas klaim open-source OSI, dan siap disinkronkan ke root `itsmecuya/CUYARA-Core`:

1. `LICENSE` (`CCPL v1.0`)
2. `NOTICE` (memuat 27 runtime deps + 9 devDeps dari `package.json`/`bun.lock`, 7 dependensi Android Gradle termasuk `ffmpeg-kit-full:8.1.9` LGPL-3.0, font DejaVu & Liberation, serta layanan eksternal opsional)
3. `SECURITY.md` (menjelaskan arsitektur fail-closed, SHA-256 rilis resmi, batasan `node:vm`, status R8, notifikasi teknis minimal `628172300004`, serta izin lokasi opt-in non-otomatis)
4. `CONTRIBUTING.md` (mengizinkan bug report/PR terpilih dengan assignment hak proprietary ke `SURYA ALFARIZKY (@ITSME.CUYA)`)
5. `CODE_OF_CONDUCT.md` (mengacu ke `CCPL` & `SECURITY.md`)

**⚠️ Celah Sinkronisasi Otomatis di `.github/workflows/ci-build.yml`:**  
Pada `.github/workflows/ci-build.yml` baris `606–614`, job `publish-public-release` menyinkronkan `README.md`, `CHANGELOG.md`, `cuyara-welcome.json`, `developer-hub/product.json`, dan `docs/distribution/assets/**`, tetapi **belum menyertakan baris `sync_file`** untuk `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, dan `CODE_OF_CONDUCT.md`. Pastikan ke-5 file tersebut diunggah pada migrasi awal dan tambahkan baris `sync_file` ke `ci-build.yml` saat rilis `v1.2.0`.

---

## 7. Aset Visual & Screenshot yang Harus Dipastikan Tersedia di Target

### A. Aset Brand, Banner, Showcase & Ikon (`12 SVG + 1 JPG`)
- `assets/brand/cuyara-core-logo.svg`
- `assets/banners/cuyara-core-hero.svg`
- `assets/banners/cuyara-core-architecture.svg`
- `assets/banners/cuyara-core-quickstart.svg`
- `assets/features/feature-showcase-whatsapp.svg`
- `assets/features/feature-showcase-business.svg`
- `assets/features/feature-showcase-printer.svg`
- `assets/icons/icon-whatsapp.svg`
- `assets/icons/icon-automation.svg`
- `assets/icons/icon-business.svg`
- `assets/icons/icon-printer.svg`
- `assets/icons/icon-security.svg`
- `assets/welcome-banner.jpg`

### B. Screenshot Aplikasi Aktual (`11 PNG` di `docs/distribution/assets/screenshots/`)
| File PNG | Resolusi | Status |
| :--- | :--- | :--- |
| `dashboard-overview.png` | `1440 × 900` | Dipertahankan (existing) |
| `mobile-dashboard.png` | `390 × 844` | Dipertahankan (existing) |
| `pairing-session.png` | `1440 × 900` | Dipertahankan (existing) |
| `bot-features.png` | `1440 × 900` | Dipertahankan (existing) |
| `automation-studio.png` | `1440 × 900` | Dipertahankan (existing) |
| `business-center.png` | `1440 × 900` | Dipertahankan (existing) |
| `business-pos.png` | `1440 × 900` | Dipertahankan (existing) |
| `business-inventory.png` | `1440 × 900` | Dipertahankan (existing) |
| `business-printer.png` | `1440 × 900` | Dipertahankan (existing) |
| `system-settings.png` | `1440 × 900` | Dipertahankan (existing) |
| **`background-optimization.png`** | **`1440 × 900`** | **BARU** — Ditangkap langsung dari live Preview (`http://127.0.0.1:3000`, `BackgroundSetupModal` **OPTIMASI LATAR BELAKANG**, verifikasi visual bersih tanpa secret/data sensitif). |

---

## 8. Workflow yang Harus Dipertahankan

| Repository | File Workflow | Fungsi & Kebijakan |
| :--- | :--- | :--- |
| `itsmecuya/SC-CUYARA-Core` | `.github/workflows/ci-build.yml` | Pipeline CI utama: build Vite & `bundle:android-assets`, test suite `src/core` + `server`, kompilasi Debug APK, kompilasi & verifikasi signed Release APK (`arm64-v8a`, 16 KB `.so`, v2/v3 cert SHA-256), serta `publish-public-release` ke `itsmecuya/CUYARA-Core`. |
| `itsmecuya/CUYARA-Core` | `.github/workflows/notify-developer-hub.yml` | Workflow pada repository distribusi target untuk memberi tahu Developer Hub (`itsmecuya.vercel.app`) saat manifest/aset/rilis diperbarui. **Wajib dipertahankan dan tidak boleh terhapus saat sinkronisasi.** |

---

## 9. Daftar GitHub Secrets yang Dibutuhkan *(Nama Saja — Tanpa Nilai)*

### Repository Sumber (`itsmecuya/SC-CUYARA-Core`)
1. `CUYARA_CORE_KEYSTORE_BASE64` — Keystore Release PKCS12/JKS encoded Base64 (wajib untuk signed Release APK).
2. `CUYARA_CORE_STORE_PASSWORD` — Password keystore Release.
3. `CUYARA_CORE_KEY_ALIAS` — Alias key Release (`cuyara-core`).
4. `CUYARA_CORE_KEY_PASSWORD` — Password private key Release.
5. `CUYARA_CORE_RELEASE_TOKEN` — PAT dengan izin tulis ke `itsmecuya/CUYARA-Core` untuk publish GitHub Release & sync docs/assets.
6. *(Opsional untuk pembaruan in-place Debug CI APK)* `CUYARA_CORE_DEBUG_KEYSTORE_BASE64`, `CUYARA_CORE_DEBUG_STORE_PASSWORD`, `CUYARA_CORE_DEBUG_KEY_ALIAS`, `CUYARA_CORE_DEBUG_KEY_PASSWORD`.
7. *(GitHub Variables opsional)* `CUYARA_CORE_EXPECTED_CERT_SHA256`, `CUYARA_BACKEND_URL`.

### Repository Distribusi Target (`itsmecuya/CUYARA-Core`)
- Pertahankan secret/token existing yang digunakan oleh `.github/workflows/notify-developer-hub.yml` (jangan diubah atau dihapus tanpa audit workflow target tersebut).

---

## 10. Status Audit Konfigurasi Signing & Keamanan Android

1. **`android/app/build.gradle.kts`:**
   - `applicationId = "com.cuyara.core"`, `namespace = "com.cuyara.core"`, Debug suffix `.debug` (`com.cuyara.core.debug`).
   - `minSdk = 26`, `targetSdk = 36`, `compileSdk = 36`, `abiFilters = ["arm64-v8a"]`, `useLegacyPackaging = false` (16 KB ELF alignment).
   - **Signing Fail-Closed:** Task Gradle `*release*` otomatis melempar `GradleException` apabila `keystore.properties` atau env vars `CUYARA_CORE_*` tidak lengkap.
   - **Skema Tanda Tangan:** `enableV1Signing = false`, `enableV2Signing = true`, `enableV3Signing = true`.
   - **Fingerprint Sertifikat Release Resmi (terpasang di `ci-build.yml`, `AppUpdateManager.kt`, `product.json`, `SECURITY.md`):**  
     `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`
   - **R8 Minification (`F-11`):** `isMinifyEnabled = false` pada `release` — secara sadar ditahan hingga build CI Gradle + verifikasi fisik `arm64-v8a` memastikan Javet 6.0.4 dan FFmpegKit 8.1.9 berjalan aman dengan R8.
2. **`android/app/proguard-rules.pro`:**
   - Aturan keep sudah bersih dan spesifik `com.cuyara.core` (`AndroidBotBridgeHost`, `SystemReliabilityBridge`, `AndroidNativeMediaBridge`, Manifest components, `com.caoccao.javet.**`, `com.arthenica.ffmpegkit.**`).
3. **`android/app/src/main/AndroidManifest.xml` & Keamanan Host:**
   - `allowBackup="false"`, `fullBackupContent="false"`, `usesCleartextTraffic="false"` dengan `@xml/network_security_config`.
   - `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION` bersifat opt-in manual; `ACCESS_BACKGROUND_LOCATION` tidak ada; `BLUETOOTH_SCAN` memakai `usesPermissionFlags="neverForLocation"`.

---

## 11. Daftar Lengkap Lokasi yang Harus Diperbarui Saat Rilis `v1.2.0` (`versionCode = 2`) Dilakukan

> **Penting:** Saat ini seluruh berkas sengaja masih berada di baseline **`1.0.0` (`versionCode = 1`)**. Daftar berikut adalah panduan eksekusi tepat ketika pemilik siap menaikkan versi menuju rilis **`v1.2.0` (`versionCode = 2`)**:

| Berkas | Lokasi / Konstanta Saat Ini (`1.0.0` / `1`) | Nilai Target Saat Rilis `v1.2.0` | Catatan |
| :--- | :--- | :--- | :--- |
| `package.json` | `"version": "1.0.0"` (baris `4`) | `"version": "1.2.0"` | Metadata paket root. |
| `android/app/build.gradle.kts` | `versionCode = 1`, `versionName = "1.0.0"` (baris `175–176`) | `versionCode = 2`, `versionName = "1.2.0"` | Sumber utama Android build. |
| `src/core/releaseNotifier.ts` | `APP_CURRENT_VERSION = '1.0.0'`, `APP_CURRENT_VERSION_CODE = 1` (baris `7–8`) & fallback `version: '1.0.0'` (baris `582`) | `'1.2.0'` & `2` | Diuji ketat terhadap `build.gradle.kts` oleh `releaseNotifier.test.ts` dan `scripts/bundle-project-zip.mjs`. |
| `server/pluginTrust.ts` | `CUYARA_CORE_VERSION = '1.0.0'` (baris `7`) | `'1.2.0'` | Versi host runtime untuk plugin & `/api/health`. |
| `server/messageFormatter.ts` | `CUYARA_BUILD_VERSION = '1.0.0'` (baris `4`) | `'1.2.0'` | Versi build pada pesan WhatsApp `CUYARA CORE ASSISTANT`. |
| `cuyara-welcome.json` & `docs/distribution/cuyara-welcome.json` | `"version": "1.0.0"`, `"latestAppVersion": "1.0.0"`, `"latestAppVersionCode": 1` | `"1.2.0"`, `"1.2.0"`, `2` | Wajib seragam (sinkron juga via `npm run bundle:android-assets` ke `assets/bot-runtime/`). |
| `docs/distribution/developer-hub/product.json` | `"version": "1.0.0"`, `"versionCode": 1` (baris `35–36`) | `"1.2.0"`, `2` | **JANGAN ubah** `"schemaVersion": "1.0.0"` (baris `2`). |
| `CHANGELOG.md` & `docs/distribution/CHANGELOG.md` | Bagian teratas `## [v1.0.0]` | Tambah bagian baru `## [v1.2.0]` di atas `## [v1.0.0]` | `.github/workflows/ci-build.yml` mengekstrak release notes otomatis dari heading `## [v1.2.0]`. |
| `docs/distribution/README.md` | Ringkasan Changelog `v1.0.0` (baris `492`) | Tambah ringkasan `v1.2.0` + referensi `CUYARA.Core.v1.2.0.2.apk` jika relevan | Tetap pertahankan layout Obsidian Emerald. |
| `server/fix007RuntimeAndSigning.test.ts` | Baris `427–428` & `533–544` mengunci literal `"1.0.0"` & `1` | Perbarui ke `1.2.0`/`2` atau selaraskan dinamis membaca `build.gradle.kts` | Wajib disesuaikan saat bump versi agar CI tests tetap hijau. |
| `android/app/src/main/assets/bot-runtime/build-stamp.json` & `README.md` | `"appVersionName": "1.0.0"`, `"appVersionCode": 1` | Tergenerasi ulang via `npm run bundle:android-assets` | **JANGAN ubah** `"version": 2` (itu versi schema `build-stamp.json`, bukan `versionCode`). |
| `docs/ANDROID-RELEASE-SIGNING.md`, `SECURITY.md`, `README.md`, `docs/development/*` | Referensi baseline `v1.0.0` / `versionCode = 1` | Perbarui catatan rilis aktif menjadi `v1.2.0` / `versionCode = 2` | Pertahankan riwayat `v1.0.0` di changelog/audit. |

---

## 12. Hasil Audit Link & Path Aset

- **Pemeriksaan Markdown Relatif:** Pemindaian otomatis di seluruh berkas `.md` aktif (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `docs/*.md`, `docs/development/*.md`, `docs/remote-relay/*.md`, `docs/migration/*.md`, `docs/distribution/*.md`, `plugins/*/*.md`) mencatat **`0` broken relative links**.
- **Perbaikan Path Internal yang Diselesaikan:** Memperbarui referensi usang `project-docs/audits/` menjadi `docs/audits/` pada `docs/development/PROJECT_STATUS.md`, `docs/development/IMPLEMENTATION_STATUS.md`, dan `docs/development/PROJECT_CHECKPOINT.md` (laporan historis di `docs/audits/` tetap dipertahankan utuh).
- **Verifikasi Aset Target (`docs/distribution/`):**
  - Seluruh `12` SVG, `welcome-banner.jpg`, dan `11` PNG screenshot (`dashboard-overview.png`, `mobile-dashboard.png`, `pairing-session.png`, `bot-features.png`, `automation-studio.png`, `business-center.png`, `business-pos.png`, `business-inventory.png`, `business-printer.png`, `system-settings.png`, dan `background-optimization.png`) telah terverifikasi ada di disk dan cocok dengan jalur relatif `docs/distribution/README.md` maupun URL RAW `docs/distribution/developer-hub/product.json`.

---

## 13. Strategi Pelestarian Riwayat Git & Atribusi `@ITSME.CUYA`

1. **Pelestarian Riwayat Repository Sumber:** `itsmecuya/SC-CUYARA-Core` **tidak dihapus** dan tidak di-squash paksa; commit sejarah lengkap tetap berada di repositori sumber sebagai catatan rekayasa resmi.
2. **Sinkronisasi Bersih ke Repository Distribusi:** Sinkronisasi konten distribusi ke `itsmecuya/CUYARA-Core` menggunakan commit normal di branch `main` (tanpa `--force`), mempertahankan riwayat rilis, tag, workflow `notify-developer-hub.yml`, serta seluruh jejak kontributor resmi.
3. **Penguncian Atribusi Original Creator:** `LICENSE` (`CCPL v1.0`), `NOTICE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `README.md`, `docs/distribution/README.md`, dan `developer-hub/product.json` secara seragam menampilkan **`Created and Founded by SURYA ALFARIZKY (@ITSME.CUYA)`** dengan tautan resmi `https://itsmecuya.vercel.app/`.

---

## 14. Risiko Migrasi yang Teridentifikasi

1. **Aset Bundled `server-bundle.cjs`, `project.zip`, & Stale `assets/web/**` di Snapshot Unbundled:** Pada lingkungan non-CI saat ini, `embeddedRuntime.test.ts` (5 subtes) dan `fix007RuntimeAndSigning.test.ts` (1 subtes `CUYARA-CI-SECURITY-BUNDLE-FIX-01`) gagal karena `npm run bundle:android-assets` belum dijalankan ulang; selain itu `android/app/src/main/assets/web/**` masih memuat hasil build Web UI sebelum perbaikan prapengiriman terbaru. Pipeline CI (`.github/workflows/ci-build.yml`) maupun workstation wajib menjalankan `npm run build && npm run bundle:android-assets` sebelum build APK agar seluruh bundel Web & runtime bersih dari source terbaru.
2. **R8 Minification Masih Nonaktif (`isMinifyEnabled = false`):** Menjaga stabilitas runtime Javet & FFmpegKit sebelum uji fisik, namun harus dievaluasi secara eksplisit bila pemilik ingin mengaktifkan R8 pada rilis produksi `v1.2.0`.
3. **Kesenjangan Sinkronisasi File Tata Kelola di `ci-build.yml`:** Job `publish-public-release` (baris `606–614`) belum mencantumkan `sync_file` untuk `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, dan `CODE_OF_CONDUCT.md`; tanpa unggahan manual atau penambahan baris workflow, pembaruan tata kelola di masa mendatang tidak tersinkron otomatis saat tag push.
4. **Ketiadaan Lingkungan Android SDK & Uji Perangkat Keras Nyata di Kontainer:** Kompilasi Gradle/Kotlin (`assembleDebug` / `assembleRelease`), inspeksi 16 KB `.so` pada APK hasil build terbaru, verifikasi tanda tangan `apksigner`, pengujian fisik printer thermal Bluetooth/LAN lintas merek, dan deploy/uji carrier seluler Cloudflare Worker Relay belum dapat dieksekusi di sandbox AI Studio.
5. **Kolom `"license": null` di `developer-hub/product.json`:** Dibiarkan `null` agar kompatibel dengan schema backend existing `itsmecuya.vercel.app`. Perlu koordinasi bila Developer Hub akan menampilkan label `"CCPL-1.0 Proprietary"` secara terstruktur.
6. **Sinkronisasi Commit di Lingkungan Pemilik (`.git` Absent di Sandbox):** Karena container ini tidak memiliki `.git`, seluruh perubahan finalisasi dari container harus di-diff dan di-commit dengan teliti oleh pemilik di mesin lokal sebelum push ke `itsmecuya/SC-CUYARA-Core`.

---

## 15. Checklist Verifikasi Pasca-Migrasi

### A. Verifikasi Repository Sumber (`itsmecuya/SC-CUYARA-Core`)
- [ ] Diff seluruh perubahan finalisasi (`LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `docs/distribution/**`, `docs/development/**`, `docs/migration/CUYARA-CORE-V1.2.0-MIGRATION-READINESS.md`) dan pastikan `git status` bersih dari `data/`, `.env`, `*.jks`, dan `keystore.properties`.
- [ ] Jalankan di workstation/CI: `bun install --frozen-lockfile`, `npm run lint`, `npm run build`, `npm run bundle:android-assets`, lalu `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` hingga **`100% PASS`**.
- [ ] Tambahkan `sync_file` untuk `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, dan `CODE_OF_CONDUCT.md` di `.github/workflows/ci-build.yml` bila ingin sinkronisasi otomatis pada tag berikutnya.

### B. Verifikasi Repository Distribusi (`itsmecuya/CUYARA-Core`)
- [ ] Pastikan file berikut tampil dan terbaca utuh di root `main`: `README.md`, `CHANGELOG.md`, `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `cuyara-welcome.json`, dan `developer-hub/product.json`.
- [ ] Pastikan `.github/workflows/notify-developer-hub.yml` dan seluruh tag/release lama **tetap utuh**.
- [ ] Pastikan seluruh `12` SVG, `assets/welcome-banner.jpg`, dan `11` PNG screenshot (termasuk `assets/screenshots/background-optimization.png`) merender `HTTP 200` di GitHub README tanpa ikon gambar rusak.
- [ ] Pastikan Developer Hub `https://itsmecuya.vercel.app/` menampilkan informasi, badge, dan screenshot CUYARA Core yang selaras.

### C. Verifikasi Akhir Sebelum Rilis Resmi `v1.2.0` (`versionCode = 2`)
- [ ] Terapkan daftar bump versi bagian **11** secara serempak (`1.2.0` / `versionCode = 2`).
- [ ] Eksekusi CI Debug & signed Release APK (`com.cuyara.core`, `arm64-v8a`), verifikasi `apksigner` (`5C:60:50:9C:...52:DE`), cek 16 KB `.so`, dan selesaikan pengujian fisik perangkat sesuai `docs/development/DEVICE_TEST_PLAN.md` (termasuk `BackgroundSetupModal` **OPTIMASI LATAR BELAKANG**, Bluetooth/TCP printer, dan Remote Relay).
- [ ] Setelah semua gerbang lulus, terbitkan tag & GitHub Release `v1.2.0` (`CUYARA.Core.v1.2.0.2.apk` + `.apk.sha256`) di `itsmecuya/CUYARA-Core`.

# CUYARA Core — Next Steps (Post-Master Roadmap & Device Verification)

Status saat ini: **Seluruh 6 Modul Master Roadmap (`CORE-INTELLIGENCE-01` sampai `CORE-AI-ASSISTANT-01`) + `CoreTelemetryBus`, Build Produksi (`dist/`), Asset Bundling (`android/app/src/main/assets/`), TypeScript Lint (`0` error), dan Regresi Penuh (`265/265 PASS`) telah SELESAI.** Repository Git lokal siap di branch `main` dengan remote `origin -> https://github.com/itsmecuya/SC-CUYARA-Core.git`.

## 1. Sinkronisasi GitHub & Signing Secrets (Diperlukan Aksi Owner)
1. Push branch lokal `main` ke repository source yang sudah ada (`itsmecuya/SC-CUYARA-Core`) menggunakan kredensial owner (PAT / SSH).
2. Buat repository rilis publik baru di akun **`itsmecuya`**:
   - Public release repository: `https://github.com/itsmecuya/CUYARA-Core` (saat ini HTTP `404` / belum dibuat).
3. Siapkan keystore permanen khusus **CUYARA Core** dengan alias **`cuyara-core`** (jangan pernah memakai keystore CUYARA Lite `com.cuyara.lite`).
4. Konfigurasikan GitHub Secrets di `itsmecuya/SC-CUYARA-Core`:
   - `CUYARA_CORE_KEYSTORE_BASE64`
   - `CUYARA_CORE_STORE_PASSWORD`
   - `CUYARA_CORE_KEY_ALIAS` (`cuyara-core`)
   - `CUYARA_CORE_KEY_PASSWORD`
   - `CUYARA_CORE_RELEASE_TOKEN`
   - *(Opsional setelah rilis perdana terverifikasi)* `CUYARA_CORE_EXPECTED_CERT_SHA256` di GitHub Variables.

## 2. Kompilasi Debug & Release APK + Verifikasi Signing & 16 KB (Blocked di Sandbox)
Jalankan di environment yang memiliki **JDK + Android SDK + Gradle 9.3.1** (atau melalui GitHub Actions setelah push & setup secret):
1. Kompilasi Debug APK (`./gradlew :app:assembleDebug`) dan Release APK (`./gradlew :app:assembleRelease`).
2. Verifikasi menggunakan `apksigner verify --verbose --print-certs` & `aapt2`:
   - `packageName === "com.cuyara.core"` (`versionCode = 1`, `versionName = "1.0.0"`), Debug `.debug`
   - Signature v2 & v3 valid dari sertifikat alias **`cuyara-core`**
   - ABI `arm64-v8a` + 16 KB ELF page-size alignment + `0` kebocoran keystore/env di dalam APK.

## 3. Pengujian Perangkat Android Fisik (Side-by-Side dengan CUYARA Lite)
Uji APK **CUYARA Core** di perangkat Android fisik berdampingan dengan **CUYARA Lite** (`com.cuyara.lite`):
1. Pemasangan *side-by-side* sukses tanpa konflik `FileProvider`, `NotificationChannel`, atau Intent.
2. Isolasi penyimpanan (`filesDir/core_bot/`, `core_data/`, `core_downloads/`) serta session WhatsApp Core tidak bercampur dengan Lite.
3. Pairing QR & 8-digit Pairing Code, koneksi WhatsApp nyata, eksekusi FFmpegKit (`#s`, `#sa`, `#brat`), `#pdf`, `#qris`, Personal Tools, serta migrasi konfigurasi terenkripsi (`CUYARA_ENC_BACKUP_V1` -> Core).
4. Uji `BotForegroundService`, pemulihan jaringan Wi-Fi <-> Seluler, restart aplikasi, crash recovery, dan `BootCompletedReceiver`.

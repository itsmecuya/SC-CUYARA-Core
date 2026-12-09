# SECURITY_AND_PLAY_PROTECT_READINESS.md — Praktik Keamanan, Privasi & Kesiapan Play Protect

**Aplikasi:** CUYARA Lite (`com.cuyara.lite`)  
**Namespace Kotlin:** `com.cuyara.lite`  
**Tujuan:** Menjamin keamanan sesi on-device, privasi data pengguna, transparansi perilaku aplikasi, serta kesiapan verifikasi resmi Google Play Protect tanpa pernah mencoba melewati atau menonaktifkan mekanisme perlindungan sistem.

---

## 1. Prinsip Keamanan & Privasi Aktual di Source Code

| Aspek Keamanan | Implementasi Aktual di Repository |
|---|---|
| **Isolasi Sesi WhatsApp (`auth_info_baileys`)** | Ditempatkan eksklusif di `context.filesDir` (`/data/user/0/com.cuyara.lite/files/auth_info_baileys` via `AppStorageLayout.kt`). Tidak pernah disimpan di external storage (`/sdcard`), tidak pernah di `localStorage` browser, dan tidak pernah dikirim ke server pihak ketiga. |
| **Larangan Ekstraksi Backup** | `android:allowBackup="false"` dan `android:fullBackupContent="false"` di `/android/app/src/main/AndroidManifest.xml`. |
| **WebView Hardening** | `MainActivity.kt` menyetel `domStorageEnabled = false`, `allowFileAccess = false`, `allowContentAccess = false`, `mixedContentMode = MIXED_CONTENT_NEVER_ALLOW`, serta memuat UI hanya lewat `WebViewAssetLoader` pada origin `https://appassets.androidplatform.net/assets/web/index.html` (`usesCleartextTraffic="false"`). |
| **Sanitasi Log & Perlindungan Credential** | Baik UI (`sanitizeBotLogMessage` di `src/core/botBridge.ts`) maupun native (`AndroidBotBridgeHost.sanitizeLogForUi`) menyensor pola `noiseKey`, `signedIdentityKey`, `signedPreKey`, `advSecretKey`, `pairingKey`, `privateKey`, `encKey`, `macKey`, `auth_info`, `creds.json`, `token`, dan `apikey`. |
| **Penghapusan Sesi Disengaja** | `stopBot()` tidak pernah menghapus folder auth. Penghapusan `auth_info_baileys` hanya terjadi lewat `deleteSession()` setelah pengguna menyetujui dialog konfirmasi di UI (`PairingSessionView.tsx`). |
| **Signing APK Aman (Tanpa Secret di Git)** | `/android/app/build.gradle.kts` membaca konfigurasi release keystore hanya dari `android/keystore.properties` (ter-ignore di Git) atau environment variables `CUYARA_LITE_*`, dengan `enableV2Signing = true` & `enableV3Signing = true`. |
| **Native Binary Read-Only (Android 15–17)** | `jniLibs.useLegacyPackaging = false` di `app/build.gradle.kts` agar `.so` dibaca langsung dari APK tanpa menulis binary executable yang dapat dimutasi ke folder app (mematuhi pembatasan `System.load()` pada Android 17). |

---

## 2. Audit Permission (`AndroidManifest.xml`)

Seluruh permission yang diminta telah dibatasi seminimal mungkin:

1. `INTERNET` & `ACCESS_NETWORK_STATE` — Diperlukan untuk komunikasi protokol WhatsApp WebSocket di runtime on-device pada tahap lanjutan.
2. `FOREGROUND_SERVICE` & `FOREGROUND_SERVICE_DATA_SYNC` — Diperlukan agar `BotForegroundService` berjalan secara transparan saat bot aktif.
3. `POST_NOTIFICATIONS` — Diminta di runtime pada Android 13+ (`Build.VERSION_CODES.TIRAMISU`) lewat alur onboarding wajib (`SystemReliabilityBridge`) agar notifikasi status `BotForegroundService` aktif dan tidak dibungkam.
4. `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` — Digunakan untuk membuka dialog resmi pengecualian Doze / Penghematan Baterai Android (`Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`) serta status `PowerManager.isIgnoringBatteryOptimizations()` pada onboarding wajib latar belakang. *Catatan distribusi Google Play:* bila kelak didistribusikan ke Play Store, izin ini harus memakai pengecualian kebijakan inti atau dialihkan ke `ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS` agar tidak ditolak review Play Store.
**Permission sensitif yang TIDAK diminta:** `WAKE_LOCK` (telah dihapus pada audit `BotForegroundService` / `AndroidManifest.xml`), `READ_CONTACTS` (sinkronisasi kontak berasal dari protokol store bot, bukan buku telepon sistem), `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `MANAGE_EXTERNAL_STORAGE`, `ACCESS_FINE_LOCATION`, `REQUEST_INSTALL_PACKAGES`, `SYSTEM_ALERT_WINDOW`, `QUERY_ALL_PACKAGES`, maupun `AccessibilityService`.

---

## 3. Analisis Risiko False Positive Google Play Protect (Sideload APK / On-Device Runtime)

Aplikasi Android yang didistribusikan di luar Play Store (sideload APK debug/release) dan membundel runtime native (Javet `libjavet-node-android.so` / V8 JIT) berpotensi memicu peringatan atau pemindaian Play Protect karena faktor berikut:

1. **Aplikasi Baru / Reputasi Keystore Baru:** Sertifikat penandatangan yang belum memiliki riwayat di katalog Play Protect sering memicu dialog *"App scan recommended"* saat sideload pertama.
2. **Bundling Mesin JavaScript/Node.js & Kemampuan JIT / Dynamic Evaluation:** Mesin V8/Node.js memiliki ukuran binary `.so` besar dan mengeksekusi script JS dari `assets/bot-runtime/`. Bila script tidak dibundel statis dan diverifikasi hash-nya, heuristik keamanan dapat mengklasifikasikannya sebagai *dynamic code loading* (DCL).
3. **Foreground Service Persisten + WakeLock:** Layanan latar belakang yang berjalan lama pada sideloaded app diawasi ketat agar tidak menyerupai spyware/adware tersembunyi.

### Langkah Mitigasi Teknis yang Sah (Tanpa Menghindari Play Protect)
- **Transparansi Penuh ke Pengguna:** Selalu tampilkan notifikasi foreground service yang jelas (`BotForegroundService`), status koneksi nyata (tidak memalsukan koneksi saat Mock), dan kontrol eksplisit `Start` / `Stop` / `Delete Session`.
- **Tidak Ada Dynamic Code Download:** Seluruh kode runtime `CUYARA Lite` (`@ITSME.CUYA / itsmecuya/CUYARA-Lite`) dan dependency-nya wajib dibundel langsung di dalam APK/assets (bukan mengunduh script `.js` atau binary dari internet saat runtime).
- **Release Signing Konsisten (v2/v3 APK Signature):** Gunakan satu keystore rilis pribadi yang dijaga aman di luar repository; jangan menandatangani APK distribusi dengan `debug.keystore` atau keystore berganti-ganti.
- **Metadata & Identitas Jelas:** Paket `com.cuyara.lite`, nama `CUYARA Lite`, dan deskripsi layanan konsisten.

---

## 4. Prosedur Banding Resmi Jika Terjadi False Positive Google Play Protect

> **ATURAN KERAS:** Pengembang dan dokumentasi ini **melarang** segala upaya mematikan, menipu, mengaburkan kode (*obfuscation* agresif untuk menyembunyikan perilaku), atau melewati Google Play Protect.

Jika APK rilis `CUYARA Lite` yang sudah ditandatangani dengan benar terkena deteksi *false positive* saat diuji/dipindai oleh Google Play Protect:

1. **Verifikasi Ulang Keaslian Build:**
   - Pastikan APK dibuat dari *clean build* memakai keystore rilis resmi (cek sertifikat via `apksigner verify --print-certs app-release.apk`).
   - Pastikan tidak ada binary atau script pihak ketiga tak dikenal di `assets/` atau `jniLibs/`.
2. **Siapkan Informasi Teknis Lengkap:**
   - Nama aplikasi (`CUYARA Lite`), Package Name (`com.cuyara.lite`), SHA-256 hash APK (`sha256sum app-release.apk`), dan SHA-256 sertifikat penandatangan.
   - Penjelasan terbuka fungsi aplikasi: konsol otomasi status WhatsApp lokal (*on-device*) dengan notifikasi `ForegroundService` eksplisit dan tanpa pengumpulan data tersembunyi.
3. **Ajukan Review Resmi ke Google Play Protect:**
   - Kunjungi portal resmi **Google Play Protect App Review / Appeals**:  
     `https://support.google.com/googleplay/android-developer/contact/protectappeals`
   - Unggah atau sertakan tautan verifikasi APK rilis, jelaskan perilaku aplikasi (termasuk keberadaan Javet runtime on-device di `arm64-v8a` bila sudah masuk Fase 2+), dan cantumkan alasan mengapa deteksi bersifat *false positive*.
4. **Tunggu Hasil Analisis & Jangan Memaksa Distribusi Sebelum Clear:**
   - Ikuti umpan balik tim peninjau Google apabila ada izin, kebijakan DCL, atau konfigurasi manifest yang diminta untuk disesuaikan.

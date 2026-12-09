# DEVICE_TEST_PLAN.md — Rencana Pengujian Perangkat Fisik (Redmi Note 8 Pro · Android 13)

**Perangkat Target Awal:** Xiaomi Redmi Note 8 Pro  
**Chipset / ABI:** MediaTek Helio G90T (`arm64-v8a`)  
**OS Target:** Android 13 (API 33 — Custom/Port ROM berbasis Android 13 atau MIUI/HyperOS port)  
**Aplikasi:** CUYARA Lite (`com.cuyara.lite`)

> **Status Saat Ini:** Belum dieksekusi di perangkat fisik. Seluruh skenario di bawah ini wajib dijalankan setelah APK debug berhasil di-build di Android Studio.

---

## 1. Persiapan Perangkat Redmi Note 8 Pro Sebelum Pengujian

1. Aktifkan **Developer Options** → aktifkan **USB Debugging**.
2. Sambungkan perangkat ke PC via USB dan verifikasi arsitektur ABI perangkat:
   ```bash
   adb shell getprop ro.product.cpu.abilist
   adb shell getprop ro.build.version.release
   adb shell getprop ro.build.version.sdk
   ```
   Pastikan `arm64-v8a` muncul di daftar ABI utama dan SDK terbaca `33` (Android 13).
3. Siapkan kabel USB stabil karena MediaTek Helio G90T kerap mengalami sleep USB jika layar mati tanpa mode *Stay awake* saat logging Logcat.

---

## 2. Fase Uji A — Build Readiness & WebView UI (Tanpa Javet/Baileys — Tahap Saat Ini)

| ID Uji | Skenario Pengujian | Prosedur Uji | Kriteria Lulus |
|---|---|---|---|
| **RN8P-01** | Instalasi & Launch APK Debug | `adb install -r app-debug.apk` lalu buka `CUYARA Lite` | Aplikasi terbuka dengan tema gelap `#09090B` (tanpa white flash), `SplashGate` muncul lalu masuk ke Dashboard tanpa crash. |
| **RN8P-02** | Runtime Permission `POST_NOTIFICATIONS` (API 33) | Tekan tombol `Aktifkan Notifikasi` pada modal onboarding wajib saat app pertama dibuka | Dialog izin Android 13 muncul; bila ditolak permanen, fallback membuka Setelan Notifikasi aplikasi dan status ter-update saat kembali ke app (`onResume`). |
| **RN8P-03** | WebViewAssetLoader & Aset `./assets/` | Inspect via `chrome://inspect/#devices` | Semua file CSS/JS (`./assets/index-*.js`, `./assets/index-*.css`) berstatus HTTP 200 di `https://appassets.androidplatform.net/assets/web/`. |
| **RN8P-04** | Jujur Mode Mock Preview | Cek banner di atas konten utama | Banner `MODE MOCK ADAPTER PREVIEW` tampil; tidak ada klaim terhubung WhatsApp nyata. |
| **RN8P-05** | `WebChromeClient.onShowFileChooser` (`Post Story`) | Buka tab `Post Story` → `Foto`/`Video`/`Audio` → pilih file dari galeri | Pemilih dokumen Android 13 terbuka dan mengembalikan nama file ke preview UI. |
| **RN8P-06** | Rotasi Layar & Predictive Back | Putar perangkat portrait ↔ landscape dan tekan tombol/gestur Back | Layout menyesuaikan tanpa crash; Back menavigasi atau menutup app secara bersih. |
| **RN8P-07** | Keamanan Penyimpanan Internal & `allowBackup` | `adb shell run-as com.cuyara.lite.debug ls -la files` & `dumpsys package` | Folder `auth_info_baileys`, `bot`, `downloads` ada di `filesDir`; `ALLOW_BACKUP` bernilai false; `localStorage` kosong dari data sesi. |
| **RN8P-08** | Gate Wajib Izin Latar Belakang (`SystemReliabilityBridge`) | Buka pertama kali setelah install fresh; uji tombol Autostart MIUI, Penghemat Baterai, & Izin Aplikasi | Modal onboarding tidak bisa ditutup sebelum Notifikasi + Baterai Unrestricted aktif dan Autostart dikonfirmasi; tombol `Selesai & Jalankan Aplikasi` terbuka setelah semua siap. |

---

## 3. Fase Uji B — Pengujian Khusus MIUI / OEM Background Killer (MediaTek Helio G90T · Android 13)

Karena Redmi Note 8 Pro (terutama pada ROM MIUI/port Android 13) memiliki task-killer agresif, pengujian berikut wajib dijalankan saat `BotForegroundService` diaktifkan pada Fase 2 (setelah Javet & Baileys terpasang):

1. **Uji Tanpa Pengecualian OEM (Baseline):**
   - Jalankan `BotForegroundService`, matikan layar selama 15 menit, lalu cek via `adb shell dumpsys activity services com.cuyara.lite`. Catat apakah service dimatikan oleh *MIUI PowerKeeper*.
2. **Uji Dengan Konfigurasi Pengguna yang Sah (Dokumentasi Panduan User):**
   - **Autostart / Background Autostart:** *Settings → Apps → Manage apps → CUYARA Lite → Autostart = ON*.
   - **Battery Saver:** *Battery saver → No restrictions*.
   - **Lock Recent Apps:** Kunci kartu CUYARA Lite dengan ikon gembok di layar *Recent Apps*.
   - Matikan layar selama 30–60 menit; verifikasi notifikasi foreground service tetap hidup dan heartbeat WebSocket tetap berjalan.
3. **Uji Thermal & Performa MediaTek Helio G90T:**
   - Pantau pemakaian RAM V8/Javet Node.js (`adb shell dumpsys meminfo com.cuyara.lite`) saat menjalankan 15 fitur `CUYARA Lite` + unduh media status. Target: tidak terjadi OOM kill saat RAM bebas terbatas.

---

## 4. Fase Uji C — Regresi Kompatibilitas Lintas Versi (Android 14–17)

Setelah lolos di Redmi Note 8 Pro (Android 13):
1. **Android 14 (API 34):** Verifikasi `startForeground(..., FOREGROUND_SERVICE_TYPE_DATA_SYNC)` tanpa `MissingForegroundServiceTypeException`.
2. **Android 15 (API 35) & 16 (API 36):**
   - Verifikasi **16 KB page size** pada perangkat/emulator 16 KB (wajib Javet >= v4.1.4).
   - Verifikasi tidak ada tabrakan UI dengan status bar/navigasi (Edge-to-Edge `WindowInsets`).
   - Simulasikan `onTimeout` 6 jam `dataSync` (`adb shell am compat enable ...` / uji lifecycle timeout) untuk memastikan service berhenti bersih tanpa merusak `creds.json`.
3. **Android 17 (API 37):**
   - Verifikasi `System.load()` native `.so` read-only (`useLegacyPackaging = false`) tidak melempar `UnsatisfiedLinkError`.
   - Verifikasi resizability layar lebar (`sw >= 600dp` / multi-window split screen di Android 17).

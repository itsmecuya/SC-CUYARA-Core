# CUYARA Lite — Foreground Service Architecture Audit (Android 13–17)

**Komponen yang Diaudit:**
- `/android/app/src/main/java/com/cuyara/lite/service/BotForegroundService.kt`
- `/android/app/src/main/java/com/cuyara/lite/MainActivity.kt`
- `/android/app/src/main/AndroidManifest.xml`

---

## 1. Status Audit & Batasan Kejujuran

### VERIFIED (Berdasarkan Dokumentasi Resmi Android 13–17 & Audit Kode)
- `FOREGROUND_SERVICE_TYPE_DATA_SYNC` pada **Android 15 (API 35) hingga Android 17 (API 37)** dibatasi **maksimal kumulatif 6 jam dalam periode 24 jam** (dibagi lintas seluruh service `dataSync` milik aplikasi) dan hanya reset jika pengguna membuka/membawa aplikasi kembali ke foreground.
- Ketika kuota 6 jam terlampaui, sistem memanggil `Service.onTimeout(startId, fgsType)` dan hanya memberi waktu beberapa detik untuk memanggil `stopSelf()`. Kegagalan berhenti memicu crash fatal `RemoteServiceException` / `ForegroundServiceDidNotStopInTimeException`.
- Mulai **Android 12 (API 31)** hingga **Android 17 (API 37)**, aplikasi dilarang memulai Foreground Service dari background (`ForegroundServiceStartNotAllowedException`), termasuk dari `BOOT_COMPLETED` pada Android 15+ untuk tipe `dataSync`.
- **Kesimpulan arsitektur kritis:** `BotForegroundService` dengan tipe `dataSync` **TIDAK DAPAT** menjalankan bot WhatsApp Baileys secara terus-menerus 24/7 tanpa interaksi pengguna pada Android 15–17.
- Perbaikan keamanan kode pada `BotForegroundService.kt`, `MainActivity.kt`, dan `AndroidManifest.xml` telah diterapkan (lihat Bagian 4).

### NOT VERIFIED (Belum Diuji Runtime)
- Perilaku nyata `onTimeout(startId, fgsType)` saat jam ke-6 tercapai di Android 15/16/17 emulator/perangkat.
- Ketahanan proses WebView + `BotForegroundService` terhadap pembunuhan latar belakang agresif **MIUI / HyperOS** pada perangkat fisik **Redmi Note 8 Pro (Android 13 / API 33)**.
- Konsumsi memori & stabilitas `BotForegroundService` setelah Node.js (Javet) berjalan nyata (belum diintegrasikan).

### BLOCKED
- Uji langsung start/stop/timeout FGS pada perangkat fisik Redmi Note 8 Pro dan emulator API 35–37 **TERBLOKIR** di container (tidak ada Android SDK, emulator, maupun koneksi `adb`).

---

## 2. Evaluasi Kesesuaian `FOREGROUND_SERVICE_TYPE_DATA_SYNC` untuk Bot WhatsApp

| Aspek | Kondisi Android 13 (API 33) | Kondisi Android 14 (API 34) | Kondisi Android 15–17 (API 35–37) | Dampak ke CUYARA Lite |
| :--- | :--- | :--- | :--- | :--- |
| **Deklarasi Manifest & Izin** | `FOREGROUND_SERVICE` + `POST_NOTIFICATIONS` runtime | Wajib `android:foregroundServiceType="dataSync"` + izin `FOREGROUND_SERVICE_DATA_SYNC` | Sama seperti API 34 | Sudah dipenuhi di `AndroidManifest.xml` |
| **Batas Durasi `dataSync`** | Tidak ada batas keras OS 6 jam *(tetapi dibatasi MIUI Battery Saver / Doze)* | Tidak ada batas keras 6 jam | **Maksimal kumulatif 6 jam / 24 jam** | **Sesi WebSocket 24/7 terhenti di jam ke-6** jika aplikasi tidak dibuka lagi |
| **Start dari Background** | Dibatasi (`ForegroundServiceStartNotAllowedException`) | Dibatasi ketat | Diperketat (`BOOT_COMPLETED` & overlay tanpa window aktif diblokir) | Tidak bisa auto-restart diam-diam setelah proses mati / perangkat reboot |
| **Perilaku saat UI Ditutup / Swipe Away** | Service tetap berjalan jika FGS aktif hingga dimatikan user/OS/MIUI | Service tetap berjalan selama kuota & tidak di-kill OS | Service berjalan **maksimal sisa kuota 6 jam** lalu kena `onTimeout` | `MainActivity.onDestroy()` memutus WebView & `bridgeHost`, **tidak** memanggil `stopService` |
| **Keamanan Sesi `auth_info_baileys`** | Aman di `filesDir` | Aman di `filesDir` | Aman di `filesDir` | `onTimeout` & `onDestroy` **tidak pernah menghapus kredensial** |

---

## 3. Evaluasi Alternatif Arsitektur yang Sah (Tanpa Penyalahgunaan Tipe FGS)

| Opsi / API Android | Layak untuk CUYARA Lite? | Alasan Teknis & Kebijakan Resmi |
| :--- | :--- | :--- |
| **`dataSync` (Aktif Saat Sesi User)** | **Ya, untuk sesi aktif berbatas waktu** | Jujur secara teknis & sesuai kebijakan untuk sinkronisasi jaringan yang dimulai pengguna, tetapi harus menerima batas **6 jam/24 jam** pada Android 15–17. |
| **`remoteMessaging`** | **Berisiko Tinggi / Tidak Direkomendasikan untuk Bot Otomasi** | Ditujukan bagi aplikasi perpesanan/kontinuitas pesan antar-perangkat resmi (sering membutuhkan FCM high-priority wakeup agar bisa start dari background). Membungkus bot otomasi WhatsApp Web pihak ketiga ke `remoteMessaging` berisiko ditolak Google Play review. |
| **`connectedDevice`** | **TIDAK SAH (Pelanggaran)** | Hanya untuk komunikasi perangkat keras eksternal via Bluetooth/BLE/USB/CompanionDeviceManager dan mensyaratkan runtime hardware permissions (`BLUETOOTH_CONNECT`, dll). Dilarang keras dipakai untuk soket internet WhatsApp. |
| **`specialUse`** | **TIDAK DIREKOMENDASIKAN** | Memerlukan `<property android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE>` serta tinjauan video Google Play Console yang ketat. Google Play secara eksplisit menolak penggunaan `specialUse` hanya untuk mengakali batas 6 jam `dataSync`. |
| **`WorkManager` (`work-runtime-ktx`)** | **Pendamping yang Sah (Bukan Pengganti Soket 24/7)** | Cocok untuk pekerjaan periodik singkat (cek jadwal posting/pemeliharaan cache), tetapi setiap eksekusi dibatasi (~10 menit) dan tunduk pada Doze/App Standby Buckets sehingga tidak bisa menjaga koneksi WebSocket Baileys tetap terbuka 24 jam. |
| **User-Initiated Session Lifecycle** | **ARSITEKTUR UTAMA YANG DISARANKAN** | Bot dijalankan secara eksplisit oleh pengguna dari UI (`START`), menampilkan notifikasi status berkelanjutan, menyimpan state & sesi `auth_info_baileys` secara aman di `filesDir`, dan berhenti bersih ketika kuota 6 jam tercapai (meminta pengguna membuka ulang app). |

> **Realita Penting Perangkat Non-Play / Xiaomi MIUI (Redmi Note 8 Pro):**  
> Bahkan pada Android 13 (API 33) yang belum memiliki batas 6 jam `dataSync`, **Xiaomi MIUI** akan mematikan proses latar belakang jika mode penghemat baterai MIUI aktif. Pengguna harus mengaktifkan opsi penghemat baterai *"No restrictions / Tidak ada pembatasan"* secara manual di pengaturan Android bila ingin sesi berjalan lama.

---

## 4. Koreksi Konkret yang Diterapkan pada Tahap Ini

1. **`BotForegroundService.kt` — Mengubah `START_STICKY` menjadi `START_NOT_STICKY`:**
   - Pada kode sebelumnya, `START_STICKY` memerintahkan OS untuk mencoba me-restart service setelah kill dengan `Intent == null`. Pada Android 14–17, restart tanpa konteks foreground atau saat kuota `dataSync` habis berisiko gagal / menghabiskan sisa kuota saat runtime Node.js belum aktif. `START_NOT_STICKY` memastikan service hanya hidup ketika dimulai secara eksplisit oleh pengguna.
2. **`BotForegroundService.kt` — Memperbaiki Penanganan `onTimeout(startId, fgsType)` & `ServiceCompat`:**
   - Menggunakan `ServiceCompat.startForeground` & `ServiceCompat.stopForeground(..., STOP_FOREGROUND_REMOVE)`.
   - Saat `onTimeout` dipanggil OS (Android 15+), service langsung melepas status foreground, mencatat `lastTimeoutEpochMs`, menampilkan notifikasi informatif non-ongoing (`TIMEOUT_NOTIFICATION_ID`) bahwa batas 6 jam tercapai dan sesi `auth_info_baileys` tetap tersimpan, lalu memanggil `stopSelf(startId)` dalam masa tenggang agar tidak melempar `RemoteServiceException`.
3. **Penghapusan Blanket 1-Hour `PARTIAL_WAKE_LOCK` (`BotForegroundService.kt` & `AndroidManifest.xml`):**
   - Kode sebelumnya menahan `PARTIAL_WAKE_LOCK` selama 60 menit penuh sejak service start, dan mendeklarasikan `android.permission.WAKE_LOCK`.
   - Blanket WakeLock berdurasi 1 jam menguras baterai signifikan, tidak melewati pembatasan 6 jam `dataSync` maupun Doze network restriction, serta memicu sistem manajemen daya OEM (seperti MIUI/HyperOS) menghentikan aplikasi lebih agresif. Oleh karena itu `WAKE_LOCK` dihapus pada tahap ini; apabila fase Javet nanti membutuhkan lock singkat untuk operasi media kritis, harus menggunakan lock berdurasi sangat pendek (detik) atau diserahkan ke lapisan jaringan standar.
4. **`MainActivity.kt` — Guard `ForegroundServiceStartNotAllowedException`:**
   - `ensureForegroundServiceStarted()` kini menangkap `ForegroundServiceStartNotAllowedException` (API 31+) dan melaporkannya ke log WebView UI daripada membiarkan aplikasi crash jika terjadi transisi lifecycle ke latar belakang.
5. **Sinkronisasi Shutdown / Pemulihan Aman:**
   - `BotForegroundService` menyediakan `ACTION_STOP_SERVICE` untuk penghentian eksplisit.
   - `AppStorageLayout` tetap menjadi satu-satunya pengelola `auth_info_baileys`, dan **tidak pernah** dihapus oleh `onTimeout`, `onDestroy`, maupun `STOP`.

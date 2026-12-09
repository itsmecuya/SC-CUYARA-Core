# ANDROID_VERSION_COMPATIBILITY.md — Matriks Kompatibilitas Android 13 (API 33) hingga Android 17 (API 37)

**Konfigurasi Target Gradle Aktual (`/android/app/build.gradle.kts`):**
- `compileSdk = 37`
- `targetSdk = 37`
- `minSdk = 26`
- `abiFilters = ["arm64-v8a"]`
- `AGP = 8.9.1` (`/android/build.gradle.kts` — minimal `8.9.0-rc01` untuk API 37)

> **Status Kejujuran Pengujian:** Belum ada versi Android yang sudah diuji di perangkat fisik pada tahap ini. Android 13 akan diuji terlebih dahulu di **Redmi Note 8 Pro (MediaTek Helio G90T)**; Android 14–17 (**termasuk API 37**) belum teruji di perangkat fisik.

---

## 1. Justifikasi Pemilihan `minSdk = 26` (Bukan Asal Angka)

1. **Kebutuhan Native Runtime (`javet-node-android`):** Native binary `libnode` pada Javet mensyaratkan minimal **API 24+** (`minSdk >= 24`) dan fokus 64-bit (`arm64-v8a`).
2. **Kebutuhan API NotificationChannel & ForegroundService Modern:** Android 8.0 (**API 26**) memperkenalkan `NotificationChannel` dan `startForegroundService()` secara wajib. Menetapkan `minSdk = 26` menghilangkan jalur kode warisan pra-Oreo untuk kanal notifikasi sekaligus menjamin TLS/BoringSSL & WebView modern.
3. **Cakupan Perangkat Uji:** Perangkat uji awal **Redmi Note 8 Pro** menjalankan **Android 13 (API 33)**, jauh di atas `minSdk = 26`.

---

## 2. Matriks Kompatibilitas API 33 sampai API 37

| Aspek Platform | Android 13 (API 33) — *Redmi Note 8 Pro* | Android 14 (API 34) | Android 15 (API 35) | Android 16 (API 36) | Android 17 (API 37) | Mitigasi di Source Code Aktual |
|---|---|---|---|---|---|---|
| **Runtime Notifikasi (`POST_NOTIFICATIONS`)** | Wajib izin runtime (`TIRAMISU`). | Wajib izin runtime. | Wajib izin runtime. | Wajib izin runtime. | Wajib izin runtime. | `MainActivity.requestNotificationPermissionIfNeeded()` cek `Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU`. |
| **Foreground Service Type (`dataSync`)** | `startForeground(id, notif, TYPE)` pada `API >= Q`. | Wajib deklarasi `foregroundServiceType="dataSync"` di Manifest + runtime `startForeground(..., TYPE)` (`UPSIDE_DOWN_CAKE`). | **Batas 6 jam / 24 jam** untuk `dataSync` + wajib `Service.onTimeout()`. | Tetap berlaku batas 6 jam `dataSync`. | Tetap berlaku batas 6 jam `dataSync`. | `BotForegroundService` pakai runtime version check (`UPSIDE_DOWN_CAKE`, `Q`) + override `onTimeout(startId, fgsType)` untuk shutdown aman tanpa hapus auth. |
| **Edge-to-Edge & System Bars** | Opsional (`setDecorFitsSystemWindows`). | Opsional. | **Wajib Edge-to-Edge** (masih ada opt-out sementara). | **Opt-out dihapus total**; WebView otomatis merender di belakang status/nav bar. | Wajib Edge-to-Edge. | `MainActivity` membungkus `WebView` di `FrameLayout` + `ViewCompat.setOnApplyWindowInsetsListener` (`systemBars() or displayCutout()`). |
| **Native Libraries Javet (`.so`) & 16 KB Page Size** | Halaman 4 KB (`arm64-v8a` standar). | Dukungan preview 16 KB. | **Wajib 16 KB ELF page alignment** di perangkat baru; butuh **Javet >= v4.1.4**. | Penegakan 16 KB page size pada Play/perangkat baru. | **Larangan `System.load()` pada file `.so` mutable**. | `jniLibs.useLegacyPackaging = false` di `app/build.gradle.kts`; Javet ditunda sampai versi `>= 4.1.4` teruji ARM64. |
| **Large-Screen Resizability & Orientasi** | Diatur manifest. | Diatur manifest. | Rekomendasi adaptif. | Transisi resizability. | **Opt-out orientasi/resizability dihapus** pada layar `sw >= 600dp`. | Manifest memakai `resizeableActivity="true"` + `configChanges="orientation\|screenSize\|smallestScreenSize\|screenLayout\|keyboardHidden"`. |
| **WebView & `WebViewAssetLoader`** | Didukung penuh (`androidx.webkit:1.11.0`). | Didukung penuh. | Didukung penuh + Edge-to-Edge safe via parent padding. | Didukung penuh. | Didukung penuh; `domStorageEnabled = false`, `allowFileAccess = false`. | `BotWebViewClient` + `BridgeShimInjector` (`DOCUMENT_START_SCRIPT` dengan fallback `onPageStarted`). |
| **Predictive Back** | Opt-in / `OnBackPressedCallback`. | Didukung. | Animasi back sistem. | Aktif secara default pada `targetSdk >= 36`. | Aktif penuh. | `MainActivity` menggunakan `onBackPressedDispatcher.addCallback(...)` (bukan `onBackPressed()` deprecated). |
| **Status Pengujian Saat Ini** | **Belum diuji fisik** (target utama Redmi Note 8 Pro) | **Belum diuji** | **Belum diuji** | **Belum diuji** | **Belum diuji** | Dilarang mengklaim lolos hingga test fisik/emulator dijalankan. |

---

## 3. Audit Dependency yang Perlu Diperbarui / Diperhatikan untuk API 35–37

1. **AGP (`8.9.1`) & Gradle (`>= 8.11.1`):** Wajib versi minimal `8.9.0-rc01` di Android Studio Meerkat (2024.3.1+) untuk mem-build `compileSdk = 37`.
2. **AndroidX Libraries (`core-ktx:1.13.1`, `appcompat:1.7.0`, `activity-ktx:1.9.0`, `webkit:1.11.0`):** Library ini dirancang pada era API 34/35. Dapat dikompilasi di `compileSdk = 37`, namun saat sync di Android Studio perlu dicek apakah rilis AndroidX terbaru (mis. `core-ktx 1.15+` / `webkit 1.12+`) dibutuhkan apabila muncul warning API deprecated atau fitur baru WebView API 36–37.
3. **Javet (`com.caoccao.javet:javet-node-android`):** Belum dipasang. **Tidak kompatibel jika memakai versi `< 4.1.4`** karena isu 16 KB page size pada Android 15–17.
4. **Keterbatasan Arsitektur `FOREGROUND_SERVICE_TYPE_DATA_SYNC` di Android 15–17:** Karena bot WhatsApp berorientasi koneksi soket berkepanjangan (> 6 jam/hari), pada Android 15–17 `dataSync` akan dihentikan sistem setelah akumulasi 6 jam/24 jam (`onTimeout()`). Pada fase integrasi runtime nyata nanti, tim harus mengevaluasi apakah pengguna perlu memulai ulang sesi manual, menjadwalkan pemeriksaan berkala via `WorkManager`, atau mengevaluasi tipe layanan yang sah sesuai kebijakan Play Store.

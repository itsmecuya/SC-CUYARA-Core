# CUYARA Lite — Android Build Readiness & Audit Report

**Identitas Proyek:**
- **Product Name:** CUYARA Lite
- **Internal Project:** CUYARA KW
- **Application ID / Namespace:** `com.cuyara.lite`
- **Target API:** `minSdk = 26`, `compileSdk = 37`, `targetSdk = 37`
- **ABI:** `arm64-v8a`
- **Status Bridge Native:** `BridgeShimInjector.NATIVE_RUNTIME_INTEGRATED = false` (Mock fallback tetap aktif; Javet & Baileys belum dipasang)

---

## 1. Status Global: VERIFIED vs NOT VERIFIED vs BLOCKED

| Kategori | Item | Detail Singkat |
| :--- | :--- | :--- |
| **VERIFIED** | Bundle Web UI (`vite build` + `tsc --noEmit`) | Build SPA Vite (`base: './'`) & audit tipe TypeScript lulus tanpa error dan aset disalin ke `/android/app/src/main/assets/web/`. |
| **VERIFIED** | Kontrak 16 Method `BotRuntimeBridge` | Kontrak UI JS (`src/core/autoReadStoryTypes.ts`) dan shim (`android-bridge-shim.js`) konsisten dengan `AndroidBotBridgeHost.kt` (tidak diubah). |
| **VERIFIED** | Onboarding Wajib Latar Belakang (`SystemReliabilityBridge`) | `BackgroundReliabilityManager.kt` & `SystemReliabilityBridge.kt` (`__CuyaraLiteSystemBridge`) memverifikasi notifikasi, baterai unrestricted, auto-revoke, dan membuka layar Autostart OEM tanpa mengubah kontrak 16 method. |
| **VERIFIED** | Koreksi Toolchain Konfigurasi untuk API 37 | `/android/build.gradle.kts`, `/android/app/build.gradle.kts`, `/android/gradle.properties`, dan `/android/gradle/wrapper/gradle-wrapper.properties` dikoreksi ke **AGP `9.1.1` + Gradle `9.3.1` + Built-in Kotlin (`2.2.10`) + JDK `17`**. |
| **VERIFIED** | Audit Manifest & Storage Security | `allowBackup="false"`, `fullBackupContent="false"`, `usesCleartextTraffic="false"`, `domStorageEnabled = false`, `auth_info_baileys` hanya di `context.filesDir`, dan `WAKE_LOCK` blanket telah dihapus. |
| **VERIFIED** | Audit & Hardening `BotForegroundService` | Diperbaiki ke `START_NOT_STICKY`, `ServiceCompat.startForeground/stopForeground`, `onTimeout(startId, fgsType)` aman (tanpa menghapus sesi), serta guard `ForegroundServiceStartNotAllowedException` di `MainActivity.kt`. |
| **NOT VERIFIED** | Kompilasi Gradle Nyata (`assembleDebug` / `assembleRelease`) | File Gradle sudah diaudit secara statis terhadap dokumentasi resmi, namun **belum pernah dikompilasi oleh Gradle/AGP sesungguhnya**. |
| **NOT VERIFIED** | Kepatuhan 16 KB `.so` & `minSdk` Javet | Belum ada library Javet yang dipasang; kepatuhan ELF 16 KB (`0x4000`) & ABI `arm64-v8a` Javet **belum terverifikasi**. |
| **NOT VERIFIED** | Uji Runtime WebView + Bridge + FGS di Perangkat | Perilaku di **Redmi Note 8 Pro (Android 13 / API 33)** dan emulator/perangkat **Android 14–17 (API 34–37)** belum diuji. |
| **BLOCKED** | Build APK di Container Ini | **Tidak ada JDK (`java`), Gradle binary, `gradle-wrapper.jar`, `gradlew`, maupun Android SDK (`compileSdk 37`)** di dalam container. |

---

## 2. Evaluasi Objektif `minSdk = 26` & ABI `arm64-v8a`

### Evaluasi `minSdk = 26` (Android 8.0)
- **Apakah `minSdk = 26` paksaan teknis?** **Tidak.**
  - AndroidX `core-ktx:1.19.1`, `activity-ktx:1.13.0`, dan `webkit:1.18.0` memiliki syarat minimum **API 23** (Android 6.0).
  - AndroidX `appcompat:1.7.1` memiliki syarat minimum **API 21**.
  - Perangkat uji fisik utama (**Redmi Note 8 Pro**) menjalankan **Android 13 (API 33)**.
  - Kebutuhan minimum pasti dari **Javet Android** (`minSdk` binary `.so`) umumnya API 23/24+, namun belum dikunci sampai artefak Javet resminya diaudit.
- **Alasan pemilihan `minSdk = 26`:**  
  `minSdk = 26` dipilih secara sadar sebagai **kebijakan kompatibilitas & keamanan** (menjamin dukungan native `NotificationChannel`, WebView multiprocess renderer isolation, serta TLS/Conscrypt modern tanpa percabangan API pre-Oreo). Jika di kemudian hari dibutuhkan dukungan perangkat Android 6.0–7.1 (API 23–25), nilai ini dapat diturunkan selama hasil inspeksi `.so` Javet mengizinkannya.

### Evaluasi ABI `arm64-v8a`
- `ndk.abiFilters += listOf("arm64-v8a")` dipertahankan sebagai ABI utama karena:
  1. Perangkat uji **Redmi Note 8 Pro (MediaTek Helio G90T)** adalah **64-bit ARM64 (`arm64-v8a`)**.
  2. Seluruh perangkat Android 13–17 modern yang relevan untuk runtime Node.js/V8 (Javet) berbasis `arm64-v8a`, dan Google Play mewajibkan dukungan 64-bit.
  3. Menghindari pembengkakan APK oleh binary 32-bit `armeabi-v7a` yang tidak efisien untuk heap V8/Node.js.
  - *Catatan Emulator Desktop:* Bila nanti menguji di emulator PC Intel/AMD (`x86_64`) tanpa emulator ARM64/Apple Silicon, sementara tambahkan `"x86_64"` hanya pada build lokal pengujian lalu kembalikan ke `"arm64-v8a"` sebelum rilis.

---

## 3. Daftar Blocker Menuju APK Debug & Rilis

1. **Blocker Lingkungan Build (Lokal Developer Machine Diperlukan):**
   - Pasang **Android Studio Otter / Panda** (atau rilis lebih baru) dengan **JDK 17** dan **Android SDK Platform 37 (Android 17)** + **SDK Build Tools 36.0.0 / 37.0.0**.
   - Hasilkan script wrapper yang hilang (`gradlew`, `gradlew.bat`, `gradle/wrapper/gradle-wrapper.jar`) menggunakan `gradle wrapper --gradle-version 9.3.1` atau Android Studio Sync.
2. **Blocker Ikon Launcher (Resource Polish):**
   - `AndroidManifest.xml` belum menyertakan `android:icon` / `android:roundIcon` adaptive mipmap; meski debug APK dapat di-build tanpa ikon khusus (memakai ikon default sistem), aplikasi layak produksi memerlukan ikon `mipmap-anydpi-v26`.
3. **Blocker Runtime Bot Nyata (Sengaja Ditunda ke Fase 2):**
   - `BridgeShimInjector.NATIVE_RUNTIME_INTEGRATED` bernilai `false`.
   - Dependensi **Javet Node.js ARM64** dan bundle **`@whiskeysockets/baileys`** (referensi `@ITSME.CUYA / itsmecuya/CUYARA-Lite`) belum diintegrasikan, sehingga `startBot`, `stopBot`, `reconnectBot`, `requestPairingCode`, `updateBotConfig`, `getContacts`, `syncContacts`, `postStory`, `executeBotCommand`, dan `getCapturedMedia` di `AndroidBotBridgeHost` sengaja mengembalikan pesan bahwa runtime Javet belum terintegrasi.
4. **Blocker Batas 6 Jam `dataSync` pada Android 15–17:**
   - Seperti diaudit di `FOREGROUND_SERVICE_ARCHITECTURE_AUDIT.md`, penggunaan `FOREGROUND_SERVICE_TYPE_DATA_SYNC` membatasi sesi latar belakang maksimal **6 jam kumulatif per 24 jam** di Android 15+. Desain produk tidak boleh menjanjikan uptime 24/7 tanpa interaksi pengguna pada API 35–37.

---

## 4. Ringkasan Dependensi Final (`/android/app/build.gradle.kts`)

- `com.android.application`: **`9.1.1`** *(built-in Kotlin `2.2.10`)*
- `androidx.core:core-ktx`: **`1.19.1`**
- `androidx.appcompat:appcompat`: **`1.7.1`**
- `androidx.activity:activity-ktx`: **`1.13.0`**
- `androidx.webkit:webkit`: **`1.18.0`**
- `org.jetbrains.kotlinx:kotlinx-coroutines-android`: **`1.11.0`**
- `Javet`: **Belum dipasang (Menunggu audit `.so` 16 KB)**
- `Baileys / Engine CUYARA Lite (itsmecuya/CUYARA-Lite)`: **Belum dipasang (Menunggu Fase 2 Runtime Integration)**

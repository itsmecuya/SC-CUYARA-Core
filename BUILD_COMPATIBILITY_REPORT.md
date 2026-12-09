# BUILD_COMPATIBILITY_REPORT.md — Laporan Audit Build Readiness & Kompatibilitas Gradle

**Tanggal Audit:** 2026-12-04  
**Project:** CUYARA Lite (`com.cuyara.lite`)  
**Cakupan Audit:** `/vite.config.ts`, `/package.json`, `/android/settings.gradle.kts`, `/android/build.gradle.kts`, `/android/app/build.gradle.kts`, `/android/gradle.properties`, `/android/app/src/main/AndroidManifest.xml`, serta seluruh file Kotlin/JS di `/android`.

---

## 1. Hasil Audit Konsistensi Gradle Kotlin DSL & Toolchain

| Parameter | Nilai di Source Aktual (`/android`) | Kebutuhan Kompatibilitas Resmi | Status Audit |
|---|---|---|---|
| **Application ID** | `com.cuyara.lite` (`/android/app/build.gradle.kts`) | Unik & konsisten dengan storage `/data/user/0/com.cuyara.lite/files/` | Konsisten |
| **Namespace Kotlin** | `com.cuyara.lite` (`/android/app/build.gradle.kts`) | Sama dengan package `MainActivity` & manifest | Konsisten |
| **AGP (`com.android.application`)** | `8.5.2` (`/android/build.gradle.kts`) | Membutuhkan **Gradle 8.7** & **JDK 17+** | Perlu Gradle Wrapper 8.7 saat sync di Android Studio |
| **Kotlin Android Plugin** | `1.9.24` (`/android/build.gradle.kts`) | Kompatibel dengan AGP `8.5.2` & `compileSdk = 34` | Konsisten |
| **`compileSdk` / `targetSdk`** | `34` / `34` | Disyaratkan oleh `androidx.core:core-ktx:1.13.1`, `appcompat:1.7.0`, `webkit:1.11.0`, `activity-ktx:1.9.0` | Konsisten |
| **`minSdk`** | `26` (Android 8.0) | Mendukung `NotificationChannel`, `WebViewAssetLoader`, dan aman untuk target ABI 64-bit | Konsisten |
| **Java / Kotlin Toolchain** | `JavaVersion.VERSION_17` / `jvmTarget = "17"` | Wajib untuk AGP 8.x | Konsisten |
| **NDK ABI Filter** | `abiFilters += listOf("arm64-v8a")` | Menyiapkan APK khusus arsitektur Android ARM64 fisik | Konsisten |
| **Javet / Baileys Versions** | **Sengaja belum dipasang / tidak ditebak** | Versi final ditentukan di Fase 2 setelah pengujian di perangkat ARM64 fisik | Sesuai batasan |

---

## 2. Masalah yang Ditemukan Saat Audit & Status Perbaikannya

### Masalah yang Sudah Diperbaiki pada Tahap Ini
1. **Vite `base` absolut merusak path `WebViewAssetLoader` (DIPERBAIKI):**
   - *Temuan:* `dist/index.html` sebelumnya mengacu `/assets/index-*.js`, yang akan menghasilkan HTTP 404 saat dimuat dari `https://appassets.androidplatform.net/assets/web/index.html`.
   - *Perbaikan:* Menambahkan `base: './'` di `/vite.config.ts`, menjalankan ulang `npm run build`, dan menyinkronkan ke `/android/app/src/main/assets/web/` (`./assets/index-*.js`).
2. **Race Condition Injeksi `BridgeShimInjector` pada `onPageFinished` (DIPERBAIKI):**
   - *Temuan:* React menjalankan `createBotRuntimeBridge()` saat mount awal sebelum `onPageFinished` dipanggil.
   - *Perbaikan:* Mengubah `BridgeShimInjector` untuk mendaftarkan `WebViewCompat.addDocumentStartJavaScript` sebelum load URL (dengan fallback `onPageStarted`), sambil tetap menjaga `NATIVE_RUNTIME_INTEGRATED = false`.
3. **Pemanggilan I/O pada Thread JavaBridge di `AndroidBotBridgeHost` & Return `"{}"` di `getBotConfig` (DIPERBAIKI):**
   - *Temuan:* `invokeAsync` sebelumnya berjalan sinkron tanpa coroutine scope dan mengembalikan `"{}"` jika `config.json` belum ada.
   - *Perbaikan:* Memindahkan seluruh `invokeAsync` ke `CoroutineScope(SupervisorJob() + Dispatchers.IO)` + `dispose()` di `MainActivity.onDestroy()`, serta menambahkan `buildDefaultConfigJson()` lengkap.
4. **Pemilih File `<input type="file">` di `PostStoryView` Tidak Berfungsi di WebView (DIPERBAIKI):**
   - *Temuan:* `MainActivity.kt` belum memiliki `WebChromeClient.onShowFileChooser`.
   - *Perbaikan:* Menambahkan `ActivityResultContracts.StartActivityForResult` + `WebChromeClient.onShowFileChooser` di `MainActivity.kt` dan dependency `androidx.activity:activity-ktx:1.9.0`.
5. **Tema Launch Window Flash (DIPERBAIKI):**
   - *Perbaikan:* Menambahkan `/android/app/src/main/res/values/themes.xml` (`Theme.CuyaraLite` dengan latar `#09090B`) dan menerapkannya ke `AndroidManifest.xml`.

---

## 3. Daftar Masalah yang Masih Menghalangi Build APK Langsung di Environment Saat Ini

| # | Penghalang Build / Rilis | Kategori | Dampak & Cara Penyelesaian |
|---|---|---|---|
| **BLK-01** | **Tidak adanya JDK, Gradle, dan Android SDK di container web saat ini** (`which java gradle adb` kosong) | Lingkungan Build | Kompilasi `./gradlew assembleDebug` tidak bisa dijalankan di server preview web ini. **Solusi:** Buka `/android` di **Android Studio** pada komputer developer dengan JDK 17 + Android SDK Platform 34. |
| **BLK-02** | **Belum tersedianya `gradle/wrapper/` (`gradlew`, `gradlew.bat`, `gradle-wrapper.jar`, `gradle-wrapper.properties`)** | Struktur Gradle | Proyek belum bisa dibuild via CLI `./gradlew` sebelum wrapper digenerate. **Solusi:** Android Studio akan men-generate wrapper saat Gradle Sync pertama, atau jalankan `gradle wrapper --gradle-version 8.7` di lokal. |
| **BLK-03** | **Belum adanya `android:icon` / `mipmap` khusus aplikasi di `AndroidManifest.xml`** | Aset Launcher | AGP dapat membangun APK debug dengan ikon default/fallback atau memunculkan warning pada build release/lint. **Solusi:** Tambahkan aset `mipmap-*` / adaptive icon CUYARA Lite sebelum build distribusi. |
| **BLK-04** | **Belum adanya script otomatis sinkronisasi `dist/` → `assets/web/` di `package.json`** | Workflow Build | Saat kode React diubah, developer harus mengulang `npm run build` dan menyalin `dist/index.html` + `dist/assets/` ke `android/app/src/main/assets/web/` secara manual sebelum build APK. |
| **BLK-05** | **Ketersediaan Font Google saat Offline (`fonts.googleapis.com` di `index.html`)** | Runtime Asset | Jika perangkat fisik tidak terhubung ke internet saat membuka APK, WebView fallback ke font sistem (UI tetap berjalan, tidak memblokir build). |

*(Catatan: Tidak adanya Javet dan Baileys pada tahap ini bukan error build APK debug UI/WebView; keduanya memang sengaja ditunda sesuai batasan hingga tahap integrasi runtime berikutnya.)*

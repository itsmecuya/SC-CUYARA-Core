# ANDROID_BUILD_GUIDE.md — Panduan Build & Instalasi APK Debug CUYARA Lite

**Aplikasi:** CUYARA Lite  
**Application ID / Namespace:** `com.cuyara.lite`  
**Target ABI:** `arm64-v8a`  
**Lokasi Project Android:** `/android`

---

## 1. Prasyarat Lingkungan Pengembangan (Host Developer)

Karena environment container web ini tidak memiliki JDK, Gradle, maupun Android SDK (`which java gradle adb` kosong), build APK debug dilakukan di mesin developer menggunakan **Android Studio**:

- **Android Studio** (dengan dukungan AGP 8.x)
- **JDK 17** (`JavaVersion.VERSION_17` & `kotlinOptions.jvmTarget = "17"` di `/android/app/build.gradle.kts`)
- **Android SDK Platform 34** (`compileSdk = 34`, `targetSdk = 34`) & Android SDK Build-Tools 34
- **Perangkat Android Fisik ARM64 (`arm64-v8a`)** dengan *USB Debugging* aktif (minimal Android 8.0 / API 26 sesuai `minSdk = 26`)

---

## 2. Langkah 1 — Bangun & Salin Aset Web Vite ke Android

Di direktori root project web (`/`):

```bash
npm install
npm run build
```

Pastikan `/vite.config.ts` memiliki `base: './'` (sudah dikonfigurasi) agar path `./assets/...` di `dist/index.html` valid saat dimuat dari subpath `/assets/web/` oleh `WebViewAssetLoader`.

Salin hasil `dist/` ke `android/app/src/main/assets/web/` **tanpa menghapus `android-bridge-shim.js`**:

```bash
rm -rf android/app/src/main/assets/web/assets
cp dist/index.html android/app/src/main/assets/web/index.html
cp -r dist/assets android/app/src/main/assets/web/assets
```

Verifikasi isi `/android/app/src/main/assets/web/`:
- `index.html` (memuat `./assets/index-*.js` dan `./assets/index-*.css`)
- `assets/index-*.js`
- `assets/index-*.css`
- `android-bridge-shim.js` (tetap ada, tidak tertimpa)

---

## 3. Langkah 2 — Buka Project `/android` di Android Studio & Sinkronisasi Gradle

1. Buka Android Studio → **File → Open** → pilih folder **`/android`**.
2. Karena `/android` belum menyertakan binary `gradle/wrapper/gradle-wrapper.jar` (lihat `BUILD_COMPATIBILITY_REPORT.md`), izinkan Android Studio men-generate **Gradle Wrapper** atau jalankan di terminal lokal (jika Gradle terpasang):
   ```bash
   gradle wrapper
   ```
3. Pilih **File → Sync Project with Gradle Files** dan tunggu resolusi dependency AndroidX (`core-ktx:1.13.1`, `appcompat:1.7.0`, `activity-ktx:1.9.0`, `webkit:1.11.0`, `kotlinx-coroutines-android:1.8.1`).
4. Pastikan tidak menambahkan dependency Javet maupun `@whiskeysockets/baileys` pada tahap ini.

---

## 4. Langkah 3 — Build & Instalasi APK Debug ke Perangkat ARM64 Fisik

### Via Android Studio
1. Hubungkan perangkat Android ARM64 fisik via kabel USB dan pastikan muncul di *Device Manager*.
2. Pilih Build Variant: **`debug`**.
3. Klik **Build → Build Bundle(s) / APK(s) → Build APK(s)** atau langsung klik **Run (`Shift+F10`)**.

### Via Command Line (setelah Gradle Wrapper tersedia di `/android`)
```bash
cd android
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.cuyara.lite/.MainActivity
```

---

## 5. Perilaku yang Diharapkan Saat APK Debug Dijalankan

- **Mode Aktif:** `BridgeShimInjector.NATIVE_RUNTIME_INTEGRATED` sengaja bernilai `false`.
- `WebViewAssetLoader` memuat UI `CUYARA Lite` dari `https://appassets.androidplatform.net/assets/web/index.html`.
- Karena `window.AndroidBotBridge` belum diaktifkan oleh `BridgeShimInjector`, UI berjalan aman menggunakan `MockAutoReadStoryBridge` dengan banner peringatan Mock terlihat jelas.
- Penyimpanan internal `/data/user/0/com.cuyara.lite/files/` otomatis dibuat oleh `AppStorageLayout.ensureDirectories()` dengan `allowBackup="false"`.

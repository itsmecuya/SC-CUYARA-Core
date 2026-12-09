# CUYARA Lite — Android API 37 Toolchain Audit

**Product Name:** CUYARA Lite  
**Application ID / Namespace:** `com.cuyara.lite`  
**Target SDK Matrix:** `minSdk = 26`, `compileSdk = 37`, `targetSdk = 37`  
**Primary Physical Test Device:** Redmi Note 8 Pro (Android 13 / API 33, ARM64 `arm64-v8a`)

---

## 1. Ringkasan Eksekutif & Status Verifikasi

### VERIFIED (Berdasarkan Dokumentasi Resmi `developer.android.com` & Audit Kode)
- Konfigurasi sebelumnya (**AGP `8.9.1`** + **Kotlin `1.9.24`**) **TIDAK SESUAI** untuk **`compileSdk = 37`** (Android 17):
  - **AGP 8.9.x** hanya mendukung maksimal **`compileSdk = 36`** (Android 16) dengan Gradle minimum `8.11.1`.
  - **AGP 9.0.x** hanya mendukung maksimal **`compileSdk = 36.1`** dengan Gradle minimum `9.1.0`.
  - **AGP 9.1.1** (rilis April 2026) adalah versi stabil resmi yang mendukung **API level 37.0 dan di bawahnya**, berpasangan dengan **Gradle 9.3.1**, **JDK 17**, **SDK Build Tools 36.0.0**, **NDK 28.2.13676358**, dan **built-in Kotlin (KGP 2.2.10)**.
- **Kotlin `1.9.24`** dinyatakan **usang dan tidak kompatibel** dengan AGP 9.1.1 / Gradle 9.3.1:
  - Mulai **AGP 9.0+**, Kotlin sudah **built-in secara default (KGP `2.2.10`)**.
  - Plugin terpisah `org.jetbrains.kotlin.android` dan blok `android.kotlinOptions {}` tidak lagi dipakai (dan menyebabkan konflik pada mode built-in Kotlin AGP 9.x). `jvmTarget` otomatis mengikuti `android.compileOptions.targetCompatibility = JavaVersion.VERSION_17`.
- Seluruh file konfigurasi Gradle pada `/android/` telah dikoreksi untuk menargetkan **AGP `9.1.1`**, **Gradle `9.3.1`**, **built-in Kotlin (`2.2.10`)**, dan **JDK `17`**.

### NOT VERIFIED (Belum Diverifikasi Secara Eksekusi)
- Kompilasi Gradle nyata (`./gradlew assembleDebug`), sinkronisasi Android Studio, dan perilaku runtime APK pada **Android 17 (API 37)** serta **Redmi Note 8 Pro (Android 13 / API 33)** **belum diverifikasi** karena belum dijalankan di Android Studio / host dengan Android SDK 37.
- Kompatibilitas binary `.so` **Javet** terhadap **AGP 9.1.1 / NDK 28.2.13676358 / API 37** belum diverifikasi (Javet sengaja belum diintegrasikan pada tahap ini).

### BLOCKED (Terblokir oleh Lingkungan Container)
- Eksekusi kompilasi APK (`gradle` / `./gradlew`), `adb`, dan verifikasi `compileSdk = 37` **TERBLOKIR** di lingkungan container saat ini karena **tidak tersedia JDK (`java`), Gradle binary, `gradle-wrapper.jar`, maupun Android SDK**.

---

## 2. Temuan Audit Toolchain Sebelum vs Sesudah Koreksi

| Komponen | Konfigurasi Lama (Bermasalah) | Konfigurasi Baru (Terkoreksi) | Dasar Resmi (`developer.android.com`) |
| :--- | :--- | :--- | :--- |
| **Android Gradle Plugin (AGP)** | `8.9.1` *(maksimal API 36)* | **`9.1.1`** *(stabil untuk API 37)* | Release notes AGP 9.1.1 mendukung API level `37.0` dan di bawahnya |
| **Gradle Wrapper** | Tidak ada (`gradle-wrapper.properties` belum dibuat) | **`9.3.1`** (`gradle/wrapper/gradle-wrapper.properties`) | Minimum & default Gradle untuk AGP `9.1.1` adalah `9.3.1` |
| **Kotlin Gradle Plugin (KGP)** | `org.jetbrains.kotlin.android` **`1.9.24`** | **Built-in Kotlin AGP 9.1.1 (`KGP 2.2.10`)**, plugin terpisah dihapus | AGP 9.0+ menyertakan built-in Kotlin `2.2.10`; `kotlin.android` dihapus |
| **Kotlin Compiler DSL** | `android.kotlinOptions { jvmTarget = "17" }` | Otomatis mengikuti `compileOptions.targetCompatibility = JavaVersion.VERSION_17` | Built-in Kotlin AGP 9.x menggantikan `kotlinOptions` |
| **JDK / Java Toolchain** | Java `17` | **JDK `17`** (minimum wajib AGP 9.1.1) | AGP 9.1.1 mensyaratkan minimum JDK 17 |
| **Android Studio** | Komentar lama menyebut *Meerkat 2024.3.1+* | **Android Studio Otter / Panda** atau lebih baru (disarankan rilis stabil 2026+) | AGP 9.1.x & Gradle 9.3.1 menargetkan generasi Studio Otter/Panda+; *Meerkat* hanya untuk tahap preview awal |
| **SDK Build Tools** | Tidak didokumentasikan eksplisit | **`36.0.0`** (default AGP 9.1.1) / **`37.0.0`** (jika tersedia di SDK Manager) | Minimum default AGP 9.1.1 = `36.0.0` |
| **NDK (untuk Fase 2 Native)** | Belum dikunci | **`28.2.13676358`** (NDK r28+) | NDK default AGP 9.1.1 & menyertakan dukungan page size 16 KB |

---

## 3. Audit AndroidX & Kotlin Dependencies

| Library | Versi Lama | Versi Terkoreksi | `minSdk` Library | Alasan Audit |
| :--- | :--- | :--- | :--- | :--- |
| `androidx.core:core-ktx` | `1.13.1` | **`1.19.1`** | API `23` | Stabil terbaru 2026; menyertakan `ServiceCompat`, `WindowCompat`, dan guard API 35–37 |
| `androidx.appcompat:appcompat` | `1.7.0` | **`1.7.1`** | API `21` | Patch stabil terbaru seri `1.7.x` |
| `androidx.activity:activity-ktx` | `1.9.0` | **`1.13.0`** | API `23` | Stabil terbaru; `OnBackPressedCallback` & `ActivityResultContracts` untuk API 33–37 |
| `androidx.webkit:webkit` | `1.11.0` | **`1.18.0`** | API `23` | Stabil terbaru; `WebViewAssetLoader`, `DOCUMENT_START_SCRIPT`, API WebView modern |
| `org.jetbrains.kotlinx:kotlinx-coroutines-android` | `1.8.1` | **`1.11.0`** | API `21+` | Kompatibel dengan Kotlin `2.2.x` bawaan AGP 9.1.1 |
| Javet (`com.caoccao.javet:*`) | **Belum dipasang** | **Belum dipasang** | Perlu audit `.so` | Dilarang mengintegrasikan sebelum audit `.so` 16 KB & `minSdk` di Fase 2 |

> **Catatan `WorkManager`:** Bila pada fase lanjutan dijadwalkan tugas latar belakang terpisah di luar Foreground Service aktif, gunakan `androidx.work:work-runtime-ktx:2.12.0` (stabil terbaru September 2026). Saat ini belum ditambahkan ke `app/build.gradle.kts` agar tidak menambah dependency yang belum dipakai.

---

## 4. Evaluasi Preview vs Stabil

- **Apakah AGP `9.1.1` memerlukan versi preview?**  
  **Tidak.** Per posisi rilis 2026 (`developer.android.com/build/releases/gradle-plugin`), **AGP `9.1.1`** (April 2026) adalah rilis **stabil** yang secara eksplisit mendukung Android SDK API `37.0` (Android 17 *Cinnamon Bun* stabil).
- **Catatan migrasi R8 pada AGP 9.1:**  
  AGP `9.1` mengaktifkan repackaging kelas ke unnamed package secara default saat minify/R8 aktif (`isMinifyEnabled = true`). Saat ini `release.isMinifyEnabled = false`; jika nanti diaktifkan, `proguard-rules.pro` sudah menjaga `@JavascriptInterface` pada `AndroidBotBridgeHost` dan harus diaudit ulang terhadap kelas refleksi Javet.

---

## 5. Checklist Pembuatan Gradle Wrapper di Host Lokal

Karena container tidak memiliki `gradle` / `jdk`, hanya `/android/gradle/wrapper/gradle-wrapper.properties` (menunjuk ke `gradle-9.3.1-bin.zip`) yang dapat disiapkan di repo. Sebelum build pertama di host lokal:
1. Buka `/android` di **Android Studio Otter / Panda+** (memakai JDK 17) agar IDE menghasilkan/menyinkronkan wrapper, **atau**
2. Jalankan perintah berikut pada terminal host lokal yang sudah terpasang Gradle 9.3.1 & JDK 17:
   ```bash
   cd android
   gradle wrapper --gradle-version 9.3.1
   ./gradlew assembleDebug
   ```

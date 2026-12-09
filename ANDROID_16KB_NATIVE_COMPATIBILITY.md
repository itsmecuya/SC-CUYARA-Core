# CUYARA Lite — 16 KB Page Size Native Compatibility Audit

**Target Platform:** Android 15 (API 35), Android 16 (API 36), Android 17 (API 37) + Backward Compatibility Android 13 (API 33)  
**Target ABI:** `arm64-v8a`

---

## 1. Status Kepatuhan 16 KB Page Size Saat Ini

### VERIFIED (Fakta Konfigurasi Gradle & Dokumentasi Resmi Android)
- **Konfigurasi APK Container:** `/android/app/build.gradle.kts` menetapkan:
  - AGP **`9.1.1`** (memenuhi dan melampaui syarat minimum **AGP `8.5.1+`** untuk 16 KB ZIP alignment pada APK/AAB).
  - `packaging.jniLibs.useLegacyPackaging = false` (memaksa native `.so` disimpan tidak terkompresi agar dapat di-`mmap` langsung pada batas halaman 16 KB).
  - `ndk.abiFilters += listOf("arm64-v8a")`.
- **Saat ini tidak ada file `.so` native yang dibundel** di dalam `/android/app/src/main/jniLibs/` maupun dependensi JNI pihak ketiga (karena Javet Node.js sengaja belum dipasang pada tahap ini). Artinya shell WebView + Kotlin murni saat ini tidak membawa native binary 4 KB.

### NOT VERIFIED (Kritis — Wajib Dicek Saat Fase 2 Javet)
- **Kepatuhan 16 KB untuk Javet (`libjavet-node-android-arm64.so` & dependensi C++ seperti `libc++_shared.so`) SAMA SEKALI BELUM TERVERIFIKASI.**
- Mengatur `useLegacyPackaging = false` **TIDAK CUKUP** untuk membuat app kompatibel 16 KB. Jika binary `.so` pra-kompilasi di dalam paket Maven Javet dikompilasi dengan segmen ELF `LOAD` berukuran **4 KB (`0x1000`)**, aplikasi tetap akan **crash (`dlopen failed`)** pada perangkat Android 15–17 ber-kernel 16 KB dan ditolak oleh Google Play.

### BLOCKED
- Pemeriksaan binary nyata (`llvm-readelf`, `zipalign -c -P 16`, APK Analyzer) dan pengujian runtime di emulator/perangkat 16 KB **TERBLOKIR** karena:
  1. Paket Maven/AAR Javet belum diunduh/diintegrasikan.
  2. Container saat ini tidak memiliki Android SDK Build-Tools (`zipalign`), Android NDK (`llvm-readelf` / `llvm-objdump`), maupun emulator 16 KB.

---

## 2. Persyaratan Resmi Android untuk 16 KB Page Size

Berdasarkan dokumentasi resmi Android (`developer.android.com/guide/practices/page-sizes`):

1. **Android Gradle Plugin (AGP):**  
   Minimum **AGP `8.5.1+`** agar bundletool dan `zipalign` menyelaraskan file `.so` tidak terkompresi pada offset kelipatan 16 KB di dalam APK/AAB. Proyek ini sudah dikoreksi ke **AGP `9.1.1`**.
2. **Android NDK:**  
   - **NDK r28+** (default pada AGP 9.1.1 adalah **`28.2.13676358`**) menyelaraskan segmen ELF `LOAD` ke **16 KB (`0x4000`) secara default**.
   - **NDK r27** (jika terpaksa dipakai oleh upstream prebuilt) tidak 16 KB secara default dan wajib memakai flag linker:
     ```text
     -Wl,-z,max-page-size=16384
     -Wl,-z,common-page-size=16384
     ```
3. **Packaging & Zip Alignment (`useLegacyPackaging = false`):**  
   - `jniLibs.useLegacyPackaging = false` mencegah `.so` dikompresi (`extractNativeLibs="false"`), sehingga sistem Android langsung melakukan `mmap()` dari APK.
   - Syarat ini hanya membantu *packaging container*, **bukan** isi segmen ELF di dalam `.so`.
4. **Kesesuaian Code / JNI terhadap Page Size Dinamis:**  
   - Kode native C/C++ (seperti V8/Node.js di dalam Javet) tidak boleh melakukan hardcode `PAGE_SIZE = 4096`; wajib memakai `getpagesize()` / `sysconf(_SC_PAGESIZE)` saat alokasi `mmap`/`mprotect` memori JIT atau Wasm V8.

---

## 3. Prosedur Verifikasi Wajib Sebelum Rilis / Integrasi Javet

Setiap kali dependency native (Javet atau pustaka JNI apa pun) ditambahkan di Fase 2, tim pengembangan **wajib** menjalankan 4 langkah verifikasi berikut pada mesin build lokal:

### Langkah 1 — Inspeksi Segmen ELF `LOAD` pada Setiap `.so`
Ekstrak APK atau AAR Javet (`lib/arm64-v8a/*.so`), lalu jalankan alat dari Android NDK (`$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/*/bin/`):
```bash
llvm-readelf -l lib/arm64-v8a/libjavet-node-android*.so | grep -E "Type|LOAD"
```
atau:
```bash
readelf -l lib/arm64-v8a/*.so | grep LOAD
```
**Kriteria Lulus:** Nilai `Align` pada **seluruh** segmen `LOAD` wajib **`0x4000` (16384)** atau **`0x10000` (65536)**. Jika ditemukan `0x1000` (4096), binary tersebut **GAGAL** dan tidak kompatibel 16 KB.

### Langkah 2 — Verifikasi Alignment Kontainer APK dengan `zipalign`
Jalankan `zipalign` dari Android SDK Build-Tools (`$ANDROID_HOME/build-tools/36.0.0/` atau `37.0.0/`):
```bash
zipalign -c -P 16 -v 4 android/app/build/outputs/apk/debug/app-debug.apk
```
**Kriteria Lulus:** Output wajib berakhir dengan `Verification successful` dan setiap entri `.so` menunjukkan alignment `16384` (atau kelipatan 16 KB).

### Langkah 3 — Verifikasi Visual lewat Android Studio APK Analyzer
Buka `Build > Analyze APK...` di Android Studio dan periksa direktori `lib/arm64-v8a/`:
- Pastikan kolom alignment menampilkan kompatibilitas 16 KB tanpa peringatan *"Does not support 16 KB devices"*.

### Langkah 4 — Uji Runtime pada Target 16 KB (Emulator / Perangkat)
Jalankan aplikasi pada image sistem Android **16 KB page size** (Android 15/16/17 Emulator `arm64-v8a` atau `x86_64` 16 KB Page Size) dan verifikasi:
```bash
adb shell getconf PAGE_SIZE   # Wajib mengembalikan 16384
```
Lalu uji `System.loadLibrary(...)` Javet, inisialisasi V8/Node.js isolate, hingga siklus `startBot` / `stopBot` tanpa `SIGSEGV` atau `UnsatisfiedLinkError`.

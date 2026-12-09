# CUYARA Lite — Status Migrasi Native Android Local Runtime

> **Dokumen Checkpoint Permanen**  
> Tujuan: Menjaga kesinambungan pekerjaan saat berpindah akun/workspace Google AI Studio tanpa mengulang audit atau percakapan dari awal.  
> **Repository Pengembangan**: `https://github.com/itsmecuya/SC-CUYARA-Lite` (branch: `main`)  
> **Repository Rilis Publik**: `https://github.com/itsmecuya/CUYARA-Lite/releases`  
> **Target Akhir**: APK Android mandiri (`com.cuyara.lite`) — setiap HP menjadi host bot WhatsApp lokal (tanpa VPS, hosting, panel, domain, Termux, atau biaya langganan).  
> **Status Terakhir**: Lihat `docs/DEVELOPMENT_CHECKPOINT.md` dan `docs/DEVELOPMENT_PROGRESS.md` untuk status verifikasi terbaru (termasuk Login-free entry, Start Bot -> Pairing, GitHub In-App Update, perbaikan `#sa` & `#pdf`/`#topdf`, serta Static + Local Dynamic QRIS EMVCo).

---

## 1. Arsitektur Aktual (On-Device Local Runtime)

```
┌──────────────────────────────────────────────────────────────────────┐
│ Android App: com.cuyara.lite (arm64-v8a, minSdk 26, targetSdk 37)   │
│                                                                      │
│  MainActivity (WebView, domStorage=false, cleartext hanya 127.0.0.1) │
│    ├─ Memuat http://127.0.0.1:<ephemeral-port>/ (token per-sesi)     │
│    ├─ Fallback offline: https://appassets.androidplatform.net/...    │
│    └─ SystemReliabilityBridge (window.__CuyaraLiteSystemBridge)      │
│         ├─ getLocalRuntimeUrl() / getLocalAuthToken()                │
│         ├─ getLocalRuntimeStatusJson() / restartLocalRuntime()       │
│         └─ Izin notifikasi, battery exemption, autostart, lokasi     │
│                                                                      │
│  BotForegroundService (foregroundServiceType="dataSync")             │
│    ├─ Per-launch token acak 24-byte (CUYARA_LOCAL_RPC_TOKEN)         │
│    ├─ ConnectivityManager NetworkCallback                            │
│    │    └─ POST /api/bots/network-recovered saat jaringan pulih      │
│    ├─ onTimeout() aman (Android 15+, tidak menghapus auth session)   │
│    └─ LocalNodeRuntimeEngine (thread dedicated CuyaraNodeRuntimeLoop)│
│         ├─ RuntimeAssetExtractor                                     │
│         │    └─ Ekstrak assets/bot-runtime/ & assets/web/            │
│         │       ke files/bot/runtime/ (tidak menyentuh bot_data/)    │
│         ├─ Javet 6.0.4 (Node.js embedded arm64-v8a, 16 KB aligned)   │
│         │    └─ server-bundle.cjs (14.28 MB standalone, 0 node_mod)  │
│         │         ├─ Express REST API (/api/*)                       │
│         │         ├─ WebSocket (/ws/bot?lt=<token>)                  │
│         │         ├─ MultiBotManager + Plugin Host                   │
│         │         ├─ @whiskeysockets/baileys 7.0.2                   │
│         │         └─ pdf-lib, mammoth, xlsx, qrcode, @google/genai   │
│         └─ AndroidNativeMediaBridge (globalThis.__cuyaraAndroidHost) │
│              ├─ FFmpegKit & FFprobeKit async (start/poll job)        │
│              └─ Bitmap/Canvas native (#brat, #toimg, QR logo, PDF)   │
│                                                                      │
│  Penyimpanan Persisten (context.filesDir — allowBackup=false):       │
│    ├─ files/bot_data/ (auth_info_baileys, config, multi-bot, logs)   │
│    ├─ files/downloads/ (status, viewonce)                            │
│    └─ cache/node_tmp/ (TMPDIR untuk Node.js terisolasi)              │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 2. Audit Pasca-Import (Apa yang Sudah Ada vs Belum Ada)

### A. Sudah Ada di Repository
- **Android Native Runtime (Kotlin)**:
  - `android/app/src/main/java/com/cuyara/lite/runtime/LocalNodeRuntimeEngine.kt` — supervisor loop Javet 6.0.4 dengan exponential backoff & graceful shutdown.
  - `android/app/src/main/java/com/cuyara/lite/runtime/RuntimeAssetExtractor.kt` — ekstraksi `assets/bot-runtime/` & `assets/web/` berbasis `build-stamp.json` + `versionCode` tanpa menimpa `bot_data/`.
  - `android/app/src/main/java/com/cuyara/lite/runtime/AndroidNativeMediaBridge.kt` — bridge `@V8Function` untuk `FFmpegKit`, `FFprobeKit`, dan Android `Bitmap`/`Canvas`/`ImageDecoder`.
  - `android/app/src/main/java/com/cuyara/lite/service/BotForegroundService.kt` — FGS `dataSync`, network recovery callback, token loopback acak.
  - `android/app/src/main/java/com/cuyara/lite/MainActivity.kt` — host WebView dengan boot splash native, binding ke FGS, auto-load `http://127.0.0.1:<port>/`.
  - `android/app/src/main/java/com/cuyara/lite/bridge/SystemReliabilityBridge.kt` — bridge JS ↔ Kotlin untuk URL/token lokal & reliabilitas OEM.
  - `android/app/src/main/java/com/cuyara/lite/storage/AppStorageLayout.kt` — layout direktori internal persisten.
  - `android/app/src/main/java/com/cuyara/lite/webview/BotWebViewClient.kt` & `BridgeShimInjector.kt`.
  - `android/app/src/main/res/xml/network_security_config.xml` — cleartext `false` global, `true` hanya `127.0.0.1` & `localhost`.
- **Backend & Bundler Standalone**:
  - `server.ts` — mendukung `CUYARA_ANDROID_LOCAL_RUNTIME=1`, `CUYARA_ANDROID_AUTOSTART=1`, `CUYARA_LOCAL_RPC_TOKEN`, `CUYARA_STATIC_DIST_DIR`, callback `__cuyaraAndroidHost.notifyServerListening(port)` & `__cuyaraShutdownServer`.
  - `server/nativeCommandRunner.ts` — delegasi `ffmpeg`/`ffprobe` & rendering `Bitmap` ke `globalThis.__cuyaraAndroidHost` saat berjalan di Android.
  - `scripts/bundle-project-zip.mjs` — membangun `server-bundle.cjs` via `esbuild` (`platform: 'node'`, `target: 'node22'`, `format: 'cjs'`), menyalin `cuyara-welcome.json`, `server/assets/`, `plugins/`, `docs/`, membuat `build-stamp.json`, menyinkronkan `dist/` ke `assets/web/`, dan mengarsipkan `project.zip`.
  - `src/core/apiBase.ts` — auto-deteksi mode embedded Android (`isLocalEmbeddedAndroidMode()`), menyisipkan header `x-cuyara-local-token` & query `?lt=` pada REST/WebSocket/media URL.
  - `server/embeddedRuntime.test.ts` — pengujian kontrak bridge & eksekusi terisolasi `server-bundle.cjs` tanpa `node_modules`.
- **GitHub Actions CI**:
  - `.github/workflows/ci-build.yml` — job `backend-and-frontend` + `android-apk` (debug & release APK + verifikasi `readelf` 16 KB alignment + upload artifact).
- **Gradle Config**:
  - `android/build.gradle.kts`, `android/app/build.gradle.kts`, `android/settings.gradle.kts`, `android/gradle.properties`, `android/gradle/wrapper/gradle-wrapper.properties`.

### B. Tidak Ada / Catatan Penting
- `gradlew`, `gradlew.bat`, `android/gradle/wrapper/gradle-wrapper.jar` **tidak ada** di repo (CI menggunakan `gradle/actions/setup-gradle@v4` dengan `gradle-version: '9.3.1'`).
- `package-lock.json` **tidak ada** di repo (sudah ditangani di `ci-build.yml` agar fallback ke `npm install` jika lockfile belum ada).
- `android/app/src/main/assets/bot-runtime/server-bundle.cjs` **tidak tersimpan** saat import awal dari GitHub (file 14.28 MB hasil build; sudah dibuat ulang via `npm run bundle:android-assets` dan selalu dibangun ulang otomatis di CI).
- `android/app/src/main/java/com/cuyara/lite/bridge/AndroidBotBridgeHost.kt` masih berisi stub RPC lama (tidak dipakai di jalur utama karena `BridgeShimInjector.NATIVE_RUNTIME_INTEGRATED = false` dan UI berkomunikasi langsung via REST/WebSocket loopback `127.0.0.1:<port>`).
- **Belum ada bukti build APK Gradle sukses** (container AI Studio tidak memiliki JDK/Android SDK).
- **Belum ada bukti uji perangkat Android fisik** (boot Javet, pemuatan Baileys 7.0.2 di ARM64, QR pairing, koneksi WhatsApp nyata).

### C. Indikasi Pekerjaan Hilang Akibat Pindah Akun
Tidak ada modul utama yang hilang — implementasi penuh Javet + FFmpegKit + Bitmap bridge dari akun sebelumnya **sudah masuk** ke GitHub. Hanya ditemukan **2 regresi kecil** dan **3 bug konfigurasi CI** yang tertinggal sebelum akun sebelumnya habis kuota (semua sudah diperbaiki di checkpoint ini).

---

## 3. Dependency & Versi Terverifikasi

Seluruh koordinat Maven di bawah ini telah diverifikasi langsung (HTTP `200`) terhadap Maven Central & Google Maven:

| Komponen | Koordinat / Versi | Status Verifikasi | Alasan Pemilihan |
|---|---|---|---|
| Android Gradle Plugin | `com.android.application:9.1.1` | HTTP 200 (Google Maven) | Mendukung `compileSdk = 37` + built-in Kotlin (KGP 2.2.10) |
| Gradle | `9.3.1` (`gradle-9.3.1-bin.zip`) | HTTP 307 redirect valid | Pasangan resmi AGP 9.1.1 |
| JDK | `17` (Temurin di CI) | `source/targetCompatibility = 17` | Syarat AGP 9.x & Kotlin built-in |
| Embedded Node.js | `com.caoccao.javet:javet-node-android:6.0.4` | HTTP 200 (AAR 74.1 MB, termasuk Java API + native `.so`) | API `V8Host`, `NodeRuntime`, `NodeModuleProcess`, `V8AwaitMode.RunNoWait`, `@V8Function` terverifikasi di `sources.jar`; mendukung 16 KB ELF page alignment |
| Native FFmpeg | `dev.ffmpegkit-maintained:ffmpeg-kit-full:8.1.9` | HTTP 200 (AAR, drop-in `com.arthenica.ffmpegkit`) | Fork terawat (pengganti `com.arthenica` yang pensiun April 2025), LGPL, 16 KB page aligned |
| AndroidX Core | `androidx.core:core-ktx:1.19.1` | HTTP 200 (Google Maven) | Kompatibel API 26–37 |
| AndroidX AppCompat | `androidx.appcompat:appcompat:1.7.1` | HTTP 200 (Google Maven) | Host `AppCompatActivity` |
| AndroidX Activity | `androidx.activity:activity-ktx:1.13.0` | HTTP 200 (Google Maven) | `OnBackPressedCallback` & activity result contracts |
| AndroidX WebKit | `androidx.webkit:webkit:1.18.0` | HTTP 200 (Google Maven) | `WebViewAssetLoader` & `WebViewClientCompat` |
| Coroutines | `org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0` | HTTP 200 (Maven Central) | Threading IO bridge |
| Baileys | `@whiskeysockets/baileys@7.0.2` | Terpasang & ter-bundle | Dipertahankan sesuai kontrak proyek |
| Web / API | React `19.0.1`, Vite `8.3.0`, Express `4.21.2`, `ws@8.23.1` | Terpasang & ter-bundle | Dipertahankan tanpa restyle |
| Dokumen / QR / AI | `pdf-lib@1.17.1`, `mammoth@1.13.0`, `xlsx@0.18.5`, `qrcode@1.5.4`, `@google/genai@^2.4.0` | Terpasang & ter-bundle | Pure JS/TS, tanpa addon `.node` native wajib |

### Native Binary & ABI (Terverifikasi Langsung via `readelf -lW`)
- **ABI Target**: `arm64-v8a` (disetel pada `ndk.abiFilters` di `android/app/build.gradle.kts`; kedua AAR menyediakan `arm64-v8a` & `x86_64`, dan APK hanya mengemas `arm64-v8a`).
- **Tidak ada konflik `libc++_shared.so`**: `javet-node-android:6.0.4` hanya memuat 1 `.so` (`libjavet-node-android.v.6.0.4.so`), sedangkan `libc++_shared.so` hanya berasal dari `ffmpeg-kit-full:8.1.9`.
- **16 KB Page Alignment (`readelf -lW`, 11/11 `.so` PASS `0x4000`, 0 misaligned)**:
  - `javet-node-android:6.0.4` (AAR 74.1 MB):
    - `libjavet-node-android.v.6.0.4.so` (118 MB) → semua 3 segmen `LOAD` = `0x4000`
  - `ffmpeg-kit-full:8.1.9` (AAR 31.1 MB, `classes.jar` terverifikasi memuat `com.arthenica.ffmpegkit.{FFmpegKit, FFprobeKit, ReturnCode}`):
    - `libavcodec.so` (19M), `libavdevice.so` (56K), `libavfilter.so` (5.0M), `libavformat.so` (3.4M), `libavutil.so` (547K), `libc++_shared.so` (1.8M), `libffmpegkit.so` (457K), `libffmpegkit_abidetect.so` (30K), `libswresample.so` (201K), `libswscale.so` (534K) → semua `LOAD` = `0x4000`
- **APK Packaging**: `packaging.jniLibs.useLegacyPackaging = false` (menyimpan `.so` tidak terkompresi agar kompatibel dengan `mmap` 16 KB Android 15–17). CI sekarang memverifikasi `test "$ABIS" = "arm64-v8a"` dan menggagalkan build jika ada segmen `LOAD` di luar `0x4000`/`0x10000`.
- **Audit External `require()` pada `server-bundle.cjs`**: Tidak ada addon native wajib (`__require`: `[]`). Hanya `require()` opsional ber-guard `try/catch` (`bufferutil`, `utf-8-validate`, `iconv-lite`, `supports-color`, `google-auth-library`).

---

## 3B. Status Integrasi GitHub & Riwayat Workflow Aktual

- **Status Git/GitHub di Container AI Studio**:
  - Tidak ada folder `.git` di `/app/applet`.
  - Tidak ada `gh` CLI, tidak ada `GITHUB_TOKEN`/`GH_TOKEN`, dan tidak ada `~/.git-credentials`.
  - **Belum ada commit/push yang dijalankan dari shell.** Sinkronisasi ke `https://github.com/itsmecuya/SC-CUYARA-Lite` branch `main` **wajib dilakukan oleh pengguna melalui tombol Save/Sync to GitHub di toolbar Google AI Studio**.
- **Riwayat Workflow Publik Terakhir (catatan historis sebelum migrasi identitas ke `itsmecuya` & sync perbaikan):**
  - Run `#47566936493` (`head_sha: 3aa37c9`, `2026-12-05T20:42:03Z`): **FAILURE**
  - Historical URL (arsip sebelum migrasi username): `https://github.com/itsme-cuya/CUYARA-PROSES/actions/runs/47566936493`
  - Akar masalah aktual: Job `Web Build, Tests & Asset Bundle` gagal di **Step 4 (`Set up Node.js 22`)** karena `cache: 'npm'` pada `actions/setup-node@v4` gagal ketika `package-lock.json` tidak ada di repository. Akibatnya job `Build Android Debug & Release APK` berstatus `skipped`.
  - Status perbaikan: **Sudah diperbaiki di `.github/workflows/ci-build.yml`** (menunggu user melakukan Sync/Push ke GitHub agar run baru berjalan).

---

## 4. Perubahan pada Checkpoint Ini

| File | Perubahan |
|---|---|
| `.env.example` | Menambahkan `APP_URL=` dan `GEMINI_API_KEY=` yang dipakai di server. |
| `server/apiController.ts` | Menambahkan `ok: true` pada respons `POST /api/bots/network-recovered` agar sesuai kontrak `embeddedRuntime.test.ts`. |
| `server/ecosystemServices.ts` | Mempertahankan kata `MP4` pada `runtimeCapabilities.stickerAudioEngineNote` agar konsisten dengan `phase2.test.ts`. |
| `.github/workflows/ci-build.yml` | (1) Menghapus `cache: 'npm'` & fallback `npm install` saat `package-lock.json` tidak ada; (2) Memindahkan `npm run build` & `npm run bundle:android-assets` **sebelum** `npx tsx --test` agar `server-bundle.cjs` tersedia untuk `embeddedRuntime.test.ts`; (3) Menghapus sisa `assets/web` & `assets/bot-runtime` lama sebelum `download-artifact` + memverifikasi `server-bundle.cjs` & `index.html`; (4) Menggunakan `gradle/actions/setup-gradle@v4` (`gradle-version: '9.3.1'`) tanpa membutuhkan `gradlew`/`gradle-wrapper.jar`; (5) Memprioritaskan `gradle assembleDebug --no-daemon --stacktrace` dan mengunggah `cuyara-lite-debug-apk` sebelum build Release; (6) Validasi ketat ABI (`arm64-v8a` only) + `readelf -lW` alignment `0x4000`/`0x10000` pada APK Debug; (7) Memperbaiki path keystore release ke `$GITHUB_WORKSPACE/android/cuyara-release.jks` dan menjalankan `assembleRelease` hanya jika signing tersedia. |
| `android/app/src/main/assets/` | Sinkronisasi ulang `bot-runtime/server-bundle.cjs` (14.28 MB, sha `c03c5c5a441c8d9f`), `bot-runtime/build-stamp.json`, `web/`, dan `project.zip` (58 entri, 3170.0 KB). |
| `docs/ANDROID_NATIVE_MIGRATION_STATUS.md` | Dokumen checkpoint permanen (diperbarui dengan hasil `readelf` 11/11 `.so`, status push GitHub, dan diagnosa run `#47566936493`). |

### 4B. Keamanan Owner Lokal, Penghapusan Server URL & Local Web Dashboard (`#DASBOR`)

| File | Perubahan |
|---|---|
| `android/.../storage/AndroidKeystoreSecretStore.kt` | Wrapping key AES-256-GCM di `AndroidKeyStore` (`cuyara_lite_master_wrap_v1`, API 26+) yang mengenkripsi master key acak 32-byte ke `filesDir/bot/.keystore_master.enc`. |
| `android/.../service/BotForegroundService.kt` & `runtime/LocalNodeRuntimeEngine.kt` | Menyinjeksi `CUYARA_LOCAL_OWNER_SECURITY=1` dan `CUYARA_KEYSTORE_MASTER_KEY` (base64 in-memory) ke proses Node.js lokal. |
| `server/secretCrypto.ts` | Memprioritaskan `CUYARA_KEYSTORE_MASTER_KEY` dari Android Keystore sebelum fallback kunci lokal. |
| `server/localSecurityManager.ts` | `LocalOwnerSecurityManager` (`owner-lock.enc` terenkripsi, hash PIN `scrypt`, lockout progresif 5 gagal → 30d / 10 gagal → 5m, 6 kode pemulihan sekali pakai `CYR-XXXX-XXXX`, OTP WhatsApp `#pinreset` 5 menit khusus host `127.0.0.1`, token HMAC `owner_session` 12j & `owner_reauth` 10m dengan revokasi `pinChangedAtMs`) + `LanDashboardTokenManager` (`lan-dashboard-tokens.enc`, hash SHA-256, token `cyd_...` bertempo 5–1440m) + `isPrivateLanIp()` / `isLoopbackIp()` / `detectLanIpv4Addresses()`. |
| `server.ts` | Listener sekunder `lanServer` (`0.0.0.0:<port>`) aktif on-demand saat `#DASBOR` / API dipanggil; memblokir IP publik non-RFC1918 (`403`) di HTTP & WebSocket upgrade `/ws/bot?dt=`; host `127.0.0.1` tetap memakai `x-cuyara-local-token` + `x-cuyara-owner-token`. |
| `server/apiController.ts` | Menambahkan endpoint `/api/security/owner/*` (`status`, `setup`, `unlock`, `lock`, `reauth`, `change-pin`, `recovery-codes/regenerate`, `recover`) & `/api/dashboard/lan/*` (`status`, `start`, `stop`, `tokens`, `tokens/:id`, `tokens/revoke-all`). Memaksa `401 OWNER_LOCKED`, `401 DASHBOARD_TOKEN_REQUIRED`, `403 OWNER_SETUP_REQUIRED`, dan `403 OWNER_REAUTH_REQUIRED` pada rute sensitif (hapus sesi/bot, AI settings, pembayaran, plugin custom, backup restore/download, ganti PIN, kontrol LAN). |
| `server/commandHandler.ts`, `whatsappRuntime.ts`, `multiBotManager.ts` | Menambahkan perintah owner-only WhatsApp `#dasbor` (alias `#dashboard`, `#web`, subcommand `status|off|revoke|<menit>`) dan `#pinreset`. |
| `src/core/apiBase.ts` & `src/core/controlApiClient.ts` | Token Owner, Re-Auth, dan Dashboard LAN (`?dt=` otomatis dicabut dari URL lewat `history.replaceState`) **hanya disimpan di memori** (tidak pernah di `localStorage`/`sessionStorage`). |
| `src/components/AuthGate.tsx` & `OnboardingGuideModal.tsx` | **Menghapus form & tombol Server URL eksternal** dari onboarding/login normal; menggantinya dengan setup PIN Owner pertama kali (6 kode pemulihan), unlock PIN, tab pemulihan (`CYR-...` / `#pinreset`), dan gate token LAN `#DASBOR`. |
| `src/components/OwnerReauthModal.tsx`, `LocalSecurityLanPanel.tsx`, `SystemControlView.tsx`, `App.tsx` | Modal autentikasi ulang PIN 10 menit, panel manajemen PIN Owner & `#DASBOR` LAN di System Control → Security & Backup, tombol **Kunci** di header, serta indikator sesi `LAN`. |
| `server/localSecurity.test.ts` | Pengujian unit & end-to-end: validasi IP privat/publik, enkripsi Keystore, lockout & recovery code sekali pakai, re-auth rute sensitif host & LAN, `#dasbor` (start/status/revoke/off + WebSocket `?dt=`), dan `#pinreset` (diblokir dari LAN, sukses di host `127.0.0.1`). |

---

## 5. Perintah Build & Verifikasi

```bash
# 1. Typecheck TypeScript
npm run lint

# 2. Build frontend Vite (dist/)
npm run build

# 3. Bundle standalone Node.js runtime + sinkronisasi assets/web/ + project.zip
npm run bundle:android-assets

# 4. Jalankan seluruh automated test
npx tsx --test src/core/*.test.ts server/*.test.ts

# 5. Build APK Android (dijalankan di GitHub Actions / mesin dengan JDK 17 + Android SDK + Gradle 9.3.1)
cd android && gradle assembleDebug assembleRelease --no-daemon
```

---

## 6. Hasil Pengujian Aktual

- `npm run lint` (`tsc --noEmit`): **PASS** (0 error)
- `npm run build` (`vite build`): **PASS**
- `npm run bundle:android-assets`: **PASS** (`server-bundle.cjs` 14.33 MB, `sha=f1aefb8fd178da77`, `project.zip` 3058.7 KB, `web/` tersinkron)
- `npx tsx --test --test-concurrency=2 src/core/*.test.ts server/*.test.ts`: **87 / 87 PASS** (0 fail, ~27.4s), termasuk:
  - Seluruh 84 pengujian sebelumnya tetap hijau tanpa regresi.
  - 3 suite pengujian baru (`server/localSecurity.test.ts`): filter IP RFC1918 vs publik, enkripsi `owner-lock.enc` dengan kunci Keystore, lockout & recovery code sekali pakai, `401 OWNER_LOCKED`, `403 OWNER_REAUTH_REQUIRED` pada host & LAN, `403 OWNER_SETUP_REQUIRED`, `#dasbor` (URL dinamis, WebSocket `?dt=`, `status`, `revoke`, `off`), dan `#pinreset` (diblokir dari LAN, sukses di `127.0.0.1`).
  - Delegasi media/Bitmap `nativeCommandRunner` ke `globalThis.__cuyaraAndroidHost`.
  - Eksekusi `server-bundle.cjs` di direktori terisolasi **tanpa `node_modules`** pada `127.0.0.1:<port>`.
- Live Web Dev Server (`0.0.0.0:3000`): `/` HTTP `200`, `/api/auth/status` HTTP `200`.

### Batas Pengujian Lingkungan Ini
Workspace Google AI Studio berjalan di container `linux-x64` Node.js 22 **tanpa JDK, Android SDK, Gradle, emulator, maupun perangkat fisik Android**. Oleh karena itu:
- Kompilasi Gradle APK (`assembleDebug` / `assembleRelease`) **BELUM dijalankan** di sini — harus dijalankan via GitHub Actions setelah push.
- Runtime Javet ARM64, FFmpegKit di HP, dan koneksi WhatsApp nyata **BELUM diklaim berhasil** sampai diuji di perangkat Android fisik.

---

## 7. Checklist Proof of Concept (Tahap Lanjutan)

| No | Tahap PoC | Status | Cara Verifikasi |
|---|---|---|---|
| 1 | Push ke GitHub (`main`) & jalankan workflow `CUYARA Lite CI & Android Build` | **MENUNGGU PUSH** | Unduh artifact `cuyara-lite-debug-apk` (dan `cuyara-lite-release-apk` jika secrets signing diisi) |
| 2 | Cek hasil `readelf -lW` 16 KB ELF LOAD alignment di log CI | **MENUNGGU CI** | Pastikan semua `.so` di `lib/arm64-v8a/` memiliki `Align 0x4000` (16 KB) |
| 3 | Pasang Debug APK di HP Android `arm64-v8a` | **MENUNGGU HP FISIK** | Verifikasi ekstraksi `server-bundle.cjs` & notifikasi FGS `Bot Host Lokal Aktif (127.0.0.1:<port>)` |
| 4 | Embedded Node.js (Javet) + Express lokal boot tanpa crash | **MENUNGGU HP FISIK** | WebView otomatis berpindah dari boot splash ke dashboard UI |
| 5 | Baileys 7.0.2 termuat & QR / Pairing Code tampil | **MENUNGGU HP FISIK** | Mulai sesi bot di menu Pairing & pastikan QR/kode muncul tanpa error ABI/CJS |
| 6 | Koneksi WhatsApp nyata & persistensi sesi `bot_data/` | **MENUNGGU HP FISIK** | Scan QR, kirim pesan uji, restart aplikasi, pastikan sesi tetap tersimpan |
| 7 | Uji media lokal (FFmpegKit + Android Bitmap `#brat`, `#toimg`, QR logo, PDF) | **MENUNGGU HP FISIK** | Jalankan command media dari WhatsApp tanpa VPS |

---

## 8. Kendala Potensial untuk Diwaspadai saat CI / Uji HP Pertama

1. **GitHub Actions SDK API 37**: Jika runner `ubuntu-latest` belum menerima/memiliki platform `android-37` dari repo stabil, AGP 9.1.1 mungkin meminta `sdkmanager "platforms;android-37"` atau preview channel. Jika gagal di CI, catat log error dan turunkan `compileSdk`/`targetSdk` ke `36` hanya jika diperlukan.
2. **Eksekusi CJS di Javet `NodeRuntime`**: `LocalNodeRuntimeEngine.kt` memanggil `nodeRuntime.getExecutor(extracted.bundleFile).executeVoid()`. Jika saat runtime di HP muncul error `require is not defined` atau `module is not defined` pada `.cjs` di Javet 6.0.4, ubah pemanggilan menjadi `require(<path>)` atau `setResourceName` sesuai mode CommonJS Javet.
3. **Ukuran Commit GitHub**: `android/app/src/main/assets/bot-runtime/server-bundle.cjs` berukuran ~14.3 MB (aman di bawah batas 100 MB GitHub, tetapi jika ingin repo tetap ringan, file ini bisa di-ignore di `.gitignore` karena CI sudah selalu menjalankan `npm run bundle:android-assets`).
4. **Batas Android 15–17 FGS `dataSync`**: Android membatasi `FOREGROUND_SERVICE_TYPE_DATA_SYNC` kumulatif 6 jam per 24 jam. `BotForegroundService.onTimeout()` sudah menangani kondisi ini secara aman tanpa menghapus sesi auth Baileys.
5. **Android Release Signing (Opsional di GitHub Secrets)**: Untuk menghasilkan APK Release tertandatangani otomatis di CI, isi secrets: `CUYARA_KEYSTORE_BASE64`, `CUYARA_STORE_PASSWORD`, `CUYARA_KEY_ALIAS`, `CUYARA_KEY_PASSWORD`.

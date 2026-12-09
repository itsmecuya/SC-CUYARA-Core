# IMPLEMENTATION_ROADMAP.md — Roadmap Implementasi, Pengujian ARM64 & Status Selesai/Belum Selesai

Dokumen ini memetakan seluruh pekerjaan yang sudah selesai pada tahap UI Preview serta pekerjaan yang **belum selesai** dan harus dikerjakan pada tahap integrasi Android Native + Node.js Runtime.

> **Kejujuran Status:** Selama `window.AndroidBotBridge` belum diinjeksikan oleh APK Android Native, seluruh operasi WhatsApp berada pada `MockAutoReadStoryBridge` (`isMock: true`) dan **bukan koneksi WhatsApp sungguhan**.

---

## 1. Status Pekerjaan: Selesai vs Belum Selesai

### Sudah Selesai (UI Preview & Kontrak Bridge)
- [x] Konsol UI 8 halaman (`Dashboard`, `Pairing & Sesi`, `Fitur & Perintah`, `Blacklist & Whitelist`, `Post Story`, `Kontak & Media`, `Log & Bridge`, `Dependencies & Docs`) dengan tema visual tetap terjaga.
- [x] Kontrak TypeScript `BotRuntimeBridge` lengkap (11 method inti + 5 method fitur operasional `CUYARA Lite`).
- [x] Pengalih bahasa `id` / `en` terhubung ke `config.language`.
- [x] Aturan sesi UI: tidak menyimpan sesi/QR/auth di `localStorage`, membersihkan key legacy saat boot, tombol `Stop` terpisah dari `Delete Session`, dan dialog konfirmasi untuk `Delete Session`.
- [x] Redaksi pola credential sensitif di UI (`sanitizeBotLogMessage`) + masking `sensorNomor` (`formatPhoneWithSensor`).
- [x] Build frontend (`vite build`) dan type-check (`tsc --noEmit`) lulus tanpa error.

### Belum Selesai (Wajib Dikerjakan di Tahap Android Native & Node.js Runtime)
- [ ] **Project Android Studio (Kotlin)** dengan `WebViewAssetLoader`, `BridgeShimInjector`, dan `AndroidBotBridgeHost` (`@JavascriptInterface` + `WebMessagePort`).
- [ ] **Integrasi Javet Node.js Runtime (`arm64-v8a`)** di dalam `BotForegroundService`.
- [ ] **Embedding Source `@ITSME.CUYA` (`itsmecuya/CUYARA-Lite`)** + wrapper `bridge-adapter.mjs` (mengatasi CJS `require()` vs ESM Baileys tanpa mengubah source repo upstream).
- [ ] **Penyimpanan Auth Nyata** di `filesDir/auth_info_baileys` (`useMultiFileAuthState`) + `ConfigRepository` atomik ke `filesDir/bot/config.json`.
- [ ] **Encoder QR Code Standar (ISO/IEC 18004)** untuk menggantikan matriks preview `DeterministicQrSvg` agar string QR Baileys dapat dipindai WhatsApp sungguhan.
- [ ] **Transfer File Media `#poststory`** dari WebView `blob:` / `OpenDocument` URI ke file lokal di `cacheDir` agar bisa dikirim oleh Baileys (`IMAGE`, `VIDEO`, `AUDIO`).
- [ ] **Pengujian End-to-End 15 Fitur** langsung terhadap server WhatsApp pada perangkat Android ARM64 fisik.

---

## 2. Roadmap Implementasi Bertahap

### Fase 1: Bootstrap Project Android & Shell WebView (Target: Fondasi Native)
1. Buat project Android Kotlin (`minSdk` sesuai kebutuhan Javet, `abiFilters = ["arm64-v8a"]`, `allowBackup = false`).
2. Jalankan `npm run build` di repo UI dan salin output `dist/` ke `app/src/main/assets/web/`.
3. Implementasikan `WebViewAssetLoader` + `android-bridge-shim.js` untuk menyediakan seluruh 16 method `window.AndroidBotBridge`.
4. Verifikasi UI terbuka tanpa banner Mock (`info.isMock === false`) saat `getBotInfo()` mengembalikan snapshot dari Kotlin `ServiceStateStore`.

### Fase 2: Embedded Node.js Runtime (ARM64) & Audit Dependency Baileys
1. Integrasikan `javet-node-android` (`arm64-v8a`) di `BotForegroundService` dengan thread khusus event-loop.
2. Siapkan `assets/bot-runtime/package.json` berisi `@whiskeysockets/baileys`, `pino`, `moment-timezone`, `colors` dengan versi terkunci (hasil uji ARM64).
3. Verifikasi `bridge-adapter.mjs` berhasil me-load Baileys dan source engine `CUYARA Lite` tanpa error `ERR_REQUIRE_ESM` maupun missing native `.node` addon.
4. Uji koneksi outbound WebSocket + TLS ke server WhatsApp dari dalam proses Android tanpa VPS/Termux.

### Fase 3: Pairing Nyata, Siklus Hidup Socket, & Keamanan Sesi
1. Hubungkan `startBot()`, `stopBot()`, `reconnectBot()` ke siklus hidup `makeWASocket`.
2. Pastikan `stopBot()` hanya menutup socket (`DISCONNECTED`) dan **tidak pernah** memanggil `logout()` atau menghapus `auth_info_baileys`.
3. Hubungkan `receiveQr()` + ganti encoder SVG QR menjadi QR Code valid yang teruji dipindai oleh WhatsApp Mobile.
4. Hubungkan `requestPairingCode(phoneNumber)` ke `sock.requestPairingCode(digits)`.
5. Hubungkan `deleteSession()` agar menghapus `filesDir/auth_info_baileys` hanya setelah konfirmasi modal UI.
6. Verifikasi seluruh pesan `pino`/`colors` telah di-strip ANSI dan disensor sebelum mencapai `receiveBotLog()`.

### Fase 4: Aktivasi 15 Fitur Asli `CUYARA Lite` (`@ITSME.CUYA`)
1. Hubungkan `updateBotConfig()` / `getBotConfig()` ke `config.json` on-device agar 7 flag (`autoReadStatus`, `autoLikeStatus`, `downloadMediaStatus`, `sensorNomor`, `antiTelpon`, `autoKickStory`, `viewOnce`), `emojis[]`, `blackList[]`, `whiteList[]`, dan `language` aktif real-time.
2. Implementasikan `getContacts()` & `syncContacts()` dari store Baileys serta dukung pencarian `#listkontak`.
3. Implementasikan `getCapturedMedia()` untuk menampilkan hasil unduhan `downloadMediaStatus` dan `viewOnce`.
4. Implementasikan transfer file `PostStoryPayload` (`TEXT`, `IMAGE`, `VIDEO`, `AUDIO`) ke `status@broadcast` beserta target `statusJidList`.
5. Hubungkan `executeBotCommand()` ke handler perintah asli (`#menu`, `#lang`, `#listkontak`, `#poststory`).

### Fase 5: Ketahanan Background & Hardening Rilis
1. Konfigurasi `ForegroundService` + notifikasi status persisten + panduan *Battery Optimization Exemption* untuk Android 13/14+.
2. Tangani perubahan jaringan (`ConnectivityManager.NetworkCallback`) agar socket reconnect otomatis saat pindah Wi-Fi ↔ seluler tanpa membuat sesi korup.

---

## 3. Daftar Pengujian Wajib pada Perangkat Android ARM64 Fisik

> **Jangan menandai fitur sebagai berhasil sebelum seluruh skenario di bawah ini lulus di perangkat Android ARM64 nyata.**

### A. Pengujian Runtime & Kompatibilitas
- [ ] Aplikasi berjalan di perangkat fisik `arm64-v8a` (bukan hanya emulator x86_64) tanpa `UnsatisfiedLinkError` dari Javet.
- [ ] Engine `itsmecuya/CUYARA-Lite` + `@whiskeysockets/baileys` termuat bersih tanpa `ERR_REQUIRE_ESM` dan tanpa modul native gagal kompilasi.
- [ ] Banner Mock Warning **tidak muncul** ketika `window.AndroidBotBridge` aktif (`isMock === false`).

### B. Pengujian Koneksi, Pairing, & Keamanan Sesi
- [ ] `startBot()` pada kondisi tanpa sesi menerbitkan QR valid dan **berhasil dipindai** WhatsApp Android/iOS hingga status `CONNECTED`.
- [ ] `requestPairingCode("628...")` menghasilkan kode 8 karakter valid dan **berhasil tertaut** di menu Perangkat Tertaut WhatsApp.
- [ ] **Stop & Reconnect:** Menekan `Stop Bot` menghentikan runtime tanpa menghapus `filesDir/auth_info_baileys`; menekan `Reconnect` atau `Start Bot` kembali tersambung **tanpa QR/pairing ulang**.
- [ ] **Delete Session:** Membuka konfirmasi modal dan mengonfirmasi hapus sesi benar-benar mengosongkan `auth_info_baileys`, status berubah `LOGGED_OUT` (`sessionExists: false`).
- [ ] **Audit Keamanan Storage & Log:** Periksa via DevTools/inspect bahwa `window.localStorage` tidak berisi data sesi/auth/QR; periksa seluruh log UI tidak pernah menampilkan isi `creds.json`, `noiseKey`, `privateKey`, atau kode ANSI mentah (`[32m`).

### C. Pengujian Fungsional 15 Fitur `CUYARA Lite`
- [ ] `autoReadStatus = true`: Story baru dari kontak terbaca otomatis dan metrik `storiesRead` bertambah di UI.
- [ ] `autoLikeStatus = true`: Reaksi emoji dari `emojis[]` terkirim ke status kontak dan metrik `storiesLiked` bertambah.
- [ ] `downloadMediaStatus = true`: Foto/video/audio status kontak tersimpan di internal Android dan muncul di halaman `Kontak & Media`.
- [ ] `sensorNomor = true`: Nomor telepon di dashboard, daftar kontak, blacklist/whitelist, dan log tersensor bagian tengahnya.
- [ ] `antiTelpon = true`: Panggilan WhatsApp masuk ditolak otomatis dan `callsRejected` bertambah.
- [ ] `autoKickStory = true`: Pengirim yang men-tag grup pada story diproses keluar grup (pada grup tempat bot menjadi admin) dan `groupKicks` tercatat.
- [ ] `viewOnce = true`: Pesan View Once foto/video/audio terekstrak ke penyimpanan lokal dan muncul di `Kontak & Media`.
- [ ] `blackList` & `whiteList`: Prioritas `whiteList` (jika tidak kosong hanya membaca nomor whitelist) dan pengecualian `blackList` bekerja sesuai script asli.
- [ ] Multi Bahasa (`#lang id` / `#lang en` & toggle UI): Perubahan bahasa tersinkron antara UI dan balasan perintah bot.
- [ ] `#poststory` (`TEXT`, `IMAGE`, `VIDEO`, `AUDIO`): Story tampil di WhatsApp kontak tujuan (uji mode Semua Kontak maupun target `| nomor1, nomor2`).
- [ ] Sinkronisasi & pencarian kontak (`syncContacts()` + `#listkontak`).
- [ ] Perintah `#menu` dan perintah pengaturan mengembalikan respon sesuai konfigurasi aktif.

### D. Pengujian Background & Ketahanan Jaringan Android
- [ ] Layar ponsel dimatikan 15–30 menit: `BotForegroundService` tetap menjaga bot membaca status masuk.
- [ ] Transisi jaringan Wi-Fi → Matikan data → Data seluler: bot pulih otomatis (`RECONNECTING` → `CONNECTED`) tanpa merusak `creds.json`.
- [ ] Kill paksa UI Activity (swipe dari *Recent Apps*) sementara service berjalan: saat Activity dibuka ulang, UI langsung menampilkan status `CONNECTED` dan log terkini dari service.

# TECHNICAL_HANDOFF.md — CUYARA Lite (Android WhatsApp Bot Console)

**Tanggal Audit:** 2026-12-04  
**Referensi Upstream:** `@ITSME.CUYA` / `https://github.com/itsmecuya/CUYARA-Lite`  
**Status Saat Ini:** UI Preview & Runtime Contract Selesai (**Mode Mock Adapter** — belum terhubung ke runtime Node.js/Baileys Android nyata).

---

## 1. Ringkasan Eksekutif & Batasan Produk

Aplikasi ini adalah antarmuka kontrol lokal (*on-device control console*) untuk bot WhatsApp Android **CUYARA Lite** (`com.cuyara.lite`). UI dibangun dengan React 19 + Vite 8 + TypeScript + Tailwind CSS v4 agar dapat dibundel menjadi aset statis WebView di dalam aplikasi Android Native.

### Fakta Penting Status Saat Ini
- **TIDAK ADA koneksi WhatsApp nyata** di codebase saat ini. Seluruh status koneksi, QR pairing, pairing code, kontak, log, dan media status di preview browser berasal dari `MockAutoReadStoryBridge` (`src/core/botBridge.ts`).
- **TIDAK ADA backend VPS, Firebase, atau cloud database**.
- **TIDAK ADA penyimpanan sesi/credential WhatsApp di browser `localStorage`**. Pada saat mount (`src/App.tsx`), UI secara eksplisit menghapus key legacy `cuyara_console_state_v1` dan `cuyara_welcome_dismissed_version_v1`.
- **TIDAK mengubah source repository upstream** `itsmecuya/CUYARA-Lite`.

---

## 2. Hasil Code Audit Source Code Aktual

### 2.1 File Aktif yang Digunakan oleh Aplikasi (`src/main.tsx` → `src/App.tsx`)

| File | Peran Aktual | Status Integrasi Runtime |
|---|---|---|
| `index.html` | Entry HTML WebView (`title`: `CUYARA Lite — Android WhatsApp Bot`) | Siap produksi WebView |
| `src/main.tsx` | Mount React root (`<App />`) | Siap |
| `src/index.css` | Tema obsidian/magenta, grid kontrol, animasi pulse & reduced-motion | Siap |
| `src/App.tsx` | Shell navigasi 9 view (termasuk `About Me`), inisialisasi `createBotRuntimeBridge()`, sanitasi log, pembersihan key legacy `localStorage` | Memanggil kontrak `BotRuntimeBridge`; saat ini jatuh ke Mock di browser |
| `src/core/autoReadStoryTypes.ts` | Definisi kontrak `BotRuntimeBridge`, `AutoReadStoryConfig`, `BotRuntimeInfo`, `SyncedContact`, `CapturedStatusMedia`, `PostStoryPayload`, `BotLogEntry` | Kontrak aktif UI ↔ Android |
| `src/core/botBridge.ts` | Factory `createBotRuntimeBridge()`, `MockAutoReadStoryBridge`, `sanitizeBotLogMessage()`, `formatPhoneWithSensor()`, `normalizePhoneNumberInput()` | `createBotRuntimeBridge()` siap mendeteksi `window.AndroidBotBridge`; implementasi default masih Mock |
| `src/core/i18n.ts` | Kamus dwibahasa `UI_COPY` (`id` / `en`) | Aktif |
| `src/core/dependencyDocs.ts` | Data dokumentasi 5 kategori dependency & langkah lanjutan Android ARM64 | Aktif |
| `src/components/AppMark.tsx` | Ikon vektor SVG `CUYARA Lite` | Aktif |
| `src/components/SplashGate.tsx` | Layar pembuka animasi & tombol lewati | Aktif |
| `src/components/StatusPrimitives.tsx` | `BotConnectionStateBadge`, `PulseStatusDot`, `DeterministicQrSvg` | Aktif (`AccountStateText` masih dipertahankan di file yang sama) |
| `src/components/BotDashboardView.tsx` | Dashboard status koneksi, tombol Start/Stop/Reconnect, statistik, ringkasan fitur, log terbaru | Terhubung ke `BotRuntimeBridge` |
| `src/components/PairingSessionView.tsx` | QR Pairing (`DeterministicQrSvg`), Pairing Code, info nomor (`sensorNomor`), info direktori auth, `Delete Session` berkonfirmasi | Terhubung ke `BotRuntimeBridge` |
| `src/components/BotFeaturesView.tsx` | Toggle 7 flag `config.json`, pilihan bahasa `id`/`en`, manajemen `emojis[]`, konsol uji perintah `#menu`, `#lang`, `#listkontak`, `#poststory` | Terhubung ke `BotRuntimeBridge` |
| `src/components/ListsFilterView.tsx` | Manajemen `blackList[]` & `whiteList[]` + quick-pick kontak | Terhubung ke `BotRuntimeBridge` |
| `src/components/PostStoryView.tsx` | Composer `#poststory` (TEXT/IMAGE/VIDEO/AUDIO) & target semua/kontak tertentu | Validasi UI aktif; pengiriman masih Mock; lihat catatan *Media Transfer* di bawah |
| `src/components/ContactsMediaView.tsx` | Sinkronisasi kontak (`syncContacts()`), pencarian `#listkontak`, tampilan `CapturedStatusMedia` | Terhubung ke `BotRuntimeBridge` |
| `src/components/LogsBridgeView.tsx` | Filter/export log tersanitasi + **Simulator Event Mock Adapter** | Log siap; panel simulator hanya tampil bila `info.isMock === true` |
| `src/components/DependenciesDocsView.tsx` | Tampilan dokumentasi bridge & dependency di dalam aplikasi | Aktif |

### 2.2 File Legacy dari Template Asal (Tidak Diimpor oleh `src/App.tsx`)
Repository awal berisi modul-modul console legacy yang **tidak direferensikan** oleh `src/App.tsx` (kecuali `AboutView.tsx` yang kini menjadi tab `About Me`), tetapi masih ada di workspace (sehingga `tsc --noEmit` masih memvalidasi file dan unit test-nya):
- `src/components/`: `AccessControlView.tsx`, `AccountsView.tsx`, `AndroidProjectView.tsx`, `BotControlsView.tsx`, `CuyaraMark.tsx` (digunakan di `AboutView.tsx`), `DailyAnalyticsPanel.tsx`, `DashboardView.tsx`, `EncryptedBackupPanel.tsx`, `GitHubPage.tsx`, `GitHubRepoPreview.tsx`, `MarkdownRenderer.tsx`, `MediaAttachmentPicker.tsx`, `MediaGalleryPanel.tsx`, `RuntimeLogsView.tsx`, `SchedulerView.tsx`, `SettingsView.tsx`, `WatchdogPanel.tsx`, `WelcomePopupModal.tsx`.
- `src/core/`: `analytics.ts`, `autoResponder.ts`, `broadcast.ts`, `githubReadme.ts`, `mediaGallery.ts`, `persistence.ts`, `releaseNotifier.ts`, `runtimeManager.ts`, `scheduler.ts`, `sessionBackup.ts`, `types.ts` (diimpor oleh `AccountStateText` di `StatusPrimitives.tsx`), `v2Adapter.ts`, `watchdog.ts`, dan seluruh file `*.test.ts`.
- `src/data/seedData.ts`, `cuyara-welcome.json`, `metadata.json` (telah diperbarui ke `"name": "CUYARA Lite"`).

> **Catatan Audit:** `src/core/persistence.ts` menyimpan `CONSOLE_STATE_STORAGE_KEY = 'cuyara_console_state_v1'` ke `localStorage`, tetapi file tersebut **tidak diimpor** oleh `src/App.tsx` atau modul aktif `CUYARA Lite` mana pun.

---

## 3. Daftar Lengkap Fungsi yang Masih Menggunakan `MockAutoReadStoryBridge`

Seluruh implementasi kelas `MockAutoReadStoryBridge` di `src/core/botBridge.ts` (baris 131–733) bersifat simulasi UI preview dengan `isMock: true`:

1. **`startBot()`** (baris 231–262): Tidak menyalakan Node.js/Baileys. Jika `sessionExists === false`, hanya membuat string dummy `MOCK_QR_PREVIEW:<ts>:NOT_REAL_WHATSAPP` dan menyetel state `QR_REQUIRED`.
2. **`stopBot()`** (baris 264–275): Mengosongkan `lastQrData` dan menyetel state `DISCONNECTED` tanpa menyentuh `sessionExists`.
3. **`reconnectBot()`** (baris 277–289): Simulasi transisi `RECONNECTING` → `CONNECTED` (jika `sessionExists === true`) atau menerbitkan `MOCK_QR_RECONNECT:<ts>:NOT_REAL_WHATSAPP`.
4. **`requestPairingCode(phoneNumber)`** (baris 291–316): Memvalidasi panjang digit (8–15 digit) lalu memanggil `generateDeterministicMockCode()` secara lokal. Bukan pairing code server WhatsApp.
5. **`updateBotConfig(patch)` / `getBotConfig()`** (baris 341–364): Menyimpan `AutoReadStoryConfig` hanya di memori JS sesi browser saat ini (belum menulis ke `config.json` di `filesDir` Android).
6. **`getContacts()` / `syncContacts()`** (baris 366–379): Mengembalikan 5 kontak statis `INITIAL_MOCK_CONTACTS` dengan memperbarui `lastSyncedAtMs`.
7. **`deleteSession()`** (baris 385–400): Hanya mereset state memori (`sessionExists = false`, `LOGGED_OUT`), belum menghapus folder `auth_info` di sistem file Android.
8. **`postStory(payload)`** (baris 402–454): Memvalidasi input, menaikkan counter `stats.storiesPosted`, dan mengembalikan pesan `[MOCK PREVIEW]`. Tidak mengunggah media ke WhatsApp.
9. **`executeBotCommand(commandText)`** (baris 456–558): Mem-parsing `#menu`, `#lang id|en`, `#listkontak`, dan `#poststory` di memori lokal UI, belum mengeksekusi handler pesan asli di runtime Node.js.
10. **`getCapturedMedia()`** (baris 560–562): Mengembalikan array `capturedMedia` dalam memori yang hanya terisi oleh simulator mock.
11. **Method Simulator Khusus Preview** (baris 566–732): `simulateMockHandshake()`, `simulateMockIncomingStory()`, `simulateMockIncomingCall()`, `simulateMockGroupStoryTag()`, dan `simulateMockViewOnce()`. Method-method ini **bukan** bagian dari interface `BotRuntimeBridge` dan tidak dipanggil saat runtime Android native aktif (`mockController === null`).

---

## 4. Temuan Teknis Kritis untuk Tahap Android Native

1. **Perilaku `addJavascriptInterface` vs Kontrak `Promise` & Callback:**
   `createBotRuntimeBridge()` (`src/core/botBridge.ts` baris 750–762) hanya mengecek apakah `window.AndroidBotBridge` memiliki `startBot`, `stopBot`, dan `getBotInfo` bertipe `function`, lalu langsung meng-cast `window.AndroidBotBridge as BotRuntimeBridge`. Pada Android WebView, `@JavascriptInterface` Kotlin tidak mendukung return `Promise` JS secara langsung maupun melewatkan fungsi callback JS (`listener`). Oleh karena itu, Android Native wajib menyuntikkan **WebView JS Bridge Wrapper** terlebih dahulu sebelum bundle React dimuat (lihat `BRIDGE_API_SPEC.md`).
2. **Transfer File Media `PostStoryView` (`blob:` URL):**
   Di `src/components/PostStoryView.tsx` (baris 91–98), pemilihan file (`<input type="file">`) menghasilkan `mediaPreviewUrl = URL.createObjectURL(file)`. URL `blob:` hanya valid di memori WebView, **tidak dapat dibaca** oleh Node.js (`fs.readFileSync`) di dalam proses native. Pada integrasi Android Native, payload media perlu ditransfer sebagai `ArrayBuffer`/Base64 terchunk atau URI file sementara di `cacheDir` Android (lihat `BRIDGE_API_SPEC.md` §5).
3. **Pemetaan `auth_info` & Pencegahan Kebocoran Credential:**
   Direktori default yang ditampilkan di UI adalah `/data/user/0/com.cuyara.lite/files/auth_info_baileys`. Implementasi Android wajib menggunakan `context.filesDir` secara dinamis dan menyaring seluruh pesan log di sisi Kotlin/Node sebelum dikirim ke `receiveBotLog` (selain sanitasi lapis kedua yang sudah ada di UI lewat `sanitizeBotLogMessage`).

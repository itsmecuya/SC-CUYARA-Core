# CUYARA Core — Feature Migration Matrix, Runtime Architecture & UI/UX Design Proposal

> **Status:** Proposal for User Review (`CORE-FOUNDATION-01`) — **Final UI/UX theme, colors, and typography are NOT locked until approved by the project owner.**
> **Product Identity:** `CUYARA Core` (`com.cuyara.core`, `versionName = "1.0.0"`, `versionCode = 1`, Developer: `SURYA ALFARIZKY / @ITSME.CUYA`).
> **Baseline Reference:** Derived from `CUYARA Lite v1.1.0` (`versionCode = 7`, commit `dc2dea38d3794d0c80e25a57ab4812da7afc32b4`).

---

## 1. Feature & Component Migration Matrix (5 Categories)

### Category 1 — Reusable Without Major Changes (`REUSABLE AS-IS`)
Komponen inti yang sudah modular, aman untuk non-ICU Javet, dan teruji pada fondasi Lite v1.1.0:
- `server/runtimeLifecycle.ts` (`RuntimeLifecycleSupervisor`, `RuntimeRecoveryCoordinator`, error classification, secret redaction)
- `server/mediaEngine.ts`, `server/docxToPdf.ts`, `server/xlsxToPdf.ts`, `server/qrPdfPlugin.ts`, `server/stickerPlugin.ts` (OOXML -> PDF, FFmpegKit/Bitmap sticker fallback, QR Maker)
- `server/nativeCommandRunner.ts` (abstraksi eksekusi FFmpegKit / FFprobeKit / Bitmap native)
- `server/groupAutomationSuite.ts` (34 fitur grup terisolasi per akun & grup)
- `server/groupIntelligenceEngine.ts` (Capability Center, Audit Trail, Smart Moderation, Visual Workflow Builder)
- `server/messageMonitor.ts`, `server/storyHandler.ts`, `server/contactManager.ts`, `server/paymentManager.ts`
- `server/personalReminderTodoManager.ts`, `server/personalVaultManager.ts`, `server/privateChatForwarder.ts`, `server/opsToolkitManager.ts`, `server/studentWorkspaceManager.ts`
- `server/automationEngine.ts`, `server/forwardingRouter.ts`, `server/smartResponder.ts`
- `src/core/unicodeText.ts` (helper Unicode aman untuk V8/Javet non-ICU tanpa literal `\p{}`)
- `src/core/backendReliability.ts`, `src/core/controlApiClient.ts`, `src/core/webBackendBridge.ts`

### Category 2 — Reusable With Adaptation (`REUSABLE WITH ADAPTATION`)
Komponen yang tetap dipertahankan dari Lite namun disesuaikan identitas paket, repository, endpoint, atau tata letaknya ke CUYARA Core:
- **Android Native Host (`android/app/src/main/java/com/cuyara/core/`):** Dipindahkan dari `com.cuyara.lite` ke `com.cuyara.core`, memakai channel notifikasi `cuyara_core_runtime`, intent action `com.cuyara.core.action.*`, bridge `__CuyaraCoreSystemBridge`, dan RPC `__CuyaraCoreNativeRpc`.
- **Gradle & CI Signing Pipeline (`android/app/build.gradle.kts`, `.github/workflows/ci-build.yml`):** Tetap memakai APK Signature Scheme v2 & v3 + fail-closed release guard + cek alignment 16 KB ELF, tetapi diadaptasi ke `applicationId = "com.cuyara.core"`, `versionCode = 1`, `versionName = "1.0.0"`, key alias `cuyara-core`, dan variabel environment/secret `CUYARA_CORE_*`.
- **In-App Updater & Welcome (`src/core/releaseNotifier.ts`, `AppUpdateManager.kt`, `cuyara-welcome.json`):** Diarahkan ke `itsmeecuya/CUYARA-Core` dengan dismissal key `com.cuyara.core#<version>#<code` dan format artefak `CUYARA.Core.v<ver>.<code>.apk`.
- **Command & Notification Copy (`server/commandHandler.ts`, `server/connectionNotifier.ts`, `server/storeManager.ts`, `server/qrPdfPlugin.ts`, `server/whatsappRuntime.ts`):** Brand header, EXIF `sticker-pack-id` (`com.cuyara.core`), dan PDF producer/creator metadata disesuaikan ke Core.
- **Asset Bundler (`scripts/bundle-project-zip.mjs`):** Ditambahkan pengecualian direktori `core_data/` & `core_bot/` pada `FORBIDDEN_ASSET_PATTERNS`.

### Category 3 — Must Be Separated / Isolated (`ISOLATION REQUIRED`)
Komponen yang wajib dipisahkan total dari CUYARA Lite agar kedua aplikasi dapat terpasang dan berjalan bersamaan tanpa konflik maupun kebocoran data/sesi:
- **Android Package & Component Identity:** `applicationId` (`com.cuyara.core` / `.debug`), `FileProvider` (`${applicationId}.fileprovider`), notification channel (`cuyara_core_runtime`), dan seluruh action/extra Intent Android.
- **On-Device & Host Storage Layout (`AppStorageLayout.kt`, `server/whatsappRuntime.ts`, `server/index.ts`):** Direktori penyimpanan privat dipisahkan ke `filesDir/core_bot/`, `filesDir/core_data/`, `filesDir/core_downloads/`, dan host root `data/core/`. Tidak pernah membaca atau menyalin `filesDir/bot_data/`, `auth_info_baileys` Lite, maupun sesi pairing Lite.
- **Keystore & Secret Encryption (`AndroidKeystoreSecretStore.kt`, `server/secretCrypto.ts`):** Master key wrapper dipisah ke `.keystore_core_master.enc` (`cuyara_core_master_wrap_v1`) dan KDF salt dipisah ke `cuyara-core-secret-salt-v1`.
- **Release Signing Keys:** Wajib memakai keystore Core tersendiri (alias `cuyara-core`) melalui `CUYARA_CORE_*`; dilarang keras memakai keystore Lite atau fallback `CUYARA_LITE_*`.

### Category 4 — Newly Created / Re-architected (`REIMPLEMENTED FOR CORE`)
Komponen yang dirancang baru pada fondasi Core:
- **Encrypted Config & Workflow Migration (`server/configMigration.ts` + `/api/bot/migration/{export,preview,import}`):** Format amplop terenkripsi `CUYARA_CORE_CONFIG_MIGRATION_V1` (AES-256-GCM + scrypt `N=16384` + AAD `com.cuyara.core:config-migration:v1`), mendukung impor satu arah dari backup konfigurasi Lite `CUYARA_ENC_BACKUP_V1`, menolak seluruh payload sesi WhatsApp (`auth_info_baileys`, `creds`, kunci Noise/PreKey), token autentikasi, serta API key secara rekursif, dan menyediakan pratinjau konflik + 4 strategi resolusi (`SKIP_EXISTING`, `OVERWRITE`, `RENAME_DUPLICATES`, `REPLACE_ALL`).
- **Control Center UI Shell & Visual Identity (Planned Stage 2 — pending approval below):** Re-desain bertahap antarmuka dashboard agar CUYARA Core memiliki identitas visual dan hierarki kontrol yang berbeda dari Lite.

### Category 5 — Needs Review / Deferred (`UNDER REVIEW`)
Komponen yang dipertahankan sementara dari fondasi Lite dan perlu ditinjau ulang di fase produk Core berikutnya:
- **Rute Kompatibilitas Legacy & Mock Bridge Preview (`src/core/botBridge.ts`):** Mock bridge hanya untuk web preview lokal di browser desktop; perlu evaluasi apakah fitur Student Workspace / Store disatukan sebagai modul opsional pada UI Core.
- **Kepastian Slug Organisasi GitHub (`itsmeecuya` vs `itsmecuya`):** Mengikuti spesifikasi Master Prompt #01 memakai `itsmeecuya/SC-CUYARA-Core` dan `itsmeecuya/CUYARA-Core`, perlu konfirmasi akhir pemilik sebelum repo dibuat.

---

## 2. Android Runtime, Bridge & Recovery Architecture Map

| Komponen | Lokasi Implementasi | Mekanisme Teknis | Status Saat Ini (`CORE-FOUNDATION-01`) |
|---|---|---|---|
| **Embedded Node.js Runtime** | `LocalNodeRuntimeEngine.kt` | Menjalankan `server-bundle.cjs` di dalam Javet `6.0.4` (`arm64-v8a`) pada thread tunggal `"CuyaraCoreRuntimeLoop"`, isolasi error non-fatal (`__cuyaraProcessErrorClassifier`), graceful shutdown (`__cuyaraShutdownServer`). | `IMPLEMENTED` / `TESTED` (kontrak Kotlin & non-ICU unit test; **device runtime `PENDING`**) |
| **Native Media & System Bridge** | `AndroidNativeMediaBridge.kt`, `SystemReliabilityBridge.kt`, `BridgeShimInjector.kt` | `@V8Function` untuk FFmpegKit `8.1.9`, FFprobeKit, Bitmap WebP/PNG/QR; `@JavascriptInterface` `__CuyaraCoreSystemBridge` dan RPC `__CuyaraCoreNativeRpc` dengan `instanceId` fencing. | `IMPLEMENTED` / `TESTED` (simulasi JS & unit test; **device test `PENDING`**) |
| **Foreground Service & Notification** | `BotForegroundService.kt` | `foregroundServiceType="dataSync"`, WakeLock parsial, notifikasi persisten pada channel `cuyara_core_runtime`, tombol aksi cepat stop runtime, dan laporan thermal `PowerManager`. | `IMPLEMENTED` (**pengujian OS Android 8–16 `PENDING`**) |
| **Runtime Lifecycle & Watchdog** | `LocalNodeRuntimeEngine.kt`, `RuntimeRecoveryCoordinator`, `RuntimeLifecycleSupervisor` | Watchdog berkala pasca startup grace period, failure threshold 3x, heartbeat freshness window, restart coalescing, dan circuit breaker agar tidak terjebak loop crash. | `IMPLEMENTED` / `TESTED` (unit & integration test di `runtimeLifecycleRecovery.test.ts`; **device soak test `PENDING`**) |
| **Automatic Network Reconnect** | `BotForegroundService.kt` (`ConnectivityManager.NetworkCallback`) + `whatsappRuntime.ts` (`recoverAfterNetworkChange`) | Saat Wi-Fi/seluler pulih, native memicu `POST /api/bots/network-recovered` + `WebBackendBotBridge` backoff & jitter serta mempertahankan `auth_info_baileys/creds.json`. | `IMPLEMENTED` / `TESTED` (simulasi socket & API; **device network switch `PENDING`**) |
| **Process Crash Recovery** | `START_STICKY` pada `BotForegroundService` + `RuntimeAssetExtractor` + `MultiBotManager.autoResumeEnabledBots()` | Bila proses mati mendadak (bukan stop manual), OS dapat menjadwalkan ulang service, aset diekstrak secara atomik, dan bot bertanda `enabled` yang memiliki sesi sah otomatis menyambung ulang. | `IMPLEMENTED` / `NOT_YET_VERIFIED_ON_DEVICE` |
| **App Restart Recovery** | `MainActivity.kt` (`bindService` + `waitForReady` + `/api/health` self-heal) | Saat app dibuka ulang ketika service masih hidup atau baru start, UI melakukan sinkronisasi ulang ke port loopback terbaru (`X-Cuyara-Local-Token`) tanpa stuck di state `RESTARTING`. | `IMPLEMENTED` / `TESTED` (`Scenario 9`; **device test `PENDING`**) |
| **Device Reboot Recovery** | `BootCompletedReceiver.kt` (`ACTION_BOOT_COMPLETED`, `MY_PACKAGE_REPLACED`) | Memeriksa flag auto-start & manual stop (`AppBootPreferences`); hanya memulai ulang `BotForegroundService` apabila diizinkan kebijakan Android 13–15+ dan user mengaktifkan auto-resume. | `IMPLEMENTED` (**kebijakan OEM/Android 15+ FGS boot restriction `PENDING` verifikasi fisik**) |

---

## 3. UI/UX & Design System Proposal (Awaiting Approval — Not Locked)

### A. Interim Baseline Saat Ini
Selama `CORE-FOUNDATION-01`, antarmuka sementara tetap mempertahankan tata letak dan palet dasar dari Lite (`#09090B` canvas, `#141217` card surface, `#1C1720` elevated surface, `#302833` border, `#E92E9A` primary accent) agar seluruh komponen yang ada tetap terbaca dan bebas error sebelum desain final disetujui.

### B. Arsitektur Control Center CUYARA Core (9 Pilar Kontrol Nyata)
Seluruh navigasi Core disusun menjadi pusat kendali dengan data runtime aktual (tanpa metrik simulasi atau dummy):
1. **Runtime Status:** Status `STARTING` / `READY` / `RESTARTING` / `UNAVAILABLE`, port loopback lokal, uptime aktual, thermal & memory health, dan kontrol Start/Stop/Restart runtime.
2. **WhatsApp Connection:** Status socket Baileys per akun (`DISCONNECTED`, `CONNECTING`, `QR_REQUIRED`, `PAIRING_CODE_REQUIRED`, `CONNECTED`, `RECONNECTING`, `LOGGED_OUT`), latency, dan tombol `Reconnect` / `Force Probe`.
3. **Account & Pairing Management:** Multi-bot isolation switcher (`core_bot/bots/<id>`), QR & 8-digit E.164 pairing, serta reset sesi konfirmasi ganda.
4. **Plugin & Automation:** Manajemen ESM/CJS OpenPluginHost, 34 fitur Group Automation Suite, Smart Moderation, Visual Workflow Builder, Scheduler (`#jadwal`), dan Smart Auto-Reply.
5. **Activity Monitoring:** Statistik observasi nyata pesan masuk/keluar, story terbaca, media tertangkap, view-once, panggilan ditolak, dan timeline per grup.
6. **Terminal & Log:** Aliran log WebSocket real-time dengan filter kategori/severity, redaksi token otomatis, ekspor log aman, dan konsol eksekusi perintah (`#menu`, `#status`, dll.).
7. **Error & Recovery:** Banner diagnostik berbasis `correlationId`, riwayat insiden recovery, Audit Snapshot rollback, serta **Encrypted Config Migration** (Export / Preview Conflict / Import Core & Lite `CUYARA_ENC_BACKUP_V1`).
8. **Application Settings:** Mode `SELF` vs `PUBLIC`, BatteryMode (`BATTERY_SAVER` / `BALANCED` / `PERFORMANCE`), Owner PIN & recovery code, LAN `#dasbor`, dan bahasa (`id`/`en`).
9. **Diagnostics:** OEM background & Auto-Start checker (MIUI/HyperOS/ColorOS/FuntouchOS), status izin notifikasi & battery unrestricted, serta kapabilitas native FFmpegKit/Bitmap.

### C. Pengalaman Pemula vs Pengguna Lanjutan (Progressive Disclosure)
- **Mode Pemula (Default Ringkas):** Kartu status 3-indikator utama (*Runtime*, *WhatsApp*, *Otomasi*), CTA tunggal kontekstual (*Mulai / Pairing / Sambung Ulang*), wizard izin HP terpandu, dan toggle cepat fitur populer.
- **Panel Lanjutan (Collapsible / Tab Teknis):** Ekspos JSON config diff, correlation ID, thermal governor metrics, stack diagnostic sanitized, rule precedence (`Contact > Plugin > Category > Default`), dan migrasi terenkripsi granular.

### D. 3 Opsi Proposal Sistem Desain Core (Untuk Dipilih Pemilik)

| Opsi | Nama Tema | Palet Utama & Aksen | Karakteristik & Rekomendasi |
|---|---|---|---|
| **Opsi 1 (Rekomendasi)** | **Obsidian Cyan-Emerald** | Background `#070B12`, Surface `#0E1523`, Border `#1E293B`, Primary Accent `#06B6D4` (Cyan), Secondary `#10B981` (Emerald), Alert `#F59E0B` / `#EF4444` | Tegas membedakan CUYARA Core (nuansa pusat kendali infrastruktur/inti yang teknis, modern, kontras tinggi di layar OLED) dari CUYARA Lite yang bernuansa Magenta (`#E92E9A`). |
| **Opsi 2** | **Graphite Cobalt-Gold** | Background `#0A0A0F`, Surface `#14161F`, Border `#252A3B`, Primary Accent `#3B82F6` (Cobalt Blue), Secondary `#F59E0B` (Amber), Success `#22C55E` | Tampilan konsol profesional berwibawa dengan kontras tajam dan fokus keterbacaan untuk monitoring jangka panjang. |
| **Opsi 3** | **Evolved Core Slate-Rose** | Background `#09090B`, Surface `#121318`, Border `#27272A`, Primary Accent `#14B8A6` (Teal) dengan aksen sekunder `#E92E9A` (CUYARA Heritage) | Menjaga kesinambungan identitas visual keluarga CUYARA sambil tetap menandai transisi ke arsitektur Core lewat aksen primer Teal. |

> **Permintaan Persetujuan:** Mohon pemilik memilih **Opsi 1, Opsi 2, Opsi 3**, atau memberikan palet/arahan tipografi khusus sebelum implementasi UI/UX Core tahap berikutnya dijalankan.

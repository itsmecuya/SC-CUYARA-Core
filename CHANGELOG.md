# Changelog — CUYARA Core

Semua perubahan rilis **CUYARA Core** (`com.cuyara.core`) pada branch pengembangan (`itsmecuya/SC-CUYARA-Core`) dan rilis publik (`itsmecuya/CUYARA-Core`) dicatat di dokumen ini.

---

## [v1.0.0] — Fondasi Awal CUYARA Core (`versionCode: 1`, Artefak target `CUYARA.Core.v1.0.0.1.apk`)

> Baseline teknis yang diadaptasi dari fondasi stabil **CUYARA Lite v1.1.0** (`versionCode: 7`, commit `dc2dea38d3794d0c80e25a57ab4812da7afc32b4`) dengan pemisahan total identitas aplikasi, penyimpanan, session WhatsApp, dan konfigurasi signing dari CUYARA Lite (`com.cuyara.lite`).

### Perubahan Fondasi (CORE-FOUNDATION-01)
- **Identitas Produk & Isolasi Paket Android:**
  - `applicationId` & `namespace` ditetapkan menjadi `com.cuyara.core` (Debug build: `com.cuyara.core.debug`).
  - Seluruh 16 sumber Kotlin Android dipindahkan ke paket `com.cuyara.core.*` serta channel notifikasi, intent action (`com.cuyara.core.action.*`), FileProvider authority (`${applicationId}.fileprovider`), JS WebView bridge (`__CuyaraCoreSystemBridge`), dan native RPC (`__CuyaraCoreNativeRpc`) diisolasi agar dapat berjalan berdampingan dengan CUYARA Lite.
- **Pemisahan Penyimpanan & Sesi:**
  - Direktori data backend/runtime Android diisolasi ke `core_bot`, `core_data`, `core_downloads`, dan default workspace host di `data/core/`.
  - Keystore master encryption wrapper diisolasi menjadi `.keystore_core_master.enc` (`cuyara_core_master_wrap_v1`) dan salt enkripsi rahasia di `server/secretCrypto.ts` (`cuyara-core-secret-salt-v1`).
- **Migrasi Konfigurasi Terenkripsi (`CUYARA_CORE_CONFIG_MIGRATION_V1`):**
  - Penambahan modul `server/configMigration.ts` serta endpoint `/api/bot/migration/{export,preview,import}` untuk ekspor/impor konfigurasi dan workflow terenkripsi AES-256-GCM + scrypt dengan validasi ketat penolak sesi WhatsApp (`auth_info_baileys`, `creds`), kunci API, dan kredensial sensitif, lengkap dengan pratinjau konflik dan 4 strategi resolusi (`SKIP_EXISTING`, `OVERWRITE`, `RENAME_DUPLICATES`, `REPLACE_ALL`).
  - Mendukung impor satu arah dari format backup terenkripsi CUYARA Lite (`CUYARA_ENC_BACKUP_V1`) tanpa memindahkan sesi WhatsApp Lite.
- **Konfigurasi Signing & CI Khusus Core:**
  - Pipeline CI `.github/workflows/ci-build.yml` dan `android/app/build.gradle.kts` dikonfigurasi menggunakan variabel/secret khusus Core (`CUYARA_CORE_*`) dengan key alias `cuyara-core` dan fail-closed guard untuk Release build, tanpa fallback ke kunci Lite maupun secret hardcode.
### Pembaruan Control Center, Build & Verifikasi (`CORE-CONTROL-CENTER-01` → `CORE-BROWSER-VERIFICATION-01`)
- **Desain Obsidian Emerald Core & 9 Pilar Control Center:**
  - Menerapkan sistem desain **Obsidian Emerald Core** (`#070B12` canvas, `#0E1523` surface, `#10B981` emerald, `#06B6D4` telemetry cyan) dengan Beginner Guided Mode, Technical Inspector Drawer 5-tab, Runtime Monitor, Analytics, Multi-Bot Manager, QR/Pairing Code UI, Plugin & Automation Center, Activity & Recovery Center, Terminal CLI interaktif (`#menu`, `#status`, `#ping`, `#fitur`), serta UI **Encrypted Config Migration** (`/api/bot/migration/{export,preview,import}`).
- **Audit Identitas GitHub & Setup Git Lokal:**
  - Membersihkan seluruh `33` referensi typo `itsmeecuya` menjadi `itsmecuya` (`itsmecuya/SC-CUYARA-Core` dan `itsmecuya/CUYARA-Core`) dan memverifikasi `0` sisa typo maupun kebocoran sesi/keystore.
  - Menginisialisasi repository Git lokal pada branch `main` dengan remote `origin -> https://github.com/itsmecuya/SC-CUYARA-Core.git`.
### Pembaruan Master Roadmap (6/6 Modul Inti + Unified Telemetry Bus)
- **`CORE-INTELLIGENCE-01` (Intelligent Runtime & Self-Healing):**
  - Penambahan `server/runtimeIntelligence.ts` dan `server/telemetryEventBus.ts` (`CoreTelemetryBus`) dengan pemantauan event-loop lag, CPU/RAM/storage, latensi API P95, crash-loop protection dengan exponential backoff + override manual, isolasi recovery per akun WhatsApp, auto-heal watchdog, dan laporan diagnostik JSON tersanitasi (`excludesCredentials: true`).
- **`CORE-AUTOMATION-INTELLIGENCE-01` (Visual Automation Intelligence):**
  - Peningkatan `server/automationEngine.ts` & `src/components/AutomationStudioView.tsx`: alur visual kondisional nyata (`IF` -> `ELSE-IF` branches -> `ELSE`), prioritas eksekusi, batas retry & timeout, antrean persistent/scheduler tick, riwayat eksekusi, toggle aktif/nonaktif, dan ekspor/impor workflow (`MERGE` / `REPLACE`).
- **`CORE-WHATSAPP-INTELLIGENCE-01` (WhatsApp Intelligence Center & Multi-Destination Forwarding):**
  - Peningkatan `server/forwardingRouter.ts`, `server/multiBotManager.ts`, `src/components/ControlRoutingView.tsx`, & `src/components/MultiBotView.tsx`: histori koneksi per akun, skor kesehatan & isolasi akun, analitik pesan & forwarding multi-tujuan (`extraTargets`) dengan deduplikasi JID & counter delivered/failed/dedup-suppressed.
- **`CORE-PLUGIN-SECURITY-01` (Plugin Intelligence & Security):**
  - Peningkatan `server/openPluginHost.ts` & `src/components/PluginEcosystemView.tsx`: sandbox fail-closed least-privilege (`permissions` check), execution timeout per plugin (`executionTimeoutMs`) + metrik performa (`execCount`, `timeoutCount`, `avgDurationMs`, `maxDurationMs`), diagnostik kompatibilitas dependensi/versi, serta auto-backup & rollback konfigurasi plugin (`rollbackPluginConfig`).
- **`CORE-REMOTE-CONTROL-01` (Remote Control & LAN Dashboard Security):**
  - Peningkatan `server/localSecurityManager.ts`, `server.ts`, `server/apiController.ts`, & `src/components/LocalSecurityLanPanel.tsx`: scope izin granular (`READ_ONLY`, `OPERATOR`, `ADMIN_LAN`), tantangan pairing perangkat LAN 6 karakter satu-kali-pakai (`/api/dashboard/lan/pairings*`), pembatas rate limit per-IP/token (`120 req/min` -> HTTP `429 LAN_RATE_LIMITED`), dan audit log perintah remote (`/api/dashboard/lan/audit`).
- **`CORE-AI-ASSISTANT-01` (AI Automation Assistant & Diagnostics):**
  - Peningkatan `server/geminiClient.ts`, `server/aiSettingsManager.ts`, `server/whatsappRuntime.ts`, `src/components/AutomationStudioView.tsx`, & `src/components/QrPdfAiToolsView.tsx`: dukungan 8 mode AI Assist termasuk `TROUBLESHOOT`, `DIAGNOSE`, `ACTIVITY_ANALYSIS`, dan `PLUGIN_ASSIST` dengan konteks diagnostik/telemetri/plugin tersanitasi (tanpa kredensial WA, PIN, token, atau API key), serta **AI Workflow Draft Generator** (`POST /api/bot/ai/workflow-draft`) dengan validasi schema (`validateWorkflowDraft`), deteksi aksi berisiko, dan wajib persetujuan review sebelum dimuat ke editor (`enabled: false`).
### Pembaruan Post-Roadmap Verification & All-in-One Business Center (`CORE-POST-ROADMAP-VERIFICATION-01` → `CORE-BUSINESS-AI-01`)
- **`CORE-POST-ROADMAP-VERIFICATION-01`:**
  - Verifikasi silang modul Master Roadmap, endpoint `/api/health`, `/api/system/intelligence`, `/api/system/telemetry`, dan eksekusi test suite `server/masterRoadmapModules.test.ts` sebelum pengembangan Business Center.
- **`CORE-BUSINESS-FOUNDATION-01` & `CORE-BUSINESS-COMMERCE-01` (Multi-Store, Catalog, HPP, Inventory, Orders & Offline POS):**
  - Penambahan `server/businessTypes.ts`, `server/businessStoreEngine.ts`, serta adapter kompatibel `server/storeManager.ts` dengan penyimpanan atomik terisolasi (`business-center.json` + migrasi otomatis dari `business-store.json`).
  - Dukungan multi-toko/cabang & arsip, kategori & produk (HPP, harga retail/grosir, varian, barcode, CSV impor/ekspor), pergerakan stok + transfer antar toko + supplier/pembelian + proteksi stok negatif, alur order 8-status tervalidasi, pembayaran split/partial/refund + restock, deduplikasi `idempotencyKey`, struk transaksi, shift kasir POS, dan antrean transaksi POS offline (`src/core/posOfflineQueue.ts`) dengan deteksi konflik serta sinkronisasi batch (`POST /api/business/pos/sync`).
- **`CORE-BUSINESS-WHATSAPP-01` .. `CORE-BUSINESS-AI-01` (WhatsApp Commerce, CRM, Promo, Reseller, Laba Rugi, RBAC & AI Assistant):**
  - Handler WhatsApp Commerce (`server/businessWhatsappHandler.ts`): storefront (`#katalog`, `#kategori`, `#produk`, `#harga`, `#stok`), keranjang & checkout interaktif (`#keranjang`, `#checkout`, `#pesanan`), kendali opt-in/out (`#stoppromo`, `#mulaipromo`), perintah manajemen Owner/Admin (`#bisnis`, `#omzet`, `#laporanstok`, `#orderstatus`, `#stok update`), dan notifikasi status/stok rendah otomatis.
  - Laporan Laba Rugi (`DAILY`/`WEEKLY`/`MONTHLY`/`CUSTOM`) dengan perhitungan Omzet, COGS/HPP, Laba Kotor, Biaya Operasional, Laba Bersih (terproteksi `hasCompleteCostData` bila HPP kosong), ekspor CSV, CRM segmentasi, promo kupon/bundle, tier reseller, RBAC 7 peran (`OWNER`, `ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY`, `MARKETING`, `AUDITOR` via header `x-business-role`), integrasi `CoreTelemetryBus` + `AutomationEngine` (`BUSINESS_*`), serta **AI Business Assistant** (`server/businessAiAssistant.ts`) berbantuan Gemini + fallback deterministik dengan draft aksi berizin persetujuan.
  - Pembaruan antarmuka `src/components/BusinessStoreView.tsx` & sub-komponen `src/components/business/*` bergaya **Obsidian Emerald Core** dengan `ConfirmActionModal` pada seluruh aksi destruktif.
- **Build Produksi, Asset Bundling & Regresi Penuh Sebelum Hardening:**
  - Lulus `npm run lint` (`0` error), Vite build (`dist/`), `npm run bundle:android-assets`, dan `269/269` tes awal.

### Pembaruan Post-Business Audit, Security Hardening, Thermal Printer, Docs & Release Automation
- **Hardening Keamanan RBAC, Concurrency & Crash-Safe Persistence:**
  - Penambahan `runExclusiveTransaction` mutex pada `server/businessStoreEngine.ts` & pembungkus mutasi `/api/business/*` di `server/apiController.ts` untuk mencegah race condition stok saat checkout POS/WhatsApp bersamaan.
  - Penambahan proteksi `resolveBusinessContext` fail-closed pada header `x-business-role` yang menolak eskalasi di atas `serverMaxRole` dengan HTTP `403 RBAC_ESCALATION_BLOCKED` + audit + event telemetry.
  - Penambahan Write-Ahead Log (`business-center.wal.jsonl` + checksum SHA-256 + `fsyncSync`), backup `.bak`, penulisan temp unik + `fsyncSync`, pemulihan karantina otomatis (`business-center.corrupt-<ts>.json`), guard anti-double-restock (`stockRestocked`), serta **JSON Backup Import/Restore** tervalidasi (`MERGE` / `REPLACE`) via `POST /api/business/backup/restore` dan `BusinessSettingsTab.tsx`.
- **Thermal Printer 58/80mm/Custom/A4 & ESC/POS (`CORE-PRINTER-01/02`):**
  - Backend: penambahan `server/businessPrinterEngine.ts` (frame biner ESC/POS `ESC @`, QR `GS ( k`, `ESC d`, `ESC p`, `GS V 66 0`, sanitasi CP437, 58mm/80mm/CUSTOM/A4 HTML escape XSS-safe, validasi anti-SSRF sinkron/asinkron & pengiriman soket TCP LAN langsung, antrean cetak, retry, serta reprint `[REPRINT]` tanpa mengubah stok/transaksi) dan integrasi API `/api/business/printers/*` pada `server/apiController.ts` + `server/storeManager.ts`.
  - Android Native & Frontend: pembaruan `AndroidManifest.xml` (izin Bluetooth Android < 12 & Android 12+ `BLUETOOTH_CONNECT`/`BLUETOOTH_SCAN`), `MainActivity.kt` (`bluetoothPermissionLauncher`), `AndroidBotBridgeHost.kt` (RPC Bluetooth RFCOMM SPP & TCP socket), `src/core/nativePrinterBridge.ts`, `src/components/business/BusinessPrinterTab.tsx`, serta modal cetak di POS & Riwayat Order.
- **Dokumentasi, Aset Visual & Otomatisasi Rilis CI/CD:**
  - Pembaruan menyeluruh `README.md` (`itsmecuya/SC-CUYARA-Core`), pembuatan `docs/distribution/README.md` (`itsmecuya/CUYARA-Core`) beserta `cuyara-core-hero.svg` & `cuyara-core-architecture.svg`, sinkronisasi `PROJECT_STATUS.md`, `PROJECT_CHECKPOINT.md`, `IMPLEMENTATION_STATUS.md`, `TEST_REPORT.md`, `KNOWN_ISSUES.md`, `NEXT_TASKS.md`, dan `android/app/src/main/assets/bot-runtime/docs/*`.
  - Penambahan verifikasi sertifikat rilis fail-closed default SHA-256 (`5C:60:50:...52:DE`) serta sinkronisasi non-fatal README/SVG distribusi ke `itsmecuya/CUYARA-Core` pada `.github/workflows/ci-build.yml`.
- **Verifikasi Regresi & Build Terkini:**
  - Lulus `npm run lint` (`0` errors), Vite production build (`2483` modules), `npm run bundle:android-assets`, dan **`272/272`** tes terpadu (`src/core/*.test.ts` `53/53`, `server/*.test.ts` `219/219`, termasuk `CORE-BUSINESS-HARDENING` dan `CORE-PRINTER-01/02`).
### Ketahanan Koneksi & Pemulihan Otomatis (`CORE-CONNECTION-RESILIENCE-01`)
- **Penyimpanan Sesi Persisten, Atomik & Anti-Downgrade:**
  - Penambahan `server/connectionResilience.ts` dan hardening `server/authManager.ts`: antrean serial penulisan `saveWriteChain`, guard `clearEpoch` untuk mencegah write socket usang menimpa sesi baru, penulisan atomik temp + `0o600` + `fsyncSync`, pemulihan otomatis `creds.json.bak` (`restoreCredsFromBackupIfNeeded`), serta anti-downgrade guard yang mencegah state belum terdaftar menimpa sesi valid di disk.
- **State Machine Koneksi Terpadu & Pemulihan Jaringan Otomatis:**
  - Pembaruan `server/whatsappRuntime.ts`, `server/runtimeIntelligence.ts`, `server/multiBotManager.ts`, dan `server/apiController.ts`:
    - Penambahan status terpadu `NETWORK_OFFLINE` & `WAITING_NETWORK`, bidang `networkOnline`, `networkTransport`, `sessionState`, dan `unifiedConnectionState` pada `BotRuntimeInfo`.
    - Tombol **Start Bot** dibuat non-destruktif saat `CONNECTING`, `RECONNECTING`, atau `NETWORK_OFFLINE` (tidak memutus socket handshake aktif maupun memicu error `Connection Terminated`).
    - Reconnect loop tetap berjalan aman tanpa batas keras `EXHAUSTED` permanen pada gangguan offline/transien berkepanjangan (backoff terikat ≤ 60 detik) tanpa pernah menghapus `creds.json`.
    - Pemisahan tegas kode `401 loggedOut` (hapus auth sah), `440 connectionReplaced` (pertahankan `creds.json`, hentikan spam loop), dan `515 restartRequired` (simpan auth lalu restart cepat 800ms).
    - Endpoint sinkronisasi lokal `POST /api/bots/network-state` dan `POST /api/bots/network-recovered`, pengecualian `NETWORK_LOSS` dari penguncian crash-loop, serta metrik `waOfflineAccounts`.
- **Sinkronisasi Jaringan Android Native & Konsistensi Visual Obsidian Emerald Core:**
  - `BotForegroundService.kt` mengirim sinyal transisi offline & online ter-debounce via `ConnectivityManager.NetworkCallback` ke `/api/bots/network-state` plus sinkronisasi saat runtime siap (`LISTENING`).
  - Pembersihan sisa aksen magenta pada Kotlin (`MainActivity.kt`, `AndroidNativeMediaBridge.kt`, `themes.xml`, `ic_launcher_*`) dan UI React (`StatusPrimitives.tsx`, `BotDashboardView.tsx`, `TechnicalDrawer.tsx`, `SystemControlView.tsx`, `PairingSessionView.tsx`, `LogsBridgeView.tsx`, `MultiBotView.tsx`, `ActivityRecoveryPanel.tsx`) dengan status cyan *Menunggu jaringan · Sesi aman*.
- **Verifikasi Regresi & Test Plan Perangkat:**
  - Penambahan `server/connectionResilience.test.ts`, pembaruan `server/phase9_11.test.ts`, serta pembaruan lengkap `DEVICE_TEST_PLAN.md` (`com.cuyara.core`, Skenario A–K). Lulus `276/276` tes terpadu, `tsc --noEmit`, Vite build, `bundle:android-assets`, dan inspeksi browser Chromium.

### Pembaruan Kritis Persistensi Sesi Permanen, Pemulihan Otomatis & Boot Recovery (`CORE-SESSION-PERSISTENCE-RECOVERY-02`)
- **Perbaikan Root Cause Lifecycle Shutdown & Self-Healing (`server/whatsappRuntime.ts`):**
  - Menghapus bug kritis di `WhatsAppBotRuntime.shutdown()` yang sebelumnya menulis `stoppedByUser = true` saat aplikasi/proses ditutup (yang memblokir auto-resume setelah app restart maupun reboot HP), memastikan `flushPendingCredsSave()` dan `authManager.flushWrites()` selesai sebelum penutupan socket, serta menambahkan self-healing di `loadPersistedLifecycle()` bila menemukan file historis berstatus `desiredState: 'STARTED'` dengan `stoppedByUser: true`.
  - Memperkuat `startBot()` agar melakukan DNS probe non-destruktif saat `ERROR`/`DISCONNECTED`/`NETWORK_OFFLINE` tanpa menjatuhkan handshake aktif dan tanpa memaksa pairing ulang.
  - Memperbaiki klasifikasi `finalizeConnectionOpen()` pada kasus reconnect pasca-disconnect serta memperluas `MultiBotManager.runPerAccountSelfHealingTick()` agar juga memulihkan akun `NETWORK_OFFLINE` / `DISCONNECTED` yang seharusnya `STARTED`.
- **Hardening Storage Kredensial & Metadata Terversi (`server/authManager.ts`, `server/connectionResilience.ts`, `AppStorageLayout.kt`):**
  - Penambahan `fsync` direktori induk (`fsyncDirectorySafe`) setelah rename atomik `0o600`, metadata terversi `session-meta.json` (`schemaVersion: 2`, hash SHA-256 non-rahasia, jumlah key signal, timestamp), karantina otomatis file korup (`creds.json.corrupt.<ts>`), dan pemulihan otomatis dari `creds.json.bak` bahkan ketika primary ditimpa payload belum terdaftar.
  - Ekspansi pemindaian sesi Android di `AppStorageLayout.kt` mencakup `auth_info_baileys`, `core_data/sessions/*/auth_info_baileys`, dan `core_data/users/*/bots/*/auth_info_baileys`.
- **Notifikasi WhatsApp, Android Boot/FGS & State `SESSION_RESTORING`:**
  - Menambahkan state terpadu `SESSION_RESTORING` (`RESTORING_SESSION`) pada `server/types.ts`, `src/core/autoReadStoryTypes.ts`, `StatusPrimitives.tsx`, `BotDashboardView.tsx`, `TechnicalDrawer.tsx`, `PairingSessionView.tsx`, dan `App.tsx`.
  - Menyelaraskan `server/connectionNotifier.ts` agar mengirim templat `[CUYARA CORE — BOT ONLINE]` sesuai spesifikasi ke Owner & developer `628172300004` (terdeduplikasi & idempoten per `recoveryEventKey`) sekaligus memulihkan notifikasi status Phase 6 ketika koneksi awal/`cooldown` 6 jam (`phase6.test.ts` kembali lulus).
  - Memperbarui `AndroidManifest.xml`, `BootCompletedReceiver.kt`, `BotForegroundService.kt`, `AndroidBotBridgeHost.kt`, dan `MainActivity.kt` dengan dukungan `USER_UNLOCKED`, flag terpisah `KEY_DESIRED_RUNNING`, guard `onTaskRemoved`, serta notifikasi lokal Android ter-debounce (`Bot Online Restored`, `Runtime Recovered`, `SESSION_INVALID`, `RECOVERY_FAILED`).
- **Verifikasi & Rebundle (`NOT TESTED` di HP Fisik):**
  - Menambahkan `server/sessionPersistenceRecovery02.test.ts`, membangun ulang `dist/`, `server-bundle.cjs`, dan `project.zip` (`npm run build && npm run bundle:android-assets`), serta lulus `281/281` tes (`npm run lint` 0 error). Kompilasi APK Gradle & pengujian fisik HP masih `NOT TESTED` karena batasan sandbox.

### Dokumentasi Distribusi Resmi & Aset Visual (`CORE-DISTRIBUTION-DOCS-01`)
- **Official Public Distribution Staging (`docs/distribution/`):**
  - Menulis ulang `docs/distribution/README.md` khusus pengguna pemula (`itsmecuya/CUYARA-Core`) mencakup 24 topik wajib (ikhtisar, status fitur jujur *Verified vs Testing vs Planned*, syarat Android, instalasi, pairing QR & Pairing Code 8-digit, Start/Stop/Reconnect, panduan Dashboard, Setelan, Automation Studio, Business Center/POS/Inventori/WhatsApp Commerce, Printer Thermal & Invoice A4, ketahanan koneksi, keamanan sesi, privasi lokal, Troubleshooting, FAQ, Changelog ringkas, Download & Update, info pengembang, serta tautan dukungan Trakteer & Saweria) tanpa membocorkan rahasia/token/endpoint internal.
  - Menambahkan `docs/distribution/CHANGELOG.md` khusus rilis publik (bebas detail internal developer) serta tautan silang pada `README.md` root developer (`itsmecuya/SC-CUYARA-Core`).
- **Aset Visual Obsidian Emerald Core & Screenshot Nyata:**
  - Menyusun `docs/distribution/assets/` menjadi 5 direktori rapi (`brand/`, `banners/`, `features/`, `icons/`, `screenshots/`) berisi `12` aset SVG Obsidian Emerald Core (`#070B12`/`#0E1523`/`#131D2E`/`#10B981`/`#34D399`/`#06B6D4`) dan `10` tangkapan layar aplikasi nyata (`1440×900` & `390×844`) hasil inspeksi Chromium (`playwright-cli`) dari server berjalan tanpa data sensitif.
- **Peningkatan Sinkronisasi Rilis Otomatis (`.github/workflows/ci-build.yml`):**
  - Memperbarui job `publish-public-release` agar catatan rilis publik diambil dari `docs/distribution/CHANGELOG.md` (mencegah kebocoran nama modul internal) dan melakukan sinkronisasi rekursif terhadap `README.md`, `CHANGELOG.md`, serta seluruh subdirektori `docs/distribution/assets/**` (SVG & PNG) ke `itsmecuya/CUYARA-Core` dengan deduplikasi blob SHA.

### Pemulihan Otomatis, Respons Tombol Start Bot & Akurasi Status Auth (`CORE-AUTO-RECOVERY-AND-STATE-ACCURACY-03`)
- **Perbaikan Tombol Start Bot & Recovery Socket (`server/whatsappRuntime.ts`, `src/App.tsx`, `src/components/BotDashboardView.tsx`, `src/components/MultiBotView.tsx`, `src/core/authSessionViewModel.ts`):**
  - Menghapus blokir UI yang menonaktifkan tombol **Start Bot** pada kondisi `SESSION_RESTORING` dan `CONNECTING`; tombol kini tetap responsif kecuali saat sudah `CONNECTED` atau `busy`, serta menampilkan pesan informatif bila perangkat sedang `NETWORK_OFFLINE`.
  - Memperbaiki `WhatsAppBotRuntime.startBot()` agar pre-probe DNS hanya berjalan saat jaringan memang `NETWORK_OFFLINE` / `WAITING_NETWORK` (selaras dengan `reconnectBot()`), serta membersihkan otomatis flag usang `pairingSocketPendingCode` bila sesi terdaftar sudah tersimpan.
  - Memperbaiki `performNetworkRecovery()` agar socket `CONNECTING` yang sudah mati (`ws.isOpen === false`) langsung ditutup dan dibuka ulang ketika jaringan kembali (`NETWORK_ONLINE`).
- **Akurasi Status Auth Session (`server/connectionResilience.ts`, `StatusPrimitives.tsx`, `MultiBotView.tsx`, `TechnicalDrawer.tsx`, `EncryptedBackupPanel.tsx`):**
  - Menyelaraskan `resolveAuthSessionStatus()` agar tidak mengembalikan `AUTH_SESSION_RESTORING` sebelum proses koneksi aktif dimulai saat state `STOPPED` + `DISCONNECTED`.
  - Menyeragamkan seluruh badge koneksi, kartu Multi-Bot, dan laci telemetri menggunakan `authSessionViewModel` sehingga status sesi tersimpan tidak pernah salah tampil sebagai `Belum ada sesi` / `Perlu Pairing`.
- **Hardening Pelacakan Jaringan Multi-Transport Android (`android/.../BotForegroundService.kt`):**
  - Mengubah `syncActiveNetworkNow()` agar membaca snapshot seluruh jaringan tervalidasi (`cm.allNetworks`) tanpa menghapus jaringan aktif lain saat transisi Wi-Fi ↔ Data Seluler, menambahkan failover transpor di `onCapabilitiesChanged`/`onLost`, serta memicu pemulihan otomatis saat watchdog mendeteksi mismatch `NETWORK_OFFLINE`/`ERROR`/`DISCONNECTED` ketika perangkat sudah online.
- **Verifikasi Sandbox:**
  - Lulus `npm run lint` (`0` errors), `npm run build`, `npm run bundle:android-assets`, dan **`287/287`** tes terpadu (`56/56` berkas tes). Build APK Gradle & pengujian fisik perangkat Android berstatus **NOT VERIFIED** di luar sandbox.

### Pembaruan Final Dashboard STOPPED & Persiapan Rilis Publik (`CORE-FINAL-BUGFIX-AND-PUBLIC-RELEASE-01`)
- **Perbaikan Permanen Error Banner Dashboard Pasca-Stop Bot (`BotDashboardView.tsx`, `authSessionViewModel.ts`, `StatusPrimitives.tsx`, `whatsappRuntime.ts`):**
  - Menambahkan klasifikasi deterministik `isIntentionalBotStop()` dan `shouldShowDisconnectAlertBanner()` agar penghentian sadar oleh operator (**Stop Bot** / `desiredState: 'STOPPED'`) tidak lagi memicu Operational Alert Strip (`Koneksi WhatsApp terputus — Stopped by operator`) di bagian atas Dashboard saat berhenti maupun setelah aplikasi/HP direboot.
  - Memperkuat `WhatsAppBotRuntime.stopBot()`, konstruktor saat `STOPPED`, handler `openSocket()` catch, serta socket `close` saat `stoppedByUser` agar membersihkan `lastError` transien dan timer retry tanpa menghapus kredensial sesi (`creds.json`), sekaligus mempertahankan tampilan error nyata pada insiden tak terduga (`440`, `401 LOGGED_OUT`, `ERROR`, `NETWORK_OFFLINE`, `RECONNECTING`).
  - Menyelaraskan badge `StatusPrimitives` untuk kondisi `Bot dihentikan · Sesi tersimpan` serta me-pass `stoppedByUser`/`desiredState` secara konsisten di `App.tsx`, `BotDashboardView.tsx`, `MultiBotView.tsx`, dan `PairingSessionView.tsx`.
- **Verifikasi Regresi & Audit Rilis Final:**
  - Lulus **`289/289`** tes terpadu (`56/56` berkas tes, termasuk skenario regresi A–F untuk Stop Bot, app reopen, reboot saat `STOPPED`, Start Bot recovery, internet `OFF → ON`, dan reboot saat `RUNNING`), `npm run lint` (`0` error), `npm run build`, `npm run bundle:android-assets`, serta verifikasi live browser Playwright (`0` page error).

### Perbaikan Timeout Plugin Registry Saat Pairing Pertama (`CORE-FIRST-PAIRING-PLUGIN-REGISTRY-TIMEOUT-FIX-01`)
- **Root Cause yang Diselesaikan:**
  - `13` pemanggilan `AbortController.abort()` tanpa argumen (`src/core/controlApiClient.ts`, `src/core/webBackendBridge.ts`, `src/core/apiBase.ts`, `src/core/contactsMediaState.ts`, `server/whatsappRuntime.ts`, `server/mediaEngine.ts`) menghasilkan pesan native browser `"signal is aborted without reason"` saat timeout/cleanup terjadi.
  - `refreshBridgeState()` di `src/App.tsx` menjalankan 9 request paralel monolitik (termasuk `/api/bot/plugins/registry`, `/api/bot/monitor`, `/api/bot/analytics`) dan menahan `busy = true` pada alur `Start Bot`, `Request QR`, serta `Request Pairing Code`, sehingga timeout/retry berulang pada registry (~48 detik) membekukan pairing pertama sampai pengguna menekan **Reconnect** manual.
  - Belum adanya deduplikasi `GET` in-flight memicu request burst duplikat ke backend; inisialisasi plugin eksternal (`OpenPluginHost.activateExternalPlugin`) belum membungkus ESM `import()`/`onLoad` dalam timeout; serta `BotDashboardView.tsx` menampilkan palsu `0/0 on` ketika `/api/bot/plugins/registry` gagal.
- **Perubahan Utama:**
  - `src/core/backendReliability.ts`, `src/core/apiBase.ts`, `src/core/contactsMediaState.ts`, `server/whatsappRuntime.ts`, `server/mediaEngine.ts`: penghapusan seluruh `.abort()` tanpa alasan (diganti `RequestTimeoutAbortError` / `RequestLifecycleAbortError` / `normalizeAbortReason()`) serta sanitasi fallback di `classifyApiFailure()`.
  - `src/core/controlApiClient.ts` & `src/core/webBackendBridge.ts`: timeout proporsional & retry aman (`10_000ms`, maks `2` percobaan untuk endpoint bantu `/api/bot/plugins/registry`, `/api/bot/monitor`, `/api/bot/analytics`), deduplikasi `GET` in-flight (`inFlightControlGets`, `inFlightGets`) dengan reference-counted `waiters`, pemisahan abort lifecycle vs timeout (unmount wajar tidak dicatat sebagai `BACKEND_TIMEOUT`), dan epoch-guard `StaleBotContextError` tanpa memicu premature `unhandledRejection`.
  - `server/openPluginHost.ts`, `server/types.ts`, `src/core/autoReadStoryTypes.ts`: pembungkusan `withPluginTimeout` pada plugin eksternal CJS/ESM `import()`, `mod.default()`, dan `onLoadCallbacks`, plus status terstruktur `initializationStatus` (`IDLE | INITIALIZING | READY | DEGRADED`).
  - `src/App.tsx`, `src/components/BotDashboardView.tsx`, `src/components/PluginEcosystemView.tsx`: pemisahan `refreshCoreBridgeState()` dari `refreshAuxiliaryState()` asinkron agar pairing berjalan independen tanpa terblokir oleh `/api/bot/plugins/registry`, pelaporan jujur `pluginRegistryState` (`Memuat...` / `Gagal dimuat` + tombol `Retry`/`Coba lagi`), serta cleanup `AbortController` saat unmount.
- **Verifikasi Sandbox:**
  - Penambahan `server/firstPairingPluginRegistryTimeout.test.ts` (`8/8 PASS`) menguji fresh pairing tanpa Reconnect, registry lambat, timeout/error jujur pada Dashboard tanpa `"signal is aborted without reason"`, lifecycle abort terisolasi, independensi pairing ketika registry gagal & plugin eksternal hang, Reconnect recovery, app restart dengan sesi & override konfigurasi plugin tersimpan, serta recovery jaringan dengan `0` request `GET` duplikat.
  - Lulus `npm run lint` (`0` error), `npm run build`, `npm run bundle:android-assets` (SHA `d90e928d19d73806`), audit `grep -rn '\.abort()' src/ server/` (`0` sisa), dan **`297/297`** tes terpadu (`57/57` berkas tes, `0` fail). Catatan: build APK Gradle & uji fisik perangkat tetap pending di luar sandbox; tidak ada tag rilis `v1.0.0` maupun commit hash lokal yang dibuat (tidak ada `.git` di container).

### Peningkatan QR Maker Image Hosting & Format Penerusan Pesan WhatsApp (`CORE-QR-HOSTING-AND-FORWARD-FORMAT-01`)
- **QR Maker: Deteksi Media Biner Otomatis & Integrasi Image Hosting (`server/imageHostingService.ts`, `server/qrPdfPlugin.ts`, `server/apiController.ts`, `src/components/QrPdfAiToolsView.tsx`):**
  - Deteksi tipe media aktual berbasis magic-byte & struktur berkas (`PNG` IHDR, `JPEG` SOI+SOF/EOI, `WebP` `RIFF...WEBP`, `GIF87a`/`GIF89a`, `BMP`, `AVIF`) — menolak video, audio, dokumen PDF/Office, arsip ZIP/RAR/7Z/GZIP, SVG/HTML/JSON/teks, file korup/terpotong, ekstensi/MIME palsu, serta file melewati batas ukuran.
  - Integrasi hosting terverifikasi dengan default **Zass CDN** (`POST https://cdn.zass.in/upload`, field multipart `file`, terverifikasi langsung mengembalikan HTTP `200` dan URL `image/png`) beserta opsi provider kustom terproteksi SSRF, penyimpanan API key terenkripsi AES-256-GCM (`SecretCrypto`), pencegahan duplikasi upload via SHA-256 (`DEDUPLICATED`), timeout `AbortController`, retry terbatas untuk error jaringan/HTTP sementara (`0` retry untuk `401`/`403`/`4xx`), pengamanan file asli ke `qr_preserved_media/` bila upload gagal tanpa URL palsu, serta UI metadata lengkap, Copy URL, Share, dan panel konfigurasi hosting (`GET/PUT /api/bot/qr/hosting-settings`, `DELETE /api/bot/qr/hosting-settings/key`).
- **WhatsApp Bot: Format Penerusan Terstruktur & Perintah `#forward` (`server/privateChatForwarder.ts`, `server/commandHandler.ts`, `server/openPluginHost.ts`, `server/messageMonitor.ts`, `server/whatsappRuntime.ts`):**
  - Pemisahan tegas **Sender Number** dan **Recipient Number** berbasis metadata JID/LID aktual (`resolveForwardParticipants` + `resolveKeyIdentity`) dengan normalisasi `+62...`, pelabelan eksplisit `Tidak tersedia` jika identitas tidak dapat dipastikan (tanpa menebak dari `pushName`), dan templat rapi `📨 *CUYARA MESSAGE FORWARD*` lengkap dengan bagian Sender, Recipient, Message Content (+ Quoted Message), Media Information, dan Timestamp `Asia/Jakarta`.
  - Menjaga perilaku `#tujuan`/`#target` serta menambahkan perintah khusus owner `#forward` (`#teruskan`, `#fwd`) di `PrivateChatForwarder.forwardExplicitMessage()` yang mendukung pesan pribadi, media, kutipan, asal grup, dan pesan dari bot (`fromMe: true`).
- **Verifikasi Sandbox:**
  - Lulus **`305/305`** tes terpadu (`58/58` berkas tes, termasuk `server/qrMakerHosting.test.ts` `6/6` dan `server/privateChatForwarder.test.ts` `8/8`), `npm run lint` (`0` error), `npm run bundle:android-assets` (`server-bundle.cjs` SHA `f1a9b1dc5cb4f2fd`), serta pengecekan server Express live (`/` `200`, `/api/health` `200`, `/api/bot/qr/hosting-settings` `200`).

### Remediasi Keamanan & Privasi P0 (`CORE-SECURITY-PRIVACY-P0-01`)
- **Penghapusan Telemetri WhatsApp Eksternal & Promosi QRIS Pairing Awal (`server/connectionNotifier.ts`, `server/configManager.ts`, `server/whatsappRuntime.ts`, `src/core/botBridge.ts`, `src/components/CoreSettingsPanel.tsx`):**
  - Menghapus pengiriman telemetri tanpa persetujuan ke nomor eksternal tetap (`628172300004@s.whatsapp.net`) saat koneksi terbuka maupun pemulihan, serta menghapus lampiran gambar QRIS promosi dan ajakan grup eksternal pada pesan konfirmasi pairing awal (`buildWelcomeMessageText()` kini hanya mengirim konfirmasi teks bersih ke self-chat).
  - Mengubah notifikasi sekunder/admin pasca-pemulihan menjadi opt-in eksplisit berstatus nonaktif secara default (`reconnectNotifyDeveloperEnabled: false`, `reconnectNotifyDeveloperNumber: ''`) serta membersihkan otomatis konfigurasi lama berisi `'628172300004'` saat memuat `config.json`.
- **Penghapusan Backdoor Owner Hardcoded (`server/whatsappRuntime.ts`, `server/commandHandler.ts`, `src/components/BotFeaturesView.tsx`):**
  - Menghapus `HARDCODED_OWNER_DIGITS` (`628172300004`) dan jalur eskalasi `HARDCODED_OWNER` dari `resolveMessageAccessContext()`; otorisasi owner kini murni mengandalkan pesan `FROM_ME` serta nomor/LID perangkat yang sedang ter-pair (`PAIRED_DEVICE`).
- **Penghapusan Izin Lokasi Android yang Tidak Diperlukan (`android/app/src/main/AndroidManifest.xml`, `BackgroundReliabilityManager.kt`, `MainActivity.kt`, `SystemReliabilityBridge.kt`, `BackgroundSetupModal.tsx`, `reliabilityBridge.ts`, `src/App.tsx`):**
  - Menghapus `ACCESS_FINE_LOCATION` dan `ACCESS_COARSE_LOCATION`, menghapus launcher izin lokasi dan polling `LocationManager`/`Geocoder` Android, serta menghapus langkah izin lokasi pada modal setup dan sinkronisasi lokasi berkala di frontend, sambil mempertahankan penuh izin printer Bluetooth (`BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN`) dan jaringan inti.
- **Koreksi Aturan ProGuard Android Core (`android/app/proguard-rules.pro`):**
  - Mengganti aturan usang `com.cuyara.lite.bridge.*` menjadi aturan resmi `com.cuyara.core` (`AndroidBotBridgeHost`, `SystemReliabilityBridge`, `AndroidNativeMediaBridge` beserta anotasi `@JavascriptInterface`, `@V8Function`, `@V8Property`, `com.caoccao.javet.**`, dan `com.arthenica.ffmpegkit.**`).
- **Status Verifikasi (`IMPLEMENTED & TESTED`, Belum Siap Rilis):**
  - Lulus `npm run lint` (`0` error), `npm run build` (`vite build`), dan **`309/309`** tes terpadu (`59/59` berkas tes termasuk `server/p0SecurityPrivacy.test.ts`). Build APK Android/R8, uji fisik perangkat, serta remediasi lanjutan **P1/P2** (`CORE-SECURITY-ACCESS-CONTROL-P1-01`) masih pending.

### Remediasi Keamanan & Kontrol Akses P1 (`CORE-SECURITY-ACCESS-CONTROL-P1-01`)
- **Penutupan Bypass Autentikasi & Otorisasi LAN `#DASBOR` (`server/apiController.ts`, `server.ts`, `server/localSecurityManager.ts`):**
  - Menghapus bypass token LAN pada middleware kunci PIN Owner (`!req.lanDashboardToken`) dan `userAuth` (`|| req.lanDashboardToken`) sehingga token LAN tidak dapat melewati verifikasi PIN Owner lokal maupun login akun saat aktif.
  - Mengikat token/pairing LAN ke `issuedByUserId` (`403 LAN_USER_MISMATCH`), memblokir penerbitan token Bearer `userAuth` dari `/api/auth/login-pin` via klien LAN, memperketat daftar mutasi `READ_ONLY`/`OPERATOR`/`isSensitiveOwnerRoute`, menerapkan isolasi `botId` melalui `assertLanBotScope`, mencegah eskalasi peran di `resolveBusinessContext`, serta menyamakan kebijakan `handleWsUpgrade` `/ws/bot` dengan REST API.
- **Proteksi Anti-SSRF Printer Jaringan & IP Pinning (`server/businessPrinterEngine.ts`, `android/.../AndroidBotBridgeHost.kt`):**
  - Membatasi target `TCP_LAN` secara ketat hanya pada subnet LAN privat RFC1918 (`10/8`, `172.16/12`, `192.168/16`) dan IPv6 ULA (`fc00::/7` di luar alamat metadata cloud) pada level parsing byte; memblokir loopback (`127.0.0.0/8`, `::1`, `localhost`), unspecified, link-local/metadata, multicast, CGNAT, notasi IP numerik non-kanonik, serta alamat transisi/terpetakan IPv6.
  - Memeriksa seluruh hasil resolusi DNS secara fail-closed (`dns.lookup(..., { all: true, verbatim: true })` / `InetAddress.getAllByName`) dan menyematkan koneksi soket langsung ke IP kanonik tervalidasi untuk mencegah serangan DNS rebinding.
- **Penghapusan Sesi Multi-Bot Secara Tuntas (`android/.../AppStorageLayout.kt`, `server/authManager.ts`, `server/whatsappRuntime.ts`, `server/multiBotManager.ts`):**
  - Memvalidasi `botId` / `ownerUserId` dengan pola `^[a-zA-Z0-9_-]{1,64}$` dan penjagaan jalur kanonik; memperluas `AppStorageLayout.deleteAuthSession()` & `deleteBotAuthSession()` agar membersihkan `auth_info_baileys`, subdirektori `sessions/*`, dan file `session-*.lock` di seluruh bot `core_data/bots/*` dan `core_data/users/*/bots/*` tanpa menyentuh konfigurasi bersama atau sesi bot lain.
  - Mengamankan `clearAllAuthFiles()`, `WhatsAppBotRuntime.deleteSession()`, dan `MultiBotManager.removeBot()` agar mengosongkan antrean tulis, membersihkan direktori warisan, dan menuliskan status `desiredState: 'STOPPED'` setelah pembersihan agar sesi terhapus tidak bangkit kembali saat restart.
- **Fail-Safe Android Keystore Tanpa Fallback Plaintext Diam-Diam (`android/.../AndroidKeystoreSecretStore.kt`, `BotForegroundService.kt`, `LocalNodeRuntimeEngine.kt`, `server/secretCrypto.ts`, `server/aiSettingsManager.ts`, `server/localSecurityManager.ts`, `src/components/AuthGate.tsx`, `src/components/LocalSecurityLanPanel.tsx`, `src/App.tsx`):**
  - Menghentikan penimpaan file `.keystore_core_master.enc` atau `.cuyara_master.key` ketika terjadi korupsi/kegagalan dekripsi dan menambahkan klasifikasi error eksplisit tanpa membocorkan rahasia.
  - Meneruskan status Keystore (`CUYARA_STRICT_KEYSTORE="1"`, `CUYARA_KEYSTORE_STATUS`, `CUYARA_KEYSTORE_ERROR_CODE`) ke Node sehingga kegagalan Keystore pada mode strict langsung fail-closed (`HTTP 503`) tanpa pernah menulis `.cuyara_master.key` plaintext, serta menampilkan peringatan jelas pada API status dan antarmuka pengguna.
- **Status Verifikasi (`IMPLEMENTED & NODE/WEB TESTED`, Kotlin Static Review, Belum Siap Rilis):**
  - Lulus `npm run lint` (`0` error), Vite `npm run build`, dan **`301/301`** tes terpadu pada `58/58` berkas tes yang dapat dijalankan tanpa bundling aset (`embeddedRuntime.test.ts` & `fix007RuntimeAndSigning.test.ts` gagal 6/13 assertion hanya karena `android/app/src/main/assets/` tidak di-bundle ulang). Perubahan Kotlin telah ditinjau secara statis; kompilasi APK/R8 dan uji perangkat fisik tetap pending.

### Audit & Hardening Dashboard LAN + Verifikasi Akhir (`CORE-LAN-DASHBOARD-AUDIT-01`)
- **Preflight Handover Workstream 1–7:**
  - Memperbaiki regresi import komponen dan tes pasca-pembersihan UI (`AboutView.tsx`, `BackgroundSetupModal.tsx`, `v2Adapter.test.ts`, `githubReadme.test.ts`) serta melengkapi `GEMINI_API_KEY=` di `.env.example`, sembari mendokumentasikan secara jujur item WS1–WS4 dan WS7 yang belum selesai pada sumber hasil impor (`package-lock.json`/`xlsx`, eviksi file disk QR pada `qrPdfPlugin.ts:518`, `node:vm` pada `openPluginHost.ts`, pemisahan chunk `React.lazy()`, serta manifest Developer Hub).
- **Hardening Keamanan & Kontrol Akses Dashboard LAN (`server/apiController.ts`, `server.ts`, `server/localSecurityManager.ts`):**
  - Menambahkan `if (!requireAdmin(req, res)) return;` pada seluruh rute administratif `/api/dashboard/lan/*` (`status`, `start`, `stop`, `tokens`, `pairings`, `audit`) serta menyamarkan `pairingCode` menjadi `'••••••'` saat diakses klien LAN.
  - Memperketat `isSensitiveOwnerRoute` dan middleware scope token LAN untuk menolak token `READ_ONLY`/`OPERATOR` pada rute GET sensitif dan mutasi pengaturan QR hosting/privasi (`403 LAN_SCOPE_FORBIDDEN`), menyembunyikan status kunci API QR hosting di LAN (`lanRestricted: true`), serta memblokir ubah/hapus kunci via LAN (`403 LAN_KEY_ACCESS_BLOCKED`).
  - Menyaring event `GET /api/system/telemetry` dan frame WebSocket `/ws/bot` `broadcast()` berdasarkan kepemilikan `botId` serta peran pengguna agar akun terbatas/non-admin tidak menerima event global maupun akun lain.
  - Menambahkan mekanisme pencabutan sesi WebSocket aktif secara instan (`LanDashboardTokenManager.isTokenIdActive()`, `onSessionInvalidated`, `pruneUnauthorizedWsClients()`, tutup kode `4001`) saat server LAN dihentikan, token/pairing dicabut, Owner PIN dikunci/diubah/dipulihkan, pengguna dinonaktifkan/ganti sandi, atau logout.
  - Memperketat `isPrivateLanIp()` dengan validasi `net.isIPv6()` dan penolakan eksplisit alamat metadata cloud (`169.254.169.254`, `169.254.169.253`, `169.254.170.2`, `fd00:ec2::254`).
- **Status Verifikasi (`NOT RELEASE READY`):**
  - Menambahkan skenario regresi `P1-WS-A3` di `server/p1SecurityAccessControl.test.ts` (**`6/6 PASS`**). Total verifikasi terbaru: `npm run lint` (`0` error), Vite build OK, `esbuild` server build check (`2.3mb`), `src/core` `9/9` berkas (**`37/37 PASS`**), dan `42/45` `server/*.test.ts` (**`249/249 PASS`**); `1` gagal pra-eksis WS2 (`qrMakerHosting.test.ts:696`), `6` gagal aset bundle Android beku (`embeddedRuntime.test.ts`, `fix007RuntimeAndSigning.test.ts`), dan `npm audit` terblokir `ENOLOCK`. Kompilasi APK/R8, GitHub Actions, dan uji perangkat fisik tidak dijalankan di sandbox.

### Finalisasi Keamanan, Pembersihan Repositori, Lisensi Proprietary & Rencana Migrasi (`CORE-FINALIZATION-01`)
- **Hardening Fail-Closed `UserAuthManager` (`server/userAuthManager.ts`, `server/authOwner.test.ts`):**
  - Menutup celah fail-open ketika berkas `users.json` ada di disk tetapi rusak/tidak valid pada runtime Android lokal (`CUYARA_ANDROID_LOCAL_RUNTIME=1`): `loadUsers()` kini menandai `usersFileLoadError = true`, `isAuthEnforced()` tetap menegakkan autentikasi secara fail-closed, dan `bootstrapAdmin()` menolak menimpa `users.json` yang rusak/sudah ada. Ditambahkan uji regresi pada `server/authOwner.test.ts`.
- **Penataan Struktur Dokumentasi & Perbaikan Tautan:**
  - Memindahkan catatan pengembangan internal ke `docs/development/`, laporan audit historis ke `docs/audits/`, dan panduan sinkronisasi Lite lawas ke `docs/archive/GITHUB_SYNC_GUIDE_LITE_LEGACY.md`.
  - Memperbaiki referensi usang `CUYARA Lite` & contoh nomor pada `docs/PLUGIN_DEVELOPER_GUIDE.md` serta memperbaiki tautan `SECURITY.md` pada `docs/ANDROID-RELEASE-SIGNING.md`.
- **Lisensi Proprietary (`CCPL v1.0`), Tata Kelola & Manifes Migrasi Publik:**
  - Menerbitkan [`LICENSE`](LICENSE) (**CUYARA Core Proprietary License — CCPL v1.0**, hak cipta penuh pada `SURYA ALFARIZKY / @ITSME.CUYA`), [`NOTICE`](NOTICE) (inventaris lisensi pihak ketiga terverifikasi terhadap `package.json`, `node_modules`, `build.gradle.kts`, dan berkas lisensi font), [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), dan [`SECURITY.md`](SECURITY.md).
  - Memperbarui [`README.md`](README.md) dan [`docs/distribution/README.md`](docs/distribution/README.md) dengan pemberitahuan tegas bahwa repositori publik bukan berlisensi open-source serta konsistensi Developer Hub (`https://itsmecuya.vercel.app/`), dan menyusun [`docs/migration/CUYARA_CORE_MIGRATION_MANIFEST.md`](docs/migration/CUYARA_CORE_MIGRATION_MANIFEST.md) untuk rencana migrasi terkendali ke `itsmecuya/CUYARA-Core`.
- **Catatan Koreksi Historis atas Entri `CORE-SECURITY-PRIVACY-P0-01`:**
  - *Hak istimewa owner hardcoded (`HARDCODED_OWNER_DIGITS`)* memang telah dihapus penuh (`NON_OWNER` pada `server/p0SecurityPrivacy.test.ts`). Namun sesuai keputusan pemilik proyek yang tercermin di `server/configManager.ts`, `server/connectionNotifier.ts`, dan `server/p0SecurityPrivacy.test.ts`, notifikasi teknis aktivasi/rekoneksi WhatsApp ke nomor developer `628172300004` **tetap dipertahankan permanen**, dan izin lokasi Android (`ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`) tetap ada sebagai izin **opt-in** eksplisit (bukan pelacakan latar belakang dan tidak diminta otomatis saat startup).

### Spesifikasi Target CUYARA Core v1.0.0
| Parameter | Nilai Target |
| :--- | :--- |
| **Versi Fondasi** | `v1.0.0` |
| **Application ID** | `com.cuyara.core` |
| **Version Code** | `1` |
| **Nama Artefak Target APK** | `CUYARA.Core.v1.0.0.1.apk` |
| **Minimum Android** | Android 8.0 Oreo (`minSdk 26`) |
| **Target SDK** | Android 16 (`targetSdk 36`) |
| **Arsitektur (ABI)** | `arm64-v8a` |
| **Kompatibilitas Native** | 16 KB ELF Page-Size Aligned (Android 15+) |
| **Signing Scheme** | APK Signature Scheme v2 & v3 (Key alias `cuyara-core`) |


# ANDROID_ARCHITECTURE.md — Arsitektur Android Native + Embedded Node.js Runtime

Dokumen ini menjelaskan arsitektur aktual aplikasi Android Native **CUYARA LITE** (`com.cuyara.lite`) yang menjalankan seluruh backend **Express + WebSocket + MultiBotManager + Baileys 7.0.2 + OpenPluginHost + MediaEngine** langsung di perangkat pengguna (on-device **Javet 6.0.4 Node.js ARM64** + **FFmpegKit Full 8.1.9** + **Android Bitmap Canvas**) tanpa memerlukan VPS, domain, panel hosting, Termux, atau server eksternal.

---

## 1. Gambaran Arsitektur 4 Lapis (On-Device Loopback)

```text
+-----------------------------------------------------------------------------+
| Layer 1: UI Console (Android WebView)                                       |
| - Memuat SPA React 19 + Tailwind dari http://127.0.0.1:<ephemeralPort>/     |
| - REST fetch memakai header X-Cuyara-Local-Token; WS memakai ?lt=<token>    |
| - Fallback UI statis via WebViewAssetLoader jika loopback sedang restart     |
+--------------------------------------+--------------------------------------+
                                       |  HTTP/WS Loopback (127.0.0.1:<port>)
                                       |  + @JavascriptInterface (CuyaraSystemBridge)
+--------------------------------------v--------------------------------------+
| Layer 2: Android Native Service & Media Bridge (Kotlin)                     |
| - BotForegroundService (DATA_SYNC, Partial WakeLock, NetworkCallback)       |
| - LocalNodeRuntimeEngine ("CuyaraNodeRuntimeLoop" single thread + backoff)  |
| - RuntimeAssetExtractor (ekstraksi atomik assets/bot-runtime & assets/web)  |
| - AndroidNativeMediaBridge (@V8Function -> FFmpegKit + Bitmap/Canvas)       |
+--------------------------------------+--------------------------------------+
                                       |  Javet JNI (arm64-v8a V8 + Node.js)
+--------------------------------------v--------------------------------------+
| Layer 3: Bundled Backend Server (server-bundle.cjs via esbuild)             |
| - Express HTTP + WebSocket /ws/bot pada HOST=127.0.0.1 PORT=0               |
| - Validasi timing-safe X-Cuyara-Local-Token / ?lt=<token>                   |
| - Static SPA dist/ dari CUYARA_STATIC_DIST_DIR (tanpa Vite di runtime)      |
| - nativeCommandRunner.ts mendelegasikan FFmpeg/Bitmap ke __cuyaraAndroidHost|
+--------------------------------------+--------------------------------------+
                                       |  Local Storage Isolation
+--------------------------------------v--------------------------------------+
| Layer 4: Baileys 7.0.2 & Penyimpanan Persisten Privat                       |
| - Context.filesDir/bot_data/bots/<botId>/auth_info_baileys                  |
| - Context.filesDir/bot_data/ (config, kontak, produk, AI key terenkripsi)   |
| - Terpisah dari filesDir/bot/runtime/ agar upgrade APK tidak menghapus sesi |
+-----------------------------------------------------------------------------+
```

---

## 2. Struktur Direktori Implementasi Android

```text
android/
├── settings.gradle.kts
├── build.gradle.kts
├── gradle.properties
└── app/
    ├── build.gradle.kts                      # abiFilters = ["arm64-v8a"], Javet 6.0.4, FFmpegKit 8.1.9
    ├── proguard-rules.pro                    # Keep Javet, @V8Function, AndroidNativeMediaBridge, FFmpegKit
    └── src/main/
        ├── AndroidManifest.xml               # networkSecurityConfig, allowBackup=false, FOREGROUND_SERVICE
        ├── res/xml/network_security_config.xml # Cleartext diblokir global, diizinkan HANYA 127.0.0.1 & localhost
        ├── assets/
        │   ├── web/                          # Output build Vite (`dist/`)
        │   └── bot-runtime/                  # Bundle backend self-contained (tanpa node_modules/)
        │       ├── server-bundle.cjs         # Output esbuild dari server.ts (CJS self-contained)
        │       ├── build-stamp.json          # Penanda ekstraksi inkremental (version + hash bundle)
        │       ├── cuyara-welcome.json       # Asset welcome
        │       ├── server/assets/owner-qris.jpg
        │       ├── docs/USER_GUIDE.md
        │       └── plugins/                  # Plugin bawaan & template
        └── java/com/cuyara/lite/
            ├── MainActivity.kt               # Hosts WebView + boot splash + auto-navigate ke 127.0.0.1:<port>
            ├── bridge/
            │   ├── SystemReliabilityBridge.kt # @JavascriptInterface (local URL, token, status, restart, battery/notif)
            │   └── AndroidBotBridgeHost.kt   # Helper legacy
            ├── service/
            │   └── BotForegroundService.kt   # Owns LocalNodeRuntimeEngine, NetworkCallback, WakeLock, notification
            ├── runtime/
            │   ├── LocalNodeRuntimeEngine.kt # Javet NodeRuntime event loop, env vars, crash backoff, graceful stop
            │   ├── RuntimeAssetExtractor.kt  # Ekstraksi atomik assets/bot-runtime & assets/web berdasarkan build-stamp
            │   └── AndroidNativeMediaBridge.kt # @V8Function: FFmpegKit, FFprobeKit, Bitmap #brat/audio-card/QR/convert
            ├── storage/
            │   └── AppStorageLayout.kt       # Pemisahan bot_data/ (persisten) vs bot/runtime/ (terkelola APK)
            ├── system/
            │   └── BackgroundReliabilityManager.kt
            └── webview/
                ├── BotWebViewClient.kt       # Allow http://127.0.0.1:* & WebViewAssetLoader fallback
                └── BridgeShimInjector.kt
```

---

## 3. Penyimpanan Lokal On-Device & Keamanan Loopback

### Peta Direktori di `context.filesDir`
1. `filesDir/bot_data/` (`BOT_STORAGE_DIR`):
   - Menyimpan seluruh data persisten user: `bots/<botId>/auth_info_baileys/`, `config.json`, kontak, daftar produk, order, konfigurasi AI terenkripsi (`SecretCrypto`), dan `installation-id`.
   - Tidak pernah ditimpa oleh `RuntimeAssetExtractor` saat update versi APK.
2. `filesDir/bot/runtime/bot-runtime/` & `filesDir/bot/runtime/web/`:
   - Hasil ekstraksi atomik dari `assets/bot-runtime/` dan `assets/web/` melalui direktori staging sementara berdasarkan `build-stamp.json` + `versionCode`.
3. `cacheDir/cuyara_node_tmp/` (`TMPDIR`):
   - File media sementara selama pemrosesan FFmpegKit / Bitmap Canvas / QR / PDF.

### Perlindungan Loopback & Manifest
- `android:allowBackup="false"` dan `android:fullBackupContent="false"`.
- `res/xml/network_security_config.xml`: `cleartextTrafficPermitted="false"` secara global, **hanya** mengizinkan `127.0.0.1` dan `localhost`.
- **Token RPC Lokal (`CUYARA_LOCAL_RPC_TOKEN`)**: Dihasilkan acak menggunakan `SecureRandom` di `BotForegroundService` pada setiap sesi service. Express dan WebSocket `/ws/bot` memvalidasi token via `crypto.timingSafeEqual` agar aplikasi Android lain di perangkat yang sama tidak dapat mengakses API maupun sesi bot lokal melalui port localhost.
- **Tanpa Login Wajib di Mode Lokal**: `UserAuthManager.isAuthEnforced()` otomatis `false` saat `CUYARA_ANDROID_LOCAL_RUNTIME=1` dan `CUYARA_REQUIRE_AUTH !== 'true'`, namun mode VPS multi-user tetap bekerja penuh di server.

---

## 4. Lifecycle Eksekusi & Rekoneksi Jaringan

1. **App Launch (`MainActivity`)**:
   - Memulai `BotForegroundService` dengan `ACTION_START_RUNTIME` dan melakukan `bindService`.
   - Menampilkan boot screen sementara selama `RuntimeAssetExtractor` memeriksa/mengekstrak aset dan `LocalNodeRuntimeEngine` mem-boot `server-bundle.cjs` di thread `"CuyaraNodeRuntimeLoop"`.
   - Setelah `server.ts` mendengar port loopback `127.0.0.1:<port>` dan memanggil `notifyServerListening(port)`, `MainActivity` mengarahkan WebView ke `http://127.0.0.1:<port>/` serta memicu event JS `__cuyaraOnLocalRuntimeChanged`.
2. **Auto-Resume & Network Recovery**:
   - Saat server startup, `MultiBotManager.autoResumeEnabledBots()` otomatis menyalakan bot berstatus `enabled` yang sudah memiliki sesi WhatsApp terdaftar (`creds.json` + `me.id`).
   - Saat jaringan HP berpindah atau pulih, `ConnectivityManager.NetworkCallback` di `BotForegroundService` memanggil `POST http://127.0.0.1:<port>/api/bots/network-recovered` yang menyambungkan ulang bot aktif tanpa menunggu timeout socket yang lama.
3. **Graceful Stop**:
   - Menekan tombol **Matikan Bot Runtime** di notifikasi foreground memicu `globalThis.__cuyaraShutdownServer()`, menutup socket Baileys dan HTTP server dengan rapi sebelum menghentikan `NodeRuntime`.

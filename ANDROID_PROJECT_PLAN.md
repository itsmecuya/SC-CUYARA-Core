# ANDROID_PROJECT_PLAN.md — Rencana & Struktur Awal Project Android CUYARA Lite

**Application Name:** `CUYARA Lite`  
**Application ID / Namespace:** `com.cuyara.lite`  
**Internal Project Name:** `CUYARA KW`  
**Target ABI:** `arm64-v8a`  
**Status Saat Ini:** Persiapan kerangka project Android Kotlin & pembaruan branding UI. **Runtime Node.js (Javet) dan koneksi WhatsApp (Baileys) BELUM terintegrasi.**

---

## 1. Struktur Direktori Android Native Awal (`/android`)

```text
android/
├── settings.gradle.kts                                         # rootProject.name = "CUYARA-Lite"
├── build.gradle.kts                                            # Konfigurasi plugin AGP & Kotlin
├── gradle.properties
└── app/
    ├── build.gradle.kts                                        # namespace & applicationId = com.cuyara.lite, abiFilters = arm64-v8a
    ├── proguard-rules.pro                                      # Keep @JavascriptInterface AndroidBotBridgeHost
    └── src/main/
        ├── AndroidManifest.xml                                 # allowBackup=false, usesCleartextTraffic=false, permissions, MainActivity, BotForegroundService
        ├── res/values/strings.xml                              # app_name = CUYARA Lite
        ├── assets/
        │   ├── web/
        │   │   └── android-bridge-shim.js                      # Promise + event listener wrapper untuk 16 method BotRuntimeBridge
        │   └── bot-runtime/
        │       └── README.md                                   # Placeholder source @ITSME.CUYA (itsmecuya/CUYARA-Lite) + adapter Fase 2
        └── java/com/cuyara/lite/
            ├── MainActivity.kt                                 # Host WebView + konfigurasi keamanan + binding bridge & ForegroundService
            ├── bridge/
            │   └── AndroidBotBridgeHost.kt                     # Host @JavascriptInterface + sanitasi log ANSI & credential
            ├── service/
            │   └── BotForegroundService.kt                     # ForegroundService (dataSync) + Partial WakeLock
            ├── storage/
            │   └── AppStorageLayout.kt                         # Peta direktori internal /data/user/0/com.cuyara.lite/files/...
            └── webview/
                ├── BotWebViewClient.kt                         # WebViewAssetLoader (https://appassets.androidplatform.net/assets/web/index.html)
                └── BridgeShimInjector.kt                       # Injeksi android-bridge-shim.js (NATIVE_RUNTIME_INTEGRATED = false)
```

---

## 2. Pemetaan Komponen Android yang Telah Disiapkan

1. **`MainActivity.kt`**:
   - Menyiapkan `WebView` dengan `allowFileAccess = false`, `allowContentAccess = false`, `mixedContentMode = MIXED_CONTENT_NEVER_ALLOW`, serta `domStorageEnabled = false` untuk memastikan sesi WhatsApp tidak pernah ditulis ke storage WebView.
   - Mendaftarkan `AndroidBotBridgeHost` di nama interface `__CuyaraLiteNativeRpc`.
   - Memuat UI melalui `BotWebViewClient` (`BotWebViewClient.APP_ENTRY_URL`).
2. **`BotWebViewClient.kt` (`WebViewAssetLoader`)**:
   - Menyajikan aset lokal `assets/web/` melalui HTTPS origin aman `https://appassets.androidplatform.net/assets/web/index.html` sebagai pengganti `file://`.
3. **`BridgeShimInjector.kt` & `android-bridge-shim.js`**:
   - Menyediakan implementasi lengkap 16 method kontrak `BotRuntimeBridge` untuk WebView.
   - Menjaga konstanta `NATIVE_RUNTIME_INTEGRATED = false` selama tahap persiapan sehingga UI tetap menggunakan `MockAutoReadStoryBridge` secara jujur hingga Javet Node.js ARM64 terpasang di Fase 2.
4. **`AndroidBotBridgeHost.kt`**:
   - Mengimplementasikan `@JavascriptInterface invokeAsync(requestId, method, paramsJson)`.
   - Saat ini hanya melayani `getBotInfo()`, `getBotConfig()`, dan `deleteSession()` secara lokal (tanpa memalsukan status `CONNECTED`), serta mengembalikan pesan error eksplisit untuk operasi runtime Node.js (`startBot`, `stopBot`, `requestPairingCode`, dll.) agar tidak ada klaim palsu.
   - Menyertakan `sanitizeLogForUi()` untuk menghapus kode ANSI dan menyensor pola credential/private key.
5. **`BotForegroundService.kt`**:
   - Menyediakan kanal notifikasi `cuyara_lite_runtime`, `startForeground` bertipe `FOREGROUND_SERVICE_TYPE_DATA_SYNC`, dan `PARTIAL_WAKE_LOCK` sebagai rumah bagi Javet Node.js loop pada fase berikutnya.
6. **`AppStorageLayout.kt`**:
   - Menata penyimpanan internal eksklusif di `context.filesDir` (`/data/user/0/com.cuyara.lite/files/`):
     - `auth_info_baileys/` (sesi Baileys; hanya dihapus melalui `deleteAuthSession()`)
     - `bot/config.json` & `bot/contacts.json` & `bot/runtime/`
     - `downloads/status/`, `downloads/viewonce/`, `downloads/index.json`
     - `cacheDir/post_story_temp/`

---

## 3. Daftar File yang Berubah / Ditambahkan pada Tahap Ini

### Diubah (Frontend Rebranding — UI & Perilaku Tetap Sama)
- `/index.html`
- `/src/core/i18n.ts`
- `/src/core/botBridge.ts`
- `/src/App.tsx`
- `/src/components/SplashGate.tsx`
- `/src/components/BotDashboardView.tsx`
- `/src/components/PairingSessionView.tsx`

### Ditambahkan (Android Native Scaffold & Dokumentasi)
- `/BRANDING_SPEC.md`
- `/ANDROID_PROJECT_PLAN.md`
- `/android/settings.gradle.kts`
- `/android/build.gradle.kts`
- `/android/gradle.properties`
- `/android/app/build.gradle.kts`
- `/android/app/proguard-rules.pro`
- `/android/app/src/main/AndroidManifest.xml`
- `/android/app/src/main/res/values/strings.xml`
- `/android/app/src/main/java/com/cuyara/lite/MainActivity.kt`
- `/android/app/src/main/java/com/cuyara/lite/bridge/AndroidBotBridgeHost.kt`
- `/android/app/src/main/java/com/cuyara/lite/service/BotForegroundService.kt`
- `/android/app/src/main/java/com/cuyara/lite/storage/AppStorageLayout.kt`
- `/android/app/src/main/java/com/cuyara/lite/webview/BotWebViewClient.kt`
- `/android/app/src/main/java/com/cuyara/lite/webview/BridgeShimInjector.kt`
- `/android/app/src/main/assets/web/android-bridge-shim.js`
- `/android/app/src/main/assets/bot-runtime/README.md`

---

## 4. Pekerjaan yang Masih Belum Selesai (Wajib Tahap Berikutnya)

1. **Integrasi Javet Node.js (`arm64-v8a`)**: Menentukan dan menguji versi library Javet Node Android di perangkat fisik `arm64-v8a` sebelum menguncinya di `android/app/build.gradle.kts`.
2. **Embedding Source `@ITSME.CUYA` (`itsmecuya/CUYARA-Lite`) & Penguncian Versi Baileys**: Menguji kompatibilitas CommonJS `require()` vs ESM `@whiskeysockets/baileys` beserta `pino`, `moment-timezone`, dan `colors` melalui `bridge-adapter.mjs`.
3. **Menghubungkan RPC Nyata & Mengaktifkan `NATIVE_RUNTIME_INTEGRATED = true`**: Memindahkan routing `startBot`, `stopBot`, `reconnectBot`, `requestPairingCode`, `updateBotConfig`, `syncContacts`, `postStory`, `executeBotCommand`, dan `getCapturedMedia` dari placeholder ke `JavetNodeEngine`.
4. **Menyalin Hasil Build Web (`npm run build`) ke `android/app/src/main/assets/web/`**: Setelah proses build aset Android disiapkan di pipeline Gradle.
5. **Mengganti Matrix Preview `DeterministicQrSvg` dengan Encoder QR Standar (ISO/IEC 18004)**: Agar QR code yang ditampilkan di `PairingSessionView` dapat dipindai oleh WhatsApp sungguhan saat Baileys aktif.
6. **Mekanisme Transfer Media `blob:` untuk `#poststory`**: Menambahkan decode/transfer file sementara ke `postStoryTempCacheDir` sebelum dipanggil `sock.sendMessage('status@broadcast', ...)`.
7. **Pengujian Lengkap di Perangkat Fisik Android ARM64**: Memverifikasi pairing QR, pairing code, 15 fitur `CUYARA Lite`, ketahanan `ForegroundService`/Doze, dan keamanan `auth_info_baileys`.

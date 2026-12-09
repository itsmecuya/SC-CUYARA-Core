# ANDROID_BRIDGE_TEST.md — Spesifikasi Uji Jalur Komunikasi `BotRuntimeBridge` (16 Method)

Dokumen ini mendokumentasikan jalur komunikasi seluruh **16 method** kontrak `BotRuntimeBridge` (`src/core/autoReadStoryTypes.ts`), mekanisme threading, serta skenario pengujian untuk mode Preview (`NATIVE_RUNTIME_INTEGRATED = false`) dan verifikasi plumbing RPC Host (`AndroidBotBridgeHost` + `android-bridge-shim.js`).

---

## 1. Audit Jalur Threading & Lifecycle

1. **JS → Native (`@JavascriptInterface`):**
   `window.__CuyaraLiteNativeRpc.invokeAsync(requestId, method, paramsJson)` dipanggil di thread JavaBridge WebView, lalu segera dipindahkan ke coroutine **`bridgeScope` (`Dispatchers.IO` + `SupervisorJob`)** di `AndroidBotBridgeHost.kt`.
   - **Android Main Thread tidak pernah diblokir** oleh operasi file I/O (`config.json`, `auth_info_baileys`) maupun runtime bot.
2. **Native → JS (Balasan RPC & Event):**
   `resolveRpc(...)` dan `dispatchEvent(...)` menggunakan `webView.post { webView.evaluateJavascript(...) }` agar selalu dijalankan di **WebView UI thread**.
3. **Pembersihan Lifecycle:**
   `MainActivity.onDestroy()` memanggil `bridgeHost.dispose()` (`bridgeScope.cancel()`) dan `webView.removeJavascriptInterface(...)`.
4. **Waktu Injeksi Shim (`BridgeShimInjector`):**
   Menggunakan `WebViewCompat.addDocumentStartJavaScript` (dengan fallback `onPageStarted`) ketika `NATIVE_RUNTIME_INTEGRATED = true`, sehingga `window.AndroidBotBridge` sudah tersedia sebelum `src/App.tsx` mengeksekusi `createBotRuntimeBridge()`.

---

## 2. Tabel Jalur Komunikasi 16 Method `BotRuntimeBridge`

| # | Method `BotRuntimeBridge` | Jalur RPC JS Shim → `AndroidBotBridgeHost` | Jalur Balasan / Event Native → JS | Status Implementasi Saat Ini |
|---|---|---|---|---|
| 1 | `startBot()` | `invokeAsync(reqId, "startBot", "{}")` | `resolveRpc` (`Promise<void>`) | **Belum aktif (Javet pending):** mengembalikan error eksplisit di Host; UI preview memakai Mock |
| 2 | `stopBot()` | `invokeAsync(reqId, "stopBot", "{}")` | `resolveRpc` (`Promise<void>`) | **Belum aktif (Javet pending)** |
| 3 | `reconnectBot()` | `invokeAsync(reqId, "reconnectBot", "{}")` | `resolveRpc` (`Promise<void>`) | **Belum aktif (Javet pending)** |
| 4 | `requestPairingCode(phoneNumber)` | `invokeAsync(reqId, "requestPairingCode", { phoneNumber })` | `resolveRpc` (`Promise<string>`) | **Belum aktif (Javet pending)** |
| 5 | `receiveQr(listener)` | Registrasi `qrListeners` di JS shim | `emitQr()` → `__cuyaraDispatchEvent("qr", data)` | Siap di shim & Host; sumber event Baileys belum terhubung |
| 6 | `receiveConnectionStatus(listener)` | Registrasi `statusListeners` di JS shim | `emitConnectionStatus()` → `__cuyaraDispatchEvent("status", { status, info })` | Siap di shim & Host; sumber event Baileys belum terhubung |
| 7 | `receiveBotLog(listener)` | Registrasi `logListeners` di JS shim | `emitBotLog()` (disanitasi `sanitizeLogForUi`) → `__cuyaraDispatchEvent("log", entry)` | Siap di shim & Host; sumber event Baileys belum terhubung |
| 8 | `updateBotConfig(patch)` | `invokeAsync(reqId, "updateBotConfig", patch)` | `resolveRpc` (`Promise<AutoReadStoryConfig>`) | **Belum aktif (Javet pending)** |
| 9 | `getBotConfig()` | `invokeAsync(reqId, "getBotConfig", "{}")` | `resolveRpc` dari `storage.configFile` atau `buildDefaultConfigJson()` | Host lokal siap membaca `filesDir/bot/config.json` |
| 10 | `getContacts()` | `invokeAsync(reqId, "getContacts", "{}")` | `resolveRpc` (`Promise<SyncedContact[]>`) | **Belum aktif (Javet pending)** |
| 11 | `getBotInfo()` | `invokeAsync(reqId, "getBotInfo", "{}")` | `resolveRpc` (`isMock: false`, `connectionState: "DISCONNECTED"`, `sessionDirectory`) | Host lokal siap membaca status folder `auth_info_baileys` |
| 12 | `syncContacts()` | `invokeAsync(reqId, "syncContacts", "{}")` | `resolveRpc` (`Promise<SyncedContact[]>`) | **Belum aktif (Javet pending)** |
| 13 | `deleteSession()` | `invokeAsync(reqId, "deleteSession", "{}")` | `resolveRpc` setelah `storage.deleteAuthSession()` | Host lokal siap menghapus `filesDir/auth_info_baileys` |
| 14 | `postStory(payload)` | `invokeAsync(reqId, "postStory", payload)` | `resolveRpc` (`Promise<PostStoryResult>`) | **Belum aktif (Javet pending)** |
| 15 | `executeBotCommand(commandText)` | `invokeAsync(reqId, "executeBotCommand", { commandText })` | `resolveRpc` (`Promise<CommandExecutionResult>`) | **Belum aktif (Javet pending)** |
| 16 | `getCapturedMedia()` | `invokeAsync(reqId, "getCapturedMedia", "{}")` | `resolveRpc` (`Promise<CapturedStatusMedia[]>`) | **Belum aktif (Javet pending)** |

---

## 3. Skenario Uji Bridge & Keamanan Penyimpanan

| ID | Kasus Uji | Langkah Pengujian | Hasil yang Diharapkan |
|---|---|---|---|
| **BR-01** | Fallback Mock saat `NATIVE_RUNTIME_INTEGRATED = false` | Jalankan APK debug tanpa mengubah flag `BridgeShimInjector` | `window.AndroidBotBridge` tidak diinjeksikan; `createBotRuntimeBridge()` memilih `MockAutoReadStoryBridge`, banner peringatan Mock tampil, seluruh tombol UI berfungsi dalam mode simulasi |
| **BR-02** | Audit Direktori Internal `filesDir` | Jalankan APK lalu periksa via `adb shell run-as com.cuyara.lite ls -la files` | Terbentuk subdirektori `auth_info_baileys/`, `bot/runtime/`, `downloads/status/`, `downloads/viewonce/` di dalam `filesDir` |
| **BR-03** | Verifikasi `allowBackup="false"` | Jalankan `adb shell dumpsys package com.cuyara.lite \| grep -i allowBackup` | Flag `ALLOW_BACKUP` tidak aktif (`false`) |
| **BR-04** | Verifikasi Sanitasi Log (`AndroidBotBridgeHost`) | Unit test JVM Kotlin pada `AndroidBotBridgeHost.sanitizeLogForUi(...)` | Escape ANSI (`\u001B[32m`) hilang dan string berpola `noiseKey`, `privateKey`, `creds.json`, `token`, `apikey` terganti `[REDACTED]` |
| **BR-05** | Uji RPC Host Lokal (Staging Test via DevTools WebView) | Pada build dev internal sementara, uji panggilan `window.__CuyaraLiteNativeRpc.invokeAsync("t1", "getBotInfo", "{}")` | Respon ber-resolusi lewat `Dispatchers.IO` dengan `isMock: false`, `connectionState: "DISCONNECTED"`, dan path `/data/user/0/com.cuyara.lite/files/auth_info_baileys` (bukan status palsu `CONNECTED`) |

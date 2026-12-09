# BRIDGE_API_SPEC.md — Spesifikasi Kontrak `BotRuntimeBridge`

Dokumen ini mendefinisikan kontrak komunikasi persis sesuai `/src/core/autoReadStoryTypes.ts` dan `/src/core/botBridge.ts`. Semua tanda tangan (*signatures*), tipe data, perilaku error, dan mekanisme injeksi di Android WebView harus mematuhi spesifikasi ini tanpa mengubah UI.

---

## 1. Mekanisme Deteksi Bridge di Frontend

Di `src/core/botBridge.ts` (baris 745–770):
```ts
export function createBotRuntimeBridge(): {
  bridge: BotRuntimeBridge;
  isMock: boolean;
  mockController: MockAutoReadStoryBridge | null;
}
```
UI mengaktifkan mode **Android Native Bridge** (`isMock = false`, `mockController = null`) jika dan hanya jika sebelum `App` me-render:
- `window.AndroidBotBridge` terdefinisi, dan
- `typeof window.AndroidBotBridge.startBot === 'function'`, dan
- `typeof window.AndroidBotBridge.stopBot === 'function'`, dan
- `typeof window.AndroidBotBridge.getBotInfo === 'function'`.

> **PENTING:** Karena `createBotRuntimeBridge()` hanya memvalidasi 3 method tersebut sebelum melakukan cast `window.AndroidBotBridge as BotRuntimeBridge`, adapter JS yang disuntikkan oleh Kotlin WebView **wajib mengimplementasikan seluruh 16 method `BotRuntimeBridge`** di bawah ini.

---

## 2. Definisi Tipe Data (`src/core/autoReadStoryTypes.ts`)

```ts
export type BotLanguage = 'id' | 'en';

export type BotConnectionState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'QR_REQUIRED'
  | 'PAIRING_CODE_REQUIRED'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'LOGGED_OUT'
  | 'ERROR';

export type PostStoryMediaType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO';
export type BotLogSeverity = 'INFO' | 'WARN' | 'ERROR';
export type BotLogCategory =
  | 'CONNECTION' | 'STORY' | 'CALL' | 'GROUP'
  | 'VIEW_ONCE' | 'COMMAND' | 'POST_STORY' | 'CONTACTS' | 'SYSTEM';

export interface AutoReadStoryConfig {
  autoReadStatus: boolean;
  autoLikeStatus: boolean;
  downloadMediaStatus: boolean;
  sensorNomor: boolean;
  antiTelpon: boolean;
  autoKickStory: boolean;
  viewOnce: boolean;
  language: BotLanguage;
  emojis: string[];
  blackList: string[];
  whiteList: string[];
}

export interface BotLogEntry {
  id: string;
  timestampMs: number;
  severity: BotLogSeverity;
  category: BotLogCategory;
  message: string;
}

export interface SyncedContact {
  jid: string;
  phoneNumber: string;
  name: string;
  notify?: string;
  lastSyncedAtMs: number;
}

export interface CapturedStatusMedia {
  id: string;
  senderJid: string;
  senderName: string;
  kind: 'IMAGE' | 'VIDEO' | 'AUDIO';
  source: 'STATUS_STORY' | 'VIEW_ONCE';
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  caption?: string;
  capturedAtMs: number;
  localRelativePath: string;
}

export interface PostStoryPayload {
  type: PostStoryMediaType;
  text: string;
  backgroundColor?: string;
  mediaFileName?: string;
  mediaMimeType?: string;
  mediaPreviewUrl?: string;
  targetNumbers: string[];
}

export interface PostStoryResult {
  accepted: boolean;
  isMock: boolean;
  commandPreview: string;
  message: string;
}

export interface BotActivityStats {
  storiesRead: number;
  storiesLiked: number;
  mediaDownloaded: number;
  viewOnceCaptured: number;
  callsRejected: number;
  groupKicks: number;
  storiesPosted: number;
}

export interface BotRuntimeInfo {
  isMock: boolean;
  runtimeLabel: string;
  sourceRepository: string;
  connectionState: BotConnectionState;
  connectedPhone: string | null;
  connectedName: string | null;
  connectedJid: string | null;
  sessionExists: boolean;
  sessionDirectory: string;
  lastQrData: string | null;
  lastPairingCode: string | null;
  lastUpdatedAtMs: number;
  lastError: string | null;
  stats: BotActivityStats;
}

export interface CommandExecutionResult {
  ok: boolean;
  command: string;
  output: string;
}
```

---

## 3. Spesifikasi Lengkap 16 Method `BotRuntimeBridge`

### A. Kontrak Inti (11 Method Wajib)

| Method | Parameter & Tipe | Return Value | Perilaku yang Diharapkan di Android Runtime |
|---|---|---|---|
| `startBot()` | — | `Promise<void>` | Memulai `BotForegroundService` + proses Javet Node.js menjalankan engine CUYARA Lite (`itsmecuya/CUYARA-Lite`). Memancarkan `CONNECTING`, lalu `QR_REQUIRED` (via `receiveQr`) jika belum ada sesi, atau `CONNECTED` jika auth valid. |
| `stopBot()` | — | `Promise<void>` | Menutup socket Baileys secara bersih (`ws.close()` / `end()`) dan menghentikan loop bot tanpa memanggil `logout()` dan **tanpa menghapus** direktori `auth_info`. Mengubah status ke `DISCONNECTED`. |
| `reconnectBot()` | — | `Promise<void>` | Memancarkan `RECONNECTING`, me-restart socket Baileys menggunakan sesi tersimpan di `filesDir` tanpa menghapus folder auth. |
| `requestPairingCode(phoneNumber)` | `phoneNumber: string` | `Promise<string>` | Menormalisasi nomor (format E.164 tanpa `+`, mis. `62812...`), memanggil `sock.requestPairingCode(digits)` di Baileys (saat socket siap pairing), memancarkan `PAIRING_CODE_REQUIRED`, dan me-resolve kode 8 karakter. Reject `Promise` dengan `Error(message)` jika nomor tidak valid atau socket gagal. |
| `receiveQr(listener)` | `listener: (qrData: string \| null) => void` | `() => void` (unsubscribe) | Mendaftarkan subscriber QR di JS shim. Ketika Node.js menerima `connection.update` (`qr`), Kotlin memanggil dispatcher JS yang meneruskan string QR mentah ke semua `listener`. Kirim `null` saat QR selesai/terhubung/berhenti. |
| `receiveConnectionStatus(listener)` | `listener: (status: BotConnectionState, info: BotRuntimeInfo) => void` | `() => void` (unsubscribe) | Mendaftarkan subscriber perubahan status real-time (`connectionState`, `connectedPhone`, `sessionExists`, `stats`, dll.). |
| `receiveBotLog(listener)` | `listener: (log: BotLogEntry) => void` | `() => void` (unsubscribe) | Mendaftarkan subscriber aliran log aktivitas/error. ANSI color (`colors` package) **harus di-strip** dan credential/private key **harus disensor** sebelum dikirim ke UI. |
| `updateBotConfig(patch)` | `patch: Partial<AutoReadStoryConfig>` | `Promise<AutoReadStoryConfig>` | Menggabungkan patch ke `config.json` di internal Android secara atomik dan menerapkan ulang flag runtime (`autoReadStatus`, `autoLikeStatus`, `downloadMediaStatus`, `sensorNomor`, `antiTelpon`, `autoKickStory`, `viewOnce`, `language`, `emojis`, `blackList`, `whiteList`) tanpa restart socket. |
| `getBotConfig()` | — | `Promise<AutoReadStoryConfig>` | Membaca konfigurasi aktif dari `config.json` internal Android (atau default jika belum ada). |
| `getContacts()` | — | `Promise<SyncedContact[]>` | Mengembalikan daftar kontak yang tersinkron dari store Baileys / cache lokal Android. |
| `getBotInfo()` | — | `Promise<BotRuntimeInfo>` | Mengembalikan snapshot `BotRuntimeInfo` terkini dengan `isMock: false`. **Dilarang** mengembalikan `CONNECTED` jika socket Baileys belum benar-benar berstatus `open`. |

### B. Kontrak Operasional Lanjutan (5 Method Wajib dari Engine `CUYARA Lite`)

| Method | Parameter & Tipe | Return Value | Perilaku yang Diharapkan di Android Runtime |
|---|---|---|---|
| `syncContacts()` | — | `Promise<SyncedContact[]>` | Memicu sinkronisasi ulang kontak dari Baileys `store.contacts` / event `contacts.upsert`, memperbarui cache lokal, dan mengembalikan daftar terbaru. |
| `deleteSession()` | — | `Promise<void>` | Dipanggil hanya setelah konfirmasi user di UI. Menghentikan socket (opsional `sock.logout()`), lalu menghapus direktori `auth_info` di internal storage Android. Memancarkan `LOGGED_OUT` dengan `sessionExists: false`. |
| `postStory(payload)` | `payload: PostStoryPayload` | `Promise<PostStoryResult>` | Mengirim status WhatsApp (`status@broadcast`) tipe `TEXT`, `IMAGE`, `VIDEO`, atau `AUDIO` menggunakan `statusJidList` berisi semua kontak tersinkron atau `payload.targetNumbers`. |
| `executeBotCommand(commandText)` | `commandText: string` | `Promise<CommandExecutionResult>` | Menjalankan handler perintah internal script (`#menu`, `#lang id`, `#lang en`, `#listkontak [query]`, `#poststory ...`) dan mengembalikan output teks ke konsol UI. |
| `getCapturedMedia()` | — | `Promise<CapturedStatusMedia[]>` | Mengembalikan metadata media yang diunduh dari `downloadMediaStatus` dan `viewOnce` di direktori unduhan lokal Android. **Jangan** mengembalikan file auth/credential. |

---

## 4. Tabel Pemetaan Method JavaScript Bridge → Kotlin Android

Android `WebView` tidak mendukung JS `Promise` secara langsung di `@JavascriptInterface`. Pola yang direkomendasikan adalah **RPC berbasis Request ID + Event Dispatcher** menggunakan `WebView.addJavascriptInterface(NativeBridgeHost(), "__NativeAndroidRpc")` dan balasan dari Kotlin ke JS melalui `WebMessagePort` (API 23+) atau `webView.evaluateJavascript(...)` pada `MainThread`.

| Method `window.AndroidBotBridge` (JS) | Pesan RPC ke Kotlin (`@JavascriptInterface`) | Implementasi di Kotlin (`BotBridgeController.kt`) | Komunikasi ke Node.js Runtime (Javet) |
|---|---|---|---|
| `startBot()` | `invokeAsync(reqId, "startBot", "{}")` | Memulai `BotForegroundService.start(context)`; memastikan izin/WakeLock siap; menjalankan loop bot | Memanggil fungsi JS `runtime.start()` di V8/Javet Isolate |
| `stopBot()` | `invokeAsync(reqId, "stopBot", "{}")` | Memanggil `runtime.stop()` (tetap menjaga `auth_info`); tidak menghapus folder auth | Memanggil `sock.end(undefined)` & menghentikan listener |
| `reconnectBot()` | `invokeAsync(reqId, "reconnectBot", "{}")` | Emit `RECONNECTING` ke UI, memicu siklus reconnect di service | Memanggil `runtime.reconnect()` dengan auth yang ada |
| `requestPairingCode(phone)` | `invokeAsync(reqId, "requestPairingCode", json)` | Validasi digit E.164, delegasi ke Node.js `sock.requestPairingCode(digits)`, resolve/reject ke `reqId` | `await sock.requestPairingCode(phone)` → callback hasil ke Kotlin |
| `receiveQr(cb)` | Registrasi lokal di JS Shim | Kotlin tidak menyimpan `cb` JS; saat Node emit QR, Kotlin panggil `window.__dispatchBotEvent("qr", qrString)` | `connection.update` (`qr`) → JNI/Javet callback → Kotlin |
| `receiveConnectionStatus(cb)` | Registrasi lokal di JS Shim | Kotlin memanggil `window.__dispatchBotEvent("status", botRuntimeInfoJson)` setiap transisi state / statistik | `connection.update` + `statsTracker` → Kotlin → WebView |
| `receiveBotLog(cb)` | Registrasi lokal di JS Shim | Kotlin strip ANSI escape codes & redaksi key sensitif, lalu panggil `window.__dispatchBotEvent("log", botLogEntryJson)` | `pino` / logger wrapper → Kotlin sanitizer → WebView |
| `updateBotConfig(patch)` | `invokeAsync(reqId, "updateBotConfig", patchJson)` | Merge JSON ke `filesDir/bot/config.json` (atomic temp-file + rename) dan reload config di Node | `runtime.applyConfig(mergedConfig)` |
| `getBotConfig()` | `invokeAsync(reqId, "getBotConfig", "{}")` | Membaca `filesDir/bot/config.json` (atau default) & mengembalikan JSON | Membaca state config sinkron di disk / runtime |
| `getContacts()` | `invokeAsync(reqId, "getContacts", "{}")` | Membaca daftar kontak tersimpan (`filesDir/bot/contacts.json` atau memori Node) | Mengembalikan array `SyncedContact` dari store Baileys |
| `syncContacts()` | `invokeAsync(reqId, "syncContacts", "{}")` | Memicu sinkronisasi store kontak di runtime Node, simpan ke `contacts.json` | Membaca `store.contacts` / fetch metadata kontak |
| `getBotInfo()` | `invokeAsync(reqId, "getBotInfo", "{}")` | Membaca state koneksi aktual + `sessionDirectory.exists()` + statistik; set `isMock = false` | Query status socket aktual dari Javet |
| `deleteSession()` | `invokeAsync(reqId, "deleteSession", "{}")` | Hentikan bot, hapus `filesDir/auth_info_baileys` secara rekursif, emit `LOGGED_OUT` (`sessionExists = false`) | Hentikan socket, kemudian `File.deleteRecursively()` di Kotlin |
| `postStory(payload)` | `invokeAsync(reqId, "postStory", payloadJson)` | Salin/decode file media dari URI/Base64 ke file temp di `cacheDir`, kirim path lokal ke Node | `sock.sendMessage('status@broadcast', content, { statusJidList })` |
| `executeBotCommand(cmd)` | `invokeAsync(reqId, "executeBotCommand", json)` | Teruskan string perintah ke dispatcher command handler script | Eksekusi handler `#menu`, `#lang`, `#listkontak`, `#poststory` |
| `getCapturedMedia()` | `invokeAsync(reqId, "getCapturedMedia", "{}")` | Scan indeks media di `filesDir/downloads/index.json` (status & view-once) | Menulis metadata tiap unduhan sukses ke index lokal |

---

## 5. Penanganan Media `PostStoryPayload` pada Bridge Nyata

Saat ini `src/components/PostStoryView.tsx` mengisi `payload.mediaPreviewUrl` menggunakan `URL.createObjectURL(file)` (`blob:...`). Di Android WebView:
- URL `blob:` tidak dapat diakses langsung oleh proses Node.js.
- **Solusi yang direkomendasikan tanpa mengubah UI (`PostStoryView.tsx`):**
  Pada JS Bridge Shim (`window.AndroidBotBridge.postStory(payload)`), jika `payload.mediaPreviewUrl` diawali `blob:`, JS Shim dapat melakukan `fetch(payload.mediaPreviewUrl).then(r => r.blob())`, membacanya dengan `FileReader.readAsDataURL(...)` (atau chunked base64 untuk file video besar melalui endpoint localhost loopback `127.0.0.1` khusus APK / `WebMessagePort`), menyimpannya ke `context.cacheDir` di Kotlin, lalu mengganti field internal ke path file lokal sebelum diteruskan ke Node.js/Baileys.
- Dengan pendekatan ini, **kontrak UI `PostStoryPayload` tetap utuh 100%** dan kode UI tidak perlu dirombak.

---

## 6. Protokol JS Shim (`android-bridge-shim.js`) yang Disuntikkan Sebelum React Dimuat

1. Kotlin WebView menyuntikkan `android-bridge-shim.js` pada `onPageStarted` (atau menyertakannya lewat `WebViewAssetLoader` sebelum `main.tsx` berjalan).
2. Shim mendefinisikan `window.AndroidBotBridge` dengan:
   - `Map<reqId, { resolve, reject }>` untuk mengubah panggilan asinkron Kotlin menjadi `Promise`.
   - `Set<listener>` masing-masing untuk `receiveQr`, `receiveConnectionStatus`, `receiveBotLog` dengan fungsi return `() => set.delete(listener)`.
   - Fungsi global `window.__resolveBotRpc(reqId, ok, dataOrError)` dan `window.__dispatchBotEvent(eventType, jsonPayload)` yang dipanggil oleh Kotlin di Main Thread.
3. Timeout keamanan per RPC (mis. 15 detik untuk `getBotInfo`, 45 detik untuk `requestPairingCode` / `postStory`) agar UI tidak menggantung dengan `busy = true` bila runtime mengalami crash.

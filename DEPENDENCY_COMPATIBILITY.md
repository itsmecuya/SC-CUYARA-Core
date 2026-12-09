# DEPENDENCY_COMPATIBILITY.md — Pemisahan Dependency & Kompatibilitas CommonJS / ESM (ARM64)

Dokumen ini mengaudit dependency pada `/package.json` saat ini, memisahkan dependency per lapisan arsitektur, serta merinci risiko kompatibilitas **CommonJS vs ESM** untuk mesin `@ITSME.CUYA` (`https://github.com/itsmecuya/CUYARA-Lite`).

---

## 1. Pemisahan Tegas 5 Kelompok Dependency

### Kelompok 1: Frontend / UI Dependencies (`/package.json` — Browser / WebView)

> **Aturan Keras:** `@whiskeysockets/baileys` dan paket server Node.js **dilarang** masuk ke dependency frontend agar bundle WebView tetap kecil dan tidak mencoba membuka koneksi socket dari browser.

**A. Paket yang benar-benar diimpor oleh UI `CUYARA Lite` (`src/App.tsx` + 9 views aktif):**

| Paket | Versi di `package.json` | Fungsi di UI |
|---|---|---|
| `react` & `react-dom` | `^19.0.1` | Rendering komponen UI React |
| `lucide-react` | `^0.546.0` | Ikon vektor antarmuka |
| `motion` | `^12.23.24` | Transisi tab & `SplashGate` (mematuhi `prefers-reduced-motion`) |
| `tailwindcss` & `@tailwindcss/vite` | `^4.3.3` | Styling Tailwind CSS v4 |
| `@vitejs/plugin-react` | `^6.1.1` | Build plugin React untuk Vite |
| `vite` | `^8.3.0` | Bundler statis (`dist/`) untuk aset WebView Android |
| `typescript` | `^7.0.2` | Pemeriksaan tipe (`tsc --noEmit`) |

**B. Paket sisa template awal di `/package.json` (tidak diimpor oleh UI `CUYARA Lite` aktif):**
- `express`, `@types/express`, `dotenv`, `tsx`, `esbuild`, `@google/genai`, `react-markdown`, `rehype-raw`, `rehype-sanitize`, `remark-gfm`, `autoprefixer`.
- Paket-paket ini masih berada di `package.json` dari template repository asal (dan sebagian dipakai oleh file legacy yang tidak dimuat `src/App.tsx`). Saat memproduksi bundle akhir WebView (`npm run build`), tree-shaking Vite tidak menyertakannya ke bundle `dist/`, namun di tahap pembersihan workspace paket-paket tersebut dapat dipangkas setelah memverifikasi file legacy tidak lagi diperlukan.

---

### Kelompok 2: Android Native Dependencies (`app/build.gradle.kts`)

| Artifact / Komponen Android | Peran | Catatan Teknis |
|---|---|---|
| `androidx.core:core-ktx` | `ForegroundServiceCompat`, notification channel | Wajib untuk menjaga service bot tetap aktif |
| `androidx.webkit:webkit` | `WebViewAssetLoader`, `WebMessagePortCompat` | Memuat `/dist` secara aman lewat HTTPS lokal internal dan bridge dua arah |
| `androidx.security:security-crypto` | `EncryptedFile` / Android Keystore | Opsional tambahan di atas `filesDir` internal untuk enkripsi `config.json` atau secret lokal |
| `org.jetbrains.kotlinx:kotlinx-coroutines-android` | Eksekusi asinkron RPC bridge tanpa memblokir Main Thread | Wajib agar UI WebView tidak ANR saat IO / QR / sync |
| `org.jetbrains.kotlinx:kotlinx-serialization-json` | Serialisasi DTO `BotRuntimeInfo`, `AutoReadStoryConfig`, `BotLogEntry` | Harus sinkron field-by-field dengan `src/core/autoReadStoryTypes.ts` |

*(Catatan: `com.google.zxing:core` bersifat opsional karena UI saat ini sudah merender QR secara lokal via SVG `DeterministicQrSvg` di `src/components/StatusPrimitives.tsx`. Catatan penting: pastikan `DeterministicQrSvg` diuji atau ditingkatkan menjadi generator matriks QR ISO/IEC 18004 standar jika nantinya QR di-scan kamera WhatsApp sungguhan!)*

---

### Kelompok 3: On-Device Node.js Runtime Dependencies

| Komponen Runtime | Target ABI | Peran | Catatan Kritis |
|---|---|---|---|
| **Javet (`com.caoccao.javet:javet-node-android`)** | **`arm64-v8a`** | Menjalankan engine V8 + Node.js langsung di proses Android | Jangan sertakan ABI yang tidak diuji jika ukuran APK dibatasi; prioritaskan `arm64-v8a` |
| **Node.js Built-in Modules** (`fs`, `path`, `crypto`, `events`, `stream`, `readline`, `url`, `module`) | Bundled di Javet Node | I/O `auth_info_baileys`, `config.json`, `readline` adapter, dan enkripsi Noise/Signal Baileys | Pastikan `process.cwd()` dan `HOME`/`TMPDIR` diarahkan ke `filesDir` / `cacheDir` Android yang *writable* |

---

### Kelompok 4: Bot WhatsApp Runtime Dependencies (`vendor/cuyara-lite-engine`)

Berdasarkan referensi upstream `@ITSME.CUYA` (`https://github.com/itsmecuya/CUYARA-Lite`):

| Paket | Peran di Source Asli | Risiko & Catatan di Android ARM64 |
|---|---|---|
| `@whiskeysockets/baileys` | Klien WhatsApp Web Multi-Device (pairing QR / pairing code, status read, react emoji, media download, anti-call, group participant update, send status) | **KRITIS:** Masalah kompatibilitas CommonJS vs ESM & versi protokol WA Web (lihat §2). Dilarang mengandalkan tag `latest` tanpa uji nyata. |
| `pino` | Logger internal Baileys | Di Android, stream output `pino` harus dialihkan ke JS adapter (bukan `stdout` mentah) → strip credential → kirim ke `receiveBotLog()`. |
| `moment-timezone` | Format timestamp status & log | Pure JS; pastikan bundle zona waktu tidak gagal baca di path aset Node Android. |
| `colors` | Pewarnaan string terminal ANSI (`chalk`/prototype `String`) | Menambahkan kode escape ANSI (mis. `\u001b[32m`). Di bridge Android, seluruh escape code ANSI **wajib di-strip** agar log UI bersih. |

---

### Kelompok 5: Optional Dependencies

| Paket | Kapan Dibutuhkan | Alternatif Native Android |
|---|---|---|
| `ffmpeg-kit` (ARM64) | Hanya jika `#poststory` video/audio membutuhkan transcoding/konversi PTT `.ogg` (opus) atau pembuatan thumbnail | Dapat diganti API Android `MediaMetadataRetriever` / `MediaCodec` lewat bridge Kotlin untuk menghindari pembengkakan ukuran APK |
| `jimp` / `sharp` | Manipulasi gambar di Node.js | **Hindari `sharp` (C++ native addon N-API)** karena sering gagal build/load di embedded Node Android ARM64; gunakan Android `BitmapFactory` via Kotlin jika perlu resize |

---

## 2. Analisis Risiko Kompatibilitas CommonJS vs ESM & Strategi Penguncian Versi

### Masalah Utama
1. Script engine `@ITSME.CUYA` (`itsmecuya/CUYARA-Lite`) ditulis menggunakan sintaks **CommonJS** (`const { ... } = require('@whiskeysockets/baileys')`).
2. Rilis `@whiskeysockets/baileys` modern beralih ke **ESM-only (`"type": "module"`)**, sehingga panggilan `require('@whiskeysockets/baileys')` pada Node.js versi lama atau tanpa dukungan *require(esm)* akan melempar error:
   `Error [ERR_REQUIRE_ESM]: require() of ES Module ... not supported`.
3. Selain masalah CJS/ESM, versi Baileys terlalu lama berisiko ditolak oleh server WhatsApp (*405 Connection Failure / outdated WA Web version*), sedangkan versi `latest` bisa membawa perubahan *breaking API* atau membutuhkan fitur Node/ESM tertentu yang belum tentu cocok di versi Node tertanam Javet.

### Strategi Mitigasi & Penguncian Versi (Version Pinning)

1. **Larangan Tag `latest` / `^` di Runtime Bot:**
   `assets/bot-runtime/package.json` wajib menggunakan versi **exact pin** (tanpa `^`, `~`, atau `latest`) plus `package-lock.json` yang dihasilkan setelah lolos uji langsung di perangkat Android ARM64.
2. **Dua Opsi Pola Adapter Tanpa Mengubah Source Asli:**
   - **Opsi A (Node.js dengan dukungan `require(esm)` / versi Baileys CJS-compatible):** Jika versi Javet Node mendukung Node >= 20.19 / 22 (`--experimental-require-module` atau built-in `require(esm)`), `require('@whiskeysockets/baileys')` dapat berjalan jika tidak memakai top-level await. Tetap wajib diuji per versi Baileys.
   - **Opsi B (ESM Pre-loader Bridge `bridge-adapter.mjs` — Paling Aman):**
     Buat wrapper `bridge-adapter.mjs` di luar folder vendor engine yang melakukan `await import('@whiskeysockets/baileys')` terlebih dahulu, lalu menyuntikkan modul Baileys ter-load ke global/Module cache (`Module._load` hook) sebelum memuat entrypoint CJS asli. Dengan cara ini, **source repository upstream tetap 100% utuh** tanpa perlu mengubah `require()` menjadi `import`.
3. **Pengujian Native Dependencies Sub-tree Baileys:**
   Audit seluruh sub-dependency `@whiskeysockets/baileys` (`ws`, `libsignal`, `protobufjs`, `node-cache`, `link-preview-js`, dll.) untuk memastikan **tidak ada native C++ `.node` binary** yang tidak tersedia untuk `android-arm64`.
4. **Input Interaktif Terminal (`readline`) pada Source Asli:**
   Jika source asli menggunakan `readline` di CLI untuk menanyakan nomor pairing code saat startup, `bridge-adapter.mjs` harus mencegat input `stdin`/`readline` atau memanggil method socket `makeWASocket` / `requestPairingCode` secara terprogram yang dipicu dari `BotRuntimeBridge.requestPairingCode(phoneNumber)`.

---

## 3. Verifikasi QR Renderer Nyata (Temuan Audit UI → Production Pairing)

Pada audit `src/components/StatusPrimitives.tsx` (baris 197–244), komponen `DeterministicQrSvg` saat ini menggambar matriks **dekoratif/deterministik untuk preview UI**, **bukan encoder QR Code ISO/IEC 18004 standar** yang dapat dipindai oleh kamera aplikasi WhatsApp sungguhan.
- **Tindakan pada Tahap Integrasi Nyata:** Saat beralih dari `MockAutoReadStoryBridge` ke Baileys nyata, ganti implementasi internal `DeterministicQrSvg` (atau sediakan encoder QR standar seperti modul `qrcode` ringan di frontend / ZXing SVG dari Android) sambil **tetap mempertahankan signature props `{ payload: string; label: string }`** agar komponen `PairingSessionView.tsx` tidak mengalami perubahan kontrak.

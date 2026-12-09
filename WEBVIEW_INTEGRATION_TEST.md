# WEBVIEW_INTEGRATION_TEST.md — Skenario Uji Integrasi WebView & WebViewAssetLoader

Dokumen ini memverifikasi bahwa UI **CUYARA Lite** termuat sempurna di dalam `android.webkit.WebView` melalui `WebViewAssetLoader` tanpa celah keamanan `file://` dan tanpa menyimpan sesi WhatsApp di browser storage.

---

## 1. Konfigurasi Aktual yang Diuji

- `BotWebViewClient.kt`:
  - `APP_ENTRY_URL = "https://appassets.androidplatform.net/assets/web/index.html"`
  - `WebViewAssetLoader.AssetsPathHandler(context)` pada prefix `/assets/`
- `MainActivity.kt`:
  - `settings.javaScriptEnabled = true`
  - `settings.domStorageEnabled = false`
  - `settings.allowFileAccess = false`
  - `settings.allowContentAccess = false`
  - `settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW`
  - `WebChromeClient.onShowFileChooser` terdaftar lewat `ActivityResultContracts.StartActivityForResult`
- `vite.config.ts` & `android/app/src/main/assets/web/index.html`:
  - `base: './'` sehingga tag script/stylesheet memakai `./assets/index-*.js` dan `./assets/index-*.css`

---

## 2. Daftar Kasus Uji WebView (Wajib Diuji di Perangkat ARM64 Fisik)

| ID | Skenario Uji | Langkah Uji | Hasil yang Diharapkan | Status Saat Ini |
|---|---|---|---|---|
| **WV-01** | Pemuatan Entry HTML & Bundle CSS/JS | Jalankan `com.cuyara.lite/.MainActivity` dan pantau `chrome://inspect` / Logcat | Tidak ada HTTP 404 pada `./assets/index-*.js` maupun `./assets/index-*.css`; UI dark obsidian + aksen `#E92E9A` tampil penuh | Belum diuji di perangkat fisik (siap uji) |
| **WV-02** | SplashGate & Mount React | Amati layar pembuka saat app pertama dibuka | `SplashGate` tampil bertuliskan **CUYARA Lite**, lalu masuk ke Dashboard dalam ~1.5 detik (atau langsung saat tombol `Lewati Intro` ditekan) | Belum diuji di perangkat fisik |
| **WV-03** | Status `domStorageEnabled = false` | Periksa Logcat JS Console saat `App.tsx` menjalankan `localStorage.removeItem(...)` di blok `try/catch` | Tidak terjadi uncaught `SecurityError` atau layar putih; React tetap mount normal | Belum diuji di perangkat fisik |
| **WV-04** | Navigasi 8 Halaman & Responsivitas Layar | Buka seluruh menu (`Dashboard`, `Pairing & Sesi`, `Fitur & Perintah`, `Blacklist & Whitelist`, `Post Story`, `Kontak & Media`, `Log & Bridge`, `Dependencies & Docs`) pada portrait & landscape | Drawer mobile membuka/menutup mulus; tidak ada teks terpotong atau overflow horizontal | Belum diuji di perangkat fisik |
| **WV-05** | File Chooser `<input type="file">` di `Post Story` | Buka halaman `Post Story` → pilih `Foto` / `Video` / `Audio` → tekan area pilih file | `WebChromeClient.onShowFileChooser` membuka pemilih dokumen sistem Android dan mengembalikan URI yang valid | Belum diuji di perangkat fisik |
| **WV-06** | Kondisi Offline (Tanpa Internet) | Matikan Wi-Fi & data seluler, lalu buka ulang aplikasi | UI tetap termuat dari aset lokal `WebViewAssetLoader` (font fallback ke system sans/mono tanpa error fatal) | Belum diuji di perangkat fisik |
| **WV-07** | Keamanan Origin & Mixed Content | Inspeksi URL WebView di Chrome DevTools | Origin tampil sebagai `https://appassets.androidplatform.net`; tidak ada request `file://` atau HTTP cleartext | Belum diuji di perangkat fisik |

<div align="center">

![CUYARA Core Banner](assets/cuyara-core-hero.svg)

# CUYARA Core

**Platform Otomasi WhatsApp On-Device &amp; Pusat Bisnis All-in-One untuk Android**

[![Package ID](https://img.shields.io/badge/Android%20Package-com.cuyara.core-10B981?style=flat-square&logo=android&logoColor=white)](https://github.com/itsmecuya/CUYARA-Core)
[![Architecture](https://img.shields.io/badge/ABI-arm64--v8a%20%7C%2016KB%20ELF-06B6D4?style=flat-square)](https://github.com/itsmecuya/CUYARA-Core)
[![Android](https://img.shields.io/badge/Android-8.0%2B%20(API%2026%E2%86%9236)-131D2E?style=flat-square)](https://github.com/itsmecuya/CUYARA-Core/releases)
[![Developer](https://img.shields.io/badge/Developer-SURYA%20ALFARIZKY%20(%40ITSME.CUYA)-10B981?style=flat-square)](https://trakteer.com/itsme.cuya)

</div>

---

## Ringkasan Produk

**CUYARA Core** (`com.cuyara.core`) menjalankan runtime WhatsApp Web (`@whiskeysockets/baileys`), engine otomasi, konsol kontrol WebView **Obsidian Emerald Core**, serta **All-in-One Business Center** langsung di perangkat Android Anda (`arm64-v8a`) tanpa bergantung pada VPS eksternal wajib.

> **Pemisahan Ketat dengan CUYARA Lite (`com.cuyara.lite`):**  
> **CUYARA Core** dan **CUYARA Lite** adalah dua aplikasi yang **sepenuhnya terpisah** — memiliki Package ID, sertifikat tanda tangan digital, penyimpanan lokal, database bisnis, serta sesi WhatsApp sendiri. Core tidak membaca atau menyalin sesi Lite. Anda melakukan pairing WhatsApp baru langsung melalui QR Code atau Pairing Code 8-digit.

---

## Arsitektur Sistem

<div align="center">

![Arsitektur CUYARA Core](assets/cuyara-core-architecture.svg)

</div>

---

## Status Fitur Jujur (Transparansi Rilis)

Kami membedakan secara jelas status modul pada versi saat ini:

| Status | Cakupan Modul &amp; Bukti Aktual |
| :--- | :--- |
| **Tersedia &amp; Terverifikasi (Server &amp; UI)** | Engine runtime Express/WS, Baileys QR &amp; Pairing Code, Multi-Bot isolation, Group Automation Suite (34 fitur), Visual Automation (`IF`/`ELSE-IF`/`ELSE`), Forwarding Multi-Tujuan, Plugin Sandbox + Timeout, LAN Dashboard Scoped Auth + Rate Limiting, Config Migration AES-256-GCM, **All-in-One Business Center** (Multi-Toko, POS Kasir + Offline Sync Queue, Katalog HPP, Pembayaran Split/Refund tanpa double-restock, WhatsApp Commerce `#katalog`/`#keranjang`/`#checkout`, CRM, Reseller, Laba Rugi, AI Assistant), Crash-Safe WAL + Backup/Restore JSON, Server-Authoritative RBAC (fail-closed 403), serta ESC/POS Thermal Generator + A4 Invoice HTML + TCP 9100 Socket Dispatch. |
| **Terimplementasi (Siap Uji Hardware / CI)** | Pipeline CI `.github/workflows/ci-build.yml` untuk Debug &amp; Release APK (`arm64-v8a`, 16 KB aligned, v2/v3 signing), serta Android Native Bridge (`AndroidBotBridgeHost.kt`) untuk pemindaian &amp; pencetakan **Bluetooth Classic SPP** (`00001101-0000-1000-8000-00805F9B34FB`) dan TCP LAN printer. Kompilasi APK &amp; uji printer fisik Bluetooth/LAN dilakukan via runner GitHub Actions + perangkat Android nyata. |
| **Direncanakan (Roadmap Lanjutan)** | Kompilasi &amp; uji perangkat fisik Redmi Note 8 Pro &amp; Android 15/16+, dukungan cetak gambar raster logo bitmap ESC/POS tambahan, serta sinkronisasi multi-kasir lintas perangkat terhubung WAN. |

---

## Fitur Utama

### 1. WhatsApp Automation &amp; Intelligence
- **Pairing Aman &amp; Sesi Persisten:** QR Code dan Pairing Code 8 digit terpisah dari CUYARA Lite dengan penulisan kredensial atomik, cadangan `.bak` otomatis, serta **pemulihan koneksi otomatis** saat internet putus-nyambung tanpa harus menekan Start Bot atau pairing ulang.
- **Auto Read Story, Auto Like Emoji, View Once Saver, Anti-Delete &amp; Anti-Edit.**
- **Smart Group Protection (34 Fitur):** Anti-link, anti-toxic, welcome/goodbye, polling, auto-kick group story tag, warning log.
- **Visual Automation Studio:** Kondisional `IF` -> `ELSE-IF` -> `ELSE`, scheduler, antrean persisten, dan AI Workflow Draft (wajib tinjau sebelum aktif).
- **LAN Remote Control:** Pairing challenge 6 karakter, token berscope (`READ_ONLY`, `OPERATOR`, `ADMIN_LAN`), rate limiting `429`, dan audit log.

### 2. All-in-One Business Center
- **POS Kasir &amp; Antrean Offline:** Scan SKU/barcode, grosir otomatis, diskon manual/promo, split payment, shift kasir, dan antrean transaksi POS offline dengan deteksi konflik stok.
- **Multi-Toko, Katalog &amp; HPP:** Manajemen stok lintas cabang, mutasi antar toko, supplier/pembelian, ekspor/impor CSV, serta proteksi stok negatif.
- **WhatsApp Commerce:** Pelanggan cukup kirim `#katalog`, `#produk`, `#keranjang`, `#checkout`, dan `#cekorder` di chat WhatsApp; Owner dapat memantau `#bisnis`, `#omzet`, dan `#laporanstok`.
- **Keuangan &amp; Keamanan:** Laporan Laba Rugi (Omzet, HPP/COGS, Laba Kotor, Biaya Operasional, Laba Bersih), RBAC 7 peran divalidasi server (`403` jika eskalasi ditolak), serta Write-Ahead Log (WAL) + Export/Import Backup JSON (`MERGE`/`REPLACE`).

### 3. Printer Thermal ESC/POS &amp; Invoice A4
- **Printer Bluetooth Classic SPP (Android APK):** Pindai perangkat terpasang dari Pengaturan Bluetooth Android, uji koneksi, test print, dan cetak struk langsung lewat RFCOMM SPP.
- **Printer LAN / WiFi ESC/POS (TCP Port 9100):** Cetak langsung dari jaringan lokal dengan proteksi anti-SSRF.
- **Format Kertas &amp; Preview:** `58mm` (32 kolom), `80mm` (48 kolom), ukuran custom (20–64 kolom), kode QR Order ESC/POS, auto-cut, kick laci kasir, pratinjau langsung, serta **Invoice PDF / A4** &amp; cetak ulang bertanda `[REPRINT]`.

---

## Panduan Instalasi &amp; Keamanan

1. Unduh APK resmi **`CUYARA.Core.vX.Y.Z.<build>.apk`** hanya dari halaman [Releases](https://github.com/itsmecuya/CUYARA-Core/releases).
2. Verifikasi checksum file menggunakan `.apk.sha256` yang tersedia di rilis yang sama.
3. Aktifkan izin *Pasang aplikasi tidak dikenal* hanya untuk proses pembaruan resmi.
4. Untuk **Printer Thermal Bluetooth**: pasangkan printer terlebih dahulu di **Pengaturan Bluetooth Android**, lalu berikan izin **Perangkat Terdekat (Nearby Devices)** saat CUYARA Core memintanya.

---

## Dukungan Pengembangan

Dukung pengembangan berkelanjutan CUYARA Core oleh **SURYA ALFARIZKY (`@ITSME.CUYA`)**:

- Trakteer: https://trakteer.com/itsme.cuya
- Saweria: https://saweria.co/halocuya

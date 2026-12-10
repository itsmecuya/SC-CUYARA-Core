# Changelog — CUYARA Core (Rilis Resmi)

Catatan pembaruan resmi **CUYARA Core** (`com.cuyara.core`) untuk pengguna.

---

## [v1.0.0] — Rilis Awal CUYARA Core

### Pengalaman Pengguna & Tampilan
- Menghadirkan antarmuka **Obsidian Emerald Core** yang responsif dengan pilihan **Mode Pemula** (panduan bertahap) dan **Mode Teknis** (ringkasan sistem lebih detail).
- Pemisahan penuh dari **CUYARA Lite**: dapat dipasang berdampingan dengan penyimpanan dan sesi WhatsApp sendiri.

### Otomasi WhatsApp & Produktivitas
- Penautan akun WhatsApp melalui **QR Code** maupun **Pairing Code 8-digit**.
- Dukungan **Multi-Bot**, **Auto-Read & Auto-Like Story**, **Unduh Media & View-Once**, **Anti-Delete**, **Anti-Edit**, **Blacklist & Whitelist**, dan **Post Story**.
- **Visual Automation Studio** (`IF` / `ELSE-IF` / `ELSE`), balasan kata kunci otomatis, mode **AFK**, jam operasional toko, **Message Scheduler**, **Reminder & To-Do**, **Personal Vault**, dan **34 Fitur Smart Grup**.
- Ekspor dan impor aturan konfigurasi terenkripsi via menu **Migrasi** (tanpa menyalin sesi akun WhatsApp).
- Dukungan opsional **AI Gemini** menggunakan API Key pribadi pengguna.

### All-in-One Business Center & Printer
- **POS Kasir** dengan shift kasir, scan barcode/SKU, harga grosir otomatis, diskon/promo, pembayaran campuran (Tunai, QRIS, Transfer, E-Wallet, Split, Kredit), serta **Mode Antrean Offline**.
- **Produk, HPP & Multi-Toko:** Manajemen banyak cabang toko, transfer stok antar toko, impor/ekspor katalog CSV, dan catatan pembelian supplier.
- **WhatsApp Commerce:** Pelanggan dapat menelusuri katalog dan membuat pesanan langsung lewat chat WhatsApp (`#katalog`, `#keranjang`, `#checkout`, `#cekorder`), disertai ringkasan cepat untuk Owner (`#bisnis`, `#omzet`, `#laporanstok`).
- **Keuangan, CRM & Kontrol Peran:** Laporan Laba Rugi (Omzet, HPP, Laba Kotor, Biaya Operasional, Laba Bersih) + ekspor CSV, CRM pelanggan, reseller, kontrol 7 peran staf, serta Backup & Restore data usaha format JSON.
- **Printer Thermal & Invoice A4:** Dukungan format struk `58mm`, `80mm`, dan custom, QR Order di struk, `[REPRINT]`, serta Invoice PDF A4. *(Uji kompatibilitas fisik lintas merek printer thermal Bluetooth/LAN Android terus berjalan.)*

### Ketahanan Sesi, Pemulihan Otomatis & Stabilitas Dashboard
- Pemulihan koneksi otomatis ketika internet terputus lalu menyala kembali (`OFF → ON`) tanpa perlu pairing ulang.
- Auto-resume setelah HP restart ketika bot sedang aktif berjalan, serta tetap berhenti aman setelah **Stop Bot** (sesi akun tetap disimpan).
- Dashboard tetap bersih dan stabil saat bot dalam kondisi dihentikan (**Stop Bot**), baik sesaat setelah berhenti maupun setelah aplikasi/perangkat dimulai ulang, dan langsung aktif kembali saat **Start Bot** ditekan.


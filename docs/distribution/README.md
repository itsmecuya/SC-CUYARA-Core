<div align="center">

![CUYARA Core Hero Banner](assets/banners/cuyara-core-hero.svg)

<br />

<img src="assets/brand/cuyara-core-logo.svg" alt="CUYARA Core Logo" width="360" />

<br /><br />

[![Package ID](https://img.shields.io/badge/Android%20Package-com.cuyara.core-10B981?style=for-the-badge&logo=android&logoColor=white)](https://github.com/itsmecuya/CUYARA-Core/releases/latest)
[![Platform](https://img.shields.io/badge/Android-8.0%2B%20%7C%20arm64--v8a-06B6D4?style=for-the-badge)](https://github.com/itsmecuya/CUYARA-Core)
[![Theme](https://img.shields.io/badge/Design-Obsidian%20Emerald%20Core-131D2E?style=for-the-badge&labelColor=070B12)](https://github.com/itsmecuya/CUYARA-Core)
[![License](https://img.shields.io/badge/License-CCPL%20v1.0%20Proprietary-EF4444?style=for-the-badge)](LICENSE)
[![Developer](https://img.shields.io/badge/Developer-%40ITSME.CUYA-10B981?style=for-the-badge)](https://itsmecuya.vercel.app/)

<br />

[Tentang Aplikasi](#-apa-itu-cuyara-core) ·
[Fitur Utama](#-fitur-yang-tersedia) ·
[Persyaratan](#-persyaratan-perangkat--android) ·
[Cara Instalasi](#-cara-instalasi) ·
[Panduan Pairing](#-cara-pairing-whatsapp) ·
[Business Center](#-panduan-business-center-pos--inventori) ·
[Printer Thermal](#-panduan-printer-thermal--invoice-a4) ·
[Troubleshooting](#-troubleshooting) ·
[Download](#-download--update-aplikasi) ·
[Lisensi Proprietary](#-lisensi--hak-cipta) ·
[Dukung Developer](#-dukungan-pengembang)

</div>

> **⚠️ Pemberitahuan Lisensi Proprietary (Bukan Open-Source):**  
> **CUYARA Core** adalah perangkat lunak **proprietary / hak milik eksklusif** milik **SURYA ALFARIZKY (`@ITSME.CUYA`)** di bawah **CUYARA Core Proprietary License (`CCPL v1.0`)**. Repositori publik ini disediakan untuk transparansi, dokumentasi pengguna, dan distribusi rilis APK resmi — **bukan lisensi bebas/open-source**. Dilarang menyalin, memodifikasi, merekayasa balik, memperdagangkan ulang, atau mendistribusikan ulang kode sumber maupun APK tanpa izin tertulis pemegang hak cipta. Detail lengkap tersedia pada [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE).

---

## 📋 Daftar Isi

<details open>
<summary><strong>Klik untuk buka/tutup navigasi panduan lengkap</strong></summary>

1. [Apa Itu CUYARA Core?](#-apa-itu-cuyara-core)
2. [Tujuan & Manfaat Aplikasi](#-tujuan--manfaat-aplikasi)
3. [Siapa yang Cocok Menggunakan?](#-siapa-yang-cocok-menggunakan)
4. [Status Fitur Jujur (Verified vs Testing vs Planned)](#-status-fitur-jujur)
5. [Fitur yang Tersedia](#-fitur-yang-tersedia)
6. [Galeri Tampilan Aplikasi (Screenshot Nyata)](#-galeri-tampilan-aplikasi)
7. [Kelebihan & Kekurangan](#-kelebihan--kekurangan)
8. [Persyaratan Perangkat & Android](#-persyaratan-perangkat--android)
9. [Cara Instalasi](#-cara-instalasi)
10. [Cara Pairing WhatsApp (QR & Pairing Code)](#-cara-pairing-whatsapp)
11. [Cara Menjalankan & Menghentikan Bot](#-cara-menjalankan--menghentikan-bot)
12. [Panduan Dashboard](#-panduan-dashboard)
13. [Panduan Konfigurasi & Pengaturan](#-panduan-konfigurasi--pengaturan)
14. [Panduan Fitur Automation](#-panduan-fitur-automation)
15. [Panduan Business Center, POS & Inventori](#-panduan-business-center-pos--inventori)
16. [Panduan Printer Thermal & Invoice A4](#-panduan-printer-thermal--invoice-a4)
17. [Panduan Koneksi & Pemulihan Otomatis](#-panduan-koneksi--pemulihan-otomatis)
18. [Pengelolaan Sesi & Keamanan Akun](#-pengelolaan-sesi--keamanan-akun)
19. [Privasi & Pengelolaan Data](#-privasi--pengelolaan-data)
20. [Troubleshooting](#-troubleshooting)
21. [FAQ (Pertanyaan Umum)](#-faq)
22. [Ringkasan Changelog](#-ringkasan-changelog)
23. [Download & Update Aplikasi](#-download--update-aplikasi)
24. [Informasi Pengembang & Dukungan](#-dukungan-pengembang)
25. [Lisensi & Hak Cipta (CCPL v1.0 Proprietary)](#-lisensi--hak-cipta)

</details>

---

## 🚀 Apa Itu CUYARA Core?

**CUYARA Core** (`com.cuyara.core`) adalah aplikasi Android mandiri yang menggabungkan **Bot Otomasi WhatsApp**, **Studio Alur Kerja Visual**, **Pusat Bisnis Terpadu (POS Kasir, Stok, Toko WhatsApp, Laporan Laba Rugi)**, dan **Cetak Struk Printer Thermal** langsung dari smartphone Anda — tanpa perlu menginstal Termux dan tanpa wajib menyewa server VPS bulanan.

<div align="center">

![Cara Kerja CUYARA Core](assets/banners/cuyara-core-architecture.svg)

</div>

> **Pemisahan Penuh dengan CUYARA Lite (`com.cuyara.lite`):**  
> **CUYARA Core** adalah aplikasi yang **terpisah sepenuhnya** dari CUYARA Lite. Keduanya memiliki identitas aplikasi, penyimpanan data, dan sesi WhatsApp sendiri sehingga bisa dipasang bersamaan tanpa saling menimpa. Anda cukup menautkan akun WhatsApp baru melalui QR Code atau Pairing Code di dalam CUYARA Core.

---

## 🎯 Tujuan & Manfaat Aplikasi

- **Satu Aplikasi untuk Otomasi & Usaha:** Kelola pesan otomatis, moderasi grup, catatan pribadi, hingga kasir toko dalam satu konsol **Obsidian Emerald Core** yang bersih dan ramah pemula.
- **Hemat Biaya Operasional:** Mesin bot berjalan langsung di HP Android Anda sendiri tanpa biaya sewa server cloud bulanan.
- **Data Tetap di Tangan Anda:** Riwayat pesanan, daftar produk, data pelanggan, hingga sesi akun disimpan lokal di perangkat Anda.
- **Siap untuk Pemula Maupun Pengguna Lanjut:** Dilengkapi tombol **Mode Pemula** yang sederhana dan **Mode Teknis / Inspector** bagi pengguna yang ingin melihat detail lebih dalam.

---

## 👥 Siapa yang Cocok Menggunakan?

| Profil Pengguna | Kegunaan Utama di CUYARA Core |
| :--- | :--- |
| **Pemilik Toko / UMKM / Online Shop** | Membuka kasir POS, mencatat modal & HPP, menerima pesanan otomatis via chat WhatsApp (`#katalog` / `#checkout`), memantau omzet & laba rugi, serta mencetak struk belanja. |
| **Admin Grup & Komunitas WhatsApp** | Menjalankan 34 fitur moderasi pintar (anti-link, anti-toxic, sambutan anggota baru, peringatan otomatis, anti-tag story grup). |
| **Pengguna Produktivitas Pribadi** | Auto-Read & Auto-Like Story, simpan media status & foto sekali lihat (*View Once*), arsip pesan yang dihapus/diedit pengirim, pengingat `#ingat`, dan jadwal pesan `#jadwal`. |
| **Tim Usaha Multi-Cabang** | Mengelola lebih dari satu toko/cabang, memisahkan hak akses staf (Kasir, Gudang, Admin, Owner), dan menggunakan antrean kasir saat internet toko sedang lambat. |

---

## 📊 Status Fitur Jujur

Sebagai komitmen keterbukaan kepada pengguna, berikut status aktual setiap bagian aplikasi pada versi saat ini:

| Status | Modul & Penjelasan Jujur |
| :--- | :--- |
| ✅ **TERSEDIA & TERVERIFIKASI** *(Antarmuka, Mesin Lokal & Pemulihan Sesi)* | Antarmuka Obsidian Emerald Core (Mode Pemula & Teknis), Pairing QR & Pairing Code 8-digit, pemulihan koneksi otomatis saat internet putus-nyambung maupun setelah HP restart (`Start` tetap lanjut / `Stop` tetap berhenti tanpa pairing ulang), Auto-Read/Auto-Like Story, Download Media & View Once, Anti-Delete & Anti-Edit, Blacklist/Whitelist, Post Story, Personal Vault, Scheduler & Reminder, Visual Automation Studio (`IF`/`ELSE-IF`/`ELSE`), 34 Fitur Grup, Plugin Store lokal, **Business Center** (Multi-Toko, Kasir POS + Antrean Offline, Katalog HPP + Impor CSV, Order & Refund tanpa stok ganda, Toko Chat WhatsApp, CRM, Reseller, Laporan Laba Rugi, Kontrol Peran Staf, Backup/Restore JSON), Generator Struk 58mm/80mm/Custom & Invoice PDF A4, serta Integrasi AI Gemini (opsional dengan API Key Anda sendiri). |
| 🧪 **TERIMPLEMENTASI — SEDANG UJI PERANGKAT** | Pencetakan fisik langsung ke berbagai merek printer **Bluetooth** dan **WiFi/LAN** dari perangkat Android (mesin struk ESC/POS, TCP port `9100`, dan jembatan Bluetooth SPP sudah terimplementasi dan teruji otomatis, sedangkan kompatibilitas luas printer hardware nyata masih berstatus `TESTING`). |
| 🗓️ **DIRENCANAKAN** *(Roadmap Berikutnya)* | Uji kompatibilitas cetak printer thermal lintas merek, dukungan cetak logo gambar raster tambahan pada struk thermal, serta sinkronisasi multi-kasir jarak jauh antar cabang. |

---

## ✨ Fitur yang Tersedia

<div align="center">

![Fitur WhatsApp Automation](assets/features/feature-showcase-whatsapp.svg)

</div>

<table>
  <tr>
    <td width="64" align="center"><img src="assets/icons/icon-whatsapp.svg" width="44" alt="WhatsApp" /></td>
    <td>
      <strong>Otomasi Status, Media &amp; Perlindungan Chat</strong><br />
      Auto-Read Story, Auto-Like dengan emoji pilihan, unduh media status &amp; foto/video sekali lihat (<em>View Once</em>), tangkap pesan yang dihapus (<em>Anti-Delete</em>) atau diubah (<em>Anti-Edit</em>), tolak panggilan tak diinginkan, serta publikasi story langsung dari aplikasi.
    </td>
  </tr>
  <tr>
    <td width="64" align="center"><img src="assets/icons/icon-automation.svg" width="44" alt="Automation" /></td>
    <td>
      <strong>Visual Automation Studio, Smart Grup &amp; Personal Tools</strong><br />
      Susun aturan otomatis <code>IF</code> / <code>ELSE-IF</code> / <code>ELSE</code>, aktifkan balas kata kunci, mode AFK (<code>#afk</code>), jam operasional toko, jadwalkan pengiriman pesan berulang (<code>#jadwal</code>), pengingat (<code>#ingat</code> / <code>#todo</code>), catatan lokal (<code>#vault</code>), serta 34 fitur moderasi grup WhatsApp.
    </td>
  </tr>
</table>

<div align="center">

![Fitur Business Center](assets/features/feature-showcase-business.svg)

</div>

<table>
  <tr>
    <td width="64" align="center"><img src="assets/icons/icon-business.svg" width="44" alt="Business" /></td>
    <td>
      <strong>All-in-One Business Center &amp; WhatsApp Commerce</strong><br />
      Kelola banyak cabang toko, kasir POS lengkap dengan diskon &amp; pembayaran campuran (Tunai/QRIS/Transfer/E-Wallet/Kredit), antrean kasir saat offline, modal/HPP, impor katalog massal CSV, pencatatan supplier, pelanggan memesan langsung lewat chat WhatsApp, laporan Laba Rugi, serta ekspor/impor backup data JSON.
    </td>
  </tr>
</table>

<div align="center">

![Fitur Printer Thermal](assets/features/feature-showcase-printer.svg)

</div>

<table>
  <tr>
    <td width="64" align="center"><img src="assets/icons/icon-printer.svg" width="44" alt="Printer" /></td>
    <td>
      <strong>Printer Thermal 58/80mm &amp; Invoice A4 PDF</strong><br />
      Cetak struk belanja dengan pratinjau langsung, kode QR pesanan, kertas <code>58mm</code>, <code>80mm</code>, atau ukuran custom, dukungan potong kertas otomatis, pembuka laci kasir, tanda cetak ulang <code>[REPRINT]</code>, serta ekspor Invoice ukuran A4 siap simpan atau cetak ke PDF.
    </td>
  </tr>
  <tr>
    <td width="64" align="center"><img src="assets/icons/icon-security.svg" width="44" alt="Security" /></td>
    <td>
      <strong>Keamanan Akses, Migrasi Terenkripsi &amp; AI Opsional</strong><br />
      Pembagian 7 peran staf toko (Owner hingga Auditor), kontrol jarak jauh dalam satu WiFi lokal dengan kode pairing sementara, cadangan pengaturan terenkripsi untuk pindah perangkat tanpa menyalin sesi WhatsApp, dan bantuan AI Gemini opsional menggunakan kunci pribadi Anda.
    </td>
  </tr>
</table>

---

## 🖼️ Galeri Tampilan Aplikasi

> Seluruh tangkapan layar di bawah diambil langsung dari tampilan nyata aplikasi **CUYARA Core** dalam tema **Obsidian Emerald Core** tanpa akun pribadi maupun data sensitif pengguna.

<div align="center">

| Dashboard Utama (Desktop / Tablet) | Tampilan Mobile Responsif |
| :---: | :---: |
| ![Dashboard CUYARA Core](assets/screenshots/dashboard-overview.png) | <img src="assets/screenshots/mobile-dashboard.png" alt="Dashboard Mobile CUYARA Core" width="240" /> |

</div>

<details>
<summary><strong>📸 Buka Galeri Lengkap: Pairing, Fitur Bot, Automation Studio, Business Center, POS, Stok, Printer &amp; Setelan</strong></summary>

<br />

| Pairing QR &amp; Pairing Code | Fitur &amp; Perintah AI / Status |
| :---: | :---: |
| ![Pairing WhatsApp](assets/screenshots/pairing-session.png) | ![Fitur dan Perintah](assets/screenshots/bot-features.png) |

| Automation Studio Visual | Ringkasan Business Center |
| :---: | :---: |
| ![Automation Studio](assets/screenshots/automation-studio.png) | ![Business Center Dashboard](assets/screenshots/business-center.png) |

| Kasir POS &amp; Antrean Offline | Katalog Produk, HPP &amp; Impor CSV |
| :---: | :---: |
| ![POS Kasir](assets/screenshots/business-pos.png) | ![Produk dan Stok](assets/screenshots/business-inventory.png) |

| Printer Thermal &amp; Invoice A4 | Setelan Operasional &amp; Notifikasi |
| :---: | :---: |
| ![Printer dan Invoice](assets/screenshots/business-printer.png) | ![Setelan Sistem](assets/screenshots/system-settings.png) |

| Optimasi Latar Belakang (Izin Android) | &nbsp; |
| :---: | :---: |
| ![Optimasi Latar Belakang](assets/screenshots/background-optimization.png) | &nbsp; |

</details>

---

## ⚖️ Kelebihan & Kekurangan

| Kelebihan | Kekurangan &amp; Batasan Jujur |
| :--- | :--- |
| ✅ Berjalan langsung di HP Android tanpa Termux dan tanpa sewa VPS wajib. | ⚠️ Hanya mendukung perangkat Android 64-bit (`arm64-v8a`); HP Android 32-bit lama tidak kompatibel. |
| ✅ Menggabungkan Bot WhatsApp + POS Kasir + Stok + Laporan Laba Rugi dalam satu aplikasi. | ⚠️ Penghematan baterai bawaan merek HP (Xiaomi MIUI/HyperOS, OPPO ColorOS, Vivo Funtouch, Realme) harus dimatikan manual agar bot tidak ditutup sistem saat layar mati. |
| ✅ Semua sesi, kontak, produk, dan catatan keuangan tersimpan lokal di perangkat Anda. | ⚠️ Cetak struk langsung ke printer Bluetooth ESC/POS &amp; jaringan LAN bergantung pada dukungan hardware printer di lokasi pengguna (preview invoice tetap tersedia). |
| ✅ Terpisah sepenuhnya dari CUYARA Lite sehingga aman dipasang berdampingan. | ⚠️ Bot bekerja menggunakan fitur resmi *Perangkat Tertaut* WhatsApp; penggunaan berlebihan seperti spam pesan berisiko melanggar ketentuan WhatsApp. |

---

## 📱 Persyaratan Perangkat & Android

| Komponen | Persyaratan Minimum | Rekomendasi Nyaman |
| :--- | :--- | :--- |
| **Sistem Operasi** | Android 8.0 Oreo (API 26) | Android 11 – Android 16 |
| **Arsitektur CPU** | `arm64-v8a` (64-bit) | `arm64-v8a` dengan 8-core modern |
| **RAM** | 3 GB | 4 GB ke atas (terutama jika aktifkan Business Center &amp; Media) |
| **Ruang Kosong** | 350 MB | 1 GB+ (untuk cache media status &amp; backup data toko) |
| **Koneksi** | WiFi / Data Seluler stabil | WiFi / 4G / 5G stabil |
| **Izin Penting** | Notifikasi, Nonaktifkan Optimasi Baterai | + Autostart OEM (Xiaomi/OPPO/Vivo) &amp; *Perangkat Terdekat* (jika memakai printer Bluetooth) |

---

## 📥 Cara Instalasi

<div align="center">

![Alur Mulai Cepat 4 Langkah](assets/banners/cuyara-core-quickstart.svg)

</div>

1. **Unduh APK Resmi:** Buka halaman [Releases CUYARA Core](https://github.com/itsmecuya/CUYARA-Core/releases/latest) dan unduh berkas `CUYARA.Core.vX.Y.Z.<build>.apk`.
2. **Periksa Keaslian Berkas (Disarankan):** Bandingkan nilai SHA-256 berkas APK Anda dengan berkas `.apk.sha256` yang tersedia pada halaman rilis yang sama.
3. **Izinkan Pemasangan Aplikasi:** Jika Android meminta konfirmasi sumber aplikasi, aktifkan izin *Pasang aplikasi tidak dikenal* untuk browser/file manager Anda.
4. **Buka Aplikasi &amp; Lengkapi Izin Latar Belakang:** Saat pertama kali membuka **CUYARA Core**, ikuti dialog **Optimasi Latar Belakang** untuk mengaktifkan:
   - **Mulai Otomatis (Autostart)** *(jika HP Anda Xiaomi/HyperOS, OPPO, Realme, atau Vivo)*,
   - **Izin Notifikasi** *(wajib agar layanan bot tetap terlihat oleh sistem Android dan tidak dimatikan diam-diam)*,
   - **Baterai Tidak Dibatasi (*No Restrictions*)** *(mencegah mode tidur Android memutus koneksi bot)*.
5. **Tutup Dialog Sambutan:** Tekan **Lanjutkan ke Control Center** untuk masuk ke Dashboard.

---

## 🔗 Cara Pairing WhatsApp

Buka menu **Pairing &amp; Sesi** pada bilah navigasi kiri (atau tekan tombol **Buka Pairing Sekarang** di Dashboard). Anda dapat memilih salah satu dari dua metode resmi berikut:

### Metode 1 — Tautkan Menggunakan QR Code
1. Pilih tab **Login dengan QR**.
2. Tekan tombol **Minta QR** dan tunggu beberapa detik hingga kode QR muncul di layar.
3. Di HP utama yang berisi aplikasi WhatsApp Anda, buka **WhatsApp → Setelan / Titik Tiga → Perangkat Tertaut → Tautkan Perangkat**.
4. Arahkan kamera ke kode QR tersebut.
5. Jika kode QR kedaluwarsa sebelum sempat dipindai, cukup tekan **Refresh QR**.

> **Tips untuk 1 HP yang Sama:** Jika Anda memasang CUYARA Core di HP yang sama dengan aplikasi WhatsApp utama Anda, gunakan **Metode 2 (Pairing Code)** karena kamera tidak bisa memindai layar HP sendiri.

### Metode 2 — Tautkan Menggunakan Pairing Code (8 Digit)
1. Pilih tab **Login dengan Pairing Code**.
2. Masukkan nomor WhatsApp Anda dengan kode negara tanpa tanda `+` atau spasi (contoh Indonesia: `6281234567890`).
3. Tekan tombol **Minta Pairing Code** untuk mendapatkan kode kombinasi huruf &amp; angka 8 digit.
4. Buka **WhatsApp → Perangkat Tertaut → Tautkan Perangkat → Tautkan dengan nomor telepon sebagai gantinya**.
5. Masukkan kode 8 digit tersebut. Setelah berhasil, status di atas layar berubah menjadi **Terhubung**.

---

## ▶️ Cara Menjalankan & Menghentikan Bot

Di bagian atas layar selalu tersedia 3 tombol kendali utama:

| Tombol | Fungsi &amp; Kapan Digunakan |
| :--- | :--- |
| **Start Bot** | Menghubungkan ulang sesi WhatsApp yang sudah ditautkan sebelumnya atau memulai proses pairing jika belum ada sesi. Aman ditekan kapan saja — tidak akan menghapus sesi Anda. |
| **Stop Bot** | Menghentikan aktivitas bot untuk sementara secara sadar. **Sesi login WhatsApp Anda tetap disimpan**, sehingga nanti cukup tekan **Start Bot** lagi tanpa harus scan QR ulang. |
| **Reconnect** | Menyegarkan ulang sambungan ketika terasa lambat atau macet tanpa menghapus data pairing. |

> **Perhatian:** Jika ingin **melepas akun WhatsApp** dan berpindah ke nomor lain, gunakan tombol **Delete Session** di halaman **Pairing &amp; Sesi** (jangan tertukar dengan tombol *Stop Bot*).

---

## 🖥️ Panduan Dashboard

Halaman **Dashboard** menampilkan semua kondisi penting bot dalam satu pandangan:

- **Pemilih Mode Pemula / Teknis:** Gunakan **Pemula** untuk tampilan ringkas yang mudah diikuti langkah demi langkah, atau aktifkan **Teknis** &amp; tombol **Inspector** bila ingin melihat metrik antrean dan status sistem lebih detail.
- **Kartu Status Runtime &amp; Koneksi:** Menampilkan bot aktif, nomor WhatsApp yang terhubung, apakah sesi sudah tersimpan, jumlah pesan masuk/keluar, serta status izin latar belakang.
- **Ringkasan Aktivitas Otomasi:** Penghitung cepat untuk story yang sudah dibaca, di-like, media/view-once yang tersimpan, panggilan ditolak, hingga pesan terhapus yang berhasil dicatat.
- **Ringkasan Fitur Aktif &amp; Log Terbaru:** Menampilkan fitur apa saja yang sedang ON/OFF dan catatan aktivitas terbaru secara langsung.

---

## ⚙️ Panduan Konfigurasi & Pengaturan

| Menu | Penjelasan Sederhana |
| :--- | :--- |
| **Fitur &amp; Perintah** | Tempat menyalakan/mematikan **Auto Read Story**, **Auto Like Story**, **Simpan Media &amp; View Once**, **Anti-Delete**, **Anti-Edit**, **Anti-Telpon**, pengaturan privasi centang biru, hingga **Smart Auto-Reply AI Gemini**. |
| **Blacklist &amp; Whitelist** | Atur daftar nomor yang diabaikan bot (*Blacklist*) atau nomor khusus yang diprioritaskan (*Whitelist*). |
| **Setelan (Ikon Gerigi / Bawah Sidebar)** | Ubah bahasa antarmuka (**ID / EN**), pilih mode hemat daya/baterai, atur mode akses perintah (**SELF** hanya untuk Anda sendiri atau **PUBLIC** untuk semua orang), tentukan awalan perintah (`#menu` / opsional), serta atur nomor tujuan laporan notifikasi status bot. |
| **Migrasi** | Ekspor atau impor konfigurasi aturan bot dalam format terenkripsi agar mudah dicadangkan atau dipindah ke perangkat lain (**tidak** ikut menyalin sesi login WhatsApp demi keamanan). |
| **Multi-Bot WhatsApp** | Tambah dan kelola lebih dari satu profil akun WhatsApp secara terpisah dalam satu aplikasi. |

---

## 🤖 Panduan Fitur Automation

CUYARA Core menyediakan beberapa cara mengotomatiskan pekerjaan harian Anda:

1. **Balas Kata Kunci, AFK &amp; Jam Toko (`Automation Studio`):**
   - Buat balasan otomatis saat kata tertentu muncul di chat (misalnya `harga`, `alamat`, `ongkir`).
   - Aktifkan mode **AFK** saat sedang sibuk atau jam operasional toko agar pelanggan mendapat jawaban otomatis di luar jam buka.
2. **Alur Visual `IF` → `ELSE-IF` → `ELSE`:**
   - Susun aturan bersyarat tanpa menulis kode, lengkap dengan batas pengulangan agar tidak terjadi balasan berantai (*anti-loop*), riwayat eksekusi, serta fitur ekspor/impor alur kerja JSON.
3. **Alat Produktivitas Pribadi (`Personal Tools`):**
   - **Message Scheduler (`#jadwal`):** Kirim pesan atau pengingat terjadwal sekali jalan, harian, maupun mingguan.
   - **Reminder &amp; To-Do (`#ingat` / `#todo`):** Catat daftar tugas langsung dari chat WhatsApp tanpa API key tambahan.
   - **Personal Vault (`#save` / `#vault`):** Simpan catatan penting secara lokal.
4. **34 Fitur Smart Grup, Forwarding &amp; Plugin Manager:**
   - Kelola grup dengan anti-link, filter kata kasar, sambutan otomatis, polling, auto-kick penanda story grup, penerusan pesan terstruktur (`#forward` / `#tujuan`) dengan isolasi multi-bot, pembuatan QR &amp; PDF (termasuk unggah media opsional ke host gambar), serta pasang/kelola plugin berbasis izin di menu **Plugin Manager &amp; Store**.
5. **AI Assistant (Opsional):**
   - Anda dapat memasukkan API Key Gemini milik pribadi di pengaturan apabila ingin menggunakan Smart Auto-Reply AI atau draf alur otomasi otomatis. Seluruh draf dari AI wajib Anda tinjau sebelum diaktifkan.

---

## 🏪 Panduan Business Center, POS & Inventori

Masuk ke menu **Business Center** pada sidebar untuk mengaktifkan sistem manajemen toko lengkap:

### 1. Produk, Harga Modal (HPP) &amp; Stok (`Produk &amp; Stok`)
- Tambahkan produk beserta SKU, barcode, harga modal/HPP, harga eceran, harga grosir + jumlah minimal grosir, dan batas peringatan stok menipis.
- Tersedia **Impor &amp; Ekspor CSV massal** untuk ratusan produk sekaligus, riwayat keluar-masuk stok, transfer stok antar cabang, dan catatan pembelian ke supplier.

### 2. Kasir POS &amp; Antrean Offline (`POS Kasir`)
- Buka **Shift Kasir** dengan saldo kas awal agar rekonsiliasi laci kas rapi.
- Cari produk atau pindai SKU/barcode, pilih harga eceran/grosir otomatis, masukkan kode promo atau diskon manual, dan pilih metode bayar (**Tunai**, **QRIS**, **Transfer Bank**, **E-Wallet**, **Split Payment**, atau **Piutang/Kredit**).
- Jika koneksi terganggu, aktifkan **Mode Antrean Offline** agar transaksi tetap tercatat sementara dan disinkronkan saat koneksi kembali normal (dilengkapi deteksi konflik stok).

### 3. Order WhatsApp Otomatis (`WhatsApp Commerce`)
Saat fitur WhatsApp Commerce diaktifkan di tab **Multi-Toko, WA &amp; RBAC**, pelanggan dapat berinteraksi langsung melalui chat WhatsApp menggunakan perintah praktis:
- `#katalog` / `#produk` / `#kategori` — melihat daftar produk &amp; harga terbaru
- `#keranjang` — menambah atau memeriksa keranjang belanja
- `#checkout` — membuat pesanan otomatis &amp; memotong stok secara aman
- `#cekorder` / `#pesanan` — mengecek status pengiriman/pembayaran pesanan
- Perintah Owner/Admin: `#bisnis`, `#omzet`, `#laporanstok`

### 4. Keuangan, CRM, Peran Staf &amp; Backup
- **Order &amp; Transaksi:** Lacak status pesanan hingga selesai, catat pelunasan, atau lakukan pembatalan/refund secara aman.
- **CRM, Promo &amp; Reseller:** Kelompokkan pelanggan, buat kupon/promo diskon, dan atur harga khusus tingkat reseller.
- **Keuangan &amp; Laba Rugi (`Keuangan &amp; AI`):** Lihat ringkasan Omzet, HPP, Laba Kotor, Biaya Operasional, dan Laba Bersih harian, mingguan, bulanan, atau rentang tanggal khusus + ekspor CSV.
- **Peran Staf &amp; Backup (`Multi-Toko, WA &amp; RBAC`):** Kelola multi-cabang toko, pilih peran akses aktif (`OWNER`, `ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY`, `MARKETING`, `AUDITOR`), serta lakukan **Backup &amp; Restore JSON** (`MERGE` atau `REPLACE`) kapan saja.

---

## 🖨️ Panduan Printer Thermal & Invoice A4

Masuk ke **Business Center → Printer &amp; Invoice** untuk mengatur pencetakan struk belanja maupun tagihan A4:

1. **Printer Bluetooth (Untuk Aplikasi Android APK):**
   - Pasangkan terlebih dahulu printer thermal Bluetooth Anda melalui **Pengaturan Bluetooth HP Android** hingga berstatus *Paired/Terpasang*.
   - Berikan izin **Perangkat Terdekat (*Nearby Devices*)** ketika CUYARA Core memintanya.
   - Di menu **Printer &amp; Invoice**, tambahkan profil printer tipe **Bluetooth**, pilih perangkat dari daftar, lalu pilih lebar kertas (**58mm / 32 kolom**, **80mm / 48 kolom**, atau **Custom**).
   - Tekan tombol **Tes Koneksi** dan **Test Print** untuk memeriksa hasil cetak.
2. **Printer LAN / WiFi Jaringan Lokal:**
   - Masukkan alamat IP lokal printer di jaringan WiFi yang sama (port standar `9100`), lalu simpan dan lakukan **Test Print**.
3. **Opsi Struk &amp; Invoice A4 PDF:**
   - Atur header/footer struk toko, aktifkan **Cetak QR Order**, potong kertas otomatis (*auto-cut*), dan pembuka laci kasir (*cash drawer*).
   - Anda juga dapat menekan tombol **Invoice A4 / PDF** pada riwayat pesanan untuk mencetak atau menyimpan faktur berukuran A4. Cetak ulang struk otomatis menambahkan penanda `[REPRINT]` agar audit transaksi tetap rapi.

> **Catatan Kejujuran Hardware:** Mesin generator struk ESC/POS, pratinjau struk, Invoice A4, dan jembatan cetak jaringan sudah terimplementasi dan diuji pada lingkungan server/simulasi, sedangkan **kompatibilitas cetak fisik di berbagai merek printer thermal Bluetooth &amp; LAN Android nyata sedang dalam tahap pengujian perangkat (`TESTING`)**.

---

## 🔄 Panduan Koneksi & Pemulihan Otomatis

Agar koneksi bot di smartphone Anda stabil sepanjang hari, pahami perilaku kondisi berikut:

- **Terhubung (`CONNECTED`):** Bot aktif dan siap memproses perintah, otomasi, maupun pesan toko.
- **Menunggu Jaringan (`NETWORK_OFFLINE` / `WAITING_NETWORK`):** Terjadi ketika data seluler atau WiFi HP mati. **Jangan hapus sesi** — aplikasi dirancang untuk mempertahankan kredensial sesi Anda saat jaringan terputus sementara.
- **Memulihkan Sesi (`SESSION_RESTORING`):** Muncul sesaat ketika aplikasi dibuka ulang atau mencoba melanjutkan sesi sebelumnya.
- **Putus / Perlu Tindak Lanjut (`DISCONNECTED` / `LOGGED_OUT`):** Jika Anda melepas perangkat tertaut langsung dari aplikasi WhatsApp utama, sesi dianggap keluar dan Anda perlu melakukan pairing ulang.

> **Status Pengujian:** Penyimpanan sesi persisten, pemulihan otomatis saat internet `OFF → ON`, pemulihan otomatis setelah HP restart (ketika bot berjalan), kepatuhan status `Stop Bot` (termasuk Dashboard tetap stabil tanpa peringatan error palsu), serta kontrol `Start Bot` / `Reconnect` tanpa pairing ulang telah terverifikasi pada pengujian perangkat dan rangkaian uji otomatis Node/Web. Uji fisik khusus printer thermal Bluetooth/LAN lintas merek tetap berlangsung sebelum perluasan kompatibilitas hardware.

---

## 🔐 Pengelolaan Sesi & Keamanan Akun

- **Jaga Kerahasiaan QR &amp; Pairing Code:** Kode QR dan Pairing Code 8-digit adalah kunci masuk ke akun WhatsApp Anda. Jangan pernah mengirim tangkapan layarnya ke orang lain atau grup publik.
- **Gunakan Mode `SELF` Saat Uji Coba:** Secara default bot menggunakan mode `SELF` agar hanya nomor Anda sendiri yang dapat memicu perintah sensitif. Aktifkan mode `PUBLIC` hanya jika memang diperlukan untuk pelanggan atau anggota grup.
- **Periksa Perangkat Tertaut Secara Berkala:** Anda selalu memegang kendali penuh dari aplikasi WhatsApp resmi di menu *Perangkat Tertaut*.
- **Pisahkan Nomor Bisnis Jika Perlu:** Untuk toko atau grup komunitas besar dengan volume chat sangat tinggi, sangat disarankan memakai nomor khusus operasional agar lebih tertata dan aman dari batas pengiriman wajar WhatsApp.

---

## 🛡️ Privasi & Pengelolaan Data

- **Penyimpanan Lokal di Perangkat Anda:** Sesi WhatsApp, isi percakapan, daftar kontak terdeteksi, media status yang diunduh, katalog barang, transaksi kasir, laporan laba rugi, dan API Key opsional disimpan di penyimpanan internal perangkat Anda — **tidak diunggah ke server/database cloud developer**.
- **Notifikasi Teknis Aktivasi, Pemulihan & Rekoneksi ke Pengembang:** Sebagai bagian dari pemantauan awal perkembangan **CUYARA Core**, saat bot pertama aktif atau pulih setelah gangguan koneksi, aplikasi mengirim notifikasi teknis terdeduplikasi (`recoveryEventKey`) ke kontak WhatsApp pengembang (**`628172300004`**). Notifikasi ini **hanya memuat metadata teknis minimum** (`Status Bot`, `Installation ID` acak non-perangkat-keras, label nomor bot — mengikuti pengaturan sensor nomor bila diaktifkan, `Versi Build`, waktu aktif WIB, jenis event, dan durasi offline saat rekoneksi). **Data berikut tidak pernah dikirim:** isi chat WhatsApp, kontak pengguna, database Business Center/POS, API Key, PIN Owner/kata sandi, file sesi `creds.json`, kode QR/pairing, maupun koordinat GPS.
- **Izin Lokasi Android (Opt-In Opsional — Status Aktual):** Manifest Android mempertahankan izin opt-in `ACCESS_FINE_LOCATION` dan `ACCESS_COARSE_LOCATION` (**tanpa** izin lokasi latar belakang `ACCESS_BACKGROUND_LOCATION`). Izin ini **tidak pernah diminta otomatis saat aplikasi dibuka** (hanya jika pengguna menekan tombol di *Pusat Izin Aplikasi Android*), aplikasi tidak melakukan pelacakan latar belakang, dan saat ini **belum ada pembacaan koordinat GPS yang terhubung** di dalam kode aplikasi.
- **Tanpa Pelacak Iklan:** Tidak ada SDK pelacakan analitik iklan pihak ketiga di dalam CUYARA Core.
- **Penggunaan AI & CDN Gambar Bersifat Opsional:** Fitur AI Gemini hanya aktif jika Anda memasukkan API Key pribadi, dan fitur unggah QR ke host gambar hanya berjalan saat Anda memilih menggunakannya.
- **Cadangan Mandiri:** Anda dapat mencadangkan aturan konfigurasi lewat **Migrasi** dan mencadangkan seluruh data toko lewat fitur **Backup &amp; Restore JSON** di Business Center kapan saja. Kebijakan teknis keamanan selengkapnya tersedia pada [`SECURITY.md`](SECURITY.md).

---

## 🛠️ Troubleshooting

<details>
<summary><strong>1. Kode QR tidak muncul atau langsung kedaluwarsa</strong></summary>

- Pastikan koneksi internet HP stabil (tidak dalam mode hemat data ekstrem atau VPN yang memblokir).
- Tekan tombol **Refresh QR** untuk meminta kode baru, atau gunakan **Metode Pairing Code 8-digit**.
- Jika tetap gagal, tekan **Stop Bot** lalu tekan **Start Bot** kembali.

</details>

<details>
<summary><strong>2. Bot sering mati sendiri saat layar HP dimatikan atau dibersihkan dari Recent Apps</strong></summary>

- Buka ikon **Izin Latar** di bagian atas layar, lalu pastikan ke-3 syarat wajib berstatus hijau: **Autostart OEM aktif**, **Notifikasi aktif**, dan **Penghemat Baterai = Tidak Dibatasi**.
- Pada HP Xiaomi/HyperOS/OPPO/Vivo/Realme, kunci (*pin/lock*) aplikasi CUYARA Core pada layar *Recent Apps* jika diperlukan.

</details>

<details>
<summary><strong>3. Bot terhubung, tetapi tidak merespons chat dari orang lain</strong></summary>

- Periksa pengaturan **Mode Akses Perintah** di **Setelan**: jika masih `SELF`, bot memang sengaja hanya merespons nomor pemilik saja.
- Pastikan pengirim tidak masuk dalam daftar **Blacklist** atau pengecualian di menu fitur.

</details>

<details>
<summary><strong>4. Printer Bluetooth tidak muncul saat dicari di Business Center</strong></summary>

- Pastikan Bluetooth HP menyala dan printer **sudah di-pair lewat Pengaturan Bluetooth Android** sebelum membuka menu Printer di CUYARA Core.
- Pastikan izin **Perangkat Terdekat (*Nearby Devices*)** untuk CUYARA Core sudah diizinkan di setelan aplikasi Android.

</details>

<details>
<summary><strong>5. Muncul keterangan "Sesi keluar / perlu pairing ulang" setelah lama tidak aktif</strong></summary>

- WhatsApp secara berkala memutuskan perangkat tertaut yang tidak aktif terlalu lama atau bila Anda menekan *Keluar* dari daftar Perangkat Tertaut di WhatsApp HP utama.
- Lakukan pairing ulang di menu **Pairing &amp; Sesi**, sedangkan seluruh pengaturan fitur, data toko, produk, dan riwayat order Anda **tidak hilang**.

</details>

---

## ❓ FAQ

**1. Apakah CUYARA Core membutuhkan Termux, PC, atau sewa VPS?**  
Tidak. Aplikasi Android CUYARA Core sudah menyertakan seluruh mesin runtime di dalam APK sehingga berjalan langsung di HP Android Anda.

**2. Apakah saya boleh menginstal CUYARA Core bersamaan dengan CUYARA Lite?**  
Boleh. Keduanya memiliki Package ID, database, dan folder sesi WhatsApp yang benar-benar terpisah sehingga tidak saling bertabrakan.

**3. Apakah aplikasi ini gratis/open-source, dan apakah wajib memakai API Key AI Gemini?**  
CUYARA Core didistribusikan sebagai **perangkat lunak proprietary (`CCPL v1.0`)** untuk penggunaan pribadi/internal sesuai syarat [`LICENSE`](LICENSE) — **bukan open-source** untuk dimodifikasi atau didistribusikan ulang tanpa izin. Tidak ada biaya langganan server untuk penggunaan resmi dari rilis ini, dan fitur AI Gemini bersifat **opsional** (seluruh fitur bot, scheduler, grup, POS kasir, inventori, dan printer tetap berjalan tanpa API Key AI).

**4. Bagaimana cara memindahkan data jika ganti HP?**  
Gunakan menu **Migrasi** untuk mengekspor file pengaturan terenkripsi, dan gunakan **Backup JSON** di **Business Center → Multi-Toko, WA &amp; RBAC** untuk mencadangkan data produk/toko. Setelah pindah HP, cukup tautkan ulang akun WhatsApp Anda lewat QR atau Pairing Code.

**5. Mengapa ukuran file APK cukup besar dibandingkan aplikasi catatan biasa?**  
Karena aplikasi membundel mesin runtime bot, pemroses media/stiker, antarmuka kontrol, dan mesin toko langsung di dalam perangkat agar tidak bergantung pada internet untuk mengunduh runtime tambahan.

---

## 📝 Ringkasan Changelog

### `v1.0.0` (Rilis Awal CUYARA Core)
- **Pemisahan Identitas &amp; Paket Resmi (`com.cuyara.core`):** Terpisah total dari CUYARA Lite.
- **Antarmuka Obsidian Emerald Core:** Konsol kendali lengkap dengan Mode Pemula, Mode Teknis, dan tema responsif desktop/mobile.
- **Otomasi WhatsApp &amp; Visual Studio:** Pairing QR &amp; Pairing Code 8-digit, Multi-Bot, Status/Media/View-Once Saver, Anti-Delete/Edit, 34 Fitur Grup, Scheduler, Vault, Forwarding, Plugin Store, serta Migrasi Terenkripsi.
- **All-in-One Business Center:** POS Kasir + Antrean Offline, Multi-Toko, Katalog &amp; HPP + Impor CSV, WhatsApp Commerce, Laporan Laba Rugi, CRM &amp; Reseller, Kontrol 7 Peran Staf, Backup/Restore JSON.
- **Dukungan Printer Thermal &amp; Ketahanan Sesi:** Generator struk `58mm`/`80mm`/Custom + Invoice A4 PDF (uji hardware printer lintas merek sedang berlangsung) serta penyimpanan sesi permanen, pemulihan koneksi otomatis saat internet kembali atau pasca-HP restart, kontrol `Start`/`Stop` akurat, dan Dashboard stabil tanpa error palsu saat bot dihentikan.

Lihat catatan perubahan selengkapnya di [CHANGELOG.md](CHANGELOG.md).

---

## 📦 Download & Update Aplikasi

<div align="center">

| Saluran Resmi | Tautan |
| :--- | :--- |
| **Halaman Rilis &amp; APK Resmi** | [**github.com/itsmecuya/CUYARA-Core/releases/latest**](https://github.com/itsmecuya/CUYARA-Core/releases/latest) |
| **Developer Hub Resmi** | [**itsmecuya.vercel.app**](https://itsmecuya.vercel.app/) |
| **Cek Update dari Dalam Aplikasi** | Tekan tombol **Cek Update** pada bilah atas Dashboard atau buka menu **GitHub &amp; Update** |
| **Verifikasi Keamanan Berkas** | Unduh APK bersama berkas `.apk.sha256` hanya dari repositori resmi `itsmecuya/CUYARA-Core` |

</div>

> **Info Ketersediaan Rilis:** Setiap pembaruan versi stabil yang lolos pipeline rilis akan diterbitkan langsung pada tab **Releases** di repositori ini. Jika rilis perdana belum tampil di halaman Releases, berarti paket APK final masih dalam tahap penyelesaian dan pengujian sebelum dipublikasikan secara resmi.

---

## 👨🏻‍💻 Dukungan Pengembang

**CUYARA Core** dikembangkan oleh **SURYA ALFARIZKY (`@ITSME.CUYA`)**.  
Kunjungi [**Developer Hub (@ITSME.CUYA)**](https://itsmecuya.vercel.app/) untuk daftar rilis dan informasi proyek resmi. Apabila aplikasi ini membantu operasional, komunitas, maupun usaha Anda sehari-hari, Anda dapat mendukung pengembangan dan pemeliharaan berkelanjutan melalui platform resmi berikut:

<div align="center">

[![Developer Hub](https://img.shields.io/badge/Developer%20Hub-itsmecuya.vercel.app-131D2E?style=for-the-badge&labelColor=070B12)](https://itsmecuya.vercel.app/)
[![Dukung via Trakteer](https://img.shields.io/badge/Dukung%20via-Trakteer-10B981?style=for-the-badge&logo=ko-fi&logoColor=white)](https://trakteer.com/itsme.cuya)
[![Dukung via Saweria](https://img.shields.io/badge/Dukung%20via-Saweria-06B6D4?style=for-the-badge)](https://saweria.co/halocuya)

- **Developer Hub:** https://itsmecuya.vercel.app/
- **Trakteer:** https://trakteer.com/itsme.cuya
- **Saweria:** https://saweria.co/halocuya

</div>

---

## 📜 Lisensi & Hak Cipta

`Copyright © 2026 SURYA ALFARIZKY (@ITSME.CUYA). All rights reserved.`

**CUYARA Core** didistribusikan di bawah **CUYARA Core Proprietary License (`CCPL v1.0`)**:
- Repositori ini bersifat **terbuka untuk dibaca (*source-available*) dan distribusi rilis resmi**, **bukan perangkat lunak open-source**.
- Dilarang menyalin, memodifikasi, membuat karya turunan, membongkar/dekompilasi, menyewakan, memperdagangkan ulang, mengemas ulang (*repackaging*), atau mendistribusikan ulang tanpa izin tertulis dari pemegang hak cipta.
- Seluruh persyaratan lengkap tercantum pada [`LICENSE`](LICENSE), rincian komponen pihak ketiga pada [`NOTICE`](NOTICE), serta kebijakan pelaporan kerentanan keamanan pada [`SECURITY.md`](SECURITY.md).

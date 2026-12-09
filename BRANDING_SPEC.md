# BRANDING_SPEC.md — Spesifikasi Identitas & Rebranding CUYARA Lite

**Tanggal Pembaruan:** 2026-12-04  
**Identitas Resmi Produk:**
- **Application Name:** `CUYARA Lite`
- **Android Application ID:** `com.cuyara.lite`
- **Kotlin Namespace:** `com.cuyara.lite`
- **Project Internal Name:** `CUYARA KW`
- **Upstream Reference:** `@ITSME.CUYA` / `https://github.com/itsmecuya/CUYARA-Lite`

---

## 1. Aturan Penggunaan Nama & Pemisahan Produk

1. **Nama Produk Aktif:** Seluruh elemen tampilan pengguna (*title*, *splash screen*, *sidebar*, *mobile drawer*, *dashboard header*, `metadata.json`, dan *session directory*) menggunakan **CUYARA Lite**.
2. **Larangan Penamaan:**
   - **Dilarang** menggunakan `CUYARA UTAMA` atau `CUYARA-MD` di antarmuka produk aktif.
   - **Dilarang** menggunakan `AutoReadStoryWA` sebagai nama produk.
   - Referensi teknis upstream yang resmi digunakan di UI dan dokumentasi adalah `@ITSME.CUYA` / `itsmecuya/CUYARA-Lite`.
3. **Konsistensi Visual:** Rebranding dilakukan **tanpa mengubah** layout, palet warna (`#09090B`, `#141217`, `#1C1720`, `#302833`, `#E92E9A`, `#F44BAA`, `#35C98A`, `#F0B44D`, `#F06476`), tipografi (`Manrope`, `Plus Jakarta Sans`, `JetBrains Mono`), navigasi 9 tab (termasuk `About Me`), maupun perilaku fitur dan kontrak `BotRuntimeBridge`.

---

## 2. Daftar Titik Rebranding di Source Code Aktual

| File | Elemen yang Diperbarui | Nilai Resmi `CUYARA Lite` |
|---|---|---|
| `metadata.json` | `name`, `description` | `CUYARA Lite` (`com.cuyara.lite`, `@ITSME.CUYA / itsmecuya/CUYARA-Lite`) |
| `index.html` | `<title>`, `<meta name="description">`, `og:title`, `og:description` | `CUYARA Lite — Android WhatsApp Bot` (`com.cuyara.lite`, `@ITSME.CUYA / itsmecuya/CUYARA-Lite`) |
| `src/core/i18n.ts` | `UI_COPY.id`, `UI_COPY.en` | `CUYARA Lite` + `@ITSME.CUYA` |
| `src/core/botBridge.ts` | `MockAutoReadStoryBridge.info.sessionDirectory` & log inisialisasi | `/data/user/0/com.cuyara.lite/files/auth_info_baileys` & `[MOCK] Bridge UI CUYARA Lite (com.cuyara.lite)...` |
| `src/App.tsx` | Brand desktop sidebar, mobile drawer, footer sidebar, fallback `sessionDirectory` | `CUYARA Lite`, `com.cuyara.lite · arm64-v8a`, `Ref: itsmecuya/CUYARA-Lite` |
| `src/components/SplashGate.tsx` | `aria-label`, heading splash, subtitle, caption progress bar | `CUYARA Lite`, `com.cuyara.lite · Ref: @ITSME.CUYA` |
| `src/components/BotDashboardView.tsx` | Badge hero & kartu atribusi sumber | `CUYARA Lite · com.cuyara.lite`, `@ITSME.CUYA` (`itsmecuya/CUYARA-Lite`) |
| `src/components/PairingSessionView.tsx` | `DeterministicQrSvg` `label` | `CUYARA Lite Pairing QR` |
| `src/components/AboutView.tsx` | Developer Profile & Application Identity | `SURYA ALFARIZKY (@ITSME.CUYA)`, `CUYARA Lite` |
| `android/app/src/main/res/values/strings.xml` | `app_name`, `notification_channel_name` | `CUYARA Lite` |
| `android/app/build.gradle.kts` | `namespace`, `applicationId` | `com.cuyara.lite` |

---

## 3. Verifikasi Pasca-Rebranding

- Hasil pencarian `AutoReadStoryWA`, `CUYARA UTAMA`, `CUYARA-MD`, `jauhariel/AutoReadStoryWhatsapp`, dan `AutoReadStoryWhatsapp` di seluruh UI aktif, `metadata.json`, `index.html`, dan dokumen proyek adalah **0 kecocokan**.
- File legacy dari template awal di `src/components/` dan `src/core/` telah disesuaikan agar tidak lagi menampilkan branding `CUYARA-MD` atau typo `CURAYA`/`CURUYA`.

# CUYARA Core — Panduan Relay Gratis Rp0 (Cloudflare Workers)

Arsitektur **Remote Control Internet** CUYARA Core menggunakan **Outbound Reverse WebSocket Tunnel** agar HP server di rumah (berada di balik Wi-Fi/CGNAT) tetap dapat diakses dari HP lain atau PC di luar jaringan **tanpa VPS berbayar, tanpa IP statis, dan tanpa port-forwarding**.

## Keterbukaan Biaya & Kuota Free Tier
- **Opsi A (Cloudflare Workers Free Plan — Rp0)**:
  - **100.000 permintaan/hari** gratis tanpa kartu kredit.
  - **10ms CPU time** per invocation.
  - **Durable Objects** (SQLite-backed storage free tier pada `compatibility_date >= 2024-04-03` dengan `new_sqlite_classes` di `wrangler.toml`).
- **Opsi B (Self-Hosted Built-in Relay Hub)**:
  - Jalankan instance CUYARA Node.js di perangkat/server gratis milik sendiri dengan env `CUYARA_RELAY_HUB_ENABLED=true` dan `CUYARA_RELAY_SECRET=<rahasia>`. Endpoint aktif di `/ws/relay-host` dan `/remote/:hostId/`.

## Langkah Deploy Cloudflare Worker Gratis (5 Menit)
1. Pasang Wrangler CLI (gratis):
   ```bash
   npm install -g wrangler
   wrangler login
   ```
2. Masuk ke folder `docs/remote-relay` lalu set secret yang sama dengan **Relay Secret** pada panel CUYARA Core:
   ```bash
   cd docs/remote-relay
   wrangler secret put CUYARA_RELAY_SECRET
   ```
3. Deploy Worker:
   ```bash
   wrangler deploy
   ```
4. Salin URL Worker (contoh `https://cuyara-remote-relay.<akun>.workers.dev`), lalu di **CUYARA Core Host -> System & Logs -> Keamanan & LAN -> Remote Control Internet**:
   - Mode Transport: `RELAY_TUNNEL`
   - Centang **Aktifkan Remote Control**
   - Masukkan URL Relay dan Relay Secret yang sama, lalu klik **Simpan & Terapkan**.
5. Buat QR/Kode Pairing 8 karakter (`Buat QR`), lalu buka tautan `?rt_pair=...` atau pindai QR dari HP/PC lain.

## Jaminan Keamanan
- Relay hanya meneruskan frame terenkripsi TLS (`wss://` / `https://`) dan **tidak pernah** menyimpan credential Baileys, PIN Owner, atau Gemini API Key.
- Perangkat remote harus memiliki token perangkat (`cyr_...`) hasil klaim pairing sekali pakai **dan** memverifikasi PIN Owner (jika diaktifkan).
- Akses remote tidak dapat membaca/mengubah API key mentah, PIN Owner, atau menginstal plugin ZIP sembarangan (`HOST_ONLY`).

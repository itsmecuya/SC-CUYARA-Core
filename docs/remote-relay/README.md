# CUYARA Core — Panduan Relay Gratis Rp0 (Cloudflare Workers)

Arsitektur **Remote Control Internet** CUYARA Core menggunakan **Outbound Reverse WebSocket Tunnel** agar HP server di rumah (berada di balik Wi-Fi/CGNAT) tetap dapat diakses dari HP lain atau PC di luar jaringan **tanpa VPS berbayar, tanpa IP statis, dan tanpa port-forwarding**.

## Keterbukaan Biaya & Kuota Free Tier (Rp0)
- **Opsi A (Cloudflare Workers Free Plan — Rp0)**:
  - **100.000 permintaan/hari** gratis tanpa kartu kredit.
  - **10ms CPU time** per invocation.
  - **Durable Objects WebSocket Hibernation** (`compatibility_date >= 2024-04-03` dengan `new_sqlite_classes` di `wrangler.toml`):
    - Heartbeat idle berjalan setiap **45 detik** (`~1.920 ping/hari`) menggunakan frame statis `{"type":"ping"}` → `{"type":"pong"}` via `setWebSocketAutoResponse` sehingga Durable Object tetap terhibernasi dengan **0ms billing/CPU wakeup** saat dashboard tidak dibuka.
    - Saat koneksi internet/relay gagal berkepanjangan, backoff reconnect meningkat bertahap hingga **120 detik** (dan langsung reset saat jaringan HP pulih/berpindah Wi-Fi ↔ seluler).
    - Batas aman relay: maksimal **8 MiB** per payload HTTP dengan **chunking otomatis (`<= 440 KB` per frame base64)** agar tetap patuh pada batas keras **1 MiB per pesan WebSocket Cloudflare Workers/DO**, serta timeout respons host **25 detik**.
- **Opsi B (Self-Hosted Built-in Relay Hub)**:
  - Jalankan instance CUYARA Node.js di perangkat/server gratis milik sendiri dengan env `CUYARA_RELAY_HUB_ENABLED=true` dan `CUYARA_RELAY_SECRET=<rahasia>`. Endpoint aktif di `/ws/relay-host` dan `/remote/:hostId/`.

## Protokol Handshake & Autentikasi Host
1. CUYARA Host membuka WebSocket ke `wss://<worker>/ws/relay-host?hostId=<host_id>` dengan header `x-cuyara-relay-secret`.
2. Worker memverifikasi `CUYARA_RELAY_SECRET` terlebih dahulu di edge **sebelum membangunkan Durable Object** (melindungi kuota dari request tidak sah).
3. Host mengirim frame `{ "type": "register", "hostId", "hostSecret", "hostLabel" }` dan menerima `{ "type": "register_ack", "ok": true }`.
4. Jika `CUYARA_RELAY_SECRET` atau `hostId` salah (HTTP `401`/`403` atau close code `4003`), host menghentikan loop reconnect otomatis agar kuota dan baterai tidak terbuang sia-sia.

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
- Relay hanya meneruskan frame terenkripsi TLS (`wss://` / `https://`) dan **tidak pernah** menyimpan kredensial Baileys, PIN Owner, atau Gemini API Key.
- Worker membersihkan header internal `x-cuyara-remote-tunnel-*` dari klien publik untuk mencegah spoofing dan meneruskan IP klien melalui `cf-connecting-ip`.
- Perangkat remote harus memiliki token perangkat (`cyr_...`) hasil klaim pairing sekali pakai **dan** memverifikasi PIN Owner + login akun (jika diaktifkan).
- Akses remote tidak dapat membaca/mengubah API key mentah, PIN Owner, atau menginstal plugin ZIP (`HOST_ONLY`).

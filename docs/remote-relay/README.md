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

## Protokol Handshake & Autentikasi Host (v2 Otomatis ECDSA P-256)
1. **Provisioning Otomatis (`POST /api/relay/provision?hostId=<host_id>`)**:
   - CUYARA Core Host membuat keypair **ECDSA P-256** per-instalasi yang dienkripsi menggunakan **Android Keystore (`SecretCrypto`)**.
   - Host menandatangani payload `provision:<hostId>:<timestamp>:<nonce>` lalu mengirimkannya ke Worker `POST /api/relay/provision`.
   - Durable Object `RelayHostRoom` mengikat `publicKeyJwk` + fingerprint ke `hostId` tersebut (tolak instalasi lain dengan `403 HOST_ALREADY_CLAIMED`) dan menerbitkan token sesi HMAC berumur pendek (`cuy_tok...`, TTL 1 jam).
2. **Outbound Tunnel (`wss://<worker>/ws/relay-host?hostId=<host_id>`)**:
   - Host membuka WebSocket keluar membawa header `x-cuyara-host-token` (dan header PoP `x-cuyara-host-ts`, `x-cuyara-host-nonce`, `x-cuyara-host-sig`), lalu mengirim frame `{ "type": "register", "hostId", "sessionToken", "hostLabel" }` dan menerima `{ "type": "register_ack", "ok": true }`.
3. **Rotasi Kredensial (`POST /api/relay/rotate?hostId=<host_id>`)**:
   - Rotasi keypair dibuktikan dengan dua tanda tangan (`oldSignature` dari key lama + `newSignature` dari key baru) dan otomatis membatalkan token sesi sebelumnya.
4. *(Fallback Opsional Legacy)*: `CUYARA_RELAY_SECRET` di Worker bersifat opsional khusus untuk override admin atau kompatibilitas relay staging lama.

## Langkah Deploy / Sinkronisasi Cloudflare Worker Gratis (5 Menit)
> **Penting:** Jika Worker Cloudflare masih menjalankan versi lama sebelum endpoint `/api/relay/provision` ditambahkan, host akan menerima HTTP `400` (`Valid hostId required (/remote/:hostId/)`). Deploy ulang script terbaru `docs/remote-relay/cloudflare-worker-relay.mjs` agar provisioning otomatis aktif.

1. Pasang Wrangler CLI (gratis):
   ```bash
   npm install -g wrangler
   wrangler login
   ```
2. Masuk ke folder `docs/remote-relay` dan deploy Worker terbaru (`cloudflare-worker-relay.mjs`):
   ```bash
   cd docs/remote-relay
   wrangler deploy
   ```
   *(Opsional)* Set `CUYARA_RELAY_SECRET` hanya jika membutuhkan secret admin override untuk claim ulang `hostId`:
   ```bash
   wrangler secret put CUYARA_RELAY_SECRET
   ```
3. Pastikan di **CUYARA Core Host -> Keamanan & LAN -> Remote Control Internet**:
   - Mode Transport: `RELAY_TUNNEL`
   - Centang **Aktifkan Remote Control**
   - Klik **Simpan & Terapkan** (tanpa input Relay Secret manual).
4. Buat QR/Kode Pairing 8 karakter (`Buat QR`), lalu buka tautan proxy Vercel `?rt_pair=...` atau pindai QR dari HP/PC lain.

## Jaminan Keamanan
- Relay hanya meneruskan frame terenkripsi TLS (`wss://` / `https://`) dan **tidak pernah** menyimpan kredensial Baileys, PIN Owner, atau Gemini API Key.
- Worker membersihkan header internal `x-cuyara-remote-tunnel-*` dari klien publik untuk mencegah spoofing dan meneruskan IP klien melalui `cf-connecting-ip`.
- Perangkat remote harus memiliki token perangkat (`cyr_...`) hasil klaim pairing sekali pakai **dan** memverifikasi PIN Owner + login akun (jika diaktifkan).
- Akses remote tidak dapat membaca/mengubah API key mentah, PIN Owner, atau menginstal plugin ZIP (`HOST_ONLY`).

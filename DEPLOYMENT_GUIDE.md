# Panduan Deployment VPS & Produksi — CUYARA LITE

Dokumen ini menjelaskan cara men-deploy backend **CUYARA LITE** ke server VPS Linux (Ubuntu 22.04/24.04 LTS) agar aman dipakai oleh banyak pengguna melalui browser web maupun APK Android.

---

## 1. Prasyarat Server VPS

- **OS**: Ubuntu 22.04 / 24.04 LTS (minimal 1 vCPU, 1–2 GB RAM, 15 GB disk)
- **Domain / Subdomain** mengarah ke IP VPS (misal `bot.domain-anda.com`) untuk sertifikat **HTTPS + WSS (WebSocket Secure)**
- **Runtime & Paket Sistem**:
  - Node.js **22 LTS**
  - `ffmpeg` dan `ffprobe` (untuk stiker animasi/media engine)
  - `imagemagick` & `fonts-dejavu-core` (untuk `#brat` / `#bratvideo` / `#toimg`)
  - Nginx + Certbot (reverse proxy HTTPS + WebSocket `/ws/bot`)
  - PM2 atau `systemd` untuk menjaga proses Node.js tetap hidup

---

## 2. Instalasi Paket & Build Aplikasi

Jalankan di terminal VPS:

```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y curl git nginx certbot python3-certbot-nginx ffmpeg imagemagick fonts-dejavu-core

# Pasang Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v

# Clone repository CUYARA LITE
git clone https://github.com/itsmecuya/SC-CUYARA-Lite.git /opt/cuyara-lite
cd /opt/cuyara-lite

# Pasang dependensi & build frontend
npm ci
npm run build
```

---

## 3. Konfigurasi `.env` Produksi

Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
nano .env
```

Isi variabel produksi (buat nilai acak yang kuat sendiri):

```env
PORT=3000
NODE_ENV=production
APP_URL=https://bot.domain-anda.com
ALLOWED_ORIGINS=https://bot.domain-anda.com,https://appassets.androidplatform.net
TRUST_PROXY=1

BOT_STORAGE_DIR=/var/lib/cuyara-lite/data
SESSION_NAMESPACE=default

CUYARA_REQUIRE_AUTH=true
CUYARA_SESSION_SECRET=<isi_64_karakter_hex_acak>
CUYARA_ALLOW_SELF_REGISTER=false
MAX_BOTS_PER_USER=5
MAX_TOTAL_BOTS=25

# Opsional: buat akun Owner awal otomatis tanpa lewat form UI bootstrap
# CUYARA_ADMIN_USERNAME=owner
# CUYARA_ADMIN_PASSWORD=<isi_password_kuat_minimal_8_karakter>

# Opsional: kunci master enkripsi AI & Payment (jika kosong otomatis dibuat aman berizin 0600)
CUYARA_SECRET_KEY=<isi_64_karakter_hex_acak>
```

Buat secret acak dengan aman:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Pastikan folder penyimpanan data dibuat dengan izin terbatas:
```bash
sudo mkdir -p /var/lib/cuyara-lite/data
sudo chown -R $USER:$USER /var/lib/cuyara-lite/data
chmod 700 /var/lib/cuyara-lite/data
chmod 600 .env
```

> **Penting:** Jangan menaruh `.env`, folder `data/`, atau `cuyara-release.jks` ke repository Git!

---

## 4. Menjalankan Proses Backend dengan `systemd` (atau PM2)

### Opsi A — Menggunakan `systemd` (Direkomendasikan)

Buat file `/etc/systemd/system/cuyara-lite.service`:

```ini
[Unit]
Description=CUYARA LITE Multi-User WhatsApp Bot Server
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/cuyara-lite
EnvironmentFile=/opt/cuyara-lite/.env
ExecStart=/usr/bin/node /opt/cuyara-lite/server.ts
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

Aktifkan layanan:
```bash
sudo chown -R www-data:www-data /var/lib/cuyara-lite/data /opt/cuyara-lite
sudo systemctl daemon-reload
sudo systemctl enable --now cuyara-lite
sudo systemctl status cuyara-lite
```

### Opsi B — Menggunakan PM2

```bash
sudo npm install -g pm2
pm2 start server.ts --name cuyara-lite --interpreter node
pm2 save
pm2 startup
```

---

## 5. Reverse Proxy HTTPS + WebSocket Nginx

Buat file `/etc/nginx/sites-available/cuyara-lite`:

```nginx
server {
    listen 80;
    server_name bot.domain-anda.com;

    client_max_body_size 35M;

    location /ws/bot {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan Nginx dan pasang SSL Let's Encrypt:
```bash
sudo ln -s /etc/nginx/sites-available/cuyara-lite /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d bot.domain-anda.com
```

> **Catatan Android APK:** Android APK (`usesCleartextTraffic=false`) mewajibkan URL server memakai **HTTPS** (`https://bot.domain-anda.com`). WebSocket otomatis terenkripsi ke `wss://bot.domain-anda.com/ws/bot`.

---

## 6. Setup Owner Pertama Kali & Membagikan Akses ke Teman

1. Buka `https://bot.domain-anda.com` dari browser (atau lewat APK setelah mengatur **URL Server HTTPS**).
2. Jika `CUYARA_ADMIN_PASSWORD` tidak diisi di `.env`, dashboard akan menampilkan layar **Setup Akun Owner Pertama**. Buat username & password Owner (minimal 8 karakter).
3. Login sebagai Owner, lalu buka menu **Akun** di header kanan atas (`AdminUsersModal`):
   - Tambahkan akun teman satu per satu, atur batas maksimum bot per user (mis. `2` atau `5`), atau aktifkan registrasi mandiri jika diperlukan.
   - Setiap teman yang login langsung terisolasi di folder `data/users/<userId>/` tanpa bisa melihat QR Code, sesi WhatsApp, log, toko, AI key, maupun file media milik teman lain atau Owner.

---

## 7. Backup & Update Aman

### Backup Data Produksi
```bash
tar -czf cuyara-backup-$(date +%F).tar.gz -C /var/lib/cuyara-lite data
```

### Update Versi dari GitHub
```bash
cd /opt/cuyara-lite
git pull origin main
npm ci
npm run build
sudo systemctl restart cuyara-lite
```

### Verifikasi Cepat Setelah Restart
```bash
curl -fsS https://bot.domain-anda.com/api/health
curl -fsS https://bot.domain-anda.com/api/auth/status
```

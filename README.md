# Auto-Post Scheduler Bot (Instagram Reels & YouTube Shorts)

Dashboard web lokal + bot auto-posting untuk menjadwalkan puluhan hingga ratusan video pendek sekaligus ke **Instagram Reels (Official Meta Graph API)** dan **YouTube Shorts (Official YouTube Data API v3)**.

## Fitur Utama
- **Bulk Drop Video + Auto-Spacing**: Drag & drop banyak file video sekaligus (hingga 100 file), lalu atur pola jadwal otomatis (misal tiap hari jam `12:00` & `19:00`, atau interval tiap X jam).
- **Bulk Import CSV / Excel (`.csv` / `.xlsx`)**: Siapkan jadwal di Excel/Google Sheets, download template, lalu import sekali klik.
- **Per-Platform Tracking & Auto-Retry**: Jika 1 post ditargetkan ke IG + YT dan salah satunya gagal, retry hanya mengulang platform yang gagal (tidak double-post).
- **Dry-Run Mode**: Tes seluruh alur bulk scheduling & eksekusi bot dulu tanpa upload beneran.

## Cara Menjalankan
```bash
npm install
npm start
```
Lalu buka browser ke: **http://localhost:3000**

---

## Setup Koneksi Akun Resmi

### 1. YouTube Data API v3 (OAuth 2.0)
1. Buka [Google Cloud Console](https://console.cloud.google.com/) → buat project baru.
2. Aktifkan **YouTube Data API v3** di menu *APIs & Services → Library*.
3. Atur *OAuth consent screen* (External → tambahkan email Google kamu sebagai *Test user*).
4. Masuk ke *Credentials → Create Credentials → OAuth client ID → Web application*.
5. Tambahkan **Authorized redirect URI**:
   ```
   http://localhost:3000/api/auth/youtube/callback
   ```
6. Copy **Client ID** & **Client Secret** ke tab **Settings & Akun** di dashboard, lalu klik **Connect YouTube**.

### 2. Instagram Reels (Official Meta Graph API)
Syarat dari Meta:
- Akun Instagram harus **Business** atau **Creator** dan sudah terhubung ke sebuah **Facebook Page**.
- Buat app di [Meta for Developers](https://developers.facebook.com/) (tipe *Business*) dengan permission `instagram_basic`, `instagram_content_publish`, `pages_show_list`.
- Ambil **IG User ID** (`instagram_business_account.id`) dan **Access Token** lewat Graph API Explorer.
- Masukkan ke tab **Settings & Akun**, lalu bisa klik **Tukar ke Long-Lived Token (60 hari)** supaya tidak cepat expired.

#### Penting untuk Video Lokal ke Instagram Reels (`PUBLIC_BASE_URL`)
Meta Graph API tidak menerima upload file langsung dari `localhost`; server Meta harus mendownload video dari URL HTTPS publik.
Cara paling mudah & gratis:
1. Install [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) (atau ngrok).
2. Jalankan di terminal terpisah:
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
3. Copy URL `https://xxxx.trycloudflare.com` yang muncul, lalu tempel ke kolom **Public Base URL** di tab **Settings & Akun**.

*(Alternatif: jika videomu sudah ada di Cloudflare R2 / S3 / CDN, isi saja kolom `media_url` langsung di CSV/Excel tanpa perlu tunnel.)*

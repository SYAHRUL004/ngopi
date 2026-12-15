# ANGKRINGAN 6 SKS — Cloud POS Web Application

Website **Point of Sale (POS) / Kasir Digital & Manajemen Kedai** berbasis **Cloud Computing** untuk **Angkringan 6 SKS**, dibangun dengan **Next.js 15 (App Router) + TypeScript + Tailwind CSS**, siap di-deploy langsung ke **Vercel** dan terhubung penuh ke **Supabase Cloud** (PostgreSQL, Auth, Row Level Security, Distributed Object Storage, dan Realtime Data Streaming).

---

## Arsitektur Cloud Computing

```mermaid
flowchart LR
    U["Browser Kasir & Admin\n(Desktop / Tablet / Mobile)"] -->|HTTPS TLS 1.3| E["Vercel Edge CDN\n& Next.js App Router"]
    E --> S["Vercel Serverless Functions\n/api/cloud/*\n(atau Docker / Azure Container)"]
    E -->|Auth JWT + RLS| SA["Supabase Auth & RBAC\n(Admin & Kasir)"]
    E -->|SQL / RPC| DB[("Supabase Managed\nPostgreSQL 15\n(18 Tabel Relasional)")]
    E -->|Upload & CDN| ST[("Supabase Object Storage\nBucket: pos-media")]
    DB <-->|WebSocket Stream| RT["Supabase Realtime\n(Data Streaming Live)"]
    S --> DB
    S --> ST
```

---

## Pemetaan Spesifikasi Final Project Cloud Computing

| Komponen Wajib (PPT) | Implementasi di Website Ini |
| :--- | :--- |
| **01. Cloud Architecture** | Arsitektur 4-lapis (Client → Vercel Edge/Serverless → Supabase Auth/RLS → Managed PostgreSQL + Object Storage + Realtime). Diagram & live telemetry tersedia di halaman **`/cloud`** dan [docs/ARSITEKTUR_CLOUD.md](docs/ARSITEKTUR_CLOUD.md). |
| **02. Cloud Security** | Dual Auth (**Supabase Auth JWT Email/Password** + **POS PIN Hashing SHA-256 + Salt** dengan proteksi lockout 5×), **RBAC** (`ADMIN` vs `KASIR`), **PostgreSQL Row Level Security (RLS)**, HTTP Security Headers, dan **Security Audit Trail** real-time. |
| **03. Cloud Storage** | **Supabase PostgreSQL** (18 tabel relasional untuk produk, transaksi, stok, shift, audit) + **Supabase Distributed Object Storage** (bucket `pos-media` untuk unggah foto produk & QRIS dengan public CDN URL + Storage Explorer di `/cloud`). |
| **04. Virtualization** | Berjalan di **Vercel Serverless MicroVM (Firecracker)** dan dilengkapi **`Dockerfile` multi-stage (Alpine Node 22)** + **`docker-compose.yml`** untuk containerization (siap Docker & **Microsoft Azure Container Apps / App Service**). |
| **05. Resource Management** | Monitor kuota Object Storage (`pos-media`), jumlah baris & ukuran database PostgreSQL, latensi ping API ↔ DB (ms), memori Heap/RSS runtime, dan checklist environment di **`/cloud`**. |
| **06. Demo Materi Kuliah** | Menyediakan **3 demo langsung** di **`/cloud`**: **(1) Data Streaming** (Supabase Realtime WebSocket), **(2) MapReduce Pipeline** (`Split → Map → Shuffle → Reduce` pada dataset transaksi cloud), dan **(3) Data Virtualization** (`/api/cloud/virtual-view`). |

---

## Fitur Bisnis POS Angkringan 6 SKS

- **Kasir Modern Rustic (`/kasir`)**: Katalog 21 menu bawaan (Kopi, Teh, Non-Kopi, Gorengan, Makanan, Paket Hemat) dengan ilustrasi SVG & foto cloud, kustomisasi ukuran/gula/es/topping/catatan, keranjang dinamis, diskon otomatis, pembayaran **Tunai (kalkulator kembalian)**, **QRIS**, dan **Transfer Bank**, proteksi idempotensi (`client_request_id`), serta **Struk Thermal 58mm/80mm** (Cetak, Salin, Bagikan WhatsApp, Unduh TXT).
- **Antrean Pesanan Real-Time (`/pesanan`)**: Pembaruan status (`Menunggu → Diproses → Siap Diambil → Selesai`), cetak ulang struk, dan pembatalan pesanan dengan **pengembalian stok otomatis**.
- **Produk, Stok & Promo (`/produk`)**: CRUD menu lengkap + upload foto ke Supabase Storage, manajemen stok + restock + opname + riwayat mutasi stok, master kategori & topping, serta promo transaksi/produk/paket.
- **Laporan & Analitik (`/laporan`)**: Filter `Hari Ini`, `Kemarin`, `7 Hari`, `Bulan Ini`, `Custom`, grafik penjualan `Harian`/`Mingguan`/`Bulanan`, pemisahan omzet vs estimasi laba kotor (HPP), rekap metode pembayaran, menu terlaris, dan **Ekspor CSV**.
- **Shift Kasir (`/shift`)**: Buka shift, catat kas masuk/pengeluaran tunai, kalkulasi otomatis `Kas Seharusnya`, tutup shift & selisih kas.
- **Cloud Control Center (`/cloud`)**: Dashboard interaktif untuk presentasi & demonstrasi seluruh komponen Cloud Computing.
- **Pengaturan (`/pengaturan`)**: Profil usaha, unggah gambar QRIS & rekening transfer, manajemen user RBAC, ubah PIN, dan ekspor backup JSON cloud.

---

## Cara Setup Supabase & Deploy ke Vercel (5 Menit)

### Langkah 1 — Setup Database, Storage & Realtime di Supabase
1. Buka [https://supabase.com](https://supabase.com) dan buat project baru (pilih region **Singapore** agar cepat dari Indonesia).
2. Masuk ke menu **SQL Editor** → **New Query**.
3. Salin seluruh isi file **`supabase/full_setup.sql`** lalu klik **Run**.
   - Script ini otomatis membuat **18 tabel**, fungsi keamanan PIN (`verify_pos_pin`), **Row Level Security (RLS)**, bucket Object Storage **`pos-media`**, mengaktifkan **Supabase Realtime**, dan mengisi data awal (2 akun, 6 kategori, 6 topping, 21 menu, stok, promo).
4. Buka **Project Settings → API**, lalu catat:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**

### Langkah 2 — Deploy ke Vercel
1. Buka [https://vercel.com/new](https://vercel.com/new) dan import repository GitHub **`SYAHRUL004/ngopi`**.
2. Pada bagian **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL Supabase Anda
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key Supabase Anda
   - *(Opsional)* `SUPABASE_SERVICE_ROLE_KEY` = service_role key untuk metrik server-side penuh
3. Klik **Deploy**. Dalam ±1 menit website langsung online dengan HTTPS!

### Langkah 3 — Login & Demonstrasi
| Role | Username | PIN Bawaan | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Admin / Owner** | `admin` | `123456` | Akses penuh (Produk, Harga, Stok, Promo, Laporan, Pengaturan, User, Cloud Control) |
| **Kasir** | `kasir` | `111111` | Transaksi kasir, antrean pesanan, buka/tutup shift, laporan pribadi |

> Anda juga dapat mendaftar & login via **Supabase Auth (Email & Password)** langsung pada tab **Cloud Auth / Daftar** di halaman `/login`.

---

## Menjalankan Lokal atau via Docker Container

### Lokal (Node.js 20+)
```bash
cp .env.example .env.local
# Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local
npm install
npm run dev
```
Buka `http://localhost:3000`. *(Jika env Supabase belum diisi, aplikasi tetap berjalan mulus dalam **Mode Demo Sandbox**).*

### Docker Container (Virtualization / Siap Azure Container Apps)
```bash
docker compose up --build -d
```
Website container aktif di `http://localhost:3000`. Image Docker yang sama dapat langsung di-push ke **Azure Container Registry (ACR)** dan dijalankan di **Azure Container Apps** atau **Azure App Service**.

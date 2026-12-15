# Dokumentasi Arsitektur Cloud Computing — ANGKRINGAN 6 SKS Cloud POS

Dokumen ini disusun sebagai pelengkap deliverable **Final Project Mata Kuliah Cloud Computing** (Arsitektur, Keamanan, Cloud Storage, Virtualisasi, Resource Management, dan Demonstrasi Konsep Lanjutan).

---

## 1. Arsitektur Cloud End-to-End

Aplikasi **Angkringan 6 SKS Cloud POS** ditransformasikan dari aplikasi Android offline lokal menjadi **website cloud-native** tanpa ketergantungan `localhost`/XAMPP.

```mermaid
flowchart TB
    subgraph Clients["1. Client Layer (Internet Access)"]
        Desktop["Browser Kasir / Admin\n(Laptop / Desktop)"]
        Mobile["Browser Tablet / Smartphone\n(Kasir & Kitchen Display)"]
    end

    subgraph Edge["2. Compute & Virtualization Layer (Vercel / Docker / Azure)"]
        CDN["Vercel Global Edge Network\n(HTTPS TLS 1.3 + Security Headers)"]
        App["Next.js 15 App Router\n(SSR + Client SPA)"]
        API["Serverless Functions\n/api/cloud/health\n/api/cloud/metrics\n/api/cloud/virtual-view"]
        Docker["OCI Container (Dockerfile)\nSiap Docker & Azure Container Apps"]
    end

    subgraph CloudData["3. Supabase Cloud Platform (BaaS / Managed Data)"]
        Auth["Supabase Auth (JWT)\n+ RPC verify_pos_pin (SHA-256)"]
        PG[("Managed PostgreSQL 15\n18 Tabel + RLS Policies")]
        Storage[("Distributed Object Storage\nBucket: pos-media + CDN")]
        RT["Supabase Realtime Engine\n(WebSocket Postgres Changes)"]
    end

    Desktop --> CDN
    Mobile --> CDN
    CDN --> App
    App --> API
    App --> Auth
    App --> PG
    App --> Storage
    App <--> RT
    API --> PG
    API --> Storage
    Docker -. "Alternatif Deployment\n(Containerization)" .-> PG
```

---

## 2. Alur Transaksi & Sinkronisasi Cloud (Sequence Diagram)

```mermaid
sequenceDiagram
    actor Kasir as Kasir (Tab 1)
    participant Web as Next.js Web POS (Vercel)
    participant PG as Supabase PostgreSQL
    participant RT as Supabase Realtime
    actor Dapur as Kitchen / Antrean (Tab 2)

    Kasir->>Web: Tambah item, pilih pembayaran & klik Konfirmasi
    Web->>PG: Cek idempotensi client_request_id & stok
    PG->>PG: Insert orders, order_items, options, payments + potong inventory
    PG-->>Web: Return orderId & transaction_no
    Web-->>Kasir: Tampilkan Struk Thermal 58/80mm
    PG->>RT: Emit Postgres INSERT event (orders & inventory)
    RT-->>Dapur: Push WebSocket payload real-time (< 200ms)
    Dapur->>Dapur: Antrean otomatis bertambah tanpa refresh halaman
```

---

## 3. Penjelasan 6 Komponen Wajib Cloud Computing

### 3.1 Cloud Architecture
- Pemisahan tegas antara lapisan presentasi (Next.js Edge CDN), lapisan komputasi serverless (`/api/cloud/*`), lapisan keamanan (Supabase Auth + RLS), dan lapisan persistensi cloud terkelola (PostgreSQL + Object Storage + Realtime).

### 3.2 Cloud Security (Login, RBAC, RLS & Audit Trail)
- **Autentikasi Ganda**: Mendukung **Supabase Auth (Email + Password + JWT)** dan **PIN POS Cepat** yang di-hash dengan **SHA-256 + 16-byte random salt** (`pgcrypto`) di sisi PostgreSQL.
- **Proteksi Brute Force**: Akun otomatis terkunci 3 menit setelah 5 kali percobaan PIN gagal.
- **RBAC (Role-Based Access Control)**:
  - `ADMIN`: Akses penuh CRUD katalog, harga, stok, promo, laporan penuh, pengaturan QRIS/rekening, dan manajemen akun.
  - `KASIR`: Hanya operasional kasir, kelola antrean, shift, dan laporan transaksi sendiri.
- **Row Level Security (RLS)**: Diaktifkan pada seluruh 18 tabel di `supabase/schema.sql`. Kolom `pin_hash` dan `pin_salt` pada `pos_users` tidak pernah dikirim ke browser dan hanya diverifikasi melalui fungsi `SECURITY DEFINER`.
- **Audit Trail**: Aktivitas sensitif (login gagal/sukses, pembatalan pesanan, penutupan shift, perubahan pengaturan) tercatat di `security_audit_logs`.

### 3.3 Cloud Storage & Distributed Storage
- **Structured Cloud Storage**: Supabase Managed PostgreSQL menyimpan 18 tabel relasional beserta snapshot harga di `order_items` agar histori laporan tidak berubah ketika harga menu diperbarui.
- **Distributed Object Storage**: Bucket `pos-media` pada Supabase Storage menyimpan gambar produk dan gambar QRIS dengan distribusi public CDN URL. Halaman `/cloud` menyediakan **Object Storage Explorer** untuk melihat file, ukuran, kuota, dan uji unggah file langsung.

### 3.4 Virtualization (Serverless MicroVM & Container)
- Di **Vercel**, API Routes dijalankan dalam **Serverless MicroVM** yang terisolasi dan auto-scaling.
- Di repository tersedia **`Dockerfile`** (multi-stage Alpine Node 22 standalone) dan **`docker-compose.yml`** untuk virtualisasi berbasis container (Docker Engine / Microsoft Azure Container Apps / Azure App Service).

### 3.5 Resource Management
- Endpoint **`/api/cloud/metrics`** dan **`/api/cloud/health`** memantau:
  - Utilisasi memori proses (RSS & Heap Used/Total), vCPU, OS, region deployment, dan uptime container.
  - Latensi koneksi Serverless ↔ PostgreSQL (ms).
  - Jumlah baris pada tiap tabel utama dan ukuran total database PostgreSQL (`pg_database_size`).
  - Pemakaian kuota bucket Object Storage (`pos-media` vs batas kuota 100 MB).

### 3.6 Implementasi Materi Perkuliahan Lanjutan (Demo di `/cloud`)
1. **Data Streaming (`Supabase Realtime`)**: Langganan WebSocket ke perubahan tabel `orders`, `inventory`, dan `security_audit_logs`, ditunjukkan secara live di tab **04. Demo Data Streaming**.
2. **MapReduce Big Data Analytics**: Pipeline `Split → Map (2/4/8 Workers) → Shuffle & Hash Partition → Reduce` dijalankan secara interaktif di tab **05. Demo MapReduce** pada data transaksi cloud (Omzet per Kategori, Produk Terlaris, Jam Sibuk, Distribusi Pembayaran).
3. **Data Virtualization (`/api/cloud/virtual-view`)**: Menggabungkan data dari 3 sumber heterogen (Relational PostgreSQL + Object Storage Metadata + Compute Telemetry) dalam satu tampilan virtual terpadu tanpa proses ETL duplikasi fisik.

---

## 4. Panduan Deploy Opsional ke Microsoft Azure (Container Apps)

Selain deploy instan ke **Vercel**, image Docker project ini juga kompatibel 100% dengan **Microsoft Azure**:
```bash
# 1. Login Azure CLI
az login

# 2. Buat Resource Group & Azure Container Registry
az group create --name rg-angkringan6sks --location southeastasia
az acr create --resource-group rg-angkringan6sks --name acrangringan6sks --sku Basic --admin-enabled true

# 3. Build & Push Docker Image ke Azure Container Registry
az acr build --registry acrangringan6sks --image angkringan6sks-web:latest .

# 4. Deploy ke Azure Container Apps
az containerapp up \
  --name angkringan6sks-web \
  --resource-group rg-angkringan6sks \
  --location southeastasia \
  --image acrangringan6sks.azurecr.io/angkringan6sks-web:latest \
  --target-port 3000 \
  --ingress external \
  --env-vars NEXT_PUBLIC_SUPABASE_URL=<URL_SUPABASE> NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY>
```

# DeadlineOii

> Aplikasi pengelola tugas kuliah untuk membantu mahasiswa mencatat deadline, mengatur jadwal, memantau proyek kelompok, dan menerima pengingat tepat waktu.

[![Live App](https://img.shields.io/badge/Live%20App-deadlineoii.pages.dev-4F46E5?style=flat-square)](https://deadlineoii.pages.dev/)
[![GitHub](https://img.shields.io/badge/Source%20Code-GitHub-181717?style=flat-square&logo=github)](https://github.com/tegarprasetya-byte/DeadlineOii)
[![PWA](https://img.shields.io/badge/PWA-Installable-0EA5E9?style=flat-square)](https://deadlineoii.pages.dev/)

## Tentang proyek

DeadlineOii dibuat untuk mengurangi risiko lupa tugas, bentrok jadwal, dan kehilangan catatan akademik. Seluruh informasi penting perkuliahan dikelola dalam satu dashboard yang sederhana dan dapat digunakan melalui browser desktop maupun perangkat mobile.

Aplikasi ini dikembangkan dengan frontend vanilla JavaScript, Supabase sebagai backend data dan autentikasi, serta Cloudflare Pages untuk deployment.

## Fitur utama

- Dashboard ringkasan tugas, jadwal hari ini, tugas terlambat, dan deadline terdekat.
- Manajemen tugas individu, kelompok, praktikum, laporan, kuis, ujian, proyek, dan presentasi.
- Status pengerjaan, prioritas, estimasi waktu, subtugas, perlengkapan, lampiran, serta riwayat perubahan.
- Pengingat deadline dengan pilihan waktu seperti H-3, H-1, dan waktu khusus.
- Kalender bulanan, mingguan, dan harian.
- Penanda tanggal merah dan hari libur nasional Indonesia.
- Jadwal kuliah berulang beserta catatan pertemuan.
- Manajemen mata kuliah, dosen, kelas, ruang, dan warna penanda.
- Pengelolaan proyek kelompok dan progres anggota.
- Catatan kuliah, instruksi dosen, perubahan deadline, tautan, dan berkas.
- Keuangan pribadi: pencatatan pemasukan/pengeluaran, kategori, saldo bersih, dan filter bulanan.
- Pencatatan nilai serta perhitungan nilai akhir berdasarkan bobot komponen.
- Pencarian global untuk tugas, mata kuliah, catatan, dan proyek.
- Tema terang dan gelap.
- PWA yang dapat dipasang seperti aplikasi.
- Notifikasi browser dan push notification untuk pengingat tugas.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | HTML, CSS, JavaScript ES Modules |
| Data dan autentikasi | Supabase Auth dan Supabase REST API |
| Backend alternatif | Node.js, Express, PostgreSQL |
| Push notification | Service Worker, Web Push, Cloudflare Worker |
| Deployment frontend | Cloudflare Pages |
| Version control | Git dan GitHub |

## Struktur proyek

```text
DeadlineOii/
├── frontend/                 # Halaman aplikasi dan aset frontend
│   ├── css/style.css         # Sistem tampilan dan responsive layout
│   ├── js/api.js             # Auth dan akses data Supabase
│   ├── js/layout.js          # Layout utama, navigasi, tema, dan notifikasi
│   ├── js/controllers/       # Controller untuk setiap halaman (termasuk keuangan)
│   ├── sw.js                 # Service Worker PWA dan push notification
│   ├── manifest.webmanifest  # Konfigurasi instalasi PWA
│   └── _redirects            # Routing Cloudflare Pages
├── database/
│   └── schema.sql            # Struktur tabel database
├── backend/                  # Backend Express untuk mode lokal/alternatif
├── push-worker.js            # Source Cloudflare Worker untuk push notification
├── package.json
└── .env.example
```

## Menjalankan secara lokal

### Opsi 1 — Membuka frontend

Frontend dapat dijalankan sebagai static site menggunakan Live Server atau static server lain.

```bash
git clone https://github.com/tegarprasetya-byte/DeadlineOii.git
cd DeadlineOii
```

Buka folder `frontend/` menggunakan Live Server, atau gunakan static server pilihanmu.

### Opsi 2 — Menjalankan backend Express

```bash
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi koneksi PostgreSQL:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/tenggatku
DATABASE_SSL=false
```

Jalankan server:

```bash
npm run dev
```

## Menyiapkan database

1. Buat database PostgreSQL atau project Supabase.
2. Jalankan isi `database/schema.sql`.
3. Untuk deployment Supabase, pastikan policy akses dan autentikasi sudah dikonfigurasi.
4. Jangan memasukkan service-role key atau kredensial database ke frontend maupun repository.

## Akun demo

Untuk mencoba aplikasi, gunakan akun demo yang sudah disiapkan:

```text
Email    : demo@deadlineoii.test
Password : DeadlineOiiDemo2026!
```

Akun demo hanya digunakan untuk demonstrasi. Jangan gunakan kredensial tersebut untuk data pribadi atau produksi.

## Deployment Cloudflare Pages

Project Cloudflare Pages terhubung ke repository GitHub ini.

Konfigurasi deployment:

- Production branch: `main`
- Root directory: `frontend`
- Build command: kosong
- Output directory: `/`

Setiap perubahan yang di-push ke branch `main` dapat dipublikasikan melalui Cloudflare Pages.

```bash
git add .
git commit -m "Update DeadlineOii"
git push origin main
```

## Konfigurasi keamanan

- File `.env` tidak boleh di-commit.
- Gunakan publishable/anon key untuk akses frontend.
- Jangan menaruh password, refresh token, service-role key, atau private VAPID key di kode publik.
- Batasi akses data berdasarkan user yang sedang login melalui policy database.
- Untuk production, gunakan domain resmi dan HTTPS agar PWA serta push notification dapat berfungsi.

## Status pengembangan

DeadlineOii saat ini berada pada tahap pengembangan aktif. Fitur utama pengelolaan tugas, kalender akademik, PWA, autentikasi, dan notifikasi sudah tersedia. Integrasi email notification masih dapat dikembangkan lebih lanjut.

## Lisensi

Proyek ini dibuat untuk kebutuhan pembelajaran dan pengembangan aplikasi manajemen akademik.

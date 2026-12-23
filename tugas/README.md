# Sanyo Exhibition — HTML, CSS, JavaScript + PHP & MySQL Edition

Versi lengkap dari aplikasi **Sanyo Exhibition (43 Booth Game)** yang dibangun ulang menggunakan:
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES Modules)
- **Backend**: PHP 8+ (`PDO`)
- **Database**: MySQL (Local / Cloud)

## Fitur Lengkap
- **Exhibition Floor (Desktop 3D & Mobile Guide)**:
  - Desktop: Stage 3D WebGL interaktif dengan 43 kiosk booth yang bisa diklik/hover (`Gallery Overview` & `Inspect Booths Prev/Next`).
  - Mobile: Tampilan khusus HP dengan swipeable spotlight booth deck + quick thumb bottom navigation.
- **Katalog 43 Project (`PRJ001` – `PRJ043`)**: Search judul/kode/PIC/NIM, filter kategori, dan filter *Playable Link Only*, lengkap dengan diagram SVG unik untuk tiap game.
- **Halaman Detail Booth (`project.html`)**:
  - Preview booth 3D interaktif (`OrbitControls`) di desktop & toggle 2D/3D di HP.
  - Verifikasi **NFC (`?tap=`)** dan **QR (`&via=qr`)** sebelum pengunjung dapat memberi rating.
  - Pembatasan **1 perangkat = 1 rating** (mode Global seluruh expo atau Per-Booth).
  - Pencatatan otomatis **IP Address**, **Device ID (hash)**, dan **User-Agent** (hanya terlihat oleh Admin).
- **Panel Admin (`admin.html`)**:
  - Setup passcode admin pertama kali (atau set `ADMIN_PASSCODE` di `.env`).
  - Kelola *Visible / Hidden* & *Featured* untuk 43 project.
  - Link NFC & QR Code untuk tiap booth, statistik Tap NFC vs Scan QR terpisah, **Print QR** (1 booth atau semua/terpilih), download **PNG poster**, dan download **ZIP** QR terpilih.
  - Tab **Ratings & Feedback** dengan pencarian (nama, komentar, IP, Device ID), filter per project, moderasi Hide/Delete/Reset, dan **Download Excel (.xlsx)** multi-sheet (`Summary`, `All Reviews`, dan 1 sheet per project).

---

## Cara Menjalankan

### 1. Siapkan Database MySQL (Local atau Cloud)
- **MySQL Local (XAMPP / Laragon / MAMP)**:
  1. Jalankan service **MySQL**.
  2. Buat database bernama `sanyo_exhibition` via phpMyAdmin atau terminal:
     ```sql
     CREATE DATABASE sanyo_exhibition CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
     ```
  3. (Opsional) Import `database/schema.sql` — atau biarkan PHP membuatnya otomatis saat pertama kali API diakses.
- **MySQL Cloud (Aiven / Railway / TiDB Cloud / Cloud SQL)**:
  1. Salin `.env.example` menjadi `.env`.
  2. Isi `DATABASE_URL` atau `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USERNAME`, `MYSQL_PASSWORD`, dan set `MYSQL_SSL=true`.
  3. Jika penyedia cloud mewajibkan tabel dibuat terlebih dahulu, jalankan `database/schema.sql`.

### 2. Konfigurasi `.env`
```bash
cp .env.example .env
```
Sesuaikan kredensial MySQL Anda di dalam `.env`.

### 3. Jalankan Aplikasi

#### Opsi A — PHP Built-in Server (Paling Cepat)
Jalankan dari dalam folder `tugas`:
```bash
php -S 127.0.0.1:8080 router.php
```
Lalu buka:
- Katalog Utama: `http://127.0.0.1:8080/`
- Panel Admin: `http://127.0.0.1:8080/admin`

#### Opsi B — XAMPP / Laragon (Apache)
1. Letakkan folder `tugas` di dalam `htdocs/tugas` (XAMPP) atau `www/tugas` (Laragon).
2. Pastikan `mod_rewrite` Apache aktif agar URL bersih (`/tugas/project/PRJ001`, `/tugas/admin`) berfungsi — atau akses langsung `http://localhost/tugas/index.html` dan `http://localhost/tugas/admin.html`.

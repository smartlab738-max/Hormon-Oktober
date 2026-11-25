# Hormon-Oktober + Lapi Engineering — Autosave aman tanpa input PAT di website

**Repository tetap:** `smartlab738-max/Hormon-Oktober` (`main`).

Paket dikembangkan dari ZIP `Hormon-Oktober-main.zip` dan `Grafik_Lapi_2_Engineering_FULL.zip`. BMS lama tidak diganti oleh template baru: kode dashboard BMS tetap menjadi `index.html` pada root; dashboard Engineering Lapi ditambahkan ke folder `lapi/`.

## Situs setelah dipublikasikan

- **BMS Hormon**: `https://smartlab738-max.github.io/Hormon-Oktober/`
- **Lapi Engineering**: `https://smartlab738-max.github.io/Hormon-Oktober/lapi/`
- **BMS JSON per bulan**: `bms-data/2026-09.json`, `2026-10.json`, `2026-11.json`, dst.
- **Lapi JSON**: `lapi/rekap-data/rekap-listrik.json`

## Perubahan untuk autosave

1. Form input token GitHub pada frontend BMS telah dihapus. Nama repository dan path sudah tetap dalam Worker.
2. Backend Cloudflare Worker menaruh PAT hanya pada **Secret** `GITHUB_TOKEN`, bukan di HTML/JS publik.
3. Masuk dengan kata sandi editor **sekali per sesi** (maksimum 30 hari di browser yang sama). Sesi bisa dibatalkan dengan Keluar.
4. **BMS:** setelah impor PDF/restore, edit per panel+timestamp disimpan sebagai draf IndexedDB dan dikirim otomatis sekitar **12 detik** setelah perubahan terakhir. Terdapat tombol Simpan Sekarang.
5. **Lapi:** editor per jam, impor Excel, grafik kontinu dan tren per jam tetap tersedia, beserta autosave setelah perubahan dengan jeda sekitar **15 detik**.
6. Backend BMS memakai *per-reading change operations*, menolak konflik (409), bukan menimpa seluruh arsip bulanan. Backend Lapi memakai validasi SHA untuk satu file besar.
7. Browser menampilkan status tersimpan/gagal. Jika offline atau login berakhir, draf lokal tidak langsung dibuang.

**Hal yang perlu dilakukan satu kali:** deploy Cloudflare Worker, simpan tiga Secret di Cloudflare, set URL Worker pada `storage-config.js` (alamat URL publik Worker bukan credential), lalu upload kode. Tidak perlu mengisi repo/path/PAT di UI setiap kali memakai dashboard.

**Jangan menggunakan PAT yang sudah pernah dikirim di percakapan.** Revoke token tersebut dan buat token baru yang izin aksesnya hanya untuk repository yang diperlukan.

## Mulai pemasangan

Baca [docs/PANDUAN_SETUP_AUTOSAVE.md](docs/PANDUAN_SETUP_AUTOSAVE.md). Simpan backup database live sebelum mengunggah. Jangan sembarang overwrite folder `bms-data/` atau `lapi/rekap-data/` dari ZIP karena file GitHub aktif mungkin memuat koreksi yang lebih baru.

## Status pengujian

Lihat `docs/HASIL_PENGUJIAN.md`. Worker diuji dengan **mock GitHub API** untuk create/update/duplicate/konflik; JavaScript lolos pemeriksaan sintaks dan fungsi antrean edit diuji terisolasi. **Belum terpasang pada akun Cloudflare/GitHub live dan belum diuji sinkronisasi internet sungguhan.** Browser headless pada sesi pengujian ini diblokir oleh kebijakan administrator, jadi pengujian end-to-end UI belum dapat diklaim.

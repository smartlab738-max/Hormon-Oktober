# Panduan instalasi autosave (sekali saja)

## 0. Keamanan token yang sudah dibagikan

Token GitHub yang pernah diketik di percakapan harus **dicabut (Revoke)** melalui https://github.com/settings/tokens. Buat **fine-grained PAT BARU** hanya untuk repository `smartlab738-max/Hormon-Oktober`, dengan izin `Repository permissions > Contents > Read and write`. Jangan kirim token yang baru ke chat dan jangan simpan pada file kode atau GitHub Actions logs.

## 1. Backup file di repository live

Repo: https://github.com/smartlab738-max/Hormon-Oktober · branch `main`.

Simpan salinan `index.html`, seluruh `bms-data/*.json`, dan (jika sudah ada) folder `lapi/`. File bulanan dalam ZIP adalah **snapshot**, bukan jaminan data terkini. Jika live punya tambahan/hasil koreksi, jangan ditimpa dengan file lama.

## 2. Buat Cloudflare Worker

Pilihan A (Wrangler):

1. Masuk ke akun Cloudflare.
2. Buka terminal pada folder `worker/` di paket.
3. Jalankan `npx wrangler login` lalu `npx wrangler deploy`. `wrangler.toml` menetapkan nama Worker `hormon-oktober-autosave`.
4. Set Secret dengan perintah berikut (ketik nilainya langsung ketika diminta, jangan ditaruh di command history):

   ```bash
   npx wrangler secret put GITHUB_TOKEN
   npx wrangler secret put EDITOR_PASSWORD
   npx wrangler secret put SESSION_SECRET
   ```

   Gunakan password editor yang kuat dan secret sesi acak berukuran panjang, misalnya hasil generator password. **Jangan memakai PAT yang sudah dibocorkan ke chat.**

Pilihan B: di Cloudflare Dashboard, buat Worker dari file `worker/worker.js`, lalu pada Settings → Variables and Secrets tambahkan tiga variabel tadi sebagai **Secret**, bukan plaintext.

Worker dibuat dengan repository dan tujuan tetap:

```
Repository: smartlab738-max/Hormon-Oktober
Branch: main
BMS: bms-data/YYYY-MM.json
Lapi: lapi/rekap-data/rekap-listrik.json
Website origin: https://smartlab738-max.github.io
```

Cek URL Worker baru lewat browser: `https://NAMA-WORKER.SUBDOMAIN.workers.dev/api/health` harus mengembalikan `ok:true`, `repo:smartlab738-max/Hormon-Oktober`, `configured:true`. Jangan menebak subdomain; gunakan URL hasil deploy akun sendiri.

**Tambahkan pembatasan login Cloudflare WAF/Access/rate limiting untuk penggunaan produksi.** Password login sendiri bukan pengganti kontrol brute-force.

## 3. Sambungkan website ke Worker (satu kali)

Edit satu baris file `storage-config.js`:

```javascript
window.SAFE_STORAGE_API_URL = 'https://NAMA-WORKER.SUBDOMAIN.workers.dev';
```

Hanya URL Worker; ini **bukan token** dan aman berada pada frontend. Jangan menambahkan `/api/health` pada URL. Tidak perlu mengubah nama repository atau path database.

## 4. Upload ke repository

Untuk pemasangan awal, upload ke root repository `Hormon-Oktober`:

- `index.html` dan `storage-config.js` (ganti tampilan lama; backup dulu)
- `lapi/index.html` dan `lapi/excel-reader.js`
- `lapi/rekap-data/rekap-listrik.json` **hanya bila path belum ada**, atau setelah membandingkan data live dengan database Excel gabungan
- **JANGAN overwrite** `bms-data/YYYY-MM.json` yang sudah ada. File JSON BMS di ZIP bisa dipakai mengisi file yang masih belum ada setelah diperiksa.

Folder `worker/` adalah sumber backend. **Jangan** menganggap mengunggah `worker.js` ke GitHub Pages akan menjalankan API; tetap wajib deploy Cloudflare Workers.

Jika menggunakan GitHub Pages dari `main` root, akses:

- `https://smartlab738-max.github.io/Hormon-Oktober/` (BMS)
- `https://smartlab738-max.github.io/Hormon-Oktober/lapi/` (Engineering Lapi)

## 5. Menggunakan autosave

- Buka dashboard BMS → **Akun Editor & Penyimpanan Otomatis** → masukkan **kata sandi editor**, bukan GitHub PAT → **Masuk Editor**.
- Setelah berhasil, PDF/restore yang mengubah data otomatis diantrikan untuk sinkronisasi sekitar 12 detik. Status menampilkan berhasil/gagal. Bila perlu gunakan **Simpan Sekarang**.
- Buka dashboard Lapi (tautan **Lapi Engineering**) pada browser yang sama. Sesi editor dipakai bersama. Edit data atau impor Excel; autosave Lapi sekitar 15 detik setelah data berubah.
- Sesi akan berakhir setelah maksimum 30 hari, saat logout, atau jika data browser dihapus. Saat itu Anda perlu login ulang memakai kata sandi editor, **tidak pernah PAT**.
- **Autosave hanya berjalan saat halaman aktif/terbuka dan koneksi tersedia.** Jika pengiriman gagal, simpan juga backup JSON bila diperlukan. Saat online lagi, periksa indikator status dan klik Simpan Sekarang jika belum berhasil.

## 6. Jika server menolak atau terjadi konflik

- **401:** sesi editor kedaluwarsa → login editor ulang.
- **403:** Origin GitHub Pages tidak cocok (pengujian dari domain lain tidak didukung tanpa mengubah ALLOWED_ORIGIN pada Worker).
- **404:** file Lapi belum ada, atau path salah → upload file ke path di atas.
- **409:** data di GitHub berubah sejak draf dibuat → **jangan timpa**. Unduh cadangan, bandingkan angka dan impor ulang perubahan yang sah setelah memuat data live.
- **413:** permintaan terlalu besar → simpan/impor per batch lebih kecil.
- **500/502/503:** periksa koneksi Worker, Secrets, hak Contents Write, dan respons GitHub. Draf lokal dipertahankan.

## 7. Backup/restore

Gunakan **Backup Data JSON** di BMS atau **Unduh JSON** pada Lapi. Restore menulis draf baru, belum otomatis terbit bila login/server gagal. Pastikan data yang direstore tidak lebih lama dibanding live.

## Catatan: data & satuan tidak digabungkan

BMS memiliki 13 sensor dan `[Vavg (V), Iavg (A), Ptot (kW), Edel (kWh), Freq (Hz), PF (CosQ)]` dalam JSON bulanan. Lapi merupakan 15 panel stand meter dari Excel, tersimpan pada JSON berbeda. Perhitungan dan satuannya tidak disamakan secara diam-diam.

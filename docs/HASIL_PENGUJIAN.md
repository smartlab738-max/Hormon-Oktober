# Pengujian versi autosave — 25 November 2026

| Pengujian | Hasil | Bukti/lingkup |
|---|---|---|
| Sintaks `worker/worker.js` | LULUS | `node --check` |
| Sintaks JS inline BMS `index.html` | LULUS | ekstraksi `<script>` lalu `node --check` |
| Sintaks JS inline Lapi `lapi/index.html` | LULUS | ekstraksi `<script>` lalu `node --check` |
| API `health`, alamat repo dan path tetap | LULUS | Node Worker dengan mock GitHub API |
| Login editor salah/benar, token sesi | LULUS | Node Worker dengan mock GitHub API |
| Penyimpanan BMS tanpa autentikasi ditolak | LULUS | HTTP 401 dalam mock |
| Tambah pembacaan BMS per jam baru | LULUS | mock GitHub Contents PUT |
| Retry idempotent (tidak membuat pembacaan duplikat) | LULUS | operasi yang sama tidak menulis ulang |
| Koreksi BMS saat nilai awal cocok | LULUS | compare-and-swap per timestamp |
| Konflik perubahan orang lain | LULUS | HTTP 409, tidak menimpa data remote |
| Input timestamp atau nama panel berbahaya | LULUS | HTTP 400 |
| Baca dan simpan database Lapi sesuai SHA | LULUS | baca, PUT, konflik SHA mock |
| Antrean perubahan BMS setelah edit | LULUS | logika frontend dites terisolasi di Node |
| Kegagalan jaringan mempertahankan draf BMS | LULUS | logika frontend dites terisolasi di Node |
| Browser end-to-end saat sesi ini | **BELUM TERVERIFIKASI** | Chromium terpasang tetapi kebijakan browser `URLBlocklist:*` memblokir navigasi otomatis |
| Penyimpanan GitHub repository asli | **BELUM TERVERIFIKASI** | Tidak ada Cloudflare Worker + Secret baru yang sudah di-deploy/dikonfirmasi |
| Akses dari beberapa perangkat bersama | **BELUM TERVERIFIKASI** | Perlu tes pada deployment asli, termasuk konflik live |

## Batasan penting

- Hasil *mock* tidak berarti GitHub benar-benar sudah menyimpan data. Situs online belum diubah.
- GitHub Pages saja tidak dapat menyimpan rahasia server; Worker harus diaktifkan dulu.
- Backend password perlu pembatasan percobaan login lewat Cloudflare Access/WAF/rate limiting pada deployment publik.
- Data PDF baru hanya terbaca bila PDF berisi teks (bukan scan tanpa OCR), sesuai reader BMS lama.
- Cadangan database live wajib dibuat sebelum upload data snapshot dari ZIP.

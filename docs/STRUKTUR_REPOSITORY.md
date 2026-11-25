# Struktur repository tujuan

```
Hormon-Oktober/                       (GitHub Pages, branch main)
├── index.html                        Dashboard BMS asli, ditambah autosave
├── storage-config.js                 URL Worker (publik), diisi SEKALI
├── bms-data/
│   ├── 2026-09.json                  snapshot data asli; jangan timpa live sembarangan
│   ├── 2026-10.json
│   └── 2026-11.json
├── lapi/
│   ├── index.html                    Dashboard Engineering Lapi
│   ├── excel-reader.js               Import 17 sheet Excel
│   ├── rekap-data/
│   │   └── rekap-listrik.json         Data per jam 15 panel
│   ├── AUDIT-380-SEL-BERBEDA.csv
│   ├── REKAP-SEMUA-JAM.csv
│   ├── sources/                       Excel sumber
│   └── docs/                          Dokumentasi dari paket sebelumnya
├── worker/                            KODE SUMBER Cloudflare Worker
│   ├── worker.js                      API aman: BMS, Lapi, editor
│   └── wrangler.toml
└── docs/
```

## Endpoint Worker

- `GET /api/health` status konfigurasi, repo dan path, tanpa informasi secret
- `POST /api/login` tukar kata sandi editor menjadi token sesi HMAC 30 hari
- `GET /api/bms/month/YYYY-MM` baca database BMS bulanan
- `POST /api/bms/apply` patch perubahan satu panel+timestamp per operasi (login wajib)
- `GET /api/db` baca database Engineering Lapi termasuk SHA
- `POST /api/save` simpan database Engineering Lapi dengan SHA (login wajib)

Data BMS dan Lapi **tidak digabung** karena parameter dan satuan berbeda. Sekalipun berada di repository sama, masing-masing dashboard mengolah JSON sendiri.

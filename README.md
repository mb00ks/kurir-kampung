# Kurir Kampung

Game 3D di browser: antar paket naik motor bebek keliling kampung sebelum waktu habis.
Dibuat dengan Three.js, tanpa proses build untuk versi online.

Ada dua kampung. Kampung Sawah terbuka sejak awal, Kampung Nelayan dibuka dengan uang tabungan.

## Susunan

| Lokasi | Isi |
|---|---|
| `public/index.html` | Tampilan dan menu |
| `public/style.css` | Gaya tampilan |
| `public/game.js` | Kode game |
| `public/musik.js` | Lagu latar, disintesis di browser |
| `public/vendor/` | Three.js dan font, beserta lisensinya |
| `netlify/functions/skor.mts` | Server papan skor (`/api/skor`) |
| `netlify/database/migrations/` | Susunan tabel database |
| `tests/` | Uji otomatis server skor |
| `build.py` | Pembuat versi satu file |

## Mengubah permainan

Pengaturan ada di bagian atas `public/game.js`:

- `CFG`: waktu, kecepatan, jumlah ayam, gerobak, dan motor lain
- `BONUS`: tambahan bayaran saat hujan dan malam
- `PRICES`: harga upgrade bengkel
- `pasangGrafik` dan `awasi`: tingkat grafik dan penurunan otomatis
- `LANGKAH`: urutan dan teks panduan pemain baru
- `KOMBO`: pengali bayaran untuk paket mulus berturut-turut
- `PELUANG` dan `PELANGGAN`: seberapa sering pesanan khusus muncul, dan sifatnya
- `NELAYAN`: harga buka dan tambahan bayaran Kampung Nelayan
- `MISI` dan `HADIAH`: misi harian

Kalau bayaran per paket dinaikkan, sesuaikan `MAX_PER_PAKET` di `netlify/functions/skor.mts`,
supaya skor yang sah tidak ditolak.

## Menjalankan

Buka `public/index.html` di browser. Papan skor hanya berfungsi di Netlify atau lewat `netlify dev`.

Versi satu file untuk dimainkan tanpa internet (hasilnya di `dist/`):

    python3 build.py

Uji server skor (butuh Node.js 22.18 atau lebih baru):

    npm install
    npm test

## Menayangkan

Situs berjalan di Netlify. Folder yang tayang hanya `public/`, sesuai `netlify.toml`.
Jangan mengunggah satu file HTML langsung ke situs, karena papan skornya akan hilang.

File migrasi yang sudah pernah tayang tidak boleh diubah atau dihapus. Untuk mengubah tabel,
tambahkan file migrasi baru dengan awalan tanggal yang lebih baru.

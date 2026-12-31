# Pindah Jari

Satu chord gitar punya banyak bentuk. Pindah Jari membaca chord dari sebuah lagu, lalu memilih satu bentuk untuk tiap chord supaya total perpindahan jari di lagu itu paling ringan. Setelah itu ia membuat latihan dari perpindahan yang paling berat.

*Pindah Jari picks one guitar voicing per chord so that finger movement across a whole song is as small as possible, then builds practice drills from the hardest changes. Built with React 19 and TypeScript; runs offline, with no server.*

**[Coba demonya](https://ghilbranrafif.github.io/pindah-jari/)** dari laptop, lalu klik "Coba lagu contoh". Tidak perlu mendaftar.

![Lembar lagu dengan bentuk chord pilihan di samping](docs/img/lagu.png)

## Yang bisa dilakukan

- Mengimpor lagu dari PDF chord, teks tempel, atau halaman Ultimate Guitar yang sedang kamu buka.
- Memilih bentuk chord menurut gaya: Mudah (menghindari barre), Efisien, atau Suara penuh.
- Mencoba capo fret 0 sampai 7 dan menunjukkan posisi yang lebih ringan.
- Menjelaskan tiap perpindahan: jari mana yang tetap, bergeser, atau pindah senar.
- Melatih pasangan chord dengan penghitung perpindahan per menit, dan bagian lagu dengan metronom yang temponya naik bertahap.
- Menggulir lirik otomatis saat bermain, termasuk mode panggung layar penuh.

| Latihan perpindahan | Mode panggung |
| --- | --- |
| ![Pasangan chord terberat dan penjelasan gerak jarinya](docs/img/latihan.png) | ![Lirik layar penuh dengan bentuk chord di samping](docs/img/panggung.png) |

## Bagian yang menarik secara teknis

- **Pencarian eksak, bukan tebakan.** [`search.ts`](src/core/optimizer/search.ts) memakai branch-and-bound. Tes membandingkan hasilnya dengan pencarian lengkap yang mencoba semua kombinasi.
- **Tiap bentuk chord diperiksa nadanya.** Bentuk yang memuat nada asing, kehilangan nada wajib, atau salah nada bass dibuang. Lihat [`validate.ts`](src/core/voicing/validate.ts).
- **Membaca PDF dari posisi, font, dan warna.** Kata "A" atau "Am" di dalam lirik tidak salah dibaca sebagai chord. Lihat [`layout.ts`](src/core/parser/layout.ts).
- **Logika inti terpisah dari tampilan.** Semua isi `src/core` adalah TypeScript murni yang bisa diuji tanpa browser.

Alasan di balik keputusan-keputusan itu ada di [docs/rancangan.md](docs/rancangan.md).

## Menjalankan

Butuh Node.js 22 ke atas.

```sh
npm ci
npm run app
```

Aplikasi terbuka di http://localhost:4173. Klik "Coba lagu contoh" kalau belum punya lembar chord. Dari Chrome atau Edge, aplikasi ini juga bisa dipasang dan dibuka tanpa internet.

## Tes

```sh
npm test                # logika inti: parser, kamus chord, optimizer
npm run test:e2e        # alur di browser; sekali saja: npx playwright install chromium
```

## Batasan

- Dirancang untuk layar laptop, tuning standar, dan permainan strumming. Fingerstyle belum didukung.
- Bobot "berat ringannya" perpindahan adalah perkiraan yang disetel lewat perbandingan, bukan hasil pengukuran pada pemain.
- Lagu disimpan hanya di browser penggunanya. Menghapus data situs juga menghapus lagunya.
- Proyek ini tidak berafiliasi dengan Ultimate Guitar. Aplikasi tidak pernah mengambil halaman dari sana; bookmark hanya membaca lagu yang sedang kamu buka. Lirik dan aransemen tetap milik pemegang haknya.

## Lisensi

[MIT](LICENSE)

# Rancangan Pindah Jari

## Masalahnya

Aplikasi chord biasanya menampilkan bentuk yang sama untuk semua lagu. Padahal bentuk yang enak bergantung pada chord sebelum dan sesudahnya: F yang mudah setelah C belum tentu mudah setelah Dm. Pindah Jari melihat seluruh lagu sekaligus.

## Memilih bentuk

Satu chord mendapat satu bentuk untuk seluruh lagu, karena bentuk yang berganti-ganti sulit dihafal. Yang dicari adalah jumlah terkecil dari:

- berat tiap bentuk (barre, rentang jari, kelingking, senar mati), dikali seberapa sering chord itu muncul
- berat tiap perpindahan (jari yang diangkat, digeser, atau ditaruh, dan pergeseran tangan), dikali seberapa sering perpindahan itu terjadi

Jari yang tetap di tempat membuat perpindahan lebih murah. Semua bobot ada di satu berkas, `src/core/optimizer/weights.ts`, dan dijaga oleh tes berbentuk "perpindahan A harus lebih ringan daripada B".

Pencariannya branch-and-bound: cabang yang sudah pasti lebih berat daripada hasil terbaik sementara tidak diteruskan. Hasilnya selalu sama untuk lagu yang sama. Pencarian dibatasi 50.000 simpul supaya lagu dengan sangat banyak chord tidak membekukan browser; kalau batas itu tercapai, hasilnya ditandai sebagai "terbaik sejauh ini", bukan optimum.

## Kamus chord

Bentuk disimpan sebagai pola yang bisa digeser, lalu diturunkan ke posisi lain. Setiap turunan diperiksa ulang:

- semua nada wajib chord harus berbunyi
- tidak boleh ada nada di luar chord
- nada terendah harus sesuai, termasuk untuk slash chord seperti G/B
- bentuknya harus bisa ditekan satu tangan

Chord tanpa bentuk yang lolos ditandai "belum ada bentuk terverifikasi". Aplikasi tidak menebak. Data `chords-db` hanya dipakai sebagai pembanding di tes.

## Membaca lembar chord

Di PDF, sebuah token dianggap chord hanya kalau hurufnya tebal monospace, namanya sah, dan seluruh barisnya berisi chord. Karena lebar hurufnya tetap, posisi chord terhadap suku kata dihitung dari koordinatnya.

Dari Ultimate Guitar, pengguna mengklik bookmark di halaman lagu yang sedang ia buka. Bookmark itu mengirim satu lagu lewat `postMessage`, dan aplikasi hanya menerima pesan dari alamat Ultimate Guitar. Lagu Pro dan Official ditolak.

## Penyimpanan

Tidak ada server. Lagu, pilihan bentuk, dan riwayat latihan disimpan di IndexedDB. Service worker hanya menyimpan berkas aplikasi supaya bisa dibuka tanpa internet.

## Lagu contoh

`tests/fixtures/lagu-contoh.pdf` dibuat oleh `npm run fixture`. Liriknya ditulis khusus untuk proyek ini, supaya tes impor bisa berjalan di mana saja tanpa membawa lirik berhak cipta.

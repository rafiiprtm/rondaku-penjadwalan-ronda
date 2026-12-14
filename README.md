# RondaKu: Sistem Penjadwalan Giliran Ronda Malam RT

RondaKu adalah aplikasi web untuk menyusun jadwal ronda malam RT secara otomatis. Tujuannya agar pembagian giliran merata, tidak menumpuk pada orang yang sama, dan bisa dilihat oleh pengurus maupun warga.



## Fitur

Aplikasi punya dua peran yang dipilih lewat tombol di bagian atas halaman.

**Pengurus**
- **Dashboard**: ringkasan bulan berjalan, kartu statistik, peringatan bila ada slot ronda yang kosong, dan indikator pemerataan giliran (selisih giliran terbanyak dan tersedikit, dengan target ≤ 1).
- **Jadwal**: tampilan kalender atau tabel. Pengurus dapat membuat ulang jadwal otomatis, mengubah petugas pada suatu malam secara manual, dan mencatat tukar giliran antara dua warga.
- **Peserta**: tambah, ubah, dan hapus warga peserta ronda, serta mengelola tanggal berhalangan tiap warga.
- **Pengaturan**: bulan dan tahun penjadwalan, jumlah petugas per malam (1 sampai 10), dan hari pelaksanaan ronda (setiap hari atau hari tertentu saja).
- **Riwayat**: catatan tukar giliran yang pernah dilakukan.

**Warga**
- Memilih identitasnya dari daftar warga, lalu melihat kartu "Halo, …" berisi nomor rumah, jumlah giliran, dan tanggal gilirannya bulan itu. Giliran milik warga yang dipilih ditandai "Giliran Anda" di kalender.
- Melihat Dashboard, Jadwal, dan Riwayat. Tab Peserta dan Pengaturan serta tombol pengubah jadwal hanya muncul untuk Pengurus.

Tombol **Reset Data Contoh** mengembalikan semua data ke data simulasi awal.

## Cara Kerja Penjadwalan

Penjadwalan bersifat deterministik: masukan yang sama selalu menghasilkan jadwal yang sama. Untuk setiap malam, tiap slot diisi dengan aturan berikut:

1. Hanya warga yang tidak berhalangan pada tanggal itu dan belum bertugas di malam yang sama yang menjadi kandidat.
2. Warga yang **tidak** bertugas pada malam sebelumnya didahulukan (menghindari ronda dua malam berturut-turut, selama masih ada pilihan lain).
3. Jika sama, didahulukan warga dengan **jumlah giliran paling sedikit** sejauh ini.
4. Jika masih sama, didahulukan warga yang **terakhir bertugas paling lama**.
5. Jika masih sama, dipakai urutan dalam daftar peserta.
6. Jika kandidat yang tersedia kurang dari jumlah petugas yang dibutuhkan, slot dibiarkan kosong dan aplikasi menampilkan peringatan. Aplikasi tidak memaksa menugaskan warga yang berhalangan.

Hasil perhitungan juga memuat statistik: giliran minimum dan maksimum per warga, selisihnya, jumlah malam terjadwal, total slot, slot terisi, dan slot kosong.

## Data Contoh

Saat pertama dibuka, aplikasi memuat data simulasi: 18 warga, jadwal November 2026, 2 petugas per malam, setiap hari, dan beberapa warga yang memiliki tanggal berhalangan. Label "RT 04 / RW 08" di header saat ini masih tertulis langsung di `index.html`.

## Struktur Berkas

```
index.html              Antarmuka dan struktur halaman
script.js               Logika aplikasi: data contoh, algoritma penjadwalan,
                        state + localStorage, dan render UI
test/scheduler.test.ts  Pengujian algoritma penjadwalan
package.json            Hanya berisi skrip "test" (tanpa dependensi)
vercel.json             Konfigurasi minimal untuk Vercel
```

Tidak ada langkah build: `index.html` dan `script.js` langsung disajikan apa adanya.

## Menjalankan Secara Lokal

Tidak perlu instalasi. Ada dua cara:

1. Buka `index.html` langsung di browser, atau
2. Jalankan server statis, lalu buka alamat yang muncul:
   ```bash
   python3 -m http.server 8000
   # buka http://localhost:8000
   ```

Koneksi internet diperlukan karena Tailwind CSS dimuat dari CDN (`cdn.tailwindcss.com`).

## Deploy ke Vercel

Karena situs ini statis, Vercel tidak perlu menjalankan build.

1. Push proyek ke GitHub:
   ```bash
   git init
   git add .
   git commit -m "RondaKu: versi awal"
   git branch -M main
   git remote add origin https://github.com/<username>/rondaku.git
   git push -u origin main
   ```
2. Di dashboard Vercel pilih **Add New → Project**, lalu impor repositori tersebut.
3. Biarkan **Framework Preset** pada *Other*, serta **Build Command** dan **Output Directory** kosong, lalu klik **Deploy**.

Setiap `git push` berikutnya ke branch `main` akan men-deploy ulang situs secara otomatis.

## Pengujian

Pengujian logika penjadwalan memakai test runner bawaan Node.js (Node.js 22 atau lebih baru; diuji pada 22.23):

```bash
npm test
```

Empat skenario diuji: hasil yang konsisten untuk masukan yang sama, selisih giliran ≤ 1 pada 18 warga selama 30 hari dengan 2 petugas per malam, tidak ada warga yang dijadwalkan pada tanggal berhalangan, dan peringatan ketika kandidat kurang dari kuota. Jika versi Node.js Anda belum bisa menjalankan berkas `.ts` secara langsung, gunakan `npx tsx --test test/scheduler.test.ts`.

> Catatan: berkas tes memakai salinan fungsi `generateSchedule`, bukan mengimpor langsung dari `script.js`. Jika algoritma di `script.js` diubah, salinan di tes perlu disamakan secara manual.

## Penyimpanan Data

Semua data disimpan di `localStorage` browser dengan awalan `rondaku_`: `participants`, `unavailable`, `settings`, `schedule`, `warnings`, `swap_history`, `role`, dan `selected_resident`. Menghapus data situs di browser, atau menekan Reset Data Contoh, akan mengembalikan data awal.



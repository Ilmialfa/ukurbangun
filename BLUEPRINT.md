# BLUEPRINT — UKURBANGUN (`.ukur`)

**Bahasa Gambar Kerja Arsitektur Deklaratif & Penghitung Bahan Bangunan Rumah Rakyat**  
Oleh M. Ilmi Alfaridzi (`@Ilmialfa`)

---

## 1. Visi Produk & Diferensiasi Mutlak

Saat warga membangun rumah tumbuh tipe 36/45, merenovasi kamar kos, membuka warung ruko kecil, membangun mushola kampung, atau merancang posyandu desa secara swakelola bersama tukang harian, dua kerugian finansial dan teknis paling sering terjadi:

1. **Ketiadaan Gambar Kerja Berskala `1:100`:** Tukang bekerja hanya dari coretan tangan di kertas rokok/kardus sehingga bukaan pintu bertabrakan, kamar mandi kurang ventilasi, dan posisi dinding meleset puluhan sentimeter.
2. **Pemborosan & Ketidakakuratan Belanja Material:** Pemilik rumah kesulitan menerjemahkan denah ruang ke jumlah pasti batu bata merah vs bata ringan Hebel, jumlah batang besi beton pokok $\varnothing 10\text{mm}$ dan begel $\varnothing 8\text{mm}$, sak semen, kubikasi pasir, luas atap miring, hingga dus keramik.

**UKURBANGUN (`.ukur`)** menyatukan keduanya dalam satu bahasa deklaratif presisi milimeter bulat (`int32 mm`):
- **Spatial Constraint Floorplan Solver:** Pengguna cukup mendeklarasikan ukuran ruang dan hubungan spasial alami (`TIMUR`, `BARAT`, `UTARA`, `SELATAN`, `SEJAJAR_ATAS`, `SEJAJAR_KIRI`, `TERPUSAT_X`, `TERPUSAT_Y`), bukan koordinat piksel mentah.
- **Deduplikasi Dinding & Pipa Steiner Rektilinear:** Menghitung panjang dinding tanpa penghitungan ganda di dinding sekutu, serta menyusun jalur pipa air bersih & air kotor terpendek ke semua ruang basah.
- **Auditor SNI Rumah Sehat & Tabrakan Pintu:** Mengecek otomatis rasio pencahayaan/penghawaan alami jendela terhadap luas lantai ($\ge 10\%$ untuk ruang huni, $\ge 5\%$ untuk kamar mandi/gudang), lebar minimum pintu, serta tabrakan antar daun pintu.
- **Estimator Material SNI Real-Time & Ekspor Industri `.DXF` R12:** Menghitung seluruh RAB material toko bangunan (Bata Merah vs Hebel) dan menghasilkan berkas ASCII AutoCAD `.DXF` asli beserta lembar gambar kerja A4 skala `1:100`.

---

## 2. Arsitektur Sistem & Struktur Direktori

```text
05-ukurbangun/
├── BLUEPRINT.md
├── README.md
├── CHANGELOG.md
├── LICENSE
├── package.json
├── tsconfig.json
├── tsconfig.cli.json
├── tsconfig.test.json
├── vite.config.ts
├── vercel.json
├── index.html
├── grammar/
│   └── ukur.ebnf
├── bin/
│   └── ukur.mjs
├── examples/
│   ├── 01-rumah-tumbuh-tipe-36.ukur
│   ├── 02-renovasi-kamar-kos.ukur
│   ├── 03-warung-ruko-1-lantai.ukur
│   ├── 04-mushola-kampung-8x8.ukur
│   └── 05-posyandu-desa.ukur
├── src/
│   ├── core/
│   │   ├── types.ts
│   │   ├── parser.ts
│   │   ├── solver.ts
│   │   ├── plumbing.ts
│   │   ├── sni-audit.ts
│   │   ├── rab.ts
│   │   ├── dxf.ts
│   │   ├── compiler.ts
│   │   ├── index.ts
│   │   └── exporters/
│   │       └── blueprint-svg.ts
│   ├── presets/
│   │   └── index.ts
│   ├── cli/
│   │   └── main.ts
│   └── web/
│       ├── style.css
│       ├── url-state.ts
│       ├── renderers.ts
│       └── main.ts
├── tests/
│   ├── solver-geometry.test.ts
│   ├── plumbing-sni.test.ts
│   ├── rab-dxf.test.ts
│   ├── presets-exporters.test.ts
│   ├── cli.test.ts
│   └── anti-slop.test.ts
└── scripts/
    └── publish.ps1
```

---

## 3. Spesifikasi Matematika, Geometri & Kasus Ekstrem

### 3.1 Aritmatika Koordinat Bilangan Bulat Milimeter (`int32 mm`)
Seluruh koordinat ruang $(x, y)$, dimensi $(w, h)$, ketebalan dinding ($150\text{mm}$), lebar bukaan pintu/jendela, dan jalur pipa diproses dalam bilangan bulat milimeter (`Math.round(...)`) sehingga meniadakan celah akibat *floating-point drift*.

### 3.2 Pemecah Kendala Spasial & Deduplikasi Dinding
1. Ruang jangkar `LETAK id DI (x, y)` ditetapkan lebih dulu.
2. Kendala biner diselesaikan secara iteratif (`<= N^2` langkah):
   - `<A> TIMUR <B>`: $x_A = x_B + w_B$
   - `<A> BARAT <B>`: $x_A = x_B - w_A$
   - `<A> SELATAN <B>`: $y_A = y_B + h_B$
   - `<A> UTARA <B>`: $y_A = y_B - h_A$
   - `SEJAJAR_ATAS`: $y_A = y_B$, `SEJAJAR_BAWAH`: $y_A + h_A = y_B + h_B$
   - `SEJAJAR_KIRI`: $x_A = x_B$, `SEJAJAR_KANAN`: $x_A + w_A = x_B + w_B$
   - `TERPUSAT_X`: $x_A = x_B + \lfloor(w_B - w_A)/2\rfloor$, `TERPUSAT_Y`: $y_A = y_B + \lfloor(h_B - h_A)/2\rfloor$
3. Seluruh kotak batas dinormalisasi ke titik asal $(0, 0)$. Tumpang tindih antar ruang ($\text{luas irisan} > 0$) menghasilkan galat `UKR-G001`. Siklus/ruang menggantung menghasilkan `UKR-G002`.
4. **Deduplikasi Segmen Dinding:** Tepi horizontal & vertikal seluruh ruang digabungkan per sumbu koordinat menggunakan penggabungan interval beririsan (*interval merging*), sehingga dinding pembatas antara dua ruang bertetangga hanya dihitung **1 kali** (`shared = true`).

### 3.3 Jaringan Pipa Pohon Steiner Rektilinear & Volume SNI
- Dari titik `SUMBER_AIR (x_s, y_s)`, dihitung batang induk vertikal/horizontal terdekat (*Hanan-grid rectilinear Steiner trunk*) menuju titik pusat seluruh ruang basah (`titik_air: ya`), menghasilkan panjang total pipa air bersih (`PVC ½"`) dan buangan (`PVC 3"`).
- Rumus SNI Material:
  - Luas bersih dinding: $A_{\text{dinding}} = L_{\text{total dinding}} \times H_{\text{tinggi}} - \sum A_{\text{pintu}} - \sum A_{\text{jendela}}$.
  - Bata Merah: $70\text{ bh/m}^2$ vs Hebel AAC: $8.33\text{ bh/m}^2$.
  - Besi beton sloof/kolom/ring balok: panjang tulangan pokok $\varnothing 10\text{mm}$ ($4\text{ lajur} / 12\text{m per batang}$) dan begel $\varnothing 8\text{mm}$ (jarak $150\text{mm}$).
  - Atap miring: $A_{\text{atap}} = \frac{(W_{\text{bangunan}} + 2\cdot 800\text{mm})(H_{\text{bangunan}} + 2\cdot 800\text{mm})}{\cos \theta}$.

### 3.4 Daftar 12 Kasus Ekstrem (Edge Cases)
1. Tumpang tindih sebagian maupun total dua ruang (`UKR-G001`).
2. Ruang tanpa kendala jangkar maupun siklus kendala saling menunjuk (`UKR-G002`).
3. Tabrakan ayunan dua daun pintu yang jaraknya berdekatan (`UKR-G003`).
4. Dinding sekutu (*shared wall*) di antara dua ruang agar tidak dihitung dua kali dalam RAB semen & bata.
5. Pengurangan luas bukaan pintu & jendela agar tidak pernah menghasilkan luas dinding negatif (`Math.max(0, ...)`).
6. Kemiringan atap $0^\circ$ (dak beton datar, $\cos 0^\circ = 1$) vs $30^\circ$ vs $45^\circ$.
7. Konversi satuan campuran `3m`, `3.5m`, `350cm`, `3500mm` menjadi `int32 mm` eksak.
8. Audit SNI rasio jendela $< 10\%$ pada kamar tidur/ruang kerja (`UKR-S001`).
9. Lebar daun pintu di bawah batas minimal SNI (`< 700mm` toilet / `< 800mm` huni) (`UKR-S002`).
10. Bangunan tanpa ruang basah (pipa air = 0 meter, tidak error).
11. Berkas DXF R12 harus valid memuat seksi `HEADER`, `TABLES` (`LAYER`), `ENTITIES` (`LINE`, `ARC`, `TEXT`), dan `EOF`.
12. Tampilan layar ponsel `375px` menjaga seluruh tabel RAB dan pratinjau SVG tanpa luapan horizontal halaman.

---

## 4. Desain Visual & Tipografi (Mazhab Kertas Kalkir & Rapidograph)

- **Latar Utama:** `#F9FAF8` (kertas kalkir bersih), sekunder `#F0F2EE`, garis tipis `#DCE1DA`.
- **Tinta Rapidograph ISO:** Hitam presisi `#111312` (`0.70mm` dinding potong, `0.35mm` pintu/jendela, `0.18mm` garis ukur), abu teknik `#4B524E`, biru pipa air bersih `#1A4F7A`, terakota air kotor `#8C2D19`.
- **Tipografi:** `Archivo Narrow` + `JetBrains Mono` (`font-variant-numeric: tabular-nums`), etiket gambar teknik kaku $90^\circ$ (`border-radius: 0`), nol `box-shadow`, nol gradien.

---

## 5. Strategi Infrastruktur Rp 0 ($0 Forever)

Seluruh mesin pemecah kendala spasial, perutean pipa Steiner, perhitungan SNI RAB, generator DXF R12, renderer SVG, dan Web Studio berjalan 100% statis di sisi klien tanpa server atau basis data berbayar.

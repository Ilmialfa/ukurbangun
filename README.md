# UKURBANGUN (`.ukur`)

**Bahasa Gambar Kerja Arsitektur Deklaratif & Penghitung Bahan Bangunan Rumah Rakyat**

UKURBANGUN mengompilasi spesifikasi denah berbahasa Indonesia (`.ukur`) dengan aritmetika **integer milimeter** (`int32 mm`) menjadi gambar kerja berskala **1:100** dengan etiket ISO 90°, **Daftar Material SNI / RAB** (Bata Merah vs Hebel AAC, besi tulangan Ø10mm/Ø8mm, semen, atap miring $A/\cos\theta$, keramik, pipa & kabel), dan berkas vektor standar industri **AutoCAD `.DXF` R12 (`AC1009`)**.

- **Studio Web ($0 / 100% client-side)**: [https://ukurbangun.vercel.app](https://ukurbangun.vercel.app)
- **CLI Lokal (`ukur`)**: kompilasi batch, audit SNI Rumah Sehat, estimasi material, ekspor DXF R12, dan lembar cetak A4 siap print.

---

## Mengapa UKURBANGUN Dibuat

Pembangunan rumah swakelola, renovasi kamar kos, mushola kampung, maupun ruko mikro di Indonesia masih sering berawal dari sketsa tangan tanpa skala atau gambar berbayar dari perangkat lunak CAD berat:
1. Kesalahan koordinat manual menyebabkan ruang saling bertumpuk, dinding pembatas terhitung ganda dalam anggaran bahan, atau daun pintu saling bertabrakan.
2. Tukang dan pemilik rumah sering kesulitan menerjemahkan luas bersih menjadi jumlah **batang besi, sak semen, lembar hebel, dan pipa air**.
3. Standar **SNI Rumah Sehat** (luas jendela minimum >= 10% untuk ruang huni, >= 5% untuk kamar mandi, dan lebar pintu minimum) terlewat sampai rumah telanjur dibangun.

UKURBANGUN memecahkan seluruh rantai tersebut dalam satu berkas teks kecil yang dapat dibagikan lewat tautan URL terkompresi maupun dijalankan lewat terminal.

---

## Fitur Teknik Inti

1. **Aritmetika Integer Milimeter (`int32 mm`)**
   - Setiap input (`3m`, `300cm`, `3000mm`, `30deg`) dinormalisasi saat parsing ke bilangan bulat milimeter agar terhindar dari *floating-point drift* pada sudut dinding atau kalkulasi luas.
2. **Spatial Constraint Solver Deklaratif**
   - Mendukung penempatan relatif (`TIMUR`, `BARAT`, `UTARA`, `SELATAN`), perataan tepi (`SEJAJAR_ATAS`, `SEJAJAR_BAWAH`, `SEJAJAR_KIRI`, `SEJAJAR_KANAN`), dan pemusatan (`TERPUSAT_X`, `TERPUSAT_Y`).
   - Melakukan **deduplikasi dinding bersama (`shared walls`)** agar dinding interior tidak terhitung dua kali di RAB maupun DXF.
   - Mendeteksi otomatis ruang tumpang tindih (`UKR-G001`), siklus/kendala tak terselesaikan (`UKR-G002`), dan benturan ayunan daun pintu (`UKR-G003`).
3. **Router Pipa Air Steiner Rektilinear (Hanan Trunk)**
   - Menghitung jaringan pipa air bersih (PVC 3/4") dan air buangan (PVC 4") dari `SUMBER_AIR` ke seluruh ruang bertanda `titik_air: ya` melalui median ortogonal yang hemat panjang pipa.
4. **Audit SNI Rumah Sehat & Kalkulator Material SNI (RAB)**
   - Memeriksa rasio bukaan jendela (`>= 10%` ruang huni, `>= 5%` kamar mandi — `UKR-S001`) serta lebar daun pintu (`>= 800mm` / `>= 700mm` — `UKR-S002`).
   - Membandingkan kebutuhan bahan **Bata Merah** (70 bh/m²) vs **Hebel AAC** (8,33 bh/m²) lengkap dengan semen, pasir, batu kali, split beton, besi pokok Ø10mm & begel Ø8mm, luas atap miring $A/\cos\theta$, keramik, dan kabel NYM.
5. **Ekspor AutoCAD `.DXF` R12 & Cetak Kertas A4 (1:100)**
   - Menghasilkan `.dxf` ASCII valid (`AC1009`, `$INSUNITS = 4` mm, layer terpisah: `DINDING`, `PINTU`, `JENDELA`, `TEKS`, `DIMENSI`, `PIPA_BERSIH`, `PIPA_KOTOR`, `TITEL`) yang dapat langsung dibuka di LibreCAD, QCAD, maupun AutoCAD.

---

## Contoh Singkat `.ukur`

```ukur
BANGUNAN "Rumah Tumbuh Tipe 36" {
  tipe: "Rumah Tinggal Swakelola"
  dinding: "hebel"
  tebal_dinding: 150mm
  tinggi_dinding: 3200mm
  sudut_atap: 30deg
  skala: "1:100"
}

RUANG tamu "Ruang Tamu & Keluarga" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
  pintu: utara 900mm 400mm
  jendela: utara 1000mm 1600mm
}

RUANG km "Kamar Mandi" {
  lebar: 1200mm
  panjang: 1500mm
  jenis: mandi
  titik_air: ya
  pintu: barat 700mm 350mm
  jendela: selatan 400mm 400mm
}

LETAK tamu DI (0, 0)
km TIMUR tamu
km SEJAJAR_ATAS tamu
SUMBER_AIR (1500mm, 4500mm)
```

---

## Pemakaian CLI & Pengembangan Lokal

**Prasyarat:** Node.js >= 20, npm. Nol dependensi runtime pihak ketiga pada inti compiler maupun CLI.

```bash
git clone https://github.com/Ilmialfa/ukurbangun.git
cd ukurbangun
npm install
npm test
```

Menjalankan CLI secara langsung:

```bash
node ./bin/ukur.mjs contoh
node ./bin/ukur.mjs periksa examples/01-rumah-tumbuh-tipe-36.ukur
node ./bin/ukur.mjs rab examples/01-rumah-tumbuh-tipe-36.ukur --dinding bata_merah
node ./bin/ukur.mjs dxf examples/01-rumah-tumbuh-tipe-36.ukur -o denah.dxf
node ./bin/ukur.mjs cetak examples/01-rumah-tumbuh-tipe-36.ukur -o gambar-kerja-a4.html
```

Menjalankan Studio Web pengembangan:

```bash
npm run dev
```

---

## Struktur Proyek

```text
05-ukurbangun/
├── bin/ukur.mjs               # Entrypoint CLI (nol dependensi runtime)
├── examples/                  # 5 preset bangunan nyata Indonesia (.ukur)
├── grammar/ukur.ebnf          # Tata bahasa formal EBNF (.ukur)
├── src/
│   ├── core/                  # Parser, solver mm, router pipa, audit SNI, RAB, DXF, SVG A4
│   ├── presets/               # 5 templat denah autentik Indonesia
│   ├── cli/                   # Runner perintah terminal
│   └── web/                   # Studio Web Rapidograph kertas kalkir (#F9FAF8)
├── tests/                     # 6 suite pengujian otomatis node:test
└── BLUEPRINT.md               # Spesifikasi teknik lengkap & strategi edge case
```

---

## Lisensi & Pembuat

MIT License — lihat [LICENSE](./LICENSE).
Dikembangkan oleh **M. Ilmi Alfaridzi** ([@Ilmialfa](https://github.com/Ilmialfa)).

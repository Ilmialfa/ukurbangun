export interface UkurPreset {
  id: string;
  label: string;
  summary: string;
  source: string;
}

export const UKUR_PRESETS: UkurPreset[] = [
  {
    id: "01-rumah-tumbuh-tipe-36",
    label: "01. Rumah Tumbuh Tipe 36 (6×6 m)",
    summary: "Rumah rakyat 2 kamar tidur, ruang tamu, teras, dapur & kamar mandi sesuai SNI Rumah Sehat.",
    source: `BANGUNAN "Rumah Tumbuh Tipe 36" {
  tipe: "Rumah Tinggal Swakelola"
  dinding: "hebel"
  tebal_dinding: 150mm
  tinggi_dinding: 3200mm
  sudut_atap: 30deg
  skala: "1:100"
}

RUANG teras "Teras Depan" {
  lebar: 3000mm
  panjang: 1500mm
  jenis: teras
}

RUANG tamu "Ruang Tamu & Keluarga" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
  pintu: utara 900mm 400mm
  jendela: utara 1000mm 1600mm
}

RUANG dapur "Dapur Bersih" {
  lebar: 1800mm
  panjang: 1500mm
  jenis: dapur
  titik_air: ya
  pintu: utara 800mm 300mm
  jendela: selatan 700mm 500mm
}

RUANG km "Kamar Mandi" {
  lebar: 1200mm
  panjang: 1500mm
  jenis: mandi
  titik_air: ya
  pintu: barat 700mm 350mm
  jendela: selatan 400mm 400mm
}

RUANG tidur1 "Kamar Tidur Utama" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tidur
  pintu: barat 800mm 1800mm
  jendela: utara 1200mm 900mm
}

RUANG tidur2 "Kamar Tidur Anak" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tidur
  pintu: barat 800mm 400mm
  jendela: selatan 1200mm 900mm
}

LETAK teras DI (0, 0)
tamu SELATAN teras
tamu SEJAJAR_KIRI teras
dapur SELATAN tamu
dapur SEJAJAR_KIRI tamu
km TIMUR dapur
km SEJAJAR_ATAS dapur
tidur1 TIMUR teras
tidur1 SEJAJAR_ATAS teras
tidur2 SELATAN tidur1
tidur2 SEJAJAR_KIRI tidur1

SUMBER_AIR (1500mm, 6600mm)
`,
  },
  {
    id: "02-renovasi-kamar-kos",
    label: "02. Renovasi Kamar Kos + KM Dalam (3×5 m)",
    summary: "Unit kamar kos 15 m2 dengan kamar mandi dalam dan selasar depan.",
    source: `BANGUNAN "Renovasi Kamar Kos + KM Dalam" {
  tipe: "Hunian Kos"
  dinding: "bata_merah"
  tebal_dinding: 150mm
  tinggi_dinding: 3000mm
  sudut_atap: 25deg
  skala: "1:100"
}

RUANG km "Kamar Mandi Dalam" {
  lebar: 1500mm
  panjang: 1500mm
  jenis: mandi
  titik_air: ya
  pintu: selatan 700mm 400mm
  jendela: utara 400mm 550mm
}

RUANG teras "Teras Selasar" {
  lebar: 1500mm
  panjang: 1500mm
  jenis: teras
}

RUANG kamar "Kamar Tidur Kos" {
  lebar: 3000mm
  panjang: 3500mm
  jenis: tidur
  pintu: utara 800mm 1800mm
  jendela: selatan 1200mm 900mm
}

LETAK km DI (0, 0)
teras TIMUR km
teras SEJAJAR_ATAS km
kamar SELATAN km
kamar SEJAJAR_KIRI km

SUMBER_AIR (750mm, -600mm)
`,
  },
  {
    id: "03-warung-ruko-1-lantai",
    label: "03. Warung / Ruko 1 Lantai (4×8 m)",
    summary: "Kios usaha 32 m2 dengan etalase depan, gudang stok, dapur kecil & toilet.",
    source: `BANGUNAN "Warung & Kios Ruko 1 Lantai" {
  tipe: "Usaha Kecil"
  dinding: "hebel"
  tebal_dinding: 150mm
  tinggi_dinding: 3400mm
  sudut_atap: 20deg
  skala: "1:100"
}

RUANG jualan "Ruang Jualan / Etalase" {
  lebar: 4000mm
  panjang: 4500mm
  jenis: usaha
  pintu: utara 1200mm 1400mm
  jendela: utara 1000mm 200mm
  jendela: barat 1000mm 1600mm
}

RUANG gudang "Gudang Stok Barang" {
  lebar: 2500mm
  panjang: 3500mm
  jenis: usaha
  pintu: utara 800mm 800mm
  jendela: barat 800mm 1200mm
}

RUANG dapur "Dapur Seduh" {
  lebar: 1500mm
  panjang: 2000mm
  jenis: dapur
  titik_air: ya
  pintu: utara 800mm 350mm
  jendela: timur 600mm 700mm
}

RUANG toilet "Toilet Pelanggan" {
  lebar: 1500mm
  panjang: 1500mm
  jenis: mandi
  titik_air: ya
  pintu: barat 700mm 400mm
  jendela: timur 400mm 500mm
}

LETAK jualan DI (0, 0)
gudang SELATAN jualan
gudang SEJAJAR_KIRI jualan
dapur TIMUR gudang
dapur SEJAJAR_ATAS gudang
toilet SELATAN dapur
toilet SEJAJAR_KIRI dapur

SUMBER_AIR (4600mm, 6200mm)
`,
  },
  {
    id: "04-mushola-kampung-8x8",
    label: "04. Mushola Kampung 8×8 m",
    summary: "Mushola warga 64 m2 lengkap ruang sholat utama, serambi timur, tempat wudhu & gudang perlengkapan.",
    source: `BANGUNAN "Mushola Kampung Al-Barokah 8x8m" {
  tipe: "Rumah Ibadah"
  dinding: "bata_merah"
  tebal_dinding: 150mm
  tinggi_dinding: 3600mm
  sudut_atap: 35deg
  skala: "1:100"
}

RUANG sholat "Ruang Sholat Utama" {
  lebar: 6000mm
  panjang: 6000mm
  jenis: ibadah
  pintu: timur 1400mm 2300mm
  jendela: utara 1200mm 1000mm
  jendela: utara 1200mm 3800mm
  jendela: selatan 1200mm 2400mm
}

RUANG serambi "Serambi Jamaah" {
  lebar: 2000mm
  panjang: 6000mm
  jenis: teras
}

RUANG wudhu "Tempat Wudhu" {
  lebar: 4000mm
  panjang: 2000mm
  jenis: mandi
  titik_air: ya
  pintu: timur 900mm 550mm
  jendela: selatan 1000mm 1400mm
}

RUANG gudang "Ruang Marbot & Sound" {
  lebar: 2500mm
  panjang: 2000mm
  jenis: layanan
  pintu: utara 800mm 850mm
  jendela: selatan 600mm 950mm
}

RUANG toilet "Toilet Jamaah" {
  lebar: 1500mm
  panjang: 2000mm
  jenis: mandi
  titik_air: ya
  pintu: utara 700mm 400mm
  jendela: selatan 400mm 550mm
}

LETAK sholat DI (0, 0)
serambi TIMUR sholat
serambi SEJAJAR_ATAS sholat
wudhu SELATAN sholat
wudhu SEJAJAR_KIRI sholat
gudang TIMUR wudhu
gudang SEJAJAR_ATAS wudhu
toilet TIMUR gudang
toilet SEJAJAR_ATAS gudang

SUMBER_AIR (2000mm, 8800mm)
`,
  },
  {
    id: "05-posyandu-desa",
    label: "05. Posyandu & Balai Kesehatan Desa (6×7 m)",
    summary: "Fasilitas kesehatan desa 42 m2: ruang timbang balita, ruang periksa bidan, konseling & toilet.",
    source: `BANGUNAN "Posyandu Melati Desa" {
  tipe: "Fasilitas Kesehatan Desa"
  dinding: "hebel"
  tebal_dinding: 150mm
  tinggi_dinding: 3200mm
  sudut_atap: 30deg
  skala: "1:100"
}

RUANG tunggu "Ruang Tunggu & Timbang" {
  lebar: 6000mm
  panjang: 3500mm
  jenis: layanan
  pintu: utara 1200mm 2400mm
  jendela: utara 1200mm 600mm
  jendela: utara 1200mm 4200mm
}

RUANG periksa "Ruang Periksa Bidan" {
  lebar: 3000mm
  panjang: 3500mm
  jenis: layanan
  titik_air: ya
  pintu: utara 850mm 1800mm
  jendela: selatan 1000mm 1000mm
}

RUANG konseling "Ruang Arsip & Gizi" {
  lebar: 1500mm
  panjang: 3500mm
  jenis: layanan
  pintu: utara 800mm 350mm
  jendela: selatan 600mm 450mm
}

RUANG toilet "Toilet Umum" {
  lebar: 1500mm
  panjang: 3500mm
  jenis: mandi
  titik_air: ya
  pintu: utara 700mm 400mm
  jendela: selatan 400mm 550mm
}

LETAK tunggu DI (0, 0)
periksa SELATAN tunggu
periksa SEJAJAR_KIRI tunggu
konseling TIMUR periksa
konseling SEJAJAR_ATAS periksa
toilet TIMUR konseling
toilet SEJAJAR_ATAS konseling

SUMBER_AIR (1500mm, 7800mm)
`,
  },
];

export function getUkurPresetById(id: string): UkurPreset | undefined {
  return UKUR_PRESETS.find((p) => p.id === id);
}

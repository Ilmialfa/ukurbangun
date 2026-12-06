import {
  BuildingSpec,
  MaterialLineItem,
  PlumbingNetwork,
  RabEstimate,
  SolvedFloorplan,
  WallMaterial,
} from "./types.js";

/**
 * Menghitung kebutuhan material toko bangunan berdasarkan koefisien SNI konstruksi.
 */
export function estimateSniMaterials(
  spec: BuildingSpec,
  solved: SolvedFloorplan,
  plumbing: PlumbingNetwork,
  wallOverride?: WallMaterial,
): RabEstimate {
  const wallMat = wallOverride ?? spec.wallMaterial;
  const totalWallM = solved.totalWallLengthMm / 1000;
  const wallHeightM = spec.wallHeightMm / 1000;

  // Kurangi luas bukaan pintu dan jendela (tidak pernah negatif)
  const openingAreaM2 = solved.rooms.reduce(
    (sum, r) =>
      sum +
      r.openings.reduce((acc, op) => acc + (op.widthMm * op.heightMm) / 1_000_000, 0),
    0,
  );
  const grossWallArea = totalWallM * wallHeightM;
  const netWallAreaM2 = Math.max(0, Math.round((grossWallArea - openingAreaM2) * 100) / 100);

  // 1. Fondasi batu kali memanjang di bawah dinding utama (penampang ~0.27 m2)
  const foundationM3 = Math.round(totalWallM * 0.27 * 100) / 100;
  const batuKaliM3 = Math.round(foundationM3 * 1.2 * 10) / 10;
  const semenFondasiSak = Math.ceil((foundationM3 * 163) / 50);
  const pasirFondasiM3 = Math.round(foundationM3 * 0.52 * 10) / 10;

  // 2. Struktur Beton Bertulang (Sloof 15x20, Ring Balok 15x15, Kolom Praktis tiap ~3m)
  const columnCount = Math.max(4, Math.ceil(totalWallM / 3) + 2);
  const sloofRingM = totalWallM * 2;
  const columnM = columnCount * wallHeightM;
  const totalBeamColM = sloofRingM + columnM;
  const betonM3 = Math.round((sloofRingM * 0.15 * 0.175 + columnM * 0.15 * 0.15) * 100) / 100;

  // Besi pokok Ø10mm (4 lajur sepanjang balok & kolom + penyaluran 8%)
  const besi10m = totalBeamColM * 4 * 1.08;
  const besiPokok10mmBatang = Math.ceil(besi10m / 12);

  // Begel Ø8mm tiap 150mm, keliling per begel ~0.55m
  const ringCount = Math.ceil((totalBeamColM * 1000) / 150);
  const besiBegel8mmBatang = Math.ceil((ringCount * 0.55 * 1.05) / 12);
  const kawatBendratKg = Math.max(1, Math.ceil((besiPokok10mmBatang + besiBegel8mmBatang) * 0.18));

  // Semen, pasir & split beton bertulang (SNI K-175/K-225 ~326 kg semen/m3)
  const semenBetonSak = Math.ceil((betonM3 * 326) / 50);
  const pasirBetonM3 = Math.round(betonM3 * 0.54 * 10) / 10;
  const splitBetonM3 = Math.round(betonM3 * 0.78 * 10) / 10;

  // 3. Pasangan Dinding (Bata Merah 70 bh/m2 vs Hebel AAC 8.33 bh/m2)
  const bataCount =
    wallMat === "bata_merah"
      ? Math.ceil(netWallAreaM2 * 70 * 1.05)
      : Math.ceil(netWallAreaM2 * 8.33 * 1.04);

  const semenDindingSak =
    wallMat === "bata_merah"
      ? Math.ceil(((netWallAreaM2 * 18.95) + (netWallAreaM2 * 2 * 6.24)) / 50)
      : Math.ceil((netWallAreaM2 * 2 * 4.2) / 50); // acian/mortar plester
  const mortarSak40kg = wallMat === "hebel" ? Math.max(1, Math.ceil(netWallAreaM2 / 10)) : 0;
  const pasirDindingM3 =
    wallMat === "bata_merah" ? Math.round(netWallAreaM2 * 0.085 * 10) / 10 : 0;
  const catTembokKg = Math.ceil((netWallAreaM2 * 2) / 4.5);

  // 4. Atap Miring termasuk overstek keliling 800mm (A_datar / cos(theta))
  const roofW = solved.totalWidthMm / 1000 + 1.6;
  const roofL = solved.totalLengthMm / 1000 + 1.6;
  const rad = (Math.max(0, Math.min(60, spec.roofPitchDeg)) * Math.PI) / 180;
  const cosTheta = Math.max(0.5, Math.cos(rad));
  const roofSlopeAreaM2 = Math.round(((roofW * roofL) / cosTheta) * 100) / 100;
  const gentengUnit = spec.roofPitchDeg === 0 ? 0 : Math.ceil(roofSlopeAreaM2 * 11 * 1.05);
  const bajaRinganC75Batang = spec.roofPitchDeg === 0 ? 0 : Math.ceil((roofSlopeAreaM2 * 2.2) / 6);

  // 5. Lantai Keramik 40x40cm (1 dus = 1 m2 + 5% cadangan) & Kelistrikan dasar
  const keramikDus = Math.ceil(solved.footprintAreaM2 * 1.05);
  const semenKeramikSak = Math.ceil((solved.footprintAreaM2 * 10.4) / 50);
  const titikLampu = solved.rooms.length + 1;
  const kabelNymMeter = Math.ceil((totalWallM + solved.rooms.length * 4) * 1.25);

  const semenSak50kg = semenFondasiSak + semenBetonSak + semenDindingSak + semenKeramikSak;
  const pasirM3 = Math.round((pasirFondasiM3 + pasirBetonM3 + pasirDindingM3 + solved.footprintAreaM2 * 0.05) * 10) / 10;

  const items: MaterialLineItem[] = [
    { category: "Fondasi", item: "Batu Kali Belah", qty: batuKaliM3, unit: "m3", note: "Pasangan fondasi menerus" },
    { category: "Struktur", item: "Besi Beton Polos Ø10mm (12m)", qty: besiPokok10mmBatang, unit: "batang", note: `Sloof, ring balok & ${columnCount} kolom praktis` },
    { category: "Struktur", item: "Besi Begel / Sengkang Ø8mm (12m)", qty: besiBegel8mmBatang, unit: "batang", note: "Jarak sengkang 150mm" },
    { category: "Struktur", item: "Kawat Bendrat", qty: kawatBendratKg, unit: "kg", note: "Pengikat tulangan" },
    { category: "Struktur", item: "Batu Split / Kerikil Beton", qty: splitBetonM3, unit: "m3", note: "Campuran beton struktural" },
    {
      category: "Dinding",
      item: wallMat === "bata_merah" ? "Bata Merah Bakar" : "Bata Ringan Hebel AAC (60x20x10cm)",
      qty: bataCount,
      unit: "buah",
      note: `Luas dinding bersih ${netWallAreaM2} m2`,
    },
    ...(mortarSak40kg > 0
      ? [{ category: "Dinding", item: "Perekat Hebel / Mortar Instan (40kg)", qty: mortarSak40kg, unit: "sak", note: "Thinbed perekat AAC" }]
      : []),
    { category: "Perekat", item: "Semen Portland (50kg)", qty: semenSak50kg, unit: "sak", note: "Total fondasi, beton, plester & lantai" },
    { category: "Perekat", item: "Pasir Pasang & Beton", qty: pasirM3, unit: "m3", note: "Adukan & urugan bawah keramik" },
    { category: "Finishing", item: "Cat Tembok Interior/Eksterior", qty: catTembokKg, unit: "kg", note: "2 lapis pengecatan dua sisi" },
    { category: "Lantai", item: "Keramik Lantai 40×40 cm", qty: keramikDus, unit: "dus", note: "Termasuk cadangan potong 5%" },
    ...(spec.roofPitchDeg > 0
      ? [
          { category: "Atap", item: "Genteng Beton / Metal Berpasir", qty: gentengUnit, unit: "lembar/bh", note: `Kemiringan ${spec.roofPitchDeg}° (${roofSlopeAreaM2} m2)` },
          { category: "Atap", item: "Kanal C75 & Reng Baja Ringan (6m)", qty: bajaRinganC75Batang, unit: "batang", note: "Kuda-kuda & reng" },
        ]
      : [{ category: "Atap", item: "Dak Beton Datar (0°)", qty: roofSlopeAreaM2, unit: "m2", note: "Tanpa kuda-kuda miring" }]),
    { category: "Plumbing", item: "Pipa Air Bersih PVC 1/2\"", qty: plumbing.cleanPipeMeters, unit: "m", note: `Rute Steiner ke ${plumbing.wetRoomIds.length} ruang basah` },
    { category: "Plumbing", item: "Pipa Air Kotor PVC 3\"", qty: plumbing.wastePipeMeters, unit: "m", note: "Menuju bak kontrol / septik" },
    { category: "Listrik", item: "Kabel NYM 2×1.5mm & Titik Lampu", qty: kabelNymMeter, unit: "m", note: `${titikLampu} titik lampu & stopkontak` },
  ];

  return {
    wallMaterial: wallMat,
    footprintM2: solved.footprintAreaM2,
    netWallAreaM2,
    roofSlopeAreaM2,
    items,
    summary: {
      semenSak50kg,
      pasirM3,
      besiPokok10mmBatang,
      besiBegel8mmBatang,
      bataCount,
      keramikDus,
      gentengUnit,
    },
  };
}

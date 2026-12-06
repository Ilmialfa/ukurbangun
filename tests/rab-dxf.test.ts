import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compileUkur } from "../src/core/compiler.js";
import { exportDxfR12 } from "../src/core/dxf.js";
import { estimateSniMaterials } from "../src/core/rab.js";

const BASE_SOURCE = `BANGUNAN "Uji RAB & DXF" {
  tipe: "Rumah Uji"
  dinding: "bata_merah"
  tebal_dinding: 150mm
  tinggi_dinding: 3000mm
  sudut_atap: 30deg
  skala: "1:100"
}
RUANG tamu "Ruang Tamu" {
  lebar: 4000mm
  panjang: 4000mm
  jenis: tamu
  pintu: utara 900mm 500mm
  jendela: selatan 1800mm 800mm
}
RUANG km "Kamar Mandi" {
  lebar: 1500mm
  panjang: 2000mm
  jenis: mandi
  titik_air: ya
  pintu: barat 700mm 300mm
  jendela: selatan 400mm 300mm
}
LETAK tamu DI (0, 0)
km TIMUR tamu
km SEJAJAR_ATAS tamu
SUMBER_AIR (500mm, 2500mm)
`;

describe("SNI Material Estimator (RAB) & AutoCAD DXF R12 Exporter", () => {
  it("computes different wall block quantities for bata_merah vs hebel", () => {
    const bata = compileUkur(BASE_SOURCE, { wallMaterial: "bata_merah" });
    const hebel = compileUkur(BASE_SOURCE, { wallMaterial: "hebel" });
    assert.ok(bata.rab && hebel.rab);

    assert.equal(bata.rab.wallMaterial, "bata_merah");
    assert.equal(hebel.rab.wallMaterial, "hebel");
    assert.ok(bata.rab.summary.bataCount > hebel.rab.summary.bataCount * 5);
    assert.ok(bata.rab.summary.semenSak50kg >= hebel.rab.summary.semenSak50kg);
    assert.ok(bata.rab.summary.besiPokok10mmBatang > 0);
    assert.ok(bata.rab.summary.besiBegel8mmBatang > 0);
  });

  it("scales sloped roof area cleanly by A / cos(pitch) without negative wall area", () => {
    const flatRes = compileUkur(BASE_SOURCE.replace("sudut_atap: 30deg", "sudut_atap: 0deg"));
    const steepRes = compileUkur(BASE_SOURCE.replace("sudut_atap: 30deg", "sudut_atap: 45deg"));
    assert.ok(flatRes.rab && steepRes.rab);

    assert.ok(steepRes.rab.roofSlopeAreaM2 > flatRes.rab.roofSlopeAreaM2);
    assert.ok(flatRes.rab.netWallAreaM2 >= 0);

    // Even with excessive opening sizes, net wall area clamps safely at >= 0
    const tiny = compileUkur(`BANGUNAN "Banyak Jendela" {
  dinding: "hebel"
  tinggi_dinding: 2000mm
}
RUANG r "Kios" {
  lebar: 2000mm
  panjang: 2000mm
  jenis: usaha
  pintu: utara 1800mm 100mm
  jendela: selatan 1800mm 100mm
  jendela: timur 1800mm 100mm
  jendela: barat 1800mm 100mm
}
LETAK r DI (0, 0)`);
    assert.ok(tiny.spec && tiny.solved && tiny.plumbing);
    const est = estimateSniMaterials(tiny.spec, tiny.solved, tiny.plumbing);
    assert.ok(est.netWallAreaM2 >= 0);
  });

  it("exports valid ASCII AutoCAD DXF R12 (AC1009) with CAD layers and EOF", () => {
    const res = compileUkur(BASE_SOURCE);
    assert.ok(res.spec && res.solved && res.plumbing);
    const dxf = exportDxfR12(res.spec, res.solved, res.plumbing);

    assert.ok(dxf.includes("AC1009"));
    assert.ok(dxf.includes("$INSUNITS"));
    assert.ok(dxf.includes("SECTION\n2\nTABLES"));
    assert.ok(dxf.includes("DINDING"));
    assert.ok(dxf.includes("PINTU"));
    assert.ok(dxf.includes("PIPA_BERSIH"));
    assert.ok(dxf.includes("LINE"));
    assert.ok(dxf.includes("ARC"));
    assert.ok(dxf.includes("TEXT"));
    assert.ok(dxf.trimEnd().endsWith("EOF"));
  });

  it("includes ceramic tile boxes, stone foundation, and electrical NYM cable in RAB", () => {
    const res = compileUkur(BASE_SOURCE);
    assert.ok(res.rab);
    assert.ok(res.rab.summary.keramikDus > 0);
    assert.ok(res.rab.summary.gentengUnit > 0);
    assert.ok(res.rab.items.some((i) => i.item.includes("Batu Kali")));
    assert.ok(res.rab.items.some((i) => i.item.includes("Kabel NYM")));
  });
});

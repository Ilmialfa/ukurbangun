import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compileUkur } from "../src/core/compiler.js";

describe("Steiner Plumbing Router & SNI Rumah Sehat Audit", () => {
  it("routes connected clean and waste water pipe segments to every wet room", () => {
    const src = `BANGUNAN "Uji Pipa" {
  dinding: "hebel"
}
RUANG tamu "Ruang Tamu" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
  pintu: utara 900mm 500mm
  jendela: utara 1200mm 1600mm
}
RUANG dapur "Dapur" {
  lebar: 2000mm
  panjang: 2000mm
  jenis: dapur
  titik_air: ya
  pintu: utara 800mm 300mm
  jendela: selatan 900mm 400mm
}
RUANG km "Kamar Mandi" {
  lebar: 1500mm
  panjang: 2000mm
  jenis: mandi
  titik_air: ya
  pintu: barat 700mm 300mm
  jendela: selatan 400mm 400mm
}
LETAK tamu DI (0, 0)
dapur SELATAN tamu
dapur SEJAJAR_KIRI tamu
km TIMUR dapur
km SEJAJAR_ATAS dapur
SUMBER_AIR (500mm, 5500mm)
`;
    const res = compileUkur(src);
    assert.equal(res.ok, true);
    assert.ok(res.plumbing);
    assert.deepEqual(res.plumbing.wetRoomIds, ["dapur", "km"]);
    assert.ok(res.plumbing.segments.some((s) => s.kind === "bersih"));
    assert.ok(res.plumbing.segments.some((s) => s.kind === "kotor"));
    assert.ok(res.plumbing.cleanPipeMeters > 0);
    assert.ok(res.plumbing.wastePipeMeters > 0);
  });

  it("handles buildings with zero wet rooms without throwing or NaN", () => {
    const src = `BANGUNAN "Pendopo Kering" {
  dinding: "bata_merah"
}
RUANG aula "Pendopo" {
  lebar: 4000mm
  panjang: 4000mm
  jenis: ibadah
  pintu: utara 1200mm 1400mm
  jendela: utara 1500mm 100mm
}
LETAK aula DI (0, 0)
`;
    const res = compileUkur(src);
    assert.equal(res.ok, true);
    assert.ok(res.plumbing);
    assert.equal(res.plumbing.wetRoomIds.length, 0);
    assert.equal(res.plumbing.segments.length, 0);
    assert.equal(res.plumbing.cleanPipeMeters, 0);
  });

  it("flags UKR-S001 when habitable room daylight ratio is below 10%", () => {
    const src = `BANGUNAN "Gelap" {
  dinding: "hebel"
}
RUANG kamar "Kamar Gelap" {
  lebar: 4000mm
  panjang: 4000mm
  jenis: tidur
  pintu: utara 800mm 500mm
  jendela: selatan 400mm 500mm
}
LETAK kamar DI (0, 0)
`;
    const res = compileUkur(src);
    assert.ok(res.audit);
    assert.equal(res.audit.allCompliant, false);
    assert.ok(res.diagnostics.some((d) => d.code === "UKR-S001"));
  });

  it("flags UKR-S002 when habitable door width is below 800mm or bathroom below 700mm", () => {
    const src = `BANGUNAN "Pintu Sempit" {
  dinding: "hebel"
}
RUANG kamar "Kamar Pintu Sempit" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tidur
  pintu: utara 650mm 400mm
  jendela: selatan 1200mm 500mm
}
RUANG km "KM Pintu Sempit" {
  lebar: 1500mm
  panjang: 1500mm
  jenis: mandi
  titik_air: ya
  pintu: utara 550mm 300mm
  jendela: selatan 400mm 300mm
}
LETAK kamar DI (0, 0)
km TIMUR kamar
km SEJAJAR_ATAS kamar
`;
    const res = compileUkur(src);
    assert.ok(res.audit);
    const doorDiags = res.diagnostics.filter((d) => d.code === "UKR-S002");
    assert.equal(doorDiags.length, 2);
  });
});

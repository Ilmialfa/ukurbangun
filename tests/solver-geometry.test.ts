import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseMeasureToMm, parseUkur } from "../src/core/parser.js";
import { solveFloorplan } from "../src/core/solver.js";
import { compileUkur } from "../src/core/compiler.js";

describe("Integer mm Parser & Spatial Constraint Solver", () => {
  it("converts m, cm, and mm strings strictly into integer millimeters", () => {
    assert.equal(parseMeasureToMm("3m"), 3000);
    assert.equal(parseMeasureToMm("3.5m"), 3500);
    assert.equal(parseMeasureToMm("150cm"), 1500);
    assert.equal(parseMeasureToMm("800mm"), 800);
    assert.equal(Number.isInteger(parseMeasureToMm("2.755m")), true);
  });

  it("solves TIMUR, SELATAN, BARAT, UTARA, SEJAJAR_*, and TERPUSAT_* relations", () => {
    const src = `BANGUNAN "Uji Relasi" {
  dinding: "hebel"
}
RUANG a "Ruang A" {
  lebar: 4000mm
  panjang: 4000mm
  jenis: tamu
}
RUANG b "Ruang B" {
  lebar: 2000mm
  panjang: 2000mm
  jenis: tidur
}
RUANG c "Ruang C" {
  lebar: 2000mm
  panjang: 2000mm
  jenis: dapur
}
RUANG d "Ruang D" {
  lebar: 4000mm
  panjang: 1500mm
  jenis: teras
}
LETAK a DI (0, 0)
b TIMUR a
b TERPUSAT_Y a
c SELATAN a
c SEJAJAR_KANAN a
d UTARA a
d SEJAJAR_KIRI a
`;
    const parsed = parseUkur(src);
    assert.ok(parsed.spec);
    const { solved, diagnostics } = solveFloorplan(parsed.spec);
    assert.ok(solved);
    assert.equal(diagnostics.filter((d) => d.severity === "error").length, 0);

    const byId = new Map(solved.rooms.map((r) => [r.id, r]));
    const a = byId.get("a");
    const b = byId.get("b");
    const c = byId.get("c");
    const d = byId.get("d");
    assert.ok(a && b && c && d);

    assert.equal(d.xMm, a.xMm);
    assert.equal(a.yMm, d.yMm + d.lengthMm);
    assert.equal(b.xMm, a.xMm + a.widthMm);
    assert.equal(b.yMm, a.yMm + 1000);
    assert.equal(c.yMm, a.yMm + a.lengthMm);
    assert.equal(c.xMm + c.widthMm, a.xMm + a.widthMm);
  });

  it("deduplicates shared interior walls between adjacent rooms", () => {
    const src = `BANGUNAN "Dinding Bersama" {
  dinding: "bata_merah"
}
RUANG kiri "Ruang Kiri" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
}
RUANG kanan "Ruang Kanan" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tidur
}
LETAK kiri DI (0, 0)
kanan TIMUR kiri
kanan SEJAJAR_ATAS kiri
`;
    const res = compileUkur(src);
    assert.equal(res.ok, true);
    assert.ok(res.solved);
    const sharedWalls = res.solved.walls.filter((w) => w.shared);
    assert.ok(sharedWalls.length >= 1, "must detect at least one shared interior wall");
    assert.equal(res.solved.totalWallLengthMm, 21000);
  });

  it("emits UKR-G001 error when two rooms overlap geometrically", () => {
    const src = `BANGUNAN "Uji Tabrakan" {
  dinding: "hebel"
}
RUANG a "Ruang A" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
}
RUANG b "Ruang B" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tidur
}
LETAK a DI (0, 0)
LETAK b DI (1500mm, 1500mm)
`;
    const res = compileUkur(src);
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.code === "UKR-G001"));
  });

  it("emits UKR-G002 error when a constraint creates an unresolvable cycle or missing anchor", () => {
    const src = `BANGUNAN "Siklus" {
  dinding: "hebel"
}
RUANG a "Ruang A" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
}
RUANG b "Ruang B" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tidur
}
a TIMUR b
b TIMUR a
`;
    const res = compileUkur(src);
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.code === "UKR-G002"));
  });

  it("emits UKR-G003 warning when two door swings physically collide inside a room", () => {
    const src = `BANGUNAN "Bentrok Pintu" {
  dinding: "hebel"
}
RUANG koridor "Koridor Sempit" {
  lebar: 1000mm
  panjang: 1000mm
  jenis: layanan
  pintu: utara 800mm 100mm
  pintu: barat 800mm 100mm
}
LETAK koridor DI (0, 0)
`;
    const res = compileUkur(src);
    assert.ok(res.diagnostics.some((d) => d.code === "UKR-G003"));
  });

  it("reports parser syntax and missing-header diagnostics cleanly", () => {
    const badProp = parseUkur(`BANGUNAN "Test" {\n  baris_rusak_tanpa_titik_dua\n}\nRUANG x "X" {\n  lebar: 3000mm\n}`);
    assert.ok(badProp.diagnostics.some((d) => d.code === "UKR-P002"));

    const noHeader = parseUkur(`PERINTAH_ANEH 123`);
    assert.equal(noHeader.spec, null);
    assert.ok(noHeader.diagnostics.some((d) => d.code === "UKR-P001"));
    assert.ok(noHeader.diagnostics.some((d) => d.code === "UKR-P004"));
  });

  it("normalizes negative anchors into positive origin bounding box (x>=0, y>=0)", () => {
    const src = `BANGUNAN "Koordinat Negatif" {
  dinding: "hebel"
}
RUANG a "Ruang Utama" {
  lebar: 3000mm
  panjang: 3000mm
  jenis: tamu
}
RUANG b "Ruang Barat" {
  lebar: 2000mm
  panjang: 3000mm
  jenis: tidur
}
LETAK a DI (0, 0)
b BARAT a
b SEJAJAR_ATAS a
`;
    const res = compileUkur(src);
    assert.equal(res.ok, true);
    assert.ok(res.solved);
    for (const room of res.solved.rooms) {
      assert.ok(room.xMm >= 0);
      assert.ok(room.yMm >= 0);
    }
    assert.equal(res.solved.totalWidthMm, 5000);
  });

  it("aligns rooms with SEJAJAR_BAWAH and TERPUSAT_X cleanly", () => {
    const src = `BANGUNAN "Sejajar Bawah & Terpusat X" {
  dinding: "hebel"
}
RUANG besar "Aula" {
  lebar: 6000mm
  panjang: 4000mm
  jenis: ibadah
}
RUANG teras "Teras" {
  lebar: 3000mm
  panjang: 1500mm
  jenis: teras
}
RUANG gudang "Gudang" {
  lebar: 2000mm
  panjang: 2000mm
  jenis: layanan
}
LETAK besar DI (0, 0)
teras UTARA besar
teras TERPUSAT_X besar
gudang TIMUR besar
gudang SEJAJAR_BAWAH besar
`;
    const res = compileUkur(src);
    assert.equal(res.ok, true);
    assert.ok(res.solved);
    const byId = new Map(res.solved.rooms.map((r) => [r.id, r]));
    const besar = byId.get("besar");
    const teras = byId.get("teras");
    const gudang = byId.get("gudang");
    assert.ok(besar && teras && gudang);
    assert.equal(teras.xMm, besar.xMm + 1500);
    assert.equal(gudang.yMm + gudang.lengthMm, besar.yMm + besar.lengthMm);
  });

  it("strips single-line // comments and rejects invalid opening sides (UKR-P003)", () => {
    const bad = parseUkur(`// komentar awal
BANGUNAN "Komentar" {
  dinding: "hebel"
}
RUANG r "R" {
  lebar: 3m // tiga meter
  panjang: 3m
  jenis: tamu
  pintu: tenggara 800mm 200mm
}`);
    assert.ok(bad.diagnostics.some((d) => d.code === "UKR-P003"));
  });
});

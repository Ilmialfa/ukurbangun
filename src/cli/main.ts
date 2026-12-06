import fs from "node:fs";
import path from "node:path";
import { compileUkur } from "../core/compiler.js";
import { exportDxfR12 } from "../core/dxf.js";
import { exportBlueprintA4Html } from "../core/exporters/blueprint-svg.js";
import { WallMaterial } from "../core/types.js";
import { getUkurPresetById, UKUR_PRESETS } from "../presets/index.js";

const VERSION = "1.0.0";

function printHelp(): void {
  console.log(`UKURBANGUN (.ukur) — Kompilator Gambar Kerja & RAB SNI v${VERSION}

Pemakaian:
  ukur periksa <berkas.ukur>
  ukur rab <berkas.ukur> [--dinding bata_merah|hebel]
  ukur dxf <berkas.ukur> -o <denah.dxf>
  ukur cetak <berkas.ukur> -o <gambar-kerja-a4.html>
  ukur contoh [id-preset]
  ukur versi
`);
}

function getFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

export function runUkurCli(argv: string[]): number {
  const cmd = argv[0];
  if (!cmd || cmd === "-h" || cmd === "--help") {
    printHelp();
    return 0;
  }

  if (cmd === "versi" || cmd === "-v" || cmd === "--version") {
    console.log(`ukurbangun v${VERSION}`);
    return 0;
  }

  if (cmd === "contoh") {
    const id = argv[1];
    if (!id) {
      for (const p of UKUR_PRESETS) {
        console.log(`${p.id.padEnd(28)} | ${p.label}`);
      }
      return 0;
    }
    const found = getUkurPresetById(id);
    if (!found) {
      console.error(`Preset "${id}" tidak ditemukan.`);
      return 1;
    }
    console.log(found.source);
    return 0;
  }

  const fileArg = argv[1];
  if (!fileArg || fileArg.startsWith("-")) {
    console.error(`Perintah "${cmd}" memerlukan argumen <berkas.ukur>.`);
    return 1;
  }

  const abs = path.resolve(fileArg);
  if (!fs.existsSync(abs)) {
    console.error(`Berkas tidak ditemukan: ${abs}`);
    return 1;
  }

  const rawDinding = getFlag(argv, "--dinding");
  const wallMaterial: WallMaterial | undefined =
    rawDinding === "bata_merah" || rawDinding === "hebel" ? rawDinding : undefined;

  const source = fs.readFileSync(abs, "utf8");
  const res = compileUkur(source, { wallMaterial });

  if (!res.spec || !res.solved || !res.plumbing || !res.audit || !res.rab) {
    for (const d of res.diagnostics) {
      console.error(`[${d.code}] baris ${d.line}: ${d.message}`);
    }
    return 1;
  }

  if (cmd === "periksa") {
    console.log(`Bangunan   : ${res.spec.title} (${res.spec.buildingType})`);
    console.log(`Dimensi    : ${res.solved.totalWidthMm}mm x ${res.solved.totalLengthMm}mm (${res.solved.footprintAreaM2} m2)`);
    console.log(`Pipa Air   : Bersih ${res.plumbing.cleanPipeMeters}m / Kotor ${res.plumbing.wastePipeMeters}m`);
    console.log(`Audit SNI  : ${res.audit.compliantCount}/${res.audit.totalAudited} ruang patuh`);
    for (const d of res.diagnostics) {
      console.log(`  [${d.severity.toUpperCase()} ${d.code}] baris ${d.line}: ${d.message}`);
    }
    return res.ok ? 0 : 1;
  }

  if (cmd === "rab") {
    console.log(`DAFTAR BELANJA MATERIAL SNI — ${res.spec.title}`);
    console.log(`Dinding: ${res.rab.wallMaterial === "bata_merah" ? "Bata Merah" : "Bata Ringan Hebel"} | Luas Atap: ${res.rab.roofSlopeAreaM2} m2`);
    console.log("=".repeat(78));
    for (const item of res.rab.items) {
      console.log(
        `${item.category.padEnd(10)} | ${item.item.padEnd(36)} | ${String(item.qty).padStart(7)} ${item.unit}`,
      );
    }
    return 0;
  }

  if (cmd === "dxf") {
    const outPath = getFlag(argv, "-o") ?? "gambar-kerja.dxf";
    const dxfText = exportDxfR12(res.spec, res.solved, res.plumbing);
    fs.writeFileSync(path.resolve(outPath), dxfText, "utf8");
    console.log(`Berkas AutoCAD DXF R12 diekspor ke: ${path.resolve(outPath)}`);
    return 0;
  }

  if (cmd === "cetak") {
    const outPath = getFlag(argv, "-o") ?? "gambar-kerja-a4.html";
    const html = exportBlueprintA4Html(
      res.spec,
      res.solved,
      res.plumbing,
      res.audit,
      res.rab,
    );
    fs.writeFileSync(path.resolve(outPath), html, "utf8");
    console.log(`Lembar A4 skala 1:100 diterbitkan ke: ${path.resolve(outPath)}`);
    return 0;
  }

  console.error(`Perintah tidak dikenal: "${cmd}". Jalankan "ukur --help".`);
  return 1;
}

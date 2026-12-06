import { BuildingSpec, PlumbingNetwork, SolvedFloorplan } from "./types.js";

function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string[] {
  return [
    "0",
    "LINE",
    "8",
    layer,
    "10",
    String(Math.round(x1)),
    "20",
    String(Math.round(y1)),
    "30",
    "0",
    "11",
    String(Math.round(x2)),
    "21",
    String(Math.round(y2)),
    "31",
    "0",
  ];
}

function dxfArc(layer: string, cx: number, cy: number, r: number, startAngle: number, endAngle: number): string[] {
  return [
    "0",
    "ARC",
    "8",
    layer,
    "10",
    String(Math.round(cx)),
    "20",
    String(Math.round(cy)),
    "30",
    "0",
    "40",
    String(Math.round(r)),
    "50",
    String(startAngle),
    "51",
    String(endAngle),
  ];
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string[] {
  return [
    "0",
    "TEXT",
    "8",
    layer,
    "10",
    String(Math.round(x)),
    "20",
    String(Math.round(y)),
    "30",
    "0",
    "40",
    String(height),
    "1",
    text,
  ];
}

/**
 * Menghasilkan berkas AutoCAD DXF R12 ASCII asli dalam satuan milimeter (INSUNITS=4).
 * Sumbu Y dibalik dari koordinat layar (atas->bawah) ke koordinat Kartesian CAD (bawah->atas).
 */
export function exportDxfR12(
  spec: BuildingSpec,
  solved: SolvedFloorplan,
  plumbing: PlumbingNetwork,
): string {
  const maxY = solved.totalLengthMm;
  const toCadY = (screenY: number) => maxY - screenY;

  const layers: Array<{ name: string; color: number }> = [
    { name: "DINDING", color: 7 },
    { name: "PINTU", color: 3 },
    { name: "JENDELA", color: 5 },
    { name: "DIMENSI", color: 8 },
    { name: "PIPA_BERSIH", color: 4 },
    { name: "PIPA_KOTOR", color: 1 },
    { name: "TEKS", color: 7 },
  ];

  const out: string[] = [
    "0",
    "SECTION",
    "2",
    "HEADER",
    "9",
    "$ACADVER",
    "1",
    "AC1009",
    "9",
    "$INSUNITS",
    "70",
    "4",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "TABLES",
    "0",
    "TABLE",
    "2",
    "LAYER",
    "70",
    String(layers.length),
  ];

  for (const l of layers) {
    out.push("0", "LAYER", "2", l.name, "70", "0", "62", String(l.color), "6", "CONTINUOUS");
  }

  out.push("0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES");

  // 1. Dinding terdeduplikasi (garis ganda ketebalan dinding)
  const halfT = Math.round(spec.wallThicknessMm / 2);
  for (const w of solved.walls) {
    if (w.axis === "H") {
      const cy = toCadY(w.coordMm);
      out.push(...dxfLine("DINDING", w.startMm, cy - halfT, w.endMm, cy - halfT));
      out.push(...dxfLine("DINDING", w.startMm, cy + halfT, w.endMm, cy + halfT));
    } else {
      const y1 = toCadY(w.startMm);
      const y2 = toCadY(w.endMm);
      out.push(...dxfLine("DINDING", w.coordMm - halfT, y1, w.coordMm - halfT, y2));
      out.push(...dxfLine("DINDING", w.coordMm + halfT, y1, w.coordMm + halfT, y2));
    }
  }

  // 2. Bukaan Pintu/Jendela & Label Ruang
  for (const r of solved.rooms) {
    const cx = r.xMm + Math.round(r.widthMm / 2);
    const cy = toCadY(r.yMm + Math.round(r.lengthMm / 2));
    out.push(...dxfText("TEKS", cx - Math.round(r.widthMm * 0.25), cy + 80, 150, r.name));
    out.push(
      ...dxfText(
        "DIMENSI",
        cx - Math.round(r.widthMm * 0.2),
        cy - 140,
        110,
        `${r.widthMm}x${r.lengthMm}mm`,
      ),
    );

    for (const op of r.openings) {
      if (op.kind === "pintu") {
        if (op.side === "selatan" || op.side === "utara") {
          const px = r.xMm + op.offsetMm;
          const py = toCadY(op.side === "utara" ? r.yMm : r.yMm + r.lengthMm);
          out.push(...dxfLine("PINTU", px, py, px, py + op.widthMm));
          out.push(...dxfArc("PINTU", px, py, op.widthMm, 0, 90));
        } else {
          const px = op.side === "barat" ? r.xMm : r.xMm + r.widthMm;
          const py = toCadY(r.yMm + op.offsetMm);
          out.push(...dxfLine("PINTU", px, py, px + op.widthMm, py));
          out.push(...dxfArc("PINTU", px, py, op.widthMm, 270, 360));
        }
      } else {
        if (op.side === "selatan" || op.side === "utara") {
          const jx = r.xMm + op.offsetMm;
          const jy = toCadY(op.side === "utara" ? r.yMm : r.yMm + r.lengthMm);
          out.push(...dxfLine("JENDELA", jx, jy - 40, jx + op.widthMm, jy - 40));
          out.push(...dxfLine("JENDELA", jx, jy + 40, jx + op.widthMm, jy + 40));
        } else {
          const jx = op.side === "barat" ? r.xMm : r.xMm + r.widthMm;
          const jy1 = toCadY(r.yMm + op.offsetMm);
          const jy2 = toCadY(r.yMm + op.offsetMm + op.widthMm);
          out.push(...dxfLine("JENDELA", jx - 40, jy1, jx - 40, jy2));
          out.push(...dxfLine("JENDELA", jx + 40, jy1, jx + 40, jy2));
        }
      }
    }
  }

  // 3. Jaringan Pipa Steiner
  for (const seg of plumbing.segments) {
    const layer = seg.kind === "bersih" ? "PIPA_BERSIH" : "PIPA_KOTOR";
    out.push(...dxfLine(layer, seg.x1Mm, toCadY(seg.y1Mm), seg.x2Mm, toCadY(seg.y2Mm)));
  }

  out.push("0", "ENDSEC", "0", "EOF");
  return out.join("\n") + "\n";
}

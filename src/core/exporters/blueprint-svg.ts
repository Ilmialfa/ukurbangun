import {
  BuildingSpec,
  PlumbingNetwork,
  RabEstimate,
  SniAuditReport,
  SolvedFloorplan,
} from "../types.js";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface BlueprintSvgOptions {
  showPlumbing?: boolean;
  showSniOverlay?: boolean;
}

/**
 * Merender Gambar Kerja Arsitektur Rapidograph (#F9FAF8, bobot garis ISO 0.18 / 0.35 / 0.70mm)
 * lengkap dengan garis ukur milimeter dan Etiket Gambar Teknik 90 derajat di pojok kanan bawah.
 */
export function renderBlueprintSvg(
  spec: BuildingSpec,
  solved: SolvedFloorplan,
  plumbing: PlumbingNetwork,
  audit: SniAuditReport,
  opts?: BlueprintSvgOptions,
): string {
  const showPlumbing = opts?.showPlumbing ?? true;
  const showSniOverlay = opts?.showSniOverlay ?? true;

  // Skala tampilan: 1000mm = 80 unit SVG (bersih, tajam di layar & A4)
  const pxPerMm = 0.08;
  const marginLeft = 74;
  const marginTop = 64;
  const marginRight = 100;
  const marginBottom = 138;

  const drawW = Math.round(solved.totalWidthMm * pxPerMm);
  const drawH = Math.round(solved.totalLengthMm * pxPerMm);
  const svgW = Math.max(660, marginLeft + drawW + marginRight);
  const svgH = Math.max(460, marginTop + drawH + marginBottom);

  const tx = (mm: number) => Math.round((marginLeft + mm * pxPerMm) * 10) / 10;
  const ty = (mm: number) => Math.round((marginTop + mm * pxPerMm) * 10) / 10;
  const sw = (mm: number) => Math.round(mm * pxPerMm * 10) / 10;

  const auditMap = new Map(audit.rooms.map((a) => [a.roomId, a]));

  const parts: string[] = [];

  // Kisi kertas kalkir halus (grid 1000mm / 1m)
  parts.push(`<g stroke="#DCE1DA" stroke-width="0.6">`);
  for (let gx = 0; gx <= solved.totalWidthMm; gx += 1000) {
    parts.push(`<line x1="${tx(gx)}" y1="${marginTop - 16}" x2="${tx(gx)}" y2="${ty(solved.totalLengthMm) + 16}" />`);
  }
  for (let gy = 0; gy <= solved.totalLengthMm; gy += 1000) {
    parts.push(`<line x1="${marginLeft - 16}" y1="${ty(gy)}" x2="${tx(solved.totalWidthMm) + 16}" y2="${ty(gy)}" />`);
  }
  parts.push(`</g>`);

  // Label & luas ruang (0.18mm tipografi)
  for (const r of solved.rooms) {
    const cx = tx(r.xMm + r.widthMm / 2);
    const cy = ty(r.yMm + r.lengthMm / 2);
    const areaM2 = ((r.widthMm * r.lengthMm) / 1_000_000).toFixed(1);
    const roomAudit = auditMap.get(r.id);

    // Lantai ruang basah diberi arsiran diagonal tipis
    if (r.hasWater) {
      parts.push(
        `<rect x="${tx(r.xMm)}" y="${ty(r.yMm)}" width="${sw(r.widthMm)}" height="${sw(r.lengthMm)}" fill="#F0F2EE" />`,
      );
    }

    parts.push(
      `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-family="Archivo Narrow, sans-serif" font-size="11.5" font-weight="700" fill="#111312">${esc(r.name.toUpperCase())}</text>`,
      `<text x="${cx}" y="${cy + 10}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#4B524E">${r.widthMm}×${r.lengthMm}mm (${areaM2} m²)</text>`,
    );

    if (showSniOverlay && roomAudit && (!roomAudit.compliantDaylight || !roomAudit.compliantDoor)) {
      parts.push(
        `<text x="${cx}" y="${cy + 22}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.2" fill="#B91C1C">[SNI: CAHAYA ${roomAudit.daylightRatioPct}%]</text>`,
      );
    }
  }

  // Dinding struktur potongan Rapidograph 0.70mm (~2.6px)
  const halfWallPx = Math.max(3, Math.round((spec.wallThicknessMm * pxPerMm) / 2));
  parts.push(`<g stroke="#111312" stroke-width="2.4" stroke-linecap="square">`);
  for (const w of solved.walls) {
    if (w.axis === "H") {
      const yPx = ty(w.coordMm);
      const x1 = tx(w.startMm);
      const x2 = tx(w.endMm);
      parts.push(`<rect x="${x1}" y="${yPx - halfWallPx}" width="${x2 - x1}" height="${halfWallPx * 2}" fill="#111312" stroke="none" />`);
    } else {
      const xPx = tx(w.coordMm);
      const y1 = ty(w.startMm);
      const y2 = ty(w.endMm);
      parts.push(`<rect x="${xPx - halfWallPx}" y="${y1}" width="${halfWallPx * 2}" height="${y2 - y1}" fill="#111312" stroke="none" />`);
    }
  }
  parts.push(`</g>`);

  // Bukaan Pintu & Jendela (0.35mm ~1.3px)
  for (const r of solved.rooms) {
    for (const op of r.openings) {
      const lenPx = sw(op.widthMm);
      if (op.kind === "pintu") {
        if (op.side === "selatan" || op.side === "utara") {
          const hx = tx(r.xMm + op.offsetMm);
          const hy = ty(op.side === "utara" ? r.yMm : r.yMm + r.lengthMm);
          const dir = op.side === "utara" ? 1 : -1;
          parts.push(
            `<rect x="${hx}" y="${hy - halfWallPx - 0.5}" width="${lenPx}" height="${halfWallPx * 2 + 1}" fill="#F9FAF8" />`,
            `<line x1="${hx}" y1="${hy}" x2="${hx}" y2="${hy + dir * lenPx}" stroke="#111312" stroke-width="1.35" />`,
            `<path d="M ${hx} ${hy + dir * lenPx} A ${lenPx} ${lenPx} 0 0 ${op.side === "utara" ? 0 : 1} ${hx + lenPx} ${hy}" fill="none" stroke="#111312" stroke-width="0.9" stroke-dasharray="3,2" />`,
          );
        } else {
          const hx = tx(op.side === "barat" ? r.xMm : r.xMm + r.widthMm);
          const hy = ty(r.yMm + op.offsetMm);
          const dir = op.side === "barat" ? 1 : -1;
          parts.push(
            `<rect x="${hx - halfWallPx - 0.5}" y="${hy}" width="${halfWallPx * 2 + 1}" height="${lenPx}" fill="#F9FAF8" />`,
            `<line x1="${hx}" y1="${hy}" x2="${hx + dir * lenPx}" y2="${hy}" stroke="#111312" stroke-width="1.35" />`,
            `<path d="M ${hx + dir * lenPx} ${hy} A ${lenPx} ${lenPx} 0 0 ${op.side === "barat" ? 1 : 0} ${hx} ${hy + lenPx}" fill="none" stroke="#111312" stroke-width="0.9" stroke-dasharray="3,2" />`,
          );
        }
      } else {
        if (op.side === "selatan" || op.side === "utara") {
          const jx = tx(r.xMm + op.offsetMm);
          const jy = ty(op.side === "utara" ? r.yMm : r.yMm + r.lengthMm);
          parts.push(
            `<rect x="${jx}" y="${jy - halfWallPx}" width="${lenPx}" height="${halfWallPx * 2}" fill="#F9FAF8" stroke="#111312" stroke-width="1.2" />`,
            `<line x1="${jx}" y1="${jy}" x2="${jx + lenPx}" y2="${jy}" stroke="#111312" stroke-width="0.9" />`,
          );
        } else {
          const jx = tx(op.side === "barat" ? r.xMm : r.xMm + r.widthMm);
          const jy = ty(r.yMm + op.offsetMm);
          parts.push(
            `<rect x="${jx - halfWallPx}" y="${jy}" width="${halfWallPx * 2}" height="${lenPx}" fill="#F9FAF8" stroke="#111312" stroke-width="1.2" />`,
            `<line x1="${jx}" y1="${jy}" x2="${jx}" y2="${jy + lenPx}" stroke="#111312" stroke-width="0.9" />`,
          );
        }
      }
    }
  }

  // Jaringan Pipa Steiner Rektilinear (Biru Air Bersih & Terakota Air Kotor)
  if (showPlumbing && plumbing.segments.length > 0) {
    for (const seg of plumbing.segments) {
      const col = seg.kind === "bersih" ? "#1A4F7A" : "#8C2D19";
      const dash = seg.kind === "bersih" ? "none" : "5,3";
      parts.push(
        `<line x1="${tx(seg.x1Mm)}" y1="${ty(seg.y1Mm)}" x2="${tx(seg.x2Mm)}" y2="${ty(seg.y2Mm)}" stroke="${col}" stroke-width="1.6" stroke-dasharray="${dash}" />`,
      );
    }
    parts.push(
      `<circle cx="${tx(plumbing.sourceMm.xMm)}" cy="${ty(plumbing.sourceMm.yMm)}" r="4" fill="#1A4F7A" />`,
      `<text x="${tx(plumbing.sourceMm.xMm) + 7}" y="${ty(plumbing.sourceMm.yMm) + 3}" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#1A4F7A">SUMBER AIR</text>`,
    );
  }

  // Garis Ukur (0.18mm / 0.8px) total lebar & total panjang
  const dimTopY = marginTop - 28;
  const dimLeftX = marginLeft - 32;
  parts.push(
    `<g stroke="#4B524E" stroke-width="0.85">`,
    `<line x1="${tx(0)}" y1="${dimTopY}" x2="${tx(solved.totalWidthMm)}" y2="${dimTopY}" />`,
    `<line x1="${tx(0)}" y1="${dimTopY - 5}" x2="${tx(0)}" y2="${dimTopY + 5}" />`,
    `<line x1="${tx(solved.totalWidthMm)}" y1="${dimTopY - 5}" x2="${tx(solved.totalWidthMm)}" y2="${dimTopY + 5}" />`,
    `<line x1="${dimLeftX}" y1="${ty(0)}" x2="${dimLeftX}" y2="${ty(solved.totalLengthMm)}" />`,
    `<line x1="${dimLeftX - 5}" y1="${ty(0)}" x2="${dimLeftX + 5}" y2="${ty(0)}" />`,
    `<line x1="${dimLeftX - 5}" y1="${ty(solved.totalLengthMm)}" x2="${dimLeftX + 5}" y2="${ty(solved.totalLengthMm)}" />`,
    `</g>`,
    `<text x="${tx(solved.totalWidthMm / 2)}" y="${dimTopY - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#111312">${solved.totalWidthMm} mm (${(solved.totalWidthMm / 1000).toFixed(2)} m)</text>`,
    `<text x="${dimLeftX - 8}" y="${ty(solved.totalLengthMm / 2)}" text-anchor="middle" transform="rotate(-90 ${dimLeftX - 8} ${ty(solved.totalLengthMm / 2)})" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#111312">${solved.totalLengthMm} mm (${(solved.totalLengthMm / 1000).toFixed(2)} m)</text>`,
  );

  // Etiket Gambar Teknik 90 Derajat (Title Block) di pojok kanan bawah
  const tbW = 290;
  const tbH = 74;
  const tbX = svgW - tbW - 12;
  const tbY = svgH - tbH - 12;
  parts.push(
    `<g>`,
    `<rect x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" fill="#F9FAF8" stroke="#111312" stroke-width="1.4" />`,
    `<line x1="${tbX}" y1="${tbY + 24}" x2="${tbX + tbW}" y2="${tbY + 24}" stroke="#111312" stroke-width="0.9" />`,
    `<line x1="${tbX}" y1="${tbY + 50}" x2="${tbX + tbW}" y2="${tbY + 50}" stroke="#111312" stroke-width="0.9" />`,
    `<line x1="${tbX + 180}" y1="${tbY + 50}" x2="${tbX + 180}" y2="${tbY + tbH}" stroke="#111312" stroke-width="0.9" />`,
    `<text x="${tbX + 8}" y="${tbY + 16}" font-family="Archivo Narrow, sans-serif" font-size="11.5" font-weight="700" fill="#111312">${esc(spec.title.toUpperCase())}</text>`,
    `<text x="${tbX + 8}" y="${tbY + 41}" font-family="JetBrains Mono, monospace" font-size="9" fill="#4B524E">TIPE: ${esc(spec.buildingType)} • ATAP ${spec.roofPitchDeg}°</text>`,
    `<text x="${tbX + 8}" y="${tbY + 66}" font-family="JetBrains Mono, monospace" font-size="9" fill="#111312">UKURBANGUN • LUAS ${solved.footprintAreaM2} m²</text>`,
    `<text x="${tbX + 188}" y="${tbY + 66}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#111312">SKALA ${esc(spec.scaleText)}</text>`,
    `</g>`,
  );

  // Bingkai luar gambar teknik 90 derajat
  parts.unshift(
    `<rect x="6" y="6" width="${svgW - 12}" height="${svgH - 12}" fill="#F9FAF8" stroke="#111312" stroke-width="1.4" />`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" class="blueprint-svg" role="img" aria-label="Gambar kerja arsitektur ${esc(spec.title)}">${parts.join("")}</svg>`;
}

export function exportBlueprintA4Html(
  spec: BuildingSpec,
  solved: SolvedFloorplan,
  plumbing: PlumbingNetwork,
  audit: SniAuditReport,
  rab: RabEstimate,
): string {
  const svg = renderBlueprintSvg(spec, solved, plumbing, audit, {
    showPlumbing: true,
    showSniOverlay: true,
  });

  const rabRows = rab.items
    .map(
      (i) =>
        `<tr><td>${esc(i.category)}</td><td>${esc(i.item)}</td><td class="num">${i.qty}</td><td>${esc(i.unit)}</td><td>${esc(i.note)}</td></tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Gambar Kerja &amp; RAB — ${esc(spec.title)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; border-radius: 0; }
  body { margin: 0; padding: 14px; background: #F9FAF8; color: #111312; font-family: "Archivo Narrow", Arial, sans-serif; }
  .sheet { max-width: 190mm; margin: 0 auto; }
  .svg-wrap svg { width: 100%; height: auto; display: block; }
  h2 { font-size: 12pt; margin: 14px 0 6px 0; border-bottom: 1.5pt solid #111312; padding-bottom: 3px; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; font-family: "JetBrains Mono", monospace; font-size: 8pt; }
  th, td { border: 1px solid #111312; padding: 4px 6px; text-align: left; }
  th { background: #F0F2EE; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  @media print { body { padding: 0; background: #F9FAF8; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
<div class="sheet">
  <div class="svg-wrap">${svg}</div>
  <h2>Daftar Kebutuhan Material SNI (${rab.wallMaterial === "bata_merah" ? "Bata Merah" : "Bata Ringan Hebel"})</h2>
  <table>
    <thead><tr><th>Pekerjaan</th><th>Material</th><th class="num">Volume</th><th>Satuan</th><th>Keterangan</th></tr></thead>
    <tbody>${rabRows}</tbody>
  </table>
</div>
</body>
</html>
`;
}

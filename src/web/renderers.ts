import { exportDxfR12 } from "../core/dxf.js";
import { CompileUkurResult } from "../core/types.js";

export type SpecTab = "rab" | "kode" | "audit";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderReadoutStrip(res: CompileUkurResult): string {
  if (!res.spec || !res.solved || !res.rab || !res.audit || !res.plumbing) {
    return `<div class="readout-cell"><span class="readout-label">Status Kompilasi</span><span class="readout-val is-warn">Perlu perbaikan sintaks / kendala ruang</span></div>`;
  }

  const matLabel = res.rab.wallMaterial === "bata_merah" ? "Bata Merah" : "Hebel AAC";
  return `
    <div class="readout-cell">
      <span class="readout-label">Luas Bangunan</span>
      <span class="readout-val">${res.solved.footprintAreaM2} m&sup2; (${res.solved.totalWidthMm}&times;${res.solved.totalLengthMm}mm)</span>
    </div>
    <div class="readout-cell">
      <span class="readout-label">Dinding Bersih (${matLabel})</span>
      <span class="readout-val">${res.rab.summary.bataCount} bh (${res.rab.netWallAreaM2} m&sup2;)</span>
    </div>
    <div class="readout-cell">
      <span class="readout-label">Semen &amp; Besi Pokok</span>
      <span class="readout-val">${res.rab.summary.semenSak50kg} sak &bull; ${res.rab.summary.besiPokok10mmBatang} btg &Oslash;10</span>
    </div>
    <div class="readout-cell">
      <span class="readout-label">Audit SNI &amp; Pipa</span>
      <span class="readout-val ${res.audit.allCompliant ? "" : "is-warn"}">${res.audit.compliantCount}/${res.audit.totalAudited} ruang patuh &bull; ${res.plumbing.cleanPipeMeters}m PVC</span>
    </div>`;
}

export function renderRabTab(res: CompileUkurResult): string {
  if (!res.rab || !res.spec) {
    return `<div class="diag-box">Perbaiki sintaks .ukur untuk menghitung RAB SNI.</div>`;
  }

  const rows = res.rab.items
    .map(
      (i) => `<tr>
        <td>${esc(i.category)}</td>
        <td><strong>${esc(i.item)}</strong></td>
        <td class="num">${i.qty}</td>
        <td class="mono">${esc(i.unit)}</td>
        <td>${esc(i.note)}</td>
      </tr>`,
    )
    .join("");

  return `
    <h2 class="sec-title">Daftar Belanja Toko Bangunan SNI &mdash; ${esc(res.spec.title)} (${res.rab.wallMaterial === "bata_merah" ? "Bata Merah" : "Bata Ringan Hebel"})</h2>
    <div class="table-scroll">
      <table class="tech-table">
        <thead>
          <tr>
            <th>Pekerjaan</th>
            <th>Kebutuhan Material</th>
            <th class="num">Volume</th>
            <th>Satuan</th>
            <th>Catatan Teknis SNI</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export function renderKodeTab(res: CompileUkurResult, sourceText: string): string {
  const diagHtml = res.diagnostics
    .map(
      (d) =>
        `<div class="diag-box"><strong>[${esc(d.code)}] baris ${d.line}:</strong> ${esc(d.message)}</div>`,
    )
    .join("");

  const dxfPreview =
    res.spec && res.solved && res.plumbing
      ? exportDxfR12(res.spec, res.solved, res.plumbing)
      : "Belum dapat menghasilkan DXF karena sintaks atau kendala geometri gagal.";

  return `
    ${diagHtml}
    <div class="two-col">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h2 class="sec-title" style="margin:0;border:0;">Kode Sumber Deklaratif .ukur</h2>
          <div style="display:flex;gap:6px;">
            <button type="button" id="btn-apply-ukur" class="btn-ink">Kompilasi Kode</button>
            <button type="button" id="btn-share-ukur" class="btn-outline">Salin Tautan</button>
          </div>
        </div>
        <textarea id="ukur-editor" class="code-box" spellcheck="false" aria-label="Editor kode UkurBangun">${esc(sourceText)}</textarea>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h2 class="sec-title" style="margin:0;border:0;">Keluaran AutoCAD .DXF R12 (mm)</h2>
          <span class="mono" style="font-size:0.74rem;color:#4B524E;">Siap buka AutoCAD / LibreCAD</span>
        </div>
        <textarea class="code-box" readonly aria-label="Pratinjau keluaran DXF">${esc(dxfPreview)}</textarea>
      </div>
    </div>`;
}

export function renderAuditTab(res: CompileUkurResult): string {
  if (!res.audit || !res.plumbing || !res.solved) {
    return `<div class="diag-box">Lengkapi rancangan untuk melihat audit pencahayaan SNI &amp; jaringan pipa.</div>`;
  }

  const auditRows = res.audit.rooms
    .map(
      (r) => `<tr>
        <td>${esc(r.roomName)}</td>
        <td class="num">${r.areaM2} m&sup2;</td>
        <td class="num">${r.windowAreaM2} m&sup2;</td>
        <td class="num">${r.daylightRatioPct}% (min ${r.requiredRatioPct}%)</td>
        <td>${r.compliantDaylight && r.compliantDoor ? "PATUH SNI" : "PERLU BUKAAN"}</td>
      </tr>`,
    )
    .join("");

  return `
    <div class="two-col">
      <div>
        <h2 class="sec-title">Audit Pencahayaan &amp; Penghawaan Alami (SNI)</h2>
        <div class="table-scroll">
          <table class="tech-table">
            <thead>
              <tr>
                <th>Ruang</th>
                <th class="num">Luas</th>
                <th class="num">Jendela</th>
                <th class="num">Rasio Cahaya</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${auditRows}</tbody>
          </table>
        </div>
      </div>
      <div>
        <h2 class="sec-title">Jaringan Pipa Steiner &amp; CLI Lokal</h2>
        <p style="margin:0 0 10px 0;font-family:var(--font-mono);font-size:0.8rem;">
          Sumber Air: (${res.plumbing.sourceMm.xMm}mm, ${res.plumbing.sourceMm.yMm}mm) &bull;
          Ruang Basah: ${res.plumbing.wetRoomIds.join(", ") || "tidak ada"}<br />
          Pipa Bersih PVC 1/2": <strong>${res.plumbing.cleanPipeMeters} m</strong> &bull;
          Pipa Kotor PVC 3": <strong>${res.plumbing.wastePipeMeters} m</strong>
        </p>
        <pre class="code-box" style="min-height:auto;">ukur periksa examples/01-rumah-tumbuh-tipe-36.ukur
ukur rab examples/01-rumah-tumbuh-tipe-36.ukur --dinding bata_merah
ukur dxf examples/01-rumah-tumbuh-tipe-36.ukur -o tipe36.dxf
ukur cetak examples/01-rumah-tumbuh-tipe-36.ukur -o gambar-a4.html</pre>
      </div>
    </div>`;
}

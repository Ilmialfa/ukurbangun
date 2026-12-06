import "./style.css";
import { compileUkur } from "../core/compiler.js";
import { exportDxfR12 } from "../core/dxf.js";
import {
  exportBlueprintA4Html,
  renderBlueprintSvg,
} from "../core/exporters/blueprint-svg.js";
import { CompileUkurResult, WallMaterial } from "../core/types.js";
import { getUkurPresetById, UKUR_PRESETS } from "../presets/index.js";
import {
  renderAuditTab,
  renderKodeTab,
  renderRabTab,
  renderReadoutStrip,
  SpecTab,
} from "./renderers.js";
import { decodeUkurHash, encodeUkurHash } from "./url-state.js";

const presetSelect = document.getElementById("preset-select") as HTMLSelectElement;
const wallMaterialSelect = document.getElementById("wall-material-select") as HTMLSelectElement;
const chkPlumbing = document.getElementById("chk-plumbing") as HTMLInputElement;
const chkSni = document.getElementById("chk-sni") as HTMLInputElement;
const sheetMetaNote = document.getElementById("sheet-meta-note") as HTMLSpanElement;
const blueprintHost = document.getElementById("blueprint-host") as HTMLDivElement;
const readoutStrip = document.getElementById("readout-strip") as HTMLDivElement;
const specPanel = document.getElementById("spec-panel") as HTMLDivElement;
const footerDim = document.getElementById("footer-dim") as HTMLSpanElement;
const printOnlyBlueprint = document.getElementById("print-only-blueprint") as HTMLElement;

let activePresetId = UKUR_PRESETS[0]!.id;
let activeTab: SpecTab = "rab";
let currentSource = UKUR_PRESETS[0]!.source;
let wallMaterial: WallMaterial = "hebel";
let showPlumbing = true;
let showSniOverlay = true;
let lastResult: CompileUkurResult = compileUkur(currentSource, { wallMaterial });

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function renderPanel(): void {
  if (activeTab === "rab") {
    specPanel.innerHTML = renderRabTab(lastResult);
  } else if (activeTab === "kode") {
    specPanel.innerHTML = renderKodeTab(lastResult, currentSource);
    const editor = document.getElementById("ukur-editor") as HTMLTextAreaElement | null;
    document.getElementById("btn-apply-ukur")?.addEventListener("click", () => {
      if (editor) {
        currentSource = editor.value;
        compileAndRender();
      }
    });
    document.getElementById("btn-share-ukur")?.addEventListener("click", () => {
      const h = encodeUkurHash(currentSource);
      history.replaceState(null, "", h);
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(window.location.href);
      }
      sheetMetaNote.textContent = "Tautan gambar kerja (#ukur=) disalin ke clipboard.";
    });
  } else {
    specPanel.innerHTML = renderAuditTab(lastResult);
  }
}

function compileAndRender(): void {
  lastResult = compileUkur(currentSource, { wallMaterial });

  if (lastResult.spec && lastResult.solved && lastResult.plumbing && lastResult.audit && lastResult.rab) {
    const svg = renderBlueprintSvg(
      lastResult.spec,
      lastResult.solved,
      lastResult.plumbing,
      lastResult.audit,
      { showPlumbing, showSniOverlay },
    );
    blueprintHost.innerHTML = svg;
    sheetMetaNote.textContent = `${lastResult.solved.rooms.length} ruang • tebal dinding ${lastResult.spec.wallThicknessMm}mm`;
    footerDim.textContent = `${lastResult.spec.title} • ${lastResult.solved.totalWidthMm}×${lastResult.solved.totalLengthMm}mm`;

    // Siapkan lembar cetak A4 1:100
    const a4Full = exportBlueprintA4Html(
      lastResult.spec,
      lastResult.solved,
      lastResult.plumbing,
      lastResult.audit,
      lastResult.rab,
    );
    const bodyMatch = /<body>([\s\S]*)<\/body>/.exec(a4Full);
    printOnlyBlueprint.innerHTML = bodyMatch ? bodyMatch[1]! : `<div class="svg-wrap">${svg}</div>`;
  } else {
    blueprintHost.innerHTML = `<div class="diag-box">Tidak dapat menggambar denah — periksa galat pada tab Kode .ukur &amp; .DXF R12.</div>`;
  }

  readoutStrip.innerHTML = renderReadoutStrip(lastResult);
  renderPanel();
}

function init(): void {
  for (const p of UKUR_PRESETS) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label;
    presetSelect.appendChild(opt);
  }

  const fromHash = decodeUkurHash(window.location.hash);
  if (fromHash) {
    currentSource = fromHash;
    activePresetId = "";
  } else {
    presetSelect.value = UKUR_PRESETS[0]!.id;
    currentSource = UKUR_PRESETS[0]!.source;
  }

  // Sinkronkan pilihan dinding awal dari preset pertama
  const initialRes = compileUkur(currentSource);
  if (initialRes.spec) {
    wallMaterial = initialRes.spec.wallMaterial;
    wallMaterialSelect.value = wallMaterial;
  }

  presetSelect.addEventListener("change", () => {
    const chosen = getUkurPresetById(presetSelect.value);
    if (!chosen) return;
    activePresetId = chosen.id;
    currentSource = chosen.source;
    const probe = compileUkur(currentSource);
    if (probe.spec) {
      wallMaterial = probe.spec.wallMaterial;
      wallMaterialSelect.value = wallMaterial;
    }
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    compileAndRender();
  });

  wallMaterialSelect.addEventListener("change", () => {
    wallMaterial = wallMaterialSelect.value === "bata_merah" ? "bata_merah" : "hebel";
    compileAndRender();
  });

  chkPlumbing.addEventListener("change", () => {
    showPlumbing = chkPlumbing.checked;
    compileAndRender();
  });

  chkSni.addEventListener("change", () => {
    showSniOverlay = chkSni.checked;
    compileAndRender();
  });

  document.getElementById("btn-export-dxf")?.addEventListener("click", () => {
    if (!lastResult.spec || !lastResult.solved || !lastResult.plumbing) return;
    const dxf = exportDxfR12(lastResult.spec, lastResult.solved, lastResult.plumbing);
    const slug = (activePresetId || "denah-ukurbangun").replace(/[^a-z0-9\-]/gi, "-");
    triggerDownload(`${slug}.dxf`, dxf, "application/dxf");
  });

  document.getElementById("btn-print-sheet")?.addEventListener("click", () => {
    window.print();
  });

  document.querySelectorAll<HTMLButtonElement>(".spec-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".spec-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      activeTab = (btn.dataset.tab as SpecTab) ?? "rab";
      renderPanel();
    });
  });

  compileAndRender();
}

init();

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compileUkur } from "../src/core/compiler.js";
import { exportBlueprintA4Html, renderBlueprintSvg } from "../src/core/exporters/blueprint-svg.js";
import { getUkurPresetById, UKUR_PRESETS } from "../src/presets/index.js";

describe("5 Authentic Indonesian Presets & A4 Rapidograph Blueprint Exporter", () => {
  it("compiles all 5 bundled presets cleanly without geometric overlap errors", () => {
    assert.equal(UKUR_PRESETS.length, 5);
    for (const preset of UKUR_PRESETS) {
      const res = compileUkur(preset.source);
      assert.equal(res.ok, true, `Preset ${preset.id} failed: ${JSON.stringify(res.diagnostics)}`);
      assert.ok(res.spec && res.solved && res.plumbing && res.audit && res.rab);
      assert.ok(res.solved.rooms.length >= 2);
      assert.equal(res.audit.allCompliant, true, `Preset ${preset.id} SNI violation`);
    }
  });

  it("looks up presets by exact ID and renders Rapidograph SVG + ISO Title Block", () => {
    const preset = getUkurPresetById("01-rumah-tumbuh-tipe-36");
    assert.ok(preset);
    const res = compileUkur(preset.source);
    assert.ok(res.spec && res.solved && res.plumbing && res.audit && res.rab);

    const svg = renderBlueprintSvg(res.spec, res.solved, res.plumbing, res.audit, {
      showPlumbing: true,
      showSniOverlay: true,
    });
    assert.ok(svg.includes("<svg"));
    assert.ok(svg.includes("RUMAH TUMBUH TIPE 36"));
    assert.ok(svg.includes("UKURBANGUN"));
    assert.ok(svg.includes("SKALA 1:100"));

    const html = exportBlueprintA4Html(res.spec, res.solved, res.plumbing, res.audit, res.rab);
    assert.ok(html.includes("@page"));
    assert.ok(html.includes("A4 portrait"));
    assert.ok(html.includes("Daftar Kebutuhan Material SNI"));
  });
});

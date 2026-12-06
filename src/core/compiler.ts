import { parseUkur } from "./parser.js";
import { computeRectilinearSteinerPlumbing } from "./plumbing.js";
import { estimateSniMaterials } from "./rab.js";
import { auditSniFloorplan } from "./sni-audit.js";
import { solveFloorplan } from "./solver.js";
import { CompileUkurResult, WallMaterial } from "./types.js";

export function compileUkur(
  source: string,
  options?: { wallMaterial?: WallMaterial },
): CompileUkurResult {
  const { spec, diagnostics } = parseUkur(source);
  if (!spec || diagnostics.some((d) => d.severity === "error")) {
    return {
      ok: false,
      spec: null,
      solved: null,
      plumbing: null,
      audit: null,
      rab: null,
      diagnostics,
    };
  }

  const { solved, diagnostics: solveDiags } = solveFloorplan(spec);
  diagnostics.push(...solveDiags);
  if (!solved || diagnostics.some((d) => d.severity === "error")) {
    return {
      ok: false,
      spec,
      solved,
      plumbing: null,
      audit: null,
      rab: null,
      diagnostics,
    };
  }

  const plumbing = computeRectilinearSteinerPlumbing(solved, spec.waterSourceMm);
  const { audit, diagnostics: sniDiags } = auditSniFloorplan(solved);
  diagnostics.push(...sniDiags);
  const rab = estimateSniMaterials(spec, solved, plumbing, options?.wallMaterial);

  return {
    ok: !diagnostics.some((d) => d.severity === "error"),
    spec,
    solved,
    plumbing,
    audit,
    rab,
    diagnostics,
  };
}

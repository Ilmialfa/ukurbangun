import { SniAuditReport, SniRoomAudit, SolvedFloorplan, UkurDiagnostic } from "./types.js";

/**
 * Audit pencahayaan & penghawaan alami mengacu SNI 03-6572-2001 / Kemenkes Rumah Sehat:
 * - Ruang huni/kerja/ibadah/layanan >= 10% luas lantai (teras terbuka dianggap 100%)
 * - Kamar mandi / WC >= 5% luas lantai
 * - Lebar pintu minimal >= 800mm (ruang huni) dan >= 700mm (kamar mandi/WC)
 */
export function auditSniFloorplan(solved: SolvedFloorplan): {
  audit: SniAuditReport;
  diagnostics: UkurDiagnostic[];
} {
  const diagnostics: UkurDiagnostic[] = [];
  const roomAudits: SniRoomAudit[] = [];

  for (const r of solved.rooms) {
    const areaM2 = Math.round(((r.widthMm * r.lengthMm) / 1_000_000) * 100) / 100;
    const windowAreaM2 =
      Math.round(
        r.openings
          .filter((o) => o.kind === "jendela")
          .reduce((acc, o) => acc + (o.widthMm * o.heightMm) / 1_000_000, 0) * 100,
      ) / 100;

    const isOpenOrService = r.kind === "teras";
    const requiredRatioPct = isOpenOrService ? 0 : r.kind === "mandi" ? 5 : 10;
    const daylightRatioPct = isOpenOrService
      ? 100
      : areaM2 > 0
        ? Math.round((windowAreaM2 / areaM2) * 1000) / 10
        : 0;

    const compliantDaylight = daylightRatioPct >= requiredRatioPct;
    if (!compliantDaylight) {
      diagnostics.push({
        code: "UKR-S001",
        severity: "warning",
        line: r.line,
        message: `Ventilasi/cahaya alami "${r.name}" hanya ${daylightRatioPct}% (SNI mensyaratkan minimal ${requiredRatioPct}% luas lantai).`,
        hint: "Perlebar ukuran jendela atau tambah bukaan ventilasi pada dinding luar.",
      });
    }

    const doors = r.openings.filter((o) => o.kind === "pintu");
    const doorMinMm = doors.length > 0 ? Math.min(...doors.map((d) => d.widthMm)) : null;
    const reqDoorMm = r.kind === "mandi" ? 700 : 800;
    const compliantDoor = doorMinMm === null || doorMinMm >= reqDoorMm;

    if (!compliantDoor) {
      diagnostics.push({
        code: "UKR-S002",
        severity: "warning",
        line: r.line,
        message: `Pintu "${r.name}" selebar ${doorMinMm}mm di bawah lebar ergonomis minimal ${reqDoorMm}mm.`,
      });
    }

    roomAudits.push({
      roomId: r.id,
      roomName: r.name,
      areaM2,
      windowAreaM2,
      daylightRatioPct,
      requiredRatioPct,
      compliantDaylight,
      doorMinMm,
      compliantDoor,
    });
  }

  const compliantCount = roomAudits.filter((a) => a.compliantDaylight && a.compliantDoor).length;

  return {
    audit: {
      rooms: roomAudits,
      compliantCount,
      totalAudited: roomAudits.length,
      allCompliant: compliantCount === roomAudits.length,
    },
    diagnostics,
  };
}

import { PipeSegment, PlumbingNetwork, SolvedFloorplan } from "./types.js";

/**
 * Pohon Steiner Rektilinear pada kisi Hanan:
 * Menghubungkan SUMBER_AIR menuju seluruh ruang basah dengan batang utama
 * horizontal rata-rata berbobot, meminimalkan total panjang pipa PVC.
 */
export function computeRectilinearSteinerPlumbing(
  solved: SolvedFloorplan,
  sourceRaw: { xMm: number; yMm: number },
): PlumbingNetwork {
  const wetRooms = solved.rooms.filter((r) => r.hasWater);
  const sourceMm = {
    xMm: Math.round(sourceRaw.xMm),
    yMm: Math.round(sourceRaw.yMm),
  };
  const drainTargetMm = {
    xMm: solved.totalWidthMm + 800,
    yMm: Math.round(solved.totalLengthMm / 2),
  };

  if (wetRooms.length === 0) {
    return {
      sourceMm,
      drainTargetMm,
      wetRoomIds: [],
      segments: [],
      cleanPipeMeters: 0,
      wastePipeMeters: 0,
    };
  }

  const centers = wetRooms.map((r) => ({
    id: r.id,
    xMm: Math.round(r.xMm + r.widthMm / 2),
    yMm: Math.round(r.yMm + r.lengthMm / 2),
  }));

  // Garis batang Steiner horizontal di median koordinat Y seluruh ruang basah & sumber
  const allYs = [...centers.map((c) => c.yMm), sourceMm.yMm].sort((a, b) => a - b);
  const trunkY = allYs[Math.floor(allYs.length / 2)]!;
  const allXs = [...centers.map((c) => c.xMm), sourceMm.xMm];
  const minTrunkX = Math.min(...allXs);
  const maxTrunkX = Math.max(...allXs);

  const segments: PipeSegment[] = [];

  const pushSeg = (kind: "bersih" | "kotor", x1: number, y1: number, x2: number, y2: number) => {
    const len = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    if (len > 0) {
      segments.push({ kind, x1Mm: x1, y1Mm: y1, x2Mm: x2, y2Mm: y2, lengthMm: len });
    }
  };

  // Jaringan Air Bersih (PVC 1/2")
  pushSeg("bersih", minTrunkX, trunkY, maxTrunkX, trunkY);
  pushSeg("bersih", sourceMm.xMm, sourceMm.yMm, sourceMm.xMm, trunkY);
  for (const c of centers) {
    pushSeg("bersih", c.xMm, trunkY, c.xMm, c.yMm);
  }

  // Jaringan Air Kotor (PVC 3") paralel digeser 120mm menuju titik pembuangan septik
  const drainTrunkY = trunkY + 120;
  const maxDrainX = Math.max(...centers.map((c) => c.xMm), drainTargetMm.xMm);
  const minDrainX = Math.min(...centers.map((c) => c.xMm));
  pushSeg("kotor", minDrainX, drainTrunkY, maxDrainX, drainTrunkY);
  pushSeg("kotor", drainTargetMm.xMm, drainTrunkY, drainTargetMm.xMm, drainTargetMm.yMm);
  for (const c of centers) {
    pushSeg("kotor", c.xMm + 120, drainTrunkY, c.xMm + 120, c.yMm + 120);
  }

  const cleanMm = segments.filter((s) => s.kind === "bersih").reduce((a, s) => a + s.lengthMm, 0);
  const wasteMm = segments.filter((s) => s.kind === "kotor").reduce((a, s) => a + s.lengthMm, 0);

  return {
    sourceMm,
    drainTargetMm,
    wetRoomIds: wetRooms.map((r) => r.id),
    segments,
    cleanPipeMeters: Math.ceil(cleanMm / 1000),
    wastePipeMeters: Math.ceil(wasteMm / 1000),
  };
}

import {
  BuildingSpec,
  RoomSpec,
  SolvedFloorplan,
  SolvedRoom,
  UkurDiagnostic,
  WallSegment,
} from "./types.js";

function mergeIntervals(intervals: Array<[number, number]>): Array<[number, number]> {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out: Array<[number, number]> = [sorted[0]!];
  for (let i = 1; i < sorted.length; i += 1) {
    const cur = sorted[i]!;
    const last = out[out.length - 1]!;
    if (cur[0] <= last[1]) {
      last[1] = Math.max(last[1], cur[1]);
    } else {
      out.push([...cur] as [number, number]);
    }
  }
  return out;
}

function deduplicateWalls(rooms: SolvedRoom[]): WallSegment[] {
  const hMap = new Map<number, Array<[number, number]>>();
  const vMap = new Map<number, Array<[number, number]>>();

  const addSeg = (map: Map<number, Array<[number, number]>>, coord: number, s: number, e: number) => {
    const arr = map.get(coord) ?? [];
    arr.push([s, e]);
    map.set(coord, arr);
  };

  for (const r of rooms) {
    addSeg(hMap, r.yMm, r.xMm, r.xMm + r.widthMm);
    addSeg(hMap, r.yMm + r.lengthMm, r.xMm, r.xMm + r.widthMm);
    addSeg(vMap, r.xMm, r.yMm, r.yMm + r.lengthMm);
    addSeg(vMap, r.xMm + r.widthMm, r.yMm, r.yMm + r.lengthMm);
  }

  const walls: WallSegment[] = [];

  for (const [y, rawSegs] of hMap.entries()) {
    const merged = mergeIntervals(rawSegs);
    for (const [s, e] of merged) {
      const hasAbove = rooms.some((r) => r.yMm + r.lengthMm === y && r.xMm < e && r.xMm + r.widthMm > s);
      const hasBelow = rooms.some((r) => r.yMm === y && r.xMm < e && r.xMm + r.widthMm > s);
      walls.push({
        axis: "H",
        coordMm: y,
        startMm: s,
        endMm: e,
        lengthMm: e - s,
        shared: hasAbove && hasBelow,
      });
    }
  }

  for (const [x, rawSegs] of vMap.entries()) {
    const merged = mergeIntervals(rawSegs);
    for (const [s, e] of merged) {
      const hasLeft = rooms.some((r) => r.xMm + r.widthMm === x && r.yMm < e && r.yMm + r.lengthMm > s);
      const hasRight = rooms.some((r) => r.xMm === x && r.yMm < e && r.yMm + r.lengthMm > s);
      walls.push({
        axis: "V",
        coordMm: x,
        startMm: s,
        endMm: e,
        lengthMm: e - s,
        shared: hasLeft && hasRight,
      });
    }
  }

  return walls;
}

export function solveFloorplan(spec: BuildingSpec): {
  solved: SolvedFloorplan | null;
  diagnostics: UkurDiagnostic[];
} {
  const diagnostics: UkurDiagnostic[] = [];
  const roomMap = new Map(spec.rooms.map((r) => [r.id, r]));

  const xPos = new Map<string, number>();
  const yPos = new Map<string, number>();

  for (const a of spec.anchors) {
    if (!roomMap.has(a.roomId)) {
      diagnostics.push({
        code: "UKR-G002",
        severity: "error",
        line: a.line,
        message: `LETAK merujuk ruang "${a.roomId}" yang belum dideklarasikan.`,
      });
      continue;
    }
    xPos.set(a.roomId, Math.round(a.xMm));
    yPos.set(a.roomId, Math.round(a.yMm));
  }

  // Validasi referensi kendala
  for (const c of spec.constraints) {
    if (!roomMap.has(c.subjectId) || !roomMap.has(c.targetId)) {
      diagnostics.push({
        code: "UKR-G002",
        severity: "error",
        line: c.line,
        message: `Kendala spasial ${c.subjectId} ${c.op} ${c.targetId} merujuk ruang tak dikenal.`,
      });
    }
  }

  const maxIters = Math.max(12, spec.rooms.length * 4);
  for (let iter = 0; iter < maxIters; iter += 1) {
    let changed = false;
    for (const c of spec.constraints) {
      const sub = roomMap.get(c.subjectId);
      const tgt = roomMap.get(c.targetId);
      if (!sub || !tgt) continue;

      const tx = xPos.get(tgt.id);
      const ty = yPos.get(tgt.id);

      if (tx !== undefined) {
        let nextX: number | undefined;
        if (c.op === "TIMUR") nextX = tx + tgt.widthMm;
        else if (c.op === "BARAT") nextX = tx - sub.widthMm;
        else if (c.op === "SEJAJAR_KIRI") nextX = tx;
        else if (c.op === "SEJAJAR_KANAN") nextX = tx + tgt.widthMm - sub.widthMm;
        else if (c.op === "TERPUSAT_X") nextX = tx + Math.round((tgt.widthMm - sub.widthMm) / 2);

        if (nextX !== undefined && xPos.get(sub.id) !== nextX) {
          xPos.set(sub.id, nextX);
          changed = true;
        }
      }

      if (ty !== undefined) {
        let nextY: number | undefined;
        if (c.op === "SELATAN") nextY = ty + tgt.lengthMm;
        else if (c.op === "UTARA") nextY = ty - sub.lengthMm;
        else if (c.op === "SEJAJAR_ATAS") nextY = ty;
        else if (c.op === "SEJAJAR_BAWAH") nextY = ty + tgt.lengthMm - sub.lengthMm;
        else if (c.op === "TERPUSAT_Y") nextY = ty + Math.round((tgt.lengthMm - sub.lengthMm) / 2);

        if (nextY !== undefined && yPos.get(sub.id) !== nextY) {
          yPos.set(sub.id, nextY);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Periksa ruang yang belum terpecahkan kedua sumbunya
  const unresolved: RoomSpec[] = [];
  for (const r of spec.rooms) {
    if (!xPos.has(r.id) || !yPos.has(r.id)) {
      unresolved.push(r);
      diagnostics.push({
        code: "UKR-G002",
        severity: "error",
        line: r.line,
        message: `Posisi X/Y ruang "${r.name}" (${r.id}) belum lengkap terikat kendala ke jangkar LETAK.`,
        hint: "Tambahkan relasi vertikal & horizontal (mis. TIMUR + SEJAJAR_ATAS) ke ruang yang sudah berposisi.",
      });
    }
  }
  if (unresolved.length > 0) {
    return { solved: null, diagnostics };
  }

  // Normalisasi kotak batas ke titik asal (0, 0) dalam milimeter bulat
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const r of spec.rooms) {
    const rx = xPos.get(r.id)!;
    const ry = yPos.get(r.id)!;
    minX = Math.min(minX, rx);
    minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx + r.widthMm);
    maxY = Math.max(maxY, ry + r.lengthMm);
  }

  const rooms: SolvedRoom[] = spec.rooms.map((r) => ({
    ...r,
    xMm: xPos.get(r.id)! - minX,
    yMm: yPos.get(r.id)! - minY,
  }));

  // Cek tumpang tindih antar ruang (luas irisan > 0)
  for (let i = 0; i < rooms.length; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      const a = rooms[i]!;
      const b = rooms[j]!;
      const ix = Math.min(a.xMm + a.widthMm, b.xMm + b.widthMm) - Math.max(a.xMm, b.xMm);
      const iy = Math.min(a.yMm + a.lengthMm, b.yMm + b.lengthMm) - Math.max(a.yMm, b.yMm);
      if (ix > 0 && iy > 0) {
        diagnostics.push({
          code: "UKR-G001",
          severity: "error",
          line: b.line,
          message: `Ruang "${a.name}" dan "${b.name}" saling tumpang tindih sebesar ${ix}mm × ${iy}mm.`,
        });
      }
    }
  }

  // Cek tabrakan daun pintu sederhana di sisi berhadapan
  const doorBoxes: Array<{ roomName: string; line: number; x1: number; y1: number; x2: number; y2: number }> = [];
  for (const r of rooms) {
    for (const op of r.openings) {
      if (op.kind !== "pintu") continue;
      if (op.side === "utara") {
        doorBoxes.push({
          roomName: r.name,
          line: r.line,
          x1: r.xMm + op.offsetMm,
          y1: r.yMm,
          x2: r.xMm + op.offsetMm + op.widthMm,
          y2: r.yMm + op.widthMm,
        });
      } else if (op.side === "selatan") {
        doorBoxes.push({
          roomName: r.name,
          line: r.line,
          x1: r.xMm + op.offsetMm,
          y1: r.yMm + r.lengthMm - op.widthMm,
          x2: r.xMm + op.offsetMm + op.widthMm,
          y2: r.yMm + r.lengthMm,
        });
      } else if (op.side === "barat") {
        doorBoxes.push({
          roomName: r.name,
          line: r.line,
          x1: r.xMm,
          y1: r.yMm + op.offsetMm,
          x2: r.xMm + op.widthMm,
          y2: r.yMm + op.offsetMm + op.widthMm,
        });
      } else {
        doorBoxes.push({
          roomName: r.name,
          line: r.line,
          x1: r.xMm + r.widthMm - op.widthMm,
          y1: r.yMm + op.offsetMm,
          x2: r.xMm + r.widthMm,
          y2: r.yMm + op.offsetMm + op.widthMm,
        });
      }
    }
  }

  for (let i = 0; i < doorBoxes.length; i += 1) {
    for (let j = i + 1; j < doorBoxes.length; j += 1) {
      const a = doorBoxes[i]!;
      const b = doorBoxes[j]!;
      if (a.roomName === b.roomName) {
        const ix = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
        const iy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
        if (ix > 10 && iy > 10) {
          diagnostics.push({
            code: "UKR-G003",
            severity: "warning",
            line: a.line,
            message: `Area ayunan dua daun pintu di "${a.roomName}" berpotensi bertabrakan (${ix}mm × ${iy}mm).`,
          });
        }
      }
    }
  }

  const walls = deduplicateWalls(rooms);
  const totalWallLengthMm = walls.reduce((acc, w) => acc + w.lengthMm, 0);
  const footprintAreaM2 = rooms.reduce((acc, r) => acc + (r.widthMm * r.lengthMm) / 1_000_000, 0);

  return {
    solved: {
      rooms,
      walls,
      totalWidthMm: maxX - minX,
      totalLengthMm: maxY - minY,
      footprintAreaM2: Math.round(footprintAreaM2 * 100) / 100,
      totalWallLengthMm,
    },
    diagnostics,
  };
}

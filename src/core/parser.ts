import {
  BuildingSpec,
  ConstraintOp,
  OpeningSpec,
  PlacementAnchor,
  RoomKind,
  RoomSpec,
  SpatialConstraint,
  UkurDiagnostic,
  WallMaterial,
  WallSide,
} from "./types.js";

const VALID_OPS = new Set<string>([
  "TIMUR",
  "BARAT",
  "UTARA",
  "SELATAN",
  "SEJAJAR_ATAS",
  "SEJAJAR_BAWAH",
  "SEJAJAR_KIRI",
  "SEJAJAR_KANAN",
  "TERPUSAT_X",
  "TERPUSAT_Y",
]);

const VALID_SIDES = new Set<string>(["utara", "selatan", "timur", "barat"]);

export function parseMeasureToMm(raw: string): number {
  const s = raw.trim().toLowerCase();
  const m = /^(-?[0-9]+(?:\.[0-9]+)?)\s*(mm|cm|m|deg)?$/.exec(s);
  if (!m) {
    throw new Error(`Satuan ukuran tidak sah: "${raw}". Gunakan mm, cm, atau m (mis. 3000mm atau 3m).`);
  }
  const num = Number(m[1]);
  const unit = m[2] ?? "mm";
  if (unit === "m") return Math.round(num * 1000);
  if (unit === "cm") return Math.round(num * 10);
  return Math.round(num);
}

function parseAngleDeg(raw: string): number {
  const s = raw.trim().toLowerCase().replace(/deg|°/g, "").trim();
  const n = Number(s);
  if (Number.isNaN(n)) return 30;
  return Math.max(0, Math.min(60, Math.round(n)));
}

function normalizeKind(raw: string): RoomKind {
  const k = raw.trim().toLowerCase();
  if (k === "tidur" || k === "kamar") return "tidur";
  if (k === "mandi" || k === "wc" || k === "toilet" || k === "wudhu") return "mandi";
  if (k === "dapur") return "dapur";
  if (k === "teras" || k === "serambi") return "teras";
  if (k === "usaha" || k === "toko" || k === "gudang") return "usaha";
  if (k === "ibadah" || k === "sholat" || k === "mihrab") return "ibadah";
  if (k === "layanan" || k === "klinik" || k === "periksa") return "layanan";
  return "tamu";
}

export function parseUkur(source: string): {
  spec: BuildingSpec | null;
  diagnostics: UkurDiagnostic[];
} {
  const diagnostics: UkurDiagnostic[] = [];
  const lines = source.split(/\r?\n/);

  let title = "Denah Tanpa Judul";
  let buildingType = "Rumah Tinggal";
  let wallMaterial: WallMaterial = "hebel";
  let wallThicknessMm = 150;
  let wallHeightMm = 3200;
  let roofPitchDeg = 30;
  let scaleText = "1:100";

  const rooms: RoomSpec[] = [];
  const anchors: PlacementAnchor[] = [];
  const constraints: SpatialConstraint[] = [];
  let waterSourceMm = { xMm: 0, yMm: -1000 };

  let hasHeader = false;
  let mode: "TOP" | "BANGUNAN" | "RUANG" = "TOP";
  let currentRoom: RoomSpec | null = null;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNo = idx + 1;
    const line = lines[idx]!.replace(/\/\/.*$/, "").trim();
    if (!line) continue;

    if (mode !== "TOP") {
      if (line === "}") {
        if (mode === "RUANG" && currentRoom) {
          rooms.push(currentRoom);
          currentRoom = null;
        }
        mode = "TOP";
        continue;
      }

      if (mode === "BANGUNAN") {
        const prop = /^([A-Za-z_]+)\s*:\s*(.+)$/.exec(line);
        if (!prop) {
          diagnostics.push({
            code: "UKR-P002",
            severity: "error",
            line: lineNo,
            message: `Properti BANGUNAN tidak valid: "${line}".`,
          });
          continue;
        }
        const k = prop[1]!.toLowerCase();
        const rawV = prop[2]!.trim().replace(/,$/, "");
        const strM = /^"([^"]*)"$/.exec(rawV);
        const val = strM ? strM[1]! : rawV;

        try {
          if (k === "tipe") buildingType = val;
          else if (k === "dinding") wallMaterial = val.toLowerCase().includes("bata") ? "bata_merah" : "hebel";
          else if (k === "tebal_dinding") wallThicknessMm = Math.max(75, parseMeasureToMm(val));
          else if (k === "tinggi_dinding") wallHeightMm = Math.max(2000, parseMeasureToMm(val));
          else if (k === "sudut_atap") roofPitchDeg = parseAngleDeg(val);
          else if (k === "skala") scaleText = val;
        } catch (err) {
          diagnostics.push({
            code: "UKR-P003",
            severity: "error",
            line: lineNo,
            message: err instanceof Error ? err.message : String(err),
          });
        }
        continue;
      }

      if (mode === "RUANG" && currentRoom) {
        const prop = /^([A-Za-z_]+)\s*:\s*(.+)$/.exec(line);
        if (!prop) {
          diagnostics.push({
            code: "UKR-P002",
            severity: "error",
            line: lineNo,
            message: `Properti RUANG tidak valid: "${line}".`,
          });
          continue;
        }
        const k = prop[1]!.toLowerCase();
        const rawV = prop[2]!.trim().replace(/,$/, "");
        try {
          if (k === "lebar") currentRoom.widthMm = Math.max(500, parseMeasureToMm(rawV));
          else if (k === "panjang") currentRoom.lengthMm = Math.max(500, parseMeasureToMm(rawV));
          else if (k === "jenis") currentRoom.kind = normalizeKind(rawV.replace(/"/g, ""));
          else if (k === "titik_air") currentRoom.hasWater = rawV.toLowerCase() === "ya" || rawV.toLowerCase() === "true";
          else if (k === "pintu" || k === "jendela") {
            const parts = rawV.split(/[,\s]+/).filter(Boolean);
            const side = (parts[0] ?? "selatan").toLowerCase();
            if (!VALID_SIDES.has(side)) {
              diagnostics.push({
                code: "UKR-P003",
                severity: "error",
                line: lineNo,
                message: `Sisi bukaan tidak sah "${side}" (gunakan utara/selatan/timur/barat).`,
              });
              continue;
            }
            const widthMm = parts[1] ? parseMeasureToMm(parts[1]) : k === "pintu" ? 800 : 1200;
            const offsetMm = parts[2] ? parseMeasureToMm(parts[2]) : 300;
            const opening: OpeningSpec = {
              kind: k,
              side: side as WallSide,
              widthMm: Math.max(300, widthMm),
              offsetMm: Math.max(0, offsetMm),
              heightMm: k === "pintu" ? 2100 : 1200,
            };
            currentRoom.openings.push(opening);
          }
        } catch (err) {
          diagnostics.push({
            code: "UKR-P003",
            severity: "error",
            line: lineNo,
            message: err instanceof Error ? err.message : String(err),
          });
        }
        continue;
      }
    }

    const headerM = /^BANGUNAN\s+"([^"]+)"\s*\{$/.exec(line);
    if (headerM) {
      hasHeader = true;
      title = headerM[1]!;
      mode = "BANGUNAN";
      continue;
    }

    const roomM = /^RUANG\s+([A-Za-z0-9_\-]+)\s+"([^"]+)"\s*\{$/.exec(line);
    if (roomM) {
      currentRoom = {
        id: roomM[1]!,
        name: roomM[2]!,
        widthMm: 3000,
        lengthMm: 3000,
        kind: "tamu",
        hasWater: false,
        openings: [],
        line: lineNo,
      };
      mode = "RUANG";
      continue;
    }

    const anchorM = /^LETAK\s+([A-Za-z0-9_\-]+)\s+DI\s+\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/.exec(line);
    if (anchorM) {
      try {
        anchors.push({
          roomId: anchorM[1]!,
          xMm: parseMeasureToMm(anchorM[2]!),
          yMm: parseMeasureToMm(anchorM[3]!),
          line: lineNo,
        });
      } catch (err) {
        diagnostics.push({
          code: "UKR-P003",
          severity: "error",
          line: lineNo,
          message: err instanceof Error ? err.message : String(err),
        });
      }
      continue;
    }

    const waterM = /^SUMBER_AIR\s+\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/.exec(line);
    if (waterM) {
      try {
        waterSourceMm = {
          xMm: parseMeasureToMm(waterM[1]!),
          yMm: parseMeasureToMm(waterM[2]!),
        };
      } catch (err) {
        diagnostics.push({
          code: "UKR-P003",
          severity: "error",
          line: lineNo,
          message: err instanceof Error ? err.message : String(err),
        });
      }
      continue;
    }

    const relM = /^([A-Za-z0-9_\-]+)\s+([A-Z_]+)\s+([A-Za-z0-9_\-]+)$/.exec(line);
    if (relM && VALID_OPS.has(relM[2]!)) {
      constraints.push({
        subjectId: relM[1]!,
        op: relM[2]! as ConstraintOp,
        targetId: relM[3]!,
        line: lineNo,
      });
      continue;
    }

    diagnostics.push({
      code: "UKR-P001",
      severity: "error",
      line: lineNo,
      message: `Deklarasi tidak dikenal: "${line}".`,
      hint: "Gunakan BANGUNAN, RUANG, LETAK ... DI (x, y), relasi spasial, atau SUMBER_AIR.",
    });
  }

  if (mode !== "TOP") {
    diagnostics.push({
      code: "UKR-P001",
      severity: "error",
      line: lines.length,
      message: `Blok ${mode} tidak ditutup "}".`,
    });
  }

  if (!hasHeader || rooms.length === 0) {
    diagnostics.push({
      code: "UKR-P004",
      severity: "error",
      line: 1,
      message: "Berkas .ukur wajib memuat BANGUNAN dan minimal satu RUANG.",
    });
    return { spec: null, diagnostics };
  }

  return {
    spec: {
      title,
      buildingType,
      wallMaterial,
      wallThicknessMm,
      wallHeightMm,
      roofPitchDeg,
      scaleText,
      rooms,
      anchors,
      constraints,
      waterSourceMm,
    },
    diagnostics,
  };
}

export type WallMaterial = "bata_merah" | "hebel";
export type WallSide = "utara" | "selatan" | "timur" | "barat";
export type RoomKind =
  | "tamu"
  | "tidur"
  | "dapur"
  | "mandi"
  | "teras"
  | "usaha"
  | "ibadah"
  | "layanan";

export type ConstraintOp =
  | "TIMUR"
  | "BARAT"
  | "UTARA"
  | "SELATAN"
  | "SEJAJAR_ATAS"
  | "SEJAJAR_BAWAH"
  | "SEJAJAR_KIRI"
  | "SEJAJAR_KANAN"
  | "TERPUSAT_X"
  | "TERPUSAT_Y";

export interface OpeningSpec {
  kind: "pintu" | "jendela";
  side: WallSide;
  widthMm: number;
  offsetMm: number;
  heightMm: number;
}

export interface RoomSpec {
  id: string;
  name: string;
  widthMm: number;
  lengthMm: number;
  kind: RoomKind;
  hasWater: boolean;
  openings: OpeningSpec[];
  line: number;
}

export interface PlacementAnchor {
  roomId: string;
  xMm: number;
  yMm: number;
  line: number;
}

export interface SpatialConstraint {
  subjectId: string;
  op: ConstraintOp;
  targetId: string;
  line: number;
}

export interface BuildingSpec {
  title: string;
  buildingType: string;
  wallMaterial: WallMaterial;
  wallThicknessMm: number;
  wallHeightMm: number;
  roofPitchDeg: number;
  scaleText: string;
  rooms: RoomSpec[];
  anchors: PlacementAnchor[];
  constraints: SpatialConstraint[];
  waterSourceMm: { xMm: number; yMm: number };
}

export interface SolvedRoom extends RoomSpec {
  xMm: number;
  yMm: number;
}

export interface WallSegment {
  axis: "H" | "V";
  coordMm: number;
  startMm: number;
  endMm: number;
  lengthMm: number;
  shared: boolean;
}

export interface SolvedFloorplan {
  rooms: SolvedRoom[];
  walls: WallSegment[];
  totalWidthMm: number;
  totalLengthMm: number;
  footprintAreaM2: number;
  totalWallLengthMm: number;
}

export interface PipeSegment {
  kind: "bersih" | "kotor";
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
  lengthMm: number;
}

export interface PlumbingNetwork {
  sourceMm: { xMm: number; yMm: number };
  drainTargetMm: { xMm: number; yMm: number };
  wetRoomIds: string[];
  segments: PipeSegment[];
  cleanPipeMeters: number;
  wastePipeMeters: number;
}

export interface SniRoomAudit {
  roomId: string;
  roomName: string;
  areaM2: number;
  windowAreaM2: number;
  daylightRatioPct: number;
  requiredRatioPct: number;
  compliantDaylight: boolean;
  doorMinMm: number | null;
  compliantDoor: boolean;
}

export interface SniAuditReport {
  rooms: SniRoomAudit[];
  compliantCount: number;
  totalAudited: number;
  allCompliant: boolean;
}

export interface MaterialLineItem {
  category: string;
  item: string;
  qty: number;
  unit: string;
  note: string;
}

export interface RabEstimate {
  wallMaterial: WallMaterial;
  footprintM2: number;
  netWallAreaM2: number;
  roofSlopeAreaM2: number;
  items: MaterialLineItem[];
  summary: {
    semenSak50kg: number;
    pasirM3: number;
    besiPokok10mmBatang: number;
    besiBegel8mmBatang: number;
    bataCount: number;
    keramikDus: number;
    gentengUnit: number;
  };
}

export interface UkurDiagnostic {
  code: string;
  severity: "error" | "warning";
  line: number;
  message: string;
  hint?: string;
}

export interface CompileUkurResult {
  ok: boolean;
  spec: BuildingSpec | null;
  solved: SolvedFloorplan | null;
  plumbing: PlumbingNetwork | null;
  audit: SniAuditReport | null;
  rab: RabEstimate | null;
  diagnostics: UkurDiagnostic[];
}

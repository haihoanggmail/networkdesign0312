import type { CADUnitCode } from './CADTypes';

export interface CADUnitMeta {
  code: CADUnitCode;
  shortLabel: string;
  labelVi: string;
  metersPerUnit: number;
}

export const CAD_UNIT_CATALOG: Record<number, CADUnitMeta> = {
  0: { code: 0, shortLabel: 'CAD units', labelVi: 'Không đơn vị (Unitless)', metersPerUnit: Number.NaN },
  1: { code: 1, shortLabel: 'in', labelVi: 'Inch (in)', metersPerUnit: 0.0254 },
  2: { code: 2, shortLabel: 'ft', labelVi: 'Feet (ft)', metersPerUnit: 0.3048 },
  3: { code: 3, shortLabel: 'mi', labelVi: 'Dặm (Miles)', metersPerUnit: 1609.344 },
  4: { code: 4, shortLabel: 'mm', labelVi: 'Milimét (mm)', metersPerUnit: 0.001 },
  5: { code: 5, shortLabel: 'cm', labelVi: 'Centimét (cm)', metersPerUnit: 0.01 },
  6: { code: 6, shortLabel: 'm', labelVi: 'Mét (m)', metersPerUnit: 1 },
  7: { code: 7, shortLabel: 'km', labelVi: 'Kilômét (km)', metersPerUnit: 1000 },
  8: { code: 8, shortLabel: 'µin', labelVi: 'Microinch (µin)', metersPerUnit: 0.0000000254 },
  9: { code: 9, shortLabel: 'mil', labelVi: 'Mil (0.001 in)', metersPerUnit: 0.0000254 },
  10: { code: 10, shortLabel: 'yd', labelVi: 'Yard (yd)', metersPerUnit: 0.9144 },
  11: { code: 11, shortLabel: 'Å', labelVi: 'Angstrom (Å)', metersPerUnit: 0.0000000001 },
  12: { code: 12, shortLabel: 'nm', labelVi: 'Nanômét (nm)', metersPerUnit: 0.000000001 },
  13: { code: 13, shortLabel: 'µm', labelVi: 'Micrômét (µm)', metersPerUnit: 0.000001 },
  14: { code: 14, shortLabel: 'dm', labelVi: 'Decimét (dm)', metersPerUnit: 0.1 },
  15: { code: 15, shortLabel: 'dam', labelVi: 'Decamét (dam)', metersPerUnit: 10 },
  16: { code: 16, shortLabel: 'hm', labelVi: 'Héctômét (hm)', metersPerUnit: 100 },
  17: { code: 17, shortLabel: 'Gm', labelVi: 'Gigamét (Gm)', metersPerUnit: 1000000000 },
  18: { code: 18, shortLabel: 'AU', labelVi: 'Đơn vị thiên văn (AU)', metersPerUnit: 149597870700 },
  19: { code: 19, shortLabel: 'ly', labelVi: 'Năm ánh sáng (ly)', metersPerUnit: 9460730472580800 },
  20: { code: 20, shortLabel: 'pc', labelVi: 'Parsec (pc)', metersPerUnit: 30856775814913670 }
};

/**
 * Strict unit lookup. Returns `null` for Unitless (`0`) or unrecognized/unsupported unit codes
 * instead of silently falling back to millimeters.
 */
export function tryGetCADUnitMeta(code: number | undefined): CADUnitMeta | null {
  if (typeof code !== 'number' || !Number.isInteger(code) || code <= 0) {
    return null;
  }
  const meta = CAD_UNIT_CATALOG[code];
  if (!meta || !Number.isFinite(meta.metersPerUnit) || meta.metersPerUnit <= 0) {
    return null;
  }
  return meta;
}

export function getCADUnitMeta(code: number | undefined): CADUnitMeta {
  if (typeof code === 'number' && Number.isInteger(code) && CAD_UNIT_CATALOG[code]) {
    return CAD_UNIT_CATALOG[code];
  }
  return CAD_UNIT_CATALOG[4]; // Legacy fallback label for display callers
}

export function normalizeCADUnitCode(raw: unknown): CADUnitCode {
  const num = typeof raw === 'number' ? Math.trunc(raw) : parseInt(String(raw ?? ''), 10);
  if (Number.isFinite(num) && num >= 0 && num <= 20) {
    return num as CADUnitCode;
  }
  return 0;
}

/**
 * Strictly converts a CAD model-space distance to meters.
 * Returns `null` when `$INSUNITS === 0` (Unitless), unrecognized unit code, or non-finite distance.
 */
export function tryConvertCADDistanceToMeters(
  distance: number,
  unitCode: CADUnitCode | number | undefined
): number | null {
  if (typeof distance !== 'number' || !Number.isFinite(distance)) return null;
  const meta = tryGetCADUnitMeta(unitCode);
  if (!meta) return null;
  const meters = distance * meta.metersPerUnit;
  return Number.isFinite(meters) ? meters : null;
}

export function convertCADDistanceToMeters(distance: number, unitCode: CADUnitCode): number {
  const strictMeters = tryConvertCADDistanceToMeters(distance, unitCode);
  if (strictMeters !== null) return strictMeters;
  // Unitless (0) cannot be physically converted; return NaN so callers detect missing physical unit
  if (unitCode === 0 || typeof unitCode !== 'number' || !CAD_UNIT_CATALOG[unitCode]) {
    return Number.NaN;
  }
  return distance;
}

export function convertCADUnits(
  value: number,
  fromUnit: CADUnitCode,
  toUnit: CADUnitCode
): number {
  if (fromUnit === toUnit) return value;
  const fromMeta = tryGetCADUnitMeta(fromUnit);
  const toMeta = tryGetCADUnitMeta(toUnit);
  if (!fromMeta || !toMeta) return Number.NaN;
  return (value * fromMeta.metersPerUnit) / toMeta.metersPerUnit;
}

export function computeMetersPerCanvasPx(
  scaleToCanvasPx: number,
  unitCode: CADUnitCode
): number | null {
  if (!Number.isFinite(scaleToCanvasPx) || scaleToCanvasPx <= 1e-8) return null;
  const meta = tryGetCADUnitMeta(unitCode);
  if (!meta) return null;
  return meta.metersPerUnit / scaleToCanvasPx;
}

export function formatCADMeasurement(distance: number, unitCode: CADUnitCode): string {
  if (!Number.isFinite(distance)) return '—';
  const abs = Math.abs(distance);
  const formatted =
    abs >= 1000 ? distance.toFixed(1) : abs >= 10 ? distance.toFixed(2) : distance.toFixed(3);
  const strictMeta = tryGetCADUnitMeta(unitCode);
  if (!strictMeta) {
    return `${formatted} CAD units`;
  }
  if (strictMeta.code === 6) {
    return `${formatted} m`;
  }
  const meters = tryConvertCADDistanceToMeters(distance, strictMeta.code);
  if (meters === null) {
    return `${formatted} ${strictMeta.shortLabel}`;
  }
  return `${formatted} ${strictMeta.shortLabel} (${meters.toFixed(3)} m)`;
}

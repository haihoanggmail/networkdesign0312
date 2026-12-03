import type {
  MeasurementAnnotation,
  ProjectState
} from '../types/infrastructure';
import type { CADDocument } from '../cad/core/CADTypes';
import { tryGetCADUnitMeta } from '../cad/core/CADUnits';
import {
  DEFAULT_SCALE_PX_PER_METER,
  isValidScalePxPerMeter
} from '../utils/scaleUtils';
import type {
  MeasurementConfidence,
  MeasurementContext,
  MeasurementResult,
  MeasurementTrustSource,
  MeasurementUnit,
  Point2D
} from './MeasurementTypes';
import { isScaleCalibrationDrifted } from './MeasurementCalibration';

const EPSILON = 1e-6;

export function distancePx(a: Point2D, b: Point2D): number {
  if (
    !Number.isFinite(a.x) ||
    !Number.isFinite(a.y) ||
    !Number.isFinite(b.x) ||
    !Number.isFinite(b.y)
  ) {
    return 0;
  }
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function polylineSegmentsAndTotalPx(points: Point2D[]): {
  segmentPixels: number[];
  totalPx: number;
} {
  if (!Array.isArray(points) || points.length < 2) {
    return { segmentPixels: [], totalPx: 0 };
  }
  const segmentPixels: number[] = [];
  let totalPx = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = distancePx(points[i - 1], points[i]);
    segmentPixels.push(seg);
    totalPx += seg;
  }
  return { segmentPixels, totalPx };
}

export function polygonShoelaceAreaPx2(points: Point2D[]): {
  areaPx2: number;
  perimeterPx: number;
} {
  if (!Array.isArray(points) || points.length < 3) {
    const { totalPx } = polylineSegmentsAndTotalPx(points);
    return { areaPx2: 0, perimeterPx: totalPx };
  }
  let doubleArea = 0;
  let perimeterPx = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    if (
      !Number.isFinite(p1.x) ||
      !Number.isFinite(p1.y) ||
      !Number.isFinite(p2.x) ||
      !Number.isFinite(p2.y)
    ) {
      return { areaPx2: 0, perimeterPx: 0 };
    }
    doubleArea += p1.x * p2.y - p2.x * p1.y;
    perimeterPx += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  const areaPx2 = Math.abs(doubleArea) * 0.5;
  return {
    areaPx2: areaPx2 < EPSILON ? 0 : areaPx2,
    perimeterPx
  };
}

/**
 * Computes interior angle A -> vertex -> C in degrees [0, 180].
 * Returns null if either arm has zero/degenerate length.
 */
export function measureAngleDeg(a: Point2D, vertex: Point2D, c: Point2D): number | null {
  if (
    !Number.isFinite(a.x) ||
    !Number.isFinite(a.y) ||
    !Number.isFinite(vertex.x) ||
    !Number.isFinite(vertex.y) ||
    !Number.isFinite(c.x) ||
    !Number.isFinite(c.y)
  ) {
    return null;
  }
  const vax = a.x - vertex.x;
  const vay = a.y - vertex.y;
  const vcx = c.x - vertex.x;
  const vcy = c.y - vertex.y;
  const magA = Math.hypot(vax, vay);
  const magC = Math.hypot(vcx, vcy);
  if (magA <= EPSILON || magC <= EPSILON) {
    return null;
  }
  const cosTheta = Math.max(-1, Math.min(1, (vax * vcx + vay * vcy) / (magA * magC)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

export function metersToDisplayUnit(meters: number, unit: MeasurementUnit): number {
  if (!Number.isFinite(meters)) return 0;
  switch (unit) {
    case 'mm':
      return meters * 1000;
    case 'cm':
      return meters * 100;
    case 'm':
    default:
      return meters;
  }
}

export function getUnitSuffix(unit: MeasurementUnit): string {
  switch (unit) {
    case 'mm':
      return 'mm';
    case 'cm':
      return 'cm';
    case 'm':
    default:
      return 'm';
  }
}

export function formatLinearValue(
  meters: number | null,
  unit: MeasurementUnit,
  confidence: MeasurementConfidence,
  fallbackPx?: number
): string {
  if (meters === null || !Number.isFinite(meters) || confidence === 'unavailable') {
    const pxRounded = typeof fallbackPx === 'number' && Number.isFinite(fallbackPx) ? Math.round(fallbackPx) : 0;
    return `${pxRounded} px · Chưa hiệu chuẩn`;
  }
  const value = metersToDisplayUnit(meters, unit);
  const decimals = unit === 'mm' ? 0 : unit === 'cm' ? 1 : 2;
  const formatted = value.toFixed(decimals);
  const suffix = getUnitSuffix(unit);
  return confidence === 'estimated' ? `~${formatted} ${suffix}` : `${formatted} ${suffix}`;
}

export function formatAreaValue(
  areaM2: number | null,
  unit: MeasurementUnit,
  confidence: MeasurementConfidence,
  fallbackPx2?: number
): string {
  if (areaM2 === null || !Number.isFinite(areaM2) || confidence === 'unavailable') {
    const px2 = typeof fallbackPx2 === 'number' && Number.isFinite(fallbackPx2) ? Math.round(fallbackPx2) : 0;
    return `${px2} px² · Chưa hiệu chuẩn`;
  }
  if (unit === 'cm') {
    const val = areaM2 * 10000;
    const text = val >= 10000 ? `${areaM2.toFixed(2)} m²` : `${val.toFixed(1)} cm²`;
    return confidence === 'estimated' ? `~${text}` : text;
  }
  if (unit === 'mm') {
    const text = areaM2 < 0.01 ? `${Math.round(areaM2 * 1_000_000)} mm²` : `${areaM2.toFixed(3)} m²`;
    return confidence === 'estimated' ? `~${text}` : text;
  }
  const formatted = areaM2 >= 100 ? areaM2.toFixed(1) : areaM2.toFixed(2);
  return confidence === 'estimated' ? `~${formatted} m²` : `${formatted} m²`;
}

export function getTrustBadgeLabel(confidence: MeasurementConfidence, trustSource: MeasurementTrustSource): string {
  if (confidence === 'verified') {
    return trustSource === 'cad_physical' ? 'Đã đồng bộ CAD' : 'Đã hiệu chuẩn';
  }
  if (confidence === 'unavailable') {
    return trustSource === 'cad_unitless' ? 'CAD không đơn vị' : 'Chưa hiệu chuẩn';
  }
  if (trustSource === 'drifted') return 'Cần kiểm tra lại';
  if (trustSource === 'cad_display_fit') return 'CAD Fit hiển thị';
  if (trustSource === 'manual_scale') return 'Ước lượng (Thủ công)';
  return 'Ước lượng';
}

export function deriveProjectMeasurementContext(
  project: Pick<ProjectState, 'settings'>,
  cadDoc?: Pick<CADDocument, 'header' | 'underlay'> | null
): MeasurementContext {
  const unit: MeasurementUnit =
    project.settings.unit === 'cm' || project.settings.unit === 'mm' || project.settings.unit === 'm'
      ? project.settings.unit
      : 'm';
  const rawScale = project.settings.scale;
  const cal = project.settings.measurementCalibration;

  const cadUnitCode = cadDoc?.header?.$INSUNITS;
  const cadUnitMeta = cadDoc && cadUnitCode !== undefined ? tryGetCADUnitMeta(cadUnitCode) : null;
  const cadExtra = cadDoc
    ? {
        cadUnitCode,
        cadUnitShortLabel: cadUnitMeta ? cadUnitMeta.shortLabel : 'CAD units',
        cadScalePurpose: cadDoc.underlay.scalePurpose || 'display_fit'
      }
    : {};

  if (!isValidScalePxPerMeter(rawScale)) {
    return {
      scalePxPerMeter: null,
      confidence: 'unavailable',
      trustSource: 'invalid_scale',
      unit,
      statusLabelVi: 'Tỉ lệ không hợp lệ',
      warningMessageVi: 'Tỉ lệ px/m phải nằm trong khoảng [0.05, 500].',
      ...cadExtra
    };
  }

  if (cal?.status === 'verified' && isValidScalePxPerMeter(cal.calibratedScalePxPerMeter)) {
    if (isScaleCalibrationDrifted(rawScale, cal)) {
      return {
        scalePxPerMeter: rawScale,
        confidence: 'estimated',
        trustSource: 'drifted',
        unit,
        statusLabelVi: 'Cần kiểm tra lại',
        warningMessageVi:
          cal.warningMessageVi || 'Tỉ lệ hiện tại đã lệch so với mốc hiệu chuẩn trước đó.',
        ...cadExtra
      };
    }
    const trustSource: MeasurementTrustSource =
      cal.source === 'cad_sync' ? 'cad_physical' : 'calibrated_2pt';
    return {
      scalePxPerMeter: rawScale,
      confidence: 'verified',
      trustSource,
      unit,
      statusLabelVi:
        cal.source === 'cad_sync' ? 'Đã đồng bộ CAD vật lý' : 'Đã hiệu chuẩn 2 điểm',
      warningMessageVi: cal.warningMessageVi,
      ...cadExtra
    };
  }

  if (cal?.status === 'needs_review') {
    return {
      scalePxPerMeter: rawScale,
      confidence: 'estimated',
      trustSource: 'drifted',
      unit,
      statusLabelVi: 'Cần kiểm tra lại',
      warningMessageVi:
        cal.warningMessageVi || 'Tỉ lệ đã thay đổi sau khi hiệu chuẩn. Nên hiệu chuẩn lại.',
      ...cadExtra
    };
  }

  const isManual =
    cal?.source === 'manual' ||
    (Math.abs(rawScale - DEFAULT_SCALE_PX_PER_METER) > EPSILON &&
      cal?.source !== 'default' &&
      cal?.source !== 'legacy');

  if (isManual) {
    return {
      scalePxPerMeter: rawScale,
      confidence: 'estimated',
      trustSource: 'manual_scale',
      unit,
      statusLabelVi: 'Ước lượng (Tỉ lệ nhập tay)',
      ...cadExtra
    };
  }

  return {
    scalePxPerMeter: rawScale,
    confidence: 'estimated',
    trustSource: 'default_fallback',
    unit,
    statusLabelVi: `Ước lượng (Mặc định ${DEFAULT_SCALE_PX_PER_METER} px/m)`,
    warningMessageVi: 'Bản vẽ chưa được hiệu chuẩn kích thước thực tế.',
    ...cadExtra
  };
}

export function deriveCadMeasurementContext(
  cadDoc: Pick<CADDocument, 'header' | 'underlay'>,
  unit: MeasurementUnit = 'm'
): MeasurementContext {
  const cadUnitCode = cadDoc.header?.$INSUNITS;
  const unitMeta = cadUnitCode !== undefined ? tryGetCADUnitMeta(cadUnitCode) : null;
  const scalePurpose = cadDoc.underlay.scalePurpose || 'display_fit';

  if (!unitMeta) {
    return {
      scalePxPerMeter: null,
      confidence: 'unavailable',
      trustSource: 'cad_unitless',
      unit,
      cadUnitCode,
      cadUnitShortLabel: 'CAD units',
      cadScalePurpose: scalePurpose,
      statusLabelVi: 'CAD Unitless ($INSUNITS=0)',
      warningMessageVi: 'Tệp CAD không khai báo đơn vị vật lý; chỉ đo theo đơn vị CAD thô.'
    };
  }

  const pxPerMeter =
    Number.isFinite(cadDoc.underlay.scaleToCanvasPx) && cadDoc.underlay.scaleToCanvasPx > 0
      ? cadDoc.underlay.scaleToCanvasPx / unitMeta.metersPerUnit
      : null;

  if (!isValidScalePxPerMeter(pxPerMeter)) {
    return {
      scalePxPerMeter: null,
      confidence: 'unavailable',
      trustSource: 'invalid_scale',
      unit,
      cadUnitCode,
      cadUnitShortLabel: unitMeta.shortLabel,
      cadScalePurpose: scalePurpose,
      statusLabelVi: 'Tỉ lệ CAD không hợp lệ'
    };
  }

  if (scalePurpose === 'physical_calibrated') {
    return {
      scalePxPerMeter: pxPerMeter,
      confidence: 'verified',
      trustSource: 'cad_physical',
      unit,
      cadUnitCode,
      cadUnitShortLabel: unitMeta.shortLabel,
      cadScalePurpose: scalePurpose,
      statusLabelVi: `CAD vật lý (${unitMeta.shortLabel})`
    };
  }

  return {
    scalePxPerMeter: pxPerMeter,
    confidence: 'estimated',
    trustSource: scalePurpose === 'manual_unverified' ? 'manual_scale' : 'cad_display_fit',
    unit,
    cadUnitCode,
    cadUnitShortLabel: unitMeta.shortLabel,
    cadScalePurpose: scalePurpose,
    statusLabelVi:
      scalePurpose === 'manual_unverified'
        ? `CAD chỉnh tay (${unitMeta.shortLabel})`
        : `CAD Auto-Fit hiển thị (${unitMeta.shortLabel})`
  };
}

export function measureDistance(
  a: Point2D,
  b: Point2D,
  context: MeasurementContext,
  toolType: 'distance' | 'dimension' = 'distance'
): MeasurementResult {
  const dxPx = Number.isFinite(b.x - a.x) ? Math.abs(b.x - a.x) : 0;
  const dyPx = Number.isFinite(b.y - a.y) ? Math.abs(b.y - a.y) : 0;
  const px = distancePx(a, b);
  const validScale = context.scalePxPerMeter !== null && isValidScalePxPerMeter(context.scalePxPerMeter);
  const meters = validScale && context.scalePxPerMeter ? px / context.scalePxPerMeter : null;
  const dxMeters = validScale && context.scalePxPerMeter ? dxPx / context.scalePxPerMeter : null;
  const dyMeters = validScale && context.scalePxPerMeter ? dyPx / context.scalePxPerMeter : null;

  const badgeLabel = getTrustBadgeLabel(context.confidence, context.trustSource);
  const primaryLabel = formatLinearValue(meters, context.unit, context.confidence, px);
  const secondaryLabel =
    meters !== null && context.confidence !== 'unavailable'
      ? `ΔX ${formatLinearValue(dxMeters, context.unit, context.confidence)} · ΔY ${formatLinearValue(dyMeters, context.unit, context.confidence)} · ${Math.round(px)} px`
      : `ΔX ${Math.round(dxPx)} px · ΔY ${Math.round(dyPx)} px`;

  return {
    toolType,
    confidence: context.confidence,
    trustSource: context.trustSource,
    unit: context.unit,
    pixels: px,
    meters,
    displayValueInUnit: meters !== null ? metersToDisplayUnit(meters, context.unit) : null,
    dxPx,
    dyPx,
    dxMeters,
    dyMeters,
    primaryLabel,
    secondaryLabel,
    badgeLabel
  };
}

export function measurePolyline(
  points: Point2D[],
  context: MeasurementContext
): MeasurementResult {
  const { segmentPixels, totalPx } = polylineSegmentsAndTotalPx(points);
  const validScale = context.scalePxPerMeter !== null && isValidScalePxPerMeter(context.scalePxPerMeter);
  const scale = validScale ? context.scalePxPerMeter! : null;
  const meters = scale ? totalPx / scale : null;
  const segmentMeters = segmentPixels.map(seg => (scale ? seg / scale : null));
  const badgeLabel = getTrustBadgeLabel(context.confidence, context.trustSource);
  const primaryLabel = formatLinearValue(meters, context.unit, context.confidence, totalPx);
  const segCount = segmentPixels.length;
  const secondaryLabel =
    meters !== null && context.confidence !== 'unavailable'
      ? `${segCount} đoạn · ${Math.round(totalPx)} px · ${badgeLabel}`
      : `${segCount} đoạn · ${Math.round(totalPx)} px`;

  return {
    toolType: 'polyline',
    confidence: context.confidence,
    trustSource: context.trustSource,
    unit: context.unit,
    pixels: totalPx,
    meters,
    displayValueInUnit: meters !== null ? metersToDisplayUnit(meters, context.unit) : null,
    segmentPixels,
    segmentMeters,
    primaryLabel,
    secondaryLabel,
    badgeLabel
  };
}

export function measurePolygonArea(
  points: Point2D[],
  context: MeasurementContext
): MeasurementResult {
  const { areaPx2, perimeterPx } = polygonShoelaceAreaPx2(points);
  const validScale = context.scalePxPerMeter !== null && isValidScalePxPerMeter(context.scalePxPerMeter);
  const scale = validScale ? context.scalePxPerMeter! : null;
  const areaM2 = scale ? areaPx2 / (scale * scale) : null;
  const perimeterMeters = scale ? perimeterPx / scale : null;
  const badgeLabel = getTrustBadgeLabel(context.confidence, context.trustSource);
  const primaryLabel = formatAreaValue(areaM2, context.unit, context.confidence, areaPx2);
  const perimeterLabel = formatLinearValue(perimeterMeters, context.unit, context.confidence, perimeterPx);
  const secondaryLabel =
    areaM2 !== null && context.confidence !== 'unavailable'
      ? `Chu vi: ${perimeterLabel} · ${badgeLabel}`
      : `${points.length} đỉnh · ${badgeLabel}`;

  return {
    toolType: 'area',
    confidence: context.confidence,
    trustSource: context.trustSource,
    unit: context.unit,
    pixels: perimeterPx,
    meters: perimeterMeters,
    displayValueInUnit: areaM2,
    areaPx2,
    areaM2,
    perimeterPx,
    perimeterMeters,
    primaryLabel,
    secondaryLabel,
    badgeLabel
  };
}

export function measureAngle(
  a: Point2D,
  vertex: Point2D,
  c: Point2D,
  unit: MeasurementUnit = 'm'
): MeasurementResult {
  const angle = measureAngleDeg(a, vertex, c);
  if (angle === null) {
    return {
      toolType: 'angle',
      confidence: 'unavailable',
      trustSource: 'invalid_scale',
      unit,
      pixels: 0,
      meters: null,
      displayValueInUnit: null,
      angleDeg: null,
      primaryLabel: 'Góc không xác định',
      secondaryLabel: 'Cần 2 cạnh khác 0',
      badgeLabel: 'Không hợp lệ'
    };
  }
  const rounded = Math.round(angle * 10) / 10;
  return {
    toolType: 'angle',
    confidence: 'verified',
    trustSource: 'calibrated_2pt',
    unit,
    pixels: distancePx(a, vertex) + distancePx(vertex, c),
    meters: null,
    displayValueInUnit: rounded,
    angleDeg: angle,
    primaryLabel: `${rounded.toFixed(1)}°`,
    secondaryLabel: `Góc đỉnh (${Math.round(distancePx(a, vertex))} px / ${Math.round(distancePx(vertex, c))} px)`,
    badgeLabel: 'Hình học 1:1'
  };
}

export function measureAxisDelta(
  a: Point2D,
  b: Point2D,
  context: MeasurementContext,
  axis: 'x' | 'y'
): MeasurementResult {
  const dxPx = Number.isFinite(b.x - a.x) ? Math.abs(b.x - a.x) : 0;
  const dyPx = Number.isFinite(b.y - a.y) ? Math.abs(b.y - a.y) : 0;
  const activePx = axis === 'x' ? dxPx : dyPx;
  const validScale = context.scalePxPerMeter !== null && isValidScalePxPerMeter(context.scalePxPerMeter);
  const scale = validScale ? context.scalePxPerMeter! : null;
  const meters = scale ? activePx / scale : null;
  const dxMeters = scale ? dxPx / scale : null;
  const dyMeters = scale ? dyPx / scale : null;
  const prefix = axis === 'x' ? 'ΔX ' : 'ΔY ';
  const badgeLabel = getTrustBadgeLabel(context.confidence, context.trustSource);
  const primaryLabel = `${prefix}${formatLinearValue(meters, context.unit, context.confidence, activePx)}`;
  const secondaryLabel = `${axis === 'x' ? 'Khoảng ngang' : 'Khoảng đứng'} · ${Math.round(activePx)} px · ${badgeLabel}`;

  return {
    toolType: axis === 'x' ? 'x_delta' : 'y_delta',
    confidence: context.confidence,
    trustSource: context.trustSource,
    unit: context.unit,
    pixels: activePx,
    meters,
    displayValueInUnit: meters !== null ? metersToDisplayUnit(meters, context.unit) : null,
    dxPx,
    dyPx,
    dxMeters,
    dyMeters,
    primaryLabel,
    secondaryLabel,
    badgeLabel
  };
}

export function measureAnnotation(
  annotation: Pick<MeasurementAnnotation, 'toolType' | 'points' | 'unit' | 'labelPrefix'>,
  baseContext: MeasurementContext
): MeasurementResult {
  const ctx: MeasurementContext = {
    ...baseContext,
    unit: annotation.unit || baseContext.unit
  };
  const pts = annotation.points || [];
  let result: MeasurementResult;

  if (annotation.toolType === 'polyline') {
    result = measurePolyline(pts, ctx);
  } else if (annotation.toolType === 'area') {
    result = measurePolygonArea(pts, ctx);
  } else if (annotation.toolType === 'angle') {
    if (pts.length >= 3) {
      result = measureAngle(pts[0], pts[1], pts[2], ctx.unit);
    } else {
      result = {
        toolType: 'angle',
        confidence: 'unavailable',
        trustSource: 'invalid_scale',
        unit: ctx.unit,
        pixels: 0,
        meters: null,
        displayValueInUnit: null,
        angleDeg: null,
        primaryLabel: 'Góc (cần 3 điểm)',
        secondaryLabel: '',
        badgeLabel: 'Chưa đủ điểm'
      };
    }
  } else if (annotation.toolType === 'x_delta' && pts.length >= 2) {
    result = measureAxisDelta(pts[0], pts[pts.length - 1], ctx, 'x');
  } else if (annotation.toolType === 'y_delta' && pts.length >= 2) {
    result = measureAxisDelta(pts[0], pts[pts.length - 1], ctx, 'y');
  } else if (pts.length >= 2) {
    result = measureDistance(
      pts[0],
      pts[pts.length - 1],
      ctx,
      annotation.toolType === 'dimension' ? 'dimension' : 'distance'
    );
  } else {
    result = {
      toolType: annotation.toolType,
      confidence: 'unavailable',
      trustSource: 'invalid_scale',
      unit: ctx.unit,
      pixels: 0,
      meters: null,
      displayValueInUnit: null,
      primaryLabel: '0 px',
      secondaryLabel: '',
      badgeLabel: 'Chưa đủ điểm'
    };
  }

  if (annotation.labelPrefix && annotation.labelPrefix.trim()) {
    return {
      ...result,
      primaryLabel: `${annotation.labelPrefix.trim()}: ${result.primaryLabel}`
    };
  }
  return result;
}

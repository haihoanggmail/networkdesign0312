import type {
  MeasurementCalibration,
  ProjectState
} from '../types/infrastructure';
import {
  isValidScalePxPerMeter,
  MAX_SCALE_PX_PER_METER,
  MIN_SCALE_PX_PER_METER,
  normalizeScalePxPerMeter
} from '../utils/scaleUtils';
import type {
  CalibrationFitResult,
  CalibrationPairResidual,
  CalibrationReferencePair,
  CalibrationValidationResult,
  Point2D,
  ScaleImpactPreview
} from './MeasurementTypes';

const EPSILON = 1e-6;
export const DEFAULT_CALIBRATION_DRIFT_TOLERANCE = 0.015;
export const MULTI_REF_DISTORTION_WARNING_RATIO = 0.02;

function isFinitePoint(pt: Point2D | null | undefined): pt is Point2D {
  return Boolean(pt) && Number.isFinite(pt!.x) && Number.isFinite(pt!.y);
}

/**
 * Computes 2-point reference calibration strictly without silently clamping invalid out-of-range scales.
 */
export function computeTwoPointCalibration(
  pointA: Point2D,
  pointB: Point2D,
  knownMeters: number,
  options?: { calibratedAt?: string }
): CalibrationValidationResult {
  if (!isFinitePoint(pointA) || !isFinitePoint(pointB)) {
    return {
      ok: false,
      code: 'INVALID_POINTS',
      error: 'Tọa độ 2 điểm tham chiếu không hợp lệ.'
    };
  }

  const pixelDistance = Math.hypot(pointB.x - pointA.x, pointB.y - pointA.y);
  if (!Number.isFinite(pixelDistance) || pixelDistance <= EPSILON) {
    return {
      ok: false,
      code: 'ZERO_DISTANCE',
      error: 'Hai điểm tham chiếu trùng nhau hoặc khoảng cách pixel bằng 0.'
    };
  }

  if (!Number.isFinite(knownMeters) || knownMeters <= 0) {
    return {
      ok: false,
      code: 'INVALID_METERS',
      error: 'Kích thước thực tế (mét) phải lớn hơn 0.'
    };
  }

  const rawScale = pixelDistance / knownMeters;
  const rawScaleStr = rawScale.toFixed(4);
  if (!isValidScalePxPerMeter(rawScale)) {
    return {
      ok: false,
      code: 'OUT_OF_RANGE',
      error: `Tỉ lệ tính được (${rawScaleStr} px/m) nằm ngoài giới hạn cho phép [${MIN_SCALE_PX_PER_METER}, ${MAX_SCALE_PX_PER_METER}] px/m.`
    };
  }

  const scalePxPerMeter = Math.round(rawScale * 10000) / 10000;
  const calibratedAt = options?.calibratedAt || new Date().toISOString();

  return {
    ok: true,
    scalePxPerMeter,
    pixelDistance,
    calibration: {
      schemaVersion: 1,
      status: 'verified',
      source: 'reference_2pt',
      calibratedScalePxPerMeter: scalePxPerMeter,
      calibratedAt,
      referencePointA: { x: pointA.x, y: pointA.y },
      referencePointB: { x: pointB.x, y: pointB.y },
      referenceMeters: knownMeters
    }
  };
}

/**
 * Computes least-squares zero-intercept scale fit across multiple reference segments (px = k * meters)
 * and evaluates per-pair residuals, RMS error, and anisotropic/distortion warnings.
 */
export function computeMultiReferenceCalibration(
  pairs: CalibrationReferencePair[],
  options?: { calibratedAt?: string; distortionThreshold?: number }
): CalibrationFitResult {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    return {
      ok: false,
      code: 'EMPTY_PAIRS',
      error: 'Cần ít nhất 1 cặp điểm tham chiếu để hiệu chuẩn.'
    };
  }

  const threshold = options?.distortionThreshold ?? MULTI_REF_DISTORTION_WARNING_RATIO;
  const measuredPairs: Array<{ index: number; pair: CalibrationReferencePair; px: number }> = [];
  let numerator = 0;
  let denominator = 0;

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    if (!pair || !isFinitePoint(pair.pointA) || !isFinitePoint(pair.pointB)) {
      return {
        ok: false,
        code: 'INVALID_PAIR',
        error: `Cặp tham chiếu #${i + 1} có tọa độ không hợp lệ.`
      };
    }
    const px = Math.hypot(pair.pointB.x - pair.pointA.x, pair.pointB.y - pair.pointA.y);
    if (!Number.isFinite(px) || px <= EPSILON) {
      return {
        ok: false,
        code: 'INVALID_PAIR',
        error: `Cặp tham chiếu #${i + 1} có khoảng cách pixel bằng 0.`
      };
    }
    if (!Number.isFinite(pair.knownMeters) || pair.knownMeters <= 0) {
      return {
        ok: false,
        code: 'INVALID_PAIR',
        error: `Cặp tham chiếu #${i + 1} có chiều dài thực tế không hợp lệ.`
      };
    }
    numerator += pair.knownMeters * px;
    denominator += pair.knownMeters * pair.knownMeters;
    measuredPairs.push({ index: i, pair, px });
  }

  const rawScale = numerator / denominator;
  const rawScaleStr = rawScale.toFixed(4);
  if (!isValidScalePxPerMeter(rawScale)) {
    return {
      ok: false,
      code: 'OUT_OF_RANGE',
      error: `Tỉ lệ hồi quy (${rawScaleStr} px/m) vượt ngoài khoảng [${MIN_SCALE_PX_PER_METER}, ${MAX_SCALE_PX_PER_METER}] px/m.`
    };
  }

  const scalePxPerMeter = Math.round(rawScale * 10000) / 10000;
  const residuals: CalibrationPairResidual[] = [];
  let sumSqRelErr = 0;
  let maxRelativeError = 0;

  for (const item of measuredPairs) {
    const fittedMeters = item.px / scalePxPerMeter;
    const relativeError = Math.abs(fittedMeters - item.pair.knownMeters) / item.pair.knownMeters;
    sumSqRelErr += relativeError * relativeError;
    if (relativeError > maxRelativeError) {
      maxRelativeError = relativeError;
    }
    residuals.push({
      index: item.index,
      ...(item.pair.label ? { label: item.pair.label } : {}),
      pixelDistance: item.px,
      knownMeters: item.pair.knownMeters,
      fittedMeters,
      relativeError
    });
  }

  const rmsRelativeError = Math.sqrt(sumSqRelErr / measuredPairs.length);
  const hasDistortionWarning = maxRelativeError > threshold;
  const warningMessageVi = hasDistortionWarning
    ? `Sai số giữa các đoạn chuẩn đạt ${(maxRelativeError * 100).toFixed(1)}% (> ${(threshold * 100).toFixed(0)}%); bản vẽ nền có thể bị méo tỉ lệ X/Y.`
    : undefined;

  const first = measuredPairs[0].pair;
  const calibratedAt = options?.calibratedAt || new Date().toISOString();

  return {
    ok: true,
    scalePxPerMeter,
    rmsRelativeError,
    maxRelativeError,
    hasDistortionWarning,
    warningMessageVi,
    residuals,
    calibration: {
      schemaVersion: 1,
      status: hasDistortionWarning ? 'needs_review' : 'verified',
      source: 'reference_2pt',
      calibratedScalePxPerMeter: scalePxPerMeter,
      calibratedAt,
      referencePointA: { x: first.pointA.x, y: first.pointA.y },
      referencePointB: { x: first.pointB.x, y: first.pointB.y },
      referenceMeters: first.knownMeters,
      rmsRelativeError: Math.round(rmsRelativeError * 10000) / 10000,
      maxRelativeError: Math.round(maxRelativeError * 10000) / 10000,
      ...(warningMessageVi ? { warningMessageVi } : {})
    }
  };
}

export function isScaleCalibrationDrifted(
  currentScalePxPerMeter: number,
  calibration?: MeasurementCalibration | null,
  toleranceRatio = DEFAULT_CALIBRATION_DRIFT_TOLERANCE
): boolean {
  if (!calibration || !isValidScalePxPerMeter(calibration.calibratedScalePxPerMeter)) {
    return false;
  }
  if (!isValidScalePxPerMeter(currentScalePxPerMeter)) {
    return true;
  }
  const relDiff =
    Math.abs(currentScalePxPerMeter - calibration.calibratedScalePxPerMeter) /
    calibration.calibratedScalePxPerMeter;
  return relDiff > toleranceRatio;
}

export function previewScaleImpact(
  project: Pick<ProjectState, 'settings' | 'cables' | 'activeFloorId' | 'activeMode'>,
  nextScalePxPerMeter: number
): ScaleImpactPreview {
  const prevScale = normalizeScalePxPerMeter(project.settings.scale);
  const validNext = isValidScalePxPerMeter(nextScalePxPerMeter)
    ? nextScalePxPerMeter
    : prevScale;
  const deltaPercent = prevScale > 0 ? ((validNext - prevScale) / prevScale) * 100 : 0;

  return {
    previousScalePxPerMeter: prevScale,
    nextScalePxPerMeter: validNext,
    deltaPercent: Math.round(deltaPercent * 100) / 100,
    affectedCableCount: (project.cables || []).length,
    affectedFloorId: project.activeFloorId,
    affectedMode: project.activeMode
  };
}

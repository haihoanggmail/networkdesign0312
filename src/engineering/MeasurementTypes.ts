import type {
  DesignMode,
  MeasurementCalibration,
  MeasurementToolType
} from '../types/infrastructure';
import type { CADUnderlayScalePurpose } from '../cad/core/CADTypes';

export interface Point2D {
  x: number;
  y: number;
}

export type MeasurementUnit = 'm' | 'cm' | 'mm';

export type MeasurementConfidence = 'verified' | 'estimated' | 'unavailable';

export type MeasurementTrustSource =
  | 'calibrated_2pt'
  | 'cad_physical'
  | 'cad_display_fit'
  | 'manual_scale'
  | 'default_fallback'
  | 'cad_unitless'
  | 'drifted'
  | 'invalid_scale';

export interface MeasurementContext {
  scalePxPerMeter: number | null;
  confidence: MeasurementConfidence;
  trustSource: MeasurementTrustSource;
  unit: MeasurementUnit;
  statusLabelVi: string;
  warningMessageVi?: string;
  cadUnitCode?: number;
  cadUnitShortLabel?: string;
  cadScalePurpose?: CADUnderlayScalePurpose;
}

export interface MeasurementResult {
  toolType: MeasurementToolType;
  confidence: MeasurementConfidence;
  trustSource: MeasurementTrustSource;
  unit: MeasurementUnit;
  pixels: number;
  meters: number | null;
  displayValueInUnit: number | null;
  dxPx?: number;
  dyPx?: number;
  dxMeters?: number | null;
  dyMeters?: number | null;
  segmentPixels?: number[];
  segmentMeters?: Array<number | null>;
  areaPx2?: number;
  areaM2?: number | null;
  perimeterPx?: number;
  perimeterMeters?: number | null;
  angleDeg?: number | null;
  cadUnits?: number | null;
  cadUnitShortLabel?: string;
  primaryLabel: string;
  secondaryLabel: string;
  badgeLabel: string;
}

export interface CalibrationReferencePair {
  pointA: Point2D;
  pointB: Point2D;
  knownMeters: number;
  label?: string;
}

export interface CalibrationPairResidual {
  index: number;
  label?: string;
  pixelDistance: number;
  knownMeters: number;
  fittedMeters: number;
  relativeError: number;
}

export type CalibrationValidationResult =
  | {
      ok: true;
      scalePxPerMeter: number;
      pixelDistance: number;
      calibration: MeasurementCalibration;
    }
  | {
      ok: false;
      error: string;
      code: 'INVALID_POINTS' | 'ZERO_DISTANCE' | 'INVALID_METERS' | 'OUT_OF_RANGE';
    };

export type CalibrationFitResult =
  | {
      ok: true;
      scalePxPerMeter: number;
      rmsRelativeError: number;
      maxRelativeError: number;
      hasDistortionWarning: boolean;
      warningMessageVi?: string;
      residuals: CalibrationPairResidual[];
      calibration: MeasurementCalibration;
    }
  | {
      ok: false;
      error: string;
      code: 'EMPTY_PAIRS' | 'INVALID_PAIR' | 'OUT_OF_RANGE';
    };

export interface ScaleImpactPreview {
  previousScalePxPerMeter: number;
  nextScalePxPerMeter: number;
  deltaPercent: number;
  affectedCableCount: number;
  affectedFloorId?: string;
  affectedMode?: DesignMode;
}

import assert from 'node:assert/strict';
import { createEmptyProject } from '../../store/useProjectStore';
import { migrateAndValidateProject, CURRENT_SCHEMA_VERSION } from '../../utils/projectStorage';
import {
  computeMultiReferenceCalibration,
  computeTwoPointCalibration,
  isScaleCalibrationDrifted,
  previewScaleImpact
} from '../MeasurementCalibration';
import { deriveProjectMeasurementContext } from '../MeasurementEngine';
import { runStandaloneSuite, type TestFn } from '../../utils/__tests__/testHarness';

export async function runMeasurementCalibrationTests(runTest: TestFn) {
  await runTest('CAL-001/CAL-002: Valid 2-point calibration computes exact scale and rejects zero/invalid inputs', () => {
    const valid = computeTwoPointCalibration({ x: 100, y: 200 }, { x: 500, y: 200 }, 8);
    assert.equal(valid.ok, true);
    if (!valid.ok) return;
    assert.equal(valid.scalePxPerMeter, 50);
    assert.equal(valid.pixelDistance, 400);
    assert.equal(valid.calibration.status, 'verified');
    assert.equal(valid.calibration.source, 'reference_2pt');
    assert.equal(valid.calibration.referenceMeters, 8);

    const zeroDist = computeTwoPointCalibration({ x: 10, y: 10 }, { x: 10, y: 10 }, 5);
    assert.equal(zeroDist.ok, false);
    if (!zeroDist.ok) assert.equal(zeroDist.code, 'ZERO_DISTANCE');

    const badMeters = computeTwoPointCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 0);
    assert.equal(badMeters.ok, false);
    if (!badMeters.ok) assert.equal(badMeters.code, 'INVALID_METERS');

    const negMeters = computeTwoPointCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, -2);
    assert.equal(negMeters.ok, false);
    if (!negMeters.ok) assert.equal(negMeters.code, 'INVALID_METERS');
  });

  await runTest('CAL-003: Out-of-bounds scale ratio [0.05, 500] fails loudly without silent clamping', () => {
    const tooLarge = computeTwoPointCalibration({ x: 0, y: 0 }, { x: 10000, y: 0 }, 5); // 2000 px/m > 500
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.code, 'OUT_OF_RANGE');

    const tooSmall = computeTwoPointCalibration({ x: 0, y: 0 }, { x: 10, y: 0 }, 500); // 0.02 px/m < 0.05
    assert.equal(tooSmall.ok, false);
    if (!tooSmall.ok) assert.equal(tooSmall.code, 'OUT_OF_RANGE');
  });

  await runTest('CAL-004/CAL-005: Multi-reference regression computes RMS residuals & flags >2% distortion', () => {
    const consistent = computeMultiReferenceCalibration([
      { pointA: { x: 0, y: 0 }, pointB: { x: 200, y: 0 }, knownMeters: 4, label: 'Chiều ngang' },
      { pointA: { x: 0, y: 0 }, pointB: { x: 0, y: 150 }, knownMeters: 3, label: 'Chiều dọc' }
    ]);
    assert.equal(consistent.ok, true);
    if (!consistent.ok) return;
    assert.equal(consistent.scalePxPerMeter, 50);
    assert.equal(consistent.rmsRelativeError, 0);
    assert.equal(consistent.hasDistortionWarning, false);
    assert.equal(consistent.calibration.status, 'verified');

    const distorted = computeMultiReferenceCalibration([
      { pointA: { x: 0, y: 0 }, pointB: { x: 500, y: 0 }, knownMeters: 10, label: 'Trục X' }, // 50 px/m
      { pointA: { x: 0, y: 0 }, pointB: { x: 0, y: 600 }, knownMeters: 10, label: 'Trục Y' } // 60 px/m (~9% off)
    ]);
    assert.equal(distorted.ok, true);
    if (!distorted.ok) return;
    assert.equal(distorted.hasDistortionWarning, true);
    assert.equal(distorted.calibration.status, 'needs_review');
    assert.ok(distorted.maxRelativeError > 0.02);
    assert.ok(distorted.warningMessageVi && distorted.warningMessageVi.length > 0);
  });

  await runTest('CAL-006/CAL-007: Manual scale change marks verified calibration as needs_review & preserves drift warning', () => {
    const base = createEmptyProject('Drift Check');
    const calRes = computeTwoPointCalibration({ x: 0, y: 0 }, { x: 400, y: 0 }, 10);
    assert.equal(calRes.ok, true);
    if (!calRes.ok) return;

    assert.equal(isScaleCalibrationDrifted(40, calRes.calibration), false);
    assert.equal(isScaleCalibrationDrifted(41, calRes.calibration), true); // 2.5% drift > 1.5% tolerance

    const driftedProject = {
      ...base,
      settings: {
        ...base.settings,
        scale: 45, // changed manually away from 40
        measurementCalibration: calRes.calibration
      }
    };
    const ctx = deriveProjectMeasurementContext(driftedProject);
    assert.equal(ctx.confidence, 'estimated');
    assert.equal(ctx.trustSource, 'drifted');
  });

  await runTest('CAL-008/CAL-009: Schema v5 -> v6 migration & previewScaleImpact cable count', () => {
    const legacyV5 = {
      id: 'proj_v5_legacy',
      name: 'Legacy v5',
      schemaVersion: 5,
      assets: {},
      nodes: [],
      cables: [],
      floors: [{ id: 'f1', buildingId: 'b1', level: 1, name: 'F1', description: '', widthMeters: 20, depthMeters: 15 }],
      rooms: [],
      racks: [],
      settings: {
        scale: 30,
        unit: 'm'
      }
    };
    const migrated = migrateAndValidateProject(legacyV5);
    assert.equal(migrated.ok, true);
    if (!migrated.ok) return;
    assert.equal(migrated.project.schemaVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(migrated.project.settings.scale, 30);
    assert.equal(migrated.project.settings.measurementCalibration?.status, 'unverified');
    assert.equal(migrated.project.settings.measurementCalibration?.source, 'legacy');
    assert.equal(migrated.project.settings.measureSnapEnabled, true);

    const preview = previewScaleImpact(
      {
        settings: migrated.project.settings,
        cables: [
          {
            id: 'c1',
            cableCode: 'C1',
            diagramMode: 'floorplan',
            sourceNodeId: 'n1',
            targetNodeId: 'n2',
            cableType: 'CAT6_UTP',
            bandwidth: '1G',
            color: '#000',
            routingType: 'orthogonal',
            lineStyle: 'solid',
            strokeWidth: 2,
            lengthMeters: 5,
            status: 'active'
          }
        ],
        activeFloorId: 'f1',
        activeMode: 'floorplan'
      },
      60
    );
    assert.equal(preview.previousScalePxPerMeter, 30);
    assert.equal(preview.nextScalePxPerMeter, 60);
    assert.equal(preview.deltaPercent, 100);
    assert.equal(preview.affectedCableCount, 1);
  });
}

runStandaloneSuite(import.meta.url, runMeasurementCalibrationTests);

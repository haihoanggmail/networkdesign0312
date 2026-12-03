import assert from 'node:assert/strict';
import { createEmptyProject } from '../../store/useProjectStore';
import { createEmptyCADDocument } from '../../cad/core/CADDocument';
import {
  deriveCadMeasurementContext,
  deriveProjectMeasurementContext,
  distancePx,
  measureAngle,
  measureAnnotation,
  measureAxisDelta,
  measureDistance,
  measurePolygonArea,
  measurePolyline
} from '../MeasurementEngine';
import { computeMeasureWorldTolerancePx, snapMeasurementPoint } from '../MeasurementSnap';
import { runStandaloneSuite, type TestFn } from '../../utils/__tests__/testHarness';

export async function runMeasurementEngineTests(runTest: TestFn) {
  await runTest('ME-001/ME-002: Default fallback 30 px/m is NEVER verified; Unitless CAD returns unavailable', () => {
    const proj = createEmptyProject('ME Trust Test');
    const ctxDefault = deriveProjectMeasurementContext(proj);
    assert.equal(ctxDefault.scalePxPerMeter, 30);
    assert.equal(ctxDefault.confidence, 'estimated');
    assert.equal(ctxDefault.trustSource, 'default_fallback');

    const distRes = measureDistance({ x: 0, y: 0 }, { x: 300, y: 0 }, ctxDefault);
    assert.equal(distRes.confidence, 'estimated');
    assert.equal(distRes.meters, 10);
    assert.ok(distRes.primaryLabel.startsWith('~10.00 m'));

    // Unitless CAD ($INSUNITS = 0)
    const unitlessDoc = createEmptyCADDocument('UnitlessCad', { projectId: proj.id });
    unitlessDoc.header.$INSUNITS = 0;
    const cadCtx = deriveCadMeasurementContext(unitlessDoc);
    assert.equal(cadCtx.confidence, 'unavailable');
    assert.equal(cadCtx.trustSource, 'cad_unitless');
    assert.equal(cadCtx.scalePxPerMeter, null);

    const cadDist = measureDistance({ x: 0, y: 0 }, { x: 150, y: 0 }, cadCtx);
    assert.equal(cadDist.meters, null);
    assert.ok(cadDist.primaryLabel.includes('150 px'));
    assert.ok(!cadDist.primaryLabel.includes(' m'));

    // Calibrated metric CAD ($INSUNITS = 4 -> mm)
    const mmDoc = createEmptyCADDocument('MmCad', { projectId: proj.id });
    mmDoc.header.$INSUNITS = 4;
    mmDoc.underlay.scaleToCanvasPx = 0.05; // 50 px/m
    mmDoc.underlay.scalePurpose = 'physical_calibrated';
    const mmCtx = deriveCadMeasurementContext(mmDoc);
    assert.equal(mmCtx.confidence, 'verified');
    assert.equal(mmCtx.scalePxPerMeter, 50);
  });

  await runTest('ME-003/ME-004: Verified 2-point calibration removes ~ prefix & updates units m/cm/mm accurately', () => {
    const base = createEmptyProject('ME Unit Test');
    const verifiedProj = {
      ...base,
      settings: {
        ...base.settings,
        scale: 50,
        unit: 'cm' as const,
        measurementCalibration: {
          schemaVersion: 1 as const,
          status: 'verified' as const,
          source: 'reference_2pt' as const,
          calibratedScalePxPerMeter: 50,
          calibratedAt: '2026-12-01T00:00:00.000Z'
        }
      }
    };
    const ctxCm = deriveProjectMeasurementContext(verifiedProj);
    assert.equal(ctxCm.confidence, 'verified');
    assert.equal(ctxCm.trustSource, 'calibrated_2pt');

    const resCm = measureDistance({ x: 10, y: 20 }, { x: 110, y: 20 }, ctxCm); // 100 px = 2m = 200 cm
    assert.equal(resCm.meters, 2);
    assert.equal(resCm.displayValueInUnit, 200);
    assert.equal(resCm.primaryLabel, '200.0 cm');

    const ctxMm = deriveProjectMeasurementContext({
      ...verifiedProj,
      settings: { ...verifiedProj.settings, unit: 'mm' }
    });
    const resMm = measureDistance({ x: 0, y: 0 }, { x: 0, y: 125 }, ctxMm); // 125 px = 2.5m = 2500 mm
    assert.equal(resMm.primaryLabel, '2500 mm');
  });

  await runTest('ME-005: Polyline cumulative length & individual segment breakdown', () => {
    const base = createEmptyProject('ME Polyline');
    const ctx = deriveProjectMeasurementContext({
      ...base,
      settings: {
        ...base.settings,
        scale: 40,
        unit: 'm',
        measurementCalibration: {
          schemaVersion: 1,
          status: 'verified',
          source: 'reference_2pt',
          calibratedScalePxPerMeter: 40
        }
      }
    });
    const pts = [
      { x: 0, y: 0 },
      { x: 120, y: 0 }, // 3m
      { x: 120, y: 160 } // 4m
    ];
    const poly = measurePolyline(pts, ctx);
    assert.equal(poly.pixels, 280);
    assert.equal(poly.meters, 7);
    assert.deepEqual(poly.segmentPixels, [120, 160]);
    assert.deepEqual(poly.segmentMeters, [3, 4]);
    assert.equal(poly.primaryLabel, '7.00 m');
  });

  await runTest('ME-006: Polygon Shoelace area & perimeter + collinear zero check', () => {
    const base = createEmptyProject('ME Area');
    const ctx = deriveProjectMeasurementContext({
      ...base,
      settings: {
        ...base.settings,
        scale: 50,
        unit: 'm',
        measurementCalibration: {
          schemaVersion: 1,
          status: 'verified',
          source: 'reference_2pt',
          calibratedScalePxPerMeter: 50
        }
      }
    });
    // 4m x 3m rectangle => 200px x 150px => 12.00 m2, perimeter = 14m
    const rect = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 150 },
      { x: 0, y: 150 }
    ];
    const areaRes = measurePolygonArea(rect, ctx);
    assert.equal(areaRes.areaM2, 12);
    assert.equal(areaRes.perimeterMeters, 14);
    assert.equal(areaRes.primaryLabel, '12.00 m²');

    // Collinear points => area 0
    const collinear = measurePolygonArea(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 250, y: 0 }
      ],
      ctx
    );
    assert.equal(collinear.areaPx2, 0);
    assert.equal(collinear.areaM2, 0);
  });

  await runTest('ME-007/ME-008: Angle geometry (0/90/180/degenerate) & Axis Delta (dx/dy)', () => {
    const ang90 = measureAngle({ x: 100, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 100 });
    assert.equal(ang90.confidence, 'verified');
    assert.equal(Math.round(ang90.angleDeg!), 90);
    assert.equal(ang90.primaryLabel, '90.0°');

    const ang180 = measureAngle({ x: -100, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 });
    assert.equal(Math.round(ang180.angleDeg!), 180);

    const angZero = measureAngle({ x: 100, y: 0 }, { x: 0, y: 0 }, { x: 50, y: 0 });
    assert.equal(Math.round(angZero.angleDeg!), 0);

    const angDegenerate = measureAngle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 50, y: 0 });
    assert.equal(angDegenerate.angleDeg, null);
    assert.equal(angDegenerate.confidence, 'unavailable');

    const base = createEmptyProject('ME Axis');
    const ctx = deriveProjectMeasurementContext({
      ...base,
      settings: {
        ...base.settings,
        scale: 25,
        unit: 'm',
        measurementCalibration: {
          schemaVersion: 1,
          status: 'verified',
          source: 'reference_2pt',
          calibratedScalePxPerMeter: 25
        }
      }
    });
    const dxRes = measureAxisDelta({ x: 10, y: 20 }, { x: 110, y: 95 }, ctx, 'x');
    assert.equal(dxRes.dxPx, 100);
    assert.equal(dxRes.meters, 4);
    assert.equal(dxRes.primaryLabel, 'ΔX 4.00 m');

    const dyRes = measureAxisDelta({ x: 10, y: 20 }, { x: 110, y: 95 }, ctx, 'y');
    assert.equal(dyRes.dyPx, 75);
    assert.equal(dyRes.meters, 3);
    assert.equal(dyRes.primaryLabel, 'ΔY 3.00 m');
  });

  await runTest('ME-009: Independent MeasurementSnap ignores grid snap & adjusts world tolerance with zoom', () => {
    const tolZoomHalf = computeMeasureWorldTolerancePx(0.5, 12);
    const tolZoomFour = computeMeasureWorldTolerancePx(4, 12);
    assert.equal(tolZoomHalf, 24);
    assert.equal(tolZoomFour, 3);

    const snap = snapMeasurementPoint({
      point: { x: 103, y: 198 },
      zoom: 1,
      snapEnabled: true,
      rooms: [
        {
          id: 'rm_snap',
          floorId: 'flr_1',
          name: 'Server Room',
          type: 'server_room',
          x: 100,
          y: 200,
          width: 400,
          height: 300,
          color: '#38bdf8',
          wallThickness: 10
        }
      ],
      activeFloorId: 'flr_1'
    });
    assert.equal(snap.snapped, true);
    assert.equal(snap.kind, 'room_corner');
    assert.deepEqual(snap.point, { x: 100, y: 200 });

    const disabledSnap = snapMeasurementPoint({
      point: { x: 103, y: 198 },
      zoom: 1,
      snapEnabled: false,
      rooms: [
        {
          id: 'rm_snap',
          floorId: 'flr_1',
          name: 'Server Room',
          type: 'server_room',
          x: 100,
          y: 200,
          width: 400,
          height: 300,
          color: '#38bdf8',
          wallThickness: 10
        }
      ]
    });
    assert.equal(disabledSnap.snapped, false);
    assert.deepEqual(disabledSnap.point, { x: 103, y: 198 });
  });

  await runTest('ME-010: Annotation dynamic recomputation reacts immediately when calibration changes', () => {
    const base = createEmptyProject('ME Dynamic Annotation');
    const annotation = {
      id: 'meas_1',
      toolType: 'dimension' as const,
      source: 'network_canvas' as const,
      points: [
        { x: 0, y: 0 },
        { x: 300, y: 0 }
      ],
      unit: 'm' as const,
      labelPrefix: 'Tủ MDF -> SW1',
      createdAt: '2026-12-01T00:00:00.000Z'
    };

    const uncalibratedRes = measureAnnotation(annotation, deriveProjectMeasurementContext(base));
    assert.equal(uncalibratedRes.confidence, 'estimated');
    assert.equal(uncalibratedRes.primaryLabel, 'Tủ MDF -> SW1: ~10.00 m');

    const calibratedProj = {
      ...base,
      settings: {
        ...base.settings,
        scale: 60,
        measurementCalibration: {
          schemaVersion: 1 as const,
          status: 'verified' as const,
          source: 'reference_2pt' as const,
          calibratedScalePxPerMeter: 60
        }
      }
    };
    const calibratedRes = measureAnnotation(
      annotation,
      deriveProjectMeasurementContext(calibratedProj)
    );
    assert.equal(calibratedRes.confidence, 'verified');
    assert.equal(calibratedRes.meters, 5);
    assert.equal(calibratedRes.primaryLabel, 'Tủ MDF -> SW1: 5.00 m');
    assert.equal(distancePx({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  });
}

runStandaloneSuite(import.meta.url, runMeasurementEngineTests);

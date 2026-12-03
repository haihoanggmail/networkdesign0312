import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeDraggedNodesStepWithSnap,
  computeRotatedResizeRect
} from '../../components/canvas/hooks/useCanvasDragMath';
import { shouldTrackReactiveCursor } from '../../components/canvas/hooks/useCanvasPointerInteractions';
import {
  filterVisibleCanvasNodes,
  useCanvasViewport,
  useCulledViewportEntities
} from '../../components/canvas/hooks/useCanvasViewport';
import { LayerPanel } from '../../components/layers/LayerPanel';
import { createFiveStoreyBuildingProject } from '../../data/defaultStarterTemplate';
import { detectOverlappingNodes } from '../snapGuides';
import {
  computeDeviceConnectionCounts,
  computeLayerObjectCounts,
  getConnectedNodeIdSet,
  matchesDeviceConnectionFilter,
  resolveSelectableTargetForLayer
} from '../layerPolicy';
import { getUIStateSnapshot, resetUIStateForTests, uiActions } from '../../store/slices/useUIStateSlice';
import { collectNodesForAllFloorsFit } from '../floorViewportFit';
import { computePureDiagramBounds } from '../svgExport';
import { buildViewer3DRuntimes } from '../../../scripts/build-viewer-3d-runtime';
import fs from 'node:fs';
import path from 'node:path';
import { useCanvasConnection } from '../../components/canvas/hooks/useCanvasConnection';
import { useCanvasRackDragDrop } from '../../components/canvas/hooks/useCanvasRackDragDrop';
import { useCanvasKeyboardShortcuts } from '../../components/canvas/hooks/useCanvasKeyboardShortcuts';
import { useCanvasTouchAndContextMenu } from '../../components/canvas/hooks/useCanvasTouchAndContextMenu';
import { DesignCanvas } from '../../components/canvas/DesignCanvas';
import { CanvasWorldBackdrop } from '../../components/canvas/CanvasWorldBackdrop';
import {
  CanvasCoverageBackdrop,
  CanvasCoverageHandles
} from '../../components/canvas/CanvasCoverageLayers';
import { CanvasInteractiveOverlays } from '../../components/canvas/CanvasInteractiveOverlays';
import type { DiagramNode } from '../../types/infrastructure';
import { runStandaloneSuite, type TestFn } from './testHarness';

function makeNode(id: string, x: number, y: number, width = 80, height = 60): DiagramNode {
  return {
    id,
    diagramMode: 'floorplan',
    floorId: 'flr_1',
    type: 'device',
    label: id,
    x,
    y,
    width,
    height,
    rotation: 0,
    style: {
      backgroundColor: '#155EEF',
      borderColor: '#334155',
      borderWidth: 2,
      borderStyle: 'solid',
      opacity: 1
    }
  };
}

export async function runCanvasModularDecompositionTests(runTest: TestFn) {
  await runTest('CanvasModular: computeRotatedResizeRect preserves aspect & handles rotation cleanly', () => {
    const basic = computeRotatedResizeRect({
      initialRect: { x: 100, y: 100, width: 120, height: 80 },
      handle: 'se',
      deltaClientX: 60,
      deltaClientY: 10,
      zoom: 2,
      rotationDeg: 0,
      minW: 40,
      minH: 40,
      preserveAspect: true
    });
    assert.equal(basic.width, 150);
    assert.equal(basic.height, 100);
    assert.equal(basic.x, 100);
    assert.equal(basic.y, 100);

    const rotated = computeRotatedResizeRect({
      initialRect: { x: 200, y: 200, width: 100, height: 60 },
      handle: 'e',
      deltaClientX: 0,
      deltaClientY: 40,
      zoom: 1,
      rotationDeg: 90,
      minW: 30,
      minH: 30,
      preserveAspect: false
    });
    // At 90deg clockwise, pulling world +Y maps to local +X width expansion
    assert.equal(rotated.width, 140);
    assert.equal(rotated.height, 60);
  });

  await runTest('CanvasModular: computeDraggedNodesStepWithSnap snaps to neighbor guide lines', () => {
    const dragged = makeNode('n1', 100, 100, 80, 60);
    const neighbor = makeNode('n2', 300, 104, 80, 60);
    const nodeMap = new Map<string, DiagramNode>([
      [dragged.id, dragged],
      [neighbor.id, neighbor]
    ]);
    const initialPositions = new Map<string, { x: number; y: number }>([['n1', { x: 100, y: 100 }]]);

    const outcome = computeDraggedNodesStepWithSnap({
      draggingNodeIds: ['n1'],
      nodeMap,
      initialPositions,
      rawTotalDx: 20,
      rawTotalDy: 1,
      fallbackStepDx: 20,
      fallbackStepDy: 1,
      visibleNodes: [dragged, neighbor],
      visibleRooms: [],
      groupBounds: [],
      guideLines: [],
      activeFloorId: 'flr_1',
      zoom: 1,
      cadUnderlayEnabled: false,
      snapToGrid: true,
      snapToCadUnderlay: () => null
    });

    assert.equal(outcome.stepDx, 20);
    assert.equal(outcome.stepDy, 4);
    assert.ok(outcome.guides.some(g => g.orientation === 'horizontal'));
  });

  await runTest('CanvasModular: shouldTrackReactiveCursor blocks idle hover re-renders', () => {
    assert.equal(
      shouldTrackReactiveCursor({
        isDrawingRoom: false,
        activeTool: 'select',
        trayDraftCount: 0,
        hasMarquee: false,
        hasConnectingSource: false,
        hasReconnectingCable: false
      }),
      false
    );

    assert.equal(
      shouldTrackReactiveCursor({
        isDrawingRoom: false,
        activeTool: 'tray',
        trayDraftCount: 0,
        hasMarquee: false,
        hasConnectingSource: false,
        hasReconnectingCable: false
      }),
      false
    );

    assert.equal(
      shouldTrackReactiveCursor({
        isDrawingRoom: true,
        activeTool: 'room',
        trayDraftCount: 0,
        hasMarquee: false,
        hasConnectingSource: false,
        hasReconnectingCable: false
      }),
      true
    );

    assert.equal(
      shouldTrackReactiveCursor({
        isDrawingRoom: false,
        activeTool: 'tray',
        trayDraftCount: 2,
        hasMarquee: false,
        hasConnectingSource: false,
        hasReconnectingCable: false
      }),
      true
    );

    assert.equal(
      shouldTrackReactiveCursor({
        isDrawingRoom: false,
        activeTool: 'select',
        trayDraftCount: 0,
        hasMarquee: true,
        hasConnectingSource: false,
        hasReconnectingCable: false
      }),
      true
    );
  });

  await runTest('CanvasModular: all decomposed canvas hooks and memo layers export cleanly', () => {
    assert.equal(typeof DesignCanvas, 'object');
    assert.equal(typeof CanvasWorldBackdrop, 'object');
    assert.equal(typeof CanvasCoverageBackdrop, 'object');
    assert.equal(typeof CanvasCoverageHandles, 'object');
    assert.equal(typeof CanvasInteractiveOverlays, 'object');
    assert.equal(typeof useCanvasViewport, 'function');
    assert.equal(typeof useCulledViewportEntities, 'function');
    assert.equal(typeof useCanvasConnection, 'function');
    assert.equal(typeof useCanvasRackDragDrop, 'function');
    assert.equal(typeof useCanvasKeyboardShortcuts, 'function');
    assert.equal(typeof useCanvasTouchAndContextMenu, 'function');
  });

  await runTest('CanvasModular: starter template has zero visible floorplan overlaps & excludes rack-elevation nodes outside rack mode', () => {
    const starter = createFiveStoreyBuildingProject();
    const visibleFloorplan = filterVisibleCanvasNodes(starter);
    assert.equal(
      visibleFloorplan.some(n => n.diagramMode === 'rack'),
      false,
      'Rack-elevation nodes must be excluded outside rack mode'
    );

    const overlapReport = detectOverlappingNodes(visibleFloorplan);
    assert.equal(overlapReport.overlappingNodeIds.size, 0);

    // Cross-module parity: layer counts preserve project rack badge, while selectable target / fit / SVG exclude rack-elevation nodes outside rack mode
    const layerCounts = computeLayerObjectCounts(starter);
    assert.equal(layerCounts.racks, 1);

    const rackLayerSelection = resolveSelectableTargetForLayer(starter, 'racks');
    assert.equal(rackLayerSelection.type, 'none');

    const fitAllNodes = collectNodesForAllFloorsFit(starter);
    assert.equal(fitAllNodes.some(n => n.diagramMode === 'rack'), false);

    const boundsWithoutRack = computePureDiagramBounds(starter);
    const boundsInRackMode = computePureDiagramBounds({ ...starter, activeMode: 'rack' });
    assert.ok(boundsInRackMode.height >= boundsWithoutRack.height);
  });

  await runTest('Viewer3DRuntime: prebuild script generates valid public/assets/viewer-3d-runtime.js bundle', async () => {
    const outRel = await buildViewer3DRuntimes();
    const outAbs = path.resolve(process.cwd(), outRel);
    assert.equal(fs.existsSync(outAbs), true);
    const content = fs.readFileSync(outAbs, 'utf8');
    assert.ok(content.includes('HachihiViewer3D'));
    assert.ok(content.length > 100_000);
  });

  await runTest('LayerPanel & layerPolicy: filters devices by connection status (connected / unconnected) in canvas, selection, and UI', () => {
    resetUIStateForTests();
    const base = createFiveStoreyBuildingProject();
    const floorId = base.activeFloorId;
    const testProj = {
      ...base,
      activeMode: 'topology' as const,
      nodes: [
        makeNode('dev_conn_1', 100, 100),
        makeNode('dev_conn_2', 300, 100),
        makeNode('dev_unconn_1', 500, 100),
        { ...makeNode('txt_note', 700, 100), type: 'text' as const, assetId: undefined, layerId: 'labels' as const }
      ].map(n => ({ ...n, floorId, diagramMode: 'topology' as const })),
      cables: [
        {
          id: 'cab_1',
          cableCode: 'CAB-001',
          diagramMode: 'topology' as const,
          sourceNodeId: 'dev_conn_1',
          targetNodeId: 'dev_conn_2',
          cableType: 'CAT6_UTP' as const,
          bandwidth: '1G' as const,
          color: '#2563eb',
          routingType: 'orthogonal' as const,
          lineStyle: 'solid' as const,
          strokeWidth: 2,
          lengthMeters: 15,
          status: 'active' as const
        }
      ],
      racks: [],
      assets: {}
    };

    const connectedSet = getConnectedNodeIdSet(testProj);
    assert.equal(connectedSet.has('dev_conn_1'), true);
    assert.equal(connectedSet.has('dev_conn_2'), true);
    assert.equal(connectedSet.has('dev_unconn_1'), false);

    assert.equal(matchesDeviceConnectionFilter(testProj.nodes[0], connectedSet, 'connected'), true);
    assert.equal(matchesDeviceConnectionFilter(testProj.nodes[0], connectedSet, 'unconnected'), false);
    assert.equal(matchesDeviceConnectionFilter(testProj.nodes[2], connectedSet, 'unconnected'), true);
    // Text annotations remain visible regardless of device connection filter
    assert.equal(matchesDeviceConnectionFilter(testProj.nodes[3], connectedSet, 'unconnected'), true);

    const connCounts = computeDeviceConnectionCounts(testProj);
    assert.deepEqual(connCounts, { total: 3, connected: 2, unconnected: 1 });

    const visibleConnected = filterVisibleCanvasNodes(testProj, undefined, 'connected');
    assert.deepEqual(
      visibleConnected.map(n => n.id),
      ['dev_conn_1', 'dev_conn_2', 'txt_note']
    );

    const visibleUnconnected = filterVisibleCanvasNodes(testProj, undefined, 'unconnected');
    assert.deepEqual(
      visibleUnconnected.map(n => n.id),
      ['dev_unconn_1', 'txt_note']
    );

    const layerCountsUnconnected = computeLayerObjectCounts(testProj, undefined, 'unconnected');
    assert.equal(layerCountsUnconnected.devices, 1);
    assert.equal(layerCountsUnconnected.cables, 0);

    const selectUnconnected = resolveSelectableTargetForLayer(testProj, 'devices', 'unconnected');
    assert.equal(selectUnconnected.type, 'node');
    assert.equal(selectUnconnected.id, 'dev_unconn_1');
    assert.equal(selectUnconnected.additionalIds?.length ?? 0, 0);

    uiActions.setDeviceConnectionFilter('unconnected');
    assert.equal(getUIStateSnapshot().deviceConnectionFilter, 'unconnected');

    const html = renderToStaticMarkup(
      React.createElement(LayerPanel, {
        project: testProj,
        is3DView: false,
        onToggleLayerVisibility: () => {}
      })
    );
    assert.ok(html.includes('Lọc thiết bị theo kết nối'));
    assert.ok(html.includes('Tất cả'));
    assert.ok(html.includes('Đã kết nối'));
    assert.ok(html.includes('Chưa kết nối'));
    assert.ok(html.includes('Đang chỉ hiển thị 1/3 thiết bị chưa kết nối.'));
    resetUIStateForTests();
  });
}

runStandaloneSuite(import.meta.url, runCanvasModularDecompositionTests);

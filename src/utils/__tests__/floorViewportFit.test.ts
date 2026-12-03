import assert from 'node:assert/strict';
import { createFiveStoreyBuildingProject } from '../../data/defaultStarterTemplate';
import { createHachihi2BuildingProject } from '../../data/hachihi2BuildingTemplate';
import { createEmptyProject } from '../../store/useProjectStore';
import {
  collectNodesForAllFloorsFit,
  computeAllFloorsContentBounds,
  computeAllFloorsFitViewport,
  computeCenterAndFitViewport,
  isNodeVisibleInViewport
} from '../floorViewportFit';
import {
  SHORTCUT_DEFINITIONS,
  getDefaultShortcutKeymap
} from '../../hooks/useKeyboardShortcuts';
import {
  ACTION_CATALOG_META,
  isValidReplayableActionId
} from '../recentActions';
import type { DiagramNode } from '../../types/infrastructure';
import { runStandaloneSuite, type TestFn } from './testHarness';

function makeDeviceNode(
  id: string,
  floorId: string,
  x: number,
  y: number,
  width = 80,
  height = 80,
  hidden = false
): DiagramNode {
  return {
    id,
    diagramMode: 'floorplan',
    floorId,
    type: 'device',
    label: id,
    x,
    y,
    width,
    height,
    rotation: 0,
    hidden,
    style: {
      backgroundColor: '#155EEF',
      borderColor: '#0f172a',
      borderWidth: 2,
      borderStyle: 'solid',
      opacity: 1,
      textColor: '#ffffff',
      iconColor: '#ffffff'
    }
  };
}

export async function runFloorViewportFitTests(runTest: TestFn): Promise<void> {
  await runTest('floorViewportFit: fits every node across all 5 floors of starter building simultaneously', () => {
    const project = createFiveStoreyBuildingProject();
    assert.ok(project.floors.length >= 5);

    const viewportSize = { width: 1280, height: 720 };
    const result = computeAllFloorsFitViewport(project, viewportSize);

    assert.ok(result.bounds !== null);
    assert.ok(result.zoom >= 0.05 && result.zoom <= 1.35);

    // Every floor receives the synchronized zoom and pan simultaneously
    for (const floor of project.floors) {
      const vp = result.floorViewports[floor.id];
      assert.ok(vp, `Missing viewport entry for floor ${floor.id}`);
      assert.equal(vp.zoom, result.zoom);
      assert.deepEqual(vp.pan, result.pan);
    }

    // Every non-hidden project node on every floor is visible inside the canvas viewport
    const fitNodes = collectNodesForAllFloorsFit(project);
    assert.ok(fitNodes.length > 0);
    for (const node of fitNodes) {
      const floorVp = result.floorViewports[node.floorId || project.activeFloorId];
      assert.ok(
        isNodeVisibleInViewport(node, floorVp, viewportSize),
        `Node ${node.id} (floor=${node.floorId}) should be visible inside viewport`
      );
    }
  });

  await runTest('floorViewportFit: fits HACHIHI2 multi-floor project across all floors', () => {
    const project = createHachihi2BuildingProject();
    const viewportSize = { width: 1024, height: 640 };
    const result = computeAllFloorsFitViewport(project, viewportSize, { padding: 48 });

    assert.ok(result.bounds !== null);
    for (const floor of project.floors) {
      assert.deepEqual(result.floorViewports[floor.id], {
        zoom: result.zoom,
        pan: result.pan
      });
    }

    const fitNodes = collectNodesForAllFloorsFit(project);
    for (const node of fitNodes) {
      assert.ok(
        isNodeVisibleInViewport(node, { zoom: result.zoom, pan: result.pan }, viewportSize),
        `HACHIHI2 node ${node.id} should fit within viewport`
      );
    }
  });

  await runTest('floorViewportFit: unifies dispersed multi-floor coordinates (including negative) and ignores hidden nodes', () => {
    const project = createEmptyProject('Dispersed Multi-Floor');
    project.activeMode = 'floorplan';
    project.floors = [
      { id: 'flr_1', buildingId: 'bld_1', level: 1, name: 'Tầng 1', description: '', widthMeters: 40, depthMeters: 30 },
      { id: 'flr_2', buildingId: 'bld_1', level: 2, name: 'Tầng 2', description: '', widthMeters: 40, depthMeters: 30 },
      { id: 'flr_3', buildingId: 'bld_1', level: 3, name: 'Tầng 3', description: '', widthMeters: 40, depthMeters: 30 }
    ];
    project.activeFloorId = 'flr_1';
    project.nodes = [
      makeDeviceNode('n_f1_nw', 'flr_1', -450, -300, 90, 90),
      makeDeviceNode('n_f2_mid', 'flr_2', 600, 420, 100, 80),
      makeDeviceNode('n_f3_se', 'flr_3', 2850, 1720, 120, 100),
      // Hidden far outlier must NOT shrink the viewport zoom
      makeDeviceNode('n_hidden_outlier', 'flr_3', 25000, 25000, 100, 100, true)
    ];

    const bounds = computeAllFloorsContentBounds(project);
    assert.ok(bounds !== null);
    assert.equal(bounds.minX, -450);
    assert.equal(bounds.minY, -300);
    assert.equal(bounds.maxX, 2970);
    assert.equal(bounds.maxY, 1820);
    assert.equal(bounds.nodeCount, 3);

    const viewportSize = { width: 960, height: 600 };
    const result = computeAllFloorsFitViewport(project, viewportSize, { padding: 40 });

    assert.equal(Object.keys(result.floorViewports).length, 3);
    for (const fl of project.floors) {
      assert.equal(result.floorViewports[fl.id].zoom, result.zoom);
      assert.deepEqual(result.floorViewports[fl.id].pan, result.pan);
    }

    for (const node of project.nodes.filter(n => !n.hidden)) {
      const vp = result.floorViewports[node.floorId!];
      assert.ok(
        isNodeVisibleInViewport(node, vp, viewportSize),
        `Dispersed node ${node.id} on ${node.floorId} must be completely inside viewport`
      );
    }
  });

  await runTest('floorViewportFit: handles empty project gracefully and populates floorViewports', () => {
    const project = createEmptyProject('Empty');
    project.floors = [
      { id: 'flr_a', buildingId: 'bld_1', level: 1, name: 'Tầng A', description: '', widthMeters: 30, depthMeters: 20 },
      { id: 'flr_b', buildingId: 'bld_1', level: 2, name: 'Tầng B', description: '', widthMeters: 30, depthMeters: 20 }
    ];
    project.activeFloorId = 'flr_a';

    const result = computeAllFloorsFitViewport(project, { width: 1200, height: 700 });
    assert.equal(result.bounds, null);
    assert.equal(result.zoom, 1);
    assert.deepEqual(result.floorViewports.flr_a, { zoom: 1, pan: { x: 40, y: 40 } });
    assert.deepEqual(result.floorViewports.flr_b, { zoom: 1, pan: { x: 40, y: 40 } });
  });

  await runTest('floorViewportFit: supports rack elevation mode across multi-floor racks', () => {
    const project = createFiveStoreyBuildingProject();
    project.activeMode = 'rack';

    const viewportSize = { width: 1200, height: 760 };
    const result = computeAllFloorsFitViewport(project, viewportSize);
    assert.ok(result.bounds !== null);

    const rackFitNodes = collectNodesForAllFloorsFit(project);
    assert.ok(rackFitNodes.length > 0);
    for (const rn of rackFitNodes) {
      assert.ok(
        isNodeVisibleInViewport(rn, { zoom: result.zoom, pan: result.pan }, viewportSize),
        `Rack node ${rn.id} in elevation mode should be visible`
      );
    }
  });

  await runTest('floorViewportFit: shortcut & recent action catalog metadata registered cleanly', () => {
    const shortcutDef = SHORTCUT_DEFINITIONS.find(d => d.id === 'fit_all_floors');
    assert.ok(shortcutDef);
    assert.equal(shortcutDef.category, 'Khung nhìn');
    assert.equal(shortcutDef.defaultCombo, 'shift+f');
    assert.equal(getDefaultShortcutKeymap().fit_all_floors, 'shift+f');

    assert.equal(isValidReplayableActionId('fit_all_floors'), true);
    assert.equal(ACTION_CATALOG_META.fit_all_floors.id, 'fit_all_floors');
  });

  await runTest('floorViewportFit: computeCenterAndFitViewport fits far-apart nodes, rooms, and floorplan racks inside viewport', () => {
    const project = createFiveStoreyBuildingProject();
    project.activeMode = 'floorplan';
    project.activeFloorId = 'flr_1';

    // Move nodes & rooms thousands of pixels apart + add a floorplan rack far away
    project.nodes.push(
      makeDeviceNode('n_far_nw', 'flr_1', -12000, -8000, 140, 90),
      makeDeviceNode('n_far_se', 'flr_1', 16000, 11000, 160, 100),
      {
        id: 'node_fp_rack_far',
        diagramMode: 'floorplan',
        floorId: 'flr_1',
        type: 'rack',
        label: 'Rack MDF-Far',
        x: 18500,
        y: -4000,
        width: 300,
        height: 620,
        rotation: 0,
        style: {
          backgroundColor: '#0f172a',
          borderColor: '#334155',
          borderWidth: 2,
          borderStyle: 'solid',
          opacity: 1,
          textColor: '#ffffff'
        }
      },
      // Hidden node must not affect Center & Fit zoom
      makeDeviceNode('n_hidden_extreme', 'flr_1', 90000, 90000, 100, 100, true)
    );
    project.rooms.push({
      id: 'rm_far_wing',
      floorId: 'flr_1',
      name: 'Phòng Cánh Xa',
      type: 'office',
      x: -14000,
      y: 12000,
      width: 600,
      height: 400,
      color: '#f8fafc',
      wallThickness: 6
    });

    const viewportSize = { width: 1120, height: 680 };
    const fit = computeCenterAndFitViewport(project, viewportSize, { padding: 48 });

    assert.ok(fit.bounds !== null);
    assert.ok(fit.zoom < 0.1, `Expected zoom < 0.1 for 32000px span, got ${fit.zoom}`);
    assert.ok(fit.zoom >= 0.01);

    // Every non-hidden active floor node & rack is inside the fitted viewport
    for (const node of project.nodes.filter(n => !n.hidden && n.floorId === 'flr_1' && n.diagramMode !== 'rack')) {
      assert.ok(
        isNodeVisibleInViewport(node, { zoom: fit.zoom, pan: fit.pan }, viewportSize),
        `Far-apart node ${node.id} must be visible after Center and Fit`
      );
    }

    // Active floor rooms (including the far wing) are inside the fitted viewport
    for (const room of project.rooms.filter(r => r.floorId === 'flr_1')) {
      const left = room.x * fit.zoom + fit.pan.x;
      const top = room.y * fit.zoom + fit.pan.y;
      const right = (room.x + room.width) * fit.zoom + fit.pan.x;
      const bottom = (room.y + room.height) * fit.zoom + fit.pan.y;
      assert.ok(
        left >= -2 && top >= -2 && right <= viewportSize.width + 2 && bottom <= viewportSize.height + 2,
        `Room ${room.id} must be fully inside viewport after Center and Fit`
      );
    }

    // Bounding box center maps to viewport center
    const boundsCenterX = (fit.bounds.minX + fit.bounds.maxX) / 2;
    const boundsCenterY = (fit.bounds.minY + fit.bounds.maxY) / 2;
    assert.ok(Math.abs(boundsCenterX * fit.zoom + fit.pan.x - viewportSize.width / 2) <= 2);
    assert.ok(Math.abs(boundsCenterY * fit.zoom + fit.pan.y - viewportSize.height / 2) <= 2);
  });

  await runTest('floorViewportFit: computeCenterAndFitViewport fits rack elevation mode & empty canvas cleanly', () => {
    const rackProj = createFiveStoreyBuildingProject();
    rackProj.activeMode = 'rack';
    const vpSize = { width: 900, height: 640 };
    const rackFit = computeCenterAndFitViewport(rackProj, vpSize);
    assert.ok(rackFit.bounds !== null);
    assert.ok(rackFit.zoom >= 0.01 && rackFit.zoom <= 1.35);

    const emptyProj = createEmptyProject('Empty');
    const emptyFit = computeCenterAndFitViewport(emptyProj, vpSize);
    assert.equal(emptyFit.bounds, null);
    assert.equal(emptyFit.zoom, 1);
    assert.deepEqual(emptyFit.pan, { x: 50, y: 50 });
  });
}

runStandaloneSuite(import.meta.url, runFloorViewportFitTests);

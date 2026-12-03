import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildProjectFromQuickTemplate,
  buildQuickTemplateCsvString,
  buildQuickTemplateSampleWorkbook,
  createSampleQuickTemplateRows,
  normalizeQuickDeviceType,
  parseQuickTemplateSpreadsheetPayload,
  QUICK_TEMPLATE_DEVICE_TYPES,
  type QuickTemplateFormRow
} from '../quickTemplateBuilder';
import { detectOverlappingNodes } from '../snapGuides';
import { migrateAndValidateProject } from '../projectStorage';
import { generatePureSvgMarkup } from '../svgExport';
import { disposeObjectTree, populateInfrastructure3DWorld } from '../../components/canvas/three/proceduralDevices';
import {
  deleteCustomTemplateFromLibrary,
  fetchAndPrepareTemplateProject,
  getCustomTemplates,
  isLocalCustomTemplateEntry,
  saveCustomTemplateToLibrary
} from '../../services/templateLibrary';
import { runStandaloneSuite, type TestFn } from './testHarness';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
}

export async function runQuickTemplateBuilderTests(runTest: TestFn): Promise<void> {
  await runTest('quickTemplateBuilder: normalizes all 14 Vietnamese labels and device codes cleanly', () => {
    assert.equal(QUICK_TEMPLATE_DEVICE_TYPES.length, 14);

    assert.equal(normalizeQuickDeviceType('  Internet  '), 'internet');
    assert.equal(normalizeQuickDeviceType('Đường truyền WAN ISP'), 'internet');
    assert.equal(normalizeQuickDeviceType('Modem GPON'), 'modem');
    assert.equal(normalizeQuickDeviceType('Router Định tuyến'), 'router');
    assert.equal(normalizeQuickDeviceType('Tường lửa Firewall'), 'firewall');
    assert.equal(normalizeQuickDeviceType('Switch PoE 24P'), 'switch');
    assert.equal(normalizeQuickDeviceType('WiFi AP'), 'wifi_ap');
    assert.equal(normalizeQuickDeviceType('Access Point không dây'), 'wifi_ap');
    assert.equal(normalizeQuickDeviceType('Máy chủ Server'), 'server');
    assert.equal(normalizeQuickDeviceType('Thiết bị lưu trữ NAS'), 'nas');
    assert.equal(normalizeQuickDeviceType('PC Văn phòng'), 'pc');
    assert.equal(normalizeQuickDeviceType('Laptop kỹ thuật'), 'laptop');
    assert.equal(normalizeQuickDeviceType('IP Phone lễ tân'), 'ip_phone');
    assert.equal(normalizeQuickDeviceType('Máy in mạng'), 'printer');
    assert.equal(normalizeQuickDeviceType('Camera IP hành lang'), 'camera_ip');
    assert.equal(normalizeQuickDeviceType('Đầu ghi NVR'), 'nvr');
  });

  await runTest('quickTemplateBuilder: replicates count > 1, wires parent-child & connectTo, avoids overlaps, encloses zones', () => {
    const rows: QuickTemplateFormRow[] = [
      {
        id: 'r1',
        name: '  Router Chính  ',
        deviceType: 'router',
        parentName: '',
        connectTo: 'Máy chủ nội bộ',
        count: 1,
        zone: 'Tủ mạng'
      },
      {
        id: 'r2',
        name: 'Switch Tầng 1',
        deviceType: 'switch',
        parentName: 'Router Chính',
        connectTo: 'Máy in lễ tân',
        count: 1,
        zone: 'Tầng 1'
      },
      {
        id: 'r3',
        name: 'Camera hành lang',
        deviceType: 'camera_ip',
        parentName: 'Switch Tầng 1',
        connectTo: '',
        count: 4,
        zone: 'Tầng 1'
      },
      {
        id: 'r4',
        name: 'Máy chủ nội bộ',
        deviceType: 'server',
        parentName: '',
        connectTo: '',
        count: 1,
        zone: 'Tủ mạng'
      }
    ];

    const built = buildProjectFromQuickTemplate(rows, {
      templateName: 'Mẫu văn phòng test',
      layoutStyle: 'zone_cluster'
    });

    // 1 Router + 1 Switch + 4 Cameras + 1 Server + 1 auto-materialized "Máy in lễ tân" = 8 nodes
    assert.equal(built.stats.nodeCount, 8);
    assert.equal(built.stats.cableCount, 7);
    assert.equal(built.stats.zoneCount, 2);

    const cameraNames = built.project.nodes
      .filter(n => n.label.startsWith('Camera hành lang'))
      .map(n => n.label);
    assert.deepEqual(cameraNames, [
      'Camera hành lang 01',
      'Camera hành lang 02',
      'Camera hành lang 03',
      'Camera hành lang 04'
    ]);

    const autoPrinter = built.project.nodes.find(n => n.label === 'Máy in lễ tân');
    assert.ok(autoPrinter, 'Expected undeclared connectTo target "Máy in lễ tân" to be auto-created');
    const autoPrinterAsset = built.project.assets[autoPrinter.assetId!];
    assert.equal(autoPrinterAsset.category, 'printer');

    // Verify no nodes overlap
    const overlaps = detectOverlappingNodes(built.project.nodes);
    assert.equal(overlaps.pairs.length, 0, 'Generated nodes must never overlap');

    // Verify every node sits strictly inside its corresponding Room box
    for (const node of built.project.nodes) {
      const asset = built.project.assets[node.assetId!];
      const room = built.project.rooms.find(r => r.id === asset.roomId);
      assert.ok(room, `Node "${node.label}" must belong to a Room`);
      assert.ok(node.x >= room.x, `${node.label} x must be inside room`);
      assert.ok(node.y >= room.y, `${node.label} y must be inside room`);
      assert.ok(node.x + node.width <= room.x + room.width, `${node.label} right edge must be inside room`);
      assert.ok(node.y + node.height <= room.y + room.height, `${node.label} bottom edge must be inside room`);
    }

    // Verify no two Rooms overlap each other
    for (let i = 0; i < built.project.rooms.length; i++) {
      for (let j = i + 1; j < built.project.rooms.length; j++) {
        const a = built.project.rooms[i];
        const b = built.project.rooms[j];
        const sep =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        assert.ok(sep, `Rooms "${a.name}" and "${b.name}" must not overlap`);
      }
    }
  });

  await runTest('quickTemplateBuilder: supports top_down layout, handles cycles safely, passes schema + 2D SVG + 3D World', () => {
    const cycleRows: QuickTemplateFormRow[] = [
      { id: 'c1', name: 'Switch A', deviceType: 'switch', parentName: 'Switch B', connectTo: '', count: 1, zone: 'Tầng 1' },
      { id: 'c2', name: 'Switch B', deviceType: 'switch', parentName: 'Switch A', connectTo: '', count: 1, zone: 'Tầng 1' },
      { id: 'c3', name: 'AP Tầng 2', deviceType: 'wifi_ap', parentName: 'Switch A', connectTo: '', count: 2, zone: 'Tầng 2' }
    ];

    const cycleBuilt = buildProjectFromQuickTemplate(cycleRows, {
      templateName: 'Cycle & TopDown Test',
      layoutStyle: 'top_down'
    });
    assert.ok(cycleBuilt.warnings.length > 0, 'Cycle should trigger a non-fatal layout warning');
    assert.equal(detectOverlappingNodes(cycleBuilt.project.nodes).pairs.length, 0);

    // Full sample compatibility with migrateAndValidateProject, SVG, and 3D World
    const sampleBuilt = buildProjectFromQuickTemplate(createSampleQuickTemplateRows(), {
      templateName: 'Văn phòng Chuẩn',
      layoutStyle: 'zone_cluster'
    });

    const validation = migrateAndValidateProject(sampleBuilt.project);
    assert.equal(validation.ok, true);
    if (validation.ok) {
      assert.equal(validation.warnings.length, 0);
    }

    for (const node of sampleBuilt.project.nodes) {
      assert.ok(node.layerId, `Node ${node.label} must have layerId`);
      assert.equal(typeof node.customData?.elevationZ, 'number', `Node ${node.label} must have elevationZ`);
    }

    const svgMarkup = generatePureSvgMarkup(sampleBuilt.project);
    assert.ok(svgMarkup.includes('<svg') && svgMarkup.includes('Switch Tầng 1'));

    const worldRoot = new THREE.Group();
    const worldRes = populateInfrastructure3DWorld(worldRoot, sampleBuilt.project, undefined, {
      explodeSpread: 0,
      showRooms: true,
      showCables: true,
      showThermalHeatmap: false,
      castShadow: false,
      shadowTex: new THREE.Texture(),
      renderQuality: 'medium'
    });
    assert.equal(worldRes.nodeGroups.size, sampleBuilt.project.nodes.length);
    assert.equal(worldRes.cableEntries.length, sampleBuilt.project.cables.length);
    disposeObjectTree(worldRoot);
  });

  await runTest('quickTemplateBuilder: round-trips .csv and .xlsx sample files accurately back into form rows', async () => {
    const sampleRows = createSampleQuickTemplateRows();

    // CSV round-trip
    const csvText = buildQuickTemplateCsvString(sampleRows);
    const parsedCsv = await parseQuickTemplateSpreadsheetPayload(csvText, 'Van_Phong_Mau.csv');
    assert.equal(parsedCsv.rows.length, sampleRows.length);
    assert.equal(parsedCsv.rows[5].name, 'WiFi AP Tầng 1');
    assert.equal(parsedCsv.rows[5].deviceType, 'wifi_ap');
    assert.equal(parsedCsv.rows[5].count, 2);
    assert.equal(parsedCsv.rows[10].name, 'Camera hành lang');
    assert.equal(parsedCsv.rows[10].deviceType, 'camera_ip');
    assert.equal(parsedCsv.rows[10].count, 4);
    assert.equal(parsedCsv.rows[10].zone, 'Kho');

    // XLSX round-trip
    const wb = await buildQuickTemplateSampleWorkbook(sampleRows);
    const buf = await wb.xlsx.writeBuffer();
    const parsedXlsx = await parseQuickTemplateSpreadsheetPayload(
      buf as ArrayBuffer,
      'So_Do_Van_Phong.xlsx'
    );
    assert.equal(parsedXlsx.rows.length, sampleRows.length);
    assert.equal(parsedXlsx.rows[2].deviceType, 'firewall');
    assert.equal(parsedXlsx.rows[2].connectTo, 'NAS Lưu trữ');
    assert.equal(parsedXlsx.rows[6].deviceType, 'pc');
    assert.equal(parsedXlsx.rows[6].count, 4);
  });

  await runTest('templateLibrary: saves, loads and deletes local quick-created custom templates', async () => {
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    (globalThis as { localStorage?: Storage }).localStorage = createMemoryStorage();

    try {
      const built = buildProjectFromQuickTemplate(createSampleQuickTemplateRows(), {
        templateName: 'Mẫu Kho & Văn phòng'
      });

      const entry = saveCustomTemplateToLibrary(built.project, {
        name: 'Mẫu Kho & Văn phòng'
      });
      assert.equal(isLocalCustomTemplateEntry(entry), true);
      assert.equal(entry.hasProjectData, true);
      assert.ok(entry.previewUrl?.startsWith('data:image/svg+xml'));
      assert.equal(getCustomTemplates().length, 1);

      const loaded = await fetchAndPrepareTemplateProject(entry);
      assert.equal(loaded.ok, true);
      if (loaded.ok) {
        assert.notEqual(loaded.project.id, built.project.id);
        assert.equal(loaded.project.nodes.length, built.project.nodes.length);
        assert.equal(loaded.project.cables.length, built.project.cables.length);
      }

      const deleted = deleteCustomTemplateFromLibrary(entry.id);
      assert.equal(deleted, true);
      assert.equal(getCustomTemplates().length, 0);
    } finally {
      if (prevStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
      }
    }
  });
}

runStandaloneSuite(import.meta.url, runQuickTemplateBuilderTests);

import assert from 'node:assert/strict';
import { createEnterpriseTopologyProject } from '../../data/templates';
import { computeProjectBomStats } from '../bomAggregator';
import { estimateBomWithLabor } from '../tia606';
import { computeCableTrayLengthMeters, calculateTrayAwareCableLengthMeters } from '../cableRouting';
import { pruneOrphanAssets } from '../../store/slices/rackDeviceHelpers';
import { normalizeScalePxPerMeter } from '../scaleUtils';
import type { CableEdge, CableTray } from '../../types/infrastructure';
import {
  DEFAULT_FAVORITE_DEVICES,
  DEVICE_CATALOG,
  FAVORITE_DEVICES_STORAGE_KEY,
  LIBRARY_CATEGORY_FILTER_OPTIONS,
  buildCategoryThumbnailPlaceholderDataUri,
  extractDeviceThumbnailsFromCatalogJson,
  filterDevicePresetsByCategory,
  loadFavoriteDeviceNames,
  resolveDeviceThumbnailInfo,
  sanitizeDeviceThumbnailUrl,
  saveFavoriteDeviceNames,
  searchDeviceCatalog,
  toggleFavoriteDeviceName
} from '../../data/deviceCatalog';
import { runStandaloneSuite, type TestFn } from './testHarness';

export async function runSprint3FeaturesTests(runTest: TestFn): Promise<void> {
  await runTest('BOM unification: estimateBomWithLabor reconciles with computeProjectBomStats', () => {
    const project = createEnterpriseTopologyProject();
    project.cableTrays = [
      {
        id: 'tray_1',
        name: 'Máng cáp trục chính',
        kind: 'network_tray',
        widthPx: 20,
        points: [
          { x: 100, y: 100 },
          { x: 400, y: 100 },
          { x: 400, y: 250 }
        ]
      },
      {
        id: 'tray_conduit',
        name: 'Ống gen nhánh',
        kind: 'conduit',
        widthPx: 14,
        points: [
          { x: 200, y: 300 },
          { x: 500, y: 300 }
        ]
      }
    ];

    const bom = computeProjectBomStats(project);
    const laborBom = estimateBomWithLabor(project);

    const rowByType = new Map(bom.cableRows.map(r => [r.cableType, r]));
    const expectedCat6 = Math.round((rowByType.get('CAT6_UTP')?.totalWithReserveMeters || 0) * 10) / 10;
    const expectedCat6a = Math.round((rowByType.get('CAT6A_STP')?.totalWithReserveMeters || 0) * 10) / 10;
    const expectedFiber =
      Math.round(
        ((rowByType.get('FIBER_SM_OS2')?.totalWithReserveMeters || 0) +
          (rowByType.get('FIBER_MM_OM4')?.totalWithReserveMeters || 0)) *
          10
      ) / 10;

    const itemByCode = new Map(laborBom.items.map(i => [i.code, i]));
    assert.equal(itemByCode.get('VT-CAT6')?.quantity ?? 0, expectedCat6);
    assert.equal(itemByCode.get('VT-CAT6A')?.quantity ?? 0, expectedCat6a);
    assert.equal(itemByCode.get('VT-FO')?.quantity ?? 0, expectedFiber);

    const scalePx = normalizeScalePxPerMeter(project.settings.scale);
    const tray1Len = computeCableTrayLengthMeters(project.cableTrays[0], scalePx);
    assert.equal(tray1Len, Math.round((450 / scalePx) * 10) / 10);
    assert.ok(bom.kpis.trayTotalMeters >= tray1Len);
    assert.ok((itemByCode.get('MG-TRAY')?.quantity ?? 0) >= 1);
    assert.ok((itemByCode.get('MG-PVC')?.quantity ?? 0) >= 1);
  });

  await runTest('cableRouting: calculateTrayAwareCableLengthMeters snaps routes near CableTray', () => {
    const trays: CableTray[] = [
      {
        id: 'tray_corridor',
        name: 'Corridor',
        kind: 'network_tray',
        widthPx: 20,
        points: [
          { x: 100, y: 200 },
          { x: 700, y: 200 }
        ]
      }
    ];
    const sampleCable: CableEdge = {
      id: 'c_tray_test',
      cableCode: 'LAN-T1',
      diagramMode: 'topology',
      sourceNodeId: 'n1',
      targetNodeId: 'n2',
      cableType: 'CAT6_UTP',
      bandwidth: '1G',
      color: '#0284c7',
      routingType: 'orthogonal',
      lineStyle: 'solid',
      strokeWidth: 2,
      lengthMeters: 0,
      status: 'active'
    };
    const srcNode = { x: 80, y: 180, width: 60, height: 60 };
    const dstNode = { x: 680, y: 180, width: 60, height: 60 };
    const res = calculateTrayAwareCableLengthMeters(sampleCable, srcNode, dstNode, trays, 30);
    assert.equal(res.routedViaTrayName, 'Corridor');
    assert.ok(res.meters >= 15);
  });

  await runTest('cross-view sync & orphan pruning: shared asset across topology and floorplan preserves BOM count', () => {
    const project = createEnterpriseTopologyProject();
    const assetIds = Object.keys(project.assets);
    const sharedAssetId = assetIds[0];
    const existingNode = project.nodes.find(n => n.assetId === sharedAssetId)!;
    assert.ok(existingNode);

    const floorplanNode = {
      ...structuredClone(existingNode),
      id: 'node_crossview_floorplan',
      diagramMode: 'floorplan' as const,
      floorId: project.activeFloorId || 'flr_1',
      x: 220,
      y: 220
    };
    const withShared = {
      ...project,
      nodes: [...project.nodes, floorplanNode]
    };

    const bomBefore = computeProjectBomStats(project);
    const bomShared = computeProjectBomStats(withShared);
    assert.equal(
      bomShared.kpis.deviceCount,
      bomBefore.kpis.deviceCount,
      'Adding a second DiagramNode referencing the same DeviceAsset must NOT duplicate BOM assets'
    );

    const afterFloorNodeDelete = {
      ...withShared,
      nodes: withShared.nodes.filter(n => n.id !== floorplanNode.id)
    };
    const prunedAfterFirst = pruneOrphanAssets(
      afterFloorNodeDelete.assets,
      afterFloorNodeDelete.nodes,
      afterFloorNodeDelete.racks
    );
    assert.ok(prunedAfterFirst[sharedAssetId], 'Asset should remain while topology node exists');

    const afterAllNodesDelete = {
      ...afterFloorNodeDelete,
      racks: afterFloorNodeDelete.racks.map(r => ({
        ...r,
        slots: Object.fromEntries(Object.entries(r.slots).filter(([, id]) => id !== sharedAssetId)),
        rearSlots: Object.fromEntries(Object.entries(r.rearSlots || {}).filter(([, id]) => id !== sharedAssetId))
      })),
      nodes: afterFloorNodeDelete.nodes.filter(n => n.assetId !== sharedAssetId)
    };
    const prunedAll = pruneOrphanAssets(
      afterAllNodesDelete.assets,
      afterAllNodesDelete.nodes,
      afterAllNodesDelete.racks
    );
    assert.equal(prunedAll[sharedAssetId], undefined, 'Orphan asset should be pruned after last node & rack slot removed');
  });

  await runTest('LeftLibrary catalog: searchDeviceCatalog matches device name, accent-insensitive Vietnamese, product model code, and custom shortCode', () => {
    // By product code with hyphen
    const byModelHyphen = searchDeviceCatalog(DEVICE_CATALOG, 'C9300-24P');
    assert.ok(byModelHyphen.some(d => d.name === 'Access Switch 24-PoE+'));

    // By compact product code without hyphen
    const byModelCompact = searchDeviceCatalog(DEVICE_CATALOG, 'c930024p');
    assert.ok(byModelCompact.some(d => d.name === 'Access Switch 24-PoE+'));

    // By firewall model code
    const byFirewallCode = searchDeviceCatalog(DEVICE_CATALOG, '200F');
    assert.ok(byFirewallCode.some(d => d.model === 'FortiGate 200F'));

    // By Vietnamese name without accents
    const byViNoAccent = searchDeviceCatalog(DEVICE_CATALOG, 'cam bien nhiet do');
    assert.ok(byViNoAccent.some(d => d.name.includes('Cảm biến')));

    // By custom preset shortCode
    const customList = [
      {
        ...DEVICE_CATALOG[0],
        id: 'cust_olt_1',
        createdAt: '2026-01-01T00:00:00.000Z',
        name: 'OLT Quang GPON',
        model: 'MA5608T',
        shortCode: 'OLT-HQ-01'
      }
    ];
    const byCustomShort = searchDeviceCatalog(customList, 'olthq01');
    assert.equal(byCustomShort.length, 1);
  });

  await runTest('LeftLibrary favorites: toggles, deduplicates, and persists favorites to localStorage cleanly', () => {
    const backing = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => (backing.has(k) ? backing.get(k)! : null),
      setItem: (k: string, v: string) => {
        backing.set(k, v);
      }
    };

    // Uninitialized storage yields defaults
    assert.deepEqual(loadFavoriteDeviceNames(mockStorage), DEFAULT_FAVORITE_DEVICES);

    // Adding a device prepends and persists
    let next = toggleFavoriteDeviceName(DEFAULT_FAVORITE_DEVICES, 'Router MikroTik CCR2004');
    saveFavoriteDeviceNames(next, mockStorage);
    assert.equal(backing.has(FAVORITE_DEVICES_STORAGE_KEY), true);
    assert.equal(loadFavoriteDeviceNames(mockStorage)[0], 'Router MikroTik CCR2004');

    // Toggling same device removes it
    next = toggleFavoriteDeviceName(next, 'Router MikroTik CCR2004');
    saveFavoriteDeviceNames(next, mockStorage);
    assert.equal(loadFavoriteDeviceNames(mockStorage).includes('Router MikroTik CCR2004'), false);

    // Explicit empty favorites stays empty instead of falling back to defaults
    saveFavoriteDeviceNames([], mockStorage);
    assert.deepEqual(loadFavoriteDeviceNames(mockStorage), []);

    // Corrupted JSON falls back safely to defaults
    mockStorage.setItem(FAVORITE_DEVICES_STORAGE_KEY, '{broken-json');
    assert.deepEqual(loadFavoriteDeviceNames(mockStorage), DEFAULT_FAVORITE_DEVICES);
  });

  await runTest('LeftLibrary category dropdown: filters by all, network, rack, cables_acc, favorites, and combined search query', () => {
    const optionIds = LIBRARY_CATEGORY_FILTER_OPTIONS.map(o => o.id);
    assert.ok(optionIds.includes('all'));
    assert.ok(optionIds.includes('network'));
    assert.ok(optionIds.includes('rack'));
    assert.ok(optionIds.includes('cables_acc'));
    assert.ok(optionIds.includes('favorites'));

    const allRes = filterDevicePresetsByCategory(DEVICE_CATALOG, { categoryGroup: 'all' });
    assert.equal(allRes.length, DEVICE_CATALOG.length);

    const networkRes = filterDevicePresetsByCategory(DEVICE_CATALOG, { categoryGroup: 'network' });
    assert.ok(networkRes.length > 0);
    assert.ok(networkRes.every(d => ['core_switch', 'switch', 'router', 'gateway', 'firewall'].includes(d.category)));

    const rackRes = filterDevicePresetsByCategory(DEVICE_CATALOG, { categoryGroup: 'rack' });
    assert.ok(rackRes.some(d => d.category === 'rack'));
    assert.ok(rackRes.every(d => ['rack', 'server', 'storage'].includes(d.category)));

    const accRes = filterDevicePresetsByCategory(DEVICE_CATALOG, { categoryGroup: 'cables_acc' });
    assert.ok(accRes.some(d => d.category === 'odf' || d.category === 'patch_panel'));
    assert.ok(accRes.every(d => ['odf', 'patch_panel', 'cloud', 'workstation', 'printer'].includes(d.category)));

    const favNames = ['Core Switch 32x 100G', 'Server Rack 42U Standard'];
    const favRes = filterDevicePresetsByCategory(DEVICE_CATALOG, {
      categoryGroup: 'favorites',
      favoriteNames: favNames
    });
    assert.deepEqual(
      favRes.map(d => d.name).sort(),
      [...favNames].sort()
    );

    const favSearchRes = filterDevicePresetsByCategory(DEVICE_CATALOG, {
      categoryGroup: 'favorites',
      favoriteNames: favNames,
      query: 'SR-42U'
    });
    assert.deepEqual(
      favSearchRes.map(d => d.name),
      ['Server Rack 42U Standard']
    );

    const symbolsOnlyRes = filterDevicePresetsByCategory(DEVICE_CATALOG, { categoryGroup: 'symbols' });
    assert.equal(symbolsOnlyRes.length, 0);
  });

  await runTest('LeftLibrary thumbnails: sanitizes URLs, extracts catalog.json thumbnails, builds CSP-safe SVG placeholders, and prioritizes fallbacks', () => {
    assert.equal(sanitizeDeviceThumbnailUrl('https://cdn.example.com/switch.png'), 'https://cdn.example.com/switch.png');
    assert.equal(sanitizeDeviceThumbnailUrl('/thumbs/router.webp'), '/thumbs/router.webp');
    assert.equal(sanitizeDeviceThumbnailUrl('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
    assert.equal(sanitizeDeviceThumbnailUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeDeviceThumbnailUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeDeviceThumbnailUrl('   '), null);

    const catalogMap = extractDeviceThumbnailsFromCatalogJson({
      deviceThumbnails: {
        'Core Switch 32x 100G': '/thumbs/core-sw.png',
        'unsafe-item': 'javascript:alert(1)'
      },
      devices: [
        {
          name: 'WAN Edge Router',
          model: 'ASR 1001-X',
          thumbnailUrl: 'https://cdn.example.com/asr1001x.png'
        },
        {
          id: 'rack-42u',
          category: 'rack',
          imageUrl: './assets/rack42u.png'
        }
      ]
    });
    assert.equal(catalogMap['core switch 32x 100g'], '/thumbs/core-sw.png');
    assert.equal(catalogMap['asr 1001-x'], 'https://cdn.example.com/asr1001x.png');
    assert.equal(catalogMap['rack'], './assets/rack42u.png');
    assert.equal(catalogMap['unsafe-item'], undefined);

    const svgUri = buildCategoryThumbnailPlaceholderDataUri('firewall');
    assert.ok(svgUri.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.ok(decodeURIComponent(svgUri).includes('<svg'));

    const corePreset = DEVICE_CATALOG.find(d => d.name === 'Core Switch 32x 100G')!;
    const fromCatalog = resolveDeviceThumbnailInfo(corePreset, catalogMap, '/iso/switch.jpg');
    assert.equal(fromCatalog.source, 'catalog');
    assert.equal(fromCatalog.primaryUrl, '/thumbs/core-sw.png');
    assert.ok(fromCatalog.fallbackUrl.startsWith('data:image/svg+xml;charset=utf-8,'));

    const presetOverride = resolveDeviceThumbnailInfo(
      { ...corePreset, thumbnailUrl: '/custom/my-sw.png' },
      {},
      '/iso/switch.jpg'
    );
    assert.equal(presetOverride.source, 'preset');
    assert.equal(presetOverride.primaryUrl, '/custom/my-sw.png');

    const fromIso = resolveDeviceThumbnailInfo(corePreset, {}, '/iso/switch.jpg');
    assert.equal(fromIso.source, 'isometric');
    assert.equal(fromIso.primaryUrl, '/iso/switch.jpg');

    const fromPlaceholder = resolveDeviceThumbnailInfo(corePreset, {}, null);
    assert.equal(fromPlaceholder.source, 'placeholder');
    assert.equal(fromPlaceholder.primaryUrl, fromPlaceholder.fallbackUrl);
  });
}

runStandaloneSuite(import.meta.url, runSprint3FeaturesTests);

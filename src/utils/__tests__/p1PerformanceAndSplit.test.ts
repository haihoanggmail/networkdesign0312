import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEmptyProject } from '../../store/useProjectStore';
import {
  getUIStateSnapshot,
  resetUIStateForTests,
  subscribeUIState,
  uiActions
} from '../../store/slices/useUIStateSlice';
import {
  disposeObjectTree,
  populateInfrastructure3DWorld,
  syncInstancedDeviceGroupTransform
} from '../../components/canvas/three/proceduralDevices';
import { ThreeResourceRegistry } from '../../components/canvas/three/resourceRegistry';
import { pick3DObjectFromHits } from '../../components/canvas/three/cameraControls';
import { Quadtree, cullEntitiesWithQuadtree } from '../spatialIndex';
import { computeCableBundleLayout } from '../cableRouting';
import { computeProjectBomStats } from '../bomAggregator';
import { runEngineeringAudit } from '../engineeringValidator';
import {
  computeProjectBomStatsOffThread,
  disposeComputeWorkerForTests
} from '../computeWorkerClient';
import * as templateAdminFacade from '../../server/admin/templateAdminService';
import * as adminAuthService from '../../server/admin/adminAuthService';
import * as adminTemplateCrud from '../../server/admin/adminTemplateCrud';
import * as adminHistoryService from '../../server/admin/adminHistoryService';
import * as adminTemplateShared from '../../server/admin/adminTemplateShared';
import type { CableEdge, DeviceAsset, DiagramNode, ProjectState } from '../../types/infrastructure';
import { runStandaloneSuite, type TestFn } from './testHarness';

function makeDeviceAsset(
  id: string,
  name: string,
  category: DeviceAsset['category'],
  model: string,
  ipAddress: string,
  powerWatts: number
): DeviceAsset {
  return {
    id,
    name,
    category,
    vendor: 'HACHIHI',
    model,
    assetTag: `AST-${id}`,
    serialNumber: `SN-${id}`,
    ipAddress,
    subnetMask: '255.255.0.0',
    gateway: '10.0.0.1',
    macAddress: '02:00:00:00:00:01',
    vlan: '1',
    status: 'online',
    powerWatts,
    ports: []
  };
}

function buildSyntheticScaleProject(nodeCount: number): ProjectState {
  const base = createEmptyProject(`Benchmark ${nodeCount}`);
  const nodes: DiagramNode[] = [];
  const assets: Record<string, DeviceAsset> = {};
  const cables: CableEdge[] = [];
  const cols = Math.max(10, Math.ceil(Math.sqrt(nodeCount)));

  for (let i = 0; i < nodeCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const kind = i === 0 ? 'core_switch' : i % 3 === 0 ? 'camera' : i % 3 === 1 ? 'ap' : 'switch';
    const category: DeviceAsset['category'] =
      kind === 'core_switch' ? 'switch' : kind === 'camera' ? 'camera' : kind === 'ap' ? 'ap' : 'switch';
    const assetId = `asset_bench_${i}`;
    const nodeId = `node_bench_${i}`;

    assets[assetId] = makeDeviceAsset(
      assetId,
      `${kind.toUpperCase()}-${i + 1}`,
      category,
      kind === 'ap' ? 'WiFi6-Pro' : kind === 'camera' ? 'IPC-4MP' : 'SW-24P',
      `10.${Math.floor(i / 65025) % 250}.${Math.floor(i / 250) % 250}.${(i % 250) + 1}`,
      category === 'switch' ? 35 : 12
    );

    nodes.push({
      id: nodeId,
      diagramMode: 'floorplan',
      floorId: 'flr_1',
      type: 'device',
      assetId,
      label: assets[assetId].name,
      x: 40 + col * 140,
      y: 40 + row * 120,
      width: 64,
      height: 52,
      rotation: 0,
      style: {
        backgroundColor: '#155EEF',
        borderColor: '#334155',
        borderWidth: 2,
        borderStyle: 'solid',
        opacity: 1,
        textColor: '#ffffff'
      },
      customData:
        category === 'ap'
          ? { coverageRadiusMeters: 15 }
          : category === 'camera'
          ? { fov: 90, irDistance: 25 }
          : undefined
    });

    if (i > 0) {
      const parentIdx = Math.floor((i - 1) / 8);
      cables.push({
        id: `cable_bench_${i}`,
        cableCode: `CAB-${i}`,
        diagramMode: 'floorplan',
        sourceNodeId: `node_bench_${parentIdx}`,
        targetNodeId: nodeId,
        cableType: category === 'camera' ? 'CAT6_UTP' : 'CAT6A_STP',
        bandwidth: '1G',
        routingType: 'orthogonal',
        lineStyle: 'solid',
        strokeWidth: 2,
        lengthMeters: 18 + (i % 15),
        color: '#2563EB',
        status: 'active'
      });
    }
  }

  return {
    ...base,
    activeMode: 'floorplan',
    nodes,
    assets,
    cables
  };
}

function build3DInstancingProject(): ProjectState {
  const base = createEmptyProject('Instancing 3D Test');
  const nodes: DiagramNode[] = [];
  const assets: Record<string, DeviceAsset> = {};

  for (let i = 0; i < 10; i++) {
    const assetId = `ap_asset_${i}`;
    assets[assetId] = makeDeviceAsset(
      assetId,
      `AP-${i + 1}`,
      'ap',
      'AP-WiFi6',
      `192.168.10.${10 + i}`,
      14
    );
    nodes.push({
      id: `ap_node_${i}`,
      diagramMode: 'topology',
      floorId: 'flr_1',
      type: 'device',
      assetId,
      label: `AP-${i + 1}`,
      x: 100 + i * 95,
      y: 120,
      width: 64,
      height: 56,
      rotation: 0,
      style: {
        backgroundColor: '#0284c7',
        borderColor: '#0f172a',
        borderWidth: 2,
        borderStyle: 'solid',
        opacity: 1
      }
    });
  }

  for (let i = 0; i < 10; i++) {
    const assetId = `cam_asset_${i}`;
    assets[assetId] = makeDeviceAsset(
      assetId,
      `CAM-${i + 1}`,
      'camera',
      'CAM-4MP',
      `192.168.10.${40 + i}`,
      10
    );
    nodes.push({
      id: `cam_node_${i}`,
      diagramMode: 'topology',
      floorId: 'flr_1',
      type: 'device',
      assetId,
      label: `CAM-${i + 1}`,
      x: 100 + i * 95,
      y: 280,
      width: 56,
      height: 52,
      rotation: (i * 15) % 360,
      style: {
        backgroundColor: '#1e293b',
        borderColor: '#475569',
        borderWidth: 2,
        borderStyle: 'solid',
        opacity: 1
      }
    });
  }

  return {
    ...base,
    activeMode: 'topology',
    nodes,
    assets
  };
}

export async function runP1PerformanceAndSplitTests(runTest: TestFn) {
  await runTest('P1-1 UI state slice isolates pan/zoom updates from selection subscribers', () => {
    resetUIStateForTests();

    let panZoomNotifyCount = 0;
    let selectionNotifyCount = 0;
    let lastPan = getUIStateSnapshot().pan;
    let lastZoom = getUIStateSnapshot().zoom;
    let lastSelection = getUIStateSnapshot().selection;

    const unsub = subscribeUIState(() => {
      const snap = getUIStateSnapshot();
      if (!Object.is(snap.pan, lastPan) || snap.zoom !== lastZoom) {
        lastPan = snap.pan;
        lastZoom = snap.zoom;
        panZoomNotifyCount += 1;
      }
      if (!Object.is(snap.selection, lastSelection)) {
        lastSelection = snap.selection;
        selectionNotifyCount += 1;
      }
    });

    try {
      for (let i = 1; i <= 25; i++) {
        uiActions.setPan({ x: 50 + i * 3, y: 50 + i * 2 });
      }
      uiActions.setZoom(1.45);

      assert.equal(panZoomNotifyCount, 26);
      assert.equal(selectionNotifyCount, 0, 'Pan/zoom updates must not mutate selection reference');

      uiActions.selectItem('node', 'n_100');
      assert.equal(selectionNotifyCount, 1);
      assert.equal(getUIStateSnapshot().selection.id, 'n_100');
    } finally {
      unsub();
      resetUIStateForTests();
    }
  });

  await runTest('P1-2 3D InstancedMesh batching, instance picking, transform sync, and 20x disposal zero-leak', () => {
    const project = build3DInstancingProject();
    const worldRoot = new THREE.Group();
    const registry = new ThreeResourceRegistry();
    const dummyShadowTex = new THREE.Texture();

    try {
      const firstWorld = populateInfrastructure3DWorld(worldRoot, project, undefined, {
        showRooms: true,
        showCables: false,
        explodeSpread: 0,
        castShadow: false,
        shadowTex: dummyShadowTex,
        viewAllFloors: false,
        renderQuality: 'medium',
        registry
      });

      assert.ok(
        firstWorld.instancedMeshCount > 0,
        `Expected InstancedMesh batching for 20 identical devices, got ${firstWorld.instancedMeshCount}`
      );

      let sampleInstancedMesh: THREE.InstancedMesh | null = null;
      worldRoot.traverse(obj => {
        if (!sampleInstancedMesh && obj instanceof THREE.InstancedMesh && Array.isArray(obj.userData?.instanceMeta)) {
          sampleInstancedMesh = obj;
        }
      });
      assert.ok(sampleInstancedMesh, 'InstancedMesh should carry instanceMeta picking table');

      const picked = pick3DObjectFromHits(
        [
          {
            distance: 5,
            point: new THREE.Vector3(1, 1, 1),
            object: sampleInstancedMesh,
            instanceId: 3
          } as THREE.Intersection
        ],
        true
      );
      assert.ok(picked, 'pick3DObjectFromHits must resolve instanced device pick');
      const expectedMeta = (sampleInstancedMesh as THREE.InstancedMesh).userData.instanceMeta[3];
      assert.equal(picked.selectId, expectedMeta.selectId);
      assert.equal(picked.nodeId, expectedMeta.nodeId);

      const movedEntry = firstWorld.nodeGroups.get(expectedMeta.nodeId);
      assert.ok(movedEntry, 'Expected instanced node group entry');
      movedEntry.group.position.x += 2.5;
      syncInstancedDeviceGroupTransform(movedEntry.group);
      const updatedMat = new THREE.Matrix4();
      (sampleInstancedMesh as THREE.InstancedMesh).getMatrixAt(3, updatedMat);
      const updatedPos = new THREE.Vector3().setFromMatrixPosition(updatedMat);
      assert.ok(Math.abs(updatedPos.x - movedEntry.group.position.x) < 1e-4);

      registry.disposeScope('world', null);
      disposeObjectTree(worldRoot);
      worldRoot.clear();

      for (let cycle = 0; cycle < 20; cycle++) {
        const cycleRoot = new THREE.Group();
        populateInfrastructure3DWorld(cycleRoot, project, cycle % 2 === 0 ? 'ap_node_0' : undefined, {
          showRooms: true,
          showCables: false,
          explodeSpread: 0,
          castShadow: false,
          shadowTex: dummyShadowTex,
          viewAllFloors: false,
          renderQuality: 'medium',
          registry
        });
        registry.disposeScope('world', null);
        disposeObjectTree(cycleRoot);
        cycleRoot.clear();
      }

      const stats = registry.getStats();
      assert.equal(stats.activeGeometries, 0, `Expected 0 leaked geometries, found ${stats.activeGeometries}`);
      assert.equal(stats.activeMaterials, 0, `Expected 0 leaked materials, found ${stats.activeMaterials}`);
      assert.equal(stats.activeTextures, 0, `Expected 0 leaked textures, found ${stats.activeTextures}`);
      assert.equal(stats.activeRenderTargets, 0, `Expected 0 leaked renderTargets, found ${stats.activeRenderTargets}`);
      assert.equal(stats.activeInstancedMeshes, 0, `Expected 0 leaked InstancedMeshes, found ${stats.activeInstancedMeshes}`);
    } finally {
      dummyShadowTex.dispose();
    }
  });

  await runTest('P1-3 Scale benchmarks across 500 / 1000 / 3000 / 5000 nodes (Quadtree, routing, BOM, audit, save)', () => {
    const scales = [500, 1000, 3000, 5000] as const;
    const summaryRows: string[] = [];

    for (const count of scales) {
      const proj = buildSyntheticScaleProject(count);

      const tQuadStart = performance.now();
      const qt = new Quadtree<DiagramNode>({ x: 0, y: 0, width: 14000, height: 14000 });
      for (const n of proj.nodes) {
        qt.insert(n, { x: n.x, y: n.y, width: n.width, height: n.height });
      }
      const culled = cullEntitiesWithQuadtree(
        qt,
        proj.nodes,
        { x: 0, y: 0, width: 1200, height: 800 }
      );
      const tQuadMs = performance.now() - tQuadStart;
      assert.ok(culled.length > 0 && culled.length < proj.nodes.length);

      const tBundleStart = performance.now();
      const nodeMap = new Map(proj.nodes.map(n => [n.id, n]));
      const bundle = computeCableBundleLayout(
        proj.cables,
        nodeId => nodeMap.get(nodeId) ?? null
      );
      const tBundleMs = performance.now() - tBundleStart;
      assert.equal(bundle.cablePaths.size, proj.cables.length);

      const tBomStart = performance.now();
      const bom = computeProjectBomStats(proj);
      const tBomMs = performance.now() - tBomStart;
      assert.equal(bom.kpis.deviceCount, count);

      const tAuditStart = performance.now();
      const audit = runEngineeringAudit(proj);
      const tAuditMs = performance.now() - tAuditStart;
      assert.ok(Array.isArray(audit.issues));

      const tSaveStart = performance.now();
      const serialized = JSON.stringify(proj);
      const tSaveMs = performance.now() - tSaveStart;
      assert.ok(serialized.length > 10000);

      assert.ok(tQuadMs < 1500, `Quadtree (${count}) took ${tQuadMs.toFixed(1)}ms`);
      assert.ok(tBundleMs < 2000, `Bundle layout (${count}) took ${tBundleMs.toFixed(1)}ms`);
      assert.ok(tBomMs < 2000, `BOM (${count}) took ${tBomMs.toFixed(1)}ms`);
      assert.ok(tAuditMs < 3500, `Audit (${count}) took ${tAuditMs.toFixed(1)}ms`);
      assert.ok(tSaveMs < 1500, `Save JSON (${count}) took ${tSaveMs.toFixed(1)}ms`);

      summaryRows.push(
        `N=${count}: quad=${tQuadMs.toFixed(1)}ms, bundle=${tBundleMs.toFixed(1)}ms, bom=${tBomMs.toFixed(1)}ms, audit=${tAuditMs.toFixed(1)}ms, save=${tSaveMs.toFixed(1)}ms`
      );
    }

    console.log(`   [Scale Benchmark] ${summaryRows.join(' | ')}`);
  });

  await runTest('P1-4 ComputeWorker fallback parity & Admin service facade export parity', async () => {
    disposeComputeWorkerForTests();
    const project = buildSyntheticScaleProject(120);
    const syncBom = computeProjectBomStats(project);
    const offThreadBom = await computeProjectBomStatsOffThread(project);

    assert.equal(offThreadBom.kpis.deviceCount, syncBom.kpis.deviceCount);
    assert.equal(offThreadBom.kpis.cableCount, syncBom.kpis.cableCount);
    assert.equal(offThreadBom.kpis.rawCableMeters, syncBom.kpis.rawCableMeters);
    assert.equal(offThreadBom.kpis.totalPowerWatts, syncBom.kpis.totalPowerWatts);

    assert.equal(templateAdminFacade.handleAdminAuthStatus, adminAuthService.handleAdminAuthStatus);
    assert.equal(templateAdminFacade.handleAdminLogin, adminAuthService.handleAdminLogin);
    assert.equal(templateAdminFacade.handleAdminLogout, adminAuthService.handleAdminLogout);
    assert.equal(templateAdminFacade.handleAdminListTemplates, adminTemplateCrud.handleAdminListTemplates);
    assert.equal(templateAdminFacade.handleAdminGetTemplate, adminTemplateCrud.handleAdminGetTemplate);
    assert.equal(templateAdminFacade.handleAdminUpsertTemplate, adminTemplateCrud.handleAdminUpsertTemplate);
    assert.equal(templateAdminFacade.handleAdminDeleteTemplate, adminTemplateCrud.handleAdminDeleteTemplate);
    assert.equal(templateAdminFacade.handleAdminRebuildCatalog, adminTemplateCrud.handleAdminRebuildCatalog);
    assert.equal(templateAdminFacade.handleAdminTemplateHistory, adminHistoryService.handleAdminTemplateHistory);
    assert.equal(
      templateAdminFacade.handleAdminTemplateRevisionDetail,
      adminHistoryService.handleAdminTemplateRevisionDetail
    );
    assert.equal(templateAdminFacade.handleAdminRestoreTemplate, adminHistoryService.handleAdminRestoreTemplate);
    assert.equal(templateAdminFacade.resolveAdminStorageMode, adminTemplateShared.resolveAdminStorageMode);
  });

  await runTest('P1-5 On-Demand Lazy Loading Isolation (3D, LibreDWG WASM, ExcelJS, PDF, Recharts)', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();
    const readSrc = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

    // 1. ExcelJS must only load via dynamic import()
    for (const rel of [
      'src/utils/excelService.ts',
      'src/utils/excelTreeImporter.ts',
      'src/utils/quickTemplateBuilder.ts'
    ]) {
      const code = readSrc(rel);
      assert.equal(
        /^\s*import\s+ExcelJS\s+from\s+['"]exceljs['"]/m.test(code),
        false,
        `${rel} must not statically import exceljs`
      );
      assert.ok(
        code.includes("import('exceljs')"),
        `${rel} must dynamically import('exceljs') on demand`
      );
    }
    const guideModal = readSrc('src/components/modals/GuideModal.tsx');
    assert.equal(
      guideModal.includes("from '../../utils/excelService'"),
      false,
      'GuideModal must not statically import excelService'
    );

    // 2. LibreDWG WASM / DWGImporter must load only when opening DWG
    const libreLoader = readSrc('src/cad/dwg/LibreDwgWasmLoader.ts');
    assert.equal(
      /^\s*import\s+(?!type\b)[^;]*['"]@mlightcad\/libredwg-web['"]/m.test(libreLoader),
      false,
      'LibreDwgWasmLoader must not statically import @mlightcad/libredwg-web'
    );
    assert.ok(libreLoader.includes("import('@mlightcad/libredwg-web')"));

    for (const rel of ['src/cad/import/CADImportService.ts', 'src/cad/workers/cadImport.worker.ts']) {
      const code = readSrc(rel);
      assert.equal(
        /^\s*import\s+(?!type\b)[^;]*DWGImporter/m.test(code),
        false,
        `${rel} must not statically import DWGImporter`
      );
    }

    // 3. jsPDF + html2canvas must load only when exporting PDF
    const pdfExporter = readSrc('src/utils/pdfExporter.ts');
    assert.equal(
      /^\s*import\s+(?!type\b)[^;]*['"](?:jspdf|html2canvas)['"]/m.test(pdfExporter),
      false,
      'pdfExporter must not statically import jspdf or html2canvas'
    );
    const cadExport = readSrc('src/cad/export/CADExportService.ts');
    assert.equal(
      /^\s*import\s+(?!type\b)[^;]*pdfExporter/m.test(cadExport),
      false,
      'CADExportService must not statically import pdfExporter'
    );

    // 4. 3D scene, Rack 3D, and Recharts must remain lazy-loaded
    const consumers = readSrc('src/components/workspace/WorkspaceConnectedConsumers.tsx');
    assert.ok(consumers.includes("lazy(() =>") && consumers.includes("import('../canvas/Network3DScene')"));

    const deepInspect = readSrc('src/components/modals/DeepInspectModal.tsx');
    assert.ok(deepInspect.includes("lazy(() =>") && deepInspect.includes("import('../rack/Rack3DVisualizer')"));

    const propsPanel = readSrc('src/components/properties/PropertiesPanel.tsx');
    assert.ok(propsPanel.includes("lazy(() =>") && propsPanel.includes("import('./PowerEnergyTabPanel')"));

    const htmlViewer = readSrc('src/utils/htmlViewerExporter.ts');
    assert.ok(htmlViewer.includes("import('./viewer3dRuntimeBundle')"));

    // 5. Built dist/index.html (when present) must never preload heavy lazy vendor chunks
    const distHtmlPath = path.join(root, 'dist', 'index.html');
    if (fs.existsSync(distHtmlPath)) {
      const distHtml = fs.readFileSync(distHtmlPath, 'utf8');
      for (const forbidden of [
        'three-vendor',
        'viewer-3d-runtime',
        'dwg-vendor',
        'exceljs-vendor',
        'jspdf-vendor',
        'html2canvas-vendor',
        'pdf-vendor',
        'recharts-vendor',
        'fflate-vendor'
      ]) {
        assert.equal(
          distHtml.includes(forbidden),
          false,
          `dist/index.html must not preload ${forbidden} on initial 2D page load`
        );
      }
    }
  });

  await runTest('P1-6 Zero eager /api/health, zero auto Gemini call, zero drag tracking, and IndexedDB cache-first loading', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();
    const readSrc = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

    // 1. App.tsx must not eagerly call /api/health on mount or auto-call Gemini
    const appCode = readSrc('src/App.tsx');
    assert.equal(
      /useEffect\([^)]*=>\s*\{[\s\S]{0,200}fetch\(['"`]\/api\/health['"`]\)/.test(appCode),
      false,
      'App.tsx must not call /api/health inside mount useEffect'
    );
    assert.equal(
      appCode.includes('/api/gemini/chat'),
      false,
      'App.tsx must not call /api/gemini/chat'
    );

    // 2. NetworkAssistantChat must only call /api/gemini/chat inside explicit user submit handler, never in useEffect
    const chatCode = readSrc('src/components/chat/NetworkAssistantChat.tsx');
    const useEffectBlocks = Array.from(chatCode.matchAll(/useEffect\s*\([\s\S]*?\n\s*\},\s*\[[^\]]*\]\);/g)).map(m => m[0]);
    assert.ok(useEffectBlocks.length > 0, 'Expected useEffect blocks in NetworkAssistantChat');
    for (const block of useEffectBlocks) {
      assert.equal(
        block.includes('/api/gemini/chat'),
        false,
        'NetworkAssistantChat must never auto-call Gemini in useEffect'
      );
    }
    const geminiCallIdx = chatCode.indexOf('/api/gemini/chat');
    const sendHandlerIdx = chatCode.indexOf('const sendMessageText = async');
    assert.ok(sendHandlerIdx > 0 && geminiCallIdx > sendHandlerIdx, 'Gemini call must reside inside sendMessageText');

    // 3. Drag/drop and localAutoSave must never trigger tracking or Sheets writes
    const pointerCode = readSrc('src/components/canvas/hooks/useCanvasPointerInteractions.ts');
    assert.equal(/track(?:Event|Save|Visit|Template|Export)/.test(pointerCode), false);
    const localAutoSaveCode = readSrc('src/utils/localAutoSave.ts');
    assert.equal(/track(?:Event|Save|Visit|Template|Export)|\/api\/track/.test(localAutoSaveCode), false);

    // 4. LeftLibrary must not statically import templateLibrary or projectPackage
    const leftLibraryCode = readSrc('src/components/sidebar/LeftLibrary.tsx');
    assert.equal(leftLibraryCode.includes("from '../../services/templateLibrary'"), false);
    assert.equal(leftLibraryCode.includes("from '../../utils/projectPackage'"), false);
    assert.ok(leftLibraryCode.includes('getCatalogThumbnailsCacheFirst'));

    // 5. templateCacheDB + templateLibrary serves cached catalog & project from cache with 0 network fetch
    const {
      resetTemplateCacheMemoryForTest,
      writeCachedCatalogToIDB,
      writeCachedTemplateProjectToIDB
    } = await import('../../services/templateCacheDB');
    const { fetchTemplateCatalog, fetchAndPrepareTemplateProject } = await import('../../services/templateLibrary');

    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevFetch = globalThis.fetch;
    const lsStore = new Map<string, string>();
    let networkFetches = 0;

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (k: string) => lsStore.get(k) ?? null,
          setItem: (k: string, v: string) => {
            lsStore.set(k, v);
          },
          removeItem: (k: string) => {
            lsStore.delete(k);
          }
        }
      }
    });
    globalThis.fetch = (async () => {
      networkFetches += 1;
      throw new Error('Unexpected network request when cache already exists');
    }) as typeof fetch;

    try {
      resetTemplateCacheMemoryForTest();
      const sampleProject = buildSyntheticScaleProject(3);
      await writeCachedCatalogToIDB({
        schemaVersion: 1,
        generatedAt: '2026-11-23T00:00:00.000Z',
        totalTemplates: 1,
        categories: ['Mạng LAN'],
        templates: [
          {
            id: 'cached-tpl-1',
            slug: 'cached-tpl-1',
            name: 'Cached Office',
            category: 'Mạng LAN',
            mode: 'topology',
            badge: 'LAN',
            version: '1.0.0',
            updatedAt: '2026-11-23',
            author: 'HACHIHI',
            description: 'Cached template',
            highlights: ['Cached'],
            tags: ['LAN'],
            projectUrl: '/templates/cached-tpl-1/project.json',
            previewUrl: '/templates/cached-tpl-1/preview.svg',
            hasProjectData: true
          }
        ]
      });
      await writeCachedTemplateProjectToIDB(
        '/templates/cached-tpl-1/project.json',
        '1.0.0',
        sampleProject
      );

      const catRes = await fetchTemplateCatalog();
      assert.equal(catRes.source, 'cache');
      assert.equal(catRes.catalog.templates[0].id, 'cached-tpl-1');

      const projRes = await fetchAndPrepareTemplateProject(catRes.catalog.templates[0]);
      assert.equal(projRes.ok, true);
      assert.equal(networkFetches, 0, 'Cached template catalog and project must require 0 network requests');
    } finally {
      resetTemplateCacheMemoryForTest();
      globalThis.fetch = prevFetch;
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: prevWindow });
      }
    }
  });

  await runTest('P1-7 3D viewer runtime uses hashed asset URL when available and falls back to ?v= URL', async () => {
    const {
      isHashedViewer3DRuntimeVersion,
      loadViewer3DRuntimeJs,
      resetViewer3DRuntimeCacheForTests,
      resolveViewer3DRuntimeFallbackUrl,
      resolveViewer3DRuntimeUrl
    } = await import('../viewer3dRuntimeBundle');

    assert.equal(isHashedViewer3DRuntimeVersion('a1b2c3d4ef90'), true);
    assert.equal(isHashedViewer3DRuntimeVersion('dev'), false);
    assert.equal(resolveViewer3DRuntimeUrl('a1b2c3d4ef90'), '/assets/viewer-3d-runtime.a1b2c3d4ef90.js');
    assert.equal(resolveViewer3DRuntimeFallbackUrl('a1b2c3d4ef90'), '/assets/viewer-3d-runtime.js?v=a1b2c3d4ef90');
    assert.equal(resolveViewer3DRuntimeUrl('dev'), '/assets/viewer-3d-runtime.js?v=dev');

    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevFetch = globalThis.fetch;
    const requestedUrls: string[] = [];

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {}
    });
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      return new Response('window.HachihiViewer3D = { init: function() {} };', { status: 200 });
    }) as typeof fetch;

    try {
      resetViewer3DRuntimeCacheForTests();
      const code = await loadViewer3DRuntimeJs();
      assert.ok(code.includes('HachihiViewer3D'));
      assert.equal(requestedUrls.length, 1);
      assert.equal(requestedUrls[0], resolveViewer3DRuntimeUrl());
    } finally {
      resetViewer3DRuntimeCacheForTests();
      globalThis.fetch = prevFetch;
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: prevWindow });
      }
    }
  });

  await runTest('P1-8 Template catalog cache invalidates stale stamp online while preserving offline fallback', async () => {
    const {
      TEMPLATE_CATALOG_STAMP_KEY,
      TEMPLATE_CATALOG_URL,
      readCachedCatalogRawFromIDB,
      readCachedTemplateProjectFromIDB,
      resetTemplateCacheMemoryForTest,
      writeCachedCatalogToIDB,
      writeCachedTemplateProjectToIDB
    } = await import('../../services/templateCacheDB');

    const prevWindow = (globalThis as Record<string, unknown>).window;
    const lsStore = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (k: string) => lsStore.get(k) ?? null,
          setItem: (k: string, v: string) => {
            lsStore.set(k, v);
          },
          removeItem: (k: string) => {
            lsStore.delete(k);
          }
        }
      }
    });

    try {
      resetTemplateCacheMemoryForTest();
      const sampleProject = buildSyntheticScaleProject(2);
      const sampleCatalog = {
        schemaVersion: 1,
        generatedAt: '2026-11-23T00:00:00.000Z',
        totalTemplates: 1,
        categories: ['Mạng LAN'],
        templates: []
      };

      await writeCachedCatalogToIDB(sampleCatalog, TEMPLATE_CATALOG_URL, { catalogStamp: 'stamp_v1' });
      await writeCachedTemplateProjectToIDB('/templates/01-network/project.json', '1.0.0', sampleProject);
      assert.equal(lsStore.get(TEMPLATE_CATALOG_STAMP_KEY), 'stamp_v1');

      // Matching stamp serves cache
      const hitSameStamp = await readCachedCatalogRawFromIDB(TEMPLATE_CATALOG_URL, { expectedStamp: 'stamp_v1' });
      assert.ok(hitSameStamp, 'Matching stamp should hit cache');

      // Mismatched stamp bypasses cache unless allowStale is true
      const missNewStamp = await readCachedCatalogRawFromIDB(TEMPLATE_CATALOG_URL, { expectedStamp: 'stamp_v2' });
      assert.equal(missNewStamp, null, 'Mismatched deploy stamp must invalidate stale online catalog cache');

      const offlineFallback = await readCachedCatalogRawFromIDB(TEMPLATE_CATALOG_URL, {
        allowStale: true,
        expectedStamp: 'stamp_v2'
      });
      assert.ok(offlineFallback, 'allowStale must preserve offline catalog fallback');

      // Writing new stamp clears cached template projects automatically
      await writeCachedCatalogToIDB(sampleCatalog, TEMPLATE_CATALOG_URL, { catalogStamp: 'stamp_v2' });
      const staleProject = await readCachedTemplateProjectFromIDB('/templates/01-network/project.json', '1.0.0');
      assert.equal(staleProject, null, 'Writing a new catalog stamp must evict old cached template projects');
    } finally {
      resetTemplateCacheMemoryForTest();
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: prevWindow });
      }
    }
  });
}

runStandaloneSuite(import.meta.url, runP1PerformanceAndSplitTests);

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { strToU8, zipSync } from 'fflate';
import * as THREE from 'three';
import { applyNodesMirrorToProject, applyWifiCoverageToProject } from '../../store/slices/useNodesSlice';
import { populateInfrastructure3DWorld } from '../../components/canvas/three/proceduralDevices';
import { ThreeResourceRegistry } from '../../components/canvas/three/resourceRegistry';
import { generatePureSvgMarkup } from '../svgExport';
import { createEnterpriseTopologyProject } from '../../data/templates';
import {
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  createSignedSessionToken,
  getMissingAdminEnvVars,
  hasValidAdminSessionSecret,
  resetAdminSecurityInMemoryState,
  verifySignedSessionToken
} from '../../server/admin/adminSecurity';
import {
  handleAdminAuthStatus,
  handleAdminGetTemplate,
  handleAdminListTemplates,
  handleAdminLogout,
  handleAdminRebuildCatalog,
  handleAdminRestoreTemplate,
  handleAdminTemplateHistory,
  handleAdminTemplateRevisionDetail,
  handleAdminUpsertTemplate
} from '../../server/admin/templateAdminService';
import { extractSafeZipEntries, inspectZipCentralDirectoryBeforeUnzip } from '../../services/adminApi';
import {
  validateManifestInput,
  validatePreviewPayload,
  validateTemplateSlug
} from '../../server/admin/templateValidation';
import {
  AdminSectionError,
  isAdminLocationActive,
  isAdminSectionError,
  resolveAdminReturnUrl,
  toAdminSectionError
} from '../adminRouting';
import { runStandaloneSuite, type TestFn } from './testHarness';
import type { DiagramNode, ProjectState } from '../../types/infrastructure';

const DEFAULT_STYLE: DiagramNode['style'] = {
  backgroundColor: '#155eef',
  borderColor: '#1e40af',
  borderWidth: 1.5,
  borderStyle: 'solid',
  opacity: 1,
  textColor: '#ffffff',
  shape: 'round'
};

function buildMirrorTestProject(): ProjectState {
  const base = createEnterpriseTopologyProject();
  const ws1: DiagramNode = {
    id: 'ws_mirror_1',
    type: 'device',
    diagramMode: 'floorplan',
    assetId: 'asset_ws_1',
    label: 'WS-01',
    x: 120,
    y: 120,
    width: 64,
    height: 64,
    rotation: 15,
    locked: false,
    style: { ...DEFAULT_STYLE }
  };
  const ws2: DiagramNode = {
    id: 'ws_unmirrored_2',
    type: 'device',
    diagramMode: 'floorplan',
    assetId: 'asset_ws_2',
    label: 'WS-02',
    x: 240,
    y: 120,
    width: 64,
    height: 64,
    rotation: 0,
    locked: false,
    style: { ...DEFAULT_STYLE }
  };
  const lockedWs: DiagramNode = {
    id: 'ws_locked_3',
    type: 'device',
    diagramMode: 'floorplan',
    assetId: 'asset_ws_2',
    label: 'WS-LOCKED',
    x: 360,
    y: 120,
    width: 64,
    height: 64,
    rotation: 0,
    locked: true,
    style: { ...DEFAULT_STYLE }
  };
  const camNode: DiagramNode = {
    id: 'cam_mirror_1',
    type: 'device',
    diagramMode: 'floorplan',
    assetId: 'asset_cam_1',
    label: 'CAM-01',
    x: 480,
    y: 120,
    width: 64,
    height: 64,
    rotation: 45,
    locked: false,
    style: { ...DEFAULT_STYLE }
  };
  const apNode: DiagramNode = {
    id: 'ap_mirror_1',
    type: 'device',
    diagramMode: 'floorplan',
    assetId: 'asset_ap_1',
    label: 'AP-01',
    x: 600,
    y: 120,
    width: 64,
    height: 64,
    rotation: 30,
    locked: false,
    style: { ...DEFAULT_STYLE }
  };

  return {
    ...base,
    nodes: [ws1, ws2, lockedWs, camNode, apNode],
    cables: [],
    assets: {
      asset_ws_1: {
        id: 'asset_ws_1',
        assetTag: 'WS-01',
        serialNumber: 'SN-WS-1',
        name: 'Workstation 1',
        category: 'workstation',
        vendor: 'Dell',
        model: 'OptiPlex',
        ipAddress: '10.0.0.10',
        subnetMask: '255.255.255.0',
        gateway: '10.0.0.1',
        macAddress: 'AA:BB:CC:00:00:01',
        vlan: '10',
        ports: [],
        status: 'online',
        powerWatts: 120
      },
      asset_ws_2: {
        id: 'asset_ws_2',
        assetTag: 'WS-02',
        serialNumber: 'SN-WS-2',
        name: 'Workstation 2',
        category: 'workstation',
        vendor: 'Dell',
        model: 'OptiPlex',
        ipAddress: '10.0.0.11',
        subnetMask: '255.255.255.0',
        gateway: '10.0.0.1',
        macAddress: 'AA:BB:CC:00:00:02',
        vlan: '10',
        ports: [],
        status: 'online',
        powerWatts: 120
      },
      asset_cam_1: {
        id: 'asset_cam_1',
        assetTag: 'CAM-01',
        serialNumber: 'SN-CAM-1',
        name: 'Camera 1',
        category: 'camera',
        vendor: 'Axis',
        model: 'P1455',
        ipAddress: '10.0.0.20',
        subnetMask: '255.255.255.0',
        gateway: '10.0.0.1',
        macAddress: 'AA:BB:CC:00:00:03',
        vlan: '20',
        ports: [],
        status: 'online',
        powerWatts: 12,
        cameraSpecs: {
          resolution: '4MP',
          lensMm: 4,
          fovAngle: 90,
          irDistanceMeters: 25,
          nvrChannel: 1
        }
      },
      asset_ap_1: {
        id: 'asset_ap_1',
        assetTag: 'AP-01',
        serialNumber: 'SN-AP-1',
        name: 'AP 1',
        category: 'ap',
        vendor: 'Ubiquiti',
        model: 'U6-Mesh',
        ipAddress: '10.0.0.30',
        subnetMask: '255.255.255.0',
        gateway: '10.0.0.1',
        macAddress: 'AA:BB:CC:00:00:04',
        vlan: '1',
        ports: [],
        status: 'online',
        powerWatts: 15,
        wifiSpecs: {
          standard: 'Wi-Fi 6 (802.11ax)',
          bands: '2.4GHz + 5GHz',
          txPowerDbm: 20,
          coverageRadiusMeters: 18,
          coverageAngleDeg: 360,
          maxClients: 150,
          ssid: 'CORP'
        }
      }
    }
  };
}

export async function runMirrorAndAdminTests(runTest: TestFn) {
  await runTest('mirror: applyNodesMirrorToProject toggles flipX/flipY, respects lock, and reflects directional rotation', () => {
    const base = buildMirrorTestProject();

    // Non-directional workstation horizontal toggle on/off + vertical toggle
    const afterH = applyNodesMirrorToProject(base, ['ws_mirror_1', 'ws_locked_3'], 'horizontal');
    const wsAfterH = afterH.nodes.find(n => n.id === 'ws_mirror_1')!;
    const lockedAfterH = afterH.nodes.find(n => n.id === 'ws_locked_3')!;
    assert.equal(wsAfterH.flipX, true);
    assert.equal(wsAfterH.flipY, undefined);
    assert.equal(wsAfterH.rotation, 15);
    assert.equal(lockedAfterH.flipX, undefined);

    const afterHV = applyNodesMirrorToProject(afterH, ['ws_mirror_1'], 'vertical');
    const wsAfterHV = afterHV.nodes.find(n => n.id === 'ws_mirror_1')!;
    assert.equal(wsAfterHV.flipX, true);
    assert.equal(wsAfterHV.flipY, true);

    const afterOff = applyNodesMirrorToProject(afterHV, ['ws_mirror_1'], 'horizontal');
    assert.equal(afterOff.nodes.find(n => n.id === 'ws_mirror_1')!.flipX, undefined);

    // Directional camera reflects rotation horizontally (180 - 45 = 135) and vertically (360 - 135 = 225)
    const camH = applyNodesMirrorToProject(base, ['cam_mirror_1'], 'horizontal');
    const camNodeH = camH.nodes.find(n => n.id === 'cam_mirror_1')!;
    assert.equal(camNodeH.flipX, true);
    assert.equal(camNodeH.rotation, 135);

    const camHV = applyNodesMirrorToProject(camH, ['cam_mirror_1'], 'vertical');
    const camNodeHV = camHV.nodes.find(n => n.id === 'cam_mirror_1')!;
    assert.equal(camNodeHV.flipY, true);
    assert.equal(camNodeHV.rotation, 225);

    // Omni AP does NOT alter rotation, while directional AP (120°) reflects rotation (180 - 30 = 150)
    const omniApH = applyNodesMirrorToProject(base, ['ap_mirror_1'], 'horizontal');
    assert.equal(omniApH.nodes.find(n => n.id === 'ap_mirror_1')!.rotation, 30);

    const dirApBase = applyWifiCoverageToProject(base, 'ap_mirror_1', { angleDeg: 120 });
    const dirApH = applyNodesMirrorToProject(dirApBase, ['ap_mirror_1'], 'horizontal');
    assert.equal(dirApH.nodes.find(n => n.id === 'ap_mirror_1')!.rotation, 150);
  });

  await runTest('mirror: pure SVG export and 3D world respect non-directional mirror and prevent directional double-flip', () => {
    const base = buildMirrorTestProject();
    let proj = applyNodesMirrorToProject(base, ['ws_mirror_1', 'cam_mirror_1'], 'horizontal');

    // Pure SVG export: workstation gets data-mirror="-1,1"; directional camera must NOT get data-mirror
    const svg = generatePureSvgMarkup(proj, { darkTheme: false, includeTitleBlock: false });
    assert.ok(svg.includes('data-mirror="-1,1"'), 'Expected mirrored workstation to emit data-mirror="-1,1"');
    const camBlockMatch = svg.match(/<g transform="rotate\(135 [^"]+">[\s\S]*?<\/g>\s*<text class="svg-label-primary"[^>]*>Camera 1<\/text>/);
    assert.ok(camBlockMatch, 'Expected rotated Camera 1 SVG block');
    assert.equal(camBlockMatch[0].includes('data-mirror='), false, 'Directional camera should not double-flip in SVG');

    // 3D world: ws_mirror_1 has visual_mirror_group.scale (-1, 1, 1) and DoubleSide material without mutating ws_unmirrored_2
    const registry = new ThreeResourceRegistry();
    const worldRoot = new THREE.Group();
    const populated = populateInfrastructure3DWorld(worldRoot, proj, undefined, {
      showRooms: false,
      showCables: false,
      explodeSpread: 0,
      castShadow: false,
      shadowTex: new THREE.Texture(),
      interactiveUnlocked: false,
      registry
    });

    const ws1Group = populated.nodeGroups.get('ws_mirror_1')!.group;
    const ws1Mirror = ws1Group.getObjectByName('visual_mirror_group')!;
    assert.ok(ws1Mirror, 'Expected visual_mirror_group on ws_mirror_1');
    assert.deepEqual(ws1Mirror.scale.toArray(), [-1, 1, 1]);

    const ws1MeshSides: number[] = [];
    ws1Mirror.traverse(obj => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        const mats = Array.isArray(mat) ? mat : [mat];
        mats.forEach(m => ws1MeshSides.push(m.side));
      }
    });
    assert.ok(ws1MeshSides.length > 0 && ws1MeshSides.every(s => s === THREE.DoubleSide), 'Negative mirror determinant must clone materials with THREE.DoubleSide');

    const ws2Group = populated.nodeGroups.get('ws_unmirrored_2')!.group;
    const ws2Mirror = ws2Group.getObjectByName('visual_mirror_group')!;
    assert.deepEqual(ws2Mirror.scale.toArray(), [1, 1, 1]);
    let hasFrontSideOnSibling = false;
    ws2Mirror.traverse(obj => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        const mats = Array.isArray(mat) ? mat : [mat];
        if (mats.some(m => m.side === THREE.FrontSide)) hasFrontSideOnSibling = true;
      }
    });
    assert.ok(hasFrontSideOnSibling, 'Unmirrored sibling must preserve pooled FrontSide materials');

    const camMirror = populated.nodeGroups.get('cam_mirror_1')!.group.getObjectByName('visual_mirror_group')!;
    assert.deepEqual(camMirror.scale.toArray(), [1, 1, 1], 'Directional camera 3D mesh must not double-flip');

    // Dual-axis flip (determinant +1) sets scale (-1, 1, -1)
    proj = applyNodesMirrorToProject(proj, ['ws_mirror_1'], 'vertical');
    const worldDual = new THREE.Group();
    const populatedDual = populateInfrastructure3DWorld(worldDual, proj, undefined, {
      showRooms: false,
      showCables: false,
      explodeSpread: 0,
      castShadow: false,
      shadowTex: new THREE.Texture(),
      interactiveUnlocked: false,
      registry
    });
    const ws1DualMirror = populatedDual.nodeGroups.get('ws_mirror_1')!.group.getObjectByName('visual_mirror_group')!;
    assert.deepEqual(ws1DualMirror.scale.toArray(), [-1, 1, -1]);

    registry.disposeAll();
  });

  await runTest('admin: template validation rejects unsafe slugs, bad modes, XSS SVGs, and spoofed raster headers', () => {
    assert.equal(validateTemplateSlug('01-network').ok, true);
    assert.equal(validateTemplateSlug('custom_campus_v2').ok, true);
    assert.equal(validateTemplateSlug('../secret').ok, false);
    assert.equal(validateTemplateSlug('catalog').ok, false);
    assert.equal(validateTemplateSlug('a/b').ok, false);

    const manifestOk = validateManifestInput(
      {
        id: 'tpl-campus',
        name: 'Campus Backbone',
        category: 'Enterprise',
        mode: 'topology',
        preview: '../../evil.svg'
      },
      '99-campus'
    );
    assert.equal(manifestOk.ok, true);
    if (manifestOk.ok) {
      assert.equal(manifestOk.manifest.preview, 'preview.svg');
      assert.equal(manifestOk.manifest.projectFile, 'project.json');
    }

    assert.equal(
      validateManifestInput({ name: 'Bad Mode', mode: 'invalid-mode' }, 'bad').ok,
      false
    );

    const safeSvg = validatePreviewPayload({
      filename: 'preview.svg',
      content: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100"/></svg>'
    });
    assert.equal(safeSvg.ok, true);

    const xssSvg = validatePreviewPayload({
      filename: 'preview.svg',
      content: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    });
    assert.equal(xssSvg.ok, false);

    const spoofedPng = validatePreviewPayload({
      filename: 'preview.png',
      content: Buffer.from('NOT_A_PNG_FILE_AT_ALL').toString('base64'),
      isBase64: true
    });
    assert.equal(spoofedPng.ok, false);

    const validPngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const validPng = validatePreviewPayload({
      filename: 'preview.png',
      content: validPngBytes.toString('base64'),
      isBase64: true
    });
    assert.equal(validPng.ok, true);
  });

  await runTest('admin: signed session tokens verify, expire, invalidate on env change, and emit secure cookies', async () => {
    const env = {
      ADMIN_USERNAME: 'netadmin',
      ADMIN_PASSWORD: 'super-secret-password-123',
      ADMIN_SESSION_SECRET: '0123456789abcdef0123456789abcdef',
      VERCEL: '1'
    };
    const t0 = 1_700_000_000_000;
    const token = createSignedSessionToken('netadmin', env, t0);
    assert.ok(token, 'Expected signed token');

    const verified = verifySignedSessionToken(token!, env, t0 + 60_000);
    assert.deepEqual(verified, { username: 'netadmin' });

    // Tampered signature rejected
    const tampered = `${token!.slice(0, -4)}xxxx`;
    assert.equal(verifySignedSessionToken(tampered, env, t0 + 60_000), null);

    // Expired token rejected (TTL is 4h)
    assert.equal(verifySignedSessionToken(token!, env, t0 + 5 * 60 * 60 * 1000), null);

    // Changed ADMIN_USERNAME invalidates existing token immediately
    assert.equal(
      verifySignedSessionToken(token!, { ...env, ADMIN_USERNAME: 'otheradmin' }, t0 + 60_000),
      null
    );

    const setCookie = buildSessionSetCookieHeader(token!, { 'x-forwarded-proto': 'https' }, env);
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.includes('SameSite=None'));
    assert.ok(setCookie.includes('Secure'));
    assert.ok(setCookie.includes('Partitioned'));

    const sameOriginSetCookie = buildSessionSetCookieHeader(
      token!,
      { 'x-forwarded-proto': 'https', 'sec-fetch-site': 'same-origin' },
      env
    );
    assert.ok(sameOriginSetCookie.includes('HttpOnly'));
    assert.ok(sameOriginSetCookie.includes('SameSite=Lax'));
    assert.ok(sameOriginSetCookie.includes('Secure'));
    assert.equal(sameOriginSetCookie.includes('SameSite=None'), false);
    assert.equal(sameOriginSetCookie.includes('Partitioned'), false);

    const clearCookie = buildClearSessionCookieHeader({ 'x-forwarded-proto': 'https' }, env);
    assert.ok(clearCookie.includes('Max-Age=0'));
    assert.ok(clearCookie.includes('Partitioned'));

    const sameOriginClearCookie = buildClearSessionCookieHeader(
      { 'x-forwarded-proto': 'https', 'sec-fetch-site': 'same-origin' },
      env
    );
    assert.ok(sameOriginClearCookie.includes('Max-Age=0'));
    assert.ok(sameOriginClearCookie.includes('SameSite=Lax'));
    assert.equal(sameOriginClearCookie.includes('Partitioned'), false);

    // Reject weak (<32 chars) or missing ADMIN_SESSION_SECRET on Vercel/production (no password-derived fallback)
    const weakEnv = { ...env, ADMIN_SESSION_SECRET: 'only-16-chars-key' };
    assert.equal(hasValidAdminSessionSecret(weakEnv), false);
    assert.equal(createSignedSessionToken('netadmin', weakEnv, t0), null);
    assert.ok(getMissingAdminEnvVars(weakEnv).some(v => v.includes('ADMIN_SESSION_SECRET')));

    const missingSecretProdEnv = {
      ADMIN_USERNAME: 'netadmin',
      ADMIN_PASSWORD: 'super-secret-password-123',
      VERCEL: '1'
    };
    assert.equal(hasValidAdminSessionSecret(missingSecretProdEnv), false);
    assert.equal(createSignedSessionToken('netadmin', missingSecretProdEnv, t0), null);
    assert.ok(getMissingAdminEnvVars(missingSecretProdEnv).includes('ADMIN_SESSION_SECRET'));

    const ghEnv = {
      ...env,
      GITHUB_TOKEN: 'ghp_testtoken1234567890',
      GITHUB_OWNER: 'hachihi-org',
      GITHUB_REPO: 'private-templates',
      GITHUB_BRANCH: 'main'
    };
    const unauthStatus = await handleAdminAuthStatus({ method: 'GET', headers: {}, env: ghEnv });
    assert.equal(unauthStatus.body.authenticated, false);
    assert.equal(unauthStatus.body.githubRepo, undefined);
    assert.equal(unauthStatus.body.githubBranch, undefined);

    resetAdminSecurityInMemoryState();
    const liveToken = createSignedSessionToken('netadmin', ghEnv);
    assert.ok(liveToken);
    const liveCookieHeader = `hachihi_admin_session=${encodeURIComponent(liveToken!)}`;
    const authStatus = await handleAdminAuthStatus({
      method: 'GET',
      headers: { cookie: liveCookieHeader },
      env: ghEnv
    });
    assert.equal(authStatus.body.authenticated, true);
    assert.equal(authStatus.body.githubRepo, 'hachihi-org/private-templates');
    assert.equal(authStatus.body.githubBranch, 'main');

    // State-changing calls without origin or X-Requested-With: HachihiAdmin must return 403
    const missingOriginRes = await handleAdminRebuildCatalog({
      method: 'POST',
      headers: { cookie: liveCookieHeader, host: 'app.hachihi.vn' },
      env: ghEnv
    });
    assert.equal(missingOriginRes.statusCode, 403);

    // Logout revokes token jti immediately so cookie replay fails auth status & templates listing
    const logoutRes = await handleAdminLogout({
      method: 'POST',
      headers: {
        cookie: liveCookieHeader,
        host: 'app.hachihi.vn',
        origin: 'https://app.hachihi.vn',
        'x-requested-with': 'HachihiAdmin'
      },
      env: ghEnv
    });
    assert.equal(logoutRes.statusCode, 200);

    const afterLogoutStatus = await handleAdminAuthStatus({
      method: 'GET',
      headers: { cookie: liveCookieHeader },
      env: ghEnv
    });
    assert.equal(afterLogoutStatus.body.authenticated, false);

    const replayTemplates = await handleAdminListTemplates({
      method: 'GET',
      headers: { cookie: liveCookieHeader },
      env: ghEnv
    });
    assert.equal(replayTemplates.statusCode, 401);
  });

  await runTest('vercel: pre-bundled /api/*.js ESM handlers load cleanly in Node ESM and respond without ERR_MODULE_NOT_FOUND', async () => {
    const createMockRes = () => {
      const state: { statusCode: number; headers: Record<string, string | string[]>; body: unknown } = {
        statusCode: 0,
        headers: {},
        body: null
      };
      return {
        state,
        status(code: number) {
          state.statusCode = code;
          return this;
        },
        setHeader(name: string, value: string | string[]) {
          state.headers[name] = value;
        },
        json(payload: unknown) {
          state.body = payload;
        }
      };
    };

    const loadApi = async (relPath: string) => {
      const absUrl = pathToFileURL(path.resolve(process.cwd(), relPath)).href;
      const mod = (await import(absUrl)) as { default: (req: unknown, res: unknown) => Promise<void> | void };
      assert.equal(typeof mod.default, 'function', `Expected default export function in ${relPath}`);
      return mod.default;
    };

    const healthHandler = await loadApi('api/health.js');
    const healthRes = createMockRes();
    await healthHandler({}, healthRes);
    assert.equal(healthRes.state.statusCode, 200);
    assert.equal((healthRes.state.body as { ok?: boolean }).ok, true);

    const trackHandler = await loadApi('api/track.js');
    const trackRes = createMockRes();
    await trackHandler({ method: 'POST', headers: {}, body: {} }, trackRes);
    assert.equal(trackRes.state.statusCode, 200);
    assert.equal((trackRes.state.body as { ok?: boolean }).ok, true);

    const chatHandler = await loadApi('api/gemini/chat.js');
    const chatRes = createMockRes();
    await chatHandler({ method: 'GET', headers: {} }, chatRes);
    assert.equal(chatRes.state.statusCode, 405);

    const authHandler = await loadApi('api/admin/auth.js');
    const authRes = createMockRes();
    await authHandler({ method: 'GET', headers: {} }, authRes);
    assert.equal(authRes.state.statusCode, 200);
    assert.equal(typeof (authRes.state.body as { configured?: unknown }).configured, 'boolean');

    const templatesHandler = await loadApi('api/admin/templates.js');
    const templatesRes = createMockRes();
    await templatesHandler({ method: 'GET', headers: {} }, templatesRes);
    assert.ok([200, 401, 503].includes(templatesRes.state.statusCode));
  });

  await runTest('cloudflare worker: pre-bundled worker.js handles /api/* routes, cookies, size guards, and ASSETS passthrough', async () => {
    resetAdminSecurityInMemoryState();
    const workerUrl = pathToFileURL(path.resolve(process.cwd(), 'worker.js')).href;
    const mod = (await import(workerUrl)) as {
      default: { fetch: (req: Request, env?: Record<string, unknown>) => Promise<Response> };
    };
    assert.equal(typeof mod.default?.fetch, 'function', 'Expected worker.default.fetch function in worker.js');

    const baseEnv = {
      CF_WORKERS: '1',
      ADMIN_USERNAME: 'cfadmin',
      ADMIN_PASSWORD: 'cf-super-strong-password',
      ADMIN_SESSION_SECRET: '0123456789abcdef0123456789abcdef',
      GITHUB_TOKEN: 'ghp_testtoken1234567890',
      GITHUB_OWNER: 'hachihi-org',
      GITHUB_REPO: 'network-templates'
    };

    // 1. /api/health
    const healthResp = await mod.default.fetch(new Request('https://app.hachihi.vn/api/health'), baseEnv);
    assert.equal(healthResp.status, 200);
    assert.equal(healthResp.headers.get('x-content-type-options'), 'nosniff');
    const healthJson = (await healthResp.json()) as { ok?: boolean; aiConfigured?: boolean };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.aiConfigured, false);

    // 2. /api/track oversized payload safely returns 200 ok:true
    const hugeTrack = 'x'.repeat(10_000);
    const trackResp = await mod.default.fetch(
      new Request('https://app.hachihi.vn/api/track', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'visit', visitId: hugeTrack, sessionId: 's1' })
      }),
      baseEnv
    );
    assert.equal(trackResp.status, 200);
    assert.deepEqual(await trackResp.json(), { ok: true });

    // 3. /api/gemini/chat method guard & auth guard
    const chatGet = await mod.default.fetch(new Request('https://app.hachihi.vn/api/gemini/chat'), baseEnv);
    assert.equal(chatGet.status, 405);
    const chatUnauth = await mod.default.fetch(
      new Request('https://app.hachihi.vn/api/gemini/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://app.hachihi.vn' },
        body: JSON.stringify({ message: 'hello' })
      }),
      baseEnv
    );
    assert.equal(chatUnauth.status, 401);

    // 4. /api/admin/auth status enforces readonly FS + github mode on Workers
    const statusMissingSecret = await mod.default.fetch(
      new Request('https://app.hachihi.vn/api/admin/auth'),
      { ...baseEnv, ADMIN_SESSION_SECRET: '' }
    );
    const missingBody = (await statusMissingSecret.json()) as {
      configured?: boolean;
      writableLocalFs?: boolean;
      missingVars?: string[];
    };
    assert.equal(missingBody.configured, false);
    assert.equal(missingBody.writableLocalFs, false);
    assert.ok(missingBody.missingVars?.includes('ADMIN_SESSION_SECRET'));

    // 5. Login issues secure cookie & authenticates subsequent status check
    const loginResp = await mod.default.fetch(
      new Request('https://app.hachihi.vn/api/admin/auth', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.hachihi.vn',
          'cf-connecting-ip': '203.0.113.10'
        },
        body: JSON.stringify({ username: baseEnv.ADMIN_USERNAME, password: baseEnv.ADMIN_PASSWORD })
      }),
      baseEnv
    );
    assert.equal(loginResp.status, 200);
    const setCookie = loginResp.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('hachihi_admin_session='));
    assert.ok(setCookie.includes('Secure'));
    assert.ok(setCookie.includes('SameSite=None'));
    assert.ok(setCookie.includes('Partitioned'));

    const cookiePair = setCookie.split(';')[0];
    const authedStatus = await mod.default.fetch(
      new Request('https://app.hachihi.vn/api/admin/auth', {
        headers: { cookie: cookiePair }
      }),
      baseEnv
    );
    const authedJson = (await authedStatus.json()) as { authenticated?: boolean; storageMode?: string };
    assert.equal(authedJson.authenticated, true);
    assert.equal(authedJson.storageMode, 'github');

    // 6. Non-API route delegates to ASSETS binding
    let assetCalledUrl = '';
    const assetResp = await mod.default.fetch(new Request('https://app.hachihi.vn/admin'), {
      ...baseEnv,
      ASSETS: {
        fetch: async (req: Request) => {
          assetCalledUrl = req.url;
          return new Response('SPA INDEX', { status: 200 });
        }
      }
    });
    assert.equal(assetResp.status, 200);
    assert.equal(assetCalledUrl, 'https://app.hachihi.vn/admin');
    assert.equal(await assetResp.text(), 'SPA INDEX');
  });

  await runTest('cloudflare pages & proxy env: probes non-enumerable bindings, uses SameSite=Lax on same-origin login, and falls back to ASSETS for readonly templates', async () => {
    resetAdminSecurityInMemoryState();
    const workerUrl = pathToFileURL(path.resolve(process.cwd(), 'worker.js')).href;
    const mod = (await import(workerUrl)) as {
      default: { fetch: (req: Request, env?: Record<string, unknown>) => Promise<Response> };
    };
    const { onRequest } = await import('../../../functions/api/[[path]]');

    const mockAssetFiles = new Map<string, { body: string; contentType: string }>([
      [
        '/templates/catalog.json',
        {
          contentType: 'application/json',
          body: JSON.stringify({
            templates: [
              {
                slug: '01-network',
                id: 'tpl-01',
                name: 'Enterprise Network',
                category: 'Enterprise',
                mode: 'topology',
                description: 'Core topology template',
                tags: ['core'],
                preview: 'preview.svg',
                projectFile: 'project.json'
              }
            ]
          })
        }
      ],
      [
        '/templates/01-network/template.json',
        {
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'tpl-01',
            name: 'Enterprise Network',
            category: 'Enterprise',
            mode: 'topology',
            preview: 'preview.svg',
            projectFile: 'project.json'
          })
        }
      ],
      [
        '/templates/01-network/project.json',
        {
          contentType: 'application/json',
          body: JSON.stringify({ ...createEnterpriseTopologyProject(), name: 'Enterprise Network CF' })
        }
      ],
      [
        '/templates/01-network/preview.svg',
        {
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40"/></svg>'
        }
      ]
    ]);

    const secretBacking: Record<string, unknown> = {
      ADMIN_USERNAME: 'cfadmin',
      ADMIN_PASSWORD: 'cf-super-strong-password',
      ADMIN_SESSION_SECRET: '0123456789abcdef0123456789abcdef',
      ASSETS: {
        fetch: async (input: Request | string) => {
          const reqUrl = typeof input === 'string' ? input : input.url;
          const pathname = new URL(reqUrl).pathname;
          const hit = mockAssetFiles.get(pathname);
          if (!hit) return new Response('Not Found', { status: 404 });
          return new Response(hit.body, { status: 200, headers: { 'content-type': hit.contentType } });
        }
      }
    };

    // Simulate Cloudflare Workerd Proxy where Object.keys/entries returns []
    const proxyEnv = new Proxy(
      {},
      {
        get(_target, prop) {
          return typeof prop === 'string' ? secretBacking[prop] : undefined;
        },
        ownKeys() {
          return [];
        },
        getOwnPropertyDescriptor() {
          return undefined;
        }
      }
    );

    const statusViaPages = await onRequest({
      request: new Request('https://demo.pages.dev/api/admin/auth'),
      env: proxyEnv as Record<string, unknown>,
      waitUntil: () => {}
    });
    assert.equal(statusViaPages.status, 200);
    assert.equal(statusViaPages.headers.get('cache-control'), 'no-store');
    const statusJson = (await statusViaPages.json()) as { configured?: boolean; authenticated?: boolean };
    assert.equal(statusJson.configured, true);
    assert.equal(statusJson.authenticated, false);

    const sameOriginLogin = await mod.default.fetch(
      new Request('https://demo.pages.dev/api/admin/auth', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://demo.pages.dev',
          'sec-fetch-site': 'same-origin',
          'cf-connecting-ip': '203.0.113.55'
        },
        body: JSON.stringify({
          username: 'cfadmin',
          password: 'cf-super-strong-password'
        })
      }),
      proxyEnv as Record<string, unknown>
    );
    assert.equal(sameOriginLogin.status, 200);
    const setCookieHeader = sameOriginLogin.headers.get('set-cookie') || '';
    assert.ok(setCookieHeader.includes('SameSite=Lax'));
    assert.ok(setCookieHeader.includes('Secure'));
    assert.equal(setCookieHeader.includes('Partitioned'), false);

    const cookiePair = setCookieHeader.split(';')[0];
    const templatesListRes = await mod.default.fetch(
      new Request('https://demo.pages.dev/api/admin/templates', {
        headers: { cookie: cookiePair }
      }),
      proxyEnv as Record<string, unknown>
    );
    assert.equal(templatesListRes.status, 200);
    const listJson = (await templatesListRes.json()) as {
      catalog?: { templates?: Array<{ slug: string }> };
      storageMode?: string;
    };
    assert.equal(listJson.storageMode, 'readonly_unconfigured');
    assert.deepEqual(listJson.catalog?.templates?.map(t => t.slug), ['01-network']);

    const templateDetailRes = await mod.default.fetch(
      new Request('https://demo.pages.dev/api/admin/templates?slug=01-network', {
        headers: { cookie: cookiePair }
      }),
      proxyEnv as Record<string, unknown>
    );
    assert.equal(templateDetailRes.status, 200);
    const detailJson = (await templateDetailRes.json()) as {
      entry?: { slug: string };
      projectJson?: { name?: string };
      previewContent?: string;
    };
    assert.equal(detailJson.entry?.slug, '01-network');
    assert.equal(detailJson.projectJson?.name, 'Enterprise Network CF');
    assert.ok(detailJson.previewContent?.includes('<svg'));
  });

  await runTest('admin routing: normalizes /admin variants, resolves safe return URLs, and preserves AdminSectionError metadata', () => {
    assert.equal(isAdminLocationActive({ pathname: '/admin', hash: '' }), true);
    assert.equal(isAdminLocationActive({ pathname: '/admin/', hash: '' }), true);
    assert.equal(isAdminLocationActive({ pathname: '/admin/login', hash: '' }), true);
    assert.equal(isAdminLocationActive({ pathname: '/', hash: '#/admin' }), true);
    assert.equal(isAdminLocationActive({ pathname: '/', hash: '#/admin/' }), true);
    assert.equal(isAdminLocationActive({ pathname: '/admin-guide', hash: '' }), false);
    assert.equal(isAdminLocationActive({ pathname: '/', hash: '' }), false);

    assert.equal(resolveAdminReturnUrl({ pathname: '/admin', search: '', hash: '' }), '/');
    assert.equal(resolveAdminReturnUrl({ pathname: '/admin/', search: '?mode=readonly', hash: '' }), '/?mode=readonly');
    assert.equal(resolveAdminReturnUrl({ pathname: '/workspace', search: '?v=1', hash: '#/admin' }), '/workspace?v=1');

    const authErr = new AdminSectionError('auth_failed', 'Auth endpoint 500');
    assert.equal(isAdminSectionError(authErr), true);
    assert.equal(toAdminSectionError('module_load', authErr, 'fallback'), authErr);

    const wrapped = toAdminSectionError('module_load', new Error('ChunkLoadError'), 'fallback');
    assert.equal(isAdminSectionError(wrapped), true);
    assert.equal(wrapped.reason, 'module_load');
    assert.equal(wrapped.message, 'ChunkLoadError');
  });

  await runTest('admin security: extractSafeZipEntries enforces pre-unzip & streaming anti-ZIP-bomb limits', () => {
    const validZip = zipSync({
      '99-demo/template.json': strToU8('{"id":"demo","name":"Demo","category":"LAN","mode":"topology"}'),
      '99-demo/project.json': strToU8('{}'),
      '99-demo/preview.svg': strToU8('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    });
    const extracted = extractSafeZipEntries(validZip);
    assert.equal(extracted.size, 3);
    assert.ok(extracted.has('99-demo/template.json'));

    // Reject path traversal
    const traversalZip = zipSync({
      '../evil/project.json': strToU8('{}')
    });
    assert.throws(() => extractSafeZipEntries(traversalZip), /Đường dẫn không an toàn/i);

    // Reject blocked executable/script extension
    const scriptZip = zipSync({
      '99-demo/install.js': strToU8('console.log(1)')
    });
    assert.throws(() => extractSafeZipEntries(scriptZip), /không được phép/i);

    // Reject > 40 entries
    const tooManyEntries: Record<string, Uint8Array> = {};
    for (let i = 0; i < 42; i++) {
      tooManyEntries[`99-demo/f${i}.json`] = strToU8('{}');
    }
    assert.throws(() => extractSafeZipEntries(zipSync(tooManyEntries)), /quá nhiều tệp/i);

    // Reject high compression ratio / zero-filled bomb (even small compressed payload expanding > 100x over 2MB or 8MB single)
    const sparseBomb = new Uint8Array(9 * 1024 * 1024);
    const compressedBomb = zipSync({ '99-demo/huge.json': sparseBomb }, { level: 9 });
    assert.throws(() => inspectZipCentralDirectoryBeforeUnzip(compressedBomb), /giới hạn 8MB|ZIP bomb/i);

    // Layer 2: Forge uncompressed size in Central Directory & Local Header of a 3MB zero buffer to 100 bytes
    const mediumPayload = new Uint8Array(3 * 1024 * 1024);
    const forgedZip = new Uint8Array(zipSync({ '99-demo/forged.json': mediumPayload }, { level: 9 }));
    const dv = new DataView(forgedZip.buffer, forgedZip.byteOffset, forgedZip.byteLength);
    // Patch Local File Header uncompressed size (offset 22) and Central Directory entry uncompressed size
    dv.setUint32(22, 100, true);
    for (let i = 0; i <= forgedZip.byteLength - 46; i++) {
      if (dv.getUint32(i, true) === 0x02014b50) {
        dv.setUint32(i + 24, 100, true);
      }
    }
    assert.throws(() => extractSafeZipEntries(forgedZip), /ZIP bomb|giải nén/i);
  });

  await runTest('admin history & rollback: records revisions on upsert, lists history, inspects detail, and restores previous version', async () => {
    resetAdminSecurityInMemoryState();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hachihi-admin-rev-'));
    try {
      const env = {
        ADMIN_USERNAME: 'netadmin',
        ADMIN_PASSWORD: 'super-secret-password-123',
        ADMIN_SESSION_SECRET: '0123456789abcdef0123456789abcdef'
      };
      const token = createSignedSessionToken('netadmin', env)!;
      const headers = {
        cookie: `hachihi_admin_session=${encodeURIComponent(token)}`,
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
        'x-requested-with': 'HachihiAdmin'
      };

      const baseProject = createEnterpriseTopologyProject();
      const v1Project: ProjectState = { ...baseProject, name: 'Template V1' };
      const v2Project: ProjectState = {
        ...baseProject,
        name: 'Template V2 Updated',
        nodes: baseProject.nodes.slice(0, Math.max(1, baseProject.nodes.length - 1)),
        cables: []
      };

      const upsertV1 = await handleAdminUpsertTemplate({
        method: 'PUT',
        headers,
        env,
        templatesDir: tmpDir,
        body: {
          slug: '90-rev-demo',
          manifest: {
            id: 'rev-demo-90',
            name: 'Mẫu thử nghiệm V1',
            category: 'Mạng LAN',
            mode: 'topology',
            version: '1.0.0',
            description: 'Bản đầu tiên'
          },
          projectJson: v1Project,
          preview: {
            filename: 'preview.svg',
            content: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"><rect width="100" height="60" fill="#155eef"/></svg>'
          },
          commitMessage: 'Khởi tạo bản 1.0.0'
        }
      });
      assert.equal(upsertV1.statusCode, 200);
      assert.ok((upsertV1.body as { revisionId?: string }).revisionId);

      const upsertV2 = await handleAdminUpsertTemplate({
        method: 'PUT',
        headers,
        env,
        templatesDir: tmpDir,
        body: {
          slug: '90-rev-demo',
          manifest: {
            id: 'rev-demo-90',
            name: 'Mẫu thử nghiệm V2',
            category: 'Mạng LAN',
            mode: 'topology',
            version: '2.0.0',
            description: 'Bản nâng cấp V2'
          },
          projectJson: v2Project,
          preview: {
            filename: 'preview.svg',
            content: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"><rect width="100" height="60" fill="#16a34a"/></svg>'
          },
          commitMessage: 'Nâng cấp lên 2.0.0'
        }
      });
      assert.equal(upsertV2.statusCode, 200);

      const historyRes = await handleAdminTemplateHistory(
        { method: 'GET', headers, env, templatesDir: tmpDir },
        '90-rev-demo'
      );
      assert.equal(historyRes.statusCode, 200);
      const historyBody = historyRes.body as { revisions: Array<{ revisionId: string; version?: string }> };
      assert.ok(historyBody.revisions.length >= 2, 'Expected at least 2 revisions');
      const v1Rev = historyBody.revisions.find(r => r.version === '1.0.0');
      assert.ok(v1Rev, 'Expected v1.0.0 revision in history');

      // Path traversal revisionId must be rejected
      const badRevRes = await handleAdminTemplateRevisionDetail(
        { method: 'GET', headers, env, templatesDir: tmpDir },
        '90-rev-demo',
        '../secret'
      );
      assert.equal(badRevRes.statusCode, 400);

      const v1DetailRes = await handleAdminTemplateRevisionDetail(
        { method: 'GET', headers, env, templatesDir: tmpDir },
        '90-rev-demo',
        v1Rev!.revisionId
      );
      assert.equal(v1DetailRes.statusCode, 200);
      assert.equal(
        (v1DetailRes.body as { detail: { manifest: { version: string; name: string } } }).detail.manifest.version,
        '1.0.0'
      );

      // Restore back to V1
      const restoreRes = await handleAdminRestoreTemplate({
        method: 'POST',
        headers,
        env,
        templatesDir: tmpDir,
        body: {
          slug: '90-rev-demo',
          revisionId: v1Rev!.revisionId
        }
      });
      assert.equal(restoreRes.statusCode, 200);

      const currentAfterRestore = await handleAdminGetTemplate(
        { method: 'GET', headers, env, templatesDir: tmpDir },
        '90-rev-demo'
      );
      assert.equal(currentAfterRestore.statusCode, 200);
      const restoredBody = currentAfterRestore.body as {
        manifest: { version: string; name: string };
        entry: { version: string };
      };
      assert.equal(restoredBody.manifest.version, '1.0.0');
      assert.equal(restoredBody.manifest.name, 'Mẫu thử nghiệm V1');
      assert.equal(restoredBody.entry.version, '1.0.0');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
}

runStandaloneSuite(import.meta.url, runMirrorAndAdminTests);

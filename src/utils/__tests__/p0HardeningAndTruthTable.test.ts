import assert from 'node:assert/strict';
import { createEmptyCADDocument } from '../../cad/core/CADDocument';
import { cadDatabase } from '../../cad/storage/CADDatabase';
import { cadRepository } from '../../cad/storage/CADRepository';
import { createEnterpriseTopologyProject } from '../../data/templates';
import {
  ADMIN_SESSION_COOKIE_NAME,
  createSignedSessionToken,
  resetAdminSecurityInMemoryState
} from '../../server/admin/adminSecurity';
import { handleAdminLogin } from '../../server/admin/templateAdminService';
import {
  checkChatRateAndQuota,
  isOriginAllowed,
  resetChatRateLimiter
} from '../../server/chatSecurity';
import { handleChatRequest } from '../../server/chatService';
import type { CableEdge, DeviceAsset, ProjectState, ServerRack } from '../../types/infrastructure';
import { computeProjectBomStats } from '../bomAggregator';
import {
  acquireProjectWriteLock,
  detectCrossTabWriteConflict
} from '../crossTabSync';
import { runEngineeringAudit, type AuditDomainCheck } from '../engineeringValidator';
import { isSafeSvgContent, sanitizeSafeImageUrl } from '../security';
import { runStandaloneSuite, type TestFn } from './testHarness';

function buildMinimalCleanProject(): ProjectState {
  const base = createEnterpriseTopologyProject();
  return {
    ...base,
    racks: [],
    assets: {},
    nodes: [],
    cables: [],
    vlans: [],
    subnets: [],
    patchLinks: []
  };
}

function makeAsset(
  id: string,
  name: string,
  category: DeviceAsset['category'],
  partial: Partial<DeviceAsset> = {}
): DeviceAsset {
  return {
    id,
    name,
    category,
    vendor: 'HachihiTest',
    model: 'Model-T',
    assetTag: `TAG-${id}`,
    serialNumber: `SN-${id}`,
    ipAddress: '',
    subnetMask: '255.255.255.0',
    gateway: '',
    macAddress: '',
    vlan: '',
    status: 'online',
    powerWatts: 15,
    ports: [],
    ...partial
  };
}

function addDeviceNode(
  proj: ProjectState,
  nodeId: string,
  asset: DeviceAsset,
  x = 100,
  y = 100
): void {
  proj.assets[asset.id] = asset;
  proj.nodes.push({
    id: nodeId,
    diagramMode: 'topology',
    floorId: proj.activeFloorId,
    type: 'device',
    assetId: asset.id,
    label: asset.name,
    x,
    y,
    width: 120,
    height: 64,
    rotation: 0,
    style: {
      backgroundColor: '#155eef',
      borderColor: '#1e293b',
      borderWidth: 2,
      borderStyle: 'solid',
      opacity: 1
    }
  });
}

function makeCable(
  id: string,
  sourceNodeId: string,
  targetNodeId: string,
  partial: Partial<CableEdge> = {}
): CableEdge {
  return {
    id,
    cableCode: `CAB-${id}`,
    diagramMode: 'topology',
    sourceNodeId,
    sourcePortId: 'Auto',
    targetNodeId,
    targetPortId: 'Auto',
    cableType: 'CAT6_UTP',
    bandwidth: '1G',
    color: '#155eef',
    routingType: 'orthogonal',
    lineStyle: 'solid',
    strokeWidth: 2,
    lengthMeters: 10,
    status: 'active',
    ...partial
  };
}

export async function runP0HardeningAndTruthTableTests(runTest: TestFn): Promise<void> {
  // P0-1: CAD Database persistence status detection & explicit RAM-only warnings
  await runTest('P0-1 CADDatabase & CADRepository: detects memory_only mode, exposes warnings & enforces requirePersistentStorage', async () => {
    const doc = createEmptyCADDocument('MatBang_P01');
    const res = await cadRepository.saveDocumentWithStatus(doc);

    assert.equal(res.generation >= 1, true);
    assert.equal(res.persistenceMode, 'memory_only');
    assert.ok(res.warning && res.warning.includes('RAM'));
    assert.equal(cadDatabase.getPersistenceStatus().mode, 'memory_only');
    assert.equal(cadDatabase.isPersistent(), false);

    await assert.rejects(
      () => cadRepository.saveDocumentWithStatus(doc, { requirePersistentStorage: true }),
      /IndexedDB/i
    );

    // Storage capacity estimator rejects insufficient quota cleanly
    const cap = await cadDatabase.estimateCapacityForBytes(50_000, {
      estimate: async () => ({ quota: 1_000_000, usage: 990_000 })
    });
    assert.equal(cap.ok, false);
    assert.ok(cap.availableBytes !== null && cap.availableBytes < 50_000);
  });

  // P0-2: Cross-Tab Write Locking & Conflict Detection
  await runTest('P0-2 crossTabSync: prevents stale tab clobber, permits same-tab or forceOverwrite, and serializes writes', async () => {
    const existing = {
      savedRevision: 5,
      lastWriterTabId: 'tab_A',
      lastSavedAt: '2026-11-23T08:00:00.000Z'
    };

    // Stale tab B at revision 4 -> conflict!
    const conflictCheck = detectCrossTabWriteConflict(existing, {
      writerTabId: 'tab_B',
      expectedRevision: 4
    });
    assert.equal(conflictCheck.conflict, true);
    assert.equal(conflictCheck.remoteRevision, 5);
    assert.equal(conflictCheck.remoteWriterTabId, 'tab_A');

    // Same tab A updating -> no conflict
    const sameTab = detectCrossTabWriteConflict(existing, {
      writerTabId: 'tab_A',
      expectedRevision: 4
    });
    assert.equal(sameTab.conflict, false);

    // Explicit forceOverwrite from tab B -> allowed
    const forced = detectCrossTabWriteConflict(existing, {
      writerTabId: 'tab_B',
      expectedRevision: 4,
      forceOverwrite: true
    });
    assert.equal(forced.conflict, false);

    // acquireProjectWriteLock strictly serializes overlapping writes on the same projectId
    const events: string[] = [];
    await Promise.all([
      acquireProjectWriteLock('proj_lock_1', async () => {
        events.push('t1_start');
        await new Promise(r => setTimeout(r, 20));
        events.push('t1_end');
      }),
      acquireProjectWriteLock('proj_lock_1', async () => {
        events.push('t2_start');
        await new Promise(r => setTimeout(r, 5));
        events.push('t2_end');
      })
    ]);
    assert.deepEqual(events, ['t1_start', 't1_end', 't2_start', 't2_end']);
  });

  // P0-3: Entity-Decoding & DOM/Allowlist SVG XSS Sanitizer
  await runTest('P0-3 security: blocks entity-encoded javascript URI, SMIL animate/set, foreignObject, and unsafe CSS while preserving valid SVG', () => {
    const dangerousPayloads = [
      '<svg><script>alert(1)</script></svg>',
      '<svg><a xlink:href="&#x6a;avascript:alert(1)"><text x="0" y="10">x</text></a></svg>',
      '<svg><a href="jav&#x09;ascript:alert(1)"><rect width="10" height="10"/></a></svg>',
      '<svg><animate attributeName="href" values="javascript:alert(1)" onbegin="alert(1)"/></svg>',
      '<svg><set attributeName="onmouseover" to="alert(1)"/></svg>',
      '<svg><foreignObject width="10" height="10"><body onload="alert(1)"></body></foreignObject></svg>',
      '<svg><style>@import url(https://evil.example/a.css);</style><rect width="10" height="10"/></svg>',
      '<svg><rect style="background:url(https://evil.example/track.png)" width="10" height="10"/></svg>',
      '<svg><use href="https://evil.example/sprite.svg#x"/></svg>',
      '<svg><image href="data:image/svg+xml;base64,PHN2Zy8+"/></svg>',
      '<svg><rect onclick="alert(1)" width="10" height="10"/></svg>'
    ];
    for (const payload of dangerousPayloads) {
      assert.equal(isSafeSvgContent(payload), false, `Expected dangerous SVG to be rejected: ${payload}`);
    }

    const validSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#155eef"/></linearGradient><g id="ico"><circle cx="16" cy="16" r="8" fill="url(#g1)"/></g></defs><style>.label{fill:#0f172a}</style><use href="#ico"/><text x="8" y="48" class="label">SW-01</text></svg>';
    assert.equal(isSafeSvgContent(validSvg), true);

    const b64Valid = Buffer.from(validSvg, 'utf8').toString('base64');
    assert.ok(sanitizeSafeImageUrl(`data:image/svg+xml;base64,${b64Valid}`));

    const b64Obfuscated = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#x6a;avascript:alert(1)"><rect width="10" height="10"/></a></svg>',
      'utf8'
    ).toString('base64');
    assert.equal(sanitizeSafeImageUrl(`data:image/svg+xml;base64,${b64Obfuscated}`), undefined);
  });

  // P0-4: API Security Hardening (Admin Login Rate Limit + Chat Sec-Fetch-Site + Quota + Rate Limit)
  await runTest('P0-4 apiSecurity: enforces admin login brute-force lockout (429 + Retry-After) & chat rate/quota limits', async () => {
    resetAdminSecurityInMemoryState();
    resetChatRateLimiter();

    const env = {
      ADMIN_USERNAME: 'admin-p04',
      ADMIN_PASSWORD: 'correct-password-xyz',
      ADMIN_SESSION_SECRET: '0123456789abcdef0123456789abcdef',
      GEMINI_API_KEY: 'AIzaTestFakeValidLengthKey123456',
      GEMINI_RATE_LIMIT_PER_MIN: '3',
      GEMINI_DAILY_QUOTA_PER_USER: '5',
      ADMIN_LOGIN_MAX_ATTEMPTS: '5',
      VERCEL: '1'
    };

    try {
      const headers = {
        host: 'app.hachihi.vn',
        origin: 'https://app.hachihi.vn',
        'x-vercel-forwarded-for': '203.0.113.42'
      };

      // 1) Admin brute-force protection: attempts 1..4 -> 401, attempt 5 -> 429 lockout, attempt 6 -> 429 blocked
      for (let i = 1; i <= 4; i++) {
        const res = await handleAdminLogin({
          method: 'POST',
          headers,
          body: { username: 'admin-p04', password: `wrong-${i}` },
          env
        });
        assert.equal(res.statusCode, 401);
      }
      const lockHit = await handleAdminLogin({
        method: 'POST',
        headers,
        body: { username: 'admin-p04', password: 'wrong-5' },
        env
      });
      assert.equal(lockHit.statusCode, 429);
      assert.ok(Number(lockHit.headers?.['Retry-After']) >= 1);

      const blockedEvenWithRightPass = await handleAdminLogin({
        method: 'POST',
        headers,
        body: { username: 'admin-p04', password: 'correct-password-xyz' },
        env
      });
      assert.equal(blockedEvenWithRightPass.statusCode, 429);

      // 2) Sec-Fetch-Site cross-site without Origin must be rejected
      assert.equal(
        isOriginAllowed({ host: 'app.hachihi.vn', 'sec-fetch-site': 'cross-site' }, env),
        false
      );
      assert.equal(
        isOriginAllowed({ host: 'app.hachihi.vn', 'sec-fetch-site': 'same-origin' }, env),
        true
      );

      // 3) Chat per-minute rate limit & daily quota
      const token = createSignedSessionToken('admin-p04', env)!;
      assert.ok(token);
      const authedHeaders = {
        ...headers,
        cookie: `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`
      };

      for (let i = 1; i <= 3; i++) {
        const res = await handleChatRequest({
          method: 'POST',
          headers: authedHeaders,
          body: { message: '', history: [], persona: 'architect', modelMode: 'fast' },
          env
        });
        // Passes rate limit and hits payload validation (400 empty message) without hitting real Gemini network
        assert.equal(res.statusCode, 400);
      }

      const rateLimited = await handleChatRequest({
        method: 'POST',
        headers: authedHeaders,
        body: { message: 'hello', history: [], persona: 'architect', modelMode: 'fast' },
        env
      });
      assert.equal(rateLimited.statusCode, 429);
      assert.ok(Number(rateLimited.headers?.['Retry-After']) >= 1);

      // Daily quota test after advancing past minute window
      resetChatRateLimiter();
      const baseNow = Date.parse('2026-11-23T10:00:00.000Z');
      for (let i = 0; i < 5; i++) {
        const ok = checkChatRateAndQuota('user:1.2.3.4', env, baseNow + i * 70_000);
        assert.equal(ok.allowed, true);
      }
      const dailyBlocked = checkChatRateAndQuota('user:1.2.3.4', env, baseNow + 6 * 70_000);
      assert.equal(dailyBlocked.allowed, false);
      if (!dailyBlocked.allowed) {
        assert.equal(dailyBlocked.reason, 'daily_quota');
      }
    } finally {
      resetAdminSecurityInMemoryState();
      resetChatRateLimiter();
    }
  });

  // P0-5: Engineering Truth Table (8 cases) + 3-State Verification Checks + BOM Parity
  await runTest('P0-5 engineeringValidator: separates passed/error/insufficient_data checks and verifies all 8 Truth Table scenarios', () => {
    // A. Empty minimal project -> verifiable domains with 0 input MUST be 'insufficient_data', never 'passed'
    const emptyProj = buildMinimalCleanProject();
    const emptyAudit = runEngineeringAudit(emptyProj);
    assert.ok(emptyAudit.checks && emptyAudit.checks.length >= 9);
    for (const domainKey of ['ip_plan', 'rack', 'poe', 'ups', 'cable_distance', 'optical_budget', 'l2_loop'] as const) {
      const domainCheck: AuditDomainCheck | undefined = emptyAudit.checks.find(
        (c: AuditDomainCheck) => c.domain === domainKey
      );
      assert.equal(domainCheck?.status, 'insufficient_data', `Empty project check ${domainKey} must be insufficient_data`);
    }

    // B. Case 1 — PoE overload (370W budget vs 400W cameras) + BOM parity
    const poeProj = buildMinimalCleanProject();
    const swPoe = makeAsset('sw_poe', 'SW-POE-24', 'switch', {
      poeBudgetWatts: 370,
      ports: [
        ...Array.from({ length: 12 }, (_, i) => ({
          id: `p_${i + 1}`,
          name: `Gi1/0/${i + 1}`,
          type: 'RJ45_1G' as const,
          speed: '1G',
          poe: true,
          status: 'up' as const
        }))
      ]
    });
    addDeviceNode(poeProj, 'nd_sw_poe', swPoe, 100, 100);
    for (let i = 1; i <= 10; i++) {
      const cam = makeAsset(`cam_${i}`, `CAM-${i}`, 'camera', {
        ipAddress: `10.10.10.${10 + i}`,
        powerWatts: 40,
        poeWatts: 40,
        ports: [{ id: `cam_p_${i}`, name: 'Eth0', type: 'RJ45_1G', speed: '1G', poe: true, status: 'up' }]
      });
      addDeviceNode(poeProj, `nd_cam_${i}`, cam, 100 + i * 40, 240);
      poeProj.cables.push(
        makeCable(`c_cam_${i}`, 'nd_sw_poe', `nd_cam_${i}`, {
          sourcePortId: `p_${i}`,
          targetPortId: `cam_p_${i}`,
          lengthMeters: 25
        })
      );
    }
    const poeAudit = runEngineeringAudit(poeProj);
    assert.ok(poeAudit.issues.some(i => i.id === 'poe_budget_overload' && i.severity === 'error'));
    assert.ok(poeAudit.issues.some(i => i.id === 'poe_switch_overload_sw_poe' && i.severity === 'error'));
    assert.equal(poeAudit.checks?.find(c => c.domain === 'poe')?.status, 'error');
    const bomStats = computeProjectBomStats(poeProj);
    assert.equal(bomStats.kpis.deviceCount, 11);
    assert.equal(bomStats.kpis.cableCount, 10);

    // C. Case 2 & Case 3 — Duplicate IP + Port conflict + Exceeded device port capacity
    const ipPortProj = buildMinimalCleanProject();
    const sw2Port = makeAsset('sw2', 'SW-2PORT', 'switch', {
      ipAddress: '10.20.0.10',
      ports: [
        { id: 'sp1', name: 'Gi0/1', type: 'RJ45_1G', speed: '1G', poe: false, status: 'up' },
        { id: 'sp2', name: 'Gi0/2', type: 'RJ45_1G', speed: '1G', poe: false, status: 'up' }
      ]
    });
    const pc1 = makeAsset('pc1', 'PC-1', 'workstation', {
      ipAddress: '10.20.0.10',
      ports: [{ id: 'p1', name: 'Eth0', type: 'RJ45_1G', speed: '1G', poe: false, status: 'up' }]
    });
    const pc2 = makeAsset('pc2', 'PC-2', 'workstation', {
      ipAddress: '10.20.0.11',
      ports: [{ id: 'p2', name: 'Eth0', type: 'RJ45_1G', speed: '1G', poe: false, status: 'up' }]
    });
    const pc3 = makeAsset('pc3', 'PC-3', 'workstation', {
      ipAddress: '10.20.0.12',
      ports: [{ id: 'p3', name: 'Eth0', type: 'RJ45_1G', speed: '1G', poe: false, status: 'up' }]
    });
    addDeviceNode(ipPortProj, 'n_sw2', sw2Port, 100, 100);
    addDeviceNode(ipPortProj, 'n_pc1', pc1, 200, 100);
    addDeviceNode(ipPortProj, 'n_pc2', pc2, 200, 200);
    addDeviceNode(ipPortProj, 'n_pc3', pc3, 200, 300);
    ipPortProj.cables.push(
      makeCable('cab_1', 'n_sw2', 'n_pc1', { sourcePortId: 'sp1', targetPortId: 'p1', lengthMeters: 20 }),
      makeCable('cab_2', 'n_sw2', 'n_pc2', { sourcePortId: 'sp1', targetPortId: 'p2', lengthMeters: 20 }),
      makeCable('cab_3', 'n_sw2', 'n_pc3', { sourcePortId: 'sp2', targetPortId: 'p3', lengthMeters: 120 })
    );
    const ipPortAudit = runEngineeringAudit(ipPortProj);
    assert.ok(ipPortAudit.issues.some(i => i.id === 'dup_ip_10.20.0.10'));
    assert.ok(ipPortAudit.issues.some(i => i.id === 'dup_port_n_sw2::sp1'));
    assert.ok(ipPortAudit.issues.some(i => i.id === 'port_capacity_exceeded_n_sw2'));
    // Case 4 — Cable distance > 100m TIA-568 limit
    assert.ok(ipPortAudit.issues.some(i => i.id === 'copper_distance_cab_3' && i.severity === 'error'));
    assert.equal(ipPortAudit.checks?.find(c => c.domain === 'ip_plan')?.status, 'error');
    assert.equal(ipPortAudit.checks?.find(c => c.domain === 'ports')?.status, 'error');
    assert.equal(ipPortAudit.checks?.find(c => c.domain === 'cable_distance')?.status, 'error');

    // D. Case 5 & Case 6 — Rack U overflow & UPS underpowered (VA * PF vs W)
    const rackUpsProj = buildMinimalCleanProject();
    const rack1: ServerRack = {
      id: 'rk_1',
      name: 'RACK-01',
      floorId: rackUpsProj.activeFloorId,
      totalUnits: 12,
      maxLoadKg: 200,
      widthMm: 600,
      depthMm: 800,
      x: 100,
      y: 100,
      slots: { 12: 'srv_over' }
    };
    rackUpsProj.racks.push(rack1);
    const srvOver = makeAsset('srv_over', 'SRV-OVER-12U', 'server', {
      rackId: 'rk_1',
      rackUnitStart: 12,
      rackUnitHeight: 2,
      powerWatts: 600
    });
    const upsSmall = makeAsset('ups_small', 'UPS-800VA', 'ups', {
      powerWatts: 0,
      upsSpecs: {
        ratedVa: 800,
        powerFactor: 0.65, // 520W active < 600W load
        batteryAh: 9,
        batteryVoltageV: 12,
        batteryCount: 2
      }
    });
    addDeviceNode(rackUpsProj, 'n_srv_over', srvOver, 100, 100);
    addDeviceNode(rackUpsProj, 'n_ups_small', upsSmall, 260, 100);
    const rackUpsAudit = runEngineeringAudit(rackUpsProj);
    assert.ok(rackUpsAudit.issues.some(i => i.id === 'rack_overflow_rk_1' && i.severity === 'error'));
    assert.ok(rackUpsAudit.issues.some(i => i.id.startsWith('ups_overload_') && i.severity === 'error'));
    assert.equal(rackUpsAudit.checks?.find(c => c.domain === 'rack')?.status, 'error');
    assert.equal(rackUpsAudit.checks?.find(c => c.domain === 'ups')?.status, 'error');

    // E. Case 7 & Case 8 — L2 loop vs protected redundancy & Optical link budget exceeded
    const l2OptProj = buildMinimalCleanProject();
    const swA = makeAsset('swa', 'SW-CORE-A', 'core_switch', {
      ports: [
        { id: 'sfp1', name: 'SFP1', type: 'SFP_PLUS_10G', speed: '10G', poe: false, status: 'up' },
        { id: 'sfp2', name: 'SFP2', type: 'SFP_PLUS_10G', speed: '10G', poe: false, status: 'up' }
      ]
    });
    const swB = makeAsset('swb', 'SW-CORE-B', 'core_switch', {
      ports: [
        { id: 'sfp1', name: 'SFP1', type: 'SFP_PLUS_10G', speed: '10G', poe: false, status: 'up' },
        { id: 'sfp2', name: 'SFP2', type: 'SFP_PLUS_10G', speed: '10G', poe: false, status: 'up' }
      ]
    });
    addDeviceNode(l2OptProj, 'n_swa', swA, 100, 100);
    addDeviceNode(l2OptProj, 'n_swb', swB, 340, 100);
    l2OptProj.cables.push(
      makeCable('opt_1', 'n_swa', 'n_swb', {
        sourcePortId: 'sfp1',
        targetPortId: 'sfp1',
        cableType: 'FIBER_MM_OM4',
        bandwidth: '10G',
        lengthMeters: 2500,
        fiberConnectors: 6,
        fiberSplices: 4,
        transceiverBudgetDb: 7
      }),
      makeCable('opt_2', 'n_swa', 'n_swb', {
        sourcePortId: 'sfp2',
        targetPortId: 'sfp2',
        cableType: 'FIBER_MM_OM4',
        bandwidth: '10G',
        lengthMeters: 50
      })
    );
    const l2LoopFail = runEngineeringAudit(l2OptProj);
    assert.ok(l2LoopFail.issues.some(i => i.id.startsWith('optical_budget_exceeded_opt_1')));
    assert.ok(l2LoopFail.issues.some(i => i.id.startsWith('l2_loop_parallel_links_')));
    assert.equal(l2LoopFail.checks?.find(c => c.domain === 'optical_budget')?.status, 'error');
    assert.equal(l2LoopFail.checks?.find(c => c.domain === 'l2_loop')?.status, 'error');

    // Enabling RSTP on both switches protects parallel links cleanly
    l2OptProj.assets['swa'].l2Config = { stpMode: 'rstp' };
    l2OptProj.assets['swb'].l2Config = { stpMode: 'rstp' };
    const l2LoopProtected = runEngineeringAudit(l2OptProj);
    assert.equal(l2LoopProtected.checks?.find(c => c.domain === 'l2_loop')?.status, 'passed');
  });
}

runStandaloneSuite(import.meta.url, runP0HardeningAndTruthTableTests);

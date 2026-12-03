import * as THREE from 'three';
import { DeviceAsset, DiagramNode } from '../../../../types/infrastructure';
import {
  resolveCameraFov,
  resolveWifiCoverage
} from '../../../../utils/coverageUtils';
import {
  addContactShadow,
  addLockedVisualEffect,
  addSelectionRing,
  tagSelectableSubtree
} from './sharedPrimitives';

export function createTerminalUiTexture(kind: 'workstation' | 'attendance'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (kind === 'workstation') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 192, 128);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 0, 192, 22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(12, 34, 72, 40);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(94, 34, 86, 80);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(104, 46, 62, 10);
      ctx.fillRect(104, 66, 48, 10);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(12, 84, 72, 30);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 192, 128);
      ctx.fillStyle = '#059669';
      ctx.fillRect(0, 0, 192, 24);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      for (const r of [14, 24, 34]) {
        ctx.beginPath();
        ctx.arc(54, 74, r, 0.2, Math.PI * 1.8);
        ctx.stroke();
      }
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(108, 36, 32, 26);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(148, 36, 32, 26);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(108, 72, 32, 26);
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(148, 72, 32, 26);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface WorldDeviceResourcePool {
  darkSlateMat: THREE.MeshStandardMaterial;
  brushedSteelMat: THREE.MeshStandardMaterial;
  ledGreenMat: THREE.MeshStandardMaterial;
  chassisMats: Map<string, THREE.MeshStandardMaterial>;
  namedMats: Map<string, THREE.Material>;
  geometries: Map<string, THREE.BufferGeometry>;
  terminalUiTextures: Partial<Record<'workstation' | 'attendance', THREE.CanvasTexture | null>>;
}

export function createWorldDeviceResourcePool(): WorldDeviceResourcePool {
  return {
    darkSlateMat: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.62
    }),
    brushedSteelMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.82
    }),
    ledGreenMat: new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.95,
      roughness: 0.25
    }),
    chassisMats: new Map(),
    namedMats: new Map(),
    geometries: new Map(),
    terminalUiTextures: {}
  };
}

function getPooledBoxGeometry(
  pool: WorldDeviceResourcePool | undefined,
  w: number,
  h: number,
  d: number
): THREE.BoxGeometry {
  if (!pool) return new THREE.BoxGeometry(w, h, d);
  const key = `box:${w.toFixed(4)}:${h.toFixed(4)}:${d.toFixed(4)}`;
  let geo = pool.geometries.get(key) as THREE.BoxGeometry | undefined;
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    pool.geometries.set(key, geo);
  }
  return geo;
}

function getPooledCylinderGeometry(
  pool: WorldDeviceResourcePool | undefined,
  rt: number,
  rb: number,
  h: number,
  seg: number
): THREE.CylinderGeometry {
  if (!pool) return new THREE.CylinderGeometry(rt, rb, h, seg);
  const key = `cyl:${rt.toFixed(4)}:${rb.toFixed(4)}:${h.toFixed(4)}:${seg}`;
  let geo = pool.geometries.get(key) as THREE.CylinderGeometry | undefined;
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, seg);
    pool.geometries.set(key, geo);
  }
  return geo;
}

function getPooledPlaneGeometry(
  pool: WorldDeviceResourcePool | undefined,
  w: number,
  h: number
): THREE.PlaneGeometry {
  if (!pool) return new THREE.PlaneGeometry(w, h);
  const key = `plane:${w.toFixed(4)}:${h.toFixed(4)}`;
  let geo = pool.geometries.get(key) as THREE.PlaneGeometry | undefined;
  if (!geo) {
    geo = new THREE.PlaneGeometry(w, h);
    pool.geometries.set(key, geo);
  }
  return geo;
}

function getPooledTorusGeometry(
  pool: WorldDeviceResourcePool | undefined,
  radius: number,
  tube: number,
  radialSegments: number,
  tubularSegments: number
): THREE.TorusGeometry {
  if (!pool) return new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments);
  const key = `torus:${radius.toFixed(4)}:${tube.toFixed(4)}:${radialSegments}:${tubularSegments}`;
  let geo = pool.geometries.get(key) as THREE.TorusGeometry | undefined;
  if (!geo) {
    geo = new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments);
    pool.geometries.set(key, geo);
  }
  return geo;
}

function getNamedMaterial<T extends THREE.Material>(
  pool: WorldDeviceResourcePool | undefined,
  key: string,
  factory: () => T
): T {
  if (!pool) return factory();
  let mat = pool.namedMats.get(key) as T | undefined;
  if (!mat) {
    mat = factory();
    pool.namedMats.set(key, mat);
  }
  return mat;
}

export interface InstancedMeshMetaEntry {
  selectType: 'node';
  selectId: string;
  nodeId: string;
  label: string;
}

export interface InstancedGroupBinding {
  instancedMesh: THREE.InstancedMesh;
  instanceId: number;
  localMatrix: THREE.Matrix4;
}

interface DevicePartDescriptor {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  position: [number, number, number];
  rotation?: [number, number, number];
}

interface DeviceBlueprintResult {
  prototypeKey: string;
  parts: DevicePartDescriptor[];
  shadowW: number;
  shadowD: number;
  shadowOnRootGroup: boolean;
  lockDims: { w: number; h: number; d: number };
  mirrorX: number;
  mirrorZ: number;
  batchable: boolean;
}

const _tmpMatrix = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpVec = new THREE.Vector3();
const _tmpScale = new THREE.Vector3(1, 1, 1);

function composePartLocalMatrix(
  part: DevicePartDescriptor,
  mirrorX: number,
  mirrorZ: number
): THREE.Matrix4 {
  const mirrorMat = new THREE.Matrix4().makeScale(mirrorX, 1, mirrorZ);
  _tmpVec.set(part.position[0], part.position[1], part.position[2]);
  if (part.rotation) {
    _tmpEuler.set(part.rotation[0], part.rotation[1], part.rotation[2]);
    _tmpQuat.setFromEuler(_tmpEuler);
  } else {
    _tmpQuat.identity();
  }
  const partMat = new THREE.Matrix4().compose(_tmpVec, _tmpQuat, _tmpScale);
  return mirrorMat.multiply(partMat);
}

function resolveDeviceBlueprint(
  node: DiagramNode,
  asset: DeviceAsset | undefined,
  pool?: WorldDeviceResourcePool
): DeviceBlueprintResult {
  const category = String(asset?.category || node.type);
  const labelLower = String(asset?.name || node.label || '').toLowerCase();
  const isAttendance =
    category === 'iot' || /chấm công|attendance|speedface/.test(labelLower);
  const isRiser =
    category === 'riser' || category === 'telecom_tower' || node.type === 'riser';

  const accentHex = node.style?.backgroundColor || '#1d4ed8';
  let chassisMat = pool?.chassisMats.get(accentHex);
  if (!chassisMat) {
    chassisMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      roughness: 0.38,
      metalness: 0.52
    });
    pool?.chassisMats.set(accentHex, chassisMat);
  }

  const darkSlateMat =
    pool?.darkSlateMat ||
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.62 });
  const brushedSteelMat =
    pool?.brushedSteelMat ||
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.82 });
  const ledGreenMat =
    pool?.ledGreenMat ||
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.95,
      roughness: 0.25
    });

  const parts: DevicePartDescriptor[] = [];
  let kindKey = 'generic';
  let shadowW = 1.05;
  let shadowD = 0.8;
  let shadowOnRootGroup = false;
  let lockDims = { w: 1.08, h: 0.64, d: 0.84 };

  if (category === 'workstation') {
    kindKey = 'workstation';
    shadowW = 1.35;
    shadowD = 1.15;
    lockDims = { w: 1.32, h: 1.15, d: 1.05 };

    const deskMat = getNamedMaterial(pool, 'deskMat', () =>
      new THREE.MeshStandardMaterial({ color: 0xe2d5c1, roughness: 0.62, metalness: 0.08 })
    );
    const chairMat = getNamedMaterial(pool, 'chairMat', () =>
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.15 })
    );
    let monScreenTex: THREE.CanvasTexture | null;
    if (pool && 'workstation' in pool.terminalUiTextures) {
      monScreenTex = pool.terminalUiTextures.workstation ?? null;
    } else {
      monScreenTex = createTerminalUiTexture('workstation');
      if (pool) pool.terminalUiTextures.workstation = monScreenTex;
    }
    const monScreenMat = getNamedMaterial(pool, 'wsScreenMat', () =>
      new THREE.MeshStandardMaterial({
        color: monScreenTex ? 0xffffff : 0x0ea5e9,
        ...(monScreenTex ? { map: monScreenTex, emissiveMap: monScreenTex } : {}),
        emissive: new THREE.Color(monScreenTex ? 0xffffff : 0x0284c7),
        emissiveIntensity: 0.42,
        roughness: 0.22
      })
    );

    parts.push({ geometry: getPooledBoxGeometry(pool, 1.26, 0.055, 0.72), material: deskMat, position: [0, 0.62, 0] });
    const legGeo = getPooledBoxGeometry(pool, 0.045, 0.6, 0.045);
    for (const [lx, lz] of [[-0.56, -0.28], [0.56, -0.28], [-0.56, 0.28], [0.56, 0.28]]) {
      parts.push({ geometry: legGeo, material: brushedSteelMat, position: [lx, 0.3, lz] });
    }
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.12, 0.18, 0.08), material: darkSlateMat, position: [-0.08, 0.73, -0.14] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.68, 0.4, 0.04), material: darkSlateMat, position: [-0.08, 0.94, -0.14] });
    parts.push({ geometry: getPooledPlaneGeometry(pool, 0.62, 0.34), material: monScreenMat, position: [-0.08, 0.94, -0.118] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.22, 0.44, 0.44), material: darkSlateMat, position: [0.44, 0.86, -0.05] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.05, 0.025, 0.02), material: ledGreenMat, position: [0.44, 0.98, 0.175] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.42, 0.06, 0.42), material: chairMat, position: [-0.08, 0.42, 0.42] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.4, 0.42, 0.06), material: chairMat, position: [-0.08, 0.65, 0.61] });
    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.035, 0.035, 0.38, 10), material: brushedSteelMat, position: [-0.08, 0.22, 0.42] });
  } else if (isAttendance) {
    kindKey = `attendance:${accentHex}`;
    shadowW = 0.58;
    shadowD = 0.52;
    lockDims = { w: 0.56, h: 1.4, d: 0.4 };

    let uiTex: THREE.CanvasTexture | null;
    if (pool && 'attendance' in pool.terminalUiTextures) {
      uiTex = pool.terminalUiTextures.attendance ?? null;
    } else {
      uiTex = createTerminalUiTexture('attendance');
      if (pool) pool.terminalUiTextures.attendance = uiTex;
    }
    const uiMat = getNamedMaterial(pool, 'attScreenMat', () =>
      new THREE.MeshStandardMaterial({
        color: uiTex ? 0xffffff : 0x10b981,
        ...(uiTex ? { map: uiTex, emissiveMap: uiTex } : {}),
        emissive: new THREE.Color(uiTex ? 0xffffff : 0x059669),
        emissiveIntensity: 0.55,
        roughness: 0.2
      })
    );

    parts.push({ geometry: getPooledBoxGeometry(pool, 0.22, 1.05, 0.14), material: brushedSteelMat, position: [0, 0.525, -0.04] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.44, 0.05, 0.36), material: darkSlateMat, position: [0, 0.025, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.48, 0.38, 0.12), material: darkSlateMat, position: [0, 1.15, 0.02] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.51, 0.41, 0.04), material: chassisMat, position: [0, 1.15, -0.02] });
    parts.push({ geometry: getPooledPlaneGeometry(pool, 0.42, 0.31), material: uiMat, position: [0, 1.15, 0.082] });
  } else if (isRiser) {
    kindKey = 'riser';
    shadowW = 0.66;
    shadowD = 0.62;
    lockDims = { w: 0.6, h: 1.3, d: 0.55 };

    const blueTrunkMat = getNamedMaterial(pool, 'blueTrunkMat', () =>
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.34, metalness: 0.45 })
    );
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.54, 0.08, 0.5), material: darkSlateMat, position: [0, 0.04, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.44, 0.88, 0.4), material: blueTrunkMat, position: [0, 0.48, 0] });
    const pipeGeo = getPooledCylinderGeometry(pool, 0.05, 0.05, 1.25, 12);
    for (const px of [-0.11, 0.11]) {
      parts.push({ geometry: pipeGeo, material: brushedSteelMat, position: [px, 0.66, 0] });
    }
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.12, 0.04, 0.03), material: ledGreenMat, position: [0, 0.72, 0.21] });
  } else if (category === 'switch' || category === 'core_switch' || category === 'patch_panel' || category === 'odf') {
    const isCore = category === 'core_switch';
    kindKey = `${isCore ? 'core_switch' : 'switch'}:${accentHex}`;
    const w = 1.28;
    const h = isCore ? 0.38 : 0.24;
    const d = 0.72;
    shadowW = w;
    shadowD = d;
    lockDims = { w: 1.32, h: isCore ? 0.44 : 0.3, d: 0.78 };

    parts.push({ geometry: getPooledBoxGeometry(pool, w, h, d), material: darkSlateMat, position: [0, h / 2 + 0.04, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w + 0.02, h * 0.78, 0.06), material: chassisMat, position: [0, h / 2 + 0.04, d / 2 + 0.02] });
    const earGeo = getPooledBoxGeometry(pool, 0.08, h * 0.9, 0.04);
    for (const ex of [-w / 2 - 0.04, w / 2 + 0.04]) {
      parts.push({ geometry: earGeo, material: brushedSteelMat, position: [ex, h / 2 + 0.04, d / 2 - 0.02] });
    }
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.74, h * 0.42, 0.04), material: brushedSteelMat, position: [-0.06, h / 2 + 0.04, d / 2 + 0.045] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.14, 0.03, 0.03), material: ledGreenMat, position: [w * 0.36, h / 2 + 0.04, d / 2 + 0.05] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.68, 0.02, d * 0.48), material: brushedSteelMat, position: [0, h + 0.045, -0.04] });
  } else if (category === 'router' || category === 'gateway' || category === 'firewall') {
    kindKey = `router:${accentHex}`;
    const w = 0.98;
    const h = 0.28;
    const d = 0.76;
    shadowW = w;
    shadowD = d;
    lockDims = { w: 1.0, h: 0.48, d: 0.78 };

    parts.push({ geometry: getPooledBoxGeometry(pool, w, 0.05, d), material: darkSlateMat, position: [0, 0.025, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.94, h, d * 0.92), material: chassisMat, position: [0, h / 2 + 0.05, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.72, 0.04, d * 0.65), material: darkSlateMat, position: [0, h + 0.06, 0] });
    const mastGeo = getPooledCylinderGeometry(pool, 0.025, 0.03, 0.56, 10);
    for (const ax of [-w * 0.36, w * 0.36]) {
      parts.push({ geometry: mastGeo, material: darkSlateMat, position: [ax, h + 0.26, -d * 0.34] });
    }
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.75, h * 0.45, 0.04), material: brushedSteelMat, position: [0, h / 2 + 0.05, d * 0.46] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.18, 0.03, 0.03), material: ledGreenMat, position: [w * 0.25, h * 0.75, d * 0.47] });
  } else if (category === 'ups' || category === 'pdu' || category === 'electrical_panel') {
    kindKey = `ups:${accentHex}`;
    const w = 0.78;
    const h = 0.88;
    const d = 0.92;
    shadowW = w;
    shadowD = d;
    lockDims = { w: 0.84, h: 0.96, d: 0.96 };

    const lcdMat = getNamedMaterial(pool, 'upsLcdMat', () =>
      new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.75, roughness: 0.2 })
    );
    const pwrLedMat = getNamedMaterial(pool, 'upsPwrLedMat', () =>
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.3 })
    );

    parts.push({ geometry: getPooledBoxGeometry(pool, w + 0.06, 0.07, d + 0.06), material: darkSlateMat, position: [0, 0.035, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w, h, d), material: darkSlateMat, position: [0, h / 2 + 0.07, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.94, h * 0.36, 0.06), material: brushedSteelMat, position: [0, h * 0.78, d / 2 + 0.02] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.28, 0.16, 0.03), material: lcdMat, position: [-0.14, h * 0.8, d / 2 + 0.05] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.1, 0.04, 0.03), material: pwrLedMat, position: [0.18, h * 0.8, d / 2 + 0.05] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.5, 0.05, 0.18), material: chassisMat, position: [0, h + 0.09, 0] });
  } else if (category === 'ap') {
    kindKey = 'ap';
    shadowW = 0.88;
    shadowD = 0.88;
    lockDims = { w: 0.9, h: 0.26, d: 0.9 };

    const whiteDomeMat = getNamedMaterial(pool, 'apWhiteDomeMat', () =>
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.12 })
    );
    const haloMat = getNamedMaterial(pool, 'apHaloMat', () =>
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.2 })
    );

    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.36, 0.38, 0.06, 24), material: darkSlateMat, position: [0, 0.03, 0] });
    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.26, 0.44, 0.14, 28), material: whiteDomeMat, position: [0, 0.12, 0] });
    parts.push({ geometry: getPooledTorusGeometry(pool, 0.16, 0.022, 10, 28), material: haloMat, position: [0, 0.195, 0], rotation: [Math.PI / 2, 0, 0] });
  } else if (category === 'camera' || category === 'nvr') {
    kindKey = 'camera';
    shadowW = 0.56;
    shadowD = 0.56;
    lockDims = { w: 0.6, h: 0.72, d: 0.6 };

    const camMat = getNamedMaterial(pool, 'camMat', () =>
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.25 })
    );

    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.16, 0.2, 0.08, 16), material: darkSlateMat, position: [0, 0.04, 0] });
    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.05, 0.05, 0.45, 12), material: brushedSteelMat, position: [0, 0.28, 0] });
    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.14, 0.14, 0.42, 18), material: camMat, position: [0.06, 0.52, 0], rotation: [0, 0, -(Math.PI / 2 + 0.16)] });
    parts.push({ geometry: getPooledCylinderGeometry(pool, 0.1, 0.1, 0.06, 16), material: darkSlateMat, position: [0.26, 0.49, 0], rotation: [0, 0, -(Math.PI / 2 + 0.16)] });
  } else {
    kindKey = `server:${accentHex}`;
    const w = 1.05;
    const h = 0.55;
    const d = 0.8;
    shadowW = w;
    shadowD = d;
    shadowOnRootGroup = true;
    lockDims = { w: 1.08, h: 0.64, d: 0.84 };

    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.94, 0.06, d * 0.94), material: darkSlateMat, position: [0, 0.03, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w, h, d), material: chassisMat, position: [0, h / 2 + 0.06, 0] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.88, h * 0.72, 0.05), material: darkSlateMat, position: [0, h / 2 + 0.06, d / 2 + 0.015] });
    parts.push({ geometry: getPooledBoxGeometry(pool, w * 0.62, h * 0.28, 0.03), material: brushedSteelMat, position: [-0.08, h / 2 + 0.06, d / 2 + 0.035] });
    parts.push({ geometry: getPooledBoxGeometry(pool, 0.1, 0.04, 0.03), material: ledGreenMat, position: [w * 0.34, h * 0.65, d / 2 + 0.035] });
  }

  const isDirectionalCamOrWifi =
    Boolean(resolveCameraFov(node, asset)) ||
    Boolean(resolveWifiCoverage(node, asset)?.isDirectional);
  const mirrorX = !isDirectionalCamOrWifi && node.flipX ? -1 : 1;
  const mirrorZ = !isDirectionalCamOrWifi && node.flipY ? -1 : 1;

  return {
    prototypeKey: `${kindKey}:${mirrorX}:${mirrorZ}`,
    parts,
    shadowW,
    shadowD,
    shadowOnRootGroup,
    lockDims,
    mirrorX,
    mirrorZ,
    batchable: mirrorX * mirrorZ > 0
  };
}

function attachPartsAsMeshes(
  rootGroup: THREE.Group,
  blueprint: DeviceBlueprintResult,
  isSelected: boolean,
  isLocked: boolean,
  castShadow: boolean,
  shadowTex: THREE.Texture,
  lockBadgeTex?: THREE.Texture,
  node?: DiagramNode,
  asset?: DeviceAsset
) {
  const group = new THREE.Group();
  group.name = 'visual_mirror_group';
  rootGroup.add(group);

  for (const part of blueprint.parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.position.set(part.position[0], part.position[1], part.position[2]);
    if (part.rotation) {
      mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
    }
    group.add(mesh);
  }

  if (blueprint.shadowOnRootGroup) {
    addContactShadow(rootGroup, blueprint.shadowW, blueprint.shadowD, shadowTex);
  } else {
    addContactShadow(group, blueprint.shadowW, blueprint.shadowD, shadowTex);
  }

  if (blueprint.mirrorX !== 1 || blueprint.mirrorZ !== 1) {
    group.scale.set(blueprint.mirrorX, 1, blueprint.mirrorZ);
    if (blueprint.mirrorX * blueprint.mirrorZ < 0) {
      group.traverse(child => {
        if (child instanceof THREE.Mesh && child.material) {
          if (Array.isArray(child.material)) {
            child.material = child.material.map(m => {
              const cloned = m.clone();
              cloned.side = THREE.DoubleSide;
              return cloned;
            });
          } else {
            const cloned = child.material.clone();
            cloned.side = THREE.DoubleSide;
            child.material = cloned;
          }
        }
      });
    }
  }

  if (isLocked) {
    addLockedVisualEffect(
      rootGroup,
      0.85,
      blueprint.lockDims.w,
      blueprint.lockDims.h,
      blueprint.lockDims.d,
      lockBadgeTex
    );
  }
  if (isSelected) {
    addSelectionRing(rootGroup, 0.85, isLocked);
  }

  if (node) {
    tagSelectableSubtree(rootGroup, 'node', node.id, node.id, asset?.name || node.label, castShadow);
  }
}

export interface InstancedCandidate {
  rootGroup: THREE.Group;
  node: DiagramNode;
  asset: DeviceAsset | undefined;
  blueprint: DeviceBlueprintResult;
  isSelected: boolean;
  isLocked: boolean;
}

export class InstancedDeviceBatcher {
  private readonly candidates: InstancedCandidate[] = [];

  prepareDeviceGroup(
    node: DiagramNode,
    asset: DeviceAsset | undefined,
    isSelected: boolean,
    isLocked: boolean,
    castShadow: boolean,
    shadowTex: THREE.Texture,
    lockBadgeTex?: THREE.Texture,
    pool?: WorldDeviceResourcePool
  ): THREE.Group {
    const blueprint = resolveDeviceBlueprint(node, asset, pool);
    const rootGroup = new THREE.Group();

    if (!isSelected && !isLocked && blueprint.batchable) {
      this.candidates.push({
        rootGroup,
        node,
        asset,
        blueprint,
        isSelected,
        isLocked
      });
      return rootGroup;
    }

    attachPartsAsMeshes(
      rootGroup,
      blueprint,
      isSelected,
      isLocked,
      castShadow,
      shadowTex,
      lockBadgeTex,
      node,
      asset
    );
    return rootGroup;
  }

  flush(
    worldRoot: THREE.Group,
    castShadow: boolean,
    shadowTex: THREE.Texture,
    lockBadgeTex?: THREE.Texture,
    minBatchSize = 3
  ): number {
    const buckets = new Map<string, InstancedCandidate[]>();
    for (const c of this.candidates) {
      const list = buckets.get(c.blueprint.prototypeKey) || [];
      list.push(c);
      buckets.set(c.blueprint.prototypeKey, list);
    }

    let instancedMeshCount = 0;

    for (const [, items] of buckets.entries()) {
      if (items.length < minBatchSize) {
        for (const item of items) {
          attachPartsAsMeshes(
            item.rootGroup,
            item.blueprint,
            item.isSelected,
            item.isLocked,
            castShadow,
            shadowTex,
            lockBadgeTex,
            item.node,
            item.asset
          );
        }
        continue;
      }

      const template = items[0].blueprint;
      const instanceMeta: InstancedMeshMetaEntry[] = items.map(item => ({
        selectType: 'node',
        selectId: item.node.id,
        nodeId: item.node.id,
        label: item.asset?.name || item.node.label
      }));

      // Keep lightweight pooled contact shadow & selectable userData on each node group
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        addContactShadow(item.rootGroup, item.blueprint.shadowW, item.blueprint.shadowD, shadowTex);
        tagSelectableSubtree(
          item.rootGroup,
          'node',
          item.node.id,
          item.node.id,
          item.asset?.name || item.node.label,
          castShadow
        );
        item.rootGroup.updateMatrix();
      }

      // Emit one InstancedMesh per structural part of this prototype
      for (const part of template.parts) {
        const instMesh = new THREE.InstancedMesh(part.geometry, part.material, items.length);
        instMesh.name = 'instanced_device_part';
        instMesh.castShadow = castShadow;
        instMesh.receiveShadow = castShadow;
        instMesh.userData = {
          instanceMeta
        };

        const localMatrix = composePartLocalMatrix(part, template.mirrorX, template.mirrorZ);

        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          _tmpMatrix.multiplyMatrices(item.rootGroup.matrix, localMatrix);
          instMesh.setMatrixAt(idx, _tmpMatrix);
          const bindings =
            (item.rootGroup.userData.instancedBindings as InstancedGroupBinding[] | undefined) || [];
          bindings.push({
            instancedMesh: instMesh,
            instanceId: idx,
            localMatrix: localMatrix.clone()
          });
          item.rootGroup.userData.instancedBindings = bindings;
        }

        instMesh.instanceMatrix.needsUpdate = true;
        instMesh.computeBoundingSphere();
        worldRoot.add(instMesh);
        instancedMeshCount += 1;
      }
    }

    this.candidates.length = 0;
    return instancedMeshCount;
  }
}

export function syncInstancedDeviceGroupTransform(group: THREE.Group): void {
  const bindings = group.userData?.instancedBindings as InstancedGroupBinding[] | undefined;
  if (!bindings || bindings.length === 0) return;
  group.updateMatrix();
  for (const binding of bindings) {
    _tmpMatrix.multiplyMatrices(group.matrix, binding.localMatrix);
    binding.instancedMesh.setMatrixAt(binding.instanceId, _tmpMatrix);
    binding.instancedMesh.instanceMatrix.needsUpdate = true;
    binding.instancedMesh.computeBoundingSphere();
  }
}

/**
 * Builds composite 3–10 part procedural 3D models for every network/electrical node category.
 */
export function buildDeviceGroup(
  node: DiagramNode,
  asset: DeviceAsset | undefined,
  isSelected: boolean,
  isLocked: boolean,
  castShadow: boolean,
  shadowTex: THREE.Texture,
  lockBadgeTex?: THREE.Texture,
  pool?: WorldDeviceResourcePool
): THREE.Group {
  const blueprint = resolveDeviceBlueprint(node, asset, pool);
  const rootGroup = new THREE.Group();
  attachPartsAsMeshes(
    rootGroup,
    blueprint,
    isSelected,
    isLocked,
    castShadow,
    shadowTex,
    lockBadgeTex,
    node,
    asset
  );
  return rootGroup;
}

import * as THREE from 'three';
import {
  CableEdge,
  CableTray,
  DiagramNode
} from '../../../../types/infrastructure';
import type { Point2D } from '../../../../cad/core/CADTypes';
import { StudioRenderQuality } from '../studioEnvironment';
import { RectBox } from '../../../../utils/cableRouting';
import {
  CoordinateTransform,
  createCoordinateTransform,
  projectCableRouteTo3D,
  resolveCableTrayWidthWorld,
  resolveNodePivotCenter
} from '../../../../engineering';
import { WorldCoordinateOrigin, canvasToWorldXZ } from './sharedPrimitives';

export function build3DCableTrayMesh(
  tray: CableTray,
  origin: WorldCoordinateOrigin,
  floorY: number,
  isCutaway: boolean,
  transform?: CoordinateTransform
): THREE.Group | null {
  if (!tray.points || tray.points.length < 2) return null;
  const effectiveTransform =
    transform ?? createCoordinateTransform({ origin, mode: 'legacy_world_scale' });
  const grp = new THREE.Group();
  const y = floorY + (isCutaway ? 2.02 : 0.045);
  const trayColor = tray.color || (tray.kind === 'power_tray' ? '#d97706' : '#0284c7');
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(trayColor),
    roughness: 0.45,
    metalness: 0.55,
    transparent: true,
    opacity: isCutaway ? 0.72 : 0.65
  });

  const width = resolveCableTrayWidthWorld(tray, effectiveTransform);
  for (let i = 0; i < tray.points.length - 1; i++) {
    const a = canvasToWorldXZ(tray.points[i].x, tray.points[i].y, origin);
    const b = canvasToWorldXZ(tray.points[i + 1].x, tray.points[i + 1].y, origin);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.05) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, width), mat);
    seg.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
    seg.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    grp.add(seg);
  }
  return grp;
}

export function buildRoundedPolylineCurvePath(
  points: THREE.Vector3[],
  cornerRadius: number
): THREE.Curve<THREE.Vector3> {
  const clean: THREE.Vector3[] = [];
  for (const pt of points) {
    if (clean.length === 0 || clean[clean.length - 1].distanceTo(pt) > 0.025) {
      clean.push(pt);
    }
  }
  if (clean.length <= 1) {
    const fallback = clean[0] || new THREE.Vector3(0, 0.3, 0);
    return new THREE.LineCurve3(fallback.clone(), fallback.clone().add(new THREE.Vector3(0.05, 0, 0)));
  }
  if (clean.length === 2 || cornerRadius <= 0.01) {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < clean.length - 1; i++) {
      path.add(new THREE.LineCurve3(clean[i], clean[i + 1]));
    }
    return path;
  }

  const path = new THREE.CurvePath<THREE.Vector3>();
  let cursor = clean[0].clone();

  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    const next = clean[i + 1];

    const vIn = new THREE.Vector3().subVectors(curr, prev);
    const vOut = new THREE.Vector3().subVectors(next, curr);
    const lenIn = vIn.length();
    const lenOut = vOut.length();
    if (lenIn < 0.03 || lenOut < 0.03) {
      if (cursor.distanceTo(curr) > 0.015) {
        path.add(new THREE.LineCurve3(cursor, curr.clone()));
        cursor = curr.clone();
      }
      continue;
    }

    const r = Math.min(cornerRadius, lenIn * 0.42, lenOut * 0.42);
    const dirIn = vIn.normalize();
    const dirOut = vOut.normalize();

    if (dirIn.dot(dirOut) > 0.995) {
      if (cursor.distanceTo(curr) > 0.015) {
        path.add(new THREE.LineCurve3(cursor, curr.clone()));
        cursor = curr.clone();
      }
      continue;
    }

    const pEnter = curr.clone().addScaledVector(dirIn, -r);
    const pExit = curr.clone().addScaledVector(dirOut, r);

    if (cursor.distanceTo(pEnter) > 0.015) {
      path.add(new THREE.LineCurve3(cursor, pEnter));
    }
    path.add(new THREE.QuadraticBezierCurve3(pEnter, curr.clone(), pExit));
    cursor = pExit;
  }

  const last = clean[clean.length - 1];
  if (cursor.distanceTo(last) > 0.015) {
    path.add(new THREE.LineCurve3(cursor, last.clone()));
  }

  if (path.curves.length === 0) {
    return new THREE.LineCurve3(clean[0], last);
  }
  return path;
}

export interface Cable3DRouteSyncOptions {
  srcRect?: RectBox;
  tgtRect?: RectBox;
  bundleOffsetPx?: number;
  bundleNormal?: Point2D;
  coordinateTransform?: CoordinateTransform;
  srcElevationZ?: number;
  tgtElevationZ?: number;
}

export function build3DCableCurve(
  cable: Pick<CableEdge, 'routingType' | 'controlPoints' | 'strokeWidth'>,
  srcCenterWorld: { x: number; z: number },
  tgtCenterWorld: { x: number; z: number },
  srcIsRack: boolean,
  tgtIsRack: boolean,
  laneIndex: number,
  laneCount: number,
  explodeSpread: number,
  origin?: WorldCoordinateOrigin,
  srcFloorY = 0,
  tgtFloorY = 0,
  routeSyncOptions?: Cable3DRouteSyncOptions
): { curve: THREE.Curve<THREE.Vector3>; midWorld: THREE.Vector3 } {
  const dx = tgtCenterWorld.x - srcCenterWorld.x;
  const dz = tgtCenterWorld.z - srcCenterWorld.z;
  const dist = Math.hypot(dx, dz) || 1;
  const nx = -dz / dist;
  const nz = dx / dist;
  const laneOffset = (laneIndex - (laneCount - 1) / 2) * 0.14;

  const srcY =
    srcFloorY + (srcIsRack ? 1.15 : 0.34) + (routeSyncOptions?.srcElevationZ ?? 0) + explodeSpread * 0.2;
  const tgtY =
    tgtFloorY + (tgtIsRack ? 1.15 : 0.34) + (routeSyncOptions?.tgtElevationZ ?? 0) + explodeSpread * 0.2;

  if (origin || routeSyncOptions?.coordinateTransform) {
    const transform =
      routeSyncOptions?.coordinateTransform ??
      createCoordinateTransform({ origin: origin!, mode: 'legacy_world_scale' });
    const srcCanvasCenter = transform.worldToCanvas(srcCenterWorld);
    const tgtCanvasCenter = transform.worldToCanvas(tgtCenterWorld);
    const srcRect: RectBox = routeSyncOptions?.srcRect
      ? {
          ...routeSyncOptions.srcRect,
          x: srcCanvasCenter.x - routeSyncOptions.srcRect.width / 2,
          y: srcCanvasCenter.y - routeSyncOptions.srcRect.height / 2
        }
      : { x: srcCanvasCenter.x, y: srcCanvasCenter.y, width: 0, height: 0 };
    const tgtRect: RectBox = routeSyncOptions?.tgtRect
      ? {
          ...routeSyncOptions.tgtRect,
          x: tgtCanvasCenter.x - routeSyncOptions.tgtRect.width / 2,
          y: tgtCanvasCenter.y - routeSyncOptions.tgtRect.height / 2
        }
      : { x: tgtCanvasCenter.x, y: tgtCanvasCenter.y, width: 0, height: 0 };

    const isInterFloor = Math.abs(srcFloorY - tgtFloorY) > 0.2;
    const trayY =
      cable.routingType === 'curved' && !isInterFloor
        ? Math.max(srcY, tgtY) + Math.min(1.6, 0.38 + dist * 0.14) + explodeSpread * 0.45
        : Math.max(srcY, tgtY) + 0.18 + Math.abs(laneIndex - (laneCount - 1) / 2) * 0.04 + explodeSpread * 0.3;

    const bundleOffsetPx =
      routeSyncOptions?.bundleOffsetPx !== undefined
        ? routeSyncOptions.bundleOffsetPx
        : laneCount > 1
        ? (laneIndex - (laneCount - 1) / 2) * 6.5
        : 0;
    const bundleNormal =
      routeSyncOptions?.bundleNormal ??
      ({
        x: -(tgtCanvasCenter.y - srcCanvasCenter.y) / (Math.hypot(tgtCanvasCenter.x - srcCanvasCenter.x, tgtCanvasCenter.y - srcCanvasCenter.y) || 1),
        y: (tgtCanvasCenter.x - srcCanvasCenter.x) / (Math.hypot(tgtCanvasCenter.x - srcCanvasCenter.x, tgtCanvasCenter.y - srcCanvasCenter.y) || 1)
      });

    const fullCableStub: CableEdge = {
      id: 'preview_cable',
      diagramMode: 'floorplan',
      sourceNodeId: 'src',
      targetNodeId: 'tgt',
      cableType: 'CAT6_UTP',
      cableCode: '',
      bandwidth: '1G',
      color: '#0284c7',
      lineStyle: 'solid',
      routingType: cable.routingType,
      strokeWidth: cable.strokeWidth,
      controlPoints: cable.controlPoints,
      lengthMeters: 1,
      status: 'active'
    };

    const projected = projectCableRouteTo3D(fullCableStub, srcRect, tgtRect, transform, {
      sourceY: srcY,
      targetY: tgtY,
      trayY,
      bundleOffsetPx,
      bundleNormal,
      curveSegments: 16
    });

    const vec3s = projected.points3D.map(p => new THREE.Vector3(p.x, p.y, p.z));
    let curve: THREE.Curve<THREE.Vector3>;
    if (isInterFloor) {
      curve = buildRoundedPolylineCurvePath(vec3s, cable.routingType === 'straight' ? 0 : 0.22);
    } else if (cable.routingType === 'curved' && vec3s.length >= 3) {
      curve = new THREE.CatmullRomCurve3(vec3s);
    } else if (cable.routingType === 'orthogonal') {
      curve = buildRoundedPolylineCurvePath(vec3s, 0.14);
    } else {
      curve = buildRoundedPolylineCurvePath(vec3s, 0);
    }

    const midWorld = new THREE.Vector3(
      projected.midWorld.x,
      projected.midWorld.y,
      projected.midWorld.z
    );
    return { curve, midWorld };
  }

  const pStart = new THREE.Vector3(srcCenterWorld.x + nx * laneOffset, srcY, srcCenterWorld.z + nz * laneOffset);
  const pEnd = new THREE.Vector3(tgtCenterWorld.x + nx * laneOffset, tgtY, tgtCenterWorld.z + nz * laneOffset);

  if (Math.abs(srcFloorY - tgtFloorY) > 0.2) {
    const shaftX = tgtCenterWorld.x + nx * laneOffset;
    const shaftZ = tgtCenterWorld.z + nz * laneOffset;
    const riserPts: THREE.Vector3[] = [pStart];
    if (Math.hypot(shaftX - pStart.x, shaftZ - pStart.z) > 0.12) {
      riserPts.push(new THREE.Vector3(shaftX, srcY, shaftZ));
    }
    riserPts.push(new THREE.Vector3(shaftX, tgtY, shaftZ));
    if (riserPts[riserPts.length - 1].distanceTo(pEnd) > 0.08) {
      riserPts.push(pEnd);
    }
    const curve = buildRoundedPolylineCurvePath(riserPts, cable.routingType === 'straight' ? 0 : 0.22);
    const midWorld = curve.getPointAt(0.5);
    return { curve, midWorld };
  }

  const trayY = Math.max(srcY, tgtY) + 0.18 + Math.abs(laneIndex - (laneCount - 1) / 2) * 0.04 + explodeSpread * 0.3;

  if (cable.routingType === 'straight') {
    const pts = [pStart, pEnd];
    const curve = buildRoundedPolylineCurvePath(pts, 0);
    const midWorld = curve.getPointAt(0.5);
    return { curve, midWorld };
  }

  if (cable.routingType === 'orthogonal') {
    const midX = (pStart.x + pEnd.x) / 2 + nx * laneOffset * 0.65;
    const rawPts: THREE.Vector3[] = [
      pStart,
      new THREE.Vector3(pStart.x, trayY, pStart.z),
      new THREE.Vector3(midX, trayY, pStart.z),
      new THREE.Vector3(midX, trayY, pEnd.z),
      new THREE.Vector3(pEnd.x, trayY, pEnd.z),
      pEnd
    ];
    const curve = buildRoundedPolylineCurvePath(rawPts, 0.28);
    const midWorld = curve.getPointAt(0.5);
    return { curve, midWorld };
  }

  const arcPeak = Math.max(srcY, tgtY) + Math.min(1.6, 0.38 + dist * 0.14) + explodeSpread * 0.45;
  const curvePts = [
    pStart,
    new THREE.Vector3(
      srcCenterWorld.x + dx * 0.28 + nx * laneOffset,
      arcPeak * 0.85,
      srcCenterWorld.z + dz * 0.28 + nz * laneOffset
    ),
    new THREE.Vector3(
      srcCenterWorld.x + dx * 0.72 + nx * laneOffset,
      arcPeak * 0.85,
      srcCenterWorld.z + dz * 0.72 + nz * laneOffset
    ),
    pEnd
  ];
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const midWorld = curve.getPointAt(0.5);
  return { curve, midWorld };
}

export function build3DCableGeometry(
  cable: Pick<CableEdge, 'routingType' | 'controlPoints' | 'strokeWidth'>,
  srcCenterWorld: { x: number; z: number },
  tgtCenterWorld: { x: number; z: number },
  srcIsRack: boolean,
  tgtIsRack: boolean,
  laneIndex: number,
  laneCount: number,
  explodeSpread: number,
  origin?: WorldCoordinateOrigin,
  isSelected = false,
  srcFloorY = 0,
  tgtFloorY = 0,
  renderQuality: StudioRenderQuality = 'high',
  routeSyncOptions?: Cable3DRouteSyncOptions
): THREE.TubeGeometry {
  const { curve } = build3DCableCurve(
    cable,
    srcCenterWorld,
    tgtCenterWorld,
    srcIsRack,
    tgtIsRack,
    laneIndex,
    laneCount,
    explodeSpread,
    origin,
    srcFloorY,
    tgtFloorY,
    routeSyncOptions
  );
  const baseRadius = Math.min(0.052, Math.max(0.026, (cable.strokeWidth || 2) * 0.012));
  const radius = isSelected ? baseRadius * 1.45 : baseRadius;
  const isFlatStraight = cable.routingType === 'straight' && Math.abs(srcFloorY - tgtFloorY) <= 0.2;
  const tubularSegments =
    renderQuality === 'low'
      ? isFlatStraight
        ? 6
        : 16
      : renderQuality === 'medium'
      ? isFlatStraight
        ? 8
        : 24
      : isFlatStraight
      ? 12
      : 36;
  const radialSegments = renderQuality === 'low' ? 5 : 8;
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

export function build3DCableMesh(
  cable: CableEdge,
  srcNode: DiagramNode,
  tgtNode: DiagramNode,
  origin: WorldCoordinateOrigin,
  laneIndex: number,
  laneCount: number,
  explodeSpread: number,
  castShadow: boolean,
  isSelected = false,
  srcFloorY = 0,
  tgtFloorY = 0,
  renderQuality: StudioRenderQuality = 'high',
  routeSyncOptions?: Cable3DRouteSyncOptions
): { mesh: THREE.Mesh; midWorld: THREE.Vector3 } {
  const srcPivot = resolveNodePivotCenter(srcNode).canonicalCenter;
  const tgtPivot = resolveNodePivotCenter(tgtNode).canonicalCenter;
  const s = canvasToWorldXZ(srcPivot.x, srcPivot.y, origin);
  const t = canvasToWorldXZ(tgtPivot.x, tgtPivot.y, origin);
  const mergedSyncOptions: Cable3DRouteSyncOptions = {
    srcRect: { x: srcNode.x, y: srcNode.y, width: srcNode.width, height: srcNode.height },
    tgtRect: { x: tgtNode.x, y: tgtNode.y, width: tgtNode.width, height: tgtNode.height },
    srcElevationZ:
      typeof srcNode.customData?.elevationZ === 'number' && Number.isFinite(srcNode.customData.elevationZ)
        ? srcNode.customData.elevationZ
        : 0,
    tgtElevationZ:
      typeof tgtNode.customData?.elevationZ === 'number' && Number.isFinite(tgtNode.customData.elevationZ)
        ? tgtNode.customData.elevationZ
        : 0,
    ...routeSyncOptions
  };
  const { midWorld } = build3DCableCurve(
    cable,
    s,
    t,
    srcNode.type === 'rack',
    tgtNode.type === 'rack',
    laneIndex,
    laneCount,
    explodeSpread,
    origin,
    srcFloorY,
    tgtFloorY,
    mergedSyncOptions
  );
  const geo = build3DCableGeometry(
    cable,
    s,
    t,
    srcNode.type === 'rack',
    tgtNode.type === 'rack',
    laneIndex,
    laneCount,
    explodeSpread,
    origin,
    isSelected,
    srcFloorY,
    tgtFloorY,
    renderQuality,
    mergedSyncOptions
  );
  const baseColor = new THREE.Color(cable.color || '#0284c7');
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: isSelected ? baseColor : new THREE.Color(0x000000),
    emissiveIntensity: isSelected ? 0.5 : 0,
    roughness: isSelected ? 0.25 : 0.42,
    metalness: 0.22
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.userData = {
    selectType: 'edge',
    selectId: cable.id,
    cableId: cable.id,
    label: cable.cableCode
  };
  return { mesh, midWorld };
}

export interface Populated3DCableEntry {
  mesh: THREE.Mesh;
  cable: CableEdge;
  sourceNodeId: string;
  targetNodeId: string;
  sourceIsRack: boolean;
  targetIsRack: boolean;
  srcFloorY: number;
  tgtFloorY: number;
  laneIndex: number;
  laneCount: number;
  bundleOffsetPx?: number;
  bundleNormal?: Point2D;
  srcElevationZ?: number;
  tgtElevationZ?: number;
  midWorld: THREE.Vector3;
}

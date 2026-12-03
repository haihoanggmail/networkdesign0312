import * as THREE from 'three';
import {
  DeviceAsset,
  DiagramNode,
  ProjectState,
  Room
} from '../../../../types/infrastructure';
import { getHiddenLayerSet } from '../../../../utils/layerPolicy';
import {
  cameraRangeMetersToCanvasPx,
  resolveCameraFov,
  resolveWifiCoverage,
  wifiRadiusMetersToCanvasPx
} from '../../../../utils/coverageUtils';
import { disposeThreeObjectTree } from '../resourceRegistry';
import {
  LEGACY_WORLD_SCALE,
  WorldCoordinateOrigin as EngineeringWorldOrigin,
  computeWorldOriginFromBounds,
  createCoordinateTransform
} from '../../../../engineering';

export type DetailLodLevel = 'high' | 'medium' | 'low' | 'collapsed';

export const WORLD_SCALE = LEGACY_WORLD_SCALE;

export type WorldCoordinateOrigin = EngineeringWorldOrigin;

export function computeWorldOrigin(
  nodes: DiagramNode[],
  rooms: Room[]
): WorldCoordinateOrigin {
  return computeWorldOriginFromBounds(nodes, rooms);
}

export function canvasToWorldXZ(
  cx: number,
  cy: number,
  origin: WorldCoordinateOrigin
): { x: number; z: number } {
  const transform = createCoordinateTransform({ origin, mode: 'legacy_world_scale' });
  const p = transform.canvasToWorld({ x: cx, y: cy });
  return { x: p.x, z: p.z };
}

export function worldXZToCanvas(
  wx: number,
  wz: number,
  origin: WorldCoordinateOrigin
): { x: number; y: number } {
  const transform = createCoordinateTransform({ origin, mode: 'legacy_world_scale' });
  return transform.worldToCanvas({ x: wx, z: wz });
}

export function computeRackUnitFromWorldY(
  hitWorldY: number,
  rackGroupY: number,
  totalUnits: number,
  isSmallWallRack: boolean
): number {
  const units = Math.max(1, totalUnits);
  const rackH = isSmallWallRack
    ? Math.max(0.88, Math.min(1.22, (units / 12) * 0.98))
    : Math.max(1.8, Math.min(3.15, (units / 42) * 2.65));
  const baseElevationY = isSmallWallRack ? 0.88 : 0;
  const usableH = Math.max(0.2, rackH - 0.16);
  const uStep = usableH / units;
  const localY = hitWorldY - (rackGroupY + baseElevationY) - 0.1;
  return Math.max(1, Math.min(units, Math.floor(localY / uStep) + 1));
}

export function tagSelectableSubtree(
  group: THREE.Object3D,
  selectType: 'node' | 'rack',
  selectId: string,
  nodeId: string,
  label: string,
  castShadow: boolean
) {
  group.userData = { ...group.userData, selectType, selectId, nodeId, label };
  group.traverse(child => {
    child.userData = { ...child.userData, selectType, selectId, nodeId, label };
    if (child instanceof THREE.Mesh) {
      if (
        !child.userData.noShadow &&
        child.name !== 'contact_shadow' &&
        child.name !== 'selection_ring' &&
        child.name !== 'locked_indicator_ring'
      ) {
        child.castShadow = castShadow;
        child.receiveShadow = castShadow;
      }
    }
  });
}

export function buildSectorPerimeterLine(
  radiusWorld: number,
  angleDeg: number,
  y: number,
  color: number,
  opacity: number,
  segments = 48
): THREE.Line {
  const clampedAngle = Math.max(1, Math.min(360, angleDeg));
  const isFullCircle = clampedAngle >= 359.5;
  const halfRad = ((clampedAngle / 2) * Math.PI) / 180;
  const pts: THREE.Vector3[] = [];
  if (!isFullCircle) {
    pts.push(new THREE.Vector3(0, y, 0));
  }
  const startRad = isFullCircle ? 0 : -halfRad;
  const sweepRad = isFullCircle ? Math.PI * 2 : halfRad * 2;
  for (let i = 0; i <= segments; i++) {
    const rad = startRad + (sweepRad * i) / segments;
    pts.push(new THREE.Vector3(radiusWorld * Math.cos(rad), y, radiusWorld * Math.sin(rad)));
  }
  if (!isFullCircle) {
    pts.push(new THREE.Vector3(0, y, 0));
  }
  const geom = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity
  });
  const line = new THREE.Line(geom, mat);
  line.userData.excludeWireframe = true;
  line.userData.noShadow = true;
  return line;
}

export type Gizmo3DAction =
  | 'rotate'
  | 'wifi-range'
  | 'wifi-angle'
  | 'camera-range'
  | 'camera-angle';

export function buildGizmoSphereHandle(
  name: string,
  color: number,
  x: number,
  y: number,
  z: number,
  gizmoAction: Gizmo3DAction,
  selectType: 'node' | 'rack',
  selectId: string,
  nodeId: string,
  label: string,
  shape: 'sphere' | 'diamond' = 'sphere'
): THREE.Group {
  const handleGrp = new THREE.Group();
  handleGrp.name = name;
  handleGrp.position.set(x, 0, z);

  const stemMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, y, 8), stemMat);
  stem.position.y = y / 2;
  stem.userData = { gizmoAction, selectType, selectId, nodeId, label, excludeWireframe: true, noShadow: true };
  handleGrp.add(stem);

  const knobMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.2
  });
  const knobGeo =
    shape === 'diamond'
      ? new THREE.OctahedronGeometry(0.15, 0)
      : new THREE.SphereGeometry(0.145, 16, 12);
  const knob = new THREE.Mesh(knobGeo, knobMat);
  knob.position.y = y;
  knob.userData = { gizmoAction, selectType, selectId, nodeId, label, excludeWireframe: true, noShadow: true };
  handleGrp.add(knob);

  handleGrp.userData = { gizmoAction, selectType, selectId, nodeId, label, excludeWireframe: true, noShadow: true };
  return handleGrp;
}

export function buildNode3DCoverageAndGizmoOverlay(
  node: DiagramNode,
  asset: DeviceAsset | undefined,
  project: ProjectState,
  options: {
    selectType: 'node' | 'rack';
    selectId: string;
    label: string;
    isSelected: boolean;
    isLocked: boolean;
    interactiveUnlocked: boolean;
    ringRadius: number;
  }
): THREE.Group {
  const overlayRoot = new THREE.Group();
  overlayRoot.name = 'node_coverage_overlay_root';
  overlayRoot.userData = {
    selectType: options.selectType,
    selectId: options.selectId,
    nodeId: node.id,
    label: options.label,
    excludeWireframe: true,
    noShadow: true
  };

  const hiddenLayers = getHiddenLayerSet(project.settings);
  const lockedLayers = project.settings.lockedLayers || [];
  const projectScale = project.settings.scale;

  // 1) Wi-Fi Coverage Overlay (360° or directional sector 30°–360°)
  const wifiCov = node.type !== 'rack' ? resolveWifiCoverage(node, asset) : null;
  const showWifiOverlay = Boolean(
    wifiCov && !hiddenLayers.has('wifi') && project.settings.showCoverageRadius !== false
  );
  if (wifiCov && showWifiOverlay) {
    const wifiWorldRadius = Math.max(
      0.35,
      wifiRadiusMetersToCanvasPx(wifiCov.radiusMeters, projectScale) * WORLD_SCALE
    );
    const halfAngleRad = ((wifiCov.angleDeg / 2) * Math.PI) / 180;
    const isFullCircle = wifiCov.angleDeg >= 359.5;
    const thetaStart = isFullCircle ? 0 : -halfAngleRad;
    const thetaLength = isFullCircle ? Math.PI * 2 : halfAngleRad * 2;

    const wifiGroup = new THREE.Group();
    wifiGroup.name = 'coverage_wifi_group';
    wifiGroup.userData.radiusMeters = wifiCov.radiusMeters;
    wifiGroup.userData.angleDeg = wifiCov.angleDeg;
    wifiGroup.userData.worldRadius = wifiWorldRadius;

    const outerGeo = new THREE.CircleGeometry(wifiWorldRadius, 48, thetaStart, thetaLength);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: options.isSelected ? 0.16 : 0.09,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.rotation.x = -Math.PI / 2;
    outerMesh.position.y = 0.031;
    outerMesh.name = 'coverage_wifi_outer';
    outerMesh.userData.excludeWireframe = true;
    outerMesh.userData.noShadow = true;
    wifiGroup.add(outerMesh);

    const innerGeo = new THREE.CircleGeometry(wifiWorldRadius * 0.55, 40, thetaStart, thetaLength);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x059669,
      transparent: true,
      opacity: options.isSelected ? 0.18 : 0.11,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    innerMesh.rotation.x = -Math.PI / 2;
    innerMesh.position.y = 0.034;
    innerMesh.name = 'coverage_wifi_inner';
    innerMesh.userData.excludeWireframe = true;
    innerMesh.userData.noShadow = true;
    wifiGroup.add(innerMesh);

    const rimLine = buildSectorPerimeterLine(
      wifiWorldRadius,
      wifiCov.angleDeg,
      0.041,
      options.isSelected ? 0x059669 : 0x10b981,
      options.isSelected ? 0.9 : 0.58,
      48
    );
    rimLine.name = 'coverage_wifi_rim';
    wifiGroup.add(rimLine);

    const wifiLocked = options.isLocked || lockedLayers.includes('wifi');
    if (options.isSelected && !wifiLocked && options.interactiveUnlocked) {
      const wifiHandle = buildGizmoSphereHandle(
        'gizmo_wifi_range',
        0x059669,
        wifiWorldRadius,
        0.16,
        0,
        'wifi-range',
        options.selectType,
        options.selectId,
        node.id,
        options.label
      );
      wifiGroup.add(wifiHandle);

      const angleHandleDist = wifiWorldRadius * 0.74;
      const wifiAngleEntries = isFullCircle
        ? [{ id: 'pinch', rad: Math.PI * 0.85 }]
        : [
            { id: 'left', rad: -halfAngleRad },
            { id: 'right', rad: halfAngleRad }
          ];
      for (const ae of wifiAngleEntries) {
        const angHandle = buildGizmoSphereHandle(
          `gizmo_wifi_angle_${ae.id}`,
          0x06b6d4,
          angleHandleDist * Math.cos(ae.rad),
          0.16,
          angleHandleDist * Math.sin(ae.rad),
          'wifi-angle',
          options.selectType,
          options.selectId,
          node.id,
          options.label,
          'diamond'
        );
        wifiGroup.add(angHandle);
      }
    }

    overlayRoot.add(wifiGroup);
  }

  // 2) Camera FOV Ground Sector + Volumetric 3D Frustum Rays (15°–360°)
  const camFov = node.type !== 'rack' ? resolveCameraFov(node, asset) : null;
  const showCamOverlay = Boolean(
    camFov && !hiddenLayers.has('fov') && project.settings.showCoverageRadius !== false
  );
  if (camFov && showCamOverlay) {
    const camWorldRange = Math.max(
      0.45,
      cameraRangeMetersToCanvasPx(camFov.rangeMeters, projectScale) * WORLD_SCALE
    );
    const halfAngleRad = ((camFov.fovAngle / 2) * Math.PI) / 180;
    const isFullCircle = camFov.fovAngle >= 359.5;
    const thetaStart = isFullCircle ? 0 : -halfAngleRad;
    const thetaLength = isFullCircle ? Math.PI * 2 : halfAngleRad * 2;

    const fovGroup = new THREE.Group();
    fovGroup.name = 'coverage_fov_group';
    fovGroup.userData.fovAngle = camFov.fovAngle;
    fovGroup.userData.rangeMeters = camFov.rangeMeters;
    fovGroup.userData.worldRange = camWorldRange;

    const fovGeo = new THREE.CircleGeometry(camWorldRange, 44, thetaStart, thetaLength);
    const fovMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: options.isSelected ? 0.22 : 0.14,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const fovMesh = new THREE.Mesh(fovGeo, fovMat);
    fovMesh.rotation.x = -Math.PI / 2;
    fovMesh.position.y = 0.035;
    fovMesh.name = 'coverage_fov_sector';
    fovMesh.userData.excludeWireframe = true;
    fovMesh.userData.noShadow = true;
    fovGroup.add(fovMesh);

    const fovRim = buildSectorPerimeterLine(
      camWorldRange,
      camFov.fovAngle,
      0.043,
      options.isSelected ? 0xd97706 : 0xf59e0b,
      options.isSelected ? 0.92 : 0.68,
      44
    );
    fovRim.name = 'coverage_fov_rim';
    fovGroup.add(fovRim);

    const lensOrigin = new THREE.Vector3(0.26, 0.49, 0);
    const rayAngles = isFullCircle
      ? [0, Math.PI / 2, Math.PI, -Math.PI / 2]
      : [-halfAngleRad, 0, halfAngleRad];
    const rayPts: THREE.Vector3[] = [];
    for (const a of rayAngles) {
      rayPts.push(lensOrigin);
      rayPts.push(new THREE.Vector3(camWorldRange * Math.cos(a), 0.043, camWorldRange * Math.sin(a)));
    }
    const rayGeo = new THREE.BufferGeometry().setFromPoints(rayPts);
    const rayMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: options.isSelected ? 0.65 : 0.35
    });
    const rayLines = new THREE.LineSegments(rayGeo, rayMat);
    rayLines.name = 'coverage_fov_rays';
    rayLines.userData.excludeWireframe = true;
    rayLines.userData.noShadow = true;
    fovGroup.add(rayLines);

    const fovLocked = options.isLocked || lockedLayers.includes('fov');
    if (options.isSelected && !fovLocked && options.interactiveUnlocked) {
      const fovHandle = buildGizmoSphereHandle(
        'gizmo_camera_range',
        0xd97706,
        camWorldRange,
        0.16,
        0,
        'camera-range',
        options.selectType,
        options.selectId,
        node.id,
        options.label
      );
      fovGroup.add(fovHandle);

      const fovAngDist = camWorldRange * 0.72;
      const camAngleEntries = isFullCircle
        ? [{ id: 'pinch', rad: Math.PI * 0.88 }]
        : [
            { id: 'left', rad: -halfAngleRad },
            { id: 'right', rad: halfAngleRad }
          ];
      for (const ae of camAngleEntries) {
        const fovAngleHandle = buildGizmoSphereHandle(
          `gizmo_camera_angle_${ae.id}`,
          0xf59e0b,
          fovAngDist * Math.cos(ae.rad),
          0.16,
          fovAngDist * Math.sin(ae.rad),
          'camera-angle',
          options.selectType,
          options.selectId,
          node.id,
          options.label,
          'diamond'
        );
        fovGroup.add(fovAngleHandle);
      }
    }

    overlayRoot.add(fovGroup);
  }

  // 3) 3D Rotation Gizmo Ring + Cyan Knob along local +X when selected & unlocked
  if (options.isSelected && !options.isLocked && options.interactiveUnlocked) {
    const gizmoRadius = Math.max(1.08, options.ringRadius + 0.25);
    const rotRingGeo = new THREE.RingGeometry(gizmoRadius - 0.025, gizmoRadius + 0.025, 48);
    const rotRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const rotRing = new THREE.Mesh(rotRingGeo, rotRingMat);
    rotRing.rotation.x = -Math.PI / 2;
    rotRing.position.y = 0.036;
    rotRing.name = 'gizmo_rotate_ring';
    rotRing.userData.excludeWireframe = true;
    rotRing.userData.noShadow = true;
    overlayRoot.add(rotRing);

    const pointerShaftGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(options.ringRadius * 0.72, 0.045, 0),
      new THREE.Vector3(gizmoRadius, 0.045, 0)
    ]);
    const pointerShaftMat = new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.9
    });
    const pointerShaft = new THREE.Line(pointerShaftGeo, pointerShaftMat);
    pointerShaft.name = 'gizmo_rotate_pointer';
    pointerShaft.userData.excludeWireframe = true;
    pointerShaft.userData.noShadow = true;
    overlayRoot.add(pointerShaft);

    const rotKnob = buildGizmoSphereHandle(
      'gizmo_rotate_knob',
      0x06b6d4,
      gizmoRadius,
      0.16,
      0,
      'rotate',
      options.selectType,
      options.selectId,
      node.id,
      options.label
    );
    overlayRoot.add(rotKnob);
  }

  overlayRoot.traverse(child => {
    child.userData = {
      ...child.userData,
      selectType: child.userData.selectType || options.selectType,
      selectId: child.userData.selectId || options.selectId,
      nodeId: child.userData.nodeId || node.id,
      label: child.userData.label || options.label,
      excludeWireframe: true,
      noShadow: true
    };
  });

  return overlayRoot;
}

export function refreshNode3DCoverageAndGizmos(
  group: THREE.Group,
  node: DiagramNode,
  asset: DeviceAsset | undefined,
  project: ProjectState,
  options: {
    isSelected: boolean;
    isLocked: boolean;
    interactiveUnlocked: boolean;
  }
) {
  const existing = group.getObjectByName('node_coverage_overlay_root');
  if (existing) {
    group.remove(existing);
    disposeThreeObjectTree(existing);
  }
  const selectType: 'node' | 'rack' = node.type === 'rack' ? 'rack' : 'node';
  const selectId = String(group.userData.selectId || node.id);
  const label = String(group.userData.label || asset?.name || node.label);
  const ringRadius = node.type === 'rack' ? 0.92 : 0.85;
  const nextOverlay = buildNode3DCoverageAndGizmoOverlay(node, asset, project, {
    selectType,
    selectId,
    label,
    isSelected: options.isSelected,
    isLocked: options.isLocked,
    interactiveUnlocked: options.interactiveUnlocked,
    ringRadius
  });
  group.add(nextOverlay);
}

export function addContactShadow(
  parent: THREE.Group,
  width: number,
  depth: number,
  shadowTex: THREE.Texture
) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.75,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.45, depth * 1.45), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  mesh.name = 'contact_shadow';
  parent.add(mesh);
}

export function addSelectionRing(parent: THREE.Group, radius: number, isLocked = false) {
  const ringGeo = new THREE.RingGeometry(radius, radius + 0.09, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: isLocked ? 0xf59e0b : 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.024;
  ring.name = 'selection_ring';
  parent.add(ring);
}

export function addLockedVisualEffect(
  parent: THREE.Group,
  radius: number,
  boxW: number,
  boxH: number,
  boxD: number,
  lockBadgeTex?: THREE.Texture
) {
  const ringGeo = new THREE.RingGeometry(radius * 0.84, radius * 0.94, 36);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.018;
  ring.name = 'locked_indicator_ring';
  parent.add(ring);

  const frameBoxGeo = new THREE.BoxGeometry(boxW + 0.14, Math.max(0.28, boxH + 0.08), boxD + 0.14);
  const edgesGeo = new THREE.EdgesGeometry(frameBoxGeo);
  frameBoxGeo.dispose();
  const edgesMat = new THREE.LineBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.92
  });
  const rimFrame = new THREE.LineSegments(edgesGeo, edgesMat);
  rimFrame.position.y = Math.max(0.16, boxH / 2 + 0.04);
  rimFrame.name = 'locked_rim_frame';
  parent.add(rimFrame);

  if (lockBadgeTex) {
    const spriteMat = new THREE.SpriteMaterial({
      map: lockBadgeTex,
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.46, 0.46, 0.46);
    sprite.position.set(0, boxH + 0.42, 0);
    sprite.renderOrder = 18;
    sprite.name = 'locked_padlock_sprite';
    parent.add(sprite);
  }
}

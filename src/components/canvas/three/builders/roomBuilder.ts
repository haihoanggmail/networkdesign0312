import * as THREE from 'three';
import { Room } from '../../../../types/infrastructure';
import type { CADDocument, CADEntity, Point2D } from '../../../../cad/core/CADTypes';
import { cadPointToNetworkCanvas } from '../../../../cad/core/CADUnderlayTransform';
import {
  IDENTITY_2D,
  Affine2D,
  applyAffine2D,
  buildInsertTransform2D
} from '../../../../cad/core/CADTransform';
import {
  tessellateEllipse,
  tessellatePolyline,
  tessellateSpline
} from '../../../../cad/geometry/CADCurve';
import { resolveEntityColorHex } from '../../../../cad/core/CADColorPalette';
import { isCADLayerVisible } from '../../../../cad/core/CADDocument';
import {
  createCoordinateTransform,
  resolveRoomWorldDimensions
} from '../../../../engineering';
import {
  WORLD_SCALE,
  WorldCoordinateOrigin,
  canvasToWorldXZ
} from './sharedPrimitives';

export function createFloorPlaqueSprite(label: string, isDark: boolean): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = isDark ? '#38bdf8' : '#0284c7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, 312, 68, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 26px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 22), 160, 39);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.55, 0.62, 1);
  return sprite;
}

export function build3DRoomGroup(
  room: Room,
  origin: WorldCoordinateOrigin,
  isDark: boolean,
  options?: { floorY?: number; isCutaway?: boolean }
): THREE.Group {
  const group = new THREE.Group();
  const floorY = options?.floorY ?? 0;
  const isCutaway = Boolean(options?.isCutaway);
  const transform = createCoordinateTransform({ origin, mode: 'legacy_world_scale' });
  const roomDims = resolveRoomWorldDimensions(room, transform);
  const w = Math.max(1.2, roomDims.widthWorld);
  const d = Math.max(1.2, roomDims.depthWorld);
  const pos = canvasToWorldXZ(room.x + room.width / 2, room.y + room.height / 2, origin);
  const nameLower = (room.name || '').toLowerCase();

  const isParking = /đậu xe|bãi đỗ|parking|ô đậu/.test(nameLower);
  const isElevator = /thang máy|elevator/.test(nameLower);
  const isStair = /cầu thang|stair/.test(nameLower);
  const isGate = /cổng ra vào|gate/.test(nameLower);

  const slabH = isCutaway ? 0.11 : 0.04;
  const slabColor = isParking
    ? isDark
      ? 0x1e293b
      : 0x475569
    : isDark
    ? 0x1e293b
    : new THREE.Color(room.color || '#e2e8f0');

  const slabMat = new THREE.MeshStandardMaterial({
    color: slabColor,
    roughness: 0.85,
    metalness: 0.05
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, slabH, d), slabMat);
  slab.position.y = slabH / 2;
  slab.receiveShadow = true;
  group.add(slab);

  const backWallMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x475569 : 0xcbd5e1,
    roughness: 0.55,
    metalness: 0.12,
    transparent: true,
    opacity: isCutaway ? 0.34 : 0.38
  });
  const frontCurbMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x334155 : 0x94a3b8,
    roughness: 0.6,
    metalness: 0.15,
    transparent: true,
    opacity: isCutaway ? 0.58 : 0.34
  });

  const backWallH = isCutaway ? 2.15 : 0.44;
  const frontWallH = isCutaway ? 0.16 : 0.44;
  const wallT = 0.06;

  const north = new THREE.Mesh(new THREE.BoxGeometry(w, backWallH, wallT), backWallMat);
  north.position.set(0, backWallH / 2 + slabH, -d / 2);
  const west = new THREE.Mesh(new THREE.BoxGeometry(wallT, backWallH, d), backWallMat);
  west.position.set(-w / 2, backWallH / 2 + slabH, 0);

  const south = new THREE.Mesh(new THREE.BoxGeometry(w, frontWallH, wallT), frontCurbMat);
  south.position.set(0, frontWallH / 2 + slabH, d / 2);
  const east = new THREE.Mesh(new THREE.BoxGeometry(wallT, frontWallH, d), frontCurbMat);
  east.position.set(w / 2, frontWallH / 2 + slabH, 0);
  group.add(north, south, west, east);

  if (isElevator) {
    const shaftW = Math.min(w * 0.62, 2.2);
    const shaftD = Math.min(d * 0.62, 2.2);
    const shaftH = isCutaway ? 2.85 : 1.75;
    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.3,
      metalness: 0.8
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.2
    });
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.55
    });

    const shaftOffsetX = -w * 0.1;
    const shaftOffsetZ = 0;

    for (const [mx, mz] of [
      [-shaftW / 2, -shaftD / 2],
      [shaftW / 2, -shaftD / 2],
      [-shaftW / 2, shaftD / 2],
      [shaftW / 2, shaftD / 2]
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, shaftH, 0.08), mullionMat);
      post.position.set(shaftOffsetX + mx, slabH + shaftH / 2, shaftOffsetZ + mz);
      group.add(post);
    }

    const glassEnclosure = new THREE.Mesh(
      new THREE.BoxGeometry(shaftW - 0.04, shaftH - 0.08, shaftD - 0.04),
      glassMat
    );
    glassEnclosure.position.set(shaftOffsetX, slabH + shaftH / 2, shaftOffsetZ);
    group.add(glassEnclosure);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(shaftW * 0.72, Math.min(1.5, shaftH * 0.62), shaftD * 0.72),
      cabMat
    );
    cab.position.set(shaftOffsetX, slabH + shaftH * 0.44, shaftOffsetZ);
    group.add(cab);
  } else if (isStair) {
    const stepMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x64748b : 0xcbd5e1,
      roughness: 0.65,
      metalness: 0.15
    });
    const steps = 8;
    const stepW = w * 0.68;
    const stepD = Math.min(d * 0.78, 6.2) / steps;
    const totalRise = isCutaway ? 2.4 : 0.95;
    for (let i = 0; i < steps; i++) {
      const h = ((i + 1) / steps) * totalRise;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stepW, h * 0.22 + 0.1, stepD * 0.95), stepMat);
      tread.position.set(0, slabH + h * 0.5, -d * 0.34 + i * stepD);
      group.add(tread);
    }

    const curtainGlassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.16
    });
    const curtainH = isCutaway ? 2.6 : 0.8;
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.05, curtainH, d * 0.94), curtainGlassMat);
    curtain.position.set(-w / 2 + 0.03, slabH + curtainH / 2, 0);
    group.add(curtain);
  } else if (isParking) {
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    const carBodyColors = [0xdbeafe, 0x94a3b8, 0x64748b];
    const carCount = w > 10 ? 3 : 2;
    const spacing = (w * 0.74) / carCount;

    for (let i = 0; i <= carCount; i++) {
      const lineX = -w * 0.37 + i * spacing;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, d * 0.52), stripeMat);
      stripe.position.set(lineX, slabH + 0.01, d * 0.08);
      group.add(stripe);
    }

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    for (let i = 0; i < carCount; i++) {
      const cx = -w * 0.37 + (i + 0.5) * spacing;
      const carMat = new THREE.MeshStandardMaterial({
        color: carBodyColors[i % carBodyColors.length],
        roughness: 0.35,
        metalness: 0.45
      });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.46, 2.75), carMat);
      chassis.position.set(cx, slabH + 0.34, d * 0.08);
      group.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.38, 1.45), carMat);
      cabin.position.set(cx, slabH + 0.72, d * 0.02);
      group.add(cabin);

      for (const [wx, wz] of [
        [-0.76, -0.82],
        [0.76, -0.82],
        [-0.76, 0.82],
        [0.76, 0.82]
      ]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(cx + wx, slabH + 0.22, d * 0.08 + wz);
        group.add(wheel);
      }
    }
  } else if (isGate) {
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.28), postMat);
    post.position.set(-w * 0.28, slabH + 0.46, d * 0.18);
    group.add(post);

    const barrierArm = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.09, 0.09), barMat);
    barrierArm.position.set(0, slabH + 0.76, d * 0.18);
    group.add(barrierArm);
  }

  group.position.set(pos.x, floorY, pos.z);
  return group;
}

export function build3DCadUnderlayGroup(
  cadDoc: CADDocument,
  origin: WorldCoordinateOrigin,
  yBase: number,
  isDarkMode: boolean
): THREE.Group | null {
  const linePositions: number[] = [];
  const lineColors: number[] = [];
  const facePositions: number[] = [];
  const faceColors: number[] = [];
  const tmpColor = new THREE.Color();
  const maxSegments = 80000;

  const toWorld = (pt: Point2D) => {
    const np = cadPointToNetworkCanvas(pt, cadDoc.underlay);
    return canvasToWorldXZ(np.x, np.y, origin);
  };

  const pushPolyline = (pts: Point2D[], r: number, g: number, b: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      if (linePositions.length / 6 >= maxSegments) return;
      const a = toWorld(pts[i]);
      const c = toWorld(pts[i + 1]);
      linePositions.push(a.x, yBase, a.z, c.x, yBase, c.z);
      lineColors.push(r, g, b, r, g, b);
    }
  };

  const walkEntity = (
    ent: CADEntity,
    transform: Affine2D,
    depth: number,
    visited: Set<string>,
    parentColor?: string
  ) => {
    if (linePositions.length / 6 >= maxSegments) return;
    if (ent.visible === false || !isCADLayerVisible(cadDoc, ent.layer)) return;
    const hex = resolveEntityColorHex(ent, cadDoc, {
      lightBackground: !isDarkMode,
      parentBlockColorHex: parentColor
    });
    tmpColor.set(hex);
    const { r, g, b } = tmpColor;
    const xf = (p: Point2D) => applyAffine2D(transform, p);

    switch (ent.type) {
      case 'LINE':
        pushPolyline([xf(ent.start), xf(ent.end)], r, g, b);
        break;
      case 'LWPOLYLINE':
      case 'POLYLINE':
        pushPolyline(tessellatePolyline(ent.vertices, ent.closed, 12).map(xf), r, g, b);
        break;
      case 'CIRCLE': {
        const pts: Point2D[] = [];
        for (let i = 0; i <= 24; i++) {
          const rad = (i / 24) * Math.PI * 2;
          pts.push(
            xf({
              x: ent.center.x + ent.radius * Math.cos(rad),
              y: ent.center.y + ent.radius * Math.sin(rad)
            })
          );
        }
        pushPolyline(pts, r, g, b);
        break;
      }
      case 'ARC': {
        const pts: Point2D[] = [];
        const s = ent.startAngle;
        let e = ent.endAngle;
        if (e <= s) e += 360;
        for (let i = 0; i <= 18; i++) {
          const rad = ((s + ((e - s) * i) / 18) * Math.PI) / 180;
          pts.push(
            xf({
              x: ent.center.x + ent.radius * Math.cos(rad),
              y: ent.center.y + ent.radius * Math.sin(rad)
            })
          );
        }
        pushPolyline(pts, r, g, b);
        break;
      }
      case 'ELLIPSE':
        pushPolyline(tessellateEllipse(ent, 24).map(xf), r, g, b);
        break;
      case 'SPLINE':
        pushPolyline(tessellateSpline(ent, 24).map(xf), r, g, b);
        break;
      case '3DFACE': {
        if (ent.vertices.length >= 3) {
          const v0 = toWorld(xf(ent.vertices[0]));
          const v1 = toWorld(xf(ent.vertices[1]));
          const v2 = toWorld(xf(ent.vertices[2]));
          const zScale = cadDoc.underlay.scaleToCanvasPx * WORLD_SCALE;
          const y0 = yBase + (ent.vertices[0].z || 0) * zScale;
          const y1 = yBase + (ent.vertices[1].z || 0) * zScale;
          const y2 = yBase + (ent.vertices[2].z || 0) * zScale;
          facePositions.push(v0.x, y0, v0.z, v1.x, y1, v1.z, v2.x, y2, v2.z);
          faceColors.push(r, g, b, r, g, b, r, g, b);
          if (ent.vertices.length >= 4) {
            const v3 = toWorld(xf(ent.vertices[3]));
            const y3 = yBase + (ent.vertices[3].z || 0) * zScale;
            facePositions.push(v0.x, y0, v0.z, v2.x, y2, v2.z, v3.x, y3, v3.z);
            faceColors.push(r, g, b, r, g, b, r, g, b);
          }
        }
        break;
      }
      case 'INSERT': {
        const blk = cadDoc.blocks[ent.blockName];
        if (!blk || depth > 8 || visited.has(ent.blockName)) break;
        visited.add(ent.blockName);
        const lm = buildInsertTransform2D(ent.position, ent.scale, ent.rotation, blk.basePoint);
        const nextT: Affine2D = [
          transform[0] * lm[0] + transform[2] * lm[1],
          transform[1] * lm[0] + transform[3] * lm[1],
          transform[0] * lm[2] + transform[2] * lm[3],
          transform[1] * lm[2] + transform[3] * lm[3],
          transform[0] * lm[4] + transform[2] * lm[5] + transform[4],
          transform[1] * lm[4] + transform[3] * lm[5] + transform[5]
        ];
        for (const sub of blk.entities) {
          walkEntity(sub, nextT, depth + 1, visited, hex);
        }
        visited.delete(ent.blockName);
        break;
      }
      default:
        break;
    }
  };

  const visited = new Set<string>();
  for (const ent of cadDoc.entities) {
    walkEntity(ent, IDENTITY_2D, 0, visited);
  }

  if (linePositions.length === 0 && facePositions.length === 0) {
    return null;
  }

  const group = new THREE.Group();
  group.name = 'cad_underlay_3d_group';
  const opacity = Math.max(0.1, Math.min(1, cadDoc.underlay.opacity ?? 0.72));

  if (linePositions.length > 0) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(lineColors, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: opacity < 0.99,
      opacity
    });
    const segs = new THREE.LineSegments(geom, mat);
    segs.name = 'cad_underlay_3d_lines';
    group.add(segs);
  }

  if (facePositions.length > 0) {
    const fGeom = new THREE.BufferGeometry();
    fGeom.setAttribute('position', new THREE.Float32BufferAttribute(facePositions, 3));
    fGeom.setAttribute('color', new THREE.Float32BufferAttribute(faceColors, 3));
    fGeom.computeVertexNormals();
    const fMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: Math.max(0.15, opacity * 0.65),
      roughness: 0.7
    });
    const mesh = new THREE.Mesh(fGeom, fMat);
    mesh.name = 'cad_underlay_3d_faces';
    group.add(mesh);
  }

  return group;
}

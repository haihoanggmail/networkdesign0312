import type { DiagramNode, Room } from '../types/infrastructure';
import type { CADDocument } from '../cad/core/CADTypes';
import { snapCanvasPointToCadUnderlay } from '../cad/geometry/CADUnderlaySnap';
import type { Point2D } from './MeasurementTypes';

export type MeasurementSnapKind =
  | 'none'
  | 'cad_endpoint'
  | 'cad_midpoint'
  | 'cad_center'
  | 'cad_nearest'
  | 'room_corner'
  | 'room_midpoint'
  | 'node_center'
  | 'node_corner'
  | 'ortho';

export interface MeasurementSnapResult {
  point: Point2D;
  snapped: boolean;
  kind: MeasurementSnapKind;
  labelVi: string;
}

export function computeMeasureWorldTolerancePx(zoom: number, baseScreenPx = 12): number {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? Math.max(0.25, Math.min(4, zoom)) : 1;
  return baseScreenPx / safeZoom;
}

export function applyOrthoConstraint(anchor: Point2D, rawPoint: Point2D): Point2D {
  const dx = rawPoint.x - anchor.x;
  const dy = rawPoint.y - anchor.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: rawPoint.x, y: anchor.y };
  }
  return { x: anchor.x, y: rawPoint.y };
}

/**
 * Resolves exact geometric Object Snap for measurement tools, independent of grid snapping.
 */
export function snapMeasurementPoint(options: {
  point: Point2D;
  zoom: number;
  snapEnabled: boolean;
  cadDoc?: CADDocument | null;
  rooms?: Room[];
  nodes?: DiagramNode[];
  orthoAnchor?: Point2D | null;
  activeFloorId?: string;
}): MeasurementSnapResult {
  const {
    point,
    zoom,
    snapEnabled,
    cadDoc,
    rooms = [],
    nodes = [],
    orthoAnchor,
    activeFloorId
  } = options;

  const basePoint = orthoAnchor ? applyOrthoConstraint(orthoAnchor, point) : point;

  if (!snapEnabled) {
    return {
      point: basePoint,
      snapped: Boolean(orthoAnchor),
      kind: orthoAnchor ? 'ortho' : 'none',
      labelVi: orthoAnchor ? 'Khóa trục 90°' : 'Tự do'
    };
  }

  const worldTol = computeMeasureWorldTolerancePx(zoom, 12);

  // 1. CAD Underlay exact snap (highest priority when CAD underlay is attached)
  if (cadDoc) {
    const cadSnap = snapCanvasPointToCadUnderlay(basePoint, cadDoc, worldTol);
    if (cadSnap && cadSnap.mode !== 'none') {
      const modeMap: Record<string, { kind: MeasurementSnapKind; label: string }> = {
        endpoint: { kind: 'cad_endpoint', label: 'Đầu mút CAD' },
        midpoint: { kind: 'cad_midpoint', label: 'Trung điểm CAD' },
        center: { kind: 'cad_center', label: 'Tâm CAD' },
        nearest: { kind: 'cad_nearest', label: 'Cạnh CAD' }
      };
      const mapped = modeMap[cadSnap.mode] || {
        kind: 'cad_nearest',
        label: cadSnap.labelVi || 'Điểm CAD'
      };
      return {
        point: cadSnap.point,
        snapped: true,
        kind: mapped.kind,
        labelVi: mapped.label
      };
    }
  }

  // 2. Network Rooms corners & edge midpoints + Nodes centers & corners
  let bestDist = worldTol;
  let bestPoint: Point2D | null = null;
  let bestKind: MeasurementSnapKind = 'none';
  let bestLabel = 'Tự do';

  const consider = (pt: Point2D, kind: MeasurementSnapKind, labelVi: string) => {
    const d = Math.hypot(pt.x - basePoint.x, pt.y - basePoint.y);
    if (d <= bestDist) {
      bestDist = d;
      bestPoint = pt;
      bestKind = kind;
      bestLabel = labelVi;
    }
  };

  for (const room of rooms) {
    if (activeFloorId && room.floorId && room.floorId !== activeFloorId) continue;
    const x1 = room.x;
    const y1 = room.y;
    const x2 = room.x + room.width;
    const y2 = room.y + room.height;
    const xm = room.x + room.width / 2;
    const ym = room.y + room.height / 2;

    consider({ x: x1, y: y1 }, 'room_corner', `Góc phòng ${room.name}`);
    consider({ x: x2, y: y1 }, 'room_corner', `Góc phòng ${room.name}`);
    consider({ x: x2, y: y2 }, 'room_corner', `Góc phòng ${room.name}`);
    consider({ x: x1, y: y2 }, 'room_corner', `Góc phòng ${room.name}`);
    consider({ x: xm, y: y1 }, 'room_midpoint', `Trung điểm tường`);
    consider({ x: xm, y: y2 }, 'room_midpoint', `Trung điểm tường`);
    consider({ x: x1, y: ym }, 'room_midpoint', `Trung điểm tường`);
    consider({ x: x2, y: ym }, 'room_midpoint', `Trung điểm tường`);
  }

  for (const node of nodes) {
    if (node.hidden) continue;
    if (activeFloorId && node.floorId && node.floorId !== activeFloorId) continue;
    const x1 = node.x;
    const y1 = node.y;
    const x2 = node.x + node.width;
    const y2 = node.y + node.height;
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;

    consider({ x: cx, y: cy }, 'node_center', `Tâm ${node.label}`);
    consider({ x: x1, y: y1 }, 'node_corner', `Góc ${node.label}`);
    consider({ x: x2, y: y1 }, 'node_corner', `Góc ${node.label}`);
    consider({ x: x2, y: y2 }, 'node_corner', `Góc ${node.label}`);
    consider({ x: x1, y: y2 }, 'node_corner', `Góc ${node.label}`);
  }

  if (bestPoint) {
    return {
      point: bestPoint,
      snapped: true,
      kind: bestKind,
      labelVi: bestLabel
    };
  }

  return {
    point: basePoint,
    snapped: Boolean(orthoAnchor),
    kind: orthoAnchor ? 'ortho' : 'none',
    labelVi: orthoAnchor ? 'Khóa trục 90°' : 'Tự do'
  };
}

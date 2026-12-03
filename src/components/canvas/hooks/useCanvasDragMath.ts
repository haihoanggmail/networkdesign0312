import type { CADUnderlaySnapResult } from '../../../cad/geometry/CADUnderlaySnap';
import type { Point2D } from '../../../cad/core/CADTypes';
import type { CanvasGuideLine, DiagramNode, Room } from '../../../types/infrastructure';
import { AlignRect, AlignmentGuideLine, computeSmartSnap } from '../../../utils/snapGuides';
import type { ResizeHandleDir } from '../canvasTypes';

export interface ComputeRotatedResizeParams {
  initialRect: { x: number; y: number; width: number; height: number };
  handle: ResizeHandleDir;
  deltaClientX: number;
  deltaClientY: number;
  zoom: number;
  rotationDeg: number;
  minW: number;
  minH: number;
  preserveAspect: boolean;
}

export function computeRotatedResizeRect({
  initialRect,
  handle,
  deltaClientX,
  deltaClientY,
  zoom,
  rotationDeg,
  minW,
  minH,
  preserveAspect
}: ComputeRotatedResizeParams): { x: number; y: number; width: number; height: number } {
  const rawDx = deltaClientX / zoom;
  const rawDy = deltaClientY / zoom;
  const radNeg = (-rotationDeg * Math.PI) / 180;
  const localDx = rotationDeg ? rawDx * Math.cos(radNeg) - rawDy * Math.sin(radNeg) : rawDx;
  const localDy = rotationDeg ? rawDx * Math.sin(radNeg) + rawDy * Math.cos(radNeg) : rawDy;

  let nextW = initialRect.width;
  let nextH = initialRect.height;
  let shiftX = 0;
  let shiftY = 0;

  if (handle.includes('e')) {
    nextW = Math.max(minW, initialRect.width + localDx);
  }
  if (handle.includes('w')) {
    nextW = Math.max(minW, initialRect.width - localDx);
    shiftX = initialRect.width - nextW;
  }
  if (handle.includes('s')) {
    nextH = Math.max(minH, initialRect.height + localDy);
  }
  if (handle.includes('n')) {
    nextH = Math.max(minH, initialRect.height - localDy);
    shiftY = initialRect.height - nextH;
  }

  if (preserveAspect && handle.length === 2 && initialRect.height > 0) {
    const aspect = initialRect.width / initialRect.height;
    if (Math.abs(nextW - initialRect.width) >= Math.abs(nextH - initialRect.height) * aspect) {
      const targetH = Math.max(minH, nextW / aspect);
      if (handle.includes('n')) shiftY = initialRect.height - targetH;
      nextH = targetH;
    } else {
      const targetW = Math.max(minW, nextH * aspect);
      if (handle.includes('w')) shiftX = initialRect.width - targetW;
      nextW = targetW;
    }
  }

  let nextX = initialRect.x + shiftX;
  let nextY = initialRect.y + shiftY;
  if (rotationDeg) {
    const radPos = (rotationDeg * Math.PI) / 180;
    const dxCenter = shiftX + (nextW - initialRect.width) / 2;
    const dyCenter = shiftY + (nextH - initialRect.height) / 2;
    const worldCenterX =
      initialRect.x +
      initialRect.width / 2 +
      dxCenter * Math.cos(radPos) -
      dyCenter * Math.sin(radPos);
    const worldCenterY =
      initialRect.y +
      initialRect.height / 2 +
      dxCenter * Math.sin(radPos) +
      dyCenter * Math.cos(radPos);
    nextX = worldCenterX - nextW / 2;
    nextY = worldCenterY - nextH / 2;
  }

  return {
    x: Math.max(10, Math.round(nextX)),
    y: Math.max(10, Math.round(nextY)),
    width: Math.max(minW, Math.round(nextW)),
    height: Math.max(minH, Math.round(nextH))
  };
}

export interface ComputeDraggedNodesSnapParams {
  draggingNodeIds: string[];
  nodeMap: Map<string, DiagramNode>;
  initialPositions: Map<string, { x: number; y: number }>;
  rawTotalDx: number;
  rawTotalDy: number;
  fallbackStepDx: number;
  fallbackStepDy: number;
  visibleNodes: DiagramNode[];
  visibleRooms: Room[];
  groupBounds: Array<[string, { minX: number; minY: number; maxX: number; maxY: number; count: number }]>;
  guideLines: CanvasGuideLine[] | undefined;
  activeFloorId: string | undefined;
  zoom: number;
  cadUnderlayEnabled: boolean;
  snapToGrid: boolean;
  snapToCadUnderlay: (point: Point2D, toleranceCanvasPx: number) => CADUnderlaySnapResult | null;
}

export interface DraggedNodesSnapOutcome {
  stepDx: number;
  stepDy: number;
  guides: AlignmentGuideLine[];
  cadHit: CADUnderlaySnapResult | null;
}

export function computeDraggedNodesStepWithSnap({
  draggingNodeIds,
  nodeMap,
  initialPositions,
  rawTotalDx,
  rawTotalDy,
  fallbackStepDx,
  fallbackStepDy,
  visibleNodes,
  visibleRooms,
  groupBounds,
  guideLines,
  activeFloorId,
  zoom,
  cadUnderlayEnabled,
  snapToGrid,
  snapToCadUnderlay
}: ComputeDraggedNodesSnapParams): DraggedNodesSnapOutcome {
  if (initialPositions.size === 0) {
    return {
      stepDx: fallbackStepDx,
      stepDy: fallbackStepDy,
      guides: [],
      cadHit: null
    };
  }

  const draggedSet = new Set(draggingNodeIds);
  const draggedGroupIds = new Set<string>();

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let anchorId: string | null = null;

  for (const id of draggingNodeIds) {
    const n = nodeMap.get(id);
    const initPos = initialPositions.get(id);
    if (!n || n.locked || !initPos) continue;
    if (!anchorId) anchorId = id;
    if (n.groupId) draggedGroupIds.add(n.groupId);
    const rx = Math.max(10, initPos.x + rawTotalDx);
    const ry = Math.max(10, initPos.y + rawTotalDy);
    minX = Math.min(minX, rx);
    minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx + n.width);
    maxY = Math.max(maxY, ry + n.height);
  }

  if (!anchorId || !Number.isFinite(minX)) {
    return {
      stepDx: fallbackStepDx,
      stepDy: fallbackStepDy,
      guides: [],
      cadHit: null
    };
  }

  const targetRects: AlignRect[] = [];
  for (const other of visibleNodes) {
    if (draggedSet.has(other.id)) continue;
    targetRects.push({
      id: other.id,
      x: other.x,
      y: other.y,
      width: other.width,
      height: other.height,
      sourceKind: 'node',
      label: other.label
    });
  }
  for (const room of visibleRooms) {
    targetRects.push({
      id: room.id,
      x: room.x,
      y: room.y,
      width: room.width,
      height: room.height,
      sourceKind: 'container',
      label: room.name
    });
  }
  for (const [grpId, b] of groupBounds) {
    if (draggedGroupIds.has(grpId)) continue;
    targetRects.push({
      id: `grp_${grpId}`,
      x: b.minX - 10,
      y: b.minY - 14,
      width: b.maxX - b.minX + 20,
      height: b.maxY - b.minY + 24,
      sourceKind: 'container',
      label: 'Nhóm'
    });
  }

  const activeFloorGuides = (guideLines || []).filter(
    g => !g.floorId || !activeFloorId || g.floorId === activeFloorId
  );
  const snapThreshold = 8 / Math.max(0.5, Math.min(zoom, 1.5));
  const snapRes = computeSmartSnap(
    { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    targetRects,
    snapThreshold,
    activeFloorGuides
  );

  let cadDx = 0;
  let cadDy = 0;
  let matchedCadHit: CADUnderlaySnapResult | null = null;
  if (snapRes.dx === 0 && snapRes.dy === 0 && cadUnderlayEnabled && snapToGrid) {
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const hit = snapToCadUnderlay(
      { x: centerX, y: centerY },
      8 / Math.max(0.5, Math.min(zoom, 1.5))
    );
    if (hit) {
      cadDx = hit.point.x - centerX;
      cadDy = hit.point.y - centerY;
      matchedCadHit = hit;
    }
  }

  const anchorInit = initialPositions.get(anchorId)!;
  const anchorCurr = nodeMap.get(anchorId)!;
  const desiredAnchorX = Math.max(10, anchorInit.x + rawTotalDx + snapRes.dx + cadDx);
  const desiredAnchorY = Math.max(10, anchorInit.y + rawTotalDy + snapRes.dy + cadDy);

  return {
    stepDx: desiredAnchorX - anchorCurr.x,
    stepDy: desiredAnchorY - anchorCurr.y,
    guides: snapRes.guides,
    cadHit: matchedCadHit
  };
}

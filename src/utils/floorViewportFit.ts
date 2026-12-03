import { DiagramNode, ProjectState, Room } from '../types/infrastructure';
import {
  getEffectiveRackDisplayHeight,
  isRackMountedTopologyShadowNode,
  layoutRackNodesForElevationMode
} from './rackGeometry';

export interface FloorViewportState {
  zoom: number;
  pan: { x: number; y: number };
}

export type FloorViewportMap = Record<string, FloorViewportState>;

export interface FitAllFloorsBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  nodeCount: number;
  roomCount: number;
  floorCount: number;
  coveredFloorIds: string[];
}

export interface FitAllFloorsOptions {
  padding?: number;
  minZoom?: number;
  maxZoom?: number;
  includeRooms?: boolean;
  includeTrays?: boolean;
}

export interface FitAllFloorsResult {
  zoom: number;
  pan: { x: number; y: number };
  bounds: FitAllFloorsBounds | null;
  floorViewports: FloorViewportMap;
}

export interface CenterAndFitResult {
  zoom: number;
  pan: { x: number; y: number };
  bounds: FitAllFloorsBounds | null;
}

export const DEFAULT_FLOOR_VIEWPORT: FloorViewportState = {
  zoom: 1,
  pan: { x: 50, y: 50 }
};

/**
 * Collects all non-hidden project nodes across every floor so multi-floor zoom & pan
 * adjustments keep every node in the project visible within the canvas viewport.
 */
export function collectNodesForAllFloorsFit(project: ProjectState): DiagramNode[] {
  const mode = project.activeMode;
  const visible = project.nodes.filter(n => !n.hidden);

  if (mode === 'rack') {
    const rackNodes = visible.filter(
      n => n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack')
    );
    const nonRackNodes = visible.filter(
      n =>
        n.diagramMode === 'rack' &&
        !(n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack'))
    );
    return [...layoutRackNodesForElevationMode(rackNodes, project.racks), ...nonRackNodes];
  }

  return visible.filter(n => {
    if (n.diagramMode === 'rack') return false;
    return true;
  });
}

/**
 * Collects all non-hidden nodes & racks currently displayed in the active canvas view
 * (matching DesignCanvas's mode/floor/rack-shadow rules).
 */
export function collectNodesForCurrentViewFit(project: ProjectState): DiagramNode[] {
  const mode = project.activeMode;
  const floorId = project.activeFloorId;
  const floorplanRackNodes = project.nodes.filter(
    n => !n.hidden && n.type === 'rack' && n.diagramMode === 'floorplan'
  );

  const raw = project.nodes.filter(n => {
    if (n.hidden) return false;
    if (['floorplan', 'cctv', 'wifi', 'fiber'].includes(mode)) {
      if (n.floorId && floorId && n.floorId !== floorId) {
        return false;
      }
      if (isRackMountedTopologyShadowNode(n, project.assets, floorplanRackNodes, project.racks)) {
        return false;
      }
    }
    if (mode === 'rack') {
      return n.diagramMode === 'rack' || n.type === 'rack';
    }
    if (n.diagramMode === 'rack') return false;
    return true;
  });

  if (mode === 'rack') {
    const rackNodes = raw.filter(
      n => n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack')
    );
    const nonRackNodes = raw.filter(
      n => !(n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack'))
    );
    return [...layoutRackNodesForElevationMode(rackNodes, project.racks), ...nonRackNodes];
  }

  return raw;
}

/**
 * Computes the effective canvas-space rectangle of a DiagramNode (including expanded racks).
 */
export function getNodeCanvasRect(node: DiagramNode): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const height =
    node.type === 'rack'
      ? Math.max(node.height, getEffectiveRackDisplayHeight(node))
      : node.height;
  return {
    x: node.x,
    y: node.y,
    width: Math.max(1, node.width),
    height: Math.max(1, height)
  };
}

/**
 * Computes the axis-aligned canvas bounding box of a DiagramNode accounting for rotation.
 */
export function getRotatedNodeCanvasRect(node: DiagramNode): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const base = getNodeCanvasRect(node);
  const rotDeg = node.rotation || 0;
  if (Math.abs(rotDeg % 360) < 0.05) {
    return base;
  }
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const cx = base.x + base.width / 2;
  const cy = base.y + base.height / 2;
  const rotW = base.width * cos + base.height * sin;
  const rotH = base.width * sin + base.height * cos;
  return {
    x: cx - rotW / 2,
    y: cy - rotH / 2,
    width: rotW,
    height: rotH
  };
}

function collectCurrentViewRooms(project: ProjectState, includeRooms: boolean): Room[] {
  if (!includeRooms || project.activeMode === 'rack') return [];
  const floorScoped = ['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode);
  return (project.rooms || []).filter(r => {
    if (floorScoped && r.floorId && project.activeFloorId && r.floorId !== project.activeFloorId) {
      return false;
    }
    return true;
  });
}

function collectCurrentViewTrays(project: ProjectState, includeTrays: boolean) {
  if (!includeTrays || project.activeMode === 'rack') return [];
  const floorScoped = ['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode);
  return (project.cableTrays || []).filter(t => {
    if (floorScoped && t.floorId && project.activeFloorId && t.floorId !== project.activeFloorId) {
      return false;
    }
    return Boolean(t.points && t.points.length >= 2);
  });
}

/**
 * Computes the union bounding box of all visible nodes, racks, rooms, and cable trays
 * in the current active canvas view.
 */
export function computeCurrentViewContentBounds(
  project: ProjectState,
  options?: Pick<FitAllFloorsOptions, 'includeRooms' | 'includeTrays'>
): FitAllFloorsBounds | null {
  const includeRooms = options?.includeRooms ?? true;
  const includeTrays = options?.includeTrays ?? true;
  const nodes = collectNodesForCurrentViewFit(project);
  const rooms = collectCurrentViewRooms(project, includeRooms);
  const trays = collectCurrentViewTrays(project, includeTrays);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasGeometry = false;
  const coveredFloorSet = new Set<string>();

  for (const n of nodes) {
    const rect = getRotatedNodeCanvasRect(n);
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
    hasGeometry = true;
    if (n.floorId) {
      coveredFloorSet.add(n.floorId);
    }
  }

  for (const r of rooms) {
    if (!Number.isFinite(r.x) || !Number.isFinite(r.y)) continue;
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + Math.max(1, r.width));
    maxY = Math.max(maxY, r.y + Math.max(1, r.height));
    hasGeometry = true;
    if (r.floorId) {
      coveredFloorSet.add(r.floorId);
    }
  }

  for (const tray of trays) {
    const halfWidth = Math.max(4, (tray.widthPx || 16) / 2);
    for (const pt of tray.points) {
      minX = Math.min(minX, pt.x - halfWidth);
      minY = Math.min(minY, pt.y - halfWidth);
      maxX = Math.max(maxX, pt.x + halfWidth);
      maxY = Math.max(maxY, pt.y + halfWidth);
      hasGeometry = true;
    }
    if (tray.floorId) {
      coveredFloorSet.add(tray.floorId);
    }
  }

  if (!hasGeometry || !Number.isFinite(minX) || !Number.isFinite(minY)) {
    return null;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    nodeCount: nodes.length,
    roomCount: rooms.length,
    floorCount: coveredFloorSet.size || 1,
    coveredFloorIds: Array.from(coveredFloorSet)
  };
}

/**
 * Calculates the centered zoom & pan for the current active canvas view so that
 * every visible node, room, rack, and tray fits cleanly within the viewport—even when
 * items are spread very far apart.
 */
export function computeCenterAndFitViewport(
  project: ProjectState,
  viewportSize: { width: number; height: number },
  options?: FitAllFloorsOptions
): CenterAndFitResult {
  const viewW = Math.max(200, viewportSize.width);
  const viewH = Math.max(180, viewportSize.height);
  const padding = Math.max(12, Math.min(options?.padding ?? 56, Math.min(viewW, viewH) / 4));
  const minZoom = options?.minZoom ?? 0.01;
  const maxZoom = options?.maxZoom ?? 1.35;

  const bounds = computeCurrentViewContentBounds(project, options);
  if (!bounds) {
    return {
      zoom: 1,
      pan: { x: 50, y: 50 },
      bounds: null
    };
  }

  const availW = Math.max(40, viewW - padding * 2);
  const availH = Math.max(40, viewH - padding * 2);
  const contentW = Math.max(40, bounds.width);
  const contentH = Math.max(40, bounds.height);

  const rawZoom = Math.min(availW / contentW, availH / contentH);
  const clampedZoom = Math.min(maxZoom, Math.max(minZoom, rawZoom));
  const precision = clampedZoom < 0.1 ? 1000 : 100;
  const zoom = Math.max(minZoom, Math.floor(clampedZoom * precision) / precision);

  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;

  return {
    zoom,
    pan: {
      x: Math.round(viewW / 2 - cx * zoom),
      y: Math.round(viewH / 2 - cy * zoom)
    },
    bounds
  };
}

/**
 * Computes the union bounding box across all floors' project nodes (and optional rooms/trays).
 */
export function computeAllFloorsContentBounds(
  project: ProjectState,
  options?: Pick<FitAllFloorsOptions, 'includeRooms' | 'includeTrays'>
): FitAllFloorsBounds | null {
  const includeRooms = options?.includeRooms ?? true;
  const includeTrays = options?.includeTrays ?? true;
  const mode = project.activeMode;

  const nodes = collectNodesForAllFloorsFit(project);
  const rooms: Room[] = mode === 'rack' || !includeRooms ? [] : project.rooms || [];
  const trays = mode === 'rack' || !includeTrays ? [] : project.cableTrays || [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasGeometry = false;
  const coveredFloorSet = new Set<string>();

  for (const n of nodes) {
    const rect = getNodeCanvasRect(n);
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
    hasGeometry = true;
    if (n.floorId) {
      coveredFloorSet.add(n.floorId);
    }
  }

  for (const r of rooms) {
    if (!Number.isFinite(r.x) || !Number.isFinite(r.y)) continue;
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + Math.max(1, r.width));
    maxY = Math.max(maxY, r.y + Math.max(1, r.height));
    hasGeometry = true;
    if (r.floorId) {
      coveredFloorSet.add(r.floorId);
    }
  }

  for (const tray of trays) {
    if (!tray.points || tray.points.length === 0) continue;
    const halfWidth = Math.max(4, (tray.widthPx || 16) / 2);
    for (const pt of tray.points) {
      minX = Math.min(minX, pt.x - halfWidth);
      minY = Math.min(minY, pt.y - halfWidth);
      maxX = Math.max(maxX, pt.x + halfWidth);
      maxY = Math.max(maxY, pt.y + halfWidth);
      hasGeometry = true;
    }
    if (tray.floorId) {
      coveredFloorSet.add(tray.floorId);
    }
  }

  if (!hasGeometry || !Number.isFinite(minX) || !Number.isFinite(minY)) {
    return null;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    nodeCount: nodes.length,
    roomCount: rooms.length,
    floorCount: Math.max(1, project.floors?.length || 0),
    coveredFloorIds: Array.from(coveredFloorSet)
  };
}

/**
 * Calculates a unified zoom and pan viewport configuration for ALL floors simultaneously
 * so that every project node across every floor fits cleanly inside the canvas view.
 */
export function computeAllFloorsFitViewport(
  project: ProjectState,
  viewportSize: { width: number; height: number },
  options?: FitAllFloorsOptions
): FitAllFloorsResult {
  const viewW = Math.max(200, viewportSize.width);
  const viewH = Math.max(180, viewportSize.height);
  const padding = Math.max(12, Math.min(options?.padding ?? 56, Math.min(viewW, viewH) / 4));
  const minZoom = options?.minZoom ?? 0.05;
  const maxZoom = options?.maxZoom ?? 1.35;

  const bounds = computeAllFloorsContentBounds(project, options);
  const floorIds = new Set<string>();
  for (const fl of project.floors || []) {
    if (fl.id) floorIds.add(fl.id);
  }
  if (project.activeFloorId) {
    floorIds.add(project.activeFloorId);
  }

  const buildFloorMap = (zoom: number, pan: { x: number; y: number }): FloorViewportMap => {
    const map: FloorViewportMap = {};
    for (const fid of floorIds) {
      map[fid] = { zoom, pan: { x: pan.x, y: pan.y } };
    }
    return map;
  };

  if (!bounds) {
    const fallbackPan = { x: 40, y: 40 };
    return {
      zoom: 1,
      pan: fallbackPan,
      bounds: null,
      floorViewports: buildFloorMap(1, fallbackPan)
    };
  }

  const availW = Math.max(40, viewW - padding * 2);
  const availH = Math.max(40, viewH - padding * 2);
  const contentW = Math.max(40, bounds.width);
  const contentH = Math.max(40, bounds.height);

  const rawZoom = Math.min(availW / contentW, availH / contentH);
  const clampedZoom = Math.min(maxZoom, Math.max(minZoom, rawZoom));
  // Floor to 2 decimals so rounding never pushes boundary nodes outside the viewport
  const zoom = Math.max(minZoom, Math.floor(clampedZoom * 100) / 100);

  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;

  const pan = {
    x: Math.round(viewW / 2 - cx * zoom),
    y: Math.round(viewH / 2 - cy * zoom)
  };

  return {
    zoom,
    pan,
    bounds,
    floorViewports: buildFloorMap(zoom, pan)
  };
}

/**
 * Verifies whether a node's canvas bounding box falls completely inside the given screen viewport.
 */
export function isNodeVisibleInViewport(
  node: DiagramNode,
  viewport: FloorViewportState,
  viewportSize: { width: number; height: number },
  tolerancePx = 2
): boolean {
  const rect = getNodeCanvasRect(node);
  const left = rect.x * viewport.zoom + viewport.pan.x;
  const top = rect.y * viewport.zoom + viewport.pan.y;
  const right = (rect.x + rect.width) * viewport.zoom + viewport.pan.x;
  const bottom = (rect.y + rect.height) * viewport.zoom + viewport.pan.y;

  return (
    left >= -tolerancePx &&
    top >= -tolerancePx &&
    right <= viewportSize.width + tolerancePx &&
    bottom <= viewportSize.height + tolerancePx
  );
}

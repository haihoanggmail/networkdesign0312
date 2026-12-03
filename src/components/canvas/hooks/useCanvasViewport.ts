import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CableTray,
  DiagramNode,
  ProjectState,
  Room,
  ServerRack
} from '../../../types/infrastructure';
import type { CADDocument, Point2D } from '../../../cad/core/CADTypes';
import type { CADUnderlaySnapResult } from '../../../cad/geometry/CADUnderlaySnap';
import { resolveCanvasAppearance } from '../../../utils/canvasBackgrounds';
import { resolveCanvasPerformancePolicy } from '../../../utils/canvasPerformance';
import {
  DeviceConnectionFilter,
  getConnectedNodeIdSet,
  getHiddenLayerSet,
  getLockedLayerSet,
  matchesDeviceConnectionFilter,
  resolveNodeLayer
} from '../../../utils/layerPolicy';
import { useUISelector } from '../../../store/slices/useUIStateSlice';
import {
  CANVAS_RACK_HEADER_H,
  getAssetUHeight,
  getEffectiveRackDisplayHeight,
  getRackCanvasMetrics,
  getSlotSpanRect,
  isRackMountedTopologyShadowNode,
  isRackNodeCollapsed,
  layoutRackNodesForElevationMode
} from '../../../utils/rackGeometry';
import { detectOverlappingNodes } from '../../../utils/snapGuides';
import {
  Quadtree,
  computePolylineBounds,
  computeWorldViewportRect,
  computeZoomToPointerPan,
  cullEntitiesWithQuadtree
} from '../../../utils/spatialIndex';
import type { DraggingRoomState, ResizeSessionState } from '../canvasTypes';

export function filterVisibleCanvasNodes(
  project: ProjectState,
  precomputedFloorplanRackNodes?: DiagramNode[],
  connectionFilter: DeviceConnectionFilter = 'all'
): DiagramNode[] {
  const floorplanRackNodes =
    precomputedFloorplanRackNodes ??
    project.nodes.filter(n => !n.hidden && n.type === 'rack' && n.diagramMode === 'floorplan');
  const connectedNodeIdSet =
    connectionFilter === 'all' ? null : getConnectedNodeIdSet(project);

  const raw = project.nodes.filter(n => {
    if (n.hidden) return false;
    if (['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode)) {
      if (n.floorId && project.activeFloorId && n.floorId !== project.activeFloorId) {
        return false;
      }
      if (isRackMountedTopologyShadowNode(n, project.assets, floorplanRackNodes, project.racks)) {
        return false;
      }
    }
    if (project.activeMode === 'rack') {
      if (n.diagramMode !== 'rack' && n.type !== 'rack') return false;
    } else if (n.diagramMode === 'rack') {
      return false;
    }
    if (
      connectedNodeIdSet &&
      !matchesDeviceConnectionFilter(n, connectedNodeIdSet, connectionFilter, project.assets)
    ) {
      return false;
    }
    return true;
  });

  if (project.activeMode === 'rack') {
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

type RenderCadUnderlayFn = (
  ctx: CanvasRenderingContext2D,
  cadDoc: CADDocument,
  pan: { x: number; y: number },
  zoom: number,
  viewportW: number,
  viewportH: number
) => void;

type SnapCadPointFn = (
  pt: Point2D,
  cadDoc: CADDocument,
  toleranceCanvasPx: number
) => CADUnderlaySnapResult | null;

type ComputeCadDistanceFn = (
  cadDoc: CADDocument,
  a: Point2D,
  b: Point2D
) => { meters: number; cadUnits: number; unitShortLabel: string } | null;

interface LoadedCadCanvasModule {
  renderCadUnderlayOnNetworkCanvas?: RenderCadUnderlayFn;
  snapCanvasPointToCadUnderlay?: SnapCadPointFn;
  computeCadUnderlayDistance?: ComputeCadDistanceFn;
}

export interface UseCanvasViewportParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  cadUnderlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  project: ProjectState;
  selection: {
    type: string;
    id?: string;
    additionalIds?: string[];
  };
  zoom: number;
  pan: { x: number; y: number };
  isReadOnlyMode: boolean;
  cadUnderlayDoc?: CADDocument | null;
  onPanChange: (pan: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
}

export function useCanvasViewport({
  containerRef,
  cadUnderlayCanvasRef,
  project,
  selection,
  zoom,
  pan,
  isReadOnlyMode,
  cadUnderlayDoc,
  onPanChange,
  onZoomChange
}: UseCanvasViewportParams) {
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 1200, h: 720 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    zoom: number;
    panX: number;
    panY: number;
  } | null>(null);

  const cadUnderlayLastDrawRef = useRef<number>(0);
  const cadModuleRef = useRef<LoadedCadCanvasModule>({});
  const [cadModuleLoaded, setCadModuleLoaded] = useState(false);

  const isCadEnabled = Boolean(cadUnderlayDoc?.underlay.enabled);

  useEffect(() => {
    if (!isCadEnabled || cadModuleLoaded) return;
    let cancelled = false;
    void Promise.all([
      import('../../../cad/rendering/CADCanvasRenderer'),
      import('../../../cad/geometry/CADUnderlaySnap'),
      import('../../../cad/core/CADUnderlayTransform')
    ])
      .then(([rendererMod, snapMod, transformMod]) => {
        if (cancelled) return;
        cadModuleRef.current = {
          renderCadUnderlayOnNetworkCanvas: rendererMod.renderCadUnderlayOnNetworkCanvas,
          snapCanvasPointToCadUnderlay: snapMod.snapCanvasPointToCadUnderlay,
          computeCadUnderlayDistance: transformMod.computeCadUnderlayDistance
        };
        setCadModuleLoaded(true);
      })
      .catch(() => {
        // Ignore dynamic CAD underlay chunk errors
      });
    return () => {
      cancelled = true;
    };
  }, [isCadEnabled, cadModuleLoaded]);

  const snapToCadUnderlay = useCallback(
    (point: Point2D, toleranceCanvasPx: number): CADUnderlaySnapResult | null => {
      if (!cadUnderlayDoc?.underlay.enabled) return null;
      return cadModuleRef.current.snapCanvasPointToCadUnderlay?.(
        point,
        cadUnderlayDoc,
        toleranceCanvasPx
      ) ?? null;
    },
    [cadUnderlayDoc]
  );

  const computeCadDistance = useCallback(
    (start: Point2D, current: Point2D) => {
      if (!cadUnderlayDoc?.underlay.enabled) return null;
      return cadModuleRef.current.computeCadUnderlayDistance?.(cadUnderlayDoc, start, current) ?? null;
    },
    [cadUnderlayDoc]
  );

  const perfPolicy = useMemo(
    () =>
      resolveCanvasPerformancePolicy(project.settings.canvasPerformanceMode, {
        nodeCount: project.nodes.length,
        cableCount: project.cables.length,
        rackCount: project.racks.length,
        roomCount: project.rooms.length,
        trayCount: project.cableTrays?.length || 0,
        cadEntityCount: cadUnderlayDoc?.entities.length || 0,
        zoom,
        isPanning
      }),
    [
      project.settings.canvasPerformanceMode,
      project.nodes.length,
      project.cables.length,
      project.racks.length,
      project.rooms.length,
      project.cableTrays?.length,
      cadUnderlayDoc?.entities.length,
      zoom,
      isPanning
    ]
  );

  // Render AutoCAD Underlay on locked background canvas layer (throttled in Field Mode)
  useEffect(() => {
    const drawUnderlay = () => {
      const canvas = cadUnderlayCanvasRef.current;
      if (!canvas) return;
      const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const dpr = Math.min(perfPolicy.maxDpr, rawDpr);
      const w = Math.max(1, viewportSize.w);
      const h = Math.max(1, viewportSize.h);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (cadUnderlayDoc && cadUnderlayDoc.underlay.enabled) {
        cadModuleRef.current.renderCadUnderlayOnNetworkCanvas?.(
          ctx,
          cadUnderlayDoc,
          pan,
          zoom,
          w,
          h
        );
      }
    };

    if (perfPolicy.redrawThrottleMs <= 0) {
      drawUnderlay();
      return;
    }

    const now = performance.now();
    const elapsed = now - cadUnderlayLastDrawRef.current;
    if (elapsed >= perfPolicy.redrawThrottleMs) {
      cadUnderlayLastDrawRef.current = now;
      drawUnderlay();
      return;
    }

    const timer = window.setTimeout(() => {
      cadUnderlayLastDrawRef.current = performance.now();
      drawUnderlay();
    }, Math.max(1, perfPolicy.redrawThrottleMs - elapsed));
    return () => window.clearTimeout(timer);
  }, [
    cadUnderlayCanvasRef,
    cadUnderlayDoc,
    cadModuleLoaded,
    pan,
    zoom,
    viewportSize.w,
    viewportSize.h,
    perfPolicy.maxDpr,
    perfPolicy.redrawThrottleMs
  ]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      setViewportSize({ w: el.clientWidth || 1200, h: el.clientHeight || 720 });
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(updateSize);
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [containerRef]);

  const clientToCanvasCoord = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom
      };
    },
    [containerRef, pan.x, pan.y, zoom]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        if (e.deltaY === 0) return;
        const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
        const nextZoom = Math.min(Math.max(0.02, zoom * zoomFactor), 3.0);
        if (nextZoom === zoom) return;

        const rect = containerRef.current?.getBoundingClientRect();
        const pointerX = rect ? e.clientX - rect.left : viewportSize.w / 2;
        const pointerY = rect ? e.clientY - rect.top : viewportSize.h / 2;
        const nextPan = computeZoomToPointerPan(pan, zoom, nextZoom, pointerX, pointerY);

        onZoomChange(nextZoom);
        onPanChange(nextPan);
      } else {
        onPanChange({
          x: pan.x - e.deltaX,
          y: pan.y - e.deltaY
        });
      }
    },
    [containerRef, onPanChange, onZoomChange, pan, viewportSize.h, viewportSize.w, zoom]
  );

  const selectedNodeIds = useMemo(() => {
    if (selection.type !== 'node' || !selection.id) return [];
    return [selection.id, ...(selection.additionalIds || [])];
  }, [selection]);

  const selectedNodeIdSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, DiagramNode>();
    for (const n of project.nodes) m.set(n.id, n);
    return m;
  }, [project.nodes]);

  const floorplanRackNodes = useMemo(() => {
    return project.nodes.filter(n => !n.hidden && n.type === 'rack' && n.diagramMode === 'floorplan');
  }, [project.nodes]);

  const deviceConnectionFilter = useUISelector(s => s.deviceConnectionFilter);
  const connectedNodeIdSet = useMemo(
    () => (deviceConnectionFilter === 'all' ? null : getConnectedNodeIdSet(project)),
    [deviceConnectionFilter, project.nodes, project.cables, project.assets, project.racks]
  );

  const visibleNodes = useMemo(() => {
    const raw = project.nodes.filter(n => {
      if (n.hidden) return false;
      if (['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode)) {
        if (n.floorId && project.activeFloorId && n.floorId !== project.activeFloorId) {
          return false;
        }
        if (isRackMountedTopologyShadowNode(n, project.assets, floorplanRackNodes, project.racks)) {
          return false;
        }
      }
      if (project.activeMode === 'rack') {
        if (n.diagramMode !== 'rack' && n.type !== 'rack') return false;
      } else if (n.diagramMode === 'rack') {
        return false;
      }
      if (
        connectedNodeIdSet &&
        !matchesDeviceConnectionFilter(n, connectedNodeIdSet, deviceConnectionFilter, project.assets)
      ) {
        return false;
      }
      return true;
    });
    if (project.activeMode === 'rack') {
      const rackNodes = raw.filter(
        n => n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack')
      );
      const nonRackNodes = raw.filter(
        n => !(n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack'))
      );
      return [...layoutRackNodesForElevationMode(rackNodes, project.racks), ...nonRackNodes];
    }
    return raw;
  }, [
    project.nodes,
    project.activeMode,
    project.activeFloorId,
    project.assets,
    project.racks,
    floorplanRackNodes,
    deviceConnectionFilter,
    connectedNodeIdSet
  ]);

  const hiddenLayerSet = useMemo(
    () => getHiddenLayerSet(project.settings),
    [project.settings.hiddenLayers]
  );

  const lockedLayerSet = useMemo(
    () => getLockedLayerSet(project.settings),
    [project.settings.lockedLayers]
  );

  const visibleRackNodes = useMemo(() => {
    if (hiddenLayerSet.has('racks')) return [];
    return visibleNodes.filter(
      n => n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack')
    );
  }, [visibleNodes, project.assets, hiddenLayerSet]);

  const visibleDeviceNodes = useMemo(() => {
    return visibleNodes.filter(n => {
      if (n.type === 'rack' || (n.assetId && project.assets[n.assetId]?.category === 'rack')) {
        return false;
      }
      const layer = resolveNodeLayer(n, project.assets);
      return !hiddenLayerSet.has(layer);
    });
  }, [visibleNodes, project.assets, hiddenLayerSet]);

  const visibleCableTrays = useMemo(() => {
    if (hiddenLayerSet.has('trays') || project.activeMode === 'rack') return [];
    return (project.cableTrays || []).filter(t => {
      if (['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode)) {
        if (t.floorId && project.activeFloorId && t.floorId !== project.activeFloorId) {
          return false;
        }
      }
      return t.points && t.points.length >= 2;
    });
  }, [project.cableTrays, project.activeMode, project.activeFloorId, hiddenLayerSet]);

  const visibleRooms = useMemo(() => {
    if (hiddenLayerSet.has('rooms')) return [];
    return project.rooms.filter(r => {
      if (['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode)) {
        if (r.floorId && project.activeFloorId && r.floorId !== project.activeFloorId) {
          return false;
        }
      }
      return true;
    });
  }, [project.rooms, project.activeMode, project.activeFloorId, hiddenLayerSet]);

  const worldViewportRect = useMemo(
    () => computeWorldViewportRect(pan, zoom, viewportSize, perfPolicy.cullBufferPx),
    [pan.x, pan.y, zoom, viewportSize.w, viewportSize.h, perfPolicy.cullBufferPx]
  );

  const deviceQuadtree = useMemo(() => {
    if (visibleDeviceNodes.length <= perfPolicy.cullingThresholds.devices) return null;
    return Quadtree.fromItems(visibleDeviceNodes, n => ({
      x: n.x,
      y: n.y,
      width: n.width,
      height: n.height
    }));
  }, [visibleDeviceNodes, perfPolicy.cullingThresholds.devices]);

  const trayQuadtree = useMemo(() => {
    if (visibleCableTrays.length <= perfPolicy.cullingThresholds.trays) return null;
    return Quadtree.fromItems(visibleCableTrays, t =>
      computePolylineBounds(t.points, Math.max(24, (t.widthPx || 16) + 12))
    );
  }, [visibleCableTrays, perfPolicy.cullingThresholds.trays]);

  const rackQuadtree = useMemo(() => {
    if (visibleRackNodes.length <= perfPolicy.cullingThresholds.racks) return null;
    return Quadtree.fromItems(visibleRackNodes, rn => ({
      x: rn.x,
      y: rn.y,
      width: rn.width,
      height: getEffectiveRackDisplayHeight(rn)
    }));
  }, [visibleRackNodes, perfPolicy.cullingThresholds.racks]);

  const roomQuadtree = useMemo(() => {
    if (visibleRooms.length <= perfPolicy.cullingThresholds.rooms) return null;
    return Quadtree.fromItems(visibleRooms, r => ({
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height
    }));
  }, [visibleRooms, perfPolicy.cullingThresholds.rooms]);

  const rackByIdMap = useMemo(() => {
    const map = new Map<string, ServerRack>();
    for (const r of project.racks) {
      map.set(r.id, r);
    }
    return map;
  }, [project.racks]);

  const rackByNameMap = useMemo(() => {
    const map = new Map<string, ServerRack>();
    for (const r of project.racks) {
      if (r.name && !map.has(r.name)) {
        map.set(r.name, r);
      }
    }
    return map;
  }, [project.racks]);

  const resolveRackForNode = useCallback(
    (rackNode: DiagramNode): ServerRack | undefined => {
      const customRackId = rackNode.customData?.rackId;
      if (customRackId) {
        const byCustom = rackByIdMap.get(customRackId);
        if (byCustom) return byCustom;
      }
      const byNodeId = rackByIdMap.get(rackNode.id);
      if (byNodeId) return byNodeId;
      if (rackNode.assetId) {
        const asset = project.assets[rackNode.assetId];
        if (asset) {
          const byAsset = rackByIdMap.get(asset.id);
          if (byAsset) return byAsset;
        }
      }
      return rackNode.label ? rackByNameMap.get(rackNode.label) : undefined;
    },
    [rackByIdMap, rackByNameMap, project.assets]
  );

  const visibleNodeMap = useMemo(() => {
    const map = new Map<string, DiagramNode>();
    for (const n of visibleNodes) {
      map.set(n.id, n);
    }
    return map;
  }, [visibleNodes]);

  const rackNodeByRackIdMap = useMemo(() => {
    const map = new Map<string, DiagramNode>();
    for (const rn of visibleRackNodes) {
      const resolved = resolveRackForNode(rn);
      if (resolved && !map.has(resolved.id)) {
        map.set(resolved.id, rn);
      }
      if (rn.customData?.rackId && !map.has(rn.customData.rackId)) {
        map.set(rn.customData.rackId, rn);
      }
      if (!map.has(rn.id)) {
        map.set(rn.id, rn);
      }
    }
    return map;
  }, [visibleRackNodes, resolveRackForNode]);

  const groupBounds = useMemo(() => {
    const groups = new Map<string, { minX: number; minY: number; maxX: number; maxY: number; count: number }>();
    for (const n of visibleDeviceNodes) {
      if (!n.groupId) continue;
      const g = groups.get(n.groupId);
      if (!g) {
        groups.set(n.groupId, {
          minX: n.x,
          minY: n.y,
          maxX: n.x + n.width,
          maxY: n.y + n.height,
          count: 1
        });
      } else {
        g.minX = Math.min(g.minX, n.x);
        g.minY = Math.min(g.minY, n.y);
        g.maxX = Math.max(g.maxX, n.x + n.width);
        g.maxY = Math.max(g.maxY, n.y + n.height);
        g.count++;
      }
    }
    return Array.from(groups.entries()).filter(([, b]) => b.count >= 2);
  }, [visibleDeviceNodes]);

  const getNodeEffectiveRect = useCallback(
    (nodeId: string): { x: number; y: number; width: number; height: number } | null => {
      const visibleDirect = visibleNodeMap.get(nodeId);
      if (visibleDirect) {
        return {
          x: visibleDirect.x,
          y: visibleDirect.y,
          width: visibleDirect.width,
          height:
            visibleDirect.type === 'rack'
              ? getEffectiveRackDisplayHeight(visibleDirect)
              : visibleDirect.height
        };
      }

      const anyNode = nodeMap.get(nodeId);
      if (anyNode?.assetId) {
        const asset = project.assets[anyNode.assetId];
        if (asset?.rackId && asset.rackUnitStart) {
          const rackNode = rackNodeByRackIdMap.get(asset.rackId);
          const rack = rackNode ? resolveRackForNode(rackNode) : undefined;
          if (rackNode && rack) {
            if (isRackNodeCollapsed(rackNode)) {
              return {
                x: rackNode.x + 8,
                y: rackNode.y + CANVAS_RACK_HEADER_H + 6,
                width: Math.max(40, rackNode.width - 16),
                height: 24
              };
            }
            const metrics = getRackCanvasMetrics(rackNode, rack.totalUnits || 42);
            const uH = getAssetUHeight(asset);
            const spanRect = getSlotSpanRect(asset.rackUnitStart, uH, metrics.units, metrics.slotH);
            return {
              x: metrics.slotsX + 2,
              y: metrics.slotsY + spanRect.top + 1,
              width: metrics.slotsWidth - 4,
              height: Math.max(8, spanRect.height - 2)
            };
          }
        }
      }
      return null;
    },
    [visibleNodeMap, nodeMap, project.assets, rackNodeByRackIdMap, resolveRackForNode]
  );

  const canvasAppearance = useMemo(() => resolveCanvasAppearance(project.settings), [project.settings]);

  const svgAriaLabel = useMemo(() => {
    return `Sơ đồ kỹ thuật ${project.name} (${project.activeMode}): ${visibleRooms.length} phòng, ${visibleRackNodes.length} tủ rack, ${visibleDeviceNodes.length} thiết bị, ${project.cables.length} dây cáp${isReadOnlyMode ? ' — Chế độ Chỉ xem' : ''}`;
  }, [
    project.name,
    project.activeMode,
    visibleRooms.length,
    visibleRackNodes.length,
    visibleDeviceNodes.length,
    project.cables.length,
    isReadOnlyMode
  ]);

  return {
    viewportSize,
    isPanning,
    setIsPanning,
    panStart,
    setPanStart,
    touchPointersRef,
    pinchStateRef,
    perfPolicy,
    clientToCanvasCoord,
    handleWheel,
    snapToCadUnderlay,
    computeCadDistance,
    selectedNodeIds,
    selectedNodeIdSet,
    nodeMap,
    visibleNodes,
    hiddenLayerSet,
    lockedLayerSet,
    visibleRackNodes,
    visibleDeviceNodes,
    visibleCableTrays,
    visibleRooms,
    worldViewportRect,
    deviceQuadtree,
    trayQuadtree,
    rackQuadtree,
    roomQuadtree,
    rackByIdMap,
    resolveRackForNode,
    visibleNodeMap,
    rackNodeByRackIdMap,
    groupBounds,
    getNodeEffectiveRect,
    canvasAppearance,
    svgAriaLabel
  };
}

export interface UseCulledViewportEntitiesParams {
  visibleDeviceNodes: DiagramNode[];
  visibleCableTrays: CableTray[];
  visibleRackNodes: DiagramNode[];
  visibleRooms: Room[];
  visibleNodes: DiagramNode[];
  deviceQuadtree: Quadtree<DiagramNode> | null;
  trayQuadtree: Quadtree<CableTray> | null;
  rackQuadtree: Quadtree<DiagramNode> | null;
  roomQuadtree: Quadtree<Room> | null;
  worldViewportRect: { x: number; y: number; width: number; height: number };
  perfPolicy: ReturnType<typeof resolveCanvasPerformancePolicy>;
  selection: { type: string; id?: string };
  selectedNodeIdSet: Set<string>;
  connectingSource: { nodeId: string; portId?: string } | null;
  hoveredNodeId: string | null;
  draggingNodeIds: string[] | null;
  resizingSession: ResizeSessionState | null;
  draggingRoom: DraggingRoomState | null;
  resolveRackForNode: (rackNode: DiagramNode) => ServerRack | undefined;
}

export function useCulledViewportEntities({
  visibleDeviceNodes,
  visibleCableTrays,
  visibleRackNodes,
  visibleRooms,
  visibleNodes,
  deviceQuadtree,
  trayQuadtree,
  rackQuadtree,
  roomQuadtree,
  worldViewportRect,
  perfPolicy,
  selection,
  selectedNodeIdSet,
  connectingSource,
  hoveredNodeId,
  draggingNodeIds,
  resizingSession,
  draggingRoom,
  resolveRackForNode
}: UseCulledViewportEntitiesParams) {
  const lastOverlapReportRef = useRef<ReturnType<typeof detectOverlappingNodes> | null>(null);
  const isGeometryTransforming = Boolean((draggingNodeIds && draggingNodeIds.length > 0) || resizingSession);

  const overlapReport = useMemo(() => {
    if (isGeometryTransforming && lastOverlapReportRef.current) {
      return lastOverlapReportRef.current;
    }
    const activeRects = [...visibleRackNodes, ...visibleDeviceNodes]
      .filter(n => n.type !== 'text')
      .map(n => ({
        id: n.id,
        label: n.label,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.type === 'rack' ? getEffectiveRackDisplayHeight(n) : n.height
      }));
    const report = detectOverlappingNodes(activeRects, 2);
    lastOverlapReportRef.current = report;
    return report;
  }, [visibleRackNodes, visibleDeviceNodes, isGeometryTransforming]);

  const culledVisibleCableTrays = useMemo(() => {
    if (!trayQuadtree || visibleCableTrays.length <= perfPolicy.cullingThresholds.trays) {
      return visibleCableTrays;
    }
    return cullEntitiesWithQuadtree(trayQuadtree, visibleCableTrays, worldViewportRect);
  }, [trayQuadtree, visibleCableTrays, worldViewportRect, perfPolicy.cullingThresholds.trays]);

  const culledDeviceNodes = useMemo(() => {
    if (!deviceQuadtree || visibleDeviceNodes.length <= perfPolicy.cullingThresholds.devices) {
      return visibleDeviceNodes;
    }
    return cullEntitiesWithQuadtree(
      deviceQuadtree,
      visibleDeviceNodes,
      worldViewportRect,
      n =>
        n.type === 'legend' ||
        selectedNodeIdSet.has(n.id) ||
        connectingSource?.nodeId === n.id ||
        hoveredNodeId === n.id
    );
  }, [
    deviceQuadtree,
    visibleDeviceNodes,
    worldViewportRect,
    perfPolicy.cullingThresholds.devices,
    selectedNodeIdSet,
    connectingSource,
    hoveredNodeId
  ]);

  const culledRackNodes = useMemo(() => {
    if (!rackQuadtree || visibleRackNodes.length <= perfPolicy.cullingThresholds.racks) {
      return visibleRackNodes;
    }
    return cullEntitiesWithQuadtree(
      rackQuadtree,
      visibleRackNodes,
      worldViewportRect,
      rn =>
        selectedNodeIdSet.has(rn.id) ||
        (selection.type === 'rack' && resolveRackForNode(rn)?.id === selection.id) ||
        connectingSource?.nodeId === rn.id ||
        hoveredNodeId === rn.id ||
        Boolean(draggingNodeIds?.includes(rn.id)) ||
        Boolean(resizingSession?.targetKind === 'node' && resizingSession.targetId === rn.id)
    );
  }, [
    rackQuadtree,
    visibleRackNodes,
    worldViewportRect,
    perfPolicy.cullingThresholds.racks,
    selectedNodeIdSet,
    selection.type,
    selection.id,
    resolveRackForNode,
    connectingSource,
    hoveredNodeId,
    draggingNodeIds,
    resizingSession
  ]);

  const culledVisibleRooms = useMemo(() => {
    if (!roomQuadtree || visibleRooms.length <= perfPolicy.cullingThresholds.rooms) {
      return visibleRooms;
    }
    return cullEntitiesWithQuadtree(
      roomQuadtree,
      visibleRooms,
      worldViewportRect,
      r =>
        (selection.type === 'room' && selection.id === r.id) ||
        draggingRoom?.roomId === r.id ||
        Boolean(resizingSession?.targetKind === 'room' && resizingSession.targetId === r.id)
    );
  }, [
    roomQuadtree,
    visibleRooms,
    worldViewportRect,
    perfPolicy.cullingThresholds.rooms,
    selection.type,
    selection.id,
    draggingRoom,
    resizingSession
  ]);

  const isTransformingAnyGeometry =
    isGeometryTransforming || Boolean(draggingRoom);
  const lastMinimapBoundsRef = useRef<{ minX: number; minY: number; width: number; height: number } | null>(null);
  const minimapBounds = useMemo(() => {
    if (isTransformingAnyGeometry && lastMinimapBoundsRef.current) {
      return lastMinimapBoundsRef.current;
    }
    let minX = 0;
    let minY = 0;
    let maxX = 1400;
    let maxY = 900;
    visibleNodes.forEach(n => {
      minX = Math.min(minX, n.x - 80);
      minY = Math.min(minY, n.y - 80);
      maxX = Math.max(maxX, n.x + n.width + 80);
      maxY = Math.max(maxY, n.y + n.height + 80);
    });
    visibleRooms.forEach(r => {
      minX = Math.min(minX, r.x - 80);
      minY = Math.min(minY, r.y - 80);
      maxX = Math.max(maxX, r.x + r.width + 80);
      maxY = Math.max(maxY, r.y + r.height + 80);
    });
    const next = {
      minX,
      minY,
      width: Math.max(800, maxX - minX),
      height: Math.max(500, maxY - minY)
    };
    lastMinimapBoundsRef.current = next;
    return next;
  }, [isTransformingAnyGeometry, visibleNodes, visibleRooms]);

  return {
    overlapReport,
    culledVisibleCableTrays,
    culledDeviceNodes,
    culledRackNodes,
    culledVisibleRooms,
    minimapBounds
  };
}

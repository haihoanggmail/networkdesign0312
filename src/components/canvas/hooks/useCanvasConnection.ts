import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CableEdge,
  CablePoint,
  DiagramNode,
  ProjectState,
  SelectionState
} from '../../../types/infrastructure';
import type { Point2D } from '../../../cad/core/CADTypes';
import type { CADUnderlaySnapResult } from '../../../cad/geometry/CADUnderlaySnap';
import {
  CableBundleInfo,
  CableBundleLayout,
  RectBox,
  computeBundledCablePath,
  computeCableBundleLayout,
  computeCablePath
} from '../../../utils/cableRouting';
import type { resolveCanvasPerformancePolicy } from '../../../utils/canvasPerformance';
import { pickBestCompatiblePortPair } from '../../../utils/portCompatibility';
import {
  Quadtree,
  cullEntitiesWithQuadtree,
  hitTestCablePolyline
} from '../../../utils/spatialIndex';
import {
  filterCableBundlesInViewport,
  shouldUseRasterCableLayer
} from '../CanvasCablesLayer';
import type {
  CanvasCableGeometry,
  DraggingWaypointState,
  ReconnectingCableState
} from '../canvasTypes';

export interface PendingConnectionState {
  sourceNodeId: string;
  targetNodeId: string;
  sourcePortId?: string;
  targetPortId?: string;
  screenX: number;
  screenY: number;
}

export interface EditingCableLabelState {
  cableId: string;
  value: string;
  canvasX: number;
  canvasY: number;
}

export interface CanvasConnectionBridge {
  rasterCableMode: boolean;
  hasDraggingWaypoint: boolean;
  hasReconnectingCable: boolean;
  reconnectingEndpoint: 'source' | 'target' | null;
  findRasterCableAtCoord: (wx: number, wy: number) => CableEdge | null;
  handleWaypointPointerMove: (
    canvasCoord: Point2D,
    cadHit: CADUnderlaySnapResult | null
  ) => void;
  finishWaypointDrag: () => void;
  handleReconnectPointerMove: (canvasCoord: Point2D) => void;
  finishReconnect: (canvasCoord: Point2D) => void;
  initiateConnectionOrOpenPortPicker: (
    sourceNodeId: string,
    targetNodeId: string,
    clientX?: number,
    clientY?: number
  ) => void;
  clearForBackdropClick: () => void;
  clearForCancelOrEscape: () => void;
  clearForReadOnly: () => void;
  clearActiveBundleOnly: () => void;
  setHoveredCableId: React.Dispatch<React.SetStateAction<string | null>>;
}

export interface UseCanvasConnectionParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  project: ProjectState;
  selection: SelectionState;
  isReadOnlyMode: boolean;
  zoom: number;
  pan: { x: number; y: number };
  viewportSize: { w: number; h: number };
  connectingSource: { nodeId: string; portId?: string } | null;
  perfPolicy: ReturnType<typeof resolveCanvasPerformancePolicy>;
  isPanning: boolean;
  worldViewportRect: { x: number; y: number; width: number; height: number };
  hiddenLayerSet: Set<string>;
  nodeMap: Map<string, DiagramNode>;
  visibleDeviceNodes: DiagramNode[];
  draggingNodeIds: string[] | null;
  resizingNodeId: string | null;
  getNodeEffectiveRect: (
    nodeId: string
  ) => { x: number; y: number; width: number; height: number } | null;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onAddCable: (
    sourceNodeId: string,
    targetNodeId: string,
    sourcePortId?: string,
    targetPortId?: string
  ) => void;
  onUpdateCable?: (cableId: string, partial: Partial<CableEdge>) => void;
  onUpdateCableControlPoints?: (cableId: string, controlPoints: CablePoint[]) => void;
  onReconnectCableEndpoint?: (
    cableId: string,
    endpoint: 'source' | 'target',
    newNodeId: string
  ) => void;
  onSetConnectingSource: (src: { nodeId: string; portId?: string } | null) => void;
  onSnapNodesAndCommitDrag?: (
    nodeIds: string[],
    options?: { snapX?: boolean; snapY?: boolean }
  ) => void;
  onSetHoveredNodeId: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useCanvasConnection({
  containerRef,
  project,
  selection,
  isReadOnlyMode,
  zoom,
  pan,
  viewportSize,
  connectingSource,
  perfPolicy,
  isPanning,
  worldViewportRect,
  hiddenLayerSet,
  nodeMap,
  visibleDeviceNodes,
  draggingNodeIds,
  resizingNodeId,
  getNodeEffectiveRect,
  onSelect,
  onAddCable,
  onUpdateCable,
  onUpdateCableControlPoints,
  onReconnectCableEndpoint,
  onSetConnectingSource,
  onSnapNodesAndCommitDrag,
  onSetHoveredNodeId
}: UseCanvasConnectionParams) {
  const [draggingWaypoint, setDraggingWaypoint] = useState<DraggingWaypointState | null>(null);
  const [reconnectingCable, setReconnectingCable] = useState<ReconnectingCableState | null>(null);
  const [hoveredCableId, setHoveredCableId] = useState<string | null>(null);
  const [activeBundleId, setActiveBundleId] = useState<string | null>(null);
  const [collapsedBundleIds, setCollapsedBundleIds] = useState<Set<string>>(() => new Set());
  const [editingCableLabel, setEditingCableLabel] = useState<EditingCableLabelState | null>(null);
  const [pendingConnection, setPendingConnection] = useState<PendingConnectionState | null>(null);

  useEffect(() => {
    if (isReadOnlyMode) {
      setPendingConnection(null);
      setEditingCableLabel(null);
      setDraggingWaypoint(null);
      setReconnectingCable(null);
    }
  }, [isReadOnlyMode]);

  useEffect(() => {
    if (editingCableLabel && (selection.type !== 'edge' || selection.id !== editingCableLabel.cableId)) {
      setEditingCableLabel(null);
    }
  }, [editingCableLabel, selection.type, selection.id]);

  const openInlineCableLabelEditor = useCallback(
    (cable: CableEdge, canvasX: number, canvasY: number) => {
      if (isReadOnlyMode || !onUpdateCable) return;
      onSelect('edge', cable.id);
      setEditingCableLabel({
        cableId: cable.id,
        value: cable.label || '',
        canvasX,
        canvasY
      });
    },
    [isReadOnlyMode, onSelect, onUpdateCable]
  );

  const commitInlineCableLabel = useCallback(() => {
    if (!editingCableLabel) return;
    const trimmed = editingCableLabel.value.trim();
    onUpdateCable?.(editingCableLabel.cableId, { label: trimmed || undefined });
    setEditingCableLabel(null);
  }, [editingCableLabel, onUpdateCable]);

  const transformingNodeIdSet = useMemo(() => {
    const set = new Set<string>(draggingNodeIds || []);
    if (resizingNodeId) set.add(resizingNodeId);
    return set;
  }, [draggingNodeIds, resizingNodeId]);
  const isTransformingNodes = transformingNodeIdSet.size > 0;

  const lastVisibleCablesRef = useRef<CableEdge[] | null>(null);
  const lastCableQuadtreeRef = useRef<{ tree: Quadtree<CableEdge> | null } | null>(null);

  const visibleCables = useMemo(() => {
    if (isTransformingNodes && lastVisibleCablesRef.current) {
      return lastVisibleCablesRef.current;
    }
    const next = hiddenLayerSet.has('cables')
      ? []
      : project.cables.filter(c =>
          Boolean(getNodeEffectiveRect(c.sourceNodeId) && getNodeEffectiveRect(c.targetNodeId))
        );
    lastVisibleCablesRef.current = next;
    return next;
  }, [isTransformingNodes, project.cables, getNodeEffectiveRect, hiddenLayerSet]);

  const cableQuadtree = useMemo(() => {
    if (isTransformingNodes && lastCableQuadtreeRef.current) {
      return lastCableQuadtreeRef.current.tree;
    }
    const next =
      visibleCables.length <= perfPolicy.cullingThresholds.cables
        ? null
        : Quadtree.fromItems(visibleCables, c => {
            const src = getNodeEffectiveRect(c.sourceNodeId);
            const tgt = getNodeEffectiveRect(c.targetNodeId);
            if (!src || !tgt) return null;
            let minX = Math.min(src.x, tgt.x);
            let minY = Math.min(src.y, tgt.y);
            let maxX = Math.max(src.x + src.width, tgt.x + tgt.width);
            let maxY = Math.max(src.y + src.height, tgt.y + tgt.height);
            if (c.controlPoints) {
              for (const pt of c.controlPoints) {
                if (pt.x < minX) minX = pt.x;
                if (pt.y < minY) minY = pt.y;
                if (pt.x > maxX) maxX = pt.x;
                if (pt.y > maxY) maxY = pt.y;
              }
            }
            return {
              x: minX - 24,
              y: minY - 24,
              width: Math.max(48, maxX - minX + 48),
              height: Math.max(48, maxY - minY + 48)
            };
          });
    lastCableQuadtreeRef.current = { tree: next };
    return next;
  }, [isTransformingNodes, visibleCables, getNodeEffectiveRect, perfPolicy.cullingThresholds.cables]);

  const culledVisibleCables = useMemo(() => {
    if (!cableQuadtree || visibleCables.length <= perfPolicy.cullingThresholds.cables) {
      return visibleCables;
    }
    return cullEntitiesWithQuadtree(
      cableQuadtree,
      visibleCables,
      worldViewportRect,
      c =>
        (selection.type === 'edge' && selection.id === c.id) ||
        hoveredCableId === c.id ||
        transformingNodeIdSet.has(c.sourceNodeId) ||
        transformingNodeIdSet.has(c.targetNodeId)
    );
  }, [
    cableQuadtree,
    visibleCables,
    worldViewportRect,
    perfPolicy.cullingThresholds.cables,
    selection.type,
    selection.id,
    hoveredCableId,
    transformingNodeIdSet
  ]);

  const lastCableBundleLayoutRef = useRef<CableBundleLayout | null>(null);
  const cableBundleLayout = useMemo(() => {
    if (isTransformingNodes && lastCableBundleLayoutRef.current) {
      return lastCableBundleLayoutRef.current;
    }
    const next = computeCableBundleLayout(visibleCables, getNodeEffectiveRect);
    lastCableBundleLayoutRef.current = next;
    return next;
  }, [isTransformingNodes, visibleCables, getNodeEffectiveRect]);

  const activeBundleInfo: CableBundleInfo | undefined = useMemo(
    () =>
      activeBundleId
        ? cableBundleLayout.bundles.find(b => b.bundleId === activeBundleId)
        : undefined,
    [activeBundleId, cableBundleLayout.bundles]
  );

  const getCableGeometry = useCallback(
    (cable: CableEdge): CanvasCableGeometry | null => {
      const isMovingCable =
        isTransformingNodes &&
        (transformingNodeIdSet.has(cable.sourceNodeId) ||
          transformingNodeIdSet.has(cable.targetNodeId));
      let info = isMovingCable ? undefined : cableBundleLayout.cablePaths.get(cable.id);
      if (!info) {
        const src = getNodeEffectiveRect(cable.sourceNodeId);
        const tgt = getNodeEffectiveRect(cable.targetNodeId);
        if (!src || !tgt) return null;
        const offsetPx = cableBundleLayout.cableOffsets.get(cable.id);
        if (offsetPx) {
          const bundleId = cableBundleLayout.cableToBundleId.get(cable.id);
          const bundle = bundleId
            ? cableBundleLayout.bundles.find(b => b.bundleId === bundleId)
            : undefined;
          info = bundle
            ? computeBundledCablePath(cable, src, tgt, offsetPx, bundle.normal)
            : computeCablePath(cable, src, tgt);
        } else {
          info = computeCablePath(cable, src, tgt);
        }
      }
      if (!info) return null;

      return {
        pathD: info.d,
        pts: info.pts,
        x1: info.x1,
        y1: info.y1,
        x2: info.x2,
        y2: info.y2,
        midX: info.midPoint.x,
        midY: info.midPoint.y,
        midAngleDeg: info.midAngleDeg
      };
    },
    [isTransformingNodes, transformingNodeIdSet, cableBundleLayout, getNodeEffectiveRect]
  );

  const lastCulledBundlesRef = useRef<CableBundleInfo[] | null>(null);
  const culledBundles = useMemo(() => {
    if (isTransformingNodes && lastCulledBundlesRef.current) {
      return lastCulledBundlesRef.current;
    }
    const next = filterCableBundlesInViewport(
      cableBundleLayout.bundles,
      worldViewportRect,
      getCableGeometry,
      activeBundleId,
      selection.type === 'edge' ? selection.id : undefined
    );
    lastCulledBundlesRef.current = next;
    return next;
  }, [
    isTransformingNodes,
    cableBundleLayout.bundles,
    worldViewportRect,
    getCableGeometry,
    activeBundleId,
    selection.type,
    selection.id
  ]);

  const lastStaticNodeRectEntriesRef = useRef<Array<[string, RectBox]> | null>(null);
  const staticNodeRectEntries = useMemo(() => {
    if (isTransformingNodes && lastStaticNodeRectEntriesRef.current) {
      return lastStaticNodeRectEntriesRef.current;
    }
    const seen = new Set<string>();
    const entries: Array<[string, RectBox]> = [];
    for (const cable of culledVisibleCables) {
      for (const nodeId of [cable.sourceNodeId, cable.targetNodeId]) {
        if (seen.has(nodeId)) continue;
        seen.add(nodeId);
        const rect = getNodeEffectiveRect(nodeId);
        if (rect) {
          entries.push([
            nodeId,
            { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
          ]);
        }
      }
    }
    lastStaticNodeRectEntriesRef.current = entries;
    return entries;
  }, [isTransformingNodes, culledVisibleCables, getNodeEffectiveRect]);

  const rasterCableMode = useMemo(
    () =>
      shouldUseRasterCableLayer(culledVisibleCables.length, isPanning, isTransformingNodes, {
        dense: perfPolicy.rasterCableDenseThreshold,
        pan: perfPolicy.rasterCablePanThreshold
      }),
    [
      culledVisibleCables.length,
      isPanning,
      isTransformingNodes,
      perfPolicy.rasterCableDenseThreshold,
      perfPolicy.rasterCablePanThreshold
    ]
  );

  const interactiveCableIds = useMemo(() => {
    const ids = new Set<string>();
    if (selection.type === 'edge' && selection.id) ids.add(selection.id);
    if (hoveredCableId) ids.add(hoveredCableId);
    if (draggingWaypoint?.cableId) ids.add(draggingWaypoint.cableId);
    if (reconnectingCable?.cableId) ids.add(reconnectingCable.cableId);
    if (editingCableLabel?.cableId) ids.add(editingCableLabel.cableId);
    if (activeBundleInfo) {
      for (const c of activeBundleInfo.cables) ids.add(c.id);
    }
    if (draggingNodeIds && draggingNodeIds.length > 0) {
      const draggedSet = new Set(draggingNodeIds);
      for (const c of culledVisibleCables) {
        if (draggedSet.has(c.sourceNodeId) || draggedSet.has(c.targetNodeId)) {
          ids.add(c.id);
        }
      }
    }
    if (resizingNodeId) {
      for (const c of culledVisibleCables) {
        if (c.sourceNodeId === resizingNodeId || c.targetNodeId === resizingNodeId) {
          ids.add(c.id);
        }
      }
    }
    return ids;
  }, [
    selection.type,
    selection.id,
    hoveredCableId,
    draggingWaypoint,
    reconnectingCable,
    editingCableLabel,
    activeBundleInfo,
    draggingNodeIds,
    resizingNodeId,
    culledVisibleCables
  ]);

  const findRasterCableAtCoord = useCallback(
    (wx: number, wy: number): CableEdge | null => {
      const tolWorld = Math.max(8, 12 / Math.max(0.25, zoom));
      const candidates = cableQuadtree
        ? cableQuadtree.queryRect({
            x: wx - tolWorld,
            y: wy - tolWorld,
            width: tolWorld * 2,
            height: tolWorld * 2
          })
        : culledVisibleCables;
      for (let i = candidates.length - 1; i >= 0; i--) {
        const c = candidates[i];
        const bundleId = cableBundleLayout.cableToBundleId.get(c.id);
        if (bundleId && collapsedBundleIds.has(bundleId)) continue;
        const geom = getCableGeometry(c);
        if (!geom) continue;
        if (hitTestCablePolyline(wx, wy, geom.pts, tolWorld)) {
          return c;
        }
      }
      return null;
    },
    [
      cableQuadtree,
      culledVisibleCables,
      cableBundleLayout.cableToBundleId,
      collapsedBundleIds,
      getCableGeometry,
      zoom
    ]
  );

  const initiateConnectionOrOpenPortPicker = useCallback(
    (sourceNodeId: string, targetNodeId: string, clientX?: number, clientY?: number) => {
      if (isReadOnlyMode) return;
      const srcNode = nodeMap.get(sourceNodeId);
      const tgtNode = nodeMap.get(targetNodeId);
      const srcAsset = srcNode?.assetId ? project.assets[srcNode.assetId] : undefined;
      const tgtAsset = tgtNode?.assetId ? project.assets[tgtNode.assetId] : undefined;
      const srcPorts = srcAsset?.ports || [];
      const tgtPorts = tgtAsset?.ports || [];

      if (srcPorts.length === 0 && tgtPorts.length === 0) {
        onAddCable(sourceNodeId, targetNodeId);
        onSetConnectingSource(null);
        return;
      }

      const bestPair = pickBestCompatiblePortPair(srcPorts, tgtPorts);
      const defaultSrcPort = bestPair.sourcePortId;
      const defaultTgtPort = bestPair.targetPortId;

      const rect = containerRef.current?.getBoundingClientRect();
      const rawX =
        clientX !== undefined && rect
          ? clientX - rect.left
          : tgtNode
          ? (tgtNode.x + tgtNode.width / 2) * zoom + pan.x
          : viewportSize.w / 2;
      const rawY =
        clientY !== undefined && rect
          ? clientY - rect.top
          : tgtNode
          ? (tgtNode.y + tgtNode.height) * zoom + pan.y
          : viewportSize.h / 2;

      setPendingConnection({
        sourceNodeId,
        targetNodeId,
        sourcePortId: defaultSrcPort,
        targetPortId: defaultTgtPort,
        screenX: Math.max(12, Math.min(viewportSize.w - 368, rawX - 160)),
        screenY: Math.max(12, Math.min(viewportSize.h - 330, rawY + 14))
      });
      onSetConnectingSource(null);
    },
    [
      containerRef,
      isReadOnlyMode,
      nodeMap,
      project.assets,
      onAddCable,
      onSetConnectingSource,
      zoom,
      pan.x,
      pan.y,
      viewportSize.w,
      viewportSize.h
    ]
  );

  const handleDevicePortClick = useCallback(
    (e: React.MouseEvent, nodeId: string) => {
      e.stopPropagation();
      if (connectingSource) {
        if (connectingSource.nodeId !== nodeId) {
          initiateConnectionOrOpenPortPicker(
            connectingSource.nodeId,
            nodeId,
            e.clientX,
            e.clientY
          );
        } else {
          onSetConnectingSource(null);
        }
      } else {
        onSetConnectingSource({ nodeId });
      }
    },
    [connectingSource, initiateConnectionOrOpenPortPicker, onSetConnectingSource]
  );

  const handleToggleActiveBundle = useCallback((bundleId: string) => {
    setActiveBundleId(prev => (prev === bundleId ? null : bundleId));
  }, []);

  const handleSelectEdge = useCallback(
    (cableId: string) => {
      onSelect('edge', cableId);
    },
    [onSelect]
  );

  const handleHoverCable = useCallback((cableId: string | null) => {
    setHoveredCableId(cableId);
  }, []);

  const handleStartWaypointDrag = useCallback((cableId: string, pointIndex: number) => {
    setDraggingWaypoint({ cableId, pointIndex });
  }, []);

  const handleStartCableReconnect = useCallback(
    (cableId: string, endpoint: 'source' | 'target', anchorX: number, anchorY: number) => {
      setReconnectingCable({ cableId, endpoint, anchorX, anchorY });
    },
    []
  );

  const handleWaypointPointerMove = useCallback(
    (canvasCoord: Point2D, cadHit: CADUnderlaySnapResult | null) => {
      if (!draggingWaypoint || !onUpdateCableControlPoints) return;
      const cable = project.cables.find(c => c.id === draggingWaypoint.cableId);
      if (!cable) return;
      let sx: number;
      let sy: number;
      if (cadHit) {
        sx = cadHit.point.x;
        sy = cadHit.point.y;
      } else {
        const snap = project.settings.snapToGrid
          ? Math.max(5, Math.round(project.settings.gridSize / 2))
          : 1;
        sx = Math.round(canvasCoord.x / snap) * snap;
        sy = Math.round(canvasCoord.y / snap) * snap;
      }
      const nextPts = [...(cable.controlPoints || [])];
      nextPts[draggingWaypoint.pointIndex] = { x: sx, y: sy };
      onUpdateCableControlPoints(cable.id, nextPts);
    },
    [draggingWaypoint, onUpdateCableControlPoints, project.cables, project.settings.gridSize, project.settings.snapToGrid]
  );

  const finishWaypointDrag = useCallback(() => {
    setDraggingWaypoint(null);
    onSnapNodesAndCommitDrag?.([]);
  }, [onSnapNodesAndCommitDrag]);

  const handleReconnectPointerMove = useCallback(
    (canvasCoord: Point2D) => {
      const hitNode = visibleDeviceNodes.find(
        n =>
          canvasCoord.x >= n.x &&
          canvasCoord.x <= n.x + n.width &&
          canvasCoord.y >= n.y &&
          canvasCoord.y <= n.y + n.height
      );
      onSetHoveredNodeId(hitNode ? hitNode.id : null);
    },
    [onSetHoveredNodeId, visibleDeviceNodes]
  );

  const finishReconnect = useCallback(
    (canvasCoord: Point2D) => {
      if (!reconnectingCable) return;
      const targetNode = visibleDeviceNodes.find(
        n =>
          canvasCoord.x >= n.x &&
          canvasCoord.x <= n.x + n.width &&
          canvasCoord.y >= n.y &&
          canvasCoord.y <= n.y + n.height
      );
      if (targetNode && onReconnectCableEndpoint) {
        onReconnectCableEndpoint(
          reconnectingCable.cableId,
          reconnectingCable.endpoint,
          targetNode.id
        );
      }
      setReconnectingCable(null);
      onSetHoveredNodeId(null);
    },
    [onReconnectCableEndpoint, onSetHoveredNodeId, reconnectingCable, visibleDeviceNodes]
  );

  const clearForBackdropClick = useCallback(() => {
    setPendingConnection(null);
    setActiveBundleId(null);
  }, []);

  const clearForCancelOrEscape = useCallback(() => {
    setDraggingWaypoint(null);
    setReconnectingCable(null);
    setActiveBundleId(null);
  }, []);

  const clearForReadOnly = useCallback(() => {
    setPendingConnection(null);
    setEditingCableLabel(null);
    setDraggingWaypoint(null);
    setReconnectingCable(null);
  }, []);

  const clearActiveBundleOnly = useCallback(() => {
    setActiveBundleId(null);
  }, []);

  const bridge: CanvasConnectionBridge = {
    rasterCableMode,
    hasDraggingWaypoint: Boolean(draggingWaypoint),
    hasReconnectingCable: Boolean(reconnectingCable),
    reconnectingEndpoint: reconnectingCable?.endpoint || null,
    findRasterCableAtCoord,
    handleWaypointPointerMove,
    finishWaypointDrag,
    handleReconnectPointerMove,
    finishReconnect,
    initiateConnectionOrOpenPortPicker,
    clearForBackdropClick,
    clearForCancelOrEscape,
    clearForReadOnly,
    clearActiveBundleOnly,
    setHoveredCableId
  };

  const connectingSourceRect = connectingSource
    ? getNodeEffectiveRect(connectingSource.nodeId)
    : null;
  const connectingSourceNode = connectingSource
    ? nodeMap.get(connectingSource.nodeId)
    : undefined;

  return {
    visibleCables,
    culledVisibleCables,
    cableBundleLayout,
    activeBundleInfo,
    culledBundles,
    staticNodeRectEntries,
    rasterCableMode,
    interactiveCableIds,
    isTransformingNodes,
    getCableGeometry,
    findRasterCableAtCoord,
    pendingConnection,
    setPendingConnection,
    reconnectingCable,
    draggingWaypoint,
    hoveredCableId,
    setHoveredCableId,
    activeBundleId,
    setActiveBundleId,
    collapsedBundleIds,
    setCollapsedBundleIds,
    editingCableLabel,
    setEditingCableLabel,
    openInlineCableLabelEditor,
    commitInlineCableLabel,
    initiateConnectionOrOpenPortPicker,
    handleDevicePortClick,
    handleToggleActiveBundle,
    handleSelectEdge,
    handleHoverCable,
    handleStartWaypointDrag,
    handleStartCableReconnect,
    connectingSourceRect,
    connectingSourceNode,
    bridge
  };
}

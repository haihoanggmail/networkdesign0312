import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CableTray,
  DiagramNode,
  MeasurementAnnotation,
  MeasurementToolType,
  MeasurementObjectAnchor,
  ProjectState,
  RackSide,
  Room,
  SelectionState,
  ServerRack
} from '../../../types/infrastructure';
import type { CADDocument, Point2D } from '../../../cad/core/CADTypes';
import type { CADUnderlaySnapResult } from '../../../cad/geometry/CADUnderlaySnap';
import type { CanvasTool } from '../../../store/useProjectStore';
import type { LastMeasureCapture } from '../../../store/slices/useUIStateSlice';
import { distancePx } from '../../../engineering/MeasurementEngine';
import { resolveMeasurementObjectAnchor } from '../../../engineering/MeasurementAnchorResolver';
import { snapMeasurementPoint } from '../../../engineering/MeasurementSnap';
import {
  CAMERA_FOV_SCALE_FACTOR,
  clampCameraFovDeg,
  clampCameraRangeMeters,
  clampWifiAngleDeg,
  clampWifiRadiusMeters,
  normalizeRotationDeg,
  signedAngularDiffDeg
} from '../../../utils/coverageUtils';
import {
  isNodeEffectivelyLocked,
  isRoomEffectivelyLocked,
  isTrayEffectivelyLocked
} from '../../../utils/layerPolicy';
import { getAssetUHeight } from '../../../utils/rackGeometry';
import { normalizeScalePxPerMeter } from '../../../utils/scaleUtils';
import type { AlignmentGuideLine } from '../../../utils/snapGuides';
import type { HoveredRackSubDeviceInfo } from '../RackSubDeviceTooltip';
import type {
  CadSnapHitState,
  CameraFovSessionState,
  DraggingRoomState,
  MeasureSessionState,
  ResizeHandleDir,
  ResizeSessionState,
  RotationDragSessionState,
  WifiResizeSessionState
} from '../canvasTypes';
import type { CanvasConnectionBridge } from './useCanvasConnection';
import {
  computeDraggedNodesStepWithSnap,
  computeRotatedResizeRect
} from './useCanvasDragMath';
import { useCanvasKeyboardShortcuts } from './useCanvasKeyboardShortcuts';
import { useCanvasRackDragDrop } from './useCanvasRackDragDrop';
import { useCanvasTouchAndContextMenu } from './useCanvasTouchAndContextMenu';

export function shouldTrackReactiveCursor(flags: {
  isDrawingRoom: boolean;
  activeTool: CanvasTool;
  trayDraftCount: number;
  hasMarquee: boolean;
  hasConnectingSource: boolean;
  hasReconnectingCable: boolean;
}): boolean {
  return (
    flags.isDrawingRoom ||
    flags.activeTool === 'measure' ||
    (flags.activeTool === 'tray' && flags.trayDraftCount > 0) ||
    flags.hasMarquee ||
    flags.hasConnectingSource ||
    flags.hasReconnectingCable
  );
}

export interface UseCanvasPointerInteractionsParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  project: ProjectState;
  selection: SelectionState;
  activeTool: CanvasTool;
  measureMode?: MeasurementToolType;
  cadUnderlayDoc?: CADDocument | null;
  calibrationPickRequest?: boolean;
  zoom: number;
  pan: { x: number; y: number };
  viewportSize: { w: number; h: number };
  connectingSource: { nodeId: string; portId?: string } | null;
  draggedPresetName?: string | null;
  isReadOnlyMode: boolean;
  isPanning: boolean;
  setIsPanning: React.Dispatch<React.SetStateAction<boolean>>;
  panStart: { x: number; y: number };
  setPanStart: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  touchPointersRef: React.MutableRefObject<Map<number, { x: number; y: number }>>;
  pinchStateRef: React.MutableRefObject<{
    dist: number;
    midX: number;
    midY: number;
    zoom: number;
    panX: number;
    panY: number;
  } | null>;
  clientToCanvasCoord: (clientX: number, clientY: number) => { x: number; y: number };
  snapToCadUnderlay: (point: Point2D, toleranceCanvasPx: number) => CADUnderlaySnapResult | null;
  cadUnderlayEnabled: boolean;
  nodeMap: Map<string, DiagramNode>;
  visibleNodes: DiagramNode[];
  visibleRackNodes: DiagramNode[];
  visibleDeviceNodes: DiagramNode[];
  visibleRooms: Room[];
  selectedNodeIds: string[];
  selectedNodeIdSet: Set<string>;
  groupBounds: Array<[string, { minX: number; minY: number; maxX: number; maxY: number; count: number }]>;
  resolveRackForNode: (rackNode: DiagramNode) => ServerRack | undefined;
  setShowBgMenu: React.Dispatch<React.SetStateAction<boolean>>;
  connectionBridgeRef: React.MutableRefObject<CanvasConnectionBridge | null>;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onToggleNodeSelection?: (nodeId: string) => void;
  onSelectMultipleNodes?: (nodeIds: string[]) => void;
  onBeginDragSnapshot?: () => void;
  onMoveNodesTransient?: (nodeIds: string[], dx: number, dy: number) => void;
  onSnapNodesAndCommitDrag?: (nodeIds: string[], options?: { snapX?: boolean; snapY?: boolean }) => void;
  onMoveNode: (nodeId: string, dx: number, dy: number) => void;
  onResizeNodeTransient?: (
    nodeId: string,
    rect: { x: number; y: number; width: number; height: number }
  ) => void;
  onSnapNodeResizeAndCommit?: (nodeId: string) => void;
  onMoveRoomTransient?: (roomId: string, dx: number, dy: number) => void;
  onResizeRoomTransient?: (
    roomId: string,
    rect: { x: number; y: number; width: number; height: number }
  ) => void;
  onSnapRoomAndCommit?: (roomId: string) => void;
  onUpdateNode?: (nodeId: string, partial: Partial<DiagramNode>) => void;
  onAddTextNode?: (x: number, y: number) => void;
  onSetTool?: (tool: CanvasTool) => void;
  onSetConnectingSource: (src: { nodeId: string; portId?: string } | null) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
  onOpenDeepInspect: (id: string) => void;
  onAddRoom: (room: Omit<Room, 'id'>) => void;
  onAddCableTray?: (tray: Omit<CableTray, 'id'>) => void;
  onMoveCableTrayVertexTransient?: (
    trayId: string,
    vertexIndex: number,
    pos: { x: number; y: number }
  ) => void;
  onMoveCableTrayTransient?: (trayId: string, dx: number, dy: number) => void;
  onSnapCableTrayAndCommit?: (trayId: string) => void;
  onDeleteSelected: () => void;
  onDropDevice: (presetName: string, x: number, y: number) => void;
  onDropDeviceIntoRack?: (
    presetName: string,
    rackId: string,
    preferredU: number,
    side?: RackSide
  ) => void;
  onAssignDeviceToRackSlot?: (
    rackId: string,
    assetId: string,
    preferredU: number,
    side?: RackSide
  ) => void;
  onUpdateWifiCoverageRadiusTransient?: (nodeId: string, radiusMeters: number) => void;
  onUpdateWifiCoverageTransient?: (
    nodeId: string,
    partial: { radiusMeters?: number; angleDeg?: number }
  ) => void;
  onUpdateCameraFovTransient?: (
    nodeId: string,
    partial: { fovAngle?: number; irDistanceMeters?: number }
  ) => void;
  onRotateNodesTransient?: (nodeIds: string[], rotationDeg: number) => void;
  onNudgeNodes?: (nodeIds: string[], dx: number, dy: number) => void;
  onMeasureCaptured?: (capture: LastMeasureCapture | null) => void;
  onAddMeasurementAnnotation?: (input: Omit<MeasurementAnnotation, 'id' | 'createdAt'>) => string;
}

export function useCanvasPointerInteractions({
  containerRef,
  project,
  selection,
  activeTool,
  measureMode = 'distance',
  cadUnderlayDoc,
  calibrationPickRequest = false,
  zoom,
  pan,
  viewportSize,
  connectingSource,
  draggedPresetName,
  isReadOnlyMode,
  isPanning,
  setIsPanning,
  panStart,
  setPanStart,
  touchPointersRef,
  pinchStateRef,
  clientToCanvasCoord,
  snapToCadUnderlay,
  cadUnderlayEnabled,
  nodeMap,
  visibleNodes,
  visibleRackNodes,
  visibleDeviceNodes,
  visibleRooms,
  selectedNodeIds,
  selectedNodeIdSet,
  groupBounds,
  resolveRackForNode,
  setShowBgMenu,
  connectionBridgeRef,
  onSelect,
  onToggleNodeSelection,
  onSelectMultipleNodes,
  onBeginDragSnapshot,
  onMoveNodesTransient,
  onSnapNodesAndCommitDrag,
  onMoveNode,
  onResizeNodeTransient,
  onSnapNodeResizeAndCommit,
  onMoveRoomTransient,
  onResizeRoomTransient,
  onSnapRoomAndCommit,
  onUpdateNode,
  onAddTextNode,
  onSetTool,
  onSetConnectingSource,
  onPanChange,
  onZoomChange,
  onOpenDeepInspect,
  onAddRoom,
  onAddCableTray,
  onMoveCableTrayVertexTransient,
  onMoveCableTrayTransient,
  onSnapCableTrayAndCommit,
  onDeleteSelected,
  onDropDevice,
  onDropDeviceIntoRack,
  onAssignDeviceToRackSlot,
  onUpdateWifiCoverageRadiusTransient,
  onUpdateWifiCoverageTransient,
  onUpdateCameraFovTransient,
  onRotateNodesTransient,
  onNudgeNodes,
  onMeasureCaptured,
  onAddMeasurementAnnotation
}: UseCanvasPointerInteractionsParams) {
  const activePointerIdRef = useRef<number | null>(null);
  const currentMouseCanvasRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [currentMouseCanvas, setCurrentMouseCanvas] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0
  });

  const [draggingNodeIds, setDraggingNodeIds] = useState<string[] | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuideLine[]>([]);
  const nodeDragSessionRef = useRef<{
    originClientX: number;
    originClientY: number;
    initialPositions: Map<string, { x: number; y: number }>;
  } | null>(null);

  const [resizingSession, setResizingSession] = useState<ResizeSessionState | null>(null);
  const [wifiResizeSession, setWifiResizeSession] = useState<WifiResizeSessionState | null>(null);
  const [cameraFovSession, setCameraFovSession] = useState<CameraFovSessionState | null>(null);
  const [rotationDragSession, setRotationDragSession] =
    useState<RotationDragSessionState | null>(null);
  const [draggingRoom, setDraggingRoom] = useState<DraggingRoomState | null>(null);

  const [hoveredRackSubDevice, setHoveredRackSubDevice] =
    useState<HoveredRackSubDeviceInfo | null>(null);
  const rackTooltipCloseTimerRef = useRef<number | null>(null);
  const clearRackTooltipTimer = useCallback(() => {
    if (rackTooltipCloseTimerRef.current !== null) {
      window.clearTimeout(rackTooltipCloseTimerRef.current);
      rackTooltipCloseTimerRef.current = null;
    }
  }, []);
  const handleHoverRackSubDevice = useCallback(
    (info: HoveredRackSubDeviceInfo | null) => {
      clearRackTooltipTimer();
      if (info) {
        setHoveredRackSubDevice(info);
      } else {
        rackTooltipCloseTimerRef.current = window.setTimeout(() => {
          setHoveredRackSubDevice(null);
          rackTooltipCloseTimerRef.current = null;
        }, 140);
      }
    },
    [clearRackTooltipTimer]
  );
  useEffect(() => clearRackTooltipTimer, [clearRackTooltipTimer]);

  const [iconPickerNodeId, setIconPickerNodeId] = useState<string | null>(null);
  const [iconPickerTab, setIconPickerTab] = useState<'icons' | 'isometric' | 'logos' | 'upload'>(
    'icons'
  );
  const [nodeIconUploadError, setNodeIconUploadError] = useState<string | null>(null);

  const [marqueeStart, setMarqueeStart] = useState<{ x: number; y: number } | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isDrawingRoom, setIsDrawingRoom] = useState(false);
  const [roomStartPos, setRoomStartPos] = useState<{ x: number; y: number } | null>(null);
  const [trayDraftPoints, setTrayDraftPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [draggingTrayVertex, setDraggingTrayVertex] = useState<{
    trayId: string;
    vertexIndex: number;
  } | null>(null);
  const [draggingTray, setDraggingTray] = useState<{
    trayId: string;
    lastClientX: number;
    lastClientY: number;
  } | null>(null);
  const [measureSession, setMeasureSession] = useState<MeasureSessionState | null>(null);
  const [cadSnapHit, setCadSnapHit] = useState<CadSnapHitState | null>(null);
  const [confirmToolbarDelete, setConfirmToolbarDelete] = useState<string | null>(null);

  const rackDragDrop = useCanvasRackDragDrop({
    containerRef,
    project,
    visibleRackNodes,
    draggedPresetName,
    isReadOnlyMode,
    zoom,
    cadUnderlayEnabled,
    clientToCanvasCoord,
    snapToCadUnderlay,
    resolveRackForNode,
    onDropDevice,
    onDropDeviceIntoRack,
    onUpdateNode
  });

  const effectiveMeasureMode: MeasurementToolType = calibrationPickRequest ? 'distance' : measureMode;
  const measureDownClientRef = useRef<Point2D | null>(null);
  const pickMeasurementObject = (target: EventTarget | null) => {
    const element = target instanceof Element ? target.closest('[data-measure-object][data-measure-id]') : null;
    const objectType = element?.getAttribute('data-measure-object');
    const objectId = element?.getAttribute('data-measure-id');
    if (!objectId || (objectType !== 'node' && objectType !== 'room')) return null;
    const anchor: MeasurementObjectAnchor = { objectType, objectId };
    const point = resolveMeasurementObjectAnchor({ nodes: visibleNodes, rooms: visibleRooms }, anchor);
    return point ? { anchor, point } : null;
  };

  useEffect(() => {
    if (activeTool !== 'tray') {
      setTrayDraftPoints([]);
    }
    if (activeTool !== 'measure') {
      setMeasureSession(null);
      setCadSnapHit(null);
    }
  }, [activeTool]);

  useEffect(() => {
    setMeasureSession(prev =>
      prev && prev.toolType !== effectiveMeasureMode ? null : prev
    );
  }, [effectiveMeasureMode]);

  const resolveMeasureSnap = useCallback(
    (coord: Point2D, orthoAnchor?: Point2D | null) => {
      const snapEnabled = project.settings.measureSnapEnabled ?? true;
      const res = snapMeasurementPoint({
        point: coord,
        zoom,
        snapEnabled,
        cadDoc: cadUnderlayEnabled ? cadUnderlayDoc : null,
        rooms: visibleRooms,
        nodes: visibleNodes,
        orthoAnchor,
        activeFloorId: project.activeFloorId
      });
      if (res.snapped && res.kind !== 'ortho') {
        setCadSnapHit({ point: res.point, mode: res.kind, labelVi: res.labelVi });
      } else {
        setCadSnapHit(null);
      }
      return res;
    },
    [
      cadUnderlayDoc,
      cadUnderlayEnabled,
      project.activeFloorId,
      project.settings.measureSnapEnabled,
      visibleNodes,
      visibleRooms,
      zoom
    ]
  );

  const emitLockedMeasurementCapture = useCallback(
    (toolType: MeasurementToolType, points: Point2D[]) => {
      if (!onMeasureCaptured || points.length < 2) return;
      const pixelDistance =
        toolType === 'x_delta'
          ? Math.abs(points[points.length - 1].x - points[0].x)
          : toolType === 'y_delta'
          ? Math.abs(points[points.length - 1].y - points[0].y)
          : distancePx(points[0], points[1]);
      onMeasureCaptured({
        points,
        toolType,
        pixelDistance
      });
    },
    [onMeasureCaptured]
  );

  const popMeasureVertex = useCallback(() => {
    setMeasureSession(prev => {
      if (!prev || prev.locked) return prev;
      if (prev.points.length <= 1) return null;
      return {
        ...prev,
        points: prev.points.slice(0, -1)
      };
    });
  }, []);

  const commitMeasureDraft = useCallback(
    (overridePoints?: Point2D[]) => {
      setMeasureSession(prev => {
        if (!prev) return null;
        if (prev.toolType === 'object_distance' && (prev.anchors?.length !== 2 || !prev.locked)) return prev;
        const pts = overridePoints ?? prev.points;
        const minPts = prev.toolType === 'area' || prev.toolType === 'angle' ? 3 : 2;
        if (pts.length < minPts) return prev;
        emitLockedMeasurementCapture(prev.toolType, pts);
        setCadSnapHit(null);
        return {
          ...prev,
          points: pts,
          current: pts[pts.length - 1],
          locked: true
        };
      });
    },
    [emitLockedMeasurementCapture]
  );

  const clearMeasureDraft = useCallback(() => {
    setMeasureSession(null);
    setCadSnapHit(null);
  }, []);

  const saveMeasureSessionAsAnnotation = useCallback(
    (labelPrefix?: string): string | null => {
      if (isReadOnlyMode || !measureSession?.locked || !onAddMeasurementAnnotation) {
        return null;
      }
      const minPts =
        measureSession.toolType === 'area' || measureSession.toolType === 'angle' ? 3 : 2;
      if (measureSession.points.length < minPts) return null;
      const newId = onAddMeasurementAnnotation({
        floorId: project.activeFloorId || undefined,
        toolType: measureSession.toolType,
        source: 'network_canvas',
        points: measureSession.points,
        ...(measureSession.anchors ? { anchors: measureSession.anchors } : {}),
        unit: project.settings.unit || 'm',
        ...(labelPrefix && labelPrefix.trim() ? { labelPrefix: labelPrefix.trim() } : {})
      });
      setMeasureSession(null);
      setCadSnapHit(null);
      return newId;
    },
    [
      isReadOnlyMode,
      measureSession,
      onAddMeasurementAnnotation,
      project.activeFloorId,
      project.settings.unit
    ]
  );

  const commitTrayDraft = useCallback(
    (overridePoints?: Array<{ x: number; y: number }>) => {
      const pts = overridePoints ?? trayDraftPoints;
      if (pts.length >= 2 && onAddCableTray) {
        onAddCableTray({
          name: `Máng cáp #${(project.cableTrays?.length || 0) + 1}`,
          floorId: project.activeFloorId || undefined,
          kind: project.activeMode === 'electrical' ? 'power_tray' : 'network_tray',
          widthPx: 18,
          points: pts
        });
      }
      setTrayDraftPoints([]);
    },
    [
      onAddCableTray,
      project.activeFloorId,
      project.activeMode,
      project.cableTrays?.length,
      trayDraftPoints
    ]
  );

  useEffect(() => {
    if (isReadOnlyMode) {
      setIconPickerNodeId(null);
      setConfirmToolbarDelete(null);
      setDraggingNodeIds(null);
      setResizingSession(null);
      setWifiResizeSession(null);
      setDraggingRoom(null);
      setDraggingTrayVertex(null);
      setDraggingTray(null);
      setTrayDraftPoints([]);
      setIsDrawingRoom(false);
      setShowBgMenu(false);
      connectionBridgeRef.current?.clearForReadOnly();
    }
  }, [isReadOnlyMode, setShowBgMenu, connectionBridgeRef]);

  useEffect(() => {
    setConfirmToolbarDelete(null);
    if (iconPickerNodeId && (selection.type !== 'node' || selection.id !== iconPickerNodeId)) {
      setIconPickerNodeId(null);
      setNodeIconUploadError(null);
    }
  }, [iconPickerNodeId, selection.type, selection.id]);

  const cancelAllTransientSessions = useCallback(() => {
    onSetConnectingSource(null);
    setIsDrawingRoom(false);
    setRoomStartPos(null);
    setTrayDraftPoints([]);
    setDraggingTrayVertex(null);
    setDraggingTray(null);
    setMeasureSession(null);
    setMarqueeStart(null);
    rackDragDrop.setDraggingRackDevice(null);
    rackDragDrop.setRackDropPreview(null);
    setAlignmentGuides([]);
    nodeDragSessionRef.current = null;
    setShowBgMenu(false);
    setIconPickerNodeId(null);
    setResizingSession(null);
    setWifiResizeSession(null);
    setCameraFovSession(null);
    setRotationDragSession(null);
    setDraggingRoom(null);
    setCadSnapHit(null);
    connectionBridgeRef.current?.clearForCancelOrEscape();
  }, [connectionBridgeRef, onSetConnectingSource, rackDragDrop, setShowBgMenu]);

  const clearTouchMenuRef = useRef<(() => void) | null>(null);

  const { isSpacePressed } = useCanvasKeyboardShortcuts({
    isReadOnlyMode,
    activeTool,
    trayDraftCount: trayDraftPoints.length,
    measureDraftCount: measureSession && !measureSession.locked ? measureSession.points.length : 0,
    selectedNodeIds,
    nodeMap,
    projectSettings: project.settings,
    projectAssets: project.assets,
    onDeleteSelected,
    onNudgeNodes,
    onCommitTrayDraft: () => commitTrayDraft(),
    onPopMeasureVertex: popMeasureVertex,
    onCommitMeasureDraft: () => commitMeasureDraft(),
    onEscapeAll: () => {
      cancelAllTransientSessions();
      clearTouchMenuRef.current?.();
    },
    onSelect
  });

  const handleCancelForMultiTouch = useCallback(() => {
    setDraggingNodeIds(null);
    nodeDragSessionRef.current = null;
    setAlignmentGuides([]);
    setMarqueeStart(null);
    setDraggingRoom(null);
    setResizingSession(null);
    setWifiResizeSession(null);
    setCameraFovSession(null);
    setRotationDragSession(null);
    connectionBridgeRef.current?.clearForCancelOrEscape();
  }, [connectionBridgeRef]);

  const handleCancelForLongPressDrag = useCallback(() => {
    setDraggingNodeIds(null);
    nodeDragSessionRef.current = null;
    setAlignmentGuides([]);
  }, []);

  const handleClearRackTooltipForContextMenu = useCallback(() => {
    setHoveredRackSubDevice(null);
  }, []);

  const touchMenu = useCanvasTouchAndContextMenu({
    containerRef,
    viewportSize,
    pan,
    zoom,
    allNodes: project.nodes,
    selectedNodeIds,
    selectedNodeIdSet,
    touchPointersRef,
    pinchStateRef,
    connectionBridgeRef,
    clientToCanvasCoord,
    onSelect,
    onClearRackTooltip: handleClearRackTooltipForContextMenu,
    onCancelForMultiTouch: handleCancelForMultiTouch,
    onCancelForLongPressDrag: handleCancelForLongPressDrag
  });

  clearTouchMenuRef.current = () => touchMenu.setTouchContextMenu(null);

  // Sync cancel-all touch menu clearing on Escape safely without circular declaration
  const cancelAllWithMenu = useCallback(() => {
    cancelAllTransientSessions();
    touchMenu.setTouchContextMenu(null);
  }, [cancelAllTransientSessions, touchMenu]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && touchPointersRef.current.size >= 2) {
      return;
    }
    if (activePointerIdRef.current !== null && e.pointerType === 'touch') return;
    activePointerIdRef.current = e.pointerId;
    touchMenu.setTouchContextMenu(null);

    const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
    if (
      e.button === 1 ||
      isSpacePressed.current ||
      (isPrimary && (e.altKey || activeTool === 'pan' || (isReadOnlyMode && activeTool !== 'measure')))
    ) {
      const targetTag = (e.target as HTMLElement).tagName;
      const isCanvasBackdrop =
        e.target === containerRef.current ||
        targetTag === 'svg' ||
        (e.target as HTMLElement).getAttribute('data-canvas-bg') === 'true';

      if (isReadOnlyMode && isPrimary && isCanvasBackdrop) {
        setShowBgMenu(false);
        connectionBridgeRef.current?.clearActiveBundleOnly();
        onSelect('canvas');
      }
      clearRackTooltipTimer();
      setHoveredRackSubDevice(null);
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      return;
    }

    if (!isPrimary) return;

    const canvasCoord = clientToCanvasCoord(e.clientX, e.clientY);
    currentMouseCanvasRef.current = canvasCoord;

    if (activeTool === 'measure') {
      measureDownClientRef.current = { x: e.clientX, y: e.clientY };
      if (effectiveMeasureMode === 'object_distance') {
        const hit = pickMeasurementObject(e.target);
        if (!hit) return;
        const first = measureSession && !measureSession.locked && measureSession.toolType === effectiveMeasureMode ? measureSession : null;
        if (!first) {
          setMeasureSession({ toolType: effectiveMeasureMode, points: [hit.point], current: hit.point, locked: false, anchors: [hit.anchor], objectPreviewValid: false });
        } else if (first.anchors?.[0] && (first.anchors[0].objectId !== hit.anchor.objectId || first.anchors[0].objectType !== hit.anchor.objectType)) {
          const finalPts = [first.points[0], hit.point];
          setMeasureSession({ ...first, points: finalPts, current: hit.point, locked: true, anchors: [first.anchors[0], hit.anchor] });
          emitLockedMeasurementCapture(effectiveMeasureMode, finalPts);
        }
        return;
      }
      const activeAnchor =
        e.shiftKey && measureSession && !measureSession.locked && measureSession.points.length > 0
          ? measureSession.points[measureSession.points.length - 1]
          : null;
      const snapRes = resolveMeasureSnap(canvasCoord, activeAnchor);
      const pt = snapRes.point;

      if (!measureSession || measureSession.locked || measureSession.toolType !== effectiveMeasureMode) {
        setMeasureSession({
          toolType: effectiveMeasureMode,
          points: [pt],
          current: pt,
          locked: false,
          snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
        });
        return;
      }

      if (effectiveMeasureMode === 'polyline' || effectiveMeasureMode === 'area') {
        const lastPt = measureSession.points[measureSession.points.length - 1];
        const minTotal = effectiveMeasureMode === 'area' ? 3 : 2;
        if (e.detail >= 2 && measureSession.points.length >= 1) {
          const finalPts =
            lastPt && distancePx(lastPt, pt) > 4
              ? [...measureSession.points, pt]
              : measureSession.points;
          if (finalPts.length >= minTotal) {
            setMeasureSession({
              toolType: effectiveMeasureMode,
              points: finalPts,
              current: finalPts[finalPts.length - 1],
              locked: true,
              snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
            });
            emitLockedMeasurementCapture(effectiveMeasureMode, finalPts);
            setCadSnapHit(null);
          }
          return;
        }
        if (!lastPt || distancePx(lastPt, pt) > 1e-9) {
          setMeasureSession({
            ...measureSession,
            points: [...measureSession.points, pt],
            current: pt,
            snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
          });
        }
        return;
      }

      if (effectiveMeasureMode === 'angle') {
        const lastPt = measureSession.points[measureSession.points.length - 1];
        if (lastPt && distancePx(lastPt, pt) <= 1e-9) return;
        const nextPts = [...measureSession.points, pt];
        if (nextPts.length >= 3) {
          const finalPts = nextPts.slice(0, 3);
          setMeasureSession({
            toolType: 'angle',
            points: finalPts,
            current: finalPts[2],
            locked: true,
            snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
          });
          emitLockedMeasurementCapture('angle', finalPts);
          setCadSnapHit(null);
        } else {
          setMeasureSession({
            ...measureSession,
            points: nextPts,
            current: pt,
            snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
          });
        }
        return;
      }

      // 2-point modes click-click completion (distance, x_delta, y_delta, dimension)
      const startPt = measureSession.points[0];
      if (distancePx(startPt, pt) > 1e-9) {
        const finalPts = [startPt, pt];
        setMeasureSession({
          toolType: effectiveMeasureMode,
          points: finalPts,
          current: pt,
          locked: true,
          snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
        });
        emitLockedMeasurementCapture(effectiveMeasureMode, finalPts);
        setCadSnapHit(null);
      }
      return;
    }

    if (!isReadOnlyMode && activeTool === 'text' && onAddTextNode) {
      onAddTextNode(canvasCoord.x, canvasCoord.y);
      onSetTool?.('select');
      return;
    }

    if (!isReadOnlyMode && activeTool === 'room') {
      setIsDrawingRoom(true);
      setRoomStartPos(canvasCoord);
      setCurrentMouseCanvas(canvasCoord);
      return;
    }

    if (!isReadOnlyMode && activeTool === 'tray') {
      const cadHit =
        cadUnderlayEnabled && project.settings.snapToGrid
          ? snapToCadUnderlay(canvasCoord, 10 / Math.max(0.5, zoom))
          : null;
      const snapStep = project.settings.snapToGrid
        ? Math.max(5, Math.round((project.settings.gridSize || 20) / 2))
        : 1;
      const snappedPt = cadHit
        ? { x: cadHit.point.x, y: cadHit.point.y }
        : {
            x: Math.round(canvasCoord.x / snapStep) * snapStep,
            y: Math.round(canvasCoord.y / snapStep) * snapStep
          };
      setCadSnapHit(
        cadHit ? { point: cadHit.point, mode: cadHit.mode, labelVi: cadHit.labelVi } : null
      );
      if (e.detail >= 2 && trayDraftPoints.length >= 1) {
        const last = trayDraftPoints[trayDraftPoints.length - 1];
        const finalPts =
          Math.hypot(snappedPt.x - last.x, snappedPt.y - last.y) > 6
            ? [...trayDraftPoints, snappedPt]
            : trayDraftPoints;
        commitTrayDraft(finalPts);
        setCadSnapHit(null);
      } else {
        setTrayDraftPoints(prev => [...prev, snappedPt]);
        setCurrentMouseCanvas(snappedPt);
      }
      return;
    }

    const targetTag = (e.target as HTMLElement).tagName;
    const isCanvasBackdrop =
      e.target === containerRef.current ||
      targetTag === 'svg' ||
      (e.target as HTMLElement).getAttribute('data-canvas-bg') === 'true';

    if (isCanvasBackdrop) {
      setShowBgMenu(false);
      setIconPickerNodeId(null);
      setConfirmToolbarDelete(null);
      connectionBridgeRef.current?.clearForBackdropClick();
      if (connectingSource) {
        onSetConnectingSource(null);
        return;
      }
      const conn = connectionBridgeRef.current;
      if (conn?.rasterCableMode) {
        const hitCable = conn.findRasterCableAtCoord(canvasCoord.x, canvasCoord.y);
        if (hitCable) {
          onSelect('edge', hitCable.id);
          return;
        }
      }
      if (activeTool === 'select') {
        setMarqueeStart(canvasCoord);
        setCurrentMouseCanvas(canvasCoord);
      }
      onSelect('canvas');
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && touchPointersRef.current.has(e.pointerId)) {
      touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchMenu.longPressOriginRef.current) {
        const moveDist = Math.hypot(
          e.clientX - touchMenu.longPressOriginRef.current.x,
          e.clientY - touchMenu.longPressOriginRef.current.y
        );
        if (moveDist > 8) {
          touchMenu.clearLongPressTimer();
        }
      }
      if (touchPointersRef.current.size >= 2 && pinchStateRef.current) {
        const pts = Array.from(touchPointersRef.current.values());
        const p1 = pts[0];
        const p2 = pts[1];
        const nextDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const nextMidX = (p1.x + p2.x) / 2;
        const nextMidY = (p1.y + p2.y) / 2;
        const start = pinchStateRef.current;
        const scale = nextDist / start.dist;
        const nextZoom = Math.min(3.0, Math.max(0.02, start.zoom * scale));

        const rect = containerRef.current?.getBoundingClientRect();
        const originLocalX = rect ? start.midX - rect.left : start.midX;
        const originLocalY = rect ? start.midY - rect.top : start.midY;
        const worldMidX = (originLocalX - start.panX) / start.zoom;
        const worldMidY = (originLocalY - start.panY) / start.zoom;
        const nextLocalX = rect ? nextMidX - rect.left : nextMidX;
        const nextLocalY = rect ? nextMidY - rect.top : nextMidY;

        const clampedZoom = Number(nextZoom.toFixed(3));
        onZoomChange(clampedZoom);
        onPanChange({
          x: nextLocalX - worldMidX * clampedZoom,
          y: nextLocalY - worldMidY * clampedZoom
        });
        return;
      }
    }

    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current &&
      e.pointerType === 'touch'
    ) {
      return;
    }

    const canvasCoord = clientToCanvasCoord(e.clientX, e.clientY);
    currentMouseCanvasRef.current = canvasCoord;
    const conn = connectionBridgeRef.current;

    // Performance guard: only update reactive mouse coordinates when a rubber-band SVG preview needs it.
    if (
      shouldTrackReactiveCursor({
        isDrawingRoom,
        activeTool,
        trayDraftCount: trayDraftPoints.length,
        hasMarquee: Boolean(marqueeStart),
        hasConnectingSource: Boolean(connectingSource),
        hasReconnectingCable: Boolean(conn?.hasReconnectingCable)
      })
    ) {
      setCurrentMouseCanvas(canvasCoord);
    }

    if (isPanning) {
      onPanChange({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
      return;
    }

    if (activeTool === 'measure') {
      if (effectiveMeasureMode === 'object_distance') {
        const hit = pickMeasurementObject(e.target);
        if (measureSession && !measureSession.locked) {
          setMeasureSession(prev => prev && !prev.locked ? { ...prev, current: hit?.point ?? prev.points[0], objectPreviewValid: Boolean(hit && (hit.anchor.objectId !== prev.anchors?.[0]?.objectId || hit.anchor.objectType !== prev.anchors?.[0]?.objectType)) } : prev);
        }
        return;
      }
      const orthoAnchor =
        e.shiftKey && measureSession && !measureSession.locked && measureSession.points.length > 0
          ? measureSession.points[measureSession.points.length - 1]
          : null;
      const snapRes = resolveMeasureSnap(canvasCoord, orthoAnchor);
      if (measureSession && !measureSession.locked) {
        setMeasureSession(prev =>
          prev && !prev.locked
            ? {
                ...prev,
                current: snapRes.point,
                snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
              }
            : prev
        );
      }
      return;
    }

    if (isReadOnlyMode) return;

    if (resizingSession) {
      const nextRect = computeRotatedResizeRect({
        initialRect: resizingSession.initialRect,
        handle: resizingSession.handle,
        deltaClientX: e.clientX - resizingSession.originClientX,
        deltaClientY: e.clientY - resizingSession.originClientY,
        zoom,
        rotationDeg: resizingSession.rotationDeg,
        minW: resizingSession.minW,
        minH: resizingSession.minH,
        preserveAspect: e.shiftKey
      });
      setResizingSession(prev => (prev ? { ...prev, currentRect: nextRect } : null));
      if (resizingSession.targetKind === 'node') {
        onResizeNodeTransient?.(resizingSession.targetId, nextRect);
      } else {
        onResizeRoomTransient?.(resizingSession.targetId, nextRect);
      }
      return;
    }

    if (rotationDragSession) {
      const rawAngle =
        (Math.atan2(
          canvasCoord.y - rotationDragSession.centerY,
          canvasCoord.x - rotationDragSession.centerX
        ) *
          180) /
          Math.PI +
        90;
      const stepped = e.shiftKey ? Math.round(rawAngle / 15) * 15 : Math.round(rawAngle);
      const nextDeg = normalizeRotationDeg(stepped);
      setRotationDragSession(prev => (prev ? { ...prev, currentDeg: nextDeg } : null));
      if (onRotateNodesTransient) {
        onRotateNodesTransient([rotationDragSession.nodeId], nextDeg);
      } else {
        onUpdateNode?.(rotationDragSession.nodeId, { rotation: nextDeg });
      }
      return;
    }

    if (cameraFovSession) {
      if (cameraFovSession.mode === 'range') {
        const distPx = Math.hypot(
          canvasCoord.x - cameraFovSession.centerX,
          canvasCoord.y - cameraFovSession.centerY
        );
        const scale = normalizeScalePxPerMeter(project.settings.scale);
        const rawMeters = distPx / Math.max(0.01, scale * CAMERA_FOV_SCALE_FACTOR);
        const stepPrecision = e.ctrlKey ? 1 : 0.5;
        const nextMeters = clampCameraRangeMeters(
          Math.round(rawMeters / stepPrecision) * stepPrecision
        );
        setCameraFovSession(prev => (prev ? { ...prev, currentRangeMeters: nextMeters } : null));
        onUpdateCameraFovTransient?.(cameraFovSession.nodeId, { irDistanceMeters: nextMeters });
      } else {
        const pointerAngleDeg =
          (Math.atan2(
            canvasCoord.y - cameraFovSession.centerY,
            canvasCoord.x - cameraFovSession.centerX
          ) *
            180) /
          Math.PI;
        const halfDiff = Math.abs(
          signedAngularDiffDeg(cameraFovSession.nodeRotationDeg, pointerAngleDeg)
        );
        const rawFov = halfDiff * 2;
        const nextFov = clampCameraFovDeg(
          e.shiftKey ? Math.round(rawFov / 5) * 5 : Math.round(rawFov)
        );
        setCameraFovSession(prev => (prev ? { ...prev, currentFovAngle: nextFov } : null));
        onUpdateCameraFovTransient?.(cameraFovSession.nodeId, { fovAngle: nextFov });
      }
      return;
    }

    if (wifiResizeSession) {
      if (wifiResizeSession.mode === 'radius') {
        const distPx = Math.hypot(
          canvasCoord.x - wifiResizeSession.centerX,
          canvasCoord.y - wifiResizeSession.centerY
        );
        const scale = normalizeScalePxPerMeter(project.settings.scale);
        const rawMeters = distPx / scale;
        const stepPrecision = e.ctrlKey ? 1 : 0.5;
        const nextMeters = clampWifiRadiusMeters(
          Math.round(rawMeters / stepPrecision) * stepPrecision
        );
        setWifiResizeSession(prev => (prev ? { ...prev, currentMeters: nextMeters } : null));
        if (onUpdateWifiCoverageTransient) {
          onUpdateWifiCoverageTransient(wifiResizeSession.nodeId, { radiusMeters: nextMeters });
        } else {
          onUpdateWifiCoverageRadiusTransient?.(wifiResizeSession.nodeId, nextMeters);
        }
      } else {
        const pointerAngleDeg =
          (Math.atan2(
            canvasCoord.y - wifiResizeSession.centerY,
            canvasCoord.x - wifiResizeSession.centerX
          ) *
            180) /
          Math.PI;
        const halfDiff = Math.abs(
          signedAngularDiffDeg(wifiResizeSession.nodeRotationDeg, pointerAngleDeg)
        );
        const rawAngle = halfDiff * 2;
        const nextAngle = clampWifiAngleDeg(
          e.shiftKey ? Math.round(rawAngle / 15) * 15 : Math.round(rawAngle)
        );
        setWifiResizeSession(prev => (prev ? { ...prev, currentAngleDeg: nextAngle } : null));
        onUpdateWifiCoverageTransient?.(wifiResizeSession.nodeId, { angleDeg: nextAngle });
      }
      return;
    }

    if (draggingRoom) {
      const dx = (e.clientX - draggingRoom.lastClientX) / zoom;
      const dy = (e.clientY - draggingRoom.lastClientY) / zoom;
      onMoveRoomTransient?.(draggingRoom.roomId, dx, dy);
      setDraggingRoom(prev =>
        prev ? { ...prev, lastClientX: e.clientX, lastClientY: e.clientY } : null
      );
      return;
    }

    if (draggingTrayVertex && onMoveCableTrayVertexTransient) {
      const cadHit =
        cadUnderlayEnabled && project.settings.snapToGrid
          ? snapToCadUnderlay(canvasCoord, 10 / Math.max(0.5, zoom))
          : null;
      if (cadHit) {
        setCadSnapHit({ point: cadHit.point, mode: cadHit.mode, labelVi: cadHit.labelVi });
        onMoveCableTrayVertexTransient(draggingTrayVertex.trayId, draggingTrayVertex.vertexIndex, {
          x: cadHit.point.x,
          y: cadHit.point.y
        });
      } else {
        if (cadSnapHit) setCadSnapHit(null);
        const snap = project.settings.snapToGrid
          ? Math.max(5, Math.round((project.settings.gridSize || 20) / 2))
          : 1;
        onMoveCableTrayVertexTransient(draggingTrayVertex.trayId, draggingTrayVertex.vertexIndex, {
          x: Math.round(canvasCoord.x / snap) * snap,
          y: Math.round(canvasCoord.y / snap) * snap
        });
      }
      return;
    }

    if (draggingTray && onMoveCableTrayTransient) {
      const dx = (e.clientX - draggingTray.lastClientX) / zoom;
      const dy = (e.clientY - draggingTray.lastClientY) / zoom;
      onMoveCableTrayTransient(draggingTray.trayId, dx, dy);
      setDraggingTray(prev =>
        prev ? { ...prev, lastClientX: e.clientX, lastClientY: e.clientY } : null
      );
      return;
    }

    if (conn?.hasDraggingWaypoint) {
      const cadHit =
        cadUnderlayEnabled && project.settings.snapToGrid
          ? snapToCadUnderlay(canvasCoord, 10 / Math.max(0.5, zoom))
          : null;
      if (cadHit) {
        setCadSnapHit({ point: cadHit.point, mode: cadHit.mode, labelVi: cadHit.labelVi });
      } else if (cadSnapHit) {
        setCadSnapHit(null);
      }
      conn.handleWaypointPointerMove(canvasCoord, cadHit);
      return;
    }

    if (conn?.hasReconnectingCable) {
      conn.handleReconnectPointerMove(canvasCoord);
      return;
    }

    if (rackDragDrop.draggingRackDevice) {
      const movedDist = Math.hypot(
        canvasCoord.x - rackDragDrop.draggingRackDevice.startX,
        canvasCoord.y - rackDragDrop.draggingRackDevice.startY
      );
      rackDragDrop.setDraggingRackDevice(prev =>
        prev
          ? {
              ...prev,
              currentX: canvasCoord.x,
              currentY: canvasCoord.y,
              hasMoved: prev.hasMoved || movedDist > 4
            }
          : null
      );
      const hit = rackDragDrop.hitTestRackSlot(
        canvasCoord.x,
        canvasCoord.y,
        rackDragDrop.draggingRackDevice.uHeight,
        rackDragDrop.draggingRackDevice.assetId
      );
      rackDragDrop.setRackDropPreview(hit);
      return;
    }

    if (draggingNodeIds && draggingNodeIds.length > 0) {
      const session = nodeDragSessionRef.current;
      let stepDx = (e.clientX - dragStartPos.x) / zoom;
      let stepDy = (e.clientY - dragStartPos.y) / zoom;

      if (session && session.initialPositions.size > 0) {
        const snapOutcome = computeDraggedNodesStepWithSnap({
          draggingNodeIds,
          nodeMap,
          initialPositions: session.initialPositions,
          rawTotalDx: (e.clientX - session.originClientX) / zoom,
          rawTotalDy: (e.clientY - session.originClientY) / zoom,
          fallbackStepDx: stepDx,
          fallbackStepDy: stepDy,
          visibleNodes,
          visibleRooms,
          groupBounds,
          guideLines: project.settings.guideLines,
          activeFloorId: project.activeFloorId,
          zoom,
          cadUnderlayEnabled,
          snapToGrid: Boolean(project.settings.snapToGrid),
          snapToCadUnderlay
        });
        stepDx = snapOutcome.stepDx;
        stepDy = snapOutcome.stepDy;
        setAlignmentGuides(snapOutcome.guides);
        if (snapOutcome.cadHit) {
          setCadSnapHit({
            point: snapOutcome.cadHit.point,
            mode: snapOutcome.cadHit.mode,
            labelVi: snapOutcome.cadHit.labelVi
          });
        } else if (cadSnapHit) {
          setCadSnapHit(null);
        }
      }

      if (onMoveNodesTransient) {
        onMoveNodesTransient(draggingNodeIds, stepDx, stepDy);
      } else if (draggingNodeIds.length === 1) {
        onMoveNode(draggingNodeIds[0], stepDx, stepDy);
      }
      setDragStartPos({ x: e.clientX, y: e.clientY });

      if (draggingNodeIds.length === 1) {
        const draggedNode = nodeMap.get(draggingNodeIds[0]);
        if (draggedNode && draggedNode.type !== 'rack' && draggedNode.assetId) {
          const asset = project.assets[draggedNode.assetId];
          if (asset && !['rack', 'cloud', 'telecom_tower'].includes(asset.category)) {
            const uH = getAssetUHeight(asset);
            const hit = rackDragDrop.hitTestRackSlot(canvasCoord.x, canvasCoord.y, uH, asset.id);
            rackDragDrop.setRackDropPreview(hit);
          }
        }
      }

      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const margin = 36;
        let edgePanX = 0;
        let edgePanY = 0;
        if (e.clientX - rect.left < margin) edgePanX = 10;
        else if (rect.right - e.clientX < margin) edgePanX = -10;
        if (e.clientY - rect.top < margin) edgePanY = 10;
        else if (rect.bottom - e.clientY < margin) edgePanY = -10;
        if (edgePanX !== 0 || edgePanY !== 0) {
          onPanChange({ x: pan.x + edgePanX, y: pan.y + edgePanY });
        }
      }
      return;
    }

    if (
      conn?.rasterCableMode &&
      !marqueeStart &&
      !draggingRoom &&
      !conn.hasDraggingWaypoint &&
      !conn.hasReconnectingCable &&
      !rackDragDrop.draggingRackDevice &&
      !wifiResizeSession &&
      !cameraFovSession &&
      !rotationDragSession &&
      !isDrawingRoom
    ) {
      const targetEl = e.target as HTMLElement | null;
      const isBackdropHit =
        e.target === containerRef.current ||
        targetEl?.tagName === 'svg' ||
        targetEl?.getAttribute('data-canvas-bg') === 'true';
      if (isBackdropHit) {
        const hitCable = conn.findRasterCableAtCoord(canvasCoord.x, canvasCoord.y);
        conn.setHoveredCableId(prev => {
          const nextId = hitCable ? hitCable.id : null;
          return prev === nextId ? prev : nextId;
        });
      }
    }
  };

  const finishPointerInteraction = (clientX: number, clientY: number, shiftKey = false) => {
    activePointerIdRef.current = null;
    const canvasCoord = clientToCanvasCoord(clientX, clientY);
    currentMouseCanvasRef.current = canvasCoord;

    if (isPanning) {
      setIsPanning(false);
      measureDownClientRef.current = null;
      if (activeTool === 'measure') return;
    }

    const measureDownClient = measureDownClientRef.current;
    measureDownClientRef.current = null;
    if (activeTool === 'measure' && measureSession && !measureSession.locked) {
      const isTwoPointTool =
        measureSession.toolType === 'distance' ||
        measureSession.toolType === 'x_delta' ||
        measureSession.toolType === 'y_delta' ||
        measureSession.toolType === 'dimension';
      if (isTwoPointTool && measureSession.points.length === 1) {
        const startPt = measureSession.points[0];
        const snapRes = resolveMeasureSnap(canvasCoord, shiftKey ? startPt : null);
        const finalPt = snapRes.point;
        const distPx = distancePx(startPt, finalPt);
        // Drag-to-measure commits on pointer up if dragged >= 12px; quick click stays open for second click
        if (measureDownClient && Math.hypot(clientX - measureDownClient.x, clientY - measureDownClient.y) >= 12 && distPx > 1e-9) {
          const finalPts = [startPt, finalPt];
          setMeasureSession({
            toolType: measureSession.toolType,
            points: finalPts,
            current: finalPt,
            locked: true,
            snapLabelVi: snapRes.snapped ? snapRes.labelVi : undefined
          });
          emitLockedMeasurementCapture(measureSession.toolType, finalPts);
          setCadSnapHit(null);
        }
      }
      return;
    }

    if (resizingSession) {
      if (resizingSession.targetKind === 'node') {
        onSnapNodeResizeAndCommit?.(resizingSession.targetId);
      } else {
        onSnapRoomAndCommit?.(resizingSession.targetId);
      }
      setResizingSession(null);
      return;
    }

    if (rotationDragSession) {
      setRotationDragSession(null);
      onSnapNodesAndCommitDrag?.([]);
      return;
    }

    if (cameraFovSession) {
      setCameraFovSession(null);
      onSnapNodesAndCommitDrag?.([]);
      return;
    }

    if (wifiResizeSession) {
      setWifiResizeSession(null);
      onSnapNodesAndCommitDrag?.([]);
      return;
    }

    if (draggingRoom) {
      onSnapRoomAndCommit?.(draggingRoom.roomId);
      setDraggingRoom(null);
      return;
    }

    if (draggingTrayVertex) {
      setCadSnapHit(null);
      onSnapCableTrayAndCommit?.(draggingTrayVertex.trayId);
      setDraggingTrayVertex(null);
      return;
    }

    if (draggingTray) {
      onSnapCableTrayAndCommit?.(draggingTray.trayId);
      setDraggingTray(null);
      return;
    }

    const conn = connectionBridgeRef.current;
    if (conn?.hasDraggingWaypoint) {
      setCadSnapHit(null);
      conn.finishWaypointDrag();
      return;
    }

    if (conn?.hasReconnectingCable) {
      conn.finishReconnect(canvasCoord);
      return;
    }

    if (marqueeStart) {
      const rx = Math.min(marqueeStart.x, canvasCoord.x);
      const ry = Math.min(marqueeStart.y, canvasCoord.y);
      const rw = Math.abs(canvasCoord.x - marqueeStart.x);
      const rh = Math.abs(canvasCoord.y - marqueeStart.y);
      setMarqueeStart(null);

      if (rw > 8 && rh > 8 && onSelectMultipleNodes) {
        const hitIds = visibleDeviceNodes
          .filter(
            n => n.x + n.width >= rx && n.x <= rx + rw && n.y + n.height >= ry && n.y <= ry + rh
          )
          .map(n => n.id);
        if (hitIds.length > 0) {
          onSelectMultipleNodes(hitIds);
        }
      }
      return;
    }

    if (rackDragDrop.draggingRackDevice) {
      const draggedRackDev = rackDragDrop.draggingRackDevice;
      if (draggedRackDev.hasMoved) {
        const hit = rackDragDrop.hitTestRackSlot(
          canvasCoord.x,
          canvasCoord.y,
          draggedRackDev.uHeight,
          draggedRackDev.assetId
        );
        if (hit && hit.valid && onAssignDeviceToRackSlot) {
          onAssignDeviceToRackSlot(hit.rackId, draggedRackDev.assetId, hit.startU, hit.side);
        }
      } else {
        const linkedNode = project.nodes.find(n => n.assetId === draggedRackDev.assetId);
        if (linkedNode) {
          onSelect('node', linkedNode.id);
        } else {
          onSelect('rack', draggedRackDev.sourceRackId);
        }
      }
      rackDragDrop.setDraggingRackDevice(null);
      rackDragDrop.setRackDropPreview(null);
      return;
    }

    if (draggingNodeIds && draggingNodeIds.length > 0) {
      const hadCadSnap = Boolean(cadSnapHit);
      setCadSnapHit(null);
      if (draggingNodeIds.length === 1 && rackDragDrop.rackDropPreview?.valid && onAssignDeviceToRackSlot) {
        const draggedNode = nodeMap.get(draggingNodeIds[0]);
        if (draggedNode && draggedNode.type !== 'rack' && draggedNode.assetId) {
          onAssignDeviceToRackSlot(
            rackDragDrop.rackDropPreview.rackId,
            draggedNode.assetId,
            rackDragDrop.rackDropPreview.startU,
            rackDragDrop.rackDropPreview.side
          );
        }
      }
      const hasVerticalGuide = alignmentGuides.some(g => g.orientation === 'vertical');
      const hasHorizontalGuide = alignmentGuides.some(g => g.orientation === 'horizontal');
      onSnapNodesAndCommitDrag?.(draggingNodeIds, {
        snapX: !hasVerticalGuide && !hadCadSnap,
        snapY: !hasHorizontalGuide && !hadCadSnap
      });
      setDraggingNodeIds(null);
      setAlignmentGuides([]);
      nodeDragSessionRef.current = null;
      rackDragDrop.setRackDropPreview(null);
    }

    if (isDrawingRoom && roomStartPos) {
      const width = Math.abs(canvasCoord.x - roomStartPos.x);
      const height = Math.abs(canvasCoord.y - roomStartPos.y);
      if (width > 40 && height > 40) {
        const roomScale = normalizeScalePxPerMeter(project.settings.scale);
        onAddRoom({
          floorId: project.activeFloorId || 'flr_1',
          name: `Phòng (${Math.round(width / roomScale)}x${Math.round(height / roomScale)}m)`,
          type: 'office',
          x: Math.min(roomStartPos.x, canvasCoord.x),
          y: Math.min(roomStartPos.y, canvasCoord.y),
          width,
          height,
          color: '#f8fafc',
          wallThickness: 6
        });
      }
      setIsDrawingRoom(false);
      setRoomStartPos(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    touchMenu.clearLongPressTimer();
    finishPointerInteraction(e.clientX, e.clientY, e.shiftKey);
  };

  const handlePointerCancel = () => {
    touchMenu.clearLongPressTimer();
    touchPointersRef.current.clear();
    pinchStateRef.current = null;
    activePointerIdRef.current = null;
    setIsPanning(false);
    setResizingSession(null);
    setDraggingRoom(null);
    setDraggingTrayVertex(null);
    setDraggingTray(null);
    setMarqueeStart(null);
    rackDragDrop.setDraggingRackDevice(null);
    rackDragDrop.setRackDropPreview(null);
    setDraggingNodeIds(null);
    setAlignmentGuides([]);
    nodeDragSessionRef.current = null;
    setIsDrawingRoom(false);
    setRoomStartPos(null);
    setMeasureSession(null);
    setCadSnapHit(null);
    connectionBridgeRef.current?.clearForCancelOrEscape();
  };

  const handleNodeClick = useCallback(
    (e: React.MouseEvent | React.PointerEvent, node: DiagramNode) => {
      if (activeTool === 'pan' || activeTool === 'text' || activeTool === 'measure') return;
      e.stopPropagation();

      if (!isReadOnlyMode && connectingSource) {
        if (connectingSource.nodeId !== node.id) {
          connectionBridgeRef.current?.initiateConnectionOrOpenPortPicker(
            connectingSource.nodeId,
            node.id,
            e.clientX,
            e.clientY
          );
        } else {
          onSetConnectingSource(null);
        }
        return;
      }

      if (!isReadOnlyMode && activeTool === 'connect') {
        onSetConnectingSource({ nodeId: node.id });
        return;
      }

      if (e.shiftKey && onToggleNodeSelection && node.type !== 'rack') {
        onToggleNodeSelection(node.id);
        return;
      }

      if (node.type === 'rack' || node.customData?.rackId) {
        const rackId =
          node.customData?.rackId ||
          project.racks.find(r => r.id === node.id || r.name === node.label)?.id ||
          node.id;
        onSelect('rack', rackId);
        return;
      }

      if (node.assetId && project.assets[node.assetId]?.category === 'rack') {
        const rackId =
          project.racks.find(r => r.id === node.assetId || r.name === node.label)?.id ||
          node.assetId;
        onSelect('rack', rackId);
        return;
      }

      onSelect('node', node.id);
    },
    [
      activeTool,
      connectingSource,
      connectionBridgeRef,
      isReadOnlyMode,
      onSelect,
      onSetConnectingSource,
      onToggleNodeSelection,
      project.assets,
      project.racks
    ]
  );

  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent, node: DiagramNode) => {
      if (activeTool === 'pan' || activeTool === 'text' || activeTool === 'measure') return;
      if (e.pointerType === 'touch' && touchPointersRef.current.size >= 2) return;
      e.stopPropagation();
      const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
      if (!isPrimary) return;

      if (e.pointerType === 'touch' && node.type !== 'rack') {
        touchMenu.scheduleLongPress(e.clientX, e.clientY, 'node', node.id);
      }

      if (!isReadOnlyMode && (activeTool === 'connect' || connectingSource)) return;
      if (e.shiftKey) return;

      if (isNodeEffectivelyLocked(node, project.settings, project.assets, isReadOnlyMode)) {
        if (node.type === 'rack' || node.customData?.rackId) {
          onSelect('rack', node.customData?.rackId || node.id);
        } else {
          onSelect('node', node.id);
        }
        return;
      }

      onBeginDragSnapshot?.();

      const beginDragIds = (ids: string[]) => {
        const initialPositions = new Map<string, { x: number; y: number }>();
        for (const id of ids) {
          const target = nodeMap.get(id);
          if (
            target &&
            !isNodeEffectivelyLocked(target, project.settings, project.assets, isReadOnlyMode)
          ) {
            initialPositions.set(id, { x: target.x, y: target.y });
          }
        }
        nodeDragSessionRef.current = {
          originClientX: e.clientX,
          originClientY: e.clientY,
          initialPositions
        };
        setDraggingNodeIds(ids);
        setDragStartPos({ x: e.clientX, y: e.clientY });
      };

      if (node.type === 'rack' || node.customData?.rackId) {
        const rackId = node.customData?.rackId || node.id;
        onSelect('rack', rackId);
        beginDragIds([node.id]);
      } else if (selectedNodeIdSet.has(node.id) && selectedNodeIds.length > 1) {
        beginDragIds(
          selectedNodeIds.filter(id => {
            const n = nodeMap.get(id);
            return n
              ? !isNodeEffectivelyLocked(n, project.settings, project.assets, isReadOnlyMode)
              : false;
          })
        );
      } else if (node.groupId) {
        const groupMembers = project.nodes
          .filter(n => n.groupId === node.groupId)
          .map(n => n.id);
        if (groupMembers.length > 1) {
          onSelect('node', node.id, groupMembers.filter(id => id !== node.id));
          beginDragIds(
            groupMembers.filter(id => {
              const n = nodeMap.get(id);
              return n
                ? !isNodeEffectivelyLocked(n, project.settings, project.assets, isReadOnlyMode)
                : false;
            })
          );
        } else {
          onSelect('node', node.id);
          beginDragIds([node.id]);
        }
      } else {
        onSelect('node', node.id);
        beginDragIds([node.id]);
      }
    },
    [
      activeTool,
      connectingSource,
      isReadOnlyMode,
      nodeMap,
      onBeginDragSnapshot,
      onSelect,
      project.assets,
      project.nodes,
      project.settings,
      selectedNodeIdSet,
      selectedNodeIds,
      touchMenu,
      touchPointersRef
    ]
  );

  const startNodeResize = useCallback(
    (
      e: React.PointerEvent,
      nodeId: string,
      dir: ResizeHandleDir,
      rect: { x: number; y: number; width: number; height: number },
      rotationDeg: number,
      minW: number,
      minH: number
    ) => {
      const targetNode = nodeMap.get(nodeId);
      if (
        !targetNode ||
        isNodeEffectivelyLocked(targetNode, project.settings, project.assets, isReadOnlyMode)
      ) {
        return;
      }
      e.stopPropagation();
      onBeginDragSnapshot?.();
      setResizingSession({
        targetKind: 'node',
        targetId: nodeId,
        handle: dir,
        originClientX: e.clientX,
        originClientY: e.clientY,
        initialRect: rect,
        rotationDeg,
        minW,
        minH,
        currentRect: rect
      });
    },
    [isReadOnlyMode, nodeMap, onBeginDragSnapshot, project.assets, project.settings]
  );

  const handleRoomSelectAndDragStart = useCallback(
    (e: React.PointerEvent, room: Room) => {
      const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
      if (!isPrimary) return;
      onSelect('room', room.id);
      const roomLocked = isRoomEffectivelyLocked(room, project.settings, isReadOnlyMode);
      if (!roomLocked && onMoveRoomTransient) {
        onBeginDragSnapshot?.();
        setDraggingRoom({
          roomId: room.id,
          lastClientX: e.clientX,
          lastClientY: e.clientY
        });
      }
    },
    [isReadOnlyMode, onBeginDragSnapshot, onMoveRoomTransient, onSelect, project.settings]
  );

  const handleSelectRoom = useCallback(
    (_e: React.MouseEvent, roomId: string) => {
      onSelect('room', roomId);
    },
    [onSelect]
  );

  const handleStartRoomResize = useCallback(
    (e: React.PointerEvent, room: Room, dir: ResizeHandleDir) => {
      e.stopPropagation();
      if (isRoomEffectivelyLocked(room, project.settings, isReadOnlyMode)) return;
      onBeginDragSnapshot?.();
      setResizingSession({
        targetKind: 'room',
        targetId: room.id,
        handle: dir,
        originClientX: e.clientX,
        originClientY: e.clientY,
        initialRect: { x: room.x, y: room.y, width: room.width, height: room.height },
        rotationDeg: 0,
        minW: 60,
        minH: 45,
        currentRect: { x: room.x, y: room.y, width: room.width, height: room.height }
      });
    },
    [isReadOnlyMode, onBeginDragSnapshot, project.settings]
  );

  const handleSelectTrayAndDragStart = useCallback(
    (trayId: string, e: React.PointerEvent) => {
      const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
      if (!isPrimary) return;
      onSelect('tray', trayId);
      const tray = (project.cableTrays || []).find(t => t.id === trayId);
      if (!tray) return;
      if (
        !isTrayEffectivelyLocked(tray, project.settings, isReadOnlyMode) &&
        onMoveCableTrayTransient
      ) {
        onBeginDragSnapshot?.();
        setDraggingTray({
          trayId,
          lastClientX: e.clientX,
          lastClientY: e.clientY
        });
      }
    },
    [
      isReadOnlyMode,
      onBeginDragSnapshot,
      onMoveCableTrayTransient,
      onSelect,
      project.cableTrays,
      project.settings
    ]
  );

  const handleStartDragTrayVertex = useCallback(
    (trayId: string, vertexIndex: number, _e: React.PointerEvent) => {
      const tray = (project.cableTrays || []).find(t => t.id === trayId);
      if (!tray || isTrayEffectivelyLocked(tray, project.settings, isReadOnlyMode)) return;
      onBeginDragSnapshot?.();
      setDraggingTrayVertex({ trayId, vertexIndex });
    },
    [isReadOnlyMode, onBeginDragSnapshot, project.cableTrays, project.settings]
  );

  const handleDoubleClickDeviceNode = useCallback(
    (nodeId: string, assetId?: string) => {
      onOpenDeepInspect(assetId || nodeId);
    },
    [onOpenDeepInspect]
  );

  const handleToggleNodeIconPicker = useCallback((nodeId: string) => {
    setNodeIconUploadError(null);
    setIconPickerNodeId(prev => (prev === nodeId ? null : nodeId));
  }, []);

  // Avoid unused warning while exposing helper ref safely
  void cancelAllWithMenu;

  return {
    activePointerIdRef,
    touchContextMenu: touchMenu.touchContextMenu,
    setTouchContextMenu: touchMenu.setTouchContextMenu,
    draggingNodeIds,
    alignmentGuides,
    resizingSession,
    wifiResizeSession,
    setWifiResizeSession,
    cameraFovSession,
    setCameraFovSession,
    rotationDragSession,
    setRotationDragSession,
    draggingRoom,
    hoveredRackSubDevice,
    setHoveredRackSubDevice,
    clearRackTooltipTimer,
    handleHoverRackSubDevice,
    iconPickerNodeId,
    setIconPickerNodeId,
    iconPickerTab,
    setIconPickerTab,
    nodeIconUploadError,
    setNodeIconUploadError,
    marqueeStart,
    rackSides: rackDragDrop.rackSides,
    draggingRackDevice: rackDragDrop.draggingRackDevice,
    setDraggingRackDevice: rackDragDrop.setDraggingRackDevice,
    rackDropPreview: rackDragDrop.rackDropPreview,
    hoveredNodeId,
    setHoveredNodeId,
    isDrawingRoom,
    roomStartPos,
    trayDraftPoints,
    setTrayDraftPoints,
    commitTrayDraft,
    measureSession,
    setMeasureSession,
    commitMeasureDraft,
    saveMeasureSessionAsAnnotation,
    clearMeasureDraft,
    popMeasureVertex,
    cadSnapHit,
    currentMouseCanvas,
    confirmToolbarDelete,
    setConfirmToolbarDelete,
    scheduleLongPress: touchMenu.scheduleLongPress,
    hitTestRackSlot: rackDragDrop.hitTestRackSlot,
    handleDragOver: rackDragDrop.handleDragOver,
    handleDragLeave: rackDragDrop.handleDragLeave,
    handleDrop: rackDragDrop.handleDrop,
    handlePointerDownCapture: touchMenu.handlePointerDownCapture,
    handlePointerUpCapture: touchMenu.handlePointerUpCapture,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleNodeClick,
    handleNodePointerDown,
    handleNodeContextMenu: touchMenu.handleNodeContextMenu,
    handleCableContextMenu: touchMenu.handleCableContextMenu,
    handleCanvasContextMenu: touchMenu.handleCanvasContextMenu,
    startNodeResize,
    handleRoomSelectAndDragStart,
    handleSelectRoom,
    handleStartRoomResize,
    handleSelectTrayAndDragStart,
    handleStartDragTrayVertex,
    handleDoubleClickDeviceNode,
    handleToggleNodeIconPicker,
    getDeviceColor: rackDragDrop.getDeviceColor,
    handleToggleRackSide: rackDragDrop.handleToggleRackSide,
    handleToggleRackCollapse: rackDragDrop.handleToggleRackCollapse,
    handleToggleRackThermalOverlay: rackDragDrop.handleToggleRackThermalOverlay
  };
}

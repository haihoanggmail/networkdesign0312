import React, { useCallback, useRef, useState } from 'react';
import {
  ProjectState,
  SelectionState,
  DiagramNode,
  CableEdge,
  CablePoint,
  MeasurementAnnotation,
  MeasurementToolType,
  Room,
  RackSide,
  CableTray
} from '../../types/infrastructure';
import { CanvasTool, SmartCopyPasteOptions } from '../../store/useProjectStore';
import type { LastMeasureCapture } from '../../store/slices/useUIStateSlice';
import { distancePx } from '../../engineering/MeasurementEngine';
import { normalizeScalePxPerMeter } from '../../utils/scaleUtils';
import { processCanvasBackgroundImage } from '../../utils/canvasBackgrounds';
import { isRoomEffectivelyLocked } from '../../utils/layerPolicy';
import {
  CanvasCableRasterLayer,
  CanvasCablesLayer
} from './CanvasCablesLayer';
import { CanvasRackNode } from './CanvasRackNode';
import { CanvasLegendNode } from './CanvasLegendNode';
import { CanvasDeviceNode } from './CanvasDeviceNode';
import { CanvasSelectionOverlays } from './CanvasSelectionOverlays';
import { CanvasHudControls } from './CanvasHudControls';
import { CanvasGuideOverlay } from './CanvasGuideOverlay';
import { CanvasWorldBackdrop } from './CanvasWorldBackdrop';
import { CanvasInteractiveOverlays } from './CanvasInteractiveOverlays';
import { MeasurementToolbar } from './MeasurementToolbar';
import { MeasurementEditPanel } from './MeasurementEditPanel';
import { RackSubDeviceTooltip } from './RackSubDeviceTooltip';
import type { CADDocument } from '../../cad/core/CADTypes';
import { useCanvasViewport, useCulledViewportEntities } from './hooks/useCanvasViewport';
import { CanvasConnectionBridge, useCanvasConnection } from './hooks/useCanvasConnection';
import { useCanvasPointerInteractions } from './hooks/useCanvasPointerInteractions';

export interface DesignCanvasProps {
  project: ProjectState;
  selection: SelectionState;
  activeTool: CanvasTool;
  measureMode?: MeasurementToolType;
  calibrationPickRequest?: boolean;
  onSetMeasureMode?: (mode: MeasurementToolType) => void;
  onSetCalibrationPickRequest?: (active: boolean) => void;
  onMeasureCaptured?: (capture: LastMeasureCapture | null) => void;
  onOpenCalibrationSettings?: () => void;
  onAddMeasurementAnnotation?: (input: Omit<MeasurementAnnotation, 'id' | 'createdAt'>) => string;
  onUpdateMeasurementAnnotation?: (id: string, partial: Partial<MeasurementAnnotation>) => void;
  onDeleteMeasurementAnnotation?: (id: string) => void;
  onClearMeasurementAnnotations?: (floorId?: string) => void;
  zoom: number;
  pan: { x: number; y: number };
  connectingSource: { nodeId: string; portId?: string } | null;
  draggedPresetName?: string | null;
  isReadOnlyMode?: boolean;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onToggleNodeSelection?: (nodeId: string) => void;
  onSelectMultipleNodes?: (nodeIds: string[]) => void;
  onBeginDragSnapshot?: () => void;
  onMoveNodesTransient?: (nodeIds: string[], dx: number, dy: number) => void;
  onSnapNodesAndCommitDrag?: (nodeIds: string[], options?: { snapX?: boolean; snapY?: boolean }) => void;
  onMoveNode: (nodeId: string, dx: number, dy: number) => void;
  onResizeNodeTransient?: (nodeId: string, rect: { x: number; y: number; width: number; height: number }) => void;
  onSnapNodeResizeAndCommit?: (nodeId: string) => void;
  onMoveRoomTransient?: (roomId: string, dx: number, dy: number) => void;
  onResizeRoomTransient?: (roomId: string, rect: { x: number; y: number; width: number; height: number }) => void;
  onSnapRoomAndCommit?: (roomId: string) => void;
  onUpdateNode?: (nodeId: string, partial: Partial<DiagramNode>) => void;
  onSetNodeIconOrLogo?: (nodeId: string, payload: { customIcon?: string; customImageUrl?: string }) => void;
  onDuplicateNodes?: (nodeIds: string[]) => void;
  smartClipboardNodeIds?: string[];
  onSmartCopyPasteNodes?: (nodeIds?: string[], options?: SmartCopyPasteOptions) => void;
  onCopyNodesToClipboard?: (nodeIds: string[]) => void;
  onToggleNodeLock?: (nodeIds: string[]) => void;
  onToggleNodeVisibility?: (nodeIds: string[], forceHidden?: boolean) => void;
  onAddTextNode?: (x: number, y: number) => void;
  onSetTool?: (tool: CanvasTool) => void;
  onAddCable: (sourceNodeId: string, targetNodeId: string, sourcePortId?: string, targetPortId?: string) => void;
  onUpdateCableControlPoints?: (cableId: string, controlPoints: CablePoint[]) => void;
  onUpdateCable?: (cableId: string, partial: Partial<CableEdge>) => void;
  onSetCableColor?: (cableId: string, color: string) => void;
  onReconnectCableEndpoint?: (cableId: string, endpoint: 'source' | 'target', newNodeId: string) => void;
  onSetConnectingSource: (src: { nodeId: string; portId?: string } | null) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
  onOpenDeepInspect: (id: string) => void;
  onAddRoom: (room: Omit<Room, 'id'>) => void;
  onAddCableTray?: (tray: Omit<CableTray, 'id'>) => void;
  onMoveCableTrayVertexTransient?: (trayId: string, vertexIndex: number, pos: { x: number; y: number }) => void;
  onMoveCableTrayTransient?: (trayId: string, dx: number, dy: number) => void;
  onSnapCableTrayAndCommit?: (trayId: string) => void;
  onDeleteSelected: () => void;
  onDropDevice: (presetName: string, x: number, y: number) => void;
  onDropDeviceIntoRack?: (presetName: string, rackId: string, preferredU: number, side?: RackSide) => void;
  onAssignDeviceToRackSlot?: (rackId: string, assetId: string, preferredU: number, side?: RackSide) => void;
  onRemoveDeviceFromRackSlot?: (rackId: string, assetIdOrU: string | number, side?: RackSide) => void;
  onUpdateWifiCoverageRadiusTransient?: (nodeId: string, radiusMeters: number) => void;
  onUpdateWifiCoverageTransient?: (nodeId: string, partial: { radiusMeters?: number; angleDeg?: number }) => void;
  onUpdateCameraFovTransient?: (nodeId: string, partial: { fovAngle?: number; irDistanceMeters?: number }) => void;
  onRotateNodesTransient?: (nodeIds: string[], rotationDeg: number) => void;
  onRotateNodes?: (nodeIds: string[], rotationDeg: number) => void;
  onMirrorNodes?: (nodeIds: string[], axis: 'horizontal' | 'vertical') => void;
  onUpdateSettings?: (partial: Partial<ProjectState['settings']>) => void;
  onResizeLegendToFit?: (nodeId: string) => void;
  onAutoRouteCable?: (cableId: string) => void;
  onOpenCommandPalette?: () => void;
  onOpenTemplates?: () => void;
  onAddQuickDevice?: () => void;
  onOpenBuildingGenerator?: () => void;
  onSetActiveFloor?: (floorId: string) => void;
  onCloneFloor?: (floorId: string, newLevel: number, newName: string) => void;
  onNudgeNodes?: (nodeIds: string[], dx: number, dy: number) => void;
  showMinimap?: boolean;
  onToggleMinimap?: () => void;
  showBgMenu?: boolean;
  onSetShowBgMenu?: React.Dispatch<React.SetStateAction<boolean>>;
  cadUnderlayDoc?: CADDocument | null;
  onFitAllFloors?: () => void;
  onUpdateRoom?: (roomId: string, partial: Partial<Room>) => void;
  onDuplicateRoom?: (roomId: string) => void;
}

const DesignCanvasComponent: React.FC<DesignCanvasProps> = ({
  project,
  selection,
  activeTool,
  measureMode = 'distance',
  calibrationPickRequest = false,
  onSetMeasureMode,
  onSetCalibrationPickRequest,
  onMeasureCaptured,
  onOpenCalibrationSettings,
  onAddMeasurementAnnotation,
  onUpdateMeasurementAnnotation,
  onDeleteMeasurementAnnotation,
  onClearMeasurementAnnotations,
  zoom,
  pan,
  connectingSource,
  draggedPresetName,
  isReadOnlyMode = false,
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
  onSetNodeIconOrLogo,
  onDuplicateNodes,
  smartClipboardNodeIds,
  onSmartCopyPasteNodes,
  onCopyNodesToClipboard,
  onToggleNodeLock,
  onToggleNodeVisibility,
  onAddTextNode,
  onSetTool,
  onAddCable,
  onUpdateCableControlPoints,
  onUpdateCable,
  onSetCableColor,
  onReconnectCableEndpoint,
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
  onRemoveDeviceFromRackSlot,
  onUpdateWifiCoverageRadiusTransient,
  onUpdateWifiCoverageTransient,
  onUpdateCameraFovTransient,
  onRotateNodesTransient,
  onRotateNodes,
  onMirrorNodes,
  onUpdateSettings,
  onResizeLegendToFit,
  onAutoRouteCable,
  onOpenCommandPalette,
  onOpenTemplates,
  onAddQuickDevice,
  onOpenBuildingGenerator,
  onSetActiveFloor,
  onCloneFloor,
  onNudgeNodes,
  showMinimap: controlledShowMinimap,
  onToggleMinimap,
  showBgMenu: controlledShowBgMenu,
  onSetShowBgMenu: controlledOnSetShowBgMenu,
  cadUnderlayDoc,
  onFitAllFloors,
  onUpdateRoom,
  onDuplicateRoom
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<string | null>(null);
  const [editingMeasurementId, setEditingMeasurementId] = useState<string | null>(null);
  const editingMeasurement = (project.measurements || []).find(m => m.id === editingMeasurementId);
  React.useEffect(() => { setSelectedMeasurementId(null); setEditingMeasurementId(null); }, [project.activeFloorId, isReadOnlyMode]);
  React.useEffect(() => {
    if (activeTool !== 'select' && activeTool !== 'measure') {
      setSelectedMeasurementId(null); setEditingMeasurementId(null);
    }
  }, [activeTool]);
  const openMeasurementEditor = (id: string) => {
    if (isReadOnlyMode || !onUpdateMeasurementAnnotation) return;
    // Avoid activating the ordinary node selection/inspector while measuring.
    if (activeTool === 'select') onSelect('canvas');
    setSelectedMeasurementId(id);
    setEditingMeasurementId(id);
  };
  const bgFileInputRef = useRef<HTMLInputElement>(null);
  const cadUnderlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const [internalShowBgMenu, setInternalShowBgMenu] = useState(false);
  const showMinimap = controlledShowMinimap ?? true;
  const showBgMenu = controlledShowBgMenu ?? internalShowBgMenu;
  const setShowBgMenu = controlledOnSetShowBgMenu ?? setInternalShowBgMenu;
  const [bgUploadError, setBgUploadError] = useState<string | null>(null);
  const [editingRoomName, setEditingRoomName] = useState<{ roomId: string; value: string } | null>(null);

  const viewport = useCanvasViewport({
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
  });

  const connectionBridgeRef = useRef<CanvasConnectionBridge | null>(null);

  const pointer = useCanvasPointerInteractions({
    containerRef,
    project,
    selection,
    activeTool,
    measureMode,
    cadUnderlayDoc,
    calibrationPickRequest,
    zoom,
    pan,
    viewportSize: viewport.viewportSize,
    connectingSource,
    draggedPresetName,
    isReadOnlyMode,
    isPanning: viewport.isPanning,
    setIsPanning: viewport.setIsPanning,
    panStart: viewport.panStart,
    setPanStart: viewport.setPanStart,
    touchPointersRef: viewport.touchPointersRef,
    pinchStateRef: viewport.pinchStateRef,
    clientToCanvasCoord: viewport.clientToCanvasCoord,
    snapToCadUnderlay: viewport.snapToCadUnderlay,
    cadUnderlayEnabled: Boolean(cadUnderlayDoc?.underlay.enabled),
    nodeMap: viewport.nodeMap,
    visibleNodes: viewport.visibleNodes,
    visibleRackNodes: viewport.visibleRackNodes,
    visibleDeviceNodes: viewport.visibleDeviceNodes,
    visibleRooms: viewport.visibleRooms,
    selectedNodeIds: viewport.selectedNodeIds,
    selectedNodeIdSet: viewport.selectedNodeIdSet,
    groupBounds: viewport.groupBounds,
    resolveRackForNode: viewport.resolveRackForNode,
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
  });

  const resizingNodeId =
    pointer.resizingSession?.targetKind === 'node' ? pointer.resizingSession.targetId : null;

  const conn = useCanvasConnection({
    containerRef,
    project,
    selection,
    isReadOnlyMode,
    zoom,
    pan,
    viewportSize: viewport.viewportSize,
    connectingSource,
    perfPolicy: viewport.perfPolicy,
    isPanning: viewport.isPanning,
    worldViewportRect: viewport.worldViewportRect,
    hiddenLayerSet: viewport.hiddenLayerSet,
    nodeMap: viewport.nodeMap,
    visibleDeviceNodes: viewport.visibleDeviceNodes,
    draggingNodeIds: pointer.draggingNodeIds,
    resizingNodeId,
    getNodeEffectiveRect: viewport.getNodeEffectiveRect,
    onSelect,
    onAddCable,
    onUpdateCable,
    onUpdateCableControlPoints,
    onReconnectCableEndpoint,
    onSetConnectingSource,
    onSnapNodesAndCommitDrag,
    onSetHoveredNodeId: pointer.setHoveredNodeId
  });
  connectionBridgeRef.current = conn.bridge;

  const {
    overlapReport,
    culledVisibleCableTrays,
    culledDeviceNodes,
    culledRackNodes,
    culledVisibleRooms,
    minimapBounds
  } = useCulledViewportEntities({
    visibleDeviceNodes: viewport.visibleDeviceNodes,
    visibleCableTrays: viewport.visibleCableTrays,
    visibleRackNodes: viewport.visibleRackNodes,
    visibleRooms: viewport.visibleRooms,
    visibleNodes: viewport.visibleNodes,
    deviceQuadtree: viewport.deviceQuadtree,
    trayQuadtree: viewport.trayQuadtree,
    rackQuadtree: viewport.rackQuadtree,
    roomQuadtree: viewport.roomQuadtree,
    worldViewportRect: viewport.worldViewportRect,
    perfPolicy: viewport.perfPolicy,
    selection,
    selectedNodeIdSet: viewport.selectedNodeIdSet,
    connectingSource,
    hoveredNodeId: pointer.hoveredNodeId,
    draggingNodeIds: pointer.draggingNodeIds,
    resizingSession: pointer.resizingSession,
    draggingRoom: pointer.draggingRoom,
    resolveRackForNode: viewport.resolveRackForNode
  });

  const handleBackgroundImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !onUpdateSettings) return;
      try {
        const dataUrl = await processCanvasBackgroundImage(file);
        setBgUploadError(null);
        onUpdateSettings({
          backgroundImageUrl: dataUrl,
          backgroundImageOpacity: project.settings.backgroundImageOpacity ?? 0.35,
          backgroundImageMode: project.settings.backgroundImageMode || 'cover'
        });
      } catch (err) {
        setBgUploadError(err instanceof Error ? err.message : 'Không thể tải ảnh nền.');
      }
      if (bgFileInputRef.current) bgFileInputRef.current.value = '';
    },
    [onUpdateSettings, project.settings.backgroundImageMode, project.settings.backgroundImageOpacity]
  );

  const handleChangeGuideLines = useCallback(
    (nextGuideLines: ProjectState['settings']['guideLines']) => {
      onUpdateSettings?.({ guideLines: nextGuideLines });
    },
    [onUpdateSettings]
  );

  const handleStartEditRoomName = useCallback(
    (room: Room) => {
      if (isRoomEffectivelyLocked(room, project.settings, isReadOnlyMode)) return;
      setEditingRoomName({ roomId: room.id, value: room.name });
    },
    [project.settings, isReadOnlyMode]
  );

  const handleCommitRoomName = useCallback(() => {
    if (!editingRoomName) return;
    const trimmed = editingRoomName.value.trim();
    if (trimmed) {
      onUpdateRoom?.(editingRoomName.roomId, { name: trimmed });
    }
    setEditingRoomName(null);
  }, [editingRoomName, onUpdateRoom]);

  // Capture only drawing SVG events, leaving toolbars, forms, HUD and menus untouched.
  const isDrawingHit = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest('#hachihi-main-svg, svg[data-layer="world-backdrop"]')) && !target.closest('[data-measure-action]');
  const interceptMeasureClick = (e: React.SyntheticEvent) => {
    if (activeTool === 'measure' && isDrawingHit(e.target)) e.stopPropagation();
  };

  const invZoom = 1 / Math.max(0.45, Math.min(zoom, 1.8));
  const legendHandleSize = 7.5 * invZoom;
  const legendFramePad = 5 * invZoom;

  return (
    <div
      ref={containerRef}
      onPointerDownCapture={e => {
        if (e.target instanceof Element && e.target.closest('[data-measure-panel], [data-measure-action="edit"]')) return;
        if (activeTool === 'select' && isDrawingHit(e.target)) { setSelectedMeasurementId(null); setEditingMeasurementId(null); }
        pointer.handlePointerDownCapture(e);
        if (activeTool === 'measure' && isDrawingHit(e.target)) {
          e.stopPropagation();
          pointer.handlePointerDown(e);
        }
      }}
      onClickCapture={interceptMeasureClick}
      onDoubleClickCapture={interceptMeasureClick}
      onContextMenuCapture={e => {
        if (activeTool === 'measure' && isDrawingHit(e.target)) { e.preventDefault(); e.stopPropagation(); }
      }}
      onPointerUpCapture={e => { if (!(e.target instanceof Element && e.target.closest('[data-measure-panel], [data-measure-action="edit"]'))) pointer.handlePointerUpCapture(e); }}
      onPointerCancelCapture={e => { if (!(e.target instanceof Element && e.target.closest('[data-measure-panel], [data-measure-action="edit"]'))) pointer.handlePointerUpCapture(e); }}
      onPointerDown={pointer.handlePointerDown}
      onPointerMove={pointer.handlePointerMove}
      onPointerUp={pointer.handlePointerUp}
      onPointerCancel={pointer.handlePointerCancel}
      onWheel={viewport.handleWheel}
      onContextMenu={e => { if (activeTool === 'measure') { e.preventDefault(); return; } pointer.handleCanvasContextMenu(e); }}
      onDragOver={pointer.handleDragOver}
      onDragLeave={pointer.handleDragLeave}
      onDrop={pointer.handleDrop}
      style={{
        touchAction: 'none',
        backgroundColor: viewport.canvasAppearance.backgroundColor
      }}
      className={`relative w-full h-full overflow-hidden select-none transition-colors duration-200 ${
        isReadOnlyMode || activeTool === 'pan'
          ? viewport.isPanning
            ? 'cursor-grabbing'
            : 'cursor-grab'
          : activeTool === 'room' || activeTool === 'tray' || activeTool === 'measure'
          ? 'cursor-crosshair'
          : activeTool === 'text'
          ? 'cursor-text'
          : activeTool === 'connect' || connectingSource || conn.reconnectingCable
          ? 'cursor-pointer'
          : viewport.isPanning
          ? 'cursor-grabbing'
          : pointer.draggingRackDevice
          ? 'cursor-grabbing'
          : 'cursor-default'
      }`}
    >
      <input
        ref={bgFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleBackgroundImageUpload}
        className="hidden"
      />

      {viewport.canvasAppearance.imageUrl && viewport.canvasAppearance.imageMode === 'cover' && (
        <div
          className="absolute inset-0 pointer-events-none bg-center bg-cover"
          style={{
            backgroundImage: `url(${viewport.canvasAppearance.imageUrl})`,
            opacity: viewport.canvasAppearance.imageOpacity
          }}
        />
      )}

      {/* Locked Non-Destructive AutoCAD Underlay Canvas */}
      <canvas
        ref={cadUnderlayCanvasRef}
        aria-hidden="true"
        className="w-full h-full absolute inset-0 pointer-events-none"
      />

      {/* Backdrop World SVG (Grid, Floor Image, Rooms, Trays, Coverage Heatmaps) */}
      <CanvasWorldBackdrop
        project={project}
        selection={selection}
        activeTool={activeTool}
        zoom={zoom}
        pan={pan}
        isReadOnlyMode={isReadOnlyMode}
        canvasAppearance={viewport.canvasAppearance}
        hiddenLayerSet={viewport.hiddenLayerSet}
        culledVisibleRooms={culledVisibleRooms}
        culledVisibleCableTrays={culledVisibleCableTrays}
        culledDeviceNodes={culledDeviceNodes}
        groupBounds={viewport.groupBounds}
        connectingSource={connectingSource}
        isDrawingRoom={pointer.isDrawingRoom}
        roomStartPos={pointer.roomStartPos}
        trayDraftPoints={pointer.trayDraftPoints}
        currentMouseCanvas={pointer.currentMouseCanvas}
        wifiResizeSession={pointer.wifiResizeSession}
        cameraFovSession={pointer.cameraFovSession}
        selectedNodeIdSet={viewport.selectedNodeIdSet}
        hoveredNodeId={pointer.hoveredNodeId}
        lowDetailMode={viewport.perfPolicy.lowDetailMode}
        onSelect={onSelect}
        onRoomSelectAndDragStart={pointer.handleRoomSelectAndDragStart}
        onSelectRoom={pointer.handleSelectRoom}
        onStartRoomResize={pointer.handleStartRoomResize}
        onSelectTrayAndDragStart={pointer.handleSelectTrayAndDragStart}
        onStartDragTrayVertex={pointer.handleStartDragTrayVertex}
        onDoubleClickRoom={handleStartEditRoomName}
      />

      {/* Independent Hardware-Accelerated 2D Canvas Cable Raster Cache Layer */}
      <CanvasCableRasterLayer
        active={conn.rasterCableMode}
        viewportSize={viewport.viewportSize}
        pan={pan}
        zoom={zoom}
        culledCables={conn.culledVisibleCables}
        culledBundles={conn.culledBundles}
        cableToBundleId={conn.cableBundleLayout.cableToBundleId}
        collapsedBundleIds={conn.collapsedBundleIds}
        interactiveCableIds={conn.interactiveCableIds}
        staticNodeRectEntries={conn.staticNodeRectEntries}
        getCableGeometry={conn.getCableGeometry}
        showCableLabels={
          !viewport.hiddenLayerSet.has('cable_labels') && !viewport.hiddenLayerSet.has('labels')
        }
        showCableCodes={project.settings.showCableCodes}
        isPanning={viewport.isPanning}
        isTransformingNodes={conn.isTransformingNodes}
      />

      {/* Interactive Main Vector SVG Layer (Active Cables, Racks, Devices, Handles) */}
      <svg
        id="hachihi-main-svg"
        role="img"
        aria-label={viewport.svgAriaLabel}
        className="w-full h-full absolute inset-0 pointer-events-none"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0'
        }}
      >
        <title>{viewport.svgAriaLabel}</title>
        <g style={{ pointerEvents: 'auto' }}>
          {/* 4. LAYER: CABLE BUNDLE JACKETS + CABLES + LABELS */}
          <CanvasCablesLayer
            rasterActive={conn.rasterCableMode}
            culledCables={conn.culledVisibleCables}
            culledBundles={conn.culledBundles}
            cableBundleLayout={conn.cableBundleLayout}
            interactiveCableIds={conn.interactiveCableIds}
            collapsedBundleIds={conn.collapsedBundleIds}
            activeBundleId={conn.activeBundleId}
            selection={selection}
            hoveredCableId={conn.hoveredCableId}
            editingCableLabelId={conn.editingCableLabel?.cableId ?? null}
            isDarkMode={project.settings.isDarkMode}
            isReadOnlyMode={isReadOnlyMode}
            hideLabels={
              viewport.hiddenLayerSet.has('labels') || viewport.hiddenLayerSet.has('cable_labels')
            }
            showCableCodes={project.settings.showCableCodes}
            getCableGeometry={conn.getCableGeometry}
            onToggleActiveBundle={conn.handleToggleActiveBundle}
            onSelectEdge={conn.handleSelectEdge}
            onScheduleLongPress={pointer.scheduleLongPress}
            onCableContextMenu={pointer.handleCableContextMenu}
            onOpenInlineCableLabelEditor={conn.openInlineCableLabelEditor}
            onHoverCable={conn.handleHoverCable}
            onBeginDragSnapshot={onBeginDragSnapshot}
            onStartWaypointDrag={conn.handleStartWaypointDrag}
            onUpdateCable={onUpdateCable}
            onUpdateCableControlPoints={onUpdateCableControlPoints}
            onStartReconnect={conn.handleStartCableReconnect}
          />

          {/* 5. LAYER: INTERACTIVE 19-INCH SERVER RACKS */}
          {culledRackNodes.map(rackNode => (
            <CanvasRackNode
              key={rackNode.id}
              rackNode={rackNode}
              project={project}
              selection={selection}
              activeTool={activeTool}
              zoom={zoom}
              rackSides={pointer.rackSides}
              connectingSource={connectingSource}
              draggingRackDevice={pointer.draggingRackDevice}
              rackDropPreview={pointer.rackDropPreview}
              selectedNodeIdSet={viewport.selectedNodeIdSet}
              isOverlapping={overlapReport.overlappingNodeIds.has(rackNode.id)}
              isReadOnlyMode={isReadOnlyMode}
              showFineSubDetails={viewport.perfPolicy.showFineSubDetails}
              enableShadows={viewport.perfPolicy.enableShadowsAndFilters}
              colorCodeByDeviceType={Boolean(project.settings.colorCodeRackByDeviceType)}
              resolveRackForNode={viewport.resolveRackForNode}
              getDeviceColor={pointer.getDeviceColor}
              clientToCanvasCoord={viewport.clientToCanvasCoord}
              onNodePointerDown={pointer.handleNodePointerDown}
              onNodeClick={pointer.handleNodeClick}
              onSelect={onSelect}
              onOpenDeepInspect={onOpenDeepInspect}
              onToggleRackSide={pointer.handleToggleRackSide}
              onStartDraggingRackDevice={pointer.setDraggingRackDevice}
              onRemoveDeviceFromRackSlot={onRemoveDeviceFromRackSlot}
              onToggleRackCollapse={pointer.handleToggleRackCollapse}
              hoveredSubDeviceAssetId={pointer.hoveredRackSubDevice?.asset.id ?? null}
              onHoverSubDevice={pointer.handleHoverRackSubDevice}
              onToggleRackThermalOverlay={pointer.handleToggleRackThermalOverlay}
              onStartResize={pointer.startNodeResize}
              onNodeContextMenu={pointer.handleNodeContextMenu}
            />
          ))}

          {/* 6. LAYER: DEVICE / LEGEND / SHAPE NODES */}
          {culledDeviceNodes.map(node => {
            const isSelected = viewport.selectedNodeIdSet.has(node.id);
            const isSingleSelected = isSelected && viewport.selectedNodeIds.length === 1;
            const isOverlapping = overlapReport.overlappingNodeIds.has(node.id);

            if (node.type === 'legend') {
              return (
                <CanvasLegendNode
                  key={node.id}
                  node={node}
                  project={project}
                  isSelected={isSelected}
                  isSingleSelected={isSingleSelected}
                  isOverlapping={isOverlapping}
                  isConnecting={Boolean(connectingSource)}
                  isReadOnlyMode={isReadOnlyMode}
                  framePad={legendFramePad}
                  handleSize={legendHandleSize}
                  invZ={invZoom}
                  onNodePointerDown={pointer.handleNodePointerDown}
                  onNodeClick={pointer.handleNodeClick}
                  onHoverChange={pointer.setHoveredNodeId}
                  onResizeLegendToFit={onResizeLegendToFit}
                  onStartResize={pointer.startNodeResize}
                  onNodeContextMenu={pointer.handleNodeContextMenu}
                />
              );
            }

            const asset = node.assetId ? project.assets[node.assetId] : undefined;
            const isConnectingFromThis = connectingSource?.nodeId === node.id;
            const isHovered = pointer.hoveredNodeId === node.id;
            const isTargetCandidate = Boolean(
              !isReadOnlyMode &&
                ((connectingSource && connectingSource.nodeId !== node.id) ||
                  (conn.reconnectingCable && isHovered))
            );

            return (
              <CanvasDeviceNode
                key={node.id}
                node={node}
                asset={asset}
                isSelected={isSelected}
                isSingleSelected={isSingleSelected}
                isHovered={isHovered}
                isOverlapping={isOverlapping}
                isConnecting={Boolean(connectingSource)}
                isConnectingFromThis={isConnectingFromThis}
                isTargetCandidate={isTargetCandidate}
                isDarkCanvas={viewport.canvasAppearance.isDarkCanvas}
                showIpAddresses={project.settings.showIpAddresses}
                hideLabels={viewport.hiddenLayerSet.has('labels')}
                isReadOnlyMode={isReadOnlyMode}
                zoom={zoom}
                lowDetailMode={viewport.perfPolicy.lowDetailMode}
                enableShadows={viewport.perfPolicy.enableShadowsAndFilters}
                onNodePointerDown={pointer.handleNodePointerDown}
                onNodeClick={pointer.handleNodeClick}
                onNodeContextMenu={pointer.handleNodeContextMenu}
                onHoverChange={pointer.setHoveredNodeId}
                onDoubleClickNode={pointer.handleDoubleClickDeviceNode}
                onToggleIconPicker={pointer.handleToggleNodeIconPicker}
                onPortClick={conn.handleDevicePortClick}
                onStartResize={pointer.startNodeResize}
              />
            );
          })}

          {/* 7. LAYER: INTERACTIVE OVERLAYS, HANDLES, SNAP GUIDES & MEASUREMENTS */}
          <CanvasInteractiveOverlays
            project={project}
            activeTool={activeTool}
            zoom={zoom}
            isReadOnlyMode={isReadOnlyMode}
            cadUnderlayDoc={cadUnderlayDoc}
            hiddenLayerSet={viewport.hiddenLayerSet}
            lockedLayerSet={viewport.lockedLayerSet}
            culledDeviceNodes={culledDeviceNodes}
            visibleNodeMap={viewport.visibleNodeMap}
            selectedNodeIds={viewport.selectedNodeIds}
            selectedNodeIdSet={viewport.selectedNodeIdSet}
            hoveredNodeId={pointer.hoveredNodeId}
            connectingSource={connectingSource}
            connectingSourceRect={conn.connectingSourceRect}
            reconnectingCable={conn.reconnectingCable}
            currentMouseCanvas={pointer.currentMouseCanvas}
            overlapReport={overlapReport}
            marqueeStart={pointer.marqueeStart}
            draggingRackDevice={pointer.draggingRackDevice}
            alignmentGuides={pointer.alignmentGuides}
            wifiResizeSession={pointer.wifiResizeSession}
            cameraFovSession={pointer.cameraFovSession}
            rotationDragSession={pointer.rotationDragSession}
            resizingSession={pointer.resizingSession}
            measureSession={pointer.measureSession}
            cadSnapHit={pointer.cadSnapHit}
            activePointerIdRef={pointer.activePointerIdRef}
            getNodeEffectiveRect={viewport.getNodeEffectiveRect}
            computeCadDistance={viewport.computeCadDistance}
            onSelect={onSelect}
            onBeginDragSnapshot={onBeginDragSnapshot}
            onSetWifiResizeSession={pointer.setWifiResizeSession}
            onSetCameraFovSession={pointer.setCameraFovSession}
            onSetRotationDragSession={pointer.setRotationDragSession}
            onDeleteMeasurementAnnotation={onDeleteMeasurementAnnotation}
            onUpdateMeasurementAnnotation={onUpdateMeasurementAnnotation}
            selectedMeasurementId={selectedMeasurementId}
            onSelectMeasurement={id => { if (activeTool === 'select') onSelect('canvas'); setSelectedMeasurementId(id); }}
            onEditMeasurement={openMeasurementEditor}
          />
        </g>
      </svg>

      {/* Extracted HTML Overlays */}
      <CanvasSelectionOverlays
        containerRef={containerRef}
        showRulers={project.settings.showRulers !== false}
        project={project}
        selection={selection}
        selectedNodeIds={viewport.selectedNodeIds}
        nodeMap={viewport.nodeMap}
        zoom={zoom}
        pan={pan}
        viewportSize={viewport.viewportSize}
        isDraggingOrResizing={Boolean(pointer.draggingNodeIds || pointer.resizingSession)}
        isConnecting={Boolean(connectingSource)}
        isReadOnlyMode={isReadOnlyMode}
        iconPickerNodeId={pointer.iconPickerNodeId}
        iconPickerTab={pointer.iconPickerTab}
        nodeIconUploadError={pointer.nodeIconUploadError}
        confirmToolbarDelete={pointer.confirmToolbarDelete}
        pendingConnection={conn.pendingConnection}
        editingCableLabel={conn.editingCableLabel}
        getCableGeometry={conn.getCableGeometry}
        onSetIconPickerNodeId={pointer.setIconPickerNodeId}
        onSetIconPickerTab={pointer.setIconPickerTab}
        onSetNodeIconUploadError={pointer.setNodeIconUploadError}
        onSetConfirmToolbarDelete={pointer.setConfirmToolbarDelete}
        onSetPendingConnection={conn.setPendingConnection}
        onSetEditingCableLabel={conn.setEditingCableLabel}
        onCommitInlineCableLabel={conn.commitInlineCableLabel}
        onOpenInlineCableLabelEditor={conn.openInlineCableLabelEditor}
        onResizeLegendToFit={onResizeLegendToFit}
        onToggleNodeLock={onToggleNodeLock}
        onToggleNodeVisibility={onToggleNodeVisibility}
        onDuplicateNodes={onDuplicateNodes}
        onUpdateNode={onUpdateNode}
        onRotateNodes={onRotateNodes}
        onMirrorNodes={onMirrorNodes}
        onSetNodeIconOrLogo={onSetNodeIconOrLogo}
        onSetConnectingSource={onSetConnectingSource}
        onSetCableColor={onSetCableColor}
        onUpdateCable={onUpdateCable}
        onAutoRouteCable={onAutoRouteCable}
        onAddCable={onAddCable}
        onDeleteSelected={onDeleteSelected}
        editingRoomName={editingRoomName}
        onSetEditingRoomName={setEditingRoomName}
        onCommitRoomName={handleCommitRoomName}
        onStartEditRoomName={handleStartEditRoomName}
        onUpdateRoom={onUpdateRoom}
        onDuplicateRoom={onDuplicateRoom}
      />

      {/* Edge Rulers & Draggable Reference Guide Lines */}
      <CanvasGuideOverlay
        containerRef={containerRef}
        viewportSize={viewport.viewportSize}
        zoom={zoom}
        pan={pan}
        scale={normalizeScalePxPerMeter(project.settings.scale)}
        unit={project.settings.unit || 'm'}
        isDarkSurface={viewport.canvasAppearance.isDarkCanvas}
        showRulers={project.settings.showRulers !== false}
        isReadOnlyMode={isReadOnlyMode}
        activeFloorId={project.activeFloorId}
        guideLines={project.settings.guideLines || []}
        onChangeGuideLines={handleChangeGuideLines}
      />

      {/* Extracted HUD Controls */}
      <CanvasHudControls
        containerRef={containerRef}
        project={project}
        selection={selection}
        visibleNodes={viewport.visibleNodes}
        visibleRooms={viewport.visibleRooms}
        nodeMap={viewport.nodeMap}
        selectedNodeIdSet={viewport.selectedNodeIdSet}
        overlappingNodeIds={overlapReport.overlappingNodeIds}
        canvasAppearance={viewport.canvasAppearance}
        showBgMenu={showBgMenu}
        bgUploadError={bgUploadError}
        bgFileInputRef={bgFileInputRef}
        connectingSource={connectingSource}
        connectingSourceNode={conn.connectingSourceNode}
        reconnectingCableEndpoint={conn.reconnectingCable?.endpoint || null}
        activeBundleInfo={conn.activeBundleInfo}
        collapsedBundleIds={conn.collapsedBundleIds}
        touchContextMenu={pointer.touchContextMenu}
        showMinimap={showMinimap}
        minimapBounds={minimapBounds}
        viewportSize={viewport.viewportSize}
        zoom={zoom}
        pan={pan}
        isReadOnlyMode={isReadOnlyMode}
        onSetShowBgMenu={setShowBgMenu}
        onSetBgUploadError={setBgUploadError}
        onSetActiveBundleId={conn.setActiveBundleId}
        onSetCollapsedBundleIds={conn.setCollapsedBundleIds}
        onSetHoveredCableId={conn.setHoveredCableId}
        onSetTouchContextMenu={pointer.setTouchContextMenu}
        onSetIconPickerNodeId={pointer.setIconPickerNodeId}
        onUpdateSettings={onUpdateSettings}
        onSelect={onSelect}
        onSelectMultipleNodes={onSelectMultipleNodes}
        onSetConnectingSource={onSetConnectingSource}
        onOpenTemplates={onOpenTemplates}
        onAddQuickDevice={onAddQuickDevice}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenBuildingGenerator={onOpenBuildingGenerator}
        onSetActiveFloor={onSetActiveFloor}
        onCloneFloor={onCloneFloor}
        onDuplicateNodes={onDuplicateNodes}
        smartClipboardNodeIds={smartClipboardNodeIds}
        onSmartCopyPasteNodes={onSmartCopyPasteNodes}
        onCopyNodesToClipboard={onCopyNodesToClipboard}
        onToggleNodeLock={onToggleNodeLock}
        onOpenDeepInspect={onOpenDeepInspect}
        onDeleteSelected={onDeleteSelected}
        onAutoRouteCable={onAutoRouteCable}
        onUpdateCable={onUpdateCable}
        getCableGeometry={conn.getCableGeometry}
        onOpenInlineCableLabelEditor={conn.openInlineCableLabelEditor}
        onPanChange={onPanChange}
        onFitAllFloors={onFitAllFloors}
        onToggleMinimap={onToggleMinimap}
      />

      {pointer.hoveredRackSubDevice &&
        !viewport.isPanning &&
        !pointer.draggingNodeIds &&
        !pointer.draggingRackDevice && (
          <RackSubDeviceTooltip
            info={pointer.hoveredRackSubDevice}
            containerRect={containerRef.current?.getBoundingClientRect() ?? null}
            onMouseEnter={pointer.clearRackTooltipTimer}
            onMouseLeave={() => pointer.handleHoverRackSubDevice(null)}
            onOpenDeepInspect={onOpenDeepInspect}
            onSelectDevice={(assetId, rackId) => {
              const matchedNode = project.nodes.find(n => n.assetId === assetId && !n.hidden);
              if (matchedNode) {
                onSelect('node', matchedNode.id);
              } else {
                onSelect('rack', rackId);
              }
              pointer.setHoveredRackSubDevice(null);
            }}
            onClose={() => {
              pointer.clearRackTooltipTimer();
              pointer.setHoveredRackSubDevice(null);
            }}
          />
        )}

      {!isReadOnlyMode && activeTool === 'tray' && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/92 text-white text-xs shadow-lg border border-slate-700">
          <span>
            Nhấp để đặt điểm máng cáp ({pointer.trayDraftPoints.length} điểm) · Nhấp đúp / Enter để hoàn tất · Esc để hủy
          </span>
          {pointer.trayDraftPoints.length >= 2 && (
            <button
              type="button"
              onClick={() => pointer.commitTrayDraft()}
              className="px-2 py-0.5 rounded bg-[#155EEF] hover:bg-blue-500 text-white font-semibold"
            >
              Hoàn tất
            </button>
          )}
          {pointer.trayDraftPoints.length > 0 && (
            <button
              type="button"
              onClick={() => pointer.setTrayDraftPoints([])}
              className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium"
            >
              Hủy
            </button>
          )}
        </div>
      )}

      {(activeTool === 'select' || activeTool === 'measure') && !isReadOnlyMode && editingMeasurement && onUpdateMeasurementAnnotation && (
        <MeasurementEditPanel key={editingMeasurement.id} annotation={editingMeasurement} project={project} cadDocument={cadUnderlayDoc}
          onUpdate={onUpdateMeasurementAnnotation} onDelete={onDeleteMeasurementAnnotation} onClose={() => setEditingMeasurementId(null)} />
      )}
      {activeTool === 'measure' && (
        <MeasurementToolbar
          project={project}
          cadDocument={cadUnderlayDoc}
          measureMode={calibrationPickRequest ? 'distance' : measureMode}
          measureSession={pointer.measureSession}
          calibrationPickRequest={Boolean(calibrationPickRequest)}
          isReadOnlyMode={isReadOnlyMode}
          onChangeMeasureMode={mode => onSetMeasureMode?.(mode)}
          onExitMeasure={() => { pointer.clearMeasureDraft(); onSetTool?.('select'); }}
          onUpdateAnnotation={onUpdateMeasurementAnnotation}
          onEditAnnotation={openMeasurementEditor}
          onDeleteAnnotation={onDeleteMeasurementAnnotation}
          onToggleMeasurements={() => onUpdateSettings?.({ showMeasurements: project.settings.showMeasurements === false })}
          onToggleSnap={() =>
            onUpdateSettings?.({ measureSnapEnabled: !(project.settings.measureSnapEnabled ?? true) })
          }
          onSaveAnnotation={() => {
            pointer.saveMeasureSessionAsAnnotation();
          }}
          onUseForCalibration={() => {
            const pts = pointer.measureSession?.points || [];
            if (pts.length === 2 && pointer.measureSession?.locked && pointer.measureSession.toolType === 'distance') {
              const px = distancePx(pts[0], pts[1]);
              if (!Number.isFinite(px) || px <= 0) return;
              onMeasureCaptured?.({
                points: [pts[0], pts[1]],
                toolType: pointer.measureSession.toolType,
                pixelDistance: px
              });
              onSetCalibrationPickRequest?.(false);
              onOpenCalibrationSettings?.();
            }
          }}
          onCancelCalibrationPick={() => onSetCalibrationPickRequest?.(false)}
          onCommitDraft={() => pointer.commitMeasureDraft()}
          onClearDraft={() => pointer.clearMeasureDraft()}
          onClearAllSaved={
            onClearMeasurementAnnotations
              ? () => onClearMeasurementAnnotations(project.activeFloorId || undefined)
              : undefined
          }
        />
      )}
    </div>
  );
};

export const DesignCanvas = React.memo(DesignCanvasComponent);
DesignCanvas.displayName = 'DesignCanvas';

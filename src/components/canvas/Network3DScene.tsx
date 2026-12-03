import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useCallback,
  useMemo
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CableEdge, DiagramNode, ProjectState, RackSide, SelectionState } from '../../types/infrastructure';
import type { CanvasTool } from '../../store/useProjectStore';
import type { CADDocument } from '../../cad/core/CADTypes';
import { DEVICE_CATALOG } from '../../data/deviceCatalog';
import {
  canDragNodeIn3DScene,
  canInsertIn3DScene,
  getConnectedNodeIdSet,
  isNodeEffectivelyLocked,
  isNodePositionLocked
} from '../../utils/layerPolicy';
import { useUISelector } from '../../store/slices/useUIStateSlice';
import type {
  CameraPresetId,
  Network3DSceneHandle,
  RenderQualityLevel,
  View3DDisplayOptions
} from '../../contexts/ViewportContext';
import {
  applyGlobalShadowMapping,
  applySceneWireframeMode,
  detectSoftwareGl,
  createContactShadowTexture,
  createLockBadgeTexture,
  createWorldAxesHelper,
  getPixelRatioForQuality,
  setupStudioEnvironment,
  StudioRenderQuality,
  StudioRigCleanup
} from './three/studioEnvironment';
import {
  extractCameraRotationMatrix,
  projectCornerAxesFromCameraMatrix,
  AxisId
} from './three/axisHelperProjection';
import {
  clampFloatingPosition,
  DockSideOrFree,
  FloatingPanelPosition,
  resolveEdgeOrFreeDrop,
  useFloatingPanel
} from '../../hooks/useFloatingPanel';
import {
  WORLD_SCALE,
  build3DCableCurve,
  build3DCableGeometry,
  populateInfrastructure3DWorld,
  refreshNode3DCoverageAndGizmos,
  disposeObjectTree,
  worldXZToCanvas,
  computeRackUnitFromWorldY,
  syncInstancedDeviceGroupTransform,
  Populated3DCableEntry,
  World3DBounds,
  WorldCoordinateOrigin
} from './three/proceduralDevices';
import { computePoseForPreset, pick3DObjectFromHits } from './three/cameraControls';
import {
  DockEdge,
  DOCK_COLLAPSED_STORAGE_KEY,
  DOCK_EDGE_STORAGE_KEY,
  DOCK_FREE_POS_STORAGE_KEY,
  Network3DControlDock,
  Network3DRenderControlsBar,
  Network3DSelectionInspector,
  Network3DStatusOverlays,
  loadSavedDockCollapsed,
  loadSavedDockEdge,
  loadSavedDockFreePos
} from './three/Network3DHudOverlays';
import { rotationDegToThreeYRad } from '../../engineering';
import { ThreeResourceRegistry } from './three/resourceRegistry';
import {
  CAMERA_FOV_SCALE_FACTOR,
  clampCameraFovDeg,
  clampCameraRangeMeters,
  clampWifiAngleDeg,
  clampWifiRadiusMeters,
  computeSectorAreaSqm,
  normalizeRotationDeg,
  resolveCameraFov,
  resolveWifiCoverage,
  signedAngularDiffDeg
} from '../../utils/coverageUtils';
import { normalizeScalePxPerMeter } from '../../utils/scaleUtils';
import { getAssetUHeight } from '../../utils/rackGeometry';
import { computeRackThermalOverlayData, getSubDeviceThermalReading, ThermalRiskLevel } from '../../utils/rackAirflow';
import { RackSubDeviceTooltip, HoveredRackSubDeviceInfo } from './RackSubDeviceTooltip';
import { FloorSwitcher3DOverlay } from './FloorSwitcher3DOverlay';
import { useFloorFiltered3DProject } from '../../hooks/useFloorFiltered3DProject';

interface Network3DSceneProps {
  project: ProjectState;
  selection: SelectionState;
  activeTool?: CanvasTool;
  isReadOnlyMode?: boolean;
  isSceneDragLocked?: boolean;
  draggedPresetName?: string | null;
  view3DOptions?: View3DDisplayOptions;
  onChangeView3DOptions?: React.Dispatch<React.SetStateAction<View3DDisplayOptions>>;
  onContextLostChange?: (lost: boolean) => void;
  onSelect: (type: SelectionState['type'], id?: string) => void;
  onSetTool?: (tool: CanvasTool) => void;
  onToggleNodeLock?: (nodeIds: string[]) => void;
  onUpdateNode?: (nodeId: string, partial: Partial<DiagramNode>) => void;
  cadUnderlayDoc?: CADDocument | null;
  onAddCable?: (
    sourceNodeId: string,
    targetNodeId: string,
    sourcePortId?: string,
    targetPortId?: string,
    options?: {
      cableType?: CableEdge['cableType'];
      color?: string;
      routingType?: CableEdge['routingType'];
    }
  ) => void;
  onUpdateCable?: (cableId: string, partial: Partial<CableEdge>) => void;
  onAutoRouteCable?: (cableId: string) => void;
  onAutoRouteAllCables?: () => void;
  onDeleteCable?: (cableId: string) => void;
  onBeginDragSnapshot?: () => void;
  onMoveNodesTransient?: (nodeIds: string[], dx: number, dy: number) => void;
  onSnapNodesAndCommitDrag?: (nodeIds: string[], options?: { snapX?: boolean; snapY?: boolean }) => void;
  onRotateNodesTransient?: (nodeIds: string[], rotationDeg: number) => void;
  onRotateNodes?: (nodeIds: string[], rotationDeg: number) => void;
  onMirrorNodes?: (nodeIds: string[], axis: 'horizontal' | 'vertical') => void;
  onUpdateWifiCoverageTransient?: (nodeId: string, partial: { radiusMeters?: number; angleDeg?: number }) => void;
  onUpdateWifiCoverage?: (nodeId: string, partial: { radiusMeters?: number; angleDeg?: number }) => void;
  onUpdateCameraFovTransient?: (nodeId: string, partial: { fovAngle?: number; irDistanceMeters?: number }) => void;
  onUpdateCameraFov?: (nodeId: string, partial: { fovAngle?: number; irDistanceMeters?: number }) => void;
  onToggleSceneDragLocked?: () => void;
  onUpdateSettings?: (partial: Partial<ProjectState['settings']>) => void;
  onDropDevice?: (
    presetName: string,
    x: number,
    y: number,
    options?: { elevationZ?: number }
  ) => void;
  onDropDeviceIntoRack?: (
    presetName: string,
    rackId: string,
    preferredU: number,
    side?: RackSide
  ) => void;
  onOpenDeepInspect: (rackId: string) => void;
  onExit3D: () => void;
  onSetActiveFloor?: (floorId: string) => void;
  onSetActiveFloorId?: (floorId: string) => void;
  onCloneFloor?: (floorId: string, newLevel: number, newName: string) => void;
}

// Dock persistence helpers are imported from ./three/Network3DHudOverlays

interface DragSessionItem {
  nodeId: string;
  group: THREE.Group;
  startGroupPos: THREE.Vector3;
  startNodeX: number;
  startNodeY: number;
}

type DragSessionMode = 'move' | 'rotate' | 'wifi-range' | 'wifi-angle' | 'camera-range' | 'camera-angle';

interface DragSession {
  mode: DragSessionMode;
  pointerId: number;
  nodeId: string;
  selectType: 'node' | 'rack' | 'edge';
  selectId: string;
  label: string;
  preserveSelection: boolean;
  items: DragSessionItem[];
  draggedIdSet: Set<string>;
  dragPlane: THREE.Plane;
  startClientPos: { x: number; y: number };
  startHitPoint: THREE.Vector3;
  startAnchorX: number;
  startAnchorY: number;
  lastAppliedDx: number;
  lastAppliedDy: number;
  hasMoved: boolean;
}

const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlTarget = new THREE.Vector3();
const _dragHitPoint = new THREE.Vector3();
const _planeNormal = new THREE.Vector3(0, 1, 0);
const _camRotMatrix = new THREE.Matrix4();

export const Network3DScene = forwardRef<Network3DSceneHandle, Network3DSceneProps>(({
  project,
  selection,
  activeTool = 'select',
  isReadOnlyMode = false,
  isSceneDragLocked = true,
  draggedPresetName = null,
  view3DOptions: externalViewOptions,
  onChangeView3DOptions,
  onContextLostChange,
  onSelect,
  onSetTool,
  onToggleNodeLock,
  onUpdateNode,
  onAddCable,
  onUpdateCable,
  onAutoRouteCable,
  onAutoRouteAllCables,
  onDeleteCable,
  onBeginDragSnapshot,
  onMoveNodesTransient,
  onSnapNodesAndCommitDrag,
  onRotateNodesTransient,
  onRotateNodes,
  onMirrorNodes,
  onUpdateWifiCoverageTransient,
  onUpdateWifiCoverage,
  onUpdateCameraFovTransient,
  onUpdateCameraFov,
  onToggleSceneDragLocked,
  onUpdateSettings,
  onDropDevice,
  onDropDeviceIntoRack,
  onOpenDeepInspect,
  onExit3D,
  onSetActiveFloor,
  onSetActiveFloorId,
  onCloneFloor,
  cadUnderlayDoc
}, ref) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const gizmoLayerRef = useRef<SVGGElement>(null);
  const gizmoGroupXRef = useRef<SVGGElement>(null);
  const gizmoGroupYRef = useRef<SVGGElement>(null);
  const gizmoGroupZRef = useRef<SVGGElement>(null);
  const gizmoPosLineXRef = useRef<SVGLineElement>(null);
  const gizmoPosLineYRef = useRef<SVGLineElement>(null);
  const gizmoPosLineZRef = useRef<SVGLineElement>(null);
  const gizmoNegLineXRef = useRef<SVGLineElement>(null);
  const gizmoNegLineYRef = useRef<SVGLineElement>(null);
  const gizmoNegLineZRef = useRef<SVGLineElement>(null);
  const gizmoDotXRef = useRef<SVGCircleElement>(null);
  const gizmoDotYRef = useRef<SVGCircleElement>(null);
  const gizmoDotZRef = useRef<SVGCircleElement>(null);
  const gizmoTextXRef = useRef<SVGTextElement>(null);
  const gizmoTextYRef = useRef<SVGTextElement>(null);
  const gizmoTextZRef = useRef<SVGTextElement>(null);

  const deviceConnectionFilter = useUISelector(s => s.deviceConnectionFilter);
  const fullConnectedNodeIdSet = useMemo(
    () => (deviceConnectionFilter === 'all' ? undefined : getConnectedNodeIdSet(project)),
    [deviceConnectionFilter, project]
  );

  const xyzPanel = useFloatingPanel({
    containerRef: rootRef,
    storageKey: 'hachihi:3d-xyz-panel',
    defaultCollapsed: false
  });
  const renderControlsPanel = useFloatingPanel({
    containerRef: rootRef,
    storageKey: 'hachihi:3d-render-panel',
    defaultCollapsed: false
  });
  const floorPanel = useFloatingPanel({
    containerRef: rootRef,
    storageKey: 'hachihi:3d-floor-panel',
    defaultCollapsed: false
  });

  const [webglError, setWebglError] = useState<string | null>(null);
  const [internalViewOptions, setInternalViewOptions] = useState<View3DDisplayOptions>(() => ({
    showAxes: true,
    explodeSpread: 0,
    viewAllFloors: project.floors.length > 1,
    activePreset: 'iso',
    wireframeMode: false,
    renderQuality: 'high',
    shadowsEnabled: true,
    showThermalHeatmap: true
  }));
  const effectiveViewOptions = externalViewOptions ?? internalViewOptions;
  const updateViewOptions = useCallback(
    (updater: React.SetStateAction<View3DDisplayOptions>) => {
      if (onChangeView3DOptions) {
        onChangeView3DOptions(updater);
      } else {
        setInternalViewOptions(updater);
      }
    },
    [onChangeView3DOptions]
  );

  const showAxes = effectiveViewOptions.showAxes;
  const explodeSpread = effectiveViewOptions.explodeSpread;
  const viewAllFloors = effectiveViewOptions.viewAllFloors;
  const activePreset = effectiveViewOptions.activePreset;
  const wireframeMode = effectiveViewOptions.wireframeMode;
  const renderQuality = effectiveViewOptions.renderQuality;
  const shadowsEnabled = effectiveViewOptions.shadowsEnabled;
  const showThermalHeatmap = effectiveViewOptions.showThermalHeatmap ?? true;

  const setViewAllFloors = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      updateViewOptions(prev => ({
        ...prev,
        viewAllFloors: typeof updater === 'function' ? updater(prev.viewAllFloors) : updater
      }));
    },
    [updateViewOptions]
  );
  const setActivePreset = useCallback(
    (preset: CameraPresetId) => {
      updateViewOptions(prev => (prev.activePreset === preset ? prev : { ...prev, activePreset: preset }));
    },
    [updateViewOptions]
  );
  const toggleWireframeMode = useCallback(() => {
    updateViewOptions(prev => ({ ...prev, wireframeMode: !prev.wireframeMode }));
  }, [updateViewOptions]);
  const setRenderQuality = useCallback(
    (quality: RenderQualityLevel) => {
      updateViewOptions(prev => (prev.renderQuality === quality ? prev : { ...prev, renderQuality: quality }));
    },
    [updateViewOptions]
  );
  const toggleShadowsEnabled = useCallback(() => {
    updateViewOptions(prev => ({ ...prev, shadowsEnabled: !prev.shadowsEnabled }));
  }, [updateViewOptions]);
  const toggleShowThermalHeatmap = useCallback(() => {
    updateViewOptions(prev => ({
      ...prev,
      showThermalHeatmap: !(prev.showThermalHeatmap ?? true)
    }));
  }, [updateViewOptions]);

  const [hoveredRackSubDevice, setHoveredRackSubDevice] = useState<HoveredRackSubDeviceInfo | null>(null);
  const rackTooltipTimerRef = useRef<number | null>(null);
  const clearRackTooltipTimer = useCallback(() => {
    if (rackTooltipTimerRef.current !== null) {
      window.clearTimeout(rackTooltipTimerRef.current);
      rackTooltipTimerRef.current = null;
    }
  }, []);
  const scheduleHideRackTooltip = useCallback(() => {
    clearRackTooltipTimer();
    rackTooltipTimerRef.current = window.setTimeout(() => {
      setHoveredRackSubDevice(null);
      rackTooltipTimerRef.current = null;
    }, 150);
  }, [clearRackTooltipTimer]);
  useEffect(() => {
    return () => {
      clearRackTooltipTimer();
    };
  }, [clearRackTooltipTimer]);

  const [dockDrawer, setDockDrawer] = useState<'none' | 'routing'>('none');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(loadSavedDockCollapsed);
  const [dockEdge, setDockEdge] = useState<DockEdge>(loadSavedDockEdge);
  const [dockFreePos, setDockFreePos] = useState<FloatingPanelPosition | null>(loadSavedDockFreePos);
  const [dockDragPreview, setDockDragPreview] = useState<{
    left: number;
    top: number;
    previewEdge: DockEdge;
    freePos?: FloatingPanelPosition;
  } | null>(null);
  const [draggingHud, setDraggingHud] = useState<{ label: string; x: number; y: number; metricText?: string } | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [preferredRouting, setPreferredRouting] = useState<CableEdge['routingType']>('orthogonal');
  const [rebuildNonce, setRebuildNonce] = useState(0);
  const [rendererEpoch, setRendererEpoch] = useState(0);

  const autoFrameNextBuildRef = useRef(true);
  const prevProjectIdRef = useRef(project.id);
  const prevViewAllFloorsRef = useRef(viewAllFloors);
  const prevActiveModeRef = useRef(project.activeMode);
  const prevActiveFloorIdRef = useRef(project.activeFloorId);

  const projectRef = useRef(project);
  projectRef.current = project;
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const isReadOnlyRef = useRef(isReadOnlyMode);
  isReadOnlyRef.current = isReadOnlyMode;
  const isSceneDragLockedRef = useRef(isSceneDragLocked);
  isSceneDragLockedRef.current = isSceneDragLocked;
  const connectSourceIdRef = useRef(connectSourceId);
  connectSourceIdRef.current = connectSourceId;
  const preferredRoutingRef = useRef(preferredRouting);
  preferredRoutingRef.current = preferredRouting;
  const explodeSpreadRef = useRef(explodeSpread);
  explodeSpreadRef.current = explodeSpread;
  const wireframeModeRef = useRef(wireframeMode);
  wireframeModeRef.current = wireframeMode;
  const renderQualityRef = useRef(renderQuality);
  renderQualityRef.current = renderQuality;
  const shadowsEnabledRef = useRef(shadowsEnabled);
  shadowsEnabledRef.current = shadowsEnabled;
  const updateViewOptionsRef = useRef(updateViewOptions);
  updateViewOptionsRef.current = updateViewOptions;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onAddCableRef = useRef(onAddCable);
  onAddCableRef.current = onAddCable;
  const onBeginDragSnapshotRef = useRef(onBeginDragSnapshot);
  onBeginDragSnapshotRef.current = onBeginDragSnapshot;
  const onMoveNodesTransientRef = useRef(onMoveNodesTransient);
  onMoveNodesTransientRef.current = onMoveNodesTransient;
  const onSnapNodesAndCommitDragRef = useRef(onSnapNodesAndCommitDrag);
  onSnapNodesAndCommitDragRef.current = onSnapNodesAndCommitDrag;
  const onRotateNodesTransientRef = useRef(onRotateNodesTransient);
  onRotateNodesTransientRef.current = onRotateNodesTransient;
  const onUpdateWifiCoverageTransientRef = useRef(onUpdateWifiCoverageTransient);
  onUpdateWifiCoverageTransientRef.current = onUpdateWifiCoverageTransient;
  const onUpdateCameraFovTransientRef = useRef(onUpdateCameraFovTransient);
  onUpdateCameraFovTransientRef.current = onUpdateCameraFovTransient;
  const onOpenDeepInspectRef = useRef(onOpenDeepInspect);
  onOpenDeepInspectRef.current = onOpenDeepInspect;

  const [dropHoverState, setDropHoverState] = useState<'allowed' | 'locked' | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    worldRoot: THREE.Group;
    axesGroup: THREE.Group;
    connectPreviewLine: THREE.Line;
    studioRig: StudioRigCleanup;
    resourceRegistry: ThreeResourceRegistry;
    shadowTex: THREE.Texture;
    lockBadgeTex: THREE.Texture;
    isSoftwareGl: boolean;
    transitioning: boolean;
    requestRender: () => void;
    origin: WorldCoordinateOrigin;
    activeFloorY: number;
    worldBounds: World3DBounds;
    nodeGroups: Map<string, { group: THREE.Group; node: DiagramNode; floorY: number }>;
    cableEntries: Populated3DCableEntry[];
  } | null>(null);

  // Filter project entities and device assets dynamically based on store.project.activeFloorId (unless viewing whole-building cutaway)
  const {
    activeFloorId: resolvedActiveFloorId,
    isFloorBasedMode: isFloorBasedMode3D,
    filteredProject,
    filteredAssets
  } = useFloorFiltered3DProject(project, viewAllFloors);

  // Resolve currently selected 3D device or rack within the active floor view
  const selectedTarget = useMemo(() => {
    if ((selection.type !== 'node' && selection.type !== 'rack') || !selection.id) return null;

    let primaryNode: DiagramNode | undefined;
    if (selection.type === 'rack') {
      primaryNode = filteredProject.nodes.find(
        n =>
          n.type === 'rack' &&
          (n.customData?.rackId === selection.id || n.id === selection.id)
      );
    } else {
      primaryNode = filteredProject.nodes.find(n => n.id === selection.id);
    }
    if (!primaryNode) return null;

    const idSet = new Set<string>([primaryNode.id]);
    if (selection.type === 'node' && selection.additionalIds?.length) {
      selection.additionalIds.forEach(id => idSet.add(id));
    }

    const targetNodes = filteredProject.nodes.filter(n => idSet.has(n.id));
    if (targetNodes.length === 0) return null;

    const allNodeLocked = targetNodes.every(n => isNodePositionLocked(n));
    const allEffectiveLocked = targetNodes.every(n =>
      isNodeEffectivelyLocked(n, filteredProject.settings, filteredAssets, false)
    );
    const layerLockedOnly = allEffectiveLocked && !allNodeLocked;

    const rackInfo =
      primaryNode.type === 'rack'
        ? filteredProject.racks.find(
            r =>
              r.id === primaryNode?.customData?.rackId ||
              r.id === primaryNode?.id ||
              r.name === primaryNode?.label
          )
        : undefined;
    const assetInfo = primaryNode.assetId ? filteredAssets[primaryNode.assetId] : undefined;
    const baseLabel = rackInfo?.name || assetInfo?.name || primaryNode.label;
    const wifiCov = targetNodes.length === 1 && primaryNode.type !== 'rack' ? resolveWifiCoverage(primaryNode, assetInfo) : null;
    const camFov = targetNodes.length === 1 && primaryNode.type !== 'rack' ? resolveCameraFov(primaryNode, assetInfo) : null;

    return {
      anchorNodeId: primaryNode.id,
      nodeIds: targetNodes.map(n => n.id),
      label: targetNodes.length > 1 ? `${baseLabel} (+${targetNodes.length - 1})` : baseLabel,
      isRack: primaryNode.type === 'rack',
      rackId: rackInfo?.id || primaryNode.id,
      isNodeLocked: allNodeLocked,
      isEffectiveLocked: allEffectiveLocked,
      layerLockedOnly,
      x: Math.round(primaryNode.x),
      y: Math.round(primaryNode.y),
      rotation: normalizeRotationDeg(primaryNode.rotation || 0),
      flipX: Boolean(primaryNode.flipX),
      flipY: Boolean(primaryNode.flipY),
      wifiCov,
      camFov,
      wifiLayerLocked: (filteredProject.settings.lockedLayers || []).includes('wifi'),
      fovLayerLocked: (filteredProject.settings.lockedLayers || []).includes('fov')
    };
  }, [filteredAssets, filteredProject, selection]);

  // Resolve currently selected 3D cable edge for routing/editing UI
  const selectedCable = useMemo(() => {
    if (selection.type !== 'edge' || !selection.id) return null;
    const cable = filteredProject.cables.find(c => c.id === selection.id);
    if (!cable) return null;
    const srcNode = filteredProject.nodes.find(n => n.id === cable.sourceNodeId);
    const tgtNode = filteredProject.nodes.find(n => n.id === cable.targetNodeId);
    return {
      cable,
      sourceLabel: srcNode?.label || 'Nguồn',
      targetLabel: tgtNode?.label || 'Đích'
    };
  }, [filteredProject.cables, filteredProject.nodes, selection]);

  const selectedPanel = useFloatingPanel({
    containerRef: rootRef,
    storageKey: 'hachihi:3d-selected-object-panel',
    defaultCollapsed: false,
    isOpen: Boolean((selectedTarget || selectedCable) && !draggingHud)
  });

  const connectSourceLabel = useMemo(() => {
    if (!connectSourceId) return null;
    return filteredProject.nodes.find(n => n.id === connectSourceId)?.label || 'Thiết bị';
  }, [connectSourceId, filteredProject.nodes]);

  // Persist dock edge & collapsed state cleanly
  useEffect(() => {
    try {
      window.localStorage.setItem(DOCK_EDGE_STORAGE_KEY, dockEdge);
    } catch {
      // ignore
    }
  }, [dockEdge]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DOCK_COLLAPSED_STORAGE_KEY, String(dockCollapsed));
    } catch {
      // ignore
    }
  }, [dockCollapsed]);

  // Clear in-progress connect session if 3D is locked, read-only, or tool switched away from connect
  useEffect(() => {
    if (isSceneDragLocked || isReadOnlyMode || activeTool !== 'connect') {
      if (connectSourceId) {
        setConnectSourceId(null);
      }
      const line = sceneRefs.current?.connectPreviewLine;
      if (line && line.visible) {
        line.visible = false;
        sceneRefs.current?.requestRender();
      }
    }
  }, [isSceneDragLocked, isReadOnlyMode, activeTool, connectSourceId]);

  const prevSceneDragLockedRef = useRef(isSceneDragLocked);
  useEffect(() => {
    if (prevSceneDragLockedRef.current && !isSceneDragLocked && !isReadOnlyMode) {
      setDockCollapsed(false);
      setDockDrawer(curr => (curr === 'none' ? 'routing' : curr));
    }
    prevSceneDragLockedRef.current = isSceneDragLocked;
  }, [isSceneDragLocked, isReadOnlyMode]);

  // Esc key cancels active 3D cable connection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && connectSourceIdRef.current) {
        setConnectSourceId(null);
        const line = sceneRefs.current?.connectPreviewLine;
        if (line) {
          line.visible = false;
          sceneRefs.current?.requestRender();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleSelectedLock = useCallback(() => {
    if (!selectedTarget || isReadOnlyMode || selectedTarget.layerLockedOnly) return;
    if (onToggleNodeLock) {
      onToggleNodeLock(selectedTarget.nodeIds);
      return;
    }
    if (onUpdateNode) {
      const nextLocked = !selectedTarget.isNodeLocked;
      for (const nodeId of selectedTarget.nodeIds) {
        const curr = projectRef.current.nodes.find(n => n.id === nodeId);
        if (!curr) continue;
        onUpdateNode(nodeId, {
          locked: nextLocked,
          customData: {
            ...(curr.customData || {}),
            locked: nextLocked
          }
        });
      }
    }
  }, [selectedTarget, isReadOnlyMode, onToggleNodeLock, onUpdateNode]);

  const updateFloatingOverlays = useCallback(() => {
    const refs = sceneRefs.current;
    const container = mountRef.current;
    if (!refs || !container) return;

    // 1. Update corner XYZ Axis Helper using camera's inverse rotation matrix (depth-sorted back-to-front)
    extractCameraRotationMatrix(refs.camera, _camRotMatrix);
    const projectedAxes = projectCornerAxesFromCameraMatrix(_camRotMatrix, 38, 22, 9);
    const axisRefs: Record<
      AxisId,
      {
        group: SVGGElement | null;
        posLine: SVGLineElement | null;
        negLine: SVGLineElement | null;
        dot: SVGCircleElement | null;
        text: SVGTextElement | null;
      }
    > = {
      X: {
        group: gizmoGroupXRef.current,
        posLine: gizmoPosLineXRef.current,
        negLine: gizmoNegLineXRef.current,
        dot: gizmoDotXRef.current,
        text: gizmoTextXRef.current
      },
      Y: {
        group: gizmoGroupYRef.current,
        posLine: gizmoPosLineYRef.current,
        negLine: gizmoNegLineYRef.current,
        dot: gizmoDotYRef.current,
        text: gizmoTextYRef.current
      },
      Z: {
        group: gizmoGroupZRef.current,
        posLine: gizmoPosLineZRef.current,
        negLine: gizmoNegLineZRef.current,
        dot: gizmoDotZRef.current,
        text: gizmoTextZRef.current
      }
    };

    const layerEl = gizmoLayerRef.current;
    for (const item of projectedAxes) {
      const el = axisRefs[item.axis];
      if (!el.group || !el.posLine || !el.negLine || !el.dot || !el.text) continue;
      el.posLine.setAttribute('x2', item.px.toFixed(1));
      el.posLine.setAttribute('y2', item.py.toFixed(1));
      el.negLine.setAttribute('x2', item.nx.toFixed(1));
      el.negLine.setAttribute('y2', item.ny.toFixed(1));
      el.dot.setAttribute('cx', item.px.toFixed(1));
      el.dot.setAttribute('cy', item.py.toFixed(1));
      el.text.setAttribute('x', item.tx.toFixed(1));
      el.text.setAttribute('y', (item.ty + 3.2).toFixed(1));
      el.group.setAttribute('opacity', item.opacity.toFixed(2));
      if (layerEl) {
        layerEl.appendChild(el.group);
      }
    }
  }, []);

  const updateFloatingOverlaysRef = useRef(updateFloatingOverlays);
  updateFloatingOverlaysRef.current = updateFloatingOverlays;

  const applyCameraPreset = useCallback((preset: CameraPresetId, immediate = false) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    setActivePreset(preset);
    const pose = computePoseForPreset(refs.worldBounds, preset);
    _targetCamPos.copy(pose.camPos);
    _targetCtrlTarget.copy(pose.target);

    if (immediate) {
      refs.camera.position.copy(_targetCamPos);
      refs.controls.target.copy(_targetCtrlTarget);
      refs.controls.update();
      refs.transitioning = false;
    } else {
      refs.transitioning = true;
    }
    refs.requestRender();
  }, [computePoseForPreset, setActivePreset]);

  const activePresetRef = useRef(activePreset);
  activePresetRef.current = activePreset;

  useImperativeHandle(
    ref,
    () => ({
      setCameraPreset: (preset: CameraPresetId) => {
        applyCameraPreset(preset, false);
      },
      fitToScreen: () => {
        applyCameraPreset(activePresetRef.current, false);
      },
      fitAllFloors: () => {
        if (!viewAllFloors) {
          autoFrameNextBuildRef.current = true;
          setViewAllFloors(true);
        } else {
          applyCameraPreset(activePresetRef.current, false);
        }
      },
      resetZoom: () => {
        applyCameraPreset('iso', false);
      },
      zoomIn: () => {
        const refs = sceneRefs.current;
        if (!refs) return;
        refs.transitioning = false;
        const dir = refs.camera.position.clone().sub(refs.controls.target);
        const dist = dir.length();
        const nextDist = Math.max(refs.controls.minDistance, dist * 0.8);
        dir.normalize().multiplyScalar(nextDist);
        refs.camera.position.copy(refs.controls.target).add(dir);
        refs.controls.update();
        refs.requestRender();
      },
      zoomOut: () => {
        const refs = sceneRefs.current;
        if (!refs) return;
        refs.transitioning = false;
        const dir = refs.camera.position.clone().sub(refs.controls.target);
        const dist = dir.length();
        const nextDist = Math.min(refs.controls.maxDistance, dist * 1.24);
        dir.normalize().multiplyScalar(nextDist);
        refs.camera.position.copy(refs.controls.target).add(dir);
        refs.controls.update();
        refs.requestRender();
      },
      isContextLost: () => {
        const refs = sceneRefs.current;
        if (!refs) return true;
        try {
          return refs.renderer.getContext().isContextLost();
        } catch {
          return true;
        }
      },
      captureImage: async (reqOpts) => {
        const refs = sceneRefs.current;
        if (!refs) {
          throw new Error('Không thể chụp ảnh 3D vì WebGL Scene chưa được khởi tạo.');
        }
        const gl = refs.renderer.getContext();
        if (gl.isContextLost()) {
          throw new Error('WebGL Context đã bị mất, không thể kết xuất hình ảnh 3D.');
        }

        const w = Math.max(320, Math.min(3840, Math.round(reqOpts?.width ?? 1920)));
        const h = Math.max(240, Math.min(2160, Math.round(reqOpts?.height ?? 1080)));
        const background = reqOpts?.background ?? 'light';
        const usedPreset = reqOpts?.preset ?? activePresetRef.current;

        const prevTarget = refs.renderer.getRenderTarget();
        const prevAspect = refs.camera.aspect;
        const prevCamPos = refs.camera.position.clone();
        const prevCtrlTarget = refs.controls.target.clone();
        const prevBackground = refs.scene.background;
        const prevFog = refs.scene.fog;
        const prevAxesVisible = refs.axesGroup.visible;
        const prevPreviewVisible = refs.connectPreviewLine.visible;
        const prevDark = projectRef.current.settings.isDarkMode;
        const prevTransitioning = refs.transitioning;

        let rt: THREE.WebGLRenderTarget | null = null;
        try {
          const wantSamples = !refs.isSoftwareGl && refs.renderer.capabilities.isWebGL2 ? 4 : 0;
          try {
            rt = new THREE.WebGLRenderTarget(w, h, {
              minFilter: THREE.LinearFilter,
              magFilter: THREE.LinearFilter,
              format: THREE.RGBAFormat,
              type: THREE.UnsignedByteType,
              samples: wantSamples
            });
          } catch {
            rt = new THREE.WebGLRenderTarget(w, h, {
              minFilter: THREE.LinearFilter,
              magFilter: THREE.LinearFilter,
              format: THREE.RGBAFormat,
              type: THREE.UnsignedByteType,
              samples: 0
            });
          }

          refs.transitioning = false;
          refs.axesGroup.visible = false;
          refs.connectPreviewLine.visible = false;

          if (background === 'dark') {
            refs.studioRig.updateTheme(true);
          } else {
            refs.studioRig.updateTheme(false);
            refs.scene.background = new THREE.Color(0xffffff);
            refs.scene.fog = null;
          }

          if (reqOpts?.preset) {
            const pose = computePoseForPreset(refs.worldBounds, reqOpts.preset);
            refs.camera.position.copy(pose.camPos);
            refs.controls.target.copy(pose.target);
          }

          refs.camera.aspect = w / h;
          refs.camera.updateProjectionMatrix();
          refs.controls.update();

          refs.renderer.setRenderTarget(rt);
          refs.renderer.clear();
          refs.renderer.render(refs.scene, refs.camera);

          const rawPixels = new Uint8Array(w * h * 4);
          refs.renderer.readRenderTargetPixels(rt, 0, 0, w, h, rawPixels);

          const outCanvas = document.createElement('canvas');
          outCanvas.width = w;
          outCanvas.height = h;
          const ctx = outCanvas.getContext('2d');
          if (!ctx) {
            throw new Error('Trình duyệt không hỗ trợ 2D Canvas để đọc ảnh chụp 3D.');
          }
          const imgData = ctx.createImageData(w, h);
          const rowBytes = w * 4;
          for (let row = 0; row < h; row++) {
            const srcStart = (h - 1 - row) * rowBytes;
            imgData.data.set(rawPixels.subarray(srcStart, srcStart + rowBytes), row * rowBytes);
          }
          ctx.putImageData(imgData, 0, 0);

          const dataUrl = outCanvas.toDataURL('image/png');
          const blob = await new Promise<Blob>((resolve, reject) => {
            outCanvas.toBlob(b => {
              if (b && b.size > 0) resolve(b);
              else reject(new Error('Không thể tạo PNG Blob từ bộ đệm khung hình 3D.'));
            }, 'image/png', 1);
          });

          return {
            blob,
            dataUrl,
            width: w,
            height: h,
            preset: usedPreset,
            background
          };
        } finally {
          refs.renderer.setRenderTarget(prevTarget);
          refs.camera.aspect = prevAspect;
          refs.camera.position.copy(prevCamPos);
          refs.controls.target.copy(prevCtrlTarget);
          refs.camera.updateProjectionMatrix();
          refs.controls.update();
          refs.studioRig.updateTheme(prevDark);
          refs.scene.background = prevBackground;
          refs.scene.fog = prevFog;
          refs.axesGroup.visible = prevAxesVisible;
          refs.connectPreviewLine.visible = prevPreviewVisible;
          refs.transitioning = prevTransitioning;
          rt?.dispose();
          refs.requestRender();
        }
      }
    }),
    [applyCameraPreset]
  );

  // Initialize WebGL Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance'
      });
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Trình duyệt không hỗ trợ WebGL 3D.'
      );
      return;
    }

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 640;
    renderer.setPixelRatio(
      getPixelRatioForQuality(renderQualityRef.current, window.devicePixelRatio || 1, isSoftwareGl)
    );
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 180);
    camera.position.set(13, 11.5, 13.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 3;
    controls.maxDistance = 48;
    controls.target.set(0, 0.4, 0);
    controls.update();

    const resourceRegistry = new ThreeResourceRegistry();
    const studioRig = setupStudioEnvironment(
      scene,
      renderer,
      project.settings.isDarkMode,
      isSoftwareGl,
      resourceRegistry
    );
    if (isSoftwareGl && shadowsEnabledRef.current) {
      studioRig.setShadowsEnabled(false);
      updateViewOptionsRef.current(prev =>
        prev.shadowsEnabled ? { ...prev, shadowsEnabled: false } : prev
      );
    } else {
      studioRig.setShadowsEnabled(shadowsEnabledRef.current);
    }
    studioRig.setRenderQuality(
      renderQualityRef.current as StudioRenderQuality,
      isSoftwareGl,
      isSoftwareGl ? false : shadowsEnabledRef.current
    );
    const shadowTex = createContactShadowTexture();
    const lockBadgeTex = createLockBadgeTexture();
    resourceRegistry.pinTexture(shadowTex);
    resourceRegistry.pinTexture(lockBadgeTex);

    const worldRoot = new THREE.Group();
    worldRoot.name = 'infrastructure_world_root';
    scene.add(worldRoot);

    const axesGroup = createWorldAxesHelper(2.6);
    resourceRegistry.trackObjectTree(axesGroup, 'overlay');
    scene.add(axesGroup);

    const PREVIEW_MAX_POINTS = 32;
    const previewPositions = new Float32Array(PREVIEW_MAX_POINTS * 3);
    const previewPosAttr = new THREE.BufferAttribute(previewPositions, 3);
    previewPosAttr.setUsage(THREE.DynamicDrawUsage);
    const previewGeo = new THREE.BufferGeometry();
    previewGeo.setAttribute('position', previewPosAttr);
    previewGeo.setDrawRange(0, 2);
    const previewMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92
    });
    const connectPreviewLine = new THREE.Line(previewGeo, previewMat);
    connectPreviewLine.visible = false;
    connectPreviewLine.frustumCulled = false;
    connectPreviewLine.renderOrder = 15;
    connectPreviewLine.name = 'connect_preview_line';
    resourceRegistry.trackObjectTree(connectPreviewLine, 'overlay');
    scene.add(connectPreviewLine);

    let rafId = 0;
    let needsRender = true;
    let lastTime = performance.now();
    let disposed = false;

    const scheduleFrame = () => {
      if (disposed || rafId !== 0) return;
      rafId = requestAnimationFrame(tick);
    };

    const requestRender = () => {
      needsRender = true;
      scheduleFrame();
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const refs = sceneRefs.current;
      let stillAnimating = false;

      if (refs?.transitioning) {
        const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-9 * dt);
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetCtrlTarget, alpha);
        if (
          camera.position.distanceTo(_targetCamPos) < 0.04 &&
          controls.target.distanceTo(_targetCtrlTarget) < 0.04
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetCtrlTarget);
          refs.transitioning = false;
        } else {
          stillAnimating = true;
        }
      }

      const dampingChanged = controls.update();
      if (needsRender || dampingChanged || stillAnimating) {
        needsRender = false;
        renderer.render(scene, camera);
        updateFloatingOverlaysRef.current();
      }

      if (stillAnimating || (controls.enableDamping && dampingChanged)) {
        scheduleFrame();
      }
    };

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      worldRoot,
      axesGroup,
      connectPreviewLine,
      studioRig,
      resourceRegistry,
      shadowTex,
      lockBadgeTex,
      isSoftwareGl,
      transitioning: false,
      requestRender,
      origin: { centerX: 500, centerY: 320 },
      activeFloorY: 0,
      worldBounds: {
        minX: -8,
        maxX: 8,
        minY: 0,
        maxY: 3,
        minZ: -6,
        maxZ: 6,
        centerX: 0,
        centerY: 0.4,
        centerZ: 0,
        size: 16
      },
      nodeGroups: new Map(),
      cableEntries: []
    };

    const handleControlChange = () => {
      requestRender();
    };
    const handleControlStart = () => {
      if (sceneRefs.current) sceneRefs.current.transitioning = false;
    };
    controls.addEventListener('change', handleControlChange);
    controls.addEventListener('start', handleControlStart);

    // ResizeObserver
    const resizeObs = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObs.observe(container);

    const setPointerRay = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
    };

    const pickObjectAt = (clientX: number, clientY: number) => {
      setPointerRay(clientX, clientY);
      const hits = _raycaster.intersectObjects(worldRoot.children, true);
      return pick3DObjectFromHits(hits, !isSceneDragLockedRef.current && !isReadOnlyRef.current);
    };

    const updateConnectPreview = (clientX: number, clientY: number) => {
      const refs = sceneRefs.current;
      const srcId = connectSourceIdRef.current;
      if (!refs || !srcId) {
        if (refs?.connectPreviewLine.visible) {
          refs.connectPreviewLine.visible = false;
          refs.requestRender();
        }
        return;
      }
      const srcEntry = refs.nodeGroups.get(srcId);
      if (!srcEntry) {
        refs.connectPreviewLine.visible = false;
        return;
      }

      const picked = pickObjectAt(clientX, clientY);
      let tgtCenter: { x: number; z: number } | null = null;
      let tgtIsRack = false;

      if (picked && (picked.selectType === 'node' || picked.selectType === 'rack') && picked.nodeId !== srcId) {
        const tgtEntry = refs.nodeGroups.get(picked.nodeId);
        if (tgtEntry) {
          tgtCenter = { x: tgtEntry.group.position.x, z: tgtEntry.group.position.z };
          tgtIsRack = tgtEntry.node.type === 'rack';
        }
      }

      if (!tgtCenter) {
        setPointerRay(clientX, clientY);
        const plane = new THREE.Plane(_planeNormal, -0.45);
        const hit = _raycaster.ray.intersectPlane(plane, _dragHitPoint);
        if (!hit) return;
        tgtCenter = { x: hit.x, z: hit.z };
      }

      const { curve } = build3DCableCurve(
        { routingType: preferredRoutingRef.current, strokeWidth: 2 },
        { x: srcEntry.group.position.x, z: srcEntry.group.position.z },
        tgtCenter,
        srcEntry.node.type === 'rack',
        tgtIsRack,
        0,
        1,
        explodeSpreadRef.current,
        refs.origin,
        srcEntry.floorY,
        picked && (picked.selectType === 'node' || picked.selectType === 'rack')
          ? (refs.nodeGroups.get(picked.nodeId)?.floorY ?? srcEntry.floorY)
          : srcEntry.floorY
      );
      const pts = curve.getPoints(28);
      const count = Math.min(PREVIEW_MAX_POINTS, pts.length);
      for (let i = 0; i < count; i++) {
        previewPositions[i * 3] = pts[i].x;
        previewPositions[i * 3 + 1] = pts[i].y;
        previewPositions[i * 3 + 2] = pts[i].z;
      }
      previewPosAttr.needsUpdate = true;
      previewGeo.setDrawRange(0, count);
      refs.connectPreviewLine.visible = true;
      refs.requestRender();
    };

    let lastHoverCheck = 0;

    const handlePointerDown = (e: PointerEvent) => {
      // Only primary mouse/touch button initiates object interaction; right/middle stay camera pan/zoom
      if (e.button !== 0) return;

      const refs = sceneRefs.current;
      if (!refs) return;
      clearRackTooltipTimer();
      setHoveredRackSubDevice(null);

      const picked = pickObjectAt(e.clientX, e.clientY);

      // Unlocked 3D cable connect workflow
      if (
        activeToolRef.current === 'connect' &&
        !isSceneDragLockedRef.current &&
        !isReadOnlyRef.current
      ) {
        dragSessionRef.current = null;
        if (picked && (picked.selectType === 'node' || picked.selectType === 'rack')) {
          const currSrc = connectSourceIdRef.current;
          if (!currSrc) {
            setConnectSourceId(picked.nodeId);
            onSelectRef.current(picked.selectType, picked.selectId);
            updateConnectPreview(e.clientX, e.clientY);
          } else if (currSrc !== picked.nodeId) {
            onAddCableRef.current?.(currSrc, picked.nodeId, undefined, undefined, {
              routingType: preferredRoutingRef.current
            });
            setConnectSourceId(null);
            refs.connectPreviewLine.visible = false;
            refs.requestRender();
          } else {
            setConnectSourceId(null);
            refs.connectPreviewLine.visible = false;
            refs.requestRender();
          }
        } else if (picked && picked.selectType === 'edge') {
          onSelectRef.current('edge', picked.selectId);
        } else {
          setConnectSourceId(null);
          refs.connectPreviewLine.visible = false;
          refs.requestRender();
        }
        return;
      }

      if (!picked) {
        dragSessionRef.current = null;
        return;
      }

      if (picked.selectType === 'edge') {
        dragSessionRef.current = {
          mode: 'move',
          pointerId: e.pointerId,
          nodeId: '',
          selectType: 'edge',
          selectId: picked.selectId,
          label: picked.label,
          preserveSelection: false,
          items: [],
          draggedIdSet: new Set(),
          dragPlane: new THREE.Plane(),
          startClientPos: { x: e.clientX, y: e.clientY },
          startHitPoint: new THREE.Vector3(),
          startAnchorX: 0,
          startAnchorY: 0,
          lastAppliedDx: 0,
          lastAppliedDy: 0,
          hasMoved: false
        };
        return;
      }

      const entry = refs.nodeGroups.get(picked.nodeId);
      const currProject = projectRef.current;

      // Interactive 3D Gizmo drag ('rotate' | 'wifi-range' | 'camera-range')
      if (
        picked.gizmoAction &&
        entry &&
        !isReadOnlyRef.current &&
        !isSceneDragLockedRef.current &&
        !isNodeEffectivelyLocked(entry.node, currProject.settings, currProject.assets, false)
      ) {
        const dragPlane = new THREE.Plane(_planeNormal, -entry.group.position.y);
        setPointerRay(e.clientX, e.clientY);
        const hitStart = _raycaster.ray.intersectPlane(dragPlane, new THREE.Vector3());
        if (!hitStart) return;

        refs.transitioning = false;
        controls.enabled = false;
        renderer.domElement.style.cursor = 'grabbing';
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        dragSessionRef.current = {
          mode: picked.gizmoAction,
          pointerId: e.pointerId,
          nodeId: picked.nodeId,
          selectType: picked.selectType,
          selectId: picked.selectId,
          label: picked.label,
          preserveSelection: true,
          items: [
            {
              nodeId: picked.nodeId,
              group: entry.group,
              startGroupPos: entry.group.position.clone(),
              startNodeX: entry.node.x,
              startNodeY: entry.node.y
            }
          ],
          draggedIdSet: new Set([picked.nodeId]),
          dragPlane,
          startClientPos: { x: e.clientX, y: e.clientY },
          startHitPoint: hitStart,
          startAnchorX: entry.node.x,
          startAnchorY: entry.node.y,
          lastAppliedDx: 0,
          lastAppliedDy: 0,
          hasMoved: false
        };
        return;
      }

      const isLocked =
        !entry ||
        !canDragNodeIn3DScene(entry.node, currProject.settings, currProject.assets, {
          isReadOnlyMode: isReadOnlyRef.current,
          isSceneDragLocked: isSceneDragLockedRef.current
        });

      if (isLocked || !onMoveNodesTransientRef.current) {
        // Still allow click-to-select on locked or read-only objects (cannot drag!)
        dragSessionRef.current = {
          mode: 'move',
          pointerId: e.pointerId,
          nodeId: picked.nodeId,
          selectType: picked.selectType,
          selectId: picked.selectId,
          label: picked.label,
          preserveSelection: false,
          items: [],
          draggedIdSet: new Set(),
          dragPlane: new THREE.Plane(),
          startClientPos: { x: e.clientX, y: e.clientY },
          startHitPoint: new THREE.Vector3(),
          startAnchorX: 0,
          startAnchorY: 0,
          lastAppliedDx: 0,
          lastAppliedDy: 0,
          hasMoved: false
        };
        return;
      }

      const dragPlane = new THREE.Plane(_planeNormal, -entry.group.position.y);
      setPointerRay(e.clientX, e.clientY);
      const hitStart = _raycaster.ray.intersectPlane(dragPlane, new THREE.Vector3());
      if (!hitStart) return;

      // Match 2D Canvas behavior: move multi-selected nodes or group peers together
      const currSelection = selectionRef.current;
      const currentSelectedIds = new Set<string>();
      if (currSelection.type === 'node' && currSelection.id) {
        currentSelectedIds.add(currSelection.id);
        currSelection.additionalIds?.forEach(id => currentSelectedIds.add(id));
      }
      const isMultiNodeSelected = currentSelectedIds.size > 1 && currentSelectedIds.has(picked.nodeId);

      const candidateIds = new Set<string>([picked.nodeId]);
      if (isMultiNodeSelected) {
        currentSelectedIds.forEach(id => candidateIds.add(id));
      } else if (entry.node.groupId) {
        refs.nodeGroups.forEach((peer, peerId) => {
          if (peer.node.groupId === entry.node.groupId) {
            candidateIds.add(peerId);
          }
        });
      }

      const items: DragSessionItem[] = [];
      const draggedIdSet = new Set<string>();
      candidateIds.forEach(id => {
        const peer = refs.nodeGroups.get(id);
        if (!peer) return;
        if (isNodeEffectivelyLocked(peer.node, currProject.settings, currProject.assets, false)) return;
        draggedIdSet.add(id);
        items.push({
          nodeId: id,
          group: peer.group,
          startGroupPos: peer.group.position.clone(),
          startNodeX: peer.node.x,
          startNodeY: peer.node.y
        });
      });

      if (items.length === 0) return;

      refs.transitioning = false;
      controls.enabled = false;
      renderer.domElement.style.cursor = 'grabbing';
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic event capture errors
      }

      dragSessionRef.current = {
        mode: 'move',
        pointerId: e.pointerId,
        nodeId: picked.nodeId,
        selectType: picked.selectType,
        selectId: picked.selectId,
        label: items.length > 1 ? `${picked.label} (+${items.length - 1})` : picked.label,
        preserveSelection: isMultiNodeSelected,
        items,
        draggedIdSet,
        dragPlane,
        startClientPos: { x: e.clientX, y: e.clientY },
        startHitPoint: hitStart,
        startAnchorX: entry.node.x,
        startAnchorY: entry.node.y,
        lastAppliedDx: 0,
        lastAppliedDy: 0,
        hasMoved: false
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const refs = sceneRefs.current;
      if (!refs) return;

      const drag = dragSessionRef.current;
      if (drag && !controls.enabled) {
        const clientDist = Math.hypot(e.clientX - drag.startClientPos.x, e.clientY - drag.startClientPos.y);
        if (!drag.hasMoved && clientDist <= 4) {
          return;
        }

        if (!drag.hasMoved) {
          drag.hasMoved = true;
          if (!drag.preserveSelection) {
            onSelectRef.current(drag.selectType, drag.selectId);
          }
          onBeginDragSnapshotRef.current?.();
        }

        setPointerRay(e.clientX, e.clientY);
        const hit = _raycaster.ray.intersectPlane(drag.dragPlane, _dragHitPoint);
        if (!hit) return;

        if (drag.mode === 'rotate') {
          const item = drag.items[0];
          if (!item) return;
          const rawDeg =
            (Math.atan2(hit.z - item.group.position.z, hit.x - item.group.position.x) * 180) / Math.PI;
          const nextDeg = e.shiftKey
            ? normalizeRotationDeg(Math.round(rawDeg / 15) * 15)
            : Math.round(normalizeRotationDeg(rawDeg));

          item.group.rotation.y = rotationDegToThreeYRad(nextDeg);
          syncInstancedDeviceGroupTransform(item.group);
          onRotateNodesTransientRef.current?.([drag.nodeId], nextDeg);
          setDraggingHud({
            label: drag.label,
            x: Math.round(drag.startAnchorX),
            y: Math.round(drag.startAnchorY),
            metricText: `Xoay ${nextDeg}°`
          });
          refs.requestRender();
          return;
        }

        if (
          drag.mode === 'wifi-range' ||
          drag.mode === 'wifi-angle' ||
          drag.mode === 'camera-range' ||
          drag.mode === 'camera-angle'
        ) {
          const item = drag.items[0];
          const entry = refs.nodeGroups.get(drag.nodeId);
          const currProj = projectRef.current;
          if (!item || !entry) return;

          const distWorld = Math.hypot(hit.x - item.group.position.x, hit.z - item.group.position.z);
          const pointerAngleDeg =
            (Math.atan2(hit.z - item.group.position.z, hit.x - item.group.position.x) * 180) / Math.PI;
          const scalePx = normalizeScalePxPerMeter(currProj.settings.scale);
          const liveNode = currProj.nodes.find(n => n.id === drag.nodeId) || entry.node;
          const liveAsset = liveNode.assetId ? currProj.assets[liveNode.assetId] : undefined;

          if (drag.mode === 'wifi-range') {
            const nextRadius = clampWifiRadiusMeters(distWorld / (WORLD_SCALE * scalePx));
            const curWifi = resolveWifiCoverage(liveNode, liveAsset);
            const curAngle = curWifi?.angleDeg ?? 360;
            const areaSqm = computeSectorAreaSqm(nextRadius, curAngle);
            onUpdateWifiCoverageTransientRef.current?.(drag.nodeId, { radiusMeters: nextRadius });
            const patchedNode: DiagramNode = {
              ...liveNode,
              customData: { ...liveNode.customData, coverageRadiusMeters: nextRadius }
            };
            const patchedAsset = liveAsset?.wifiSpecs
              ? {
                  ...liveAsset,
                  wifiSpecs: { ...liveAsset.wifiSpecs, coverageRadiusMeters: nextRadius }
                }
              : liveAsset;
            refreshNode3DCoverageAndGizmos(item.group, patchedNode, patchedAsset, currProj, {
              isSelected: true,
              isLocked: false,
              interactiveUnlocked: true
            });
            setDraggingHud({
              label: drag.label,
              x: Math.round(drag.startAnchorX),
              y: Math.round(drag.startAnchorY),
              metricText: `Phủ Wi-Fi ${nextRadius} m (~${areaSqm} m²)`
            });
          } else if (drag.mode === 'wifi-angle') {
            const halfDiff = Math.abs(signedAngularDiffDeg(liveNode.rotation || 0, pointerAngleDeg));
            const rawAngle = e.shiftKey ? Math.round((halfDiff * 2) / 15) * 15 : Math.round(halfDiff * 2);
            const nextAngle = clampWifiAngleDeg(rawAngle);
            const curWifi = resolveWifiCoverage(liveNode, liveAsset);
            const curRadius = curWifi?.radiusMeters ?? 18;
            const areaSqm = computeSectorAreaSqm(curRadius, nextAngle);
            onUpdateWifiCoverageTransientRef.current?.(drag.nodeId, { angleDeg: nextAngle });
            const patchedNode: DiagramNode = {
              ...liveNode,
              customData: { ...liveNode.customData, coverageAngleDeg: nextAngle }
            };
            const patchedAsset = liveAsset?.wifiSpecs
              ? {
                  ...liveAsset,
                  wifiSpecs: { ...liveAsset.wifiSpecs, coverageAngleDeg: nextAngle }
                }
              : liveAsset;
            refreshNode3DCoverageAndGizmos(item.group, patchedNode, patchedAsset, currProj, {
              isSelected: true,
              isLocked: false,
              interactiveUnlocked: true
            });
            setDraggingHud({
              label: drag.label,
              x: Math.round(drag.startAnchorX),
              y: Math.round(drag.startAnchorY),
              metricText: `Góc Wi-Fi ${nextAngle}° (~${areaSqm} m²)`
            });
          } else if (drag.mode === 'camera-range') {
            const nextRange = clampCameraRangeMeters(
              distWorld / (WORLD_SCALE * scalePx * CAMERA_FOV_SCALE_FACTOR)
            );
            const curCam = resolveCameraFov(liveNode, liveAsset);
            const curFov = curCam?.fovAngle ?? 90;
            const areaSqm = computeSectorAreaSqm(nextRange, curFov);
            onUpdateCameraFovTransientRef.current?.(drag.nodeId, { irDistanceMeters: nextRange });
            const patchedNode: DiagramNode = {
              ...liveNode,
              customData: { ...liveNode.customData, irDistance: nextRange }
            };
            const patchedAsset = liveAsset?.cameraSpecs
              ? {
                  ...liveAsset,
                  cameraSpecs: { ...liveAsset.cameraSpecs, irDistanceMeters: nextRange }
                }
              : liveAsset;
            refreshNode3DCoverageAndGizmos(item.group, patchedNode, patchedAsset, currProj, {
              isSelected: true,
              isLocked: false,
              interactiveUnlocked: true
            });
            setDraggingHud({
              label: drag.label,
              x: Math.round(drag.startAnchorX),
              y: Math.round(drag.startAnchorY),
              metricText: `Tầm Camera ${nextRange} m (~${areaSqm} m²)`
            });
          } else {
            const halfDiff = Math.abs(signedAngularDiffDeg(liveNode.rotation || 0, pointerAngleDeg));
            const rawFov = e.shiftKey ? Math.round((halfDiff * 2) / 5) * 5 : Math.round(halfDiff * 2);
            const nextFov = clampCameraFovDeg(rawFov);
            const curCam = resolveCameraFov(liveNode, liveAsset);
            const curRange = curCam?.rangeMeters ?? 30;
            const areaSqm = computeSectorAreaSqm(curRange, nextFov);
            onUpdateCameraFovTransientRef.current?.(drag.nodeId, { fovAngle: nextFov });
            const patchedNode: DiagramNode = {
              ...liveNode,
              customData: { ...liveNode.customData, fov: nextFov }
            };
            const patchedAsset = liveAsset?.cameraSpecs
              ? {
                  ...liveAsset,
                  cameraSpecs: { ...liveAsset.cameraSpecs, fovAngle: nextFov }
                }
              : liveAsset;
            refreshNode3DCoverageAndGizmos(item.group, patchedNode, patchedAsset, currProj, {
              isSelected: true,
              isLocked: false,
              interactiveUnlocked: true
            });
            setDraggingHud({
              label: drag.label,
              x: Math.round(drag.startAnchorX),
              y: Math.round(drag.startAnchorY),
              metricText: `Góc FOV ${nextFov}° (~${areaSqm} m²)`
            });
          }
          refs.requestRender();
          return;
        }

        const dxWorld = hit.x - drag.startHitPoint.x;
        const dzWorld = hit.z - drag.startHitPoint.z;

        const minAllowedDx = Math.max(...drag.items.map(it => 10 - it.startNodeX));
        const minAllowedDy = Math.max(...drag.items.map(it => 10 - it.startNodeY));
        const totalDx = Math.max(minAllowedDx, dxWorld / WORLD_SCALE);
        const totalDy = Math.max(minAllowedDy, dzWorld / WORLD_SCALE);

        // 1) Update all dragged 3D mesh groups immediately at 60fps
        for (const item of drag.items) {
          item.group.position.set(
            item.startGroupPos.x + totalDx * WORLD_SCALE,
            item.startGroupPos.y,
            item.startGroupPos.z + totalDy * WORLD_SCALE
          );
          syncInstancedDeviceGroupTransform(item.group);
        }

        // 2) Update connected 3D cables in real time
        for (const ce of refs.cableEntries) {
          if (!drag.draggedIdSet.has(ce.sourceNodeId) && !drag.draggedIdSet.has(ce.targetNodeId)) continue;
          const srcEntry = refs.nodeGroups.get(ce.sourceNodeId);
          const tgtEntry = refs.nodeGroups.get(ce.targetNodeId);
          if (!srcEntry || !tgtEntry) continue;
          const srcGrp = srcEntry.group;
          const tgtGrp = tgtEntry.group;
          const routeSyncOpts = {
            bundleOffsetPx: ce.bundleOffsetPx,
            bundleNormal: ce.bundleNormal,
            srcElevationZ: ce.srcElevationZ,
            tgtElevationZ: ce.tgtElevationZ
          };
          const nextCurve = build3DCableCurve(
            ce.cable,
            { x: srcGrp.position.x, z: srcGrp.position.z },
            { x: tgtGrp.position.x, z: tgtGrp.position.z },
            ce.sourceIsRack,
            ce.targetIsRack,
            ce.laneIndex,
            ce.laneCount,
            explodeSpreadRef.current,
            refs.origin,
            srcEntry.floorY,
            tgtEntry.floorY,
            routeSyncOpts
          );
          ce.midWorld.copy(nextCurve.midWorld);
          const nextGeo = build3DCableGeometry(
            ce.cable,
            { x: srcGrp.position.x, z: srcGrp.position.z },
            { x: tgtGrp.position.x, z: tgtGrp.position.z },
            ce.sourceIsRack,
            ce.targetIsRack,
            ce.laneIndex,
            ce.laneCount,
            explodeSpreadRef.current,
            refs.origin,
            selectionRef.current.type === 'edge' && selectionRef.current.id === ce.cable.id,
            srcEntry.floorY,
            tgtEntry.floorY,
            'high',
            routeSyncOpts
          );
          ce.mesh.geometry.dispose();
          ce.mesh.geometry = refs.resourceRegistry.trackGeometry(nextGeo, 'world');
        }

        // 3) Sync live delta into store (rebuild effect skips while dragSessionRef is active)
        const stepDx = totalDx - drag.lastAppliedDx;
        const stepDy = totalDy - drag.lastAppliedDy;
        if (stepDx !== 0 || stepDy !== 0) {
          drag.lastAppliedDx = totalDx;
          drag.lastAppliedDy = totalDy;
          onMoveNodesTransientRef.current?.(Array.from(drag.draggedIdSet), stepDx, stepDy);
        }

        setDraggingHud({
          label: drag.label,
          x: Math.round(drag.startAnchorX + totalDx),
          y: Math.round(drag.startAnchorY + totalDy)
        });
        refs.requestRender();
        return;
      }

      if (
        activeToolRef.current === 'connect' &&
        !isSceneDragLockedRef.current &&
        !isReadOnlyRef.current
      ) {
        if (connectSourceIdRef.current) {
          updateConnectPreview(e.clientX, e.clientY);
        }
        renderer.domElement.style.cursor = 'crosshair';
        return;
      }

      // Throttled hover cursor feedback when not dragging
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const picked = pickObjectAt(e.clientX, e.clientY);
      if (picked && !isReadOnlyRef.current) {
        if (picked.selectType === 'edge' || isSceneDragLockedRef.current) {
          renderer.domElement.style.cursor = 'pointer';
        } else {
          const entry = refs.nodeGroups.get(picked.nodeId);
          const currProj = projectRef.current;
          const canMove =
            entry &&
            canDragNodeIn3DScene(entry.node, currProj.settings, currProj.assets, {
              isReadOnlyMode: isReadOnlyRef.current,
              isSceneDragLocked: false
            });
          renderer.domElement.style.cursor = canMove ? 'grab' : 'not-allowed';
        }
      } else {
        renderer.domElement.style.cursor = 'default';
      }

      // Raycast 3D rack sub-device blades for interactive technical specs tooltip
      setPointerRay(e.clientX, e.clientY);
      const bladeHits = _raycaster.intersectObjects(refs.worldRoot.children, true);
      let matchedBladeHit: THREE.Intersection | null = null;
      for (const hit of bladeHits) {
        if (hit.object.userData?.subDeviceAssetId) {
          matchedBladeHit = hit;
          break;
        }
      }
      if (matchedBladeHit) {
        const ud = matchedBladeHit.object.userData;
        const currProj = projectRef.current;
        const asset = currProj.assets[ud.subDeviceAssetId as string];
        if (asset) {
          const rack = currProj.racks.find(r => r.id === ud.subDeviceRackId);
          const rackNode = currProj.nodes.find(n => n.id === (ud.nodeId as string));
          const thermalData = computeRackThermalOverlayData(rack, currProj.assets, rackNode);
          const startU = (ud.subDeviceStartU as number) || 1;
          const uHeight = (ud.subDeviceUHeight as number) || getAssetUHeight(asset);
          const subThermal = getSubDeviceThermalReading(thermalData, startU, uHeight);
          clearRackTooltipTimer();
          setHoveredRackSubDevice({
            rackId: rack?.id || (ud.subDeviceRackId as string) || '',
            rackNodeId: (ud.nodeId as string) || '',
            rackName: rack?.name || rackNode?.label || 'Tủ Rack',
            asset,
            startU,
            uHeight,
            side: (ud.subDeviceSide as 'front' | 'rear') || 'front',
            tempC: typeof ud.subDeviceTempC === 'number' ? ud.subDeviceTempC : subThermal.tempC,
            zone: (ud.subDeviceZone as ThermalRiskLevel) || subThermal.zone,
            heatBtuPerHour:
              typeof ud.subDeviceHeatBtu === 'number'
                ? ud.subDeviceHeatBtu
                : Math.round((asset.powerWatts || 0) * 3.41214),
            clientX: e.clientX,
            clientY: e.clientY
          });
        } else {
          scheduleHideRackTooltip();
        }
      } else {
        scheduleHideRackTooltip();
      }
    };

    const finishPointerInteraction = (e: PointerEvent, cancelled = false) => {
      const drag = dragSessionRef.current;
      const wasOrbiting = controls.enabled;

      if (!controls.enabled) {
        controls.enabled = true;
        try {
          if (drag && renderer.domElement.hasPointerCapture(drag.pointerId)) {
            renderer.domElement.releasePointerCapture(drag.pointerId);
          }
        } catch {
          // ignore
        }
      }

      renderer.domElement.style.cursor = 'default';
      setDraggingHud(null);

      if (drag?.hasMoved && !cancelled) {
        const committedIds = drag.mode === 'move' ? Array.from(drag.draggedIdSet) : [];
        dragSessionRef.current = null;
        onSnapNodesAndCommitDragRef.current?.(committedIds);
        setRebuildNonce(n => n + 1);
        return;
      }

      dragSessionRef.current = null;

      if (cancelled) {
        setRebuildNonce(n => n + 1);
        return;
      }

      // Treat short press without drag as standard click-to-select (when not orbiting empty space)
      const moveDist = drag
        ? Math.hypot(e.clientX - drag.startClientPos.x, e.clientY - drag.startClientPos.y)
        : 0;

      if (drag && moveDist <= 6) {
        onSelectRef.current(drag.selectType, drag.selectId);
      } else if (!drag && wasOrbiting) {
        const picked = pickObjectAt(e.clientX, e.clientY);
        if (picked) {
          onSelectRef.current(picked.selectType, picked.selectId);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!dragSessionRef.current && controls.enabled) {
        return;
      }
      finishPointerInteraction(e, false);
    };

    const handlePointerCancel = (e: PointerEvent) => {
      finishPointerInteraction(e, true);
    };

    let bgDownPos: { x: number; y: number } | null = null;
    const handleBgPointerDown = (e: PointerEvent) => {
      if (e.button === 0 && !dragSessionRef.current) {
        bgDownPos = { x: e.clientX, y: e.clientY };
      } else {
        bgDownPos = null;
      }
    };
    const handleBgPointerUp = (e: PointerEvent) => {
      if (bgDownPos && Math.hypot(e.clientX - bgDownPos.x, e.clientY - bgDownPos.y) <= 5) {
        const picked = pickObjectAt(e.clientX, e.clientY);
        if (!picked) {
          onSelectRef.current('none');
        }
      }
      bgDownPos = null;
    };

    const handleDoubleClick = (e: MouseEvent) => {
      const picked = pickObjectAt(e.clientX, e.clientY);
      if (picked?.selectType === 'rack') {
        onOpenDeepInspectRef.current(picked.selectId);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onContextLostChange?.(true);
      setWebglError('Kết nối WebGL tạm gián đoạn. Nhấn "Thử khôi phục 3D" hoặc quay lại sơ đồ 2D CAD.');
    };
    const handleContextRestored = () => {
      onContextLostChange?.(false);
      setWebglError(null);
      setRebuildNonce(n => n + 1);
      requestRender();
    };

    const handlePointerLeave = () => {
      scheduleHideRackTooltip();
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerdown', handleBgPointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerup', handleBgPointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerCancel);
    renderer.domElement.addEventListener('dblclick', handleDoubleClick);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    requestRender();

    return () => {
      disposed = true;
      clearRackTooltipTimer();
      if (rafId) cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.removeEventListener('change', handleControlChange);
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerdown', handleBgPointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerup', handleBgPointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerCancel);
      renderer.domElement.removeEventListener('dblclick', handleDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      const keepTextures = new Set<THREE.Texture>([shadowTex, lockBadgeTex]);
      resourceRegistry.disposeScope('world', renderer);
      disposeObjectTree(worldRoot, keepTextures);
      worldRoot.clear();
      resourceRegistry.disposeScope('overlay', renderer);
      disposeObjectTree(axesGroup);
      axesGroup.clear();
      disposeObjectTree(connectPreviewLine);
      studioRig.dispose();
      resourceRegistry.disposeAll(renderer);
      scene.clear();
      renderer.renderLists?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, [rendererEpoch]);

  // Sync theme changes without tearing down WebGL context
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.studioRig.updateTheme(project.settings.isDarkMode);
    refs.requestRender();
  }, [project.settings.isDarkMode]);

  // Toggle World XYZ Axes Helper visibility
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.axesGroup.visible = showAxes;
    refs.requestRender();
  }, [showAxes]);

  // Globally toggle Three.js shadow mapping without tearing down WebGL context
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.studioRig.setShadowsEnabled(shadowsEnabled);
    refs.requestRender();
  }, [shadowsEnabled]);

  // Toggle wireframe rendering across 3D scene meshes cleanly
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    applySceneWireframeMode(refs.worldRoot, wireframeMode);
    refs.requestRender();
  }, [wireframeMode]);

  // Dynamically adjust pixelRatio, shadow map resolution, and floor texture anisotropy
  useEffect(() => {
    const refs = sceneRefs.current;
    const container = mountRef.current;
    if (!refs || !container) return;
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 500;
    refs.renderer.setPixelRatio(
      getPixelRatioForQuality(renderQuality, window.devicePixelRatio || 1, refs.isSoftwareGl)
    );
    refs.renderer.setSize(w, h);
    refs.studioRig.setRenderQuality(
      renderQuality as StudioRenderQuality,
      refs.isSoftwareGl,
      shadowsEnabledRef.current
    );
    refs.requestRender();
  }, [renderQuality]);

  // Reset multi-floor cutaway preference when switching projects
  useEffect(() => {
    if (prevProjectIdRef.current !== project.id) {
      prevProjectIdRef.current = project.id;
      setViewAllFloors(project.floors.length > 1);
      autoFrameNextBuildRef.current = true;
    }
  }, [project.id, project.floors.length, setViewAllFloors]);

  useEffect(() => {
    const viewChanged = prevViewAllFloorsRef.current !== viewAllFloors;
    const modeChanged = prevActiveModeRef.current !== project.activeMode;
    const floorChanged = prevActiveFloorIdRef.current !== resolvedActiveFloorId;
    if (viewChanged || modeChanged || floorChanged) {
      prevViewAllFloorsRef.current = viewAllFloors;
      prevActiveModeRef.current = project.activeMode;
      prevActiveFloorIdRef.current = resolvedActiveFloorId;
      if (viewChanged || modeChanged || !viewAllFloors) {
        autoFrameNextBuildRef.current = true;
      }
      if (floorChanged) {
        clearRackTooltipTimer();
        setHoveredRackSubDevice(null);
      }
      if (floorChanged && !viewAllFloors && connectSourceId) {
        setConnectSourceId(null);
      }
    }
  }, [viewAllFloors, project.activeMode, resolvedActiveFloorId, connectSourceId, clearRackTooltipTimer]);

  // Rebuild 3D infrastructure entities dynamically whenever filteredProject, activeFloorId, or toggles change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || dragSessionRef.current?.hasMoved) return;

    refs.resourceRegistry.disposeScope('world', refs.renderer);
    disposeObjectTree(refs.worldRoot, new Set<THREE.Texture>([refs.shadowTex, refs.lockBadgeTex]));
    refs.worldRoot.clear();

    const populated = populateInfrastructure3DWorld(refs.worldRoot, filteredProject, selection.id, {
      showRooms: true,
      showCables: true,
      explodeSpread,
      castShadow: shadowsEnabledRef.current,
      shadowTex: refs.shadowTex,
      lockBadgeTex: refs.lockBadgeTex,
      viewAllFloors,
      renderQuality: renderQuality as StudioRenderQuality,
      wireframe: wireframeModeRef.current,
      showThermalHeatmap,
      registry: refs.resourceRegistry,
      registryScope: 'world',
      cadUnderlayDoc,
      interactiveUnlocked: !isSceneDragLocked && !isReadOnlyMode,
      deviceConnectionFilter,
      connectedNodeIdSet: fullConnectedNodeIdSet
    });
    refs.origin = populated.origin;
    refs.activeFloorY = populated.activeFloorY;
    refs.worldBounds = populated.bounds;
    refs.nodeGroups = populated.nodeGroups;
    refs.cableEntries = populated.cableEntries;

    applyGlobalShadowMapping(refs.renderer, refs.scene, shadowsEnabledRef.current);
    if (wireframeModeRef.current) {
      applySceneWireframeMode(refs.worldRoot, true);
    }
    if (!refs.isSoftwareGl && typeof refs.renderer.compile === 'function') {
      refs.renderer.compile(refs.scene, refs.camera);
    }

    // Adapt camera clip planes and orbit bounds for multi-storey buildings
    refs.controls.maxDistance = Math.max(48, populated.bounds.size * 2.8);
    refs.camera.far = Math.max(180, populated.bounds.size * 6);
    refs.camera.updateProjectionMatrix();

    if (autoFrameNextBuildRef.current) {
      autoFrameNextBuildRef.current = false;
      applyCameraPreset(activePreset, true);
    } else {
      refs.requestRender();
    }
  }, [filteredProject, resolvedActiveFloorId, selection.id, explodeSpread, viewAllFloors, renderQuality, showThermalHeatmap, rebuildNonce, rendererEpoch, applyCameraPreset, activePreset, cadUnderlayDoc, isSceneDragLocked, isReadOnlyMode, deviceConnectionFilter, fullConnectedNodeIdSet]);

  // Persist free dock coordinates & clamp on resize/collapse
  useEffect(() => {
    try {
      if (dockFreePos) {
        window.localStorage.setItem(DOCK_FREE_POS_STORAGE_KEY, JSON.stringify(dockFreePos));
      } else {
        window.localStorage.removeItem(DOCK_FREE_POS_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [dockFreePos]);

  useEffect(() => {
    if (dockEdge !== 'free' || !dockFreePos) return;
    const containerEl = rootRef.current;
    const dockEl = dockRef.current;
    if (!containerEl || !dockEl) return;

    const clampDock = () => {
      const cRect = containerEl.getBoundingClientRect();
      const dRect = dockEl.getBoundingClientRect();
      if (cRect.width <= 0 || cRect.height <= 0) return;
      const next = clampFloatingPosition(dockFreePos, dRect.width, dRect.height, cRect.width, cRect.height, 8);
      if (next.x !== dockFreePos.x || next.y !== dockFreePos.y) {
        setDockFreePos(next);
      }
    };

    clampDock();
    const ro = new ResizeObserver(clampDock);
    ro.observe(containerEl);
    ro.observe(dockEl);
    return () => ro.disconnect();
  }, [dockEdge, dockFreePos, dockCollapsed, dockDrawer]);

  const dockDragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dockDragCleanupRef.current?.();
      dockDragCleanupRef.current = null;
    };
  }, []);

  // Drag-and-drop handler for snapping the 3D Control Dock to Bottom, Left, Right OR moving freely anywhere
  const handleDockDragPointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const container = rootRef.current;
    if (!container) return;

    dockDragCleanupRef.current?.();

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let lastPreview: { left: number; top: number; previewEdge: DockEdge; freePos?: FloatingPanelPosition } = {
      left: 0,
      top: 0,
      previewEdge: dockEdge
    };

    const computeDropFromPointer = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      const dRect = dockRef.current?.getBoundingClientRect();
      const panelW = dRect?.width || 240;
      const panelH = dRect?.height || 42;
      const relX = Math.max(16, Math.min(rect.width - 16, clientX - rect.left));
      const relY = Math.max(16, Math.min(rect.height - 16, clientY - rect.top));
      const resolved = resolveEdgeOrFreeDrop(relX, relY, panelW, panelH, rect.width, rect.height);
      return {
        left: relX,
        top: relY,
        previewEdge: resolved.mode,
        freePos: resolved.freePos
      };
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
        return;
      }
      dragging = true;
      const preview = computeDropFromPointer(ev.clientX, ev.clientY);
      lastPreview = preview;
      setDockDragPreview(preview);
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (dockDragCleanupRef.current === cleanupListeners) {
        dockDragCleanupRef.current = null;
      }
    };

    const onUp = () => {
      cleanupListeners();
      if (dragging) {
        setDockEdge(lastPreview.previewEdge);
        if (lastPreview.previewEdge === 'free' && lastPreview.freePos) {
          setDockFreePos(lastPreview.freePos);
        } else {
          setDockFreePos(null);
        }
        setDockDragPreview(null);
      }
    };

    dockDragCleanupRef.current = cleanupListeners;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [dockEdge]);

  const setActiveFloorId = onSetActiveFloorId ?? onSetActiveFloor;
  const sortedFloorsDesc = useMemo(
    () => [...project.floors].sort((a, b) => b.level - a.level),
    [project.floors]
  );
  const activeFloorIndexDesc = useMemo(
    () => sortedFloorsDesc.findIndex(fl => fl.id === resolvedActiveFloorId),
    [sortedFloorsDesc, resolvedActiveFloorId]
  );

  const handleSelectFloor3D = useCallback(
    (value: string) => {
      if (value === '__ALL__') {
        setViewAllFloors(true);
        autoFrameNextBuildRef.current = true;
        return;
      }
      setViewAllFloors(false);
      setActiveFloorId?.(value);
      autoFrameNextBuildRef.current = true;
    },
    [setActiveFloorId, setViewAllFloors]
  );

  const handleStepFloor3D = useCallback(
    (direction: 'up' | 'down') => {
      if (sortedFloorsDesc.length === 0) return;
      const baseIdx = activeFloorIndexDesc >= 0 ? activeFloorIndexDesc : sortedFloorsDesc.length - 1;
      const nextIdx =
        direction === 'up'
          ? viewAllFloors
            ? Math.max(0, baseIdx)
            : Math.max(0, baseIdx - 1)
          : viewAllFloors
          ? Math.min(sortedFloorsDesc.length - 1, baseIdx)
          : Math.min(sortedFloorsDesc.length - 1, baseIdx + 1);
      const targetFloor = sortedFloorsDesc[nextIdx];
      if (!targetFloor) return;
      setViewAllFloors(false);
      setActiveFloorId?.(targetFloor.id);
      autoFrameNextBuildRef.current = true;
    },
    [activeFloorIndexDesc, setActiveFloorId, setViewAllFloors, sortedFloorsDesc, viewAllFloors]
  );

  const selectedPanelDefaultPosClass =
    !showAxes || xyzPanel.position
      ? project.floors.length >= 1 && !floorPanel.position
        ? 'top-14 right-2.5'
        : 'top-3 right-2.5'
      : xyzPanel.collapsed
      ? 'top-12 right-2.5'
      : 'top-[126px] right-2.5';

  const canAccept3DDrop = canInsertIn3DScene({
    is3DView: true,
    isSceneDragLocked,
    isReadOnlyMode
  });

  const handleSceneDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      const types = Array.from(e.dataTransfer?.types || []).map(t => t.toLowerCase());
      const hasPresetDrag = Boolean(
        draggedPresetName || types.includes('presetname') || types.includes('text/plain')
      );
      if (!hasPresetDrag) return;

      if (!canAccept3DDrop) {
        e.dataTransfer.dropEffect = 'none';
        setDropHoverState(isReadOnlyMode ? null : 'locked');
        return;
      }

      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (dropHoverState !== 'allowed') {
        setDropHoverState('allowed');
      }
    },
    [canAccept3DDrop, draggedPresetName, dropHoverState, isReadOnlyMode]
  );

  const handleSceneDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (nextTarget && rootRef.current?.contains(nextTarget)) return;
    setDropHoverState(null);
  }, []);

  const handleSceneDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDropHoverState(null);
      if (!canAccept3DDrop) return;

      const presetName =
        e.dataTransfer.getData('presetName') ||
        e.dataTransfer.getData('text/plain') ||
        draggedPresetName ||
        '';
      if (!presetName) return;

      const preset = DEVICE_CATALOG.find(p => p.name === presetName);
      const isRackPreset = preset?.category === 'rack';
      const refs = sceneRefs.current;
      if (!refs) {
        onDropDevice?.(presetName, 360, 240);
        return;
      }

      const rect = refs.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointer, refs.camera);

        // 1) Dropping a non-rack device directly onto a 3D Rack mounts it into the target Rack U slot
        if (!isRackPreset && onDropDeviceIntoRack) {
          const hits = _raycaster.intersectObjects(refs.worldRoot.children, true);
          for (const hit of hits) {
            const { selectType, selectId, nodeId } = hit.object.userData || {};
            if (selectType === 'rack' && selectId) {
              const rackEntry = nodeId ? refs.nodeGroups.get(String(nodeId)) : undefined;
              const rackRecord = projectRef.current.racks.find(
                r => r.id === String(selectId) || r.id === rackEntry?.node.customData?.rackId
              );
              const totalUnits =
                rackRecord?.totalUnits ||
                rackEntry?.node.customData?.totalUnits ||
                42;
              const isFloorBasedMode = ['floorplan', 'cctv', 'wifi', 'fiber'].includes(
                projectRef.current.activeMode
              );
              const isSmallWallRack = isFloorBasedMode && totalUnits <= 18;
              const rackGroupY = rackEntry?.group.position.y ?? refs.activeFloorY;
              const preferredU = computeRackUnitFromWorldY(
                hit.point.y,
                rackGroupY,
                totalUnits,
                isSmallWallRack
              );
              onDropDeviceIntoRack(presetName, rackRecord?.id || String(selectId), preferredU, 'front');
              return;
            }
          }
        }

        // 2) Otherwise project drop onto the active 3D floor plane and convert back to 2D canvas coordinates
        const floorPlane = new THREE.Plane(_planeNormal, -(refs.activeFloorY ?? 0));
        const hitPoint = _raycaster.ray.intersectPlane(floorPlane, _dragHitPoint);
        if (hitPoint) {
          const canvasCenter = worldXZToCanvas(hitPoint.x, hitPoint.z, refs.origin);
          const halfW = (preset?.defaultWidth ?? 150) / 2;
          const halfH = (preset?.defaultHeight ?? 56) / 2;
          const targetX = Math.max(10, Math.round(canvasCenter.x - halfW));
          const targetY = Math.max(10, Math.round(canvasCenter.y - halfH));
          onDropDevice?.(presetName, targetX, targetY);
          return;
        }
      }

      // Fallback: place near orbit camera target
      const fallbackCenter = worldXZToCanvas(
        refs.controls.target.x,
        refs.controls.target.z,
        refs.origin
      );
      const targetX = Math.max(10, Math.round(fallbackCenter.x - (preset?.defaultWidth ?? 150) / 2));
      const targetY = Math.max(10, Math.round(fallbackCenter.y - (preset?.defaultHeight ?? 56) / 2));
      onDropDevice?.(presetName, targetX, targetY);
    },
    [canAccept3DDrop, draggedPresetName, onDropDevice, onDropDeviceIntoRack]
  );

  // Touch drag session uses DragSessionItem['selectType'] compatibility: allow 'edge' in DragSession
  return (
    <div
      ref={rootRef}
      data-testid="network-3d-scene"
      data-active-floor-id={resolvedActiveFloorId}
      data-filtered-asset-count={Object.keys(filteredAssets).length}
      onDragOver={handleSceneDragOver}
      onDragLeave={handleSceneDragLeave}
      onDrop={handleSceneDrop}
      className="w-full h-full relative overflow-hidden bg-slate-950 select-none"
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full relative z-0" />

      <Network3DStatusOverlays
        dropHoverState={dropHoverState}
        webglError={webglError}
        onRetryWebGL={() => {
          setWebglError(null);
          onContextLostChange?.(false);
          setRendererEpoch(n => n + 1);
        }}
        onExit3D={onExit3D}
        activeTool={activeTool}
        isSceneDragLocked={isSceneDragLocked}
        isReadOnlyMode={isReadOnlyMode}
        draggingHud={draggingHud}
        connectSourceLabel={connectSourceLabel}
        showAxes={showAxes}
        xyzPanel={xyzPanel}
        onApplyCameraPreset={preset => applyCameraPreset(preset)}
        gizmoLayerRef={gizmoLayerRef}
        gizmoGroupXRef={gizmoGroupXRef}
        gizmoGroupYRef={gizmoGroupYRef}
        gizmoGroupZRef={gizmoGroupZRef}
        gizmoPosLineXRef={gizmoPosLineXRef}
        gizmoPosLineYRef={gizmoPosLineYRef}
        gizmoPosLineZRef={gizmoPosLineZRef}
        gizmoNegLineXRef={gizmoNegLineXRef}
        gizmoNegLineYRef={gizmoNegLineYRef}
        gizmoNegLineZRef={gizmoNegLineZRef}
        gizmoDotXRef={gizmoDotXRef}
        gizmoDotYRef={gizmoDotYRef}
        gizmoDotZRef={gizmoDotZRef}
        gizmoTextXRef={gizmoTextXRef}
        gizmoTextYRef={gizmoTextYRef}
        gizmoTextZRef={gizmoTextZRef}
      />

      {/* Movable & Collapsible 3D Floor Selector Overlay */}
      <FloorSwitcher3DOverlay
        floors={project.floors}
        activeFloorId={resolvedActiveFloorId}
        isFloorBasedMode={isFloorBasedMode3D}
        viewAllFloors={viewAllFloors}
        isReadOnlyMode={isReadOnlyMode}
        showAxes={showAxes}
        isXyzPanelFreePositioned={Boolean(xyzPanel.position)}
        panel={floorPanel}
        onSelectFloor={handleSelectFloor3D}
        onStepFloor={handleStepFloor3D}
        onToggleViewAllFloors={() => {
          setViewAllFloors(v => !v);
          autoFrameNextBuildRef.current = true;
        }}
        onCloneFloor={onCloneFloor}
      />

      <Network3DSelectionInspector
        selectedTarget={selectedTarget}
        selectedCable={selectedCable}
        draggingHud={draggingHud}
        selectedPanel={selectedPanel}
        selectedPanelDefaultPosClass={selectedPanelDefaultPosClass}
        isReadOnlyMode={isReadOnlyMode}
        isSceneDragLocked={isSceneDragLocked}
        showCoverageRadius={project.settings.showCoverageRadius}
        onToggleNodeLock={onToggleNodeLock}
        onUpdateNode={onUpdateNode}
        onBeginDragSnapshot={onBeginDragSnapshot}
        onSnapNodesAndCommitDrag={onSnapNodesAndCommitDrag}
        onRotateNodesTransient={onRotateNodesTransient}
        onRotateNodes={onRotateNodes}
        onMirrorNodes={onMirrorNodes}
        onUpdateSettings={onUpdateSettings}
        onUpdateWifiCoverageTransient={onUpdateWifiCoverageTransient}
        onUpdateWifiCoverage={onUpdateWifiCoverage}
        onUpdateCameraFovTransient={onUpdateCameraFovTransient}
        onUpdateCameraFov={onUpdateCameraFov}
        onToggleSceneDragLocked={onToggleSceneDragLocked}
        onHandleToggleSelectedLock={handleToggleSelectedLock}
        onDeleteCable={onDeleteCable}
        onClearSelection={() => onSelect('none')}
      />

      <Network3DControlDock
        dockRef={dockRef}
        dockEdge={dockEdge}
        dockFreePos={dockFreePos}
        dockCollapsed={dockCollapsed}
        dockDrawer={dockDrawer}
        dockDragPreview={dockDragPreview}
        activePreset={activePreset}
        selectedCable={selectedCable}
        preferredRouting={preferredRouting}
        isReadOnlyMode={isReadOnlyMode}
        onDockDragPointerDown={handleDockDragPointerDown}
        onResetDockBottom={() => {
          setDockEdge('bottom');
          setDockFreePos(null);
        }}
        onSetDockCollapsed={setDockCollapsed}
        onToggleDockDrawer={() => setDockDrawer(d => (d === 'routing' ? 'none' : 'routing'))}
        onApplyCameraPreset={preset => applyCameraPreset(preset)}
        onSelectRoutingType={routing => {
          setPreferredRouting(routing);
          if (selectedCable && onUpdateCable) {
            onUpdateCable(selectedCable.cable.id, { routingType: routing });
          }
        }}
      />

      <Network3DRenderControlsBar
        renderControlsPanel={renderControlsPanel}
        wireframeMode={wireframeMode}
        renderQuality={renderQuality}
        shadowsEnabled={shadowsEnabled}
        showThermalHeatmap={showThermalHeatmap}
        onToggleWireframe={toggleWireframeMode}
        onSetRenderQuality={setRenderQuality}
        onToggleShadows={toggleShadowsEnabled}
        onToggleThermalHeatmap={toggleShowThermalHeatmap}
      />

      {hoveredRackSubDevice && !draggingHud && (
        <RackSubDeviceTooltip
          info={hoveredRackSubDevice}
          containerRect={rootRef.current?.getBoundingClientRect() ?? null}
          onMouseEnter={clearRackTooltipTimer}
          onMouseLeave={scheduleHideRackTooltip}
          onOpenDeepInspect={onOpenDeepInspect}
          onSelectDevice={(assetId, rackId) => {
            const matchedNode = project.nodes.find(n => n.assetId === assetId && !n.hidden);
            if (matchedNode) {
              onSelect('node', matchedNode.id);
            } else {
              onSelect('rack', rackId);
            }
            clearRackTooltipTimer();
            setHoveredRackSubDevice(null);
          }}
          onClose={() => {
            clearRackTooltipTimer();
            setHoveredRackSubDevice(null);
          }}
        />
      )}
    </div>
  );
});

Network3DScene.displayName = 'Network3DScene';


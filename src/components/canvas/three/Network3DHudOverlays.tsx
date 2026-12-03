import React from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  FlipHorizontal2,
  FlipVertical2,
  Gauge,
  GitBranch,
  Grid3x3,
  GripHorizontal,
  GripVertical,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  RotateCw,
  SlidersHorizontal,
  Spline,
  Sun,
  Thermometer,
  Trash2,
  Unlock,
  Video,
  Wifi
} from 'lucide-react';
import type { CableEdge, DiagramNode, ProjectState } from '../../../types/infrastructure';
import type { CanvasTool } from '../../../store/useProjectStore';
import type { CameraPresetId, RenderQualityLevel } from '../../../contexts/ViewportContext';
import type {
  DockSideOrFree,
  FloatingPanelPosition,
  useFloatingPanel
} from '../../../hooks/useFloatingPanel';

type UseFloatingPanelResult = ReturnType<typeof useFloatingPanel>;
import {
  CAMERA_FOV_MAX_DEG,
  CAMERA_FOV_MIN_DEG,
  CAMERA_RANGE_MAX_M,
  CAMERA_RANGE_MIN_M,
  WIFI_MAX_ANGLE_DEG,
  WIFI_MAX_RADIUS_M,
  WIFI_MIN_ANGLE_DEG,
  WIFI_MIN_RADIUS_M,
  cameraRangeFromAreaSqm,
  cameraRangeFromScalePct,
  clampCameraFovDeg,
  clampCameraRangeMeters,
  clampWifiAngleDeg,
  clampWifiRadiusMeters,
  normalizeRotationDeg,
  resolveCameraFov,
  resolveWifiCoverage,
  wifiRadiusFromAreaSqm,
  wifiRadiusFromScalePct
} from '../../../utils/coverageUtils';

export type DockEdge = DockSideOrFree;

export const DOCK_EDGE_STORAGE_KEY = 'hachihi:3d-dock-edge';
export const DOCK_FREE_POS_STORAGE_KEY = 'hachihi:3d-dock-free-pos';
export const DOCK_COLLAPSED_STORAGE_KEY = 'hachihi:3d-dock-collapsed';

export function loadSavedDockEdge(): DockEdge {
  try {
    const val = window.localStorage.getItem(DOCK_EDGE_STORAGE_KEY);
    if (val === 'left' || val === 'right' || val === 'bottom' || val === 'free') return val;
  } catch {
    // ignore storage errors
  }
  return 'bottom';
}

export function loadSavedDockFreePos(): FloatingPanelPosition | null {
  try {
    const raw = window.localStorage.getItem(DOCK_FREE_POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FloatingPanelPosition;
    if (typeof parsed?.x === 'number' && Number.isFinite(parsed.x) && typeof parsed?.y === 'number' && Number.isFinite(parsed.y)) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function loadSavedDockCollapsed(): boolean {
  try {
    return window.localStorage.getItem(DOCK_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export interface Selected3DTargetInfo {
  anchorNodeId: string;
  nodeIds: string[];
  label: string;
  isRack: boolean;
  rackId: string;
  isNodeLocked: boolean;
  isEffectiveLocked: boolean;
  layerLockedOnly: boolean;
  x: number;
  y: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  wifiCov: ReturnType<typeof resolveWifiCoverage>;
  camFov: ReturnType<typeof resolveCameraFov>;
  wifiLayerLocked: boolean;
  fovLayerLocked: boolean;
}

export interface Selected3DCableInfo {
  cable: CableEdge;
  sourceLabel: string;
  targetLabel: string;
}

export interface Network3DStatusOverlaysProps {
  dropHoverState: 'allowed' | 'locked' | null;
  webglError: string | null;
  onRetryWebGL: () => void;
  onExit3D: () => void;
  activeTool: CanvasTool;
  isSceneDragLocked: boolean;
  isReadOnlyMode: boolean;
  draggingHud: { label: string; x: number; y: number; metricText?: string } | null;
  connectSourceLabel: string | null;
  showAxes: boolean;
  xyzPanel: UseFloatingPanelResult;
  onApplyCameraPreset: (preset: CameraPresetId) => void;
  gizmoLayerRef: React.RefObject<SVGGElement | null>;
  gizmoGroupXRef: React.RefObject<SVGGElement | null>;
  gizmoGroupYRef: React.RefObject<SVGGElement | null>;
  gizmoGroupZRef: React.RefObject<SVGGElement | null>;
  gizmoPosLineXRef: React.RefObject<SVGLineElement | null>;
  gizmoPosLineYRef: React.RefObject<SVGLineElement | null>;
  gizmoPosLineZRef: React.RefObject<SVGLineElement | null>;
  gizmoNegLineXRef: React.RefObject<SVGLineElement | null>;
  gizmoNegLineYRef: React.RefObject<SVGLineElement | null>;
  gizmoNegLineZRef: React.RefObject<SVGLineElement | null>;
  gizmoDotXRef: React.RefObject<SVGCircleElement | null>;
  gizmoDotYRef: React.RefObject<SVGCircleElement | null>;
  gizmoDotZRef: React.RefObject<SVGCircleElement | null>;
  gizmoTextXRef: React.RefObject<SVGTextElement | null>;
  gizmoTextYRef: React.RefObject<SVGTextElement | null>;
  gizmoTextZRef: React.RefObject<SVGTextElement | null>;
}

export const Network3DStatusOverlays: React.FC<Network3DStatusOverlaysProps> = ({
  dropHoverState,
  webglError,
  onRetryWebGL,
  onExit3D,
  activeTool,
  isSceneDragLocked,
  isReadOnlyMode,
  draggingHud,
  connectSourceLabel,
  showAxes,
  xyzPanel,
  onApplyCameraPreset,
  gizmoLayerRef,
  gizmoGroupXRef,
  gizmoGroupYRef,
  gizmoGroupZRef,
  gizmoPosLineXRef,
  gizmoPosLineYRef,
  gizmoPosLineZRef,
  gizmoNegLineXRef,
  gizmoNegLineYRef,
  gizmoNegLineZRef,
  gizmoDotXRef,
  gizmoDotYRef,
  gizmoDotZRef,
  gizmoTextXRef,
  gizmoTextYRef,
  gizmoTextZRef
}) => (
  <>
    {dropHoverState && (
      <div
        className={`pointer-events-none absolute inset-3 z-30 rounded-xl border-2 border-dashed flex items-start justify-center pt-4 transition-colors ${
          dropHoverState === 'allowed'
            ? 'border-blue-400/90 bg-blue-500/10'
            : 'border-amber-400/90 bg-amber-500/10'
        }`}
      >
        <div
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold shadow-lg ${
            dropHoverState === 'allowed'
              ? 'bg-blue-600 text-white'
              : 'bg-amber-600 text-white'
          }`}
        >
          {dropHoverState === 'allowed'
            ? 'Thả để đặt thiết bị vào không gian 3D (hoặc thả lên Tủ Rack để gắn U)'
            : 'Đang khóa kéo thả 3D — nhấn "Mở khóa kéo 3D" ở thanh dưới để thả thiết bị'}
        </div>
      </div>
    )}

    {webglError && (
      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-white p-6 z-30">
        <div className="max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 text-center space-y-3">
          <Box className="w-8 h-8 text-blue-400 mx-auto" />
          <div className="font-bold text-sm">Không thể khởi tạo WebGL 3D</div>
          <p className="text-xs text-slate-300">{webglError}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              data-testid="retry-webgl-3d-btn"
              onClick={onRetryWebGL}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
            >
              Thử khôi phục 3D
            </button>
            <button
              type="button"
              onClick={onExit3D}
              className="px-4 py-2 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              Quay lại sơ đồ 2D CAD
            </button>
          </div>
        </div>
      </div>
    )}

    {((activeTool === 'connect' && !isSceneDragLocked && !isReadOnlyMode) || draggingHud) && (
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5 max-w-[calc(100%-24px)]">
        {activeTool === 'connect' && !isSceneDragLocked && !isReadOnlyMode && (
          <div className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-medium shadow-md flex items-center gap-1.5">
            <Spline className="w-3 h-3 shrink-0" />
            <span>
              {connectSourceLabel
                ? `Đang nối từ "${connectSourceLabel}" · Nhấp thiết bị đích (Esc để hủy)`
                : 'Chế độ Nối dây 3D · Nhấp thiết bị nguồn để bắt đầu'}
            </span>
          </div>
        )}

        {draggingHud && (
          <div className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-[11px] font-mono tabular-nums shadow-md flex items-center gap-1.5">
            <Move className="w-3 h-3 shrink-0" />
            <span className="font-sans font-semibold">{draggingHud.label}</span>
            <span>{draggingHud.metricText ? `· ${draggingHud.metricText}` : `· X:${draggingHud.x} Y:${draggingHud.y}`}</span>
          </div>
        )}
      </div>
    )}

    {showAxes && (
      <div
        ref={xyzPanel.panelRef}
        data-testid="3d-xyz-gizmo"
        aria-label="Helper trục tọa độ XYZ theo ma trận xoay camera"
        style={
          xyzPanel.position
            ? { left: `${xyzPanel.position.x}px`, top: `${xyzPanel.position.y}px` }
            : undefined
        }
        className={`pointer-events-auto absolute z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-md p-1 flex flex-col items-center gap-0.5 ${
          xyzPanel.position ? '' : 'top-3 right-3'
        }`}
        title="Helper trục tọa độ XYZ cập nhật theo ma trận xoay camera (Nhấp X/Y/Z để căn góc nhìn)"
      >
        <div className="w-full flex items-center justify-between gap-1 px-0.5">
          <button
            type="button"
            data-testid="3d-xyz-drag-handle"
            onPointerDown={xyzPanel.handleDragStart}
            onDoubleClick={xyzPanel.resetPosition}
            title="Kéo để di chuyển bảng trục XYZ · Nhấp đúp về góc phải"
            className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripHorizontal className="w-3 h-3" />
          </button>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-none select-none">
            XYZ
          </span>
          <button
            type="button"
            data-testid="3d-xyz-collapse-btn"
            onClick={xyzPanel.toggleCollapsed}
            title={xyzPanel.collapsed ? 'Mở rộng bảng trục XYZ' : 'Thu gọn bảng trục XYZ'}
            className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 shrink-0"
          >
            {xyzPanel.collapsed ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
          </button>
        </div>
        <svg
          width="76"
          height="76"
          viewBox="0 0 76 76"
          className={xyzPanel.collapsed ? 'hidden' : 'overflow-visible'}
        >
          <circle cx="38" cy="38" r="30" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
          <g ref={gizmoLayerRef}>
            <g
              ref={gizmoGroupXRef}
              className="cursor-pointer"
              onClick={() => onApplyCameraPreset('side')}
            >
              <title>Trục +X (Nhấp để nhìn từ bên hông)</title>
              <line ref={gizmoNegLineXRef} x1="38" y1="38" x2="26" y2="38" stroke="#ef4444" strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="2 2" strokeLinecap="round" />
              <line ref={gizmoPosLineXRef} x1="38" y1="38" x2="60" y2="38" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
              <circle ref={gizmoDotXRef} cx="60" cy="38" r="2.8" fill="#ef4444" />
              <text ref={gizmoTextXRef} x="68" y="41" fill="#ef4444" fontSize="10" fontWeight="700" textAnchor="middle">X</text>
            </g>
            <g
              ref={gizmoGroupYRef}
              className="cursor-pointer"
              onClick={() => onApplyCameraPreset('top')}
            >
              <title>Trục +Y (Nhấp để nhìn từ trên xuống)</title>
              <line ref={gizmoNegLineYRef} x1="38" y1="38" x2="38" y2="50" stroke="#22c55e" strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="2 2" strokeLinecap="round" />
              <line ref={gizmoPosLineYRef} x1="38" y1="38" x2="38" y2="16" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
              <circle ref={gizmoDotYRef} cx="38" cy="16" r="2.8" fill="#22c55e" />
              <text ref={gizmoTextYRef} x="38" y="10" fill="#22c55e" fontSize="10" fontWeight="700" textAnchor="middle">Y</text>
            </g>
            <g
              ref={gizmoGroupZRef}
              className="cursor-pointer"
              onClick={() => onApplyCameraPreset('front')}
            >
              <title>Trục +Z (Nhấp để nhìn trực diện)</title>
              <line ref={gizmoNegLineZRef} x1="38" y1="38" x2="46" y2="29" stroke="#3b82f6" strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="2 2" strokeLinecap="round" />
              <line ref={gizmoPosLineZRef} x1="38" y1="38" x2="24" y2="53" stroke="#3b82f6" strokeWidth="2.4" strokeLinecap="round" />
              <circle ref={gizmoDotZRef} cx="24" cy="53" r="2.8" fill="#3b82f6" />
              <text ref={gizmoTextZRef} x="18" y="61" fill="#3b82f6" fontSize="10" fontWeight="700" textAnchor="middle">Z</text>
            </g>
          </g>
          <circle cx="38" cy="38" r="2.8" className="fill-slate-600 dark:fill-slate-300 pointer-events-none" />
        </svg>
      </div>
    )}
  </>
);

export interface Network3DSelectionInspectorProps {
  selectedTarget: Selected3DTargetInfo | null;
  selectedCable: Selected3DCableInfo | null;
  draggingHud: { label: string; x: number; y: number; metricText?: string } | null;
  selectedPanel: UseFloatingPanelResult;
  selectedPanelDefaultPosClass: string;
  isReadOnlyMode: boolean;
  isSceneDragLocked: boolean;
  showCoverageRadius?: boolean;
  onToggleNodeLock?: (nodeIds: string[]) => void;
  onUpdateNode?: (nodeId: string, partial: Partial<DiagramNode>) => void;
  onBeginDragSnapshot?: () => void;
  onSnapNodesAndCommitDrag?: (nodeIds: string[], options?: { snapX?: boolean; snapY?: boolean }) => void;
  onRotateNodesTransient?: (nodeIds: string[], rotationDeg: number) => void;
  onRotateNodes?: (nodeIds: string[], rotationDeg: number) => void;
  onMirrorNodes?: (nodeIds: string[], axis: 'horizontal' | 'vertical') => void;
  onUpdateSettings?: (partial: Partial<ProjectState['settings']>) => void;
  onUpdateWifiCoverageTransient?: (nodeId: string, partial: { radiusMeters?: number; angleDeg?: number }) => void;
  onUpdateWifiCoverage?: (nodeId: string, partial: { radiusMeters?: number; angleDeg?: number }) => void;
  onUpdateCameraFovTransient?: (nodeId: string, partial: { fovAngle?: number; irDistanceMeters?: number }) => void;
  onUpdateCameraFov?: (nodeId: string, partial: { fovAngle?: number; irDistanceMeters?: number }) => void;
  onToggleSceneDragLocked?: () => void;
  onHandleToggleSelectedLock: () => void;
  onDeleteCable?: (cableId: string) => void;
  onClearSelection: () => void;
}

export const Network3DSelectionInspector: React.FC<Network3DSelectionInspectorProps> = ({
  selectedTarget,
  selectedCable,
  draggingHud,
  selectedPanel,
  selectedPanelDefaultPosClass,
  isReadOnlyMode,
  isSceneDragLocked,
  showCoverageRadius,
  onToggleNodeLock,
  onUpdateNode,
  onBeginDragSnapshot,
  onSnapNodesAndCommitDrag,
  onRotateNodesTransient,
  onRotateNodes,
  onMirrorNodes,
  onUpdateSettings,
  onUpdateWifiCoverageTransient,
  onUpdateWifiCoverage,
  onUpdateCameraFovTransient,
  onUpdateCameraFov,
  onToggleSceneDragLocked,
  onHandleToggleSelectedLock,
  onDeleteCable,
  onClearSelection
}) => {
  if (draggingHud) return null;

  if (selectedTarget) {
    return (
      <div
        ref={selectedPanel.panelRef}
        data-testid="3d-selected-object-bar"
        data-collapsed={selectedPanel.collapsed ? 'true' : 'false'}
        style={
          selectedPanel.position
            ? { left: `${selectedPanel.position.x}px`, top: `${selectedPanel.position.y}px` }
            : undefined
        }
        className={`pointer-events-auto absolute z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg text-xs text-slate-800 dark:text-slate-100 ${
          selectedPanel.position ? '' : selectedPanelDefaultPosClass
        }`}
      >
        {selectedPanel.collapsed ? (
          <div className="p-1 flex flex-col items-center gap-1 w-9">
            <button
              type="button"
              data-testid="3d-selected-drag-handle"
              onPointerDown={selectedPanel.handleDragStart}
              onDoubleClick={selectedPanel.resetPosition}
              title="Kéo để di chuyển thanh đối tượng · Nhấp đúp về góc phải"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="3d-selected-collapse-btn"
              onClick={e => {
                e.stopPropagation();
                selectedPanel.toggleCollapsed();
              }}
              title={`Mở rộng thông tin ${selectedTarget.label}`}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="3d-toggle-lock-btn"
              disabled={isReadOnlyMode || selectedTarget.layerLockedOnly || (!onToggleNodeLock && !onUpdateNode)}
              onClick={e => {
                e.stopPropagation();
                onHandleToggleSelectedLock();
              }}
              title={
                selectedTarget.layerLockedOnly
                  ? `${selectedTarget.label} đang khóa theo Lớp thiết kế`
                  : selectedTarget.isNodeLocked
                  ? `Mở khóa ${selectedTarget.label}`
                  : `Khóa vị trí ${selectedTarget.label}`
              }
              className={`p-1.5 rounded-md transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                selectedTarget.isNodeLocked
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600'
              }`}
            >
              {selectedTarget.isNodeLocked ? (
                <Unlock className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        ) : (
          <div className="w-[176px] p-1.5 flex flex-col items-stretch gap-1.5 max-h-[calc(100vh-180px)] overflow-y-auto">
            <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                data-testid="3d-selected-drag-handle"
                onPointerDown={selectedPanel.handleDragStart}
                onDoubleClick={selectedPanel.resetPosition}
                title="Kéo để di chuyển · Nhấp đúp về góc phải"
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 select-none truncate">
                Đối tượng
              </span>
              <button
                type="button"
                data-testid="3d-selected-collapse-btn"
                onClick={e => {
                  e.stopPropagation();
                  selectedPanel.toggleCollapsed();
                }}
                title="Thu gọn thanh đối tượng"
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 shrink-0"
              >
                <Minimize2 className="w-3 h-3" />
              </button>
            </div>

            <div
              title={selectedTarget.label}
              className="font-semibold text-[11px] leading-snug text-slate-900 dark:text-slate-100 break-words line-clamp-2"
            >
              {selectedTarget.label}
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800/70 rounded px-1.5 py-0.5">
              <span>X:{selectedTarget.x}</span>
              <span>Y:{selectedTarget.y}</span>
              <span>{Math.round(selectedTarget.rotation)}°</span>
            </div>

            {(() => {
              const canMutateIn3D =
                !isReadOnlyMode &&
                !isSceneDragLocked &&
                !selectedTarget.isEffectiveLocked &&
                Boolean(onRotateNodes || onRotateNodesTransient || onUpdateNode);
              const applyRotationTransient3D = (nextDeg: number) => {
                const normalized = normalizeRotationDeg(nextDeg);
                if (onRotateNodesTransient) {
                  onRotateNodesTransient(selectedTarget.nodeIds, normalized);
                } else if (onRotateNodes) {
                  onRotateNodes(selectedTarget.nodeIds, normalized);
                } else if (onUpdateNode) {
                  selectedTarget.nodeIds.forEach(nid => onUpdateNode(nid, { rotation: normalized }));
                }
              };
              const applyRotationCommitted3D = (nextDeg: number) => {
                const normalized = normalizeRotationDeg(nextDeg);
                if (onRotateNodes) {
                  onRotateNodes(selectedTarget.nodeIds, normalized);
                } else if (onUpdateNode) {
                  selectedTarget.nodeIds.forEach(nid => onUpdateNode(nid, { rotation: normalized }));
                } else if (onRotateNodesTransient) {
                  onRotateNodesTransient(selectedTarget.nodeIds, normalized);
                }
              };
              return (
                <div className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <RotateCw className="w-3 h-3 text-cyan-600" />
                      <span>Xoay 360°</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={359}
                      step={1}
                      disabled={!canMutateIn3D}
                      aria-label="Xoay đối tượng 3D (độ)"
                      value={Math.round(selectedTarget.rotation)}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) applyRotationCommitted3D(parsed);
                      }}
                      className="w-12 px-1 py-0.5 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold tabular-nums disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={359}
                    step={1}
                    disabled={!canMutateIn3D}
                    aria-label="Thanh trượt xoay đối tượng 3D"
                    value={Math.round(selectedTarget.rotation)}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e => applyRotationTransient3D(parseFloat(e.target.value))}
                    className="w-full accent-cyan-600 disabled:opacity-45"
                  />
                  <div className="grid grid-cols-5 gap-0.5 text-[9.5px] font-mono">
                    {[
                      { label: '-45°', val: selectedTarget.rotation - 45 },
                      { label: '-15°', val: selectedTarget.rotation - 15 },
                      { label: '0°', val: 0 },
                      { label: '+15°', val: selectedTarget.rotation + 15 },
                      { label: '+90°', val: selectedTarget.rotation + 90 }
                    ].map(btn => (
                      <button
                        key={btn.label}
                        type="button"
                        disabled={!canMutateIn3D}
                        onClick={e => {
                          e.stopPropagation();
                          applyRotationCommitted3D(btn.val);
                        }}
                        className="py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500 font-semibold disabled:opacity-40"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                  {onMirrorNodes && (
                    <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                      <button
                        type="button"
                        data-testid="3d-mirror-horizontal-btn"
                        disabled={!canMutateIn3D}
                        onClick={e => {
                          e.stopPropagation();
                          onMirrorNodes(selectedTarget.nodeIds, 'horizontal');
                        }}
                        className={`py-1 px-1.5 rounded border text-[10px] font-medium flex items-center justify-center gap-1 disabled:opacity-40 ${
                          selectedTarget.flipX
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <FlipHorizontal2 className="w-3 h-3" />
                        <span>Lật ngang</span>
                      </button>
                      <button
                        type="button"
                        data-testid="3d-mirror-vertical-btn"
                        disabled={!canMutateIn3D}
                        onClick={e => {
                          e.stopPropagation();
                          onMirrorNodes(selectedTarget.nodeIds, 'vertical');
                        }}
                        className={`py-1 px-1.5 rounded border text-[10px] font-medium flex items-center justify-center gap-1 disabled:opacity-40 ${
                          selectedTarget.flipY
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <FlipVertical2 className="w-3 h-3" />
                        <span>Lật dọc</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {(selectedTarget.wifiCov || selectedTarget.camFov) &&
              showCoverageRadius === false &&
              onUpdateSettings &&
              !isReadOnlyMode && (
                <button
                  type="button"
                  data-testid="3d-enable-coverage-btn"
                  onClick={e => {
                    e.stopPropagation();
                    onUpdateSettings({ showCoverageRadius: true });
                  }}
                  className="w-full px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-semibold transition-colors"
                >
                  Bật hiển thị vùng phủ 2D/3D
                </button>
              )}

            {selectedTarget.wifiCov && (onUpdateWifiCoverage || onUpdateWifiCoverageTransient) && (() => {
              const cov = selectedTarget.wifiCov;
              const canMutateWifi =
                !isReadOnlyMode &&
                !isSceneDragLocked &&
                !selectedTarget.isEffectiveLocked &&
                !selectedTarget.wifiLayerLocked;
              const applyWifiTransient = (partial: { radiusMeters?: number; angleDeg?: number }) => {
                if (onUpdateWifiCoverageTransient) {
                  onUpdateWifiCoverageTransient(selectedTarget.anchorNodeId, partial);
                } else {
                  onUpdateWifiCoverage?.(selectedTarget.anchorNodeId, partial);
                }
              };
              const applyWifiCommitted = (partial: { radiusMeters?: number; angleDeg?: number }) => {
                if (onUpdateWifiCoverage) {
                  onUpdateWifiCoverage(selectedTarget.anchorNodeId, partial);
                } else {
                  onUpdateWifiCoverageTransient?.(selectedTarget.anchorNodeId, partial);
                }
              };
              return (
                <div className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="flex items-center gap-1">
                      <Wifi className="w-3 h-3" /> Wi-Fi
                    </span>
                    <span className="font-mono tabular-nums">~{cov.areaSqm}m²</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Bán kính (m)</span>
                    <input
                      type="number"
                      min={WIFI_MIN_RADIUS_M}
                      max={WIFI_MAX_RADIUS_M}
                      step={0.5}
                      disabled={!canMutateWifi}
                      aria-label="Bán kính phủ Wi-Fi 3D (m)"
                      value={cov.radiusMeters}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          applyWifiCommitted({ radiusMeters: clampWifiRadiusMeters(parsed) });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={WIFI_MIN_RADIUS_M}
                    max={WIFI_MAX_RADIUS_M}
                    step={0.5}
                    disabled={!canMutateWifi}
                    aria-label="Thanh trượt bán kính Wi-Fi 3D"
                    value={cov.radiusMeters}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e =>
                      applyWifiTransient({
                        radiusMeters: clampWifiRadiusMeters(parseFloat(e.target.value))
                      })
                    }
                    className="w-full accent-emerald-500 disabled:opacity-45"
                  />
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Tỷ lệ %</span>
                    <input
                      type="number"
                      min={10}
                      max={450}
                      step={5}
                      disabled={!canMutateWifi}
                      aria-label="Tỷ lệ phủ Wi-Fi 3D (%)"
                      value={cov.scalePct}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          applyWifiCommitted({ radiusMeters: wifiRadiusFromScalePct(parsed) });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={450}
                    step={5}
                    disabled={!canMutateWifi}
                    aria-label="Thanh trượt tỷ lệ phủ Wi-Fi 3D"
                    value={Math.min(450, Math.max(10, cov.scalePct))}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e =>
                      applyWifiTransient({
                        radiusMeters: wifiRadiusFromScalePct(parseFloat(e.target.value))
                      })
                    }
                    className="w-full accent-emerald-500 disabled:opacity-45"
                  />
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Diện tích (m²)</span>
                    <input
                      type="number"
                      min={5}
                      step={25}
                      disabled={!canMutateWifi}
                      aria-label="Diện tích phủ Wi-Fi 3D (m²)"
                      value={cov.areaSqm}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed) && parsed > 0) {
                          applyWifiCommitted({
                            radiusMeters: wifiRadiusFromAreaSqm(parsed, cov.angleDeg)
                          });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Góc (°)</span>
                    <input
                      type="number"
                      min={WIFI_MIN_ANGLE_DEG}
                      max={WIFI_MAX_ANGLE_DEG}
                      step={5}
                      disabled={!canMutateWifi}
                      aria-label="Độ rộng góc phát Wi-Fi 3D (độ)"
                      value={cov.angleDeg}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          applyWifiCommitted({ angleDeg: clampWifiAngleDeg(parsed) });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={WIFI_MIN_ANGLE_DEG}
                    max={WIFI_MAX_ANGLE_DEG}
                    step={5}
                    disabled={!canMutateWifi}
                    aria-label="Thanh trượt góc phát Wi-Fi 3D"
                    value={cov.angleDeg}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e =>
                      applyWifiTransient({
                        angleDeg: clampWifiAngleDeg(parseFloat(e.target.value))
                      })
                    }
                    className="w-full accent-emerald-500 disabled:opacity-45"
                  />
                  <div className="grid grid-cols-4 gap-0.5 text-[9.5px] font-mono">
                    {[60, 90, 120, 360].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        disabled={!canMutateWifi}
                        onClick={e => {
                          e.stopPropagation();
                          applyWifiCommitted({ angleDeg: preset });
                        }}
                        className={`py-0.5 rounded border font-semibold disabled:opacity-40 ${
                          Math.round(cov.angleDeg) === preset
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 hover:border-emerald-500'
                        }`}
                      >
                        {preset}°
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {selectedTarget.camFov && (onUpdateCameraFov || onUpdateCameraFovTransient) && (() => {
              const fov = selectedTarget.camFov;
              const canMutateFov =
                !isReadOnlyMode &&
                !isSceneDragLocked &&
                !selectedTarget.isEffectiveLocked &&
                !selectedTarget.fovLayerLocked;
              const applyCamTransient = (partial: { fovAngle?: number; irDistanceMeters?: number }) => {
                if (onUpdateCameraFovTransient) {
                  onUpdateCameraFovTransient(selectedTarget.anchorNodeId, partial);
                } else {
                  onUpdateCameraFov?.(selectedTarget.anchorNodeId, partial);
                }
              };
              const applyCamCommitted = (partial: { fovAngle?: number; irDistanceMeters?: number }) => {
                if (onUpdateCameraFov) {
                  onUpdateCameraFov(selectedTarget.anchorNodeId, partial);
                } else {
                  onUpdateCameraFovTransient?.(selectedTarget.anchorNodeId, partial);
                }
              };
              return (
                <div className="p-1.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    <span className="flex items-center gap-1">
                      <Video className="w-3 h-3" /> Camera FOV
                    </span>
                    <span className="font-mono tabular-nums">~{fov.areaSqm}m²</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Góc (°)</span>
                    <input
                      type="number"
                      min={CAMERA_FOV_MIN_DEG}
                      max={CAMERA_FOV_MAX_DEG}
                      step={1}
                      disabled={!canMutateFov}
                      aria-label="Góc quét Camera FOV 3D (độ)"
                      value={fov.fovAngle}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          applyCamCommitted({ fovAngle: clampCameraFovDeg(parsed) });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={CAMERA_FOV_MIN_DEG}
                    max={CAMERA_FOV_MAX_DEG}
                    step={1}
                    disabled={!canMutateFov}
                    aria-label="Thanh trượt góc quét Camera FOV 3D"
                    value={fov.fovAngle}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e =>
                      applyCamTransient({
                        fovAngle: clampCameraFovDeg(parseFloat(e.target.value))
                      })
                    }
                    className="w-full accent-amber-500 disabled:opacity-45"
                  />
                  <div className="grid grid-cols-4 gap-0.5 text-[9.5px] font-mono">
                    {[45, 90, 120, 360].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        disabled={!canMutateFov}
                        onClick={e => {
                          e.stopPropagation();
                          applyCamCommitted({ fovAngle: preset });
                        }}
                        className={`py-0.5 rounded border font-semibold disabled:opacity-40 ${
                          Math.round(fov.fovAngle) === preset
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 hover:border-amber-500'
                        }`}
                      >
                        {preset}°
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Tầm (m)</span>
                    <input
                      type="number"
                      min={CAMERA_RANGE_MIN_M}
                      max={CAMERA_RANGE_MAX_M}
                      step={0.5}
                      disabled={!canMutateFov}
                      aria-label="Tầm quan sát Camera 3D (m)"
                      value={fov.rangeMeters}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          applyCamCommitted({ irDistanceMeters: clampCameraRangeMeters(parsed) });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={CAMERA_RANGE_MIN_M}
                    max={CAMERA_RANGE_MAX_M}
                    step={0.5}
                    disabled={!canMutateFov}
                    aria-label="Thanh trượt tầm quan sát Camera 3D"
                    value={fov.rangeMeters}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e =>
                      applyCamTransient({
                        irDistanceMeters: clampCameraRangeMeters(parseFloat(e.target.value))
                      })
                    }
                    className="w-full accent-amber-500 disabled:opacity-45"
                  />
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Tỷ lệ %</span>
                    <input
                      type="number"
                      min={10}
                      max={400}
                      step={5}
                      disabled={!canMutateFov}
                      aria-label="Tỷ lệ vùng quan sát Camera 3D (%)"
                      value={fov.scalePct}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed)) {
                          applyCamCommitted({ irDistanceMeters: cameraRangeFromScalePct(parsed) });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={400}
                    step={5}
                    disabled={!canMutateFov}
                    aria-label="Thanh trượt tỷ lệ vùng quan sát Camera 3D"
                    value={Math.min(400, Math.max(10, fov.scalePct))}
                    onPointerDown={() => onBeginDragSnapshot?.()}
                    onPointerUp={() => onSnapNodesAndCommitDrag?.([])}
                    onKeyUp={() => onSnapNodesAndCommitDrag?.([])}
                    onChange={e =>
                      applyCamTransient({
                        irDistanceMeters: cameraRangeFromScalePct(parseFloat(e.target.value))
                      })
                    }
                    className="w-full accent-amber-500 disabled:opacity-45"
                  />
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400">Diện tích (m²)</span>
                    <input
                      type="number"
                      min={5}
                      step={10}
                      disabled={!canMutateFov}
                      aria-label="Diện tích vùng quan sát Camera 3D (m²)"
                      value={fov.areaSqm}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value);
                        if (!Number.isNaN(parsed) && parsed > 0) {
                          applyCamCommitted({
                            irDistanceMeters: cameraRangeFromAreaSqm(parsed, fov.fovAngle)
                          });
                        }
                      }}
                      className="w-14 px-1 py-0.5 text-right rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold disabled:opacity-45"
                    />
                  </div>
                </div>
              );
            })()}

            {selectedTarget.isEffectiveLocked ? (
              <div className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold text-center">
                {selectedTarget.layerLockedOnly ? 'Khóa lớp' : 'Đã khóa'}
              </div>
            ) : isSceneDragLocked ? (
              onToggleSceneDragLocked && !isReadOnlyMode ? (
                <button
                  type="button"
                  data-testid="3d-unlock-drag-btn"
                  onClick={e => {
                    e.stopPropagation();
                    onToggleSceneDragLocked();
                  }}
                  className="w-full px-1.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-semibold text-center transition-colors flex items-center justify-center gap-1"
                >
                  <Unlock className="w-3 h-3" />
                  <span>Mở khóa kéo 3D để xoay/kéo</span>
                </button>
              ) : (
                <div className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium text-center">
                  Mở khóa 3D để xoay/kéo
                </div>
              )
            ) : null}

            <button
              type="button"
              data-testid="3d-toggle-lock-btn"
              disabled={isReadOnlyMode || selectedTarget.layerLockedOnly || (!onToggleNodeLock && !onUpdateNode)}
              onClick={e => {
                e.stopPropagation();
                onHandleToggleSelectedLock();
              }}
              title={
                selectedTarget.layerLockedOnly
                  ? 'Đối tượng đang bị khóa theo Lớp thiết kế'
                  : selectedTarget.isNodeLocked
                  ? 'Mở khóa vị trí (cập nhật customData.locked = false) để cho phép kéo thả trong 3D'
                  : 'Khóa vị trí (lưu customData.locked = true) để ngăn kéo thả ngoài ý muốn'
              }
              className={`w-full flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                selectedTarget.isNodeLocked
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600'
              }`}
            >
              {selectedTarget.isNodeLocked ? (
                <>
                  <Unlock className="w-3 h-3 shrink-0" />
                  <span>Mở khóa</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Khóa</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (selectedCable) {
    return (
      <div
        ref={selectedPanel.panelRef}
        data-testid="3d-selected-cable-bar"
        data-collapsed={selectedPanel.collapsed ? 'true' : 'false'}
        style={
          selectedPanel.position
            ? { left: `${selectedPanel.position.x}px`, top: `${selectedPanel.position.y}px` }
            : undefined
        }
        className={`pointer-events-auto absolute z-20 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-sky-300 dark:border-sky-700 shadow-lg text-xs text-slate-800 dark:text-slate-100 ${
          selectedPanel.position ? '' : selectedPanelDefaultPosClass
        }`}
      >
        {selectedPanel.collapsed ? (
          <div className="p-1 flex flex-col items-center gap-1 w-9">
            <button
              type="button"
              data-testid="3d-selected-drag-handle"
              onPointerDown={selectedPanel.handleDragStart}
              onDoubleClick={selectedPanel.resetPosition}
              title="Kéo để di chuyển · Nhấp đúp về góc phải"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="3d-selected-collapse-btn"
              onClick={e => {
                e.stopPropagation();
                selectedPanel.toggleCollapsed();
              }}
              title={`Mở rộng thông tin ${selectedCable.cable.cableCode}`}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-500 shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="w-[136px] p-1.5 flex flex-col items-stretch gap-1.5">
            <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                data-testid="3d-selected-drag-handle"
                onPointerDown={selectedPanel.handleDragStart}
                onDoubleClick={selectedPanel.resetPosition}
                title="Kéo để di chuyển · Nhấp đúp về góc phải"
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400 select-none truncate">
                Tuyến cáp
              </span>
              <button
                type="button"
                data-testid="3d-selected-collapse-btn"
                onClick={e => {
                  e.stopPropagation();
                  selectedPanel.toggleCollapsed();
                }}
                title="Thu gọn thanh tuyến cáp"
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 shrink-0"
              >
                <Minimize2 className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center gap-1 font-semibold text-[11px]">
              <GitBranch className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{selectedCable.cable.cableCode}</span>
            </div>

            <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight break-words">
              {selectedCable.sourceLabel} → {selectedCable.targetLabel}
            </div>

            <div className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-medium border border-sky-200 dark:border-sky-800 text-center">
              {selectedCable.cable.routingType === 'straight'
                ? 'Thẳng'
                : selectedCable.cable.routingType === 'curved'
                ? 'Bo tròn'
                : 'Vuông góc'}
            </div>

            {onDeleteCable && (
              <button
                type="button"
                disabled={isReadOnlyMode || isSceneDragLocked}
                onClick={e => {
                  e.stopPropagation();
                  onDeleteCable(selectedCable.cable.id);
                  onClearSelection();
                }}
                title={isSceneDragLocked ? 'Mở khóa kéo 3D để xóa cáp' : 'Xóa tuyến cáp này'}
                className="w-full flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                <span>Xóa cáp</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return null;
};

export interface Network3DControlDockProps {
  dockRef: React.RefObject<HTMLDivElement | null>;
  dockEdge: DockEdge;
  dockFreePos: FloatingPanelPosition | null;
  dockCollapsed: boolean;
  dockDrawer: 'none' | 'routing';
  dockDragPreview: {
    left: number;
    top: number;
    previewEdge: DockEdge;
    freePos?: FloatingPanelPosition;
  } | null;
  activePreset: CameraPresetId;
  selectedCable: Selected3DCableInfo | null;
  preferredRouting: CableEdge['routingType'];
  isReadOnlyMode: boolean;
  onDockDragPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onResetDockBottom: () => void;
  onSetDockCollapsed: (collapsed: boolean) => void;
  onToggleDockDrawer: () => void;
  onApplyCameraPreset: (preset: CameraPresetId) => void;
  onSelectRoutingType: (routing: CableEdge['routingType']) => void;
}

export const Network3DControlDock: React.FC<Network3DControlDockProps> = ({
  dockRef,
  dockEdge,
  dockFreePos,
  dockCollapsed,
  dockDrawer,
  dockDragPreview,
  activePreset,
  selectedCable,
  preferredRouting,
  isReadOnlyMode,
  onDockDragPointerDown,
  onResetDockBottom,
  onSetDockCollapsed,
  onToggleDockDrawer,
  onApplyCameraPreset,
  onSelectRoutingType
}) => {
  const isVerticalDock = dockEdge === 'left' || dockEdge === 'right';
  const dockPositionClass =
    dockEdge === 'free' && dockFreePos
      ? 'left-0 top-0'
      : dockEdge === 'left'
      ? 'left-2.5 top-1/2 -translate-y-1/2'
      : dockEdge === 'right'
      ? 'right-2.5 top-[54%] -translate-y-1/2'
      : 'bottom-14 left-3';

  const snapEdgeLabel =
    dockDragPreview?.previewEdge === 'left'
      ? 'Xếp gọn bên trái'
      : dockDragPreview?.previewEdge === 'right'
      ? 'Xếp gọn bên phải'
      : dockDragPreview?.previewEdge === 'bottom'
      ? 'Xếp gọn xuống dưới'
      : 'Đặt tự do tại đây';

  return (
    <>
      {dockDragPreview && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <div
            className={`absolute left-2 top-1/2 -translate-y-1/2 w-12 h-44 rounded-xl border-2 border-dashed transition-colors flex items-center justify-center text-[10px] font-bold ${
              dockDragPreview.previewEdge === 'left'
                ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                : 'border-slate-500/40 bg-slate-800/20 text-slate-400'
            }`}
          >
            <span className="-rotate-90 whitespace-nowrap">Trái</span>
          </div>
          <div
            className={`absolute right-2 top-[54%] -translate-y-1/2 w-12 h-44 rounded-xl border-2 border-dashed transition-colors flex items-center justify-center text-[10px] font-bold ${
              dockDragPreview.previewEdge === 'right'
                ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                : 'border-slate-500/40 bg-slate-800/20 text-slate-400'
            }`}
          >
            <span className="rotate-90 whitespace-nowrap">Phải</span>
          </div>
          <div
            className={`absolute bottom-2 left-1/2 -translate-x-1/2 w-56 h-10 rounded-xl border-2 border-dashed transition-colors flex items-center justify-center text-[10px] font-bold ${
              dockDragPreview.previewEdge === 'bottom'
                ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                : 'border-slate-500/40 bg-slate-800/20 text-slate-400'
            }`}
          >
            Dưới
          </div>
          <div
            style={{
              left: `${Math.round(dockDragPreview.left)}px`,
              top: `${Math.round(dockDragPreview.top)}px`,
              transform: 'translate(-50%, -50%)'
            }}
            className="absolute px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-xl border border-blue-300 whitespace-nowrap"
          >
            {snapEdgeLabel}
          </div>
        </div>
      )}

      <div
        ref={dockRef}
        data-testid="3d-control-dock"
        data-dock-edge={dockEdge}
        data-dock-collapsed={dockCollapsed ? 'true' : 'false'}
        style={
          dockEdge === 'free' && dockFreePos
            ? { left: `${dockFreePos.x}px`, top: `${dockFreePos.y}px` }
            : undefined
        }
        className={`pointer-events-none absolute z-20 ${dockPositionClass} ${
          isVerticalDock ? 'max-h-[calc(100%-132px)]' : 'max-w-[95vw]'
        }`}
      >
        {dockCollapsed ? (
          <div
            className={`pointer-events-auto rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg p-1 text-xs text-slate-800 dark:text-slate-100 flex ${
              isVerticalDock ? 'flex-col' : 'flex-row'
            } items-center gap-1`}
          >
            <button
              type="button"
              data-testid="3d-dock-drag-handle"
              onPointerDown={onDockDragPointerDown}
              onDoubleClick={onResetDockBottom}
              title="Kéo thả để di chuyển tự do hoặc xếp gọn xuống dưới / trái / phải · Nhấp đúp về dưới"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
            >
              {isVerticalDock ? <GripHorizontal className="w-3.5 h-3.5" /> : <GripVertical className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              data-testid="3d-dock-expand-btn"
              onClick={() => onSetDockCollapsed(false)}
              title="Mở rộng thanh điều khiển góc nhìn 3D"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold whitespace-nowrap transition-colors ${
                isVerticalDock ? 'flex-col py-1.5' : ''
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px]">{isVerticalDock ? '3D' : 'Điều khiển 3D'}</span>
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto rounded-xl bg-white/96 dark:bg-slate-900/96 border border-slate-200 dark:border-slate-700 shadow-xl px-2 py-1.5 text-xs text-slate-800 dark:text-slate-100">
            <div
              className={`flex ${
                isVerticalDock ? 'flex-col items-stretch overflow-y-auto max-h-[calc(100vh-220px)]' : 'flex-row items-center overflow-x-auto flex-nowrap'
              } gap-1`}
            >
              <button
                type="button"
                data-testid="3d-dock-drag-handle"
                onPointerDown={onDockDragPointerDown}
                onDoubleClick={onResetDockBottom}
                title="Kéo thả để di chuyển tự do hoặc xếp gọn xuống dưới / bên trái / bên phải · Nhấp đúp về dưới"
                className="flex items-center justify-center p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
              >
                {isVerticalDock ? <GripHorizontal className="w-3.5 h-3.5" /> : <GripVertical className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => onApplyCameraPreset('iso')}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activePreset === 'iso'
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Góc nhìn Isometric 3D"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>Isometric</span>
              </button>

              <button
                type="button"
                onClick={() => onApplyCameraPreset('top')}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activePreset === 'top'
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Chiếu bằng từ trên xuống"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Trên xuống</span>
              </button>

              <button
                type="button"
                onClick={() => onApplyCameraPreset('front')}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activePreset === 'front'
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Nhìn trực diện tủ Rack"
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span>Trực diện</span>
              </button>

              <button
                type="button"
                onClick={() => onApplyCameraPreset('side')}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activePreset === 'side'
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Nhìn mặt cắt bên hông"
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span>Bên hông</span>
              </button>

              <div className={isVerticalDock ? 'h-px w-full bg-slate-200 dark:bg-slate-700 shrink-0 my-0.5' : 'h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0'} />

              <button
                type="button"
                data-testid="3d-dock-routing-toggle"
                onClick={onToggleDockDrawer}
                className={`flex items-center justify-center gap-1 px-2 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                  dockDrawer === 'routing'
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={
                  dockDrawer === 'routing'
                    ? 'Thu gọn menu kiểu dây & bo góc'
                    : 'Mở rộng menu kiểu dây (Vuông góc, Thẳng, Bo tròn, Bo góc)'
                }
              >
                <Spline className="w-3.5 h-3.5 shrink-0" />
                <span>Kiểu dây</span>
                {dockDrawer === 'routing' ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
              </button>

              <button
                type="button"
                data-testid="3d-dock-collapse-btn"
                onClick={() => onSetDockCollapsed(true)}
                className="flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 shrink-0"
                title="Thu gọn thanh điều khiển 3D để không che hình vẽ"
              >
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                {!isVerticalDock && <span className="text-[11px]">Thu gọn</span>}
              </button>
            </div>

            {dockDrawer === 'routing' && (
              <div
                data-testid="3d-dock-routing-panel"
                className={`mt-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800 flex ${
                  isVerticalDock
                    ? 'flex-col items-stretch'
                    : 'flex-row items-center justify-between flex-nowrap overflow-x-auto'
                } gap-1 text-[11px]`}
              >
                {selectedCable && (
                  <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 px-1 whitespace-nowrap shrink-0">
                    {selectedCable.cable.cableCode}:
                  </span>
                )}

                {(
                  [
                    { id: 'orthogonal', label: 'Vuông góc' },
                    { id: 'straight', label: 'Thẳng' },
                    { id: 'curved', label: 'Bo tròn' }
                  ] as const
                ).map(opt => {
                  const targetRouting = selectedCable ? selectedCable.cable.routingType : preferredRouting;
                  const isActive = targetRouting === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`3d-routing-${opt.id}`}
                      disabled={isReadOnlyMode}
                      onClick={() => onSelectRoutingType(opt.id)}
                      className={`px-2 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        isActive
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                      title={
                        selectedCable
                          ? `Đổi tuyến cáp ${selectedCable.cable.cableCode} sang kiểu ${opt.label}`
                          : `Chọn kiểu dây ${opt.label} cho cáp nối mới`
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export interface Network3DRenderControlsBarProps {
  renderControlsPanel: UseFloatingPanelResult;
  wireframeMode: boolean;
  renderQuality: RenderQualityLevel;
  shadowsEnabled: boolean;
  showThermalHeatmap: boolean;
  onToggleWireframe: () => void;
  onSetRenderQuality: (quality: RenderQualityLevel) => void;
  onToggleShadows: () => void;
  onToggleThermalHeatmap: () => void;
}

export const Network3DRenderControlsBar: React.FC<Network3DRenderControlsBarProps> = ({
  renderControlsPanel,
  wireframeMode,
  renderQuality,
  shadowsEnabled,
  showThermalHeatmap,
  onToggleWireframe,
  onSetRenderQuality,
  onToggleShadows,
  onToggleThermalHeatmap
}) => (
  <div
    ref={renderControlsPanel.panelRef}
    data-testid="3d-render-controls-panel"
    style={
      renderControlsPanel.position
        ? { left: `${renderControlsPanel.position.x}px`, top: `${renderControlsPanel.position.y}px` }
        : undefined
    }
    className={`pointer-events-none absolute z-20 ${
      renderControlsPanel.position ? '' : 'top-14 left-3 md:max-w-[calc(100%-132px)]'
    } max-w-[calc(100%-120px)]`}
  >
    {renderControlsPanel.collapsed ? (
      <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg text-xs text-slate-800 dark:text-slate-100">
        <button
          type="button"
          data-testid="3d-render-drag-handle"
          onPointerDown={renderControlsPanel.handleDragStart}
          onDoubleClick={renderControlsPanel.resetPosition}
          title="Kéo để di chuyển bảng hiệu năng 3D · Nhấp đúp về góc mặc định"
          className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          data-testid="3d-render-expand-btn"
          onClick={renderControlsPanel.toggleCollapsed}
          title="Mở bảng điều chỉnh Wireframe, Chất lượng & Bóng đổ 3D"
          className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>Hiển thị 3D</span>
          <Maximize2 className="w-3 h-3 text-slate-400" />
        </button>
      </div>
    ) : (
      <div className="pointer-events-auto flex items-center gap-0.5 px-1.5 h-9 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg text-xs text-slate-800 dark:text-slate-100 overflow-x-auto flex-nowrap">
        <button
          type="button"
          data-testid="3d-render-drag-handle"
          onPointerDown={renderControlsPanel.handleDragStart}
          onDoubleClick={renderControlsPanel.resetPosition}
          title="Kéo để di chuyển bảng hiệu năng 3D · Nhấp đúp về góc mặc định"
          className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          data-testid="3d-wireframe-toggle-btn"
          aria-pressed={wireframeMode}
          onClick={onToggleWireframe}
          title="Bật/tắt chế độ khung dây (Wireframe) cho mô hình 3D"
          className={`flex items-center gap-1 px-1.5 h-7 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
            wireframeMode
              ? 'bg-indigo-600 text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
          }`}
        >
          <Grid3x3 className="w-3.5 h-3.5 shrink-0" />
          <span>Khung dây</span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5" />

        <div
          className="flex items-center gap-0.5 shrink-0"
          role="group"
          aria-label="Chất lượng kết xuất 3D"
        >
          <Gauge className="w-3.5 h-3.5 text-slate-400 mr-0.5 shrink-0 hidden xl:inline" />
          {(
            [
              { id: 'low', label: 'Thấp', title: 'Chất lượng Thấp: Giảm chi tiết tủ & dây để tối ưu FPS' },
              { id: 'medium', label: 'TB', title: 'Chất lượng Trung bình: Cân bằng tốc độ và độ nét' },
              { id: 'high', label: 'Cao', title: 'Chất lượng Cao: Chi tiết đầy đủ & độ phân giải tối đa' }
            ] as const
          ).map(opt => {
            const active = renderQuality === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`3d-quality-${opt.id}`}
                aria-pressed={active}
                onClick={() => onSetRenderQuality(opt.id)}
                title={opt.title}
                className={`px-1.5 h-7 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5" />

        <button
          id="shadow-toggle-button"
          type="button"
          data-testid="shadow-toggle-button"
          aria-pressed={shadowsEnabled}
          onClick={onToggleShadows}
          title={
            shadowsEnabled
              ? 'Tắt tính toán đổ bóng toàn cục để tăng hiệu năng cho tủ rack phức tạp'
              : 'Bật lại tính toán đổ bóng toàn cục trong không gian 3D'
          }
          className={`flex items-center gap-1 px-1.5 h-7 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
            shadowsEnabled
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/50 hover:bg-amber-500/25'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Sun className="w-3.5 h-3.5 shrink-0" />
          <span>Bóng đổ: {shadowsEnabled ? 'Bật' : 'Tắt'}</span>
        </button>

        <button
          type="button"
          data-testid="3d-heatmap-toggle-btn"
          aria-pressed={showThermalHeatmap}
          onClick={onToggleThermalHeatmap}
          title={
            showThermalHeatmap
              ? 'Ẩn lớp phủ bản đồ nhiệt và cảm biến tủ rack 3D'
              : 'Hiển thị lớp phủ bản đồ nhiệt và nhiệt độ cảm biến tủ rack 3D'
          }
          className={`flex items-center gap-1 px-1.5 h-7 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
            showThermalHeatmap
              ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-400/50 hover:bg-orange-500/25'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Thermometer className="w-3.5 h-3.5 shrink-0" />
          <span>Nhiệt 3D</span>
        </button>

        <button
          type="button"
          data-testid="3d-render-collapse-btn"
          onClick={renderControlsPanel.toggleCollapsed}
          title="Thu gọn bảng hiệu năng 3D"
          className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 shrink-0"
        >
          <Minimize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    )}
  </div>
);

import React, { Suspense, lazy, useEffect, useMemo, useRef } from 'react';
import {
  Box,
  GripHorizontal,
  Hand,
  GitBranch,
  MousePointer,
  Route,
  Ruler,
  Square,
  Table2,
  Type,
  X
} from 'lucide-react';
import { TopBar, type TopBarExportTooltips } from '../topbar/TopBar';
import { QuickAccessBar } from '../toolbar/QuickAccessBar';
import { DesignCanvas } from '../canvas/DesignCanvas';
import { PropertiesPanel } from '../properties/PropertiesPanel';
import { StatusBar } from '../statusbar/StatusBar';
import { ViewportController } from '../viewport/ViewportController';
import { uiActions, useUISelector, type LastMeasureCapture } from '../../store/slices/useUIStateSlice';
import { formatShortcutDisplay, type ShortcutKeymap } from '../../hooks/useKeyboardShortcuts';
import type { BottomSheetSnap } from '../../hooks/useWorkspaceLayout';
import type { Network3DSceneHandle } from '../../contexts/ViewportContext';

const Network3DScene = lazy(() =>
  import('../canvas/Network3DScene').then(m => ({ default: m.Network3DScene }))
);

const CONNECTED_TOPBAR_EXPORT_TOOLTIPS: TopBarExportTooltips = {
  menu: 'Xuất bản vẽ: chọn PNG (ảnh nhanh), PDF A4 (tài liệu tĩnh để in/lưu hồ sơ), HTML 2D & 3D (xem mô hình tương tác 360°) hoặc Xuất hồ sơ đầy đủ',
  png: 'Xuất nhanh ảnh PNG góc nhìn hiện tại — phù hợp chèn slide, báo cáo hoặc gửi trao đổi nhanh',
  pdf: 'Xuất tài liệu PDF A4 tĩnh (giữ tỷ lệ, khung tên, bảng chú giải & vật tư) — phù hợp in ấn, ký duyệt và lưu hồ sơ nghiệm thu',
  htmlBoth: 'Xuất tệp HTML độc lập tích hợp cả sơ đồ 2D, mô hình 3D WebGL xoay 360° tương tác & bảng BOM — mở trực tiếp bằng trình duyệt không cần cài phần mềm',
  full: 'Mở hộp thoại Xuất hồ sơ đầy đủ (PDF nhiều khổ giấy A4–A1, PNG, DXF AutoCAD, SVG, HTML tương tác & gói ZIP bàn giao)'
};

type TopBarBaseProps = Omit<
  React.ComponentProps<typeof TopBar>,
  'hasSelection' | 'hasNodeSelection' | 'hasCopiedStyle'
>;

export const ConnectedTopBar: React.FC<TopBarBaseProps> = React.memo(props => {
  const hasSelection = useUISelector(s => s.selection.type !== 'none');
  const hasNodeSelection = useUISelector(
    s => s.selection.type === 'node' && Boolean(s.selection.id)
  );
  const hasCopiedStyle = useUISelector(s => Boolean(s.copiedStyle));

  const mergedExportTooltips = useMemo<TopBarExportTooltips>(
    () => ({
      ...CONNECTED_TOPBAR_EXPORT_TOOLTIPS,
      ...props.exportTooltips
    }),
    [props.exportTooltips]
  );

  return (
    <TopBar
      {...props}
      exportTooltips={mergedExportTooltips}
      hasSelection={hasSelection}
      hasNodeSelection={hasNodeSelection}
      hasCopiedStyle={hasCopiedStyle}
    />
  );
});

type QuickAccessBarBaseProps = Omit<React.ComponentProps<typeof QuickAccessBar>, 'activeTool'>;

export const ConnectedQuickAccessBar: React.FC<QuickAccessBarBaseProps> = React.memo(props => {
  const activeTool = useUISelector(s => s.activeTool);
  return <QuickAccessBar {...props} activeTool={activeTool} onSetMeasureMode={uiActions.setMeasureMode} />;
});

type ViewportControllerBaseProps = Omit<React.ComponentProps<typeof ViewportController>, 'zoom2D'>;

export const ConnectedViewportController: React.FC<ViewportControllerBaseProps> = React.memo(
  props => {
    const zoom2D = useUISelector(s => s.zoom);
    return <ViewportController {...props} zoom2D={zoom2D} />;
  }
);

type DesignCanvasBaseProps = Omit<
  React.ComponentProps<typeof DesignCanvas>,
  | 'selection'
  | 'activeTool'
  | 'measureMode'
  | 'calibrationPickRequest'
  | 'onSetMeasureMode'
  | 'onSetCalibrationPickRequest'
  | 'onMeasureCaptured'
  | 'zoom'
  | 'pan'
  | 'connectingSource'
  | 'smartClipboardNodeIds'
>;

export const ConnectedDesignCanvas: React.FC<DesignCanvasBaseProps> = React.memo(props => {
  const selection = useUISelector(s => s.selection);
  const activeTool = useUISelector(s => s.activeTool);
  const measureMode = useUISelector(s => s.measureMode);
  const calibrationPickRequest = useUISelector(s => s.calibrationPickRequest);
  const zoom = useUISelector(s => s.zoom);
  const pan = useUISelector(s => s.pan);
  const connectingSource = useUISelector(s => s.connectingSource);
  const smartClipboardNodeIds = useUISelector(s => s.smartClipboardNodeIds);

  const handleMeasureCaptured = (capture: LastMeasureCapture | null) => {
    uiActions.setLastMeasureCapture(capture);
    if (calibrationPickRequest && capture) {
      uiActions.setCalibrationPickRequest(false);
      props.onOpenCalibrationSettings?.();
    }
  };

  return (
    <DesignCanvas
      {...props}
      selection={selection}
      activeTool={activeTool}
      measureMode={measureMode}
      calibrationPickRequest={calibrationPickRequest}
      onSetMeasureMode={uiActions.setMeasureMode}
      onSetCalibrationPickRequest={uiActions.setCalibrationPickRequest}
      onMeasureCaptured={handleMeasureCaptured}
      zoom={zoom}
      pan={pan}
      connectingSource={connectingSource}
      smartClipboardNodeIds={smartClipboardNodeIds}
    />
  );
});

type Network3DSceneBaseProps = Omit<
  React.ComponentProps<typeof Network3DScene>,
  'selection' | 'activeTool'
> & {
  register3DHandle: (handle: Network3DSceneHandle | null) => void;
};

export const ConnectedNetwork3DScene: React.FC<Network3DSceneBaseProps> = React.memo(
  ({ register3DHandle, ...props }) => {
    const selection = useUISelector(s => s.selection);
    const activeTool = useUISelector(s => s.activeTool);

    return (
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-200 text-sm font-medium">
            Đang tải mô hình không gian 3D...
          </div>
        }
      >
        <Network3DScene
          ref={register3DHandle}
          {...props}
          selection={selection}
          activeTool={activeTool}
        />
      </Suspense>
    );
  }
);

export type SharedPropertiesPanelProps = Omit<
  React.ComponentProps<typeof PropertiesPanel>,
  | 'selection'
  | 'hasCopiedStyle'
  | 'lastMeasureCapture'
  | 'calibrationPickRequest'
  | 'isCollapsed'
  | 'onToggleCollapse'
  | 'onClosePanel'
>;

export interface ConnectedPropertiesPanelProps {
  sharedProps: SharedPropertiesPanelProps;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onClosePanel?: () => void;
  autoOpenOnSelection?: boolean;
  onAutoExpand?: () => void;
}

export const ConnectedPropertiesPanel: React.FC<ConnectedPropertiesPanelProps> = React.memo(
  ({
    sharedProps,
    isCollapsed,
    onToggleCollapse,
    onClosePanel,
    autoOpenOnSelection = false,
    onAutoExpand
  }) => {
    const selection = useUISelector(s => s.selection);
    const hasCopiedStyle = useUISelector(s => Boolean(s.copiedStyle));
    const lastMeasureCapture = useUISelector(s => s.lastMeasureCapture);
    const calibrationPickRequest = useUISelector(s => s.calibrationPickRequest);
    const dismissedSelectionKeyRef = useRef<string | null>(null);

    const selectionKey =
      selection.type !== 'none' && selection.type !== 'canvas' && selection.id
        ? `${selection.type}:${selection.id}`
        : null;

    useEffect(() => {
      if (!selectionKey) {
        dismissedSelectionKeyRef.current = null;
        return;
      }
      if (autoOpenOnSelection && isCollapsed && dismissedSelectionKeyRef.current !== selectionKey) {
        onAutoExpand?.();
      }
    }, [autoOpenOnSelection, selectionKey, isCollapsed, onAutoExpand]);

    const handleToggleCollapse = () => {
      if (!isCollapsed && selectionKey) {
        dismissedSelectionKeyRef.current = selectionKey;
      } else if (isCollapsed) {
        dismissedSelectionKeyRef.current = null;
      }
      onToggleCollapse();
    };

    return (
      <PropertiesPanel
        {...sharedProps}
        selection={selection}
        hasCopiedStyle={hasCopiedStyle}
        lastMeasureCapture={lastMeasureCapture}
        calibrationPickRequest={calibrationPickRequest}
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onClosePanel={onClosePanel}
      />
    );
  }
);

type StatusBarBaseProps = Omit<React.ComponentProps<typeof StatusBar>, 'selection' | 'zoom'>;

export const ConnectedStatusBar: React.FC<StatusBarBaseProps> = React.memo(props => {
  const selection = useUISelector(s => s.selection);
  const zoom = useUISelector(s => s.zoom);
  return <StatusBar {...props} selection={selection} zoom={zoom} />;
});

export interface ConnectedNarrowDrawDrawerProps {
  is3DView: boolean;
  is3DDragLocked: boolean;
  isReadOnlyMode: boolean;
  keymap: ShortcutKeymap;
  rackCount: number;
  getCanvasCenter: () => { x: number; y: number };
  onSetTool: (tool: 'select' | 'pan' | 'connect' | 'room' | 'tray' | 'text' | 'measure') => void;
  onAddRack: (name: string, units: number, x: number, y: number) => void;
  onRecordAddRack: () => void;
  onGenerateLegend: () => void;
  onClose: () => void;
  onShowToast: (text: string, type?: 'success' | 'error' | 'info', durationMs?: number) => void;
}

export const ConnectedNarrowDrawDrawer: React.FC<ConnectedNarrowDrawDrawerProps> = React.memo(
  ({
    is3DView,
    is3DDragLocked,
    isReadOnlyMode,
    keymap,
    rackCount,
    getCanvasCenter,
    onSetTool,
    onAddRack,
    onRecordAddRack,
    onGenerateLegend,
    onClose,
    onShowToast
  }) => {
    const activeTool = useUISelector(s => s.activeTool);

    const toolEntries = useMemo(
      () => [
        { id: 'select' as const, label: 'Chọn', shortcut: formatShortcutDisplay(keymap.tool_select), icon: MousePointer },
        { id: 'pan' as const, label: 'Kéo', shortcut: formatShortcutDisplay(keymap.tool_pan), icon: Hand },
        { id: 'connect' as const, label: 'Nối dây', shortcut: formatShortcutDisplay(keymap.tool_connect), icon: GitBranch },
        { id: 'room' as const, label: 'Phòng', shortcut: formatShortcutDisplay(keymap.tool_room), icon: Square },
        { id: 'tray' as const, label: 'Máng cáp', shortcut: formatShortcutDisplay(keymap.tool_tray), icon: Route },
        { id: 'text' as const, label: 'Chữ', shortcut: formatShortcutDisplay(keymap.tool_text), icon: Type },
        { id: 'measure' as const, label: 'Đo lường', shortcut: formatShortcutDisplay(keymap.tool_measure), icon: Ruler }
      ],
      [keymap]
    );

    return (
      <>
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/40 no-print"
          aria-hidden="true"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Công cụ vẽ bản vẽ"
          className="fixed inset-x-0 bottom-[68px] z-40 mx-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 space-y-2 no-print"
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-xs text-slate-900 dark:text-white">
              Công cụ vẽ {is3DView ? '(3D)' : '(2D)'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng công cụ vẽ"
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {toolEntries.map(tool => {
              const Icon = tool.icon;
              const supportsUnlocked3D =
                tool.id === 'select' || tool.id === 'pan' || tool.id === 'connect';
              const unlockedIn3D = is3DView && !is3DDragLocked && supportsUnlocked3D;
              const active = activeTool === tool.id && (!is3DView || unlockedIn3D);
              const disabled =
                (is3DView && !unlockedIn3D) ||
                (isReadOnlyMode &&
                  tool.id !== 'select' &&
                  tool.id !== 'pan' &&
                  tool.id !== 'measure');
              return (
                <button
                  key={tool.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSetTool(tool.id);
                    onClose();
                  }}
                  title={`${tool.label} (${tool.shortcut})`}
                  className={`py-2.5 px-1 rounded-xl border flex flex-col items-center gap-1 text-xs font-medium disabled:opacity-35 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#155EEF] text-white border-[#155EEF] font-semibold'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tool.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              disabled={isReadOnlyMode || (is3DView && is3DDragLocked)}
              onClick={() => {
                const center = getCanvasCenter();
                const offset = (rackCount % 5) * 32;
                onAddRack('Tủ Server Rack 42U', 42, center.x + offset, center.y + offset);
                onRecordAddRack();
                onClose();
                onShowToast('Đã thêm Tủ Server Rack 42U vào bản vẽ!', 'success', 2000);
              }}
              title={`Tủ Rack (${formatShortcutDisplay(keymap.tool_rack)})`}
              className="py-2.5 px-1 rounded-xl border bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex flex-col items-center gap-1 text-xs font-medium disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Box className="w-4 h-4" />
              <span>Tủ Rack</span>
            </button>
            <button
              type="button"
              disabled={isReadOnlyMode || is3DView}
              onClick={() => {
                onGenerateLegend();
                onClose();
                onShowToast('Đã tạo / đồng bộ Bảng chú giải lên trang vẽ!', 'success', 2200);
              }}
              title={`Chú giải (${formatShortcutDisplay(keymap.action_legend)})`}
              className="py-2.5 px-1 rounded-xl border bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex flex-col items-center gap-1 text-xs font-medium disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Table2 className="w-4 h-4" />
              <span>Chú giải</span>
            </button>
          </div>
        </div>
      </>
    );
  }
);

export interface ConnectedNarrowPropertiesSheetProps {
  visible: boolean;
  bottomSheetSnap: BottomSheetSnap;
  setBottomSheetSnap: (snap: BottomSheetSnap) => void;
  sharedPropertiesProps: SharedPropertiesPanelProps;
}

export const ConnectedNarrowPropertiesSheet: React.FC<ConnectedNarrowPropertiesSheetProps> =
  React.memo(({ visible, bottomSheetSnap, setBottomSheetSnap, sharedPropertiesProps }) => {
    const selection = useUISelector(s => s.selection);
    const hasCopiedStyle = useUISelector(s => Boolean(s.copiedStyle));
    const lastMeasureCapture = useUISelector(s => s.lastMeasureCapture);
    const calibrationPickRequest = useUISelector(s => s.calibrationPickRequest);
    const sheetDragStartRef = useRef<{ y: number; snap: BottomSheetSnap } | null>(null);

    useEffect(() => {
      if (visible && selection.type !== 'none' && selection.type !== 'canvas' && selection.id) {
        if (bottomSheetSnap === 'collapsed') {
          setBottomSheetSnap('half');
        }
      }
    }, [visible, selection.type, selection.id, bottomSheetSnap, setBottomSheetSnap]);

    if (!visible) return null;

    const sheetHeightClass =
      bottomSheetSnap === 'full'
        ? 'h-[90dvh]'
        : bottomSheetSnap === 'half'
        ? 'h-[58dvh]'
        : 'h-[48px]';

    const cycleBottomSheetSnap = () => {
      const order: BottomSheetSnap[] = ['collapsed', 'half', 'full'];
      const next = order[(order.indexOf(bottomSheetSnap) + 1) % order.length];
      setBottomSheetSnap(next);
    };

    return (
      <div
        className={`fixed inset-x-0 bottom-[62px] z-30 ${sheetHeightClass} bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-2xl shadow-2xl flex flex-col overflow-hidden transition-[height] duration-200 no-print`}
      >
        <div
          onPointerDown={e => {
            sheetDragStartRef.current = { y: e.clientY, snap: bottomSheetSnap };
          }}
          onPointerUp={e => {
            const start = sheetDragStartRef.current;
            sheetDragStartRef.current = null;
            if (!start) return;
            const dy = e.clientY - start.y;
            if (dy < -40) {
              setBottomSheetSnap(start.snap === 'collapsed' ? 'half' : 'full');
            } else if (dy > 40) {
              setBottomSheetSnap(start.snap === 'full' ? 'half' : 'collapsed');
            } else {
              cycleBottomSheetSnap();
            }
          }}
          className="h-12 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 cursor-pointer shrink-0 select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
              {selection.type === 'node'
                ? 'Thuộc tính thiết bị'
                : selection.type === 'edge'
                ? 'Thuộc tính dây cáp'
                : selection.type === 'rack'
                ? 'Thuộc tính tủ Rack'
                : 'Thuộc tính & Cấu hình'}
            </span>
          </div>
          <span className="text-xs font-semibold text-[#155EEF] dark:text-blue-400 shrink-0">
            {bottomSheetSnap === 'collapsed'
              ? 'Mở bảng'
              : bottomSheetSnap === 'half'
              ? 'Mở rộng'
              : 'Thu gọn'}
          </span>
        </div>
        {bottomSheetSnap !== 'collapsed' && (
          <div className="flex-1 min-h-0 overflow-hidden">
            <PropertiesPanel
              {...sharedPropertiesProps}
              selection={selection}
              hasCopiedStyle={hasCopiedStyle}
              lastMeasureCapture={lastMeasureCapture}
              calibrationPickRequest={calibrationPickRequest}
              isCollapsed={false}
              onToggleCollapse={() => setBottomSheetSnap('collapsed')}
              onClosePanel={() => setBottomSheetSnap('collapsed')}
            />
          </div>
        )}
      </div>
    );
  });

import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GitBranch,
  Hand,
  History,
  MousePointer,
  Network,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
  Route,
  Ruler,
  Save,
  Square,
  Table2,
  Trash2,
  Type,
  Undo2,
  Wand2,
  Zap
} from 'lucide-react';
import { MeasurementToolType, ProjectState } from '../../types/infrastructure';
import { CanvasTool } from '../../store/useProjectStore';
import { RecentActionEntry, formatRecentActionAge } from '../../utils/recentActions';
import {
  ShortcutActionId,
  ShortcutKeymap,
  formatShortcutDisplay,
  getDefaultShortcutKeymap
} from '../../hooks/useKeyboardShortcuts';

interface QuickAccessBarProps {
  project: ProjectState;
  activeTool: CanvasTool;
  keymap?: ShortcutKeymap;
  canUndo: boolean;
  canRedo: boolean;
  hasUnsavedChanges: boolean;
  isSaving?: boolean;
  is3DView: boolean;
  is3DDragLocked?: boolean;
  isReadOnlyMode: boolean;
  recentActions: RecentActionEntry[];
  onSetTool: (tool: CanvasTool) => void;
  onSetMeasureMode?: (mode: MeasurementToolType) => void;
  onToggleMeasurements?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveNow: () => void;
  onAddDeviceFocus?: () => void;
  onOpenExcelTree: () => void;
  onAutoRouteAllCables: () => void;
  onAutoAssignIps: () => void;
  onAddRack?: () => void;
  onGenerateLegend?: () => void;
  onOpenPowerTab?: () => void;
  onToggleCoverageOverlay?: () => void;
  onToggleReadOnly?: () => void;
  onAutoLayerDevices: () => void;
  onReplayRecentAction: (entry: RecentActionEntry) => void;
  onClearRecentActions: () => void;
  experienceMode?: 'basic' | 'advanced';
  onToggleExperienceMode?: (mode: 'basic' | 'advanced') => void;
}

export const QuickAccessBar: React.FC<QuickAccessBarProps> = React.memo(({
  project,
  activeTool,
  keymap,
  canUndo,
  canRedo,
  hasUnsavedChanges,
  isSaving = false,
  is3DView,
  is3DDragLocked = true,
  isReadOnlyMode,
  recentActions,
  onSetTool,
  onSetMeasureMode,
  onToggleMeasurements,
  onUndo,
  onRedo,
  onSaveNow,
  onAddDeviceFocus,
  onOpenExcelTree,
  onAutoRouteAllCables,
  onAutoAssignIps,
  onAddRack,
  onGenerateLegend,
  onOpenPowerTab,
  onToggleCoverageOverlay,
  onToggleReadOnly,
  onAutoLayerDevices,
  onReplayRecentAction,
  onClearRecentActions,
  experienceMode,
  onToggleExperienceMode
}) => {
  const activeKeymap = keymap || getDefaultShortcutKeymap();
  const resolvedExperienceMode = experienceMode ?? project.settings?.experienceMode ?? 'advanced';
  const isBasicMode = resolvedExperienceMode === 'basic';
  const [openMenu, setOpenMenu] = useState<'more' | 'measure' | null>(null);
  const [showRecentInMore, setShowRecentInMore] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const cableCount = project.cables.length;
  const deviceCount = project.nodes.length;

  const btnBase =
    'h-7 px-2 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-35 disabled:cursor-not-allowed';
  const groupTitleCls =
    'px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
  const moreItemCls =
    'w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 transition-colors disabled:opacity-35 disabled:cursor-not-allowed';

  const coreTools: Array<{
    id: CanvasTool;
    actionId: ShortcutActionId;
    label: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'select', actionId: 'tool_select', label: 'Chọn', shortcut: formatShortcutDisplay(activeKeymap.tool_select), icon: MousePointer },
    { id: 'pan', actionId: 'tool_pan', label: 'Kéo', shortcut: formatShortcutDisplay(activeKeymap.tool_pan), icon: Hand },
    { id: 'connect', actionId: 'tool_connect', label: 'Nối dây', shortcut: formatShortcutDisplay(activeKeymap.tool_connect), icon: GitBranch },
    { id: 'room', actionId: 'tool_room', label: 'Phòng', shortcut: formatShortcutDisplay(activeKeymap.tool_room), icon: Square },
    ...(!isBasicMode
      ? [{ id: 'tray' as CanvasTool, actionId: 'tool_tray' as ShortcutActionId, label: 'Máng cáp', shortcut: formatShortcutDisplay(activeKeymap.tool_tray), icon: Route }]
      : [])
  ];

  const undoShortcutLabel = formatShortcutDisplay(activeKeymap.undo);
  const redoShortcutLabel = formatShortcutDisplay(activeKeymap.redo);
  const saveShortcutLabel = formatShortcutDisplay(activeKeymap.save);
  const textShortcutLabel = formatShortcutDisplay(activeKeymap.tool_text);
  const measureShortcutLabel = formatShortcutDisplay(activeKeymap.tool_measure);
  const rackShortcutLabel = formatShortcutDisplay(activeKeymap.tool_rack);
  const autoIpShortcutLabel = formatShortcutDisplay(activeKeymap.auto_assign_ip);
  const autoRouteShortcutLabel = formatShortcutDisplay(activeKeymap.auto_route);

  const isMoreToolActive = activeTool === 'text';
  const measureItems: Array<[MeasurementToolType, string]> = [
    ['distance', 'Đo hai điểm'], ['object_distance', 'Đo hai đối tượng (tâm)'],
    ['polyline', 'Đo đa tuyến'], ['area', 'Đo diện tích'], ['angle', 'Đo góc'],
    ['x_delta', 'Đo ngang (X)'], ['y_delta', 'Đo dọc (Y)'], ['dimension', 'Ghi kích thước']
  ];

  return (
    <div
      ref={barRef}
      className="h-11 bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between gap-2 select-none shrink-0 relative z-20 no-print"
      aria-label="Thanh công cụ thao tác nhanh"
    >
      {/* Left: Core Drawing Tools · Undo/Redo · Save · Thiết bị */}
      <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 shrink-0">
          {coreTools.map(tool => {
            const Icon = tool.icon;
            const supportsUnlocked3D = tool.id === 'select' || tool.id === 'pan' || tool.id === 'connect';
            const unlockedIn3D = is3DView && !is3DDragLocked && supportsUnlocked3D;
            const active = activeTool === tool.id && (!is3DView || unlockedIn3D);
            const disabled =
              (is3DView && !unlockedIn3D) ||
              (isReadOnlyMode &&
                tool.id !== 'select' &&
                tool.id !== 'pan');
            return (
              <button
                key={tool.id}
                type="button"
                disabled={disabled}
                onClick={() => onSetTool(tool.id)}
                aria-pressed={active}
                aria-label={`${tool.label} (${tool.shortcut})`}
                title={
                  is3DView && !unlockedIn3D
                    ? `${tool.label} — ${
                        supportsUnlocked3D
                          ? 'Mở khóa kéo 3D để sử dụng trực tiếp trong 3D'
                          : 'Công cụ này chỉ khả dụng trong chế độ 2D CAD'
                      }`
                    : `${tool.label} (${tool.shortcut})`
                }
                className={`h-7 px-2 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#155EEF] text-white font-semibold shadow-2xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 shrink-0 pl-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo || isReadOnlyMode}
            aria-label={`Hoàn tác (${undoShortcutLabel})`}
            title={`Hoàn tác (${undoShortcutLabel})`}
            className="h-7 w-7 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo || isReadOnlyMode}
            aria-label={`Làm lại (${redoShortcutLabel})`}
            title={`Làm lại (${redoShortcutLabel})`}
            className="h-7 w-7 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Lưu */}
        <button
          type="button"
          onClick={onSaveNow}
          disabled={isSaving}
          className={`${btnBase} ${
            hasUnsavedChanges
              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title={`Lưu dự án ngay (${saveShortcutLabel})`}
        >
          <Save className={`w-3.5 h-3.5 shrink-0 ${hasUnsavedChanges ? 'text-amber-600' : 'text-[#16A34A]'}`} />
          <span className="hidden lg:inline">Lưu</span>
        </button>

        {/* Thiết bị (focus library search / open drawer) */}
        {onAddDeviceFocus && !isReadOnlyMode && (
          <button
            type="button"
            disabled={is3DView && is3DDragLocked}
            onClick={onAddDeviceFocus}
            aria-label="Thêm thiết bị từ thư viện"
            className="h-7 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 bg-[#155EEF]/10 hover:bg-[#155EEF]/15 text-[#155EEF] dark:text-blue-300 border border-[#155EEF]/25 transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
            title={
              is3DView && is3DDragLocked
                ? 'Mở khóa kéo 3D để thêm thiết bị từ thư viện'
                : is3DView
                ? 'Tìm và thêm thiết bị vào không gian 3D (Ctrl+F)'
                : 'Tìm và thêm thiết bị từ thư viện bên trái (Ctrl+F)'
            }
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Thiết bị</span>
          </button>
        )}
      </div>

      {/* Right: Unified Thêm ▾ Popover + Basic / Engineer Switch */}
      <div className="flex items-center gap-1.5 shrink-0 relative">
        <div className="relative">
          <button type="button" data-testid="quickbar-measure-btn" aria-expanded={openMenu === 'measure'}
            title={`Đo lường (${measureShortcutLabel})`} onClick={() => setOpenMenu(prev => prev === 'measure' ? null : 'measure')}
            className={`${btnBase} border border-slate-300 dark:border-slate-700 ${activeTool === 'measure' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-200' : 'text-slate-700 dark:text-slate-200'}`}>
            <Ruler className="w-3.5 h-3.5"/> Đo lường <ChevronDown className="w-3 h-3"/>
          </button>
          {openMenu === 'measure' && <div className="absolute right-0 top-full mt-1.5 w-64 max-h-[78dvh] overflow-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-40">
            {measureItems.map(([mode, label]) => <button key={mode} type="button" disabled={is3DView} className={moreItemCls}
              onClick={() => { onSetMeasureMode?.(mode); onSetTool('measure'); setOpenMenu(null); }}>{label}</button>)}
            {onToggleMeasurements && <button type="button" disabled={isReadOnlyMode} className={moreItemCls} onClick={onToggleMeasurements}>
              {project.settings.showMeasurements === false ? 'Hiện tất cả kích thước' : 'Ẩn tất cả kích thước'}
            </button>}
            <button type="button" disabled={is3DView} className={moreItemCls} onClick={() => { onSetTool('measure'); setOpenMenu(null); }}>Quản lý đối tượng đo (trên thanh Đo)</button>
          </div>}
        </div>
        <div className="relative">
          <button
            type="button"
            data-testid="quickbar-more-btn"
            onClick={() => setOpenMenu(prev => (prev === 'more' ? null : 'more'))}
            aria-expanded={openMenu === 'more'}
            aria-label="Thêm công cụ và tiện ích"
            className={`${btnBase} border ${
              openMenu === 'more' || isMoreToolActive
                ? 'bg-blue-50 dark:bg-blue-950/60 text-[#155EEF] dark:text-blue-300 border-blue-200 dark:border-blue-800 font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Công cụ bổ sung: Chèn chữ, Tủ Rack, Bảng chú giải & Tự động hóa"
          >
            <span>Thêm</span>
            <ChevronDown className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
          </button>

          {openMenu === 'more' && (
            <div
              role="menu"
              aria-label="Công cụ bổ sung"
              className="absolute right-0 top-full mt-1.5 w-72 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-40 max-h-[78dvh] overflow-y-auto"
            >
              {/* 1. Công cụ vẽ & Ghi chú */}
              <div className={groupTitleCls}>Vẽ &amp; Ghi chú</div>
              <button
                type="button"
                disabled={is3DView || isReadOnlyMode}
                onClick={() => {
                  setOpenMenu(null);
                  onSetTool('text');
                }}
                aria-label={`Chữ (${textShortcutLabel})`}
                className={moreItemCls}
              >
                <span className="flex items-center gap-2">
                  <Type className="w-3.5 h-3.5 text-[#155EEF]" />
                  <span>Chèn chữ / Nhãn</span>
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {textShortcutLabel}
                </span>
              </button>
              {onAddRack && (
                <button
                  type="button"
                  disabled={isReadOnlyMode || (is3DView && is3DDragLocked)}
                  onClick={() => {
                    setOpenMenu(null);
                    onAddRack();
                  }}
                  className={moreItemCls}
                >
                  <span className="flex items-center gap-2">
                    <Box className="w-3.5 h-3.5 text-[#155EEF]" />
                    <span>Thêm tủ Rack 42U</span>
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {rackShortcutLabel}
                  </span>
                </button>
              )}
              {onGenerateLegend && (
                <button
                  type="button"
                  disabled={isReadOnlyMode || is3DView}
                  onClick={() => {
                    setOpenMenu(null);
                    onGenerateLegend();
                  }}
                  className={moreItemCls}
                >
                  <span className="flex items-center gap-2">
                    <Table2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tạo bảng chú giải (Legend)</span>
                  </span>
                </button>
              )}

              {/* 2. Kỹ thuật & Tự động hóa (Kỹ sư Mode) */}
              {!isBasicMode && (
                <>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <div className={groupTitleCls}>Kỹ thuật &amp; Tự động hóa</div>
                  {onToggleCoverageOverlay && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onToggleCoverageOverlay();
                      }}
                      className={moreItemCls}
                    >
                      <span className="flex items-center gap-2">
                        <Radio className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Bật/tắt Vùng phủ Wi-Fi &amp; FOV</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#155EEF] dark:text-blue-400">
                        {project.settings.showCoverageRadius ? 'Bật' : 'Tắt'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isReadOnlyMode || cableCount === 0}
                    onClick={() => {
                      setOpenMenu(null);
                      onAutoRouteAllCables();
                    }}
                    className={moreItemCls}
                  >
                    <span className="flex items-center gap-2">
                      <Route className="w-3.5 h-3.5 text-[#155EEF]" />
                      <span>Định tuyến cáp</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {autoRouteShortcutLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnlyMode || deviceCount === 0}
                    onClick={() => {
                      setOpenMenu(null);
                      onAutoAssignIps();
                    }}
                    className={moreItemCls}
                  >
                    <span className="flex items-center gap-2">
                      <Network className="w-3.5 h-3.5 text-sky-600" />
                      <span>Tự gán IP / VLAN</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {autoIpShortcutLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnlyMode}
                    onClick={() => {
                      setOpenMenu(null);
                      onAutoLayerDevices();
                    }}
                    className={moreItemCls}
                  >
                    <span className="flex items-center gap-2">
                      <Wand2 className="w-3.5 h-3.5 text-teal-600" />
                      <span>Tự phân lớp thiết bị</span>
                    </span>
                  </button>
                  {onOpenPowerTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPowerTab();
                      }}
                      className={moreItemCls}
                    >
                      <span className="flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-amber-600" />
                        <span>Tính tải PoE, Điện AC &amp; UPS</span>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenExcelTree();
                    }}
                    className={moreItemCls}
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Nhập / Xuất Cây Excel</span>
                    </span>
                  </button>
                </>
              )}

              {/* 3. Trình bày & Lịch sử */}
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <div className={groupTitleCls}>Trình bày &amp; Tiện ích</div>
              {onToggleReadOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleReadOnly();
                  }}
                  className={moreItemCls}
                >
                  <span className="flex items-center gap-2">
                    {isReadOnlyMode ? (
                      <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                    ) : (
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>{isReadOnlyMode ? 'Thoát chế độ Chỉ xem' : 'Chế độ Chỉ xem'}</span>
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowRecentInMore(v => !v)}
                className={moreItemCls}
              >
                <span className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  <span>Lịch sử thao tác ({recentActions.length})</span>
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform ${
                    showRecentInMore ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {showRecentInMore && (
                <div className="mx-2 mb-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 overflow-hidden">
                  <div className="px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">10 lệnh gần nhất</span>
                    {recentActions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onClearRecentActions()}
                        className="text-rose-600 hover:underline flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                  {recentActions.length === 0 ? (
                    <div className="px-2.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Chưa có thao tác gần đây.
                    </div>
                  ) : (
                    <div className="max-h-40 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      {recentActions.map(entry => (
                        <button
                          key={`${entry.id}_${entry.timestamp}`}
                          type="button"
                          onClick={() => {
                            setOpenMenu(null);
                            onReplayRecentAction(entry);
                          }}
                          className="w-full px-2.5 py-1.5 text-left hover:bg-blue-50/70 dark:hover:bg-blue-950/40 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="flex items-center gap-1.5 min-w-0 truncate text-slate-700 dark:text-slate-200">
                            <RotateCcw className="w-3 h-3 text-[#155EEF] shrink-0" />
                            <span className="truncate">{entry.label}</span>
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                            {formatRecentActionAge(entry.timestamp)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {onToggleExperienceMode && (
          <div
            role="group"
            aria-label="Chế độ giao diện làm việc"
            className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/70 p-0.5 gap-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="experience-mode-basic"
              aria-pressed={isBasicMode}
              onClick={() => onToggleExperienceMode('basic')}
              title="Chế độ Cơ bản: chỉ giữ công cụ vẽ, nối dây và thông số thiết yếu"
              className={`h-6 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                isBasicMode
                  ? 'bg-[#155EEF] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Cơ bản
            </button>
            <button
              type="button"
              data-testid="experience-mode-advanced"
              aria-pressed={!isBasicMode}
              onClick={() => onToggleExperienceMode('advanced')}
              title="Chế độ Kỹ sư: mở đầy đủ IP/VLAN, PoE/UPS, Tủ Rack & tự động hóa"
              className={`h-6 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                !isBasicMode
                  ? 'bg-[#155EEF] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Kỹ sư
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

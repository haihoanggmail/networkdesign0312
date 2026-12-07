import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Compass,
  Crosshair,
  Magnet,
  MoveHorizontal,
  MoveVertical,
  Pentagon,
  Route,
  Ruler,
  SlidersHorizontal,
  Trash2,
  X
} from 'lucide-react';
import type { CADDocument } from '../../cad/core/CADTypes';
import type { MeasurementAnnotation, MeasurementToolType, ProjectState } from '../../types/infrastructure';
import {
  deriveProjectMeasurementContext,
  measureAnnotation
} from '../../engineering/MeasurementEngine';
import type { MeasureSessionState } from './canvasTypes';
import { resolveMeasurementAnnotation } from '../../engineering/MeasurementAnchorResolver';
import { MeasurementFloatingPanel } from './MeasurementFloatingPanel';
import { MeasurementStatusBadge } from './MeasurementStatusBadge';

export interface MeasurementToolbarProps {
  project: ProjectState;
  cadDocument?: CADDocument | null;
  measureMode: MeasurementToolType;
  measureSession: MeasureSessionState | null;
  calibrationPickRequest: boolean;
  isReadOnlyMode: boolean;
  onChangeMeasureMode: (mode: MeasurementToolType) => void;
  onToggleSnap: () => void;
  onSaveAnnotation?: () => void;
  onUseForCalibration?: () => void;
  onCancelCalibrationPick?: () => void;
  onCommitDraft?: () => void;
  onClearDraft: () => void;
  onClearAllSaved?: () => void;
  onExitMeasure?: () => void;
  onToggleMeasurements?: () => void;
  onUpdateAnnotation?: (id: string, partial: Partial<MeasurementAnnotation>) => void;
  onDeleteAnnotation?: (id: string) => void;
  onEditAnnotation?: (id: string) => void;
}

const MODE_OPTIONS: Array<{
  id: MeasurementToolType;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'distance', label: 'Khoảng cách', hint: 'Kéo hoặc nhấp 2 điểm', icon: Ruler },
  { id: 'object_distance', label: 'Hai đối tượng', hint: 'Nhấp đối tượng A và B (tâm đến tâm)', icon: Crosshair },
  { id: 'polyline', label: 'Đa tuyến', hint: 'Nhấp nhiều điểm · Enter / Nhấp đúp kết thúc', icon: Route },
  { id: 'area', label: 'Diện tích', hint: 'Nhấp >= 3 đỉnh đa giác · Enter / Nhấp đúp khép kín', icon: Pentagon },
  { id: 'angle', label: 'Góc', hint: 'Nhấp 3 điểm: Cạnh A -> Đỉnh -> Cạnh B', icon: Compass },
  { id: 'x_delta', label: 'ΔX', hint: 'Đo khoảng cách chiếu ngang (X)', icon: MoveHorizontal },
  { id: 'y_delta', label: 'ΔY', hint: 'Đo khoảng cách chiếu đứng (Y)', icon: MoveVertical },
  { id: 'dimension', label: 'Ghi KT', hint: 'Đo & đặt đường kích thước kỹ thuật', icon: SlidersHorizontal }
];

export const MeasurementToolbar: React.FC<MeasurementToolbarProps> = ({
  project,
  cadDocument,
  measureMode,
  measureSession,
  calibrationPickRequest,
  isReadOnlyMode,
  onChangeMeasureMode,
  onToggleSnap,
  onSaveAnnotation,
  onUseForCalibration,
  onCancelCalibrationPick,
  onCommitDraft,
  onClearDraft,
  onClearAllSaved,
  onExitMeasure,
  onToggleMeasurements,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onEditAnnotation
}) => {
  const snapEnabled = project.settings.measureSnapEnabled ?? true;
  const [managerOpen, setManagerOpen] = useState(false);
  const savedCount = (project.measurements || []).length;

  const liveSummary = useMemo(() => {
    if (!measureSession || (measureSession.toolType === 'object_distance' && !measureSession.locked && !measureSession.objectPreviewValid)) return null;
    const pts = measureSession.locked
      ? measureSession.points
      : [...measureSession.points, measureSession.current];
    if (pts.length < 2) return null;
    const ctx = deriveProjectMeasurementContext(project, cadDocument);
    return measureAnnotation(
      {
        toolType: measureSession.toolType,
        points: pts,
        unit: project.settings.unit || 'm'
      },
      ctx
    );
  }, [measureSession, project, cadDocument]);

  const activeModeMeta = MODE_OPTIONS.find(m => m.id === measureMode) || MODE_OPTIONS[0];
  const canFinishMultiPoint =
    Boolean(measureSession && !measureSession.locked) &&
    ((measureSession?.toolType === 'polyline' && (measureSession?.points.length || 0) >= 2) ||
      (measureSession?.toolType === 'area' && (measureSession?.points.length || 0) >= 3));

  const canSaveLocked =
    !isReadOnlyMode &&
    Boolean(measureSession?.locked && onSaveAnnotation) &&
    ((measureSession?.toolType === 'area' && (measureSession?.points.length || 0) >= 3) ||
      (measureSession?.toolType === 'angle' && (measureSession?.points.length || 0) >= 3) ||
      (measureSession?.toolType !== 'area' &&
        measureSession?.toolType !== 'angle' &&
        (measureSession?.points.length || 0) >= 2));

  const canUseCalibration =
    !isReadOnlyMode &&
    Boolean(measureSession?.locked && onUseForCalibration && measureSession.toolType === 'distance' && measureSession.points.length === 2 && Math.hypot(measureSession.points[1].x - measureSession.points[0].x, measureSession.points[1].y - measureSession.points[0].y) > 0);

  return (
    <MeasurementFloatingPanel title="Đo lường" summary={liveSummary?.primaryLabel || activeModeMeta.label} onClose={onExitMeasure} testId="measurement-toolbar">
      {calibrationPickRequest && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-blue-600/25 border border-blue-400/50 text-[11px] text-blue-100">
          <span className="flex items-center gap-1.5 font-medium">
            <Crosshair className="w-3.5 h-3.5 text-blue-300 shrink-0" />
            <span>Chọn 2 điểm có kích thước đã biết trên bản vẽ để hiệu chuẩn tỉ lệ</span>
          </span>
          {onCancelCalibrationPick && (
            <button
              type="button"
              onClick={onCancelCalibrationPick}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold shrink-0"
            >
              Hủy chọn
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {/* Measurement Modes */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-800/80 p-0.5 rounded-lg border border-slate-700/70">
          {MODE_OPTIONS.map(mode => {
            const Icon = mode.icon;
            const active = measureMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                data-testid={`measure-mode-${mode.id}`}
                onClick={() => onChangeMeasureMode(mode.id)}
                title={mode.hint}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#155EEF] text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Independent Geometric Object Snap Toggle */}
        <button
          type="button"
          data-testid="measure-snap-toggle"
          onClick={onToggleSnap}
          title="Bật/tắt Bắt điểm hình học (CAD, góc phòng, tâm thiết bị) — độc lập với bám lưới"
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
            snapEnabled
              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/30'
              : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Magnet className="w-3.5 h-3.5 shrink-0" />
          <span>Bắt điểm: {snapEnabled ? 'Bật' : 'Tắt'}</span>
        </button>

        {/* Calibration Trust Status */}
        <MeasurementStatusBadge project={project} cadDocument={cadDocument} compact />
        <button type="button" onClick={onToggleMeasurements} disabled={isReadOnlyMode || !onToggleMeasurements} className="px-2 py-1 rounded bg-slate-700 text-[11px]">
          {project.settings.showMeasurements === false ? 'Hiện kích thước' : 'Ẩn kích thước'}
        </button>
        <button type="button" onClick={() => setManagerOpen(v => !v)} className="px-2 py-1 rounded bg-slate-700 text-[11px]">Quản lý ({savedCount})</button>
        <button type="button" onClick={onExitMeasure} className="px-2 py-1 rounded bg-slate-700 text-[11px]">Thoát đo</button>
      </div>

      {/* Bottom Action & Contextual Hint Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          {liveSummary ? (
            <span className="font-mono font-semibold text-blue-300 truncate">
              {measureMode === 'object_distance' && !measureSession?.locked ? 'Chọn đối tượng B · ' : ''}{liveSummary.primaryLabel}
              {liveSummary.secondaryLabel ? ` · ${liveSummary.secondaryLabel}` : ''}
            </span>
          ) : (
            <span className="text-slate-400 truncate">
              {measureMode === 'object_distance' ? 'Chọn đối tượng A, sau đó chọn đối tượng B (tâm đến tâm)' : activeModeMeta.hint} · Esc hủy
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canFinishMultiPoint && onCommitDraft && (
            <button
              type="button"
              onClick={onCommitDraft}
              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>Hoàn tất</span>
            </button>
          )}
          {canSaveLocked && (
            <button
              type="button"
              data-testid="measure-save-annotation"
              onClick={onSaveAnnotation}
              className="px-2 py-0.5 rounded bg-[#155EEF] hover:bg-blue-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
            >
              <BookmarkPlus className="w-3 h-3" />
              <span>Tạo đối tượng đo</span>
            </button>
          )}
          {canUseCalibration && (
            <button
              type="button"
              data-testid="measure-use-calibration"
              onClick={onUseForCalibration}
              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Crosshair className="w-3 h-3" />
              <span>Hiệu chuẩn từ đoạn này</span>
            </button>
          )}
          {measureSession && (
            <button
              type="button"
              onClick={onClearDraft}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Xóa nháp</span>
            </button>
          )}
          {!isReadOnlyMode && savedCount > 0 && onClearAllSaved && (
            <button
              type="button"
              onClick={onClearAllSaved}
              title="Xóa toàn bộ ghi chú kích thước trên tầng hiện tại"
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-rose-900/70 text-rose-300 font-medium flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Xóa đã lưu ({savedCount})</span>
            </button>
          )}
        </div>
      </div>
      {managerOpen && <div className="max-h-[40vh] overflow-y-auto rounded border border-slate-600 p-2 space-y-1 text-xs">
        {savedCount === 0 && <div>Chưa có đối tượng đo. Đo xong rồi chọn Tạo đối tượng đo.</div>}
        {(project.measurements || []).map((m, index) => {
          const resolved = resolveMeasurementAnnotation(project, m);
          const result = measureAnnotation({ ...m, points: resolved.points }, deriveProjectMeasurementContext(project, cadDocument));
          const floor = project.floors.find(f => f.id === m.floorId)?.name;
          return <div key={m.id} className="flex flex-wrap gap-2 items-center border-b border-slate-700 py-1">
            <span className="flex-1 min-w-[100px]">{m.labelPrefix || `Đo ${index + 1}`} · {floor || 'Toàn dự án'} · {resolved.missing ? 'Mất liên kết' : result.primaryLabel}</span>
            <button type="button" data-testid={`measurement-manager-edit-${m.id}`} disabled={isReadOnlyMode || !onEditAnnotation} onClick={() => onEditAnnotation?.(m.id)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-white font-semibold">Sửa</button>
            <button type="button" disabled={isReadOnlyMode} onClick={() => onUpdateAnnotation?.(m.id, { hidden: !m.hidden })} className="px-2 py-1 bg-slate-700 rounded">{m.hidden ? 'Hiện' : 'Ẩn'}</button>
            <button type="button" disabled={isReadOnlyMode} onClick={() => onUpdateAnnotation?.(m.id, { locked: !m.locked })} className="px-2 py-1 bg-slate-700 rounded">{m.locked ? 'Mở khóa' : 'Khóa'}</button>
            <button type="button" disabled={isReadOnlyMode || m.locked} onClick={() => { const name = window.prompt('Tên đối tượng đo', m.labelPrefix || ''); if (name !== null) onUpdateAnnotation?.(m.id, { labelPrefix: name.trim().slice(0,80) }); }} className="px-2 py-1 bg-slate-700 rounded">Đổi tên</button>
            <button type="button" disabled={isReadOnlyMode || m.locked} onClick={() => { if (window.confirm('Xóa đối tượng đo này?')) onDeleteAnnotation?.(m.id); }} className="px-2 py-1 bg-red-900 rounded">Xóa</button>
          </div>;
        })}
      </div>}
    </MeasurementFloatingPanel>
  );
};

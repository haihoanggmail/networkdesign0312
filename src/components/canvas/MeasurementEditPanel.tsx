import React, { useState } from 'react';
import type { MeasurementAnnotation, ProjectState } from '../../types/infrastructure';
import type { CADDocument } from '../../cad/core/CADTypes';
import { deriveProjectMeasurementContext, measureAnnotation } from '../../engineering/MeasurementEngine';
import { resolveMeasurementAnnotation } from '../../engineering/MeasurementAnchorResolver';
import { MeasurementFloatingPanel } from './MeasurementFloatingPanel';

interface Props {
  annotation: MeasurementAnnotation;
  project: ProjectState;
  cadDocument?: CADDocument | null;
  onUpdate: (id: string, partial: Partial<MeasurementAnnotation>) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}
export function MeasurementEditPanel({ annotation: m, project, cadDocument, onUpdate, onDelete, onClose }: Props) {
  const [name, setName] = useState(m.labelPrefix || '');
  const [unit, setUnit] = useState(m.unit);
  const resolved = resolveMeasurementAnnotation(project, m);
  const ctx = deriveProjectMeasurementContext(project, cadDocument);
  const result = measureAnnotation({ ...m, labelPrefix: undefined, points: resolved.points }, ctx);
  const linked = Boolean(m.anchors?.length);
  const [points, setPoints] = useState(() => m.points.map(p => ({ x: String(p.x), y: String(p.y) })));
  const [editPoints, setEditPoints] = useState(false);
  const [error, setError] = useState('');
  const update = (partial: Partial<MeasurementAnnotation>) => onUpdate(m.id, partial);
  const inputClass = 'bg-slate-800 border border-slate-600 rounded px-2 py-1 min-w-0 w-full text-xs';
  const save = () => {
    if (m.locked) return;
    const patch: Partial<MeasurementAnnotation> = { labelPrefix: name.trim().slice(0, 80), unit };
    if (editPoints && !linked) {
      if (points.some(p => !p.x.trim() || !p.y.trim() || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y)))) { setError('Tọa độ không hợp lệ.'); return; }
      const next = points.map(p => ({ x: Number(p.x), y: Number(p.y) }));
      if (next.some((p, i) => i > 0 && p.x === next[i-1].x && p.y === next[i-1].y)) { setError('Hai điểm liên tiếp không được trùng nhau.'); return; }
      patch.points = next;
    }
    update(patch); onClose();
  };
  return <MeasurementFloatingPanel title="Chỉnh sửa đối tượng đo" summary={result.primaryLabel} alignRight onClose={onClose} testId="measurement-edit-panel">
    <div className="w-[285px] max-w-full flex flex-col gap-2 text-xs">
      <div className="text-blue-300 font-semibold">{resolved.missing ? 'Mất liên kết' : result.primaryLabel}</div>
      <div className="text-slate-400">Số đo được tính từ hình học, không sửa trực tiếp kết quả.</div>
      <label className="flex flex-col gap-1">Tên<input aria-label="Tên đối tượng đo" className={inputClass} disabled={m.locked} value={name} onChange={e => setName(e.target.value)} maxLength={80} /></label>
      <label className="flex flex-col gap-1">Đơn vị<select className={inputClass} disabled={m.locked} value={unit} onChange={e => setUnit(e.target.value as MeasurementAnnotation['unit'])}><option value="m">Mét (m)</option><option value="cm">Centimét (cm)</option><option value="mm">Milimét (mm)</option></select></label>
      <label className="flex gap-2 items-center"><input type="checkbox" checked={!m.hidden} onChange={e => update({ hidden: !e.target.checked })} />Hiển thị trên sơ đồ</label>
      <label className="flex gap-2 items-center"><input type="checkbox" checked={Boolean(m.locked)} onChange={e => update({ locked: e.target.checked })} />Khóa vị trí và chỉnh sửa</label>
      {linked ? <div className="text-slate-400">Đo liên kết: di chuyển đối tượng gốc để thay đổi khoảng cách.</div> : <>
        <label className="flex gap-2 items-center"><input type="checkbox" disabled={m.locked} checked={editPoints} onChange={e => setEditPoints(e.target.checked)} />Chỉnh tọa độ điểm đo (nâng cao)</label>
        {editPoints && <div className="max-h-40 overflow-auto flex flex-col gap-1"><div className="text-slate-400">Tọa độ nội bộ bản vẽ (px), không phải pixel màn hình.</div>{points.map((p,i) => <div key={i} className="flex items-center gap-1"><span>{i+1}</span>{(['x','y'] as const).map(axis => <input key={axis} type="number" step="any" aria-label={`Điểm ${i+1} ${axis}`} disabled={m.locked} value={p[axis]} className={inputClass} onChange={e => setPoints(old => old.map((v,j) => j===i ? {...v,[axis]:e.target.value} : v))} />)}</div>)}</div>}
      </>}
      <button type="button" disabled={m.locked} onClick={() => update({ offsetPoint: undefined })} className="rounded bg-slate-700 p-1.5 disabled:opacity-40">Đặt lại vị trí đường kích thước</button>
      {error && <div role="alert" className="text-rose-300">{error}</div>}
      <div className="flex gap-2"><button type="button" disabled={m.locked} onClick={save} className="flex-1 bg-blue-600 rounded p-2 disabled:opacity-40">Lưu chỉnh sửa</button>{onDelete && <button type="button" disabled={m.locked} onClick={() => { if (window.confirm('Xóa đối tượng đo này?')) { onDelete(m.id); onClose(); } }} className="bg-red-900 rounded p-2 disabled:opacity-40">Xóa</button>}</div>
    </div>
  </MeasurementFloatingPanel>;
}

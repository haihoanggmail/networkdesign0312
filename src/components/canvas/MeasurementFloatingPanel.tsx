import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripHorizontal, X } from 'lucide-react';

interface Props {
  title: string;
  summary?: string;
  children: React.ReactNode;
  onClose?: () => void;
  testId?: string;
  alignRight?: boolean;
}

/** Absolute position relative to canvas, not document; no project/undo changes. */
export function MeasurementFloatingPanel({ title, summary, children, onClose, testId, alignRight }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const clamp = (x: number, y: number) => {
    const el = ref.current, parent = el?.parentElement;
    if (!el || !parent) return { x, y };
    return { x: Math.max(0, Math.min(x, parent.clientWidth - el.offsetWidth)), y: Math.max(0, Math.min(y, parent.clientHeight - el.offsetHeight)) };
  };
  useLayoutEffect(() => {
    const el = ref.current, parent = el?.parentElement;
    if (!el || !parent) return;
    const sync = () => {
      setPosition(old => {
        const next = clamp(old?.x ?? (alignRight ? parent.clientWidth - el.offsetWidth - 12 : (parent.clientWidth - el.offsetWidth) / 2), old?.y ?? 12);
        return old && old.x === next.x && old.y === next.y ? old : next;
      });
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(parent); observer.observe(el);
    return () => observer.disconnect();
  }, [alignRight, collapsed]);
  useEffect(() => () => { drag.current = null; }, []);
  return <div ref={ref} data-testid={testId} data-measure-panel="true"
    onPointerDown={e => e.stopPropagation()} onPointerMove={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onPointerCancel={e => e.stopPropagation()}
    onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()} onWheel={e => e.stopPropagation()} onContextMenu={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
    style={{ left: position?.x ?? 12, top: position?.y ?? 12, maxWidth: 'calc(100% - 12px)', maxHeight: 'calc(100% - 12px)' }}
    className={`absolute ${alignRight ? 'z-50' : 'z-30'} flex flex-col rounded-xl bg-slate-900/95 text-white shadow-xl border border-slate-700/90 backdrop-blur-sm no-print overflow-hidden w-max`}>
    <div className="flex items-center gap-1 px-2 py-1.5 bg-slate-800 shrink-0">
      <div data-testid="measurement-panel-drag" title="Giữ và kéo để di chuyển bảng" className="flex flex-1 min-w-0 items-center gap-2 cursor-move touch-none"
        onPointerDown={e => {
          if (e.button !== 0 || !ref.current) return;
          e.stopPropagation(); e.preventDefault();
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: ref.current.offsetLeft, top: ref.current.offsetTop };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          e.stopPropagation(); setPosition(clamp(d.left + e.clientX - d.x, d.top + e.clientY - d.y));
        }}
        onPointerUp={e => { if (drag.current?.id === e.pointerId) { drag.current = null; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); } }}
        onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
        <GripHorizontal className="w-4 h-4 shrink-0 text-slate-400" />
        <span className="text-xs font-semibold truncate">{title}</span>
        {collapsed && summary && <span className="text-[11px] text-blue-300 truncate max-w-[35vw]">{summary}</span>}
      </div>
      <button type="button" data-testid="measurement-panel-collapse" aria-expanded={!collapsed} aria-label={collapsed ? 'Mở rộng bảng' : 'Thu gọn bảng'} title={collapsed ? 'Mở rộng bảng' : 'Thu gọn bảng'} onClick={() => setCollapsed(v => !v)} className="p-1 rounded hover:bg-slate-700">{collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}</button>
      {onClose && <button type="button" aria-label="Đóng bảng" title="Đóng bảng" onClick={onClose} className="p-1 rounded hover:bg-slate-700"><X className="w-4 h-4" /></button>}
    </div>
    {!collapsed && <div className="overflow-auto min-h-0 flex flex-col gap-1.5 px-3 py-2 max-w-[820px]">{children}</div>}
  </div>;
}

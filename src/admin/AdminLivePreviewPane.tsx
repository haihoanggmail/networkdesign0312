import React, { Component, Suspense, useMemo, useState } from 'react';
import { AlertCircle, Box, CheckCircle2, Columns2, Layers, Loader2 } from 'lucide-react';
import type { ProjectState } from '../types/infrastructure';
import { generateTemplateSnapshotSvg } from '../services/templateLibrary';
import { validateProjectRelationalIntegrity } from '../server/admin/templateValidation';

const LazyNetwork3DScene = React.lazy(() =>
  import('../components/canvas/Network3DScene').then(m => ({ default: m.Network3DScene }))
);

export type AdminPreviewViewMode = 'compare' | 'live2d' | 'live3d';

export interface AdminLivePreviewPaneProps {
  project: ProjectState | null;
  storedPreviewSrc: string | null;
  storedPreviewFilename?: string | null;
  storedPreviewRawContent?: string | null;
  defaultMode?: AdminPreviewViewMode;
  compact?: boolean;
}

class Preview3DErrorBoundary extends Component<
  { children: React.ReactNode; onFallback2D: () => void },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode; onFallback2D: () => void }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(err: unknown) {
    return {
      hasError: true,
      errorMessage: err instanceof Error ? err.message : 'Không khởi tạo được khung nhìn 3D WebGL.'
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-[340px] flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 gap-2">
          <AlertCircle className="w-5 h-5 text-amber-500" />
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            Trình duyệt hoặc môi trường hiện tại không hỗ trợ WebGL 3D.
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.props.onFallback2D}
            className="mt-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer"
          >
            Chuyển về xem 2D thực tế
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AdminLivePreviewPane: React.FC<AdminLivePreviewPaneProps> = ({
  project,
  storedPreviewSrc,
  storedPreviewFilename,
  storedPreviewRawContent,
  defaultMode = 'compare',
  compact = false
}) => {
  const [viewMode, setViewMode] = useState<AdminPreviewViewMode>(defaultMode);

  const liveSvgResult = useMemo(() => {
    if (!project) return { src: null as string | null, raw: null as string | null, error: 'Chưa có dữ liệu project.json hợp lệ.' };
    try {
      const svg = generateTemplateSnapshotSvg(project);
      return {
        raw: svg,
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        error: null as string | null
      };
    } catch (err) {
      return {
        raw: null,
        src: null,
        error: err instanceof Error ? err.message : 'Không dựng được bản vẽ 2D thực tế.'
      };
    }
  }, [project]);

  const integrity = useMemo(() => {
    if (!project) return null;
    return validateProjectRelationalIntegrity(project);
  }, [project]);

  const parityStatus = useMemo(() => {
    if (!storedPreviewSrc) return { label: 'Chưa có file preview lưu trữ', tone: 'warn' as const };
    if (!liveSvgResult.raw) return { label: 'Không có dữ liệu 2D để đối chiếu', tone: 'warn' as const };
    if (storedPreviewRawContent && !storedPreviewRawContent.startsWith('data:image/')) {
      const normalizedStored = storedPreviewRawContent.trim();
      const normalizedLive = liveSvgResult.raw.trim();
      if (normalizedStored === normalizedLive) {
        return { label: 'Ảnh preview lưu trữ khớp 100% với bản vẽ 2D thực tế', tone: 'ok' as const };
      }
      return {
        label: 'Preview lưu trữ (SVG) khác với kết quả dựng 2D hiện tại — nên đối chiếu hoặc tạo lại SVG',
        tone: 'warn' as const
      };
    }
    return {
      label: `Đang dùng ảnh raster (${storedPreviewFilename || 'preview'}) — đối chiếu với 2D thực tế bên cạnh`,
      tone: 'neutral' as const
    };
  }, [storedPreviewSrc, storedPreviewRawContent, storedPreviewFilename, liveSvgResult.raw]);

  const boxHeight = compact ? 'h-[240px]' : 'h-[340px]';

  return (
    <div className="space-y-2.5" data-testid="admin-live-preview-pane">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Chế độ xem trước thực tế"
          className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 gap-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'compare'}
            data-testid="admin-preview-mode-compare"
            onClick={() => setViewMode('compare')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              viewMode === 'compare'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5 shrink-0" />
            <span>So sánh Lưu &amp; 2D</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'live2d'}
            data-testid="admin-preview-mode-2d"
            onClick={() => setViewMode('live2d')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              viewMode === 'live2d'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>2D Thực tế</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'live3d'}
            data-testid="admin-preview-mode-3d"
            onClick={() => setViewMode('live3d')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              viewMode === 'live3d'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5 shrink-0 text-[#155EEF]" />
            <span>3D Thực tế</span>
          </button>
        </div>

        {project && (
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {project.nodes.length} node · {project.cables.length} cáp · {project.racks.length} rack · {project.floors.length} tầng
          </div>
        )}
      </div>

      {/* Preview Stage */}
      {viewMode === 'compare' && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white overflow-hidden flex flex-col">
              <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>Preview lưu trữ</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {storedPreviewFilename || 'chưa có'}
                </span>
              </div>
              <div className={`${compact ? 'h-[190px]' : 'h-[260px]'} flex items-center justify-center bg-white p-2`}>
                {storedPreviewSrc ? (
                  <img
                    src={storedPreviewSrc}
                    alt="Preview lưu trữ"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">Chưa có ảnh preview</span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white overflow-hidden flex flex-col">
              <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>2D Thực tế (từ project.json)</span>
                <span className="font-mono text-[10px] text-[#155EEF]">Live Render</span>
              </div>
              <div className={`${compact ? 'h-[190px]' : 'h-[260px]'} flex items-center justify-center bg-white p-2`}>
                {liveSvgResult.src ? (
                  <img
                    src={liveSvgResult.src}
                    alt="Bản vẽ 2D thực tế"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-rose-500 text-center px-3">
                    {liveSvgResult.error}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            className={`px-3 py-2 rounded-lg border text-[11px] flex items-center gap-2 ${
              parityStatus.tone === 'ok'
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                : parityStatus.tone === 'warn'
                ? 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300'
            }`}
          >
            {parityStatus.tone === 'ok' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{parityStatus.label}</span>
          </div>
        </div>
      )}

      {viewMode === 'live2d' && (
        <div
          className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white overflow-hidden flex items-center justify-center ${boxHeight}`}
        >
          {liveSvgResult.src ? (
            <img
              src={liveSvgResult.src}
              alt="Xem trước 2D thực tế"
              className="w-full h-full object-contain p-3 bg-white"
            />
          ) : (
            <div className="p-6 text-xs text-rose-500 text-center">{liveSvgResult.error}</div>
          )}
        </div>
      )}

      {viewMode === 'live3d' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950 relative">
          {project ? (
            <Preview3DErrorBoundary onFallback2D={() => setViewMode('live2d')}>
              <Suspense
                fallback={
                  <div className={`${boxHeight} flex items-center justify-center gap-2 text-xs text-slate-300`}>
                    <Loader2 className="w-4 h-4 animate-spin text-[#155EEF]" />
                    <span>Đang dựng mô hình 3D thực tế...</span>
                  </div>
                }
              >
                <div className={`w-full ${compact ? 'h-[280px]' : 'h-[380px]'} relative`}>
                  <LazyNetwork3DScene
                    project={project}
                    selection={{ type: 'none' }}
                    isReadOnlyMode={true}
                    onSelect={() => {}}
                    onOpenDeepInspect={() => {}}
                    onExit3D={() => setViewMode('compare')}
                  />
                </div>
              </Suspense>
            </Preview3DErrorBoundary>
          ) : (
            <div className={`${boxHeight} flex items-center justify-center text-xs text-slate-400`}>
              Cần dữ liệu project.json hợp lệ để hiển thị mô hình 3D.
            </div>
          )}
        </div>
      )}

      {/* Relational & Geometric Integrity Summary */}
      {integrity && (
        <div className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600 dark:text-slate-400">
          {integrity.ok ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Kiểm tra liên kết &amp; tọa độ 2D/3D đạt chuẩn</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{integrity.errors[0]}</span>
            </span>
          )}
          {integrity.warnings.length > 0 && (
            <span className="text-amber-700 dark:text-amber-400">
              · {integrity.warnings.length} lưu ý: {integrity.warnings[0]}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

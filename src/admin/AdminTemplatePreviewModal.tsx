import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Edit3,
  ExternalLink,
  Eye,
  History,
  Loader2,
  Paintbrush,
  RotateCcw,
  X
} from 'lucide-react';
import type {
  AdminMutationSuccessPayload,
  AdminTemplateDetail,
  AdminTemplateRevisionDetailPayload,
  AdminTemplateRevisionSummary
} from '../server/admin/adminTypes';
import {
  fetchAdminTemplateHistory,
  fetchAdminTemplateRevisionDetail,
  restoreAdminTemplateVersion
} from '../services/adminApi';
import { invalidateTemplateCatalogCache } from '../services/templateLibrary';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { AdminLivePreviewPane } from './AdminLivePreviewPane';

export type AdminPreviewModalTab = 'overview' | 'templateJson' | 'projectJson' | 'history';

interface AdminTemplatePreviewModalProps {
  detail: AdminTemplateDetail | null;
  initialTab?: AdminPreviewModalTab;
  onClose: () => void;
  onEdit: (detail: AdminTemplateDetail) => void;
  onEditCanvas: (detail: AdminTemplateDetail) => void;
  onRestored?: (result: AdminMutationSuccessPayload) => Promise<void> | void;
}

function formatRevisionTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export const AdminTemplatePreviewModal: React.FC<AdminTemplatePreviewModalProps> = ({
  detail,
  initialTab = 'overview',
  onClose,
  onEdit,
  onEditCanvas,
  onRestored
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, Boolean(detail), onClose);
  const [tab, setTab] = useState<AdminPreviewModalTab>(initialTab);

  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historySource, setHistorySource] = useState<'local' | 'github'>('local');
  const [revisions, setRevisions] = useState<AdminTemplateRevisionSummary[]>([]);
  const [selectedRevisionId, setSelectedRevisionId] = useState<string | null>(null);
  const [revisionDetailLoading, setRevisionDetailLoading] = useState(false);
  const [revisionDetail, setRevisionDetail] = useState<AdminTemplateRevisionDetailPayload | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);

  const detailSlug = detail?.entry.slug || '';

  useEffect(() => {
    if (!detail) return;
    setTab(initialTab);
    setRevisions([]);
    setSelectedRevisionId(null);
    setRevisionDetail(null);
    setHistoryError(null);
    setConfirmRestoreId(null);
    setRestoreNotice(null);
  }, [detailSlug, initialTab, detail]);

  const loadHistory = useCallback(async (slug: string) => {
    if (!slug) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const payload = await fetchAdminTemplateHistory(slug);
      setHistorySource(payload.source);
      setRevisions(payload.revisions);
      if (payload.revisions.length > 0) {
        const firstId = payload.revisions[0].revisionId;
        setSelectedRevisionId(firstId);
      } else {
        setSelectedRevisionId(null);
        setRevisionDetail(null);
      }
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Không tải được lịch sử phiên bản.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!detail || tab !== 'history') return;
    void loadHistory(detail.entry.slug);
  }, [detail, tab, loadHistory]);

  useEffect(() => {
    if (!detail || tab !== 'history' || !selectedRevisionId) {
      setRevisionDetail(null);
      return;
    }
    let cancelled = false;
    setRevisionDetailLoading(true);
    setHistoryError(null);
    fetchAdminTemplateRevisionDetail(detail.entry.slug, selectedRevisionId)
      .then(res => {
        if (!cancelled) setRevisionDetail(res);
      })
      .catch(err => {
        if (!cancelled) {
          setRevisionDetail(null);
          setHistoryError(err instanceof Error ? err.message : 'Không tải được chi tiết phiên bản.');
        }
      })
      .finally(() => {
        if (!cancelled) setRevisionDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detail, tab, selectedRevisionId]);

  const previewImageSrc = useMemo(() => {
    if (!detail?.previewContent) return detail?.entry.previewUrl || null;
    if (detail.previewIsBase64) return detail.previewContent;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(detail.previewContent)}`;
  }, [detail]);

  const revisionPreviewSrc = useMemo(() => {
    const d = revisionDetail?.detail;
    if (!d?.previewContent) return null;
    if (d.previewIsBase64) return d.previewContent;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(d.previewContent)}`;
  }, [revisionDetail]);

  if (!detail) return null;

  const { entry, manifest } = detail;

  const handleConfirmRestore = async (revisionId: string) => {
    setRestoringId(revisionId);
    setHistoryError(null);
    setRestoreNotice(null);
    try {
      const res = await restoreAdminTemplateVersion({
        slug: entry.slug,
        revisionId
      });
      invalidateTemplateCatalogCache();
      setConfirmRestoreId(null);
      setRestoreNotice(res.message);
      await loadHistory(entry.slug);
      await onRestored?.(res);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Khôi phục phiên bản thất bại.');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Xem chi tiết mẫu ${entry.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full h-dvh sm:h-auto sm:max-w-6xl sm:max-h-[92dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none sm:rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-800 dark:text-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {entry.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              <span className="font-mono">public/templates/{entry.slug}</span>
              <span aria-hidden="true">·</span>
              <span>ID: {entry.id}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">v{entry.version}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {detail.projectJson && (
              <button
                type="button"
                onClick={() => onEditCanvas(detail)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Paintbrush className="w-3.5 h-3.5 text-[#155EEF]" />
                <span>Sửa Canvas 2D/3D</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onEdit(detail)}
              className="h-9 px-3.5 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Chỉnh sửa mẫu</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem chi tiết"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-nav tabs */}
        <div className="px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'overview'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Đối chiếu Preview 2D / 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            data-testid="admin-preview-tab-history"
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'history'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Lịch sử phiên bản</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('templateJson')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'templateJson'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>template.json</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('projectJson')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'projectJson'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>project.json</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8">
                <AdminLivePreviewPane
                  project={detail.projectJson}
                  storedPreviewSrc={previewImageSrc}
                  storedPreviewFilename={detail.previewFilename}
                  storedPreviewRawContent={!detail.previewIsBase64 ? detail.previewContent : null}
                  defaultMode="compare"
                />
              </div>

              <div className="lg:col-span-4 space-y-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Mô tả mẫu
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {manifest.description || 'Chưa có mô tả.'}
                  </p>
                </div>

                <div className="border-t border-b border-slate-200 dark:border-slate-800 py-3 grid grid-cols-2 gap-3 tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-500">Nút sơ đồ (Nodes)</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white font-mono">
                      {entry.stats?.nodes ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Thiết bị (Assets)</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white font-mono">
                      {entry.stats?.assets ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Tuyến cáp (Cables)</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white font-mono">
                      {entry.stats?.cables ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Tủ Rack / Tầng</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white font-mono">
                      {entry.stats?.racks ?? 0} / {entry.stats?.floors ?? 0}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-slate-500">Chế độ thiết kế: </span>
                    <span className="font-mono font-medium">{manifest.mode}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tác giả: </span>
                    <span className="font-medium">{manifest.author || 'HACHIHI'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Badge: </span>
                    <span className="font-medium">{manifest.badge || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tags: </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {(manifest.tags || []).length > 0 ? (manifest.tags || []).join(' · ') : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-4">
              {restoreNotice && (
                <div
                  role="status"
                  className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{restoreNotice}</span>
                </div>
              )}

              {historyError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{historyError}</span>
                </div>
              )}

              {historyLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#155EEF]" />
                  <span>Đang tải lịch sử thay đổi của mẫu...</span>
                </div>
              ) : revisions.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Chưa có lịch sử phiên bản được lưu
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Hệ thống tự động ghi lại ảnh chụp phiên bản mỗi khi bạn chỉnh sửa, lưu mới hoặc khôi phục mẫu này.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Revision List */}
                  <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-200 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
                    <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between">
                      <span>Các phiên bản đã lưu ({revisions.length})</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {historySource === 'github' ? 'GitHub Commits' : 'Local Snapshots'}
                      </span>
                    </div>

                    {revisions.map((rev, idx) => {
                      const isSelected = rev.revisionId === selectedRevisionId;
                      return (
                        <button
                          key={rev.revisionId}
                          type="button"
                          onClick={() => {
                            setSelectedRevisionId(rev.revisionId);
                            setConfirmRestoreId(null);
                          }}
                          data-testid={`admin-history-item-${rev.revisionId}`}
                          className={`w-full text-left px-4 py-3 transition-colors cursor-pointer block ${
                            isSelected
                              ? 'bg-blue-50/70 dark:bg-blue-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                              {rev.version ? `v${rev.version}` : rev.revisionId.slice(0, 10)}
                              {idx === 0 ? ' · Mới nhất' : ''}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                              {formatRevisionTimestamp(rev.timestamp)}
                            </span>
                          </div>
                          <div className="text-xs text-slate-700 dark:text-slate-300 mt-1 line-clamp-2">
                            {rev.message}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>{rev.author}</span>
                            {rev.stats && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">
                                  {rev.stats.nodes} node · {rev.stats.cables} cáp
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Revision Inspector & Restore */}
                  <div className="lg:col-span-7 space-y-4">
                    {revisionDetailLoading ? (
                      <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500 border border-slate-200 dark:border-slate-800 rounded-xl">
                        <Loader2 className="w-4 h-4 animate-spin text-[#155EEF]" />
                        <span>Đang tải nội dung phiên bản...</span>
                      </div>
                    ) : revisionDetail ? (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 bg-white dark:bg-slate-900">
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {revisionDetail.detail.manifest.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-x-2">
                              <span>{revisionDetail.revision.revisionId.slice(0, 16)}</span>
                              <span aria-hidden="true">·</span>
                              <span>v{revisionDetail.detail.manifest.version}</span>
                              <span aria-hidden="true">·</span>
                              <span>{revisionDetail.revision.author}</span>
                              {revisionDetail.revision.commitUrl && (
                                <a
                                  href={revisionDetail.revision.commitUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#155EEF] hover:underline"
                                >
                                  <span>GitHub</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0">
                            {confirmRestoreId === revisionDetail.revision.revisionId ? (
                              <div className="inline-flex items-center gap-1.5">
                                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                  Xác nhận khôi phục?
                                </span>
                                <button
                                  type="button"
                                  data-testid="admin-confirm-restore-btn"
                                  disabled={restoringId !== null}
                                  onClick={() =>
                                    void handleConfirmRestore(revisionDetail.revision.revisionId)
                                  }
                                  className="h-8 px-3 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  {restoringId === revisionDetail.revision.revisionId && (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  )}
                                  <span>Khôi phục ngay</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={restoringId !== null}
                                  onClick={() => setConfirmRestoreId(null)}
                                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                data-testid="admin-restore-version-btn"
                                onClick={() =>
                                  setConfirmRestoreId(revisionDetail.revision.revisionId)
                                }
                                className="h-9 px-3.5 rounded-lg border border-[#155EEF] text-[#155EEF] hover:bg-blue-50 dark:hover:bg-blue-950/30 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                <span>Khôi phục phiên bản này</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <AdminLivePreviewPane
                          project={revisionDetail.detail.projectJson}
                          storedPreviewSrc={revisionPreviewSrc}
                          storedPreviewFilename={revisionDetail.detail.previewFilename}
                          storedPreviewRawContent={
                            !revisionDetail.detail.previewIsBase64
                              ? revisionDetail.detail.previewContent
                              : null
                          }
                          defaultMode="compare"
                          compact={true}
                        />
                      </div>
                    ) : (
                      <div className="py-16 text-center text-xs text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl">
                        Chọn một phiên bản ở danh sách bên trái để xem trước và khôi phục.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'templateJson' && (
            <pre className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] leading-relaxed overflow-x-auto text-slate-800 dark:text-slate-200">
              {JSON.stringify(manifest, null, 2)}
            </pre>
          )}

          {tab === 'projectJson' && (
            <pre className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-[60vh] text-slate-800 dark:text-slate-200">
              {detail.projectRawText || '// Không có dữ liệu project.json'}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};


import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  Network,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { ProjectState } from '../../types/infrastructure';
import {
  buildProjectFromQuickTemplate,
  createSampleQuickTemplateRows,
  downloadQuickTemplateSampleCsv,
  downloadQuickTemplateSampleXlsx,
  parseQuickTemplateSpreadsheetFile,
  QUICK_TEMPLATE_DEVICE_TYPES,
  type QuickDeviceTypeId,
  type QuickLayoutStyle,
  type QuickTemplateBuildResult,
  type QuickTemplateFormRow
} from '../../utils/quickTemplateBuilder';
import {
  generateTemplateSnapshotSvg,
  saveCustomTemplateToLibrary,
  type TemplateCatalogEntry
} from '../../services/templateLibrary';

export interface QuickTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode?: boolean;
  onApplyProject: (
    project: ProjectState,
    summary: QuickTemplateBuildResult['stats'],
    warnings: string[]
  ) => void;
  onSavedToLibrary?: (entry: TemplateCatalogEntry) => void;
}

const DEFAULT_ZONE_SUGGESTIONS = [
  'Tủ mạng',
  'Tầng 1',
  'Tầng 2',
  'Tầng 3',
  'Kho',
  'Phòng họp',
  'Sảnh lễ tân'
];

function createEmptyRow(index: number): QuickTemplateFormRow {
  return {
    id: `qrow_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 5)}`,
    name: '',
    deviceType: 'switch',
    parentName: '',
    connectTo: '',
    count: 1,
    zone: 'Tầng 1'
  };
}

const CountCellInput: React.FC<{
  value: number;
  ariaLabel: string;
  onCommit: (next: number) => void;
}> = ({ value, ariaLabel, onCommit }) => {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  return (
    <input
      type="number"
      min={1}
      max={64}
      aria-label={ariaLabel}
      value={draft}
      onChange={e => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '') return;
        const parsed = parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed >= 1) {
          onCommit(Math.min(64, parsed));
        }
      }}
      onBlur={() => {
        const parsed = parseInt(draft, 10);
        const normalized = Number.isFinite(parsed) && parsed >= 1 ? Math.min(64, parsed) : 1;
        setDraft(String(normalized));
        if (normalized !== value) {
          onCommit(normalized);
        }
      }}
      className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-[#155EEF]"
    />
  );
};

export const QuickTemplateModal: React.FC<QuickTemplateModalProps> = ({
  isOpen,
  onClose,
  isDarkMode = false,
  onApplyProject,
  onSavedToLibrary
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useFocusTrap(dialogRef, isOpen, onClose);

  const [templateName, setTemplateName] = useState<string>('Sơ đồ mạng văn phòng & kho');
  const [layoutStyle, setLayoutStyle] = useState<QuickLayoutStyle>('zone_cluster');
  const [rows, setRows] = useState<QuickTemplateFormRow[]>(() => createSampleQuickTemplateRows());
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [isImportingFile, setIsImportingFile] = useState<boolean>(false);
  const [isDownloadingSample, setIsDownloadingSample] = useState<boolean>(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setBanner(null);
  }, [isOpen]);

  const declaredNames = useMemo(
    () =>
      Array.from(
        new Set(
          rows
            .map(r => r.name.trim())
            .filter(Boolean)
        )
      ),
    [rows]
  );

  const zoneSuggestions = useMemo(
    () =>
      Array.from(
        new Set([
          ...DEFAULT_ZONE_SUGGESTIONS,
          ...rows.map(r => r.zone.trim()).filter(Boolean)
        ])
      ),
    [rows]
  );

  const liveBuild = useMemo<{
    result: QuickTemplateBuildResult | null;
    previewSvgUrl: string | null;
    error: string | null;
  }>(() => {
    const validRows = rows.filter(r => r.name.trim().length > 0);
    if (validRows.length === 0) {
      return {
        result: null,
        previewSvgUrl: null,
        error: 'Nhập ít nhất 1 dòng có Tên thiết bị để xem trước và tạo sơ đồ.'
      };
    }
    try {
      const result = buildProjectFromQuickTemplate(rows, {
        templateName,
        layoutStyle,
        isDarkMode
      });
      let previewSvgUrl: string | null = null;
      try {
        const svg = generateTemplateSnapshotSvg(result.project);
        previewSvgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      } catch {
        previewSvgUrl = null;
      }
      return { result, previewSvgUrl, error: null };
    } catch (err) {
      return {
        result: null,
        previewSvgUrl: null,
        error: err instanceof Error ? err.message : 'Không thể dựng sơ đồ từ dữ liệu hiện tại.'
      };
    }
  }, [rows, templateName, layoutStyle, isDarkMode]);

  const combinedWarnings = useMemo(() => {
    const all = [...importWarnings, ...(liveBuild.result?.warnings || [])];
    return Array.from(new Set(all)).slice(0, 6);
  }, [importWarnings, liveBuild.result?.warnings]);

  const handleUpdateRow = <K extends keyof QuickTemplateFormRow>(
    id: string,
    field: K,
    value: QuickTemplateFormRow[K]
  ) => {
    setRows(prev => prev.map(r => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleAddRow = () => {
    setRows(prev => [...prev, createEmptyRow(prev.length + 1)]);
  };

  const handleDuplicateRow = (row: QuickTemplateFormRow) => {
    const copy: QuickTemplateFormRow = {
      ...row,
      id: `qrow_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: row.name ? `${row.name} (Bản sao)` : ''
    };
    setRows(prev => {
      const idx = prev.findIndex(r => r.id === row.id);
      if (idx === -1) return [...prev, copy];
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleDeleteRow = (id: string) => {
    setRows(prev => prev.filter(r => r.id !== id));
  };

  const handleLoadSample = () => {
    setTemplateName('Sơ đồ mạng văn phòng & kho');
    setRows(createSampleQuickTemplateRows());
    setImportWarnings([]);
    setBanner({ type: 'success', text: 'Đã nạp dữ liệu ví dụ mẫu vào bảng.' });
  };

  const handleClearTable = () => {
    setRows([createEmptyRow(1)]);
    setImportWarnings([]);
    setBanner(null);
  };

  const handleDownloadSampleXlsx = async () => {
    if (isDownloadingSample) return;
    setIsDownloadingSample(true);
    try {
      const validRows = rows.filter(r => r.name.trim().length > 0);
      await downloadQuickTemplateSampleXlsx(
        validRows.length > 0 ? validRows : createSampleQuickTemplateRows()
      );
      setBanner({
        type: 'success',
        text: 'Đã tải file Excel mẫu (.xlsx) về máy.'
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xuất file Excel mẫu.'
      });
    } finally {
      setIsDownloadingSample(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    try {
      const validRows = rows.filter(r => r.name.trim().length > 0);
      downloadQuickTemplateSampleCsv(
        validRows.length > 0 ? validRows : createSampleQuickTemplateRows()
      );
      setBanner({
        type: 'success',
        text: 'Đã tải file CSV mẫu (.csv) về máy.'
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xuất file CSV mẫu.'
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsImportingFile(true);
    setBanner(null);
    try {
      const parsed = await parseQuickTemplateSpreadsheetFile(file);
      setRows(parsed.rows);
      if (parsed.suggestedName) {
        setTemplateName(parsed.suggestedName);
      }
      setImportWarnings(parsed.warnings);
      setBanner({
        type: parsed.warnings.length > 0 ? 'warning' : 'success',
        text: `Đã nạp ${parsed.rows.length} dòng từ "${file.name}". Kiểm tra lại bảng rồi bấm "Tạo & Nạp lên sơ đồ".`
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể đọc tệp Excel/CSV đã chọn.'
      });
    } finally {
      setIsImportingFile(false);
    }
  };

  const handleSaveToLibrary = () => {
    if (!liveBuild.result) {
      setBanner({
        type: 'error',
        text: liveBuild.error || 'Chưa có dữ liệu thiết bị hợp lệ để lưu mẫu.'
      });
      return;
    }
    try {
      const entry = saveCustomTemplateToLibrary(liveBuild.result.project, {
        name: templateName.trim() || liveBuild.result.project.name,
        category: 'Mẫu tùy chỉnh',
        badge: 'Tạo nhanh',
        mode: liveBuild.result.project.activeMode
      });
      setBanner({
        type: 'success',
        text: `Đã lưu "${entry.name}" vào Thư viện mẫu. Bạn có thể mở lại bất cứ lúc nào.`
      });
      onSavedToLibrary?.(entry);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể lưu vào Thư viện mẫu.'
      });
    }
  };

  const handleApplyToCanvas = () => {
    if (!liveBuild.result) {
      setBanner({
        type: 'error',
        text: liveBuild.error || 'Vui lòng nhập ít nhất 1 thiết bị hợp lệ.'
      });
      return;
    }
    onApplyProject(liveBuild.result.project, liveBuild.result.stats, combinedWarnings);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tạo mẫu sơ đồ mạng nhanh từ Form hoặc Excel"
    >
      <div className="w-full h-dvh sm:h-auto sm:max-w-7xl sm:max-h-[92dvh] bg-white dark:bg-slate-900 rounded-none sm:rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden text-slate-800 dark:text-slate-200 text-xs pb-safe">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FolderPlus className="w-5 h-5 text-[#155EEF] shrink-0" />
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                Tạo nhanh mẫu sơ đồ từ Form / Excel
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Điền bảng thiết bị hoặc nhập file .xlsx / .csv — tự động nhân bản số lượng, nối dây cha–con và gom khung khu vực 2D &amp; 3D.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="quick-tpl-download-xlsx"
              disabled={isDownloadingSample}
              onClick={() => void handleDownloadSampleXlsx()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Tải mẫu .xlsx</span>
            </button>

            <button
              type="button"
              data-testid="quick-tpl-download-csv"
              onClick={handleDownloadSampleCsv}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Tải mẫu .csv</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              data-testid="quick-tpl-file-input"
              accept=".xlsx,.csv,.tsv,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              data-testid="quick-tpl-import-btn"
              disabled={isImportingFile}
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70 dark:hover:bg-blue-900/50 text-[#155EEF] dark:text-blue-300 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>{isImportingFile ? 'Đang đọc...' : 'Nhập Excel / CSV'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ tạo mẫu nhanh"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {banner && (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`px-4 sm:px-6 py-2 border-b text-xs font-medium flex items-center justify-between gap-2 shrink-0 ${
              banner.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : banner.type === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Đóng thông báo"
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Template Name & Controls Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-end justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
            <div className="flex-1 min-w-[220px] max-w-md">
              <label
                htmlFor="quick-tpl-name-input"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Tên mẫu sơ đồ
              </label>
              <input
                id="quick-tpl-name-input"
                data-testid="quick-tpl-name-input"
                type="text"
                value={templateName}
                onChange={e => setTemplateName(e.target.value)}
                placeholder="VD: Sơ đồ mạng văn phòng 2 tầng..."
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white outline-none focus:border-[#155EEF] focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kiểu bố cục tự động
              </span>
              <div
                role="group"
                aria-label="Chọn kiểu bố cục tự động"
                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 gap-0.5"
              >
                <button
                  type="button"
                  onClick={() => setLayoutStyle('zone_cluster')}
                  aria-pressed={layoutStyle === 'zone_cluster'}
                  className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    layoutStyle === 'zone_cluster'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>Cụm khu vực</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutStyle('top_down')}
                  aria-pressed={layoutStyle === 'top_down'}
                  className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    layoutStyle === 'top_down'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Network className="w-3.5 h-3.5 shrink-0" />
                  <span>Cây trên xuống</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Nạp ví dụ</span>
            </button>

            <button
              type="button"
              onClick={handleClearTable}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Làm mới bảng
            </button>

            <button
              type="button"
              data-testid="quick-tpl-add-row-btn"
              onClick={handleAddRow}
              className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Thêm dòng</span>
            </button>
          </div>
        </div>

        {/* Main Split Body: Table Form + Live Topology Preview */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: Editable Spreadsheet Table */}
          <div className="lg:col-span-8 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-hidden">
            <datalist id="quick-tpl-device-names">
              {declaredNames.map(name => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <datalist id="quick-tpl-zone-names">
              {zoneSuggestions.map(zone => (
                <option key={zone} value={zone} />
              ))}
            </datalist>

            <div className="flex-1 overflow-auto">
              {rows.length === 0 ? (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Chưa có dòng thiết bị nào
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    Thêm thiết bị mới hoặc nhập file Excel / CSV theo mẫu chuẩn để tự động dựng sơ đồ mạng.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="px-3.5 py-2 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm thiết bị đầu tiên</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer"
                    >
                      Nạp ví dụ mẫu
                    </button>
                  </div>
                </div>
              ) : (
                <table className="w-full border-collapse text-left min-w-[820px]">
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="py-2.5 pl-4 pr-2 w-10 text-right tabular-nums">#</th>
                      <th className="py-2.5 px-2 min-w-[160px]">Tên thiết bị</th>
                      <th className="py-2.5 px-2 w-[132px]">Loại thiết bị</th>
                      <th className="py-2.5 px-2 min-w-[140px]">Thiết bị cha</th>
                      <th className="py-2.5 px-2 min-w-[140px]">Thiết bị con / Nối tới</th>
                      <th className="py-2.5 px-2 w-[78px] text-right">Số lượng</th>
                      <th className="py-2.5 px-2 min-w-[120px]">Khu vực / Tầng</th>
                      <th className="py-2.5 pl-2 pr-4 w-[76px] text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rows.map((row, idx) => {
                      const otherNames = declaredNames.filter(
                        n => n.toLowerCase() !== row.name.trim().toLowerCase()
                      );
                      const hasUnlistedParent =
                        row.parentName.trim().length > 0 &&
                        !otherNames.some(
                          n => n.toLowerCase() === row.parentName.trim().toLowerCase()
                        );

                      return (
                        <tr
                          key={row.id}
                          data-testid={`quick-tpl-row-${idx}`}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-1.5 pl-4 pr-2 text-right text-[11px] font-mono text-slate-400 tabular-nums">
                            {idx + 1}
                          </td>

                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              aria-label={`Tên thiết bị dòng ${idx + 1}`}
                              value={row.name}
                              onChange={e => handleUpdateRow(row.id, 'name', e.target.value)}
                              placeholder="VD: Switch Tầng 1"
                              className="w-full h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#155EEF]"
                            />
                          </td>

                          <td className="py-1.5 px-2">
                            <select
                              aria-label={`Loại thiết bị dòng ${idx + 1}`}
                              value={row.deviceType}
                              onChange={e =>
                                handleUpdateRow(
                                  row.id,
                                  'deviceType',
                                  e.target.value as QuickDeviceTypeId
                                )
                              }
                              className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#155EEF]"
                            >
                              {QUICK_TEMPLATE_DEVICE_TYPES.map(spec => (
                                <option key={spec.id} value={spec.id}>
                                  {spec.label}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-1.5 px-2">
                            <select
                              aria-label={`Thiết bị cha dòng ${idx + 1}`}
                              value={row.parentName}
                              onChange={e => handleUpdateRow(row.id, 'parentName', e.target.value)}
                              className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#155EEF]"
                            >
                              <option value="">— Thiết bị gốc —</option>
                              {hasUnlistedParent && (
                                <option value={row.parentName}>
                                  {row.parentName} (chưa khai báo)
                                </option>
                              )}
                              {otherNames.map(n => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              list="quick-tpl-device-names"
                              aria-label={`Thiết bị con hoặc nối tới dòng ${idx + 1}`}
                              value={row.connectTo}
                              onChange={e => handleUpdateRow(row.id, 'connectTo', e.target.value)}
                              placeholder="Chọn hoặc nhập tên..."
                              className="w-full h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#155EEF]"
                            />
                          </td>

                          <td className="py-1.5 px-2">
                            <CountCellInput
                              value={row.count}
                              ariaLabel={`Số lượng dòng ${idx + 1}`}
                              onCommit={next => handleUpdateRow(row.id, 'count', next)}
                            />
                          </td>

                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              list="quick-tpl-zone-names"
                              aria-label={`Khu vực hoặc tầng dòng ${idx + 1}`}
                              value={row.zone}
                              onChange={e => handleUpdateRow(row.id, 'zone', e.target.value)}
                              placeholder="VD: Tầng 1, Kho"
                              className="w-full h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#155EEF]"
                            />
                          </td>

                          <td className="py-1.5 pl-2 pr-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleDuplicateRow(row)}
                                title="Nhân bản dòng này"
                                aria-label={`Nhân bản dòng ${idx + 1}`}
                                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(row.id)}
                                title="Xóa dòng này"
                                aria-label={`Xóa dòng ${idx + 1}`}
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right: Live Auto-Layout Preview & Structural Summary */}
          <div className="lg:col-span-4 flex flex-col min-h-[220px] lg:min-h-0 bg-slate-50/60 dark:bg-slate-950/40 p-4 gap-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Xem trước cấu trúc sinh tự động
              </h3>
              {liveBuild.result && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {liveBuild.result.stats.nodeCount} thiết bị · {liveBuild.result.stats.cableCount} cáp · {liveBuild.result.stats.zoneCount} vùng
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white overflow-hidden aspect-[16/10] flex items-center justify-center shrink-0">
              {liveBuild.previewSvgUrl ? (
                <img
                  src={liveBuild.previewSvgUrl}
                  alt={`Xem trước sơ đồ ${templateName}`}
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <div className="p-4 text-center text-[11px] text-slate-400">
                  {liveBuild.error || 'Chưa có dữ liệu xem trước'}
                </div>
              )}
            </div>

            {liveBuild.result && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2 text-[11px]">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Chi tiết tự động xử lý
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 tabular-nums text-slate-600 dark:text-slate-300">
                  <div>
                    Dòng bảng nhập: <strong className="text-slate-900 dark:text-white">{liveBuild.result.stats.inputRows}</strong>
                  </div>
                  <div>
                    Thiết bị sinh ra: <strong className="text-slate-900 dark:text-white">{liveBuild.result.stats.nodeCount}</strong>
                  </div>
                  <div>
                    Dây nối tự động: <strong className="text-slate-900 dark:text-white">{liveBuild.result.stats.cableCount}</strong>
                  </div>
                  <div>
                    Khung khu vực: <strong className="text-slate-900 dark:text-white">{liveBuild.result.stats.zoneCount}</strong>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                  Đầu ra tương thích hoàn toàn 2D Canvas, kéo thả chỉnh sửa, nối dây và chế độ Xem 3D (đầy đủ lớp &amp; cao độ Z).
                </p>
              </div>
            )}

            {combinedWarnings.length > 0 && (
              <div
                role="status"
                className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-1 text-[11px] text-amber-800 dark:text-amber-300"
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Lưu ý dữ liệu</span>
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {combinedWarnings.map(w => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {liveBuild.result ? (
              <span>
                Sẵn sàng tạo <strong className="text-slate-800 dark:text-slate-200">{liveBuild.result.stats.nodeCount}</strong> thiết bị và{' '}
                <strong className="text-slate-800 dark:text-slate-200">{liveBuild.result.stats.cableCount}</strong> tuyến cáp
              </span>
            ) : (
              <span className="text-rose-600 dark:text-rose-400">{liveBuild.error}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Đóng
            </button>

            <button
              type="button"
              data-testid="quick-tpl-save-library-btn"
              disabled={!liveBuild.result}
              onClick={handleSaveToLibrary}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-[#155EEF] shrink-0" />
              <span>Lưu vào Thư viện mẫu</span>
            </button>

            <button
              type="button"
              data-testid="quick-tpl-apply-canvas-btn"
              disabled={!liveBuild.result}
              onClick={handleApplyToCanvas}
              className="px-4 py-2 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <span>Tạo &amp; Nạp lên sơ đồ</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

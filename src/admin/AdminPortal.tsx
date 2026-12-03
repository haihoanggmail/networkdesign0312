import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FilePlus2,
  FolderSync,
  GitBranch,
  History,
  LayoutGrid,
  LayoutList,
  Loader2,
  LogOut,
  Moon,
  Paintbrush,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  X
} from 'lucide-react';
import type {
  AdminAuthStatusPayload,
  AdminListTemplatesPayload,
  AdminTemplateDetail,
  AdminTemplateManifestInput,
  AdminTemplateUpsertPayload
} from '../server/admin/adminTypes';
import type { BuiltTemplateCatalogEntry } from '../../scripts/build-template-catalog';
import type { DesignMode, ProjectState } from '../types/infrastructure';
import {
  adminLogout,
  deleteAdminTemplate,
  fetchAdminAuthStatus,
  fetchAdminTemplateDetail,
  fetchAdminTemplates,
  rebuildAdminCatalog,
  saveAdminTemplate
} from '../services/adminApi';
import {
  generateTemplateSnapshotSvg,
  invalidateTemplateCatalogCache
} from '../services/templateLibrary';
import {
  AdminSectionError,
  isAdminLocationActive,
  toAdminSectionError
} from '../utils/adminRouting';
import { DESIGN_MODES } from '../utils/designModes';
import { HachihiLogo } from '../components/HachihiLogo';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminTemplateFormInitialState, AdminTemplateFormModal } from './AdminTemplateFormModal';
import { AdminPreviewModalTab, AdminTemplatePreviewModal } from './AdminTemplatePreviewModal';

export interface AdminCanvasDraftSession {
  slug: string;
  previousSlug?: string;
  manifest: AdminTemplateManifestInput;
  project: ProjectState;
  preview: AdminTemplateUpsertPayload['preview'];
}

export interface AdminPortalProps {
  currentCanvasProject: ProjectState;
  pendingCanvasDraft?: AdminCanvasDraftSession | null;
  onClearPendingCanvasDraft?: () => void;
  onEditTemplateInCanvas: (draft: AdminCanvasDraftSession) => void;
  onBackToApp: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

type AdminSectionTab = 'templates' | 'sync';
type AdminViewMode = 'table' | 'cards';
type AdminSortBy = 'default' | 'updated_desc' | 'name_asc' | 'nodes_desc';

interface QuickEditDraft {
  slug: string;
  detail: AdminTemplateDetail;
  name: string;
  category: string;
  mode: DesignMode;
  version: string;
  badge: string;
  description: string;
  commitMessage: string;
}

const STORAGE_MODE_LABELS: Record<string, string> = {
  local_and_github: 'Đồng bộ Local + GitHub Repo',
  github: 'Lưu trực tiếp GitHub Repo',
  local: 'Lưu trên thư mục public/templates',
  readonly_unconfigured: 'Chế độ chỉ đọc (thiếu GITHUB_TOKEN)'
};

const ADMIN_THEME_STORAGE_KEY = 'hachihi_admin_theme';

export const AdminPortal: React.FC<AdminPortalProps> = ({
  currentCanvasProject,
  pendingCanvasDraft = null,
  onClearPendingCanvasDraft,
  onEditTemplateInCanvas,
  onBackToApp,
  isDarkMode,
  onToggleDarkMode
}) => {
  const [localDarkMode, setLocalDarkMode] = useState<boolean>(() => {
    if (typeof isDarkMode === 'boolean') return isDarkMode;
    if (typeof window === 'undefined') return false;
    try {
      const saved = window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore storage access issues
    }
    return document.documentElement.classList.contains('dark');
  });

  const effectiveDarkMode = typeof isDarkMode === 'boolean' ? isDarkMode : localDarkMode;

  useEffect(() => {
    if (typeof isDarkMode === 'boolean') {
      setLocalDarkMode(isDarkMode);
    }
  }, [isDarkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', effectiveDarkMode);
    document.documentElement.style.colorScheme = effectiveDarkMode ? 'dark' : 'light';
  }, [effectiveDarkMode]);

  const handleToggleDarkMode = useCallback(() => {
    const next = !effectiveDarkMode;
    try {
      window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    if (onToggleDarkMode) {
      onToggleDarkMode();
    } else {
      setLocalDarkMode(next);
    }
  }, [effectiveDarkMode, onToggleDarkMode]);

  const [authStatus, setAuthStatus] = useState<AdminAuthStatusPayload | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBoundaryError, setAuthBoundaryError] = useState<Error | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listPayload, setListPayload] = useState<AdminListTemplatesPayload | null>(null);

  const [activeSection, setActiveSection] = useState<AdminSectionTab>('templates');
  const [viewMode, setViewMode] = useState<AdminViewMode>('table');
  const [sortBy, setSortBy] = useState<AdminSortBy>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);

  const [quickEdit, setQuickEdit] = useState<QuickEditDraft | null>(null);
  const [quickSaving, setQuickSaving] = useState(false);

  const [previewDetail, setPreviewDetail] = useState<AdminTemplateDetail | null>(null);
  const [previewInitialTab, setPreviewInitialTab] = useState<AdminPreviewModalTab>('overview');
  const [formInitialState, setFormInitialState] = useState<AdminTemplateFormInitialState | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [formServerError, setFormServerError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    console.log('[AdminPortal] loadTemplates:start');
    setListLoading(true);
    try {
      const data = await fetchAdminTemplates();
      console.log('[AdminPortal] loadTemplates:success', {
        totalTemplates: data.catalog.totalTemplates,
        storageMode: data.storageMode,
        categories: data.catalog.categories
      });
      setListPayload(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không tải được danh sách mẫu template.';
      console.log('[AdminPortal] loadTemplates:error', {
        message,
        failureHint: message.includes('401')
          ? 'SESSION_VALIDATION_FAILED (401 from /api/admin/templates)'
          : message.includes('503')
          ? 'MISSING_ENV_VARS (503)'
          : 'API_OR_ROUTING_ERROR'
      });
      setBanner({
        type: 'error',
        text: message
      });
    } finally {
      setListLoading(false);
    }
  }, []);

  const refreshAuthAndData = useCallback(
    async (options?: { afterLoginUsername?: string }) => {
      const locationSnapshot =
        typeof window !== 'undefined'
          ? {
              pathname: window.location.pathname,
              hash: window.location.hash,
              search: window.location.search,
              origin: window.location.origin,
              isInIframe: (() => {
                try {
                  return window.self !== window.top;
                } catch {
                  return true;
                }
              })()
            }
          : null;

      console.log('[AdminPortal] refreshAuthAndData:start', {
        afterLoginUsername: options?.afterLoginUsername ?? null,
        location: locationSnapshot
      });

      setAuthLoading(true);
      setAuthBoundaryError(null);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const offlineErr = new AdminSectionError(
          'offline',
          'Đang ở chế độ ngoại tuyến (Offline) — bỏ qua đăng nhập Admin để tiếp tục sử dụng ứng dụng.'
        );
        console.warn('[AdminPortal] Offline detected during auth check; delegating to AdminSectionErrorBoundary.');
        setAuthBoundaryError(offlineErr);
        setAuthLoading(false);
        return;
      }

      try {
        const status = await fetchAdminAuthStatus();
        console.log('[AdminPortal] refreshAuthAndData:status_received', {
          configured: status.configured,
          authenticated: status.authenticated,
          user: status.user,
          storageMode: status.storageMode,
          missingVars: status.missingVars,
          githubConfigured: status.githubConfigured,
          writableLocalFs: status.writableLocalFs
        });

        if (!status.configured || status.missingVars.length > 0) {
          console.log('[AdminPortal][AuthDiagnosis] MISSING_ENV_VARS', {
            missingVars: status.missingVars,
            detail:
              'Server reports configured=false. Configure ADMIN_USERNAME, ADMIN_PASSWORD and ADMIN_SESSION_SECRET.'
          });
        } else if (options?.afterLoginUsername && !status.authenticated) {
          console.log('[AdminPortal][AuthDiagnosis] SESSION_VALIDATION_FAILED', {
            expectedUser: options.afterLoginUsername,
            authenticated: status.authenticated,
            location: locationSnapshot
          });
          setAuthBoundaryError(
            new AdminSectionError(
              'auth_failed',
              'Xác thực phiên đăng nhập Admin thất bại (cookie phiên bị trình duyệt chặn hoặc không hợp lệ).'
            )
          );
          return;
        }

        if (locationSnapshot && !isAdminLocationActive(locationSnapshot)) {
          console.log('[AdminPortal][AuthDiagnosis] CLIENT_ROUTING_CONFLICT', {
            pathname: locationSnapshot.pathname,
            hash: locationSnapshot.hash
          });
        }

        setAuthStatus(status);
        if (status.authenticated) {
          await loadTemplates();
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không kiểm tra được kết nối máy chủ Admin.';
        setAuthBoundaryError(toAdminSectionError('auth_failed', err, message));
      } finally {
        setAuthLoading(false);
      }
    },
    [loadTemplates]
  );

  useEffect(() => {
    void refreshAuthAndData();
  }, [refreshAuthAndData]);

  // Resume form modal automatically when returning from live 2D/3D Canvas edit
  useEffect(() => {
    if (!pendingCanvasDraft || !authStatus?.authenticated) return;
    const draftDetail: AdminTemplateDetail = {
      entry: {
        id: pendingCanvasDraft.manifest.id,
        slug: pendingCanvasDraft.slug,
        name: pendingCanvasDraft.manifest.name,
        category: pendingCanvasDraft.manifest.category,
        mode: pendingCanvasDraft.manifest.mode,
        badge: pendingCanvasDraft.manifest.badge || pendingCanvasDraft.manifest.category,
        version: pendingCanvasDraft.manifest.version || '1.0.0',
        updatedAt: new Date().toISOString().slice(0, 10),
        author: pendingCanvasDraft.manifest.author || 'HACHIHI',
        description: pendingCanvasDraft.manifest.description || '',
        highlights: pendingCanvasDraft.manifest.highlights || [],
        tags: pendingCanvasDraft.manifest.tags || [],
        projectUrl: `/templates/${pendingCanvasDraft.slug}/project.json`,
        previewUrl: `/templates/${pendingCanvasDraft.slug}/preview.svg`,
        hasProjectData: true
      },
      manifest: pendingCanvasDraft.manifest,
      projectJson: pendingCanvasDraft.project,
      projectRawText: JSON.stringify(pendingCanvasDraft.project, null, 2),
      previewFilename: pendingCanvasDraft.preview?.filename || 'preview.svg',
      previewContent: pendingCanvasDraft.preview?.content || null,
      previewIsBase64: Boolean(pendingCanvasDraft.preview?.isBase64),
      source: 'local'
    };

    setFormServerError(null);
    setFormInitialState({
      mode: pendingCanvasDraft.previousSlug ? 'edit' : 'create',
      detail: pendingCanvasDraft.previousSlug ? draftDetail : undefined,
      overrideProject: pendingCanvasDraft.project
    });
    setIsFormOpen(true);
    onClearPendingCanvasDraft?.();
  }, [pendingCanvasDraft, authStatus?.authenticated, onClearPendingCanvasDraft]);

  const templates = useMemo(() => listPayload?.catalog.templates || [], [listPayload]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    templates.forEach(t => {
      const cat = t.category || 'Khác';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return counts;
  }, [templates]);

  const categories = useMemo(() => {
    const set = new Set<string>(listPayload?.catalog.categories || []);
    templates.forEach(t => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [listPayload, templates]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = templates.filter(t => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (modeFilter !== 'all' && t.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.tags.some(tag => tag.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'updated_desc') {
      return [...list].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    }
    if (sortBy === 'name_asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }
    if (sortBy === 'nodes_desc') {
      return [...list].sort((a, b) => (b.stats?.nodes || 0) - (a.stats?.nodes || 0));
    }
    return list;
  }, [templates, searchQuery, categoryFilter, modeFilter, sortBy]);

  const handleOpenCreate = () => {
    setActiveSection('templates');
    setFormServerError(null);
    setFormInitialState({ mode: 'create' });
    setIsFormOpen(true);
  };

  const handleOpenCreateFromCanvas = () => {
    setActiveSection('templates');
    setFormServerError(null);
    setFormInitialState({ mode: 'create', overrideProject: currentCanvasProject });
    setIsFormOpen(true);
  };

  const handleOpenQuickEdit = async (entry: BuiltTemplateCatalogEntry) => {
    if (quickEdit?.slug === entry.slug) {
      setQuickEdit(null);
      return;
    }
    setBusyAction(`quick:${entry.slug}`);
    setBanner(null);
    try {
      const detail = await fetchAdminTemplateDetail(entry.slug);
      setQuickEdit({
        slug: detail.entry.slug,
        detail,
        name: detail.manifest.name,
        category: detail.manifest.category || 'Mạng LAN',
        mode: detail.manifest.mode || 'topology',
        version: detail.manifest.version || '1.0.0',
        badge: detail.manifest.badge || detail.manifest.category || 'Custom',
        description: detail.manifest.description || '',
        commitMessage: `Cập nhật nhanh thông tin mẫu "${detail.manifest.name}"`
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : `Không đọc được mẫu "${entry.slug}".`
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveQuickEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickEdit) return;
    if (!quickEdit.name.trim()) {
      setBanner({ type: 'error', text: 'Tên mẫu không được để trống.' });
      return;
    }

    setQuickSaving(true);
    setBanner(null);
    try {
      const { detail } = quickEdit;
      let parsedProjectJson: unknown = detail.projectJson;
      if (!parsedProjectJson && detail.projectRawText?.trim()) {
        try {
          parsedProjectJson = JSON.parse(detail.projectRawText);
        } catch {
          parsedProjectJson = null;
        }
      }
      if (!parsedProjectJson) {
        throw new Error('Mẫu chưa có dữ liệu project.json hợp lệ. Hãy mở "Chi tiết" để bổ sung.');
      }

      let preview: AdminTemplateUpsertPayload['preview'] =
        detail.previewFilename && detail.previewContent
          ? {
              filename: detail.previewFilename,
              content: detail.previewContent,
              isBase64: detail.previewIsBase64
            }
          : null;

      if (!preview && detail.projectJson) {
        try {
          preview = {
            filename: 'preview.svg',
            content: generateTemplateSnapshotSvg(detail.projectJson),
            isBase64: false
          };
        } catch {
          preview = null;
        }
      }

      const payload: AdminTemplateUpsertPayload = {
        slug: detail.entry.slug,
        previousSlug: detail.entry.slug,
        commitMessage: quickEdit.commitMessage.trim() || undefined,
        manifest: {
          ...detail.manifest,
          name: quickEdit.name.trim(),
          category: quickEdit.category.trim() || 'Mạng LAN',
          mode: quickEdit.mode,
          version: quickEdit.version.trim() || '1.0.0',
          badge: quickEdit.badge.trim() || quickEdit.category.trim() || 'Custom',
          updatedAt: new Date().toISOString().slice(0, 10),
          description: quickEdit.description.trim()
        },
        projectJson: parsedProjectJson,
        preview
      };

      const res = await saveAdminTemplate(payload);
      invalidateTemplateCatalogCache();
      setQuickEdit(null);
      setBanner({
        type: 'success',
        text: res.message || `Đã cập nhật nhanh mẫu "${payload.manifest.name}" và đồng bộ catalog.json.`
      });
      await loadTemplates();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cập nhật nhanh mẫu thất bại.'
      });
    } finally {
      setQuickSaving(false);
    }
  };

  const handleOpenDetailAction = async (
    entry: BuiltTemplateCatalogEntry,
    action: 'preview' | 'history' | 'edit' | 'duplicate' | 'canvas'
  ) => {
    setBusyAction(`${action}:${entry.slug}`);
    setBanner(null);
    try {
      const detail = await fetchAdminTemplateDetail(entry.slug);
      if (action === 'preview' || action === 'history') {
        setPreviewInitialTab(action === 'history' ? 'history' : 'overview');
        setPreviewDetail(detail);
      } else if (action === 'edit' || action === 'duplicate') {
        setFormServerError(null);
        setFormInitialState({ mode: action, detail });
        setIsFormOpen(true);
      } else if (action === 'canvas') {
        if (!detail.projectJson) {
          setBanner({
            type: 'error',
            text: `Mẫu "${entry.name}" chưa có project.json hợp lệ để sửa trên Canvas.`
          });
          return;
        }
        onEditTemplateInCanvas({
          slug: detail.entry.slug,
          previousSlug: detail.entry.slug,
          manifest: detail.manifest,
          project: detail.projectJson,
          preview:
            detail.previewFilename && detail.previewContent
              ? {
                  filename: detail.previewFilename,
                  content: detail.previewContent,
                  isBase64: detail.previewIsBase64
                }
              : null
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : `Không đọc được mẫu "${entry.slug}".`
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveTemplate = async (payload: AdminTemplateUpsertPayload) => {
    setFormSaving(true);
    setFormServerError(null);
    try {
      const res = await saveAdminTemplate(payload);
      invalidateTemplateCatalogCache();
      setIsFormOpen(false);
      setFormInitialState(null);
      setBanner({
        type: 'success',
        text: res.message || `Đã lưu mẫu "${payload.manifest.name}" và cập nhật catalog.json.`
      });
      await loadTemplates();
    } catch (err) {
      setFormServerError(err instanceof Error ? err.message : 'Lưu mẫu template thất bại.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleConfirmDelete = async (slug: string) => {
    setBusyAction(`delete:${slug}`);
    setBanner(null);
    try {
      const res = await deleteAdminTemplate(slug);
      invalidateTemplateCatalogCache();
      setConfirmDeleteSlug(null);
      if (quickEdit?.slug === slug) setQuickEdit(null);
      setBanner({
        type: 'success',
        text: res.message || `Đã xóa mẫu "${slug}" và đồng bộ catalog.json.`
      });
      await loadTemplates();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : `Không xóa được mẫu "${slug}".`
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRebuildCatalog = async () => {
    setBusyAction('rebuild');
    setBanner(null);
    try {
      const res = await rebuildAdminCatalog();
      invalidateTemplateCatalogCache();
      setBanner({ type: 'success', text: res.message || 'Đã đồng bộ lại catalog.json.' });
      await loadTemplates();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Đồng bộ catalog.json thất bại.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLogout = async () => {
    setBusyAction('logout');
    try {
      await adminLogout();
      setAuthStatus(prev => (prev ? { ...prev, authenticated: false, user: null } : null));
      setListPayload(null);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Đăng xuất thất bại.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (authBoundaryError) {
    throw authBoundaryError;
  }

  if (authLoading) {
    return (
      <div
        className={`min-h-dvh w-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-600 dark:text-slate-300 text-xs gap-2 ${
          effectiveDarkMode ? 'dark' : ''
        }`}
      >
        <Loader2 className="w-4 h-4 animate-spin text-[#155EEF]" />
        <span>Đang kiểm tra phiên đăng nhập Admin...</span>
      </div>
    );
  }

  if (!authStatus?.authenticated) {
    return (
      <div className={effectiveDarkMode ? 'dark' : ''}>
        <AdminLoginPage
          authStatus={authStatus}
          isDarkMode={effectiveDarkMode}
          onToggleDarkMode={handleToggleDarkMode}
          onLoginSuccess={loggedInUsername => {
            void refreshAuthAndData({ afterLoginUsername: loggedInUsername });
          }}
          onAuthFailure={err => {
            setAuthBoundaryError(
              toAdminSectionError('auth_failed', err, 'Xác thực quản trị Admin thất bại.')
            );
          }}
          onBackToApp={onBackToApp}
        />
      </div>
    );
  }

  const isReadOnlyStorage = authStatus.storageMode === 'readonly_unconfigured';

  return (
    <div
      className={`min-h-dvh w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col ${
        effectiveDarkMode ? 'dark' : ''
      }`}
    >
      {/* Tier 1: Top Utility Header */}
      <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <HachihiLogo size={22} />
            <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              HACHIHI Admin
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveSection('sync')}
            title="Xem chi tiết trạng thái lưu trữ & đồng bộ GitHub"
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              isReadOnlyStorage
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#155EEF] dark:text-blue-400" />
            <span>{STORAGE_MODE_LABELS[authStatus.storageMode] || authStatus.storageMode}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleDarkMode}
            data-testid="admin-theme-toggle"
            aria-label={effectiveDarkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            title={
              effectiveDarkMode
                ? 'Đang dùng chế độ Tối — bấm để chuyển Sáng'
                : 'Đang dùng chế độ Sáng — bấm để chuyển Tối'
            }
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            {effectiveDarkMode ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Sáng</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Tối</span>
              </>
            )}
          </button>

          <span className="hidden sm:inline-block text-xs text-slate-500 dark:text-slate-400 px-2 whitespace-nowrap">
            Tài khoản:{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-100">
              {authStatus.user?.username}
            </strong>
          </span>

          <button
            type="button"
            data-testid="admin-back-to-app-btn"
            onClick={onBackToApp}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Trình thiết kế</span>
          </button>

          <button
            type="button"
            data-testid="admin-logout-btn"
            onClick={() => void handleLogout()}
            disabled={busyAction === 'logout'}
            className="h-9 px-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      {/* Tier 2: Clear Workspace Navigation & Primary Update Menu */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-4 sm:px-6 py-2.5 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Primary Section Tabs */}
          <nav
            aria-label="Menu quản trị"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80"
          >
            <button
              type="button"
              onClick={() => setActiveSection('templates')}
              data-testid="admin-nav-templates"
              className={`h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                activeSection === 'templates'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5 text-[#155EEF] dark:text-blue-400" />
              <span>Thư viện mẫu</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                ({templates.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('sync')}
              data-testid="admin-nav-sync"
              className={`h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                activeSection === 'sync'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Đồng bộ & Cấu hình</span>
              {isReadOnlyStorage && (
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
              )}
            </button>
          </nav>

          {/* Primary Create / Update Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRebuildCatalog}
              disabled={busyAction !== null}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors"
              title="Quét lại public/templates và cập nhật public/templates/catalog.json"
            >
              {busyAction === 'rebuild' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#155EEF]" />
              ) : (
                <FolderSync className="w-3.5 h-3.5 text-[#155EEF] dark:text-blue-400" />
              )}
              <span>Đồng bộ catalog.json</span>
            </button>

            <button
              type="button"
              onClick={handleOpenCreateFromCanvas}
              className="h-9 px-3 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              title="Lưu sơ đồ hiện tại trên Canvas thành mẫu mới"
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              <span>Lưu từ Canvas đang mở</span>
            </button>

            <button
              type="button"
              data-testid="admin-create-template-btn"
              onClick={handleOpenCreate}
              className="h-9 px-3.5 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Thêm mẫu mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-4">
        {banner && (
          <div
            role="alert"
            className={`px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
              banner.type === 'success'
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[11px] font-semibold underline cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        {activeSection === 'sync' ? (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <GitBranch className="w-4 h-4 text-[#155EEF] dark:text-blue-400" />
                <span>Trạng thái lưu trữ & Đồng bộ</span>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Chế độ hiện tại</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {STORAGE_MODE_LABELS[authStatus.storageMode] || authStatus.storageMode}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Ghi file nội bộ (Local FS)</span>
                  <span className="font-mono">
                    {authStatus.writableLocalFs ? 'Khả dụng' : 'Chỉ đọc (Serverless)'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">GitHub API Sync</span>
                  <span className="font-mono">
                    {authStatus.githubConfigured
                      ? `${authStatus.githubRepo || 'Đã bật'} (${authStatus.githubBranch || 'main'})`
                      : 'Chưa bật'}
                  </span>
                </div>
              </div>

              {isReadOnlyStorage && (
                <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs space-y-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Để lưu / sửa / khôi phục mẫu trực tiếp trên Vercel</span>
                  </div>
                  <p className="leading-relaxed">
                    Hệ thống file trên Vercel là chỉ đọc. Để các thao tác cập nhật mẫu tự động commit
                    lên GitHub và kích hoạt build lại, thêm 4 biến môi trường sau trên Vercel rồi
                    Redeploy:
                  </p>
                  <ul className="font-mono text-[11px] space-y-1 pl-4 list-disc">
                    <li>GITHUB_TOKEN (PAT có quyền Contents: Read &amp; Write)</li>
                    <li>GITHUB_OWNER (vd: haihoanggmail)</li>
                    <li>GITHUB_REPO (vd: tên repository của bạn)</li>
                    <li>GITHUB_BRANCH (vd: main)</li>
                  </ul>
                </div>
              )}

              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRebuildCatalog}
                  disabled={busyAction !== null}
                  className="h-9 px-3.5 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'rebuild' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderSync className="w-3.5 h-3.5" />
                  )}
                  <span>Đồng bộ lại catalog.json ngay</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection('templates')}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  Quay lại Thư viện mẫu
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Thống kê thư viện hiện có
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                  <div className="text-slate-500 dark:text-slate-400">Tổng số mẫu</div>
                  <div className="text-xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {templates.length}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                  <div className="text-slate-500 dark:text-slate-400">Số danh mục</div>
                  <div className="text-xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {categories.length}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 pt-2">
                <div className="font-medium text-slate-700 dark:text-slate-300">Phân bổ theo danh mục</div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {categories.map(cat => (
                    <div
                      key={cat}
                      className="px-3 py-2 flex items-center justify-between bg-white dark:bg-slate-900"
                    >
                      <span>{cat}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {categoryCounts.get(cat) || 0} mẫu
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {isReadOnlyStorage && (
              <div className="px-4 py-2.5 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Đang ở <strong>Chế độ chỉ đọc</strong> vì chưa cấu hình{' '}
                    <span className="font-mono">GITHUB_TOKEN</span> trên Vercel. Bạn vẫn có thể
                    xem, kiểm tra 2D/3D hoặc mở sửa thử trên Canvas.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('sync')}
                  className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 bg-white/80 dark:bg-slate-900 hover:bg-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Hướng dẫn bật lưu GitHub
                </button>
              </div>
            )}

            {/* Search, Filters & View Controls */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Tìm theo tên mẫu, thư mục slug, ID, từ khóa..."
                      className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#155EEF] focus:bg-white dark:focus:bg-slate-900"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    aria-label="Lọc theo chế độ thiết kế"
                    value={modeFilter}
                    onChange={e => setModeFilter(e.target.value)}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">Tất cả chế độ</option>
                    {DESIGN_MODES.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Sắp xếp danh sách mẫu"
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value as AdminSortBy)}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="default">Thứ tự chuẩn</option>
                    <option value="updated_desc">Mới cập nhật nhất</option>
                    <option value="name_asc">Tên A → Z</option>
                    <option value="nodes_desc">Nhiều thiết bị nhất</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    Hiển thị{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {filteredTemplates.length}
                    </strong>{' '}
                    / {templates.length} mẫu
                  </span>

                  <div
                    role="group"
                    aria-label="Kiểu hiển thị danh sách"
                    className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      title="Hiển thị dạng bảng"
                      aria-label="Hiển thị dạng bảng"
                      className={`h-7 px-2 rounded-md flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                        viewMode === 'table'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <LayoutList className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Bảng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      title="Hiển thị dạng thẻ xem trước"
                      aria-label="Hiển thị dạng thẻ xem trước"
                      className={`h-7 px-2 rounded-md flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                        viewMode === 'cards'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Thẻ</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void loadTemplates()}
                    disabled={listLoading}
                    aria-label="Làm mới danh sách mẫu"
                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                    title="Làm mới danh sách"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Horizontal Quick Category Menu Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100 dark:border-slate-800/80 no-scrollbar">
                <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 pr-1 whitespace-nowrap shrink-0">
                  Danh mục:
                </span>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    categoryFilter === 'all'
                      ? 'bg-[#155EEF] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Tất cả ({templates.length})
                </button>
                {categories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#155EEF] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat} ({categoryCounts.get(cat) || 0})
                  </button>
                ))}
              </div>
            </div>

            {/* Template List: Table or Card Grid */}
            {listLoading && templates.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-16 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-[#155EEF]" />
                <span>Đang tải thư viện template...</span>
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-16 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Không tìm thấy mẫu template phù hợp
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Thử xóa bộ lọc tìm kiếm hoặc nhấn Thêm mẫu mới.
                </p>
              </div>
            ) : viewMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredTemplates.map(entry => {
                  const isBusy = busyAction?.endsWith(`:${entry.slug}`);
                  const isQuickOpen = quickEdit?.slug === entry.slug;
                  return (
                    <div
                      key={entry.slug}
                      data-testid={`admin-template-row-${entry.slug}`}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="h-40 bg-slate-100 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 relative flex items-center justify-center overflow-hidden">
                        {entry.previewUrl ? (
                          <img
                            src={`${entry.previewUrl}?v=${encodeURIComponent(entry.updatedAt || entry.version)}`}
                            alt={entry.name}
                            className="w-full h-full object-contain p-2"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">Chưa có ảnh preview</span>
                        )}
                      </div>

                      <div className="p-4 flex-1 flex flex-col gap-3">
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                              {entry.name}
                            </h3>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                              v{entry.version}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {entry.description || 'Chưa có mô tả'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                          <span>
                            {entry.slug} · {entry.category}
                          </span>
                          <span className="tabular-nums">
                            {entry.stats
                              ? `${entry.stats.nodes} node · ${entry.stats.cables} cáp`
                              : entry.mode}
                          </span>
                        </div>

                        {isQuickOpen && quickEdit && (
                          <form
                            onSubmit={e => void handleSaveQuickEdit(e)}
                            className="p-3 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/20 space-y-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[#155EEF] dark:text-blue-400">
                                Sửa nhanh thông tin mẫu
                              </span>
                              <button
                                type="button"
                                onClick={() => setQuickEdit(null)}
                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={quickEdit.name}
                              onChange={e =>
                                setQuickEdit(prev => (prev ? { ...prev, name: e.target.value } : null))
                              }
                              placeholder="Tên mẫu"
                              className="ent-input"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={quickEdit.category}
                                onChange={e =>
                                  setQuickEdit(prev =>
                                    prev ? { ...prev, category: e.target.value } : null
                                  )
                                }
                                placeholder="Danh mục"
                                className="ent-input"
                              />
                              <input
                                type="text"
                                value={quickEdit.version}
                                onChange={e =>
                                  setQuickEdit(prev =>
                                    prev ? { ...prev, version: e.target.value } : null
                                  )
                                }
                                placeholder="Phiên bản"
                                className="ent-input font-mono"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={quickEdit.description}
                              onChange={e =>
                                setQuickEdit(prev =>
                                  prev ? { ...prev, description: e.target.value } : null
                                )
                              }
                              placeholder="Mô tả ngắn"
                              className="w-full p-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:border-[#155EEF]"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setQuickEdit(null)}
                                className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="submit"
                                disabled={quickSaving}
                                className="h-8 px-3 rounded-md bg-[#155EEF] hover:bg-[#124CC7] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                {quickSaving ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Check className="w-3 h-3" />
                                )}
                                <span>Lưu cập nhật</span>
                              </button>
                            </div>
                          </form>
                        )}

                        <div className="pt-2 mt-auto border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenQuickEdit(entry)}
                            className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                              isQuickOpen
                                ? 'border-[#155EEF] bg-blue-50 dark:bg-blue-950/40 text-[#155EEF] dark:text-blue-400'
                                : 'border-slate-200 dark:border-slate-700 hover:border-[#155EEF] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>Sửa nhanh</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenDetailAction(entry, 'edit')}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#155EEF] text-slate-700 dark:text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Chi tiết</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenDetailAction(entry, 'canvas')}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#155EEF] text-[#155EEF] dark:text-blue-400 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Paintbrush className="w-3 h-3" />
                            <span>Canvas</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenDetailAction(entry, 'preview')}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#155EEF] text-slate-600 dark:text-slate-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Xem</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenDetailAction(entry, 'history')}
                            data-testid={`admin-history-btn-${entry.slug}`}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#155EEF] text-slate-600 dark:text-slate-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            <span>Lịch sử</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenDetailAction(entry, 'duplicate')}
                            aria-label={`Nhân bản ${entry.name}`}
                            title="Nhân bản thành mẫu mới"
                            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#155EEF] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer ml-auto"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteSlug === entry.slug ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmDelete(entry.slug)}
                                className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSlug(null)}
                                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteSlug(entry.slug)}
                              aria-label={`Xóa ${entry.name}`}
                              title="Xóa mẫu này"
                              className="h-8 w-8 rounded-lg border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4">Mẫu thiết kế</th>
                        <th className="py-2.5 px-3">Thư mục / ID</th>
                        <th className="py-2.5 px-3">Danh mục</th>
                        <th className="py-2.5 px-3">Quy mô</th>
                        <th className="py-2.5 px-3">Phiên bản</th>
                        <th className="py-2.5 px-4 text-right">Cập nhật & Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredTemplates.map(entry => {
                        const isBusy = busyAction?.endsWith(`:${entry.slug}`);
                        const isQuickOpen = quickEdit?.slug === entry.slug;
                        return (
                          <React.Fragment key={entry.slug}>
                            <tr
                              data-testid={`admin-template-row-${entry.slug}`}
                              className={`transition-colors ${
                                isQuickOpen
                                  ? 'bg-blue-50/40 dark:bg-blue-950/20'
                                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                              }`}
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3 min-w-[220px]">
                                  <div className="w-16 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                                    {entry.previewUrl ? (
                                      <img
                                        src={`${entry.previewUrl}?v=${encodeURIComponent(entry.updatedAt || entry.version)}`}
                                        alt={entry.name}
                                        className="w-full h-full object-contain"
                                      />
                                    ) : (
                                      <span className="text-[10px] text-slate-400">No SVG</span>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[250px]">
                                      {entry.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[250px]">
                                      {entry.description || 'Chưa có mô tả'}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px]">
                                <div className="text-slate-800 dark:text-slate-200">{entry.slug}</div>
                                <div className="text-slate-400">#{entry.id}</div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {entry.category}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  {entry.mode}
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                                {entry.stats
                                  ? `${entry.stats.nodes} node · ${entry.stats.cables} cáp · ${entry.stats.floors} tầng`
                                  : entry.hasProjectData
                                  ? 'Có dữ liệu JSON'
                                  : 'Thiếu JSON'}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] tabular-nums">
                                <div className="text-slate-800 dark:text-slate-200">
                                  v{entry.version}
                                </div>
                                <div className="text-slate-400">{entry.updatedAt}</div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {confirmDeleteSlug === entry.slug ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                                      Xác nhận xóa?
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleConfirmDelete(entry.slug)}
                                      className="h-7 px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[11px] cursor-pointer disabled:opacity-50"
                                    >
                                      Xóa hẳn
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSlug(null)}
                                      className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                                    >
                                      Hủy
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOpenQuickEdit(entry)}
                                      title="Cập nhật nhanh tên, danh mục, phiên bản, mô tả ngay trên dòng"
                                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                                        isQuickOpen
                                          ? 'border-[#155EEF] bg-blue-50 dark:bg-blue-950/50 text-[#155EEF] dark:text-blue-400'
                                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#155EEF] text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      <SlidersHorizontal className="w-3 h-3 shrink-0" />
                                      <span>Sửa nhanh</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOpenDetailAction(entry, 'edit')}
                                      aria-label={`Sửa ${entry.name}`}
                                      title="Sửa đầy đủ thông tin, project.json & preview"
                                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#155EEF] text-slate-700 dark:text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                    >
                                      <Edit3 className="w-3 h-3 shrink-0" />
                                      <span>Chi tiết</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOpenDetailAction(entry, 'canvas')}
                                      aria-label={`Sửa Canvas ${entry.name}`}
                                      title="Mở & sửa trực tiếp trên Canvas 2D/3D"
                                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#155EEF] text-[#155EEF] dark:text-blue-400 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                    >
                                      <Paintbrush className="w-3 h-3 shrink-0" />
                                      <span>Canvas</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOpenDetailAction(entry, 'preview')}
                                      aria-label={`Xem chi tiết ${entry.name}`}
                                      title="Xem trước 2D/3D & JSON"
                                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#155EEF] text-slate-600 dark:text-slate-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                    >
                                      <Eye className="w-3 h-3 shrink-0" />
                                      <span className="hidden xl:inline">Xem</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOpenDetailAction(entry, 'history')}
                                      aria-label={`Lịch sử phiên bản ${entry.name}`}
                                      data-testid={`admin-history-btn-${entry.slug}`}
                                      title="Lịch sử phiên bản & Khôi phục"
                                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#155EEF] text-slate-600 dark:text-slate-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                    >
                                      <History className="w-3 h-3 shrink-0" />
                                      <span className="hidden xl:inline">Lịch sử</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOpenDetailAction(entry, 'duplicate')}
                                      aria-label={`Nhân bản ${entry.name}`}
                                      title="Nhân bản thành mẫu mới"
                                      className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#155EEF] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteSlug(entry.slug)}
                                      aria-label={`Xóa ${entry.name}`}
                                      title="Xóa mẫu này"
                                      className="h-8 w-8 rounded-lg border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>

                            {isQuickOpen && quickEdit && (
                              <tr className="bg-blue-50/50 dark:bg-slate-800/70">
                                <td colSpan={6} className="p-4">
                                  <form
                                    onSubmit={e => void handleSaveQuickEdit(e)}
                                    className="rounded-lg border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#155EEF] dark:text-blue-400" />
                                        <span>
                                          Cập nhật nhanh thông tin mẫu:{' '}
                                          <span className="font-mono text-[#155EEF] dark:text-blue-400">
                                            {entry.slug}
                                          </span>
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => setQuickEdit(null)}
                                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                        <span>Đóng</span>
                                      </button>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                      <div className="lg:col-span-2">
                                        <label className="ent-label">Tên mẫu hiển thị</label>
                                        <input
                                          type="text"
                                          value={quickEdit.name}
                                          onChange={e =>
                                            setQuickEdit(prev =>
                                              prev ? { ...prev, name: e.target.value } : null
                                            )
                                          }
                                          className="ent-input"
                                        />
                                      </div>
                                      <div>
                                        <label className="ent-label">Danh mục</label>
                                        <input
                                          type="text"
                                          value={quickEdit.category}
                                          onChange={e =>
                                            setQuickEdit(prev =>
                                              prev ? { ...prev, category: e.target.value } : null
                                            )
                                          }
                                          className="ent-input"
                                        />
                                      </div>
                                      <div>
                                        <label className="ent-label">Chế độ thiết kế</label>
                                        <select
                                          value={quickEdit.mode}
                                          onChange={e =>
                                            setQuickEdit(prev =>
                                              prev
                                                ? { ...prev, mode: e.target.value as DesignMode }
                                                : null
                                            )
                                          }
                                          className="ent-select"
                                        >
                                          {DESIGN_MODES.map(m => (
                                            <option key={m.id} value={m.id}>
                                              {m.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="ent-label">Phiên bản</label>
                                        <input
                                          type="text"
                                          value={quickEdit.version}
                                          onChange={e =>
                                            setQuickEdit(prev =>
                                              prev ? { ...prev, version: e.target.value } : null
                                            )
                                          }
                                          className="ent-input font-mono"
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                                      <div className="lg:col-span-2">
                                        <label className="ent-label">Mô tả ngắn</label>
                                        <input
                                          type="text"
                                          value={quickEdit.description}
                                          onChange={e =>
                                            setQuickEdit(prev =>
                                              prev ? { ...prev, description: e.target.value } : null
                                            )
                                          }
                                          className="ent-input"
                                        />
                                      </div>
                                      <div>
                                        <label className="ent-label">Ghi chú lịch sử phiên bản</label>
                                        <input
                                          type="text"
                                          value={quickEdit.commitMessage}
                                          onChange={e =>
                                            setQuickEdit(prev =>
                                              prev
                                                ? { ...prev, commitMessage: e.target.value }
                                                : null
                                            )
                                          }
                                          className="ent-input"
                                        />
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Cập nhật nhanh giữ nguyên dữ liệu sơ đồ{' '}
                                        <span className="font-mono">project.json</span> và ảnh xem
                                        trước hiện tại.
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => void handleOpenDetailAction(entry, 'edit')}
                                          className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                                        >
                                          Mở trình sửa đầy đủ
                                        </button>
                                        <button
                                          type="submit"
                                          disabled={quickSaving}
                                          className="h-8 px-3.5 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                        >
                                          {quickSaving ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                          ) : (
                                            <Check className="w-3.5 h-3.5" />
                                          )}
                                          <span>Lưu cập nhật</span>
                                        </button>
                                      </div>
                                    </div>
                                  </form>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <AdminTemplatePreviewModal
        detail={previewDetail}
        initialTab={previewInitialTab}
        onClose={() => setPreviewDetail(null)}
        onEdit={detail => {
          setPreviewDetail(null);
          setFormServerError(null);
          setFormInitialState({ mode: 'edit', detail });
          setIsFormOpen(true);
        }}
        onEditCanvas={detail => {
          setPreviewDetail(null);
          if (!detail.projectJson) return;
          onEditTemplateInCanvas({
            slug: detail.entry.slug,
            previousSlug: detail.entry.slug,
            manifest: detail.manifest,
            project: detail.projectJson,
            preview:
              detail.previewFilename && detail.previewContent
                ? {
                    filename: detail.previewFilename,
                    content: detail.previewContent,
                    isBase64: detail.previewIsBase64
                  }
                : null
          });
        }}
        onRestored={async res => {
          setBanner({ type: 'success', text: res.message });
          try {
            const refreshed = await fetchAdminTemplateDetail(res.slug);
            setPreviewDetail(refreshed);
          } catch {
            // ignore detail refresh error
          }
          await loadTemplates();
        }}
      />

      <AdminTemplateFormModal
        isOpen={isFormOpen}
        initialState={formInitialState}
        currentCanvasProject={currentCanvasProject}
        isSaving={formSaving}
        serverError={formServerError}
        onClose={() => {
          setIsFormOpen(false);
          setFormInitialState(null);
          setFormServerError(null);
        }}
        onSubmit={handleSaveTemplate}
        onOpenCanvasEditor={draft => {
          setIsFormOpen(false);
          onEditTemplateInCanvas(draft);
        }}
      />
    </div>
  );
};

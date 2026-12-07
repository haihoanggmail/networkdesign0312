import React, { useState, useRef, useEffect, useCallback, useMemo, Suspense, lazy } from 'react';
import { useProjectStore } from './store/useProjectStore';
import { LeftLibrary } from './components/sidebar/LeftLibrary';
import { DESIGN_MODES, DESIGN_MODE_GROUPS } from './utils/designModes';
import {
  WorkspacePresetId,
  getWorkspacePresetMeta,
  computeNextHiddenLayersForPreset,
  loadSavedWorkspacePresetId,
  saveWorkspacePresetId
} from './utils/workspacePresets';
import { ErrorBoundary } from './components/modals/ErrorBoundary';
import {
  AdminSectionError,
  isAdminLocationActive,
  isAdminSectionError,
  resolveAdminReturnUrl,
  toAdminSectionError
} from './utils/adminRouting';
import { useAsyncEngineeringAudit } from './utils/computeWorkerClient';
import { ProjectState, DesignMode } from './types/infrastructure';
import { useWorkspaceLayout } from './hooks/useWorkspaceLayout';
import { useShortcutKeymap } from './hooks/useKeyboardShortcuts';
import { useCADController } from './hooks/useCADController';
import { useAppKeyboardAndActions } from './hooks/useAppKeyboardAndActions';
import type { BomTab } from './components/modals/BomStatisticsModal';
import {
  normalizeCanvasPerformanceMode,
  resolveCanvasPerformancePolicy
} from './utils/canvasPerformance';
import { getUIStateSnapshot, uiActions } from './store/slices/useUIStateSlice';
import { ViewportProvider, useViewport } from './contexts/ViewportContext';
import { LayerPanel } from './components/layers/LayerPanel';
import { loadPanelCollapsed, savePanelCollapsed } from './utils/panelCollapseStorage';
import {
  RecentActionEntry,
  ReplayableActionId,
  clearRecentActionsStorage,
  loadRecentActions,
  pushRecentAction,
  saveRecentActions
} from './utils/recentActions';
import type { PackagePreviewInspection } from './utils/projectPackage';
import {
  ConnectedTopBar,
  ConnectedQuickAccessBar,
  ConnectedViewportController,
  ConnectedDesignCanvas,
  ConnectedNetwork3DScene,
  ConnectedPropertiesPanel,
  ConnectedStatusBar,
  ConnectedNarrowDrawDrawer,
  ConnectedNarrowPropertiesSheet,
  type SharedPropertiesPanelProps
} from './components/workspace/WorkspaceConnectedConsumers';
import { WorkspaceModals } from './components/workspace/WorkspaceModals';
import { PWAUpdateBanner } from './components/topbar/PWAInstallButton';
import {
  Layers,
  ShieldCheck,
  Download,
  X,
  PenTool,
  PlusSquare,
  SlidersHorizontal,
  MoreHorizontal,
  FolderOpen,
  FolderKanban,
  Sun,
  Moon,
  Compass,
  FileArchive,
  Lock,
  Unlock,
  Info,
  MessageSquarePlus,
  ClipboardList,
  Cuboid,
  AlertTriangle,
  RefreshCw,
  Copy,
  Save
} from 'lucide-react';
import {
  APP_VERSION,
  QUICK_TOUR_STORAGE_KEY,
  buildFeedbackFormUrl,
  isFeedbackFormConfigured
} from './config/appInfo';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { trackVisit } from './services/tracker';
import type { AdminCanvasDraftSession, AdminPortalProps } from './admin/AdminPortal';

interface LaunchQueueFileHandleLike {
  name?: string;
  getFile?: () => Promise<File>;
}

interface LaunchParamsLike {
  files?: LaunchQueueFileHandleLike[];
}

interface WindowWithLaunchQueue extends Window {
  launchQueue?: {
    setConsumer: (consumer: (launchParams: LaunchParamsLike) => void | Promise<void>) => void;
  };
}

const LEFT_LIBRARY_LIVE_CENTER = { x: Number.NaN, y: Number.NaN };

const NetworkAssistantChat = lazy(() =>
  import('./components/chat/NetworkAssistantChat').then(m => ({ default: m.NetworkAssistantChat }))
);
const CADWorkspace = lazy(() =>
  import('./cad/components/CADWorkspace').then(m => ({ default: m.CADWorkspace }))
);

function loadAdminPortalModule(): Promise<{ default: React.ComponentType<AdminPortalProps> }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    console.warn('[AdminPortal] Offline detected before loading admin module; handing off to AdminSectionErrorBoundary.');
    return Promise.reject(
      new AdminSectionError(
        'offline',
        'Ứng dụng đang ngoại tuyến (Offline) — bỏ qua cổng quản trị Admin.'
      )
    );
  }
  return import('./admin/AdminPortal')
    .then(m => ({ default: m.AdminPortal }))
    .catch(err => {
      console.warn('[AdminPortal] Failed to load admin module; delegating to AdminSectionErrorBoundary:', err);
      throw toAdminSectionError('module_load', err, 'Không thể tải module quản trị Admin.');
    });
}

function createAdminPortalLazy() {
  return lazy(loadAdminPortalModule);
}

const AdminPortal = createAdminPortalLazy();

export interface AdminSectionErrorBoundaryProps {
  isOnline: boolean;
  isReadOnlyMode: boolean;
  onSkipAdmin: (error: Error, options?: { enableReadOnly?: boolean }) => void;
  children: React.ReactNode;
}

interface AdminSectionErrorBoundaryState {
  hasError: boolean;
  error: AdminSectionError | null;
}

export class AdminSectionErrorBoundary extends React.Component<
  AdminSectionErrorBoundaryProps,
  AdminSectionErrorBoundaryState
> {
  private isComponentMounted = false;
  private didScheduleSkip = false;

  constructor(props: AdminSectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  componentDidMount() {
    this.isComponentMounted = true;
  }

  componentWillUnmount() {
    this.isComponentMounted = false;
  }

  static getDerivedStateFromError(error: Error): AdminSectionErrorBoundaryState {
    return {
      hasError: true,
      error: toAdminSectionError('runtime', error, 'Phần quản trị Admin tạm thời không khả dụng.')
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const normalized = toAdminSectionError(
      'runtime',
      error,
      'Phần quản trị Admin tạm thời không khả dụng.'
    );
    console.warn(
      '[AdminSectionErrorBoundary] Runtime/Auth/Module error in Admin section; returning to main app:',
      normalized,
      info
    );
    if (!this.didScheduleSkip) {
      this.didScheduleSkip = true;
      queueMicrotask(() => {
        if (this.isComponentMounted) {
          this.props.onSkipAdmin(normalized);
        }
      });
    }
  }

  render() {
    if (this.state.hasError) {
      const err = this.state.error;
      const offlineHint = !this.props.isOnline || err?.reason === 'offline';
      return (
        <div
          role="alert"
          data-testid="admin-error-fallback"
          className="min-h-dvh w-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 shadow-sm">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  {offlineHint
                    ? 'Đang ngoại tuyến — bỏ qua cổng Admin'
                    : 'Phần quản trị Admin tạm thời không khả dụng'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {err?.message ||
                  'Không thể xác thực hoặc tải module Admin. Trình thiết kế chính vẫn hoạt động bình thường.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {!this.props.isReadOnlyMode && (
                <button
                  type="button"
                  onClick={() =>
                    this.props.onSkipAdmin(
                      err || new AdminSectionError('runtime', 'Admin unavailable'),
                      { enableReadOnly: true }
                    )
                  }
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  Tiếp tục ở chế độ Chỉ xem
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  this.props.onSkipAdmin(
                    err || new AdminSectionError('runtime', 'Admin unavailable')
                  )
                }
                className="h-9 px-3.5 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold cursor-pointer"
              >
                Quay lại trình thiết kế
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type ProjectStore = ReturnType<typeof useProjectStore>;

export default function App() {
  const store = useProjectStore({ subscribeUI: false });
  return (
    <ViewportProvider defaultViewAllFloors={store.project.floors.length > 1}>
      <AppContent store={store} />
    </ViewportProvider>
  );
}

function AppContent({ store }: { store: ProjectStore }) {
  const viewport = useViewport();
  const workspaceShellRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLElement>(null);
  const layout = useWorkspaceLayout(workspaceShellRef);

  // Modals state
  const [isBuildingModalOpen, setIsBuildingModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isBomModalOpen, setIsBomModalOpen] = useState(false);
  const [bomInitialTab, setBomInitialTab] = useState<BomTab>('devices');
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isProjectHubOpen, setIsProjectHubOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutModalOpen, setIsShortcutModalOpen] = useState(false);
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [isQuickTourOpen, setIsQuickTourOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isExcelTreeModalOpen, setIsExcelTreeModalOpen] = useState(false);
  const [isQuickTemplateModalOpen, setIsQuickTemplateModalOpen] = useState(false);
  const [templateCatalogRefreshKey, setTemplateCatalogRefreshKey] = useState(0);
  const [showWhatsNewModal, setShowWhatsNewModal] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminLocationActive());
  const [adminLoaderRevision, setAdminLoaderRevision] = useState(0);
  const [adminCanvasDraft, setAdminCanvasDraft] = useState<AdminCanvasDraftSession | null>(null);
  const [pendingAdminCanvasDraft, setPendingAdminCanvasDraft] = useState<AdminCanvasDraftSession | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean>(() => {
    try {
      const cached = typeof window !== 'undefined' ? window.sessionStorage?.getItem('hachihi_ai_health_v1') : null;
      if (cached === '0') return false;
      if (cached === '1') return true;
    } catch {
      // ignore storage errors
    }
    return true;
  });
  const aiHealthProbeStartedRef = useRef(false);
  const [narrowSubDrawer, setNarrowSubDrawer] = useState<'none' | 'draw' | 'more'>('none');
  const isOnline = useOnlineStatus();
  const ActiveAdminPortal = useMemo(
    () => (adminLoaderRevision === 0 ? AdminPortal : createAdminPortalLazy()),
    [adminLoaderRevision]
  );

  const { keymap, updateShortcut, swapShortcuts, resetSingleShortcut, resetShortcuts } = useShortcutKeymap();

  const [isLeftCollapsed, setIsLeftCollapsed] = useState(() => loadPanelCollapsed('left', false));
  const [isPropertiesCollapsed, setIsPropertiesCollapsed] = useState(() =>
    loadPanelCollapsed('properties', true)
  );
  useEffect(() => {
    savePanelCollapsed('left', isLeftCollapsed);
  }, [isLeftCollapsed]);
  useEffect(() => {
    savePanelCollapsed('properties', isPropertiesCollapsed);
  }, [isPropertiesCollapsed]);

  const [activePresetId, setActivePresetId] = useState<WorkspacePresetId>(() => loadSavedWorkspacePresetId());
  const [requestedPropertiesTab, setRequestedPropertiesTab] = useState<
    { tab: 'inspector' | 'power'; nonce: number } | undefined
  >(undefined);
  const [requestedSettingsNonce, setRequestedSettingsNonce] = useState(0);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isReadOnlyMode, setIsReadOnlyMode] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [showBgMenu, setShowBgMenu] = useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [isQuickExporting, setIsQuickExporting] = useState(false);
  const [draggedPresetName, setDraggedPresetName] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [packagePreview, setPackagePreview] = useState<PackagePreviewInspection | null>(null);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [recentActions, setRecentActions] = useState<RecentActionEntry[]>(() => loadRecentActions());
  const [deepInspectRackView, setDeepInspectRackView] = useState<'2d' | 'heatmap' | '3d'>('2d');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const packageFileInputRef = useRef<HTMLInputElement>(null);
  const fileDragDepthRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const focusLibraryTimerRef = useRef<number | null>(null);
  const splitterCleanupRef = useRef<(() => void) | null>(null);
  const libraryOverlayRef = useRef<HTMLDivElement>(null);
  const prevTierRef = useRef(layout.layoutTier);
  const prevOrientationRef = useRef<'landscape' | 'portrait'>(
    layout.containerSize.width >= layout.containerSize.height ? 'landscape' : 'portrait'
  );

  const prevPerfModeRef = useRef(normalizeCanvasPerformanceMode(store.project.settings.canvasPerformanceMode));
  const { setView3DOptions } = viewport;
  const prevViewportProjectIdRef = useRef(store.project.id);
  useEffect(() => {
    if (prevViewportProjectIdRef.current !== store.project.id) {
      prevViewportProjectIdRef.current = store.project.id;
      setView3DOptions(prev => ({
        ...prev,
        viewAllFloors: store.project.floors.length > 1
      }));
    }
  }, [store.project.id, store.project.floors.length, setView3DOptions]);

  useEffect(() => {
    const nextMode = normalizeCanvasPerformanceMode(store.project.settings.canvasPerformanceMode);
    if (prevPerfModeRef.current === nextMode) return;
    prevPerfModeRef.current = nextMode;
    const policy = resolveCanvasPerformancePolicy(nextMode, {
      nodeCount: store.project.nodes.length,
      cableCount: store.project.cables.length,
      rackCount: store.project.racks.length,
      roomCount: store.project.rooms.length,
      trayCount: store.project.cableTrays?.length || 0,
      cadEntityCount: 0,
      zoom: getUIStateSnapshot().zoom,
      isPanning: false
    });
    viewport.setView3DOptions(prev => ({
      ...prev,
      renderQuality: policy.threeRenderQuality,
      shadowsEnabled: policy.threeShadowsEnabled
    }));
  }, [
    store.project.settings.canvasPerformanceMode,
    store.project.nodes.length,
    store.project.cables.length,
    store.project.racks.length,
    store.project.rooms.length,
    store.project.cableTrays?.length,
    viewport.setView3DOptions
  ]);

  useEffect(() => {
    const syncRoute = (event?: Event) => {
      const nextActive = isAdminLocationActive();
      console.log('[AdminRouting] route event -> syncRoute', {
        eventType: event?.type || 'unknown',
        pathname: window.location.pathname,
        hash: window.location.hash,
        nextIsAdminRoute: nextActive
      });
      setIsAdminRoute(nextActive);
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (focusLibraryTimerRef.current !== null) {
        window.clearTimeout(focusLibraryTimerRef.current);
        focusLibraryTimerRef.current = null;
      }
      splitterCleanupRef.current?.();
      splitterCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (layout.layoutTier === 'wide' || layout.activeDrawer !== 'library') return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (libraryOverlayRef.current?.contains(target)) return;
      if (
        target.closest(
          'button[aria-label="Mở thư viện thiết bị"], button[aria-label="Thêm thiết bị từ thư viện"]'
        )
      ) {
        return;
      }
      layout.setActiveDrawer('none');
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
  }, [layout.layoutTier, layout.activeDrawer, layout.setActiveDrawer]);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info', durationMs = 3500) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ text, type });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const handleCadNotify = useCallback(
    (msg: string, type?: 'info' | 'success' | 'error') => showToast(msg, type || 'info', 2800),
    [showToast]
  );
  const cad = useCADController({
    project: store.project,
    onNotify: handleCadNotify,
    onSyncProjectScale: store.syncProjectScaleFromCad
  });

  const openDeepInspect = useCallback(
    (id: string, rackView: '2d' | 'heatmap' | '3d' = '2d') => {
      setDeepInspectRackView(rackView);
      store.setDeepInspectId(id);
    },
    [store]
  );

  const recordAction = useCallback((actionId: ReplayableActionId, customLabel?: string) => {
    setRecentActions(prev => {
      const next = pushRecentAction(prev, actionId, customLabel);
      saveRecentActions(next);
      return next;
    });
  }, []);

  const handleClearRecentActions = useCallback(() => {
    clearRecentActionsStorage();
    setRecentActions([]);
    showToast('Đã xóa lịch sử thao tác gần đây.', 'info', 2000);
  }, [showToast]);

  useEffect(() => {
    trackVisit();
  }, []);

  const isAiAvailable = aiConfigured && isOnline;

  useEffect(() => {
    if (!isAiAvailable && isAiChatOpen) {
      setIsAiChatOpen(false);
    }
  }, [isAiAvailable, isAiChatOpen]);

  useEffect(() => {
    if (store.showWelcomeModal) return;
    try {
      if (localStorage.getItem(QUICK_TOUR_STORAGE_KEY) !== '1') {
        const id = window.setTimeout(() => setIsQuickTourOpen(true), 250);
        return () => window.clearTimeout(id);
      }
      const seenVersionKey = 'hachihi_last_seen_version';
      if (localStorage.getItem(seenVersionKey) !== APP_VERSION) {
        const id = window.setTimeout(() => setShowWhatsNewModal(true), 300);
        return () => window.clearTimeout(id);
      }
    } catch {
      // ignore storage access issues
    }
  }, [store.showWelcomeModal]);

  useEffect(() => {
    const isDark = Boolean(store.project.settings.isDarkMode);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [store.project.settings.isDarkMode]);

  const handleToggleTheme = useCallback(() => {
    recordAction('toggle_theme');
    store.updateSettings({ isDarkMode: !store.project.settings.isDarkMode });
  }, [recordAction, store]);

  const handleAddRack = useCallback(
    (rackName = 'Tủ Server Rack 42U') => {
      recordAction('add_rack');
      store.addRack(rackName);
    },
    [recordAction, store]
  );

  const openAuditModal = useCallback(() => {
    recordAction('open_audit');
    setIsAuditModalOpen(true);
  }, [recordAction]);

  const openBomModal = useCallback(
    (tab?: BomTab | unknown) => {
      const nextTab: BomTab = typeof tab === 'string' ? (tab as BomTab) : 'devices';
      setBomInitialTab(nextTab);
      recordAction('open_bom');
      setIsBomModalOpen(true);
    },
    [recordAction]
  );

  const openBomSubnetsTab = useCallback(() => openBomModal('subnets'), [openBomModal]);
  const openExportModal = useCallback(() => {
    recordAction('open_export');
    setIsExportModalOpen(true);
  }, [recordAction]);
  const openExcelTreeModal = useCallback(() => {
    recordAction('open_excel_tree');
    setIsExcelTreeModalOpen(true);
  }, [recordAction]);
  const openTemplateModal = useCallback(() => {
    recordAction('open_templates');
    setIsTemplateModalOpen(true);
  }, [recordAction]);
  const openBuildingModal = useCallback(() => {
    recordAction('open_building');
    setIsBuildingModalOpen(true);
  }, [recordAction]);
  const openGuideModal = useCallback(() => {
    recordAction('open_guide');
    setIsGuideModalOpen(true);
  }, [recordAction]);
  const openShortcutsModal = useCallback(() => {
    recordAction('open_shortcuts');
    setIsShortcutModalOpen(true);
  }, [recordAction]);
  const openDirectoryModal = useCallback(() => {
    recordAction('open_directory');
    setIsDirectoryOpen(true);
  }, [recordAction]);

  const actions = useAppKeyboardAndActions({
    store,
    viewport,
    layout,
    canvasHostRef,
    isReadOnlyMode,
    keymap,
    isShortcutModalOpen,
    isCommandPaletteOpen,
    setIsShortcutModalOpen,
    setIsCommandPaletteOpen,
    setIsExportModalOpen,
    showToast,
    recordAction,
    isQuickExporting,
    setIsQuickExporting,
    openAuditModal,
    openBomModal,
    openExportModal,
    openExcelTreeModal,
    openTemplateModal,
    openBuildingModal,
    openGuideModal,
    openShortcutsModal,
    openDirectoryModal,
    handleToggleTheme,
    handleAddRack
  });

  // Auto-fit diagram gracefully on device rotation / layout tier change
  useEffect(() => {
    const orientation: 'landscape' | 'portrait' =
      layout.containerSize.width >= layout.containerSize.height ? 'landscape' : 'portrait';
    const tierChanged = prevTierRef.current !== layout.layoutTier;
    const orientationChanged = prevOrientationRef.current !== orientation;
    prevTierRef.current = layout.layoutTier;
    prevOrientationRef.current = orientation;

    if (
      (tierChanged || orientationChanged) &&
      (store.project.nodes.length > 0 || store.project.rooms.length > 0)
    ) {
      const id = window.setTimeout(() => {
        actions.handleFitToScreen();
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, [
    layout.layoutTier,
    layout.containerSize.width,
    layout.containerSize.height,
    actions.handleFitToScreen,
    store.project.nodes.length,
    store.project.rooms.length
  ]);

  const auditReport = useAsyncEngineeringAudit(store.project, 140);

  const startSplitterDrag = useCallback(
    (side: 'left' | 'right', e: React.PointerEvent) => {
      e.preventDefault();
      splitterCleanupRef.current?.();
      const startX = e.clientX;
      const startW = side === 'left' ? layout.leftWidth : layout.rightWidth;
      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        if (side === 'left') {
          layout.setLeftWidth(startW + dx);
        } else {
          layout.setRightWidth(startW - dx);
        }
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        if (splitterCleanupRef.current === cleanup) {
          splitterCleanupRef.current = null;
        }
      };
      splitterCleanupRef.current = cleanup;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', cleanup);
      window.addEventListener('pointercancel', cleanup);
    },
    [layout]
  );

  const handleExcelQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { parseExcelDevices } = await import('./utils/excelService');
      const result = await parseExcelDevices(file, store.project);
      store.updateProject(prev => ({
        ...prev,
        assets: result.newAssets,
        nodes: result.newNodes,
        racks: result.updatedRacks
      }));
      showToast(
        `Đã nhập ${result.importedCount ?? Object.keys(result.newAssets).length} thiết bị từ Excel!`,
        'success'
      );
    } catch (err: unknown) {
      showToast('Lỗi nhập Excel: ' + (err instanceof Error ? err.message : String(err)), 'error', 5000);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImportScannerFile = useCallback(
    async (file: File, options?: { diffMerge?: boolean }) => {
      const { checkImportPayloadSize, MAX_SCANNER_FILE_BYTES } = await import('./utils/security');
      const sizeCheck = checkImportPayloadSize(file, MAX_SCANNER_FILE_BYTES, file.name);
      if (!sizeCheck.ok) {
        throw new Error(sizeCheck.error);
      }
      const text = await file.text();
      const { importNetworkScannerData, diffMergeNetworkScannerData } = await import(
        './utils/scannerImport'
      );
      if (options?.diffMerge && Object.keys(store.project.assets).length > 0) {
        const res = diffMergeNetworkScannerData(text, store.project);
        store.updateProject(prev => ({
          ...prev,
          assets: res.assets,
          nodes: res.nodes,
          cables: res.cables
        }));
        showToast(
          `Đã đối chiếu NetworkScanner: ${res.addedCount} mới, ${res.updatedCount} cập nhật, ${res.unchangedCount} giữ nguyên.`,
          'success'
        );
        return;
      }
      const res = importNetworkScannerData(text, store.project);
      store.updateProject(prev => ({
        ...prev,
        assets: res.assets,
        nodes: res.nodes,
        cables: res.cables
      }));
      showToast(`Đã nhập ${res.importedCount} thiết bị & tự nối sơ đồ từ NetworkScanner!`, 'success');
    },
    [store, showToast]
  );

  const handleRequestPackageImport = useCallback(
    async (file: File) => {
      try {
        const { checkImportPayloadSize, MAX_IMPORT_JSON_BYTES } = await import('./utils/security');
        const sizeCheck = checkImportPayloadSize(file, MAX_IMPORT_JSON_BYTES, file.name);
        if (!sizeCheck.ok) {
          showToast(sizeCheck.error, 'error', 5000);
          return;
        }
        const text = await file.text();
        const { inspectProjectImportPayload } = await import('./utils/projectPackage');
        const inspection = await inspectProjectImportPayload(text, store.projectList, file.name);
        if (!inspection.ok) {
          showToast(inspection.error, 'error', 5000);
          return;
        }
        if (inspection.kind === 'workspace_bundle') {
          let importedCount = 0;
          for (const proj of inspection.projects) {
            const res = store.importValidatedProject(proj);
            if (res.ok) importedCount++;
          }
          if (importedCount > 0) {
            const failNote =
              inspection.failedCount > 0 ? ` (${inspection.failedCount} mục lỗi bị bỏ qua)` : '';
            showToast(
              `Đã khôi phục ${importedCount}/${inspection.projects.length} dự án từ gói sao lưu${failNote}!`,
              'success',
              4500
            );
          } else {
            showToast('Không thể nhập dự án nào từ gói sao lưu này.', 'error', 5000);
          }
          return;
        }
        setPackagePreview(inspection);
      } catch (err: unknown) {
        showToast(
          'Không thể đọc tệp gói dự án: ' + (err instanceof Error ? err.message : String(err)),
          'error',
          5000
        );
      }
    },
    [store, showToast]
  );

  const handlePackageQuickUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      await handleRequestPackageImport(file);
    },
    [handleRequestPackageImport]
  );

  useEffect(() => {
    const hasFilesTransfer = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types || []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFilesTransfer(e)) return;
      e.preventDefault();
      fileDragDepthRef.current += 1;
      setIsFileDragOver(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFilesTransfer(e)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFilesTransfer(e)) return;
      fileDragDepthRef.current = Math.max(0, fileDragDepthRef.current - 1);
      if (fileDragDepthRef.current === 0) {
        setIsFileDragOver(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFilesTransfer(e)) return;
      e.preventDefault();
      fileDragDepthRef.current = 0;
      setIsFileDragOver(false);
      const files = Array.from(e.dataTransfer?.files || []);
      const cadFile = files.find(f => /\.(dxf|dwg)$/i.test(f.name));
      if (cadFile) {
        cad.openImportDialog(cadFile);
        return;
      }
      const target = files.find(f => /\.(hachihi\.json|json)$/i.test(f.name));
      if (!target) {
        showToast('Chỉ hỗ trợ kéo thả .hachihi.json, .json hoặc bản vẽ AutoCAD (.dxf / .dwg).', 'info', 3500);
        return;
      }
      void handleRequestPackageImport(target);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleRequestPackageImport, showToast, cad.openImportDialog]);

  useEffect(() => {
    const win = window as WindowWithLaunchQueue;
    if (!win.launchQueue?.setConsumer) return;
    win.launchQueue.setConsumer(async (launchParams: LaunchParamsLike) => {
      const handles = launchParams?.files;
      if (!handles || handles.length === 0) return;
      const targetHandle =
        handles.find(h => typeof h.name === 'string' && /\.(hachihi\.json|json)$/i.test(h.name)) ||
        handles[0];
      if (!targetHandle?.getFile) return;
      try {
        const file = await targetHandle.getFile();
        await handleRequestPackageImport(file);
      } catch {
        showToast('Không thể mở tệp được truyền từ hệ điều hành.', 'error', 4000);
      }
    });
  }, [handleRequestPackageImport, showToast]);

  const handleFocusDeviceLibrary = useCallback(() => {
    if (layout.layoutTier === 'wide') {
      setIsLeftCollapsed(false);
    } else {
      layout.setActiveDrawer('library');
    }
    if (focusLibraryTimerRef.current !== null) {
      window.clearTimeout(focusLibraryTimerRef.current);
    }
    focusLibraryTimerRef.current = window.setTimeout(() => {
      focusLibraryTimerRef.current = null;
      window.dispatchEvent(new CustomEvent('hachihi:focus-library'));
    }, 60);
  }, [layout]);

  const handleApplyWorkspacePreset = useCallback(
    (presetId: WorkspacePresetId) => {
      saveWorkspacePresetId(presetId);
      setActivePresetId(presetId);
      const preset = getWorkspacePresetMeta(presetId);
      if (preset.targetMode && preset.targetMode !== store.project.activeMode) {
        viewport.setMode('2d');
        store.setDesignMode(preset.targetMode);
      }
      const nextHiddenLayers = computeNextHiddenLayersForPreset(
        store.project.settings.hiddenLayers,
        preset
      );
      store.updateSettings({
        hiddenLayers: nextHiddenLayers,
        ...(typeof preset.showGrid === 'boolean' ? { showGrid: preset.showGrid } : {}),
        ...(typeof preset.showIpAddresses === 'boolean' ? { showIpAddresses: preset.showIpAddresses } : {}),
        ...(typeof preset.showCableCodes === 'boolean' ? { showCableCodes: preset.showCableCodes } : {})
      });
      setIsLeftCollapsed(preset.leftCollapsed);
      setIsPropertiesCollapsed(preset.rightCollapsed);
      setRequestedPropertiesTab({ tab: preset.preferredRightTab, nonce: Date.now() });
      showToast(`Đã áp dụng bố cục "${preset.label}"`, 'info', 2200);
    },
    [store, viewport, showToast]
  );

  const handleSelectCable = useCallback(
    (cableId: string) => store.selectItem('edge', cableId),
    [store]
  );

  const handleUpdateFloor = useCallback(
    (flId: string, partial: Partial<ProjectState['floors'][number]>) => {
      store.updateProject(prev => ({
        ...prev,
        floors: prev.floors.map(f => (f.id === flId ? { ...f, ...partial } : f))
      }));
    },
    [store]
  );

  const handleDuplicateProject = useCallback(() => {
    void store.duplicateProject().then(() => {
      showToast('Đã nhân bản thành dự án mới!', 'success');
    });
  }, [store, showToast]);

  const handleCopyNodeStyleById = useCallback(
    (id: string) => {
      if (store.copyNodeStyle(id)) {
        showToast('Đã sao chép kiểu đối tượng!', 'info', 1800);
      }
    },
    [store, showToast]
  );

  const handlePasteNodeStyleByIds = useCallback(
    (ids: string[]) => {
      if (store.pasteNodeStyle(ids)) {
        showToast('Đã dán kiểu cho đối tượng!', 'success', 1800);
      }
    },
    [store, showToast]
  );

  const handleTogglePropertiesCollapse = useCallback(() => {
    setIsPropertiesCollapsed(prev => !prev);
  }, []);

  const handleExpandProperties = useCallback(() => {
    setIsPropertiesCollapsed(false);
  }, []);

  const handleOpenPowerTab = useCallback(() => {
    setIsPropertiesCollapsed(false);
    setRequestedPropertiesTab({ tab: 'power', nonce: Date.now() });
  }, []);

  const handleAutoAssignIpsPreserve = useCallback(
    () => actions.handleAutoAssignIps({ preserveExistingValid: true }),
    [actions]
  );

  const handleOpenProjectHub = useCallback(() => setIsProjectHubOpen(true), []);
  const handleOpenQuickTour = useCallback(() => setIsQuickTourOpen(true), []);
  const handleOpenAbout = useCallback(() => setIsAboutModalOpen(true), []);
  const handleOpenCommandPalette = useCallback(() => setIsCommandPaletteOpen(true), []);
  const openAdminPortal = useCallback(() => {
    if (!isOnline) {
      console.warn('[AdminRouting] openAdminPortal skipped while offline; staying on main workspace.');
      showToast(
        'Đang ở chế độ ngoại tuyến (Offline) — bỏ qua đăng nhập Admin để tiếp tục thiết kế cục bộ.',
        'info',
        3600
      );
      return;
    }
    const before =
      typeof window !== 'undefined'
        ? { pathname: window.location.pathname, hash: window.location.hash }
        : null;
    if (typeof window !== 'undefined' && !isAdminLocationActive()) {
      window.history.pushState({}, '', '/admin');
    }
    console.log('[AdminRouting] openAdminPortal', {
      before,
      after:
        typeof window !== 'undefined'
          ? { pathname: window.location.pathname, hash: window.location.hash }
          : null
    });
    setIsAdminRoute(true);
  }, [isOnline, showToast]);

  const closeAdminPortal = useCallback(() => {
    const before =
      typeof window !== 'undefined'
        ? { pathname: window.location.pathname, hash: window.location.hash }
        : null;
    if (typeof window !== 'undefined' && isAdminLocationActive()) {
      window.history.pushState({}, '', resolveAdminReturnUrl(window.location));
    }
    console.log('[AdminRouting] closeAdminPortal', {
      before,
      after:
        typeof window !== 'undefined'
          ? { pathname: window.location.pathname, hash: window.location.hash }
          : null
    });
    setIsAdminRoute(false);
  }, []);

  const handleSkipAdminOnError = useCallback(
    (error: Error, options?: { enableReadOnly?: boolean }) => {
      const sectionError = isAdminSectionError(error)
        ? error
        : toAdminSectionError('runtime', error, 'Phần quản trị Admin tạm thời không khả dụng.');

      if (typeof window !== 'undefined' && isAdminLocationActive(window.location)) {
        window.history.replaceState({}, '', resolveAdminReturnUrl(window.location));
      }

      if (options?.enableReadOnly) {
        setIsReadOnlyMode(true);
      }

      setIsAdminRoute(false);
      setAdminLoaderRevision(v => v + 1);

      const effectiveReadOnly = Boolean(options?.enableReadOnly || isReadOnlyMode);
      const toastMessage =
        sectionError.reason === 'offline' || !isOnline
          ? 'Đang ở chế độ ngoại tuyến (Offline) — đã bỏ qua phần Admin để tiếp tục thiết kế cục bộ.'
          : effectiveReadOnly
          ? 'Phần Admin đang gặp sự cố — đã quay lại trình thiết kế ở chế độ Chỉ xem (Read-only).'
          : 'Phần quản trị Admin gặp lỗi xác thực hoặc tải module — đã bỏ qua để tiếp tục sử dụng ứng dụng.';

      showToast(toastMessage, 'info', 4200);
    },
    [isOnline, isReadOnlyMode, showToast]
  );

  const handleEditTemplateInCanvas = useCallback(
    (draft: AdminCanvasDraftSession) => {
      setAdminCanvasDraft(draft);
      setPendingAdminCanvasDraft(null);
      void store.enterAdminTemplateEdit(draft.project);
      if (typeof window !== 'undefined' && isAdminLocationActive()) {
        window.history.pushState({}, '', resolveAdminReturnUrl(window.location));
      }
      setIsAdminRoute(false);
      showToast(`Đang mở mẫu "${draft.manifest.name}" trên Canvas để chỉnh sửa.`, 'info', 3600);
    },
    [store, showToast]
  );

  const handleReturnAdminCanvasToPortal = useCallback(() => {
    if (adminCanvasDraft) {
      setPendingAdminCanvasDraft({
        ...adminCanvasDraft,
        project: structuredClone(store.project),
        preview: null
      });
    }
    setAdminCanvasDraft(null);
    store.exitAdminTemplateEdit();
    openAdminPortal();
  }, [adminCanvasDraft, store, openAdminPortal]);

  const handleCancelAdminCanvasEdit = useCallback(() => {
    setAdminCanvasDraft(null);
    setPendingAdminCanvasDraft(null);
    store.exitAdminTemplateEdit();
    openAdminPortal();
  }, [store, openAdminPortal]);

  const handleAddStandardRack = useCallback(() => handleAddRack('Tủ Server Rack 42U'), [handleAddRack]);
  const handleAddIdfRack = useCallback(() => handleAddRack('Tủ Rack Phân Phối IDF'), [handleAddRack]);

  const handleNewProject = useCallback(() => {
    void store.resetCanvas().then(() => {
      showToast('Đã tạo bản vẽ trống mới', 'info');
    });
  }, [store, showToast]);

  const handleOpenJsonOrPackageImport = useCallback(() => {
    packageFileInputRef.current?.click();
  }, []);

  const handleToggleAiChat = useCallback(() => {
    setIsAiChatOpen(prev => {
      const next = !prev;
      if (next && !aiHealthProbeStartedRef.current && isOnline) {
        aiHealthProbeStartedRef.current = true;
        let alreadyCached = false;
        try {
          alreadyCached = Boolean(window.sessionStorage?.getItem('hachihi_ai_health_v1'));
        } catch {
          alreadyCached = false;
        }
        if (!alreadyCached) {
          void fetch('/api/health')
            .then(res => {
              const contentType = res.headers.get('content-type') || '';
              return res.ok && contentType.includes('application/json') ? res.json() : null;
            })
            .then((data: { ok?: boolean; chatAvailable?: boolean } | null) => {
              const available = Boolean(data?.ok && (data?.chatAvailable ?? true));
              try {
                window.sessionStorage?.setItem('hachihi_ai_health_v1', available ? '1' : '0');
              } catch {
                // ignore storage errors
              }
              setAiConfigured(available);
            })
            .catch(() => {
              // Keep local diagnostics fallback available without hiding chat abruptly
            });
        }
      }
      return next;
    });
  }, [isOnline]);

  const handleShowToast2800 = useCallback(
    (msg: string, type?: 'success' | 'error' | 'info') => showToast(msg, type || 'info', 2800),
    [showToast]
  );

  const handleExportA4PdfAction = useCallback(() => {
    void actions.handleQuickExportA4Pdf();
  }, [actions]);

  const handleToggleLeftDrawer = useCallback(() => {
    setNarrowSubDrawer('none');
    layout.setActiveDrawer(d => (d === 'library' ? 'none' : 'library'));
  }, [layout]);

  const handleToggleRightDrawer = useCallback(() => {
    setNarrowSubDrawer('none');
    if (layout.layoutTier === 'narrow') {
      layout.setBottomSheetSnap(s => (s === 'collapsed' ? 'half' : 'collapsed'));
    } else {
      layout.setActiveDrawer(d => (d === 'properties' ? 'none' : 'properties'));
    }
  }, [layout]);

  const handleToggleCoverageOverlay = useCallback(() => {
    store.updateSettings({ showCoverageRadius: !store.project.settings.showCoverageRadius });
  }, [store]);

  const handleToggleReadOnly = useCallback(() => setIsReadOnlyMode(v => !v), []);

  const resolvePos = useCallback(
    (x?: number, y?: number) => {
      if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)) {
        return { x, y };
      }
      return actions.getCanvasCenter();
    },
    [actions]
  );

  const handleAddDeviceAt = useCallback(
    (presetName: string, x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addDeviceFromCatalog(presetName, pos.x, pos.y);
    },
    [store, resolvePos]
  );

  const handleAddCustomDeviceAt = useCallback(
    (preset: Parameters<typeof store.addCustomDevicePresetToCanvas>[0], x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addCustomDevicePresetToCanvas(preset, pos.x, pos.y);
    },
    [store, resolvePos]
  );

  const handleAddTextNodeAt = useCallback(
    (x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addTextNode(pos.x, pos.y);
    },
    [store, resolvePos]
  );

  const handleAddShapeNodeAt = useCallback(
    (kind: Parameters<typeof store.addShapeNode>[0], x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addShapeNode(kind, pos.x, pos.y);
    },
    [store, resolvePos]
  );

  const handleDrawerAddDeviceAt = useCallback(
    (presetName: string, x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addDeviceFromCatalog(presetName, pos.x, pos.y);
      layout.setActiveDrawer('none');
    },
    [store, layout, resolvePos]
  );

  const handleDrawerAddCustomDeviceAt = useCallback(
    (preset: Parameters<typeof store.addCustomDevicePresetToCanvas>[0], x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addCustomDevicePresetToCanvas(preset, pos.x, pos.y);
      layout.setActiveDrawer('none');
    },
    [store, layout, resolvePos]
  );

  const handleDrawerAddTextNodeAt = useCallback(
    (x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addTextNode(pos.x, pos.y);
      layout.setActiveDrawer('none');
    },
    [store, layout, resolvePos]
  );

  const handleDrawerAddShapeNodeAt = useCallback(
    (kind: Parameters<typeof store.addShapeNode>[0], x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.addShapeNode(kind, pos.x, pos.y);
      layout.setActiveDrawer('none');
    },
    [store, layout, resolvePos]
  );

  const handleDrawerGenerateLegend = useCallback(() => {
    store.generateOrUpdateLegendNode();
    layout.setActiveDrawer('none');
    showToast('Đã tạo / đồng bộ Bảng chú giải lên trang vẽ!', 'success', 2400);
  }, [store, layout, showToast]);

  const handleDrawerAddIdfRack = useCallback(() => {
    store.addRack('Tủ Rack Phân Phối IDF');
    layout.setActiveDrawer('none');
  }, [store, layout]);

  const handlePlaceExistingAssetAt = useCallback(
    (assetId: string, x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.placeExistingAssetOnCanvas(assetId, pos.x, pos.y);
    },
    [store, resolvePos]
  );

  const handleDrawerPlaceExistingAssetAt = useCallback(
    (assetId: string, x?: number, y?: number) => {
      const pos = resolvePos(x, y);
      store.placeExistingAssetOnCanvas(assetId, pos.x, pos.y);
      layout.setActiveDrawer('none');
    },
    [store, layout, resolvePos]
  );

  const handleCloseLibraryDrawer = useCallback(() => {
    layout.setActiveDrawer('none');
  }, [layout]);

  const handleOpenDeepInspectById = useCallback(
    (id: string) => store.setDeepInspectId(id),
    [store]
  );

  const handleDropDevice = useCallback(
    (presetName: string, x: number, y: number, options?: { elevationZ?: number }) => {
      store.addDeviceFromCatalog(presetName, x, y, options);
      if (layout.layoutTier !== 'wide' && layout.activeDrawer === 'library') {
        layout.setActiveDrawer('none');
      }
      setDraggedPresetName(null);
    },
    [store, layout]
  );

  const handleDropDeviceIntoRack = useCallback(
    (presetName: string, rackId: string, preferredU: number, side?: 'front' | 'rear') => {
      store.addDeviceFromCatalogToRack(presetName, rackId, preferredU, side);
      if (layout.layoutTier !== 'wide' && layout.activeDrawer === 'library') {
        layout.setActiveDrawer('none');
      }
      setDraggedPresetName(null);
    },
    [store, layout]
  );

  const handleAddQuickDevice = useCallback(() => {
    const center = actions.getCanvasCenter();
    store.addDeviceFromCatalog('Access Switch 24-PoE+', center.x, center.y);
  }, [store, actions]);

  const handleOpenCalibrationSettings = useCallback(() => {
    store.clearSelection();
    setRequestedSettingsNonce(n => n + 1);
    if (layout.layoutTier === 'wide') {
      setIsPropertiesCollapsed(false);
    } else if (layout.layoutTier === 'medium') {
      layout.setActiveDrawer('properties');
    } else {
      layout.setBottomSheetSnap('half');
    }
  }, [store, layout]);

  const handleRequestCalibrationPick = useCallback(() => {
    uiActions.setMeasureMode('distance');
    uiActions.setCalibrationPickRequest(true);
    store.setActiveTool('measure');
    showToast('Nhấp hoặc kéo chọn 2 điểm đã biết kích thước trên bản vẽ.', 'info', 3000);
  }, [store, showToast]);

  const handleCancelCalibrationPick = useCallback(() => {
    uiActions.setCalibrationPickRequest(false);
  }, []);

  const sharedPropertiesPanelProps = useMemo<SharedPropertiesPanelProps>(
    () => ({
      project: store.project,
      auditIssues: auditReport.issues,
      is3DView: viewport.is3DView,
      isReadOnlyMode,
      onUpdateAsset: store.updateDeviceAsset,
      onUpdateNode: store.updateNode,
      onRotateNodes: store.rotateNodes,
      onMirrorNodes: store.mirrorNodes,
      onUpdateWifiCoverage: store.updateWifiCoverage,
      onUpdateCameraFov: store.updateCameraFov,
      onSetNodeIconOrLogo: store.setNodeIconOrLogo,
      onToggleNodeLock: store.toggleNodeLock,
      onToggleNodeVisibility: store.toggleNodeVisibility,
      onSelectCable: handleSelectCable,
      onSelectNode: actions.handleJumpToNode,
      onUpdateCable: store.updateCable,
      onSetCableColor: store.setCableColor,
      onSetCablesColorByType: store.setCablesColorByType,
      onReconnectCableEndpoint: store.reconnectCableEndpoint,
      onUpdateRoom: store.updateRoom,
      onDuplicateRoom: store.duplicateRoom,
      onUpdateTray: store.updateCableTray,
      onUpdateRack: store.updateRack,
      onAssignDeviceToRackSlot: store.assignDeviceToRackSlot,
      onRemoveDeviceFromRackSlot: store.removeDeviceFromRackSlot,
      onUpdateFloor: handleUpdateFloor,
      onUpdateSettings: store.updateSettings,
      onAutoAssignIps: actions.handleAutoAssignIps,
      onUpdateProjectMeta: store.updateProjectMeta,
      onDuplicateProject: handleDuplicateProject,
      onDeleteNode: store.deleteNode,
      onDeleteNodes: store.deleteNodes,
      onDuplicateNodes: store.duplicateNodes,
      onGroupNodes: store.groupNodes,
      onUngroupNodes: store.ungroupNodes,
      onAlignNodes: store.alignNodes,
      onDistributeNodes: store.distributeNodes,
      onAutoAlignSnapToGrid: store.autoAlignNodesSnapToGrid,
      onDeleteCable: store.deleteCable,
      onDeleteRoom: store.deleteRoom,
      onDeleteTray: store.deleteCableTray,
      onDeleteRack: store.deleteRack,
      onOpenDeepInspect: openDeepInspect,
      onCloneFloor: store.cloneFloor,
      onResizeLegendToFit: store.resizeLegendToFit,
      onAutoRouteCable: actions.handleAutoRouteCable,
      onAutoRouteAllCables: actions.handleAutoRouteAllCables,
      onCopyNodeStyle: handleCopyNodeStyleById,
      onPasteNodeStyle: handlePasteNodeStyleByIds,
      layoutTier: layout.layoutTier,
      density: layout.density,
      highContrast: layout.highContrast,
      reducedMotion: layout.reducedMotion,
      onToggleDensity: layout.toggleDensity,
      onToggleHighContrast: layout.toggleHighContrast,
      onToggleReducedMotion: layout.toggleReducedMotion,
      onOpenBomModal: openBomModal,
      onOpenBomSubnetsTab: openBomSubnetsTab,
      onAutoLayerDevices: actions.handleAutoLayerDevices,
      requestedTab: requestedPropertiesTab,
      requestedSettingsNonce,
      experienceMode: store.project.settings.experienceMode ?? ('advanced' as const),
      cadDocument: cad.cadDoc,
      onSyncScaleFromCad: cad.syncScaleToNetworkProject,
      onLockAllCadLayers: cad.lockAllCadFloorplanLayers,
      onApplyMeasurementCalibration: store.applyMeasurementCalibration,
      onRequestCalibrationPick: handleRequestCalibrationPick,
      onCancelCalibrationPick: handleCancelCalibrationPick
    }),
    [
      store.project,
      auditReport.issues,
      viewport.is3DView,
      isReadOnlyMode,
      store.updateDeviceAsset,
      store.updateNode,
      store.rotateNodes,
      store.mirrorNodes,
      store.updateWifiCoverage,
      store.updateCameraFov,
      store.setNodeIconOrLogo,
      store.toggleNodeLock,
      store.toggleNodeVisibility,
      handleSelectCable,
      actions.handleJumpToNode,
      store.updateCable,
      store.setCableColor,
      store.setCablesColorByType,
      store.reconnectCableEndpoint,
      store.updateRoom,
      store.duplicateRoom,
      store.updateCableTray,
      store.updateRack,
      store.assignDeviceToRackSlot,
      store.removeDeviceFromRackSlot,
      handleUpdateFloor,
      store.updateSettings,
      actions.handleAutoAssignIps,
      store.updateProjectMeta,
      handleDuplicateProject,
      store.deleteNode,
      store.deleteNodes,
      store.duplicateNodes,
      store.groupNodes,
      store.ungroupNodes,
      store.alignNodes,
      store.distributeNodes,
      store.autoAlignNodesSnapToGrid,
      store.deleteCable,
      store.deleteRoom,
      store.deleteCableTray,
      store.deleteRack,
      openDeepInspect,
      store.cloneFloor,
      store.resizeLegendToFit,
      actions.handleAutoRouteCable,
      actions.handleAutoRouteAllCables,
      handleCopyNodeStyleById,
      handlePasteNodeStyleByIds,
      layout.layoutTier,
      layout.density,
      layout.highContrast,
      layout.reducedMotion,
      layout.toggleDensity,
      layout.toggleHighContrast,
      layout.toggleReducedMotion,
      openBomModal,
      openBomSubnetsTab,
      actions.handleAutoLayerDevices,
      requestedPropertiesTab,
      requestedSettingsNonce,
      cad.cadDoc,
      cad.syncScaleToNetworkProject,
      cad.lockAllCadFloorplanLayers,
      store.applyMeasurementCalibration,
      handleRequestCalibrationPick,
      handleCancelCalibrationPick
    ]
  );

  if (isAdminRoute) {
    return (
      <AdminSectionErrorBoundary
        isOnline={isOnline}
        isReadOnlyMode={isReadOnlyMode}
        onSkipAdmin={handleSkipAdminOnError}
      >
        <div
          className={`h-dvh w-screen overflow-y-auto bg-slate-50 dark:bg-slate-950 ${
            store.project.settings.isDarkMode ? 'dark' : ''
          }`}
        >
          <Suspense
            fallback={
              <div className="min-h-dvh w-full flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-xs font-medium">
                Đang tải trang quản trị Admin...
              </div>
            }
          >
            <ActiveAdminPortal
              currentCanvasProject={store.project}
              pendingCanvasDraft={pendingAdminCanvasDraft}
              onClearPendingCanvasDraft={() => setPendingAdminCanvasDraft(null)}
              onEditTemplateInCanvas={handleEditTemplateInCanvas}
              onBackToApp={closeAdminPortal}
              isDarkMode={Boolean(store.project.settings.isDarkMode)}
              onToggleDarkMode={() =>
                store.updateSettings({ isDarkMode: !store.project.settings.isDarkMode })
              }
            />
          </Suspense>
        </div>
      </AdminSectionErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div
        ref={workspaceShellRef}
        className={`workspace-shell w-screen h-dvh flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
          store.project.settings.isDarkMode ? 'dark' : ''
        } ${layout.density === 'comfortable' ? 'density-comfortable' : ''} ${
          layout.highContrast ? 'high-contrast' : ''
        } ${layout.reducedMotion ? 'reduce-motion' : ''}`}
      >
        {store.isAdminTemplateMode && adminCanvasDraft && (
          <div className="h-10 px-4 bg-[#155EEF] text-white text-xs flex items-center justify-between gap-3 shrink-0 no-print">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="truncate font-medium">
                Chế độ Admin sửa mẫu: <strong>{adminCanvasDraft.manifest.name}</strong>{' '}
                <span className="opacity-80 font-mono">({adminCanvasDraft.slug})</span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleReturnAdminCanvasToPortal}
                className="px-3 py-1 rounded-md bg-white text-[#155EEF] hover:bg-blue-50 font-semibold whitespace-nowrap cursor-pointer"
              >
                Lưu về Admin
              </button>
              <button
                type="button"
                onClick={handleCancelAdminCanvasEdit}
                className="px-2.5 py-1 rounded-md border border-white/40 hover:bg-white/10 text-white font-medium whitespace-nowrap cursor-pointer"
              >
                Hủy sửa mẫu
              </button>
            </div>
          </div>
        )}
        {store.crossTabConflict && (
          <div
            data-testid="cross-tab-conflict-banner"
            role="alert"
            className="px-4 py-2 bg-amber-50 dark:bg-amber-950/90 border-b border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 no-print"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="font-medium">
                Phát hiện xung đột nhiều tab trên dự án{' '}
                <strong>{store.crossTabConflict.projectName}</strong>: tab khác đã lưu bản mới hơn
                {store.crossTabConflict.remoteSavedAt
                  ? ` lúc ${new Date(store.crossTabConflict.remoteSavedAt).toLocaleTimeString('vi-VN')}`
                  : ''}
                . Tự động lưu đã tạm dừng để tránh ghi đè dữ liệu.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void store.reloadFromCrossTab()}
                className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tải bản mới từ tab kia</span>
              </button>
              <button
                type="button"
                onClick={() => void store.saveAsCopyFromCrossTab()}
                className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-amber-400 dark:border-amber-600 text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Lưu thành bản sao</span>
              </button>
              <button
                type="button"
                onClick={() => void store.overwriteCrossTabWithLocal()}
                className="px-2.5 py-1 rounded-md border border-rose-400 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Ghi đè bằng bản hiện tại</span>
              </button>
            </div>
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleExcelQuickUpload}
          className="hidden"
        />
        <input
          ref={packageFileInputRef}
          type="file"
          accept=".hachihi.json,.json"
          onChange={handlePackageQuickUpload}
          className="hidden"
        />

        {isFileDragOver && (
          <div
            className="fixed inset-0 z-50 bg-[#155EEF]/15 dark:bg-[#155EEF]/25 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none no-print"
            aria-hidden="true"
          >
            <div className="bg-white dark:bg-slate-900 border-2 border-dashed border-[#155EEF] rounded-2xl px-8 py-7 shadow-2xl flex flex-col items-center text-center gap-2.5 max-w-md">
              <div className="w-12 h-12 rounded-xl bg-[#155EEF]/10 text-[#155EEF] dark:text-blue-400 flex items-center justify-center">
                <FileArchive className="w-6 h-6" />
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                Thả tệp dự án hoặc bản vẽ AutoCAD để xem trước &amp; nhập
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Hỗ trợ <span className="font-semibold text-[#155EEF]">.hachihi.json</span>, <span className="font-semibold">.json</span> và bản vẽ <span className="font-semibold text-sky-600">.dxf / .dwg</span>.
              </p>
            </div>
          </div>
        )}

        {/* 1. ADAPTIVE TOP BAR */}
        {!isZenMode && (
          <ConnectedTopBar
            project={store.project}
            keymap={keymap}
            hasUnsavedChanges={store.hasUnsavedChanges}
            isSaving={store.isSaving}
            storageError={store.storageError}
            lastSavedAt={store.lastSavedAt}
            auditIssueCount={auditReport.issues.length}
            isAiAvailable={isAiAvailable}
            activePresetId={activePresetId}
            canUndo={store.historyIndex > 0}
            canRedo={store.historyIndex < store.history.length - 1}
            onUndo={actions.handleUndo}
            onRedo={actions.handleRedo}
            onDuplicateSelected={actions.handleDuplicateSelected}
            onDeleteSelected={actions.handleDeleteSelected}
            onSelectAll={actions.handleSelectAll}
            onCopySelectedStyle={actions.handleCopySelectedStyle}
            onPasteSelectedStyle={actions.handlePasteSelectedStyle}
            onApplyWorkspacePreset={handleApplyWorkspacePreset}
            onSaveNow={actions.handleSaveNow}
            onDuplicateProject={handleDuplicateProject}
            onSetMode={store.setDesignMode}
            onAutoAssignIps={handleAutoAssignIpsPreserve}
            onOpenProjectHub={handleOpenProjectHub}
            onOpenEngineeringAudit={openAuditModal}
            onOpenPowerTab={handleOpenPowerTab}
            onOpenTemplates={openTemplateModal}
            onOpenQuickTemplate={() => setIsQuickTemplateModalOpen(true)}
            onOpenBuildingGenerator={openBuildingModal}
            onOpenExport={openExportModal}
            onOpenBomModal={openBomModal}
            onOpenGuide={openGuideModal}
            onOpenQuickTour={handleOpenQuickTour}
            onOpenAbout={handleOpenAbout}
            onAddRack={handleAddStandardRack}
            onNewProject={handleNewProject}
            onOpenExcelImport={openExcelTreeModal}
            onOpenJsonImport={handleOpenJsonOrPackageImport}
            onOpenPackageImport={handleOpenJsonOrPackageImport}
            isDarkMode={store.project.settings.isDarkMode}
            onToggleTheme={handleToggleTheme}
            is3DView={viewport.is3DView}
            onToggle3DView={actions.handleToggle3D}
            isAiChatOpen={isAiChatOpen}
            onToggleAiChat={isAiAvailable ? handleToggleAiChat : undefined}
            onAutoRouteAllCables={actions.handleAutoRouteAllCables}
            onAutoLayerDevices={actions.handleAutoLayerDevices}
            onOpenCommandPalette={handleOpenCommandPalette}
            onOpenShortcuts={openShortcutsModal}
            onExportA4Pdf={handleExportA4PdfAction}
            onOpenDirectory={openDirectoryModal}
            isReadOnlyMode={isReadOnlyMode}
            layoutTier={layout.layoutTier}
            onShowToast={handleShowToast2800}
            onToggleLeftDrawer={handleToggleLeftDrawer}
            onToggleRightDrawer={handleToggleRightDrawer}
            workspaceMode={cad.workspaceMode}
            hasCadDocument={Boolean(cad.cadDoc)}
            cadDocName={cad.cadDoc?.name}
            onSwitchWorkspaceMode={cad.setWorkspaceMode}
            onOpenCadImport={() => cad.openImportDialog()}
            onOpenAdmin={openAdminPortal}
            isQuickExporting={isQuickExporting}
            onQuickExportPng={() => void actions.handleQuickExportViewPng()}
            onQuickExportHtmlBoth={() => void actions.handleQuickExportHtmlBoth()}
          />
        )}

        {cad.workspaceMode === 'cad' && cad.cadDoc ? (
          <div className="flex-1 flex overflow-hidden relative">
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-200 text-sm font-medium">
                  Đang khởi động AutoCAD Studio...
                </div>
              }
            >
              <CADWorkspace
                doc={cad.cadDoc}
                canUndo={cad.canUndo}
                canRedo={cad.canRedo}
                undoLabel={cad.undoLabel}
                redoLabel={cad.redoLabel}
                executionLog={cad.executionLog}
                performanceMode={store.project.settings.canvasPerformanceMode}
                persistenceStatus={cad.cadPersistenceStatus}
                onExecuteCommand={cad.executeCadCommand}
                onUndo={cad.undoCad}
                onRedo={cad.redoCad}
                onUpdateDocumentSettings={cad.updateCadDocumentSettings}
                onAutoFitUnderlay={cad.autoFitUnderlayToProject}
                onOpenImportDialog={() => cad.openImportDialog()}
                onSaveSnapshot={() => void cad.saveCadRevision()}
                onApplyToNetworkDesign={cad.applyToNetworkDesign}
              />
            </Suspense>
          </div>
        ) : (
        <>
        {/* 1b. QUICK ACCESS BAR */}
        {!isZenMode && layout.layoutTier !== 'narrow' && (
          <ConnectedQuickAccessBar
            project={store.project}
            keymap={keymap}
            canUndo={store.historyIndex > 0}
            canRedo={store.historyIndex < store.history.length - 1}
            hasUnsavedChanges={store.hasUnsavedChanges}
            isSaving={store.isSaving}
            is3DView={viewport.is3DView}
            is3DDragLocked={viewport.is3DDragLocked}
            isReadOnlyMode={isReadOnlyMode}
            recentActions={recentActions}
            onSetTool={store.setActiveTool}
            onToggleMeasurements={() => store.updateSettings({ showMeasurements: store.project.settings.showMeasurements === false })}
            onUndo={actions.handleUndo}
            onRedo={actions.handleRedo}
            onSaveNow={actions.handleSaveNow}
            onAddDeviceFocus={handleFocusDeviceLibrary}
            onOpenExcelTree={openExcelTreeModal}
            onAutoRouteAllCables={actions.handleAutoRouteAllCables}
            onAutoAssignIps={handleAutoAssignIpsPreserve}
            onAddRack={handleAddStandardRack}
            onOpenPowerTab={handleOpenPowerTab}
            onGenerateLegend={actions.handleGenerateLegend}
            onToggleCoverageOverlay={handleToggleCoverageOverlay}
            onToggleReadOnly={handleToggleReadOnly}
            onAutoLayerDevices={actions.handleAutoLayerDevices}
            onReplayRecentAction={actions.replayRecentAction}
            onClearRecentActions={handleClearRecentActions}
            experienceMode={store.project.settings.experienceMode ?? 'advanced'}
            onToggleExperienceMode={mode => {
              store.updateSettings({ experienceMode: mode });
              showToast(
                mode === 'basic'
                  ? 'Đã bật chế độ Cơ bản: chỉ hiển thị thao tác vẽ & cấu hình thiết yếu.'
                  : 'Đã bật chế độ Kỹ sư: mở đầy đủ công cụ IP/VLAN, PoE/UPS & Tủ Rack.',
                'info',
                2200
              );
            }}
          />
        )}

        {/* MAIN WORKSPACE CONTAINER (Adaptive 3-Tier Layout) */}
        <div className="flex-1 flex overflow-hidden relative">
          {!isZenMode && layout.layoutTier === 'wide' && (
            <>
              <LeftLibrary
                project={store.project}
                is3DView={viewport.is3DView}
                is3DDragLocked={viewport.is3DDragLocked}
                isReadOnlyMode={isReadOnlyMode}
                experienceMode={store.project.settings.experienceMode ?? 'advanced'}
                onSetTool={store.setActiveTool}
                onAddDevice={handleAddDeviceAt}
                onAddCustomDevice={handleAddCustomDeviceAt}
                onAddTextNode={handleAddTextNodeAt}
                onAddShapeNode={handleAddShapeNodeAt}
                onGenerateLegend={actions.handleGenerateLegend}
                onAddRack={handleAddIdfRack}
                onPlaceExistingAsset={handlePlaceExistingAssetAt}
                onDragPresetChange={setDraggedPresetName}
                canvasCenter={LEFT_LIBRARY_LIVE_CENTER}
                widthPx={layout.leftWidth}
                isCollapsed={isLeftCollapsed}
                onToggleCollapse={setIsLeftCollapsed}
              />
              {!isLeftCollapsed && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Kéo đổi chiều rộng thư viện"
                  onPointerDown={e => startSplitterDrag('left', e)}
                  className="w-1.5 h-full cursor-col-resize hover:bg-blue-500/40 active:bg-blue-600/60 transition-colors shrink-0 no-print z-10"
                />
              )}
            </>
          )}

          {!isZenMode && layout.layoutTier !== 'wide' && layout.activeDrawer === 'library' && (
            <>
              <div
                className={`fixed inset-0 z-30 pointer-events-none transition-opacity duration-150 no-print ${
                  draggedPresetName ? 'opacity-0' : 'bg-black/15'
                }`}
                aria-hidden="true"
              />
              <div
                ref={libraryOverlayRef}
                className={`fixed inset-y-0 left-0 z-40 pt-safe pb-safe shadow-2xl transition-all duration-150 no-print ${
                  draggedPresetName ? 'pointer-events-none opacity-20 -translate-x-2' : ''
                }`}
              >
                <LeftLibrary
                  project={store.project}
                  is3DView={viewport.is3DView}
                  is3DDragLocked={viewport.is3DDragLocked}
                  isReadOnlyMode={isReadOnlyMode}
                  experienceMode={store.project.settings.experienceMode ?? 'advanced'}
                  onSetTool={store.setActiveTool}
                  onAddDevice={handleDrawerAddDeviceAt}
                  onAddCustomDevice={handleDrawerAddCustomDeviceAt}
                  onAddTextNode={handleDrawerAddTextNodeAt}
                  onAddShapeNode={handleDrawerAddShapeNodeAt}
                  onGenerateLegend={handleDrawerGenerateLegend}
                  onAddRack={handleDrawerAddIdfRack}
                  onPlaceExistingAsset={handleDrawerPlaceExistingAssetAt}
                  onDragPresetChange={setDraggedPresetName}
                  canvasCenter={LEFT_LIBRARY_LIVE_CENTER}
                  widthPx={248}
                  isOverlayDrawer
                  onCloseDrawer={handleCloseLibraryDrawer}
                />
              </div>
            </>
          )}

          {/* CENTRAL DESIGN CANVAS */}
          <main ref={canvasHostRef} className="flex-1 h-full relative overflow-hidden bg-[#F1F5F9] dark:bg-[#0B1120]">
            {toast && (
              <div
                role="status"
                aria-live="polite"
                data-testid="app-toast"
                className={`absolute top-14 right-4 z-40 px-3.5 py-2 rounded-lg text-white text-xs font-semibold shadow-lg transition-all no-print select-text ${
                  toast.type === 'error'
                    ? 'bg-rose-600'
                    : toast.type === 'success'
                    ? 'bg-emerald-600'
                    : 'bg-blue-600'
                }`}
              >
                {toast.text}
              </div>
            )}

            {viewport.is3DView ? (
              <ErrorBoundary
                variant="region"
                regionLabel="Khung hiển thị 3D"
                onReset={() => viewport.setMode('2d')}
              >
                <ConnectedNetwork3DScene
                  register3DHandle={viewport.register3DHandle}
                  project={store.project}
                  isReadOnlyMode={isReadOnlyMode}
                  isSceneDragLocked={viewport.is3DDragLocked}
                  draggedPresetName={draggedPresetName}
                  view3DOptions={viewport.view3DOptions}
                  onChangeView3DOptions={viewport.setView3DOptions}
                  onContextLostChange={viewport.setIs3DContextLost}
                  onSelect={store.selectItem}
                  onSetTool={store.setActiveTool}
                  onToggleNodeLock={store.toggleNodeLock}
                  onUpdateNode={store.updateNode}
                  onAddCable={store.addCable}
                  onUpdateCable={store.updateCable}
                  onAutoRouteCable={actions.handleAutoRouteCable}
                  onAutoRouteAllCables={actions.handleAutoRouteAllCables}
                  onDeleteCable={store.deleteCable}
                  onBeginDragSnapshot={store.beginDragSnapshot}
                  onMoveNodesTransient={store.moveNodesTransient}
                  onSnapNodesAndCommitDrag={store.snapNodesAndCommitDrag}
                  onRotateNodesTransient={store.rotateNodesTransient}
                  onRotateNodes={store.rotateNodes}
                  onMirrorNodes={store.mirrorNodes}
                  onUpdateWifiCoverageTransient={store.updateWifiCoverageTransient}
                  onUpdateWifiCoverage={store.updateWifiCoverage}
                  onUpdateCameraFovTransient={store.updateCameraFovTransient}
                  onUpdateCameraFov={store.updateCameraFov}
                  onToggleSceneDragLocked={() => viewport.setIs3DDragLocked(v => !v)}
                  onUpdateSettings={store.updateSettings}
                  onDropDevice={handleDropDevice}
                  onDropDeviceIntoRack={handleDropDeviceIntoRack}
                  onOpenDeepInspect={handleOpenDeepInspectById}
                  onExit3D={() => viewport.setMode('2d')}
                  onSetActiveFloor={store.setActiveFloor}
                  onSetActiveFloorId={store.setActiveFloorId}
                  onCloneFloor={store.cloneFloor}
                  cadUnderlayDoc={cad.cadDoc}
                />
              </ErrorBoundary>
            ) : (
              <ErrorBoundary variant="region" regionLabel="Bản vẽ 2D">
                <ConnectedDesignCanvas
                  project={store.project}
                  draggedPresetName={draggedPresetName}
                  isReadOnlyMode={isReadOnlyMode}
                  onSelect={store.selectItem}
                  onToggleNodeSelection={store.toggleNodeSelection}
                  onSelectMultipleNodes={store.selectMultipleNodes}
                  onBeginDragSnapshot={store.beginDragSnapshot}
                  onMoveNodesTransient={store.moveNodesTransient}
                  onSnapNodesAndCommitDrag={store.snapNodesAndCommitDrag}
                  onMoveNode={store.moveNode}
                  onResizeNodeTransient={store.resizeNodeTransient}
                  onSnapNodeResizeAndCommit={store.snapNodeResizeAndCommit}
                  onMoveRoomTransient={store.moveRoomTransient}
                  onResizeRoomTransient={store.resizeRoomTransient}
                  onSnapRoomAndCommit={store.snapRoomAndCommit}
                  onUpdateRoom={store.updateRoom}
                  onDuplicateRoom={store.duplicateRoom}
                  onUpdateNode={store.updateNode}
                  onSetNodeIconOrLogo={store.setNodeIconOrLogo}
                  onDuplicateNodes={store.duplicateNodes}
                  onSmartCopyPasteNodes={store.smartCopyPasteNodes}
                  onCopyNodesToClipboard={store.copyNodesToClipboard}
                  onToggleNodeLock={store.toggleNodeLock}
                  onToggleNodeVisibility={store.toggleNodeVisibility}
                  onAddTextNode={handleAddTextNodeAt}
                  onSetTool={store.setActiveTool}
                  onAddCable={store.addCable}
                  onUpdateCableControlPoints={store.updateCableControlPointsTransient}
                  onUpdateCable={store.updateCable}
                  onSetCableColor={store.setCableColor}
                  onReconnectCableEndpoint={store.reconnectCableEndpoint}
                  onSetConnectingSource={store.setConnectingSource}
                  onPanChange={store.setPan}
                  onZoomChange={store.setZoom}
                  onOpenDeepInspect={handleOpenDeepInspectById}
                  onAddRoom={store.addRoom}
                  onAddCableTray={store.addCableTray}
                  onMoveCableTrayVertexTransient={store.moveCableTrayVertexTransient}
                  onMoveCableTrayTransient={store.moveCableTrayTransient}
                  onSnapCableTrayAndCommit={store.snapCableTrayAndCommit}
                  onDeleteSelected={actions.handleDeleteSelected}
                  onDropDevice={handleDropDevice}
                  onDropDeviceIntoRack={handleDropDeviceIntoRack}
                  onAssignDeviceToRackSlot={store.assignDeviceToRackSlot}
                  onRemoveDeviceFromRackSlot={store.removeDeviceFromRackSlot}
                  onUpdateSettings={store.updateSettings}
                  onUpdateWifiCoverageRadiusTransient={store.updateWifiCoverageRadiusTransient}
                  onUpdateWifiCoverageTransient={store.updateWifiCoverageTransient}
                  onUpdateCameraFovTransient={store.updateCameraFovTransient}
                  onRotateNodesTransient={store.rotateNodesTransient}
                  onRotateNodes={store.rotateNodes}
                  onMirrorNodes={store.mirrorNodes}
                  onResizeLegendToFit={store.resizeLegendToFit}
                  onAutoRouteCable={actions.handleAutoRouteCable}
                  onOpenCommandPalette={handleOpenCommandPalette}
                  onOpenTemplates={openTemplateModal}
                  onAddQuickDevice={handleAddQuickDevice}
                  onOpenBuildingGenerator={openBuildingModal}
                  onSetActiveFloor={store.setActiveFloor}
                  onCloneFloor={store.cloneFloor}
                  onNudgeNodes={store.nudgeNodes}
                  showMinimap={showMinimap}
                  onToggleMinimap={() => setShowMinimap(v => !v)}
                  showBgMenu={showBgMenu}
                  onSetShowBgMenu={setShowBgMenu}
                  cadUnderlayDoc={cad.cadDoc}
                  onFitAllFloors={actions.handleUserFitAllFloors}
                  onOpenCalibrationSettings={handleOpenCalibrationSettings}
                  onAddMeasurementAnnotation={store.addMeasurementAnnotation}
                  onUpdateMeasurementAnnotation={store.updateMeasurementAnnotation}
                  onDeleteMeasurementAnnotation={store.deleteMeasurementAnnotation}
                  onClearMeasurementAnnotations={store.clearMeasurementAnnotations}
                />
              </ErrorBoundary>
            )}

            <ConnectedViewportController
              containerRef={canvasHostRef}
              project={store.project}
              isReadOnlyMode={isReadOnlyMode}
              isZenMode={isZenMode}
              onToggleZenMode={() => setIsZenMode(v => !v)}
              isAiAvailable={isAiAvailable}
              isAiChatOpen={isAiChatOpen}
              onToggleAiChat={isAiAvailable ? handleToggleAiChat : undefined}
              isQuickExporting={isQuickExporting}
              onQuickExportPng={() => void actions.handleQuickExportViewPng()}
              showBgMenu={showBgMenu}
              onToggleBgMenu={() => setShowBgMenu(v => !v)}
              onCloseBgMenu={() => setShowBgMenu(false)}
              showMinimap={showMinimap}
              onToggleMinimap={() => setShowMinimap(v => !v)}
              onToggleLayerVisibility={store.toggleLayerVisibility}
              onToggleLayerLock={store.toggleLayerLock}
              onSelectLayerObjects={actions.handleSelectLayerObjects}
              onAutoLayerDevices={actions.handleAutoLayerDevices}
              onToggleAutoLayering={() =>
                store.updateSettings({
                  autoLayeringEnabled: !store.project.settings.autoLayeringEnabled
                })
              }
              onUpdateSettings={store.updateSettings}
              onOpenMobileLayers={() => layout.setActiveDrawer('layers')}
              cadDocument={cad.cadDoc}
              onToggleCadUnderlayEnabled={cad.toggleCadUnderlayEnabled}
              onChangeCadUnderlayOpacity={cad.changeCadUnderlayOpacity}
              onToggleCadUnderlay3D={cad.toggleCadUnderlay3D}
              onToggleCadLayerVisible={cad.toggleCadLayerVisibility}
              onToggleCadLayerLocked={cad.toggleCadLayerLocked}
              onLockAllCadLayers={cad.lockAllCadFloorplanLayers}
              onSyncScaleFromCad={cad.syncScaleToNetworkProject}
              onOpenCadStudio={() => cad.setWorkspaceMode('cad')}
              onFitAllFloors={actions.handleUserFitAllFloors}
            />
          </main>

          {/* WIDE TIER: Resizable Docked Right Properties Panel */}
          {!isZenMode && layout.layoutTier === 'wide' && (
            <>
              {!isPropertiesCollapsed && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Kéo đổi chiều rộng bảng thuộc tính"
                  onPointerDown={e => startSplitterDrag('right', e)}
                  className="w-1.5 h-full cursor-col-resize hover:bg-blue-500/40 active:bg-blue-600/60 transition-colors shrink-0 no-print z-10"
                />
              )}
              <div
                style={{ width: isPropertiesCollapsed ? 48 : layout.rightWidth }}
                className="h-full shrink-0 transition-[width] duration-150 no-print"
              >
                <ErrorBoundary variant="region" regionLabel="Bảng thuộc tính">
                  <ConnectedPropertiesPanel
                    sharedProps={sharedPropertiesPanelProps}
                    isCollapsed={isPropertiesCollapsed}
                    onToggleCollapse={handleTogglePropertiesCollapse}
                    autoOpenOnSelection
                    onAutoExpand={handleExpandProperties}
                  />
                </ErrorBoundary>
              </div>
            </>
          )}

          {/* MEDIUM TIER: Slide-Over Properties Drawer */}
          {!isZenMode && layout.layoutTier === 'medium' && layout.activeDrawer === 'properties' && (
            <>
              <div
                onClick={() => layout.setActiveDrawer('none')}
                className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] no-print"
                aria-hidden="true"
              />
              <div className="fixed inset-y-0 right-0 z-40 w-[min(440px,94vw)] h-full shadow-2xl pt-safe pb-safe transition-[width] duration-150 no-print">
                <ErrorBoundary variant="region" regionLabel="Bảng thuộc tính">
                  <ConnectedPropertiesPanel
                    sharedProps={sharedPropertiesPanelProps}
                    isCollapsed={false}
                    onToggleCollapse={() => layout.setActiveDrawer('none')}
                    onClosePanel={() => layout.setActiveDrawer('none')}
                  />
                </ErrorBoundary>
              </div>
            </>
          )}

          {/* NARROW TIER: Mobile Unified Layer Sheet */}
          {!isZenMode && layout.layoutTier === 'narrow' && layout.activeDrawer === 'layers' && (
            <>
              <div
                onClick={() => layout.setActiveDrawer('none')}
                className="fixed inset-0 z-30 bg-black/40 no-print"
                aria-hidden="true"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Lớp hiển thị bản vẽ"
                className="fixed inset-x-0 bottom-[68px] z-40 mx-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 max-h-[80dvh] flex flex-col overflow-hidden no-print"
              >
                <LayerPanel
                  variant="sheet"
                  project={store.project}
                  is3DView={viewport.is3DView}
                  isReadOnlyMode={isReadOnlyMode}
                  onToggleLayerVisibility={store.toggleLayerVisibility}
                  onToggleLayerLock={store.toggleLayerLock}
                  onSelectLayerObjects={actions.handleSelectLayerObjects}
                  onAutoLayerDevices={actions.handleAutoLayerDevices}
                  onToggleAutoLayering={() =>
                    store.updateSettings({
                      autoLayeringEnabled: !store.project.settings.autoLayeringEnabled
                    })
                  }
                  onUpdateSettings={store.updateSettings}
                  view3DOptions={viewport.view3DOptions}
                  onChangeView3DOptions={viewport.setView3DOptions}
                  onClose={() => layout.setActiveDrawer('none')}
                  cadDocument={cad.cadDoc}
                  onToggleCadUnderlayEnabled={cad.toggleCadUnderlayEnabled}
                  onChangeCadUnderlayOpacity={cad.changeCadUnderlayOpacity}
                  onToggleCadUnderlay3D={cad.toggleCadUnderlay3D}
                  onToggleCadLayerVisible={cad.toggleCadLayerVisibility}
                  onToggleCadLayerLocked={cad.toggleCadLayerLocked}
                  onLockAllCadLayers={cad.lockAllCadFloorplanLayers}
                  onSyncScaleFromCad={cad.syncScaleToNetworkProject}
                  onOpenCadStudio={() => cad.setWorkspaceMode('cad')}
                />
              </div>
            </>
          )}

          {/* NARROW TIER: Mobile "Vẽ" Tools Drawer */}
          {!isZenMode && layout.layoutTier === 'narrow' && narrowSubDrawer === 'draw' && (
            <ConnectedNarrowDrawDrawer
              is3DView={viewport.is3DView}
              is3DDragLocked={viewport.is3DDragLocked}
              isReadOnlyMode={isReadOnlyMode}
              keymap={keymap}
              rackCount={store.project.racks.length}
              getCanvasCenter={actions.getCanvasCenter}
              onSetTool={store.setActiveTool}
              onAddRack={store.addRack}
              onRecordAddRack={() => recordAction('add_rack')}
              onGenerateLegend={store.generateOrUpdateLegendNode}
              onClose={() => setNarrowSubDrawer('none')}
              onShowToast={showToast}
            />
          )}

          {/* NARROW TIER: Mobile "Khác" Menu Drawer */}
          {!isZenMode && layout.layoutTier === 'narrow' && narrowSubDrawer === 'more' && (
            <>
              <div
                onClick={() => setNarrowSubDrawer('none')}
                className="fixed inset-0 z-30 bg-black/40 no-print"
                aria-hidden="true"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Tính năng & Hồ sơ dự án"
                className="fixed inset-x-0 bottom-[68px] z-40 mx-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 space-y-2.5 max-h-[68dvh] overflow-y-auto no-print"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    Dự án &amp; Công cụ khác
                  </span>
                  <button
                    type="button"
                    onClick={() => setNarrowSubDrawer('none')}
                    aria-label="Đóng menu khác"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                    Chế độ thiết kế
                  </label>
                  <select
                    value={store.project.activeMode}
                    onChange={e => {
                      store.setDesignMode(e.target.value as DesignMode);
                      setNarrowSubDrawer('none');
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    {DESIGN_MODE_GROUPS.map(group => (
                      <optgroup key={group.id} label={group.label}>
                        {DESIGN_MODES.filter(m => m.group === group.id).map(m => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsBomModalOpen(true);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <ClipboardList className="w-4 h-4 text-[#155EEF]" />
                    <span>Vật tư (BOM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsAuditModalOpen(true);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#155EEF]" />
                    <span>Kiểm tra ({auditReport.issues.length})</span>
                  </button>
                  {viewport.is3DView && (
                    <button
                      type="button"
                      onClick={() => {
                        viewport.setIs3DDragLocked(v => !v);
                      }}
                      aria-pressed={!viewport.is3DDragLocked}
                      aria-label={viewport.is3DDragLocked ? 'Mở khóa kéo thả 3D' : 'Khóa kéo thả 3D'}
                      className={`col-span-2 px-3 py-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold ${
                        viewport.is3DDragLocked
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                          : 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {viewport.is3DDragLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      <span>{viewport.is3DDragLocked ? 'Khóa kéo 3D (Nhấn mở khóa)' : 'Đã mở khóa kéo thả 3D'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      actions.handleToggle3D();
                    }}
                    aria-pressed={viewport.is3DView}
                    aria-label="Chuyển đổi 2D / 3D"
                    className="col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center gap-2 text-xs font-mono"
                  >
                    <Cuboid className="w-4 h-4 text-[#155EEF] dark:text-blue-400" />
                    <span className={!viewport.is3DView ? 'font-bold text-[#155EEF] dark:text-blue-400 opacity-100' : 'text-slate-400 opacity-45'}>
                      2D
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">/</span>
                    <span className={viewport.is3DView ? 'font-bold text-[#155EEF] dark:text-blue-400 opacity-100' : 'text-slate-400 opacity-45'}>
                      3D
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsExportModalOpen(true);
                    }}
                    className="col-span-2 px-3 py-2.5 rounded-xl bg-[#155EEF] text-white flex items-center justify-center gap-2 text-xs font-semibold"
                  >
                    <Download className="w-4 h-4" />
                    <span>Xuất hồ sơ bản vẽ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsProjectHubOpen(true);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <FolderKanban className="w-4 h-4 text-slate-500" />
                    <span>Trung tâm dự án</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsTemplateModalOpen(true);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <FolderOpen className="w-4 h-4 text-slate-500" />
                    <span>Thư viện mẫu</span>
                  </button>
                  {!viewport.is3DView && (
                    <button
                      type="button"
                      onClick={() => {
                        setNarrowSubDrawer('none');
                        layout.setActiveDrawer('layers');
                      }}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <Layers className="w-4 h-4 text-slate-500" />
                      <span>Lớp hiển thị</span>
                    </button>
                  )}
                  {store.project.floors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNarrowSubDrawer('none');
                        actions.handleUserFitAllFloors();
                      }}
                      className="col-span-2 px-3 py-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 flex items-center justify-center gap-2 text-xs font-semibold text-[#155EEF] dark:text-blue-300"
                    >
                      <Compass className="w-4 h-4" />
                      <span>Vừa tất cả các tầng ({store.project.floors.length} tầng)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextMode =
                        (store.project.settings.experienceMode ?? 'advanced') === 'basic'
                          ? 'advanced'
                          : 'basic';
                      store.updateSettings({ experienceMode: nextMode });
                      setNarrowSubDrawer('none');
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#155EEF]" />
                    <span>
                      {(store.project.settings.experienceMode ?? 'advanced') === 'basic'
                        ? 'Chế độ: Cơ bản'
                        : 'Chế độ: Kỹ sư'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      store.updateSettings({ isDarkMode: !store.project.settings.isDarkMode });
                      setNarrowSubDrawer('none');
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {store.project.settings.isDarkMode ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-slate-500" />
                    )}
                    <span>{store.project.settings.isDarkMode ? 'Giao diện Sáng' : 'Giao diện Tối'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsQuickTourOpen(true);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-[#155EEF] dark:text-blue-400"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Hướng dẫn 60s</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNarrowSubDrawer('none');
                      setIsAboutModalOpen(true);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <Info className="w-4 h-4 text-[#155EEF]" />
                    <span>Giới thiệu v{APP_VERSION}</span>
                  </button>
                  {isFeedbackFormConfigured() ? (
                    <a
                      href={buildFeedbackFormUrl({ activeMode: store.project.activeMode }) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => {
                        if (!isOnline) {
                          e.preventDefault();
                          showToast('Cần kết nối Internet để mở biểu mẫu góp ý trực tuyến.', 'info');
                        }
                        setNarrowSubDrawer('none');
                      }}
                      className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center gap-2 text-xs font-semibold text-[#155EEF] dark:text-blue-400"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                      <span>Gửi góp ý sản phẩm</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center gap-2 text-xs font-medium text-slate-400 cursor-not-allowed"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                      <span>Góp ý</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* NARROW TIER: 3-Snap Draggable Bottom Sheet for Properties */}
          <ConnectedNarrowPropertiesSheet
            visible={!isZenMode && layout.layoutTier === 'narrow'}
            bottomSheetSnap={layout.bottomSheetSnap}
            setBottomSheetSnap={layout.setBottomSheetSnap}
            sharedPropertiesProps={sharedPropertiesPanelProps}
          />

          {/* Lazy-Loaded AI Engineering Assistant */}
          {isAiChatOpen && isAiAvailable && (
            <Suspense fallback={null}>
              <NetworkAssistantChat
                project={store.project}
                isOpen={isAiChatOpen}
                onClose={() => setIsAiChatOpen(false)}
              />
            </Suspense>
          )}
        </div>

        {/* WIDE & MEDIUM TIERS: Desktop Status Bar */}
        {!isZenMode && (
          <ConnectedStatusBar
            project={store.project}
            is3DView={viewport.is3DView}
            lastSavedAt={store.lastSavedAt}
            hasUnsavedChanges={store.hasUnsavedChanges}
            isSaving={store.isSaving}
            storageError={store.storageError}
            auditIssueCount={auditReport.issues.length}
            onOpenAudit={openAuditModal}
            onOpenAbout={handleOpenAbout}
            onToggleSnap={actions.handleToggleSnap}
            onToggleGrid={actions.handleToggleGrid}
          />
        )}

        {/* NARROW TIER: 4-Tab Mobile Bottom Navigation Bar */}
        {!isZenMode && layout.layoutTier === 'narrow' && (
          <div className="px-2 pb-2.5 pt-1 bg-[#F1F5F9] dark:bg-[#0B1120] shrink-0 z-40 pb-safe no-print">
            <nav
              aria-label="Thanh điều hướng nhanh"
              className="h-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md grid grid-cols-4 items-center overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  layout.setActiveDrawer('none');
                  layout.setBottomSheetSnap('collapsed');
                  setNarrowSubDrawer(d => (d === 'draw' ? 'none' : 'draw'));
                }}
                aria-label="Công cụ vẽ"
                aria-pressed={narrowSubDrawer === 'draw'}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  narrowSubDrawer === 'draw'
                    ? 'text-[#155EEF] dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <PenTool className="w-4 h-4" />
                <span>Vẽ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setNarrowSubDrawer('none');
                  layout.setBottomSheetSnap('collapsed');
                  layout.setActiveDrawer(d => (d === 'library' ? 'none' : 'library'));
                }}
                aria-label="Thêm thiết bị từ thư viện"
                aria-pressed={layout.activeDrawer === 'library'}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  layout.activeDrawer === 'library'
                    ? 'text-[#155EEF] dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <PlusSquare className="w-4 h-4" />
                <span>Thêm</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setNarrowSubDrawer('none');
                  layout.setActiveDrawer('none');
                  layout.setBottomSheetSnap(s => (s === 'collapsed' ? 'half' : 'collapsed'));
                }}
                aria-label="Mở bảng thuộc tính"
                aria-pressed={layout.bottomSheetSnap !== 'collapsed'}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  layout.bottomSheetSnap !== 'collapsed'
                    ? 'text-[#155EEF] dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Thuộc tính</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  layout.setActiveDrawer('none');
                  layout.setBottomSheetSnap('collapsed');
                  setNarrowSubDrawer(d => (d === 'more' ? 'none' : 'more'));
                }}
                aria-label="Kiểm tra, Xuất và Dự án"
                aria-pressed={narrowSubDrawer === 'more'}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-xs font-semibold relative ${
                  narrowSubDrawer === 'more'
                    ? 'text-[#155EEF] dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" />
                <span>Khác</span>
                {auditReport.issues.length > 0 && (
                  <span className="absolute top-1 right-4 w-2 h-2 rounded-full bg-rose-600" />
                )}
              </button>
            </nav>
          </div>
        )}
        </>
        )}

        <ErrorBoundary variant="region" regionLabel="Hộp thoại hệ thống">
          <WorkspaceModals
            store={store}
            viewport={viewport}
            layout={layout}
            cad={cad}
            keymap={keymap}
            updateShortcut={updateShortcut}
            swapShortcuts={swapShortcuts}
            resetSingleShortcut={resetSingleShortcut}
            resetShortcuts={resetShortcuts}
            isReadOnlyMode={isReadOnlyMode}
            isAiAvailable={isAiAvailable}
            recentActions={recentActions}
            deepInspectRackView={deepInspectRackView}
            packagePreview={packagePreview}
            setPackagePreview={setPackagePreview}
            isBuildingModalOpen={isBuildingModalOpen}
            setIsBuildingModalOpen={setIsBuildingModalOpen}
            isTemplateModalOpen={isTemplateModalOpen}
            setIsTemplateModalOpen={setIsTemplateModalOpen}
            isExportModalOpen={isExportModalOpen}
            setIsExportModalOpen={setIsExportModalOpen}
            isBomModalOpen={isBomModalOpen}
            setIsBomModalOpen={setIsBomModalOpen}
            bomInitialTab={bomInitialTab}
            isGuideModalOpen={isGuideModalOpen}
            setIsGuideModalOpen={setIsGuideModalOpen}
            isProjectHubOpen={isProjectHubOpen}
            setIsProjectHubOpen={setIsProjectHubOpen}
            isAuditModalOpen={isAuditModalOpen}
            setIsAuditModalOpen={setIsAuditModalOpen}
            isCommandPaletteOpen={isCommandPaletteOpen}
            setIsCommandPaletteOpen={setIsCommandPaletteOpen}
            isShortcutModalOpen={isShortcutModalOpen}
            setIsShortcutModalOpen={setIsShortcutModalOpen}
            isDirectoryOpen={isDirectoryOpen}
            setIsDirectoryOpen={setIsDirectoryOpen}
            isQuickTourOpen={isQuickTourOpen}
            setIsQuickTourOpen={setIsQuickTourOpen}
            isAboutModalOpen={isAboutModalOpen}
            setIsAboutModalOpen={setIsAboutModalOpen}
            isExcelTreeModalOpen={isExcelTreeModalOpen}
            setIsExcelTreeModalOpen={setIsExcelTreeModalOpen}
            isQuickTemplateModalOpen={isQuickTemplateModalOpen}
            setIsQuickTemplateModalOpen={setIsQuickTemplateModalOpen}
            templateCatalogRefreshKey={templateCatalogRefreshKey}
            setTemplateCatalogRefreshKey={setTemplateCatalogRefreshKey}
            showWhatsNewModal={showWhatsNewModal}
            setShowWhatsNewModal={setShowWhatsNewModal}
            onShowToast={showToast}
            onRecordAction={recordAction}
            onReplayRecentAction={actions.replayRecentAction}
            onOpenBomModal={openBomModal}
            onOpenTemplateModal={openTemplateModal}
            onOpenBuildingModal={openBuildingModal}
            onOpenExcelTreeModal={openExcelTreeModal}
            onOpenExportModal={openExportModal}
            onOpenAuditModal={openAuditModal}
            onOpenDirectoryModal={openDirectoryModal}
            onOpenShortcutsModal={openShortcutsModal}
            onOpenGuideModal={openGuideModal}
            onJumpToNode={actions.handleJumpToNode}
            onNavigateToAuditTarget={actions.handleNavigateToAuditTarget}
            onRequestPackageImport={handleRequestPackageImport}
            onImportScannerFile={handleImportScannerFile}
            onAutoRouteAllCables={actions.handleAutoRouteAllCables}
            onFitToScreen={actions.handleFitToScreen}
            onUserFitToScreen={actions.handleUserFitToScreen}
            onUserFitAllFloors={actions.handleUserFitAllFloors}
            onGenerateLegend={actions.handleGenerateLegend}
            onToggle3D={actions.handleToggle3D}
            onToggleAiChat={handleToggleAiChat}
            onToggleTheme={handleToggleTheme}
            onToggleReadOnly={handleToggleReadOnly}
            onSaveNow={actions.handleSaveNow}
            onQuickExportA4Pdf={actions.handleQuickExportA4Pdf}
            onAutoAssignIpsPreserve={handleAutoAssignIpsPreserve}
            onAutoLayerDevices={actions.handleAutoLayerDevices}
            onDuplicateSelected={actions.handleDuplicateSelected}
            onSelectAll={actions.handleSelectAll}
          />
        </ErrorBoundary>

        <PWAUpdateBanner onBeforeReload={store.flushPendingSave} />
      </div>
    </ErrorBoundary>
  );
}

import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles, X } from 'lucide-react';
import type { ProjectState } from '../../types/infrastructure';
import type { useProjectStore } from '../../store/useProjectStore';
import type { useViewport } from '../../contexts/ViewportContext';
import type { useWorkspaceLayout } from '../../hooks/useWorkspaceLayout';
import type { useCADController } from '../../hooks/useCADController';
import type { ShortcutActionId, ShortcutKeymap } from '../../hooks/useKeyboardShortcuts';
import type { RecentActionEntry } from '../../utils/recentActions';
import type { AuditIssue } from '../../utils/engineeringValidator';
import type { PackagePreviewInspection } from '../../utils/projectPackage';
import type { BomTab } from '../modals/BomStatisticsModal';
import { APP_VERSION, CHANGELOG_HIGHLIGHTS_310, QUICK_TOUR_STORAGE_KEY } from '../../config/appInfo';
import { useUISelector } from '../../store/slices/useUIStateSlice';

const BuildingGeneratorModal = lazy(() =>
  import('../modals/BuildingGeneratorModal').then(m => ({ default: m.BuildingGeneratorModal }))
);
const TemplateGalleryModal = lazy(() =>
  import('../modals/TemplateGalleryModal').then(m => ({ default: m.TemplateGalleryModal }))
);
const ExportModal = lazy(() =>
  import('../modals/ExportModal').then(m => ({ default: m.ExportModal }))
);
const DeepInspectModal = lazy(() =>
  import('../modals/DeepInspectModal').then(m => ({ default: m.DeepInspectModal }))
);
const GuideModal = lazy(() =>
  import('../modals/GuideModal').then(m => ({ default: m.GuideModal }))
);
const ProjectHubModal = lazy(() =>
  import('../modals/ProjectHubModal').then(m => ({ default: m.ProjectHubModal }))
);
const EngineeringAuditModal = lazy(() =>
  import('../modals/EngineeringAuditModal').then(m => ({ default: m.EngineeringAuditModal }))
);
const CommandPaletteModal = lazy(() =>
  import('../modals/CommandPaletteModal').then(m => ({ default: m.CommandPaletteModal }))
);
const ShortcutSettingsModal = lazy(() =>
  import('../modals/ShortcutSettingsModal').then(m => ({ default: m.ShortcutSettingsModal }))
);
const InfrastructureDirectoryModal = lazy(() =>
  import('../modals/InfrastructureDirectoryModal').then(m => ({
    default: m.InfrastructureDirectoryModal
  }))
);
const QuickTourOverlay = lazy(() =>
  import('../modals/QuickTourOverlay').then(m => ({ default: m.QuickTourOverlay }))
);
const PackageImportModal = lazy(() =>
  import('../modals/PackageImportModal').then(m => ({ default: m.PackageImportModal }))
);
const BomStatisticsModal = lazy(() =>
  import('../modals/BomStatisticsModal').then(m => ({ default: m.BomStatisticsModal }))
);
const AboutModal = lazy(() =>
  import('../modals/AboutModal').then(m => ({ default: m.AboutModal }))
);
const ExcelTreeImportModal = lazy(() =>
  import('../modals/ExcelTreeImportModal').then(m => ({ default: m.ExcelTreeImportModal }))
);
const QuickTemplateModal = lazy(() =>
  import('../modals/QuickTemplateModal').then(m => ({ default: m.QuickTemplateModal }))
);
const CADImportDialog = lazy(() =>
  import('../../cad/components/CADImportDialog').then(m => ({ default: m.CADImportDialog }))
);

interface PendingHeavyOp {
  id: number;
  label: string;
  detail?: string;
}

const ModalChunkFallback: React.FC<{
  label: string;
  detail?: string;
  testId?: string;
}> = ({ label, detail, testId = 'modal-chunk-spinner' }) => (
  <div
    role="status"
    aria-live="polite"
    data-testid={testId}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[1px] p-4 no-print"
  >
    <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl flex items-center gap-3 max-w-sm">
      <Loader2 className="w-5 h-5 animate-spin text-[#155EEF] shrink-0" />
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">{label}</div>
        {detail && (
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{detail}</div>
        )}
      </div>
    </div>
  </div>
);

const ConnectedDeepInspectModal: React.FC<{
  store: ReturnType<typeof useProjectStore>;
  initialRackView: '2d' | 'heatmap' | '3d';
}> = React.memo(({ store, initialRackView }) => {
  const deepInspectId = useUISelector(s => s.deepInspectId);
  if (!deepInspectId) return null;
  return (
    <Suspense
      fallback={
        <ModalChunkFallback
          label="Đang tải trình kiểm tra chi tiết Tủ Rack & Cổng..."
          detail="Đang khởi tạo giao diện tủ Rack 2D/3D"
        />
      }
    >
      <DeepInspectModal
        inspectId={deepInspectId}
        project={store.project}
        isOpen={Boolean(deepInspectId)}
        onClose={() => store.setDeepInspectId(null)}
        onUpdateAsset={store.updateDeviceAsset}
        onUpdateRack={store.updateRack}
        onAssignDeviceToRackSlot={store.assignDeviceToRackSlot}
        onRemoveDeviceFromRackSlot={store.removeDeviceFromRackSlot}
        onDropPresetIntoRack={store.addDeviceFromCatalogToRack}
        onUpdateSettings={store.updateSettings}
        initialRackView={initialRackView}
        isDark={Boolean(store.project.settings.isDarkMode)}
      />
    </Suspense>
  );
});

export interface WorkspaceModalsProps {
  store: ReturnType<typeof useProjectStore>;
  viewport: ReturnType<typeof useViewport>;
  layout: ReturnType<typeof useWorkspaceLayout>;
  cad: ReturnType<typeof useCADController>;
  keymap: ShortcutKeymap;
  updateShortcut: (action: ShortcutActionId, combo: string) => void;
  swapShortcuts: (a: ShortcutActionId, b: ShortcutActionId) => void;
  resetSingleShortcut: (action: ShortcutActionId) => void;
  resetShortcuts: () => void;
  isReadOnlyMode: boolean;
  isAiAvailable: boolean;
  recentActions: RecentActionEntry[];
  deepInspectRackView: '2d' | 'heatmap' | '3d';
  packagePreview: PackagePreviewInspection | null;
  setPackagePreview: React.Dispatch<React.SetStateAction<PackagePreviewInspection | null>>;
  isBuildingModalOpen: boolean;
  setIsBuildingModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTemplateModalOpen: boolean;
  setIsTemplateModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isExportModalOpen: boolean;
  setIsExportModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isBomModalOpen: boolean;
  setIsBomModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bomInitialTab: BomTab;
  isGuideModalOpen: boolean;
  setIsGuideModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isProjectHubOpen: boolean;
  setIsProjectHubOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAuditModalOpen: boolean;
  setIsAuditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isShortcutModalOpen: boolean;
  setIsShortcutModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isDirectoryOpen: boolean;
  setIsDirectoryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isQuickTourOpen: boolean;
  setIsQuickTourOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAboutModalOpen: boolean;
  setIsAboutModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isExcelTreeModalOpen: boolean;
  setIsExcelTreeModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isQuickTemplateModalOpen: boolean;
  setIsQuickTemplateModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  templateCatalogRefreshKey: number;
  setTemplateCatalogRefreshKey: React.Dispatch<React.SetStateAction<number>>;
  showWhatsNewModal: boolean;
  setShowWhatsNewModal: React.Dispatch<React.SetStateAction<boolean>>;
  onShowToast: (text: string, type?: 'success' | 'error' | 'info', durationMs?: number) => void;
  onRecordAction: (actionId: RecentActionEntry['id'], customLabel?: string) => void;
  onReplayRecentAction: (entry: RecentActionEntry) => void;
  onOpenBomModal: (tab?: BomTab | unknown) => void;
  onOpenTemplateModal: () => void;
  onOpenBuildingModal: () => void;
  onOpenExcelTreeModal: () => void;
  onOpenExportModal: () => void;
  onOpenAuditModal: () => void;
  onOpenDirectoryModal: () => void;
  onOpenShortcutsModal: () => void;
  onOpenGuideModal: () => void;
  onJumpToNode: (nodeId: string) => void;
  onNavigateToAuditTarget: (targetType: AuditIssue['targetType'], targetId: string) => void;
  onRequestPackageImport: (file: File) => Promise<void>;
  onImportScannerFile: (file: File, options?: { diffMerge?: boolean }) => Promise<void>;
  onAutoRouteAllCables: () => void;
  onFitToScreen: () => void;
  onUserFitToScreen: () => void;
  onUserFitAllFloors: () => void;
  onGenerateLegend: () => void;
  onToggle3D: () => void;
  onToggleAiChat: () => void;
  onToggleTheme: () => void;
  onToggleReadOnly: () => void;
  onSaveNow: () => void;
  onQuickExportA4Pdf: () => Promise<void>;
  onAutoAssignIpsPreserve: () => void;
  onAutoLayerDevices: () => void;
  onDuplicateSelected: () => void;
  onSelectAll: () => void;
}

export const WorkspaceModals: React.FC<WorkspaceModalsProps> = React.memo(props => {
  const {
    store,
    viewport,
    layout,
    cad,
    keymap,
    updateShortcut,
    swapShortcuts,
    resetSingleShortcut,
    resetShortcuts,
    isReadOnlyMode,
    isAiAvailable,
    recentActions,
    deepInspectRackView,
    packagePreview,
    setPackagePreview,
    isBuildingModalOpen,
    setIsBuildingModalOpen,
    isTemplateModalOpen,
    setIsTemplateModalOpen,
    isExportModalOpen,
    setIsExportModalOpen,
    isBomModalOpen,
    setIsBomModalOpen,
    bomInitialTab,
    isGuideModalOpen,
    setIsGuideModalOpen,
    isProjectHubOpen,
    setIsProjectHubOpen,
    isAuditModalOpen,
    setIsAuditModalOpen,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isShortcutModalOpen,
    setIsShortcutModalOpen,
    isDirectoryOpen,
    setIsDirectoryOpen,
    isQuickTourOpen,
    setIsQuickTourOpen,
    isAboutModalOpen,
    setIsAboutModalOpen,
    isExcelTreeModalOpen,
    setIsExcelTreeModalOpen,
    isQuickTemplateModalOpen,
    setIsQuickTemplateModalOpen,
    templateCatalogRefreshKey,
    setTemplateCatalogRefreshKey,
    showWhatsNewModal,
    setShowWhatsNewModal,
    onShowToast,
    onRecordAction,
    onReplayRecentAction,
    onOpenBomModal,
    onOpenTemplateModal,
    onOpenBuildingModal,
    onOpenExcelTreeModal,
    onOpenExportModal,
    onOpenAuditModal,
    onOpenDirectoryModal,
    onOpenShortcutsModal,
    onOpenGuideModal,
    onJumpToNode,
    onNavigateToAuditTarget,
    onRequestPackageImport,
    onImportScannerFile,
    onAutoRouteAllCables,
    onFitToScreen,
    onUserFitToScreen,
    onUserFitAllFloors,
    onGenerateLegend,
    onToggle3D,
    onToggleAiChat,
    onToggleTheme,
    onToggleReadOnly,
    onSaveNow,
    onQuickExportA4Pdf,
    onAutoAssignIpsPreserve,
    onAutoLayerDevices,
    onDuplicateSelected,
    onSelectAll
  } = props;

  const [pendingOps, setPendingOps] = useState<PendingHeavyOp[]>([]);
  const nextOpIdRef = useRef(1);

  const runWithSpinner = useCallback(
    async <T,>(label: string, task: () => Promise<T>, detail?: string): Promise<T> => {
      const id = nextOpIdRef.current++;
      setPendingOps(prev => [...prev, { id, label, detail }]);
      try {
        return await task();
      } finally {
        setPendingOps(prev => prev.filter(op => op.id !== id));
      }
    },
    []
  );

  const handleWrappedPackageImport = useCallback(
    (file: File) =>
      runWithSpinner(
        'Đang đọc và kiểm tra gói dự án...',
        () => onRequestPackageImport(file),
        file.name
      ),
    [onRequestPackageImport, runWithSpinner]
  );

  const handleWrappedScannerImport = useCallback(
    (file: File, options?: { diffMerge?: boolean }) =>
      runWithSpinner(
        'Đang phân tích dữ liệu quét mạng...',
        () => onImportScannerFile(file, options),
        file.name
      ),
    [onImportScannerFile, runWithSpinner]
  );

  const handleWrappedQuickExportPdf = useCallback(
    () =>
      runWithSpinner(
        viewport.is3DView ? 'Đang chụp góc nhìn 3D & xuất PDF A4...' : 'Đang kết xuất bản vẽ PDF A4...',
        () => onQuickExportA4Pdf(),
        'Đang nạp mô-đun PDF và dựng trang kỹ thuật'
      ),
    [onQuickExportA4Pdf, runWithSpinner, viewport.is3DView]
  );

  const activePendingOp = pendingOps[pendingOps.length - 1] ?? null;

  return (
    <>
      {(store.showWelcomeModal || isProjectHubOpen) && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải Trung tâm dự án & Sao lưu..."
              detail="Đang đọc danh sách dự án cục bộ"
            />
          }
        >
          <ProjectHubModal
            isOpen={store.showWelcomeModal || isProjectHubOpen}
            isWelcomeMode={store.showWelcomeModal}
            currentProjectId={store.project.id}
            projectList={store.projectList}
            lastBackupAt={store.lastBackupAt}
            snapshots={store.snapshots}
            lastAutoSnapshotAt={store.lastAutoSnapshotAt}
            onCreateSnapshot={store.createProjectSnapshot}
            onRestoreSnapshot={store.restoreProjectSnapshot}
            onDeleteSnapshot={store.deleteProjectSnapshot}
            onRefreshSnapshots={store.refreshSnapshots}
            onClose={() => {
              setIsProjectHubOpen(false);
              if (store.showWelcomeModal) {
                void store.dismissWelcomeModal();
              }
            }}
            onCreateBlank={name => {
              void runWithSpinner(
                'Đang khởi tạo dự án mới...',
                () =>
                  store.createBlankProject(name).then(() => {
                    onShowToast(`Đã tạo dự án "${name}"`, 'success');
                  }),
                name
              );
            }}
            onOpenTemplates={() => setIsTemplateModalOpen(true)}
            onTrySampleProject={async tplId => {
              await runWithSpinner(
                'Đang nạp dự án mẫu...',
                async () => {
                  await store.loadTemplate(tplId);
                  onShowToast('Đã mở dự án mẫu để trải nghiệm ngay!', 'success');
                  window.requestAnimationFrame(() => onFitToScreen());
                },
                tplId
              );
            }}
            onOpenExcelImport={onOpenExcelTreeModal}
            onSwitchProject={id => {
              void runWithSpinner('Đang chuyển sang dự án đã chọn...', () => store.switchProject(id));
            }}
            onDuplicateCurrent={() => {
              void runWithSpinner('Đang nhân bản dự án hiện tại...', () =>
                store.duplicateProject().then(() => {
                  onShowToast('Đã nhân bản dự án hiện tại!', 'success');
                })
              );
            }}
            onRenameProject={store.renameProject}
            onDuplicateProjectById={id =>
              runWithSpinner('Đang nhân bản dự án...', () => store.duplicateProjectById(id))
            }
            onExportProjectJsonById={id =>
              runWithSpinner('Đang xuất tệp JSON dự án...', () => store.exportProjectJsonById(id))
            }
            onTrashProject={id => {
              void store.trashProject(id);
            }}
            onRestoreProject={id => {
              void store.restoreProject(id);
            }}
            onDeletePermanently={id => {
              void store.deleteProjectPermanently(id);
            }}
            onImportProjectJson={store.importValidatedProject}
            onRequestPackageImport={handleWrappedPackageImport}
            onImportScannerFile={handleWrappedScannerImport}
            onRecordFullBackup={store.recordFullBackup}
            onOpenGuide={onOpenGuideModal}
            onOpenAbout={() => setIsAboutModalOpen(true)}
          />
        </Suspense>
      )}

      {isAuditModalOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải Kiểm tra kỹ thuật & Quy hoạch IP/VLAN..."
              detail="Đang phân tích xung đột IP, VLAN & tải PoE"
            />
          }
        >
          <EngineeringAuditModal
            isOpen={isAuditModalOpen}
            project={store.project}
            onClose={() => setIsAuditModalOpen(false)}
            onNavigateToTarget={onNavigateToAuditTarget}
          />
        </Suspense>
      )}

      {isBuildingModalOpen && (
        <Suspense
          fallback={<ModalChunkFallback label="Đang tải Trình tạo tòa nhà nhiều tầng..." />}
        >
          <BuildingGeneratorModal
            existingBuilding={store.project.buildings[0]}
            isOpen={isBuildingModalOpen}
            onClose={() => setIsBuildingModalOpen(false)}
            onGenerate={store.generateOrUpdateBuilding}
          />
        </Suspense>
      )}

      {isTemplateModalOpen && !isQuickTemplateModalOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải Thư viện mẫu thiết kế..."
              detail="Đang chuẩn bị danh mục mẫu LAN/WAN, Rack & CCTV"
            />
          }
        >
          <TemplateGalleryModal
            isOpen={isTemplateModalOpen && !isQuickTemplateModalOpen}
            onClose={() => setIsTemplateModalOpen(false)}
            currentProject={store.project}
            refreshTrigger={templateCatalogRefreshKey}
            onOpenQuickBuilder={() => setIsQuickTemplateModalOpen(true)}
            onSelectExternalTemplate={entry =>
              runWithSpinner(
                `Đang tải mẫu "${entry.name}"...`,
                async () => {
                  const res = await store.loadExternalTemplate(entry);
                  if (res.ok) {
                    const warnSuffix =
                      res.warnings && res.warnings.length > 0 ? ` (${res.warnings[0]})` : '';
                    onShowToast(`Đã tải mẫu "${entry.name}" thành bản dự án độc lập!${warnSuffix}`, 'success');
                  } else if (res.error) {
                    onShowToast(res.error, 'error', 5000);
                  }
                  return res;
                }
              )
            }
            onSelectTemplate={tplId => {
              void runWithSpinner(
                'Đang nạp mẫu thiết kế...',
                () =>
                  store.loadTemplate(tplId).then(() => {
                    onShowToast('Đã tải mẫu thiết kế thành công!', 'success');
                  }),
                tplId
              );
            }}
          />
        </Suspense>
      )}

      {isExportModalOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải trình Xuất hồ sơ (PDF, Excel, DXF, ZIP)..."
              detail="Đang nạp bộ kết xuất bản vẽ & bảng kê kỹ thuật"
            />
          }
        >
          <ExportModal
            project={store.project}
            isOpen={isExportModalOpen}
            is3DView={viewport.is3DView}
            isCapturing3D={viewport.isCapturing3D}
            onCapture3D={viewport.capture3DImage}
            onClose={() => setIsExportModalOpen(false)}
            onOpenBomModal={onOpenBomModal}
            onAfterExportRouterTree={() => onRecordAction('export_excel_tree')}
            onRequestPackageImport={handleWrappedPackageImport}
            onLoadProjectJson={(importedProj: ProjectState) => {
              const res = store.importValidatedProject(importedProj);
              if (!res.ok) {
                onShowToast(res.error, 'error', 5000);
              } else {
                onShowToast('Khôi phục dự án JSON thành công!', 'success');
              }
            }}
            onMergeExcelDevices={data => {
              store.updateProject(prev => ({
                ...prev,
                assets: data.newAssets,
                nodes: data.newNodes,
                racks: data.updatedRacks
              }));
              onShowToast(
                `Đã nhập ${data.importedCount ?? Object.keys(data.newAssets).length} thiết bị từ Excel!`,
                'success'
              );
            }}
            cadDocument={cad.cadDoc}
            workspaceMode={cad.workspaceMode}
          />
        </Suspense>
      )}

      {cad.isImportDialogOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải trình nhập AutoCAD (DXF / DWG)..."
              detail="Đang khởi tạo bộ giải mã hình học CAD"
            />
          }
        >
          <CADImportDialog
            isOpen={cad.isImportDialogOpen}
            projectId={store.project.id}
            initialFile={cad.pendingImportFile}
            onClose={cad.closeImportDialog}
            onOpenDocument={cad.openCadDocument}
          />
        </Suspense>
      )}

      {isBomModalOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải Bảng vật tư BOM & Dự toán..."
              detail="Đang nạp bộ tính khối lượng & xuất Excel"
            />
          }
        >
          <BomStatisticsModal
            project={store.project}
            cadDocument={cad.cadDoc}
            isOpen={isBomModalOpen}
            initialTab={bomInitialTab}
            onClose={() => setIsBomModalOpen(false)}
            onShowToast={(msg, type) => onShowToast(msg, type || 'info', 2800)}
            onSelectOnCanvas={({ type, ids, label }) => {
              if (type === 'floor' && ids[0]) {
                store.setActiveFloor(ids[0]);
                onShowToast(`Đã chuyển bản vẽ sang ${label}.`, 'info', 2600);
                return;
              }
              if (type === 'node' && ids.length > 0) {
                onJumpToNode(ids[0]);
                if (ids.length > 1) {
                  store.selectMultipleNodes(ids);
                }
                onShowToast(`Đã chọn ${ids.length} đối tượng "${label}" trên bản vẽ.`, 'info', 2800);
                return;
              }
              if (type === 'edge' && ids.length > 0) {
                const firstCable = store.project.cables.find(c => c.id === ids[0]);
                if (firstCable) {
                  onJumpToNode(firstCable.sourceNodeId);
                }
                store.selectItem('edge', ids[0]);
                onShowToast(
                  `Đã chọn tuyến cáp thuộc nhóm "${label}" (${ids.length} tuyến).`,
                  'info',
                  2800
                );
              }
            }}
          />
        </Suspense>
      )}

      <ConnectedDeepInspectModal store={store} initialRackView={deepInspectRackView} />

      {isGuideModalOpen && (
        <Suspense fallback={<ModalChunkFallback label="Đang tải Tài liệu hướng dẫn..." />}>
          <GuideModal
            isOpen={isGuideModalOpen}
            keymap={keymap}
            onClose={() => setIsGuideModalOpen(false)}
            onOpenTemplates={() => {
              setIsGuideModalOpen(false);
              onOpenTemplateModal();
            }}
            onOpenBuildingGenerator={() => {
              setIsGuideModalOpen(false);
              onOpenBuildingModal();
            }}
            onOpenExcelTree={() => {
              setIsGuideModalOpen(false);
              onOpenExcelTreeModal();
            }}
            onOpenBomModal={() => {
              setIsGuideModalOpen(false);
              onOpenBomModal();
            }}
            onOpenShortcuts={() => {
              setIsGuideModalOpen(false);
              onOpenShortcutsModal();
            }}
          />
        </Suspense>
      )}

      {isCommandPaletteOpen && (
        <Suspense fallback={<ModalChunkFallback label="Đang tải Bảng lệnh nhanh..." />}>
          <CommandPaletteModal
            isOpen={isCommandPaletteOpen}
            project={store.project}
            density={layout.density}
            highContrast={layout.highContrast}
            reducedMotion={layout.reducedMotion}
            is3DView={viewport.is3DView}
            isAiAvailable={isAiAvailable}
            isReadOnlyMode={isReadOnlyMode}
            recentActions={recentActions}
            onReplayRecentAction={onReplayRecentAction}
            keymap={keymap}
            onClose={() => setIsCommandPaletteOpen(false)}
            onAutoRouteAllCables={onAutoRouteAllCables}
            onFitToScreen={onUserFitToScreen}
            onFitAllFloors={onUserFitAllFloors}
            onGenerateLegend={onGenerateLegend}
            onOpenAudit={onOpenAuditModal}
            onOpenExport={onOpenExportModal}
            onOpenBomModal={onOpenBomModal}
            onToggle3D={onToggle3D}
            onToggleAiChat={onToggleAiChat}
            onToggleTheme={onToggleTheme}
            onToggleDensity={layout.toggleDensity}
            onToggleHighContrast={layout.toggleHighContrast}
            onToggleReducedMotion={layout.toggleReducedMotion}
            onToggleReadOnly={onToggleReadOnly}
            onOpenDirectory={onOpenDirectoryModal}
            onSaveNow={onSaveNow}
            onJumpToNode={onJumpToNode}
            onSelectCable={cableId => store.selectItem('edge', cableId)}
            onOpenShortcuts={onOpenShortcutsModal}
            onExportA4Pdf={() => void handleWrappedQuickExportPdf()}
            onAutoAssignIps={onAutoAssignIpsPreserve}
            onAutoLayerDevices={onAutoLayerDevices}
            onOpenExcelTree={onOpenExcelTreeModal}
            onOpenTemplates={onOpenTemplateModal}
            onOpenBuildingGenerator={onOpenBuildingModal}
            onDuplicateSelected={onDuplicateSelected}
            onSelectAll={onSelectAll}
            onOpenAbout={() => setIsAboutModalOpen(true)}
            onOpenGuide={onOpenGuideModal}
          />
        </Suspense>
      )}

      {isShortcutModalOpen && (
        <Suspense fallback={<ModalChunkFallback label="Đang tải Cài đặt phím tắt..." />}>
          <ShortcutSettingsModal
            isOpen={isShortcutModalOpen}
            onClose={() => setIsShortcutModalOpen(false)}
            keymap={keymap}
            onUpdateShortcut={updateShortcut}
            onSwapShortcuts={swapShortcuts}
            onResetSingleShortcut={resetSingleShortcut}
            onResetShortcuts={resetShortcuts}
          />
        </Suspense>
      )}

      {isDirectoryOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback label="Đang tải Danh bạ Subnet, Patch Panel & Phiên bản..." />
          }
        >
          <InfrastructureDirectoryModal
            isOpen={isDirectoryOpen}
            project={store.project}
            revisions={store.revisions}
            isReadOnlyMode={isReadOnlyMode}
            onClose={() => setIsDirectoryOpen(false)}
            onUpsertVlan={store.upsertVlan}
            onDeleteVlan={store.deleteVlan}
            onUpsertSubnet={store.upsertSubnet}
            onDeleteSubnet={store.deleteSubnet}
            onUpsertPatchLink={store.upsertPatchLink}
            onDeletePatchLink={store.deletePatchLink}
            onCreateRevision={store.createNamedRevision}
            onRestoreRevision={store.restoreNamedRevision}
            onDeleteRevision={store.deleteNamedRevision}
            onApplyBulkStaticIps={updatedAssets => {
              store.updateProject(prev => ({ ...prev, assets: updatedAssets }));
              onShowToast('Đã cập nhật IP tĩnh hàng loạt!', 'success');
            }}
            onSelectTarget={(targetType, targetId) => {
              setIsDirectoryOpen(false);
              if (targetType === 'node') onJumpToNode(targetId);
              else store.selectItem('edge', targetId);
            }}
          />
        </Suspense>
      )}

      {isQuickTourOpen && (
        <Suspense fallback={<ModalChunkFallback label="Đang tải Hướng dẫn nhanh..." />}>
          <QuickTourOverlay
            isOpen={isQuickTourOpen}
            onClose={markCompleted => {
              setIsQuickTourOpen(false);
              if (markCompleted) {
                try {
                  localStorage.setItem(QUICK_TOUR_STORAGE_KEY, '1');
                  localStorage.setItem('hachihi_last_seen_version', APP_VERSION);
                } catch {
                  // ignore
                }
              }
            }}
          />
        </Suspense>
      )}

      {isAboutModalOpen && (
        <Suspense fallback={<ModalChunkFallback label="Đang tải thông tin HACHIHI..." />}>
          <AboutModal
            isOpen={isAboutModalOpen}
            activeMode={store.project.activeMode}
            onClose={() => setIsAboutModalOpen(false)}
            onOpenQuickGuide={() => setIsQuickTourOpen(true)}
          />
        </Suspense>
      )}

      {isExcelTreeModalOpen && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải trình nhập / xuất Cây Excel (.xlsx)..."
              detail="Đang nạp bộ phân tích bảng tính ExcelJS"
            />
          }
        >
          <ExcelTreeImportModal
            isOpen={isExcelTreeModalOpen}
            existingProject={store.project}
            onClose={() => setIsExcelTreeModalOpen(false)}
            onAfterExportProjectTree={() => onRecordAction('export_excel_tree')}
            onApplyProject={(nextProject, summary) => {
              if (summary.applyMode === 'new_project') {
                const res = store.importValidatedProject(nextProject);
                if (!res.ok) {
                  onShowToast(res.error, 'error', 4500);
                  return;
                }
                onShowToast(
                  `Đã tạo sơ đồ mới gồm ${summary.createdNodesCount} thiết bị và ${summary.createdCablesCount} tuyến cáp trên ${summary.floorCount} tầng!`,
                  'success',
                  4200
                );
              } else {
                store.updateProject(() => nextProject);
                onShowToast(
                  `Đã gộp ${summary.createdNodesCount} thiết bị và ${summary.createdCablesCount} tuyến cáp vào bản vẽ hiện tại!`,
                  'success',
                  4200
                );
              }
              window.requestAnimationFrame(() => onFitToScreen());
            }}
          />
        </Suspense>
      )}

      {isQuickTemplateModalOpen && (
        <Suspense fallback={<ModalChunkFallback label="Đang tải Trình tạo nhanh từ mô tả..." />}>
          <QuickTemplateModal
            isOpen={isQuickTemplateModalOpen}
            onClose={() => setIsQuickTemplateModalOpen(false)}
            isDarkMode={store.project.settings.isDarkMode}
            onSavedToLibrary={entry => {
              setTemplateCatalogRefreshKey(k => k + 1);
              onShowToast(`Đã lưu mẫu "${entry.name}" vào Thư viện mẫu!`, 'success', 4000);
            }}
            onApplyProject={(nextProject, summary) => {
              const res = store.importValidatedProject(nextProject);
              if (!res.ok) {
                onShowToast(res.error, 'error', 4500);
                return;
              }
              setIsTemplateModalOpen(false);
              onShowToast(
                `Đã tạo và nạp "${nextProject.name}" (${summary.nodeCount} thiết bị, ${summary.cableCount} dây nối, ${summary.zoneCount} khu vực)!`,
                'success',
                4500
              );
              window.requestAnimationFrame(() => onFitToScreen());
            }}
          />
        </Suspense>
      )}

      {Boolean(packagePreview) && (
        <Suspense
          fallback={
            <ModalChunkFallback
              label="Đang tải trình xem trước Gói dự án..."
              detail="Đang kiểm tra dữ liệu và chữ ký toàn vẹn"
            />
          }
        >
          <PackageImportModal
            isOpen={Boolean(packagePreview)}
            inspection={packagePreview}
            onClose={() => setPackagePreview(null)}
            onCommitProject={proj =>
              runWithSpinner(
                'Đang nhập gói dự án vào không gian làm việc...',
                () => store.commitImportedProject(proj),
                proj.name
              )
            }
            onImportCompleted={outcome => {
              void store.refreshRevisions();
              setIsProjectHubOpen(false);
              setIsExportModalOpen(false);
              const verb = outcome.mode === 'new' ? 'Nhập bản mới' : 'Ghi đè';
              const extraParts: string[] = [];
              if (outcome.restoredCustomDevices > 0) {
                extraParts.push(`${outcome.restoredCustomDevices} thiết bị mẫu`);
              }
              if (outcome.restoredRevisions > 0) {
                extraParts.push(`${outcome.restoredRevisions} mốc lịch sử`);
              }
              if (outcome.restoredCadDocuments > 0) {
                extraParts.push(`${outcome.restoredCadDocuments} bản vẽ CAD`);
              }
              const extraNote = extraParts.length > 0 ? ` (+ ${extraParts.join(', ')})` : '';
              onShowToast(`${verb} "${outcome.projectName}" thành công${extraNote}!`, 'success', 4200);
            }}
          />
        </Suspense>
      )}

      {activePendingOp && (
        <ModalChunkFallback
          label={activePendingOp.label}
          detail={activePendingOp.detail}
          testId="workspace-loading-indicator"
        />
      )}

      {showWhatsNewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Có gì mới trên phiên bản ${APP_VERSION}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 no-print"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-800 dark:text-slate-100 select-text">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#155EEF] text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Có gì mới trên HACHIHI v{APP_VERSION}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nâng cấp điều hướng gọn, dự toán BOM &amp; thương hiệu HACHIHI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowWhatsNewModal(false);
                  try {
                    localStorage.setItem('hachihi_last_seen_version', APP_VERSION);
                  } catch {
                    // ignore
                  }
                }}
                aria-label="Đóng thông báo phiên bản mới"
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5">
              {CHANGELOG_HIGHLIGHTS_310.map((line, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowWhatsNewModal(false);
                  try {
                    localStorage.setItem('hachihi_last_seen_version', APP_VERSION);
                  } catch {
                    // ignore
                  }
                  setIsAboutModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#155EEF]"
              >
                Giới thiệu HACHIHI
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowWhatsNewModal(false);
                  try {
                    localStorage.setItem('hachihi_last_seen_version', APP_VERSION);
                  } catch {
                    // ignore
                  }
                }}
                className="px-4 py-1.5 rounded-md bg-[#155EEF] hover:bg-[#124CC7] text-white text-xs font-semibold"
              >
                Bắt đầu thiết kế
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

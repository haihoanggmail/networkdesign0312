import React, { useCallback, useEffect, useMemo } from 'react';
import type { CanvasLayerId, ProjectState } from '../types/infrastructure';
import type { useProjectStore } from '../store/useProjectStore';
import { getUIStateSnapshot } from '../store/slices/useUIStateSlice';
import type { useViewport } from '../contexts/ViewportContext';
import type { useWorkspaceLayout } from './useWorkspaceLayout';
import { useKeyboardShortcuts, type ShortcutKeymap } from './useKeyboardShortcuts';
import type { ReplayableActionId, RecentActionEntry } from '../utils/recentActions';
import type { AuditIssue } from '../utils/engineeringValidator';
import { runBatchAutoRouteOffThread } from '../utils/computeWorkerClient';
import { LAYER_CATALOG, resolveSelectableTargetForLayer } from '../utils/layerPolicy';
import { layoutRackNodesForElevationMode } from '../utils/rackGeometry';
import {
  computeAllFloorsFitViewport,
  computeCenterAndFitViewport
} from '../utils/floorViewportFit';
import type { BomTab } from '../components/modals/BomStatisticsModal';

export interface UseAppKeyboardAndActionsParams {
  store: ReturnType<typeof useProjectStore>;
  viewport: ReturnType<typeof useViewport>;
  layout: ReturnType<typeof useWorkspaceLayout>;
  canvasHostRef: React.RefObject<HTMLElement | null>;
  isReadOnlyMode: boolean;
  keymap: ShortcutKeymap;
  isShortcutModalOpen: boolean;
  isCommandPaletteOpen: boolean;
  setIsShortcutModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsExportModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showToast: (text: string, type?: 'success' | 'error' | 'info', durationMs?: number) => void;
  recordAction: (actionId: ReplayableActionId, customLabel?: string) => void;
  isQuickExporting: boolean;
  setIsQuickExporting: React.Dispatch<React.SetStateAction<boolean>>;
  openAuditModal: () => void;
  openBomModal: (tab?: BomTab | unknown) => void;
  openExportModal: () => void;
  openExcelTreeModal: () => void;
  openTemplateModal: () => void;
  openBuildingModal: () => void;
  openGuideModal: () => void;
  openShortcutsModal: () => void;
  openDirectoryModal: () => void;
  handleToggleTheme: () => void;
  handleAddRack: (rackName?: string) => void;
}

export function useAppKeyboardAndActions({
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
}: UseAppKeyboardAndActionsParams) {
  const getCanvasCenter = useCallback(() => {
    const ui = getUIStateSnapshot();
    const safeZoom = Math.max(0.1, ui.zoom || 1);
    return {
      x: Math.round((-ui.pan.x + (canvasHostRef.current?.clientWidth || 720) * 0.45) / safeZoom),
      y: Math.round((-ui.pan.y + (canvasHostRef.current?.clientHeight || 480) * 0.45) / safeZoom)
    };
  }, [canvasHostRef]);

  // Center & fit all visible nodes, rooms, racks, and trays of the current view inside the canvas
  const handleFitToScreen = useCallback(() => {
    const hostRect = canvasHostRef.current?.getBoundingClientRect();
    const viewW = Math.max(
      260,
      hostRect?.width ||
        layout.containerSize.width -
          (layout.layoutTier === 'wide' ? layout.leftWidth + layout.rightWidth : 0)
    );
    const viewH = Math.max(240, hostRect?.height || layout.containerSize.height - 100);
    const padding = layout.layoutTier === 'narrow' ? 28 : 56;

    const result = computeCenterAndFitViewport(
      store.project,
      { width: viewW, height: viewH },
      { padding }
    );
    store.setZoom(result.zoom);
    store.setPan(result.pan);
  }, [
    store,
    canvasHostRef,
    layout.containerSize.width,
    layout.containerSize.height,
    layout.layoutTier,
    layout.leftWidth,
    layout.rightWidth
  ]);

  // Fit ALL floors simultaneously so every project node is visible within the canvas view
  const handleFitAllFloors2D = useCallback(() => {
    const hostRect = canvasHostRef.current?.getBoundingClientRect();
    const viewW = Math.max(
      260,
      hostRect?.width ||
        layout.containerSize.width -
          (layout.layoutTier === 'wide' ? layout.leftWidth + layout.rightWidth : 0)
    );
    const viewH = Math.max(240, hostRect?.height || layout.containerSize.height - 100);
    const padding = layout.layoutTier === 'narrow' ? 32 : 56;

    const result = computeAllFloorsFitViewport(
      store.project,
      { width: viewW, height: viewH },
      { padding }
    );
    const allFloorIds = Array.from(
      new Set([
        ...store.project.floors.map(f => f.id),
        ...(store.project.activeFloorId ? [store.project.activeFloorId] : [])
      ])
    );
    store.applyViewportToAllFloors(allFloorIds, {
      zoom: result.zoom,
      pan: result.pan
    });
    return result;
  }, [
    store,
    canvasHostRef,
    layout.containerSize.width,
    layout.containerSize.height,
    layout.layoutTier,
    layout.leftWidth,
    layout.rightWidth
  ]);

  // 2D Viewport Snapshot & Handlers registered into shared ViewportContext
  const getViewportSnapshot = useCallback(() => {
    const ui = getUIStateSnapshot();
    const rect = canvasHostRef.current?.getBoundingClientRect();
    const fallbackW = Math.max(
      300,
      layout.containerSize.width - (layout.layoutTier === 'wide' ? layout.leftWidth + layout.rightWidth : 0)
    );
    const fallbackH = Math.max(240, layout.containerSize.height - 100);
    return {
      pan: ui.pan,
      zoom: ui.zoom,
      viewportSize: {
        w: Math.max(1, Math.round(rect?.width || fallbackW)),
        h: Math.max(1, Math.round(rect?.height || fallbackH))
      }
    };
  }, [
    canvasHostRef,
    layout.containerSize.width,
    layout.containerSize.height,
    layout.layoutTier,
    layout.leftWidth,
    layout.rightWidth
  ]);

  const handleZoomIn2D = useCallback(() => {
    const { zoom } = getUIStateSnapshot();
    store.setZoom(Math.min(zoom + 0.15, 3.0));
  }, [store]);

  const handleZoomOut2D = useCallback(() => {
    const { zoom } = getUIStateSnapshot();
    const next = zoom > 0.25 ? Math.max(0.2, zoom - 0.15) : Math.max(0.02, Number((zoom * 0.8).toFixed(3)));
    store.setZoom(next);
  }, [store]);

  const handleResetZoom2D = useCallback(() => {
    store.setZoom(1);
    store.setPan({ x: 50, y: 50 });
  }, [store]);

  useEffect(() => {
    viewport.update2DHandlers({
      zoomIn: handleZoomIn2D,
      zoomOut: handleZoomOut2D,
      resetZoom: handleResetZoom2D,
      fitToScreen: handleFitToScreen,
      fitAllFloors: handleFitAllFloors2D,
      getViewportSnapshot
    });
  }, [
    viewport.update2DHandlers,
    handleZoomIn2D,
    handleZoomOut2D,
    handleResetZoom2D,
    handleFitToScreen,
    handleFitAllFloors2D,
    getViewportSnapshot
  ]);

  // Delete current selected item(s) — supports multi-select nodes
  const handleDeleteSelected = useCallback(() => {
    const { selection } = getUIStateSnapshot();
    if (selection.type === 'node' && selection.id) {
      const allIds = [selection.id, ...(selection.additionalIds || [])];
      store.deleteNodes(allIds);
    } else if (selection.type === 'edge' && selection.id) {
      store.deleteCable(selection.id);
    } else if (selection.type === 'room' && selection.id) {
      store.deleteRoom(selection.id);
    } else if (selection.type === 'tray' && selection.id) {
      store.deleteCableTray(selection.id);
    } else if (selection.type === 'rack' && selection.id) {
      store.deleteRack(selection.id);
    }
  }, [store]);

  const handleUserFitToScreen = useCallback(() => {
    recordAction('fit_screen');
    viewport.fitToScreen();
  }, [recordAction, viewport]);

  const handleUserFitAllFloors = useCallback(() => {
    recordAction('fit_all_floors');
    if (viewport.is3DView) {
      viewport.fitAllFloors();
      showToast(
        `Đã căn toàn bộ ${Math.max(1, store.project.floors.length)} tầng vào khung nhìn 3D!`,
        'success',
        2400
      );
      return;
    }
    const res = handleFitAllFloors2D();
    const floorCount = Math.max(1, store.project.floors.length);
    const nodeCount = res.bounds?.nodeCount ?? 0;
    showToast(
      `Đã đồng bộ Zoom (${Math.round(res.zoom * 100)}%) & Pan cho ${floorCount} tầng · Hiển thị ${nodeCount} thiết bị.`,
      'success',
      2600
    );
  }, [recordAction, viewport, handleFitAllFloors2D, store.project.floors.length, showToast]);

  const handleAutoRouteCable = useCallback((cableId: string) => {
    store.autoRouteCable(cableId);
    showToast('Đã tự động định tuyến dây cáp tránh vật cản!', 'success', 2000);
  }, [store, showToast]);

  const handleAutoRouteAllCables = useCallback(() => {
    recordAction('auto_route_all');
    const activeCables = store.project.cables.filter(c => c.diagramMode === store.project.activeMode);
    if (activeCables.length > 15) {
      showToast(`Đang định tuyến ${activeCables.length} tuyến cáp trên luồng nền...`, 'info', 2000);
      void runBatchAutoRouteOffThread(store.project).then(updates => {
        if (updates.length > 0) {
          store.applyBatchCableRoutes(updates);
          showToast(`Đã Auto-Route thông minh ${updates.length} tuyến cáp tránh vật cản!`, 'success', 2600);
        } else {
          showToast('Không có tuyến cáp khả dụng trên chế độ/tầng hiện tại.', 'info', 2200);
        }
      });
      return;
    }

    const { routedCount } = store.autoRouteAllCables();
    if (routedCount > 0) {
      showToast(`Đã Auto-Route thông minh ${routedCount} tuyến cáp tránh vật cản!`, 'success', 2600);
    } else {
      showToast('Không có tuyến cáp khả dụng trên chế độ/tầng hiện tại.', 'info', 2200);
    }
  }, [recordAction, store, showToast]);

  const handleAutoAssignIps = useCallback(
    (options?: { preserveExistingValid?: boolean }) => {
      recordAction('auto_assign_ip');
      const res = store.autoAssignIps(options);
      if (!res.ok) {
        showToast(res.error || 'Không thể gán IP tự động.', 'error', 4000);
      } else if (res.totalAssignable === 0) {
        showToast('Chưa có thiết bị mạng nào cần gán IP trên sơ đồ.', 'info', 2600);
      } else {
        const suffix =
          res.unassignedCount > 0 ? ` (${res.unassignedCount} thiết bị thiếu IP do hết dải)` : '';
        showToast(
          `Đã gán ${res.assignedCount} IP mới${
            res.preservedCount > 0 ? `, giữ ${res.preservedCount} IP hợp lệ` : ''
          } theo topology (${res.cidrNotation})${suffix}!`,
          res.unassignedCount > 0 ? 'info' : 'success',
          3400
        );
      }
      return res;
    },
    [recordAction, store, showToast]
  );

  const handleQuickExportA4Pdf = useCallback(async () => {
    recordAction('export_pdf_a4');
    showToast(
      viewport.is3DView
        ? 'Đang chụp góc nhìn 3D hiện tại và xuất PDF A4...'
        : 'Đang kết xuất bản vẽ PDF A4 (giữ tỷ lệ & chú giải)...',
      'info',
      3000
    );
    try {
      const { ExportService } = await import('../services/export/exportService');
      const res = await ExportService.exportPdf(store.project, {
        contentScope: viewport.is3DView ? '3d' : '2d',
        paperSize: 'A4',
        orientation: 'landscape',
        drawingCode: 'NET-01',
        drawingScale: 'NTS',
        includeDiagram: true,
        includeLegendPanel: true,
        includeRackElevation: true,
        includeTables: true,
        background3D: 'light',
        capture3D: viewport.capture3DImage
      });
      showToast(
        `Đã xuất ${res.filename} (${res.pageCount} trang A4 · ${res.scaleMetrics.scaleRatioLabel})!`,
        'success',
        3200
      );
    } catch (err: unknown) {
      showToast(
        'Lỗi xuất PDF A4: ' + (err instanceof Error ? err.message : String(err)),
        'error',
        5000
      );
    }
  }, [recordAction, viewport.is3DView, viewport.capture3DImage, store.project, showToast]);

  const handleExportRouterTreeExcel = useCallback(async () => {
    try {
      const { exportProjectRouterTreeToExcel } = await import('../utils/excelTreeImporter');
      await exportProjectRouterTreeToExcel(store.project);
      recordAction('export_excel_tree');
      showToast('Đã xuất sơ đồ Cây Router Cha–Con (.xlsx) từ dự án hiện tại!', 'success', 3200);
    } catch (err: unknown) {
      showToast(
        'Không thể xuất cây Router Excel: ' + (err instanceof Error ? err.message : String(err)),
        'error',
        4200
      );
    }
  }, [store.project, recordAction, showToast]);

  const handleQuickExportViewPng = useCallback(async () => {
    if (isQuickExporting || viewport.isCapturing3D) return;
    setIsQuickExporting(true);
    try {
      const { ExportService } = await import('../services/export/exportService');
      const res = await ExportService.exportPng(store.project, {
        contentScope: viewport.is3DView ? '3d' : '2d',
        quickView: true,
        whiteBackground2D: true,
        background3D: 'light',
        viewport2D: getViewportSnapshot(),
        capture3D: viewport.capture3DImage
      });
      showToast(
        viewport.is3DView
          ? `Đã chụp nhanh ảnh PNG 3D (${res.exportedFiles[0]})!`
          : `Đã xuất nhanh ảnh PNG góc nhìn hiện tại (${res.exportedFiles[0]})!`,
        'success',
        2800
      );
    } catch (err: unknown) {
      showToast(
        'Lỗi xuất ảnh PNG: ' + (err instanceof Error ? err.message : String(err)),
        'error',
        4500
      );
    } finally {
      setIsQuickExporting(false);
    }
  }, [
    isQuickExporting,
    setIsQuickExporting,
    viewport.isCapturing3D,
    viewport.is3DView,
    viewport.capture3DImage,
    store.project,
    getViewportSnapshot,
    showToast
  ]);

  const handleQuickExportHtmlBoth = useCallback(async () => {
    if (isQuickExporting || viewport.isCapturing3D) return;
    setIsQuickExporting(true);
    showToast('Đang đóng gói mô hình HTML tương tác (Cả 2D & 3D)...', 'info', 2800);
    try {
      const [{ ExportService }, { loadViewer3DRuntimeJs }] = await Promise.all([
        import('../services/export/exportService'),
        import('../utils/viewer3dRuntimeBundle')
      ]);
      const viewer3DRuntimeJs = await loadViewer3DRuntimeJs();
      const res = await ExportService.exportHtmlViewer(store.project, {
        contentScope: 'both',
        background3D: store.project.settings?.isDarkMode ? 'dark' : 'light',
        floorScope: 'all',
        viewer3DRuntimeJs
      });
      showToast(
        `Đã xuất nhanh HTML Cả 2D & 3D (${res.filename}) — mở trực tiếp trên trình duyệt!`,
        'success',
        3200
      );
    } catch (err: unknown) {
      showToast(
        'Lỗi xuất HTML 2D & 3D: ' + (err instanceof Error ? err.message : String(err)),
        'error',
        4500
      );
    } finally {
      setIsQuickExporting(false);
    }
  }, [isQuickExporting, setIsQuickExporting, viewport.isCapturing3D, store.project, showToast]);

  const handleToggleGrid = useCallback(() => {
    store.updateSettings({ showGrid: !store.project.settings.showGrid });
  }, [store]);

  const handleToggleSnap = useCallback(() => {
    const nextSnapToGrid = !store.project.settings.snapToGrid;
    store.updateSettings({ snapToGrid: nextSnapToGrid });
    showToast(
      nextSnapToGrid ? 'Đã bật bám lưới (Snap to Grid: Bật)' : 'Đã tắt bám lưới (Snap to Grid: Tắt)',
      'info',
      1800
    );
    return nextSnapToGrid;
  }, [store, showToast]);

  const handleAutoLayerDevices = useCallback(() => {
    if (isReadOnlyMode) return;
    recordAction('auto_layer');
    const summary = store.autoAssignDeviceLayers();
    if (summary.updatedCount > 0) {
      showToast(
        `Đã phân lớp ${summary.updatedCount} đối tượng (${summary.counts.network} Network, ${summary.counts.iot} IoT, ${summary.counts.electrical} Điện).`,
        'success',
        3400
      );
    } else {
      showToast('Tất cả thiết bị đã nằm đúng lớp Network / IoT / Điện.', 'info', 2600);
    }
  }, [isReadOnlyMode, recordAction, store, showToast]);

  const handleSelectLayerObjects = useCallback(
    (layerId: CanvasLayerId) => {
      const connectionFilter = getUIStateSnapshot().deviceConnectionFilter;
      const resolved = resolveSelectableTargetForLayer(store.project, layerId, connectionFilter);
      const layerLabel = LAYER_CATALOG.find(item => item.id === layerId)?.label || layerId;
      if (resolved.type === 'none') {
        showToast(`Không có đối tượng hiển thị nào thuộc lớp "${layerLabel}".`, 'info', 2200);
        return;
      }
      if (resolved.type === 'node' && resolved.id) {
        const allIds = [resolved.id, ...(resolved.additionalIds || [])];
        if (allIds.length > 1) {
          store.selectMultipleNodes(allIds);
        } else {
          store.selectItem('node', resolved.id);
        }
        showToast(`Đã chọn ${allIds.length} đối tượng thuộc lớp "${layerLabel}".`, 'info', 2000);
        return;
      }
      if (resolved.id) {
        store.selectItem(resolved.type, resolved.id);
        showToast(`Đã chọn đối tượng đại diện thuộc lớp "${layerLabel}".`, 'info', 2000);
      }
    },
    [store, showToast]
  );

  const handleGenerateLegend = useCallback(() => {
    store.generateOrUpdateLegendNode();
    recordAction('generate_legend');
    showToast('Đã tạo / đồng bộ Bảng chú giải lên trang vẽ!', 'success', 2400);
  }, [store, recordAction, showToast]);

  const handleSaveNow = useCallback(() => {
    recordAction('save_now');
    void store.markSaved().then(() => {
      showToast('Đã lưu dự án vào IndexedDB!', 'success', 2200);
    });
  }, [recordAction, store, showToast]);

  const handleUndo = useCallback(() => {
    if (store.historyIndex > 0) {
      recordAction('undo');
      store.undo();
    }
  }, [recordAction, store]);

  const handleRedo = useCallback(() => {
    if (store.historyIndex < store.history.length - 1) {
      recordAction('redo');
      store.redo();
    }
  }, [recordAction, store]);

  const handleDuplicateSelected = useCallback(() => {
    const { selection } = getUIStateSnapshot();
    if (selection.type === 'node' && selection.id) {
      const allIds = [selection.id, ...(selection.additionalIds || [])];
      store.duplicateNodes(allIds);
      showToast(`Đã nhân bản ${allIds.length} thiết bị`, 'info', 1800);
    }
  }, [store, showToast]);

  const handleSelectAll = useCallback(() => {
    const mode = store.project.activeMode;
    const floorId = store.project.activeFloorId;
    const visibleIds = store.project.nodes
      .filter(n => {
        if (n.hidden) return false;
        if (n.type === 'rack') return false;
        if (mode === 'rack') return false;
        if (n.diagramMode === 'rack') return false;
        if (
          ['floorplan', 'cctv', 'wifi', 'fiber'].includes(mode) &&
          n.floorId &&
          floorId &&
          n.floorId !== floorId
        ) {
          return false;
        }
        return true;
      })
      .map(n => n.id);
    if (visibleIds.length > 0) {
      store.selectMultipleNodes(visibleIds);
    }
  }, [store]);

  const handleCopySelectedStyle = useCallback(() => {
    const { selection } = getUIStateSnapshot();
    if (selection.type === 'node' && selection.id) {
      if (store.copyNodeStyle(selection.id)) {
        showToast('Đã sao chép kiểu đối tượng!', 'info', 1800);
      }
    }
  }, [store, showToast]);

  const handlePasteSelectedStyle = useCallback(() => {
    const { selection } = getUIStateSnapshot();
    if (selection.type === 'node' && selection.id) {
      const allIds = [selection.id, ...(selection.additionalIds || [])];
      if (store.pasteNodeStyle(allIds)) {
        showToast('Đã dán kiểu cho đối tượng!', 'success', 1800);
      }
    }
  }, [store, showToast]);

  // Jump to node from TopBar search or Command Palette
  const handleJumpToNode = useCallback(
    (nodeId: string) => {
      const target = store.project.nodes.find(n => n.id === nodeId);
      if (!target) return;

      if (viewport.is3DView) {
        viewport.setMode('2d');
      }
      if (target.floorId && target.floorId !== store.project.activeFloorId) {
        store.setActiveFloor(target.floorId);
      }
      if (target.diagramMode && target.diagramMode !== store.project.activeMode) {
        store.setDesignMode(target.diagramMode);
      }

      const ui = getUIStateSnapshot();
      const effectiveZoom = target.floorId
        ? (ui.floorViewports[target.floorId]?.zoom ?? ui.zoom)
        : ui.zoom;
      const hostRect = canvasHostRef.current?.getBoundingClientRect();
      const viewportW =
        hostRect?.width ||
        Math.max(300, layout.containerSize.width - (layout.layoutTier === 'wide' ? layout.leftWidth + layout.rightWidth : 0));
      const viewportH = hostRect?.height || Math.max(240, layout.containerSize.height - 100);
      const targetPanX = Math.round(viewportW / 2 - (target.x + target.width / 2) * effectiveZoom);
      const targetPanY = Math.round(viewportH / 2 - (target.y + target.height / 2) * effectiveZoom);
      store.setPan({ x: targetPanX, y: targetPanY });

      if (target.type === 'rack' && target.customData?.rackId) {
        store.selectItem('rack', target.customData.rackId);
      } else {
        store.selectItem('node', target.id);
      }
    },
    [
      store,
      viewport,
      canvasHostRef,
      layout.containerSize.height,
      layout.containerSize.width,
      layout.layoutTier,
      layout.leftWidth,
      layout.rightWidth
    ]
  );

  const handleNavigateToAuditTarget = useCallback(
    (targetType: AuditIssue['targetType'], targetId: string) => {
      if (targetType === 'node') {
        handleJumpToNode(targetId);
        return;
      }

      if (viewport.is3DView) {
        viewport.setMode('2d');
      }

      const hostRect = canvasHostRef.current?.getBoundingClientRect();
      const viewportW =
        hostRect?.width ||
        Math.max(300, layout.containerSize.width - (layout.layoutTier === 'wide' ? layout.leftWidth + layout.rightWidth : 0));
      const viewportH = hostRect?.height || Math.max(240, layout.containerSize.height - 100);
      const ui = getUIStateSnapshot();

      if (targetType === 'edge') {
        const edge = store.project.cables.find(c => c.id === targetId);
        if (edge) {
          const srcNode = store.project.nodes.find(n => n.id === edge.sourceNodeId);
          const dstNode = store.project.nodes.find(n => n.id === edge.targetNodeId);
          const anchorNode = srcNode || dstNode;
          if (anchorNode?.floorId && anchorNode.floorId !== store.project.activeFloorId) {
            store.setActiveFloor(anchorNode.floorId);
          }
          if (anchorNode?.diagramMode && anchorNode.diagramMode !== store.project.activeMode) {
            store.setDesignMode(anchorNode.diagramMode);
          }
          const effectiveZoom = anchorNode?.floorId
            ? (ui.floorViewports[anchorNode.floorId]?.zoom ?? ui.zoom)
            : ui.zoom;
          if (srcNode && dstNode) {
            const midX = (srcNode.x + srcNode.width / 2 + dstNode.x + dstNode.width / 2) / 2;
            const midY = (srcNode.y + srcNode.height / 2 + dstNode.y + dstNode.height / 2) / 2;
            store.setPan({
              x: Math.round(viewportW / 2 - midX * effectiveZoom),
              y: Math.round(viewportH / 2 - midY * effectiveZoom)
            });
          } else if (anchorNode) {
            store.setPan({
              x: Math.round(viewportW / 2 - (anchorNode.x + anchorNode.width / 2) * effectiveZoom),
              y: Math.round(viewportH / 2 - (anchorNode.y + anchorNode.height / 2) * effectiveZoom)
            });
          }
        }
        store.selectItem('edge', targetId);
        return;
      }

      if (targetType === 'rack') {
        const rackNode = store.project.nodes.find(
          n => n.customData?.rackId === targetId || n.id === targetId
        );
        if (rackNode) {
          if (rackNode.floorId && rackNode.floorId !== store.project.activeFloorId) {
            store.setActiveFloor(rackNode.floorId);
          }
          if (rackNode.diagramMode && rackNode.diagramMode !== store.project.activeMode) {
            store.setDesignMode(rackNode.diagramMode);
          }
          const effectiveZoom = rackNode.floorId
            ? (ui.floorViewports[rackNode.floorId]?.zoom ?? ui.zoom)
            : ui.zoom;
          store.setPan({
            x: Math.round(viewportW / 2 - (rackNode.x + rackNode.width / 2) * effectiveZoom),
            y: Math.round(viewportH / 2 - (rackNode.y + rackNode.height / 2) * effectiveZoom)
          });
        }
        store.selectItem('rack', targetId);
        return;
      }

      if (targetType === 'room') {
        const room = store.project.rooms.find(r => r.id === targetId);
        if (room) {
          if (room.floorId && room.floorId !== store.project.activeFloorId) {
            store.setActiveFloor(room.floorId);
          }
          if (store.project.activeMode === 'topology' || store.project.activeMode === 'rack') {
            store.setDesignMode('floorplan');
          }
          const effectiveZoom = room.floorId
            ? (ui.floorViewports[room.floorId]?.zoom ?? ui.zoom)
            : ui.zoom;
          store.setPan({
            x: Math.round(viewportW / 2 - (room.x + room.width / 2) * effectiveZoom),
            y: Math.round(viewportH / 2 - (room.y + room.height / 2) * effectiveZoom)
          });
        }
        store.selectItem('room', targetId);
      }
    },
    [
      handleJumpToNode,
      store,
      viewport,
      canvasHostRef,
      layout.containerSize.height,
      layout.containerSize.width,
      layout.layoutTier,
      layout.leftWidth,
      layout.rightWidth
    ]
  );

  // Customizable Global Keyboard Shortcuts
  const shortcutHandlers = useMemo(
    () => ({
      tool_select: () => {
        if (viewport.is3DView && viewport.is3DDragLocked) return;
        store.setActiveTool('select');
      },
      tool_pan: () => {
        if (viewport.is3DView && viewport.is3DDragLocked) return;
        store.setActiveTool('pan');
      },
      tool_connect: () => {
        if (viewport.is3DView && viewport.is3DDragLocked) return;
        store.setActiveTool('connect');
      },
      tool_rack: () => {
        if (isReadOnlyMode) {
          showToast('Đang ở chế độ Chỉ xem — hãy tắt Chỉ xem để thêm tủ Rack.', 'info', 2200);
          return;
        }
        if (viewport.is3DView && viewport.is3DDragLocked) {
          showToast('Mở khóa kéo 3D ở thanh điều khiển để thêm Tủ Rack mới.', 'info', 2200);
          return;
        }
        const center = getCanvasCenter();
        const offset = (store.project.racks.length % 5) * 32;
        store.addRack('Tủ Server Rack 42U', 42, center.x + offset, center.y + offset);
        recordAction('add_rack');
        showToast('Đã thêm Tủ Server Rack 42U vào bản vẽ!', 'success', 2000);
      },
      tool_text: () => {
        if (viewport.is3DView) return;
        store.setActiveTool('text');
        showToast('Nhấp lên bản vẽ để đặt ghi chú văn bản', 'info', 1800);
      },
      tool_room: () => {
        if (viewport.is3DView) return;
        store.setActiveTool('room');
      },
      tool_tray: () => {
        if (viewport.is3DView) return;
        store.setActiveTool('tray');
        showToast('Nhấp từng điểm để vẽ máng cáp (Enter/Nhấp đúp để hoàn tất)', 'info', 2400);
      },
      tool_measure: () => {
        if (viewport.is3DView) return;
        store.setActiveTool('measure');
        showToast('Kéo trên bản vẽ để đo khoảng cách thực tế (m / px)', 'info', 2000);
      },
      action_legend: () => {
        if (viewport.is3DView) return;
        store.generateOrUpdateLegendNode();
        recordAction('generate_legend');
        showToast('Đã tạo / đồng bộ Bảng chú giải lên trang vẽ!', 'success', 2200);
      },
      auto_route: () => {
        if (isReadOnlyMode) {
          showToast('Đang ở chế độ Chỉ xem — hãy tắt Chỉ xem để tự định tuyến cáp.', 'info', 2200);
          return;
        }
        handleAutoRouteAllCables();
      },
      auto_assign_ip: () => {
        if (isReadOnlyMode) {
          showToast('Đang ở chế độ Chỉ xem — hãy tắt Chỉ xem để gán IP tự động.', 'info', 2200);
          return;
        }
        handleAutoAssignIps({ preserveExistingValid: true });
      },
      export_project: () => {
        recordAction('open_export');
        setIsExportModalOpen(true);
      },
      undo: () => {
        if (store.historyIndex > 0) {
          recordAction('undo');
          store.undo();
        }
      },
      redo: () => {
        if (store.historyIndex < store.history.length - 1) {
          recordAction('redo');
          store.redo();
        }
      },
      duplicate: () => {
        const { selection } = getUIStateSnapshot();
        if (selection.type === 'node' && selection.id) {
          const allIds = [selection.id, ...(selection.additionalIds || [])];
          store.duplicateNodes(allIds);
          showToast(`Đã nhân bản ${allIds.length} thiết bị`, 'info', 1800);
        }
      },
      save: () => {
        recordAction('save_now');
        void store.markSaved().then(() => {
          showToast('Đã lưu dự án vào IndexedDB!', 'success', 2200);
        });
      },
      delete: () => {
        if (getUIStateSnapshot().selection.type !== 'none') {
          handleDeleteSelected();
        }
      },
      select_all: () => {
        handleSelectAll();
      },
      group: () => {
        const { selection } = getUIStateSnapshot();
        if (selection.type === 'node' && selection.id) {
          const allIds = [selection.id, ...(selection.additionalIds || [])];
          if (allIds.length >= 2) {
            store.groupNodes(allIds);
            showToast(`Đã nhóm ${allIds.length} đối tượng`, 'info', 1800);
          }
        }
      },
      ungroup: () => {
        const { selection } = getUIStateSnapshot();
        if (selection.type === 'node' && selection.id) {
          const allIds = [selection.id, ...(selection.additionalIds || [])];
          store.ungroupNodes(allIds);
          showToast('Đã tách nhóm đối tượng', 'info', 1800);
        }
      },
      zoom_in: () => viewport.zoomIn(),
      zoom_out: () => viewport.zoomOut(),
      zoom_reset: () => viewport.resetZoom(),
      fit_all_floors: () => handleUserFitAllFloors(),
      toggle_snap: () => {
        handleToggleSnap();
      },
      toggle_grid: () => {
        if (viewport.is3DView) return;
        const nextShowGrid = !store.project.settings.showGrid;
        handleToggleGrid();
        showToast(nextShowGrid ? 'Đã bật lưới tọa độ (Grid)' : 'Đã tắt lưới tọa độ (Grid)', 'info', 1500);
      },
      command_palette: () => setIsCommandPaletteOpen(prev => !prev),
      onEscape: () => {
        const ui = getUIStateSnapshot();
        if (isShortcutModalOpen) {
          setIsShortcutModalOpen(false);
        } else if (isCommandPaletteOpen) {
          setIsCommandPaletteOpen(false);
        } else if (layout.activeDrawer !== 'none') {
          layout.setActiveDrawer('none');
        } else if (ui.connectingSource) {
          store.setConnectingSource(null);
        } else if (ui.activeTool !== 'select') {
          store.setActiveTool('select');
        } else {
          store.clearSelection();
        }
      }
    }),
    [
      store,
      viewport,
      getCanvasCenter,
      handleDeleteSelected,
      handleSelectAll,
      handleAutoRouteAllCables,
      handleAutoAssignIps,
      handleUserFitAllFloors,
      handleToggleSnap,
      handleToggleGrid,
      isReadOnlyMode,
      showToast,
      recordAction,
      isCommandPaletteOpen,
      isShortcutModalOpen,
      layout,
      setIsCommandPaletteOpen,
      setIsExportModalOpen,
      setIsShortcutModalOpen
    ]
  );

  useKeyboardShortcuts(keymap, shortcutHandlers, isShortcutModalOpen);

  const handleToggle3D = useCallback(() => {
    recordAction('toggle_3d');
    viewport.toggleMode();
  }, [recordAction, viewport]);

  const replayRecentAction = useCallback(
    (entry: RecentActionEntry) => {
      switch (entry.id) {
        case 'auto_route_all':
          handleAutoRouteAllCables();
          break;
        case 'fit_screen':
          handleUserFitToScreen();
          break;
        case 'fit_all_floors':
          handleUserFitAllFloors();
          break;
        case 'generate_legend':
          handleGenerateLegend();
          break;
        case 'auto_assign_ip':
          handleAutoAssignIps({ preserveExistingValid: true });
          break;
        case 'auto_layer':
          handleAutoLayerDevices();
          break;
        case 'open_audit':
          openAuditModal();
          break;
        case 'open_bom':
          openBomModal();
          break;
        case 'open_export':
          openExportModal();
          break;
        case 'export_pdf_a4':
          void handleQuickExportA4Pdf();
          break;
        case 'open_excel_tree':
          openExcelTreeModal();
          break;
        case 'export_excel_tree':
          void handleExportRouterTreeExcel();
          break;
        case 'toggle_3d':
          handleToggle3D();
          break;
        case 'toggle_theme':
          handleToggleTheme();
          break;
        case 'add_rack':
          handleAddRack();
          break;
        case 'open_directory':
          openDirectoryModal();
          break;
        case 'open_shortcuts':
          openShortcutsModal();
          break;
        case 'open_guide':
          openGuideModal();
          break;
        case 'open_templates':
          openTemplateModal();
          break;
        case 'open_building':
          openBuildingModal();
          break;
        case 'save_now':
          handleSaveNow();
          break;
        case 'undo':
          handleUndo();
          break;
        case 'redo':
          handleRedo();
          break;
      }
    },
    [
      handleAutoRouteAllCables,
      handleUserFitToScreen,
      handleUserFitAllFloors,
      handleGenerateLegend,
      handleAutoAssignIps,
      handleAutoLayerDevices,
      openAuditModal,
      openBomModal,
      openExportModal,
      handleQuickExportA4Pdf,
      openExcelTreeModal,
      handleExportRouterTreeExcel,
      handleToggle3D,
      handleToggleTheme,
      handleAddRack,
      openDirectoryModal,
      openShortcutsModal,
      openGuideModal,
      openTemplateModal,
      openBuildingModal,
      handleSaveNow,
      handleUndo,
      handleRedo
    ]
  );

  return {
    getCanvasCenter,
    handleFitToScreen,
    handleFitAllFloors2D,
    getViewportSnapshot,
    handleDeleteSelected,
    handleUserFitToScreen,
    handleUserFitAllFloors,
    handleAutoRouteCable,
    handleAutoRouteAllCables,
    handleAutoAssignIps,
    handleQuickExportA4Pdf,
    handleExportRouterTreeExcel,
    handleQuickExportViewPng,
    handleQuickExportHtmlBoth,
    handleToggleSnap,
    handleToggleGrid,
    handleAutoLayerDevices,
    handleSelectLayerObjects,
    handleGenerateLegend,
    handleSaveNow,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    handleSelectAll,
    handleCopySelectedStyle,
    handlePasteSelectedStyle,
    handleJumpToNode,
    handleNavigateToAuditTarget,
    handleToggle3D,
    replayRecentAction
  };
}

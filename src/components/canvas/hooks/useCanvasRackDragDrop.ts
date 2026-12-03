import React, { useCallback, useMemo, useState } from 'react';
import type { Point2D } from '../../../cad/core/CADTypes';
import type { CADUnderlaySnapResult } from '../../../cad/geometry/CADUnderlaySnap';
import type {
  DiagramNode,
  ProjectState,
  RackSide,
  ServerRack
} from '../../../types/infrastructure';
import {
  canPlaceDeviceAtU,
  getPresetUHeight,
  getRackCanvasMetrics,
  isRackNodeCollapsed,
  pixelYToRackU
} from '../../../utils/rackGeometry';
import type { DraggingRackDeviceState, RackDropHit } from '../canvasTypes';

export interface UseCanvasRackDragDropParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  project: ProjectState;
  visibleRackNodes: DiagramNode[];
  draggedPresetName?: string | null;
  isReadOnlyMode: boolean;
  zoom: number;
  cadUnderlayEnabled: boolean;
  clientToCanvasCoord: (clientX: number, clientY: number) => { x: number; y: number };
  snapToCadUnderlay: (point: Point2D, toleranceCanvasPx: number) => CADUnderlaySnapResult | null;
  resolveRackForNode: (rackNode: DiagramNode) => ServerRack | undefined;
  onDropDevice: (presetName: string, x: number, y: number) => void;
  onDropDeviceIntoRack?: (
    presetName: string,
    rackId: string,
    preferredU: number,
    side?: RackSide
  ) => void;
  onUpdateNode?: (nodeId: string, partial: Partial<DiagramNode>) => void;
}

export function useCanvasRackDragDrop({
  containerRef,
  project,
  visibleRackNodes,
  draggedPresetName,
  isReadOnlyMode,
  zoom,
  cadUnderlayEnabled,
  clientToCanvasCoord,
  snapToCadUnderlay,
  resolveRackForNode,
  onDropDevice,
  onDropDeviceIntoRack,
  onUpdateNode
}: UseCanvasRackDragDropParams) {
  const [rackSides, setRackSides] = useState<Record<string, RackSide>>({});
  const [draggingRackDevice, setDraggingRackDevice] =
    useState<DraggingRackDeviceState | null>(null);
  const [rackDropPreview, setRackDropPreview] = useState<RackDropHit | null>(null);

  const hitTestRackSlot = useCallback(
    (
      canvasX: number,
      canvasY: number,
      unitHeight: number,
      excludeAssetId?: string
    ): RackDropHit | null => {
      for (let i = visibleRackNodes.length - 1; i >= 0; i--) {
        const rackNode = visibleRackNodes[i];
        if (isRackNodeCollapsed(rackNode)) continue;
        const rack = resolveRackForNode(rackNode);
        if (!rack) continue;

        const totalUnits = rack.totalUnits || 42;
        const metrics = getRackCanvasMetrics(rackNode, totalUnits);
        const activeSide: RackSide = rackSides[rack.id] || 'front';

        const withinX = canvasX >= rackNode.x && canvasX <= rackNode.x + rackNode.width;
        const withinY = canvasY >= metrics.slotsY - 4 && canvasY <= metrics.slotsBottomY + 4;

        if (withinX && withinY) {
          const relY = canvasY - metrics.slotsY;
          const startU = pixelYToRackU(relY, metrics.slotH, totalUnits, unitHeight);
          const valid = canPlaceDeviceAtU(
            rack,
            project.assets,
            startU,
            unitHeight,
            excludeAssetId,
            activeSide
          );
          return {
            rackId: rack.id,
            rackNodeId: rackNode.id,
            side: activeSide,
            startU,
            uHeight: unitHeight,
            valid
          };
        }
      }
      return null;
    },
    [visibleRackNodes, resolveRackForNode, rackSides, project.assets]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (isReadOnlyMode) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';

      const coord = clientToCanvasCoord(e.clientX, e.clientY);
      const presetName = draggedPresetName || '';
      if (presetName && !presetName.toLowerCase().includes('rack')) {
        const uHeight = getPresetUHeight(presetName);
        setRackDropPreview(hitTestRackSlot(coord.x, coord.y, uHeight));
      } else {
        setRackDropPreview(hitTestRackSlot(coord.x, coord.y, 1));
      }
    },
    [clientToCanvasCoord, draggedPresetName, hitTestRackSlot, isReadOnlyMode]
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.relatedTarget as Node)) {
        setRackDropPreview(null);
      }
    },
    [containerRef]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      if (isReadOnlyMode) return;
      e.preventDefault();
      const coord = clientToCanvasCoord(e.clientX, e.clientY);
      const presetName =
        e.dataTransfer.getData('presetName') ||
        e.dataTransfer.getData('text/plain') ||
        draggedPresetName;
      setRackDropPreview(null);

      if (!presetName) return;

      const isRackPreset = presetName.toLowerCase().includes('rack');
      if (!isRackPreset && onDropDeviceIntoRack) {
        const uHeight = getPresetUHeight(presetName);
        const hit = hitTestRackSlot(coord.x, coord.y, uHeight);
        if (hit) {
          onDropDeviceIntoRack(presetName, hit.rackId, hit.startU, hit.side);
          return;
        }
      }

      let dropX = coord.x;
      let dropY = coord.y;
      if (cadUnderlayEnabled && project.settings.snapToGrid) {
        const cadHit = snapToCadUnderlay(coord, 12 / Math.max(0.5, zoom));
        if (cadHit) {
          dropX = cadHit.point.x;
          dropY = cadHit.point.y;
        }
      }
      onDropDevice(presetName, dropX, dropY);
    },
    [
      cadUnderlayEnabled,
      clientToCanvasCoord,
      draggedPresetName,
      hitTestRackSlot,
      isReadOnlyMode,
      onDropDevice,
      onDropDeviceIntoRack,
      project.settings.snapToGrid,
      snapToCadUnderlay,
      zoom
    ]
  );

  const getDeviceColor = useCallback((cat?: string) => {
    switch (cat) {
      case 'core_switch':
        return '#0284c7';
      case 'switch':
        return '#0ea5e9';
      case 'router':
        return '#2563eb';
      case 'firewall':
        return '#dc2626';
      case 'server':
        return '#475569';
      case 'storage':
        return '#0f766e';
      case 'ups':
        return '#e11d48';
      case 'pdu':
        return '#9333ea';
      case 'odf':
        return '#06b6d4';
      case 'patch_panel':
        return '#64748b';
      case 'nvr':
        return '#d97706';
      default:
        return '#3b82f6';
    }
  }, []);

  const handleToggleRackSide = useCallback((rackId: string, nextSide: RackSide) => {
    setRackSides(prev => ({ ...prev, [rackId]: nextSide }));
  }, []);

  const handleToggleRackCollapse = useMemo(
    () =>
      onUpdateNode
        ? (targetRackNode: DiagramNode) => {
            onUpdateNode(targetRackNode.id, {
              customData: {
                ...(targetRackNode.customData || {}),
                collapsed: !isRackNodeCollapsed(targetRackNode)
              }
            });
          }
        : undefined,
    [onUpdateNode]
  );

  const handleToggleRackThermalOverlay = useMemo(
    () =>
      onUpdateNode
        ? (targetRackNode: DiagramNode) => {
            const currentVisible = targetRackNode.customData?.showThermalOverlay !== false;
            onUpdateNode(targetRackNode.id, {
              customData: {
                ...(targetRackNode.customData || {}),
                showThermalOverlay: !currentVisible
              }
            });
          }
        : undefined,
    [onUpdateNode]
  );

  return {
    rackSides,
    draggingRackDevice,
    setDraggingRackDevice,
    rackDropPreview,
    setRackDropPreview,
    hitTestRackSlot,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    getDeviceColor,
    handleToggleRackSide,
    handleToggleRackCollapse,
    handleToggleRackThermalOverlay
  };
}

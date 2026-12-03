import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CableEdge, DiagramNode, SelectionState } from '../../../types/infrastructure';
import type { TouchContextMenuState } from '../CanvasHudControls';
import type { CanvasConnectionBridge } from './useCanvasConnection';

export interface UseCanvasTouchAndContextMenuParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  viewportSize: { w: number; h: number };
  pan: { x: number; y: number };
  zoom: number;
  allNodes: DiagramNode[];
  selectedNodeIds: string[];
  selectedNodeIdSet: Set<string>;
  touchPointersRef: React.MutableRefObject<Map<number, { x: number; y: number }>>;
  pinchStateRef: React.MutableRefObject<{
    dist: number;
    midX: number;
    midY: number;
    zoom: number;
    panX: number;
    panY: number;
  } | null>;
  connectionBridgeRef: React.MutableRefObject<CanvasConnectionBridge | null>;
  clientToCanvasCoord: (clientX: number, clientY: number) => { x: number; y: number };
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onClearRackTooltip: () => void;
  onCancelForMultiTouch: () => void;
  onCancelForLongPressDrag: () => void;
}

export function useCanvasTouchAndContextMenu({
  containerRef,
  viewportSize,
  pan,
  zoom,
  allNodes,
  selectedNodeIds,
  selectedNodeIdSet,
  touchPointersRef,
  pinchStateRef,
  connectionBridgeRef,
  clientToCanvasCoord,
  onSelect,
  onClearRackTooltip,
  onCancelForMultiTouch,
  onCancelForLongPressDrag
}: UseCanvasTouchAndContextMenuParams) {
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [touchContextMenu, setTouchContextMenu] = useState<TouchContextMenuState | null>(null);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const openContextMenuAt = useCallback(
    (
      clientX: number,
      clientY: number,
      kind: 'node' | 'edge' | 'canvas',
      id: string,
      targetNodeIds?: string[]
    ) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const localX = rect ? clientX - rect.left : clientX;
      const localY = rect ? clientY - rect.top : clientY;
      setTouchContextMenu({
        kind,
        id,
        x: Math.max(12, Math.min(viewportSize.w - 268, localX - 24)),
        y: Math.max(12, Math.min(viewportSize.h - 280, localY - 12)),
        targetNodeIds,
        canvasX: (localX - pan.x) / zoom,
        canvasY: (localY - pan.y) / zoom
      });
    },
    [containerRef, pan.x, pan.y, viewportSize.h, viewportSize.w, zoom]
  );

  const scheduleLongPress = useCallback(
    (clientX: number, clientY: number, kind: 'node' | 'edge', id: string) => {
      clearLongPressTimer();
      longPressOriginRef.current = { x: clientX, y: clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        longPressOriginRef.current = null;
        onCancelForLongPressDrag();
        onSelect(kind, id);
        openContextMenuAt(clientX, clientY, kind, id, kind === 'node' ? [id] : undefined);
      }, 480);
    },
    [clearLongPressTimer, onCancelForLongPressDrag, onSelect, openContextMenuAt]
  );

  const handlePointerDownCapture = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (touchPointersRef.current.size >= 2) {
        clearLongPressTimer();
        setTouchContextMenu(null);
        onCancelForMultiTouch();

        const pts = Array.from(touchPointersRef.current.values());
        const p1 = pts[0];
        const p2 = pts[1];
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        pinchStateRef.current = {
          dist: Math.max(12, dist),
          midX,
          midY,
          zoom,
          panX: pan.x,
          panY: pan.y
        };
      }
    },
    [
      clearLongPressTimer,
      onCancelForMultiTouch,
      pan.x,
      pan.y,
      pinchStateRef,
      touchPointersRef,
      zoom
    ]
  );

  const handlePointerUpCapture = useCallback(
    (e: React.PointerEvent) => {
      clearLongPressTimer();
      if (e.pointerType !== 'touch') return;
      touchPointersRef.current.delete(e.pointerId);
      if (touchPointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }
    },
    [clearLongPressTimer, pinchStateRef, touchPointersRef]
  );

  const handleNodeContextMenu = useCallback(
    (e: React.MouseEvent, node: DiagramNode) => {
      e.preventDefault();
      e.stopPropagation();
      clearLongPressTimer();
      onClearRackTooltip();

      let targetIds: string[];
      if (selectedNodeIdSet.has(node.id) && selectedNodeIds.length > 1) {
        targetIds = selectedNodeIds;
      } else if (node.groupId) {
        const groupMembers = allNodes
          .filter(n => n.groupId === node.groupId)
          .map(n => n.id);
        if (groupMembers.length > 1) {
          onSelect('node', node.id, groupMembers.filter(id => id !== node.id));
          targetIds = groupMembers;
        } else {
          if (node.type === 'rack' || node.customData?.rackId) {
            onSelect('rack', node.customData?.rackId || node.id);
          } else {
            onSelect('node', node.id);
          }
          targetIds = [node.id];
        }
      } else {
        if (node.type === 'rack' || node.customData?.rackId) {
          onSelect('rack', node.customData?.rackId || node.id);
        } else {
          onSelect('node', node.id);
        }
        targetIds = [node.id];
      }

      openContextMenuAt(e.clientX, e.clientY, 'node', node.id, targetIds);
    },
    [
      allNodes,
      clearLongPressTimer,
      onClearRackTooltip,
      onSelect,
      openContextMenuAt,
      selectedNodeIdSet,
      selectedNodeIds
    ]
  );

  const handleCableContextMenu = useCallback(
    (e: React.MouseEvent, cable: CableEdge) => {
      e.preventDefault();
      e.stopPropagation();
      clearLongPressTimer();
      onSelect('edge', cable.id);
      openContextMenuAt(e.clientX, e.clientY, 'edge', cable.id);
    },
    [clearLongPressTimer, onSelect, openContextMenuAt]
  );

  const handleCanvasContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      clearLongPressTimer();
      const conn = connectionBridgeRef.current;
      if (conn?.rasterCableMode) {
        const coord = clientToCanvasCoord(e.clientX, e.clientY);
        const hitCable = conn.findRasterCableAtCoord(coord.x, coord.y);
        if (hitCable) {
          onSelect('edge', hitCable.id);
          openContextMenuAt(e.clientX, e.clientY, 'edge', hitCable.id);
          return;
        }
      }
      openContextMenuAt(e.clientX, e.clientY, 'canvas', 'canvas');
    },
    [clearLongPressTimer, clientToCanvasCoord, connectionBridgeRef, onSelect, openContextMenuAt]
  );

  return {
    longPressOriginRef,
    touchContextMenu,
    setTouchContextMenu,
    clearLongPressTimer,
    scheduleLongPress,
    handlePointerDownCapture,
    handlePointerUpCapture,
    handleNodeContextMenu,
    handleCableContextMenu,
    handleCanvasContextMenu
  };
}

import { useEffect, useRef } from 'react';
import type { CanvasTool } from '../../../store/useProjectStore';
import type { DiagramNode, ProjectState, SelectionState } from '../../../types/infrastructure';
import { isNodeEffectivelyLocked } from '../../../utils/layerPolicy';

export interface UseCanvasKeyboardShortcutsParams {
  isReadOnlyMode: boolean;
  activeTool: CanvasTool;
  trayDraftCount: number;
  measureDraftCount?: number;
  selectedNodeIds: string[];
  nodeMap: Map<string, DiagramNode>;
  projectSettings: ProjectState['settings'];
  projectAssets: ProjectState['assets'];
  onDeleteSelected: () => void;
  onNudgeNodes?: (nodeIds: string[], dx: number, dy: number) => void;
  onCommitTrayDraft: () => void;
  onPopMeasureVertex?: () => void;
  onCommitMeasureDraft?: () => void;
  onEscapeAll: () => void;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
}

export function useCanvasKeyboardShortcuts({
  isReadOnlyMode,
  activeTool,
  trayDraftCount,
  measureDraftCount = 0,
  selectedNodeIds,
  nodeMap,
  projectSettings,
  projectAssets,
  onDeleteSelected,
  onNudgeNodes,
  onCommitTrayDraft,
  onPopMeasureVertex,
  onCommitMeasureDraft,
  onEscapeAll,
  onSelect
}: UseCanvasKeyboardShortcutsParams) {
  const isSpacePressed = useRef(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.code === 'Space') {
        isSpacePressed.current = true;
      }

      if (e.key === 'Backspace' && activeTool === 'measure' && measureDraftCount > 0 && onPopMeasureVertex) {
        e.preventDefault();
        onPopMeasureVertex();
        return;
      }

      if (e.key === 'Enter' && activeTool === 'measure' && measureDraftCount >= 2 && onCommitMeasureDraft) {
        e.preventDefault();
        onCommitMeasureDraft();
        return;
      }

      if (activeTool === 'measure') {
        if (e.key === 'Escape') { onEscapeAll(); onSelect('none'); }
        if (['Delete', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isReadOnlyMode) {
        onDeleteSelected();
      } else if (
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight') &&
        !isReadOnlyMode &&
        onNudgeNodes &&
        selectedNodeIds.length > 0
      ) {
        const unlockedIds = selectedNodeIds.filter(id => {
          const n = nodeMap.get(id);
          return n && !isNodeEffectivelyLocked(n, projectSettings, projectAssets, isReadOnlyMode);
        });
        if (unlockedIds.length > 0) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          onNudgeNodes(unlockedIds, dx, dy);
        }
      } else if (e.key === 'Enter' && !isReadOnlyMode && activeTool === 'tray' && trayDraftCount >= 2) {
        e.preventDefault();
        onCommitTrayDraft();
      } else if (e.key === 'Escape') {
        onEscapeAll();
        onSelect('none');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressed.current = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    isReadOnlyMode,
    activeTool,
    trayDraftCount,
    measureDraftCount,
    selectedNodeIds,
    nodeMap,
    projectSettings,
    projectAssets,
    onDeleteSelected,
    onNudgeNodes,
    onCommitTrayDraft,
    onPopMeasureVertex,
    onCommitMeasureDraft,
    onEscapeAll,
    onSelect
  ]);

  return { isSpacePressed };
}

import { useEffect, useRef, useSyncExternalStore } from 'react';
import type {
  CablePoint,
  DiagramNode,
  MeasurementToolType,
  SelectionState
} from '../../types/infrastructure';
import type { FloorViewportMap, FloorViewportState } from '../../utils/floorViewportFit';
import type { DeviceConnectionFilter } from '../../utils/layerPolicy';

export type CanvasTool = 'select' | 'pan' | 'connect' | 'room' | 'tray' | 'rack' | 'cable' | 'text' | 'measure';

export interface LastMeasureCapture {
  points: CablePoint[];
  toolType: MeasurementToolType;
  pixelDistance: number;
}

export interface UIStateSnapshot {
  activeTool: CanvasTool;
  measureMode: MeasurementToolType;
  calibrationPickRequest: boolean;
  lastMeasureCapture: LastMeasureCapture | null;
  selection: SelectionState;
  zoom: number;
  pan: { x: number; y: number };
  floorViewports: FloorViewportMap;
  connectingSource: { nodeId: string; portId?: string } | null;
  deepInspectId: string | null;
  copiedStyle: DiagramNode['style'] | null;
  smartClipboardNodeIds: string[];
  hoveredNodeId: string | null;
  hoveredCableId: string | null;
  deviceConnectionFilter: DeviceConnectionFilter;
}

type StateUpdater<T> = T | ((prev: T) => T);

const INITIAL_UI_STATE: UIStateSnapshot = {
  activeTool: 'select',
  measureMode: 'distance',
  calibrationPickRequest: false,
  lastMeasureCapture: null,
  selection: { type: 'none' },
  zoom: 1,
  pan: { x: 50, y: 50 },
  floorViewports: {},
  connectingSource: null,
  deepInspectId: null,
  copiedStyle: null,
  smartClipboardNodeIds: [],
  hoveredNodeId: null,
  hoveredCableId: null,
  deviceConnectionFilter: 'all'
};

let uiState: UIStateSnapshot = INITIAL_UI_STATE;
let activeFloorIdTracker = '';
const listeners = new Set<() => void>();

function notifyUIListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function setUIState(updater: (prev: UIStateSnapshot) => UIStateSnapshot): void {
  const next = updater(uiState);
  if (Object.is(next, uiState)) return;
  uiState = next;
  notifyUIListeners();
}

export function getUIStateSnapshot(): UIStateSnapshot {
  return uiState;
}

export function subscribeUIState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetUIStateForTests(): void {
  activeFloorIdTracker = '';
  uiState = INITIAL_UI_STATE;
  notifyUIListeners();
}

export function useUISelector<T>(
  selector: (state: UIStateSnapshot) => T,
  isEqual: (a: T, b: T) => boolean = Object.is
): T {
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const isEqualRef = useRef(isEqual);
  isEqualRef.current = isEqual;

  const cacheRef = useRef<{
    hasValue: boolean;
    lastState: UIStateSnapshot;
    lastSelected: T;
  }>({
    hasValue: false,
    lastState: uiState,
    lastSelected: undefined as unknown as T
  });

  const getSelectedSnapshot = () => {
    const current = uiState;
    if (cacheRef.current.hasValue && Object.is(cacheRef.current.lastState, current)) {
      return cacheRef.current.lastSelected;
    }
    const nextSelected = selectorRef.current(current);
    if (cacheRef.current.hasValue && isEqualRef.current(cacheRef.current.lastSelected, nextSelected)) {
      cacheRef.current.lastState = current;
      return cacheRef.current.lastSelected;
    }
    cacheRef.current = {
      hasValue: true,
      lastState: current,
      lastSelected: nextSelected
    };
    return nextSelected;
  };

  return useSyncExternalStore(subscribeUIState, getSelectedSnapshot, getSelectedSnapshot);
}

export const uiActions = {
  setActiveTool(next: StateUpdater<CanvasTool>) {
    setUIState(prev => {
      const value = typeof next === 'function' ? (next as (p: CanvasTool) => CanvasTool)(prev.activeTool) : next;
      if (value === prev.activeTool) return prev;
      return {
        ...prev,
        activeTool: value,
        ...(value === 'measure' ? { selection: { type: 'none' as const }, connectingSource: null } : {}),
        ...(value !== 'measure' && prev.calibrationPickRequest ? { calibrationPickRequest: false } : {})
      };
    });
  },

  setMeasureMode(next: StateUpdater<MeasurementToolType>) {
    setUIState(prev => {
      const value =
        typeof next === 'function'
          ? (next as (p: MeasurementToolType) => MeasurementToolType)(prev.measureMode)
          : next;
      if (value === prev.measureMode) return prev;
      return { ...prev, measureMode: value };
    });
  },

  setCalibrationPickRequest(active: boolean) {
    setUIState(prev =>
      prev.calibrationPickRequest === active ? prev : { ...prev, calibrationPickRequest: active }
    );
  },

  setLastMeasureCapture(capture: LastMeasureCapture | null) {
    setUIState(prev =>
      prev.lastMeasureCapture === capture ? prev : { ...prev, lastMeasureCapture: capture }
    );
  },

  setSelection(next: StateUpdater<SelectionState>) {
    setUIState(prev => {
      const value =
        typeof next === 'function' ? (next as (p: SelectionState) => SelectionState)(prev.selection) : next;
      if (
        value === prev.selection ||
        (value.type === prev.selection.type &&
          value.id === prev.selection.id &&
          (value.additionalIds?.length || 0) === (prev.selection.additionalIds?.length || 0) &&
          (value.additionalIds || []).every((id, idx) => id === prev.selection.additionalIds?.[idx]))
      ) {
        return prev;
      }
      return { ...prev, selection: value };
    });
  },

  selectItem(type: SelectionState['type'], id?: string, additionalIds?: string[]) {
    uiActions.setSelection({ type, id, additionalIds });
  },

  toggleNodeSelection(nodeId: string) {
    uiActions.setSelection(prev => {
      if (prev.type !== 'node' || !prev.id) {
        return { type: 'node', id: nodeId };
      }
      const existing = [prev.id, ...(prev.additionalIds || [])];
      if (existing.includes(nodeId)) {
        const remaining = existing.filter(id => id !== nodeId);
        if (remaining.length === 0) return { type: 'none' };
        return { type: 'node', id: remaining[0], additionalIds: remaining.slice(1) };
      }
      return { type: 'node', id: prev.id, additionalIds: [...(prev.additionalIds || []), nodeId] };
    });
  },

  selectMultipleNodes(nodeIds: string[]) {
    const unique = Array.from(new Set(nodeIds));
    if (unique.length === 0) {
      uiActions.setSelection({ type: 'none' });
      return;
    }
    uiActions.setSelection({
      type: 'node',
      id: unique[0],
      additionalIds: unique.slice(1)
    });
  },

  clearSelection() {
    uiActions.setSelection({ type: 'none' });
  },

  setZoom(nextZoom: number) {
    setUIState(prev => {
      if (prev.zoom === nextZoom) return prev;
      const fid = activeFloorIdTracker;
      const nextFloorViewports = fid
        ? {
            ...prev.floorViewports,
            [fid]: { zoom: nextZoom, pan: { ...prev.pan } }
          }
        : prev.floorViewports;
      return {
        ...prev,
        zoom: nextZoom,
        floorViewports: nextFloorViewports
      };
    });
  },

  setPan(nextPan: { x: number; y: number }) {
    setUIState(prev => {
      if (prev.pan.x === nextPan.x && prev.pan.y === nextPan.y) return prev;
      const clonedPan = { x: nextPan.x, y: nextPan.y };
      const fid = activeFloorIdTracker;
      const nextFloorViewports = fid
        ? {
            ...prev.floorViewports,
            [fid]: { zoom: prev.zoom, pan: clonedPan }
          }
        : prev.floorViewports;
      return {
        ...prev,
        pan: clonedPan,
        floorViewports: nextFloorViewports
      };
    });
  },

  syncActiveFloorViewport(prevFloorId: string, nextFloorId: string) {
    if (!nextFloorId || activeFloorIdTracker === nextFloorId) {
      if (nextFloorId) activeFloorIdTracker = nextFloorId;
      return;
    }
    setUIState(prev => {
      const updatedMap: FloorViewportMap = { ...prev.floorViewports };
      const saveFromId = prevFloorId || activeFloorIdTracker;
      if (saveFromId) {
        updatedMap[saveFromId] = {
          zoom: prev.zoom,
          pan: { ...prev.pan }
        };
      }
      activeFloorIdTracker = nextFloorId;
      const storedNext = updatedMap[nextFloorId];
      if (storedNext) {
        return {
          ...prev,
          zoom: storedNext.zoom,
          pan: { ...storedNext.pan },
          floorViewports: updatedMap
        };
      }
      updatedMap[nextFloorId] = {
        zoom: prev.zoom,
        pan: { ...prev.pan }
      };
      return {
        ...prev,
        floorViewports: updatedMap
      };
    });
  },

  applyViewportToAllFloors(floorIds: string[], viewport: FloorViewportState) {
    setUIState(prev => {
      const nextPan = { x: viewport.pan.x, y: viewport.pan.y };
      const nextMap: FloorViewportMap = { ...prev.floorViewports };
      for (const fid of floorIds) {
        if (!fid) continue;
        nextMap[fid] = { zoom: viewport.zoom, pan: { ...nextPan } };
      }
      if (activeFloorIdTracker) {
        nextMap[activeFloorIdTracker] = { zoom: viewport.zoom, pan: { ...nextPan } };
      }
      return {
        ...prev,
        zoom: viewport.zoom,
        pan: nextPan,
        floorViewports: nextMap
      };
    });
  },

  resetAllFloorViewports(
    nextZoom = 1,
    nextPan: { x: number; y: number } = { x: 50, y: 50 },
    nextActiveFloorId?: string
  ) {
    if (nextActiveFloorId !== undefined) {
      activeFloorIdTracker = nextActiveFloorId;
    }
    const clonedPan = { x: nextPan.x, y: nextPan.y };
    const nextMap: FloorViewportMap = activeFloorIdTracker
      ? { [activeFloorIdTracker]: { zoom: nextZoom, pan: { ...clonedPan } } }
      : {};
    setUIState(prev => ({
      ...prev,
      zoom: nextZoom,
      pan: clonedPan,
      floorViewports: nextMap
    }));
  },

  setConnectingSource(next: StateUpdater<{ nodeId: string; portId?: string } | null>) {
    setUIState(prev => {
      const value =
        typeof next === 'function'
          ? (next as (p: { nodeId: string; portId?: string } | null) => { nodeId: string; portId?: string } | null)(
              prev.connectingSource
            )
          : next;
      if (
        value === prev.connectingSource ||
        (value?.nodeId === prev.connectingSource?.nodeId && value?.portId === prev.connectingSource?.portId)
      ) {
        return prev;
      }
      return { ...prev, connectingSource: value };
    });
  },

  setDeepInspectId(next: StateUpdater<string | null>) {
    setUIState(prev => {
      const value = typeof next === 'function' ? (next as (p: string | null) => string | null)(prev.deepInspectId) : next;
      if (value === prev.deepInspectId) return prev;
      return { ...prev, deepInspectId: value };
    });
  },

  setCopiedStyle(next: StateUpdater<DiagramNode['style'] | null>) {
    setUIState(prev => {
      const value =
        typeof next === 'function'
          ? (next as (p: DiagramNode['style'] | null) => DiagramNode['style'] | null)(prev.copiedStyle)
          : next;
      if (value === prev.copiedStyle) return prev;
      return { ...prev, copiedStyle: value };
    });
  },

  setSmartClipboardNodeIds(next: StateUpdater<string[]>) {
    setUIState(prev => {
      const value = typeof next === 'function' ? (next as (p: string[]) => string[])(prev.smartClipboardNodeIds) : next;
      if (value === prev.smartClipboardNodeIds) return prev;
      return { ...prev, smartClipboardNodeIds: value };
    });
  },

  setHoveredNodeId(nodeId: string | null) {
    setUIState(prev => (prev.hoveredNodeId === nodeId ? prev : { ...prev, hoveredNodeId: nodeId }));
  },

  setHoveredCableId(cableId: string | null) {
    setUIState(prev => (prev.hoveredCableId === cableId ? prev : { ...prev, hoveredCableId: cableId }));
  },

  setDeviceConnectionFilter(next: StateUpdater<DeviceConnectionFilter>) {
    setUIState(prev => {
      const value =
        typeof next === 'function'
          ? (next as (p: DeviceConnectionFilter) => DeviceConnectionFilter)(prev.deviceConnectionFilter)
          : next;
      if (value === prev.deviceConnectionFilter) return prev;
      return { ...prev, deviceConnectionFilter: value };
    });
  }
};

export function useUIActions(activeFloorId = '') {
  useEffect(() => {
    if (!activeFloorId) return;
    if (activeFloorIdTracker !== activeFloorId) {
      uiActions.syncActiveFloorViewport(activeFloorIdTracker, activeFloorId);
    }
  }, [activeFloorId]);

  return uiActions;
}

/**
 * Isolated UI & Viewport Interaction Slice.
 * Decouples ephemeral canvas interactions (selection, tool, zoom, pan, hover, per-floor viewports, style clipboard)
 * from structural project persistence and Undo/Redo history via useSyncExternalStore.
 */
export function useUIStateSlice(activeFloorId = '') {
  useUIActions(activeFloorId);
  const snapshot = useUISelector(s => s);

  return {
    ...snapshot,
    setActiveTool: uiActions.setActiveTool,
    setMeasureMode: uiActions.setMeasureMode,
    setCalibrationPickRequest: uiActions.setCalibrationPickRequest,
    setLastMeasureCapture: uiActions.setLastMeasureCapture,
    setSelection: uiActions.setSelection,
    selectItem: uiActions.selectItem,
    toggleNodeSelection: uiActions.toggleNodeSelection,
    selectMultipleNodes: uiActions.selectMultipleNodes,
    clearSelection: uiActions.clearSelection,
    setZoom: uiActions.setZoom,
    setPan: uiActions.setPan,
    syncActiveFloorViewport: uiActions.syncActiveFloorViewport,
    applyViewportToAllFloors: uiActions.applyViewportToAllFloors,
    resetAllFloorViewports: uiActions.resetAllFloorViewports,
    setConnectingSource: uiActions.setConnectingSource,
    setDeepInspectId: uiActions.setDeepInspectId,
    setCopiedStyle: uiActions.setCopiedStyle,
    setSmartClipboardNodeIds: uiActions.setSmartClipboardNodeIds,
    setHoveredNodeId: uiActions.setHoveredNodeId,
    setHoveredCableId: uiActions.setHoveredCableId,
    setDeviceConnectionFilter: uiActions.setDeviceConnectionFilter
  };
}

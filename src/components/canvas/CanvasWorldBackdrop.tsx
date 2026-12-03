import React from 'react';
import type {
  CableTray,
  DiagramNode,
  ProjectState,
  Room,
  SelectionState
} from '../../types/infrastructure';
import type { CanvasTool } from '../../store/useProjectStore';
import type { resolveCanvasAppearance } from '../../utils/canvasBackgrounds';

type CanvasAppearance = ReturnType<typeof resolveCanvasAppearance>;
import { getLockedLayerSet, isRoomEffectivelyLocked } from '../../utils/layerPolicy';
import { normalizeScalePxPerMeter } from '../../utils/scaleUtils';
import { CanvasTraysLayer } from './CanvasCablesLayer';
import { CanvasCoverageBackdrop } from './CanvasCoverageLayers';
import { CanvasRoomNode } from './CanvasRoomNode';
import type {
  CameraFovSessionState,
  ResizeHandleDir,
  WifiResizeSessionState
} from './canvasTypes';

export interface CanvasWorldBackdropProps {
  project: ProjectState;
  selection: SelectionState;
  activeTool: CanvasTool;
  zoom: number;
  pan: { x: number; y: number };
  isReadOnlyMode: boolean;
  canvasAppearance: CanvasAppearance;
  hiddenLayerSet: Set<string>;
  culledVisibleRooms: Room[];
  culledVisibleCableTrays: CableTray[];
  culledDeviceNodes: DiagramNode[];
  groupBounds: Array<[string, { minX: number; minY: number; maxX: number; maxY: number; count: number }]>;
  connectingSource: { nodeId: string; portId?: string } | null;
  isDrawingRoom: boolean;
  roomStartPos: { x: number; y: number } | null;
  trayDraftPoints: Array<{ x: number; y: number }>;
  currentMouseCanvas: { x: number; y: number };
  wifiResizeSession: WifiResizeSessionState | null;
  cameraFovSession: CameraFovSessionState | null;
  selectedNodeIdSet: Set<string>;
  hoveredNodeId: string | null;
  lowDetailMode: boolean;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onRoomSelectAndDragStart: (e: React.PointerEvent, room: Room) => void;
  onSelectRoom: (e: React.MouseEvent, roomId: string) => void;
  onStartRoomResize: (e: React.PointerEvent, room: Room, dir: ResizeHandleDir) => void;
  onSelectTrayAndDragStart: (trayId: string, e: React.PointerEvent) => void;
  onStartDragTrayVertex: (trayId: string, vertexIndex: number, e: React.PointerEvent) => void;
  onDoubleClickRoom?: (room: Room) => void;
}

const CanvasWorldBackdropComponent: React.FC<CanvasWorldBackdropProps> = ({
  project,
  selection,
  activeTool,
  zoom,
  pan,
  isReadOnlyMode,
  canvasAppearance,
  hiddenLayerSet,
  culledVisibleRooms,
  culledVisibleCableTrays,
  culledDeviceNodes,
  groupBounds,
  connectingSource,
  isDrawingRoom,
  roomStartPos,
  trayDraftPoints,
  currentMouseCanvas,
  wifiResizeSession,
  cameraFovSession,
  selectedNodeIdSet,
  hoveredNodeId,
  lowDetailMode,
  onSelect,
  onRoomSelectAndDragStart,
  onSelectRoom,
  onStartRoomResize,
  onSelectTrayAndDragStart,
  onStartDragTrayVertex,
  onDoubleClickRoom
}) => {
  const normalizedScale = normalizeScalePxPerMeter(project.settings.scale);
  const lockedTrayLayer = getLockedLayerSet(project.settings).has('trays');
  const roomPointerPassthrough =
    !isReadOnlyMode && (activeTool === 'connect' || Boolean(connectingSource) || activeTool === 'room');
  const trayPointerPassthrough =
    !isReadOnlyMode &&
    (activeTool === 'connect' ||
      Boolean(connectingSource) ||
      activeTool === 'room' ||
      activeTool === 'tray');

  return (
    <svg
      data-layer="world-backdrop"
      aria-hidden="true"
      className="w-full h-full absolute inset-0"
      style={{
        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        transformOrigin: '0 0'
      }}
    >
      {/* CAD Grid / Pattern */}
      {canvasAppearance.pattern !== 'none' && (
        <defs>
          <pattern
            id="cad-grid-pattern"
            width={project.settings.gridSize}
            height={project.settings.gridSize}
            patternUnits="userSpaceOnUse"
          >
            {canvasAppearance.pattern === 'dots' && (
              <circle cx="1.5" cy="1.5" r="1.15" fill={canvasAppearance.gridColor} />
            )}
            {canvasAppearance.pattern === 'lines' && (
              <path
                d={`M ${project.settings.gridSize} 0 L 0 0 0 ${project.settings.gridSize}`}
                fill="none"
                stroke={canvasAppearance.gridColor}
                strokeWidth="0.7"
                strokeOpacity="0.7"
              />
            )}
            {canvasAppearance.pattern === 'cross' && (
              <path
                d="M 1 4 L 7 4 M 4 1 L 4 7"
                fill="none"
                stroke={canvasAppearance.gridColor}
                strokeWidth="0.9"
              />
            )}
          </pattern>
        </defs>
      )}

      {canvasAppearance.pattern !== 'none' && (
        <rect
          data-canvas-bg="true"
          x="-2000"
          y="-2000"
          width="8000"
          height="8000"
          fill="url(#cad-grid-pattern)"
        />
      )}

      {canvasAppearance.imageUrl && canvasAppearance.imageMode === 'world' && (
        <image
          href={canvasAppearance.imageUrl}
          x={0}
          y={0}
          width={1600}
          height={1000}
          preserveAspectRatio="xMidYMid meet"
          opacity={canvasAppearance.imageOpacity}
          className="pointer-events-none"
        />
      )}

      {/* 1. LAYER: ROOMS */}
      {culledVisibleRooms.map(room => (
        <CanvasRoomNode
          key={room.id}
          room={room}
          isSelected={selection.type === 'room' && selection.id === room.id}
          roomLocked={isRoomEffectivelyLocked(room, project.settings, isReadOnlyMode)}
          zoom={zoom}
          scale={normalizedScale}
          isPointerPassthrough={roomPointerPassthrough}
          onSelectAndDragStart={onRoomSelectAndDragStart}
          onSelectRoom={onSelectRoom}
          onStartResize={onStartRoomResize}
          onDoubleClickRoom={onDoubleClickRoom}
        />
      ))}

      {/* 1b. LAYER: CULLED CABLE TRAYS & CONDUITS */}
      <CanvasTraysLayer
        trays={culledVisibleCableTrays}
        hideLabels={hiddenLayerSet.has('labels')}
        selectedTrayId={selection.type === 'tray' ? selection.id : null}
        lockedLayerTrays={lockedTrayLayer}
        isReadOnlyMode={isReadOnlyMode}
        isPointerPassthrough={trayPointerPassthrough}
        onSelectTray={onSelectTrayAndDragStart}
        onStartDragTrayVertex={onStartDragTrayVertex}
      />

      {/* LOGICAL GROUP FRAMES */}
      {groupBounds.map(([grpId, b]) => (
        <g key={`grp_${grpId}`} className="pointer-events-none">
          <rect
            x={b.minX - 10}
            y={b.minY - 14}
            width={b.maxX - b.minX + 20}
            height={b.maxY - b.minY + 24}
            rx="10"
            fill="#3b82f6"
            fillOpacity="0.04"
            stroke="#3b82f6"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text
            x={b.minX - 4}
            y={b.minY - 18}
            fill="#2563eb"
            fontSize="9"
            fontWeight="bold"
            fontFamily="monospace"
          >
            NHÓM ({b.count})
          </text>
        </g>
      ))}

      {/* Dynamic Room Drawing Preview */}
      {isDrawingRoom && roomStartPos && !isReadOnlyMode && (
        <rect
          x={Math.min(roomStartPos.x, currentMouseCanvas.x)}
          y={Math.min(roomStartPos.y, currentMouseCanvas.y)}
          width={Math.abs(currentMouseCanvas.x - roomStartPos.x)}
          height={Math.abs(currentMouseCanvas.y - roomStartPos.y)}
          fill="#3b82f6"
          fillOpacity="0.15"
          stroke="#2563eb"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
      )}

      {/* Dynamic Cable Tray Polyline Preview */}
      {activeTool === 'tray' && trayDraftPoints.length > 0 && !isReadOnlyMode && (
        <g className="pointer-events-none">
          <polyline
            points={[...trayDraftPoints, currentMouseCanvas].map(p => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke={project.activeMode === 'electrical' ? '#e11d48' : '#0284c7'}
            strokeWidth="16"
            strokeOpacity="0.24"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={[...trayDraftPoints, currentMouseCanvas].map(p => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke={project.activeMode === 'electrical' ? '#e11d48' : '#0284c7'}
            strokeWidth="2.2"
            strokeDasharray="6 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {trayDraftPoints.map((pt, idx) => (
            <circle
              key={`tray_draft_${idx}`}
              cx={pt.x}
              cy={pt.y}
              r="4.5"
              fill="#ffffff"
              stroke="#155EEF"
              strokeWidth="2"
            />
          ))}
        </g>
      )}

      {/* 2 & 3. LAYERS: WI-FI HEATMAP + CAMERA FOV */}
      <CanvasCoverageBackdrop
        culledDeviceNodes={culledDeviceNodes}
        assets={project.assets}
        scale={project.settings.scale}
        hiddenLayerSet={hiddenLayerSet}
        showCoverageRadius={Boolean(project.settings.showCoverageRadius)}
        coverageOpacity={project.settings.coverageOpacity}
        coverageDisplayMode={project.settings.coverageDisplayMode}
        wifiResizeSession={wifiResizeSession}
        cameraFovSession={cameraFovSession}
        selectedNodeIdSet={selectedNodeIdSet}
        hoveredNodeId={hoveredNodeId}
        connectingSource={connectingSource}
        isDrawingRoom={isDrawingRoom}
        activeTool={activeTool}
        lowDetailMode={lowDetailMode}
        onSelect={onSelect}
      />
    </svg>
  );
};

export const CanvasWorldBackdrop = React.memo(CanvasWorldBackdropComponent);
CanvasWorldBackdrop.displayName = 'CanvasWorldBackdrop';

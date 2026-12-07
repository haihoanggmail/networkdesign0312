import React, { useRef, useState } from 'react';
import { getLinearMeasurementSegment, resolveMeasurementPlacement } from '../../engineering/MeasurementPlacement';
import type { Point2D } from '../../cad/core/CADTypes';
import type { CADDocument } from '../../cad/core/CADTypes';
import type {
  DiagramNode,
  MeasurementAnnotation,
  MeasurementToolType,
  ProjectState,
  SelectionState
} from '../../types/infrastructure';
import type { CanvasTool } from '../../store/useProjectStore';
import {
  deriveProjectMeasurementContext,
  formatLinearValue,
  measureAnnotation
} from '../../engineering/MeasurementEngine';
import { resolveMeasurementAnnotation } from '../../engineering/MeasurementAnchorResolver';
import type { MeasurementConfidence } from '../../engineering/MeasurementTypes';
import { normalizeRotationDeg } from '../../utils/coverageUtils';
import { isNodeEffectivelyLocked } from '../../utils/layerPolicy';
import { normalizeScalePxPerMeter } from '../../utils/scaleUtils';
import type { AlignmentGuideLine, NodeOverlapReport } from '../../utils/snapGuides';
import { CanvasCoverageHandles } from './CanvasCoverageLayers';
import type {
  CadSnapHitState,
  CameraFovSessionState,
  DraggingRackDeviceState,
  MeasureSessionState,
  ReconnectingCableState,
  ResizeSessionState,
  RotationDragSessionState,
  WifiResizeSessionState
} from './canvasTypes';

export interface CanvasInteractiveOverlaysProps {
  project: ProjectState;
  activeTool?: CanvasTool;
  zoom: number;
  isReadOnlyMode: boolean;
  cadUnderlayDoc?: CADDocument | null;
  hiddenLayerSet: Set<string>;
  lockedLayerSet: Set<string>;
  culledDeviceNodes: DiagramNode[];
  visibleNodeMap: Map<string, DiagramNode>;
  selectedNodeIds: string[];
  selectedNodeIdSet: Set<string>;
  hoveredNodeId: string | null;
  connectingSource: { nodeId: string; portId?: string } | null;
  connectingSourceRect: { x: number; y: number; width: number; height: number } | null;
  reconnectingCable: ReconnectingCableState | null;
  currentMouseCanvas: { x: number; y: number };
  overlapReport: NodeOverlapReport;
  marqueeStart: { x: number; y: number } | null;
  draggingRackDevice: DraggingRackDeviceState | null;
  alignmentGuides: AlignmentGuideLine[];
  wifiResizeSession: WifiResizeSessionState | null;
  cameraFovSession: CameraFovSessionState | null;
  rotationDragSession: RotationDragSessionState | null;
  resizingSession: ResizeSessionState | null;
  measureSession: MeasureSessionState | null;
  cadSnapHit: CadSnapHitState | null;
  activePointerIdRef: React.MutableRefObject<number | null>;
  getNodeEffectiveRect: (
    nodeId: string
  ) => { x: number; y: number; width: number; height: number } | null;
  computeCadDistance: (
    start: Point2D,
    current: Point2D
  ) => { meters: number; cadUnits: number; unitShortLabel: string } | null;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onBeginDragSnapshot?: () => void;
  onSetWifiResizeSession: React.Dispatch<React.SetStateAction<WifiResizeSessionState | null>>;
  onSetCameraFovSession: React.Dispatch<React.SetStateAction<CameraFovSessionState | null>>;
  onSetRotationDragSession: React.Dispatch<React.SetStateAction<RotationDragSessionState | null>>;
  onDeleteMeasurementAnnotation?: (id: string) => void;
  onUpdateMeasurementAnnotation?: (id: string, partial: Partial<MeasurementAnnotation>) => void;
  selectedMeasurementId?: string | null;
  onSelectMeasurement?: (id: string) => void;
  onEditMeasurement?: (id: string) => void;
}

function getMeasurePalette(confidence: MeasurementConfidence) {
  if (confidence === 'verified') {
    return {
      stroke: '#10b981',
      fill: '#10b981',
      pillBg: '#064e3b',
      pillStroke: '#34d399',
      pillText: '#ecfdf5',
      subText: '#a7f3d0'
    };
  }
  if (confidence === 'unavailable') {
    return {
      stroke: '#f43f5e',
      fill: '#f43f5e',
      pillBg: '#4c0519',
      pillStroke: '#fb7185',
      pillText: '#ffe4e6',
      subText: '#fecdd3'
    };
  }
  return {
    stroke: '#155EEF',
    fill: '#155EEF',
    pillBg: '#0f172a',
    pillStroke: '#f59e0b',
    pillText: '#ffffff',
    subText: '#fde68a'
  };
}

const CanvasInteractiveOverlaysComponent: React.FC<CanvasInteractiveOverlaysProps> = ({
  project,
  activeTool,
  zoom,
  isReadOnlyMode,
  cadUnderlayDoc,
  hiddenLayerSet,
  lockedLayerSet,
  culledDeviceNodes,
  visibleNodeMap,
  selectedNodeIds,
  selectedNodeIdSet,
  hoveredNodeId,
  connectingSource,
  connectingSourceRect,
  reconnectingCable,
  currentMouseCanvas,
  overlapReport,
  marqueeStart,
  draggingRackDevice,
  alignmentGuides,
  wifiResizeSession,
  cameraFovSession,
  rotationDragSession,
  resizingSession,
  measureSession,
  cadSnapHit,
  activePointerIdRef,
  getNodeEffectiveRect,
  computeCadDistance,
  onSelect,
  onBeginDragSnapshot,
  onSetWifiResizeSession,
  onSetCameraFovSession,
  onSetRotationDragSession,
  onDeleteMeasurementAnnotation,
  onUpdateMeasurementAnnotation,
  selectedMeasurementId,
  onSelectMeasurement,
  onEditMeasurement
}) => {
  const dragRef = useRef<{ id: string; pointerId: number; start: Point2D; origin: Point2D; clientX: number; clientY: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef<string | null>(null);
  const [dragPreview, setDragPreview] = useState<{ id: string; point: Point2D } | null>(null);
  const worldPoint = (e: React.PointerEvent<SVGGElement>): Point2D | null => {
    const svg = e.currentTarget.ownerSVGElement;
    const matrix = e.currentTarget.getScreenCTM();
    if (!svg || !matrix) return null;
    try {
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const world = p.matrixTransform(matrix.inverse());
      return Number.isFinite(world.x) && Number.isFinite(world.y) ? { x: world.x, y: world.y } : null;
    } catch { return null; }
  };
  const cancelDrag = () => { dragRef.current = null; setDragPreview(null); };
  React.useEffect(() => { cancelDrag(); }, [activeTool, project.activeFloorId, isReadOnlyMode]);
  const measureCtx = deriveProjectMeasurementContext(project, cadUnderlayDoc);
  const savedMeasurements = (project.measurements || []).filter(
    m => !m.hidden && (!m.floorId || m.floorId === project.activeFloorId)
  );
  const invZMeasure = 1 / Math.max(0.4, Math.min(zoom, 1.8));

  const renderSingleMeasurementOverlay = (params: {
    key: string;
    toolType: MeasurementToolType;
    points: Point2D[];
    unit?: MeasurementAnnotation['unit'];
    labelPrefix?: string;
    isDraft: boolean;
    annotationId?: string;
    annotation?: MeasurementAnnotation;
  }) => {
    const { key, toolType, points, unit, labelPrefix, isDraft, annotationId, annotation } = params;
    if (points.length < 2) {
      if (points.length === 1 && isDraft) {
        return (
          <circle
            key={key}
            cx={points[0].x}
            cy={points[0].y}
            r={4.2 * invZMeasure}
            fill="#155EEF"
            stroke="#ffffff"
            strokeWidth={1.2 * invZMeasure}
            className="pointer-events-none"
          />
        );
      }
      return null;
    }

    const result = measureAnnotation(
      { toolType, points, unit: unit || project.settings.unit || 'm', labelPrefix },
      measureCtx
    );
    const palette = getMeasurePalette(result.confidence);
    const dashArr = isDraft ? `${6 * invZMeasure} ${4 * invZMeasure}` : undefined;
    const strokeW = 2 * invZMeasure;
    const tickLen = (toolType === 'dimension' ? 9 : 6.5) * invZMeasure;

    let labelX = points[0].x;
    let labelY = points[0].y - 16 * invZMeasure;
    let secondaryText = isDraft ? result.secondaryLabel : '';

    const cadDist =
      points.length === 2 &&
      (toolType === 'distance' || toolType === 'dimension') &&
      cadUnderlayDoc?.underlay.enabled &&
      cadUnderlayDoc.header.$INSUNITS !== 0
        ? computeCadDistance(points[0], points[1])
        : null;
    if (cadDist && isDraft) {
      const cadUnitStr =
        cadDist.cadUnits >= 100 ? String(Math.round(cadDist.cadUnits)) : cadDist.cadUnits.toFixed(2);
      secondaryText = `${secondaryText ? `${secondaryText} · ` : ''}${cadUnitStr} ${cadDist.unitShortLabel}`;
    }

    let geometryNodes: React.ReactNode = null;

    if (toolType === 'x_delta' || toolType === 'y_delta') {
      const p0 = points[0];
      const p1 = points[points.length - 1];
      const corner = toolType === 'x_delta' ? { x: p1.x, y: p0.y } : { x: p0.x, y: p1.y };
      const segLen = Math.hypot(corner.x - p0.x, corner.y - p0.y);
      if (segLen < 2 && isDraft) {
        return (
          <circle
            key={key}
            cx={p0.x}
            cy={p0.y}
            r={3.5 * invZMeasure}
            fill={palette.fill}
            className="pointer-events-none"
          />
        );
      }
      labelX = (p0.x + corner.x) / 2;
      labelY = (p0.y + corner.y) / 2 - 16 * invZMeasure;
      const nx = toolType === 'x_delta' ? 0 : 1;
      const ny = toolType === 'x_delta' ? 1 : 0;

      geometryNodes = (
        <>
          <line
            x1={corner.x}
            y1={corner.y}
            x2={p1.x}
            y2={p1.y}
            stroke={palette.stroke}
            strokeOpacity={0.45}
            strokeWidth={1.3 * invZMeasure}
            strokeDasharray={`${4 * invZMeasure} ${3 * invZMeasure}`}
          />
          <line
            x1={p0.x}
            y1={p0.y}
            x2={corner.x}
            y2={corner.y}
            stroke={palette.stroke}
            strokeWidth={strokeW}
            strokeDasharray={dashArr}
          />
          <line
            x1={p0.x - nx * tickLen}
            y1={p0.y - ny * tickLen}
            x2={p0.x + nx * tickLen}
            y2={p0.y + ny * tickLen}
            stroke={palette.stroke}
            strokeWidth={strokeW}
          />
          <line
            x1={corner.x - nx * tickLen}
            y1={corner.y - ny * tickLen}
            x2={corner.x + nx * tickLen}
            y2={corner.y + ny * tickLen}
            stroke={palette.stroke}
            strokeWidth={strokeW}
          />
          <circle cx={p0.x} cy={p0.y} r={3.5 * invZMeasure} fill={palette.fill} />
          <circle cx={corner.x} cy={corner.y} r={3.5 * invZMeasure} fill={palette.fill} />
          <circle cx={p1.x} cy={p1.y} r={2.8 * invZMeasure} fill={palette.fill} fillOpacity={0.6} />
        </>
      );
    } else if (toolType === 'polyline') {
      const polyStr = points.map(pt => `${pt.x},${pt.y}`).join(' ');
      const lastPt = points[points.length - 1];
      const prevPt = points[points.length - 2];
      labelX = (prevPt.x + lastPt.x) / 2;
      labelY = (prevPt.y + lastPt.y) / 2 - 18 * invZMeasure;

      geometryNodes = (
        <>
          <polyline
            points={polyStr}
            fill="none"
            stroke={palette.stroke}
            strokeWidth={strokeW}
            strokeDasharray={dashArr}
            strokeLinejoin="round"
          />
          {points.map((pt, i) => (
            <circle
              key={`${key}_pt_${i}`}
              cx={pt.x}
              cy={pt.y}
              r={(i === 0 || i === points.length - 1 ? 3.8 : 3) * invZMeasure}
              fill={palette.fill}
            />
          ))}
          {points.length >= 3 &&
            points.slice(1).map((pt, idx) => {
              const a = points[idx];
              const segPx = Math.hypot(pt.x - a.x, pt.y - a.y);
              if (segPx < 36 * invZMeasure) return null;
              const segM =
                result.segmentMeters && result.segmentMeters[idx] !== undefined
                  ? result.segmentMeters[idx]
                  : null;
              const segTxt = formatLinearValue(segM, result.unit, result.confidence, segPx);
              return (
                <text
                  key={`${key}_seg_${idx}`}
                  x={(a.x + pt.x) / 2}
                  y={(a.y + pt.y) / 2 - 6 * invZMeasure}
                  textAnchor="middle"
                  fill={palette.stroke}
                  fontSize={9.5 * invZMeasure}
                  fontWeight="700"
                  fontFamily="ui-monospace, monospace"
                >
                  {segTxt}
                </text>
              );
            })}
        </>
      );
    } else if (toolType === 'area') {
      const polyStr = points.map(pt => `${pt.x},${pt.y}`).join(' ');
      const sum = points.reduce(
        (acc, pt) => ({ x: acc.x + pt.x, y: acc.y + pt.y }),
        { x: 0, y: 0 }
      );
      labelX = sum.x / points.length;
      labelY = sum.y / points.length;
      if (!isDraft) {
        secondaryText = result.secondaryLabel;
      }

      geometryNodes = (
        <>
          <polygon
            points={polyStr}
            fill={palette.fill}
            fillOpacity={0.14}
            stroke={palette.stroke}
            strokeWidth={strokeW}
            strokeDasharray={dashArr || `${5 * invZMeasure} ${3 * invZMeasure}`}
            strokeLinejoin="round"
          />
          {points.map((pt, i) => (
            <circle
              key={`${key}_area_pt_${i}`}
              cx={pt.x}
              cy={pt.y}
              r={3.4 * invZMeasure}
              fill={palette.fill}
            />
          ))}
        </>
      );
    } else if (toolType === 'angle') {
      if (points.length === 2) {
        const [a, vertex] = points;
        labelX = vertex.x + 24 * invZMeasure;
        labelY = vertex.y - 16 * invZMeasure;
        geometryNodes = (
          <>
            <line
              x1={a.x}
              y1={a.y}
              x2={vertex.x}
              y2={vertex.y}
              stroke={palette.stroke}
              strokeWidth={strokeW}
              strokeDasharray={dashArr}
            />
            <circle cx={a.x} cy={a.y} r={3.5 * invZMeasure} fill={palette.fill} />
            <circle cx={vertex.x} cy={vertex.y} r={4 * invZMeasure} fill={palette.fill} />
          </>
        );
      } else {
        const [a, vertex, c] = points;
        const vax = a.x - vertex.x;
        const vay = a.y - vertex.y;
        const vcx = c.x - vertex.x;
        const vcy = c.y - vertex.y;
        const magA = Math.hypot(vax, vay);
        const magC = Math.hypot(vcx, vcy);
        const arcR = Math.max(8 * invZMeasure, Math.min(28 * invZMeasure, Math.min(magA, magC) * 0.45));
        let arcPath = '';
        let bisectorX = 1;
        let bisectorY = -1;
        if (magA > 1e-3 && magC > 1e-3) {
          const uax = vax / magA;
          const uay = vay / magA;
          const ucx = vcx / magC;
          const ucy = vcy / magC;
          const sx = vertex.x + uax * arcR;
          const sy = vertex.y + uay * arcR;
          const ex = vertex.x + ucx * arcR;
          const ey = vertex.y + ucy * arcR;
          const cross = uax * ucy - uay * ucx;
          const sweepFlag = cross >= 0 ? 1 : 0;
          arcPath = `M ${sx} ${sy} A ${arcR} ${arcR} 0 0 ${sweepFlag} ${ex} ${ey}`;
          const bx = uax + ucx;
          const by = uay + ucy;
          const bMag = Math.hypot(bx, by);
          if (bMag > 1e-3) {
            bisectorX = bx / bMag;
            bisectorY = by / bMag;
          } else {
            bisectorX = -uay;
            bisectorY = uax;
          }
        }
        labelX = vertex.x + bisectorX * (arcR + 22 * invZMeasure);
        labelY = vertex.y + bisectorY * (arcR + 22 * invZMeasure);

        geometryNodes = (
          <>
            <line
              x1={vertex.x}
              y1={vertex.y}
              x2={a.x}
              y2={a.y}
              stroke={palette.stroke}
              strokeWidth={strokeW}
              strokeDasharray={dashArr}
            />
            <line
              x1={vertex.x}
              y1={vertex.y}
              x2={c.x}
              y2={c.y}
              stroke={palette.stroke}
              strokeWidth={strokeW}
              strokeDasharray={dashArr}
            />
            {arcPath && (
              <path
                d={arcPath}
                fill="none"
                stroke={palette.stroke}
                strokeWidth={1.8 * invZMeasure}
              />
            )}
            <circle cx={a.x} cy={a.y} r={3.5 * invZMeasure} fill={palette.fill} />
            <circle cx={vertex.x} cy={vertex.y} r={4.2 * invZMeasure} fill={palette.fill} />
            <circle cx={c.x} cy={c.y} r={3.5 * invZMeasure} fill={palette.fill} />
          </>
        );
      }
    } else {
      // distance / dimension
      const p0 = points[0];
      const p1 = points[points.length - 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const distPx = Math.hypot(dx, dy);
      if (distPx <= 1e-9 && isDraft) {
        return (
          <circle
            key={key}
            cx={p0.x}
            cy={p0.y}
            r={3.5 * invZMeasure}
            fill={palette.fill}
            className="pointer-events-none"
          />
        );
      }
      const nx = distPx > 0 ? -dy / distPx : 0;
      const ny = distPx > 0 ? dx / distPx : 1;
      labelX = (p0.x + p1.x) / 2;
      labelY = (p0.y + p1.y) / 2 - 16 * invZMeasure;

      geometryNodes = (
        <>
          <line
            x1={p0.x}
            y1={p0.y}
            x2={p1.x}
            y2={p1.y}
            stroke={palette.stroke}
            strokeWidth={strokeW}
            strokeDasharray={dashArr}
          />
          <line
            x1={p0.x - nx * tickLen}
            y1={p0.y - ny * tickLen}
            x2={p0.x + nx * tickLen}
            y2={p0.y + ny * tickLen}
            stroke={palette.stroke}
            strokeWidth={strokeW}
          />
          <line
            x1={p1.x - nx * tickLen}
            y1={p1.y - ny * tickLen}
            x2={p1.x + nx * tickLen}
            y2={p1.y + ny * tickLen}
            stroke={palette.stroke}
            strokeWidth={strokeW}
          />
          {distPx > 1e-9 && (() => {
            const arrow = Math.min(8 * invZMeasure, distPx / 3);
            const ux = dx / distPx, uy = dy / distPx;
            return <path d={`M ${p0.x + ux * arrow + nx * arrow / 2} ${p0.y + uy * arrow + ny * arrow / 2} L ${p0.x} ${p0.y} L ${p0.x + ux * arrow - nx * arrow / 2} ${p0.y + uy * arrow - ny * arrow / 2} M ${p1.x - ux * arrow + nx * arrow / 2} ${p1.y - uy * arrow + ny * arrow / 2} L ${p1.x} ${p1.y} L ${p1.x - ux * arrow - nx * arrow / 2} ${p1.y - uy * arrow - ny * arrow / 2}`} stroke={palette.stroke} strokeWidth={strokeW} fill="none" />;
          })()}
          <circle cx={p0.x} cy={p0.y} r={3.5 * invZMeasure} fill={palette.fill} />
          <circle cx={p1.x} cy={p1.y} r={3.5 * invZMeasure} fill={palette.fill} />
        </>
      );
    }

    const offset = annotation && dragPreview?.id === annotation.id ? dragPreview.point : annotation?.offsetPoint;
    const placement = resolveMeasurementPlacement(toolType, points, offset);
    const segment = getLinearMeasurementSegment(toolType, points);
    if (placement) {
      const originalLabel = { x: labelX, y: labelY };
      labelX = placement.label.x;
      labelY = placement.label.y;
      if (placement.line) {
        const { a, sourceEnd, start, finish, ux, uy, nx, ny, length } = placement.line;
        const arrow = Math.min(8 * invZMeasure, length / 3);
        geometryNodes = <>
          <line x1={a.x} y1={a.y} x2={start.x} y2={start.y} stroke={palette.stroke} strokeWidth={1.2 * invZMeasure} />
          <line x1={sourceEnd.x} y1={sourceEnd.y} x2={finish.x} y2={finish.y} stroke={palette.stroke} strokeWidth={1.2 * invZMeasure} />
          <line x1={start.x} y1={start.y} x2={finish.x} y2={finish.y} stroke={palette.stroke} strokeWidth={strokeW} />
          <path d={`M ${start.x + ux * arrow + nx * arrow / 2} ${start.y + uy * arrow + ny * arrow / 2} L ${start.x} ${start.y} L ${start.x + ux * arrow - nx * arrow / 2} ${start.y + uy * arrow - ny * arrow / 2} M ${finish.x - ux * arrow + nx * arrow / 2} ${finish.y - uy * arrow + ny * arrow / 2} L ${finish.x} ${finish.y} L ${finish.x - ux * arrow - nx * arrow / 2} ${finish.y - uy * arrow - ny * arrow / 2}`} stroke={palette.stroke} strokeWidth={strokeW} fill="none" />
        </>;
      } else {
        geometryNodes = <>{geometryNodes}<line x1={originalLabel.x} y1={originalLabel.y} x2={labelX} y2={labelY} stroke={palette.stroke} strokeDasharray="4 3" strokeWidth={invZMeasure} /></>;
      }
    }
    // A saved annotation is not a network device. Its label can be edited in both tools.
    // Only Select mode enables dragging/hit-testing the measurement line.
    const selectable = Boolean(annotation && (activeTool === 'select' || activeTool === 'measure') && !isReadOnlyMode && onUpdateMeasurementAnnotation && onEditMeasurement);
    const selected = selectable && annotation?.id === selectedMeasurementId;
    const canDrag = selectable && activeTool === 'select' && !annotation?.locked;
    const hitLine = placement?.line ? { a: placement.line.start, b: placement.line.finish } : segment ? { a: segment.a, b: segment.end } : undefined;
    const showSecondary = Boolean(secondaryText);
    const maxLineChars = Math.max(result.primaryLabel.length, showSecondary ? secondaryText.length : 0);
    const badgeW = Math.max(64 * invZMeasure, (maxLineChars * 6.5 + 18) * invZMeasure);
    const badgeH = (showSecondary ? 34 : 22) * invZMeasure;
    const canDelete = Boolean(!isDraft && annotationId && activeTool === 'measure' && !isReadOnlyMode && onDeleteMeasurementAnnotation);

    return (
      <g key={key} className="pointer-events-none"
        data-measure-action={selectable ? 'edit' : undefined}
        data-measurement-id={annotation?.id}
        onPointerDown={selectable ? e => {
          if (e.button !== 0 || !annotation) return;
          e.stopPropagation();
          suppressClickRef.current = null;
          onSelectMeasurement?.(annotation.id);
          // In Measure mode (or when locked), the click below opens the editor;
          // do not start a drag or let the canvas record a new measuring point.
          if (!canDrag) return;
          const start = worldPoint(e);
          if (!start) return;
          const origin = placement?.label || { x: labelX, y: labelY };
          dragRef.current = { id: annotation.id, pointerId: e.pointerId, start, origin, clientX: e.clientX, clientY: e.clientY, moved: false };
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* click still opens the editor */ }
        } : undefined}
        onPointerMove={selectable ? e => {
          const drag = dragRef.current;
          if (!drag || drag.id !== annotation?.id || drag.pointerId !== e.pointerId) return;
          e.stopPropagation();
          const p = worldPoint(e);
          if (!p) return;
          if (!drag.moved && Math.hypot(e.clientX - drag.clientX, e.clientY - drag.clientY) < 3) return;
          drag.moved = true;
          setDragPreview({ id: drag.id, point: { x: drag.origin.x + p.x - drag.start.x, y: drag.origin.y + p.y - drag.start.y } });
        } : undefined}
        onPointerUp={selectable ? e => {
          // A saved label must not finish or cancel a live measurement on the canvas.
          e.stopPropagation();
          const drag = dragRef.current;
          if (!drag || drag.id !== annotation?.id || drag.pointerId !== e.pointerId) return;
          const p = worldPoint(e);
          cancelDrag();
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          if (drag.moved) {
            suppressClickRef.current = drag.id;
            if (p && !annotation?.locked) onUpdateMeasurementAnnotation?.(drag.id, { offsetPoint: { x: drag.origin.x + p.x - drag.start.x, y: drag.origin.y + p.y - drag.start.y } });
          } else {
            onEditMeasurement?.(drag.id);
          }
        } : undefined}
        onPointerCancel={selectable ? e => { e.stopPropagation(); cancelDrag(); } : undefined}
        onLostPointerCapture={selectable ? cancelDrag : undefined}
        onClick={selectable ? e => {
          e.stopPropagation();
          if (!annotation) return;
          if (suppressClickRef.current === annotation.id) { suppressClickRef.current = null; return; }
          // Independent click path: does not depend on pointer capture/drag state.
          onEditMeasurement?.(annotation.id);
        } : undefined}
        onDoubleClick={selectable ? e => { e.stopPropagation(); if (annotation) onEditMeasurement?.(annotation.id); } : undefined}
        onContextMenu={selectable ? e => { e.preventDefault(); e.stopPropagation(); if (annotation) onEditMeasurement?.(annotation.id); } : undefined}
      >
        {geometryNodes}
        {selectable && activeTool === 'select' && hitLine && <line x1={hitLine.a.x} y1={hitLine.a.y} x2={hitLine.b.x} y2={hitLine.b.y} stroke="transparent" strokeWidth={Math.max(10 / zoom, 2)} style={{ pointerEvents: 'stroke', cursor: canDrag ? 'move' : 'pointer' }} />}
        <g transform={`translate(${labelX}, ${labelY})`} style={selectable ? { pointerEvents: 'all', cursor: canDrag ? 'move' : 'pointer' } : { pointerEvents: 'none' }}
          data-testid={selectable ? `measurement-label-${annotation?.id}` : undefined}>
          {selectable && <title>{annotation?.locked ? 'Đã khóa · Nhấp để mở khóa' : activeTool === 'measure' ? 'Nhấp để sửa kích thước đã lưu' : 'Nhấp để sửa · Kéo để dời kích thước'}</title>}
          <rect
            x={-badgeW / 2}
            y={-badgeH / 2}
            width={badgeW}
            height={badgeH}
            rx={5 * invZMeasure}
            fill={palette.pillBg}
            style={{ pointerEvents: selectable ? 'all' : 'none' }}
            stroke={selected ? '#38bdf8' : palette.pillStroke}
            strokeWidth={(selected ? 2.6 : 1.2) * invZMeasure}
          />
          <text
            x={0}
            y={(showSecondary ? -2.5 : 3.8) * invZMeasure}
            textAnchor="middle"
            fill={palette.pillText}
            fontSize={10.8 * invZMeasure}
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            {result.primaryLabel}
          </text>
          {showSecondary && (
            <text
              x={0}
              y={11 * invZMeasure}
              textAnchor="middle"
              fill={palette.subText}
              fontSize={8.8 * invZMeasure}
              fontWeight="600"
              fontFamily="ui-monospace, monospace"
            >
              {secondaryText}
            </text>
          )}
          {selectable && annotation && (
            <g
              data-measure-action="edit"
              data-testid={`measurement-edit-${annotation.id}`}
              role="button"
              tabIndex={0}
              aria-label="Chỉnh sửa đối tượng đo"
              transform={`translate(${-badgeW / 2 - 11 * invZMeasure}, 0)`}
              style={{ pointerEvents: 'all', cursor: 'pointer' }}
              onPointerDown={e => e.stopPropagation()}
              onPointerUp={e => e.stopPropagation()}
              onClick={e => { e.stopPropagation(); onEditMeasurement?.(annotation.id); }}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onEditMeasurement?.(annotation.id); } }}
            >
              <circle r={9 * invZMeasure} fill="#1e3a8a" stroke="#93c5fd" strokeWidth={invZMeasure} />
              <path d={`M ${-4 * invZMeasure} ${2 * invZMeasure} L ${2 * invZMeasure} ${-4 * invZMeasure} L ${4 * invZMeasure} ${-2 * invZMeasure} L ${-2 * invZMeasure} ${4 * invZMeasure} L ${-4 * invZMeasure} ${4 * invZMeasure} Z`} fill="#dbeafe" pointerEvents="none" />
              <title>Chỉnh sửa đối tượng đo</title>
            </g>
          )}
          {canDelete && (
            <g
              data-measure-action="delete"
              transform={`translate(${badgeW / 2 + 10 * invZMeasure}, 0)`}
              style={{ pointerEvents: 'auto' }}
              className="cursor-pointer"
              onPointerDown={e => e.stopPropagation()}
              onClick={e => {
                e.stopPropagation();
                onDeleteMeasurementAnnotation?.(annotationId!);
              }}
            >
              <circle
                cx={0}
                cy={0}
                r={7.5 * invZMeasure}
                fill="#0f172a"
                stroke="#fb7185"
                strokeWidth={1.1 * invZMeasure}
              />
              <text
                x={0}
                y={3.2 * invZMeasure}
                textAnchor="middle"
                fill="#fda4af"
                fontSize={10 * invZMeasure}
                fontWeight="700"
              >
                ×
              </text>
              <title>Xóa kích thước đã lưu</title>
            </g>
          )}
        </g>
      </g>
    );
  };

  return (
    <>
      {reconnectingCable && !isReadOnlyMode && (
        <line
          x1={reconnectingCable.anchorX}
          y1={reconnectingCable.anchorY}
          x2={currentMouseCanvas.x}
          y2={currentMouseCanvas.y}
          stroke="#10b981"
          strokeWidth="2.5"
          strokeDasharray="5 3"
          className="pointer-events-none"
        />
      )}

      {connectingSourceRect && !isReadOnlyMode && (
        <line
          x1={connectingSourceRect.x + connectingSourceRect.width / 2}
          y1={connectingSourceRect.y + connectingSourceRect.height / 2}
          x2={currentMouseCanvas.x}
          y2={currentMouseCanvas.y}
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeDasharray="4 4"
          className="pointer-events-none"
        />
      )}

      {overlapReport.pairs.map((pair, idx) => (
        <rect
          key={`ovl_${pair.aId}_${pair.bId}_${idx}`}
          x={pair.overlapRect.x}
          y={pair.overlapRect.y}
          width={pair.overlapRect.width}
          height={pair.overlapRect.height}
          fill="#ef4444"
          fillOpacity="0.16"
          stroke="#dc2626"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          className="pointer-events-none"
        />
      ))}

      {marqueeStart && (
        <rect
          x={Math.min(marqueeStart.x, currentMouseCanvas.x)}
          y={Math.min(marqueeStart.y, currentMouseCanvas.y)}
          width={Math.abs(currentMouseCanvas.x - marqueeStart.x)}
          height={Math.abs(currentMouseCanvas.y - marqueeStart.y)}
          fill="#3b82f6"
          fillOpacity="0.12"
          stroke="#2563eb"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          className="pointer-events-none"
        />
      )}

      {draggingRackDevice && draggingRackDevice.hasMoved && !isReadOnlyMode && (
        <g
          transform={`translate(${draggingRackDevice.currentX - 110}, ${draggingRackDevice.currentY - 12})`}
          className="pointer-events-none"
        >
          <rect
            width="220"
            height={Math.max(22, draggingRackDevice.uHeight * 14)}
            rx="4"
            fill="#0f172a"
            fillOpacity="0.92"
            stroke={draggingRackDevice.color}
            strokeWidth="2"
            filter="drop-shadow(0 6px 12px rgba(0,0,0,0.4))"
          />
          <text x="12" y="15" fill="#ffffff" fontSize="10" fontWeight="bold">
            {draggingRackDevice.label} ({draggingRackDevice.uHeight}U)
          </text>
        </g>
      )}

      {alignmentGuides.map((g, idx) => {
        const isCenter = g.kind === 'center';
        const guideColor =
          g.sourceKind === 'guide' ? '#06b6d4' : isCenter ? '#0ea5e9' : '#f43f5e';
        const invZ = 1 / Math.max(0.35, zoom);
        const strokeW = 1.4 * invZ;
        const dashArr = `${5 * invZ} ${3.5 * invZ}`;
        const tick = 4.5 * invZ;
        const labelText = `${g.alignLabel} · ${Math.round(g.pos)}`;
        const badgeW = (labelText.length * 5.6 + 12) * invZ;
        const badgeH = 16 * invZ;

        if (g.orientation === 'vertical') {
          const labelY = g.from + 14 * invZ;
          return (
            <g key={`align_v_${idx}`} className="pointer-events-none">
              <line
                x1={g.pos}
                y1={g.from}
                x2={g.pos}
                y2={g.to}
                stroke={guideColor}
                strokeWidth={strokeW}
                strokeDasharray={dashArr}
              />
              <line
                x1={g.pos - tick}
                y1={g.from}
                x2={g.pos + tick}
                y2={g.from}
                stroke={guideColor}
                strokeWidth={strokeW}
              />
              <line
                x1={g.pos - tick}
                y1={g.to}
                x2={g.pos + tick}
                y2={g.to}
                stroke={guideColor}
                strokeWidth={strokeW}
              />
              <g transform={`translate(${g.pos + 6 * invZ}, ${labelY})`}>
                <rect x={0} y={-badgeH / 2} width={badgeW} height={badgeH} rx={4 * invZ} fill={guideColor} />
                <text
                  x={badgeW / 2}
                  y={3.2 * invZ}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={9 * invZ}
                  fontWeight="700"
                  fontFamily="ui-monospace, monospace"
                >
                  {labelText}
                </text>
              </g>
            </g>
          );
        }

        const labelX = g.from + 12 * invZ + badgeW / 2;
        return (
          <g key={`align_h_${idx}`} className="pointer-events-none">
            <line
              x1={g.from}
              y1={g.pos}
              x2={g.to}
              y2={g.pos}
              stroke={guideColor}
              strokeWidth={strokeW}
              strokeDasharray={dashArr}
            />
            <line
              x1={g.from}
              y1={g.pos - tick}
              x2={g.from}
              y2={g.pos + tick}
              stroke={guideColor}
              strokeWidth={strokeW}
            />
            <line
              x1={g.to}
              y1={g.pos - tick}
              x2={g.to}
              y2={g.pos + tick}
              stroke={guideColor}
              strokeWidth={strokeW}
            />
            <g transform={`translate(${labelX}, ${g.pos - 11 * invZ})`}>
              <rect
                x={-badgeW / 2}
                y={-badgeH / 2}
                width={badgeW}
                height={badgeH}
                rx={4 * invZ}
                fill={guideColor}
              />
              <text
                x={0}
                y={3.2 * invZ}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={9 * invZ}
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
              >
                {labelText}
              </text>
            </g>
          </g>
        );
      })}

      {/* Interactive Wi-Fi & Camera FOV Resize/Angle Handles */}
      <CanvasCoverageHandles
        culledDeviceNodes={culledDeviceNodes}
        assets={project.assets}
        settings={project.settings}
        zoom={zoom}
        hiddenLayerSet={hiddenLayerSet}
        lockedLayerSet={lockedLayerSet}
        isReadOnlyMode={isReadOnlyMode}
        connectingSource={connectingSource}
        selectedNodeIds={selectedNodeIds}
        selectedNodeIdSet={selectedNodeIdSet}
        hoveredNodeId={hoveredNodeId}
        wifiResizeSession={wifiResizeSession}
        cameraFovSession={cameraFovSession}
        activePointerIdRef={activePointerIdRef}
        onSelect={onSelect}
        onBeginDragSnapshot={onBeginDragSnapshot}
        onSetWifiResizeSession={onSetWifiResizeSession}
        onSetCameraFovSession={onSetCameraFovSession}
      />

      {/* MS Word-Style 360-degree Interactive Rotation Handle */}
      {!isReadOnlyMode &&
        !connectingSource &&
        selectedNodeIds.length === 1 &&
        (() => {
          const targetId = selectedNodeIds[0];
          const node = visibleNodeMap.get(targetId);
          if (!node) return null;
          if (isNodeEffectivelyLocked(node, project.settings, project.assets, isReadOnlyMode)) {
            return null;
          }
          const effRect = getNodeEffectiveRect(node.id) || node;
          const cx = effRect.x + effRect.width / 2;
          const cy = effRect.y + effRect.height / 2;
          const invZ = 1 / Math.max(0.45, Math.min(zoom, 1.8));
          const framePad = 5 * invZ;
          const stemTopOffset = effRect.height / 2 + framePad + 20 * invZ;
          const isRotActive = rotationDragSession?.nodeId === node.id;
          const activeRot = isRotActive
            ? rotationDragSession.currentDeg
            : normalizeRotationDeg(node.rotation || 0);
          const rad = ((activeRot - 90) * Math.PI) / 180;
          const edgeX = cx + (effRect.height / 2 + framePad) * Math.cos(rad);
          const edgeY = cy + (effRect.height / 2 + framePad) * Math.sin(rad);
          const handleX = cx + stemTopOffset * Math.cos(rad);
          const handleY = cy + stemTopOffset * Math.sin(rad);
          const knobR = 9.5 * invZ;
          const strokeHex = isRotActive ? '#2563eb' : '#475569';

          return (
            <g key={`rotate_handle_${node.id}`}>
              <line
                x1={edgeX}
                y1={edgeY}
                x2={handleX}
                y2={handleY}
                stroke={strokeHex}
                strokeWidth={1.35 * invZ}
                className="pointer-events-none"
              />
              <circle
                data-testid={`node-rotate-handle-${node.id}`}
                cx={handleX}
                cy={handleY}
                r={knobR}
                fill="#ffffff"
                stroke={strokeHex}
                strokeWidth={1.35 * invZ}
                style={{ filter: 'drop-shadow(0 1px 2px rgba(15,23,42,0.22))' }}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={e => {
                  e.stopPropagation();
                  try {
                    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                  } catch {
                    // ignore
                  }
                  onSelect('node', node.id);
                  onBeginDragSnapshot?.();
                  activePointerIdRef.current = e.pointerId;
                  onSetRotationDragSession({
                    nodeId: node.id,
                    centerX: cx,
                    centerY: cy,
                    currentDeg: activeRot
                  });
                }}
                onClick={e => e.stopPropagation()}
              >
                <title>Nhấn giữ chuột và kéo để xoay 360° ({activeRot}° · Giữ Shift bước 15°)</title>
              </circle>
              <g transform={`translate(${handleX}, ${handleY}) scale(${invZ})`} className="pointer-events-none">
                <path
                  d="M 3.6 -2.6 A 4.5 4.5 0 1 0 4.5 1.1"
                  fill="none"
                  stroke={strokeHex}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <polygon points="4.8,-4.5 5.4,-0.8 1.6,-1.6" fill={strokeHex} />
              </g>
              {isRotActive && (
                <g transform={`translate(${handleX}, ${handleY - 22 * invZ})`} className="pointer-events-none">
                  <rect
                    x={-24 * invZ}
                    y={-10 * invZ}
                    width={48 * invZ}
                    height={18 * invZ}
                    rx={4 * invZ}
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth={1.2 * invZ}
                  />
                  <text
                    x={0}
                    y={2.5 * invZ}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={10 * invZ}
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                  >
                    {activeRot}°
                  </text>
                </g>
              )}
            </g>
          );
        })()}

      {resizingSession && (() => {
        const r = resizingSession.currentRect;
        const invZ = 1 / Math.max(0.45, Math.min(zoom, 1.8));
        const scale = normalizeScalePxPerMeter(project.settings.scale);
        const dimText =
          resizingSession.targetKind === 'room'
            ? `${(r.width / scale).toFixed(1)}m × ${(r.height / scale).toFixed(1)}m (${r.width}×${r.height}px)`
            : `${r.width} × ${r.height} px`;
        const badgeW = (dimText.length * 6.2 + 16) * invZ;
        const badgeH = 20 * invZ;
        const cx = r.x + r.width / 2;
        const by = r.y + r.height + 16 * invZ;
        return (
          <g transform={`translate(${cx}, ${by})`} className="pointer-events-none">
            <rect
              x={-badgeW / 2}
              y={-badgeH / 2}
              width={badgeW}
              height={badgeH}
              rx={5 * invZ}
              fill="#0f172a"
              stroke="#38bdf8"
              strokeWidth={1.2 * invZ}
            />
            <text
              x={0}
              y={3.5 * invZ}
              textAnchor="middle"
              fill="#ffffff"
              fontSize={10 * invZ}
              fontWeight="700"
              fontFamily="ui-monospace, monospace"
            >
              {dimText}
            </text>
          </g>
        );
      })()}

      {/* Saved Persistent Measurement Annotations */}
      {project.settings.showMeasurements !== false &&
        savedMeasurements.map(ann => {
          const resolved = resolveMeasurementAnnotation(project, ann);
          if (resolved.missing) return null;
          return renderSingleMeasurementOverlay({
            key: `saved_meas_${ann.id}`,
            toolType: ann.toolType,
            points: resolved.points,
            unit: ann.unit,
            labelPrefix: ann.labelPrefix,
            isDraft: false,
            annotationId: ann.locked ? undefined : ann.id,
            annotation: ann
          });
        })}

      {/* Live / Locked Interactive Measurement Draft */}
      {measureSession &&
        renderSingleMeasurementOverlay({
          key: 'live_measure_session',
          toolType: measureSession.toolType,
          points: measureSession.locked || (measureSession.toolType === 'object_distance' && !measureSession.objectPreviewValid)
            ? measureSession.points
            : [...measureSession.points, measureSession.current],
          unit: project.settings.unit || 'm',
          isDraft: true
        })}

      {cadSnapHit && (() => {
        const invZ = 1 / Math.max(0.4, Math.min(zoom, 1.8));
        const sz = 6 * invZ;
        const { x, y } = cadSnapHit.point;
        const tagW = (cadSnapHit.labelVi.length * 6 + 14) * invZ;
        return (
          <g className="pointer-events-none" transform={`translate(${x}, ${y})`}>
            <polygon
              points={`0,${-sz} ${sz},0 0,${sz} ${-sz},0`}
              fill="#06b6d4"
              fillOpacity={0.25}
              stroke="#22d3ee"
              strokeWidth={1.6 * invZ}
            />
            <g transform={`translate(${12 * invZ}, ${-14 * invZ})`}>
              <rect
                x={0}
                y={-9 * invZ}
                width={tagW}
                height={16 * invZ}
                rx={4 * invZ}
                fill="#083344"
                stroke="#22d3ee"
                strokeWidth={1 * invZ}
              />
              <text
                x={tagW / 2}
                y={2.5 * invZ}
                textAnchor="middle"
                fill="#cffafe"
                fontSize={9.5 * invZ}
                fontWeight="700"
              >
                {cadSnapHit.labelVi}
              </text>
            </g>
          </g>
        );
      })()}
    </>
  );
};

export const CanvasInteractiveOverlays = React.memo(CanvasInteractiveOverlaysComponent);
CanvasInteractiveOverlays.displayName = 'CanvasInteractiveOverlays';

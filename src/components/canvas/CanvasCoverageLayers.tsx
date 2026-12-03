import React from 'react';
import type {
  DeviceAsset,
  DiagramNode,
  ProjectState,
  SelectionState
} from '../../types/infrastructure';
import type { CanvasTool } from '../../store/useProjectStore';
import {
  buildArcSvgPath,
  buildSectorSvgPath,
  cameraRangeMetersToCanvasPx,
  computeSectorAreaSqm,
  resolveCameraFov,
  resolveWifiCoverage,
  wifiRadiusMetersToCanvasPx
} from '../../utils/coverageUtils';
import { isNodeEffectivelyLocked } from '../../utils/layerPolicy';
import type { CameraFovSessionState, WifiResizeSessionState } from './canvasTypes';

export interface CanvasCoverageBackdropProps {
  culledDeviceNodes: DiagramNode[];
  assets: Record<string, DeviceAsset>;
  scale: number;
  hiddenLayerSet: Set<string>;
  showCoverageRadius: boolean;
  coverageOpacity?: number;
  coverageDisplayMode?: 'all' | 'selected_only';
  wifiResizeSession: WifiResizeSessionState | null;
  cameraFovSession: CameraFovSessionState | null;
  selectedNodeIdSet: Set<string>;
  hoveredNodeId: string | null;
  connectingSource: { nodeId: string; portId?: string } | null;
  isDrawingRoom: boolean;
  activeTool: CanvasTool;
  lowDetailMode: boolean;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
}

const CanvasCoverageBackdropComponent: React.FC<CanvasCoverageBackdropProps> = ({
  culledDeviceNodes,
  assets,
  scale,
  hiddenLayerSet,
  showCoverageRadius,
  coverageOpacity = 0.55,
  coverageDisplayMode = 'all',
  wifiResizeSession,
  cameraFovSession,
  selectedNodeIdSet,
  hoveredNodeId,
  connectingSource,
  isDrawingRoom,
  activeTool,
  lowDetailMode,
  onSelect
}) => {
  if (!showCoverageRadius) return null;

  const canSelectZone = !connectingSource && !isDrawingRoom && activeTool === 'select';
  const opacityFactor = Math.max(0.15, Math.min(1, coverageOpacity ?? 0.55));
  const selectedOnly = coverageDisplayMode === 'selected_only';

  return (
    <>
      {/* 2. LAYER: WI-FI HEATMAP */}
      {!hiddenLayerSet.has('wifi') &&
        culledDeviceNodes.map(node => {
          if (node.customData?.hideCoverage) return null;
          const asset = node.assetId ? assets[node.assetId] : undefined;
          const wifiCov = resolveWifiCoverage(node, asset);
          if (!wifiCov) return null;

          const isSession = wifiResizeSession?.nodeId === node.id;
          const isActiveWifi =
            isSession || selectedNodeIdSet.has(node.id) || hoveredNodeId === node.id;
          if (selectedOnly && !isActiveWifi) return null;

          const activeMeters = isSession ? wifiResizeSession.currentMeters : wifiCov.radiusMeters;
          const activeAngle = isSession ? wifiResizeSession.currentAngleDeg : wifiCov.angleDeg;
          const isDirectional = activeAngle < 359.5;
          const radiusPx = wifiRadiusMetersToCanvasPx(activeMeters, scale);
          const cx = node.x + node.width / 2;
          const cy = node.y + node.height / 2;
          const nodeRotDeg = node.rotation || 0;
          const areaSqm = computeSectorAreaSqm(activeMeters, activeAngle);
          const rotRad = (nodeRotDeg * Math.PI) / 180;
          const labelX = isDirectional ? cx + radiusPx * 0.65 * Math.cos(rotRad) : cx;
          const labelY = isDirectional
            ? cy + radiusPx * 0.65 * Math.sin(rotRad)
            : cy - radiusPx - 6;

          return (
            <g
              key={`wifi_heat_${node.id}`}
              data-testid={`wifi-coverage-zone-${node.id}`}
              style={{ pointerEvents: canSelectZone ? 'auto' : 'none' }}
              className={canSelectZone ? 'cursor-pointer' : undefined}
              onPointerDown={e => {
                if (!canSelectZone) return;
                e.stopPropagation();
                onSelect('node', node.id);
              }}
              onClick={e => e.stopPropagation()}
            >
              {isDirectional ? (
                <>
                  <path
                    d={buildSectorSvgPath(cx, cy, radiusPx * 0.55, nodeRotDeg, activeAngle)}
                    fill="#10b981"
                    fillOpacity={((isActiveWifi ? 0.24 : 0.16) * opacityFactor).toFixed(3)}
                    stroke="#059669"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <path
                    d={buildSectorSvgPath(cx, cy, radiusPx, nodeRotDeg, activeAngle)}
                    fill="#06b6d4"
                    fillOpacity={((isActiveWifi ? 0.14 : 0.08) * opacityFactor).toFixed(3)}
                    stroke={isActiveWifi ? '#059669' : '#0891b2'}
                    strokeWidth={isActiveWifi ? '2.2' : '1.5'}
                    strokeDasharray="5 5"
                  />
                </>
              ) : (
                <>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radiusPx * 0.55}
                    fill="#10b981"
                    fillOpacity={((isActiveWifi ? 0.22 : 0.16) * opacityFactor).toFixed(3)}
                    stroke="#059669"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radiusPx}
                    fill="#06b6d4"
                    fillOpacity={((isActiveWifi ? 0.12 : 0.07) * opacityFactor).toFixed(3)}
                    stroke={isSession ? '#059669' : isActiveWifi ? '#0284c7' : '#0891b2'}
                    strokeWidth={isSession ? '2.2' : isActiveWifi ? '2' : '1.5'}
                    strokeDasharray="5 5"
                  />
                </>
              )}
              {(!lowDetailMode || isActiveWifi) && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  fill="#059669"
                  fontSize="9.5"
                  fontWeight="bold"
                  className="pointer-events-none"
                >
                  {activeMeters}m{isDirectional ? ` · ${activeAngle}°` : ''} ({areaSqm} m²)
                </text>
              )}
            </g>
          );
        })}

      {/* 3. LAYER: CAMERA FOV */}
      {!hiddenLayerSet.has('fov') &&
        culledDeviceNodes.map(node => {
          if (node.customData?.hideCoverage) return null;
          const asset = node.assetId ? assets[node.assetId] : undefined;
          const camFov = resolveCameraFov(node, asset);
          if (!camFov) return null;

          const isSession = cameraFovSession?.nodeId === node.id;
          const isActiveCam =
            isSession || selectedNodeIdSet.has(node.id) || hoveredNodeId === node.id;
          if (selectedOnly && !isActiveCam) return null;

          const activeFov = isSession ? cameraFovSession.currentFovAngle : camFov.fovAngle;
          const activeRange = isSession ? cameraFovSession.currentRangeMeters : camFov.rangeMeters;
          const isOmni = activeFov >= 359.5;
          const cx = node.x + node.width / 2;
          const cy = node.y + node.height / 2;
          const rangePx = cameraRangeMetersToCanvasPx(activeRange, scale);
          const nodeRotDeg = node.rotation || 0;
          const rotRad = (nodeRotDeg * Math.PI) / 180;
          const labelX = isOmni ? cx : cx + rangePx * 0.65 * Math.cos(rotRad);
          const labelY = isOmni ? cy - rangePx - 6 : cy + rangePx * 0.65 * Math.sin(rotRad);

          return (
            <g
              key={`cam_fov_${node.id}`}
              data-testid={`camera-fov-zone-${node.id}`}
              style={{ pointerEvents: canSelectZone ? 'auto' : 'none' }}
              className={canSelectZone ? 'cursor-pointer' : undefined}
              onPointerDown={e => {
                if (!canSelectZone) return;
                e.stopPropagation();
                onSelect('node', node.id);
              }}
              onClick={e => e.stopPropagation()}
            >
              {isOmni ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={rangePx}
                  fill="#f59e0b"
                  fillOpacity={((isActiveCam ? 0.26 : 0.18) * opacityFactor).toFixed(3)}
                  stroke={isActiveCam ? '#b45309' : '#d97706'}
                  strokeWidth={isActiveCam ? '2.2' : '1.5'}
                  strokeDasharray="4 4"
                />
              ) : (
                <path
                  d={buildSectorSvgPath(cx, cy, rangePx, nodeRotDeg, activeFov)}
                  fill="#f59e0b"
                  fillOpacity={((isActiveCam ? 0.28 : 0.22) * opacityFactor).toFixed(3)}
                  stroke={isActiveCam ? '#b45309' : '#d97706'}
                  strokeWidth={isActiveCam ? '2.2' : '1.5'}
                  strokeDasharray="4 4"
                />
              )}
              {(!lowDetailMode || isActiveCam) && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  fill="#b45309"
                  fontSize="9"
                  fontWeight="bold"
                  className="pointer-events-none"
                >
                  FOV {activeFov}° ({activeRange}m)
                </text>
              )}
            </g>
          );
        })}
    </>
  );
};

export const CanvasCoverageBackdrop = React.memo(CanvasCoverageBackdropComponent);
CanvasCoverageBackdrop.displayName = 'CanvasCoverageBackdrop';

export interface CanvasCoverageHandlesProps {
  culledDeviceNodes: DiagramNode[];
  assets: Record<string, DeviceAsset>;
  settings: ProjectState['settings'];
  zoom: number;
  hiddenLayerSet: Set<string>;
  lockedLayerSet: Set<string>;
  isReadOnlyMode: boolean;
  connectingSource: { nodeId: string; portId?: string } | null;
  selectedNodeIds: string[];
  selectedNodeIdSet: Set<string>;
  hoveredNodeId: string | null;
  wifiResizeSession: WifiResizeSessionState | null;
  cameraFovSession: CameraFovSessionState | null;
  activePointerIdRef: React.MutableRefObject<number | null>;
  onSelect: (type: SelectionState['type'], id?: string, additionalIds?: string[]) => void;
  onBeginDragSnapshot?: () => void;
  onSetWifiResizeSession: React.Dispatch<React.SetStateAction<WifiResizeSessionState | null>>;
  onSetCameraFovSession: React.Dispatch<React.SetStateAction<CameraFovSessionState | null>>;
}

const CanvasCoverageHandlesComponent: React.FC<CanvasCoverageHandlesProps> = ({
  culledDeviceNodes,
  assets,
  settings,
  zoom,
  hiddenLayerSet,
  lockedLayerSet,
  isReadOnlyMode,
  connectingSource,
  selectedNodeIds,
  selectedNodeIdSet,
  hoveredNodeId,
  wifiResizeSession,
  cameraFovSession,
  activePointerIdRef,
  onSelect,
  onBeginDragSnapshot,
  onSetWifiResizeSession,
  onSetCameraFovSession
}) => {
  if (!settings.showCoverageRadius || isReadOnlyMode || connectingSource) {
    return null;
  }

  return (
    <>
      {/* Interactive Wi-Fi Coverage Perimeter Resize & Angle Width Handles */}
      {!hiddenLayerSet.has('wifi') &&
        !lockedLayerSet.has('wifi') &&
        culledDeviceNodes.map(node => {
          if (node.customData?.hideCoverage) return null;
          const asset = node.assetId ? assets[node.assetId] : undefined;
          const wifiCov = resolveWifiCoverage(node, asset);
          if (!wifiCov) return null;
          if (isNodeEffectivelyLocked(node, settings, assets, isReadOnlyMode)) return null;

          const isSession = wifiResizeSession?.nodeId === node.id;
          const isSelectedNode = selectedNodeIdSet.has(node.id);
          const isSingleSelectedNode = isSelectedNode && selectedNodeIds.length === 1;
          const showHandles = isSession || isSelectedNode || hoveredNodeId === node.id;
          if (settings.coverageDisplayMode === 'selected_only' && !showHandles) return null;
          const activeMeters = isSession ? wifiResizeSession.currentMeters : wifiCov.radiusMeters;
          const activeAngle = isSession ? wifiResizeSession.currentAngleDeg : wifiCov.angleDeg;
          const isDirectional = activeAngle < 359.5;
          const radiusPx = wifiRadiusMetersToCanvasPx(activeMeters, settings.scale);
          const cx = node.x + node.width / 2;
          const cy = node.y + node.height / 2;
          const nodeRotDeg = node.rotation || 0;
          const rotRad = (nodeRotDeg * Math.PI) / 180;
          const halfAngleRad = ((activeAngle / 2) * Math.PI) / 180;
          const invZ = 1 / Math.max(0.45, Math.min(zoom, 1.8));
          const handleR = 5.5 * invZ;

          const beginWifiDrag = (mode: 'radius' | 'angle', e: React.PointerEvent) => {
            e.stopPropagation();
            onSelect('node', node.id);
            onBeginDragSnapshot?.();
            activePointerIdRef.current = e.pointerId;
            onSetWifiResizeSession({
              nodeId: node.id,
              centerX: cx,
              centerY: cy,
              mode,
              currentMeters: activeMeters,
              currentAngleDeg: activeAngle,
              nodeRotationDeg: nodeRotDeg
            });
          };

          const radiusHandles = isDirectional
            ? [
                {
                  id: 'e',
                  x: cx + radiusPx * Math.cos(rotRad),
                  y: cy + radiusPx * Math.sin(rotRad),
                  cursor: 'cursor-ew-resize'
                }
              ]
            : [
                { id: 'e', x: cx + radiusPx, y: cy, cursor: 'cursor-ew-resize' },
                { id: 'w', x: cx - radiusPx, y: cy, cursor: 'cursor-ew-resize' },
                { id: 'n', x: cx, y: cy - radiusPx, cursor: 'cursor-ns-resize' },
                { id: 's', x: cx, y: cy + radiusPx, cursor: 'cursor-ns-resize' }
              ];

          const angleHandleDist = radiusPx * 0.74;
          const angleHandles = isDirectional
            ? [
                {
                  id: 'left',
                  x: cx + angleHandleDist * Math.cos(rotRad - halfAngleRad),
                  y: cy + angleHandleDist * Math.sin(rotRad - halfAngleRad)
                },
                {
                  id: 'right',
                  x: cx + angleHandleDist * Math.cos(rotRad + halfAngleRad),
                  y: cy + angleHandleDist * Math.sin(rotRad + halfAngleRad)
                }
              ]
            : isSingleSelectedNode
            ? [
                {
                  id: 'pinch',
                  x: cx + angleHandleDist * Math.cos(rotRad + Math.PI * 0.85),
                  y: cy + angleHandleDist * Math.sin(rotRad + Math.PI * 0.85)
                }
              ]
            : [];

          return (
            <g key={`wifi_resize_${node.id}`}>
              {isDirectional ? (
                <path
                  d={buildArcSvgPath(cx, cy, radiusPx, nodeRotDeg, activeAngle)}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={Math.max(10, 14 * invZ)}
                  className="cursor-ew-resize"
                  onPointerDown={e => beginWifiDrag('radius', e)}
                  onClick={e => e.stopPropagation()}
                >
                  <title>Kéo viền cung phủ sóng Wi-Fi để co giãn bán kính</title>
                </path>
              ) : (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radiusPx}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={Math.max(10, 14 * invZ)}
                  className="cursor-ew-resize"
                  onPointerDown={e => beginWifiDrag('radius', e)}
                  onClick={e => e.stopPropagation()}
                >
                  <title>Kéo viền vòng phủ sóng Wi-Fi để co giãn bán kính</title>
                </circle>
              )}

              {showHandles && (
                <>
                  {radiusHandles.map(pt => (
                    <circle
                      key={`wifi_h_${node.id}_${pt.id}`}
                      data-testid={pt.id === 'e' ? `wifi-resize-handle-${node.id}` : undefined}
                      cx={pt.x}
                      cy={pt.y}
                      r={handleR}
                      fill="#ffffff"
                      stroke="#059669"
                      strokeWidth={2 * invZ}
                      className={pt.cursor}
                      onPointerDown={e => beginWifiDrag('radius', e)}
                      onClick={e => e.stopPropagation()}
                    >
                      <title>Kéo để điều chỉnh bán kính phủ sóng Wi-Fi ({activeMeters} m)</title>
                    </circle>
                  ))}
                  {angleHandles.map(ah => {
                    const dSz = 5.2 * invZ;
                    return (
                      <polygon
                        key={`wifi_ang_${node.id}_${ah.id}`}
                        data-testid={
                          ah.id === 'left' || ah.id === 'pinch'
                            ? `wifi-angle-handle-${node.id}`
                            : undefined
                        }
                        points={`${ah.x},${ah.y - dSz} ${ah.x + dSz},${ah.y} ${ah.x},${ah.y + dSz} ${ah.x - dSz},${ah.y}`}
                        fill="#06b6d4"
                        stroke="#ffffff"
                        strokeWidth={1.6 * invZ}
                        className="cursor-pointer"
                        onPointerDown={e => beginWifiDrag('angle', e)}
                        onClick={e => e.stopPropagation()}
                      >
                        <title>Kéo để mở rộng / thu hẹp góc phát Wi-Fi ({activeAngle}°)</title>
                      </polygon>
                    );
                  })}
                </>
              )}

              {isSession && (() => {
                const areaSqm = computeSectorAreaSqm(activeMeters, activeAngle);
                const scalePct = Math.round((activeMeters / 18) * 100);
                const badgeText = `Wi-Fi R=${activeMeters}m (${scalePct}%) · ${activeAngle}° · ~${areaSqm}m²`;
                const badgeW = (badgeText.length * 6.3 + 18) * invZ;
                const badgeH = 22 * invZ;
                const rx = cx + radiusPx * Math.cos(rotRad);
                const ry = cy + radiusPx * Math.sin(rotRad);
                return (
                  <g className="pointer-events-none">
                    <line
                      x1={cx}
                      y1={cy}
                      x2={rx}
                      y2={ry}
                      stroke="#059669"
                      strokeWidth={1.6 * invZ}
                      strokeDasharray={`${4 * invZ} ${3 * invZ}`}
                    />
                    <g transform={`translate(${(cx + rx) / 2}, ${(cy + ry) / 2 - 18 * invZ})`}>
                      <rect
                        x={-badgeW / 2}
                        y={-badgeH / 2}
                        width={badgeW}
                        height={badgeH}
                        rx={5 * invZ}
                        fill="#064e3b"
                        stroke="#34d399"
                        strokeWidth={1.2 * invZ}
                      />
                      <text
                        x={0}
                        y={4 * invZ}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={10 * invZ}
                        fontWeight="700"
                        fontFamily="ui-monospace, monospace"
                      >
                        {badgeText}
                      </text>
                    </g>
                  </g>
                );
              })()}
            </g>
          );
        })}

      {/* Interactive Camera FOV Range & Angle Handles */}
      {!hiddenLayerSet.has('fov') &&
        !lockedLayerSet.has('fov') &&
        culledDeviceNodes.map(node => {
          if (node.customData?.hideCoverage) return null;
          const asset = node.assetId ? assets[node.assetId] : undefined;
          const camFov = resolveCameraFov(node, asset);
          if (!camFov) return null;
          if (isNodeEffectivelyLocked(node, settings, assets, isReadOnlyMode)) return null;

          const isSession = cameraFovSession?.nodeId === node.id;
          const isSelectedNode = selectedNodeIdSet.has(node.id);
          const showHandles = isSession || isSelectedNode || hoveredNodeId === node.id;
          if (settings.coverageDisplayMode === 'selected_only' && !showHandles) return null;
          const activeRange = isSession ? cameraFovSession.currentRangeMeters : camFov.rangeMeters;
          const activeFov = isSession ? cameraFovSession.currentFovAngle : camFov.fovAngle;
          const isOmni = activeFov >= 359.5;
          const rangePx = cameraRangeMetersToCanvasPx(activeRange, settings.scale);
          const cx = node.x + node.width / 2;
          const cy = node.y + node.height / 2;
          const nodeRotDeg = node.rotation || 0;
          const rotRad = (nodeRotDeg * Math.PI) / 180;
          const halfRad = ((activeFov / 2) * Math.PI) / 180;
          const invZ = 1 / Math.max(0.45, Math.min(zoom, 1.8));
          const handleR = 5.5 * invZ;

          const beginCamDrag = (mode: 'range' | 'angle', e: React.PointerEvent) => {
            e.stopPropagation();
            onSelect('node', node.id);
            onBeginDragSnapshot?.();
            activePointerIdRef.current = e.pointerId;
            onSetCameraFovSession({
              nodeId: node.id,
              centerX: cx,
              centerY: cy,
              mode,
              currentRangeMeters: activeRange,
              currentFovAngle: activeFov,
              nodeRotationDeg: nodeRotDeg
            });
          };

          const rangeTipX = cx + rangePx * Math.cos(rotRad);
          const rangeTipY = cy + rangePx * Math.sin(rotRad);
          const angDist = rangePx * 0.72;
          const dSz = 5.2 * invZ;
          const sideAngles = isOmni
            ? [{ id: 'pinch', rad: rotRad + Math.PI * 0.88 }]
            : [
                { id: 'left', rad: rotRad - halfRad },
                { id: 'right', rad: rotRad + halfRad }
              ];

          return (
            <g key={`cam_fov_handles_${node.id}`}>
              {isOmni ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={rangePx}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={Math.max(10, 14 * invZ)}
                  className="cursor-ew-resize"
                  onPointerDown={e => beginCamDrag('range', e)}
                  onClick={e => e.stopPropagation()}
                >
                  <title>Kéo viền vùng quan sát Camera để co giãn cự ly</title>
                </circle>
              ) : (
                <path
                  d={buildArcSvgPath(cx, cy, rangePx, nodeRotDeg, activeFov)}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={Math.max(10, 14 * invZ)}
                  className="cursor-ew-resize"
                  onPointerDown={e => beginCamDrag('range', e)}
                  onClick={e => e.stopPropagation()}
                >
                  <title>Kéo cung ngoài để thay đổi tầm quan sát Camera</title>
                </path>
              )}

              {showHandles && (
                <>
                  <circle
                    data-testid={`camera-range-handle-${node.id}`}
                    cx={rangeTipX}
                    cy={rangeTipY}
                    r={handleR}
                    fill="#ffffff"
                    stroke="#d97706"
                    strokeWidth={2 * invZ}
                    className="cursor-ew-resize"
                    onPointerDown={e => beginCamDrag('range', e)}
                    onClick={e => e.stopPropagation()}
                  >
                    <title>Kéo để tăng/giảm tầm quan sát Camera ({activeRange} m)</title>
                  </circle>
                  {sideAngles.map(sa => {
                    const sx = cx + angDist * Math.cos(sa.rad);
                    const sy = cy + angDist * Math.sin(sa.rad);
                    return (
                      <polygon
                        key={`cam_ang_${node.id}_${sa.id}`}
                        data-testid={
                          sa.id === 'left' || sa.id === 'pinch'
                            ? `camera-angle-handle-${node.id}`
                            : undefined
                        }
                        points={`${sx},${sy - dSz} ${sx + dSz},${sy} ${sx},${sy + dSz} ${sx - dSz},${sy}`}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth={1.6 * invZ}
                        className="cursor-pointer"
                        onPointerDown={e => beginCamDrag('angle', e)}
                        onClick={e => e.stopPropagation()}
                      >
                        <title>Kéo để mở rộng / thu hẹp góc quét FOV Camera ({activeFov}°)</title>
                      </polygon>
                    );
                  })}
                </>
              )}

              {isSession && (() => {
                const areaSqm = computeSectorAreaSqm(activeRange, activeFov);
                const scalePct = Math.round((activeRange / 30) * 100);
                const badgeText = `FOV ${activeFov}° · ${activeRange}m (${scalePct}%) · ~${areaSqm}m²`;
                const badgeW = (badgeText.length * 6.3 + 18) * invZ;
                const badgeH = 22 * invZ;
                return (
                  <g className="pointer-events-none">
                    <line
                      x1={cx}
                      y1={cy}
                      x2={rangeTipX}
                      y2={rangeTipY}
                      stroke="#d97706"
                      strokeWidth={1.6 * invZ}
                      strokeDasharray={`${4 * invZ} ${3 * invZ}`}
                    />
                    <g transform={`translate(${(cx + rangeTipX) / 2}, ${(cy + rangeTipY) / 2 - 18 * invZ})`}>
                      <rect
                        x={-badgeW / 2}
                        y={-badgeH / 2}
                        width={badgeW}
                        height={badgeH}
                        rx={5 * invZ}
                        fill="#78350f"
                        stroke="#fbbf24"
                        strokeWidth={1.2 * invZ}
                      />
                      <text
                        x={0}
                        y={4 * invZ}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={10 * invZ}
                        fontWeight="700"
                        fontFamily="ui-monospace, monospace"
                      >
                        {badgeText}
                      </text>
                    </g>
                  </g>
                );
              })()}
            </g>
          );
        })}
    </>
  );
};

export const CanvasCoverageHandles = React.memo(CanvasCoverageHandlesComponent);
CanvasCoverageHandles.displayName = 'CanvasCoverageHandles';

import type { CablePoint, MeasurementToolType } from '../types/infrastructure';

/** Presentation geometry only. Offset is a world-canvas point, never a measured endpoint. */
export function getLinearMeasurementSegment(tool: MeasurementToolType, points: CablePoint[]) {
  if (points.length < 2 || !['distance', 'dimension', 'object_distance', 'x_delta', 'y_delta'].includes(tool)) return undefined;
  const a = points[0];
  const b = points[points.length - 1];
  const end = tool === 'x_delta' ? { x: b.x, y: a.y } : tool === 'y_delta' ? { x: a.x, y: b.y } : b;
  const dx = end.x - a.x, dy = end.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length <= 1e-9) return undefined;
  return { a, b, end, length, ux: dx / length, uy: dy / length, nx: -dy / length, ny: dx / length,
    mid: { x: (a.x + end.x) / 2, y: (a.y + end.y) / 2 } };
}

export function resolveMeasurementPlacement(tool: MeasurementToolType, points: CablePoint[], offset?: CablePoint) {
  const segment = getLinearMeasurementSegment(tool, points);
  if (!offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return undefined;
  if (!segment) return { label: offset, line: undefined };
  const { a, b, end, mid, nx, ny } = segment;
  const d = (offset.x - mid.x) * nx + (offset.y - mid.y) * ny;
  const move = (p: CablePoint): CablePoint => ({ x: p.x + nx * d, y: p.y + ny * d });
  return { label: move(mid), line: { ...segment, start: move(a), finish: move(end), sourceEnd: b } };
}

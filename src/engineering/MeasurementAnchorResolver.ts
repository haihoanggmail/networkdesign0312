import type { CablePoint, MeasurementAnnotation, MeasurementObjectAnchor, ProjectState } from '../types/infrastructure';
import { resolveNodePivotCenter } from './RackEntityResolver';

/** Resolve in world canvas coordinates, never screen pixels. No mutation of project. */
export function resolveMeasurementObjectAnchor(
  project: Pick<ProjectState, 'nodes' | 'rooms'>, anchor: MeasurementObjectAnchor
): CablePoint | undefined {
  if (anchor.objectType === 'node') {
    const node = project.nodes.find(n => n.id === anchor.objectId);
    if (!node) return undefined;
    const { canonicalCenter } = resolveNodePivotCenter(node);
    return canonicalCenter;
  }
  const room = project.rooms.find(r => r.id === anchor.objectId);
  return room ? { x: room.x + room.width / 2, y: room.y + room.height / 2 } : undefined;
}

export function resolveMeasurementAnnotation(
  project: Pick<ProjectState, 'nodes' | 'rooms'>, annotation: MeasurementAnnotation
): { points: CablePoint[]; missing: boolean } {
  if (!annotation.anchors?.length) return { points: annotation.points, missing: false };
  if (annotation.floorId && annotation.anchors.some(anchor => {
    const entity = anchor.objectType === 'node' ? project.nodes.find(n => n.id === anchor.objectId) : project.rooms.find(r => r.id === anchor.objectId);
    return entity?.floorId && entity.floorId !== annotation.floorId;
  })) return { points: annotation.points, missing: true };
  const resolved = annotation.anchors.map(anchor => resolveMeasurementObjectAnchor(project, anchor));
  if (resolved.some(point => !point)) return { points: annotation.points, missing: true };
  return { points: resolved as CablePoint[], missing: false };
}

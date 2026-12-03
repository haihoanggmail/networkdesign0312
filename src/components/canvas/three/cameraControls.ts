import * as THREE from 'three';
import type { CameraPresetId } from '../../../contexts/ViewportContext';
import type { Gizmo3DAction, InstancedMeshMetaEntry, World3DBounds } from './proceduralDevices';

export function computePoseForPreset(b: World3DBounds, preset: CameraPresetId) {
  const cx = b.centerX;
  const cy = b.centerY;
  const cz = b.centerZ;
  const span = Math.max(12, b.size);
  const camPos = new THREE.Vector3();
  const target = new THREE.Vector3(cx, cy, cz);

  if (preset === 'top') {
    const dist = span * 1.12;
    camPos.set(cx + 0.01, cy + dist, cz + 0.01);
  } else if (preset === 'front') {
    const dist = span * 0.94;
    camPos.set(cx, cy + span * 0.14, cz + dist);
  } else if (preset === 'side') {
    const dist = span * 0.94;
    camPos.set(cx + dist, cy + span * 0.14, cz + 0.01);
  } else {
    const dist = span * 0.96;
    camPos.set(cx + dist * 0.72, cy + dist * 0.56, cz + dist * 0.76);
  }
  return { camPos, target };
}

export interface Picked3DObject {
  selectType: 'node' | 'rack' | 'edge';
  selectId: string;
  nodeId: string;
  label: string;
  gizmoAction?: Gizmo3DAction;
  point: THREE.Vector3;
}

export function pick3DObjectFromHits(
  hits: THREE.Intersection[],
  allowGizmos: boolean
): Picked3DObject | null {
  if (allowGizmos) {
    for (const hit of hits) {
      const { gizmoAction, selectType, selectId, nodeId, label } = hit.object.userData || {};
      if (
        (gizmoAction === 'rotate' ||
          gizmoAction === 'wifi-range' ||
          gizmoAction === 'wifi-angle' ||
          gizmoAction === 'camera-range' ||
          gizmoAction === 'camera-angle') &&
        selectType &&
        selectId &&
        nodeId
      ) {
        return {
          selectType: selectType as 'node' | 'rack',
          selectId: String(selectId),
          nodeId: String(nodeId),
          label: String(label || ''),
          gizmoAction: gizmoAction as Gizmo3DAction,
          point: hit.point.clone()
        };
      }
    }
  }

  for (const hit of hits) {
    if (hit.instanceId !== undefined && Array.isArray(hit.object.userData?.instanceMeta)) {
      const meta = hit.object.userData.instanceMeta[hit.instanceId] as InstancedMeshMetaEntry | undefined;
      if (meta && meta.selectType && meta.selectId && meta.nodeId) {
        return {
          selectType: meta.selectType,
          selectId: String(meta.selectId),
          nodeId: String(meta.nodeId),
          label: String(meta.label || ''),
          gizmoAction: undefined,
          point: hit.point.clone()
        };
      }
    }

    const { selectType, selectId, nodeId, cableId, label } = hit.object.userData || {};
    if (selectType === 'edge' && (selectId || cableId)) {
      return {
        selectType: 'edge',
        selectId: String(selectId || cableId),
        nodeId: '',
        label: String(label || ''),
        gizmoAction: undefined,
        point: hit.point.clone()
      };
    }
    if (selectType && selectId && nodeId) {
      return {
        selectType: selectType as 'node' | 'rack',
        selectId: String(selectId),
        nodeId: String(nodeId),
        label: String(label || ''),
        gizmoAction: undefined,
        point: hit.point.clone()
      };
    }
  }

  return null;
}

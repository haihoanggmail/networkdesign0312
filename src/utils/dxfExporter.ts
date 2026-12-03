import { ProjectState } from '../types/infrastructure';
import { computeCablePath } from './cableRouting';
import { normalizeScalePxPerMeter } from './scaleUtils';
import { createEmptyCADDocument } from '../cad/core/CADDocument';
import { CADHandleAllocator } from '../cad/core/CADRegistry';
import type { CADBlock } from '../cad/core/CADTypes';
import { buildNetworkSymbolBlock, writeCleanDxf } from '../cad/export/DXFWriter';

export interface DxfExportOptions {
  floorScope?: string;
}

function sanitizeDxfFileBaseName(name: string): string {
  const cleaned = (name || 'HACHIHI_Project')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'HACHIHI_Project';
}

/**
 * Generates an AutoCAD 2000+ (AC1015) ASCII DXF file via the unified CADDocument / DXFWriter pipeline:
 * - Metric units natively supported in AC1015 (`$INSUNITS = 6`, `$MEASUREMENT = 1`, `$LUNITS = 2`).
 * - Complete symbol tables (`LTYPE CONTINUOUS`, `LAYER`, `STYLE`, `APPID`, `DIMSTYLE`, `BLOCK_RECORD`) with `330` owner handles.
 * - Distinct CAD layers: `ROOMS`, `RACKS`, `DEVICES`, `CABLES`, `LABELS`.
 * - Reusable `HACHIHI_DEV_SYM` / `HACHIHI_RACK_SYM` CAD blocks with `INSERT` + `ATTRIB` (`TAG`, `MODEL`, `IP`) + `XDATA`.
 * - Closed `LWPOLYLINE` rooms & continuous `LWPOLYLINE` cables in real-world meters.
 * - Non-ASCII Vietnamese text encoded into `\U+XXXX` escapes (truncated AFTER encoding to stay <= 255 DXF chars).
 */
export function generateProjectDxf(project: ProjectState, options?: DxfExportOptions): string {
  const pxPerMeter = normalizeScalePxPerMeter(project.settings?.scale);
  const sortedFloors = [...(project.floors || [])].sort((a, b) => a.level - b.level);
  const isFloorBased = ['floorplan', 'cctv', 'wifi', 'fiber'].includes(project.activeMode);
  const roomFloorMap = new Map((project.rooms || []).map(r => [r.id, r.floorId]));
  const getNodeFloorId = (n: (typeof project.nodes)[number]) => {
    const assetRoomId = n.assetId ? project.assets?.[n.assetId]?.roomId : undefined;
    return n.floorId || (assetRoomId ? roomFloorMap.get(assetRoomId) : undefined) || project.activeFloorId;
  };

  const rawScope = options?.floorScope ?? 'all';
  const targetSingleFloorId =
    rawScope === 'active'
      ? project.activeFloorId
      : rawScope !== 'all' && rawScope !== '__ALL__' && sortedFloors.some(f => f.id === rawScope)
        ? rawScope
        : null;

  const floorsToRender = targetSingleFloorId
    ? sortedFloors.filter(f => f.id === targetSingleFloorId)
    : isFloorBased && sortedFloors.length > 1
      ? sortedFloors
      : [];

  // Compute horizontal offsets when laying out multiple floors side-by-side
  const floorOffsetX = new Map<string, number>();
  if (floorsToRender.length > 1) {
    let cursorX = 0;
    for (const fl of floorsToRender) {
      let minX = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      project.rooms
        .filter(r => r.floorId === fl.id)
        .forEach(r => {
          minX = Math.min(minX, r.x);
          maxX = Math.max(maxX, r.x + r.width);
        });
      project.nodes
        .filter(n => !n.hidden && getNodeFloorId(n) === fl.id)
        .forEach(n => {
          minX = Math.min(minX, n.x);
          maxX = Math.max(maxX, n.x + n.width);
        });
      const baseMin = Number.isFinite(minX) ? minX : 0;
      const spanW = Number.isFinite(maxX) ? Math.max(600, maxX - baseMin) : 900;
      floorOffsetX.set(fl.id, cursorX - baseMin);
      cursorX += spanW + 240;
    }
  } else if (targetSingleFloorId) {
    floorOffsetX.set(targetSingleFloorId, 0);
  }

  const scopedRooms = targetSingleFloorId
    ? project.rooms.filter(r => r.floorId === targetSingleFloorId)
    : project.rooms;
  const scopedNodes = (project.nodes || []).filter(n => {
    if (n.hidden) return false;
    if (!targetSingleFloorId) return true;
    return getNodeFloorId(n) === targetSingleFloorId;
  });
  const scopedNodeIds = new Set(scopedNodes.map(n => n.id));
  const scopedCables = (project.cables || []).filter(
    c => scopedNodeIds.has(c.sourceNodeId) && scopedNodeIds.has(c.targetNodeId)
  );

  // Find maxY to flip canvas Y-down into CAD Y-up coordinates, then convert pixels -> meters
  let maxY = 1000;
  let minXPx = 0;
  let maxXPx = 1200;
  scopedNodes.forEach(n => {
    const ox = floorsToRender.length > 1 ? (floorOffsetX.get(getNodeFloorId(n)) ?? 0) : 0;
    minXPx = Math.min(minXPx, n.x + ox);
    maxXPx = Math.max(maxXPx, n.x + ox + n.width + 120);
    maxY = Math.max(maxY, n.y + n.height + 120);
  });
  scopedRooms.forEach(r => {
    const ox = floorsToRender.length > 1 ? (floorOffsetX.get(r.floorId) ?? 0) : 0;
    minXPx = Math.min(minXPx, r.x + ox);
    maxXPx = Math.max(maxXPx, r.x + ox + r.width + 120);
    maxY = Math.max(maxY, r.y + r.height + 120);
  });

  const toCadX = (px: number) => Number((px / pxPerMeter).toFixed(4));
  const toCadY = (py: number) => Number(((maxY - py) / pxPerMeter).toFixed(4));
  const toCadTextHeight = (pxHeight: number) => Number(Math.max(0.08, pxHeight / pxPerMeter).toFixed(4));

  const doc = createEmptyCADDocument(project.name || 'HACHIHI_Project');
  doc.header.$ACADVER = 'AC1015';
  doc.header.$DWGCODEPAGE = 'ANSI_1252';
  doc.header.$INSUNITS = 6; // Meters
  doc.header.$MEASUREMENT = 1; // Metric
  doc.header.$LUNITS = 2; // Decimal
  doc.header.$TEXTSIZE = 0.25;
  doc.extents = {
    minX: toCadX(minXPx),
    minY: 0,
    maxX: toCadX(maxXPx),
    maxY: toCadY(0)
  };

  doc.layers = {
    '0': doc.layers['0'],
    ROOMS: { id: 'layer_ROOMS', name: 'ROOMS', colorIndex: 8, lineType: 'CONTINUOUS', lineWeight: 25, visible: true, frozen: false, locked: false, plottable: true },
    RACKS: { id: 'layer_RACKS', name: 'RACKS', colorIndex: 4, lineType: 'CONTINUOUS', lineWeight: 35, visible: true, frozen: false, locked: false, plottable: true },
    DEVICES: { id: 'layer_DEVICES', name: 'DEVICES', colorIndex: 5, lineType: 'CONTINUOUS', lineWeight: 30, visible: true, frozen: false, locked: false, plottable: true },
    CABLES: { id: 'layer_CABLES', name: 'CABLES', colorIndex: 3, lineType: 'CONTINUOUS', lineWeight: 25, visible: true, frozen: false, locked: false, plottable: true },
    LABELS: { id: 'layer_LABELS', name: 'LABELS', colorIndex: 7, lineType: 'CONTINUOUS', lineWeight: 18, visible: true, frozen: false, locked: false, plottable: true }
  };

  const allocator = new CADHandleAllocator(doc);
  const blocks: Record<string, CADBlock> = {
    HACHIHI_DEV_SYM: buildNetworkSymbolBlock('HACHIHI_DEV_SYM', 5, allocator),
    HACHIHI_RACK_SYM: buildNetworkSymbolBlock('HACHIHI_RACK_SYM', 4, allocator)
  };
  doc.blocks = blocks;

  const pushText = (layer: string, xPx: number, yPx: number, pxHeight: number, rawText: string, colorIndex: number) => {
    const clean = String(rawText ?? '').replace(/[\r\n]+/g, ' ').trim();
    if (!clean) return;
    doc.entities.push({
      id: `dxf_txt_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: 'TEXT',
      layer,
      colorIndex,
      position: { x: toCadX(xPx), y: toCadY(yPx), z: 0 },
      height: toCadTextHeight(pxHeight),
      rotation: 0,
      text: clean,
      style: 'STANDARD',
      hAlign: 0,
      vAlign: 0,
      widthFactor: 1,
      obliqueAngle: 0,
      preservationTier: 'supported',
      dirty: true
    });
  };

  if (floorsToRender.length > 1) {
    floorsToRender.forEach(fl => {
      const ox = floorOffsetX.get(fl.id) ?? 0;
      pushText('LABELS', ox + 10, 24, 18, `TANG: ${fl.name}`, 4);
    });
  }

  scopedRooms.forEach(room => {
    const ox = floorsToRender.length > 1 ? (floorOffsetX.get(room.floorId) ?? 0) : 0;
    const rx = room.x + ox;
    const ry = room.y;
    doc.entities.push({
      id: `dxf_room_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: 'LWPOLYLINE',
      layer: 'ROOMS',
      colorIndex: 8,
      vertices: [
        { x: toCadX(rx), y: toCadY(ry) },
        { x: toCadX(rx + room.width), y: toCadY(ry) },
        { x: toCadX(rx + room.width), y: toCadY(ry + room.height) },
        { x: toCadX(rx), y: toCadY(ry + room.height) }
      ],
      closed: true,
      elevation: 0,
      preservationTier: 'supported',
      dirty: true
    });
    pushText('LABELS', rx + 10, ry + 18, 12, room.name, 8);
  });

  const nodeMap = new Map(scopedNodes.map(n => [n.id, n]));

  scopedNodes.forEach(node => {
    const fId = getNodeFloorId(node);
    const ox = floorsToRender.length > 1 && fId ? (floorOffsetX.get(fId) ?? 0) : 0;
    const layer = node.type === 'rack' ? 'RACKS' : 'DEVICES';
    const color = node.type === 'rack' ? 4 : 5;
    const blockName = node.type === 'rack' ? 'HACHIHI_RACK_SYM' : 'HACHIHI_DEV_SYM';

    const asset = node.assetId ? project.assets[node.assetId] : undefined;
    const tagText = (node.label || asset?.name || node.id).replace(/[\r\n]+/g, ' ');
    const modelText = (asset?.model || asset?.vendor || (node.type === 'rack' ? 'Rack 42U' : 'Device'))
      .replace(/[\r\n]+/g, ' ');
    const ipText = (asset?.ipAddress || '').replace(/[\r\n]+/g, ' ');

    const cx = toCadX(node.x + ox + node.width / 2);
    const cy = toCadY(node.y + node.height / 2);
    const scaleX = Number(Math.max(0.05, node.width / pxPerMeter).toFixed(4));
    const scaleY = Number(Math.max(0.05, node.height / pxPerMeter).toFixed(4));
    const cadRot = Number((-(node.rotation || 0)).toFixed(3));

    doc.entities.push({
      id: `dxf_ins_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: 'INSERT',
      layer,
      colorIndex: color,
      blockName,
      position: { x: cx, y: cy, z: 0 },
      scale: { x: scaleX, y: scaleY, z: 1 },
      rotation: cadRot,
      attributes: [
        {
          id: `dxf_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: 'TAG',
          text: tagText,
          position: { x: toCadX(node.x + ox), y: toCadY(node.y + node.height + 16), z: 0 },
          height: toCadTextHeight(10),
          rotation: 0,
          style: 'STANDARD',
          layer: 'LABELS'
        },
        {
          id: `dxf_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: 'MODEL',
          text: modelText,
          position: { x: toCadX(node.x + ox), y: toCadY(node.y + node.height + 28), z: 0 },
          height: toCadTextHeight(8),
          rotation: 0,
          style: 'STANDARD',
          layer: 'LABELS'
        },
        {
          id: `dxf_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: 'IP',
          text: ipText || '-',
          position: { x: toCadX(node.x + ox), y: toCadY(node.y + node.height + 40), z: 0 },
          height: toCadTextHeight(8),
          rotation: 0,
          style: 'STANDARD',
          layer: 'LABELS'
        }
      ],
      xdata: [
        {
          appName: 'HACHIHI_NET',
          values: [
            { code: 1000, value: node.type },
            { code: 1000, value: tagText },
            { code: 1000, value: modelText },
            { code: 1000, value: ipText || 'N/A' }
          ]
        }
      ],
      preservationTier: 'supported',
      dirty: true
    });
  });

  scopedCables.forEach(cable => {
    const src = nodeMap.get(cable.sourceNodeId);
    const tgt = nodeMap.get(cable.targetNodeId);
    if (!src || !tgt) return;
    const srcFloor = getNodeFloorId(src);
    const tgtFloor = getNodeFloorId(tgt);
    const oxSrc = floorsToRender.length > 1 && srcFloor ? (floorOffsetX.get(srcFloor) ?? 0) : 0;
    const oxTgt = floorsToRender.length > 1 && tgtFloor ? (floorOffsetX.get(tgtFloor) ?? 0) : 0;
    const srcAdjusted = oxSrc !== 0 ? { ...src, x: src.x + oxSrc } : src;
    const tgtAdjusted = oxTgt !== 0 ? { ...tgt, x: tgt.x + oxTgt } : tgt;
    const pathInfo = computeCablePath(cable, srcAdjusted, tgtAdjusted);
    if (pathInfo.pts.length >= 2) {
      doc.entities.push({
        id: `dxf_cab_${allocator.getNextSeed()}`,
        handle: allocator.allocate(),
        type: 'LWPOLYLINE',
        layer: 'CABLES',
        colorIndex: 3,
        vertices: pathInfo.pts.map(p => ({ x: toCadX(p.x), y: toCadY(p.y) })),
        closed: false,
        elevation: 0,
        preservationTier: 'supported',
        dirty: true
      });
    }
    const dxfCableLabel = cable.label ? `${cable.cableCode} - ${cable.label}` : cable.cableCode;
    pushText('LABELS', pathInfo.midPoint.x, pathInfo.midPoint.y - 6, 8, dxfCableLabel, 2);
  });

  doc.nextHandleSeed = allocator.getNextSeed();
  return writeCleanDxf(doc);
}

export function exportProjectToDxf(project: ProjectState, options?: DxfExportOptions): string {
  const dxfContent = generateProjectDxf(project, options);
  const filename = `${sanitizeDxfFileBaseName(project.name)}_AutoCAD.dxf`;
  const blob = new Blob([dxfContent], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

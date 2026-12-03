import type {
  CADBlock,
  CADDimensionStyle,
  CADDocument,
  CADEntity,
  CADHeaderVariables,
  CADLayer,
  CADLineType,
  CADTextStyle,
  Point3D,
  RawDxfGroupPair
} from '../core/CADTypes';
import { CADHandleAllocator } from '../core/CADRegistry';
import { encodeAutoCadUnicode, sanitizeDxfSymbolName } from '../core/CADTextEncoding';

function cleanStr(val: string): string {
  return String(val ?? '').replace(/[\r\n]+/g, ' ');
}

function encodeDisplayText(val: string, maxEncodedChars = 250): string {
  return encodeAutoCadUnicode(cleanStr(val), maxEncodedChars);
}

function appendMTextValuePairs(pairs: RawDxfGroupPair[], rawText: string): void {
  const normalized = cleanStr(rawText);
  if (!normalized) {
    pairs.push({ code: 1, value: '' });
    return;
  }
  const encoded = encodeAutoCadUnicode(normalized);
  if (encoded.length <= 250) {
    pairs.push({ code: 1, value: encoded });
    return;
  }
  // AutoCAD DXF MTEXT splits long content into <=250-char group 3 chunks + final group 1 without cutting mid-\U+XXXX
  let cursor = 0;
  const chunks: string[] = [];
  while (cursor < encoded.length) {
    let end = Math.min(encoded.length, cursor + 250);
    if (end < encoded.length) {
      const lastEscStart = encoded.lastIndexOf('\\U+', end - 1);
      if (lastEscStart >= cursor && lastEscStart + 7 > end) {
        end = lastEscStart;
      }
      if (end <= cursor) {
        end = Math.min(encoded.length, cursor + 250);
      }
    }
    chunks.push(encoded.slice(cursor, end));
    cursor = end;
  }
  for (let i = 0; i < chunks.length - 1; i++) {
    pairs.push({ code: 3, value: chunks[i] });
  }
  pairs.push({ code: 1, value: chunks[chunks.length - 1] ?? '' });
}

function fmtFloat(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) < 1e-10) return '0';
  return Number(n.toFixed(6)).toString();
}

export function formatDxfPairs(pairs: RawDxfGroupPair[]): string {
  const out: string[] = [];
  for (const p of pairs) {
    out.push(String(p.code));
    if (typeof p.value === 'number') {
      const isInt =
        (p.code >= 60 && p.code <= 79) ||
        (p.code >= 90 && p.code <= 99) ||
        (p.code >= 160 && p.code <= 179) ||
        (p.code >= 270 && p.code <= 299) ||
        (p.code >= 370 && p.code <= 389) ||
        (p.code >= 400 && p.code <= 409) ||
        (p.code >= 420 && p.code <= 429) ||
        (p.code >= 440 && p.code <= 459) ||
        (p.code >= 1060 && p.code <= 1071);
      out.push(isInt ? String(Math.round(p.value)) : fmtFloat(p.value));
    } else {
      out.push(cleanStr(String(p.value)));
    }
  }
  return out.join('\n');
}

function pushPoint(pairs: RawDxfGroupPair[], baseCode: number, pt: Point3D): void {
  pairs.push(
    { code: baseCode, value: pt.x },
    { code: baseCode + 10, value: pt.y },
    { code: baseCode + 20, value: pt.z ?? 0 }
  );
}

function ensureOwnerInRecordPairs(
  recordPairs: RawDxfGroupPair[],
  ownerHandle?: string,
  handleCode: 5 | 105 = 5
): RawDxfGroupPair[] {
  if (!ownerHandle || recordPairs.length === 0) return recordPairs;
  const out = recordPairs.map(p => ({ code: p.code, value: p.value }));
  const xdataStartIdx = out.findIndex(p => p.code === 1001);
  const limit = xdataStartIdx >= 0 ? xdataStartIdx : out.length;
  for (let i = 0; i < limit; i++) {
    if (out[i].code === 330) {
      out[i] = { code: 330, value: ownerHandle };
      return out;
    }
  }
  let insertIdx = 1;
  for (let i = 0; i < limit; i++) {
    if (out[i].code === handleCode || out[i].code === 5 || out[i].code === 105) {
      insertIdx = i + 1;
      break;
    }
  }
  out.splice(insertIdx, 0, { code: 330, value: ownerHandle });
  return out;
}

function appendCommonEntityProps(
  pairs: RawDxfGroupPair[],
  entity: CADEntity,
  handle: string,
  includeAcDb: boolean,
  ownerHandle?: string
): void {
  pairs.push({ code: 5, value: handle });
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: 'AcDbEntity' });
  }
  if (entity.space === 'paper') {
    pairs.push({ code: 67, value: 1 });
  }
  pairs.push({ code: 8, value: sanitizeDxfSymbolName(entity.layer || '0', '0') });
  if (entity.lineType && entity.lineType !== 'BYLAYER') {
    pairs.push({ code: 6, value: sanitizeDxfSymbolName(entity.lineType, 'CONTINUOUS') });
  }
  if (typeof entity.colorIndex === 'number' && entity.colorIndex !== 256) {
    pairs.push({ code: 62, value: entity.colorIndex });
  }
  if (typeof entity.trueColor === 'number') {
    pairs.push({ code: 420, value: entity.trueColor });
  }
  if (typeof entity.lineTypeScale === 'number' && entity.lineTypeScale !== 1) {
    pairs.push({ code: 48, value: entity.lineTypeScale });
  }
  if (typeof entity.lineWeight === 'number' && entity.lineWeight !== -3) {
    pairs.push({ code: 370, value: entity.lineWeight });
  }
  if (entity.visible === false) {
    pairs.push({ code: 60, value: 1 });
  }
}

function appendXData(pairs: RawDxfGroupPair[], entity: CADEntity): void {
  if (!entity.xdata || entity.xdata.length === 0) return;
  for (const xd of entity.xdata) {
    pairs.push({ code: 1001, value: xd.appName });
    for (const v of xd.values) {
      pairs.push(v);
    }
  }
}

function patchRawPairsForUntouchedEntity(
  raw: RawDxfGroupPair[],
  entity: CADEntity,
  handle: string,
  allocator: CADHandleAllocator,
  ownerHandle?: string
): RawDxfGroupPair[] {
  const segments: RawDxfGroupPair[][] = [];
  let currentSeg: RawDxfGroupPair[] = [];
  for (const p of raw) {
    if (p.code === 0 && currentSeg.length > 0) {
      segments.push(currentSeg);
      currentSeg = [];
    }
    currentSeg.push({ code: p.code, value: p.value });
  }
  if (currentSeg.length > 0) {
    segments.push(currentSeg);
  }
  if (segments.length === 0) return [];

  // Segment 0: primary entity
  const mainRaw = segments[0];
  let mainPatched: RawDxfGroupPair[] = [];
  let hasHandle = false;
  let hasLayer = false;
  let inXData = false;

  for (const p of mainRaw) {
    if (p.code === 1001) {
      inXData = true;
    }
    if (!inXData) {
      if (p.code === 5) {
        mainPatched.push({ code: 5, value: handle });
        hasHandle = true;
        continue;
      }
      if (p.code === 8) {
        mainPatched.push({ code: 8, value: entity.layer || '0' });
        hasLayer = true;
        continue;
      }
      if (p.code === 60) {
        mainPatched.push({ code: 60, value: entity.visible === false ? 1 : 0 });
        continue;
      }
    }
    mainPatched.push(p);
  }

  if ((!hasHandle || !hasLayer) && mainPatched.length > 0) {
    const head = mainPatched[0];
    const rest = mainPatched.slice(1);
    const additions: RawDxfGroupPair[] = [];
    if (!hasHandle) additions.push({ code: 5, value: handle });
    if (!hasLayer) additions.push({ code: 8, value: entity.layer || '0' });
    mainPatched = [head, ...additions, ...rest];
  }
  mainPatched = ensureOwnerInRecordPairs(mainPatched, ownerHandle, 5);

  const result: RawDxfGroupPair[] = [...mainPatched];

  // Segments 1..N: sub-entities (ATTRIB, VERTEX, SEQEND) owned by parent entity handle
  for (let s = 1; s < segments.length; s++) {
    let sub = segments[s];
    const subHandlePair = sub.find(p => p.code === 5);
    if (subHandlePair) {
      allocator.register(String(subHandlePair.value));
    } else if (sub.length > 0) {
      const subH = allocator.allocate();
      sub = [sub[0], { code: 5, value: subH }, ...sub.slice(1)];
    }
    sub = ensureOwnerInRecordPairs(sub, handle, 5);
    result.push(...sub);
  }

  return result;
}

const EMITTED_HEADER_VARS = new Set([
  '$ACADVER',
  '$DWGCODEPAGE',
  '$INSUNITS',
  '$MEASUREMENT',
  '$LUNITS',
  '$DIMSCALE',
  '$LTSCALE',
  '$TEXTSIZE',
  '$CLAYER',
  '$INSBASE',
  '$EXTMIN',
  '$EXTMAX',
  '$LIMMIN',
  '$LIMMAX',
  '$UCSORG',
  '$UCSXDIR',
  '$UCSYDIR',
  '$HANDSEED'
]);

export function serializeHeaderToPairs(
  header: CADHeaderVariables,
  nextHandleSeed?: number
): RawDxfGroupPair[] {
  const existingSeed = header.$HANDSEED ? parseInt(header.$HANDSEED.trim(), 16) : 0;
  const resolvedSeed = Math.max(
    0x100,
    Number.isFinite(existingSeed) ? existingSeed : 0,
    nextHandleSeed ?? 0
  );

  const pairs: RawDxfGroupPair[] = [
    { code: 9, value: '$ACADVER' },
    { code: 1, value: header.$ACADVER || 'AC1015' },
    { code: 9, value: '$DWGCODEPAGE' },
    { code: 3, value: header.$DWGCODEPAGE || 'ANSI_1252' },
    { code: 9, value: '$HANDSEED' },
    { code: 5, value: resolvedSeed.toString(16).toUpperCase() },
    { code: 9, value: '$INSUNITS' },
    { code: 70, value: header.$INSUNITS ?? 4 },
    { code: 9, value: '$MEASUREMENT' },
    { code: 70, value: header.$MEASUREMENT ?? 1 },
    { code: 9, value: '$LUNITS' },
    { code: 70, value: header.$LUNITS ?? 2 },
    { code: 9, value: '$DIMSCALE' },
    { code: 40, value: header.$DIMSCALE ?? 1 },
    { code: 9, value: '$LTSCALE' },
    { code: 40, value: header.$LTSCALE ?? 1 },
    { code: 9, value: '$TEXTSIZE' },
    { code: 40, value: header.$TEXTSIZE ?? 250 },
    { code: 9, value: '$CLAYER' },
    { code: 8, value: sanitizeDxfSymbolName(header.$CLAYER || '0', '0') }
  ];

  if (header.$INSBASE) {
    pairs.push({ code: 9, value: '$INSBASE' });
    pushPoint(pairs, 10, header.$INSBASE);
  }
  if (header.$EXTMIN) {
    pairs.push({ code: 9, value: '$EXTMIN' });
    pushPoint(pairs, 10, header.$EXTMIN);
  }
  if (header.$EXTMAX) {
    pairs.push({ code: 9, value: '$EXTMAX' });
    pushPoint(pairs, 10, header.$EXTMAX);
  }
  if (header.$LIMMIN) {
    pairs.push(
      { code: 9, value: '$LIMMIN' },
      { code: 10, value: header.$LIMMIN.x },
      { code: 20, value: header.$LIMMIN.y }
    );
  }
  if (header.$LIMMAX) {
    pairs.push(
      { code: 9, value: '$LIMMAX' },
      { code: 10, value: header.$LIMMAX.x },
      { code: 20, value: header.$LIMMAX.y }
    );
  }
  if (header.$UCSORG) {
    pairs.push({ code: 9, value: '$UCSORG' });
    pushPoint(pairs, 10, header.$UCSORG);
  }
  if (header.$UCSXDIR) {
    pairs.push({ code: 9, value: '$UCSXDIR' });
    pushPoint(pairs, 10, header.$UCSXDIR);
  }
  if (header.$UCSYDIR) {
    pairs.push({ code: 9, value: '$UCSYDIR' });
    pushPoint(pairs, 10, header.$UCSYDIR);
  }

  if (header.extra) {
    for (const [varName, varPairs] of Object.entries(header.extra)) {
      if (EMITTED_HEADER_VARS.has(varName) || !Array.isArray(varPairs) || varPairs.length === 0) {
        continue;
      }
      pairs.push({ code: 9, value: varName });
      for (const p of varPairs) {
        pairs.push({ code: p.code, value: p.value });
      }
    }
  }
  return pairs;
}

function patchTableRawPairs(
  rawPairs: RawDxfGroupPair[],
  handleCode: 5 | 105,
  handle: string,
  replacements: Record<number, string | number | undefined>,
  flagsTransform?: (existingFlags: number) => number,
  ownerHandle?: string
): RawDxfGroupPair[] {
  const out: RawDxfGroupPair[] = [];
  const xdataStartIdx = rawPairs.findIndex(p => p.code === 1001);
  const seen = new Set<number>();

  for (let i = 0; i < rawPairs.length; i++) {
    const p = rawPairs[i];
    const inXData = xdataStartIdx >= 0 && i >= xdataStartIdx;
    if (!inXData) {
      if (p.code === handleCode) {
        out.push({ code: handleCode, value: handle });
        seen.add(handleCode);
        continue;
      }
      if (p.code === 70 && flagsTransform) {
        out.push({ code: 70, value: flagsTransform(Number(p.value) || 0) });
        seen.add(70);
        continue;
      }
      if (p.code in replacements) {
        seen.add(p.code);
        const val = replacements[p.code];
        if (val !== undefined) {
          out.push({ code: p.code, value: val });
        }
        continue;
      }
    }
    out.push({ code: p.code, value: p.value });
  }

  // Insert handle if missing right after code 0
  if (!seen.has(handleCode) && out.length > 0) {
    out.splice(1, 0, { code: handleCode, value: handle });
  }
  return ensureOwnerInRecordPairs(out, ownerHandle, handleCode);
}

export function serializeLayerToPairs(
  layer: CADLayer,
  allocator: CADHandleAllocator,
  includeAcDb: boolean,
  ownerHandle?: string
): RawDxfGroupPair[] {
  const handle = layer.handle || allocator.allocate();
  allocator.register(handle);
  const color = layer.visible ? Math.abs(layer.colorIndex || 7) : -Math.abs(layer.colorIndex || 7);

  if (layer.rawPairs && layer.rawPairs.length > 0) {
    const patched = patchTableRawPairs(
      layer.rawPairs,
      5,
      handle,
      {
        2: sanitizeDxfSymbolName(layer.name, '0'),
        62: color,
        6: sanitizeDxfSymbolName(layer.lineType || 'CONTINUOUS', 'CONTINUOUS'),
        370: layer.lineWeight ?? -3,
        420: typeof layer.trueColor === 'number' ? layer.trueColor : undefined,
        290: layer.plottable === false ? 0 : 1
      },
      existing => (existing & ~5) | (layer.frozen ? 1 : 0) | (layer.locked ? 4 : 0),
      ownerHandle
    );
    if (typeof layer.trueColor === 'number' && !patched.some(p => p.code === 420)) {
      const xdIdx = patched.findIndex(p => p.code === 1001);
      const insertAt = xdIdx >= 0 ? xdIdx : patched.length;
      patched.splice(insertAt, 0, { code: 420, value: layer.trueColor });
    }
    return patched;
  }

  const flags = (layer.frozen ? 1 : 0) | (layer.locked ? 4 : 0);
  const pairs: RawDxfGroupPair[] = [
    { code: 0, value: 'LAYER' },
    { code: 5, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: 'AcDbSymbolTableRecord' });
    pairs.push({ code: 100, value: 'AcDbLayerTableRecord' });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(layer.name, '0') },
    { code: 70, value: flags },
    { code: 62, value: color },
    { code: 6, value: sanitizeDxfSymbolName(layer.lineType || 'CONTINUOUS', 'CONTINUOUS') }
  );
  if (typeof layer.trueColor === 'number') {
    pairs.push({ code: 420, value: layer.trueColor });
  }
  if (layer.plottable === false) {
    pairs.push({ code: 290, value: 0 });
  }
  pairs.push({ code: 370, value: layer.lineWeight ?? -3 });
  return pairs;
}

export function serializeLineTypeToPairs(
  lt: CADLineType,
  allocator: CADHandleAllocator,
  includeAcDb: boolean,
  ownerHandle?: string
): RawDxfGroupPair[] {
  const handle = lt.handle || allocator.allocate();
  allocator.register(handle);
  if (lt.rawPairs && lt.rawPairs.length > 0) {
    return patchTableRawPairs(
      lt.rawPairs,
      5,
      handle,
      {
        2: sanitizeDxfSymbolName(lt.name, 'CONTINUOUS'),
        3: lt.description || ''
      },
      undefined,
      ownerHandle
    );
  }
  const pairs: RawDxfGroupPair[] = [
    { code: 0, value: 'LTYPE' },
    { code: 5, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: 'AcDbSymbolTableRecord' });
    pairs.push({ code: 100, value: 'AcDbLinetypeTableRecord' });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(lt.name, 'CONTINUOUS') },
    { code: 70, value: 0 },
    { code: 3, value: lt.description || '' },
    { code: 72, value: 65 },
    { code: 73, value: lt.pattern.length },
    { code: 40, value: lt.totalLength || 0 }
  );
  for (const dash of lt.pattern) {
    pairs.push({ code: 49, value: dash }, { code: 74, value: 0 });
  }
  return pairs;
}

export function serializeTextStyleToPairs(
  style: CADTextStyle,
  allocator: CADHandleAllocator,
  includeAcDb: boolean,
  ownerHandle?: string
): RawDxfGroupPair[] {
  const handle = style.handle || allocator.allocate();
  allocator.register(handle);
  if (style.rawPairs && style.rawPairs.length > 0) {
    return patchTableRawPairs(
      style.rawPairs,
      5,
      handle,
      {
        2: sanitizeDxfSymbolName(style.name, 'STANDARD'),
        40: style.fixedHeight || 0,
        41: style.widthFactor || 1,
        50: style.obliqueAngle || 0,
        3: style.fontFile || 'txt',
        4: style.bigFontFile || ''
      },
      undefined,
      ownerHandle
    );
  }
  const pairs: RawDxfGroupPair[] = [
    { code: 0, value: 'STYLE' },
    { code: 5, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: 'AcDbSymbolTableRecord' });
    pairs.push({ code: 100, value: 'AcDbTextStyleTableRecord' });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(style.name, 'STANDARD') },
    { code: 70, value: style.isShapeFile ? 1 : 0 },
    { code: 40, value: style.fixedHeight || 0 },
    { code: 41, value: style.widthFactor || 1 },
    { code: 50, value: style.obliqueAngle || 0 },
    { code: 71, value: 0 },
    { code: 42, value: style.fixedHeight || 2.5 },
    { code: 3, value: style.fontFile || 'txt' },
    { code: 4, value: style.bigFontFile || '' }
  );
  return pairs;
}

export function serializeDimStyleToPairs(
  ds: CADDimensionStyle,
  allocator: CADHandleAllocator,
  includeAcDb: boolean,
  ownerHandle?: string
): RawDxfGroupPair[] {
  const handle = ds.handle || allocator.allocate();
  allocator.register(handle);
  if (ds.rawPairs && ds.rawPairs.length > 0) {
    return patchTableRawPairs(
      ds.rawPairs,
      105,
      handle,
      {
        2: sanitizeDxfSymbolName(ds.name, 'STANDARD'),
        40: ds.dimscale || 1,
        41: ds.dimasz || 180,
        42: ds.dimexo || 62.5,
        44: ds.dimexe || 125,
        140: ds.dimtxt || 180,
        144: ds.dimlfac || 1,
        271: ds.dimdec ?? 2
      },
      undefined,
      ownerHandle
    );
  }
  const pairs: RawDxfGroupPair[] = [
    { code: 0, value: 'DIMSTYLE' },
    { code: 105, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: 'AcDbSymbolTableRecord' });
    pairs.push({ code: 100, value: 'AcDbDimStyleTableRecord' });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(ds.name, 'STANDARD') },
    { code: 70, value: 0 },
    { code: 40, value: ds.dimscale || 1 },
    { code: 41, value: ds.dimasz || 180 },
    { code: 42, value: ds.dimexo || 62.5 },
    { code: 44, value: ds.dimexe || 125 },
    { code: 140, value: ds.dimtxt || 180 },
    { code: 144, value: ds.dimlfac || 1 },
    { code: 271, value: ds.dimdec ?? 2 }
  );
  return pairs;
}

export function serializeEntityToPairs(
  entity: CADEntity,
  allocator: CADHandleAllocator,
  options?: { includeAcDb?: boolean; preferRawIfUntouched?: boolean; ownerHandle?: string }
): RawDxfGroupPair[] {
  const includeAcDb = options?.includeAcDb ?? true;
  const preferRaw = options?.preferRawIfUntouched ?? true;
  const ownerHandle = options?.ownerHandle;
  const handle = entity.handle || allocator.allocate();
  allocator.register(handle);

  // Unknown entities always preserve raw DXF pairs verbatim (patching handle/layer/330 if needed)
  if (entity.type === 'UNKNOWN') {
    if (entity.rawDxf && entity.rawDxf.length > 0) {
      return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
    }
    return [];
  }

  // Untouched entities in Round-Trip mode keep every original group code/subclass/handle intact
  if (preferRaw && !entity.dirty && entity.rawDxf && entity.rawDxf.length > 0) {
    return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
  }

  const pairs: RawDxfGroupPair[] = [];

  switch (entity.type) {
    case 'LINE': {
      pairs.push({ code: 0, value: 'LINE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbLine' });
      pushPoint(pairs, 10, entity.start);
      pushPoint(pairs, 11, entity.end);
      break;
    }
    case 'POINT': {
      pairs.push({ code: 0, value: 'POINT' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbPoint' });
      pushPoint(pairs, 10, entity.position);
      break;
    }
    case 'CIRCLE': {
      pairs.push({ code: 0, value: 'CIRCLE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbCircle' });
      pushPoint(pairs, 10, entity.center);
      pairs.push({ code: 40, value: Math.max(0.0001, entity.radius) });
      break;
    }
    case 'ARC': {
      pairs.push({ code: 0, value: 'ARC' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) {
        pairs.push({ code: 100, value: 'AcDbCircle' });
      }
      pushPoint(pairs, 10, entity.center);
      pairs.push({ code: 40, value: Math.max(0.0001, entity.radius) });
      if (includeAcDb) {
        pairs.push({ code: 100, value: 'AcDbArc' });
      }
      pairs.push({ code: 50, value: entity.startAngle }, { code: 51, value: entity.endAngle });
      break;
    }
    case 'LWPOLYLINE': {
      pairs.push({ code: 0, value: 'LWPOLYLINE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbPolyline' });
      pairs.push(
        { code: 90, value: entity.vertices.length },
        { code: 70, value: entity.closed ? 1 : 0 }
      );
      if (typeof entity.constantWidth === 'number') {
        pairs.push({ code: 43, value: entity.constantWidth });
      }
      if (entity.elevation) {
        pairs.push({ code: 38, value: entity.elevation });
      }
      for (const v of entity.vertices) {
        pairs.push({ code: 10, value: v.x }, { code: 20, value: v.y });
        if (typeof v.startWidth === 'number') pairs.push({ code: 40, value: v.startWidth });
        if (typeof v.endWidth === 'number') pairs.push({ code: 41, value: v.endWidth });
        if (v.bulge) pairs.push({ code: 42, value: v.bulge });
      }
      break;
    }
    case 'POLYLINE': {
      pairs.push({ code: 0, value: 'POLYLINE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) {
        pairs.push({ code: 100, value: entity.is3D ? 'AcDb3dPolyline' : 'AcDb2dPolyline' });
      }
      const flags = (entity.closed ? 1 : 0) | (entity.is3D ? 8 : 0) | (entity.isPolygonMesh ? 16 : 0);
      pairs.push(
        { code: 66, value: 1 },
        { code: 10, value: 0 },
        { code: 20, value: 0 },
        { code: 30, value: 0 },
        { code: 70, value: flags }
      );
      appendXData(pairs, entity);
      for (const v of entity.vertices) {
        const vh = allocator.allocate();
        pairs.push({ code: 0, value: 'VERTEX' }, { code: 5, value: vh }, { code: 330, value: handle });
        if (includeAcDb) {
          pairs.push({ code: 100, value: 'AcDbEntity' });
          pairs.push({ code: 100, value: 'AcDbVertex' });
          pairs.push({ code: 100, value: entity.is3D ? 'AcDb3dPolylineVertex' : 'AcDb2dVertex' });
        }
        pairs.push(
          { code: 8, value: entity.layer || '0' },
          { code: 10, value: v.x },
          { code: 20, value: v.y },
          { code: 30, value: v.z ?? 0 }
        );
        if (v.bulge) pairs.push({ code: 42, value: v.bulge });
      }
      pairs.push({ code: 0, value: 'SEQEND' }, { code: 5, value: allocator.allocate() }, { code: 330, value: handle });
      if (includeAcDb) {
        pairs.push({ code: 100, value: 'AcDbEntity' });
      }
      pairs.push({ code: 8, value: entity.layer || '0' });
      return pairs;
    }
    case 'SPLINE': {
      pairs.push({ code: 0, value: 'SPLINE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbSpline' });
      pairs.push(
        { code: 70, value: entity.closed ? 1 : 0 },
        { code: 71, value: entity.degree || 3 },
        { code: 72, value: entity.knots.length },
        { code: 73, value: entity.controlPoints.length },
        { code: 74, value: entity.fitPoints.length }
      );
      for (const k of entity.knots) pairs.push({ code: 40, value: k });
      if (entity.weights) {
        for (const w of entity.weights) pairs.push({ code: 41, value: w });
      }
      for (const cp of entity.controlPoints) pushPoint(pairs, 10, cp);
      for (const fp of entity.fitPoints) pushPoint(pairs, 11, fp);
      break;
    }
    case 'ELLIPSE': {
      pairs.push({ code: 0, value: 'ELLIPSE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbEllipse' });
      pushPoint(pairs, 10, entity.center);
      pushPoint(pairs, 11, entity.majorAxisEndPoint);
      pairs.push(
        { code: 40, value: entity.axisRatio },
        { code: 41, value: entity.startParam },
        { code: 42, value: entity.endParam }
      );
      break;
    }
    case 'HATCH': {
      if (entity.rawDxf && entity.rawDxf.length > 0) {
        return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
      }
      pairs.push({ code: 0, value: 'HATCH' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbHatch' });
      pairs.push(
        { code: 10, value: 0 },
        { code: 20, value: 0 },
        { code: 30, value: 0 },
        { code: 2, value: entity.patternName || 'SOLID' },
        { code: 70, value: entity.solidFill ? 1 : 0 },
        { code: 71, value: 0 },
        { code: 91, value: entity.boundaryLoops.length }
      );
      for (const loop of entity.boundaryLoops) {
        pairs.push({ code: 92, value: 2 }, { code: 72, value: 0 }, { code: 73, value: 1 }, { code: 93, value: loop.length });
        for (const p of loop) {
          pairs.push({ code: 10, value: p.x }, { code: 20, value: p.y });
        }
      }
      pairs.push({ code: 75, value: 0 }, { code: 76, value: 1 });
      break;
    }
    case 'SOLID': {
      pairs.push({ code: 0, value: 'SOLID' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbTrace' });
      pushPoint(pairs, 10, entity.points[0]);
      pushPoint(pairs, 11, entity.points[1]);
      pushPoint(pairs, 12, entity.points[2]);
      pushPoint(pairs, 13, entity.points[3]);
      break;
    }
    case '3DFACE': {
      pairs.push({ code: 0, value: '3DFACE' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbFace' });
      pushPoint(pairs, 10, entity.vertices[0]);
      pushPoint(pairs, 11, entity.vertices[1]);
      pushPoint(pairs, 12, entity.vertices[2]);
      pushPoint(pairs, 13, entity.vertices[3]);
      break;
    }
    case 'TEXT': {
      pairs.push({ code: 0, value: 'TEXT' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbText' });
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 40, value: entity.height },
        { code: 1, value: encodeDisplayText(entity.text, 250) },
        { code: 50, value: entity.rotation || 0 },
        { code: 41, value: entity.widthFactor || 1 },
        { code: 51, value: entity.obliqueAngle || 0 },
        { code: 7, value: sanitizeDxfSymbolName(entity.style || 'STANDARD', 'STANDARD') },
        { code: 72, value: entity.hAlign || 0 }
      );
      if (entity.secondAlignmentPoint || entity.hAlign || entity.vAlign) {
        pushPoint(pairs, 11, entity.secondAlignmentPoint || entity.position);
      }
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbText' });
      if (entity.vAlign) {
        pairs.push({ code: 73, value: entity.vAlign });
      }
      break;
    }
    case 'MTEXT': {
      pairs.push({ code: 0, value: 'MTEXT' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbMText' });
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 40, value: entity.height },
        { code: 41, value: entity.width || 0 },
        { code: 71, value: entity.attachmentPoint || 1 },
        { code: 72, value: 5 }
      );
      appendMTextValuePairs(pairs, entity.rawText || entity.plainText);
      pairs.push(
        { code: 7, value: sanitizeDxfSymbolName(entity.style || 'STANDARD', 'STANDARD') },
        { code: 50, value: entity.rotation || 0 }
      );
      break;
    }
    case 'ATTRIB':
    case 'ATTDEF': {
      pairs.push({ code: 0, value: entity.type });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) {
        pairs.push({ code: 100, value: 'AcDbText' });
      }
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 40, value: entity.height },
        { code: 1, value: encodeDisplayText(entity.text, 250) },
        { code: 50, value: entity.rotation || 0 },
        { code: 7, value: sanitizeDxfSymbolName(entity.style || 'STANDARD', 'STANDARD') }
      );
      if (includeAcDb) {
        pairs.push({
          code: 100,
          value: entity.type === 'ATTRIB' ? 'AcDbAttribute' : 'AcDbAttributeDefinition'
        });
      }
      if (entity.type === 'ATTDEF') {
        pairs.push({ code: 3, value: encodeDisplayText(entity.prompt || '', 250) });
      }
      pairs.push({ code: 2, value: sanitizeDxfSymbolName(entity.tag, 'TAG') }, { code: 70, value: entity.flags || 0 });
      break;
    }
    case 'DIMENSION': {
      pairs.push({ code: 0, value: 'DIMENSION' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbDimension' });
      if (entity.blockName) pairs.push({ code: 2, value: sanitizeDxfSymbolName(entity.blockName, 'DIM') });
      pushPoint(pairs, 10, entity.defPoint);
      pushPoint(pairs, 11, entity.textMidPoint);
      pairs.push({ code: 70, value: entity.subTypeCode || 0 });
      if (entity.text) pairs.push({ code: 1, value: encodeDisplayText(entity.text, 250) });
      pairs.push({ code: 3, value: sanitizeDxfSymbolName(entity.style || 'STANDARD', 'STANDARD') });
      if (includeAcDb) {
        pairs.push({ code: 100, value: 'AcDbAlignedDimension' });
      }
      if (entity.defPoint2) pushPoint(pairs, 13, entity.defPoint2);
      if (entity.defPoint3) pushPoint(pairs, 14, entity.defPoint3);
      if (entity.defPoint4) pushPoint(pairs, 15, entity.defPoint4);
      if (typeof entity.rotation === 'number') pairs.push({ code: 50, value: entity.rotation });
      break;
    }
    case 'LEADER':
    case 'MLEADER': {
      if (entity.rawDxf && entity.rawDxf.length > 0) {
        return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
      }
      pairs.push({ code: 0, value: entity.type });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbLeader' });
      pairs.push({ code: 71, value: entity.hasArrowhead ? 1 : 0 }, { code: 76, value: entity.vertices.length });
      for (const v of entity.vertices) pushPoint(pairs, 10, v);
      break;
    }
    case 'INSERT': {
      pairs.push({ code: 0, value: 'INSERT' });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: 'AcDbBlockReference' });
      if (entity.attributes && entity.attributes.length > 0) {
        pairs.push({ code: 66, value: 1 });
      }
      pairs.push({ code: 2, value: sanitizeDxfSymbolName(entity.blockName, 'BLOCK') });
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 41, value: entity.scale.x || 1 },
        { code: 42, value: entity.scale.y || 1 },
        { code: 43, value: entity.scale.z || 1 },
        { code: 50, value: entity.rotation || 0 }
      );
      if (entity.columnCount && entity.columnCount > 1) {
        pairs.push({ code: 70, value: entity.columnCount }, { code: 44, value: entity.columnSpacing || 0 });
      }
      if (entity.rowCount && entity.rowCount > 1) {
        pairs.push({ code: 71, value: entity.rowCount }, { code: 45, value: entity.rowSpacing || 0 });
      }
      appendXData(pairs, entity);
      if (entity.attributes && entity.attributes.length > 0) {
        for (const att of entity.attributes) {
          const ah = att.handle || allocator.allocate();
          allocator.register(ah);
          pairs.push({ code: 0, value: 'ATTRIB' }, { code: 5, value: ah }, { code: 330, value: handle });
          if (includeAcDb) {
            pairs.push({ code: 100, value: 'AcDbEntity' }, { code: 100, value: 'AcDbText' });
          }
          pairs.push({ code: 8, value: sanitizeDxfSymbolName(att.layer || entity.layer || '0', '0') });
          pushPoint(pairs, 10, att.position);
          pairs.push(
            { code: 40, value: att.height || 2.5 },
            { code: 1, value: encodeDisplayText(att.text || '', 250) },
            { code: 50, value: att.rotation || 0 },
            { code: 7, value: sanitizeDxfSymbolName(att.style || 'STANDARD', 'STANDARD') }
          );
          if (includeAcDb) pairs.push({ code: 100, value: 'AcDbAttribute' });
          pairs.push({ code: 2, value: sanitizeDxfSymbolName(att.tag || '', 'TAG') }, { code: 70, value: 0 });
        }
        pairs.push({ code: 0, value: 'SEQEND' }, { code: 5, value: allocator.allocate() }, { code: 330, value: handle });
        if (includeAcDb) {
          pairs.push({ code: 100, value: 'AcDbEntity' });
        }
        pairs.push({ code: 8, value: sanitizeDxfSymbolName(entity.layer || '0', '0') });
      }
      return pairs;
    }
  }

  appendXData(pairs, entity);
  return pairs;
}

export function serializeBlockToPairs(
  block: CADBlock,
  allocator: CADHandleAllocator,
  options?: { includeAcDb?: boolean; preferRawIfUntouched?: boolean; ownerHandle?: string }
): RawDxfGroupPair[] {
  const includeAcDb = options?.includeAcDb ?? true;
  const preferRaw = options?.preferRawIfUntouched ?? true;
  const ownerHandle = options?.ownerHandle;
  const blockHandle = block.handle || allocator.allocate();
  allocator.register(blockHandle);

  const pairs: RawDxfGroupPair[] = [];
  const safeBlockName = sanitizeDxfSymbolName(block.name, 'BLOCK');
  if (preferRaw && block.rawHeaderPairs && block.rawHeaderPairs.length > 0) {
    pairs.push(
      ...patchTableRawPairs(
        block.rawHeaderPairs,
        5,
        blockHandle,
        {
          2: safeBlockName,
          3: safeBlockName,
          10: block.basePoint?.x ?? 0,
          20: block.basePoint?.y ?? 0,
          30: block.basePoint?.z ?? 0,
          1: block.xrefPath ?? ''
        },
        existing =>
          block.isXref || block.xrefPath ? existing | 4 : existing & ~4,
        ownerHandle
      )
    );
  } else {
    pairs.push({ code: 0, value: 'BLOCK' }, { code: 5, value: blockHandle });
    if (ownerHandle) {
      pairs.push({ code: 330, value: ownerHandle });
    }
    if (includeAcDb) {
      pairs.push({ code: 100, value: 'AcDbEntity' }, { code: 8, value: '0' }, { code: 100, value: 'AcDbBlockBegin' });
    } else {
      pairs.push({ code: 8, value: '0' });
    }
    pairs.push(
      { code: 2, value: safeBlockName },
      { code: 70, value: block.isXref || block.xrefPath ? 4 : 0 }
    );
    pushPoint(pairs, 10, block.basePoint || { x: 0, y: 0, z: 0 });
    pairs.push({ code: 3, value: safeBlockName });
    pairs.push({ code: 1, value: block.xrefPath || '' });
  }

  for (const ent of block.entities) {
    pairs.push(
      ...serializeEntityToPairs(ent, allocator, {
        includeAcDb,
        preferRawIfUntouched: preferRaw,
        ownerHandle
      })
    );
  }

  if (preferRaw && block.rawEndblkPairs && block.rawEndblkPairs.length > 0) {
    const existingEndHandle = block.rawEndblkPairs.find(p => p.code === 5)?.value;
    const endHandle = existingEndHandle ? String(existingEndHandle) : allocator.allocate();
    allocator.register(endHandle);
    pairs.push(...patchTableRawPairs(block.rawEndblkPairs, 5, endHandle, {}, undefined, ownerHandle));
  } else {
    const endHandle = allocator.allocate();
    pairs.push({ code: 0, value: 'ENDBLK' }, { code: 5, value: endHandle });
    if (ownerHandle) {
      pairs.push({ code: 330, value: ownerHandle });
    }
    if (includeAcDb) {
      pairs.push({ code: 100, value: 'AcDbEntity' }, { code: 8, value: '0' }, { code: 100, value: 'AcDbBlockEnd' });
    } else {
      pairs.push({ code: 8, value: '0' });
    }
  }
  return pairs;
}

interface ParsedExtraRecord {
  name: string;
  handle?: string;
  rawPairs: RawDxfGroupPair[];
}

function splitRawTableRecords(
  rawPairs: RawDxfGroupPair[],
  expectedRecordType: string
): { headerPairs: RawDxfGroupPair[]; records: ParsedExtraRecord[] } {
  const headerPairs: RawDxfGroupPair[] = [];
  const records: ParsedExtraRecord[] = [];
  let current: RawDxfGroupPair[] | null = null;
  let inRecords = false;

  const flushCurrent = () => {
    if (!current || current.length === 0) return;
    const typeUpper = String(current[0].value).toUpperCase();
    if (typeUpper === expectedRecordType) {
      let name = '';
      let handle: string | undefined;
      for (const p of current) {
        if (p.code === 2 && !name) name = String(p.value).trim();
        else if ((p.code === 5 || p.code === 105) && !handle) handle = String(p.value).trim().toUpperCase();
      }
      records.push({ name, handle, rawPairs: current });
    }
    current = null;
  };

  for (const p of rawPairs) {
    if (p.code === 0) {
      inRecords = true;
      flushCurrent();
      current = [{ code: p.code, value: p.value }];
    } else if (!inRecords) {
      headerPairs.push({ code: p.code, value: p.value });
    } else if (current) {
      current.push({ code: p.code, value: p.value });
    }
  }
  flushCurrent();

  return { headerPairs, records };
}

export function buildSymbolTablePairs(
  tableName: string,
  tableHandle: string,
  records: RawDxfGroupPair[][],
  includeAcDb: boolean
): RawDxfGroupPair[] {
  const pairs: RawDxfGroupPair[] = [
    { code: 0, value: 'TABLE' },
    { code: 2, value: tableName },
    { code: 5, value: tableHandle },
    { code: 330, value: '0' }
  ];
  if (includeAcDb) {
    pairs.push({ code: 100, value: 'AcDbSymbolTable' });
  }
  pairs.push({ code: 70, value: records.length });
  for (const rec of records) {
    pairs.push(...rec);
  }
  pairs.push({ code: 0, value: 'ENDTAB' });
  return pairs;
}

export function collectDocumentAppIds(
  doc: CADDocument,
  extraAppIds: string[] = ['ACAD', 'HACHIHI_NET']
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const addName = (rawName: string) => {
    const clean = sanitizeDxfSymbolName(rawName, '');
    if (!clean) return;
    const key = clean.toUpperCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(clean);
  };

  addName('ACAD');
  for (const appId of extraAppIds) {
    addName(appId);
  }

  const existingAppIdTable = doc.rawSections?.extraTables?.find(
    t => t.name.toUpperCase() === 'APPID'
  );
  if (existingAppIdTable) {
    const { records } = splitRawTableRecords(existingAppIdTable.rawPairs, 'APPID');
    for (const rec of records) {
      if (rec.name) addName(rec.name);
    }
  }

  const scanEntity = (ent: CADEntity) => {
    if (ent.xdata) {
      for (const xd of ent.xdata) {
        if (xd.appName) addName(xd.appName);
      }
    }
    if (ent.rawDxf) {
      for (const p of ent.rawDxf) {
        if (p.code === 1001) addName(String(p.value));
      }
    }
    if (ent.type === 'INSERT' && ent.attributes) {
      for (const att of ent.attributes) {
        if (att.rawPairs) {
          for (const p of att.rawPairs) {
            if (p.code === 1001) addName(String(p.value));
          }
        }
      }
    }
  };

  for (const ent of doc.entities || []) {
    scanEntity(ent);
  }
  for (const blk of Object.values(doc.blocks || {})) {
    for (const ent of blk.entities || []) {
      scanEntity(ent);
    }
  }

  return ordered;
}

export function buildAppIdTablePairs(
  doc: CADDocument,
  allocator: CADHandleAllocator,
  includeAcDb: boolean,
  extraAppIds: string[] = ['ACAD', 'HACHIHI_NET']
): RawDxfGroupPair[] {
  const existingTable = doc.rawSections?.extraTables?.find(
    t => t.name.toUpperCase() === 'APPID'
  );
  const tableHandle = existingTable?.handle || allocator.allocate();
  allocator.register(tableHandle);

  const existingByUpper = new Map<string, ParsedExtraRecord>();
  if (existingTable) {
    const { records } = splitRawTableRecords(existingTable.rawPairs, 'APPID');
    for (const rec of records) {
      if (rec.name) {
        existingByUpper.set(rec.name.toUpperCase(), rec);
      }
    }
  }

  const appNames = collectDocumentAppIds(doc, extraAppIds);
  const recordPairsList: RawDxfGroupPair[][] = [];

  for (const appName of appNames) {
    const existing = existingByUpper.get(appName.toUpperCase());
    const recHandle = existing?.handle || allocator.allocate();
    allocator.register(recHandle);
    if (existing?.rawPairs?.length) {
      recordPairsList.push(
        patchTableRawPairs(
          existing.rawPairs,
          5,
          recHandle,
          { 2: appName },
          undefined,
          tableHandle
        )
      );
    } else {
      const pairs: RawDxfGroupPair[] = [
        { code: 0, value: 'APPID' },
        { code: 5, value: recHandle },
        { code: 330, value: tableHandle }
      ];
      if (includeAcDb) {
        pairs.push(
          { code: 100, value: 'AcDbSymbolTableRecord' },
          { code: 100, value: 'AcDbRegAppTableRecord' }
        );
      }
      pairs.push({ code: 2, value: appName }, { code: 70, value: 0 });
      recordPairsList.push(pairs);
    }
  }

  return buildSymbolTablePairs('APPID', tableHandle, recordPairsList, includeAcDb);
}

export function buildBlockRecordTableAndOwners(
  doc: CADDocument,
  allocator: CADHandleAllocator,
  includeAcDb: boolean
): {
  blockRecordTablePairs: RawDxfGroupPair[];
  modelSpaceOwnerHandle: string;
  paperSpaceOwnerHandle: string;
  blockOwnerHandles: Map<string, string>;
} {
  const existingTable = doc.rawSections?.extraTables?.find(
    t => t.name.toUpperCase() === 'BLOCK_RECORD'
  );
  const tableHandle = existingTable?.handle || allocator.allocate();
  allocator.register(tableHandle);

  const existingByUpper = new Map<string, ParsedExtraRecord>();
  const existingOrder: string[] = [];
  if (existingTable) {
    const { records } = splitRawTableRecords(existingTable.rawPairs, 'BLOCK_RECORD');
    for (const rec of records) {
      if (rec.name) {
        const up = rec.name.toUpperCase();
        existingByUpper.set(up, rec);
        existingOrder.push(rec.name);
      }
    }
  }

  const seenUpper = new Set<string>();
  const orderedBlockNames: string[] = [];
  const addBlockName = (rawName: string) => {
    const safe = sanitizeDxfSymbolName(rawName, 'BLOCK');
    const up = safe.toUpperCase();
    if (seenUpper.has(up)) return;
    seenUpper.add(up);
    orderedBlockNames.push(safe);
  };

  addBlockName('*Model_Space');
  addBlockName('*Paper_Space');
  for (const blk of Object.values(doc.blocks || {})) {
    addBlockName(blk.name);
  }
  for (const name of existingOrder) {
    addBlockName(name);
  }

  const blockOwnerHandles = new Map<string, string>();
  const recordPairsList: RawDxfGroupPair[][] = [];

  for (const blockName of orderedBlockNames) {
    const upper = blockName.toUpperCase();
    const existing = existingByUpper.get(upper);
    const recHandle = existing?.handle || allocator.allocate();
    allocator.register(recHandle);
    blockOwnerHandles.set(upper, recHandle);

    if (existing?.rawPairs?.length) {
      recordPairsList.push(
        patchTableRawPairs(
          existing.rawPairs,
          5,
          recHandle,
          { 2: blockName },
          undefined,
          tableHandle
        )
      );
    } else {
      const pairs: RawDxfGroupPair[] = [
        { code: 0, value: 'BLOCK_RECORD' },
        { code: 5, value: recHandle },
        { code: 330, value: tableHandle }
      ];
      if (includeAcDb) {
        pairs.push(
          { code: 100, value: 'AcDbSymbolTableRecord' },
          { code: 100, value: 'AcDbBlockTableRecord' }
        );
      }
      pairs.push({ code: 2, value: blockName });
      recordPairsList.push(pairs);
    }
  }

  return {
    blockRecordTablePairs: buildSymbolTablePairs('BLOCK_RECORD', tableHandle, recordPairsList, includeAcDb),
    modelSpaceOwnerHandle: blockOwnerHandles.get('*MODEL_SPACE')!,
    paperSpaceOwnerHandle: blockOwnerHandles.get('*PAPER_SPACE')!,
    blockOwnerHandles
  };
}

export function serializeExtraTableWithOwners(
  tbl: NonNullable<NonNullable<CADDocument['rawSections']>['extraTables']>[number],
  allocator: CADHandleAllocator,
  includeAcDb: boolean
): RawDxfGroupPair[] {
  const tableHandle = tbl.handle || allocator.allocate();
  allocator.register(tableHandle);
  const { headerPairs, records } = splitRawTableRecords(tbl.rawPairs, tbl.name.toUpperCase());

  const patchedHeader: RawDxfGroupPair[] = [
    { code: 0, value: 'TABLE' },
    { code: 2, value: tbl.name }
  ];
  let hasTableHandle = false;
  let hasTableOwner = false;
  for (const p of headerPairs) {
    if (p.code === 5) {
      patchedHeader.push({ code: 5, value: tableHandle });
      hasTableHandle = true;
    } else if (p.code === 330) {
      patchedHeader.push({ code: 330, value: '0' });
      hasTableOwner = true;
    } else {
      patchedHeader.push({ code: p.code, value: p.value });
    }
  }
  if (!hasTableHandle) {
    patchedHeader.splice(2, 0, { code: 5, value: tableHandle });
  }
  if (!hasTableOwner) {
    const hIdx = patchedHeader.findIndex(p => p.code === 5);
    patchedHeader.splice(hIdx >= 0 ? hIdx + 1 : 2, 0, { code: 330, value: '0' });
  }
  if (includeAcDb && !patchedHeader.some(p => p.code === 100)) {
    const h70 = patchedHeader.findIndex(p => p.code === 70);
    patchedHeader.splice(h70 >= 0 ? h70 : patchedHeader.length, 0, {
      code: 100,
      value: 'AcDbSymbolTable'
    });
  }

  const out: RawDxfGroupPair[] = [...patchedHeader];
  for (const rec of records) {
    let recPairs = rec.rawPairs.map(p => ({ code: p.code, value: p.value }));
    const recHandle = rec.handle || allocator.allocate();
    allocator.register(recHandle);
    if (!rec.handle && recPairs.length > 0) {
      recPairs.splice(1, 0, { code: 5, value: recHandle });
    }
    recPairs = ensureOwnerInRecordPairs(recPairs, tableHandle, 5);
    out.push(...recPairs);
  }
  out.push({ code: 0, value: 'ENDTAB' });
  return out;
}

export function serializeDocumentBlocksSection(
  doc: CADDocument,
  allocator: CADHandleAllocator,
  includeAcDb: boolean,
  preferRawIfUntouched: boolean,
  blockOwnerHandles: Map<string, string>,
  modelSpaceOwnerHandle: string,
  paperSpaceOwnerHandle: string
): RawDxfGroupPair[] {
  const pairs: RawDxfGroupPair[] = [{ code: 0, value: 'SECTION' }, { code: 2, value: 'BLOCKS' }];
  const blocksList = Object.values(doc.blocks || {});
  const hasModelSpace = blocksList.some(b => b.name.toUpperCase() === '*MODEL_SPACE');
  const hasPaperSpace = blocksList.some(b => b.name.toUpperCase() === '*PAPER_SPACE');

  if (!hasModelSpace) {
    pairs.push(
      ...serializeBlockToPairs(
        {
          id: 'blk_model_space',
          name: '*Model_Space',
          basePoint: { x: 0, y: 0, z: 0 },
          entities: []
        },
        allocator,
        { includeAcDb, preferRawIfUntouched: false, ownerHandle: modelSpaceOwnerHandle }
      )
    );
  }
  if (!hasPaperSpace) {
    pairs.push(
      ...serializeBlockToPairs(
        {
          id: 'blk_paper_space',
          name: '*Paper_Space',
          basePoint: { x: 0, y: 0, z: 0 },
          entities: [],
          isPaperSpace: true
        },
        allocator,
        { includeAcDb, preferRawIfUntouched: false, ownerHandle: paperSpaceOwnerHandle }
      )
    );
  }

  for (const block of blocksList) {
    const safeUpper = sanitizeDxfSymbolName(block.name, 'BLOCK').toUpperCase();
    const ownerHandle =
      blockOwnerHandles.get(block.name.toUpperCase()) ??
      blockOwnerHandles.get(safeUpper) ??
      modelSpaceOwnerHandle;
    pairs.push(
      ...serializeBlockToPairs(block, allocator, {
        includeAcDb,
        preferRawIfUntouched,
        ownerHandle
      })
    );
  }

  pairs.push({ code: 0, value: 'ENDSEC' });
  return pairs;
}

export function computeMaxHandleFromPairs(pairs: RawDxfGroupPair[]): number {
  let maxHandle = 0;
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i];
    if (p.code === 9 && String(p.value).trim() === '$HANDSEED') {
      i += 1;
      continue;
    }
    if (p.code === 5 || p.code === 105) {
      const parsed = parseInt(String(p.value).trim(), 16);
      if (Number.isFinite(parsed) && parsed > maxHandle) {
        maxHandle = parsed;
      }
    }
  }
  return maxHandle;
}

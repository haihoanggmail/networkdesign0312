import { APP_BUILD_HASH, APP_VERSION } from '../../config/appInfo';
import type { CADDocument, RawDxfGroupPair } from '../core/CADTypes';
import { CADHandleAllocator } from '../core/CADRegistry';
import { recomputeDocumentExtents } from '../geometry/CADBounds';
import {
  buildAppIdTablePairs,
  buildBlockRecordTableAndOwners,
  buildSymbolTablePairs,
  computeMaxHandleFromPairs,
  formatDxfPairs,
  serializeDimStyleToPairs,
  serializeDocumentBlocksSection,
  serializeEntityToPairs,
  serializeExtraTableWithOwners,
  serializeHeaderToPairs,
  serializeLayerToPairs,
  serializeLineTypeToPairs,
  serializeTextStyleToPairs
} from './CADSerializer';
import { writeCleanDxf } from './DXFWriter';

/**
 * Lossless Round-Trip DXF Exporter:
 * - Preserves original DXF handles, untouched entity rawDxf group codes (incl. XDATA & OCS),
 *   and ALL unknown/unsupported entities (`3DSOLID`, `PROXY_ENTITY`, `REGION`, etc.).
 * - Preserves raw `CLASSES`, `OBJECTS`, and `THUMBNAILIMAGE` sections captured at import.
 * - Updates `$EXTMIN`/`$EXTMAX`/`$INSUNITS`/`$CLAYER`, layer definitions, modified/newly added
 *   entities, and excludes deleted entities.
 */
export function writeRoundTripDxf(doc: CADDocument): string {
  const hasAnyRawSection = Boolean(
    doc.metadata.hasRawRoundTripData ||
      doc.rawSections?.classes?.length ||
      doc.rawSections?.objects?.length ||
      doc.rawSections?.thumbnail?.length ||
      doc.rawSections?.extraTables?.length
  );
  if (!hasAnyRawSection) {
    // Still emit standard AC1015 if no raw sections or round-trip metadata exist
    return writeCleanDxf(doc);
  }

  const allocator = new CADHandleAllocator(doc);
  const acadVer = doc.header.$ACADVER || 'AC1015';
  const includeAcDb = acadVer !== 'AC1009' && acadVer !== 'AC1006';
  const updatedExtents = recomputeDocumentExtents(doc);

  const ltypeTableHandle = allocator.allocate();
  const layerTableHandle = allocator.allocate();
  const styleTableHandle = allocator.allocate();
  const dimstyleTableHandle = allocator.allocate();

  // Build TABLES, BLOCKS, and ENTITIES first so $HANDSEED is strictly > every handle in the file
  const ltypes = Object.values(doc.lineTypes).map(lt =>
    serializeLineTypeToPairs(lt, allocator, includeAcDb, ltypeTableHandle)
  );
  const layers = Object.values(doc.layers).map(l =>
    serializeLayerToPairs(l, allocator, includeAcDb, layerTableHandle)
  );
  const styles = Object.values(doc.textStyles).map(s =>
    serializeTextStyleToPairs(s, allocator, includeAcDb, styleTableHandle)
  );
  const dimstyles = Object.values(doc.dimStyles).map(d =>
    serializeDimStyleToPairs(d, allocator, includeAcDb, dimstyleTableHandle)
  );
  const appIdTablePairs = buildAppIdTablePairs(doc, allocator, includeAcDb);
  const {
    blockRecordTablePairs,
    modelSpaceOwnerHandle,
    paperSpaceOwnerHandle,
    blockOwnerHandles
  } = buildBlockRecordTableAndOwners(doc, allocator, includeAcDb);

  const coreAndHandledNames = new Set([
    'LTYPE',
    'LAYER',
    'STYLE',
    'DIMSTYLE',
    'APPID',
    'BLOCK_RECORD'
  ]);
  const extraTablePairs: RawDxfGroupPair[] = [];
  for (const tbl of doc.rawSections?.extraTables || []) {
    if (!tbl.name || coreAndHandledNames.has(tbl.name.toUpperCase())) continue;
    extraTablePairs.push(...serializeExtraTableWithOwners(tbl, allocator, includeAcDb));
  }

  const tableSectionPairs: RawDxfGroupPair[] = [
    { code: 0, value: 'SECTION' },
    { code: 2, value: 'TABLES' },
    ...buildSymbolTablePairs('LTYPE', ltypeTableHandle, ltypes, includeAcDb),
    ...buildSymbolTablePairs('LAYER', layerTableHandle, layers, includeAcDb),
    ...buildSymbolTablePairs('STYLE', styleTableHandle, styles, includeAcDb),
    ...appIdTablePairs,
    ...buildSymbolTablePairs('DIMSTYLE', dimstyleTableHandle, dimstyles, includeAcDb),
    ...blockRecordTablePairs,
    ...extraTablePairs,
    { code: 0, value: 'ENDSEC' }
  ];

  const blockSectionPairs = serializeDocumentBlocksSection(
    doc,
    allocator,
    includeAcDb,
    true,
    blockOwnerHandles,
    modelSpaceOwnerHandle,
    paperSpaceOwnerHandle
  );

  const entitySectionPairs: RawDxfGroupPair[] = [{ code: 0, value: 'SECTION' }, { code: 2, value: 'ENTITIES' }];
  for (const entity of doc.entities) {
    entitySectionPairs.push(
      ...serializeEntityToPairs(entity, allocator, {
        includeAcDb,
        preferRawIfUntouched: true,
        ownerHandle: entity.space === 'paper' ? paperSpaceOwnerHandle : modelSpaceOwnerHandle
      })
    );
  }
  entitySectionPairs.push({ code: 0, value: 'ENDSEC' });

  const classesSectionPairs: RawDxfGroupPair[] =
    doc.rawSections?.classes && doc.rawSections.classes.length > 0
      ? [
          { code: 0, value: 'SECTION' },
          { code: 2, value: 'CLASSES' },
          ...doc.rawSections.classes,
          { code: 0, value: 'ENDSEC' }
        ]
      : [];

  const objectsSectionPairs: RawDxfGroupPair[] =
    doc.rawSections?.objects && doc.rawSections.objects.length > 0
      ? [
          { code: 0, value: 'SECTION' },
          { code: 2, value: 'OBJECTS' },
          ...doc.rawSections.objects,
          { code: 0, value: 'ENDSEC' }
        ]
      : [];

  const thumbnailSectionPairs: RawDxfGroupPair[] =
    doc.rawSections?.thumbnail && doc.rawSections.thumbnail.length > 0
      ? [
          { code: 0, value: 'SECTION' },
          { code: 2, value: 'THUMBNAILIMAGE' },
          ...doc.rawSections.thumbnail,
          { code: 0, value: 'ENDSEC' }
        ]
      : [];

  const maxHandle = computeMaxHandleFromPairs([
    ...classesSectionPairs,
    ...tableSectionPairs,
    ...blockSectionPairs,
    ...entitySectionPairs,
    ...objectsSectionPairs
  ]);
  const nextSeed = Math.max(0x100, maxHandle + 1);

  const headerWithExtents = {
    ...doc.header,
    $ACADVER: acadVer,
    $HANDSEED: nextSeed.toString(16).toUpperCase(),
    $EXTMIN: { x: updatedExtents.minX, y: updatedExtents.minY, z: 0 },
    $EXTMAX: { x: updatedExtents.maxX, y: updatedExtents.maxY, z: 0 }
  };

  const pairs: RawDxfGroupPair[] = [
    { code: 999, value: `Round-trip DXF by HACHIHI AutoCAD Engine v${APP_VERSION} (${APP_BUILD_HASH})` },
    { code: 0, value: 'SECTION' },
    { code: 2, value: 'HEADER' },
    ...serializeHeaderToPairs(headerWithExtents, nextSeed),
    { code: 0, value: 'ENDSEC' },
    ...classesSectionPairs,
    ...tableSectionPairs,
    ...blockSectionPairs,
    ...entitySectionPairs,
    ...objectsSectionPairs,
    ...thumbnailSectionPairs,
    { code: 0, value: 'EOF' }
  ];

  return formatDxfPairs(pairs);
}

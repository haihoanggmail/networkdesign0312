import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CABLE_TYPE_IDS,
  DESIGN_MODE_IDS,
  DEVICE_CATEGORY_IDS,
  MEASUREMENT_TOOL_TYPE_IDS,
  NODE_TYPE_IDS,
  PORT_TYPE_IDS,
  ROOM_TYPE_IDS,
  STANDARD_RACK_UNITS
} from '../src/types/infrastructure';
import { DESIGN_MODES } from '../src/utils/designModes';
import { DEVICE_CATALOG } from '../src/data/deviceCatalog';
import { CURRENT_SCHEMA_VERSION } from '../src/utils/projectStorage';
import {
  buildProjectFromQuickTemplate,
  QUICK_TEMPLATE_DEVICE_TYPES
} from '../src/utils/quickTemplateBuilder';
import {
  validateManifestInput,
  validateProjectStrict
} from '../src/server/admin/templateValidation';

export interface GeneratedSchemaPack {
  files: Record<string, string>;
}

const FIXED_EXAMPLE_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export function buildSchemaPackFiles(): GeneratedSchemaPack {
  const manifestSchema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://hachihi.vn/schemas/template.manifest.schema.json',
    title: 'HACHIHI Network Designer Template Manifest (template.json)',
    type: 'object',
    required: ['id', 'name', 'category', 'mode', 'version', 'projectFile', 'preview'],
    additionalProperties: true,
    properties: {
      id: {
        type: 'string',
        pattern: '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$',
        description: 'Unique template identifier across catalog.json.'
      },
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
        description: 'Human-readable display name.'
      },
      category: {
        type: 'string',
        minLength: 1,
        description: 'Catalog category label (e.g. Mạng LAN, Camera, Tủ Rack, Wi-Fi, Cáp quang).'
      },
      mode: {
        type: 'string',
        enum: [...DESIGN_MODE_IDS],
        description: 'Primary design mode opened when applying this template.'
      },
      badge: {
        type: 'string',
        maxLength: 48
      },
      version: {
        type: 'string',
        maxLength: 32,
        default: '1.0.0'
      },
      updatedAt: {
        type: 'string',
        pattern: '^\\d{4}-\\d{2}-\\d{2}',
        description: 'ISO date YYYY-MM-DD.'
      },
      author: {
        type: 'string',
        maxLength: 80,
        default: 'HACHIHI'
      },
      description: {
        type: 'string',
        maxLength: 2000
      },
      highlights: {
        type: 'array',
        maxItems: 12,
        items: { type: 'string' }
      },
      tags: {
        type: 'array',
        maxItems: 20,
        items: { type: 'string' }
      },
      projectFile: {
        type: 'string',
        const: 'project.json'
      },
      preview: {
        type: 'string',
        pattern: '^preview\\.(svg|png|jpg|jpeg|webp)$'
      }
    }
  };

  const projectSchema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://hachihi.vn/schemas/project.schema.json',
    title: `HACHIHI Network Designer Project (project.json, schemaVersion=${CURRENT_SCHEMA_VERSION})`,
    type: 'object',
    required: ['id', 'name', 'schemaVersion', 'activeMode', 'floors', 'rooms', 'racks', 'assets', 'nodes', 'cables'],
    properties: {
      id: { type: 'string', minLength: 1 },
      name: { type: 'string', minLength: 1 },
      schemaVersion: { type: 'integer', const: CURRENT_SCHEMA_VERSION },
      activeMode: { type: 'string', enum: [...DESIGN_MODE_IDS] },
      author: { type: 'string' },
      version: { type: 'string' },
      buildings: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'name', 'totalFloors', 'widthMeters', 'depthMeters'],
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            totalFloors: { type: 'integer', minimum: 1 },
            basementFloors: { type: 'integer', minimum: 0 },
            widthMeters: { type: 'number', exclusiveMinimum: 0 },
            depthMeters: { type: 'number', exclusiveMinimum: 0 },
            floorHeightMeters: { type: 'number', exclusiveMinimum: 0 }
          }
        }
      },
      floors: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'buildingId', 'level', 'name', 'widthMeters', 'depthMeters'],
          properties: {
            id: { type: 'string', minLength: 1 },
            buildingId: { type: 'string' },
            level: { type: 'number' },
            name: { type: 'string', minLength: 1 },
            description: { type: 'string' },
            widthMeters: { type: 'number', exclusiveMinimum: 0 },
            depthMeters: { type: 'number', exclusiveMinimum: 0 }
          }
        }
      },
      rooms: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'floorId', 'name', 'type', 'x', 'y', 'width', 'height'],
          properties: {
            id: { type: 'string', minLength: 1 },
            floorId: { type: 'string', minLength: 1 },
            name: { type: 'string', minLength: 1 },
            type: { type: 'string', enum: [...ROOM_TYPE_IDS] },
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number', exclusiveMinimum: 0 },
            height: { type: 'number', exclusiveMinimum: 0 },
            color: { type: 'string' },
            wallThickness: { type: 'number', minimum: 0 }
          }
        }
      },
      racks: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'name', 'totalUnits', 'x', 'y', 'slots'],
          properties: {
            id: { type: 'string', minLength: 1 },
            name: { type: 'string', minLength: 1 },
            floorId: { type: 'string' },
            roomId: { type: 'string' },
            totalUnits: { type: 'integer', minimum: 1, examples: [...STANDARD_RACK_UNITS] },
            widthMm: { type: 'number', exclusiveMinimum: 0 },
            depthMm: { type: 'number', exclusiveMinimum: 0 },
            maxLoadKg: { type: 'number', minimum: 0 },
            x: { type: 'number' },
            y: { type: 'number' },
            slots: { type: 'object', additionalProperties: { type: 'string' } },
            rearSlots: { type: 'object', additionalProperties: { type: 'string' } }
          }
        }
      },
      assets: {
        type: 'object',
        additionalProperties: {
          type: 'object',
          required: ['id', 'name', 'category', 'status', 'ports'],
          properties: {
            id: { type: 'string', minLength: 1 },
            name: { type: 'string', minLength: 1 },
            category: { type: 'string', enum: [...DEVICE_CATEGORY_IDS] },
            vendor: { type: 'string' },
            model: { type: 'string' },
            ipAddress: { type: 'string' },
            vlan: { type: 'string' },
            status: { type: 'string', enum: ['online', 'standby', 'maintenance', 'offline'] },
            floorId: { type: 'string' },
            roomId: { type: 'string' },
            rackId: { type: 'string' },
            rackUnitStart: { type: 'integer', minimum: 1 },
            rackUnitHeight: { type: 'integer', minimum: 0 },
            ports: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'name', 'type', 'speed', 'status'],
                properties: {
                  id: { type: 'string', minLength: 1 },
                  name: { type: 'string', minLength: 1 },
                  type: { type: 'string', enum: [...PORT_TYPE_IDS] },
                  speed: { type: 'string' },
                  status: { type: 'string', enum: ['up', 'down', 'unlinked'] },
                  poe: { type: 'boolean' }
                }
              }
            }
          }
        }
      },
      nodes: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['id', 'diagramMode', 'type', 'label', 'x', 'y', 'width', 'height', 'rotation'],
          properties: {
            id: { type: 'string', minLength: 1 },
            diagramMode: { type: 'string', enum: [...DESIGN_MODE_IDS] },
            floorId: { type: 'string' },
            type: { type: 'string', enum: [...NODE_TYPE_IDS] },
            assetId: { type: 'string' },
            label: { type: 'string' },
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number', exclusiveMinimum: 0 },
            height: { type: 'number', exclusiveMinimum: 0 },
            rotation: { type: 'number' },
            customData: {
              type: 'object',
              properties: {
                elevationZ: { type: 'number' }
              },
              additionalProperties: true
            }
          }
        }
      },
      cables: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'cableCode', 'diagramMode', 'sourceNodeId', 'targetNodeId', 'cableType', 'bandwidth'],
          properties: {
            id: { type: 'string', minLength: 1 },
            cableCode: { type: 'string', minLength: 1 },
            diagramMode: { type: 'string', enum: [...DESIGN_MODE_IDS] },
            sourceNodeId: { type: 'string', minLength: 1 },
            sourcePortId: { type: 'string' },
            targetNodeId: { type: 'string', minLength: 1 },
            targetPortId: { type: 'string' },
            cableType: { type: 'string', enum: [...CABLE_TYPE_IDS] },
            bandwidth: { type: 'string', enum: ['1G', '10G', '25G', '40G', '100G'] },
            lengthMeters: { type: 'number', minimum: 0 },
            status: { type: 'string', enum: ['active', 'inactive', 'fault'] }
          }
        }
      },
      measurements: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'toolType', 'source', 'points', 'unit', 'createdAt'],
          properties: {
            id: { type: 'string', minLength: 1 },
            floorId: { type: 'string' },
            diagramMode: { type: 'string', enum: [...DESIGN_MODE_IDS] },
            toolType: { type: 'string', enum: [...MEASUREMENT_TOOL_TYPE_IDS] },
            source: { type: 'string', enum: ['network_canvas', 'cad_underlay'] },
            points: {
              type: 'array',
              minItems: 2,
              items: {
                type: 'object',
                required: ['x', 'y'],
                properties: {
                  x: { type: 'number' },
                  y: { type: 'number' }
                }
              }
            },
            anchors: {
              type: 'array', minItems: 2, maxItems: 2,
              items: {
                type: 'object', required: ['objectType', 'objectId'],
                properties: {
                  objectType: { type: 'string', enum: ['node', 'room'] },
                  objectId: { type: 'string', minLength: 1 }
                }
              }
            },
            offsetPoint: {
              type: 'object',
              required: ['x', 'y'],
              properties: {
                x: { type: 'number' },
                y: { type: 'number' }
              }
            },
            unit: { type: 'string', enum: ['m', 'cm', 'mm'] },
            labelPrefix: { type: 'string' },
            locked: { type: 'boolean' },
            hidden: { type: 'boolean' },
            createdAt: { type: 'string' }
          }
        }
      },
      settings: {
        type: 'object',
        properties: {
          scale: { type: 'number', exclusiveMinimum: 0 },
          unit: { type: 'string', enum: ['m', 'cm', 'mm'] },
          measureSnapEnabled: { type: 'boolean' },
          showMeasurements: { type: 'boolean' },
          measurementCalibration: {
            type: 'object',
            required: ['schemaVersion', 'status', 'source'],
            properties: {
              schemaVersion: { type: 'integer', const: 1 },
              status: { type: 'string', enum: ['unverified', 'verified', 'needs_review'] },
              source: { type: 'string', enum: ['default', 'manual', 'reference_2pt', 'cad_sync', 'legacy'] },
              calibratedScalePxPerMeter: { type: 'number', exclusiveMinimum: 0 },
              calibratedAt: { type: 'string' },
              referenceMeters: { type: 'number', exclusiveMinimum: 0 },
              rmsRelativeError: { type: 'number', minimum: 0 },
              maxRelativeError: { type: 'number', minimum: 0 },
              warningMessageVi: { type: 'string' }
            }
          }
        }
      }
    }
  };

  const catalogDoc = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    designModes: DESIGN_MODES.map(m => ({
      id: m.id,
      group: m.group,
      label: m.label,
      description: m.description
    })),
    deviceCategories: [...DEVICE_CATEGORY_IDS],
    nodeTypes: [...NODE_TYPE_IDS],
    portTypes: [...PORT_TYPE_IDS],
    cableTypes: [...CABLE_TYPE_IDS],
    roomTypes: [...ROOM_TYPE_IDS],
    standardRackUnits: [...STANDARD_RACK_UNITS],
    quickTemplateDeviceTypes: QUICK_TEMPLATE_DEVICE_TYPES.map(t => ({
      id: t.id,
      label: t.label,
      category: t.category,
      nodeType: t.nodeType,
      vendor: t.vendor,
      model: t.model,
      powerWatts: t.powerWatts,
      elevationZ: t.elevationZ,
      rank: t.rank
    })),
    catalogPresets: DEVICE_CATALOG.map(p => ({
      category: p.category,
      name: p.name,
      vendor: p.vendor,
      model: p.model,
      defaultUHeight: p.defaultUHeight,
      powerWatts: p.powerWatts,
      defaultSize: { width: p.defaultWidth, height: p.defaultHeight }
    }))
  };

  // Build deterministic canonical example package from QuickTemplateBuilder
  const quickExample = buildProjectFromQuickTemplate(
    [
      { id: 'ex_1', name: 'Internet WAN', deviceType: 'internet', parentName: '', connectTo: 'Router Chính', count: 1, zone: 'Tủ mạng' },
      { id: 'ex_2', name: 'Router Chính', deviceType: 'router', parentName: 'Internet WAN', connectTo: 'Switch Tầng 1', count: 1, zone: 'Tủ mạng' },
      { id: 'ex_3', name: 'Switch Tầng 1', deviceType: 'switch', parentName: 'Router Chính', connectTo: '', count: 1, zone: 'Tầng 1' },
      { id: 'ex_4', name: 'WiFi Tầng 1', deviceType: 'wifi_ap', parentName: 'Switch Tầng 1', connectTo: '', count: 2, zone: 'Tầng 1' }
    ],
    { templateName: 'Ví dụ chuẩn Schema Pack' }
  );

  // Canonicalize generated IDs & timestamps deterministically so schema:check stays reproducible
  const p = quickExample.project;
  const bldgIdMap = new Map((p.buildings || []).map((b, i) => [b.id, `bldg_ex_${i + 1}`]));
  const floorIdMap = new Map(p.floors.map((f, i) => [f.id, `fl_ex_${i + 1}`]));
  const roomIdMap = new Map(p.rooms.map((r, i) => [r.id, `rm_ex_${i + 1}`]));
  const assetIdMap = new Map<string, string>();
  const portIdMap = new Map<string, string>();
  Object.keys(p.assets).forEach((aid, i) => {
    assetIdMap.set(aid, `ast_ex_${i + 1}`);
    p.assets[aid].ports.forEach((pt, pi) => {
      portIdMap.set(`${aid}:${pt.id}`, `prt_ex_${i + 1}_${pi + 1}`);
    });
  });
  const nodeIdMap = new Map(p.nodes.map((n, i) => [n.id, `nd_ex_${i + 1}`]));
  const cableIdMap = new Map(p.cables.map((c, i) => [c.id, `cab_ex_${i + 1}`]));
  const nodeAssetMap = new Map(p.nodes.map(n => [n.id, n.assetId || '']));

  const canonicalAssets: typeof p.assets = {};
  for (const [oldAid, asset] of Object.entries(p.assets)) {
    const nextAid = assetIdMap.get(oldAid) || oldAid;
    canonicalAssets[nextAid] = {
      ...asset,
      id: nextAid,
      ...(asset.buildingId ? { buildingId: bldgIdMap.get(asset.buildingId) || asset.buildingId } : {}),
      ...(asset.floorId ? { floorId: floorIdMap.get(asset.floorId) || asset.floorId } : {}),
      ...(asset.roomId ? { roomId: roomIdMap.get(asset.roomId) || asset.roomId } : {}),
      ports: asset.ports.map(pt => ({
        ...pt,
        id: portIdMap.get(`${oldAid}:${pt.id}`) || pt.id,
        ...(pt.connectedCableId ? { connectedCableId: cableIdMap.get(pt.connectedCableId) || pt.connectedCableId } : {}),
        ...(pt.connectedTarget
          ? {
              connectedTarget: {
                deviceId: assetIdMap.get(pt.connectedTarget.deviceId) || pt.connectedTarget.deviceId,
                portId:
                  portIdMap.get(`${pt.connectedTarget.deviceId}:${pt.connectedTarget.portId}`) ||
                  pt.connectedTarget.portId
              }
            }
          : {})
      }))
    };
  }

  const exampleProject = {
    ...p,
    id: 'tpl_schema_pack_example_001',
    activeBuildingId: p.activeBuildingId ? (bldgIdMap.get(p.activeBuildingId) || p.activeBuildingId) : p.activeBuildingId,
    activeFloorId: p.activeFloorId ? (floorIdMap.get(p.activeFloorId) || p.activeFloorId) : p.activeFloorId,
    createdAt: FIXED_EXAMPLE_TIMESTAMP,
    lastModified: FIXED_EXAMPLE_TIMESTAMP,
    lastSavedAt: FIXED_EXAMPLE_TIMESTAMP,
    buildings: (p.buildings || []).map(b => ({
      ...b,
      id: bldgIdMap.get(b.id) || b.id
    })),
    floors: p.floors.map(f => ({
      ...f,
      id: floorIdMap.get(f.id) || f.id,
      buildingId: bldgIdMap.get(f.buildingId) || f.buildingId
    })),
    rooms: p.rooms.map(r => ({
      ...r,
      id: roomIdMap.get(r.id) || r.id,
      floorId: floorIdMap.get(r.floorId) || r.floorId
    })),
    assets: canonicalAssets,
    nodes: p.nodes.map(n => ({
      ...n,
      id: nodeIdMap.get(n.id) || n.id,
      ...(n.floorId ? { floorId: floorIdMap.get(n.floorId) || n.floorId } : {}),
      ...(n.assetId ? { assetId: assetIdMap.get(n.assetId) || n.assetId } : {})
    })),
    cables: p.cables.map(c => {
      const srcAssetId = nodeAssetMap.get(c.sourceNodeId) || '';
      const tgtAssetId = nodeAssetMap.get(c.targetNodeId) || '';
      return {
        ...c,
        id: cableIdMap.get(c.id) || c.id,
        sourceNodeId: nodeIdMap.get(c.sourceNodeId) || c.sourceNodeId,
        targetNodeId: nodeIdMap.get(c.targetNodeId) || c.targetNodeId,
        ...(c.sourcePortId ? { sourcePortId: portIdMap.get(`${srcAssetId}:${c.sourcePortId}`) || c.sourcePortId } : {}),
        ...(c.targetPortId ? { targetPortId: portIdMap.get(`${tgtAssetId}:${c.targetPortId}`) || c.targetPortId } : {})
      };
    }),
    vlans: (p.vlans || []).map((v, i) => ({
      ...v,
      id: `vlan_${v.vlanId}_${i + 1}`
    })),
    subnets: (p.subnets || []).map((s, i) => ({
      ...s,
      id: `sub_${s.vlanId || i + 1}_${i + 1}`
    }))
  };

  const strictCheck = validateProjectStrict(exampleProject);
  if (!strictCheck.ok) {
    throw new Error(`Example project failed strict validation: ${strictCheck.error}`);
  }

  const exampleManifestRaw = {
    id: 'schema-pack-example-001',
    name: 'Ví dụ chuẩn Schema Pack (LAN + Wi-Fi)',
    category: 'Mạng LAN',
    mode: 'topology',
    badge: 'Example',
    version: '1.0.0',
    updatedAt: '2026-01-01',
    author: 'HACHIHI',
    description: 'Tệp template.json và project.json mẫu chuẩn hóa được sinh tự động từ Schema Pack.',
    highlights: ['1 tầng · 2 vùng', '5 thiết bị · 4 tuyến cáp'],
    tags: ['SchemaPack', 'Example', 'LAN'],
    projectFile: 'project.json',
    preview: 'preview.svg'
  };
  const manifestCheck = validateManifestInput(exampleManifestRaw, 'schema-pack-example-001');
  if (!manifestCheck.ok) {
    throw new Error(`Example manifest failed validation: ${manifestCheck.error}`);
  }

  const readme = [
    '# HACHIHI Network Designer — Template Schema Pack',
    '',
    `> Tự động đồng bộ từ mã nguồn (\`schemaVersion = ${CURRENT_SCHEMA_VERSION}\`). Không sửa tay — chạy \`npm run schema:build\` để cập nhật.`,
    '',
    '## 1. Cấu trúc thư mục chuẩn của một Template',
    '',
    '```text',
    'public/templates/<slug>/',
    '  ├── template.json   # Metadata hiển thị trong Thư viện mẫu & Admin',
    '  ├── project.json    # Dữ liệu sơ đồ 2D/3D (schemaVersion=' + CURRENT_SCHEMA_VERSION + ')',
    '  └── preview.svg     # Hoặc preview.webp / preview.png / preview.jpg (tối đa 2.5MB)',
    '```',
    '',
    '## 2. Quy tắc kiểm tra bắt buộc (Admin · Build · CI)',
    '',
    '- **Slug thư mục**: chỉ gồm chữ thường `a-z`, số `0-9`, `-` hoặc `_` (tối đa 64 ký tự, không trùng ID với mẫu khác).',
    '- **Chế độ thiết kế (`mode`)**: ' + DESIGN_MODE_IDS.map(m => `\`${m}\``).join(', ') + '.',
    '- **Tính toàn vẹn liên kết (`validateProjectRelationalIntegrity`)**:',
    '  - Mọi `node.assetId` phải tồn tại trong `assets`.',
    '  - Mọi `node.floorId`, `room.floorId`, `rack.floorId`, `asset.floorId` phải trỏ đúng tới `floors`.',
    '  - Mọi `rack.slots[u]` / `rack.rearSlots[u]` phải trỏ đúng tới `assets`.',
    '  - Mọi `cable.sourceNodeId` và `cable.targetNodeId` phải trỏ đúng tới `nodes`.',
    '  - Nếu `cable.sourcePortId` / `cable.targetPortId` được khai báo trên thiết bị có danh sách cổng, ID cổng phải khớp `asset.ports`.',
    '  - Tọa độ `x, y` hữu hạn (`Number.isFinite`) và `width, height > 0`.',
    '- **Ảnh Preview an toàn**: `preview.svg` không chứa `<script>`, `on*=` handler, URL ngoài; ảnh raster kiểm tra magic bytes (PNG/JPEG/WEBP) <= 2.5MB.',
    '- **Giới hạn ZIP khi nhập vào Admin**: tệp nén <= 12MB, tối đa 40 tệp, tổng giải nén <= 16MB (kiểm tra trước qua Central Directory và cắt luồng giải nén ngay khi vượt ngưỡng).',
    '',
    '## 3. Danh sách tệp trong Schema Pack',
    '',
    '- `template.manifest.schema.json` — JSON Schema Draft 2020-12 cho `template.json`',
    '- `project.schema.json` — JSON Schema Draft 2020-12 cho `project.json`',
    '- `device-and-cable-catalog.json` — Enum chế độ, loại thiết bị, chuẩn cổng, loại cáp & danh mục preset trích từ mã nguồn',
    '- `examples/template.json` & `examples/project.json` — Bộ dữ liệu ví dụ đã qua kiểm tra nghiêm ngặt',
    '',
    '## 4. Lệnh CLI liên quan',
    '',
    '- `npm run schema:build` — Tái tạo Schema Pack từ mã nguồn',
    '- `npm run schema:check` — Xác minh Schema Pack khớp hoàn toàn mã nguồn',
    '- `npm run templates:build` — Kiểm tra toàn bộ template và cập nhật `public/templates/catalog.json`',
    '- `npm run templates:validate` — Kiểm tra CI toàn bộ `public/templates/*` trước khi xuất bản',
    ''
  ].join('\n');

  return {
    files: {
      'README.md': `${readme}`,
      'template.manifest.schema.json': `${JSON.stringify(manifestSchema, null, 2)}\n`,
      'project.schema.json': `${JSON.stringify(projectSchema, null, 2)}\n`,
      'device-and-cable-catalog.json': `${JSON.stringify(catalogDoc, null, 2)}\n`,
      'examples/template.json': `${JSON.stringify(manifestCheck.manifest, null, 2)}\n`,
      'examples/project.json': `${JSON.stringify(exampleProject, null, 2)}\n`
    }
  };
}

export function writeOrCheckSchemaPack(
  outputDir: string,
  options?: { checkOnly?: boolean }
): { ok: boolean; diffs: string[]; writtenFiles: string[] } {
  const pack = buildSchemaPackFiles();
  const diffs: string[] = [];
  const writtenFiles: string[] = [];

  for (const [relPath, expectedContent] of Object.entries(pack.files)) {
    const absPath = path.join(outputDir, relPath);
    if (options?.checkOnly) {
      if (!fs.existsSync(absPath)) {
        diffs.push(`Thiếu tệp Schema Pack: ${relPath}`);
        continue;
      }
      const actual = fs.readFileSync(absPath, 'utf8');
      if (actual !== expectedContent) {
        diffs.push(`Tệp Schema Pack bị lệch so với mã nguồn: ${relPath}`);
      }
    } else {
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, expectedContent, 'utf8');
      writtenFiles.push(relPath);
    }
  }

  return {
    ok: diffs.length === 0,
    diffs,
    writtenFiles
  };
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  const checkOnly = process.argv.includes('--check');
  const outDir = path.resolve(process.cwd(), 'docs', 'template-schema-pack');
  const result = writeOrCheckSchemaPack(outDir, { checkOnly });
  if (checkOnly) {
    if (!result.ok) {
      console.error('[schema:check] FAILED:');
      for (const d of result.diffs) console.error(`  x ${d}`);
      console.error('Chạy `npm run schema:build` để đồng bộ docs/template-schema-pack/.');
      process.exit(1);
    }
    console.log('[schema:check] PASSED: docs/template-schema-pack/ khớp hoàn toàn mã nguồn.');
  } else {
    console.log(
      `[schema:build] Generated ${result.writtenFiles.length} files in docs/template-schema-pack/`
    );
  }
}

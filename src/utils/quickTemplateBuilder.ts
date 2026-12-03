import type ExcelJS from 'exceljs';

async function getExcelJS(): Promise<typeof ExcelJS> {
  const mod = await import('exceljs');
  return (mod.default ?? mod) as typeof ExcelJS;
}
import {
  Building,
  CableEdge,
  CableType,
  DeviceAsset,
  DeviceCategory,
  DevicePort,
  DesignMode,
  DiagramNode,
  Floor,
  NodeType,
  PortType,
  ProjectState,
  Room,
  RoomType,
  SubnetSpec,
  VlanSpec
} from '../types/infrastructure';
import { getCategoryAccentColor } from '../data/deviceCatalog';
import { classifyDeviceLayer } from './layerPolicy';
import { CURRENT_SCHEMA_VERSION, DEFAULT_CANVAS_SETTINGS } from './projectStorage';
import { checkImportPayloadSize, MAX_EXCEL_FILE_BYTES } from './security';

export type QuickDeviceTypeId =
  | 'internet'
  | 'modem'
  | 'router'
  | 'firewall'
  | 'switch'
  | 'wifi_ap'
  | 'server'
  | 'nas'
  | 'pc'
  | 'laptop'
  | 'ip_phone'
  | 'printer'
  | 'camera_ip'
  | 'nvr';

export interface QuickDeviceTypeSpec {
  id: QuickDeviceTypeId;
  label: string;
  category: DeviceCategory;
  nodeType: NodeType;
  vendor: string;
  model: string;
  width: number;
  height: number;
  powerWatts: number;
  weightKg: number;
  elevationZ: number;
  rank: number;
  defaultVlan: string;
  customIcon?: string;
  defaultPorts: Array<{ name: string; type: PortType; speed: string; poe?: boolean }>;
}

export const QUICK_TEMPLATE_DEVICE_TYPES: QuickDeviceTypeSpec[] = [
  {
    id: 'internet',
    label: 'Internet',
    category: 'cloud',
    nodeType: 'cloud',
    vendor: 'ISP / FTTH',
    model: 'Internet WAN',
    width: 152,
    height: 68,
    powerWatts: 0,
    weightKg: 0,
    elevationZ: 1.2,
    rank: 0,
    defaultVlan: '1',
    customIcon: 'Globe',
    defaultPorts: [
      { name: 'ISP_Fiber_1', type: 'FIBER_LC', speed: '10 Gbps' },
      { name: 'ISP_RJ45_2', type: 'RJ45_1G', speed: '1 Gbps' }
    ]
  },
  {
    id: 'modem',
    label: 'Modem',
    category: 'gateway',
    nodeType: 'device',
    vendor: 'Viettel / VNPT / FPT',
    model: 'GPON ONT Gateway',
    width: 136,
    height: 54,
    powerWatts: 18,
    weightKg: 0.6,
    elevationZ: 0.3,
    rank: 1,
    defaultVlan: '1',
    customIcon: 'Router',
    defaultPorts: [
      { name: 'PON_Optical', type: 'FIBER_SC', speed: '2.5 Gbps' },
      ...Array.from({ length: 4 }, (_, i) => ({
        name: `LAN_${i + 1}`,
        type: 'RJ45_1G' as PortType,
        speed: '1 Gbps'
      }))
    ]
  },
  {
    id: 'router',
    label: 'Router',
    category: 'router',
    nodeType: 'device',
    vendor: 'MikroTik / Cisco',
    model: 'CCR2004 / Edge Router',
    width: 146,
    height: 56,
    powerWatts: 48,
    weightKg: 2.2,
    elevationZ: 0.3,
    rank: 2,
    defaultVlan: '1, 10, 20, 30',
    customIcon: 'Router',
    defaultPorts: [
      { name: 'WAN1', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'WAN2', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'SFP+1', type: 'SFP_PLUS_10G', speed: '10 Gbps' },
      { name: 'SFP+2', type: 'SFP_PLUS_10G', speed: '10 Gbps' },
      ...Array.from({ length: 6 }, (_, i) => ({
        name: `LAN_${i + 1}`,
        type: 'RJ45_1G' as PortType,
        speed: '1 Gbps'
      }))
    ]
  },
  {
    id: 'firewall',
    label: 'Firewall',
    category: 'firewall',
    nodeType: 'device',
    vendor: 'Fortinet',
    model: 'FortiGate 100F',
    width: 148,
    height: 56,
    powerWatts: 95,
    weightKg: 4.5,
    elevationZ: 0.3,
    rank: 3,
    defaultVlan: '1, 10, 20, 30',
    customIcon: 'Shield',
    defaultPorts: [
      { name: 'WAN1', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'WAN2', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'DMZ', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'SFP+1', type: 'SFP_PLUS_10G', speed: '10 Gbps' },
      { name: 'SFP+2', type: 'SFP_PLUS_10G', speed: '10 Gbps' },
      ...Array.from({ length: 6 }, (_, i) => ({
        name: `Port_${i + 1}`,
        type: 'RJ45_1G' as PortType,
        speed: '1 Gbps'
      }))
    ]
  },
  {
    id: 'switch',
    label: 'Switch',
    category: 'switch',
    nodeType: 'device',
    vendor: 'Ruijie / Aruba / Cisco',
    model: '24P Gigabit PoE+ L2',
    width: 146,
    height: 56,
    powerWatts: 240,
    weightKg: 3.8,
    elevationZ: 0.3,
    rank: 4,
    defaultVlan: '10',
    customIcon: 'Server',
    defaultPorts: [
      ...Array.from({ length: 4 }, (_, i) => ({
        name: `SFP+${i + 1}`,
        type: 'SFP_PLUS_10G' as PortType,
        speed: '10 Gbps'
      })),
      ...Array.from({ length: 24 }, (_, i) => ({
        name: `Gi0/${i + 1}`,
        type: 'RJ45_1G' as PortType,
        speed: '1 Gbps',
        poe: true
      }))
    ]
  },
  {
    id: 'wifi_ap',
    label: 'WiFi AP',
    category: 'ap',
    nodeType: 'device',
    vendor: 'Ubiquiti / Ruijie',
    model: 'Wi-Fi 6 Ceiling AP',
    width: 112,
    height: 58,
    powerWatts: 18,
    weightKg: 0.7,
    elevationZ: 2.6,
    rank: 6,
    defaultVlan: '30',
    customIcon: 'Wifi',
    defaultPorts: [{ name: 'Eth0_PoE', type: 'RJ45_1G', speed: '1 Gbps', poe: true }]
  },
  {
    id: 'server',
    label: 'Server',
    category: 'server',
    nodeType: 'device',
    vendor: 'Dell',
    model: 'PowerEdge Rack Server',
    width: 146,
    height: 58,
    powerWatts: 550,
    weightKg: 22.0,
    elevationZ: 0.4,
    rank: 5,
    defaultVlan: '99',
    customIcon: 'Cpu',
    defaultPorts: [
      { name: 'NIC1_10G', type: 'SFP_PLUS_10G', speed: '10 Gbps' },
      { name: 'NIC2_10G', type: 'SFP_PLUS_10G', speed: '10 Gbps' },
      { name: 'NIC3_LAN', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'iDRAC', type: 'RJ45_1G', speed: '1 Gbps' }
    ]
  },
  {
    id: 'nas',
    label: 'NAS',
    category: 'storage',
    nodeType: 'device',
    vendor: 'Synology',
    model: 'RackStation NAS 4-Bay',
    width: 138,
    height: 56,
    powerWatts: 120,
    weightKg: 9.5,
    elevationZ: 0.4,
    rank: 5,
    defaultVlan: '99',
    customIcon: 'HardDrive',
    defaultPorts: [
      { name: 'LAN1_10G', type: 'RJ45_10G', speed: '10 Gbps' },
      { name: 'LAN2_1G', type: 'RJ45_1G', speed: '1 Gbps' },
      { name: 'LAN3_1G', type: 'RJ45_1G', speed: '1 Gbps' }
    ]
  },
  {
    id: 'pc',
    label: 'PC',
    category: 'workstation',
    nodeType: 'device',
    vendor: 'Dell / HP',
    model: 'Office Desktop PC',
    width: 118,
    height: 52,
    powerWatts: 180,
    weightKg: 6.5,
    elevationZ: 0,
    rank: 7,
    defaultVlan: '10',
    customIcon: 'Monitor',
    defaultPorts: [{ name: 'Eth0', type: 'RJ45_1G', speed: '1 Gbps' }]
  },
  {
    id: 'laptop',
    label: 'Laptop',
    category: 'workstation',
    nodeType: 'device',
    vendor: 'Dell / Lenovo',
    model: 'Business Laptop',
    width: 118,
    height: 52,
    powerWatts: 65,
    weightKg: 1.6,
    elevationZ: 0,
    rank: 7,
    defaultVlan: '10',
    customIcon: 'Monitor',
    defaultPorts: [{ name: 'LAN_Dock', type: 'RJ45_1G', speed: '1 Gbps' }]
  },
  {
    id: 'ip_phone',
    label: 'IP Phone',
    category: 'workstation',
    nodeType: 'device',
    vendor: 'Yealink / Cisco',
    model: 'VoIP SIP IP Phone',
    width: 118,
    height: 52,
    powerWatts: 8,
    weightKg: 0.8,
    elevationZ: 0.75,
    rank: 7,
    defaultVlan: '40',
    customIcon: 'Smartphone',
    defaultPorts: [
      { name: 'LAN_PoE', type: 'RJ45_1G', speed: '1 Gbps', poe: true },
      { name: 'PC_Pass', type: 'RJ45_1G', speed: '1 Gbps' }
    ]
  },
  {
    id: 'printer',
    label: 'Máy in',
    category: 'printer',
    nodeType: 'device',
    vendor: 'HP / Canon',
    model: 'Network Laser Printer',
    width: 122,
    height: 54,
    powerWatts: 320,
    weightKg: 12.0,
    elevationZ: 0,
    rank: 7,
    defaultVlan: '10',
    customIcon: 'Printer',
    defaultPorts: [{ name: 'Eth_LAN', type: 'RJ45_1G', speed: '1 Gbps' }]
  },
  {
    id: 'camera_ip',
    label: 'Camera IP',
    category: 'camera',
    nodeType: 'device',
    vendor: 'Hikvision / Dahua',
    model: '4MP AI Dome PoE Camera',
    width: 112,
    height: 56,
    powerWatts: 10,
    weightKg: 0.6,
    elevationZ: 2.8,
    rank: 7,
    defaultVlan: '20',
    customIcon: 'Video',
    defaultPorts: [{ name: 'PoE_LAN', type: 'RJ45_1G', speed: '100 Mbps', poe: true }]
  },
  {
    id: 'nvr',
    label: 'NVR',
    category: 'nvr',
    nodeType: 'device',
    vendor: 'Hikvision / Dahua',
    model: '16-Ch 4K PoE NVR',
    width: 142,
    height: 56,
    powerWatts: 160,
    weightKg: 4.2,
    elevationZ: 0.3,
    rank: 5,
    defaultVlan: '20',
    customIcon: 'Video',
    defaultPorts: [
      { name: 'LAN1_Uplink', type: 'RJ45_1G', speed: '1 Gbps' },
      ...Array.from({ length: 16 }, (_, i) => ({
        name: `Cam_PoE_${i + 1}`,
        type: 'RJ45_1G' as PortType,
        speed: '100 Mbps',
        poe: true
      }))
    ]
  }
];

const DEVICE_SPEC_BY_ID = new Map<QuickDeviceTypeId, QuickDeviceTypeSpec>(
  QUICK_TEMPLATE_DEVICE_TYPES.map(spec => [spec.id, spec])
);

export interface QuickTemplateFormRow {
  id: string;
  name: string;
  deviceType: QuickDeviceTypeId;
  parentName: string;
  connectTo: string;
  count: number;
  zone: string;
}

export type QuickLayoutStyle = 'zone_cluster' | 'top_down';

export interface QuickTemplateBuildOptions {
  templateName: string;
  layoutStyle?: QuickLayoutStyle;
  activeMode?: Extract<DesignMode, 'topology' | 'floorplan'>;
  isDarkMode?: boolean;
  author?: string;
}

export interface QuickTemplateBuildResult {
  project: ProjectState;
  warnings: string[];
  stats: {
    inputRows: number;
    nodeCount: number;
    cableCount: number;
    zoneCount: number;
    floorCount: number;
  };
}

export interface QuickTemplateParsedSpreadsheet {
  suggestedName: string;
  rows: QuickTemplateFormRow[];
  warnings: string[];
}

export function cleanWhitespace(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

export function stripVietnameseAccents(input: string): string {
  return cleanWhitespace(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function normalizeQuickDeviceType(rawInput: string | undefined | null): QuickDeviceTypeId {
  const s = stripVietnameseAccents(rawInput || '');
  if (!s) return 'switch';

  // Exact ID / code match first
  if (DEVICE_SPEC_BY_ID.has(s as QuickDeviceTypeId)) {
    return s as QuickDeviceTypeId;
  }

  if (
    s === 'internet' ||
    s.includes('internet') ||
    s.includes('cloud') ||
    s.includes('wan') ||
    /\bisp\b/.test(s) ||
    s.includes('duong truyen')
  ) {
    return 'internet';
  }
  if (s.includes('modem') || s.includes('ont') || s.includes('gpon') || s.includes('converter')) {
    return 'modem';
  }
  if (s.includes('firewall') || s.includes('tuong lua') || /\bfw\b/.test(s) || s.includes('fortigate')) {
    return 'firewall';
  }
  if (s.includes('router') || s.includes('dinh tuyen') || /\brt\b/.test(s) || s.includes('mikrotik')) {
    return 'router';
  }
  if (
    s.includes('switch') ||
    s.includes('core_switch') ||
    s.includes('core switch') ||
    s.includes('chia mang') ||
    s.includes('chuyen mach') ||
    /\bsw\b/.test(s)
  ) {
    return 'switch';
  }
  if (
    s === 'ap' ||
    /\bap\b/.test(s) ||
    s.includes('wifi') ||
    s.includes('wi-fi') ||
    s.includes('access point') ||
    s.includes('phat song') ||
    s.includes('tram phat')
  ) {
    return 'wifi_ap';
  }
  if (s.includes('nvr') || s.includes('dau ghi')) {
    return 'nvr';
  }
  if (s.includes('camera') || s.includes('cctv') || /\bcam\b/.test(s)) {
    return 'camera_ip';
  }
  if (s.includes('nas') || s.includes('storage') || /\bsan\b/.test(s) || s.includes('luu tru')) {
    return 'nas';
  }
  if (s.includes('server') || s.includes('may chu')) {
    return 'server';
  }
  if (s.includes('ip phone') || s.includes('ip_phone') || s.includes('dien thoai') || s.includes('voip') || s.includes('phone')) {
    return 'ip_phone';
  }
  if (s.includes('may in') || s.includes('printer')) {
    return 'printer';
  }
  if (s.includes('laptop') || s.includes('notebook') || s.includes('xach tay')) {
    return 'laptop';
  }
  if (
    s === 'pc' ||
    /\bpc\b/.test(s) ||
    s.includes('workstation') ||
    s.includes('desktop') ||
    s.includes('may tinh') ||
    s.includes('may tram')
  ) {
    return 'pc';
  }

  return 'switch';
}

export function getQuickDeviceSpec(typeOrRaw: string): QuickDeviceTypeSpec {
  const id = normalizeQuickDeviceType(typeOrRaw);
  return DEVICE_SPEC_BY_ID.get(id) || DEVICE_SPEC_BY_ID.get('switch')!;
}

export function createSampleQuickTemplateRows(): QuickTemplateFormRow[] {
  return [
    {
      id: 'qrow_1',
      name: 'Internet Viettel',
      deviceType: 'internet',
      parentName: '',
      connectTo: '',
      count: 1,
      zone: 'Tủ mạng'
    },
    {
      id: 'qrow_2',
      name: 'Router Chính',
      deviceType: 'router',
      parentName: 'Internet Viettel',
      connectTo: '',
      count: 1,
      zone: 'Tủ mạng'
    },
    {
      id: 'qrow_3',
      name: 'Firewall Core',
      deviceType: 'firewall',
      parentName: 'Router Chính',
      connectTo: 'NAS Lưu trữ',
      count: 1,
      zone: 'Tủ mạng'
    },
    {
      id: 'qrow_4',
      name: 'NAS Lưu trữ',
      deviceType: 'nas',
      parentName: '',
      connectTo: '',
      count: 1,
      zone: 'Tủ mạng'
    },
    {
      id: 'qrow_5',
      name: 'Switch Tầng 1',
      deviceType: 'switch',
      parentName: 'Firewall Core',
      connectTo: 'Máy in Văn phòng',
      count: 1,
      zone: 'Tầng 1'
    },
    {
      id: 'qrow_6',
      name: 'WiFi AP Tầng 1',
      deviceType: 'wifi_ap',
      parentName: 'Switch Tầng 1',
      connectTo: '',
      count: 2,
      zone: 'Tầng 1'
    },
    {
      id: 'qrow_7',
      name: 'PC Kế toán',
      deviceType: 'pc',
      parentName: 'Switch Tầng 1',
      connectTo: '',
      count: 4,
      zone: 'Tầng 1'
    },
    {
      id: 'qrow_8',
      name: 'Máy in Văn phòng',
      deviceType: 'printer',
      parentName: '',
      connectTo: '',
      count: 1,
      zone: 'Tầng 1'
    },
    {
      id: 'qrow_9',
      name: 'Switch Kho',
      deviceType: 'switch',
      parentName: 'Firewall Core',
      connectTo: '',
      count: 1,
      zone: 'Kho'
    },
    {
      id: 'qrow_10',
      name: 'Đầu ghi NVR Kho',
      deviceType: 'nvr',
      parentName: 'Switch Kho',
      connectTo: '',
      count: 1,
      zone: 'Kho'
    },
    {
      id: 'qrow_11',
      name: 'Camera hành lang',
      deviceType: 'camera_ip',
      parentName: 'Đầu ghi NVR Kho',
      connectTo: '',
      count: 4,
      zone: 'Kho'
    }
  ];
}

function inferRoomTypeFromZone(zoneName: string): RoomType {
  const s = stripVietnameseAccents(zoneName);
  if (
    s.includes('tu mang') ||
    s.includes('server') ||
    s.includes('mdf') ||
    s.includes('idf') ||
    s.includes('data') ||
    s.includes('rack')
  ) {
    return 'server_room';
  }
  if (s.includes('kho') || s.includes('xuong') || s.includes('warehouse')) return 'warehouse';
  if (s.includes('hop') || s.includes('meeting')) return 'meeting';
  if (s.includes('le tan') || s.includes('sanh') || s.includes('reception')) return 'reception';
  if (s.includes('hanh lang') || s.includes('corridor')) return 'corridor';
  return 'office';
}

function getRoomPalette(roomType: RoomType, isDark: boolean): string {
  if (isDark) {
    switch (roomType) {
      case 'server_room':
        return '#172554';
      case 'warehouse':
        return '#27272a';
      case 'meeting':
        return '#1e293b';
      default:
        return '#0f172a';
    }
  }
  switch (roomType) {
    case 'server_room':
      return '#eff6ff';
    case 'warehouse':
      return '#fefce8';
    case 'meeting':
      return '#f0fdf4';
    case 'reception':
      return '#f5f3ff';
    default:
      return '#f8fafc';
  }
}

function inferCableSpecBetween(
  srcSpec: QuickDeviceTypeSpec,
  tgtSpec: QuickDeviceTypeSpec,
  crossZone: boolean
): { cableType: CableType; bandwidth: CableEdge['bandwidth']; color: string } {
  if (srcSpec.id === 'internet' || tgtSpec.id === 'internet' || srcSpec.id === 'modem' || tgtSpec.id === 'modem') {
    return { cableType: 'FIBER_SM_OS2', bandwidth: '10G', color: '#f59e0b' };
  }
  const backboneIds = new Set<QuickDeviceTypeId>(['router', 'firewall', 'switch', 'server', 'nas', 'nvr']);
  if (backboneIds.has(srcSpec.id) && backboneIds.has(tgtSpec.id)) {
    if (crossZone || srcSpec.id === 'server' || tgtSpec.id === 'server' || srcSpec.id === 'nas' || tgtSpec.id === 'nas') {
      return { cableType: 'FIBER_SM_OS2', bandwidth: '10G', color: '#f59e0b' };
    }
    return { cableType: 'CAT6A_STP', bandwidth: '10G', color: '#2563eb' };
  }
  return { cableType: 'CAT6_UTP', bandwidth: '1G', color: '#0ea5e9' };
}

function formatInstanceName(baseName: string, index: number, total: number): string {
  if (total <= 1) return baseName;
  const width = Math.max(2, String(total).length);
  return `${baseName} ${String(index + 1).padStart(width, '0')}`;
}

function normalizeRowCount(rawCount: unknown): number {
  const num = typeof rawCount === 'number' ? rawCount : parseInt(String(rawCount ?? ''), 10);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(64, Math.round(num));
}

function allocateFreePortForCable(
  asset: DeviceAsset,
  preferredFiber: boolean
): DevicePort | undefined {
  const freePorts = asset.ports.filter(p => p.status === 'unlinked');
  if (preferredFiber) {
    const fiberPort = freePorts.find(
      p => p.type === 'SFP_PLUS_10G' || p.type === 'QSFP28_100G' || p.type === 'QSFP_40G' || p.type === 'FIBER_LC' || p.type === 'FIBER_SC'
    );
    if (fiberPort) return fiberPort;
  }
  const copperPort = freePorts.find(p => p.type === 'RJ45_1G' || p.type === 'RJ45_10G');
  if (copperPort) return copperPort;
  if (freePorts.length > 0) return freePorts[0];

  // Expand ports dynamically when fan-out exceeds preset count (e.g. > 24 cameras on a switch)
  const nextIndex = asset.ports.length + 1;
  const generated: DevicePort = {
    id: `port_${nextIndex}`,
    name: preferredFiber ? `SFP+_${nextIndex}` : `Port_${nextIndex}`,
    type: preferredFiber ? 'SFP_PLUS_10G' : 'RJ45_1G',
    speed: preferredFiber ? '10 Gbps' : '1 Gbps',
    status: 'unlinked'
  };
  asset.ports.push(generated);
  return generated;
}

interface MaterializedUnit {
  unitKey: string;
  rowKey: string;
  name: string;
  spec: QuickDeviceTypeSpec;
  zone: string;
  parentUnitKeys: string[];
  depth: number;
  orderIndex: number;
}

interface RawLinkIntent {
  sourceUnitKey: string;
  targetUnitKey: string;
  note?: string;
}

/**
 * Generates a full NetDesign ProjectState from Quick Template form rows:
 * - Normalizes device types, trims strings, handles missing optional fields safely
 * - Replicates rows with count > 1 into Name 01..0N and wires parent/child edges automatically
 * - Computes non-overlapping hierarchical or zone-clustered layout with enclosing Room bounds
 * - Produces 2D + 3D compatible ProjectState (floors, rooms, assets, ports, nodes with layerId & elevationZ, cables)
 */
export function buildProjectFromQuickTemplate(
  rawRows: QuickTemplateFormRow[],
  options: QuickTemplateBuildOptions
): QuickTemplateBuildResult {
  const warnings: string[] = [];
  const templateName = cleanWhitespace(options.templateName) || 'Mẫu Sơ đồ Mạng Nhanh';
  const layoutStyle: QuickLayoutStyle = options.layoutStyle || 'zone_cluster';
  const activeMode: DesignMode = options.activeMode === 'floorplan' ? 'floorplan' : 'topology';
  const isDarkMode = Boolean(options.isDarkMode);

  // 1. Clean & deduplicate declared rows
  const declaredRows: Array<{
    rowKey: string;
    name: string;
    spec: QuickDeviceTypeSpec;
    parentName: string;
    connectToTargets: string[];
    count: number;
    zone: string;
  }> = [];
  const usedRowNames = new Map<string, number>();

  rawRows.forEach((r, idx) => {
    const baseClean = cleanWhitespace(r.name);
    if (!baseClean) return;

    const dupKey = baseClean.toLowerCase();
    const seen = usedRowNames.get(dupKey) || 0;
    usedRowNames.set(dupKey, seen + 1);
    const uniqueRowName = seen === 0 ? baseClean : `${baseClean} (${seen + 1})`;
    if (seen > 0) {
      warnings.push(`Dòng ${idx + 1}: Tên "${baseClean}" bị trùng, tự động đổi thành "${uniqueRowName}".`);
    }

    const spec = getQuickDeviceSpec(r.deviceType);
    const parentName = cleanWhitespace(r.parentName);
    const connectToRaw = cleanWhitespace(r.connectTo);
    const connectToTargets = connectToRaw
      ? connectToRaw
          .split(/[,;]+/)
          .map(s => cleanWhitespace(s))
          .filter(Boolean)
      : [];
    const count = normalizeRowCount(r.count);
    const zone = cleanWhitespace(r.zone) || 'Khu vực chung';

    declaredRows.push({
      rowKey: `row_${idx}`,
      name: uniqueRowName,
      spec,
      parentName,
      connectToTargets,
      count,
      zone
    });
  });

  if (declaredRows.length === 0) {
    throw new Error('Vui lòng nhập ít nhất 1 dòng thiết bị có tên hợp lệ.');
  }

  // Materialize any target names referenced in "Thiết bị con / Nối tới" that weren't declared as rows
  const rowByLowerName = new Map(declaredRows.map(r => [r.name.toLowerCase(), r]));
  const autoAddedRows: typeof declaredRows = [];

  declaredRows.forEach(row => {
    row.connectToTargets.forEach(targetName => {
      if (targetName.toLowerCase() === row.name.toLowerCase()) return;
      if (!rowByLowerName.has(targetName.toLowerCase())) {
        const inferredSpec = getQuickDeviceSpec(targetName);
        const synthesized = {
          rowKey: `row_auto_${autoAddedRows.length}`,
          name: targetName,
          spec: inferredSpec,
          parentName: '',
          connectToTargets: [] as string[],
          count: 1,
          zone: row.zone
        };
        autoAddedRows.push(synthesized);
        rowByLowerName.set(targetName.toLowerCase(), synthesized);
      }
    });
  });

  const allLogicalRows = [...declaredRows, ...autoAddedRows];

  // 2. Replicate each logical row according to `count`
  const units: MaterializedUnit[] = [];
  const unitsByRowKey = new Map<string, MaterializedUnit[]>();
  const globalUnitNameCounts = new Map<string, number>();

  let totalLimitReached = false;
  for (const row of allLogicalRows) {
    const rowUnits: MaterializedUnit[] = [];
    for (let i = 0; i < row.count; i++) {
      if (units.length >= 260) {
        if (!totalLimitReached) {
          warnings.push('Tổng số thiết bị vượt 260 — các thiết bị dư được cắt để đảm bảo hiệu năng canvas.');
          totalLimitReached = true;
        }
        break;
      }
      const rawInstanceName = formatInstanceName(row.name, i, row.count);
      const nameCount = globalUnitNameCounts.get(rawInstanceName.toLowerCase()) || 0;
      globalUnitNameCounts.set(rawInstanceName.toLowerCase(), nameCount + 1);
      const finalName = nameCount === 0 ? rawInstanceName : `${rawInstanceName} #${nameCount + 1}`;

      const unit: MaterializedUnit = {
        unitKey: `u_${units.length + 1}`,
        rowKey: row.rowKey,
        name: finalName,
        spec: row.spec,
        zone: row.zone,
        parentUnitKeys: [],
        depth: 0,
        orderIndex: units.length
      };
      units.push(unit);
      rowUnits.push(unit);
    }
    unitsByRowKey.set(row.rowKey, rowUnits);
  }

  const unitByKey = new Map(units.map(u => [u.unitKey, u]));
  const linkIntents: RawLinkIntent[] = [];
  const seenEdgePairs = new Set<string>();

  const pushLinkIntent = (srcKey: string, tgtKey: string, note?: string): boolean => {
    if (srcKey === tgtKey) return false;
    const pairKey = srcKey < tgtKey ? `${srcKey}::${tgtKey}` : `${tgtKey}::${srcKey}`;
    if (seenEdgePairs.has(pairKey)) return false;
    seenEdgePairs.add(pairKey);
    linkIntents.push({ sourceUnitKey: srcKey, targetUnitKey: tgtKey, note });
    return true;
  };

  // 3a. Connect parentName -> row instances
  allLogicalRows.forEach(row => {
    if (!row.parentName) return;
    const parentRow = rowByLowerName.get(row.parentName.toLowerCase());
    if (!parentRow) {
      warnings.push(`"${row.name}" tham chiếu thiết bị cha "${row.parentName}" không tồn tại trong bảng.`);
      return;
    }
    if (parentRow.rowKey === row.rowKey) {
      warnings.push(`"${row.name}" tự tham chiếu chính mình làm thiết bị cha — đã bỏ qua.`);
      return;
    }
    const parentUnits = unitsByRowKey.get(parentRow.rowKey) || [];
    const childUnits = unitsByRowKey.get(row.rowKey) || [];
    if (parentUnits.length === 0 || childUnits.length === 0) return;

    let hadReverseCycle = false;
    childUnits.forEach((childUnit, idx) => {
      const parentUnit = parentUnits[idx % parentUnits.length];
      if (pushLinkIntent(parentUnit.unitKey, childUnit.unitKey)) {
        childUnit.parentUnitKeys.push(parentUnit.unitKey);
      } else if (parentUnit.parentUnitKeys.includes(childUnit.unitKey)) {
        hadReverseCycle = true;
      }
    });
    if (hadReverseCycle) {
      warnings.push(
        `Phát hiện vòng lặp cha–con giữa "${row.name}" và "${parentRow.name}" — tự động giữ 1 tuyến nối chính.`
      );
    }
  });

  // 3b. Connect row instances -> connectTo targets
  allLogicalRows.forEach(row => {
    if (row.connectToTargets.length === 0) return;
    const srcUnits = unitsByRowKey.get(row.rowKey) || [];
    if (srcUnits.length === 0) return;

    row.connectToTargets.forEach(targetName => {
      const targetRow = rowByLowerName.get(targetName.toLowerCase());
      if (!targetRow || targetRow.rowKey === row.rowKey) return;
      const tgtUnits = unitsByRowKey.get(targetRow.rowKey) || [];
      if (tgtUnits.length === 0) return;

      if (srcUnits.length === 1 && tgtUnits.length >= 1) {
        tgtUnits.forEach(tu => {
          if (pushLinkIntent(srcUnits[0].unitKey, tu.unitKey)) {
            if (!tu.parentUnitKeys.includes(srcUnits[0].unitKey)) {
              tu.parentUnitKeys.push(srcUnits[0].unitKey);
            }
          }
        });
      } else if (tgtUnits.length === 1) {
        srcUnits.forEach(su => {
          pushLinkIntent(su.unitKey, tgtUnits[0].unitKey);
        });
      } else {
        const count = Math.max(srcUnits.length, tgtUnits.length);
        for (let i = 0; i < count; i++) {
          const su = srcUnits[i % srcUnits.length];
          const tu = tgtUnits[i % tgtUnits.length];
          pushLinkIntent(su.unitKey, tu.unitKey);
        }
      }
    });
  });

  // 4. Cycle-guarded hierarchical depth calculation
  const childrenByParent = new Map<string, string[]>();
  units.forEach(u => childrenByParent.set(u.unitKey, []));
  linkIntents.forEach(li => {
    childrenByParent.get(li.sourceUnitKey)?.push(li.targetUnitKey);
  });

  const roots = units.filter(u => u.parentUnitKeys.length === 0);
  if (roots.length === 0 && units.length > 0) {
    roots.push(units[0]);
    warnings.push(`Phát hiện vòng lặp cha–con; chọn "${units[0].name}" làm nút gốc bố cục.`);
  }

  const depthMap = new Map<string, number>();
  const runBfsFrom = (startUnit: MaterializedUnit) => {
    const queue: Array<{ key: string; depth: number }> = [{ key: startUnit.unitKey, depth: 0 }];
    depthMap.set(startUnit.unitKey, 0);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const childKey of childrenByParent.get(cur.key) || []) {
        const nextDepth = cur.depth + 1;
        if (depthMap.get(childKey) === undefined && nextDepth <= 24) {
          depthMap.set(childKey, nextDepth);
          queue.push({ key: childKey, depth: nextDepth });
        }
      }
    }
  };

  roots.forEach(r => {
    if (depthMap.get(r.unitKey) === undefined) {
      runBfsFrom(r);
    }
  });

  // Handle any unvisited cyclic components that lacked a zero-indegree root
  for (const unit of units) {
    if (depthMap.get(unit.unitKey) === undefined) {
      warnings.push(`Phát hiện vòng lặp cha–con ở cụm "${unit.name}" — tự động ngắt vòng để xếp bố cục.`);
      runBfsFrom(unit);
    }
  }

  units.forEach(u => {
    u.depth = depthMap.get(u.unitKey) ?? Math.min(4, u.spec.rank);
  });

  // 5. Auto-Layout (Non-overlapping nodes + enclosing Zone Rooms)
  const positions = new Map<string, { x: number; y: number; width: number; height: number }>();
  const roomSpecs: Array<{
    zoneName: string;
    x: number;
    y: number;
    width: number;
    height: number;
    type: RoomType;
  }> = [];

  // Preserve zone discovery order
  const zoneOrder: string[] = [];
  const unitsByZone = new Map<string, MaterializedUnit[]>();
  units.forEach(u => {
    if (!unitsByZone.has(u.zone)) {
      zoneOrder.push(u.zone);
      unitsByZone.set(u.zone, []);
    }
    unitsByZone.get(u.zone)!.push(u);
  });

  if (layoutStyle === 'zone_cluster') {
    interface ZoneBoxLayout {
      zoneName: string;
      avgDepth: number;
      minDepth: number;
      localPos: Map<string, { lx: number; ly: number; w: number; h: number }>;
      width: number;
      height: number;
      firstOrder: number;
    }

    const PAD_X = 36;
    const PAD_TOP = 50;
    const PAD_BOTTOM = 30;
    const GAP_X = 34;
    const GAP_Y = 40;
    const MAX_PER_ROW = 5;

    const zoneBoxes: ZoneBoxLayout[] = zoneOrder.map(zoneName => {
      const zUnits = [...(unitsByZone.get(zoneName) || [])].sort(
        (a, b) => a.depth - b.depth || a.spec.rank - b.spec.rank || a.orderIndex - b.orderIndex
      );

      // Group inside zone by depth level, wrapping rows if > MAX_PER_ROW
      const depthLevels = Array.from(new Set(zUnits.map(u => u.depth))).sort((a, b) => a - b);
      const rowsInZone: MaterializedUnit[][] = [];
      depthLevels.forEach(d => {
        const atDepth = zUnits.filter(u => u.depth === d);
        for (let i = 0; i < atDepth.length; i += MAX_PER_ROW) {
          rowsInZone.push(atDepth.slice(i, i + MAX_PER_ROW));
        }
      });

      const rowWidths = rowsInZone.map(
        row => row.reduce((sum, u) => sum + u.spec.width, 0) + Math.max(0, row.length - 1) * GAP_X
      );
      const maxRowWidth = Math.max(240, ...rowWidths);
      const localPos = new Map<string, { lx: number; ly: number; w: number; h: number }>();

      let curY = PAD_TOP;
      rowsInZone.forEach(row => {
        const rowW =
          row.reduce((sum, u) => sum + u.spec.width, 0) + Math.max(0, row.length - 1) * GAP_X;
        const maxRowH = Math.max(...row.map(u => u.spec.height));
        let curX = PAD_X + Math.round((maxRowWidth - rowW) / 2);
        row.forEach(u => {
          localPos.set(u.unitKey, {
            lx: curX,
            ly: curY + Math.round((maxRowH - u.spec.height) / 2),
            w: u.spec.width,
            h: u.spec.height
          });
          curX += u.spec.width + GAP_X;
        });
        curY += maxRowH + GAP_Y;
      });

      const totalHeight = Math.max(130, curY - GAP_Y + PAD_BOTTOM);
      const totalWidth = Math.max(280, maxRowWidth + PAD_X * 2);
      const avgDepth = zUnits.reduce((s, u) => s + u.depth, 0) / Math.max(1, zUnits.length);
      const minDepth = Math.min(...zUnits.map(u => u.depth));

      return {
        zoneName,
        avgDepth,
        minDepth,
        localPos,
        width: totalWidth,
        height: totalHeight,
        firstOrder: zUnits[0]?.orderIndex ?? 0
      };
    });

    // Arrange zones cleanly: primary backbone/minDepth-0 zones at top tier, remaining zones in clean wrapped rows below
    const sortedZones = [...zoneBoxes].sort(
      (a, b) => a.minDepth - b.minDepth || a.avgDepth - b.avgDepth || a.firstOrder - b.firstOrder
    );

    const ZONE_GAP_X = 52;
    const ZONE_GAP_Y = 56;
    const START_X = 80;
    const START_Y = 70;
    const TARGET_ROW_WIDTH = 1280;

    const zoneRows: ZoneBoxLayout[][] = [];
    if (sortedZones.length > 1 && sortedZones[0].minDepth === 0 && sortedZones[1].minDepth > 0) {
      zoneRows.push([sortedZones[0]]);
      let currentRow: ZoneBoxLayout[] = [];
      let currentW = 0;
      for (let i = 1; i < sortedZones.length; i++) {
        const zb = sortedZones[i];
        if (currentRow.length > 0 && currentW + ZONE_GAP_X + zb.width > TARGET_ROW_WIDTH) {
          zoneRows.push(currentRow);
          currentRow = [zb];
          currentW = zb.width;
        } else {
          currentW += (currentRow.length > 0 ? ZONE_GAP_X : 0) + zb.width;
          currentRow.push(zb);
        }
      }
      if (currentRow.length > 0) zoneRows.push(currentRow);
    } else {
      let currentRow: ZoneBoxLayout[] = [];
      let currentW = 0;
      for (const zb of sortedZones) {
        if (currentRow.length > 0 && currentW + ZONE_GAP_X + zb.width > TARGET_ROW_WIDTH) {
          zoneRows.push(currentRow);
          currentRow = [zb];
          currentW = zb.width;
        } else {
          currentW += (currentRow.length > 0 ? ZONE_GAP_X : 0) + zb.width;
          currentRow.push(zb);
        }
      }
      if (currentRow.length > 0) zoneRows.push(currentRow);
    }

    const maxTotalRowW = Math.max(
      ...zoneRows.map(
        row => row.reduce((s, z) => s + z.width, 0) + Math.max(0, row.length - 1) * ZONE_GAP_X
      )
    );

    let cursorY = START_Y;
    zoneRows.forEach(zRow => {
      const rowW =
        zRow.reduce((s, z) => s + z.width, 0) + Math.max(0, zRow.length - 1) * ZONE_GAP_X;
      const rowH = Math.max(...zRow.map(z => z.height));
      let cursorX = START_X + Math.round((maxTotalRowW - rowW) / 2);

      zRow.forEach(zb => {
        zb.localPos.forEach((lp, unitKey) => {
          positions.set(unitKey, {
            x: cursorX + lp.lx,
            y: cursorY + lp.ly,
            width: lp.w,
            height: lp.h
          });
        });

        roomSpecs.push({
          zoneName: zb.zoneName,
          x: cursorX,
          y: cursorY,
          width: zb.width,
          height: zb.height,
          type: inferRoomTypeFromZone(zb.zoneName)
        });

        cursorX += zb.width + ZONE_GAP_X;
      });

      cursorY += rowH + ZONE_GAP_Y;
    });
  } else {
    // 'top_down': balanced spanning tree top-to-bottom + enclosing zone boxes if contiguous or banded
    const primaryChildren = new Map<string, string[]>();
    units.forEach(u => primaryChildren.set(u.unitKey, []));
    const assignedToTree = new Set<string>(roots.map(r => r.unitKey));

    units.forEach(u => {
      if (assignedToTree.has(u.unitKey)) return;
      for (const pk of u.parentUnitKeys) {
        if (unitByKey.has(pk)) {
          primaryChildren.get(pk)!.push(u.unitKey);
          assignedToTree.add(u.unitKey);
          break;
        }
      }
    });

    let leafCursor = 0;
    const slotMap = new Map<string, number>();
    const visitedLayout = new Set<string>();
    const placeSubtree = (key: string): number => {
      if (visitedLayout.has(key)) return slotMap.get(key) ?? leafCursor;
      visitedLayout.add(key);
      const kids = (primaryChildren.get(key) || []).filter(k => !visitedLayout.has(k));
      if (kids.length === 0) {
        const s = leafCursor;
        leafCursor += 1;
        slotMap.set(key, s);
        return s;
      }
      const kidSlots = kids.map(k => placeSubtree(k));
      const avg = (kidSlots[0] + kidSlots[kidSlots.length - 1]) / 2;
      slotMap.set(key, avg);
      return avg;
    };

    roots.forEach(r => placeSubtree(r.unitKey));
    units.forEach(u => {
      if (!visitedLayout.has(u.unitKey)) placeSubtree(u.unitKey);
    });

    const SLOT_GAP_X = 188;
    const LEVEL_GAP_Y = 132;

    // Resolve any rounded-slot X collisions within the same depth row
    const depthSlots = new Map<number, Array<{ unit: MaterializedUnit; x: number }>>();
    units.forEach(u => {
      const slot = slotMap.get(u.unitKey) ?? 0;
      const rawX = Math.round(90 + slot * SLOT_GAP_X + (152 - u.spec.width) / 2);
      const list = depthSlots.get(u.depth) || [];
      list.push({ unit: u, x: rawX });
      depthSlots.set(u.depth, list);
    });

    depthSlots.forEach((rowItems, depth) => {
      rowItems.sort((a, b) => a.x - b.x || a.unit.orderIndex - b.unit.orderIndex);
      let minAllowedX = 80;
      rowItems.forEach(item => {
        const finalX = Math.max(item.x, minAllowedX);
        const finalY = 90 + depth * LEVEL_GAP_Y;
        positions.set(item.unit.unitKey, {
          x: finalX,
          y: finalY,
          width: item.unit.spec.width,
          height: item.unit.spec.height
        });
        minAllowedX = finalX + item.unit.spec.width + 28;
      });
    });

    // Compute tight bounding Room rectangle per zone
    zoneOrder.forEach(zoneName => {
      const zUnits = unitsByZone.get(zoneName) || [];
      if (zUnits.length === 0) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      zUnits.forEach(u => {
        const pos = positions.get(u.unitKey);
        if (!pos) return;
        minX = Math.min(minX, pos.x);
        minY = Math.min(minY, pos.y);
        maxX = Math.max(maxX, pos.x + pos.width);
        maxY = Math.max(maxY, pos.y + pos.height);
      });
      if (Number.isFinite(minX)) {
        roomSpecs.push({
          zoneName,
          x: Math.round(minX - 28),
          y: Math.round(minY - 40),
          width: Math.round(maxX - minX + 56),
          height: Math.round(maxY - minY + 64),
          type: inferRoomTypeFromZone(zoneName)
        });
      }
    });
  }

  // 6. Build NetDesign Building, Floors, Rooms, Assets, Nodes & Cables
  const stamp = Date.now();
  const buildingId = `bldg_qt_${stamp}`;

  const floorNames = zoneOrder.filter(z => /^(tầng|tang|floor|lầu|lau|hầm|ham|\bb\d+\b)/i.test(stripVietnameseAccents(z)));
  const effectiveFloorNames = floorNames.length > 0 ? floorNames : ['Tầng 1'];

  const floors: Floor[] = effectiveFloorNames.map((flName, idx) => {
    const levelMatch = flName.match(/(\d+)/);
    const level = levelMatch ? parseInt(levelMatch[1], 10) : idx + 1;
    return {
      id: `fl_qt_${stamp}_${idx + 1}`,
      buildingId,
      level,
      name: flName,
      description: `Khởi tạo từ Tạo mẫu nhanh (${templateName})`,
      widthMeters: 48,
      depthMeters: 30
    };
  });

  const activeFloorId = floors[0].id;
  const floorIdByZone = new Map<string, string>();
  zoneOrder.forEach(z => {
    const matched = floors.find(f => f.name.toLowerCase() === z.toLowerCase());
    floorIdByZone.set(z, matched ? matched.id : activeFloorId);
  });

  const rooms: Room[] = roomSpecs.map((rs, idx) => ({
    id: `room_qt_${stamp}_${idx + 1}`,
    floorId: activeMode === 'floorplan' ? floorIdByZone.get(rs.zoneName) || activeFloorId : activeFloorId,
    name: rs.zoneName,
    type: rs.type,
    x: rs.x,
    y: rs.y,
    width: rs.width,
    height: rs.height,
    color: getRoomPalette(rs.type, isDarkMode),
    wallThickness: 8,
    description: `Khu vực ${rs.zoneName}`
  }));

  const roomIdByZone = new Map<string, string>();
  roomSpecs.forEach((rs, idx) => roomIdByZone.set(rs.zoneName, rooms[idx].id));

  const buildings: Building[] = [
    {
      id: buildingId,
      name: templateName,
      totalFloors: floors.length,
      basementFloors: 0,
      widthMeters: 48,
      depthMeters: 30,
      floorHeightMeters: 3.5,
      wallThicknessMm: 200,
      layoutStyle: 'rectangle'
    }
  ];

  const assets: Record<string, DeviceAsset> = {};
  const nodes: DiagramNode[] = [];
  const unitAssetMap = new Map<string, DeviceAsset>();
  const unitNodeMap = new Map<string, DiagramNode>();

  units.forEach((unit, idx) => {
    const pos = positions.get(unit.unitKey) || {
      x: 100 + (idx % 6) * 190,
      y: 100 + Math.floor(idx / 6) * 120,
      width: unit.spec.width,
      height: unit.spec.height
    };
    const assetId = `dev_qt_${stamp}_${idx + 1}`;
    const nodeId = `node_qt_${stamp}_${idx + 1}`;
    const nodeFloorId =
      activeMode === 'floorplan' ? floorIdByZone.get(unit.zone) || activeFloorId : activeFloorId;

    const ports: DevicePort[] = unit.spec.defaultPorts.map((p, pIdx) => ({
      id: `port_${pIdx + 1}`,
      name: p.name,
      type: p.type,
      poe: p.poe,
      speed: p.speed,
      status: 'unlinked'
    }));

    const subnetOctet = Math.min(250, 10 + Math.floor(idx / 200));
    const hostOctet = 10 + (idx % 200);
    const ipAddress = unit.spec.id === 'internet' ? '203.113.131.1' : `192.168.${subnetOctet}.${hostOctet}`;

    const asset: DeviceAsset = {
      id: assetId,
      name: unit.name,
      category: unit.spec.category,
      vendor: unit.spec.vendor,
      model: unit.spec.model,
      assetTag: `AST-${String(idx + 1).padStart(4, '0')}`,
      serialNumber: `SN-QT-${String(idx + 1).padStart(4, '0')}`,
      ipAddress,
      subnetMask: '255.255.255.0',
      gateway: '192.168.10.1',
      macAddress: `00:1B:44:${String(Math.floor(idx / 100) + 10).padStart(2, '0')}:${String((idx % 100) + 10).padStart(2, '0')}:01`,
      vlan: unit.spec.defaultVlan,
      status: 'online',
      buildingId,
      floorId: floorIdByZone.get(unit.zone) || activeFloorId,
      roomId: roomIdByZone.get(unit.zone),
      customIcon: unit.spec.customIcon,
      powerWatts: unit.spec.powerWatts,
      weightKg: unit.spec.weightKg,
      cameraSpecs:
        unit.spec.category === 'camera'
          ? {
              resolution: '4MP AI (2560x1440)',
              lensMm: 2.8,
              fovAngle: 95,
              irDistanceMeters: 30
            }
          : undefined,
      wifiSpecs:
        unit.spec.category === 'ap'
          ? {
              standard: 'Wi-Fi 6 (802.11ax)',
              bands: '2.4GHz + 5GHz',
              txPowerDbm: 20,
              coverageRadiusMeters: 16,
              channel24: 6,
              channel5: 36,
              maxClients: 200,
              ssid: 'NETDESIGN-WIFI'
            }
          : undefined,
      ports
    };

    assets[assetId] = asset;

    const accentColor = getCategoryAccentColor(unit.spec.category);
    const draftNode: DiagramNode = {
      id: nodeId,
      diagramMode: activeMode,
      floorId: nodeFloorId,
      type: unit.spec.nodeType,
      assetId,
      label: unit.name,
      x: Math.round(pos.x),
      y: Math.round(pos.y),
      width: pos.width,
      height: pos.height,
      rotation: 0,
      customIcon: unit.spec.customIcon,
      style: {
        backgroundColor: accentColor,
        borderColor: accentColor,
        borderWidth: 2,
        borderStyle: 'solid',
        opacity: 1,
        textColor: '#ffffff',
        iconColor: '#ffffff'
      },
      customData: {
        elevationZ: unit.spec.elevationZ
      }
    };
    draftNode.layerId = classifyDeviceLayer(draftNode, assets);

    nodes.push(draftNode);
    unitAssetMap.set(unit.unitKey, asset);
    unitNodeMap.set(unit.unitKey, draftNode);
  });

  // 7. Build CableEdges & mark connected ports
  const cables: CableEdge[] = [];
  linkIntents.forEach((intent, idx) => {
    const srcUnit = unitByKey.get(intent.sourceUnitKey);
    const tgtUnit = unitByKey.get(intent.targetUnitKey);
    const srcNode = unitNodeMap.get(intent.sourceUnitKey);
    const tgtNode = unitNodeMap.get(intent.targetUnitKey);
    const srcAsset = unitAssetMap.get(intent.sourceUnitKey);
    const tgtAsset = unitAssetMap.get(intent.targetUnitKey);
    if (!srcUnit || !tgtUnit || !srcNode || !tgtNode || !srcAsset || !tgtAsset) return;

    const crossZone = srcUnit.zone.toLowerCase() !== tgtUnit.zone.toLowerCase();
    const spec = inferCableSpecBetween(srcUnit.spec, tgtUnit.spec, crossZone);
    const preferFiber = spec.cableType.startsWith('FIBER');

    const srcPort = allocateFreePortForCable(srcAsset, preferFiber);
    const tgtPort = allocateFreePortForCable(tgtAsset, preferFiber);
    const cableId = `cab_qt_${stamp}_${idx + 1}`;

    if (srcPort) {
      srcPort.status = 'up';
      srcPort.connectedCableId = cableId;
      srcPort.connectedTarget = {
        deviceId: tgtAsset.id,
        portId: tgtPort?.id || ''
      };
    }
    if (tgtPort) {
      tgtPort.status = 'up';
      tgtPort.connectedCableId = cableId;
      tgtPort.connectedTarget = {
        deviceId: srcAsset.id,
        portId: srcPort?.id || ''
      };
    }

    const dx = tgtNode.x + tgtNode.width / 2 - (srcNode.x + srcNode.width / 2);
    const dy = tgtNode.y + tgtNode.height / 2 - (srcNode.y + srcNode.height / 2);
    const lengthMeters = Math.max(3, Math.round(Math.hypot(dx, dy) / 30) + (crossZone ? 8 : 0));

    cables.push({
      id: cableId,
      cableCode: `CAB-${String(idx + 1).padStart(3, '0')}`,
      diagramMode: activeMode,
      sourceNodeId: srcNode.id,
      sourcePortId: srcPort?.id,
      targetNodeId: tgtNode.id,
      targetPortId: tgtPort?.id,
      cableType: spec.cableType,
      bandwidth: spec.bandwidth,
      color: spec.color,
      routingType: 'orthogonal',
      lineStyle: 'solid',
      strokeWidth: preferFiber ? 2.5 : 2,
      lengthMeters,
      vlan: tgtAsset.vlan || '10',
      status: 'active',
      notes: intent.note || (crossZone ? `${srcUnit.zone} → ${tgtUnit.zone}` : undefined)
    });
  });

  const vlans: VlanSpec[] = [
    { id: `vlan_10_${stamp}`, vlanId: 10, name: 'LAN Nội bộ', purpose: 'PC / Laptop / Máy in', color: '#2563eb' },
    { id: `vlan_20_${stamp}`, vlanId: 20, name: 'CCTV An ninh', purpose: 'Camera IP & NVR', color: '#7c3aed' },
    { id: `vlan_30_${stamp}`, vlanId: 30, name: 'Wi-Fi Không dây', purpose: 'Access Point Wi-Fi 6', color: '#16a34a' },
    { id: `vlan_99_${stamp}`, vlanId: 99, name: 'Quản trị & Server', purpose: 'Server / NAS / Core', color: '#0891b2' }
  ];

  const subnets: SubnetSpec[] = [
    { id: `sub_10_${stamp}`, name: 'LAN Office', cidr: '192.168.10.0/24', vlanId: 10, gateway: '192.168.10.1' },
    { id: `sub_20_${stamp}`, name: 'CCTV Security', cidr: '192.168.20.0/24', vlanId: 20, gateway: '192.168.20.1' },
    { id: `sub_30_${stamp}`, name: 'Wireless WiFi', cidr: '192.168.30.0/24', vlanId: 30, gateway: '192.168.30.1' }
  ];

  const nowIso = new Date().toISOString();
  const project: ProjectState = {
    id: `proj_qt_${stamp}_${Math.random().toString(36).slice(2, 6)}`,
    name: templateName,
    author: options.author?.trim() || 'HACHIHI Engineer',
    version: '1.0.0',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastModified: nowIso,
    lastSavedAt: nowIso,
    buildings,
    floors,
    rooms,
    cableTrays: [],
    racks: [],
    assets,
    nodes,
    cables,
    vlans,
    subnets,
    patchLinks: [],
    activeMode,
    activeBuildingId: buildingId,
    activeFloorId,
    settings: {
      ...DEFAULT_CANVAS_SETTINGS,
      isDarkMode,
      backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc'
    }
  };

  return {
    project,
    warnings,
    stats: {
      inputRows: declaredRows.length,
      nodeCount: nodes.length,
      cableCount: cables.length,
      zoneCount: rooms.length,
      floorCount: floors.length
    }
  };
}

// =========================================================================
// Excel (.xlsx) & CSV Sample Generator + Parser for Quick Template Form
// =========================================================================

const QUICK_SAMPLE_HEADERS = [
  'Tên thiết bị',
  'Loại thiết bị',
  'Thiết bị cha',
  'Thiết bị con / Nối tới',
  'Số lượng',
  'Khu vực / Tầng'
];

export function buildQuickTemplateCsvString(
  rows: QuickTemplateFormRow[] = createSampleQuickTemplateRows()
): string {
  const escapeCsv = (val: string | number): string => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines: string[] = [QUICK_SAMPLE_HEADERS.map(escapeCsv).join(',')];
  rows.forEach(r => {
    const spec = getQuickDeviceSpec(r.deviceType);
    lines.push(
      [
        r.name,
        spec.label,
        r.parentName,
        r.connectTo,
        r.count,
        r.zone
      ]
        .map(escapeCsv)
        .join(',')
    );
  });

  // UTF-8 BOM so Microsoft Excel displays Vietnamese diacritics cleanly
  return `\uFEFF${lines.join('\r\n')}`;
}

export async function buildQuickTemplateSampleWorkbook(
  rows: QuickTemplateFormRow[] = createSampleQuickTemplateRows()
): Promise<ExcelJS.Workbook> {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HACHIHI Network Designer';

  const ws = wb.addWorksheet('Mau_Tao_Nhanh', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  ws.columns = [
    { header: 'Tên thiết bị', key: 'name', width: 24 },
    { header: 'Loại thiết bị', key: 'deviceType', width: 16 },
    { header: 'Thiết bị cha', key: 'parentName', width: 22 },
    { header: 'Thiết bị con / Nối tới', key: 'connectTo', width: 24 },
    { header: 'Số lượng', key: 'count', width: 12 },
    { header: 'Khu vực / Tầng', key: 'zone', width: 18 }
  ];

  rows.forEach(r => {
    const spec = getQuickDeviceSpec(r.deviceType);
    ws.addRow({
      name: r.name,
      deviceType: spec.label,
      parentName: r.parentName,
      connectTo: r.connectTo,
      count: r.count,
      zone: r.zone
    });
  });

  const headerRow = ws.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF155EEF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  const guideWs = wb.addWorksheet('Huong_Dan');
  guideWs.columns = [
    { header: 'Cột / Trường', key: 'col', width: 26 },
    { header: 'Ý nghĩa & Cách nhập', key: 'desc', width: 72 }
  ];
  [
    { col: 'Tên thiết bị', desc: 'Tên hiển thị của thiết bị (VD: Switch Tầng 1, Camera hành lang).' },
    {
      col: 'Loại thiết bị',
      desc: `Chọn một trong 14 loại: ${QUICK_TEMPLATE_DEVICE_TYPES.map(d => d.label).join(', ')} (hoặc mã switch, router, ap, camera_ip...).`
    },
    { col: 'Thiết bị cha', desc: 'Tên dòng thiết bị cấp trên để tự nối dây uplink (để trống nếu là thiết bị gốc).' },
    { col: 'Thiết bị con / Nối tới', desc: 'Tùy chọn: Tên thiết bị đích muốn nối thêm dây (ngăn cách nhiều tên bằng dấu phẩy).' },
    { col: 'Số lượng', desc: 'Mặc định 1. Nếu nhập N > 1 (VD: 4), hệ thống tự nhân bản 01..04 và tự nối dây.' },
    { col: 'Khu vực / Tầng', desc: 'Tên khu vực/tầng (VD: Tủ mạng, Tầng 1, Kho) để tự đóng khung vùng trên sơ đồ.' }
  ].forEach(item => guideWs.addRow(item));

  const guideHdr = guideWs.getRow(1);
  guideHdr.height = 22;
  guideHdr.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  });

  return wb;
}

export async function downloadQuickTemplateSampleXlsx(
  rows?: QuickTemplateFormRow[],
  fileName = 'HACHIHI_Mau_Tao_Nhanh_So_Do.xlsx'
): Promise<void> {
  const wb = await buildQuickTemplateSampleWorkbook(rows);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadQuickTemplateSampleCsv(
  rows?: QuickTemplateFormRow[],
  fileName = 'HACHIHI_Mau_Tao_Nhanh_So_Do.csv'
): void {
  const csv = buildQuickTemplateCsvString(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function cellToCleanString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return cleanWhitespace(val);
  }
  if (typeof val === 'object') {
    if ('text' in val && typeof val.text === 'string') return cleanWhitespace(val.text);
    if ('result' in val && val.result !== undefined) return cleanWhitespace(val.result);
    if ('richText' in val && Array.isArray(val.richText)) {
      return cleanWhitespace(val.richText.map(rt => rt.text).join(''));
    }
  }
  return '';
}

function splitDelimitedLine(line: string, delimiter: ',' | ';' | '\t'): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map(c => cleanWhitespace(c));
  }
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cleanWhitespace(cur));
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cleanWhitespace(cur));
  return out;
}

function getMappedField(row: Record<string, string>, exactAndPartialAliases: string[]): string {
  const keys = Object.keys(row);
  // Pass 1: exact normalized key match
  for (const alias of exactAndPartialAliases) {
    const target = stripVietnameseAccents(alias);
    const exactKey = keys.find(k => stripVietnameseAccents(k) === target);
    if (exactKey && cleanWhitespace(row[exactKey])) {
      return cleanWhitespace(row[exactKey]);
    }
  }
  // Pass 2: substring match
  for (const alias of exactAndPartialAliases) {
    const target = stripVietnameseAccents(alias);
    const partialKey = keys.find(k => stripVietnameseAccents(k).includes(target));
    if (partialKey && cleanWhitespace(row[partialKey])) {
      return cleanWhitespace(row[partialKey]);
    }
  }
  return '';
}

function normalizeRecordListToFormRows(
  records: Array<Record<string, string>>,
  fileName: string
): QuickTemplateParsedSpreadsheet {
  const warnings: string[] = [];
  const rows: QuickTemplateFormRow[] = [];

  records.forEach((rec, idx) => {
    const name = getMappedField(rec, [
      'ten thiet bi',
      'thiet bi',
      'device name',
      'name',
      'ten'
    ]);
    if (!name) return;

    const typeRaw = getMappedField(rec, [
      'loai thiet bi',
      'loai',
      'device type',
      'category',
      'type'
    ]);
    const parentName = getMappedField(rec, [
      'thiet bi cha',
      'router cha',
      'cha',
      'parent',
      'uplink'
    ]);
    const connectTo = getMappedField(rec, [
      'thiet bi con / noi toi',
      'thiet bi con',
      'noi toi',
      'connect to',
      'target',
      'child'
    ]);
    const countRaw = getMappedField(rec, [
      'so luong',
      'sl',
      'count',
      'quantity',
      'qty'
    ]);
    const zone =
      getMappedField(rec, [
        'khu vuc / tang',
        'khu vuc',
        'tang / khu vuc',
        'tang',
        'zone',
        'floor',
        'area'
      ]) || 'Khu vực chung';

    const parsedCount = countRaw ? parseInt(countRaw, 10) : 1;
    if (countRaw && (!Number.isFinite(parsedCount) || parsedCount < 1)) {
      warnings.push(`Dòng ${idx + 2}: Số lượng "${countRaw}" không hợp lệ — đặt mặc định 1.`);
    }

    rows.push({
      id: `qrow_imp_${Date.now()}_${idx + 1}`,
      name,
      deviceType: normalizeQuickDeviceType(typeRaw || name),
      parentName,
      connectTo,
      count: normalizeRowCount(parsedCount),
      zone
    });
  });

  if (rows.length === 0) {
    throw new Error('Không đọc được dòng thiết bị hợp lệ nào từ file (cần cột "Tên thiết bị").');
  }

  const suggestedName =
    cleanWhitespace(fileName.replace(/\.(xlsx|csv|tsv|txt)$/i, '').replace(/[_-]+/g, ' ')) ||
    'Mẫu nhập từ bảng tính';

  return { suggestedName, rows, warnings };
}

export async function parseQuickTemplateSpreadsheetPayload(
  payload: ArrayBuffer | Uint8Array | string,
  fileName: string
): Promise<QuickTemplateParsedSpreadsheet> {
  const lower = fileName.toLowerCase();
  const isText =
    typeof payload === 'string' ||
    lower.endsWith('.csv') ||
    lower.endsWith('.tsv') ||
    lower.endsWith('.txt');

  if (isText) {
    const rawText =
      typeof payload === 'string'
        ? payload
        : new TextDecoder('utf-8').decode(payload);
    const cleanedText = rawText.replace(/^\uFEFF/, '');
    const lines = cleanedText.split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length === 0) {
      throw new Error('File CSV/TXT đang trống.');
    }

    const first = lines[0];
    const delimiter: ',' | ';' | '\t' = first.includes('\t')
      ? '\t'
      : first.split(';').length > first.split(',').length
      ? ';'
      : ',';

    const firstCells = splitDelimitedLine(first, delimiter);
    const hasHeader = firstCells.some(c => {
      const n = stripVietnameseAccents(c);
      return (
        n.includes('ten') ||
        n.includes('name') ||
        n.includes('loai') ||
        n.includes('type') ||
        n.includes('so luong') ||
        n.includes('khu vuc')
      );
    });

    const headers = hasHeader ? firstCells : QUICK_SAMPLE_HEADERS;
    const startIdx = hasHeader ? 1 : 0;
    const records: Array<Record<string, string>> = [];

    for (let i = startIdx; i < lines.length && records.length < 300; i++) {
      const cells = splitDelimitedLine(lines[i], delimiter);
      const rec: Record<string, string> = {};
      headers.forEach((h, colIdx) => {
        if (h && cells[colIdx] !== undefined) rec[h] = cells[colIdx];
      });
      if (Object.values(rec).some(v => v !== '')) records.push(rec);
    }

    return normalizeRecordListToFormRows(records, fileName);
  }

  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(payload as unknown as ArrayBuffer);
  if (!wb.worksheets.length) {
    throw new Error('Tệp Excel không có sheet nào.');
  }

  const ws =
    wb.worksheets.find(s => !/huong_dan|guide/i.test(s.name)) || wb.worksheets[0];
  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
    headers[colNum] = cellToCleanString(cell.value);
  });

  const records: Array<Record<string, string>> = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNum) => {
    if (rowNum === 1 || records.length >= 300) return;
    const rec: Record<string, string> = {};
    let hasValue = false;
    row.eachCell({ includeEmpty: false }, (cell, colNum) => {
      const key = headers[colNum];
      const val = cellToCleanString(cell.value);
      if (key && val) {
        rec[key] = val;
        hasValue = true;
      }
    });
    if (hasValue) records.push(rec);
  });

  return normalizeRecordListToFormRows(records, fileName);
}

export async function parseQuickTemplateSpreadsheetFile(
  file: File
): Promise<QuickTemplateParsedSpreadsheet> {
  const sizeCheck = checkImportPayloadSize(file, MAX_EXCEL_FILE_BYTES, file.name || 'tệp bảng tính');
  if (!sizeCheck.ok) {
    throw new Error(sizeCheck.error);
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt') || file.type === 'text/csv') {
    const text = await file.text();
    return parseQuickTemplateSpreadsheetPayload(text, file.name);
  }
  const buf = await file.arrayBuffer();
  return parseQuickTemplateSpreadsheetPayload(buf, file.name);
}

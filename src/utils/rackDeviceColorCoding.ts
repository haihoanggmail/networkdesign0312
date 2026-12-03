import { DeviceAsset, DeviceCategory } from '../types/infrastructure';

export type RackDeviceTypeGroup =
  | 'switch'
  | 'server'
  | 'ups'
  | 'network_edge'
  | 'storage'
  | 'infra_passive';

export interface RackDeviceTypeColorSpec {
  group: RackDeviceTypeGroup;
  label: string;
  shortLabel: string;
  accentHex: string;
  borderHex: string;
  surfaceFillHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  rowBgClass: string;
  rowBorderClass: string;
}

export const RACK_DEVICE_TYPE_SPECS: Record<RackDeviceTypeGroup, RackDeviceTypeColorSpec> = {
  switch: {
    group: 'switch',
    label: 'Switch',
    shortLabel: 'Switch',
    accentHex: '#0ea5e9',
    borderHex: '#38bdf8',
    surfaceFillHex: '#0c2d48',
    badgeBgHex: 'rgba(14, 165, 233, 0.24)',
    badgeTextHex: '#bae6fd',
    rowBgClass: 'bg-sky-950/90',
    rowBorderClass: 'border-sky-400/85 hover:border-sky-300'
  },
  server: {
    group: 'server',
    label: 'Server',
    shortLabel: 'Server',
    accentHex: '#10b981',
    borderHex: '#34d399',
    surfaceFillHex: '#062e24',
    badgeBgHex: 'rgba(16, 185, 129, 0.24)',
    badgeTextHex: '#a7f3d0',
    rowBgClass: 'bg-emerald-950/90',
    rowBorderClass: 'border-emerald-400/85 hover:border-emerald-300'
  },
  ups: {
    group: 'ups',
    label: 'UPS',
    shortLabel: 'UPS',
    accentHex: '#f59e0b',
    borderHex: '#fbbf24',
    surfaceFillHex: '#3b2306',
    badgeBgHex: 'rgba(245, 158, 11, 0.26)',
    badgeTextHex: '#fde68a',
    rowBgClass: 'bg-amber-950/90',
    rowBorderClass: 'border-amber-400/85 hover:border-amber-300'
  },
  network_edge: {
    group: 'network_edge',
    label: 'Router / Firewall',
    shortLabel: 'FW/RTR',
    accentHex: '#f43f5e',
    borderHex: '#fb7185',
    surfaceFillHex: '#3c0c1b',
    badgeBgHex: 'rgba(244, 63, 94, 0.24)',
    badgeTextHex: '#fecdd3',
    rowBgClass: 'bg-rose-950/90',
    rowBorderClass: 'border-rose-400/85 hover:border-rose-300'
  },
  storage: {
    group: 'storage',
    label: 'Storage',
    shortLabel: 'Storage',
    accentHex: '#8b5cf6',
    borderHex: '#a78bfa',
    surfaceFillHex: '#231447',
    badgeBgHex: 'rgba(139, 92, 246, 0.24)',
    badgeTextHex: '#ddd6fe',
    rowBgClass: 'bg-violet-950/90',
    rowBorderClass: 'border-violet-400/85 hover:border-violet-300'
  },
  infra_passive: {
    group: 'infra_passive',
    label: 'PDU / Patch',
    shortLabel: 'PDU/Patch',
    accentHex: '#94a3b8',
    borderHex: '#cbd5e1',
    surfaceFillHex: '#1e293b',
    badgeBgHex: 'rgba(148, 163, 184, 0.22)',
    badgeTextHex: '#e2e8f0',
    rowBgClass: 'bg-slate-800/95',
    rowBorderClass: 'border-slate-400/80 hover:border-slate-300'
  }
};

export function resolveRackDeviceTypeGroup(category?: DeviceCategory | string): RackDeviceTypeGroup {
  switch (category) {
    case 'switch':
    case 'core_switch':
      return 'switch';
    case 'server':
    case 'nvr':
      return 'server';
    case 'ups':
      return 'ups';
    case 'router':
    case 'firewall':
    case 'gateway':
      return 'network_edge';
    case 'storage':
      return 'storage';
    default:
      return 'infra_passive';
  }
}

export function getRackDeviceTypeColorSpec(category?: DeviceCategory | string): RackDeviceTypeColorSpec {
  return RACK_DEVICE_TYPE_SPECS[resolveRackDeviceTypeGroup(category)];
}

export interface RackDeviceTypeLegendEntry extends RackDeviceTypeColorSpec {
  count: number;
}

const LEGEND_ORDER: readonly RackDeviceTypeGroup[] = [
  'switch',
  'server',
  'ups',
  'network_edge',
  'storage',
  'infra_passive'
];

const CORE_LEGEND_GROUPS = new Set<RackDeviceTypeGroup>(['switch', 'server', 'ups']);

export function buildRackDeviceTypeLegend(
  assets: Array<Pick<DeviceAsset, 'category'> | undefined>
): RackDeviceTypeLegendEntry[] {
  const counts = new Map<RackDeviceTypeGroup, number>();
  for (const group of LEGEND_ORDER) {
    counts.set(group, 0);
  }
  for (const asset of assets) {
    if (!asset) continue;
    const group = resolveRackDeviceTypeGroup(asset.category);
    counts.set(group, (counts.get(group) || 0) + 1);
  }

  return LEGEND_ORDER
    .filter(group => CORE_LEGEND_GROUPS.has(group) || (counts.get(group) || 0) > 0)
    .map(group => ({
      ...RACK_DEVICE_TYPE_SPECS[group],
      count: counts.get(group) || 0
    }));
}

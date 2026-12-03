import { DeviceAsset, RackSide, ServerRack } from '../types/infrastructure';
import { getAssetUHeight, getRackSlotsForSide } from './rackGeometry';

export type PowerDensityTier = 'empty' | 'low' | 'moderate' | 'elevated' | 'high' | 'critical';
export type HeatmapRailScope = 'combined' | 'front' | 'rear';

export interface RackUnitMountedRef {
  assetId: string;
  name: string;
  model: string;
  category: DeviceAsset['category'];
  side: RackSide;
  startU: number;
  endU: number;
  uHeight: number;
  totalPowerWatts: number;
  wattsPerU: number;
  isTopSlotOfDevice: boolean;
}

export interface RackPowerHeatmapCell {
  u: number;
  frontWatts: number;
  rearWatts: number;
  combinedWatts: number;
  activeWatts: number;
  heatBtuPerHour: number;
  densityRatio: number; // 0..1 relative to scaleMaxWattsPerU
  tier: PowerDensityTier;
  colorHex: string;
  tierLabel: string;
  isHotspot: boolean;
  isClusteredHotspot: boolean;
  isBypassGap: boolean;
  frontDevice?: RackUnitMountedRef;
  rearDevice?: RackUnitMountedRef;
}

export interface RackPowerHotspotCluster {
  startU: number;
  endU: number;
  unitCount: number;
  totalWatts: number;
  peakWattsPerU: number;
  avgWattsPerU: number;
  severity: 'warning' | 'critical';
  deviceNames: string[];
  reason: string;
}

export interface RackPowerZoneSlice {
  zone: 'top' | 'middle' | 'bottom';
  label: string;
  startU: number;
  endU: number;
  totalWatts: number;
  sharePct: number;
  peakWattsPerU: number;
}

export interface RackPowerHeatmapResult {
  totalUnits: number;
  scope: HeatmapRailScope;
  totalWatts: number;
  totalBtuPerHour: number;
  occupiedUnitsCount: number;
  avgWattsPerOccupiedU: number;
  avgWattsPerTotalU: number;
  peakWattsPerU: number;
  peakUs: number[];
  scaleMaxWattsPerU: number;
  hotspotUnitCount: number;
  criticalUnitCount: number;
  cells: RackPowerHeatmapCell[]; // sorted ascending U1..UN
  hotspots: RackPowerHotspotCluster[];
  zones: RackPowerZoneSlice[]; // [top, middle, bottom]
}

export const POWER_DENSITY_LEGEND: ReadonlyArray<{
  tier: PowerDensityTier;
  rangeLabel: string;
  title: string;
  colorHex: string;
}> = [
  { tier: 'empty', rangeLabel: '0 W/U', title: 'Trống / Thụ động', colorHex: '#334155' },
  { tier: 'low', rangeLabel: '1–149 W/U', title: 'Thấp', colorHex: '#0ea5e9' },
  { tier: 'moderate', rangeLabel: '150–299 W/U', title: 'Trung bình', colorHex: '#10b981' },
  { tier: 'elevated', rangeLabel: '300–449 W/U', title: 'Cao', colorHex: '#f59e0b' },
  { tier: 'high', rangeLabel: '450–599 W/U', title: 'Rất cao', colorHex: '#f97316' },
  { tier: 'critical', rangeLabel: '≥600 W/U', title: 'Điểm nóng', colorHex: '#ef4444' }
];

export function classifyPowerDensityTier(wattsPerU: number): {
  tier: PowerDensityTier;
  colorHex: string;
  tierLabel: string;
} {
  if (!Number.isFinite(wattsPerU) || wattsPerU <= 0) {
    return { tier: 'empty', colorHex: '#334155', tierLabel: 'Trống / 0W' };
  }
  if (wattsPerU >= 600) {
    return { tier: 'critical', colorHex: '#ef4444', tierLabel: 'Điểm nóng nghiêm trọng (≥600 W/U)' };
  }
  if (wattsPerU >= 450) {
    return { tier: 'high', colorHex: '#f97316', tierLabel: 'Mật độ rất cao (450–599 W/U)' };
  }
  if (wattsPerU >= 300) {
    return { tier: 'elevated', colorHex: '#f59e0b', tierLabel: 'Mật độ cao (300–449 W/U)' };
  }
  if (wattsPerU >= 150) {
    return { tier: 'moderate', colorHex: '#10b981', tierLabel: 'Trung bình (150–299 W/U)' };
  }
  return { tier: 'low', colorHex: '#0ea5e9', tierLabel: 'Mật độ thấp (<150 W/U)' };
}

export function computeRackPowerHeatmap(
  rack: ServerRack,
  assets: Record<string, DeviceAsset>,
  scope: HeatmapRailScope = 'combined'
): RackPowerHeatmapResult {
  const totalUnits = Math.max(4, rack.totalUnits || 42);
  const frontMap = new Map<number, RackUnitMountedRef>();
  const rearMap = new Map<number, RackUnitMountedRef>();

  const populateSide = (side: RackSide, target: Map<number, RackUnitMountedRef>) => {
    const slotMap = getRackSlotsForSide(rack, side);
    for (const [uStr, assetId] of Object.entries(slotMap)) {
      const startU = parseInt(uStr, 10);
      const dev = assets[assetId];
      if (Number.isNaN(startU) || !dev) continue;
      const uHeight = getAssetUHeight(dev);
      const totalPowerWatts = Math.max(0, dev.powerWatts || 0);
      const wattsPerU = Number((totalPowerWatts / Math.max(1, uHeight)).toFixed(1));
      const rawEndU = startU + uHeight - 1;
      const clampedStart = Math.max(1, startU);
      const clampedEnd = Math.min(totalUnits, rawEndU);

      for (let u = clampedStart; u <= clampedEnd; u++) {
        target.set(u, {
          assetId: dev.id,
          name: dev.name,
          model: dev.model,
          category: dev.category,
          side,
          startU,
          endU: rawEndU,
          uHeight,
          totalPowerWatts,
          wattsPerU,
          isTopSlotOfDevice: u === clampedEnd
        });
      }
    }
  };

  populateSide('front', frontMap);
  populateSide('rear', rearMap);

  // Detect unblanked bypass gaps >= 3U on front rail when rack has active heat load
  const bypassUSet = new Set<number>();
  const hasActiveFrontHeat = Array.from(frontMap.values()).some(d => d.totalPowerWatts >= 120);
  if (hasActiveFrontHeat) {
    let gapStart: number | null = null;
    for (let u = 1; u <= totalUnits; u++) {
      const occupied = frontMap.has(u);
      if (!occupied && gapStart === null) {
        gapStart = u;
      } else if ((occupied || u === totalUnits) && gapStart !== null) {
        const gapEnd = occupied ? u - 1 : u;
        if (gapEnd - gapStart + 1 >= 3) {
          for (let gu = gapStart; gu <= gapEnd; gu++) bypassUSet.add(gu);
        }
        gapStart = null;
      }
    }
  }

  // First pass: exact per-U watts & peak calculation
  const rawRows: Array<{
    u: number;
    frontWatts: number;
    rearWatts: number;
    combinedWatts: number;
    activeWatts: number;
    frontDevice?: RackUnitMountedRef;
    rearDevice?: RackUnitMountedRef;
  }> = [];

  let peakWattsPerU = 0;
  let totalWattsFloat = 0;
  let occupiedUnitsCount = 0;

  for (let u = 1; u <= totalUnits; u++) {
    const fDev = frontMap.get(u);
    const rDev = rearMap.get(u);
    const frontWatts = fDev ? fDev.wattsPerU : 0;
    const rearWatts = rDev ? rDev.wattsPerU : 0;
    const combinedWatts = Number((frontWatts + rearWatts).toFixed(1));
    const activeWatts =
      scope === 'front' ? frontWatts : scope === 'rear' ? rearWatts : combinedWatts;

    const isOccupiedForScope =
      scope === 'front' ? Boolean(fDev) : scope === 'rear' ? Boolean(rDev) : Boolean(fDev || rDev);
    if (isOccupiedForScope) occupiedUnitsCount += 1;

    totalWattsFloat += activeWatts;
    if (activeWatts > peakWattsPerU) peakWattsPerU = activeWatts;

    rawRows.push({
      u,
      frontWatts,
      rearWatts,
      combinedWatts,
      activeWatts,
      frontDevice: fDev,
      rearDevice: rDev
    });
  }

  const peakWattsRounded = Math.round(peakWattsPerU);
  const peakUs =
    peakWattsPerU > 0
      ? rawRows.filter(r => Math.abs(r.activeWatts - peakWattsPerU) < 0.05).map(r => r.u)
      : [];

  const scaleMaxWattsPerU = Math.max(600, Math.ceil(peakWattsPerU / 100) * 100 || 600);

  // Detect contiguous thermal hotspot clusters (stacked >=250 W/U slots summing >= 900W or peaking >= 450 W/U)
  const hotspots: RackPowerHotspotCluster[] = [];
  const clusteredHotspotUs = new Set<number>();

  let clusterStart: number | null = null;
  let clusterSum = 0;
  let clusterPeak = 0;
  const clusterDevices = new Set<string>();

  const flushCluster = (endU: number) => {
    if (clusterStart !== null && (clusterPeak >= 450 || clusterSum >= 900)) {
      const unitCount = endU - clusterStart + 1;
      const totalClusterWatts = Math.round(clusterSum);
      const peakClusterWatts = Math.round(clusterPeak);
      const avgClusterWatts = Math.round(clusterSum / Math.max(1, unitCount));
      const severity: 'warning' | 'critical' =
        peakClusterWatts >= 600 || totalClusterWatts >= 1600 ? 'critical' : 'warning';

      const reason =
        peakClusterWatts >= 600
          ? `Mật độ công suất đỉnh ${peakClusterWatts} W/U vượt ngưỡng 600 W/U`
          : totalClusterWatts >= 1600
            ? `Tích tụ nhiệt liên tục ${totalClusterWatts} W trên ${unitCount}U không có khe thoáng`
            : peakClusterWatts >= 450
              ? `Mật độ tập trung cao (${peakClusterWatts} W/U)`
              : `Cụm thiết bị xếp liền đạt ${totalClusterWatts} W (${avgClusterWatts} W/U)`;

      hotspots.push({
        startU: clusterStart,
        endU,
        unitCount,
        totalWatts: totalClusterWatts,
        peakWattsPerU: peakClusterWatts,
        avgWattsPerU: avgClusterWatts,
        severity,
        deviceNames: Array.from(clusterDevices),
        reason
      });

      for (let hu = clusterStart; hu <= endU; hu++) {
        clusteredHotspotUs.add(hu);
      }
    }
    clusterStart = null;
    clusterSum = 0;
    clusterPeak = 0;
    clusterDevices.clear();
  };

  for (const row of rawRows) {
    if (row.activeWatts >= 250) {
      if (clusterStart === null) clusterStart = row.u;
      clusterSum += row.activeWatts;
      clusterPeak = Math.max(clusterPeak, row.activeWatts);
      if (scope !== 'rear' && row.frontDevice) clusterDevices.add(row.frontDevice.name);
      if (scope !== 'front' && row.rearDevice) clusterDevices.add(row.rearDevice.name);
    } else {
      flushCluster(row.u - 1);
    }
  }
  flushCluster(totalUnits);

  // Build final heatmap cells
  let hotspotUnitCount = 0;
  let criticalUnitCount = 0;

  const cells: RackPowerHeatmapCell[] = rawRows.map(row => {
    const classified = classifyPowerDensityTier(row.activeWatts);
    const isClusteredHotspot = clusteredHotspotUs.has(row.u);
    const isHotspot =
      classified.tier === 'high' || classified.tier === 'critical' || isClusteredHotspot;
    if (isHotspot) hotspotUnitCount += 1;
    if (classified.tier === 'critical') criticalUnitCount += 1;

    return {
      u: row.u,
      frontWatts: Math.round(row.frontWatts),
      rearWatts: Math.round(row.rearWatts),
      combinedWatts: Math.round(row.combinedWatts),
      activeWatts: Math.round(row.activeWatts),
      heatBtuPerHour: Math.round(row.activeWatts * 3.412),
      densityRatio: Number(Math.min(1, row.activeWatts / scaleMaxWattsPerU).toFixed(3)),
      tier: classified.tier,
      colorHex: classified.colorHex,
      tierLabel: classified.tierLabel,
      isHotspot,
      isClusteredHotspot,
      isBypassGap: bypassUSet.has(row.u),
      frontDevice: row.frontDevice,
      rearDevice: row.rearDevice
    };
  });

  // Compute vertical zone breakdown (Bottom / Middle / Top thirds)
  const totalWatts = Math.round(totalWattsFloat);
  const thirdSize = Math.max(1, Math.floor(totalUnits / 3));
  const bottomEnd = thirdSize;
  const middleEnd = Math.min(totalUnits - 1, thirdSize * 2);

  const buildZone = (
    zone: RackPowerZoneSlice['zone'],
    label: string,
    startU: number,
    endU: number
  ): RackPowerZoneSlice => {
    let zSum = 0;
    let zPeak = 0;
    for (let u = startU; u <= endU; u++) {
      const c = rawRows[u - 1];
      if (!c) continue;
      zSum += c.activeWatts;
      zPeak = Math.max(zPeak, c.activeWatts);
    }
    const zTotal = Math.round(zSum);
    return {
      zone,
      label,
      startU,
      endU,
      totalWatts: zTotal,
      sharePct: totalWatts > 0 ? Math.round((zTotal / totalWatts) * 100) : 0,
      peakWattsPerU: Math.round(zPeak)
    };
  };

  const zones: RackPowerZoneSlice[] = [
    buildZone('top', 'Tầng Trên (Xả nhiệt)', Math.min(totalUnits, middleEnd + 1), totalUnits),
    buildZone('middle', 'Tầng Giữa', Math.min(totalUnits, bottomEnd + 1), middleEnd),
    buildZone('bottom', 'Tầng Đáy (Khí nạp)', 1, bottomEnd)
  ];

  // Sort hotspot clusters descending by startU (top-down matching visual rack elevation)
  hotspots.sort((a, b) => b.startU - a.startU);

  return {
    totalUnits,
    scope,
    totalWatts,
    totalBtuPerHour: Math.round(totalWatts * 3.412),
    occupiedUnitsCount,
    avgWattsPerOccupiedU: occupiedUnitsCount > 0 ? Math.round(totalWattsFloat / occupiedUnitsCount) : 0,
    avgWattsPerTotalU: Math.round(totalWattsFloat / totalUnits),
    peakWattsPerU: peakWattsRounded,
    peakUs,
    scaleMaxWattsPerU,
    hotspotUnitCount,
    criticalUnitCount,
    cells,
    hotspots,
    zones
  };
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Flame,
  Layers,
  Zap
} from 'lucide-react';
import { DeviceAsset, RackSide, ServerRack } from '../../types/infrastructure';
import {
  computeRackPowerHeatmap,
  HeatmapRailScope,
  POWER_DENSITY_LEGEND,
  RackPowerHeatmapCell,
  RackPowerHotspotCluster
} from '../../utils/rackPowerHeatmap';

export interface RackPowerHeatmapViewProps {
  rack: ServerRack;
  assets: Record<string, DeviceAsset>;
  activeSide: RackSide;
  onChangeSide?: (side: RackSide) => void;
  onSwitchTo2D?: (side: RackSide) => void;
  onMoveDeviceSlot?: (startU: number, deviceId: string, direction: 'up' | 'down', side: RackSide) => void;
}

export const RackPowerHeatmapView: React.FC<RackPowerHeatmapViewProps> = ({
  rack,
  assets,
  activeSide,
  onChangeSide,
  onSwitchTo2D,
  onMoveDeviceSlot
}) => {
  const [scope, setScope] = useState<HeatmapRailScope>('combined');
  const [lockedU, setLockedU] = useState<number | null>(null);
  const [hoveredU, setHoveredU] = useState<number | null>(null);
  const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const heatmap = useMemo(
    () => computeRackPowerHeatmap(rack, assets, scope),
    [rack, assets, scope]
  );

  // Default focused U to peak density slot (or top U when empty) when rack/scope changes
  useEffect(() => {
    const defaultU = heatmap.peakUs[0] ?? heatmap.totalUnits;
    setLockedU(prev => (prev !== null && prev >= 1 && prev <= heatmap.totalUnits ? prev : defaultU));
  }, [rack.id, heatmap.totalUnits, heatmap.peakUs]);

  const displayU = hoveredU ?? lockedU ?? heatmap.peakUs[0] ?? heatmap.totalUnits;
  const inspectedCell: RackPowerHeatmapCell | undefined =
    heatmap.cells[Math.max(0, Math.min(heatmap.cells.length - 1, displayU - 1))];

  const descendingCells = useMemo(
    () => [...heatmap.cells].sort((a, b) => b.u - a.u),
    [heatmap.cells]
  );

  const focusUnitRange = (cluster: RackPowerHotspotCluster) => {
    const midU = Math.round((cluster.startU + cluster.endU) / 2);
    setLockedU(midU);
    const targetBtn = rowRefs.current.get(midU) ?? rowRefs.current.get(cluster.startU);
    targetBtn?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleScopeChange = (nextScope: HeatmapRailScope) => {
    setScope(nextScope);
    if (nextScope === 'front' || nextScope === 'rear') {
      onChangeSide?.(nextScope);
    }
  };

  const formatCellDeviceLabel = (cell: RackPowerHeatmapCell): string => {
    const parts: string[] = [];
    if (scope !== 'rear' && cell.frontDevice) {
      const span =
        cell.frontDevice.uHeight > 1
          ? ` (${cell.frontDevice.uHeight}U)`
          : '';
      parts.push(
        scope === 'combined' && cell.rearDevice
          ? `Trước: ${cell.frontDevice.name}${span}`
          : `${cell.frontDevice.name}${span}`
      );
    }
    if (scope !== 'front' && cell.rearDevice) {
      const span =
        cell.rearDevice.uHeight > 1
          ? ` (${cell.rearDevice.uHeight}U)`
          : '';
      parts.push(
        scope === 'combined' && cell.frontDevice
          ? `Sau: ${cell.rearDevice.name}${span}`
          : scope === 'combined'
            ? `[Sau] ${cell.rearDevice.name}${span}`
            : `${cell.rearDevice.name}${span}`
      );
    }
    if (parts.length > 0) return parts.join(' · ');
    if (cell.isBypassGap && scope !== 'rear') return 'Khe trống ≥3U (nguy cơ quẩn gió nóng)';
    return 'Khe trống';
  };

  const renderDeviceDetailCard = (
    devRef: RackPowerHeatmapCell['frontDevice'],
    railLabel: string,
    railSide: RackSide
  ) => {
    if (!devRef) return null;
    const canMoveUp = devRef.endU < heatmap.totalUnits;
    const canMoveDown = devRef.startU > 1;
    return (
      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {railLabel} · {devRef.uHeight > 1 ? `U${devRef.startU}–U${devRef.endU} (${devRef.uHeight}U)` : `U${devRef.startU} (1U)`}
            </div>
            <div className="font-semibold text-slate-900 dark:text-white truncate text-xs">
              {devRef.name}
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {devRef.model}
            </div>
          </div>
          <div className="text-right shrink-0 font-mono tabular-nums">
            <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
              {Math.round(devRef.wattsPerU)} W/U
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Tổng {devRef.totalPowerWatts} W
            </div>
          </div>
        </div>

        {(onMoveDeviceSlot || onSwitchTo2D) && (
          <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
            {onMoveDeviceSlot ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={() => onMoveDeviceSlot(devRef.startU, devRef.assetId, 'up', railSide)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 flex items-center gap-1 transition-colors"
                  title="Dịch chuyển lên trên 1 khe trống để giãn nhiệt"
                >
                  <ArrowUp className="w-3 h-3" />
                  Đẩy lên
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={() => onMoveDeviceSlot(devRef.startU, devRef.assetId, 'down', railSide)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 flex items-center gap-1 transition-colors"
                  title="Dịch chuyển xuống dưới 1 khe trống"
                >
                  <ArrowDown className="w-3 h-3" />
                  Hạ xuống
                </button>
              </div>
            ) : (
              <span />
            )}
            {onSwitchTo2D && (
              <button
                type="button"
                onClick={() => onSwitchTo2D(railSide)}
                className="px-2 py-1 rounded text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-1 transition-colors"
              >
                <Layers className="w-3 h-3" />
                Mở 2D
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col gap-3 min-w-0">
      {/* Top 4 Engineering Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Mật độ đỉnh</div>
          <div
            className={`text-sm font-mono tabular-nums font-bold mt-0.5 ${
              heatmap.peakWattsPerU >= 600
                ? 'text-rose-600 dark:text-rose-400'
                : heatmap.peakWattsPerU >= 450
                  ? 'text-orange-600 dark:text-orange-400'
                  : heatmap.peakWattsPerU >= 300
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
            }`}
          >
            {heatmap.peakWattsPerU} W/U
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {heatmap.peakUs.length > 0
              ? `Tại ${heatmap.peakUs.slice(0, 3).map(u => `U${u}`).join(', ')}${heatmap.peakUs.length > 3 ? '…' : ''}`
              : 'Chưa có tải điện'}
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="text-[10.5px] text-slate-500 dark:text-slate-400">TB mỗi U đang dùng</div>
          <div className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white mt-0.5">
            {heatmap.avgWattsPerOccupiedU} W/U
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
            TB toàn tủ: {heatmap.avgWattsPerTotalU} W/U ({heatmap.occupiedUnitsCount}/{heatmap.totalUnits}U)
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Điểm nóng mật độ</div>
          <div
            className={`text-sm font-mono tabular-nums font-bold mt-0.5 ${
              heatmap.criticalUnitCount > 0 || heatmap.hotspots.some(h => h.severity === 'critical')
                ? 'text-rose-600 dark:text-rose-400'
                : heatmap.hotspotUnitCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {heatmap.hotspotUnitCount > 0 ? `${heatmap.hotspotUnitCount} U cảnh báo` : 'Ổn định'}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            {heatmap.hotspots.length > 0
              ? `${heatmap.hotspots.length} cụm tích nhiệt phát hiện`
              : 'Không có cụm quá mật độ'}
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Tổng tải nhiệt</div>
          <div className="text-sm font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400 mt-0.5">
            {heatmap.totalWatts.toLocaleString('en-US')} W
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
            {heatmap.totalBtuPerHour.toLocaleString('en-US')} BTU/h
          </div>
        </div>
      </div>

      {/* Scope Control + Color Scale Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
        <div className="flex items-center gap-1 bg-slate-200/80 dark:bg-slate-900 p-0.5 rounded-md border border-slate-300/60 dark:border-slate-700">
          {(
            [
              { id: 'combined', label: 'Tổng (Trước + Sau)' },
              { id: 'front', label: 'Mặt Trước' },
              { id: 'rear', label: 'Mặt Sau' }
            ] as const
          ).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleScopeChange(opt.id)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                scope === opt.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-slate-600 dark:text-slate-400">
          {POWER_DENSITY_LEGEND.map(item => (
            <span key={item.tier} className="inline-flex items-center gap-1 font-mono tabular-nums">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: item.colorHex }}
                aria-hidden="true"
              />
              <span>{item.rangeLabel}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Split: U-by-U Heatmap Elevation + Inspection/Hotspot Details */}
      <div className="flex flex-col lg:flex-row gap-3.5 min-h-0 flex-1">
        {/* Left: U-by-U Power Density Elevation */}
        <div className="flex-1 min-w-0 bg-slate-950 border-2 border-slate-700 rounded-xl p-2.5 flex flex-col">
          <div className="flex items-center justify-between px-2 pb-2 mb-1.5 border-b border-slate-800 text-[10.5px] font-mono text-slate-400">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              MẬT ĐỘ CÔNG SUẤT THEO U ({scope === 'combined' ? 'TRƯỚC + SAU' : scope === 'front' ? 'MẶT TRƯỚC' : 'MẶT SAU'})
            </span>
            <span className="tabular-nums text-slate-400">
              Thang chuẩn: 0–{heatmap.scaleMaxWattsPerU} W/U
            </span>
          </div>

          <div
            className="overflow-y-auto pr-1 space-y-0.5 max-h-[480px]"
            role="list"
            aria-label="Bản đồ nhiệt mật độ công suất từng khe U"
          >
            {descendingCells.map(cell => {
              const isSelected = displayU === cell.u;
              const fillPct =
                cell.activeWatts > 0
                  ? Math.max(4, Math.min(100, Math.round(cell.densityRatio * 100)))
                  : 0;
              const isHotRow = cell.isHotspot;
              const primaryLabel = formatCellDeviceLabel(cell);

              return (
                <button
                  key={cell.u}
                  ref={el => {
                    if (el) rowRefs.current.set(cell.u, el);
                    else rowRefs.current.delete(cell.u);
                  }}
                  type="button"
                  onMouseEnter={() => setHoveredU(cell.u)}
                  onMouseLeave={() => setHoveredU(null)}
                  onClick={() => setLockedU(cell.u)}
                  aria-pressed={lockedU === cell.u}
                  className={`w-full h-6 rounded flex items-center gap-2 px-1.5 text-left transition-colors relative overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'ring-1 ring-amber-300 bg-slate-900'
                      : isHotRow
                        ? 'bg-rose-950/35 hover:bg-rose-950/55'
                        : 'bg-slate-900/55 hover:bg-slate-900'
                  }`}
                  title={`U${cell.u}: ${cell.activeWatts} W/U (${cell.heatBtuPerHour} BTU/h) · ${cell.tierLabel}`}
                >
                  {/* Heat density color bar backdrop */}
                  {fillPct > 0 && (
                    <div
                      className="absolute inset-y-0.5 left-10 rounded-xs transition-all pointer-events-none"
                      style={{
                        width: `calc((100% - 7.75rem) * ${fillPct / 100})`,
                        backgroundColor: cell.colorHex,
                        opacity: cell.tier === 'critical' || cell.tier === 'high' ? 0.42 : 0.28
                      }}
                    />
                  )}

                  {/* U Number Rail */}
                  <span
                    className={`w-8 shrink-0 font-mono tabular-nums text-[10px] font-bold flex items-center justify-between z-10 ${
                      isHotRow
                        ? 'text-orange-300'
                        : cell.activeWatts > 0
                          ? 'text-slate-300'
                          : 'text-slate-600'
                    }`}
                  >
                    <span>U{cell.u < 10 ? `0${cell.u}` : cell.u}</span>
                    <span
                      className="w-1.5 h-3.5 rounded-xs shrink-0"
                      style={{
                        backgroundColor: cell.activeWatts > 0 ? cell.colorHex : '#1e293b'
                      }}
                    />
                  </span>

                  {/* Device / Gap Label */}
                  <span
                    className={`flex-1 min-w-0 truncate text-[10.5px] z-10 pl-1 ${
                      cell.activeWatts > 0
                        ? 'text-slate-100 font-medium'
                        : cell.isBypassGap && scope !== 'rear'
                          ? 'text-amber-400/75 italic'
                          : 'text-slate-600 italic'
                    }`}
                  >
                    {primaryLabel}
                  </span>

                  {/* Hotspot Flag + Tabular W/U Readout */}
                  <span className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums text-[10.5px] z-10 pr-0.5">
                    {isHotRow && (
                      <AlertTriangle
                        className={`w-3 h-3 shrink-0 ${
                          cell.tier === 'critical' ? 'text-rose-400' : 'text-orange-400'
                        }`}
                      />
                    )}
                    <span
                      className={`w-14 text-right font-bold ${
                        cell.tier === 'critical'
                          ? 'text-rose-300'
                          : cell.tier === 'high'
                            ? 'text-orange-300'
                            : cell.tier === 'elevated'
                              ? 'text-amber-300'
                              : cell.activeWatts > 0
                                ? 'text-slate-200'
                                : 'text-slate-600 font-normal'
                      }`}
                    >
                      {cell.activeWatts > 0 ? `${cell.activeWatts} W/U` : '0 W'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Inspected Unit Details + Hotspot Clusters + Vertical Zone Balance */}
        <div className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col gap-3 overflow-y-auto max-h-[540px] pr-0.5">
          {/* Inspected Slot Breakdown */}
          {inspectedCell && (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Chi tiết khe U{inspectedCell.u}</span>
                </div>
                <span
                  className="font-mono tabular-nums font-bold text-xs px-1.5 py-0.5 rounded text-white"
                  style={{ backgroundColor: inspectedCell.colorHex }}
                >
                  {inspectedCell.activeWatts} W/U
                </span>
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span>{inspectedCell.tierLabel}</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {inspectedCell.heatBtuPerHour} BTU/h
                </span>
              </div>

              {scope === 'combined' && (inspectedCell.frontWatts > 0 || inspectedCell.rearWatts > 0) && (
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-mono tabular-nums">
                  <div className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex justify-between">
                    <span className="text-slate-500">Trước:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{inspectedCell.frontWatts}W</span>
                  </div>
                  <div className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex justify-between">
                    <span className="text-slate-500">Sau:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{inspectedCell.rearWatts}W</span>
                  </div>
                </div>
              )}

              {scope !== 'rear' && renderDeviceDetailCard(inspectedCell.frontDevice, 'Mặt Trước', 'front')}
              {scope !== 'front' && renderDeviceDetailCard(inspectedCell.rearDevice, 'Mặt Sau', 'rear')}

              {!inspectedCell.frontDevice && !inspectedCell.rearDevice && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {inspectedCell.isBypassGap
                    ? 'Khoảng trống nằm trong vùng hở ≥3U, nên gắn tấm che (Blanking Panel) hoặc giãn thiết bị công suất cao vào khu vực này.'
                    : 'Khe U hiện đang trống. Có thể tận dụng làm khe thoáng giữa các thiết bị tỏa nhiệt cao.'}
                </div>
              )}
            </div>
          )}

          {/* Hotspot Clusters */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2">
            <div className="font-bold text-slate-900 dark:text-white text-[11px] flex items-center justify-between">
              <span>Cụm Tích Nhiệt ({heatmap.hotspots.length})</span>
              <span className="font-mono text-[10px] text-slate-400">Nhấn để định vị</span>
            </div>

            {heatmap.hotspots.length === 0 ? (
              <div className="flex items-start gap-2 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-md p-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                <span>
                  Chưa phát hiện điểm nóng mật độ cao (mọi khe U đều dưới ngưỡng 450 W/U và không tích nhiệt cục bộ ≥900 W).
                </span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {heatmap.hotspots.map(spot => (
                  <button
                    key={`${spot.startU}_${spot.endU}`}
                    type="button"
                    onClick={() => focusUnitRange(spot)}
                    className={`w-full text-left p-2 rounded-md border transition-colors space-y-1 ${
                      spot.severity === 'critical'
                        ? 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900 hover:border-rose-400'
                        : 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="flex items-center gap-1 text-slate-900 dark:text-white font-mono">
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            spot.severity === 'critical' ? 'text-rose-600' : 'text-amber-600'
                          }`}
                        />
                        {spot.startU === spot.endU ? `U${spot.startU}` : `U${spot.startU}–U${spot.endU}`} ({spot.unitCount}U)
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          spot.severity === 'critical'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        Đỉnh {spot.peakWattsPerU} W/U
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                      {spot.reason}. Thiết bị: {spot.deviceNames.join(', ')}.
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Vertical Zone Power Distribution */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2">
            <div className="font-bold text-slate-900 dark:text-white text-[11px]">
              Phân Bổ Công Suất Theo Tầng Tủ
            </div>
            <div className="space-y-2">
              {heatmap.zones.map(z => (
                <div key={z.zone} className="space-y-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {z.label} <span className="font-mono text-slate-400">(U{z.startU}–U{z.endU})</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {z.totalWatts}W ({z.sharePct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        z.peakWattsPerU >= 600
                          ? 'bg-rose-500'
                          : z.peakWattsPerU >= 450
                            ? 'bg-orange-500'
                            : z.sharePct > 55
                              ? 'bg-amber-500'
                              : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.min(100, z.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

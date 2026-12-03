import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  PlugZap,
  Server,
  Zap
} from 'lucide-react';
import { ProjectState } from '../../types/infrastructure';
import { computeBomPoeReport, PoeBudgetStatus } from '../../utils/poeCalculator';

interface PoeStatsPanelProps {
  project: ProjectState;
  searchQuery?: string;
  floorFilter?: string;
  minWatts?: number | null;
  maxWatts?: number | null;
  onSelectNode?: (nodeId: string) => void;
}

const POE_STATUS_META: Record<PoeBudgetStatus, { label: string; cls: string }> = {
  idle: {
    label: 'Chưa có tải',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
  },
  nominal: {
    label: 'Ổn định',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
  },
  warning: {
    label: 'Cảnh báo (>= 80%)',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
  },
  overload: {
    label: 'Quá tải PoE',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
  },
  no_pse: {
    label: 'Chưa có Switch PSE',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
  }
};

function getUtilBarClass(status: PoeBudgetStatus): string {
  if (status === 'overload') return 'bg-rose-500';
  if (status === 'warning' || status === 'no_pse') return 'bg-amber-500';
  return 'bg-[#155EEF]';
}

export const PoeStatsPanel: React.FC<PoeStatsPanelProps> = ({
  project,
  searchQuery = '',
  floorFilter = 'all',
  minWatts = null,
  maxWatts = null,
  onSelectNode
}) => {
  const report = useMemo(
    () =>
      computeBomPoeReport(project, {
        floorId: floorFilter,
        searchQuery,
        minWatts,
        maxWatts
      }),
    [project, floorFilter, searchQuery, minWatts, maxWatts]
  );

  const [showPseSection, setShowPseSection] = useState(true);
  const { summary, switchBreakdown, devices, pseDevices } = report;
  const statusMeta = POE_STATUS_META[summary.status];
  const hasWattFilter = report.appliedMinWatts !== null || report.appliedMaxWatts !== null;
  const wattFilterLabel =
    report.appliedMinWatts !== null && report.appliedMaxWatts !== null
      ? `${report.appliedMinWatts}–${report.appliedMaxWatts} W`
      : report.appliedMinWatts !== null
      ? `>= ${report.appliedMinWatts} W`
      : report.appliedMaxWatts !== null
      ? `<= ${report.appliedMaxWatts} W`
      : '';

  return (
    <div className="p-4 sm:p-5 space-y-4">
      {/* 4-Card PoE Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20">
          <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold text-[#155EEF] dark:text-blue-400">
            <span>Tổng công suất tiêu thụ PoE</span>
            <Zap className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div
            data-testid="poe-total-consumption-watts"
            className="text-lg font-bold text-[#155EEF] dark:text-blue-300 font-mono tabular-nums mt-0.5"
          >
            {report.filteredTotalPoeWatts.toLocaleString('vi-VN')} W
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
            {devices.length} thiết bị tiêu thụ PoE (PD)
            {report.isFiltered && summary.totalPoeWatts !== report.filteredTotalPoeWatts
              ? ` · Toàn vùng: ${summary.totalPoeWatts} W`
              : ''}
          </div>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
          <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Tổng ngân sách nguồn PoE (PSE)</span>
            <BatteryCharging className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div
            data-testid="poe-total-budget-watts"
            className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-0.5"
          >
            {summary.totalPoeBudgetWatts.toLocaleString('vi-VN')} W
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {summary.pseDeviceCount} thiết bị cấp nguồn · Tiêu thụ {summary.totalPoeWatts.toLocaleString('vi-VN')} W
          </div>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Công suất PoE dự phòng
          </div>
          <div
            className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
              summary.headroomWatts < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {summary.headroomWatts > 0 ? '+' : ''}
            {summary.headroomWatts.toLocaleString('vi-VN')} W
          </div>
          <div className="mt-1">
            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${statusMeta.cls}`}>
              {statusMeta.label}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Tiêu thụ / Ngân sách PoE
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-0.5">
            <span className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {summary.utilizationPct !== null ? `${summary.utilizationPct}%` : '—'}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {summary.totalPoeWatts.toLocaleString('vi-VN')} / {summary.totalPoeBudgetWatts.toLocaleString('vi-VN')} W
            </span>
          </div>
          <div className="mt-1.5 w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getUtilBarClass(summary.status)}`}
              style={{
                width: `${
                  summary.utilizationPct !== null
                    ? Math.min(100, Math.max(summary.totalPoeWatts > 0 ? 3 : 0, summary.utilizationPct))
                    : 0
                }%`
              }}
            />
          </div>
        </div>
      </div>

      {/* Category Distribution Strip */}
      {summary.byCategory.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {summary.byCategory.map(cat => (
            <div
              key={cat.key}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {cat.label}
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {cat.count} TB ·{' '}
                  <strong className="text-[#155EEF] dark:text-blue-400">{cat.totalWatts} W</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#155EEF]"
                    style={{ width: `${Math.max(4, cat.percentage)}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 w-9 text-right">
                  {cat.percentage}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Warning Notice if overload or unassigned */}
      {(summary.status === 'overload' || switchBreakdown.unassignedPds.length > 0) && (
        <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {summary.status === 'overload'
                ? `Tổng phụ tải PoE (${summary.totalPoeWatts} W) đang vượt tổng công suất cấp nguồn PoE (${summary.totalPoeBudgetWatts} W). `
                : ''}
              {switchBreakdown.unassignedPds.length > 0
                ? `${switchBreakdown.unassignedPds.length} thiết bị PoE (${switchBreakdown.unassignedWatts} W) chưa nối dây tới Switch cấp nguồn.`
                : ''}
            </span>
          </div>
        </div>
      )}

      {/* Main Table: Powered Devices (PD) */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            <PlugZap className="w-4 h-4 text-[#155EEF] shrink-0" />
            <span>Danh sách thiết bị tiêu thụ PoE (PD) ({devices.length})</span>
            {hasWattFilter && (
              <span className="px-2 py-0.5 rounded bg-blue-100 text-[#155EEF] dark:bg-blue-950/60 dark:text-blue-300 text-[11px] font-mono font-semibold">
                {wattFilterLabel}
              </span>
            )}
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-[#155EEF] dark:text-blue-400">
            Tổng tiêu thụ: {report.filteredTotalPoeWatts.toLocaleString('vi-VN')} W
          </span>
        </div>

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-3 w-12 text-center">STT</th>
              <th className="py-2.5 px-3">Thiết bị</th>
              <th className="py-2.5 px-3">Loại</th>
              <th className="py-2.5 px-3">Hãng / Model</th>
              <th className="py-2.5 px-3">Địa chỉ IP</th>
              <th className="py-2.5 px-3">Tầng / Tủ Rack</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Chuẩn PoE</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Nguồn định mức</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Công suất PoE (W)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
            {devices.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
                  {report.isFiltered
                    ? 'Không tìm thấy thiết bị PoE nào khớp bộ lọc hiện tại.'
                    : 'Chưa có thiết bị tiêu thụ PoE (Camera IP, Wi-Fi AP hoặc thiết bị hỗ trợ PoE) trong dự án.'}
                </td>
              </tr>
            ) : (
              devices.map((dev, idx) => (
                <tr key={dev.assetId} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {dev.nodeId && onSelectNode ? (
                      <button
                        type="button"
                        onClick={() => onSelectNode(dev.nodeId!)}
                        className="inline-flex items-center gap-1 text-left hover:text-[#155EEF] dark:hover:text-blue-400 hover:underline"
                        title="Chọn thiết bị trên bản vẽ"
                      >
                        <span>{dev.name}</span>
                        <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                      </button>
                    ) : (
                      <span>{dev.name}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {dev.categoryLabel}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{dev.vendor}</span>
                    {dev.model ? (
                      <span className="text-slate-400 dark:text-slate-500"> · {dev.model}</span>
                    ) : null}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {dev.ipAddress || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                    <div className="truncate max-w-[180px]">{dev.floorName}</div>
                    {dev.rackName && (
                      <div className="text-[10px] font-mono text-slate-400">{dev.rackName}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-[#155EEF] dark:bg-blue-950/60 dark:text-blue-300 font-mono text-[11px] font-semibold">
                      {dev.poeStandardLabel}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {dev.sourceLabel}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#155EEF] dark:text-blue-400 whitespace-nowrap">
                    {dev.watts.toLocaleString('vi-VN')} W
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {devices.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-bold">
                <td colSpan={8} className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-200">
                  Tổng công suất tiêu thụ PoE ({devices.length} thiết bị)
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#155EEF] dark:text-blue-300 whitespace-nowrap">
                  {report.filteredTotalPoeWatts.toLocaleString('vi-VN')} W
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Collapsible PSE Suppliers (PoE Switches / NVRs) */}
      {pseDevices.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowPseSection(v => !v)}
            aria-expanded={showPseSection}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Server className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Thiết bị cấp nguồn PoE (PSE / Switch PoE) ({pseDevices.length})</span>
            </span>
            <span className="flex items-center gap-2 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
              <span>Tổng ngân sách: {report.filteredTotalBudgetWatts.toLocaleString('vi-VN')} W</span>
              {showPseSection ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
            </span>
          </button>

          {showPseSection && (
            <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2 px-3">Thiết bị cấp nguồn</th>
                    <th className="py-2 px-3">Loại / Model</th>
                    <th className="py-2 px-3">Tầng / Tủ Rack</th>
                    <th className="py-2 px-3 text-right">Cổng PoE</th>
                    <th className="py-2 px-3 text-right">TB đang cấp</th>
                    <th className="py-2 px-3 text-right">Đã cấp (W)</th>
                    <th className="py-2 px-3 text-right">Ngân sách (W)</th>
                    <th className="py-2 px-3 w-32">Tải PoE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {pseDevices.map(pse => {
                    const pseStatus = POE_STATUS_META[pse.status];
                    return (
                      <tr key={pse.assetId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                          {pse.nodeId && onSelectNode ? (
                            <button
                              type="button"
                              onClick={() => onSelectNode(pse.nodeId!)}
                              className="inline-flex items-center gap-1 text-left hover:text-[#155EEF] dark:hover:text-blue-400 hover:underline"
                            >
                              <span>{pse.name}</span>
                              <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                            </button>
                          ) : (
                            <span>{pse.name}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                          {pse.categoryLabel}
                          {pse.model ? ` · ${pse.model}` : ''}
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                          {pse.floorName}
                          {pse.rackName ? ` · ${pse.rackName}` : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {pse.poePortCount || '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {pse.connectedPdCount}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#155EEF] dark:text-blue-400">
                          {pse.consumedWatts.toLocaleString('vi-VN')} W
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {pse.budgetWatts.toLocaleString('vi-VN')} W
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-1">
                            <span className={`px-1 py-0.2 rounded font-semibold ${pseStatus.cls}`}>
                              {pse.utilizationPct !== null ? `${pse.utilizationPct}%` : '—'}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getUtilBarClass(pse.status)}`}
                              style={{
                                width: `${
                                  pse.utilizationPct !== null
                                    ? Math.min(100, Math.max(pse.consumedWatts > 0 ? 4 : 0, pse.utilizationPct))
                                    : 0
                                }%`
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

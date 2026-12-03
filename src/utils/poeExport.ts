import { ProjectState } from '../types/infrastructure';
import {
  BomPoeReport,
  BomPoeReportOptions,
  computeBomPoeReport,
  POE_BUDGET_STATUS_LABELS
} from './poeCalculator';
import { escapeBomCsvCell } from './bomCsvExporter';
import { sanitizeArchiveBaseName } from './handoverBundle';
import { trackExport } from '../services/tracker';

export interface PoeCsvResult {
  csv: string;
  csvWithBom: string;
  filename: string;
  report: BomPoeReport;
}

function formatCsvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map(escapeBomCsvCell).join(',');
}

export function describePoeReportFilterScope(
  project: ProjectState,
  options?: BomPoeReportOptions
): string {
  const parts: string[] = [];
  if (options?.floorId && options.floorId !== 'all') {
    const floorName = project.floors.find(f => f.id === options.floorId)?.name || options.floorId;
    parts.push(`Tầng: ${floorName}`);
  } else {
    parts.push('Tất cả các tầng');
  }

  const search = (options?.searchQuery || '').trim();
  if (search) {
    parts.push(`Tìm kiếm: "${search}"`);
  }

  const hasMin = typeof options?.minWatts === 'number' && Number.isFinite(options.minWatts) && options.minWatts >= 0;
  const hasMax = typeof options?.maxWatts === 'number' && Number.isFinite(options.maxWatts) && options.maxWatts >= 0;
  if (hasMin && hasMax) {
    parts.push(`Công suất: ${options!.minWatts}–${options!.maxWatts} W`);
  } else if (hasMin) {
    parts.push(`Công suất >= ${options!.minWatts} W`);
  } else if (hasMax) {
    parts.push(`Công suất <= ${options!.maxWatts} W`);
  }

  return parts.join(' | ');
}

/**
 * Builds a structured UTF-8 BOM CSV report for PoE power consumption (PD) and PSE budget allocation.
 */
export function buildPoeStatsCsvContent(
  project: ProjectState,
  options?: BomPoeReportOptions,
  exportedAtIso?: string
): PoeCsvResult {
  const report = computeBomPoeReport(project, options);
  const { summary, devices, pseDevices } = report;
  const lines: string[] = [];
  const exportedStamp = exportedAtIso || new Date().toLocaleString('vi-VN');
  const filterScope = describePoeReportFilterScope(project, options);

  // Summary Header Block
  lines.push(formatCsvRow(['BÁO CÁO THỐNG KÊ TIÊU THỤ NĂNG LƯỢNG PoE', project.name || 'HACHIHI Project']));
  lines.push(formatCsvRow(['Thời gian xuất', exportedStamp]));
  lines.push(formatCsvRow(['Phạm vi / Bộ lọc', filterScope]));
  lines.push(formatCsvRow(['Tổng công suất tiêu thụ PoE (đang lọc) (W)', report.filteredTotalPoeWatts]));
  lines.push(formatCsvRow(['Tổng công suất tiêu thụ PoE (vùng tầng) (W)', summary.totalPoeWatts]));
  lines.push(formatCsvRow(['Tổng ngân sách nguồn PoE (PSE) (W)', summary.totalPoeBudgetWatts]));
  lines.push(formatCsvRow(['Công suất PoE dự phòng (W)', summary.headroomWatts]));
  lines.push(
    formatCsvRow([
      'Mức sử dụng PoE (%)',
      summary.utilizationPct !== null ? `${summary.utilizationPct}%` : '—'
    ])
  );
  lines.push(formatCsvRow(['Trạng thái tải PoE', POE_BUDGET_STATUS_LABELS[summary.status]]));
  lines.push('');

  // Powered Devices (PD) Table
  lines.push(formatCsvRow(['DANH SÁCH THIẾT BỊ TIÊU THỤ PoE (PD)']));
  lines.push(
    formatCsvRow([
      'STT',
      'Tên thiết bị',
      'Loại',
      'Hãng sản xuất',
      'Model',
      'Địa chỉ IP',
      'Tầng',
      'Tủ Rack',
      'Chuẩn PoE',
      'Nguồn định mức',
      'Số cổng PoE',
      'Công suất PoE (W)'
    ])
  );

  if (devices.length === 0) {
    lines.push(formatCsvRow(['—', 'Không có thiết bị tiêu thụ PoE phù hợp bộ lọc hiện tại']));
  } else {
    devices.forEach((dev, idx) => {
      lines.push(
        formatCsvRow([
          idx + 1,
          dev.name,
          dev.categoryLabel,
          dev.vendor,
          dev.model || '—',
          dev.ipAddress || '—',
          dev.floorName,
          dev.rackName || '—',
          dev.poeStandardLabel,
          dev.sourceLabel,
          dev.poePortCount,
          dev.watts
        ])
      );
    });
    lines.push(
      formatCsvRow([
        '',
        `TỔNG CÔNG SUẤT TIÊU THỤ PoE (${devices.length} thiết bị)`,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        report.filteredTotalPoeWatts
      ])
    );
  }

  // PSE Suppliers Table
  if (pseDevices.length > 0) {
    lines.push('');
    lines.push(formatCsvRow(['THIẾT BỊ CẤP NGUỒN PoE (PSE / SWITCH / NVR)']));
    lines.push(
      formatCsvRow([
        'STT',
        'Thiết bị cấp nguồn',
        'Loại',
        'Hãng sản xuất',
        'Model',
        'Địa chỉ IP',
        'Tầng',
        'Tủ Rack',
        'Số cổng PoE',
        'TB đang cấp',
        'Đã cấp (W)',
        'Ngân sách (W)',
        'Dự phòng (W)',
        'Mức tải (%)',
        'Trạng thái'
      ])
    );

    pseDevices.forEach((pse, idx) => {
      lines.push(
        formatCsvRow([
          idx + 1,
          pse.name,
          pse.categoryLabel,
          pse.vendor,
          pse.model || '—',
          pse.ipAddress || '—',
          pse.floorName,
          pse.rackName || '—',
          pse.poePortCount || 0,
          pse.connectedPdCount,
          pse.consumedWatts,
          pse.budgetWatts,
          pse.headroomWatts,
          pse.utilizationPct !== null ? `${pse.utilizationPct}%` : '—',
          POE_BUDGET_STATUS_LABELS[pse.status]
        ])
      );
    });

    const totalPseConsumed = Math.round(pseDevices.reduce((s, p) => s + p.consumedWatts, 0) * 10) / 10;
    const totalPseHeadroom = Math.round((report.filteredTotalBudgetWatts - totalPseConsumed) * 10) / 10;
    lines.push(
      formatCsvRow([
        '',
        `TỔNG NGUỒN CẤP PoE (${pseDevices.length} thiết bị)`,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        totalPseConsumed,
        report.filteredTotalBudgetWatts,
        totalPseHeadroom,
        '',
        ''
      ])
    );
  }

  const csv = lines.join('\r\n');
  const baseName = sanitizeArchiveBaseName(project.name || 'HACHIHI_Project');

  return {
    csv,
    csvWithBom: `\uFEFF${csv}`,
    filename: `${baseName}_PoE_Statistics.csv`,
    report
  };
}

/**
 * Generates and downloads a UTF-8 BOM CSV file of the PoE power consumption report.
 */
export function exportPoeStatsCsv(
  project: ProjectState,
  options?: BomPoeReportOptions
): { filename: string; report: BomPoeReport } {
  const result = buildPoeStatsCsvContent(project, options);
  const blob = new Blob([result.csvWithBom], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = result.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  trackExport('poe_csv');
  return {
    filename: result.filename,
    report: result.report
  };
}

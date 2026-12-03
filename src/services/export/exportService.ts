import type { ProjectState } from '../../types/infrastructure';
import {
  ExportBundleConfig,
  ExportContentScope,
  ExportDxfOptions,
  ExportFloorLayerMap,
  ExportFloorMetadata,
  ExportFloorScope,
  ExportFloorSummary,
  ExportHtmlViewerConfig,
  ExportPdfConfig,
  ExportPngConfig,
  PdfViewportTransformConfig,
  PdfViewportTransformResult,
  SerializedHachihiProjectData,
  sanitizeExportBaseName,
  triggerBlobDownload
} from './exportTypes';

import { scanProjectFloors, serializeFloorContext, buildFloorNavigationBarHtml } from './floorContext';
export { scanProjectFloors, serializeFloorContext, buildFloorNavigationBarHtml, injectFloorNavigationIntoHtml } from './floorContext';
import { generateSharedHtmlViewerString } from './sharedHtmlExport';

export const ExportService = {
  scanProjectFloors(project: ProjectState, floorScope: ExportFloorScope = 'all'): ExportFloorMetadata {
    return scanProjectFloors(project, floorScope);
  },

  getFloorMetadata(project: ProjectState, floorScope: ExportFloorScope = 'all'): ExportFloorMetadata {
    return scanProjectFloors(project, floorScope);
  },

  serializeFloorContext(
    project: ProjectState,
    floorScope: ExportFloorScope = 'all'
  ): SerializedHachihiProjectData {
    return serializeFloorContext(project, floorScope);
  },

  buildFloorNavigationHtml(
    project: ProjectState,
    floorScope: ExportFloorScope = 'all'
  ): string {
    const meta = scanProjectFloors(project, floorScope);
    return buildFloorNavigationBarHtml(meta, meta.resolvedFloorId);
  },

  async exportPng(project: ProjectState, config: ExportPngConfig) {
    const { runExportPng } = await import('./exportPng');
    return runExportPng(project, config);
  },

  async exportSvg(
    project: ProjectState,
    contentScope: ExportContentScope = '2d',
    floorScope: ExportFloorScope = 'all'
  ) {
    const { runExportSvg } = await import('./exportSvg');
    return runExportSvg(project, contentScope, floorScope);
  },

  async exportDxf(
    project: ProjectState,
    contentScope: ExportContentScope = '2d',
    floorScope: ExportFloorScope = 'all',
    options?: ExportDxfOptions
  ) {
    const { runExportDxf } = await import('./exportDxf');
    return runExportDxf(project, contentScope, floorScope, options);
  },

  async computePdfViewportTransform(
    project: ProjectState,
    config?: PdfViewportTransformConfig
  ): Promise<PdfViewportTransformResult> {
    const [{ computePureDiagramBounds }, { computeA4ScaleMetrics, computePdfViewportFitScale }, { computeSmartFitExtents }] =
      await Promise.all([
        import('../../utils/svgExport'),
        import('../../utils/pdfScale'),
        import('../../cad/geometry/CADBounds')
      ]);

    const paperSize = config?.paperSize || 'A4';
    const orientation = config?.orientation || 'landscape';
    const autoFit = config?.autoFit ?? true;
    const includeLegendPanel = config?.includeLegendPanel ?? true;

    let boundingBox: { minX: number; minY: number; width: number; height: number };
    if (config?.cadDocument) {
      const ext = computeSmartFitExtents(config.cadDocument);
      boundingBox = {
        minX: ext.minX,
        minY: ext.minY,
        width: Math.max(1, ext.maxX - ext.minX),
        height: Math.max(1, ext.maxY - ext.minY)
      };
    } else {
      const floorScopeId =
        config?.floorScope === 'active'
          ? project.activeFloorId
          : config?.floorScope === 'all' || !config?.floorScope
            ? '__ALL__'
            : config.floorScope;
      boundingBox = computePureDiagramBounds(project, { floorScopeId });
    }

    const scaleMatch = config?.drawingScale?.match(/1\s*:\s*(\d+(?:\.\d+)?)/);
    const targetScaleDenominator = scaleMatch ? Number(scaleMatch[1]) : undefined;
    const metrics = computeA4ScaleMetrics(boundingBox, project.settings.scale, orientation, {
      includeLegendPanel,
      paperSize,
      autoFit,
      targetScaleDenominator,
      margins: config?.margins
    });

    const transform = computePdfViewportFitScale(
      boundingBox.width,
      boundingBox.height,
      metrics.drawAreaWidthMm,
      metrics.drawAreaHeightMm,
      {
        autoFit,
        paddingMm: 2,
        targetScaleDenominator,
        pxPerMeter: project.settings.scale
      }
    );

    return {
      boundingBox,
      viewportMm: {
        width: metrics.drawAreaWidthMm,
        height: metrics.drawAreaHeightMm
      },
      transform,
      marginsMm: metrics.marginsMm,
      scaleRatioLabel: metrics.scaleRatioLabel,
      autoFit
    };
  },

  async exportPdf(project: ProjectState, config: ExportPdfConfig) {
    const { runExportPdf } = await import('./exportPdf');
    return runExportPdf(project, config);
  },

  async exportBundle(project: ProjectState, config: ExportBundleConfig) {
    const { runExportBundle } = await import('./exportBundle');
    return runExportBundle(project, config);
  },

  async generateHtmlViewerString(
    project: ProjectState,
    options?: ExportHtmlViewerConfig
  ): Promise<string> {
    return generateSharedHtmlViewerString(project, options);
  },

  async exportHtmlViewer(project: ProjectState, options?: ExportHtmlViewerConfig) {
    const html = await this.generateHtmlViewerString(project, options);
    const baseName = sanitizeExportBaseName(project.name);
    const suffix = options?.contentScope === '3d' ? '_3D_Viewer.html' : '_Viewer.html';
    const filename = `${baseName}${suffix}`;
    triggerBlobDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), filename);
    const { trackExport } = await import('../../services/tracker');
    trackExport(`html:${options?.contentScope || '2d'}`);
    return { filename };
  }
};

export * from './exportTypes';

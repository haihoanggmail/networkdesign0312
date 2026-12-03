import type { ProjectState } from '../../types/infrastructure';
import type { ExportHtmlViewerConfig } from './exportTypes';
import { recalculateAutoCableLengths } from '../../utils/cableRouting';
import { injectFloorNavigationIntoHtml } from './floorContext';
import { generateStandaloneViewerHtmlAsync } from '../../utils/htmlViewerExporter';
/** Shared browser/server export path; independent of PDF, Excel and CAD exporters. */
export async function generateSharedHtmlViewerString(project: ProjectState, options?: ExportHtmlViewerConfig): Promise<string> {
  const normalized = recalculateAutoCableLengths(project);
  const html = await generateStandaloneViewerHtmlAsync(normalized, options);
  return injectFloorNavigationIntoHtml(html,normalized,options?.floorScope ?? 'all');
}

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  validateManifestInput,
  validatePreviewBuffer,
  validateProjectStrict,
  validateTemplateSlug
} from '../src/server/admin/templateValidation';

export interface BuiltTemplateStats {
  nodes: number;
  assets: number;
  racks: number;
  cables: number;
  floors: number;
}

export interface BuiltTemplateCatalogEntry {
  id: string;
  slug: string;
  name: string;
  category: string;
  mode: string;
  badge: string;
  version: string;
  updatedAt: string;
  author: string;
  description: string;
  highlights: string[];
  tags: string[];
  projectUrl: string;
  previewUrl: string | null;
  hasProjectData: boolean;
  stats?: BuiltTemplateStats;
  validationError?: string;
  previewError?: string;
}

export interface BuiltTemplateCatalogFile {
  schemaVersion: number;
  generatedAt: string;
  totalTemplates: number;
  categories: string[];
  templates: BuiltTemplateCatalogEntry[];
  buildErrors?: Array<{ folder: string; message: string }>;
}

const PREVIEW_CANDIDATES = ['preview.webp', 'preview.png', 'preview.jpg', 'preview.jpeg', 'preview.svg'];

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function resolveSafeSubpath(folderDir: string, relativeName: string): string | null {
  const cleaned = relativeName.trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || path.isAbsolute(cleaned)) return null;
  const resolved = path.resolve(folderDir, cleaned);
  if (!resolved.startsWith(folderDir + path.sep) && resolved !== folderDir) return null;
  return resolved;
}

function validateProjectFile(projectPath: string): {
  ok: boolean;
  error?: string;
  stats?: BuiltTemplateStats;
} {
  if (!fs.existsSync(projectPath)) {
    return { ok: false, error: `Không tìm thấy tệp dữ liệu ${path.basename(projectPath)}.` };
  }
  let rawText = '';
  try {
    rawText = fs.readFileSync(projectPath, 'utf8');
  } catch {
    return { ok: false, error: `Không đọc được tệp ${path.basename(projectPath)}.` };
  }
  const checked = validateProjectStrict(rawText);
  if (!checked.ok) {
    return { ok: false, error: checked.error };
  }
  return {
    ok: true,
    stats: checked.stats
  };
}

export function buildTemplateCatalogFromDir(
  templatesRootDir: string,
  options?: { urlPrefix?: string; writeOutput?: boolean; outputFilePath?: string }
): BuiltTemplateCatalogFile {
  const urlPrefix = (options?.urlPrefix || '/templates').replace(/\/+$/, '');
  const writeOutput = options?.writeOutput !== false;
  const outputPath = options?.outputFilePath || path.join(templatesRootDir, 'catalog.json');

  const templates: BuiltTemplateCatalogEntry[] = [];
  const buildErrors: Array<{ folder: string; message: string }> = [];

  if (!fs.existsSync(templatesRootDir)) {
    if (writeOutput) {
      fs.mkdirSync(templatesRootDir, { recursive: true });
    }
  } else {
    const dirEntries = fs
      .readdirSync(templatesRootDir, { withFileTypes: true })
      .filter(d => d.isDirectory() && !d.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

    for (const dirent of dirEntries) {
      const folderName = dirent.name;
      const folderDir = path.join(templatesRootDir, folderName);
      const manifestPath = path.join(folderDir, 'template.json');

      const slugCheck = validateTemplateSlug(folderName);
      if (!slugCheck.ok) {
        buildErrors.push({ folder: folderName, message: slugCheck.error });
        continue;
      }

      if (!fs.existsSync(manifestPath)) {
        buildErrors.push({
          folder: folderName,
          message: 'Thiếu tệp template.json trong thư mục mẫu.'
        });
        continue;
      }

      let manifestRaw: unknown;
      try {
        manifestRaw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      } catch {
        const msg = 'Tệp template.json không đúng định dạng JSON.';
        buildErrors.push({ folder: folderName, message: msg });
        templates.push({
          id: `broken_${folderName}`,
          slug: folderName,
          name: folderName,
          category: 'Khác',
          mode: 'topology',
          badge: 'Lỗi Manifest',
          version: '0.0.0',
          updatedAt: new Date().toISOString().slice(0, 10),
          author: 'HACHIHI',
          description: msg,
          highlights: [],
          tags: [],
          projectUrl: '',
          previewUrl: null,
          hasProjectData: false,
          validationError: msg
        });
        continue;
      }

      if (!isPlainRecord(manifestRaw)) {
        const msg = 'template.json phải là đối tượng JSON.';
        buildErrors.push({ folder: folderName, message: msg });
        continue;
      }

      const manifestStat = fs.statSync(manifestPath);
      const manifestForValidation: Record<string, unknown> = {
        ...manifestRaw,
        updatedAt:
          typeof manifestRaw.updatedAt === 'string' && manifestRaw.updatedAt.trim()
            ? manifestRaw.updatedAt.trim()
            : manifestStat.mtime.toISOString().slice(0, 10)
      };

      const manifestCheck = validateManifestInput(manifestForValidation, folderName);
      let manifestError: string | undefined;
      if (!manifestCheck.ok) {
        manifestError = manifestCheck.error;
        buildErrors.push({ folder: folderName, message: manifestCheck.error });
      }

      const id = manifestCheck.ok
        ? manifestCheck.manifest.id
        : typeof manifestRaw.id === 'string' && manifestRaw.id.trim()
        ? manifestRaw.id.trim()
        : folderName;
      const name = manifestCheck.ok
        ? manifestCheck.manifest.name
        : typeof manifestRaw.name === 'string' && manifestRaw.name.trim()
        ? manifestRaw.name.trim()
        : folderName;
      const category = manifestCheck.ok ? manifestCheck.manifest.category : 'Khác';
      const mode = manifestCheck.ok ? manifestCheck.manifest.mode : 'topology';
      const badge = manifestCheck.ok ? manifestCheck.manifest.badge : category;
      const version = manifestCheck.ok ? manifestCheck.manifest.version : '1.0.0';
      const author = manifestCheck.ok ? manifestCheck.manifest.author : 'HACHIHI';
      const description = manifestCheck.ok ? manifestCheck.manifest.description : '';
      const highlights = manifestCheck.ok ? manifestCheck.manifest.highlights : [];
      const tags = manifestCheck.ok ? manifestCheck.manifest.tags : [];
      const updatedAt = manifestCheck.ok
        ? manifestCheck.manifest.updatedAt
        : manifestStat.mtime.toISOString().slice(0, 10);

      const projectFileName =
        typeof manifestRaw.projectFile === 'string' && manifestRaw.projectFile.trim()
          ? manifestRaw.projectFile.trim()
          : 'project.json';
      const resolvedProjectPath = resolveSafeSubpath(folderDir, projectFileName);
      const projectCheck = resolvedProjectPath
        ? validateProjectFile(resolvedProjectPath)
        : { ok: false, error: 'Đường dẫn projectFile không hợp lệ.' };

      if (!projectCheck.ok && projectCheck.error) {
        buildErrors.push({ folder: folderName, message: projectCheck.error });
      }

      // Resolve & validate preview file (explicit preview field or auto-detect preview.webp/png/jpg/svg)
      let previewUrl: string | null = null;
      let previewError: string | undefined;
      const requestedPreview =
        typeof manifestRaw.preview === 'string' && manifestRaw.preview.trim()
          ? manifestRaw.preview.trim()
          : '';

      const tryValidateCandidate = (
        relName: string
      ): { validUrl: string | null; error?: string } => {
        const candPath = resolveSafeSubpath(folderDir, relName);
        if (!candPath || !fs.existsSync(candPath)) {
          return { validUrl: null };
        }
        try {
          const buf = fs.readFileSync(candPath);
          const prevRes = validatePreviewBuffer(relName, buf);
          if (!prevRes.ok) {
            return { validUrl: null, error: prevRes.error };
          }
          return {
            validUrl: `${urlPrefix}/${encodeURIComponent(folderName)}/${relName
              .split('/')
              .map(encodeURIComponent)
              .join('/')}`
          };
        } catch {
          return { validUrl: null, error: `Không đọc được tệp xem trước (${relName}).` };
        }
      };

      if (requestedPreview) {
        const direct = tryValidateCandidate(requestedPreview);
        if (direct.validUrl) {
          previewUrl = direct.validUrl;
        } else if (direct.error) {
          previewError = direct.error;
          buildErrors.push({ folder: folderName, message: previewError });
        } else {
          let foundFallback = false;
          for (const cand of PREVIEW_CANDIDATES) {
            const fb = tryValidateCandidate(cand);
            if (fb.validUrl) {
              previewUrl = fb.validUrl;
              foundFallback = true;
              break;
            }
          }
          if (!foundFallback) {
            previewError = `Không tìm thấy ảnh xem trước (${requestedPreview}).`;
            buildErrors.push({ folder: folderName, message: previewError });
          }
        }
      } else {
        for (const cand of PREVIEW_CANDIDATES) {
          const detected = tryValidateCandidate(cand);
          if (detected.validUrl) {
            previewUrl = detected.validUrl;
            break;
          }
          if (detected.error && !previewError) {
            previewError = detected.error;
          }
        }
        if (previewError) {
          buildErrors.push({ folder: folderName, message: previewError });
        }
      }

      const combinedValidationError = manifestError || (projectCheck.ok ? undefined : projectCheck.error);
      const hasProjectData = Boolean(projectCheck.ok && !manifestError);

      templates.push({
        id,
        slug: folderName,
        name,
        category,
        mode,
        badge,
        version,
        updatedAt,
        author,
        description,
        highlights,
        tags,
        projectUrl: hasProjectData
          ? `${urlPrefix}/${encodeURIComponent(folderName)}/${projectFileName
              .split('/')
              .map(encodeURIComponent)
              .join('/')}`
          : '',
        previewUrl,
        hasProjectData,
        ...(projectCheck.stats ? { stats: projectCheck.stats } : {}),
        ...(combinedValidationError ? { validationError: combinedValidationError } : {}),
        ...(previewError ? { previewError } : {})
      });
    }
  }

  const categories = Array.from(new Set(templates.map(t => t.category).filter(Boolean)));
  const catalog: BuiltTemplateCatalogFile = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    totalTemplates: templates.length,
    categories,
    templates,
    ...(buildErrors.length > 0 ? { buildErrors } : {})
  };

  if (writeOutput) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  }

  return catalog;
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  const templatesDir = path.resolve(process.cwd(), 'public', 'templates');
  const catalog = buildTemplateCatalogFromDir(templatesDir);
  const errorCount = catalog.buildErrors?.length || 0;
  console.log(
    `[templates] Built catalog.json: ${catalog.totalTemplates} templates across ${catalog.categories.length} categories` +
      (errorCount > 0 ? ` (${errorCount} per-template warnings)` : '')
  );
}

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildTemplateCatalogFromDir } from './build-template-catalog';
import { validateProjectStrict, validateTemplateSlug } from '../src/server/admin/templateValidation';

export interface ValidateTemplatesReport {
  ok: boolean;
  totalTemplates: number;
  checkedSlugs: string[];
  errors: string[];
  warnings: string[];
}

export function validateTemplatesDirectory(
  templatesRootDir: string,
  options?: { minTemplates?: number; verifyCatalogSync?: boolean }
): ValidateTemplatesReport {
  const minTemplates = options?.minTemplates ?? 1;
  const verifyCatalogSync = options?.verifyCatalogSync ?? true;
  const errors: string[] = [];
  const warnings: string[] = [];
  const checkedSlugs: string[] = [];

  if (!fs.existsSync(templatesRootDir)) {
    return {
      ok: false,
      totalTemplates: 0,
      checkedSlugs: [],
      errors: [`Không tìm thấy thư mục templates: ${templatesRootDir}`],
      warnings: []
    };
  }

  const freshCatalog = buildTemplateCatalogFromDir(templatesRootDir, { writeOutput: false });

  if (freshCatalog.totalTemplates < minTemplates) {
    errors.push(
      `Số lượng template (${freshCatalog.totalTemplates}) nhỏ hơn mức tối thiểu (${minTemplates}).`
    );
  }

  if (freshCatalog.buildErrors && freshCatalog.buildErrors.length > 0) {
    for (const err of freshCatalog.buildErrors) {
      errors.push(`[${err.folder}] ${err.message}`);
    }
  }

  const seenIds = new Map<string, string>();
  const seenSlugs = new Set<string>();

  for (const entry of freshCatalog.templates) {
    checkedSlugs.push(entry.slug);
    const slugCheck = validateTemplateSlug(entry.slug);
    if (!slugCheck.ok) {
      errors.push(`[${entry.slug}] ${slugCheck.error}`);
    }
    if (seenSlugs.has(entry.slug)) {
      errors.push(`[${entry.slug}] Trùng slug thư mục template.`);
    }
    seenSlugs.add(entry.slug);

    const prevSlugForId = seenIds.get(entry.id);
    if (prevSlugForId) {
      errors.push(`[${entry.slug}] Trùng ID "${entry.id}" với mẫu "${prevSlugForId}".`);
    } else {
      seenIds.set(entry.id, entry.slug);
    }

    if (!entry.hasProjectData || entry.validationError) {
      errors.push(`[${entry.slug}] project.json lỗi: ${entry.validationError || 'Không có dữ liệu hợp lệ'}`);
    }
    if (!entry.previewUrl || entry.previewError) {
      errors.push(`[${entry.slug}] Ảnh preview lỗi: ${entry.previewError || 'Thiếu tệp preview hợp lệ'}`);
    }
    if (!entry.stats || entry.stats.nodes < 1 || entry.stats.assets < 1) {
      errors.push(`[${entry.slug}] Mẫu phải có ít nhất 1 thiết bị (asset) và 1 nút sơ đồ (node).`);
    }

    const projectPath = path.join(templatesRootDir, entry.slug, 'project.json');
    if (fs.existsSync(projectPath)) {
      const strict = validateProjectStrict(fs.readFileSync(projectPath, 'utf8'));
      if (!strict.ok) {
        for (const msg of strict.errors) {
          errors.push(`[${entry.slug}] ${msg}`);
        }
      } else {
        for (const w of strict.warnings) {
          warnings.push(`[${entry.slug}] ${w}`);
        }
      }
    }
  }

  if (verifyCatalogSync) {
    const catalogPath = path.join(templatesRootDir, 'catalog.json');
    if (!fs.existsSync(catalogPath)) {
      errors.push('Thiếu tệp public/templates/catalog.json. Hãy chạy npm run templates:build.');
    } else {
      try {
        const diskCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as {
          totalTemplates?: number;
          categories?: string[];
          templates?: unknown[];
        };
        const normalizeEntries = (items: unknown[]) =>
          items.map(item => {
            if (!item || typeof item !== 'object') return item;
            return item;
          });
        const diskSerialized = JSON.stringify({
          totalTemplates: diskCatalog.totalTemplates,
          categories: diskCatalog.categories,
          templates: normalizeEntries(Array.isArray(diskCatalog.templates) ? diskCatalog.templates : [])
        });
        const freshSerialized = JSON.stringify({
          totalTemplates: freshCatalog.totalTemplates,
          categories: freshCatalog.categories,
          templates: normalizeEntries(freshCatalog.templates)
        });
        if (diskSerialized !== freshSerialized) {
          errors.push(
            'Tệp public/templates/catalog.json đang lệch so với thư mục templates. Hãy chạy npm run templates:build.'
          );
        }
      } catch {
        errors.push('Tệp public/templates/catalog.json không phải JSON hợp lệ.');
      }
    }
  }

  return {
    ok: errors.length === 0,
    totalTemplates: freshCatalog.totalTemplates,
    checkedSlugs,
    errors: Array.from(new Set(errors)),
    warnings: Array.from(new Set(warnings))
  };
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  const templatesDir = path.resolve(process.cwd(), 'public', 'templates');
  const report = validateTemplatesDirectory(templatesDir, {
    minTemplates: 15,
    verifyCatalogSync: true
  });
  if (report.warnings.length > 0) {
    console.warn(`[templates:validate] ${report.warnings.length} warnings:`);
    for (const w of report.warnings) console.warn(`  - ${w}`);
  }
  if (!report.ok) {
    console.error(`[templates:validate] FAILED with ${report.errors.length} error(s):`);
    for (const err of report.errors) console.error(`  x ${err}`);
    process.exit(1);
  }
  console.log(
    `[templates:validate] PASSED: ${report.totalTemplates} templates validated (${report.checkedSlugs.join(', ')})`
  );
}

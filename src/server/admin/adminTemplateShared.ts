import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildTemplateCatalogFromDir,
  type BuiltTemplateCatalogEntry,
  type BuiltTemplateCatalogFile,
  type BuiltTemplateStats
} from '../../../scripts/build-template-catalog';
import type { ProjectState } from '../../types/infrastructure';
import type { HeaderMap } from '../chatTypes';
import {
  getGitHubRepoConfig,
  listGitHubDirectoryTree,
  readGitHubBlobBuffer,
  type GitHubRepoConfig
} from './githubRepoSync';
import type {
  AdminStorageMode,
  AdminTemplateManifestInput
} from './adminTypes';
import {
  buildCatalogEntryFromTemplate,
  buildSortedCatalogObject,
  pathSafePreviewFilename,
  validateAndNormalizeProjectJson,
  validateManifestInput
} from './templateValidation';

export interface AdminStaticAssetResponse {
  ok: boolean;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface AdminRequestInput {
  method?: string;
  headers: HeaderMap;
  body?: unknown;
  query?: Record<string, string | undefined>;
  remoteIp?: string;
  env?: Record<string, string | undefined>;
  templatesDir?: string;
  assetLoader?: (pathname: string) => Promise<AdminStaticAssetResponse | null>;
}

export const PREVIEW_CANDIDATES = ['preview.webp', 'preview.png', 'preview.jpg', 'preview.jpeg', 'preview.svg'];
export const MAX_LOCAL_REVISIONS_PER_SLUG = 25;
export const REVISION_ID_RE = /^[a-zA-Z0-9._-]{4,80}$/;

export function getTemplatesDir(input?: AdminRequestInput): string {
  return input?.templatesDir || path.resolve(process.cwd(), 'public', 'templates');
}

export function getHistoryRootDir(templatesDir: string): string {
  const defaultPublicDir = path.resolve(process.cwd(), 'public', 'templates');
  if (path.resolve(templatesDir) === defaultPublicDir) {
    return path.resolve(process.cwd(), '.template-history');
  }
  return path.join(templatesDir, '.template-history');
}

export function validateRevisionId(
  rawRevisionId: string
): { ok: true; revisionId: string } | { ok: false; error: string } {
  const clean = String(rawRevisionId || '').trim();
  if (!clean || !REVISION_ID_RE.test(clean) || clean.includes('..')) {
    return { ok: false, error: 'Mã phiên bản (revisionId) không hợp lệ.' };
  }
  return { ok: true, revisionId: clean };
}

export function resolveSafeRevisionDir(
  historyRoot: string,
  slug: string,
  revisionId?: string
): string | null {
  const slugDir = path.resolve(historyRoot, slug);
  if (!slugDir.startsWith(path.resolve(historyRoot) + path.sep)) return null;
  if (!revisionId) return slugDir;
  const revDir = path.resolve(slugDir, revisionId);
  if (!revDir.startsWith(slugDir + path.sep)) return null;
  return revDir;
}

export interface LocalSnapshotMeta {
  revisionId: string;
  timestamp: string;
  author: string;
  message: string;
  version?: string;
  manifestName?: string;
  previewFilename?: string;
  stats?: BuiltTemplateStats;
  contentHash?: string;
}

export function computeTemplateContentHash(
  manifestText: string,
  projectText: string,
  previewFilename: string | null,
  previewBuffer: Buffer | null
): string {
  const h = crypto.createHash('sha256');
  h.update(manifestText);
  h.update('\0');
  h.update(projectText);
  h.update('\0');
  h.update(previewFilename || '');
  if (previewBuffer) {
    h.update('\0');
    h.update(previewBuffer);
  }
  return h.digest('hex').slice(0, 16);
}

export function readExistingLocalFolderFiles(
  templatesDir: string,
  slug: string
): {
  manifestText: string;
  projectText: string;
  previewFilename: string | null;
  previewBuffer: Buffer | null;
  manifestObj: Record<string, unknown> | null;
  stats?: BuiltTemplateStats;
} | null {
  const folderDir = path.join(templatesDir, slug);
  const manifestPath = path.join(folderDir, 'template.json');
  const projectPath = path.join(folderDir, 'project.json');
  if (!fs.existsSync(manifestPath) || !fs.existsSync(projectPath)) return null;

  const manifestText = fs.readFileSync(manifestPath, 'utf8');
  const projectText = fs.readFileSync(projectPath, 'utf8');

  let manifestObj: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(manifestText);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      manifestObj = parsed as Record<string, unknown>;
    }
  } catch {
    manifestObj = null;
  }

  let stats: BuiltTemplateStats | undefined;
  try {
    const pObj = JSON.parse(projectText) as Partial<ProjectState>;
    stats = {
      nodes: Array.isArray(pObj.nodes) ? pObj.nodes.length : 0,
      assets: pObj.assets && typeof pObj.assets === 'object' ? Object.keys(pObj.assets).length : 0,
      racks: Array.isArray(pObj.racks) ? pObj.racks.length : 0,
      cables: Array.isArray(pObj.cables) ? pObj.cables.length : 0,
      floors: Array.isArray(pObj.floors) ? pObj.floors.length : 0
    };
  } catch {
    stats = undefined;
  }

  const declaredPrev =
    typeof manifestObj?.preview === 'string' && pathSafePreviewFilename(manifestObj.preview)
      ? pathSafePreviewFilename(manifestObj.preview)
      : null;
  const previewFilename =
    (declaredPrev && fs.existsSync(path.join(folderDir, declaredPrev)) ? declaredPrev : null) ||
    PREVIEW_CANDIDATES.find(c => fs.existsSync(path.join(folderDir, c))) ||
    null;
  const previewBuffer = previewFilename ? fs.readFileSync(path.join(folderDir, previewFilename)) : null;

  return { manifestText, projectText, previewFilename, previewBuffer, manifestObj, stats };
}

export function listLocalRevisionRecords(historyRoot: string, slug: string): LocalSnapshotMeta[] {
  const slugDir = resolveSafeRevisionDir(historyRoot, slug);
  if (!slugDir || !fs.existsSync(slugDir)) return [];

  const entries = fs.readdirSync(slugDir, { withFileTypes: true }).filter(d => d.isDirectory());
  const records: LocalSnapshotMeta[] = [];
  for (const dirent of entries) {
    if (!REVISION_ID_RE.test(dirent.name)) continue;
    const metaPath = path.join(slugDir, dirent.name, 'meta.json');
    if (!fs.existsSync(metaPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<LocalSnapshotMeta>;
      records.push({
        revisionId: dirent.name,
        timestamp: typeof parsed.timestamp === 'string' ? parsed.timestamp : new Date(0).toISOString(),
        author: typeof parsed.author === 'string' ? parsed.author : 'Admin',
        message: typeof parsed.message === 'string' ? parsed.message : 'Cập nhật mẫu',
        ...(typeof parsed.version === 'string' ? { version: parsed.version } : {}),
        ...(typeof parsed.manifestName === 'string' ? { manifestName: parsed.manifestName } : {}),
        ...(typeof parsed.previewFilename === 'string' ? { previewFilename: parsed.previewFilename } : {}),
        ...(parsed.stats ? { stats: parsed.stats } : {}),
        ...(typeof parsed.contentHash === 'string' ? { contentHash: parsed.contentHash } : {})
      });
    } catch {
      // ignore corrupted snapshot metadata
    }
  }

  return records.sort((a, b) => {
    const tDiff = b.timestamp.localeCompare(a.timestamp);
    return tDiff !== 0 ? tDiff : b.revisionId.localeCompare(a.revisionId);
  });
}

export function writeLocalRevisionSnapshot(params: {
  historyRoot: string;
  slug: string;
  author: string;
  message: string;
  manifestText: string;
  projectText: string;
  previewFilename: string | null;
  previewBuffer: Buffer | null;
  manifestVersion?: string;
  manifestName?: string;
  stats?: BuiltTemplateStats;
  timestampMs?: number;
  skipIfSameLatestHash?: boolean;
}): string | null {
  const contentHash = computeTemplateContentHash(
    params.manifestText,
    params.projectText,
    params.previewFilename,
    params.previewBuffer
  );

  if (params.skipIfSameLatestHash) {
    const existing = listLocalRevisionRecords(params.historyRoot, params.slug);
    if (existing[0]?.contentHash && existing[0].contentHash === contentHash) {
      return existing[0].revisionId;
    }
  }

  const tsMs = params.timestampMs ?? Date.now();
  const tsIso = new Date(tsMs).toISOString();
  const stamp = tsIso.replace(/[-:T.Z]/g, '').slice(0, 14);
  const rand = crypto.randomBytes(3).toString('hex');
  const revisionId = `rev_${stamp}_${rand}`;
  const revDir = resolveSafeRevisionDir(params.historyRoot, params.slug, revisionId);
  if (!revDir) return null;

  fs.mkdirSync(revDir, { recursive: true });
  fs.writeFileSync(path.join(revDir, 'template.json'), params.manifestText, 'utf8');
  fs.writeFileSync(path.join(revDir, 'project.json'), params.projectText, 'utf8');
  if (params.previewFilename && params.previewBuffer) {
    const safePrev = pathSafePreviewFilename(params.previewFilename) || 'preview.svg';
    fs.writeFileSync(path.join(revDir, safePrev), params.previewBuffer);
  }

  const meta: LocalSnapshotMeta = {
    revisionId,
    timestamp: tsIso,
    author: params.author,
    message: params.message,
    version: params.manifestVersion,
    manifestName: params.manifestName,
    previewFilename: params.previewFilename || undefined,
    stats: params.stats,
    contentHash
  };
  fs.writeFileSync(path.join(revDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

  const all = listLocalRevisionRecords(params.historyRoot, params.slug);
  for (const stale of all.slice(MAX_LOCAL_REVISIONS_PER_SLUG)) {
    const staleDir = resolveSafeRevisionDir(params.historyRoot, params.slug, stale.revisionId);
    if (staleDir && fs.existsSync(staleDir)) {
      fs.rmSync(staleDir, { recursive: true, force: true });
    }
  }

  return revisionId;
}

export function ensureBaselineSnapshotFromLocalFolder(
  templatesDir: string,
  historyRoot: string,
  slug: string,
  author: string,
  message = 'Bản trước khi chỉnh sửa'
): void {
  const existingFolder = readExistingLocalFolderFiles(templatesDir, slug);
  if (!existingFolder) return;
  writeLocalRevisionSnapshot({
    historyRoot,
    slug,
    author,
    message,
    manifestText: existingFolder.manifestText,
    projectText: existingFolder.projectText,
    previewFilename: existingFolder.previewFilename,
    previewBuffer: existingFolder.previewBuffer,
    manifestVersion:
      typeof existingFolder.manifestObj?.version === 'string'
        ? existingFolder.manifestObj.version
        : undefined,
    manifestName:
      typeof existingFolder.manifestObj?.name === 'string'
        ? existingFolder.manifestObj.name
        : undefined,
    stats: existingFolder.stats,
    timestampMs: Date.now() - 1000,
    skipIfSameLatestHash: true
  });
}

export function isLocalTemplatesDirWritable(
  templatesDir: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (
    (env.VERCEL || '').trim() === '1' ||
    (env.CF_WORKERS || '').trim() === '1' ||
    (env.AWS_LAMBDA_FUNCTION_NAME || '').trim().length > 0
  ) {
    return false;
  }
  try {
    if (!fs.existsSync(templatesDir)) {
      fs.mkdirSync(templatesDir, { recursive: true });
    }
    const probeFile = path.join(templatesDir, `.write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probeFile, '1', 'utf8');
    fs.unlinkSync(probeFile);
    return true;
  } catch {
    return false;
  }
}

export function resolveAdminStorageMode(
  writableLocalFs: boolean,
  githubConfigured: boolean
): AdminStorageMode {
  if (writableLocalFs && githubConfigured) return 'local_and_github';
  if (githubConfigured) return 'github';
  if (writableLocalFs) return 'local';
  return 'readonly_unconfigured';
}

export function formatManifestJson(manifest: Required<AdminTemplateManifestInput>): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function getPreviewMimeType(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/svg+xml';
}

export async function readTemplatesCatalogFromGitHub(
  github: GitHubRepoConfig
): Promise<{
  catalog: BuiltTemplateCatalogFile;
  headCommitSha: string;
  treeFiles: Array<{ path: string; sha: string; size?: number }>;
}> {
  const { headCommitSha, files } = await listGitHubDirectoryTree(github, 'public/templates');
  const slugs = new Set<string>();
  const fileMap = new Map<string, { sha: string; size?: number }>();

  for (const f of files) {
    fileMap.set(f.path, { sha: f.sha, size: f.size });
    const rel = f.path.slice('public/templates/'.length);
    const parts = rel.split('/');
    if (parts.length >= 2 && parts[0]) {
      slugs.add(parts[0]);
    }
  }

  const catalogFile = fileMap.get('public/templates/catalog.json');
  const existingCatalogMap = new Map<string, BuiltTemplateCatalogEntry>();
  if (catalogFile) {
    try {
      const buf = await readGitHubBlobBuffer(github, catalogFile.sha);
      const parsed = JSON.parse(buf.toString('utf8')) as BuiltTemplateCatalogFile;
      if (Array.isArray(parsed.templates)) {
        for (const item of parsed.templates) {
          if (item && typeof item.slug === 'string') {
            existingCatalogMap.set(item.slug, item);
          }
        }
      }
    } catch {
      // rebuild from individual folders below
    }
  }

  const entries: BuiltTemplateCatalogEntry[] = [];
  const buildErrors: Array<{ folder: string; message: string }> = [];

  for (const slug of Array.from(slugs).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const manifestBlob = fileMap.get(`public/templates/${slug}/template.json`);
    if (!manifestBlob) {
      buildErrors.push({ folder: slug, message: 'Thiếu tệp template.json trong thư mục mẫu.' });
      continue;
    }

    let manifestRaw: unknown;
    try {
      const buf = await readGitHubBlobBuffer(github, manifestBlob.sha);
      manifestRaw = JSON.parse(buf.toString('utf8'));
    } catch {
      const msg = 'Tệp template.json không đúng định dạng JSON.';
      buildErrors.push({ folder: slug, message: msg });
      const prev = existingCatalogMap.get(slug);
      entries.push(
        prev
          ? { ...prev, validationError: msg, hasProjectData: false }
          : {
              id: `broken_${slug}`,
              slug,
              name: slug,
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
            }
      );
      continue;
    }

    const validatedManifest = validateManifestInput(manifestRaw, slug);
    if (!validatedManifest.ok) {
      buildErrors.push({ folder: slug, message: validatedManifest.error });
    }
    const manifest = validatedManifest.ok
      ? validatedManifest.manifest
      : {
          id: slug,
          name: slug,
          category: 'Khác',
          mode: 'topology' as const,
          badge: 'Lỗi',
          version: '1.0.0',
          updatedAt: new Date().toISOString().slice(0, 10),
          author: 'HACHIHI',
          description: '',
          highlights: [],
          tags: [],
          projectFile: 'project.json',
          preview: 'preview.svg'
        };

    const projectBlob = fileMap.get(`public/templates/${slug}/project.json`);
    let projectState: ProjectState | null = null;
    let projectError: string | undefined = validatedManifest.ok ? undefined : validatedManifest.error;

    if (!projectBlob) {
      projectError = projectError || 'Thiếu tệp project.json.';
    } else {
      const existingEntry = existingCatalogMap.get(slug);
      try {
        const projBuf = await readGitHubBlobBuffer(github, projectBlob.sha);
        const projParsed = JSON.parse(projBuf.toString('utf8'));
        const projCheck = validateAndNormalizeProjectJson(projParsed, manifest, slug);
        if (projCheck.ok) {
          projectState = projCheck.project;
        } else {
          projectError = projCheck.error;
        }
      } catch {
        projectError = existingEntry?.validationError || 'Lỗi đọc hoặc phân tích project.json.';
      }
    }

    const detectedPreview =
      (manifest.preview && fileMap.has(`public/templates/${slug}/${manifest.preview}`) ? manifest.preview : null) ||
      PREVIEW_CANDIDATES.find(cand => fileMap.has(`public/templates/${slug}/${cand}`)) ||
      null;

    if (projectError) {
      buildErrors.push({ folder: slug, message: projectError });
    }

    entries.push(buildCatalogEntryFromTemplate(slug, manifest, projectState, detectedPreview, projectError));
  }

  return {
    catalog: buildSortedCatalogObject(entries, buildErrors),
    headCommitSha,
    treeFiles: files
  };
}

export { buildTemplateCatalogFromDir, getGitHubRepoConfig };

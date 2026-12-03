import fs from 'node:fs';
import path from 'node:path';
import type {
  BuiltTemplateCatalogEntry,
  BuiltTemplateCatalogFile,
  BuiltTemplateStats
} from '../../../scripts/build-template-catalog';
import type { ProjectState } from '../../types/infrastructure';
import { checkAdminOrigin } from './adminSecurity';
import type {
  AdminMutationSuccessPayload,
  AdminServiceResult,
  AdminTemplateDetail,
  AdminTemplateHistoryPayload,
  AdminTemplateManifestInput,
  AdminTemplateRevisionDetailPayload,
  AdminTemplateRevisionSummary
} from './adminTypes';
import {
  commitTemplateChangesAtomicallyToGitHub,
  listGitHubDirectoryTreeAtCommit,
  listGitHubPathCommits,
  readGitHubBlobBuffer,
  type GitHubFileUpsert,
  type GitHubRepoConfig
} from './githubRepoSync';
import {
  buildCatalogEntryFromTemplate,
  buildFallbackPreviewSvg,
  buildSortedCatalogObject,
  pathSafePreviewFilename,
  validateAndNormalizeProjectJson,
  validateManifestInput,
  validatePreviewPayload,
  validateTemplateSlug
} from './templateValidation';
import { requireAdminAuth } from './adminAuthService';
import {
  type AdminRequestInput,
  type LocalSnapshotMeta,
  PREVIEW_CANDIDATES,
  buildTemplateCatalogFromDir,
  ensureBaselineSnapshotFromLocalFolder,
  formatManifestJson,
  getGitHubRepoConfig,
  getHistoryRootDir,
  getPreviewMimeType,
  getTemplatesDir,
  isLocalTemplatesDirWritable,
  listLocalRevisionRecords,
  readTemplatesCatalogFromGitHub,
  resolveAdminStorageMode,
  resolveSafeRevisionDir,
  validateRevisionId,
  writeLocalRevisionSnapshot
} from './adminTemplateShared';

interface LoadedRevisionBundle {
  revision: AdminTemplateRevisionSummary;
  detail: AdminTemplateDetail;
  manifestRaw: unknown;
  projectRawText: string;
  previewFilename: string | null;
  previewBuffer: Buffer | null;
}

async function loadRevisionBundle(params: {
  slug: string;
  revisionId: string;
  templatesDir: string;
  writableLocalFs: boolean;
  github: GitHubRepoConfig;
}): Promise<{ ok: true; bundle: LoadedRevisionBundle } | { ok: false; statusCode: number; error: string }> {
  const { slug, revisionId, templatesDir, writableLocalFs, github } = params;
  const historyRoot = getHistoryRootDir(templatesDir);
  const localRevDir = writableLocalFs ? resolveSafeRevisionDir(historyRoot, slug, revisionId) : null;

  if (localRevDir && fs.existsSync(path.join(localRevDir, 'template.json'))) {
    const metaPath = path.join(localRevDir, 'meta.json');
    let meta: Partial<LocalSnapshotMeta> = {};
    if (fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<LocalSnapshotMeta>;
      } catch {
        meta = {};
      }
    }

    let manifestRaw: unknown = {};
    try {
      manifestRaw = JSON.parse(fs.readFileSync(path.join(localRevDir, 'template.json'), 'utf8'));
    } catch {
      return { ok: false, statusCode: 422, error: 'Tệp template.json trong bản sao lưu bị hỏng.' };
    }

    const manifestCheck = validateManifestInput(manifestRaw, slug);
    const manifest: Required<AdminTemplateManifestInput> = manifestCheck.ok
      ? manifestCheck.manifest
      : {
          id: slug,
          name: meta.manifestName || slug,
          category: 'Khác',
          mode: 'topology',
          badge: 'Lỗi',
          version: meta.version || '1.0.0',
          updatedAt: new Date().toISOString().slice(0, 10),
          author: meta.author || 'HACHIHI',
          description: '',
          highlights: [],
          tags: [],
          projectFile: 'project.json',
          preview: 'preview.svg'
        };

    const projectPath = path.join(localRevDir, 'project.json');
    const projectRawText = fs.existsSync(projectPath) ? fs.readFileSync(projectPath, 'utf8') : '';
    let projectJson: ProjectState | null = null;
    let projectError: string | undefined = manifestCheck.ok ? undefined : manifestCheck.error;
    let stats: BuiltTemplateStats | undefined = meta.stats;

    if (projectRawText) {
      try {
        const parsed = JSON.parse(projectRawText);
        const projCheck = validateAndNormalizeProjectJson(parsed, manifest, slug);
        if (projCheck.ok) {
          projectJson = projCheck.project;
          stats = projCheck.stats;
        } else {
          projectError = projCheck.error;
        }
      } catch {
        projectError = 'Lỗi cú pháp JSON trong project.json của bản sao lưu.';
      }
    } else {
      projectError = 'Thiếu tệp project.json trong bản sao lưu.';
    }

    const declaredPrev =
      typeof meta.previewFilename === 'string' && pathSafePreviewFilename(meta.previewFilename)
        ? pathSafePreviewFilename(meta.previewFilename)
        : manifest.preview;
    const previewFilename =
      (declaredPrev && fs.existsSync(path.join(localRevDir, declaredPrev)) ? declaredPrev : null) ||
      PREVIEW_CANDIDATES.find(c => fs.existsSync(path.join(localRevDir, c))) ||
      null;
    const previewBuffer = previewFilename ? fs.readFileSync(path.join(localRevDir, previewFilename)) : null;

    let previewContent: string | null = null;
    let previewIsBase64 = false;
    if (previewFilename && previewBuffer) {
      if (previewFilename.endsWith('.svg')) {
        previewContent = previewBuffer.toString('utf8');
      } else {
        previewIsBase64 = true;
        previewContent = `data:${getPreviewMimeType(previewFilename)};base64,${previewBuffer.toString('base64')}`;
      }
    }

    const entry = buildCatalogEntryFromTemplate(slug, manifest, projectJson, previewFilename, projectError);
    const revision: AdminTemplateRevisionSummary = {
      revisionId,
      source: 'local',
      timestamp: typeof meta.timestamp === 'string' ? meta.timestamp : new Date().toISOString(),
      author: typeof meta.author === 'string' ? meta.author : manifest.author || 'Admin',
      message: typeof meta.message === 'string' ? meta.message : 'Bản sao lưu cục bộ',
      version: manifest.version,
      manifestName: manifest.name,
      ...(stats ? { stats } : {})
    };

    return {
      ok: true,
      bundle: {
        revision,
        detail: {
          entry,
          manifest,
          projectJson,
          projectRawText,
          previewFilename,
          previewContent,
          previewIsBase64,
          source: 'local'
        },
        manifestRaw,
        projectRawText,
        previewFilename,
        previewBuffer
      }
    };
  }

  if (github.configured && /^[a-f0-9]{7,64}$/i.test(revisionId)) {
    const dirPrefix = `public/templates/${slug}`;
    const treeFiles = await listGitHubDirectoryTreeAtCommit(github, revisionId, dirPrefix);
    const byName = new Map<string, string>();
    for (const f of treeFiles) {
      byName.set(f.path.slice(dirPrefix.length + 1), f.sha);
    }

    const manifestSha = byName.get('template.json');
    if (!manifestSha) {
      return {
        ok: false,
        statusCode: 404,
        error: `Không tìm thấy tệp template.json của "${slug}" tại commit ${revisionId.slice(0, 8)}.`
      };
    }

    const manifestBuf = await readGitHubBlobBuffer(github, manifestSha);
    let manifestRaw: unknown;
    try {
      manifestRaw = JSON.parse(manifestBuf.toString('utf8'));
    } catch {
      return { ok: false, statusCode: 422, error: 'Tệp template.json tại commit này bị lỗi JSON.' };
    }

    const manifestCheck = validateManifestInput(manifestRaw, slug);
    const manifest: Required<AdminTemplateManifestInput> = manifestCheck.ok
      ? manifestCheck.manifest
      : {
          id: slug,
          name: slug,
          category: 'Khác',
          mode: 'topology',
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

    const projectSha = byName.get('project.json');
    let projectRawText = '';
    let projectJson: ProjectState | null = null;
    let projectError: string | undefined = manifestCheck.ok ? undefined : manifestCheck.error;
    let stats: BuiltTemplateStats | undefined;

    if (projectSha) {
      projectRawText = (await readGitHubBlobBuffer(github, projectSha)).toString('utf8');
      try {
        const parsed = JSON.parse(projectRawText);
        const projCheck = validateAndNormalizeProjectJson(parsed, manifest, slug);
        if (projCheck.ok) {
          projectJson = projCheck.project;
          stats = projCheck.stats;
        } else {
          projectError = projCheck.error;
        }
      } catch {
        projectError = 'Lỗi cú pháp JSON trong project.json tại commit này.';
      }
    } else {
      projectError = 'Thiếu tệp project.json tại commit này.';
    }

    const previewFilename =
      (manifest.preview && byName.has(manifest.preview) ? manifest.preview : null) ||
      PREVIEW_CANDIDATES.find(c => byName.has(c)) ||
      null;
    const previewBuffer = previewFilename
      ? await readGitHubBlobBuffer(github, byName.get(previewFilename)!)
      : null;

    let previewContent: string | null = null;
    let previewIsBase64 = false;
    if (previewFilename && previewBuffer) {
      if (previewFilename.endsWith('.svg')) {
        previewContent = previewBuffer.toString('utf8');
      } else {
        previewIsBase64 = true;
        previewContent = `data:${getPreviewMimeType(previewFilename)};base64,${previewBuffer.toString('base64')}`;
      }
    }

    const entry = buildCatalogEntryFromTemplate(slug, manifest, projectJson, previewFilename, projectError);
    const revision: AdminTemplateRevisionSummary = {
      revisionId,
      source: 'github',
      timestamp: manifest.updatedAt || new Date().toISOString(),
      author: manifest.author || 'Admin',
      message: `Commit GitHub ${revisionId.slice(0, 8)}`,
      version: manifest.version,
      manifestName: manifest.name,
      ...(stats ? { stats } : {}),
      commitUrl: `https://github.com/${github.owner}/${github.repo}/commit/${revisionId}`
    };

    return {
      ok: true,
      bundle: {
        revision,
        detail: {
          entry,
          manifest,
          projectJson,
          projectRawText,
          previewFilename,
          previewContent,
          previewIsBase64,
          source: 'github'
        },
        manifestRaw,
        projectRawText,
        previewFilename,
        previewBuffer
      }
    };
  }

  return {
    ok: false,
    statusCode: 404,
    error: `Không tìm thấy phiên bản "${revisionId}" cho mẫu "${slug}".`
  };
}

export async function handleAdminTemplateHistory(
  req: AdminRequestInput,
  rawSlug: string
): Promise<AdminServiceResult<AdminTemplateHistoryPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const slugRes = validateTemplateSlug(rawSlug);
  if (!slugRes.ok) {
    return { statusCode: 400, body: { error: slugRes.error } };
  }
  const slug = slugRes.slug;

  const env = req.env || process.env;
  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);

  if (github.configured && !writableLocalFs) {
    const commits = await listGitHubPathCommits(github, `public/templates/${slug}`, 20);
    const revisions: AdminTemplateRevisionSummary[] = commits.map(c => ({
      revisionId: c.sha,
      source: 'github',
      timestamp: c.timestamp,
      author: c.author,
      message: c.message.split(/\r?\n/)[0] || c.message,
      commitUrl: c.htmlUrl
    }));
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { slug, source: 'github', revisions }
    };
  }

  const historyRoot = getHistoryRootDir(templatesDir);
  const localRecords = listLocalRevisionRecords(historyRoot, slug);
  if (localRecords.length > 0 || !github.configured) {
    const revisions: AdminTemplateRevisionSummary[] = localRecords.map(r => ({
      revisionId: r.revisionId,
      source: 'local',
      timestamp: r.timestamp,
      author: r.author,
      message: r.message,
      version: r.version,
      manifestName: r.manifestName,
      stats: r.stats
    }));
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { slug, source: 'local', revisions }
    };
  }

  try {
    const commits = await listGitHubPathCommits(github, `public/templates/${slug}`, 20);
    const revisions: AdminTemplateRevisionSummary[] = commits.map(c => ({
      revisionId: c.sha,
      source: 'github',
      timestamp: c.timestamp,
      author: c.author,
      message: c.message.split(/\r?\n/)[0] || c.message,
      commitUrl: c.htmlUrl
    }));
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { slug, source: 'github', revisions }
    };
  } catch {
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { slug, source: 'local', revisions: [] }
    };
  }
}

export async function handleAdminTemplateRevisionDetail(
  req: AdminRequestInput,
  rawSlug: string,
  rawRevisionId: string
): Promise<AdminServiceResult<AdminTemplateRevisionDetailPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const slugRes = validateTemplateSlug(rawSlug);
  if (!slugRes.ok) {
    return { statusCode: 400, body: { error: slugRes.error } };
  }
  const revRes = validateRevisionId(rawRevisionId);
  if (!revRes.ok) {
    return { statusCode: 400, body: { error: revRes.error } };
  }

  const env = req.env || process.env;
  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);

  const loaded = await loadRevisionBundle({
    slug: slugRes.slug,
    revisionId: revRes.revisionId,
    templatesDir,
    writableLocalFs,
    github
  });
  if (!loaded.ok) {
    return { statusCode: loaded.statusCode, body: { error: loaded.error } };
  }

  return {
    statusCode: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: {
      slug: slugRes.slug,
      revision: loaded.bundle.revision,
      detail: loaded.bundle.detail
    }
  };
}

export async function handleAdminRestoreTemplate(
  req: AdminRequestInput
): Promise<AdminServiceResult<AdminMutationSuccessPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const env = req.env || process.env;
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    return { statusCode: 403, body: { error: 'Origin không được phép khôi phục phiên bản mẫu.' } };
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : null) as Record<string, unknown> | null;
  if (!body) {
    return { statusCode: 400, body: { error: 'Dữ liệu yêu cầu khôi phục không hợp lệ.' } };
  }

  const slugRes = validateTemplateSlug(String(body.slug || ''));
  if (!slugRes.ok) {
    return { statusCode: 400, body: { error: slugRes.error } };
  }
  const revRes = validateRevisionId(String(body.revisionId || ''));
  if (!revRes.ok) {
    return { statusCode: 400, body: { error: revRes.error } };
  }
  const slug = slugRes.slug;
  const revisionId = revRes.revisionId;

  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);

  if (storageMode === 'readonly_unconfigured') {
    return {
      statusCode: 422,
      body: {
        error:
          'Môi trường serverless (Vercel / Cloudflare Workers) chỉ cho phép đọc tệp tĩnh. Hãy thêm GITHUB_TOKEN, GITHUB_OWNER và GITHUB_REPO để khôi phục mẫu.'
      }
    };
  }

  const loaded = await loadRevisionBundle({
    slug,
    revisionId,
    templatesDir,
    writableLocalFs,
    github
  });
  if (!loaded.ok) {
    return { statusCode: loaded.statusCode, body: { error: loaded.error } };
  }

  const manifestRes = validateManifestInput(loaded.bundle.manifestRaw, slug);
  if (!manifestRes.ok) {
    return { statusCode: 422, body: { error: `Phiên bản này có metadata không hợp lệ: ${manifestRes.error}` } };
  }
  const projectRes = validateAndNormalizeProjectJson(
    loaded.bundle.projectRawText,
    manifestRes.manifest,
    slug
  );
  if (!projectRes.ok) {
    return { statusCode: 422, body: { error: `Phiên bản này có project.json không hợp lệ: ${projectRes.error}` } };
  }

  let previewFile: { filename: string; buffer: Buffer };
  if (loaded.bundle.previewFilename && loaded.bundle.previewBuffer) {
    const prevCheck = validatePreviewPayload({
      filename: loaded.bundle.previewFilename,
      content: loaded.bundle.previewFilename.endsWith('.svg')
        ? loaded.bundle.previewBuffer.toString('utf8')
        : loaded.bundle.previewBuffer.toString('base64'),
      isBase64: !loaded.bundle.previewFilename.endsWith('.svg')
    });
    if (!prevCheck.ok) {
      return { statusCode: 422, body: { error: prevCheck.error } };
    }
    previewFile = { filename: prevCheck.filename, buffer: prevCheck.buffer };
  } else {
    previewFile = {
      filename: 'preview.svg',
      buffer: Buffer.from(
        buildFallbackPreviewSvg(manifestRes.manifest.name, manifestRes.manifest.mode, projectRes.stats),
        'utf8'
      )
    };
  }

  let existingCatalogEntries: BuiltTemplateCatalogEntry[] = [];
  let githubHeadSha: string | undefined;
  let githubTreeFiles: Array<{ path: string; sha: string; size?: number }> = [];

  if (github.configured) {
    const ghState = await readTemplatesCatalogFromGitHub(github);
    existingCatalogEntries = ghState.catalog.templates;
    githubHeadSha = ghState.headCommitSha;
    githubTreeFiles = ghState.treeFiles;
  } else {
    existingCatalogEntries = buildTemplateCatalogFromDir(templatesDir, { writeOutput: false }).templates;
  }

  const conflictingIdEntry = existingCatalogEntries.find(
    e => e.id === manifestRes.manifest.id && e.slug !== slug
  );
  if (conflictingIdEntry) {
    return {
      statusCode: 409,
      body: {
        error: `Không thể khôi phục vì ID "${manifestRes.manifest.id}" hiện đang được dùng bởi mẫu "${conflictingIdEntry.name}" (${conflictingIdEntry.slug}).`
      }
    };
  }

  const finalManifest: Required<AdminTemplateManifestInput> = {
    ...manifestRes.manifest,
    preview: previewFile.filename,
    projectFile: 'project.json'
  };
  const manifestText = formatManifestJson(finalManifest);

  const restoreMessage =
    typeof body.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim().slice(0, 140)
      : `Khôi phục mẫu "${finalManifest.name}" về phiên bản ${revisionId.slice(0, 12)}`;

  let updatedCatalog: BuiltTemplateCatalogFile;
  let localUpdated = false;
  let githubCommitted = false;
  let commitSha: string | undefined;
  let commitUrl: string | undefined;
  let restoredRevisionId: string | undefined;

  if (writableLocalFs) {
    const historyRoot = getHistoryRootDir(templatesDir);
    ensureBaselineSnapshotFromLocalFolder(
      templatesDir,
      historyRoot,
      slug,
      auth.username,
      `Sao lưu trước khi khôi phục về ${revisionId.slice(0, 12)}`
    );

    const targetDir = path.join(templatesDir, slug);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'template.json'), manifestText, 'utf8');
    fs.writeFileSync(path.join(targetDir, 'project.json'), projectRes.projectJsonText, 'utf8');
    for (const cand of PREVIEW_CANDIDATES) {
      const p = path.join(targetDir, cand);
      if (cand !== previewFile.filename && fs.existsSync(p)) {
        fs.unlinkSync(p);
      }
    }
    fs.writeFileSync(path.join(targetDir, previewFile.filename), previewFile.buffer);

    restoredRevisionId =
      writeLocalRevisionSnapshot({
        historyRoot,
        slug,
        author: auth.username,
        message: restoreMessage,
        manifestText,
        projectText: projectRes.projectJsonText,
        previewFilename: previewFile.filename,
        previewBuffer: previewFile.buffer,
        manifestVersion: finalManifest.version,
        manifestName: finalManifest.name,
        stats: projectRes.stats
      }) || undefined;

    updatedCatalog = buildTemplateCatalogFromDir(templatesDir, { writeOutput: true });
    localUpdated = true;
  } else {
    const newEntry = buildCatalogEntryFromTemplate(
      slug,
      finalManifest,
      projectRes.project,
      previewFile.filename
    );
    const filteredEntries = existingCatalogEntries.filter(e => e.slug !== slug);
    updatedCatalog = buildSortedCatalogObject([...filteredEntries, newEntry]);
  }

  if (github.configured) {
    const upserts: GitHubFileUpsert[] = [
      {
        repoPath: `public/templates/${slug}/template.json`,
        content: Buffer.from(manifestText, 'utf8')
      },
      {
        repoPath: `public/templates/${slug}/project.json`,
        content: Buffer.from(projectRes.projectJsonText, 'utf8')
      },
      {
        repoPath: `public/templates/${slug}/${previewFile.filename}`,
        content: previewFile.buffer
      },
      {
        repoPath: 'public/templates/catalog.json',
        content: Buffer.from(`${JSON.stringify(updatedCatalog, null, 2)}\n`, 'utf8')
      }
    ];

    const deletePaths = githubTreeFiles
      .filter(
        f =>
          f.path.startsWith(`public/templates/${slug}/`) &&
          !upserts.some(u => u.repoPath === f.path)
      )
      .map(f => f.path);

    const commitRes = await commitTemplateChangesAtomicallyToGitHub(github, {
      upserts,
      deletePaths,
      expectedHeadSha: githubHeadSha,
      message: `${restoreMessage}\n\nAdmin: ${auth.username}\nTemplate: ${slug}\nRestored-From: ${revisionId}`
    });
    githubCommitted = true;
    commitSha = commitRes.commitSha;
    commitUrl = commitRes.commitUrl;
  }

  return {
    statusCode: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: {
      ok: true,
      slug,
      catalog: updatedCatalog,
      storageMode,
      localUpdated,
      githubCommitted,
      ...(commitSha ? { commitSha } : {}),
      ...(commitUrl ? { commitUrl } : {}),
      ...(restoredRevisionId ? { revisionId: restoredRevisionId } : {}),
      message: githubCommitted
        ? `Đã khôi phục mẫu "${finalManifest.name}" về phiên bản ${revisionId.slice(0, 10)}, cập nhật catalog.json và đồng bộ lên GitHub.`
        : `Đã khôi phục mẫu "${finalManifest.name}" về phiên bản ${revisionId.slice(0, 10)} và cập nhật catalog.json.`
    }
  };
}

import fs from 'node:fs';
import path from 'node:path';
import type {
  BuiltTemplateCatalogEntry,
  BuiltTemplateCatalogFile
} from '../../../scripts/build-template-catalog';
import type { ProjectState } from '../../types/infrastructure';
import { checkAdminOrigin } from './adminSecurity';
import type {
  AdminListTemplatesPayload,
  AdminMutationSuccessPayload,
  AdminServiceResult,
  AdminTemplateDetail,
  AdminTemplateManifestInput
} from './adminTypes';
import {
  commitTemplateChangesAtomicallyToGitHub,
  listGitHubDirectoryTree,
  readGitHubBlobBuffer,
  type GitHubFileUpsert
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
  PREVIEW_CANDIDATES,
  buildTemplateCatalogFromDir,
  ensureBaselineSnapshotFromLocalFolder,
  formatManifestJson,
  getGitHubRepoConfig,
  getHistoryRootDir,
  getPreviewMimeType,
  getTemplatesDir,
  isLocalTemplatesDirWritable,
  readTemplatesCatalogFromGitHub,
  resolveAdminStorageMode,
  writeLocalRevisionSnapshot
} from './adminTemplateShared';

export async function handleAdminListTemplates(
  req: AdminRequestInput
): Promise<AdminServiceResult<AdminListTemplatesPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const env = req.env || process.env;
  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);

  if (github.configured && !writableLocalFs) {
    const gh = await readTemplatesCatalogFromGitHub(github);
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: {
        catalog: gh.catalog,
        storageMode,
        githubConfigured: true,
        writableLocalFs,
        source: 'github',
        lastCommitSha: gh.headCommitSha
      }
    };
  }

  if (!writableLocalFs && req.assetLoader) {
    try {
      const assetResp = await req.assetLoader('/templates/catalog.json');
      if (assetResp && assetResp.ok) {
        const parsed = JSON.parse(await assetResp.text()) as BuiltTemplateCatalogFile;
        if (parsed && Array.isArray(parsed.templates)) {
          return {
            statusCode: 200,
            headers: { 'Cache-Control': 'no-store' },
            body: {
              catalog: parsed,
              storageMode,
              githubConfigured: false,
              writableLocalFs,
              source: 'local'
            }
          };
        }
      }
    } catch {
      // fall through to local buildTemplateCatalogFromDir
    }
  }

  const catalog = buildTemplateCatalogFromDir(templatesDir, { writeOutput: false });
  return {
    statusCode: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: {
      catalog,
      storageMode,
      githubConfigured: github.configured,
      writableLocalFs,
      source: 'local'
    }
  };
}

export async function handleAdminGetTemplate(
  req: AdminRequestInput,
  rawSlug: string
): Promise<AdminServiceResult<AdminTemplateDetail | { error: string }>> {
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
    const { files } = await listGitHubDirectoryTree(github, `public/templates/${slug}`);
    const byName = new Map<string, string>();
    for (const f of files) {
      const rel = f.path.slice(`public/templates/${slug}/`.length);
      byName.set(rel, f.sha);
    }
    const manifestSha = byName.get('template.json');
    if (!manifestSha) {
      return { statusCode: 404, body: { error: `Không tìm thấy mẫu "${slug}" trên GitHub.` } };
    }
    const manifestBuf = await readGitHubBlobBuffer(github, manifestSha);
    const manifestRaw = JSON.parse(manifestBuf.toString('utf8'));
    const manifestCheck = validateManifestInput(manifestRaw, slug);
    const manifest = manifestCheck.ok
      ? manifestCheck.manifest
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

    const projectSha = byName.get('project.json');
    let projectJson: ProjectState | null = null;
    let projectRawText = '';
    let projectError: string | undefined = manifestCheck.ok ? undefined : manifestCheck.error;
    if (projectSha) {
      projectRawText = (await readGitHubBlobBuffer(github, projectSha)).toString('utf8');
      try {
        const parsed = JSON.parse(projectRawText);
        const projCheck = validateAndNormalizeProjectJson(parsed, manifest, slug);
        if (projCheck.ok) {
          projectJson = projCheck.project;
        } else {
          projectError = projCheck.error;
        }
      } catch {
        projectError = 'Lỗi cú pháp JSON trong project.json.';
      }
    } else {
      projectError = 'Thiếu tệp project.json.';
    }

    const previewFilename =
      (manifest.preview && byName.has(manifest.preview) ? manifest.preview : null) ||
      PREVIEW_CANDIDATES.find(c => byName.has(c)) ||
      null;
    let previewContent: string | null = null;
    let previewIsBase64 = false;
    if (previewFilename) {
      const prevSha = byName.get(previewFilename)!;
      const prevBuf = await readGitHubBlobBuffer(github, prevSha);
      if (previewFilename.endsWith('.svg')) {
        previewContent = prevBuf.toString('utf8');
      } else {
        previewIsBase64 = true;
        previewContent = `data:${getPreviewMimeType(previewFilename)};base64,${prevBuf.toString('base64')}`;
      }
    }

    const entry = buildCatalogEntryFromTemplate(slug, manifest, projectJson, previewFilename, projectError);
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: {
        entry,
        manifest,
        projectJson,
        projectRawText,
        previewFilename,
        previewContent,
        previewIsBase64,
        source: 'github'
      }
    };
  }

  if (!writableLocalFs && !github.configured && req.assetLoader) {
    const manifestAsset = await req.assetLoader(`/templates/${slug}/template.json`);
    if (!manifestAsset || !manifestAsset.ok) {
      return { statusCode: 404, body: { error: `Không tìm thấy thư mục mẫu "${slug}".` } };
    }
    let manifestRaw: unknown = {};
    try {
      manifestRaw = JSON.parse(await manifestAsset.text());
    } catch {
      manifestRaw = {};
    }
    const manifestCheck = validateManifestInput(manifestRaw, slug);
    const manifest = manifestCheck.ok
      ? manifestCheck.manifest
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

    const projectAsset = await req.assetLoader(`/templates/${slug}/project.json`);
    let projectJson: ProjectState | null = null;
    let projectRawText = '';
    let projectError: string | undefined = manifestCheck.ok ? undefined : manifestCheck.error;
    if (projectAsset && projectAsset.ok) {
      projectRawText = await projectAsset.text();
      try {
        const parsed = JSON.parse(projectRawText);
        const projCheck = validateAndNormalizeProjectJson(parsed, manifest, slug);
        if (projCheck.ok) {
          projectJson = projCheck.project;
        } else {
          projectError = projCheck.error;
        }
      } catch {
        projectError = 'Lỗi cú pháp JSON trong project.json.';
      }
    } else {
      projectError = 'Thiếu tệp project.json.';
    }

    let previewFilename: string | null = null;
    let previewContent: string | null = null;
    let previewIsBase64 = false;
    const previewCandidates = Array.from(
      new Set([
        ...(manifest.preview && pathSafePreviewFilename(manifest.preview)
          ? [pathSafePreviewFilename(manifest.preview)!]
          : []),
        ...PREVIEW_CANDIDATES
      ])
    );
    for (const candidate of previewCandidates) {
      const prevAsset = await req.assetLoader(`/templates/${slug}/${candidate}`);
      if (prevAsset && prevAsset.ok) {
        previewFilename = candidate;
        if (candidate.endsWith('.svg')) {
          previewContent = await prevAsset.text();
        } else {
          const buf = Buffer.from(await prevAsset.arrayBuffer());
          previewIsBase64 = true;
          previewContent = `data:${getPreviewMimeType(candidate)};base64,${buf.toString('base64')}`;
        }
        break;
      }
    }

    const entry = buildCatalogEntryFromTemplate(slug, manifest, projectJson, previewFilename, projectError);
    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: {
        entry,
        manifest,
        projectJson,
        projectRawText,
        previewFilename,
        previewContent,
        previewIsBase64,
        source: 'local'
      }
    };
  }

  const folderDir = path.join(templatesDir, slug);
  const manifestPath = path.join(folderDir, 'template.json');
  if (!fs.existsSync(manifestPath)) {
    return { statusCode: 404, body: { error: `Không tìm thấy thư mục mẫu "${slug}".` } };
  }

  const catalog = buildTemplateCatalogFromDir(templatesDir, { writeOutput: false });
  const catalogEntry = catalog.templates.find(t => t.slug === slug);
  let manifestRaw: unknown = {};
  try {
    manifestRaw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    manifestRaw = {};
  }
  const manifestCheck = validateManifestInput(manifestRaw, slug);
  const manifest = manifestCheck.ok
    ? manifestCheck.manifest
    : {
        id: catalogEntry?.id || slug,
        name: catalogEntry?.name || slug,
        category: catalogEntry?.category || 'Khác',
        mode: (catalogEntry?.mode as AdminTemplateManifestInput['mode']) || 'topology',
        badge: catalogEntry?.badge || 'Lỗi',
        version: catalogEntry?.version || '1.0.0',
        updatedAt: catalogEntry?.updatedAt || new Date().toISOString().slice(0, 10),
        author: catalogEntry?.author || 'HACHIHI',
        description: catalogEntry?.description || '',
        highlights: catalogEntry?.highlights || [],
        tags: catalogEntry?.tags || [],
        projectFile: 'project.json',
        preview: 'preview.svg'
      };

  const projectPath = path.join(folderDir, 'project.json');
  let projectJson: ProjectState | null = null;
  let projectRawText = '';
  let projectError: string | undefined = catalogEntry?.validationError;
  if (fs.existsSync(projectPath)) {
    projectRawText = fs.readFileSync(projectPath, 'utf8');
    try {
      const parsed = JSON.parse(projectRawText);
      const projCheck = validateAndNormalizeProjectJson(parsed, manifest, slug);
      if (projCheck.ok) {
        projectJson = projCheck.project;
      } else {
        projectError = projCheck.error;
      }
    } catch {
      projectError = 'Lỗi cú pháp JSON trong project.json.';
    }
  } else {
    projectError = 'Thiếu tệp project.json.';
  }

  const previewFilename =
    (manifest.preview && fs.existsSync(path.join(folderDir, manifest.preview)) ? manifest.preview : null) ||
    PREVIEW_CANDIDATES.find(c => fs.existsSync(path.join(folderDir, c))) ||
    null;

  let previewContent: string | null = null;
  let previewIsBase64 = false;
  if (previewFilename) {
    const prevBuf = fs.readFileSync(path.join(folderDir, previewFilename));
    if (previewFilename.endsWith('.svg')) {
      previewContent = prevBuf.toString('utf8');
    } else {
      previewIsBase64 = true;
      previewContent = `data:${getPreviewMimeType(previewFilename)};base64,${prevBuf.toString('base64')}`;
    }
  }

  const entry =
    catalogEntry || buildCatalogEntryFromTemplate(slug, manifest, projectJson, previewFilename, projectError);

  return {
    statusCode: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: {
      entry,
      manifest,
      projectJson,
      projectRawText,
      previewFilename,
      previewContent,
      previewIsBase64,
      source: 'local'
    }
  };
}

export async function handleAdminUpsertTemplate(
  req: AdminRequestInput
): Promise<AdminServiceResult<AdminMutationSuccessPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const env = req.env || process.env;
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    return { statusCode: 403, body: { error: 'Origin không được phép thực hiện thay đổi mẫu.' } };
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : null) as Record<string, unknown> | null;
  if (!body) {
    return { statusCode: 400, body: { error: 'Dữ liệu yêu cầu không hợp lệ.' } };
  }

  const slugRes = validateTemplateSlug(String(body.slug || ''));
  if (!slugRes.ok) {
    return { statusCode: 400, body: { error: slugRes.error } };
  }
  const slug = slugRes.slug;

  let previousSlug: string | undefined;
  if (typeof body.previousSlug === 'string' && body.previousSlug.trim()) {
    const prevRes = validateTemplateSlug(body.previousSlug);
    if (!prevRes.ok) {
      return { statusCode: 400, body: { error: prevRes.error } };
    }
    previousSlug = prevRes.slug !== slug ? prevRes.slug : undefined;
  }

  const manifestRes = validateManifestInput(body.manifest, slug);
  if (!manifestRes.ok) {
    return { statusCode: 400, body: { error: manifestRes.error } };
  }
  const manifest = manifestRes.manifest;

  const projectRes = validateAndNormalizeProjectJson(body.projectJson, manifest, slug);
  if (!projectRes.ok) {
    return { statusCode: 400, body: { error: projectRes.error } };
  }

  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);

  if (storageMode === 'readonly_unconfigured') {
    return {
      statusCode: 422,
      body: {
        error:
          'Môi trường serverless (Vercel / Cloudflare Workers) chỉ cho phép đọc tệp tĩnh. Hãy thêm các biến GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO (và GITHUB_BRANCH) để lưu thay đổi trực tiếp mà không cần sửa code thủ công.'
      }
    };
  }

  let previewFile: { filename: string; buffer: Buffer } | null = null;
  if (body.preview && typeof body.preview === 'object') {
    const pObj = body.preview as Record<string, unknown>;
    if (typeof pObj.filename === 'string' && typeof pObj.content === 'string' && pObj.content.trim()) {
      const checked = validatePreviewPayload({
        filename: pObj.filename,
        content: pObj.content,
        isBase64: Boolean(pObj.isBase64)
      });
      if (!checked.ok) {
        return { statusCode: 400, body: { error: checked.error } };
      }
      previewFile = { filename: checked.filename, buffer: checked.buffer };
    }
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
    e => e.id === manifest.id && e.slug !== slug && e.slug !== previousSlug
  );
  if (conflictingIdEntry) {
    return {
      statusCode: 409,
      body: {
        error: `ID template "${manifest.id}" đã được sử dụng bởi mẫu "${conflictingIdEntry.name}" (${conflictingIdEntry.slug}). Vui lòng chọn ID khác.`
      }
    };
  }

  if (!previewFile) {
    const sourceSlug = previousSlug || slug;
    if (writableLocalFs && fs.existsSync(path.join(templatesDir, sourceSlug))) {
      const existingPrevName = PREVIEW_CANDIDATES.find(c =>
        fs.existsSync(path.join(templatesDir, sourceSlug, c))
      );
      if (existingPrevName) {
        const cleanName = pathSafePreviewFilename(existingPrevName) || 'preview.svg';
        previewFile = {
          filename: cleanName,
          buffer: fs.readFileSync(path.join(templatesDir, sourceSlug, existingPrevName))
        };
      }
    } else if (github.configured) {
      const existingPrevBlob = githubTreeFiles.find(f =>
        PREVIEW_CANDIDATES.some(c => f.path === `public/templates/${sourceSlug}/${c}`)
      );
      if (existingPrevBlob) {
        const fname = existingPrevBlob.path.split('/').pop()!;
        const cleanName = pathSafePreviewFilename(fname) || 'preview.svg';
        previewFile = {
          filename: cleanName,
          buffer: await readGitHubBlobBuffer(github, existingPrevBlob.sha)
        };
      }
    }
  }

  if (!previewFile) {
    previewFile = {
      filename: 'preview.svg',
      buffer: Buffer.from(buildFallbackPreviewSvg(manifest.name, manifest.mode, projectRes.stats), 'utf8')
    };
  }

  const finalManifest: Required<AdminTemplateManifestInput> = {
    ...manifest,
    preview: previewFile.filename,
    projectFile: 'project.json'
  };
  const manifestText = formatManifestJson(finalManifest);

  let updatedCatalog: BuiltTemplateCatalogFile;
  let localUpdated = false;
  let githubCommitted = false;
  let commitSha: string | undefined;
  let commitUrl: string | undefined;
  let savedRevisionId: string | undefined;

  if (writableLocalFs) {
    const historyRoot = getHistoryRootDir(templatesDir);
    if (previousSlug) {
      ensureBaselineSnapshotFromLocalFolder(
        templatesDir,
        historyRoot,
        previousSlug,
        auth.username,
        `Bản trước khi đổi slug sang "${slug}"`
      );
    } else {
      ensureBaselineSnapshotFromLocalFolder(
        templatesDir,
        historyRoot,
        slug,
        auth.username,
        'Bản trước khi cập nhật'
      );
    }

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

    if (previousSlug) {
      const oldDir = path.join(templatesDir, previousSlug);
      if (fs.existsSync(oldDir)) {
        fs.rmSync(oldDir, { recursive: true, force: true });
      }
    }

    const customMsg =
      typeof body.commitMessage === 'string' && body.commitMessage.trim()
        ? body.commitMessage.trim().slice(0, 140)
        : `Cập nhật mẫu "${finalManifest.name}" (v${finalManifest.version})`;
    savedRevisionId =
      writeLocalRevisionSnapshot({
        historyRoot,
        slug,
        author: auth.username,
        message: customMsg,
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
    const filteredEntries = existingCatalogEntries.filter(
      e => e.slug !== slug && e.slug !== previousSlug
    );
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

    const deletePaths: string[] = [];
    for (const f of githubTreeFiles) {
      if (
        f.path.startsWith(`public/templates/${slug}/`) &&
        !upserts.some(u => u.repoPath === f.path)
      ) {
        deletePaths.push(f.path);
      }
      if (previousSlug && f.path.startsWith(`public/templates/${previousSlug}/`)) {
        deletePaths.push(f.path);
      }
    }

    const customMsg =
      typeof body.commitMessage === 'string' && body.commitMessage.trim()
        ? body.commitMessage.trim().slice(0, 140)
        : `chore(templates): update ${slug} and catalog.json`;

    const commitRes = await commitTemplateChangesAtomicallyToGitHub(github, {
      upserts,
      deletePaths,
      expectedHeadSha: githubHeadSha,
      message: `${customMsg}\n\nAdmin: ${auth.username}\nTemplate: ${slug}`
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
      ...(savedRevisionId ? { revisionId: savedRevisionId } : {}),
      message: githubCommitted
        ? `Đã lưu mẫu "${finalManifest.name}", cập nhật catalog.json và đồng bộ commit lên GitHub.`
        : `Đã lưu mẫu "${finalManifest.name}" và cập nhật catalog.json thành công.`
    }
  };
}

export async function handleAdminDeleteTemplate(
  req: AdminRequestInput,
  rawSlug: string
): Promise<AdminServiceResult<AdminMutationSuccessPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const env = req.env || process.env;
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    return { statusCode: 403, body: { error: 'Origin không được phép xóa mẫu.' } };
  }

  const slugRes = validateTemplateSlug(rawSlug);
  if (!slugRes.ok) {
    return { statusCode: 400, body: { error: slugRes.error } };
  }
  const slug = slugRes.slug;

  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);

  if (storageMode === 'readonly_unconfigured') {
    return {
      statusCode: 422,
      body: {
        error:
          'Môi trường serverless (Vercel / Cloudflare Workers) chỉ cho phép đọc tệp tĩnh. Hãy thêm GITHUB_TOKEN, GITHUB_OWNER và GITHUB_REPO để xóa mẫu và đồng bộ catalog.json.'
      }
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
  }

  const targetDir = path.join(templatesDir, slug);
  const existsLocal = writableLocalFs && fs.existsSync(targetDir);
  const githubDeletePaths = githubTreeFiles
    .filter(f => f.path.startsWith(`public/templates/${slug}/`))
    .map(f => f.path);

  if (!existsLocal && githubDeletePaths.length === 0) {
    return { statusCode: 404, body: { error: `Không tìm thấy thư mục mẫu "${slug}" để xóa.` } };
  }

  let updatedCatalog: BuiltTemplateCatalogFile;
  let localUpdated = false;
  let githubCommitted = false;
  let commitSha: string | undefined;
  let commitUrl: string | undefined;

  if (writableLocalFs && existsLocal) {
    const historyRoot = getHistoryRootDir(templatesDir);
    ensureBaselineSnapshotFromLocalFolder(
      templatesDir,
      historyRoot,
      slug,
      auth.username,
      `Sao lưu trước khi xóa mẫu "${slug}"`
    );
    fs.rmSync(targetDir, { recursive: true, force: true });
    updatedCatalog = buildTemplateCatalogFromDir(templatesDir, { writeOutput: true });
    localUpdated = true;
  } else {
    updatedCatalog = buildSortedCatalogObject(
      existingCatalogEntries.filter(e => e.slug !== slug)
    );
  }

  if (github.configured) {
    const commitRes = await commitTemplateChangesAtomicallyToGitHub(github, {
      upserts: [
        {
          repoPath: 'public/templates/catalog.json',
          content: Buffer.from(`${JSON.stringify(updatedCatalog, null, 2)}\n`, 'utf8')
        }
      ],
      deletePaths: githubDeletePaths,
      expectedHeadSha: githubHeadSha,
      message: `chore(templates): delete ${slug} and update catalog.json\n\nAdmin: ${auth.username}`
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
      message: githubCommitted
        ? `Đã xóa mẫu "${slug}", cập nhật catalog.json và commit lên GitHub.`
        : `Đã xóa mẫu "${slug}" và cập nhật catalog.json.`
    }
  };
}

export async function handleAdminRebuildCatalog(
  req: AdminRequestInput
): Promise<AdminServiceResult<AdminMutationSuccessPayload | { error: string }>> {
  const auth = await requireAdminAuth(req);
  if (!auth.ok) return auth.result as AdminServiceResult<{ error: string }>;

  const env = req.env || process.env;
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    return { statusCode: 403, body: { error: 'Origin không hợp lệ.' } };
  }

  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);

  if (storageMode === 'readonly_unconfigured') {
    return {
      statusCode: 422,
      body: { error: 'Không thể ghi lại catalog.json trên môi trường chỉ đọc khi chưa cấu hình GitHub.' }
    };
  }

  let catalog: BuiltTemplateCatalogFile;
  let localUpdated = false;
  let githubCommitted = false;
  let commitSha: string | undefined;
  let commitUrl: string | undefined;

  if (writableLocalFs) {
    catalog = buildTemplateCatalogFromDir(templatesDir, { writeOutput: true });
    localUpdated = true;
  } else {
    const ghState = await readTemplatesCatalogFromGitHub(github);
    catalog = ghState.catalog;
  }

  if (github.configured) {
    const ghHead = writableLocalFs ? (await listGitHubDirectoryTree(github, 'public/templates')).headCommitSha : undefined;
    const commitRes = await commitTemplateChangesAtomicallyToGitHub(github, {
      upserts: [
        {
          repoPath: 'public/templates/catalog.json',
          content: Buffer.from(`${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
        }
      ],
      expectedHeadSha: ghHead,
      message: `chore(templates): rebuild catalog.json (${catalog.totalTemplates} templates)\n\nAdmin: ${auth.username}`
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
      slug: 'catalog.json',
      catalog,
      storageMode,
      localUpdated,
      githubCommitted,
      ...(commitSha ? { commitSha } : {}),
      ...(commitUrl ? { commitUrl } : {}),
      message: `Đã đồng bộ lại catalog.json (${catalog.totalTemplates} mẫu).`
    }
  };
}

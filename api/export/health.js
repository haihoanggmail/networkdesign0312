// Auto-generated for Vercel Node.js ESM runtime from src/server/vercel/*.ts via scripts/build-vercel-api.ts

var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/utils/viewer3dRuntimeBundle.ts
var viewer3dRuntimeBundle_exports = {};
__export(viewer3dRuntimeBundle_exports, {
  VIEWER_3D_RUNTIME_ASSET_PATH: () => VIEWER_3D_RUNTIME_ASSET_PATH,
  VIEWER_3D_RUNTIME_HASH: () => VIEWER_3D_RUNTIME_HASH,
  isHashedViewer3DRuntimeVersion: () => isHashedViewer3DRuntimeVersion,
  loadViewer3DRuntimeJs: () => loadViewer3DRuntimeJs,
  resetViewer3DRuntimeCacheForTests: () => resetViewer3DRuntimeCacheForTests,
  resolveViewer3DRuntimeFallbackUrl: () => resolveViewer3DRuntimeFallbackUrl,
  resolveViewer3DRuntimeUrl: () => resolveViewer3DRuntimeUrl
});
function isHashedViewer3DRuntimeVersion(hash = VIEWER_3D_RUNTIME_HASH) {
  return /^[a-f0-9]{6,32}$/i.test((hash || "").trim());
}
function getNormalizedBaseUrl() {
  const metaEnv = import.meta.env;
  const base = typeof metaEnv?.BASE_URL === "string" && metaEnv.BASE_URL ? metaEnv.BASE_URL : "/";
  return base.endsWith("/") ? base.slice(0, -1) : base;
}
function resolveViewer3DRuntimeFallbackUrl(hash = VIEWER_3D_RUNTIME_HASH) {
  const normalizedBase = getNormalizedBaseUrl();
  return `${normalizedBase}${VIEWER_3D_RUNTIME_ASSET_PATH}?v=${encodeURIComponent(hash)}`;
}
function resolveViewer3DRuntimeUrl(hash = VIEWER_3D_RUNTIME_HASH) {
  const normalizedBase = getNormalizedBaseUrl();
  if (isHashedViewer3DRuntimeVersion(hash)) {
    return `${normalizedBase}/assets/viewer-3d-runtime.${encodeURIComponent(hash.trim())}.js`;
  }
  return resolveViewer3DRuntimeFallbackUrl(hash);
}
async function fetchValidRuntimeScript(url) {
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) {
    return null;
  }
  const text = await res.text();
  if (!text || !text.includes("HachihiViewer3D")) {
    return null;
  }
  return text;
}
async function fetchViewerRuntimeInternal() {
  if (typeof window !== "undefined" && typeof fetch === "function") {
    const primaryUrl = resolveViewer3DRuntimeUrl();
    const fallbackUrl = resolveViewer3DRuntimeFallbackUrl();
    const primaryText = await fetchValidRuntimeScript(primaryUrl);
    if (primaryText) {
      return primaryText;
    }
    if (fallbackUrl !== primaryUrl) {
      const fallbackText = await fetchValidRuntimeScript(fallbackUrl);
      if (fallbackText) {
        return fallbackText;
      }
    }
    const probe = await fetch(primaryUrl, { credentials: "same-origin" });
    if (!probe.ok) {
      throw new Error(`Kh\xF4ng th\u1EC3 t\u1EA3i offline 3D viewer runtime (${probe.status}).`);
    }
    throw new Error("T\u1EC7p 3D viewer runtime kh\xF4ng h\u1EE3p l\u1EC7.");
  }
  if (typeof process !== "undefined" && process.versions?.node) {
    const nodeFs = "node:fs/promises";
    const nodePath = "node:path";
    const fs = await import(
      /* @vite-ignore */
      nodeFs
    );
    const path = await import(
      /* @vite-ignore */
      nodePath
    );
    const filePath = path.resolve(process.cwd(), "public/assets/viewer-3d-runtime.js");
    return fs.readFile(filePath, "utf8");
  }
  throw new Error("M\xF4i tr\u01B0\u1EDDng hi\u1EC7n t\u1EA1i kh\xF4ng h\u1ED7 tr\u1EE3 t\u1EA3i offline 3D viewer runtime.");
}
function loadViewer3DRuntimeJs() {
  if (!cachedRuntimePromise) {
    cachedRuntimePromise = fetchViewerRuntimeInternal().catch((err) => {
      cachedRuntimePromise = null;
      throw err;
    });
  }
  return cachedRuntimePromise;
}
function resetViewer3DRuntimeCacheForTests() {
  cachedRuntimePromise = null;
}
var VIEWER_3D_RUNTIME_ASSET_PATH, VIEWER_3D_RUNTIME_HASH, cachedRuntimePromise;
var init_viewer3dRuntimeBundle = __esm({
  "src/utils/viewer3dRuntimeBundle.ts"() {
    VIEWER_3D_RUNTIME_ASSET_PATH = "/assets/viewer-3d-runtime.js";
    VIEWER_3D_RUNTIME_HASH = typeof __VIEWER_3D_RUNTIME_HASH__ !== "undefined" && __VIEWER_3D_RUNTIME_HASH__ ? __VIEWER_3D_RUNTIME_HASH__ : "dev";
    cachedRuntimePromise = null;
  }
});

// src/server/export/exportHtmlConfig.ts
import crypto from "node:crypto";

// src/config/appInfo.ts
var APP_VERSION = typeof __APP_VERSION__ !== "undefined" && __APP_VERSION__ ? __APP_VERSION__ : "3.1.1";
var APP_BUILD_HASH = typeof __BUILD_HASH__ !== "undefined" && __BUILD_HASH__ ? __BUILD_HASH__ : "local";
var APP_BUILD_DATE = typeof __BUILD_DATE__ !== "undefined" && __BUILD_DATE__ ? __BUILD_DATE__ : "2026-11-16";
var TEMPLATE_CATALOG_STAMP = typeof __TEMPLATE_CATALOG_HASH__ !== "undefined" && __TEMPLATE_CATALOG_HASH__ ? __TEMPLATE_CATALOG_HASH__ : "local";
var viteEnv = import.meta.env || {};
var DEFAULT_FEEDBACK_FORM_URL = "https://forms.gle/qEkFLC1sCtZmRRcU8";
var FEEDBACK_FORM_URL = (viteEnv.VITE_FEEDBACK_FORM_URL || DEFAULT_FEEDBACK_FORM_URL).trim();
var FEEDBACK_PREFILL_ENTRIES = {
  version: (viteEnv.VITE_FEEDBACK_ENTRY_VERSION || "").trim(),
  build: (viteEnv.VITE_FEEDBACK_ENTRY_BUILD || "").trim(),
  mode: (viteEnv.VITE_FEEDBACK_ENTRY_MODE || "").trim(),
  device: (viteEnv.VITE_FEEDBACK_ENTRY_DEVICE || "").trim()
};

// src/server/export/exportHtmlConfig.ts
var ALL_SCOPES = ["2d", "3d", "both"];
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function toPositiveInt(raw, fallback, min = 1) {
  if (!raw || !/^\d+$/.test(raw.trim())) return fallback;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) && n >= min ? n : fallback;
}
function parseLooseJsonObject(raw) {
  let text = raw.replace(/^\uFEFF/, "").trim();
  text = text.replace(/^[A-Z][A-Z0-9_]*\s*=\s*/, "");
  text = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const tryParse = (t) => {
    try {
      return JSON.parse(t);
    } catch {
      return void 0;
    }
  };
  const unwrap = (value) => {
    let v = value;
    for (let i = 0; i < 2 && typeof v === "string"; i += 1) v = tryParse(v.trim());
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  };
  const direct = unwrap(tryParse(text));
  if (direct) return direct;
  const q = text[0];
  if ((q === "'" || q === '"') && text.length > 1 && text[text.length - 1] === q) {
    const inner = unwrap(tryParse(text.slice(1, -1).trim()));
    if (inner) return inner;
  }
  if (text.startsWith("{") && text.endsWith("}")) {
    const out = {};
    for (const part of text.slice(1, -1).split(",")) {
      const m = /^\s*["']?([A-Za-z0-9_.-]+)["']?\s*:\s*["']?([^"'\s]+)["']?\s*$/.exec(part);
      if (m) out[m[1]] = m[2];
    }
    if (Object.keys(out).length > 0) return out;
  }
  return null;
}
function parseApiClients(rawJson, defaultRateLimit) {
  if (!rawJson || !rawJson.trim()) return [];
  const parsed = parseLooseJsonObject(rawJson);
  if (!parsed) return [];
  const clients = [];
  for (const [clientId, entry] of Object.entries(parsed)) {
    if (!/^[A-Za-z0-9_.-]{1,64}$/.test(clientId)) continue;
    let secret;
    let hash;
    let enabled = true;
    let rateLimit = defaultRateLimit;
    let allowedScopes = ALL_SCOPES;
    if (typeof entry === "string") {
      secret = entry;
    } else if (entry && typeof entry === "object") {
      const o = entry;
      if (typeof o.key === "string") secret = o.key;
      if (typeof o.hash === "string") hash = o.hash;
      if (o.enabled === false) enabled = false;
      if (typeof o.rateLimit === "number" && Number.isInteger(o.rateLimit) && o.rateLimit > 0) {
        rateLimit = o.rateLimit;
      }
      if (Array.isArray(o.allowedScopes)) {
        const filtered = o.allowedScopes.filter(
          (s) => ALL_SCOPES.includes(s)
        );
        if (filtered.length > 0) allowedScopes = filtered;
      }
    }
    if (secret && secret.startsWith("sha256:")) {
      hash = secret.slice("sha256:".length);
      secret = void 0;
    }
    let apiKeyHash;
    if (hash && /^[a-f0-9]{64}$/i.test(hash)) apiKeyHash = hash.toLowerCase();
    else if (secret && secret.length >= 16) apiKeyHash = sha256Hex(secret);
    if (!apiKeyHash) continue;
    clients.push({ clientId, apiKeyHash, enabled, rateLimit, allowedScopes });
  }
  return clients;
}
function loadClients(env, defaultRateLimit) {
  const clients = parseApiClients(env.EXPORT_API_KEYS_JSON, defaultRateLimit);
  const single = (env.EXPORT_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (single.length >= 16 && !clients.some((c) => c.clientId === "DEFAULT")) {
    clients.push({
      clientId: "DEFAULT",
      apiKeyHash: sha256Hex(single),
      enabled: true,
      rateLimit: defaultRateLimit,
      allowedScopes: ALL_SCOPES
    });
  }
  return clients;
}
function loadExportApiConfig(env = process.env) {
  const defaultRateLimit = toPositiveInt(env.EXPORT_API_RATE_LIMIT, 30);
  const onVercel = Boolean(env.VERCEL);
  return {
    enabled: (env.EXPORT_API_ENABLED || "").trim().toLowerCase() === "true",
    // Mặc định 'google' (đúng đặc tả: chỉ báo thành công khi đã lưu Drive + ghi Sheets). 'none' phải bật chủ động.
    storageMode: (env.EXPORT_API_STORAGE_MODE || "").trim().toLowerCase() === "none" ? "none" : "google",
    clients: loadClients(env, defaultRateLimit),
    maxBodyBytes: toPositiveInt(env.EXPORT_API_MAX_BODY_BYTES, 10 * 1024 * 1024),
    maxHtmlBytes: toPositiveInt(env.EXPORT_API_MAX_HTML_BYTES, 40 * 1024 * 1024),
    defaultRateLimit,
    maxConcurrent: toPositiveInt(env.EXPORT_API_MAX_CONCURRENT, 4),
    timeoutMs: toPositiveInt(env.EXPORT_API_TIMEOUT_MS, 12e4, 1e3),
    apiVersion: (env.API_VERSION || "1.0.0").trim(),
    exporterVersion: (env.EXPORTER_VERSION || APP_VERSION).trim(),
    // Vercel Functions giới hạn body response ~4.5MB; chừa biên an toàn.
    maxResponseBytes: onVercel ? 44e5 : void 0
  };
}

// src/server/google/googleStorageConfig.ts
var FOLDER_ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;
var SPREADSHEET_ID_PATTERN = /^[A-Za-z0-9_-]{20,100}$/;
var WORKSHEET_NAME_PATTERN = /^[A-Za-z0-9_ .-]{1,60}$/;
function clean(v) {
  const t = (v || "").trim();
  return t || void 0;
}
function loadGoogleStorageConfig(env = process.env) {
  const missing = [];
  const serviceAccountBase64 = clean(env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64);
  const rootFolderId = clean(env.GOOGLE_DRIVE_ROOT_FOLDER_ID);
  const jsonFolderId = clean(env.GOOGLE_DRIVE_JSON_FOLDER_ID);
  const htmlFolderId = clean(env.GOOGLE_DRIVE_HTML_FOLDER_ID);
  const systemFolderId = clean(env.GOOGLE_DRIVE_SYSTEM_FOLDER_ID);
  const spreadsheetId = clean(env.GOOGLE_SHEETS_SPREADSHEET_ID);
  const worksheetName = clean(env.GOOGLE_SHEETS_WORKSHEET_NAME) || "API_LOG";
  const impersonateUser = clean(env.GOOGLE_IMPERSONATE_USER);
  if (!serviceAccountBase64) missing.push("GOOGLE_SERVICE_ACCOUNT_JSON_BASE64");
  if (!spreadsheetId) missing.push("GOOGLE_SHEETS_SPREADSHEET_ID");
  if (!rootFolderId && !(jsonFolderId && htmlFolderId && systemFolderId)) {
    missing.push("GOOGLE_DRIVE_ROOT_FOLDER_ID (ho\u1EB7c \u0111\u1EE7 GOOGLE_DRIVE_JSON_FOLDER_ID + _HTML_ + _SYSTEM_)");
  }
  for (const [name, value] of [
    ["GOOGLE_DRIVE_ROOT_FOLDER_ID", rootFolderId],
    ["GOOGLE_DRIVE_JSON_FOLDER_ID", jsonFolderId],
    ["GOOGLE_DRIVE_HTML_FOLDER_ID", htmlFolderId],
    ["GOOGLE_DRIVE_SYSTEM_FOLDER_ID", systemFolderId]
  ]) {
    if (value && !FOLDER_ID_PATTERN.test(value)) missing.push(`${name} (\u0111\u1ECBnh d\u1EA1ng kh\xF4ng h\u1EE3p l\u1EC7)`);
  }
  if (spreadsheetId && !SPREADSHEET_ID_PATTERN.test(spreadsheetId)) {
    missing.push("GOOGLE_SHEETS_SPREADSHEET_ID (\u0111\u1ECBnh d\u1EA1ng kh\xF4ng h\u1EE3p l\u1EC7)");
  }
  if (!WORKSHEET_NAME_PATTERN.test(worksheetName)) {
    missing.push("GOOGLE_SHEETS_WORKSHEET_NAME (\u0111\u1ECBnh d\u1EA1ng kh\xF4ng h\u1EE3p l\u1EC7)");
  }
  if (impersonateUser && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(impersonateUser)) {
    missing.push("GOOGLE_IMPERSONATE_USER (kh\xF4ng ph\u1EA3i email h\u1EE3p l\u1EC7)");
  }
  if ((env.GOOGLE_DRIVE_PRIVATE || "true").trim().toLowerCase() === "false") {
    missing.push("GOOGLE_DRIVE_PRIVATE=false kh\xF4ng \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3 (file lu\xF4n private)");
  }
  if (missing.length > 0 || !serviceAccountBase64 || !spreadsheetId) return { ok: false, missing };
  return {
    ok: true,
    config: {
      serviceAccountBase64,
      rootFolderId,
      jsonFolderId,
      htmlFolderId,
      systemFolderId,
      spreadsheetId,
      worksheetName,
      impersonateUser,
      drivePrivate: true
    }
  };
}

// src/server/export/exportHtmlHealth.ts
async function buildExportHealthPayload(env = process.env) {
  const config = loadExportApiConfig(env);
  let exporter = "unavailable";
  try {
    const { loadViewer3DRuntimeJs: loadViewer3DRuntimeJs2 } = await Promise.resolve().then(() => (init_viewer3dRuntimeBundle(), viewer3dRuntimeBundle_exports));
    const js = await loadViewer3DRuntimeJs2();
    if (js.includes("HachihiViewer3D")) exporter = "available";
  } catch {
    exporter = "unavailable";
  }
  const google = loadGoogleStorageConfig(env);
  const none = config.storageMode === "none";
  const storage = none ? "disabled" : google.ok ? "configured" : "not_configured";
  return {
    success: exporter === "available" && (none || google.ok) && config.enabled && config.clients.length > 0,
    service: "network-export-api",
    enabled: config.enabled,
    storageMode: config.storageMode,
    apiKeysLoaded: config.clients.length,
    exporter,
    googleDrive: storage,
    googleSheets: storage,
    version: config.apiVersion
  };
}

// src/server/vercel/exportHealth.ts
async function handler(_req, res) {
  const payload = await buildExportHealthPayload();
  res.setHeader("Cache-Control", "no-store");
  res.status(payload.success ? 200 : 503).json(payload);
}
export {
  handler as default
};

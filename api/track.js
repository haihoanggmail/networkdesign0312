// Auto-generated for Vercel Node.js ESM runtime from src/server/vercel/*.ts via scripts/build-vercel-api.ts


// src/server/chatSecurity.ts
function getSingleHeader(headers, name) {
  const lower = name.toLowerCase();
  const direct = headers[lower] ?? headers[name];
  if (typeof direct === "string") return direct.trim() || void 0;
  if (Array.isArray(direct) && direct.length > 0) {
    return typeof direct[0] === "string" ? direct[0].trim() || void 0 : void 0;
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      if (typeof v === "string") return v.trim() || void 0;
      if (Array.isArray(v) && typeof v[0] === "string") return v[0].trim() || void 0;
    }
  }
  return void 0;
}
function normalizeIp(raw) {
  if (!raw) return null;
  let ip = raw.trim();
  if (!ip) return null;
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  if (ip.length > 64 || !/^[0-9a-fA-F:.]+$/.test(ip)) return null;
  return ip;
}
function extractTrustedClientIp(headers, expressResolvedIp, env = process.env) {
  const trustEdgeHeaders = (env.VERCEL || "").trim() === "1" || (env.CF_WORKERS || "").trim() === "1" || (env.TRUST_PROXY_HEADERS || "").trim().toLowerCase() === "true";
  const resolved = normalizeIp(expressResolvedIp);
  const isLoopbackSocket = resolved === "127.0.0.1" || resolved === "::1";
  if (resolved && !isLoopbackSocket && !trustEdgeHeaders) {
    return resolved;
  }
  const vercelFwd = getSingleHeader(headers, "x-vercel-forwarded-for");
  if (vercelFwd) {
    const first = normalizeIp(vercelFwd.split(",")[0]);
    if (first) return first;
  }
  if (trustEdgeHeaders) {
    const cfIp = normalizeIp(getSingleHeader(headers, "cf-connecting-ip"));
    if (cfIp) return cfIp;
    const realIp = normalizeIp(getSingleHeader(headers, "x-real-ip"));
    if (realIp) return realIp;
  }
  if (resolved && !isLoopbackSocket) {
    return resolved;
  }
  const xff = getSingleHeader(headers, "x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => normalizeIp(p)).filter((p) => Boolean(p));
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return resolved || "anonymous-client";
}
function isOriginAllowed(headers, env = process.env) {
  const origin = getSingleHeader(headers, "origin");
  if (!origin) {
    const secFetchSite = getSingleHeader(headers, "sec-fetch-site")?.toLowerCase();
    if (secFetchSite === "cross-site") {
      return false;
    }
    return true;
  }
  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }
  const forwardedHost = getSingleHeader(headers, "x-forwarded-host");
  const directHost = getSingleHeader(headers, "host");
  const allowedHosts = /* @__PURE__ */ new Set();
  for (const hostHeader of [forwardedHost, directHost]) {
    if (!hostHeader) continue;
    for (const item of hostHeader.split(",")) {
      const normalized = item.trim().toLowerCase();
      if (normalized) allowedHosts.add(normalized);
    }
  }
  if (allowedHosts.has(parsedOrigin.host.toLowerCase())) {
    return true;
  }
  const candidates = [];
  const configuredAppUrl = env.APP_URL?.trim();
  if (configuredAppUrl && configuredAppUrl !== "MY_APP_URL") {
    candidates.push(configuredAppUrl);
  }
  const extraOrigins = env.ALLOWED_ORIGINS?.trim();
  if (extraOrigins) {
    for (const item of extraOrigins.split(",")) {
      const trimmed = item.trim();
      if (trimmed) candidates.push(trimmed);
    }
  }
  for (const candidate of candidates) {
    try {
      const candidateOrigin = new URL(candidate).origin;
      if (parsedOrigin.origin === candidateOrigin) return true;
    } catch {
    }
  }
  return false;
}

// src/server/trackService.ts
var VALID_TRACK_ACTIONS = /* @__PURE__ */ new Set(["visit", "template", "save", "export"]);
var TRACK_RATE_LIMIT_PER_MIN = 40;
var TRACK_TIMEOUT_MS = 1e4;
var TRACK_MAX_BODY_BYTES = 32768;
var TRACK_MAX_BATCH_EVENTS = 25;
var ipRateWindows = /* @__PURE__ */ new Map();
var RATE_WINDOW_MS = 6e4;
function checkTrackRateLimit(ip, nowMs = Date.now(), limitPerMin = TRACK_RATE_LIMIT_PER_MIN) {
  if (ipRateWindows.size > 2e3) {
    for (const [key, entry] of ipRateWindows.entries()) {
      if (nowMs - entry.windowStartMs >= RATE_WINDOW_MS) {
        ipRateWindows.delete(key);
      }
    }
  }
  const existing = ipRateWindows.get(ip);
  if (!existing || nowMs - existing.windowStartMs >= RATE_WINDOW_MS) {
    ipRateWindows.set(ip, { windowStartMs: nowMs, count: 1 });
    return true;
  }
  if (existing.count >= limitPerMin) {
    return false;
  }
  existing.count += 1;
  return true;
}
function formatVietnamTime(date = /* @__PURE__ */ new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).formatToParts(date);
    const map = {};
    for (const p of parts) {
      if (p.type !== "literal") {
        map[p.type] = p.value;
      }
    }
    const hh = map.hour === "24" ? "00" : map.hour;
    if (map.year && map.month && map.day && hh && map.minute && map.second) {
      return `${map.year}-${map.month}-${map.day} ${hh}:${map.minute}:${map.second}`;
    }
  } catch {
  }
  const vnMs = date.getTime() + 7 * 60 * 60 * 1e3;
  return new Date(vnMs).toISOString().slice(0, 19).replace("T", " ");
}
function sanitizeSpreadsheetCell(value, maxLength = 256) {
  if (value === null || value === void 0) return "";
  let str = String(value).replace(/[\r\n\0]+/g, " ").trim();
  if (str.length > maxLength) {
    str = str.slice(0, maxLength);
  }
  if (!str) return "";
  if (/^[\s\t]*[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}
function isValidAppsScriptUrl(rawUrl, allowLocalTestUrl = false) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol === "https:" && parsed.hostname === "script.google.com") {
    return true;
  }
  if (allowLocalTestUrl && parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")) {
    return true;
  }
  return false;
}
function extractGeoFromHeaders(headers) {
  const country = getSingleHeader(headers, "x-vercel-ip-country") || getSingleHeader(headers, "cf-ipcountry") || "";
  const rawCity = getSingleHeader(headers, "x-vercel-ip-city") || getSingleHeader(headers, "cf-ipcity") || "";
  let city = rawCity;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }
  return {
    country: sanitizeSpreadsheetCell(country, 64),
    city: sanitizeSpreadsheetCell(city, 100)
  };
}
function readOptionalStringField(obj, key, maxLength) {
  const raw = obj[key];
  if (raw === void 0 || raw === null) return { ok: true, value: "" };
  if (typeof raw !== "string") return { ok: false };
  return { ok: true, value: sanitizeSpreadsheetCell(raw, maxLength) };
}
function validateSingleTrackObject(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw;
  const actionRaw = typeof obj.action === "string" ? obj.action.trim() : "";
  if (!VALID_TRACK_ACTIONS.has(actionRaw)) {
    return null;
  }
  const visitRaw = typeof obj.visitId === "string" ? obj.visitId.trim() : "";
  const sessionRaw = typeof obj.sessionId === "string" ? obj.sessionId.trim() : "";
  if (!visitRaw || visitRaw.length > 80 || !sessionRaw || sessionRaw.length > 80) {
    return null;
  }
  const detail = readOptionalStringField(obj, "detail", 300);
  const device = readOptionalStringField(obj, "device", 120);
  const language = readOptionalStringField(obj, "language", 32);
  const resolution = readOptionalStringField(obj, "resolution", 32);
  if (!detail.ok || !device.ok || !language.ok || !resolution.ok) {
    return null;
  }
  return {
    action: actionRaw,
    visitId: sanitizeSpreadsheetCell(visitRaw, 80),
    sessionId: sanitizeSpreadsheetCell(sessionRaw, 80),
    detail: detail.value,
    device: device.value,
    language: language.value,
    resolution: resolution.value
  };
}
function validateTrackBatchPayload(body) {
  let parsed = body;
  if (typeof parsed === "string") {
    if (Buffer.byteLength(parsed, "utf8") > TRACK_MAX_BODY_BYTES) return null;
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object") {
    return null;
  }
  if (!Array.isArray(parsed) && Array.isArray(parsed.events)) {
    const rawEvents = parsed.events;
    if (rawEvents.length === 0 || rawEvents.length > TRACK_MAX_BATCH_EVENTS) {
      return null;
    }
    const validEvents = [];
    for (const item of rawEvents) {
      const validated = validateSingleTrackObject(item);
      if (!validated) return null;
      validEvents.push(validated);
    }
    return validEvents;
  }
  const single = validateSingleTrackObject(parsed);
  return single ? [single] : null;
}
function logTrackWarning(reason, detail) {
  if (typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn(`[Track] ${reason}${detail ? ` (${detail})` : ""}`);
  }
}
function isHtmlAuthOrErrorResponse(contentType, bodyText) {
  const lowerCt = contentType.toLowerCase();
  if (lowerCt.includes("text/html") || lowerCt.includes("application/xhtml+xml")) {
    return true;
  }
  const trimmed = bodyText.trimStart();
  if (/^(<!doctype\s+html|<html[\s>])/i.test(trimmed)) {
    return true;
  }
  if (/accounts\.google\.com|ServiceLogin/i.test(bodyText)) {
    return true;
  }
  return false;
}
async function handleTrackRequest(input) {
  const okResponse = (forwarded, skipReason) => ({
    statusCode: 200,
    body: { ok: true },
    forwarded,
    ...skipReason ? { skipReason } : {}
  });
  try {
    const method = (input.method || "POST").toUpperCase();
    if (method !== "POST") {
      return okResponse(false, "method_not_post");
    }
    if (typeof input.rawByteLength === "number" && input.rawByteLength > TRACK_MAX_BODY_BYTES) {
      logTrackWarning("payload_too_large");
      return okResponse(false, "payload_too_large");
    }
    const env = input.env || process.env;
    const headers = input.headers || {};
    if (!isOriginAllowed(headers, env)) {
      logTrackWarning("origin_denied");
      return okResponse(false, "origin_denied");
    }
    const clientIp = extractTrustedClientIp(headers, input.remoteIp, env);
    const now = input.now || /* @__PURE__ */ new Date();
    if (!checkTrackRateLimit(clientIp, now.getTime())) {
      return okResponse(false, "rate_limited");
    }
    const rawUrlSheet = env.URL_SHEET?.trim() || "";
    const urlSheet = rawUrlSheet.replace(/^(['"])(.*)\1$/, "$2").trim();
    const rawSecret = (env.SERECT_SHEET || env.SECRET_SHEET)?.trim() || "";
    const secretSheet = rawSecret.replace(/^(['"])(.*)\1$/, "$2").trim();
    if (!urlSheet || !secretSheet) {
      logTrackWarning("missing_env", !urlSheet ? "URL_SHEET missing" : "SERECT_SHEET/SECRET_SHEET missing");
      return okResponse(false, "missing_env");
    }
    if (!isValidAppsScriptUrl(urlSheet, Boolean(input.allowLocalTestUrl))) {
      logTrackWarning("invalid_sheet_url");
      return okResponse(false, "invalid_sheet_url");
    }
    try {
      const parsedUrl = new URL(urlSheet);
      if (parsedUrl.hostname === "script.google.com" && !parsedUrl.pathname.endsWith("/exec")) {
        logTrackWarning("non_exec_url", "URL_SHEET should be the Web App /exec URL");
      }
    } catch {
    }
    const events = validateTrackBatchPayload(input.body);
    if (!events || events.length === 0) {
      logTrackWarning("invalid_payload");
      return okResponse(false, "invalid_payload");
    }
    const geo = extractGeoFromHeaders(headers);
    const timeStr = sanitizeSpreadsheetCell(formatVietnamTime(now), 40);
    const ipStr = sanitizeSpreadsheetCell(clientIp, 64);
    const buildSheetRowObj = (ev) => ({
      time: timeStr,
      ip: ipStr,
      country: geo.country,
      city: geo.city,
      visitId: ev.visitId,
      sessionId: ev.sessionId,
      action: ev.action,
      detail: ev.detail,
      device: ev.device,
      language: ev.language,
      resolution: ev.resolution
    });
    const outboundBody = events.length === 1 ? {
      secret: secretSheet,
      ...buildSheetRowObj(events[0])
    } : {
      secret: secretSheet,
      events: events.map(buildSheetRowObj)
    };
    const fetchFn = input.fetchImpl || fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TRACK_TIMEOUT_MS);
    try {
      const response = await fetchFn(urlSheet, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(outboundBody),
        redirect: "follow",
        signal: controller.signal
      });
      if (!response.ok) {
        const reason = `upstream_http_${response.status}`;
        logTrackWarning(reason);
        return okResponse(false, reason);
      }
      const contentType = response.headers?.get?.("content-type") || "";
      const text = await response.text().catch(() => "");
      if (text && isHtmlAuthOrErrorResponse(contentType, text)) {
        logTrackWarning(
          "upstream_html_auth",
          "Apps Script returned HTML instead of JSON; ensure Web App deployment access is Anyone and URL ends with /exec"
        );
        return okResponse(false, "upstream_html_auth");
      }
      if (text) {
        try {
          const parsed = JSON.parse(text);
          if (parsed.ok === false || parsed.skipped === true) {
            const detailReason = typeof parsed.reason === "string" && parsed.reason.trim() ? parsed.reason.trim().slice(0, 64) : void 0;
            logTrackWarning("upstream_skipped", detailReason);
            return okResponse(false, detailReason ? `upstream_skipped:${detailReason}` : "upstream_skipped");
          }
        } catch {
        }
      }
      return okResponse(true);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      const reason = isAbort ? "timeout" : "network_error";
      logTrackWarning(reason, err instanceof Error ? err.message : void 0);
      return okResponse(false, reason);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    logTrackWarning("unexpected_error", err instanceof Error ? err.message : void 0);
    return okResponse(false, "unexpected_error");
  }
}

// src/server/vercel/track.ts
function parseJsonBodyIfString(body) {
  if (Buffer.isBuffer(body)) {
    return parseJsonBodyIfString(body.toString("utf8"));
  }
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}
async function readStreamBody(req) {
  if (req.body !== void 0) {
    return { body: parseJsonBodyIfString(req.body) };
  }
  if (typeof req.on !== "function" || req.readableEnded) {
    return { body: void 0 };
  }
  const raw = await new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    req.on?.("data", (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += buf.length;
      if (total <= TRACK_MAX_BODY_BYTES + 256) {
        chunks.push(buf);
      }
    });
    req.on?.("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on?.("error", () => resolve(""));
  });
  return {
    body: parseJsonBodyIfString(raw),
    rawByteLength: raw ? Buffer.byteLength(raw, "utf8") : void 0
  };
}
async function handler(req, res) {
  try {
    const headers = req.headers || {};
    const contentLengthHeader = headers["content-length"];
    const headerByteLength = typeof contentLengthHeader === "string" && /^\d+$/.test(contentLengthHeader) ? Number(contentLengthHeader) : void 0;
    const { body, rawByteLength } = await readStreamBody(req);
    const result = await handleTrackRequest({
      method: req.method,
      headers,
      body,
      rawByteLength: headerByteLength ?? rawByteLength,
      remoteIp: req.socket?.remoteAddress
    });
    if (typeof res.setHeader === "function") {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader(
        "X-Track-Status",
        result.forwarded ? "forwarded" : `skipped:${result.skipReason || "unknown"}`
      );
    }
    res.status(result.statusCode).json(result.body);
  } catch {
    if (typeof res.setHeader === "function") {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Track-Status", "skipped:handler_error");
    }
    res.status(200).json({ ok: true });
  }
}
export {
  handler as default
};

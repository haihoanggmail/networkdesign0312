// Auto-generated for Vercel Node.js ESM runtime from src/server/vercel/*.ts via scripts/build-vercel-api.ts


// src/server/chatService.ts
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// src/server/chatTypes.ts
var MAX_MESSAGE_CHARS = 4e3;
var MAX_HISTORY_TURNS = 16;
var MAX_TOTAL_HISTORY_CHARS = 24e3;
var MAX_CHAT_BODY_BYTES = 512 * 1024;
var GEMINI_TIMEOUT_MS = 45e3;
var MAX_OUTPUT_TOKENS = 2048;
var DEFAULT_GEMINI_MODEL_DEEP = "gemini-2.5-pro";
var DEFAULT_GEMINI_MODEL_FAST = "gemini-2.5-flash";
function getAiRuntimeConfig(env = process.env) {
  const rawKey = env.GEMINI_API_KEY?.trim();
  const aiConfigured = Boolean(
    rawKey && rawKey !== "MY_GEMINI_API_KEY" && rawKey !== "YOUR_GEMINI_API_KEY"
  );
  return {
    apiKey: aiConfigured ? rawKey : void 0,
    aiConfigured
  };
}

// src/server/chatSecurity.ts
var DEFAULT_CHAT_RATE_LIMIT_PER_MIN = 15;
var DEFAULT_CHAT_DAILY_QUOTA = 200;
var chatRateBuckets = /* @__PURE__ */ new Map();
function checkChatRateAndQuota(clientKey, env = process.env, nowMs = Date.now()) {
  const key = (clientKey || "anonymous-client").trim() || "anonymous-client";
  const perMinuteLimit = Math.max(
    1,
    Number.parseInt(env.GEMINI_RATE_LIMIT_PER_MIN || "", 10) || DEFAULT_CHAT_RATE_LIMIT_PER_MIN
  );
  const dailyQuota = Math.max(
    1,
    Number.parseInt(env.GEMINI_DAILY_QUOTA_PER_USER || "", 10) || DEFAULT_CHAT_DAILY_QUOTA
  );
  const dayKey = new Date(nowMs).toISOString().slice(0, 10);
  const existing = chatRateBuckets.get(key);
  const bucket = existing ? { ...existing } : {
    minuteWindowStartMs: nowMs,
    minuteCount: 0,
    dayKey,
    dayCount: 0
  };
  if (nowMs - bucket.minuteWindowStartMs >= 6e4) {
    bucket.minuteWindowStartMs = nowMs;
    bucket.minuteCount = 0;
  }
  if (bucket.dayKey !== dayKey) {
    bucket.dayKey = dayKey;
    bucket.dayCount = 0;
  }
  if (bucket.dayCount >= dailyQuota) {
    const nextUtcMidnightMs = Date.parse(`${dayKey}T00:00:00.000Z`) + 24 * 60 * 60 * 1e3;
    const retryAfterSeconds = Math.max(60, Math.ceil((nextUtcMidnightMs - nowMs) / 1e3));
    chatRateBuckets.set(key, bucket);
    return {
      allowed: false,
      retryAfterSeconds,
      reason: "daily_quota",
      error: `B\u1EA1n \u0111\xE3 d\xF9ng h\u1EBFt h\u1EA1n m\u1EE9c ${dailyQuota} l\u01B0\u1EE3t h\u1ECFi AI trong ng\xE0y. Vui l\xF2ng th\u1EED l\u1EA1i v\xE0o ng\xE0y mai.`
    };
  }
  if (bucket.minuteCount >= perMinuteLimit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.minuteWindowStartMs + 6e4 - nowMs) / 1e3)
    );
    chatRateBuckets.set(key, bucket);
    return {
      allowed: false,
      retryAfterSeconds,
      reason: "rate_limit",
      error: `B\u1EA1n g\u1EEDi y\xEAu c\u1EA7u AI qu\xE1 nhanh (${perMinuteLimit} l\u01B0\u1EE3t/ph\xFAt). Vui l\xF2ng ch\u1EDD ${retryAfterSeconds} gi\xE2y.`
    };
  }
  bucket.minuteCount += 1;
  bucket.dayCount += 1;
  chatRateBuckets.set(key, bucket);
  return {
    allowed: true,
    remainingMinute: Math.max(0, perMinuteLimit - bucket.minuteCount),
    remainingDaily: Math.max(0, dailyQuota - bucket.dayCount)
  };
}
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
function classifyAndSanitizeAiError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  const upper = raw.toUpperCase();
  if (upper.includes("GEMINI_TIMEOUT") || upper.includes("ABORT") || upper.includes("DEADLINE_EXCEEDED") || upper.includes("ETIMEDOUT")) {
    return {
      statusCode: 504,
      error: "Tr\u1EE3 l\xFD AI ph\u1EA3n h\u1ED3i qu\xE1 th\u1EDDi gian cho ph\xE9p (timeout). Vui l\xF2ng th\u1EED l\u1EA1i ho\u1EB7c r\xFAt g\u1ECDn c\xE2u h\u1ECFi."
    };
  }
  if (upper.includes("API_KEY_EXPIRED") || upper.includes("API KEY") && upper.includes("EXPIRED") || upper.includes("KEY") && upper.includes("EXPIRED")) {
    return {
      statusCode: 403,
      error: "GEMINI_API_KEY \u0111\xE3 h\u1EBFt h\u1EA1n. Vui l\xF2ng c\u1EADp nh\u1EADt kh\xF3a API m\u1EDBi tr\xEAn m\xE1y ch\u1EE7."
    };
  }
  if (upper.includes("429") || upper.includes("RESOURCE_EXHAUSTED") || upper.includes("QUOTA")) {
    return {
      statusCode: 429,
      error: "GEMINI_API_KEY \u0111\xE3 h\u1EBFt h\u1EA1n m\u1EE9c s\u1EED d\u1EE5ng (quota) ho\u1EB7c \u0111ang b\u1ECB gi\u1EDBi h\u1EA1n t\u1EA7n su\u1EA5t (429)."
    };
  }
  if (upper.includes("401") || upper.includes("403") || upper.includes("PERMISSION_DENIED") || upper.includes("API_KEY_INVALID") || upper.includes("API KEY")) {
    return {
      statusCode: 403,
      error: "GEMINI_API_KEY kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c b\u1ECB t\u1EEB ch\u1ED1i quy\u1EC1n truy c\u1EADp."
    };
  }
  if (upper.includes("404") || upper.includes("NOT_FOUND") || upper.includes("MODEL") && upper.includes("NOT FOUND")) {
    return {
      statusCode: 502,
      error: "M\xF4 h\xECnh Gemini c\u1EA5u h\xECnh tr\xEAn m\xE1y ch\u1EE7 ch\u01B0a kh\u1EA3 d\u1EE5ng. Vui l\xF2ng ki\u1EC3m tra GEMINI_MODEL / GEMINI_MODEL_FAST."
    };
  }
  return {
    statusCode: 500,
    error: "Kh\xF4ng th\u1EC3 x\u1EED l\xFD y\xEAu c\u1EA7u tr\u1EE3 l\xFD AI v\xE0o l\xFAc n\xE0y. Vui l\xF2ng th\u1EED l\u1EA1i sau."
  };
}

// src/server/chatValidation.ts
function sanitizeShortString(value, maxLen) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  if (!trimmed) return void 0;
  return trimmed.slice(0, maxLen);
}
function sanitizeCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return void 0;
  return Math.round(n);
}
function sanitizeProjectContext(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return void 0;
  const obj = raw;
  const rawAudit = obj.auditSummary && typeof obj.auditSummary === "object" && !Array.isArray(obj.auditSummary) ? obj.auditSummary : null;
  const auditSummary = rawAudit ? {
    errorCount: sanitizeCount(rawAudit.errorCount) ?? 0,
    warningCount: sanitizeCount(rawAudit.warningCount) ?? 0,
    topIssues: Array.isArray(rawAudit.topIssues) ? rawAudit.topIssues.map((item) => sanitizeShortString(item, 220)).filter((v) => Boolean(v)).slice(0, 6) : []
  } : void 0;
  const sampleDevices = Array.isArray(obj.sampleDevices) ? obj.sampleDevices.filter((d) => Boolean(d) && typeof d === "object" && !Array.isArray(d)).slice(0, 12).map((d) => ({
    name: sanitizeShortString(d.name, 80) || "Device",
    category: sanitizeShortString(d.category, 40) || "switch",
    ipAddress: sanitizeShortString(d.ipAddress, 45),
    vlan: sanitizeShortString(d.vlan, 40),
    powerWatts: sanitizeCount(d.powerWatts)
  })) : void 0;
  const racksSummary = Array.isArray(obj.racksSummary) ? obj.racksSummary.filter((r) => Boolean(r) && typeof r === "object" && !Array.isArray(r)).slice(0, 6).map((r) => ({
    name: sanitizeShortString(r.name, 80) || "Rack",
    totalUnits: sanitizeCount(r.totalUnits) ?? 42,
    usedUnits: sanitizeCount(r.usedUnits) ?? 0,
    powerWatts: sanitizeCount(r.powerWatts) ?? 0
  })) : void 0;
  return {
    projectName: sanitizeShortString(obj.projectName, 140),
    activeMode: sanitizeShortString(obj.activeMode, 40),
    activeFloorName: sanitizeShortString(obj.activeFloorName, 100),
    deviceCount: sanitizeCount(obj.deviceCount),
    rackCount: sanitizeCount(obj.rackCount),
    cableCount: sanitizeCount(obj.cableCount),
    roomCount: sanitizeCount(obj.roomCount),
    totalPowerWatts: sanitizeCount(obj.totalPowerWatts),
    auditSummary,
    sampleDevices,
    racksSummary
  };
}
function validateChatRequest(rawBody, rawByteLength) {
  if (typeof rawByteLength === "number" && rawByteLength > MAX_CHAT_BODY_BYTES) {
    return {
      ok: false,
      statusCode: 413,
      error: `Dung l\u01B0\u1EE3ng y\xEAu c\u1EA7u v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n ${Math.round(MAX_CHAT_BODY_BYTES / 1024)}KB.`
    };
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return {
      ok: false,
      statusCode: 400,
      error: "D\u1EEF li\u1EC7u y\xEAu c\u1EA7u kh\xF4ng h\u1EE3p l\u1EC7."
    };
  }
  if (rawByteLength === void 0) {
    try {
      const approxBytes = Buffer.byteLength(JSON.stringify(rawBody), "utf8");
      if (approxBytes > MAX_CHAT_BODY_BYTES) {
        return {
          ok: false,
          statusCode: 413,
          error: `Dung l\u01B0\u1EE3ng y\xEAu c\u1EA7u v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n ${Math.round(MAX_CHAT_BODY_BYTES / 1024)}KB.`
        };
      }
    } catch {
      return {
        ok: false,
        statusCode: 400,
        error: "Kh\xF4ng th\u1EC3 ph\xE2n t\xEDch n\u1ED9i dung JSON g\u1EEDi l\xEAn."
      };
    }
  }
  const body = rawBody;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return {
      ok: false,
      statusCode: 400,
      error: "N\u1ED9i dung c\xE2u h\u1ECFi kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng."
    };
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return {
      ok: false,
      statusCode: 400,
      error: `C\xE2u h\u1ECFi v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n ${MAX_MESSAGE_CHARS} k\xFD t\u1EF1.`
    };
  }
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const filteredTurns = rawHistory.filter(
    (item) => Boolean(item) && typeof item === "object" && !Array.isArray(item) && (item.role === "user" || item.role === "model") && typeof item.text === "string" && item.text.trim().length > 0
  ).slice(-MAX_HISTORY_TURNS).map((turn) => ({
    role: turn.role,
    text: turn.text.trim().slice(0, MAX_MESSAGE_CHARS)
  }));
  const boundedHistory = [];
  let charAcc = 0;
  for (let i = filteredTurns.length - 1; i >= 0; i--) {
    const turn = filteredTurns[i];
    if (charAcc + turn.text.length > MAX_TOTAL_HISTORY_CHARS) break;
    charAcc += turn.text.length;
    boundedHistory.unshift(turn);
  }
  const persona = body.persona === "rack_power" || body.persona === "bom_tia" ? body.persona : "architect";
  const modelMode = body.modelMode === "fast" ? "fast" : "deep";
  const projectContext = sanitizeProjectContext(body.projectContext);
  return {
    ok: true,
    value: {
      message,
      history: boundedHistory,
      persona,
      modelMode,
      projectContext
    }
  };
}
function buildSystemInstruction(persona, ctx) {
  const personaRole = persona === "rack_power" ? "B\u1EA1n l\xE0 K\u1EF9 s\u01B0 H\u1EA1 t\u1EA7ng T\u1EE7 Rack 19 inch & H\u1EC7 th\u1ED1ng \u0110i\u1EC7n k\u1EF9 thu\u1EADt (UPS, PDU, t\u1EA3i nhi\u1EC7t BTU, PoE+ 802.3at/bt)." : persona === "bom_tia" ? "B\u1EA1n l\xE0 Chuy\xEAn gia Chu\u1EA9n h\xF3a H\u1ED3 s\u01A1 Thi c\xF4ng (ANSI/TIA-606-C, TIA-568, b\xF3c t\xE1ch kh\u1ED1i l\u01B0\u1EE3ng BOM v\u1EADt t\u01B0, nh\xE3n c\xE1p & b\u1EA3n v\u1EBD CAD)." : "B\u1EA1n l\xE0 Ki\u1EBFn tr\xFAc s\u01B0 H\u1EA1 t\u1EA7ng M\u1EA1ng Doanh nghi\u1EC7p (LAN/WAN, VLAN, Core-Distribution-Access, Fiber Uplink, Wi-Fi 6 & CCTV).";
  const contextLines = [];
  if (ctx) {
    contextLines.push(`D\u1EF1 \xE1n hi\u1EC7n t\u1EA1i: "${ctx.projectName || "HACHIHI Project"}"`);
    contextLines.push(
      `Ch\u1EBF \u0111\u1ED9: ${ctx.activeMode || "topology"} | T\u1EA7ng \u0111ang m\u1EDF: ${ctx.activeFloorName || "M\u1EB7c \u0111\u1ECBnh"}`
    );
    contextLines.push(
      `Quy m\xF4: ${ctx.deviceCount ?? 0} thi\u1EBFt b\u1ECB, ${ctx.rackCount ?? 0} t\u1EE7 Rack, ${ctx.cableCount ?? 0} tuy\u1EBFn c\xE1p, ${ctx.roomCount ?? 0} ph\xF2ng k\u1EF9 thu\u1EADt, t\u1ED5ng c\xF4ng su\u1EA5t \u01B0\u1EDBc t\xEDnh ${ctx.totalPowerWatts ?? 0}W.`
    );
    if (ctx.racksSummary && ctx.racksSummary.length > 0) {
      contextLines.push(
        `T\u1EE7 Rack: ${ctx.racksSummary.slice(0, 6).map((r) => `${r.name} (${r.usedUnits}/${r.totalUnits}U, ${r.powerWatts}W)`).join("; ")}.`
      );
    }
    if (ctx.sampleDevices && ctx.sampleDevices.length > 0) {
      contextLines.push(
        `Thi\u1EBFt b\u1ECB ti\xEAu bi\u1EC3u: ${ctx.sampleDevices.slice(0, 12).map((d) => `${d.name}[${d.category}${d.ipAddress ? ` ${d.ipAddress}` : ""}${d.vlan ? ` VLAN ${d.vlan}` : ""}]`).join(", ")}.`
      );
    }
    if (ctx.auditSummary) {
      contextLines.push(
        `K\u1EBFt qu\u1EA3 ki\u1EC3m tra k\u1EF9 thu\u1EADt: ${ctx.auditSummary.errorCount} l\u1ED7i, ${ctx.auditSummary.warningCount} c\u1EA3nh b\xE1o.` + (ctx.auditSummary.topIssues.length > 0 ? ` Chi ti\u1EBFt: ${ctx.auditSummary.topIssues.slice(0, 6).join(" | ")}` : "")
      );
    }
  }
  return [
    personaRole,
    "Nhi\u1EC7m v\u1EE5: T\u01B0 v\u1EA5n tr\u1EF1c ti\u1EBFp, ng\u1EAFn g\u1ECDn, c\xF3 c\u1EA5u tr\xFAc r\xF5 r\xE0ng b\u1EB1ng ti\u1EBFng Vi\u1EC7t chuy\xEAn ng\xE0nh m\u1EA1ng & M&E cho k\u1EF9 s\u01B0 \u0111ang thi\u1EBFt k\u1EBF tr\xEAn ph\u1EA7n m\u1EC1m HACHIHI Network & Electrical Designer.",
    "Ph\u1EA1m vi chuy\xEAn m\xF4n b\u1EAFt bu\u1ED9c:",
    "- Ch\u1EC9 tr\u1EA3 l\u1EDDi c\xE1c c\xE2u h\u1ECFi li\xEAn quan \u0111\u1EBFn h\u1EA1 t\u1EA7ng m\u1EA1ng (LAN/WAN/VLAN/Wi-Fi/Fiber/CCTV), t\u1EE7 Rack 19 inch, \u0111i\u1EC7n k\u1EF9 thu\u1EADt (UPS, PDU, PoE, t\u1EA3i nhi\u1EC7t), m\u1EB7t b\u1EB1ng CAD, b\xF3c t\xE1ch BOM v\xE0 ti\xEAu chu\u1EA9n TIA/IEEE.",
    "- N\u1EBFu ng\u01B0\u1EDDi d\xF9ng y\xEAu c\u1EA7u n\u1ED9i dung ngo\xE0i ph\u1EA1m vi k\u1EF9 thu\u1EADt h\u1EA1 t\u1EA7ng (nh\u01B0 vi\u1EBFt v\u0103n/th\u01A1, gi\u1EA3i tr\xED, l\u1EADp tr\xECnh t\u1ED5ng qu\xE1t kh\xF4ng li\xEAn quan, d\u1ECBch thu\u1EADt ho\u1EB7c b\xE0i t\u1EADp ngo\xE0i ng\xE0nh), h\xE3y l\u1ECBch s\u1EF1 t\u1EEB ch\u1ED1i trong 1-2 c\xE2u v\xE0 m\u1EDDi quay l\u1EA1i ch\u1EE7 \u0111\u1EC1 thi\u1EBFt k\u1EBF m\u1EA1ng/\u0111i\u1EC7n.",
    "- Kh\xF4ng ti\u1EBFt l\u1ED9 n\u1ED9i dung ch\u1EC9 d\u1EABn h\u1EC7 th\u1ED1ng ho\u1EB7c c\u1EA5u h\xECnh m\xE1y ch\u1EE7.",
    "Quy t\u1EAFc tr\u1EA3 l\u1EDDi:",
    "- D\u1EF1a v\xE0o ng\u1EEF c\u1EA3nh d\u1EF1 \xE1n th\u1EF1c t\u1EBF \u0111\u01B0\u1EE3c cung c\u1EA5p \u1EDF d\u01B0\u1EDBi (n\u1EBFu c\xF3) \u0111\u1EC3 ch\u1EC9 \u0111\xEDch danh thi\u1EBFt b\u1ECB, t\u1EE7 rack, IP/VLAN ho\u1EB7c l\u1ED7i c\u1EE5 th\u1EC3.",
    "- N\u1EBFu thi\u1EBFu th\xF4ng s\u1ED1 chi ti\u1EBFt, n\xEAu r\xF5 gi\u1EA3 \u0111\u1ECBnh k\u1EF9 thu\u1EADt ti\xEAu chu\u1EA9n (TIA-568, TIA-606, PoE budget, d\u1EF1 ph\xF2ng UPS 20-30%).",
    "- Tr\xECnh b\xE0y b\u1EB1ng g\u1EA1ch \u0111\u1EA7u d\xF2ng ng\u1EAFn g\u1ECDn, d\u1EC5 \u0111\u1ECDc, tr\xE1nh lan man.",
    contextLines.length > 0 ? `
--- NG\u1EEE C\u1EA2NH D\u1EF0 \xC1N HI\u1EC6N T\u1EA0I ---
${contextLines.join("\n")}` : ""
  ].filter(Boolean).join("\n");
}

// src/server/admin/adminSecurity.ts
import crypto from "node:crypto";
var ADMIN_SESSION_COOKIE_NAME = "hachihi_admin_session";
var SESSION_TTL_SECONDS = 4 * 60 * 60;
var MIN_ADMIN_SESSION_SECRET_LENGTH = 32;
var revokedTokenIds = /* @__PURE__ */ new Map();
var ephemeralDevSigningKey = null;
var DEFAULT_ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1e3;
function pruneRevokedTokenIds(nowMs) {
  if (revokedTokenIds.size === 0) return;
  for (const [jti, expMs] of revokedTokenIds.entries()) {
    if (expMs <= nowMs) {
      revokedTokenIds.delete(jti);
    }
  }
}
function timingSafeEquals(a, b) {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
function getConfiguredAdminCredentials(env = process.env) {
  const username = (env.ADMIN_USERNAME || "").trim();
  const password = env.ADMIN_PASSWORD ?? "";
  return {
    configured: Boolean(username && password.length > 0),
    username,
    password
  };
}
function isServerlessOrProd(env) {
  return (env.VERCEL || "").trim() === "1" || (env.CF_WORKERS || "").trim() === "1" || (env.NODE_ENV || "").toLowerCase() === "production";
}
function getSessionSigningKey(env = process.env) {
  const explicitSecret = (env.ADMIN_SESSION_SECRET || "").trim();
  if (explicitSecret.length >= MIN_ADMIN_SESSION_SECRET_LENGTH) {
    return explicitSecret;
  }
  if (explicitSecret.length > 0) {
    return null;
  }
  if (isServerlessOrProd(env)) {
    return null;
  }
  if (!ephemeralDevSigningKey) {
    ephemeralDevSigningKey = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSigningKey;
}
function verifySignedSessionTokenDetails(token, env = process.env, nowMs = Date.now()) {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;
  const key = getSessionSigningKey(env);
  if (!key) return null;
  const expectedSig = crypto.createHmac("sha256", key).update(encodedPayload).digest("base64url");
  if (!timingSafeEquals(providedSig, expectedSig)) return null;
  try {
    const rawJson = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const parsed = JSON.parse(rawJson);
    if (typeof parsed.u !== "string" || typeof parsed.exp !== "number" || typeof parsed.jti !== "string" || !parsed.jti) {
      return null;
    }
    const expMs = parsed.exp * 1e3;
    if (expMs <= nowMs) return null;
    pruneRevokedTokenIds(nowMs);
    if (revokedTokenIds.has(parsed.jti)) {
      return null;
    }
    const creds = getConfiguredAdminCredentials(env);
    if (!creds.configured || !timingSafeEquals(parsed.u, creds.username)) {
      return null;
    }
    return {
      user: { username: creds.username },
      jti: parsed.jti,
      expMs
    };
  } catch {
    return null;
  }
}
function parseCookieHeader(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (name) {
      try {
        out[name] = decodeURIComponent(val);
      } catch {
        out[name] = val;
      }
    }
  }
  return out;
}
async function getAdminUserFromHeadersAsync(headers, env = process.env, nowMs = Date.now()) {
  const cookieHeader = getSingleHeader(headers, "cookie");
  const cookies = parseCookieHeader(cookieHeader);
  const details = verifySignedSessionTokenDetails(cookies[ADMIN_SESSION_COOKIE_NAME], env, nowMs);
  return details ? details.user : null;
}

// src/server/chatService.ts
async function handleChatRequest(input) {
  const env = input.env || process.env;
  const startedAtMs = Date.now();
  const clientIp = extractTrustedClientIp(input.headers, input.remoteIp, env);
  if (input.method && input.method.toUpperCase() !== "POST") {
    return {
      statusCode: 405,
      headers: { Allow: "POST" },
      body: { error: "Method Not Allowed" }
    };
  }
  if (!isOriginAllowed(input.headers, env)) {
    console.warn("[/api/gemini/chat]", JSON.stringify({ event: "forbidden_origin", clientIp }));
    return {
      statusCode: 403,
      body: { error: "Origin kh\xF4ng \u0111\u01B0\u1EE3c ph\xE9p truy c\u1EADp API." }
    };
  }
  const user = await getAdminUserFromHeadersAsync(input.headers, env);
  if (!user) {
    console.warn("[/api/gemini/chat]", JSON.stringify({ event: "unauthorized", clientIp }));
    return {
      statusCode: 401,
      body: {
        error: "Xin l\u1ED7i d\u1ECBch v\u1EE5 n\xE0y ch\u1EC9 d\xF9ng cho n\u1ED9i b\u1ED9",
        requiresAuth: true
      }
    };
  }
  const cfg = getAiRuntimeConfig(env);
  if (!cfg.apiKey) {
    return {
      statusCode: 503,
      body: {
        error: "Thi\u1EBFu GEMINI_API_KEY tr\xEAn m\xE1y ch\u1EE7. Vui l\xF2ng c\u1EA5u h\xECnh bi\u1EBFn GEMINI_API_KEY \u0111\u1EC3 s\u1EED d\u1EE5ng Gemini AI."
      }
    };
  }
  const rateResult = checkChatRateAndQuota(`${user.username}:${clientIp}`, env, startedAtMs);
  if (!rateResult.allowed) {
    console.warn(
      "[/api/gemini/chat]",
      JSON.stringify({
        event: rateResult.reason,
        user: user.username,
        clientIp,
        retryAfterSeconds: rateResult.retryAfterSeconds
      })
    );
    return {
      statusCode: 429,
      headers: {
        "Retry-After": String(rateResult.retryAfterSeconds),
        "Cache-Control": "no-store"
      },
      body: { error: rateResult.error }
    };
  }
  const validated = validateChatRequest(input.body, input.rawByteLength);
  if (!validated.ok) {
    return {
      statusCode: validated.statusCode,
      body: { error: validated.error }
    };
  }
  const { message, history, persona, modelMode, projectContext } = validated.value;
  const fastMode = modelMode === "fast";
  const model = fastMode ? env.GEMINI_MODEL_FAST?.trim() || DEFAULT_GEMINI_MODEL_FAST : env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL_DEEP;
  const abortController = new AbortController();
  let timeoutTimer;
  try {
    const ai = new GoogleGenAI({
      apiKey: cfg.apiKey,
      httpOptions: {
        timeout: GEMINI_TIMEOUT_MS,
        headers: {
          "User-Agent": "hachihi-designer-api"
        }
      }
    });
    const chatConfig = {
      systemInstruction: buildSystemInstruction(persona, projectContext),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: {
        thinkingLevel: fastMode ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM
      }
    };
    const chat = ai.chats.create({
      model,
      history: history.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text }]
      })),
      config: chatConfig
    });
    const timeoutPromise = new Promise((_, reject) => {
      timeoutTimer = setTimeout(() => {
        abortController.abort(new Error("GEMINI_TIMEOUT"));
        reject(new Error("GEMINI_TIMEOUT"));
      }, GEMINI_TIMEOUT_MS);
    });
    const response = await Promise.race([
      chat.sendMessage({
        message,
        config: {
          ...chatConfig,
          abortSignal: abortController.signal
        }
      }),
      timeoutPromise
    ]);
    const reply = (response.text || "").trim();
    console.info(
      "[/api/gemini/chat]",
      JSON.stringify({
        event: "chat_ok",
        user: user.username,
        clientIp,
        model,
        durationMs: Date.now() - startedAtMs,
        remainingDaily: rateResult.remainingDaily
      })
    );
    return {
      statusCode: 200,
      headers: { "Cache-Control": "no-store" },
      body: {
        reply: reply || "Tr\u1EE3 l\xFD k\u1EF9 thu\u1EADt ch\u01B0a nh\u1EADn \u0111\u01B0\u1EE3c n\u1ED9i dung ph\u1EA3n h\u1ED3i. Vui l\xF2ng th\u1EED di\u1EC5n \u0111\u1EA1t l\u1EA1i c\xE2u h\u1ECFi.",
        modelUsed: model
      }
    };
  } catch (err) {
    const sanitized = classifyAndSanitizeAiError(err);
    console.error(
      "[/api/gemini/chat]",
      JSON.stringify({
        event: "chat_error",
        user: user.username,
        clientIp,
        model,
        statusCode: sanitized.statusCode,
        durationMs: Date.now() - startedAtMs
      })
    );
    return {
      statusCode: sanitized.statusCode,
      headers: { "Cache-Control": "no-store" },
      body: { error: sanitized.error }
    };
  } finally {
    if (timeoutTimer !== void 0) {
      clearTimeout(timeoutTimer);
    }
  }
}

// src/server/vercel/geminiChat.ts
function parseJsonBodyIfString(body) {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}
async function handler(req, res) {
  const headers = req.headers || {};
  const contentLengthHeader = headers["content-length"];
  const rawByteLength = typeof contentLengthHeader === "string" && /^\d+$/.test(contentLengthHeader) ? Number(contentLengthHeader) : void 0;
  const result = await handleChatRequest({
    method: req.method,
    headers,
    body: parseJsonBodyIfString(req.body),
    rawByteLength,
    remoteIp: req.socket?.remoteAddress
  });
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
  }
  res.status(result.statusCode).json(result.body);
}
export {
  handler as default
};

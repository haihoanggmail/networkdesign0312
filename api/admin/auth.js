// Auto-generated for Vercel Node.js ESM runtime from src/server/vercel/*.ts via scripts/build-vercel-api.ts


// src/server/admin/adminTemplateShared.ts
import fs2 from "node:fs";
import path2 from "node:path";

// scripts/build-template-catalog.ts
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// src/types/infrastructure.ts
var DESIGN_MODE_IDS = [
  "topology",
  "floorplan",
  "rack",
  "cctv",
  "wifi",
  "fiber",
  "electrical",
  "multisite"
];
var MEASUREMENT_TOOL_TYPE_IDS = [
  "distance",
  "polyline",
  "area",
  "angle",
  "x_delta",
  "y_delta",
  "dimension"
];

// src/utils/security.ts
var MAX_IMPORT_JSON_BYTES = 15 * 1024 * 1024;
var MAX_EXCEL_FILE_BYTES = 10 * 1024 * 1024;
var MAX_SCANNER_FILE_BYTES = 5 * 1024 * 1024;
var MAX_PROJECT_NODES = 5e3;
var MAX_PROJECT_CABLES = 1e4;
var MAX_PROJECT_ASSETS = 5e3;
var ALLOWED_SVG_TAGS = /* @__PURE__ */ new Set([
  "svg",
  "g",
  "defs",
  "symbol",
  "title",
  "desc",
  "metadata",
  "lineargradient",
  "radialgradient",
  "stop",
  "pattern",
  "clippath",
  "mask",
  "marker",
  "filter",
  "fegaussianblur",
  "fedropshadow",
  "feoffset",
  "feblend",
  "fecolormatrix",
  "fecomposite",
  "feflood",
  "femerge",
  "femergenode",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "path",
  "text",
  "tspan",
  "textpath",
  "use",
  "image",
  "style",
  "a"
]);
var FORBIDDEN_SVG_TAGS = /* @__PURE__ */ new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "applet",
  "meta",
  "link",
  "base",
  "animate",
  "animatetransform",
  "animatemotion",
  "set",
  "handler",
  "listener",
  "html",
  "body",
  "audio",
  "video"
]);
var SAFE_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i;
function decodeHtmlAndXmlEntities(raw) {
  let current = raw;
  const named = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    colon: ":",
    tab: "	",
    newline: "\n"
  };
  for (let pass = 0; pass < 3; pass++) {
    const next = current.replace(/&#x([0-9a-f]{1,6});?/gi, (_, hex) => {
      const cp = Number.parseInt(hex, 16);
      return cp > 0 && cp <= 1114111 ? String.fromCodePoint(cp) : "";
    }).replace(/&#(\d{1,7});?/g, (_, dec) => {
      const cp = Number.parseInt(dec, 10);
      return cp > 0 && cp <= 1114111 ? String.fromCodePoint(cp) : "";
    }).replace(/&([a-z]+);/gi, (full, name) => named[name.toLowerCase()] ?? full);
    if (next === current) break;
    current = next;
  }
  return current;
}
function normalizeControlAndSpace(value) {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code > 32 && code !== 127) {
      out += value[i];
    }
  }
  return out.toLowerCase();
}
function isSafeCssStyleValue(rawCss) {
  const decoded = decodeHtmlAndXmlEntities(rawCss);
  const compact = normalizeControlAndSpace(decoded);
  if (compact.includes("@import") || compact.includes("expression(") || compact.includes("-moz-binding") || compact.includes("behavior:") || compact.includes("javascript:") || compact.includes("vbscript:") || compact.includes("data:text/html")) {
    return false;
  }
  const urlMatches = decoded.matchAll(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi);
  for (const match of urlMatches) {
    const target = normalizeControlAndSpace(match[2] || "");
    if (!target.startsWith("#")) {
      return false;
    }
  }
  return true;
}
function isSafeSvgHrefAttribute(tagName, attrValue) {
  const decoded = decodeHtmlAndXmlEntities(attrValue).trim();
  if (!decoded) return true;
  const compact = normalizeControlAndSpace(decoded);
  if (compact.startsWith("javascript:") || compact.startsWith("vbscript:") || compact.startsWith("data:text/html") || compact.startsWith("http:") || compact.startsWith("https:") || compact.startsWith("//")) {
    return false;
  }
  if (tagName === "use") {
    return compact.startsWith("#");
  }
  if (tagName === "image") {
    return SAFE_RASTER_DATA_URI_RE.test(decoded);
  }
  if (compact.startsWith("data:")) {
    return SAFE_RASTER_DATA_URI_RE.test(decoded);
  }
  return compact.startsWith("#");
}
function isSafeSvgAttribute(tagName, rawAttrName, rawAttrValue) {
  const attrName = decodeHtmlAndXmlEntities(rawAttrName).trim().toLowerCase();
  if (!attrName) return true;
  if (attrName.startsWith("on")) return false;
  const decodedVal = decodeHtmlAndXmlEntities(rawAttrValue);
  const compactVal = normalizeControlAndSpace(decodedVal);
  if (compactVal.includes("javascript:") || compactVal.includes("vbscript:") || compactVal.includes("data:text/html")) {
    return false;
  }
  if (attrName === "href" || attrName === "xlink:href" || attrName === "src") {
    return isSafeSvgHrefAttribute(tagName, decodedVal);
  }
  if (attrName === "style") {
    return isSafeCssStyleValue(decodedVal);
  }
  if (compactVal.includes("url(") && !isSafeCssStyleValue(decodedVal)) {
    return false;
  }
  return true;
}
function validateSvgWithDomParser(trimmed) {
  if (typeof DOMParser === "undefined") return null;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, "image/svg+xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
      return false;
    }
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== "svg") {
      return false;
    }
    const walk = (el) => {
      const localTag = (el.localName || el.tagName || "").toLowerCase();
      if (!localTag || FORBIDDEN_SVG_TAGS.has(localTag) || !ALLOWED_SVG_TAGS.has(localTag)) {
        return false;
      }
      if (localTag === "style") {
        if (!isSafeCssStyleValue(el.textContent || "")) {
          return false;
        }
      }
      for (let i = 0; i < el.attributes.length; i++) {
        const attr = el.attributes[i];
        if (!isSafeSvgAttribute(localTag, attr.name, attr.value)) {
          return false;
        }
      }
      for (let i = 0; i < el.children.length; i++) {
        if (!walk(el.children[i])) return false;
      }
      return true;
    };
    return walk(root);
  } catch {
    return false;
  }
}
function validateSvgWithTokenizer(trimmed) {
  const withoutComments = trimmed.replace(/<!--[\s\S]*?-->/g, "");
  let pos = 0;
  let foundRootSvg = false;
  while (pos < withoutComments.length) {
    const lt = withoutComments.indexOf("<", pos);
    if (lt === -1) break;
    const rest = withoutComments.slice(lt);
    if (rest.startsWith("<?")) {
      const endPi = withoutComments.indexOf("?>", lt + 2);
      if (endPi === -1) return false;
      pos = endPi + 2;
      continue;
    }
    if (/^<!DOCTYPE\b/i.test(rest)) {
      if (/\b(?:ENTITY|SYSTEM)\b/i.test(rest.slice(0, 256))) return false;
      const gt = withoutComments.indexOf(">", lt + 2);
      if (gt === -1) return false;
      pos = gt + 1;
      continue;
    }
    if (rest.startsWith("<![CDATA[")) {
      const endCdata = withoutComments.indexOf("]]>", lt + 9);
      if (endCdata === -1) return false;
      pos = endCdata + 3;
      continue;
    }
    if (rest.startsWith("</")) {
      const endClose = withoutComments.indexOf(">", lt + 2);
      if (endClose === -1) return false;
      pos = endClose + 1;
      continue;
    }
    let cursor = lt + 1;
    while (cursor < withoutComments.length && /[^\s/>]/.test(withoutComments[cursor])) {
      cursor++;
    }
    const rawTagName = withoutComments.slice(lt + 1, cursor).trim().toLowerCase();
    const localTag = rawTagName.includes(":") ? rawTagName.split(":").pop() || "" : rawTagName;
    if (!localTag || FORBIDDEN_SVG_TAGS.has(localTag) || !ALLOWED_SVG_TAGS.has(localTag)) {
      return false;
    }
    if (!foundRootSvg) {
      if (localTag !== "svg") return false;
      foundRootSvg = true;
    }
    let quote = null;
    let tagEnd = -1;
    for (let i = cursor; i < withoutComments.length; i++) {
      const ch = withoutComments[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === ">") {
          tagEnd = i;
          break;
        }
      }
    }
    if (tagEnd === -1) return false;
    const attrSlice = withoutComments.slice(cursor, tagEnd);
    const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let attrMatch;
    while ((attrMatch = attrRegex.exec(attrSlice)) !== null) {
      const aName = attrMatch[1];
      const aVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
      if (!isSafeSvgAttribute(localTag, aName, aVal)) {
        return false;
      }
    }
    if (localTag === "style" && !attrSlice.trimEnd().endsWith("/")) {
      const closeStyleIdx = withoutComments.toLowerCase().indexOf("</style", tagEnd + 1);
      if (closeStyleIdx === -1) return false;
      const cssBody = withoutComments.slice(tagEnd + 1, closeStyleIdx);
      if (!isSafeCssStyleValue(cssBody)) return false;
    }
    pos = tagEnd + 1;
  }
  return foundRootSvg;
}
function isSafeSvgContent(svgMarkup) {
  if (!svgMarkup || typeof svgMarkup !== "string") return false;
  const trimmed = svgMarkup.trim();
  if (!trimmed.toLowerCase().includes("<svg")) return false;
  const domResult = validateSvgWithDomParser(trimmed);
  if (domResult !== null) {
    return domResult;
  }
  return validateSvgWithTokenizer(trimmed);
}
function decodeBase64Utf8(b64) {
  const cleaned = b64.replace(/\s+/g, "");
  const nodeBuffer = globalThis.Buffer;
  if (typeof nodeBuffer !== "undefined") {
    return nodeBuffer.from(cleaned, "base64").toString("utf8");
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}
function sanitizeSafeImageUrl(rawUrl, options) {
  if (!rawUrl || typeof rawUrl !== "string") return void 0;
  const trimmed = rawUrl.trim();
  if (!trimmed) return void 0;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("vbscript:") || lower.startsWith("http:") || lower.startsWith("https:") || lower.startsWith("//")) {
    return void 0;
  }
  if (lower.startsWith("blob:")) {
    return trimmed;
  }
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (lower.startsWith("data:image/svg+xml")) {
    if (options?.allowSanitizedSvg === false) return void 0;
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx === -1) return void 0;
    const header = trimmed.slice(0, commaIdx).toLowerCase();
    const payload = trimmed.slice(commaIdx + 1);
    try {
      const decoded = header.includes(";base64") ? decodeBase64Utf8(payload) : decodeURIComponent(payload);
      if (!isSafeSvgContent(decoded)) return void 0;
      return trimmed;
    } catch {
      return void 0;
    }
  }
  return void 0;
}

// src/utils/layerPolicy.ts
var LAYER_CATALOG = [
  {
    id: "rooms",
    label: "Ph\xF2ng & Ki\u1EBFn tr\xFAc",
    shortLabel: "Ph\xF2ng",
    description: "Khung ph\xF2ng ban, khu v\u1EF1c k\u1EF9 thu\u1EADt v\xE0 ki\u1EBFn tr\xFAc s\xE0n"
  },
  {
    id: "trays",
    label: "M\xE1ng c\xE1p",
    shortLabel: "M\xE1ng c\xE1p",
    description: "H\u1EC7 th\u1ED1ng thang m\xE1ng c\xE1p v\xE0 tuy\u1EBFn \u1ED1ng k\u1EF9 thu\u1EADt"
  },
  {
    id: "racks",
    label: "T\u1EE7 Server Rack",
    shortLabel: "T\u1EE7 Rack",
    description: "T\u1EE7 rack 19 inch tr\xEAn m\u1EB7t b\u1EB1ng v\xE0 s\u01A1 \u0111\u1ED3"
  },
  {
    id: "devices",
    label: "Thi\u1EBFt b\u1ECB chung",
    shortLabel: "Thi\u1EBFt b\u1ECB",
    description: "Thi\u1EBFt b\u1ECB ch\u01B0a ph\xE2n l\u1EDBp ho\u1EB7c \u0111\u1ED1i t\u01B0\u1EE3ng ch\xFA gi\u1EA3i t\u1ED5ng h\u1EE3p"
  },
  {
    id: "network",
    label: "Thi\u1EBFt b\u1ECB M\u1EA1ng (Network)",
    shortLabel: "Network",
    badgeColor: "#2563eb",
    description: "Switch, Core Switch, Router, Firewall, Server, NAS, ODF, Patch Panel"
  },
  {
    id: "iot",
    label: "IoT & C\u1EA3m bi\u1EBFn / Kh\xF4ng d\xE2y",
    shortLabel: "IoT",
    badgeColor: "#059669",
    description: "C\u1EA3m bi\u1EBFn IoT, IoT Gateway, Wi-Fi AP, Camera CCTV & \u0110\u1EA7u ghi NVR"
  },
  {
    id: "electrical",
    label: "Ngu\u1ED3n & \u0110i\u1EC7n (Electrical)",
    shortLabel: "Electrical",
    badgeColor: "#d97706",
    description: "UPS, Thanh ngu\u1ED3n PDU, T\u1EE7 \u0111i\u1EC7n MDB/DB & H\u1EC7 th\u1ED1ng ngu\u1ED3n d\u1EF1 ph\xF2ng"
  },
  {
    id: "cables",
    label: "D\xE2y c\xE1p k\u1EBFt n\u1ED1i",
    shortLabel: "D\xE2y c\xE1p",
    description: "C\xE1c tuy\u1EBFn c\xE1p \u0111\u1ED3ng, c\xE1p quang v\xE0 \u0111\u01B0\u1EDDng k\u1EBFt n\u1ED1i"
  },
  {
    id: "cable_labels",
    label: "L\u1EDBp nh\xE3n d\xE2y c\xE1p",
    shortLabel: "Nh\xE3n c\xE1p",
    description: "M\xE3 tuy\u1EBFn c\xE1p TIA-606 v\xE0 nh\xE3n ghi ch\xFA d\u1ECDc theo d\xE2y"
  },
  {
    id: "wifi",
    label: "Ph\u1EE7 s\xF3ng Wi-Fi",
    shortLabel: "Wi-Fi",
    description: "V\xF9ng ph\u1EE7 s\xF3ng 2.4/5GHz xung quanh Access Point"
  },
  {
    id: "fov",
    label: "G\xF3c Camera FOV",
    shortLabel: "FOV Camera",
    description: "N\xF3n g\xF3c quan s\xE1t v\xE0 t\u1EA7m nh\xECn c\u1EE7a Camera CCTV"
  },
  {
    id: "labels",
    label: "Nh\xE3n IP & Ch\xFA th\xEDch",
    shortLabel: "Nh\xE3n IP",
    description: "\u0110\u1ECBa ch\u1EC9 IP, VLAN v\xE0 nh\xE3n ch\xFA th\xEDch v\u0103n b\u1EA3n"
  }
];
var VALID_LAYER_ID_SET = new Set(LAYER_CATALOG.map((l) => l.id));
function isValidCanvasLayerId(value) {
  return typeof value === "string" && VALID_LAYER_ID_SET.has(value);
}

// src/utils/scaleUtils.ts
var MIN_SCALE_PX_PER_METER = 0.05;
var MAX_SCALE_PX_PER_METER = 500;
var DEFAULT_SCALE_PX_PER_METER = 30;
function normalizeScalePxPerMeter(rawScale, fallback = DEFAULT_SCALE_PX_PER_METER) {
  const safeFallback = typeof fallback === "number" && Number.isFinite(fallback) && fallback > 0 ? Math.max(MIN_SCALE_PX_PER_METER, Math.min(MAX_SCALE_PX_PER_METER, fallback)) : DEFAULT_SCALE_PX_PER_METER;
  if (typeof rawScale !== "number" || !Number.isFinite(rawScale) || rawScale <= 0) {
    return safeFallback;
  }
  return Math.max(MIN_SCALE_PX_PER_METER, Math.min(MAX_SCALE_PX_PER_METER, rawScale));
}

// src/utils/projectStorage.ts
var CURRENT_SCHEMA_VERSION = 6;
var AUTO_SNAPSHOT_INTERVAL_MS = 10 * 60 * 1e3;
var DEFAULT_CANVAS_SETTINGS = {
  gridSize: 20,
  snapToGrid: true,
  measureSnapEnabled: true,
  showRulers: true,
  showGrid: true,
  showPortLabels: true,
  showIpAddresses: true,
  showCableCodes: true,
  showCoverageRadius: true,
  unit: "m",
  scale: 30,
  measurementCalibration: {
    schemaVersion: 1,
    status: "unverified",
    source: "default"
  },
  backgroundColor: "#f8fafc",
  isDarkMode: false,
  hiddenLayers: [],
  lockedLayers: [],
  autoLayeringEnabled: false,
  guideLines: [],
  ipRangeStart: "192.168.10.10",
  ipRangeEnd: "192.168.10.250",
  ipSubnetMask: "255.255.255.0",
  ipGateway: "192.168.10.1",
  experienceMode: "advanced",
  canvasPerformanceMode: "auto"
};
function isPlainRecord(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}
function migrateAndValidateProject(raw) {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: "D\u1EEF li\u1EC7u d\u1EF1 \xE1n kh\xF4ng ph\u1EA3i \u0111\u1ED1i t\u01B0\u1EE3ng JSON h\u1EE3p l\u1EC7." };
  }
  if (!isPlainRecord(raw.assets)) {
    return { ok: false, error: "Thi\u1EBFu danh s\xE1ch thi\u1EBFt b\u1ECB (assets) trong file d\u1EF1 \xE1n." };
  }
  if (!Array.isArray(raw.nodes)) {
    return { ok: false, error: "Thi\u1EBFu danh s\xE1ch n\xFAt s\u01A1 \u0111\u1ED3 (nodes) trong file d\u1EF1 \xE1n." };
  }
  const assetEntriesCount = Object.keys(raw.assets).length;
  if (assetEntriesCount > MAX_PROJECT_ASSETS) {
    return {
      ok: false,
      error: `S\u1ED1 l\u01B0\u1EE3ng thi\u1EBFt b\u1ECB (${assetEntriesCount}) v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n an to\xE0n (${MAX_PROJECT_ASSETS} thi\u1EBFt b\u1ECB).`
    };
  }
  if (raw.nodes.length > MAX_PROJECT_NODES) {
    return {
      ok: false,
      error: `S\u1ED1 l\u01B0\u1EE3ng n\xFAt s\u01A1 \u0111\u1ED3 (${raw.nodes.length}) v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n an to\xE0n (${MAX_PROJECT_NODES} n\xFAt).`
    };
  }
  if (Array.isArray(raw.cables) && raw.cables.length > MAX_PROJECT_CABLES) {
    return {
      ok: false,
      error: `S\u1ED1 l\u01B0\u1EE3ng tuy\u1EBFn c\xE1p (${raw.cables.length}) v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n an to\xE0n (${MAX_PROJECT_CABLES} tuy\u1EBFn).`
    };
  }
  const warnings = [];
  const normalizedAssets = {};
  for (const [key, val] of Object.entries(raw.assets)) {
    if (!isPlainRecord(val)) continue;
    const a = val;
    const id = a.id || key;
    const sanitizedImg = sanitizeSafeImageUrl(a.customImageUrl);
    if (a.customImageUrl && !sanitizedImg) {
      warnings.push(`\u0110\xE3 g\u1EE1 URL \u1EA3nh thi\u1EBFt b\u1ECB kh\xF4ng an to\xE0n tr\xEAn "${a.name || id}".`);
    }
    const rawUps = isPlainRecord(val.upsSpecs) ? val.upsSpecs : null;
    const normalizedUpsSpecs = (() => {
      if (!rawUps) return void 0;
      const batteryAh = Number.isFinite(Number(rawUps.batteryAh)) && Number(rawUps.batteryAh) > 0 ? Number(rawUps.batteryAh) : 0;
      const batteryVoltageV = Number.isFinite(Number(rawUps.batteryVoltageV)) && Number(rawUps.batteryVoltageV) > 0 ? Number(rawUps.batteryVoltageV) : 0;
      const batteryCount = Number.isFinite(Number(rawUps.batteryCount)) && Number(rawUps.batteryCount) > 0 ? Math.max(1, Math.round(Number(rawUps.batteryCount))) : 0;
      const ratedVa = Number.isFinite(Number(rawUps.ratedVa)) && Number(rawUps.ratedVa) > 0 ? Math.round(Number(rawUps.ratedVa)) : void 0;
      const powerFactor = Number.isFinite(Number(rawUps.powerFactor)) && Number(rawUps.powerFactor) > 0 && Number(rawUps.powerFactor) <= 1 ? Math.round(Number(rawUps.powerFactor) * 100) / 100 : void 0;
      const hasBatteryTuple = batteryAh > 0 && batteryVoltageV > 0 && batteryCount > 0;
      const hasElectricalMetadata = ratedVa !== void 0 || powerFactor !== void 0 || typeof rawUps.batteryConfig === "string" || typeof rawUps.inputVoltageRange === "string" || typeof rawUps.redundancyMode === "string" || typeof rawUps.powerDomain === "string";
      if (!hasBatteryTuple && !hasElectricalMetadata) return void 0;
      return {
        ...ratedVa !== void 0 ? { ratedVa } : {},
        ...powerFactor !== void 0 ? { powerFactor } : {},
        batteryAh,
        batteryVoltageV,
        batteryCount,
        ...typeof rawUps.batteryConfig === "string" && rawUps.batteryConfig.trim() ? { batteryConfig: rawUps.batteryConfig.trim().slice(0, 80) } : {},
        ...typeof rawUps.inputVoltageRange === "string" && rawUps.inputVoltageRange.trim() ? { inputVoltageRange: rawUps.inputVoltageRange.trim().slice(0, 60) } : {},
        inverterEfficiency: Number.isFinite(Number(rawUps.inverterEfficiency)) && Number(rawUps.inverterEfficiency) >= 0.5 && Number(rawUps.inverterEfficiency) <= 0.98 ? Number(rawUps.inverterEfficiency) : void 0,
        dodFactor: Number.isFinite(Number(rawUps.dodFactor)) && Number(rawUps.dodFactor) >= 0.4 && Number(rawUps.dodFactor) <= 0.95 ? Number(rawUps.dodFactor) : void 0,
        ...rawUps.redundancyMode === "standalone" || rawUps.redundancyMode === "parallel" || rawUps.redundancyMode === "n_plus_1" ? { redundancyMode: rawUps.redundancyMode } : {},
        ...typeof rawUps.powerDomain === "string" && rawUps.powerDomain.trim() ? { powerDomain: rawUps.powerDomain.trim().slice(0, 80) } : {}
      };
    })();
    const rawL2 = isPlainRecord(val.l2Config) ? val.l2Config : null;
    const normalizedL2Config = rawL2 ? {
      ...rawL2.role === "core" || rawL2.role === "distribution" || rawL2.role === "access" || rawL2.role === "edge" ? { role: rawL2.role } : {},
      ...rawL2.stpMode === "none" || rawL2.stpMode === "stp" || rawL2.stpMode === "rstp" || rawL2.stpMode === "mstp" || rawL2.stpMode === "pvst" ? { stpMode: rawL2.stpMode } : {},
      ...Number.isFinite(Number(rawL2.stpPriority)) ? { stpPriority: Math.max(0, Math.round(Number(rawL2.stpPriority))) } : {},
      ...typeof rawL2.lacpEnabled === "boolean" ? { lacpEnabled: rawL2.lacpEnabled } : {},
      ...typeof rawL2.mlagDomain === "string" && rawL2.mlagDomain.trim() ? { mlagDomain: rawL2.mlagDomain.trim().slice(0, 60) } : {}
    } : void 0;
    const normalizedPorts = Array.isArray(a.ports) ? a.ports.filter((p) => isPlainRecord(p) && typeof p.id === "string").map((p) => ({
      ...p,
      ...p.portMode === "access" || p.portMode === "trunk" || p.portMode === "routed" || p.portMode === "lacp_member" ? { portMode: p.portMode } : {},
      ...typeof p.lacpGroup === "string" && p.lacpGroup.trim() ? { lacpGroup: p.lacpGroup.trim().slice(0, 40) } : {},
      ...typeof p.nativeVlan === "string" && p.nativeVlan.trim() ? { nativeVlan: p.nativeVlan.trim().slice(0, 20) } : {},
      ...typeof p.allowedVlans === "string" && p.allowedVlans.trim() ? { allowedVlans: p.allowedVlans.trim().slice(0, 120) } : {}
    })) : [];
    normalizedAssets[id] = {
      ...a,
      id,
      name: a.name || `Device-${id.slice(-4)}`,
      category: a.category || "switch",
      vendor: a.vendor || "Generic",
      model: a.model || "Standard",
      assetTag: a.assetTag || "",
      serialNumber: a.serialNumber || "",
      ipAddress: a.ipAddress || "",
      subnetMask: a.subnetMask || "255.255.255.0",
      gateway: a.gateway || "",
      macAddress: a.macAddress || "",
      vlan: a.vlan || "1",
      status: a.status || "online",
      customImageUrl: sanitizedImg,
      rackSide: a.rackSide === "rear" ? "rear" : "front",
      powerDomain: typeof a.powerDomain === "string" && a.powerDomain.trim() ? a.powerDomain.trim().slice(0, 80) : void 0,
      fedByUpsId: typeof a.fedByUpsId === "string" && a.fedByUpsId.trim() ? a.fedByUpsId.trim() : void 0,
      fedByPduId: typeof a.fedByPduId === "string" && a.fedByPduId.trim() ? a.fedByPduId.trim() : void 0,
      powerFeed: a.powerFeed === "A" || a.powerFeed === "B" || a.powerFeed === "single" ? a.powerFeed : void 0,
      circuitBreaker: typeof a.circuitBreaker === "string" && a.circuitBreaker.trim() ? a.circuitBreaker.trim().slice(0, 40) : void 0,
      poeRole: a.poeRole === "pse" || a.poeRole === "pd" || a.poeRole === "none" || a.poeRole === "auto" ? a.poeRole : void 0,
      l2Config: normalizedL2Config && Object.keys(normalizedL2Config).length > 0 ? normalizedL2Config : void 0,
      upsSpecs: normalizedUpsSpecs,
      ports: normalizedPorts
    };
  }
  const rawRacks = Array.isArray(raw.racks) ? raw.racks : [];
  const normalizedRacks = rawRacks.filter((r) => isPlainRecord(r)).map((r, idx) => {
    const unitsNum = Number(r.totalUnits);
    const totalUnits = Number.isFinite(unitsNum) && unitsNum >= 4 && unitsNum <= 64 ? Math.round(unitsNum) : 42;
    const rackId = typeof r.id === "string" && r.id ? r.id : `rack_mig_${idx + 1}`;
    const slots = {};
    if (isPlainRecord(r.slots)) {
      for (const [uKey, devId] of Object.entries(r.slots)) {
        const uNum = parseInt(uKey, 10);
        if (!Number.isNaN(uNum) && typeof devId === "string" && normalizedAssets[devId]) {
          slots[uNum] = devId;
          if (!normalizedAssets[devId].rackId) {
            normalizedAssets[devId].rackId = rackId;
          }
          if (!normalizedAssets[devId].rackUnitStart) {
            normalizedAssets[devId].rackUnitStart = uNum;
          }
        }
      }
    }
    const rearSlots = {};
    if (isPlainRecord(r.rearSlots)) {
      for (const [uKey, devId] of Object.entries(r.rearSlots)) {
        const uNum = parseInt(uKey, 10);
        if (!Number.isNaN(uNum) && typeof devId === "string" && normalizedAssets[devId]) {
          rearSlots[uNum] = devId;
          normalizedAssets[devId].rackSide = "rear";
        }
      }
    }
    return {
      id: rackId,
      name: typeof r.name === "string" && r.name ? r.name : `Rack ${idx + 1}`,
      buildingId: typeof r.buildingId === "string" ? r.buildingId : void 0,
      floorId: typeof r.floorId === "string" ? r.floorId : void 0,
      roomId: typeof r.roomId === "string" ? r.roomId : void 0,
      totalUnits,
      widthMm: Number(r.widthMm) || 800,
      depthMm: Number(r.depthMm) || 1e3,
      maxLoadKg: Number(r.maxLoadKg) || 1e3,
      x: Number.isFinite(Number(r.x)) ? Number(r.x) : 300,
      y: Number.isFinite(Number(r.y)) ? Number(r.y) : 100,
      slots,
      rearSlots
    };
  });
  const normalizedNodes = raw.nodes.filter((n) => isPlainRecord(n) && typeof n.id === "string").map((n) => {
    const style = isPlainRecord(n.style) ? n.style : {};
    const safeNodeImg = sanitizeSafeImageUrl(typeof n.customImageUrl === "string" ? n.customImageUrl : void 0);
    if (typeof n.customImageUrl === "string" && n.customImageUrl && !safeNodeImg) {
      warnings.push(`\u0110\xE3 g\u1EE1 URL \u1EA3nh n\xFAt kh\xF4ng an to\xE0n tr\xEAn "${String(n.label || n.id)}".`);
    }
    const rawCustomData = isPlainRecord(n.customData) ? n.customData : void 0;
    const hasLockedFlag = n.locked === true || rawCustomData?.locked === true;
    const normalizedCustomData = rawCustomData || hasLockedFlag ? {
      ...rawCustomData || {},
      ...hasLockedFlag ? { locked: true } : {}
    } : void 0;
    return {
      ...n,
      diagramMode: n.diagramMode || "topology",
      type: n.type || "device",
      layerId: isValidCanvasLayerId(n.layerId) ? n.layerId : void 0,
      locked: hasLockedFlag ? true : void 0,
      hidden: n.hidden === true ? true : void 0,
      customData: normalizedCustomData,
      customImageUrl: safeNodeImg,
      label: typeof n.label === "string" ? n.label : "Node",
      x: Number.isFinite(Number(n.x)) ? Number(n.x) : 100,
      y: Number.isFinite(Number(n.y)) ? Number(n.y) : 100,
      width: Math.max(24, Number(n.width) || 140),
      height: Math.max(24, Number(n.height) || 56),
      rotation: Number(n.rotation) || 0,
      flipX: n.flipX === true ? true : void 0,
      flipY: n.flipY === true ? true : void 0,
      style: {
        backgroundColor: style.backgroundColor || "#0284c7",
        borderColor: style.borderColor || "#334155",
        borderWidth: Number(style.borderWidth) || 2,
        borderStyle: style.borderStyle || "solid",
        opacity: typeof style.opacity === "number" ? style.opacity : 1,
        textColor: style.textColor || "#ffffff",
        iconColor: style.iconColor || "#ffffff"
      }
    };
  });
  const nodeIds = new Set(normalizedNodes.map((n) => n.id));
  const rawCables = Array.isArray(raw.cables) ? raw.cables : [];
  const normalizedCables = rawCables.filter((c) => {
    if (!isPlainRecord(c) || typeof c.id !== "string") return false;
    if (typeof c.sourceNodeId !== "string" || typeof c.targetNodeId !== "string") return false;
    if (!nodeIds.has(c.sourceNodeId) || !nodeIds.has(c.targetNodeId)) {
      warnings.push(`B\u1ECF qua tuy\u1EBFn c\xE1p ${String(c.cableCode || c.id)} do thi\u1EBFu thi\u1EBFt b\u1ECB \u0111\u1EA7u/cu\u1ED1i.`);
      return false;
    }
    return true;
  }).map((c) => ({
    ...c,
    label: typeof c.label === "string" && c.label.trim().length > 0 ? c.label : void 0,
    labelFontSize: typeof c.labelFontSize === "number" && Number.isFinite(c.labelFontSize) ? Math.max(7, Math.min(24, c.labelFontSize)) : void 0,
    labelRotation: typeof c.labelRotation === "number" && Number.isFinite(c.labelRotation) ? Math.max(-180, Math.min(180, c.labelRotation)) : void 0,
    labelAutoOrient: typeof c.labelAutoOrient === "boolean" ? c.labelAutoOrient : void 0,
    slackFactor: typeof c.slackFactor === "number" && Number.isFinite(c.slackFactor) ? Math.max(1, Math.min(1.5, Math.round(c.slackFactor * 100) / 100)) : void 0,
    fiberConnectors: typeof c.fiberConnectors === "number" && Number.isFinite(c.fiberConnectors) ? Math.max(0, Math.min(40, Math.round(c.fiberConnectors))) : void 0,
    fiberSplices: typeof c.fiberSplices === "number" && Number.isFinite(c.fiberSplices) ? Math.max(0, Math.min(80, Math.round(c.fiberSplices))) : void 0,
    transceiverBudgetDb: typeof c.transceiverBudgetDb === "number" && Number.isFinite(c.transceiverBudgetDb) ? Math.max(0.5, Math.min(40, Math.round(c.transceiverBudgetDb * 10) / 10)) : void 0
  }));
  const buildings = Array.isArray(raw.buildings) ? raw.buildings : [];
  const floors = Array.isArray(raw.floors) ? raw.floors : [];
  const rooms = Array.isArray(raw.rooms) ? raw.rooms : [];
  const rawSettings = isPlainRecord(raw.settings) ? raw.settings : {};
  const safeBgUrl = sanitizeSafeImageUrl(rawSettings.backgroundImageUrl);
  if (rawSettings.backgroundImageUrl && !safeBgUrl) {
    warnings.push("\u0110\xE3 lo\u1EA1i b\u1ECF URL \u1EA3nh n\u1EC1n kh\xF4ng an to\xE0n kh\u1ECFi c\u1EA5u h\xECnh trang v\u1EBD.");
  }
  const normalizedGuideLines = Array.isArray(rawSettings.guideLines) ? rawSettings.guideLines.filter(
    (g) => isPlainRecord(g) && (g.orientation === "horizontal" || g.orientation === "vertical") && Number.isFinite(Number(g.pos))
  ).slice(0, 200).map((g, idx) => ({
    id: typeof g.id === "string" && g.id ? g.id : `guide_${idx + 1}`,
    orientation: g.orientation,
    pos: Math.round(Number(g.pos) * 10) / 10,
    floorId: typeof g.floorId === "string" && g.floorId ? g.floorId : void 0
  })) : [];
  const rawPerfMode = rawSettings.canvasPerformanceMode;
  const normalizedPerfMode = rawPerfMode === "auto" || rawPerfMode === "high_quality" || rawPerfMode === "high_performance" ? rawPerfMode : "auto";
  const normalizedScale = normalizeScalePxPerMeter(rawSettings.scale, DEFAULT_CANVAS_SETTINGS.scale);
  const rawCal = isPlainRecord(rawSettings.measurementCalibration) ? rawSettings.measurementCalibration : null;
  const isLegacySchema = raw.schemaVersion === void 0 || typeof raw.schemaVersion === "number" && raw.schemaVersion < CURRENT_SCHEMA_VERSION;
  const normalizeCalPoint = (pt) => {
    if (!isPlainRecord(pt)) return void 0;
    const x = Number(pt.x);
    const y = Number(pt.y);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : void 0;
  };
  let normalizedCalibration;
  if (rawCal) {
    const rawStatus = rawCal.status;
    const validStatus = rawStatus === "verified" || rawStatus === "needs_review" || rawStatus === "unverified" ? rawStatus : "unverified";
    const rawSource = rawCal.source;
    const validSource = rawSource === "default" || rawSource === "manual" || rawSource === "reference_2pt" || rawSource === "cad_sync" || rawSource === "legacy" ? rawSource : isLegacySchema ? "legacy" : "default";
    const calibratedScalePxPerMeter = typeof rawCal.calibratedScalePxPerMeter === "number" && Number.isFinite(rawCal.calibratedScalePxPerMeter) && rawCal.calibratedScalePxPerMeter > 0 ? rawCal.calibratedScalePxPerMeter : void 0;
    const refA = normalizeCalPoint(rawCal.referencePointA);
    const refB = normalizeCalPoint(rawCal.referencePointB);
    const referenceMeters = typeof rawCal.referenceMeters === "number" && Number.isFinite(rawCal.referenceMeters) && rawCal.referenceMeters > 0 ? rawCal.referenceMeters : void 0;
    const rmsRelativeError = typeof rawCal.rmsRelativeError === "number" && Number.isFinite(rawCal.rmsRelativeError) && rawCal.rmsRelativeError >= 0 ? rawCal.rmsRelativeError : void 0;
    const maxRelativeError = typeof rawCal.maxRelativeError === "number" && Number.isFinite(rawCal.maxRelativeError) && rawCal.maxRelativeError >= 0 ? rawCal.maxRelativeError : void 0;
    const drifted = calibratedScalePxPerMeter !== void 0 && Math.abs(normalizedScale - calibratedScalePxPerMeter) / calibratedScalePxPerMeter > 0.015;
    const finalStatus = drifted && validStatus === "verified" ? "needs_review" : validStatus;
    normalizedCalibration = {
      schemaVersion: 1,
      status: finalStatus,
      source: validSource,
      ...calibratedScalePxPerMeter !== void 0 ? { calibratedScalePxPerMeter } : {},
      ...typeof rawCal.calibratedAt === "string" && rawCal.calibratedAt.trim() ? { calibratedAt: rawCal.calibratedAt.trim().slice(0, 64) } : {},
      ...refA ? { referencePointA: refA } : {},
      ...refB ? { referencePointB: refB } : {},
      ...referenceMeters !== void 0 ? { referenceMeters } : {},
      ...rmsRelativeError !== void 0 ? { rmsRelativeError } : {},
      ...maxRelativeError !== void 0 ? { maxRelativeError } : {},
      ...typeof rawCal.warningMessageVi === "string" && rawCal.warningMessageVi.trim() ? { warningMessageVi: rawCal.warningMessageVi.trim().slice(0, 240) } : drifted ? { warningMessageVi: "T\u1EC9 l\u1EC7 b\u1EA3n v\u1EBD \u0111\xE3 thay \u0111\u1ED5i so v\u1EDBi l\u1EA7n hi\u1EC7u chu\u1EA9n g\u1EA7n nh\u1EA5t." } : {}
    };
  } else {
    normalizedCalibration = {
      schemaVersion: 1,
      status: "unverified",
      source: isLegacySchema ? "legacy" : "default"
    };
  }
  const settings = {
    ...DEFAULT_CANVAS_SETTINGS,
    ...rawSettings,
    scale: normalizedScale,
    measureSnapEnabled: typeof rawSettings.measureSnapEnabled === "boolean" ? rawSettings.measureSnapEnabled : true,
    measurementCalibration: normalizedCalibration,
    autoLayeringEnabled: Boolean(rawSettings.autoLayeringEnabled),
    guideLines: normalizedGuideLines,
    backgroundImageUrl: safeBgUrl,
    canvasPerformanceMode: normalizedPerfMode
  };
  const normalizedVlans = Array.isArray(raw.vlans) ? raw.vlans.filter((v) => isPlainRecord(v) && Number.isFinite(Number(v.vlanId))).map((v, idx) => ({
    id: typeof v.id === "string" && v.id ? v.id : `vlan_${Number(v.vlanId)}_${idx}`,
    vlanId: Math.max(1, Math.min(4094, Math.round(Number(v.vlanId)))),
    name: typeof v.name === "string" && v.name ? v.name : `VLAN ${v.vlanId}`,
    purpose: typeof v.purpose === "string" ? v.purpose : void 0,
    color: typeof v.color === "string" ? v.color : void 0
  })) : [];
  const normalizedSubnets = Array.isArray(raw.subnets) ? raw.subnets.filter((s) => isPlainRecord(s) && typeof s.cidr === "string" && s.cidr.trim().length > 0).map((s, idx) => ({
    id: typeof s.id === "string" && s.id ? s.id : `subnet_${idx + 1}`,
    name: typeof s.name === "string" && s.name ? s.name : String(s.cidr),
    cidr: String(s.cidr).trim(),
    vlanId: Number.isFinite(Number(s.vlanId)) ? Math.round(Number(s.vlanId)) : void 0,
    gateway: typeof s.gateway === "string" ? s.gateway.trim() : void 0,
    dnsServers: typeof s.dnsServers === "string" ? s.dnsServers.trim() : void 0,
    dhcpRange: typeof s.dhcpRange === "string" ? s.dhcpRange.trim() : void 0,
    notes: typeof s.notes === "string" ? s.notes : void 0
  })) : [];
  const normalizedPatchLinks = Array.isArray(raw.patchLinks) ? raw.patchLinks.filter((p) => isPlainRecord(p) && typeof p.patchPanelAssetId === "string").map((p, idx) => ({
    id: typeof p.id === "string" && p.id ? p.id : `patch_${idx + 1}`,
    patchPanelAssetId: String(p.patchPanelAssetId),
    patchPort: typeof p.patchPort === "string" ? p.patchPort : `P${idx + 1}`,
    targetDeviceName: typeof p.targetDeviceName === "string" ? p.targetDeviceName : "",
    targetPort: typeof p.targetPort === "string" ? p.targetPort : void 0,
    cableCode: typeof p.cableCode === "string" ? p.cableCode : void 0,
    roomName: typeof p.roomName === "string" ? p.roomName : void 0,
    vlan: typeof p.vlan === "string" ? p.vlan : void 0,
    notes: typeof p.notes === "string" ? p.notes : void 0
  })) : [];
  const normalizedCableTrays = Array.isArray(raw.cableTrays) ? raw.cableTrays.filter((t) => isPlainRecord(t) && Array.isArray(t.points)).map((t, idx) => ({
    id: typeof t.id === "string" && t.id ? t.id : `tray_${idx + 1}`,
    name: typeof t.name === "string" && t.name ? t.name : `M\xE1ng c\xE1p ${idx + 1}`,
    floorId: typeof t.floorId === "string" ? t.floorId : void 0,
    kind: t.kind === "power_tray" || t.kind === "conduit" ? t.kind : "network_tray",
    widthPx: Math.max(8, Math.min(120, Number(t.widthPx) || 24)),
    color: typeof t.color === "string" ? t.color : void 0,
    points: t.points.filter((pt) => isPlainRecord(pt) && Number.isFinite(Number(pt.x)) && Number.isFinite(Number(pt.y))).map((pt) => ({ x: Number(pt.x), y: Number(pt.y) }))
  })) : [];
  const validMeasureToolSet = new Set(MEASUREMENT_TOOL_TYPE_IDS);
  const normalizedMeasurements = Array.isArray(raw.measurements) ? raw.measurements.filter(
    (m) => isPlainRecord(m) && typeof m.toolType === "string" && validMeasureToolSet.has(m.toolType) && Array.isArray(m.points)
  ).slice(0, 500).map((m, idx) => {
    const pts = m.points.filter(
      (pt) => isPlainRecord(pt) && Number.isFinite(Number(pt.x)) && Number.isFinite(Number(pt.y))
    ).slice(0, 200).map((pt) => ({ x: Number(pt.x), y: Number(pt.y) }));
    const rawOffset = isPlainRecord(m.offsetPoint) ? m.offsetPoint : null;
    const offsetPoint = rawOffset && Number.isFinite(Number(rawOffset.x)) && Number.isFinite(Number(rawOffset.y)) ? { x: Number(rawOffset.x), y: Number(rawOffset.y) } : void 0;
    const unit = m.unit === "cm" || m.unit === "mm" || m.unit === "m" ? m.unit : "m";
    const source = m.source === "cad_underlay" ? "cad_underlay" : "network_canvas";
    return {
      id: typeof m.id === "string" && m.id ? m.id : `meas_${idx + 1}`,
      floorId: typeof m.floorId === "string" && m.floorId ? m.floorId : void 0,
      diagramMode: typeof m.diagramMode === "string" ? m.diagramMode : void 0,
      toolType: m.toolType,
      source,
      points: pts,
      ...offsetPoint ? { offsetPoint } : {},
      unit,
      ...typeof m.labelPrefix === "string" && m.labelPrefix.trim() ? { labelPrefix: m.labelPrefix.trim().slice(0, 80) } : {},
      ...m.locked === true ? { locked: true } : {},
      ...m.hidden === true ? { hidden: true } : {},
      createdAt: typeof m.createdAt === "string" && m.createdAt ? m.createdAt : (/* @__PURE__ */ new Date()).toISOString()
    };
  }).filter((m) => m.points.length >= 2) : void 0;
  const migrated = {
    id: typeof raw.id === "string" && raw.id ? raw.id : `proj_${Date.now()}`,
    name: typeof raw.name === "string" && raw.name ? raw.name : "HACHIHI Infrastructure Project",
    author: typeof raw.author === "string" ? raw.author : "Engineer",
    version: typeof raw.version === "string" ? raw.version : "4.0.0",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastModified: typeof raw.lastModified === "string" ? raw.lastModified : (/* @__PURE__ */ new Date()).toISOString(),
    lastSavedAt: typeof raw.lastSavedAt === "string" ? raw.lastSavedAt : (/* @__PURE__ */ new Date()).toISOString(),
    buildings,
    floors,
    rooms,
    cableTrays: normalizedCableTrays,
    ...normalizedMeasurements !== void 0 ? { measurements: normalizedMeasurements } : {},
    racks: normalizedRacks,
    assets: normalizedAssets,
    nodes: normalizedNodes,
    cables: normalizedCables,
    vlans: normalizedVlans,
    subnets: normalizedSubnets,
    patchLinks: normalizedPatchLinks,
    activeMode: raw.activeMode || "topology",
    activeBuildingId: typeof raw.activeBuildingId === "string" ? raw.activeBuildingId : buildings[0]?.id || "",
    activeFloorId: typeof raw.activeFloorId === "string" ? raw.activeFloorId : floors[0]?.id || "",
    settings
  };
  return { ok: true, project: migrated, warnings };
}

// src/server/admin/templateValidation.ts
var MAX_PREVIEW_BYTES = 2.5 * 1024 * 1024;
var MAX_PROJECT_JSON_BYTES = 4 * 1024 * 1024;
var VALID_MODES = new Set(DESIGN_MODE_IDS);
var RESERVED_SLUGS = /* @__PURE__ */ new Set([
  "catalog",
  "catalog.json",
  "con",
  "prn",
  "aux",
  "nul",
  ".",
  ".."
]);
var PREVIEW_FILENAME_RE = /^preview\.(svg|png|jpg|jpeg|webp)$/i;
function validateTemplateSlug(rawSlug) {
  const slug = String(rawSlug || "").trim().toLowerCase();
  if (!slug) {
    return { ok: false, error: "Slug th\u01B0 m\u1EE5c template kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng." };
  }
  if (slug.length > 64) {
    return { ok: false, error: "Slug template t\u1ED1i \u0111a 64 k\xFD t\u1EF1." };
  }
  if (RESERVED_SLUGS.has(slug) || slug.includes("..") || slug.includes("/") || slug.includes("\\")) {
    return { ok: false, error: `Slug "${slug}" kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c n\u1EB1m trong danh s\xE1ch b\u1EA3o l\u01B0u.` };
  }
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(slug)) {
    return {
      ok: false,
      error: "Slug ch\u1EC9 \u0111\u01B0\u1EE3c ch\u1EE9a ch\u1EEF th\u01B0\u1EDDng a-z, s\u1ED1 0-9, d\u1EA5u g\u1EA1ch ngang (-) ho\u1EB7c g\u1EA1ch d\u01B0\u1EDBi (_)."
    };
  }
  return { ok: true, slug };
}
function validateManifestInput(raw, fallbackSlug) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "D\u1EEF li\u1EC7u metadata template.json kh\xF4ng ph\u1EA3i \u0111\u1ED1i t\u01B0\u1EE3ng JSON h\u1EE3p l\u1EC7." };
  }
  const obj = raw;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : fallbackSlug;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/.test(id)) {
    return {
      ok: false,
      error: "ID template ch\u1EC9 \u0111\u01B0\u1EE3c ch\u1EE9a ch\u1EEF, s\u1ED1, d\u1EA5u ch\u1EA5m, g\u1EA1ch ngang ho\u1EB7c g\u1EA1ch d\u01B0\u1EDBi (t\u1ED1i \u0111a 80 k\xFD t\u1EF1)."
    };
  }
  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  if (!name) {
    return { ok: false, error: "T\xEAn template kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng." };
  }
  if (name.length > 160) {
    return { ok: false, error: "T\xEAn template t\u1ED1i \u0111a 160 k\xFD t\u1EF1." };
  }
  const category = typeof obj.category === "string" && obj.category.trim() ? obj.category.trim() : "M\u1EA1ng LAN";
  const rawMode = typeof obj.mode === "string" ? obj.mode.trim() : "topology";
  if (!VALID_MODES.has(rawMode)) {
    return {
      ok: false,
      error: `Ch\u1EBF \u0111\u1ED9 thi\u1EBFt k\u1EBF "${String(obj.mode || "")}" kh\xF4ng h\u1EE3p l\u1EC7. Ch\u1EC9 ch\u1EA5p nh\u1EADn: ${Array.from(VALID_MODES).join(", ")}.`
    };
  }
  const version = typeof obj.version === "string" && obj.version.trim() ? obj.version.trim().slice(0, 32) : "1.0.0";
  const badge = typeof obj.badge === "string" && obj.badge.trim() ? obj.badge.trim().slice(0, 48) : category;
  const author = typeof obj.author === "string" && obj.author.trim() ? obj.author.trim().slice(0, 80) : "HACHIHI";
  const description = typeof obj.description === "string" ? obj.description.trim().slice(0, 2e3) : "";
  const updatedAt = typeof obj.updatedAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(obj.updatedAt.trim()) ? obj.updatedAt.trim().slice(0, 10) : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const highlights = Array.isArray(obj.highlights) ? obj.highlights.filter((x) => typeof x === "string").map((s) => s.trim()).filter(Boolean).slice(0, 12) : [];
  const tags = Array.isArray(obj.tags) ? obj.tags.filter((x) => typeof x === "string").map((s) => s.trim()).filter(Boolean).slice(0, 20) : [];
  const rawPreview = typeof obj.preview === "string" && obj.preview.trim() ? obj.preview.trim() : "preview.svg";
  const preview = PREVIEW_FILENAME_RE.test(rawPreview) ? rawPreview : "preview.svg";
  return {
    ok: true,
    manifest: {
      id,
      name,
      category,
      mode: rawMode,
      badge,
      version,
      updatedAt,
      author,
      description,
      highlights,
      tags,
      projectFile: "project.json",
      preview
    }
  };
}
function validateProjectRelationalIntegrity(project) {
  const errors = [];
  const warnings = [];
  const buildingIds = new Set((project.buildings || []).map((b) => b.id));
  const floorIds = new Set((project.floors || []).map((f) => f.id));
  const roomIds = new Set((project.rooms || []).map((r) => r.id));
  const rackIds = new Set((project.racks || []).map((r) => r.id));
  const assetIds = new Set(Object.keys(project.assets || {}));
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  for (const floor of project.floors || []) {
    if (!Number.isFinite(floor.level) || !(floor.widthMeters > 0) || !(floor.depthMeters > 0)) {
      errors.push(`T\u1EA7ng "${floor.name || floor.id}" c\xF3 k\xEDch th\u01B0\u1EDBc ho\u1EB7c level kh\xF4ng h\u1EE3p l\u1EC7.`);
    }
    if (floor.buildingId && buildingIds.size > 0 && !buildingIds.has(floor.buildingId)) {
      warnings.push(`T\u1EA7ng "${floor.name || floor.id}" tham chi\u1EBFu buildingId "${floor.buildingId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
  }
  for (const room of project.rooms || []) {
    if (!Number.isFinite(room.x) || !Number.isFinite(room.y) || !Number.isFinite(room.width) || !Number.isFinite(room.height) || room.width <= 0 || room.height <= 0) {
      errors.push(`Ph\xF2ng "${room.name || room.id}" c\xF3 t\u1ECDa \u0111\u1ED9 ho\u1EB7c k\xEDch th\u01B0\u1EDBc kh\xF4ng h\u1EE3p l\u1EC7.`);
    }
    if (room.floorId && floorIds.size > 0 && !floorIds.has(room.floorId)) {
      errors.push(`Ph\xF2ng "${room.name || room.id}" tham chi\u1EBFu floorId "${room.floorId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
  }
  for (const rack of project.racks || []) {
    if (!Number.isFinite(rack.x) || !Number.isFinite(rack.y) || !(rack.totalUnits > 0)) {
      errors.push(`T\u1EE7 Rack "${rack.name || rack.id}" c\xF3 t\u1ECDa \u0111\u1ED9 ho\u1EB7c s\u1ED1 U kh\xF4ng h\u1EE3p l\u1EC7.`);
    }
    if (rack.floorId && floorIds.size > 0 && !floorIds.has(rack.floorId)) {
      errors.push(`T\u1EE7 Rack "${rack.name || rack.id}" tham chi\u1EBFu floorId "${rack.floorId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    if (rack.roomId && !roomIds.has(rack.roomId)) {
      errors.push(`T\u1EE7 Rack "${rack.name || rack.id}" tham chi\u1EBFu roomId "${rack.roomId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    for (const [uKey, aid] of Object.entries(rack.slots || {})) {
      if (aid && !assetIds.has(aid)) {
        errors.push(`Khe U${uKey} (m\u1EB7t tr\u01B0\u1EDBc) c\u1EE7a t\u1EE7 "${rack.name || rack.id}" tr\u1ECF t\u1EDBi thi\u1EBFt b\u1ECB "${aid}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
      }
    }
    for (const [uKey, aid] of Object.entries(rack.rearSlots || {})) {
      if (aid && !assetIds.has(aid)) {
        errors.push(`Khe U${uKey} (m\u1EB7t sau) c\u1EE7a t\u1EE7 "${rack.name || rack.id}" tr\u1ECF t\u1EDBi thi\u1EBFt b\u1ECB "${aid}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
      }
    }
  }
  for (const asset of Object.values(project.assets || {})) {
    if (asset.floorId && floorIds.size > 0 && !floorIds.has(asset.floorId)) {
      errors.push(`Thi\u1EBFt b\u1ECB "${asset.name || asset.id}" tham chi\u1EBFu floorId "${asset.floorId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    if (asset.roomId && !roomIds.has(asset.roomId)) {
      errors.push(`Thi\u1EBFt b\u1ECB "${asset.name || asset.id}" tham chi\u1EBFu roomId "${asset.roomId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    if (asset.rackId && !rackIds.has(asset.rackId)) {
      errors.push(`Thi\u1EBFt b\u1ECB "${asset.name || asset.id}" tham chi\u1EBFu rackId "${asset.rackId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
  }
  for (const node of project.nodes) {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.width) || !Number.isFinite(node.height) || node.width <= 0 || node.height <= 0) {
      errors.push(`N\xFAt "${node.label || node.id}" c\xF3 t\u1ECDa \u0111\u1ED9 ho\u1EB7c k\xEDch th\u01B0\u1EDBc kh\xF4ng h\u1EE3p l\u1EC7.`);
    }
    if (node.assetId && !assetIds.has(node.assetId)) {
      errors.push(`N\xFAt "${node.label || node.id}" tham chi\u1EBFu assetId "${node.assetId}" kh\xF4ng t\u1ED3n t\u1EA1i trong assets.`);
    }
    if (node.floorId && floorIds.size > 0 && !floorIds.has(node.floorId)) {
      errors.push(`N\xFAt "${node.label || node.id}" tham chi\u1EBFu floorId "${node.floorId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    if (node.customData?.elevationZ !== void 0 && !Number.isFinite(Number(node.customData.elevationZ))) {
      errors.push(`N\xFAt "${node.label || node.id}" c\xF3 cao \u0111\u1ED9 3D (elevationZ) kh\xF4ng h\u1EE3p l\u1EC7.`);
    }
  }
  for (const cable of project.cables || []) {
    const srcNode = nodeMap.get(cable.sourceNodeId);
    const tgtNode = nodeMap.get(cable.targetNodeId);
    if (!srcNode) {
      errors.push(`Tuy\u1EBFn c\xE1p "${cable.cableCode || cable.id}" c\xF3 sourceNodeId "${cable.sourceNodeId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    if (!tgtNode) {
      errors.push(`Tuy\u1EBFn c\xE1p "${cable.cableCode || cable.id}" c\xF3 targetNodeId "${cable.targetNodeId}" kh\xF4ng t\u1ED3n t\u1EA1i.`);
    }
    if (cable.sourceNodeId && cable.targetNodeId && cable.sourceNodeId === cable.targetNodeId) {
      warnings.push(`Tuy\u1EBFn c\xE1p "${cable.cableCode || cable.id}" t\u1EF1 n\u1ED1i v\xF2ng v\xE0o ch\xEDnh n\xF3 (${cable.sourceNodeId}).`);
    }
    if (cable.sourcePortId && srcNode?.assetId) {
      const srcAsset = project.assets[srcNode.assetId];
      if (srcAsset && Array.isArray(srcAsset.ports) && srcAsset.ports.length > 0) {
        if (!srcAsset.ports.some((p) => p.id === cable.sourcePortId)) {
          errors.push(
            `Tuy\u1EBFn c\xE1p "${cable.cableCode || cable.id}" tham chi\u1EBFu c\u1ED5ng ngu\u1ED3n "${cable.sourcePortId}" kh\xF4ng c\xF3 tr\xEAn thi\u1EBFt b\u1ECB "${srcAsset.name}".`
          );
        }
      }
    }
    if (cable.targetPortId && tgtNode?.assetId) {
      const tgtAsset = project.assets[tgtNode.assetId];
      if (tgtAsset && Array.isArray(tgtAsset.ports) && tgtAsset.ports.length > 0) {
        if (!tgtAsset.ports.some((p) => p.id === cable.targetPortId)) {
          errors.push(
            `Tuy\u1EBFn c\xE1p "${cable.cableCode || cable.id}" tham chi\u1EBFu c\u1ED5ng \u0111\xEDch "${cable.targetPortId}" kh\xF4ng c\xF3 tr\xEAn thi\u1EBFt b\u1ECB "${tgtAsset.name}".`
          );
        }
      }
    }
    if (cable.lengthMeters !== void 0 && !Number.isFinite(cable.lengthMeters)) {
      errors.push(`Tuy\u1EBFn c\xE1p "${cable.cableCode || cable.id}" c\xF3 chi\u1EC1u d\xE0i lengthMeters kh\xF4ng h\u1EE3p l\u1EC7.`);
    }
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings
  };
}
function validateProjectStrict(rawProject) {
  let parsed = rawProject;
  if (typeof rawProject === "string") {
    if (Buffer.byteLength(rawProject, "utf8") > MAX_PROJECT_JSON_BYTES) {
      const msg = "T\u1EC7p project.json v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n 4MB cho ph\xE9p.";
      return { ok: false, error: msg, errors: [msg] };
    }
    try {
      parsed = JSON.parse(rawProject);
    } catch {
      const msg = "N\u1ED9i dung project.json kh\xF4ng \u0111\xFAng c\xFA ph\xE1p JSON.";
      return { ok: false, error: msg, errors: [msg] };
    }
  }
  const migrated = migrateAndValidateProject(parsed);
  if (!migrated.ok) {
    const msg = `D\u1EEF li\u1EC7u project.json kh\xF4ng h\u1EE3p l\u1EC7: ${migrated.error}`;
    return { ok: false, error: msg, errors: [msg] };
  }
  const integrity = validateProjectRelationalIntegrity(migrated.project);
  if (!integrity.ok) {
    const summary = integrity.errors.slice(0, 3).join(" | ");
    return {
      ok: false,
      error: `Ki\u1EC3m tra li\xEAn k\u1EBFt & h\xECnh h\u1ECDc project.json th\u1EA5t b\u1EA1i: ${summary}`,
      errors: integrity.errors
    };
  }
  const stats = {
    nodes: migrated.project.nodes.length,
    assets: Object.keys(migrated.project.assets).length,
    racks: migrated.project.racks.length,
    cables: migrated.project.cables.length,
    floors: migrated.project.floors.length
  };
  return {
    ok: true,
    project: migrated.project,
    stats,
    warnings: [...migrated.warnings, ...integrity.warnings]
  };
}
function verifyRasterMagic(bytes, ext) {
  if (bytes.length < 8) return false;
  if (ext === "png") {
    return bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  }
  if (ext === "jpg" || ext === "jpeg") {
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  }
  if (ext === "webp") {
    return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}
function validatePreviewBuffer(rawFilename, buffer) {
  const filename = pathSafePreviewFilename(rawFilename);
  if (!filename) {
    return {
      ok: false,
      error: "T\xEAn \u1EA3nh preview ph\u1EA3i l\xE0 preview.svg, preview.png, preview.jpg ho\u1EB7c preview.webp."
    };
  }
  if (buffer.byteLength === 0) {
    return { ok: false, error: `T\u1EC7p \u1EA3nh preview (${filename}) \u0111ang r\u1ED7ng.` };
  }
  if (buffer.byteLength > MAX_PREVIEW_BYTES) {
    return { ok: false, error: "\u1EA2nh preview v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n 2.5MB." };
  }
  const ext = filename.split(".").pop().toLowerCase();
  if (ext === "svg") {
    const svgText = buffer.toString("utf8");
    if (!isSafeSvgContent(svgText)) {
      return {
        ok: false,
        error: "\u1EA2nh SVG ch\u1EE9a th\u1EBB ho\u1EB7c thu\u1ED9c t\xEDnh kh\xF4ng an to\xE0n (script, event handler, URL ngo\xE0i)."
      };
    }
    return { ok: true, filename: "preview.svg", buffer };
  }
  if (!verifyRasterMagic(buffer, ext)) {
    return { ok: false, error: `T\u1EC7p ${filename} kh\xF4ng \u0111\xFAng \u0111\u1ECBnh d\u1EA1ng \u1EA3nh ${ext.toUpperCase()} h\u1EE3p l\u1EC7.` };
  }
  return { ok: true, filename, buffer };
}
function pathSafePreviewFilename(raw) {
  const base = String(raw || "").trim().split("/").pop()?.split("\\").pop() || "";
  if (!PREVIEW_FILENAME_RE.test(base)) return null;
  const lower = base.toLowerCase();
  return lower === "preview.jpeg" ? "preview.jpg" : lower;
}

// scripts/build-template-catalog.ts
var PREVIEW_CANDIDATES = ["preview.webp", "preview.png", "preview.jpg", "preview.jpeg", "preview.svg"];
function isPlainRecord2(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}
function resolveSafeSubpath(folderDir, relativeName) {
  const cleaned = relativeName.trim().replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..") || path.isAbsolute(cleaned)) return null;
  const resolved = path.resolve(folderDir, cleaned);
  if (!resolved.startsWith(folderDir + path.sep) && resolved !== folderDir) return null;
  return resolved;
}
function validateProjectFile(projectPath) {
  if (!fs.existsSync(projectPath)) {
    return { ok: false, error: `Kh\xF4ng t\xECm th\u1EA5y t\u1EC7p d\u1EEF li\u1EC7u ${path.basename(projectPath)}.` };
  }
  let rawText = "";
  try {
    rawText = fs.readFileSync(projectPath, "utf8");
  } catch {
    return { ok: false, error: `Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c t\u1EC7p ${path.basename(projectPath)}.` };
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
function buildTemplateCatalogFromDir(templatesRootDir, options) {
  const urlPrefix = (options?.urlPrefix || "/templates").replace(/\/+$/, "");
  const writeOutput = options?.writeOutput !== false;
  const outputPath = options?.outputFilePath || path.join(templatesRootDir, "catalog.json");
  const templates = [];
  const buildErrors = [];
  if (!fs.existsSync(templatesRootDir)) {
    if (writeOutput) {
      fs.mkdirSync(templatesRootDir, { recursive: true });
    }
  } else {
    const dirEntries = fs.readdirSync(templatesRootDir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith(".")).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
    for (const dirent of dirEntries) {
      const folderName = dirent.name;
      const folderDir = path.join(templatesRootDir, folderName);
      const manifestPath = path.join(folderDir, "template.json");
      const slugCheck = validateTemplateSlug(folderName);
      if (!slugCheck.ok) {
        buildErrors.push({ folder: folderName, message: slugCheck.error });
        continue;
      }
      if (!fs.existsSync(manifestPath)) {
        buildErrors.push({
          folder: folderName,
          message: "Thi\u1EBFu t\u1EC7p template.json trong th\u01B0 m\u1EE5c m\u1EABu."
        });
        continue;
      }
      let manifestRaw;
      try {
        manifestRaw = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      } catch {
        const msg = "T\u1EC7p template.json kh\xF4ng \u0111\xFAng \u0111\u1ECBnh d\u1EA1ng JSON.";
        buildErrors.push({ folder: folderName, message: msg });
        templates.push({
          id: `broken_${folderName}`,
          slug: folderName,
          name: folderName,
          category: "Kh\xE1c",
          mode: "topology",
          badge: "L\u1ED7i Manifest",
          version: "0.0.0",
          updatedAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
          author: "HACHIHI",
          description: msg,
          highlights: [],
          tags: [],
          projectUrl: "",
          previewUrl: null,
          hasProjectData: false,
          validationError: msg
        });
        continue;
      }
      if (!isPlainRecord2(manifestRaw)) {
        const msg = "template.json ph\u1EA3i l\xE0 \u0111\u1ED1i t\u01B0\u1EE3ng JSON.";
        buildErrors.push({ folder: folderName, message: msg });
        continue;
      }
      const manifestStat = fs.statSync(manifestPath);
      const manifestForValidation = {
        ...manifestRaw,
        updatedAt: typeof manifestRaw.updatedAt === "string" && manifestRaw.updatedAt.trim() ? manifestRaw.updatedAt.trim() : manifestStat.mtime.toISOString().slice(0, 10)
      };
      const manifestCheck = validateManifestInput(manifestForValidation, folderName);
      let manifestError;
      if (!manifestCheck.ok) {
        manifestError = manifestCheck.error;
        buildErrors.push({ folder: folderName, message: manifestCheck.error });
      }
      const id = manifestCheck.ok ? manifestCheck.manifest.id : typeof manifestRaw.id === "string" && manifestRaw.id.trim() ? manifestRaw.id.trim() : folderName;
      const name = manifestCheck.ok ? manifestCheck.manifest.name : typeof manifestRaw.name === "string" && manifestRaw.name.trim() ? manifestRaw.name.trim() : folderName;
      const category = manifestCheck.ok ? manifestCheck.manifest.category : "Kh\xE1c";
      const mode = manifestCheck.ok ? manifestCheck.manifest.mode : "topology";
      const badge = manifestCheck.ok ? manifestCheck.manifest.badge : category;
      const version = manifestCheck.ok ? manifestCheck.manifest.version : "1.0.0";
      const author = manifestCheck.ok ? manifestCheck.manifest.author : "HACHIHI";
      const description = manifestCheck.ok ? manifestCheck.manifest.description : "";
      const highlights = manifestCheck.ok ? manifestCheck.manifest.highlights : [];
      const tags = manifestCheck.ok ? manifestCheck.manifest.tags : [];
      const updatedAt = manifestCheck.ok ? manifestCheck.manifest.updatedAt : manifestStat.mtime.toISOString().slice(0, 10);
      const projectFileName = typeof manifestRaw.projectFile === "string" && manifestRaw.projectFile.trim() ? manifestRaw.projectFile.trim() : "project.json";
      const resolvedProjectPath = resolveSafeSubpath(folderDir, projectFileName);
      const projectCheck = resolvedProjectPath ? validateProjectFile(resolvedProjectPath) : { ok: false, error: "\u0110\u01B0\u1EDDng d\u1EABn projectFile kh\xF4ng h\u1EE3p l\u1EC7." };
      if (!projectCheck.ok && projectCheck.error) {
        buildErrors.push({ folder: folderName, message: projectCheck.error });
      }
      let previewUrl = null;
      let previewError;
      const requestedPreview = typeof manifestRaw.preview === "string" && manifestRaw.preview.trim() ? manifestRaw.preview.trim() : "";
      const tryValidateCandidate = (relName) => {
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
            validUrl: `${urlPrefix}/${encodeURIComponent(folderName)}/${relName.split("/").map(encodeURIComponent).join("/")}`
          };
        } catch {
          return { validUrl: null, error: `Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c t\u1EC7p xem tr\u01B0\u1EDBc (${relName}).` };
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
            previewError = `Kh\xF4ng t\xECm th\u1EA5y \u1EA3nh xem tr\u01B0\u1EDBc (${requestedPreview}).`;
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
      const combinedValidationError = manifestError || (projectCheck.ok ? void 0 : projectCheck.error);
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
        projectUrl: hasProjectData ? `${urlPrefix}/${encodeURIComponent(folderName)}/${projectFileName.split("/").map(encodeURIComponent).join("/")}` : "",
        previewUrl,
        hasProjectData,
        ...projectCheck.stats ? { stats: projectCheck.stats } : {},
        ...combinedValidationError ? { validationError: combinedValidationError } : {},
        ...previewError ? { previewError } : {}
      });
    }
  }
  const categories = Array.from(new Set(templates.map((t) => t.category).filter(Boolean)));
  const catalog = {
    schemaVersion: 1,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    totalTemplates: templates.length,
    categories,
    templates,
    ...buildErrors.length > 0 ? { buildErrors } : {}
  };
  if (writeOutput) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}
`, "utf8");
  }
  return catalog;
}
var isCliEntry = typeof process !== "undefined" && Array.isArray(process.argv) && process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isCliEntry) {
  const templatesDir = path.resolve(process.cwd(), "public", "templates");
  const catalog = buildTemplateCatalogFromDir(templatesDir);
  const errorCount = catalog.buildErrors?.length || 0;
  console.log(
    `[templates] Built catalog.json: ${catalog.totalTemplates} templates across ${catalog.categories.length} categories` + (errorCount > 0 ? ` (${errorCount} per-template warnings)` : "")
  );
}

// src/server/admin/githubRepoSync.ts
function getGitHubRepoConfig(env = process.env) {
  const token = (env.GITHUB_TOKEN || "").trim();
  const owner = (env.GITHUB_OWNER || "").trim();
  const repo = (env.GITHUB_REPO || "").trim();
  const branch = (env.GITHUB_BRANCH || env.GITHUB_BASE_BRANCH || "main").trim() || "main";
  return {
    configured: Boolean(token && owner && repo),
    token,
    owner,
    repo,
    branch
  };
}

// src/server/admin/adminTemplateShared.ts
function getTemplatesDir(input) {
  return input?.templatesDir || path2.resolve(process.cwd(), "public", "templates");
}
function isLocalTemplatesDirWritable(templatesDir, env = process.env) {
  if ((env.VERCEL || "").trim() === "1" || (env.CF_WORKERS || "").trim() === "1" || (env.AWS_LAMBDA_FUNCTION_NAME || "").trim().length > 0) {
    return false;
  }
  try {
    if (!fs2.existsSync(templatesDir)) {
      fs2.mkdirSync(templatesDir, { recursive: true });
    }
    const probeFile = path2.join(templatesDir, `.write-probe-${process.pid}-${Date.now()}`);
    fs2.writeFileSync(probeFile, "1", "utf8");
    fs2.unlinkSync(probeFile);
    return true;
  } catch {
    return false;
  }
}
function resolveAdminStorageMode(writableLocalFs, githubConfigured) {
  if (writableLocalFs && githubConfigured) return "local_and_github";
  if (githubConfigured) return "github";
  if (writableLocalFs) return "local";
  return "readonly_unconfigured";
}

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

// src/server/admin/adminSecurity.ts
import crypto2 from "node:crypto";
var ADMIN_SESSION_COOKIE_NAME = "hachihi_admin_session";
var SESSION_TTL_SECONDS = 4 * 60 * 60;
var MIN_ADMIN_SESSION_SECRET_LENGTH = 32;
var revokedTokenIds = /* @__PURE__ */ new Map();
var ephemeralDevSigningKey = null;
var DEFAULT_ADMIN_LOGIN_MAX_ATTEMPTS = 5;
var DEFAULT_ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1e3;
var loginFailuresByIp = /* @__PURE__ */ new Map();
function pruneRevokedTokenIds(nowMs) {
  if (revokedTokenIds.size === 0) return;
  for (const [jti, expMs] of revokedTokenIds.entries()) {
    if (expMs <= nowMs) {
      revokedTokenIds.delete(jti);
    }
  }
}
function checkAdminLoginRateLimit(clientIp, env = process.env, nowMs = Date.now()) {
  const key = (clientIp || "anonymous-client").trim() || "anonymous-client";
  const maxAttempts = Math.max(
    1,
    Number.parseInt(env.ADMIN_LOGIN_MAX_ATTEMPTS || "", 10) || DEFAULT_ADMIN_LOGIN_MAX_ATTEMPTS
  );
  const windowMs = Math.max(
    1e4,
    Number.parseInt(env.ADMIN_LOGIN_WINDOW_MS || "", 10) || DEFAULT_ADMIN_LOGIN_WINDOW_MS
  );
  const bucket = loginFailuresByIp.get(key);
  if (!bucket) {
    return { allowed: true, remainingAttempts: maxAttempts };
  }
  if (bucket.lockedUntilMs > nowMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntilMs - nowMs) / 1e3))
    };
  }
  if (nowMs - bucket.windowStartMs >= windowMs || bucket.lockedUntilMs > 0) {
    loginFailuresByIp.delete(key);
    return { allowed: true, remainingAttempts: maxAttempts };
  }
  return { allowed: true, remainingAttempts: Math.max(0, maxAttempts - bucket.failedAttempts) };
}
function recordAdminLoginFailure(clientIp, env = process.env, nowMs = Date.now()) {
  const key = (clientIp || "anonymous-client").trim() || "anonymous-client";
  const maxAttempts = Math.max(
    1,
    Number.parseInt(env.ADMIN_LOGIN_MAX_ATTEMPTS || "", 10) || DEFAULT_ADMIN_LOGIN_MAX_ATTEMPTS
  );
  const windowMs = Math.max(
    1e4,
    Number.parseInt(env.ADMIN_LOGIN_WINDOW_MS || "", 10) || DEFAULT_ADMIN_LOGIN_WINDOW_MS
  );
  const existing = loginFailuresByIp.get(key);
  const active = existing && nowMs - existing.windowStartMs < windowMs && existing.lockedUntilMs === 0 ? existing : { failedAttempts: 0, windowStartMs: nowMs, lockedUntilMs: 0 };
  active.failedAttempts += 1;
  if (active.failedAttempts >= maxAttempts) {
    active.lockedUntilMs = nowMs + windowMs;
  }
  loginFailuresByIp.set(key, active);
  return {
    locked: active.lockedUntilMs > nowMs,
    retryAfterSeconds: active.lockedUntilMs > nowMs ? Math.max(1, Math.ceil((active.lockedUntilMs - nowMs) / 1e3)) : 0,
    failedAttempts: active.failedAttempts
  };
}
function clearAdminLoginFailures(clientIp) {
  const key = (clientIp || "anonymous-client").trim() || "anonymous-client";
  loginFailuresByIp.delete(key);
}
function timingSafeEquals(a, b) {
  const hashA = crypto2.createHash("sha256").update(a).digest();
  const hashB = crypto2.createHash("sha256").update(b).digest();
  return crypto2.timingSafeEqual(hashA, hashB);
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
function getMissingAdminEnvVars(env = process.env) {
  const missing = [];
  if (!env.ADMIN_USERNAME?.trim()) missing.push("ADMIN_USERNAME");
  if (!env.ADMIN_PASSWORD) missing.push("ADMIN_PASSWORD");
  const explicitSecret = (env.ADMIN_SESSION_SECRET || "").trim();
  const isProdOrServerless = isServerlessOrProd(env);
  if (explicitSecret.length > 0 && explicitSecret.length < MIN_ADMIN_SESSION_SECRET_LENGTH) {
    missing.push("ADMIN_SESSION_SECRET (>= 32 k\xFD t\u1EF1)");
  } else if (isProdOrServerless && explicitSecret.length < MIN_ADMIN_SESSION_SECRET_LENGTH) {
    missing.push("ADMIN_SESSION_SECRET");
  }
  return missing;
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
    ephemeralDevSigningKey = crypto2.randomBytes(32).toString("hex");
  }
  return ephemeralDevSigningKey;
}
function hasValidAdminSessionSecret(env = process.env) {
  return Boolean(getSessionSigningKey(env));
}
function createSignedSessionToken(username, env = process.env, nowMs = Date.now()) {
  const key = getSessionSigningKey(env);
  if (!key) return null;
  const payload = {
    u: username,
    iat: Math.floor(nowMs / 1e3),
    exp: Math.floor(nowMs / 1e3) + SESSION_TTL_SECONDS,
    jti: crypto2.randomBytes(12).toString("hex")
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", key).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${sig}`;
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
  const expectedSig = crypto2.createHmac("sha256", key).update(encodedPayload).digest("base64url");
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
async function revokeAdminSessionFromHeaders(headers, env = process.env, nowMs = Date.now()) {
  const cookieHeader = getSingleHeader(headers, "cookie");
  const cookies = parseCookieHeader(cookieHeader);
  const details = verifySignedSessionTokenDetails(cookies[ADMIN_SESSION_COOKIE_NAME], env, nowMs);
  if (!details) return;
  revokedTokenIds.set(details.jti, details.expMs);
}
function shouldUseSecureCrossSiteCookie(headers, env = process.env) {
  const proto = (getSingleHeader(headers, "x-forwarded-proto") || "").toLowerCase();
  if (proto.includes("https")) return true;
  if ((env.VERCEL || "").trim() === "1") return true;
  if ((env.CF_WORKERS || "").trim() === "1" && proto !== "http") return true;
  if ((env.NODE_ENV || "").toLowerCase() === "production" && !(env.APP_URL || "").startsWith("http://localhost")) {
    return true;
  }
  if ((env.APP_URL || "").toLowerCase().startsWith("https://")) return true;
  return false;
}
function buildSessionSetCookieHeader(token, headers, env = process.env) {
  const secure = shouldUseSecureCrossSiteCookie(headers, env);
  const secFetchSite = (getSingleHeader(headers, "sec-fetch-site") || "").toLowerCase();
  const isSameOriginRequest = secFetchSite === "same-origin";
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${SESSION_TTL_SECONDS}`,
    !secure ? "SameSite=Lax" : isSameOriginRequest ? "SameSite=Lax" : "SameSite=None",
    ...secure ? isSameOriginRequest ? ["Secure"] : ["Secure", "Partitioned"] : []
  ];
  return attrs.join("; ");
}
function buildClearSessionCookieHeader(headers, env = process.env) {
  const secure = shouldUseSecureCrossSiteCookie(headers, env);
  const secFetchSite = (getSingleHeader(headers, "sec-fetch-site") || "").toLowerCase();
  const isSameOriginRequest = secFetchSite === "same-origin";
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    !secure ? "SameSite=Lax" : isSameOriginRequest ? "SameSite=Lax" : "SameSite=None",
    ...secure ? isSameOriginRequest ? ["Secure"] : ["Secure", "Partitioned"] : []
  ];
  return attrs.join("; ");
}
function checkAdminOrigin(headers, env = process.env, options) {
  if (!isOriginAllowed(headers, env)) {
    return false;
  }
  if (options?.requireOriginOrCustomHeader) {
    const origin = getSingleHeader(headers, "origin");
    const customHdr = getSingleHeader(headers, "x-requested-with");
    if (!origin && customHdr !== "HachihiAdmin") {
      return false;
    }
  }
  return true;
}

// src/server/admin/adminAuthService.ts
function summarizeAuthRequestHeaders(headers) {
  const cookieHeader = getSingleHeader(headers, "cookie");
  const cookies = parseCookieHeader(cookieHeader);
  return {
    origin: getSingleHeader(headers, "origin") || null,
    host: getSingleHeader(headers, "host") || null,
    xForwardedHost: getSingleHeader(headers, "x-forwarded-host") || null,
    xForwardedProto: getSingleHeader(headers, "x-forwarded-proto") || null,
    hasSessionCookie: Boolean(cookies[ADMIN_SESSION_COOKIE_NAME])
  };
}
async function handleAdminAuthStatus(req) {
  const env = req.env || process.env;
  const templatesDir = getTemplatesDir(req);
  const creds = getConfiguredAdminCredentials(env);
  const hasSigningKey = hasValidAdminSessionSecret(env);
  const isConfigured = creds.configured && hasSigningKey;
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const storageMode = resolveAdminStorageMode(writableLocalFs, github.configured);
  const user = isConfigured ? await getAdminUserFromHeadersAsync(req.headers, env) : null;
  const missingVars = getMissingAdminEnvVars(env);
  const headerSummary = summarizeAuthRequestHeaders(req.headers);
  console.log("[AdminAuth][Server] GET /api/admin/auth", {
    statusCode: 200,
    configured: isConfigured,
    missingVars,
    authenticated: Boolean(user),
    reason: !isConfigured ? "MISSING_ENV_VARS" : !headerSummary.hasSessionCookie ? "NO_SESSION_COOKIE" : !user ? "SESSION_TOKEN_INVALID_OR_EXPIRED" : "OK",
    headers: headerSummary
  });
  const isAuthenticated = Boolean(user);
  return {
    statusCode: 200,
    headers: { "Cache-Control": "no-store" },
    body: {
      configured: isConfigured,
      authenticated: isAuthenticated,
      user,
      storageMode,
      githubConfigured: github.configured,
      ...isAuthenticated && github.configured ? { githubRepo: `${github.owner}/${github.repo}`, githubBranch: github.branch } : {},
      writableLocalFs,
      missingVars: isConfigured ? [] : missingVars
    }
  };
}
async function handleAdminLogin(req) {
  const env = req.env || process.env;
  const headerSummary = summarizeAuthRequestHeaders(req.headers);
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    console.log("[AdminAuth][Server] POST /api/admin/auth -> 403 ORIGIN_FORBIDDEN", {
      headers: headerSummary,
      appUrl: env.APP_URL || null
    });
    return { statusCode: 403, body: { error: "Origin kh\xF4ng \u0111\u01B0\u1EE3c ph\xE9p th\u1EF1c hi\u1EC7n \u0111\u0103ng nh\u1EADp Admin." } };
  }
  const creds = getConfiguredAdminCredentials(env);
  if (!creds.configured || !hasValidAdminSessionSecret(env)) {
    const missingVars = getMissingAdminEnvVars(env);
    console.log("[AdminAuth][Server] POST /api/admin/auth -> 503 MISSING_ENV_VARS", {
      missingVars,
      headers: headerSummary
    });
    return {
      statusCode: 503,
      body: {
        error: "Ch\u01B0a c\u1EA5u h\xECnh \u0111\u1EA7y \u0111\u1EE7 t\xE0i kho\u1EA3n Admin ho\u1EB7c ADMIN_SESSION_SECRET (t\u1ED1i thi\u1EC3u 32 k\xFD t\u1EF1) tr\xEAn m\xE1y ch\u1EE7."
      }
    };
  }
  const clientIp = extractTrustedClientIp(req.headers, req.remoteIp, env);
  const rateCheck = checkAdminLoginRateLimit(clientIp, env);
  if (!rateCheck.allowed) {
    console.warn("[AdminAuth][Server] POST /api/admin/auth -> 429 RATE_LIMITED", {
      clientIp,
      retryAfterSeconds: rateCheck.retryAfterSeconds
    });
    return {
      statusCode: 429,
      headers: {
        "Retry-After": String(rateCheck.retryAfterSeconds),
        "Cache-Control": "no-store"
      },
      body: {
        error: `B\u1EA1n \u0111\xE3 nh\u1EADp sai qu\xE1 nhi\u1EC1u l\u1EA7n. Vui l\xF2ng th\u1EED l\u1EA1i sau ${Math.ceil(rateCheck.retryAfterSeconds / 60)} ph\xFAt.`
      }
    };
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) {
    console.log("[AdminAuth][Server] POST /api/admin/auth -> 400 EMPTY_CREDENTIALS");
    return { statusCode: 400, body: { error: "Vui l\xF2ng nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 t\xEAn \u0111\u0103ng nh\u1EADp v\xE0 m\u1EADt kh\u1EA9u." } };
  }
  const validUser = timingSafeEquals(username, creds.username);
  const validPass = timingSafeEquals(password, creds.password);
  if (!validUser || !validPass) {
    const failure = recordAdminLoginFailure(clientIp, env);
    console.warn("[AdminAuth][Server] POST /api/admin/auth -> INVALID_CREDENTIALS", {
      clientIp,
      failedAttempts: failure.failedAttempts,
      locked: failure.locked
    });
    if (failure.locked) {
      return {
        statusCode: 429,
        headers: {
          "Retry-After": String(failure.retryAfterSeconds),
          "Cache-Control": "no-store"
        },
        body: {
          error: `Sai th\xF4ng tin qu\xE1 s\u1ED1 l\u1EA7n cho ph\xE9p. T\xE0i kho\u1EA3n t\u1EA1m kh\xF3a ${Math.ceil(failure.retryAfterSeconds / 60)} ph\xFAt.`
        }
      };
    }
    return {
      statusCode: 401,
      headers: { "Cache-Control": "no-store" },
      body: { error: "T\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u Admin kh\xF4ng ch\xEDnh x\xE1c." }
    };
  }
  clearAdminLoginFailures(clientIp);
  const token = createSignedSessionToken(creds.username, env);
  if (!token) {
    console.log("[AdminAuth][Server] POST /api/admin/auth -> 500 TOKEN_SIGN_FAILED");
    return { statusCode: 500, body: { error: "Kh\xF4ng th\u1EC3 kh\u1EDFi t\u1EA1o phi\xEAn \u0111\u0103ng nh\u1EADp b\u1EA3o m\u1EADt." } };
  }
  const templatesDir = getTemplatesDir(req);
  const github = getGitHubRepoConfig(env);
  const writableLocalFs = isLocalTemplatesDirWritable(templatesDir, env);
  const setCookieHeader = buildSessionSetCookieHeader(token, req.headers, env);
  console.log("[AdminAuth][Server] POST /api/admin/auth -> 200 OK", {
    username: creds.username,
    cookieAttributes: setCookieHeader.split(";").slice(1).map((s) => s.trim()),
    headers: headerSummary
  });
  return {
    statusCode: 200,
    headers: {
      "Set-Cookie": setCookieHeader,
      "Cache-Control": "no-store"
    },
    body: {
      ok: true,
      user: { username: creds.username },
      storageMode: resolveAdminStorageMode(writableLocalFs, github.configured)
    }
  };
}
async function handleAdminLogout(req) {
  const env = req.env || process.env;
  if (!checkAdminOrigin(req.headers, env, { requireOriginOrCustomHeader: true })) {
    return { statusCode: 403, body: { error: "Origin kh\xF4ng h\u1EE3p l\u1EC7." } };
  }
  await revokeAdminSessionFromHeaders(req.headers, env);
  return {
    statusCode: 200,
    headers: {
      "Set-Cookie": buildClearSessionCookieHeader(req.headers, env),
      "Cache-Control": "no-store"
    },
    body: { ok: true }
  };
}

// src/server/vercel/adminAuth.ts
function getQueryParam(req, key) {
  const val = req.query?.[key];
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return void 0;
}
function parseJsonBodyIfString(body) {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}
async function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const action = getQueryParam(req, "action");
  const headers = req.headers || {};
  const remoteIp = req.socket?.remoteAddress;
  try {
    let result;
    if (method === "GET") {
      result = await handleAdminAuthStatus({ method, headers, remoteIp });
    } else if (method === "DELETE" || method === "POST" && action === "logout") {
      result = await handleAdminLogout({ method, headers, remoteIp });
    } else if (method === "POST") {
      result = await handleAdminLogin({
        method,
        headers,
        body: parseJsonBodyIfString(req.body),
        remoteIp
      });
    } else {
      res.status(405).json({ error: "Ph\u01B0\u01A1ng th\u1EE9c HTTP kh\xF4ng \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3." });
      return;
    }
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    console.error("[/api/admin/auth] Unhandled error:", err);
    res.status(500).json({
      error: "L\u1ED7i m\xE1y ch\u1EE7 khi x\u1EED l\xFD x\xE1c th\u1EF1c Admin."
    });
  }
}
export {
  handler as default
};

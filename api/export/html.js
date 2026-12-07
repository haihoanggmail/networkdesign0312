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

// src/config/appInfo.ts
var APP_PRODUCT_NAME, APP_VERSION, APP_BUILD_HASH, APP_BUILD_DATE, TEMPLATE_CATALOG_STAMP, BRAND_INFO, viteEnv, DEFAULT_FEEDBACK_FORM_URL, FEEDBACK_FORM_URL, FEEDBACK_PREFILL_ENTRIES;
var init_appInfo = __esm({
  "src/config/appInfo.ts"() {
    APP_PRODUCT_NAME = "HACHIHI Network & Electrical Designer";
    APP_VERSION = typeof __APP_VERSION__ !== "undefined" && __APP_VERSION__ ? __APP_VERSION__ : "3.1.1";
    APP_BUILD_HASH = typeof __BUILD_HASH__ !== "undefined" && __BUILD_HASH__ ? __BUILD_HASH__ : "local";
    APP_BUILD_DATE = typeof __BUILD_DATE__ !== "undefined" && __BUILD_DATE__ ? __BUILD_DATE__ : "2026-11-16";
    TEMPLATE_CATALOG_STAMP = typeof __TEMPLATE_CATALOG_HASH__ !== "undefined" && __TEMPLATE_CATALOG_HASH__ ? __TEMPLATE_CATALOG_HASH__ : "local";
    BRAND_INFO = {
      websiteUrl: "https://hachihi.vn",
      websiteLabel: "hachihi.vn",
      hotlineDisplay: "093 384 2126",
      hotlineHref: "tel:0933842126",
      supportDisplay: "09-1800-1944",
      supportHref: "tel:0918001944",
      copyright: "\xA9 2026 HACHIHI",
      localStorageNotice: "D\u1EEF li\u1EC7u thi\u1EBFt k\u1EBF \u0111\u01B0\u1EE3c l\u01B0u c\u1EE5c b\u1ED9 trong tr\xECnh duy\u1EC7t c\u1EE7a b\u1EA1n (IndexedDB)."
    };
    viteEnv = import.meta.env || {};
    DEFAULT_FEEDBACK_FORM_URL = "https://forms.gle/qEkFLC1sCtZmRRcU8";
    FEEDBACK_FORM_URL = (viteEnv.VITE_FEEDBACK_FORM_URL || DEFAULT_FEEDBACK_FORM_URL).trim();
    FEEDBACK_PREFILL_ENTRIES = {
      version: (viteEnv.VITE_FEEDBACK_ENTRY_VERSION || "").trim(),
      build: (viteEnv.VITE_FEEDBACK_ENTRY_BUILD || "").trim(),
      mode: (viteEnv.VITE_FEEDBACK_ENTRY_MODE || "").trim(),
      device: (viteEnv.VITE_FEEDBACK_ENTRY_DEVICE || "").trim()
    };
  }
});

// src/services/export/exportTypes.ts
function triggerBlobDownload(blob, filename) {
  const urlApi = window.URL || window.webkitURL;
  const url = urlApi.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => urlApi.revokeObjectURL(url), 1500);
}
function sanitizeExportBaseName(name) {
  const cleaned = (name || "HACHIHI_Project").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "");
  return cleaned || "HACHIHI_Project";
}
var CAMERA_PRESET_LABELS;
var init_exportTypes = __esm({
  "src/services/export/exportTypes.ts"() {
    CAMERA_PRESET_LABELS = {
      iso: "G\xF3c nh\xECn Isometric 3D",
      top: "M\u1EB7t b\u1EB1ng tr\xEAn xu\u1ED1ng (Top 3D)",
      front: "M\u1EB7t \u0111\u1EE9ng tr\u1EF1c di\u1EC7n (Front 3D)",
      side: "M\u1EB7t c\u1EAFt b\xEAn h\xF4ng (Side 3D)"
    };
  }
});

// src/utils/scaleUtils.ts
function normalizeScalePxPerMeter(rawScale, fallback = DEFAULT_SCALE_PX_PER_METER) {
  const safeFallback = typeof fallback === "number" && Number.isFinite(fallback) && fallback > 0 ? Math.max(MIN_SCALE_PX_PER_METER, Math.min(MAX_SCALE_PX_PER_METER, fallback)) : DEFAULT_SCALE_PX_PER_METER;
  if (typeof rawScale !== "number" || !Number.isFinite(rawScale) || rawScale <= 0) {
    return safeFallback;
  }
  return Math.max(MIN_SCALE_PX_PER_METER, Math.min(MAX_SCALE_PX_PER_METER, rawScale));
}
var MIN_SCALE_PX_PER_METER, MAX_SCALE_PX_PER_METER, DEFAULT_SCALE_PX_PER_METER;
var init_scaleUtils = __esm({
  "src/utils/scaleUtils.ts"() {
    MIN_SCALE_PX_PER_METER = 0.05;
    MAX_SCALE_PX_PER_METER = 500;
    DEFAULT_SCALE_PX_PER_METER = 30;
  }
});

// src/utils/cableRouting.ts
function normalizeReadableAngleDeg(dx, dy) {
  if (Math.hypot(dx, dy) < 1e-3) return 0;
  let deg = Math.atan2(dy, dx) * 180 / Math.PI;
  if (deg > 90) deg -= 180;
  else if (deg <= -90) deg += 180;
  if (Math.abs(deg - 90) < 0.05) deg = -90;
  return Math.round(deg * 10) / 10;
}
function samplePolylineMidpointAndAngle(polyPts) {
  if (polyPts.length === 0) {
    return { midPoint: { x: 0, y: 0 }, midAngleDeg: 0, lengthPx: 0 };
  }
  if (polyPts.length === 1) {
    return { midPoint: polyPts[0], midAngleDeg: 0, lengthPx: 0 };
  }
  let totalLen = 0;
  const segLens = [];
  for (let i = 0; i < polyPts.length - 1; i++) {
    const l = Math.hypot(polyPts[i + 1].x - polyPts[i].x, polyPts[i + 1].y - polyPts[i].y);
    segLens.push(l);
    totalLen += l;
  }
  if (totalLen < 1e-3) {
    return { midPoint: polyPts[0], midAngleDeg: 0, lengthPx: 0 };
  }
  const halfLen = totalLen / 2;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i];
    if (acc + segLen >= halfLen || i === segLens.length - 1) {
      const a = polyPts[i];
      const b = polyPts[i + 1];
      const ratio = segLen > 1e-3 ? Math.max(0, Math.min(1, (halfLen - acc) / segLen)) : 0;
      const midPoint = {
        x: a.x + (b.x - a.x) * ratio,
        y: a.y + (b.y - a.y) * ratio
      };
      let angleDx = b.x - a.x;
      let angleDy = b.y - a.y;
      if (segLen < 28) {
        let bestIdx = i;
        let bestLen = segLen;
        for (let j = 0; j < segLens.length; j++) {
          if (segLens[j] > bestLen) {
            bestLen = segLens[j];
            bestIdx = j;
          }
        }
        angleDx = polyPts[bestIdx + 1].x - polyPts[bestIdx].x;
        angleDy = polyPts[bestIdx + 1].y - polyPts[bestIdx].y;
      }
      return {
        midPoint,
        midAngleDeg: normalizeReadableAngleDeg(angleDx, angleDy),
        lengthPx: totalLen
      };
    }
    acc += segLen;
  }
  return {
    midPoint: polyPts[Math.floor(polyPts.length / 2)],
    midAngleDeg: normalizeReadableAngleDeg(
      polyPts[polyPts.length - 1].x - polyPts[0].x,
      polyPts[polyPts.length - 1].y - polyPts[0].y
    ),
    lengthPx: totalLen
  };
}
function sampleCubicBezierLength(p0, c1, c2, p3, steps = 16) {
  let len = 0;
  let prevX = p0.x;
  let prevY = p0.y;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const mt = 1 - t;
    const x = mt * mt * mt * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p3.x;
    const y = mt * mt * mt * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p3.y;
    len += Math.hypot(x - prevX, y - prevY);
    prevX = x;
    prevY = y;
  }
  return len;
}
function sampleQuadraticBezierLength(p0, c, p2, steps = 16) {
  let len = 0;
  let prevX = p0.x;
  let prevY = p0.y;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const mt = 1 - t;
    const x = mt * mt * p0.x + 2 * mt * t * c.x + t * t * p2.x;
    const y = mt * mt * p0.y + 2 * mt * t * c.y + t * t * p2.y;
    len += Math.hypot(x - prevX, y - prevY);
    prevX = x;
    prevY = y;
  }
  return len;
}
function computeCablePath(cable, r1, r2) {
  const x1 = r1.x + r1.width / 2;
  const y1 = r1.y + r1.height / 2;
  const x2 = r2.x + r2.width / 2;
  const y2 = r2.y + r2.height / 2;
  const cps = cable.controlPoints && cable.controlPoints.length > 0 ? cable.controlPoints : null;
  let d = "";
  let pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  let midPoint = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  let midAngleDeg = normalizeReadableAngleDeg(x2 - x1, y2 - y1);
  let lengthPx = 0;
  if (cps) {
    pts = [{ x: x1, y: y1 }, ...cps, { x: x2, y: y2 }];
    if (cable.routingType === "curved") {
      if (cps.length === 1) {
        const cx = 2 * cps[0].x - 0.5 * (x1 + x2);
        const cy = 2 * cps[0].y - 0.5 * (y1 + y2);
        d = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
        midPoint = cps[0];
        midAngleDeg = normalizeReadableAngleDeg(x2 - x1, y2 - y1);
        lengthPx = sampleQuadraticBezierLength({ x: x1, y: y1 }, { x: cx, y: cy }, { x: x2, y: y2 });
      } else {
        d = `M ${pts[0].x} ${pts[0].y}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[Math.max(0, i - 1)];
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const p3 = pts[Math.min(pts.length - 1, i + 2)];
          const c1x = p1.x + (p2.x - p0.x) / 6;
          const c1y = p1.y + (p2.y - p0.y) / 6;
          const c2x = p2.x - (p3.x - p1.x) / 6;
          const c2y = p2.y - (p3.y - p1.y) / 6;
          d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
          lengthPx += sampleCubicBezierLength(p1, { x: c1x, y: c1y }, { x: c2x, y: c2y }, p2, 12);
        }
        const midIdx = Math.floor(pts.length / 2);
        midPoint = pts[midIdx];
        const prevPt = pts[Math.max(0, midIdx - 1)];
        const nextPt = pts[Math.min(pts.length - 1, midIdx + 1)];
        midAngleDeg = normalizeReadableAngleDeg(nextPt.x - prevPt.x, nextPt.y - prevPt.y);
      }
    } else if (cable.routingType === "orthogonal") {
      const polyPts = [{ x: x1, y: y1 }];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (Math.abs(a.x - b.x) > 1 && Math.abs(a.y - b.y) > 1) {
          polyPts.push({ x: b.x, y: a.y });
        }
        polyPts.push(b);
      }
      d = `M ${polyPts.map((p) => `${p.x} ${p.y}`).join(" L ")}`;
      const sampled = samplePolylineMidpointAndAngle(polyPts);
      midPoint = sampled.midPoint;
      midAngleDeg = sampled.midAngleDeg;
      lengthPx = sampled.lengthPx;
    } else {
      d = `M ${pts.map((p) => `${p.x} ${p.y}`).join(" L ")}`;
      const sampled = samplePolylineMidpointAndAngle(pts);
      midPoint = sampled.midPoint;
      midAngleDeg = sampled.midAngleDeg;
      lengthPx = sampled.lengthPx;
    }
  } else if (cable.routingType === "straight") {
    d = `M ${x1} ${y1} L ${x2} ${y2}`;
    lengthPx = Math.hypot(x2 - x1, y2 - y1);
    midAngleDeg = normalizeReadableAngleDeg(x2 - x1, y2 - y1);
  } else if (cable.routingType === "curved") {
    const dx = Math.abs(x2 - x1) * 0.5;
    d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    lengthPx = sampleCubicBezierLength(
      { x: x1, y: y1 },
      { x: x1 + dx, y: y1 },
      { x: x2 - dx, y: y2 },
      { x: x2, y: y2 },
      16
    );
    const tdx = 0.75 * (2 * (x2 - x1) - 2 * dx);
    const tdy = 1.5 * (y2 - y1);
    midAngleDeg = normalizeReadableAngleDeg(tdx, tdy);
  } else {
    const midX = (x1 + x2) / 2;
    d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    lengthPx = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    midAngleDeg = Math.abs(y2 - y1) >= 32 ? -90 : 0;
  }
  return { x1, y1, x2, y2, d, pts, midPoint, midAngleDeg, lengthPx };
}
function resolveCableLabelTransform(cable, pathResult) {
  const autoAngleDeg = pathResult.midAngleDeg;
  const isAutoOriented = cable.labelAutoOrient !== false && cable.labelRotation === void 0;
  const rawAngle = isAutoOriented ? autoAngleDeg : Number.isFinite(cable.labelRotation) ? Number(cable.labelRotation) : autoAngleDeg;
  const angleDeg = Math.round(Math.max(-180, Math.min(180, rawAngle)) * 10) / 10;
  const fontSize = Math.round(Math.max(7, Math.min(24, Number(cable.labelFontSize) || 9.5)) * 10) / 10;
  const text = (cable.label && cable.label.trim().length > 0 ? cable.label.trim() : cable.cableCode) || "";
  const badgeHeight = Math.max(16, Math.round(fontSize * 1.95));
  const badgeWidth = Math.max(
    54,
    Math.min(360, Math.round(text.length * fontSize * 0.64 + fontSize * 2.2 + 8))
  );
  return {
    x: pathResult.midPoint.x,
    y: pathResult.midPoint.y,
    angleDeg,
    autoAngleDeg,
    isAutoOriented,
    fontSize,
    text,
    badgeWidth,
    badgeHeight
  };
}
function estimateCableLengthMeters(cable, r1, r2, pxPerMeter = 30, slackFactor = 1.15) {
  const { lengthPx } = computeCablePath(cable, r1, r2);
  const effectiveScale = normalizeScalePxPerMeter(pxPerMeter);
  const meters = lengthPx / effectiveScale * slackFactor;
  return Math.max(1, Math.round(meters));
}
function getDefaultCableColorForType(cableType) {
  switch (cableType) {
    case "CAT6_UTP":
      return "#0284c7";
    case "CAT6A_STP":
      return "#2563eb";
    case "FIBER_SM_OS2":
      return "#f59e0b";
    case "FIBER_MM_OM4":
      return "#06b6d4";
    case "DAC_10G":
      return "#6366f1";
    case "POWER_AC":
      return "#dc2626";
    default:
      return "#0284c7";
  }
}
function normalizeCableColor(color, fallback = "#0284c7") {
  const trimmed = String(color || "").trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^(rgb|hsl)a?\([^)]+\)$/i.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}
function computeBundledCablePath(cable, r1, r2, offsetPx, canonicalNormal) {
  if (!offsetPx || cable.controlPoints && cable.controlPoints.length > 0) {
    return computeCablePath(cable, r1, r2);
  }
  const x1Center = r1.x + r1.width / 2;
  const y1Center = r1.y + r1.height / 2;
  const x2Center = r2.x + r2.width / 2;
  const y2Center = r2.y + r2.height / 2;
  if (cable.routingType === "orthogonal") {
    const dxAbs = Math.abs(x2Center - x1Center);
    const dyAbs = Math.abs(y2Center - y1Center);
    if (dxAbs >= dyAbs * 0.45) {
      const x1 = x1Center;
      const y1 = y1Center + offsetPx * 0.65;
      const x2 = x2Center;
      const y2 = y2Center + offsetPx * 0.65;
      const dirSign = x2 >= x1 ? 1 : -1;
      const midX = (x1 + x2) / 2 + offsetPx * 0.7 * dirSign;
      const d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
      const pts = [
        { x: x1, y: y1 },
        { x: midX, y: y1 },
        { x: midX, y: y2 },
        { x: x2, y: y2 }
      ];
      const midPoint = { x: midX, y: (y1 + y2) / 2 };
      const lengthPx = Math.abs(midX - x1) + Math.abs(y2 - y1) + Math.abs(x2 - midX);
      const midAngleDeg = Math.abs(y2 - y1) >= 32 ? -90 : 0;
      return { x1, y1, x2, y2, d, pts, midPoint, midAngleDeg, lengthPx };
    } else {
      const x1 = x1Center + offsetPx;
      const y1 = y1Center;
      const x2 = x2Center + offsetPx;
      const y2 = y2Center;
      const midY = (y1 + y2) / 2;
      const d = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
      const pts = [
        { x: x1, y: y1 },
        { x: x1, y: midY },
        { x: x2, y: midY },
        { x: x2, y: y2 }
      ];
      const midPoint = { x: (x1 + x2) / 2, y: midY };
      const lengthPx = Math.abs(midY - y1) + Math.abs(x2 - x1) + Math.abs(y2 - midY);
      const midAngleDeg = Math.abs(x2 - x1) >= 32 ? 0 : -90;
      return { x1, y1, x2, y2, d, pts, midPoint, midAngleDeg, lengthPx };
    }
  }
  if (cable.routingType === "curved") {
    const x1 = x1Center + canonicalNormal.x * offsetPx * 0.45;
    const y1 = y1Center + canonicalNormal.y * offsetPx * 0.45;
    const x2 = x2Center + canonicalNormal.x * offsetPx * 0.45;
    const y2 = y2Center + canonicalNormal.y * offsetPx * 0.45;
    const midBaseX = (x1 + x2) / 2;
    const midBaseY = (y1 + y2) / 2;
    const ctrlX = midBaseX + canonicalNormal.x * offsetPx * 2.1;
    const ctrlY = midBaseY + canonicalNormal.y * offsetPx * 2.1;
    const d = `M ${x1} ${y1} Q ${ctrlX} ${ctrlY} ${x2} ${y2}`;
    const midPoint = {
      x: 0.25 * x1 + 0.5 * ctrlX + 0.25 * x2,
      y: 0.25 * y1 + 0.5 * ctrlY + 0.25 * y2
    };
    const lengthPx = Math.hypot(x2 - x1, y2 - y1) * 1.05;
    const midAngleDeg = normalizeReadableAngleDeg(x2 - x1, y2 - y1);
    return {
      x1,
      y1,
      x2,
      y2,
      d,
      pts: [{ x: x1, y: y1 }, { x: x2, y: y2 }],
      midPoint,
      midAngleDeg,
      lengthPx
    };
  }
  const nx = canonicalNormal.x * offsetPx;
  const ny = canonicalNormal.y * offsetPx;
  return computeCablePath(
    cable,
    { ...r1, x: r1.x + nx, y: r1.y + ny },
    { ...r2, x: r2.x + nx, y: r2.y + ny }
  );
}
function computeCableBundleLayout(cables, getRect, options) {
  const baseSpacing = options?.spacingPx ?? 6.5;
  const gridPx = options?.corridorGridPx ?? 48;
  const cableToBundleId = /* @__PURE__ */ new Map();
  const cableOffsets = /* @__PURE__ */ new Map();
  const cablePaths = /* @__PURE__ */ new Map();
  const bundles = [];
  const corridorGroups = /* @__PURE__ */ new Map();
  for (const cable of cables) {
    const r1 = getRect(cable.sourceNodeId);
    const r2 = getRect(cable.targetNodeId);
    if (!r1 || !r2) continue;
    if (cable.controlPoints && cable.controlPoints.length > 0) {
      cablePaths.set(cable.id, computeCablePath(cable, r1, r2));
      cableOffsets.set(cable.id, 0);
      continue;
    }
    const c1 = { x: r1.x + r1.width / 2, y: r1.y + r1.height / 2 };
    const c2 = { x: r2.x + r2.width / 2, y: r2.y + r2.height / 2 };
    const q1 = `${Math.round(c1.x / gridPx)},${Math.round(c1.y / gridPx)}`;
    const q2 = `${Math.round(c2.x / gridPx)},${Math.round(c2.y / gridPx)}`;
    const isForward = q1 <= q2;
    const keyA = isForward ? q1 : q2;
    const keyB = isForward ? q2 : q1;
    const corridorKey = `${keyA}|${keyB}`;
    const existing = corridorGroups.get(corridorKey);
    if (existing) {
      existing.items.push({ cable, r1, r2 });
    } else {
      corridorGroups.set(corridorKey, {
        corridorKey,
        canonicalA: isForward ? c1 : c2,
        canonicalB: isForward ? c2 : c1,
        items: [{ cable, r1, r2 }]
      });
    }
  }
  corridorGroups.forEach((group) => {
    const { corridorKey, canonicalA, canonicalB, items } = group;
    if (items.length === 1) {
      const { cable, r1, r2 } = items[0];
      cableOffsets.set(cable.id, 0);
      cablePaths.set(cable.id, computeCablePath(cable, r1, r2));
      return;
    }
    const sorted = [...items].sort((a, b) => a.cable.id.localeCompare(b.cable.id));
    const count = sorted.length;
    const effectiveSpacing = count > 6 ? Math.max(4, 38 / count) : baseSpacing;
    const dx = canonicalB.x - canonicalA.x;
    const dy = canonicalB.y - canonicalA.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const tangent = { x: dx / len, y: dy / len };
    const normal = { x: -dy / len, y: dx / len };
    const bundleId = `bundle_${corridorKey}`;
    const midIndex = (count - 1) / 2;
    const midPoints = [];
    let totalMeters = 0;
    sorted.forEach(({ cable, r1, r2 }, idx) => {
      const offsetPx = Number(((idx - midIndex) * effectiveSpacing).toFixed(1));
      const pathRes = computeBundledCablePath(cable, r1, r2, offsetPx, normal);
      cableToBundleId.set(cable.id, bundleId);
      cableOffsets.set(cable.id, offsetPx);
      cablePaths.set(cable.id, pathRes);
      midPoints.push(pathRes.midPoint);
      totalMeters += cable.lengthMeters || 0;
    });
    const avgMidX = midPoints.reduce((s, p) => s + p.x, 0) / midPoints.length;
    const avgMidY = midPoints.reduce((s, p) => s + p.y, 0) / midPoints.length;
    const bandwidths = Array.from(new Set(sorted.map((s) => s.cable.bandwidth).filter(Boolean)));
    const bwText = bandwidths.slice(0, 2).join("/");
    const spanWidthPx = Math.max(10, (count - 1) * effectiveSpacing + 6);
    const distinctColors = Array.from(
      new Set(sorted.map((s) => normalizeCableColor(s.cable.color || "#0284c7")))
    );
    bundles.push({
      bundleId,
      cables: sorted.map((s) => s.cable),
      midPoint: { x: avgMidX, y: avgMidY },
      tangent,
      normal,
      spanWidthPx,
      primaryColor: distinctColors[0] || "#0284c7",
      distinctColors,
      summaryLabel: bwText ? `\xD7${count} C\xE1p \xB7 ${bwText}` : `\xD7${count} C\xE1p`,
      totalMeters
    });
  });
  return {
    bundles,
    cableToBundleId,
    cableOffsets,
    cablePaths
  };
}
function computeProjectCableSummary(cables) {
  const groups = /* @__PURE__ */ new Map();
  let totalMeters = 0;
  for (const cable of cables) {
    const len = Number.isFinite(Number(cable.lengthMeters)) ? Math.max(0, Number(cable.lengthMeters)) : 0;
    totalMeters += len;
    const existing = groups.get(cable.cableType);
    if (existing) {
      existing.count += 1;
      existing.totalMeters += len;
    } else {
      groups.set(cable.cableType, {
        count: 1,
        totalMeters: len,
        color: cable.color
      });
    }
  }
  const roundedTotal = Math.round(totalMeters * 10) / 10;
  const totalWithReserveMeters = Math.round(roundedTotal * 1.1 * 10) / 10;
  const byType = Array.from(groups.entries()).map(([cableType, stats]) => {
    const meta = CABLE_TYPE_META[cableType] || { label: cableType, shortLabel: cableType };
    const meters = Math.round(stats.totalMeters * 10) / 10;
    const percentage = roundedTotal > 0 ? Math.round(meters / roundedTotal * 100) : 0;
    return {
      cableType,
      label: meta.label,
      shortLabel: meta.shortLabel,
      color: getDefaultCableColorForType(cableType),
      count: stats.count,
      totalMeters: meters,
      percentage,
      estimatedRolls305m: meta.supports305mBox && meters > 0 ? Math.ceil(meters / 305) : void 0
    };
  }).sort((a, b) => b.totalMeters - a.totalMeters || b.count - a.count);
  return {
    totalCount: cables.length,
    totalMeters: roundedTotal,
    totalWithReserveMeters,
    byType
  };
}
function computeOpticalLinkBudget(input) {
  const isSm = input.cableType === "FIBER_SM_OS2";
  const dbPerKm = isSm ? 0.35 : 3;
  const km = Math.max(0, input.lengthMeters || 0) / 1e3;
  const connectors = Math.max(0, Math.round(input.connectorCount ?? 2));
  const splices = Math.max(0, Math.round(input.spliceCount ?? 2));
  const budgetDb = input.transceiverBudgetDb ?? (isSm ? 9.4 : 4.5);
  const fiberLossDb = Math.round(km * dbPerKm * 100) / 100;
  const connectorLossDb = Math.round(connectors * 0.5 * 100) / 100;
  const spliceLossDb = Math.round(splices * 0.1 * 100) / 100;
  const totalLossDb = Math.round((fiberLossDb + connectorLossDb + spliceLossDb) * 100) / 100;
  const marginDb = Math.round((budgetDb - totalLossDb) * 100) / 100;
  const status = marginDb < 0 ? "exceeded" : marginDb < 1.5 ? "marginal" : "nominal";
  return {
    fiberAttenuationDbPerKm: dbPerKm,
    fiberLossDb,
    connectorLossDb,
    spliceLossDb,
    totalLossDb,
    transceiverBudgetDb: budgetDb,
    marginDb,
    status
  };
}
function projectPointOnSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) {
    return { point: a, dist: Math.hypot(p.x - a.x, p.y - a.y) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  const proj = { x: a.x + t * abx, y: a.y + t * aby };
  return { point: proj, dist: Math.hypot(p.x - proj.x, p.y - proj.y) };
}
function nearestPointOnTray(p, tray) {
  if (tray.points.length < 2) return null;
  let bestDist = Infinity;
  let bestPoint = tray.points[0];
  let bestAlong = 0;
  let accumulated = 0;
  for (let i = 0; i < tray.points.length - 1; i++) {
    const a = tray.points[i];
    const b = tray.points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const { point, dist } = projectPointOnSegment(p, a, b);
    if (dist < bestDist) {
      bestDist = dist;
      bestPoint = point;
      bestAlong = accumulated + Math.hypot(point.x - a.x, point.y - a.y);
    }
    accumulated += segLen;
  }
  return { point: bestPoint, dist: bestDist, segDistAlongTray: bestAlong };
}
function calculateTrayAwareCableLengthMeters(cable, r1, r2, trays, pxPerMeter = 30) {
  const scale = normalizeScalePxPerMeter(pxPerMeter);
  const p1 = { x: r1.x + r1.width / 2, y: r1.y + r1.height / 2 };
  const p2 = { x: r2.x + r2.width / 2, y: r2.y + r2.height / 2 };
  const compatibleTrays = trays.filter((t) => {
    if (t.points.length < 2) return false;
    if (cable.cableType === "POWER_AC") return t.kind === "power_tray" || t.kind === "conduit";
    return t.kind === "network_tray" || t.kind === "conduit";
  });
  let bestMeters = Infinity;
  let bestTrayName;
  for (const tray of compatibleTrays) {
    const hit1 = nearestPointOnTray(p1, tray);
    const hit2 = nearestPointOnTray(p2, tray);
    if (!hit1 || !hit2) continue;
    const maxDropPx = 14 * scale;
    if (hit1.dist <= maxDropPx && hit2.dist <= maxDropPx) {
      const trayRunPx = Math.abs(hit2.segDistAlongTray - hit1.segDistAlongTray);
      const totalPx = hit1.dist + trayRunPx + hit2.dist;
      const meters = Math.max(2, Math.round(totalPx / scale * 1.12 + 3));
      if (meters < bestMeters) {
        bestMeters = meters;
        bestTrayName = tray.name;
      }
    }
  }
  if (Number.isFinite(bestMeters) && bestTrayName) {
    return { meters: bestMeters, routedViaTrayName: bestTrayName };
  }
  return {
    meters: estimateCableLengthMeters(cable, r1, r2, scale, 1.15)
  };
}
var CABLE_TYPE_META;
var init_cableRouting = __esm({
  "src/utils/cableRouting.ts"() {
    init_scaleUtils();
    CABLE_TYPE_META = {
      CAT6_UTP: { label: "C\xE1p m\u1EA1ng Cat6 UTP", shortLabel: "Cat6 UTP", supports305mBox: true },
      CAT6A_STP: { label: "C\xE1p m\u1EA1ng Cat6A STP", shortLabel: "Cat6A STP", supports305mBox: true },
      FIBER_SM_OS2: { label: "C\xE1p quang Single-mode OS2", shortLabel: "Quang OS2" },
      FIBER_MM_OM4: { label: "C\xE1p quang Multi-mode OM4", shortLabel: "Quang OM4" },
      DAC_10G: { label: "C\xE1p \u0111\u1ED3ng DAC 10G/40G", shortLabel: "DAC 10G/40G" },
      POWER_AC: { label: "D\xE2y ngu\u1ED3n AC 220V", shortLabel: "Ngu\u1ED3n AC" }
    };
  }
});

// src/data/deviceCatalog.ts
function getCategoryAccentColor(category) {
  if (!category) return "#155EEF";
  return CATEGORY_ACCENT_COLORS[category] || "#155EEF";
}
function isStandardCatalogNodeColor(color) {
  if (!color) return true;
  return LEGACY_AND_DEFAULT_CATALOG_COLORS.has(color.trim().toLowerCase());
}
var DEVICE_CATALOG, CATEGORY_ACCENT_COLORS, LEGACY_AND_DEFAULT_CATALOG_COLORS;
var init_deviceCatalog = __esm({
  "src/data/deviceCatalog.ts"() {
    DEVICE_CATALOG = [
      // 1. Core & Access Switches
      {
        category: "core_switch",
        name: "Core Switch 32x 100G",
        vendor: "Cisco",
        model: "Nexus 9336C-FX2",
        defaultUHeight: 1,
        powerWatts: 450,
        weightKg: 10.2,
        defaultWidth: 160,
        defaultHeight: 64,
        color: "#0284c7",
        // sky-600
        iconName: "Layers",
        description: "36-port 40/100G QSFP28 Spine/Core Switch",
        defaultPorts: [
          ...Array.from({ length: 4 }, (_, i) => ({ name: `QSFP_${i + 1}`, type: "QSFP28_100G", speed: "100 Gbps" })),
          ...Array.from({ length: 4 }, (_, i) => ({ name: `SFP+_${i + 1}`, type: "SFP_PLUS_10G", speed: "10 Gbps" }))
        ]
      },
      {
        category: "switch",
        name: "Access Switch 24-PoE+",
        vendor: "Cisco / Aruba",
        model: "Catalyst C9300-24P",
        defaultUHeight: 1,
        powerWatts: 380,
        weightKg: 7.4,
        defaultWidth: 150,
        defaultHeight: 56,
        color: "#0ea5e9",
        // sky-500
        iconName: "Server",
        description: "24-port 1GbE PoE+ (370W) with 4x 10G SFP+ uplinks",
        defaultPorts: [
          ...Array.from({ length: 24 }, (_, i) => ({ name: `Gi1/0/${i + 1}`, type: "RJ45_1G", speed: "1 Gbps", poe: true })),
          { name: "Te1/1/1", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "Te1/1/2", type: "SFP_PLUS_10G", speed: "10 Gbps" }
        ]
      },
      {
        category: "switch",
        name: "Distribution Switch 48-Port",
        vendor: "Aruba / HPE",
        model: "CX 6300M 48G",
        defaultUHeight: 1,
        powerWatts: 490,
        weightKg: 8.1,
        defaultWidth: 160,
        defaultHeight: 56,
        color: "#38bdf8",
        // sky-400
        iconName: "Server",
        description: "48x 1G RJ45 + 4x 25G SFP28 aggregation switch",
        defaultPorts: [
          ...Array.from({ length: 48 }, (_, i) => ({ name: `Port_${i + 1}`, type: "RJ45_1G", speed: "1 Gbps" })),
          { name: "Uplink_1", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "Uplink_2", type: "SFP_PLUS_10G", speed: "10 Gbps" }
        ]
      },
      // 2. Routers & Firewalls
      {
        category: "router",
        name: "WAN Edge Router",
        vendor: "Cisco / MikroTik",
        model: "ASR 1001-X",
        defaultUHeight: 1,
        powerWatts: 250,
        weightKg: 8.5,
        defaultWidth: 150,
        defaultHeight: 56,
        color: "#2563eb",
        // blue-600
        iconName: "Router",
        description: "Carrier-grade WAN aggregation router, 20Gbps throughput",
        defaultPorts: [
          { name: "WAN1_ISP1", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "WAN2_ISP2", type: "RJ45_1G", speed: "1 Gbps" },
          { name: "LAN1_Core", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "LAN2_DMZ", type: "RJ45_1G", speed: "1 Gbps" }
        ]
      },
      {
        category: "firewall",
        name: "Next-Gen Firewall HA",
        vendor: "Fortinet",
        model: "FortiGate 200F",
        defaultUHeight: 1,
        powerWatts: 180,
        weightKg: 5.8,
        defaultWidth: 150,
        defaultHeight: 56,
        color: "#dc2626",
        // red-600
        iconName: "Shield",
        description: "Enterprise NGFW with 27Gbps Firewall throughput & SSL inspection",
        defaultPorts: [
          { name: "WAN1", type: "RJ45_1G", speed: "1 Gbps" },
          { name: "WAN2", type: "RJ45_1G", speed: "1 Gbps" },
          { name: "DMZ", type: "RJ45_1G", speed: "1 Gbps" },
          { name: "Internal", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "HA1", type: "RJ45_1G", speed: "1 Gbps" },
          { name: "HA2", type: "RJ45_1G", speed: "1 Gbps" }
        ]
      },
      // 3. Servers & Storage
      {
        category: "server",
        name: "Enterprise Rack Server 2U",
        vendor: "Dell",
        model: "PowerEdge R760",
        defaultUHeight: 2,
        powerWatts: 750,
        weightKg: 28.5,
        defaultWidth: 150,
        defaultHeight: 64,
        color: "#475569",
        // slate-600
        iconName: "Cpu",
        description: "Dual Intel Xeon Scalable, 512GB RAM, 8x NVMe, Dual 10GbE",
        defaultPorts: [
          { name: "NIC1_LAN", type: "RJ45_10G", speed: "10 Gbps" },
          { name: "NIC2_SAN", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "iDRAC_Mgmt", type: "RJ45_1G", speed: "1 Gbps" },
          { name: "PSU1", type: "POWER_C13", speed: "Power" },
          { name: "PSU2", type: "POWER_C13", speed: "Power" }
        ]
      },
      {
        category: "storage",
        name: "SAN Storage Array 2U",
        vendor: "NetApp / Synology",
        model: "AFF A250",
        defaultUHeight: 2,
        powerWatts: 620,
        weightKg: 26,
        defaultWidth: 150,
        defaultHeight: 64,
        color: "#0f766e",
        // teal-700
        iconName: "HardDrive",
        description: "All-flash SAN/NAS Array with 24x SSD bays, 16G Fibre Channel & 10GbE",
        defaultPorts: [
          { name: "FC_PortA", type: "FIBER_LC", speed: "16 Gbps" },
          { name: "FC_PortB", type: "FIBER_LC", speed: "16 Gbps" },
          { name: "iSCSI_1", type: "SFP_PLUS_10G", speed: "10 Gbps" },
          { name: "Mgmt", type: "RJ45_1G", speed: "1 Gbps" }
        ]
      },
      // 4. Wireless & CCTV Security
      {
        category: "ap",
        name: "Access Point Wi-Fi 6",
        vendor: "Aruba / UniFi",
        model: "UniFi U6 Enterprise",
        defaultUHeight: 0,
        powerWatts: 22,
        weightKg: 0.9,
        defaultWidth: 100,
        defaultHeight: 100,
        color: "#10b981",
        // emerald-500
        iconName: "Wifi",
        description: "Tri-band Wi-Fi 6E AP, 10.2Gbps aggregate, 2.5GbE PoE+ uplink",
        defaultPorts: [
          { name: "Eth0_PoE", type: "RJ45_10G", speed: "2.5 Gbps", poe: true }
        ]
      },
      {
        category: "camera",
        name: "Camera Dome 4K AI",
        vendor: "Hikvision / Axis",
        model: "DS-2CD2186G2-ISU",
        defaultUHeight: 0,
        powerWatts: 12,
        weightKg: 0.6,
        defaultWidth: 90,
        defaultHeight: 90,
        color: "#f59e0b",
        // amber-500
        iconName: "Video",
        description: "8MP 4K UltraHD Dome Camera, AcuSense AI, 30m IR, 102\xB0 FOV",
        defaultPorts: [
          { name: "RJ45_PoE", type: "RJ45_1G", speed: "1 Gbps", poe: true }
        ]
      },
      {
        category: "nvr",
        name: "Network Video Recorder (NVR)",
        vendor: "Hikvision",
        model: "iDS-7732NXI-M4/16P",
        defaultUHeight: 1,
        powerWatts: 300,
        weightKg: 5,
        defaultWidth: 150,
        defaultHeight: 56,
        color: "#d97706",
        // amber-600
        iconName: "Film",
        description: "32-ch 4K NVR with 16-port PoE built-in, 4x SATA HDDs up to 40TB",
        defaultPorts: [
          { name: "LAN1", type: "RJ45_1G", speed: "1 Gbps" },
          ...Array.from({ length: 8 }, (_, i) => ({ name: `Cam_PoE_${i + 1}`, type: "RJ45_1G", speed: "100 Mbps", poe: true }))
        ]
      },
      {
        category: "sensor",
        name: "C\u1EA3m bi\u1EBFn Nhi\u1EC7t \u0111\u1ED9 & \u0110\u1ED9 \u1EA9m IoT",
        vendor: "Advantech / Schneider",
        model: "TH-IoT-PoE-S1",
        defaultUHeight: 0,
        powerWatts: 4,
        weightKg: 0.25,
        defaultWidth: 76,
        defaultHeight: 76,
        color: "#0d9488",
        // teal-600
        iconName: "Activity",
        description: "C\u1EA3m bi\u1EBFn nhi\u1EC7t \u0111\u1ED9, \u0111\u1ED9 \u1EA9m & m\xF4i tr\u01B0\u1EDDng ph\xF2ng Server / kho l\u1EA1nh k\u1EBFt n\u1ED1i PoE",
        defaultPorts: [
          { name: "IoT_PoE", type: "RJ45_1G", speed: "100 Mbps", poe: true }
        ]
      },
      {
        category: "iot",
        name: "IoT Gateway & \u0110i\u1EC1u khi\u1EC3n",
        vendor: "HACHIHI IoT / Advantech",
        model: "GW-IOT-4060",
        defaultUHeight: 0,
        powerWatts: 10,
        weightKg: 0.6,
        defaultWidth: 110,
        defaultHeight: 68,
        color: "#059669",
        // emerald-600
        iconName: "Smartphone",
        description: "B\u1ED9 thu th\u1EADp & \u0111i\u1EC1u khi\u1EC3n thi\u1EBFt b\u1ECB IoT (Modbus / MQTT / Zigbee / RJ45)",
        defaultPorts: [
          { name: "LAN_PoE", type: "RJ45_1G", speed: "1 Gbps", poe: true },
          { name: "IoT_Bus", type: "CONSOLE", speed: "RS485/MQTT" }
        ]
      },
      // 5. Cabling, ODF & Patch Panels
      {
        category: "odf",
        name: "ODF Quang 24 Core SC/LC",
        vendor: "HACHIHI Telecom",
        model: "ODF-24-LC-DUPLEX",
        defaultUHeight: 1,
        powerWatts: 0,
        weightKg: 2.8,
        defaultWidth: 150,
        defaultHeight: 48,
        color: "#06b6d4",
        // cyan-500
        iconName: "GitBranch",
        description: 'H\u1ED9p ph\u1ED1i quang ODF 19" 24 adapter Duplex LC/UPC (48 s\u1EE3i)',
        defaultPorts: Array.from({ length: 12 }, (_, i) => ({
          name: `LC_Port_${i + 1}`,
          type: "FIBER_LC",
          speed: "Fiber"
        }))
      },
      {
        category: "patch_panel",
        name: "Patch Panel Cat6 24-Port",
        vendor: "CommScope / AMP",
        model: "AMP Cat6 24P UTP",
        defaultUHeight: 1,
        powerWatts: 0,
        weightKg: 1.5,
        defaultWidth: 150,
        defaultHeight: 48,
        color: "#64748b",
        // slate-500
        iconName: "Sliders",
        description: "Thanh \u0111\u1EA5u n\u1ED1i c\xE1p m\u1EA1ng 24 c\u1ED5ng RJ45 chu\u1EA9n 19 inch 1U Cat6",
        defaultPorts: Array.from({ length: 24 }, (_, i) => ({
          name: `Port_${i + 1}`,
          type: "RJ45_1G",
          speed: "1 Gbps"
        }))
      },
      // 6. Power & UPS
      {
        category: "ups",
        name: "UPS Online 3kVA Rackmount",
        vendor: "APC by Schneider",
        model: "Smart-UPS RT 3000VA",
        defaultUHeight: 2,
        powerWatts: 2700,
        weightKg: 31,
        defaultWidth: 150,
        defaultHeight: 64,
        color: "#e11d48",
        // rose-600
        iconName: "Zap",
        description: "UPS Online chuy\u1EC3n \u0111\u1ED5i k\xE9p 3000VA / 2700W 230V 2U Rack/Tower",
        defaultPorts: [
          { name: "AC_Input", type: "POWER_C13", speed: "Input 230V" },
          { name: "Out_1", type: "POWER_C13", speed: "Output 230V" },
          { name: "Out_2", type: "POWER_C13", speed: "Output 230V" },
          { name: "NMC_Mgmt", type: "RJ45_1G", speed: "100 Mbps" }
        ]
      },
      {
        category: "pdu",
        name: "Managed PDU 16-Port",
        vendor: "APC / Vertiv",
        model: "AP8959EU3",
        defaultUHeight: 0,
        // 0U vertical or 1U horizontal
        powerWatts: 15,
        weightKg: 4.2,
        defaultWidth: 140,
        defaultHeight: 40,
        color: "#9333ea",
        // purple-600
        iconName: "Power",
        description: "Thanh ph\xE2n ph\u1ED1i ngu\u1ED3n PDU qu\u1EA3n l\xFD t\u1EEB xa qua m\u1EA1ng",
        defaultPorts: [
          { name: "Feed_In", type: "POWER_C13", speed: "Power" },
          { name: "Ethernet", type: "RJ45_1G", speed: "100 Mbps" }
        ]
      },
      {
        category: "ups",
        name: "UPS Vertiv Emerson GXT5 3kVA",
        vendor: "Vertiv / Emerson",
        model: "Liebert GXT5-3000IRT2UXL",
        defaultUHeight: 2,
        powerWatts: 3e3,
        weightKg: 28.5,
        defaultWidth: 150,
        defaultHeight: 64,
        color: "#be123c",
        // rose-700
        iconName: "Zap",
        description: "UPS Online Vertiv Emerson 3000VA/3000W h\u1EC7 s\u1ED1 c\xF4ng su\u1EA5t 1.0 cho ph\xF2ng Server",
        defaultPorts: [
          { name: "AC_In", type: "POWER_C13", speed: "Input 230V" },
          { name: "Out_Group_1", type: "POWER_C13", speed: "Output 230V" },
          { name: "RDU101_Mgmt", type: "RJ45_1G", speed: "1 Gbps" }
        ]
      },
      // 6b. Vietnam Market Standard Gear (MikroTik, Ruijie, H3C, TP-Link Omada, Dahua, Uniview)
      {
        category: "router",
        name: "Router MikroTik CCR2004",
        vendor: "MikroTik",
        model: "CCR2004-1G-12S+2XS",
        defaultUHeight: 1,
        powerWatts: 49,
        weightKg: 2.1,
        defaultWidth: 150,
        defaultHeight: 54,
        color: "#2563eb",
        // blue-600
        iconName: "Router",
        description: "Router Cloud Core MikroTik 12x 10G SFP+ & 2x 25G SFP28 ch\u1ECBu t\u1EA3i cao",
        defaultPorts: [
          { name: "ether1", type: "RJ45_1G", speed: "1 Gbps" },
          ...Array.from({ length: 4 }, (_, i) => ({ name: `sfp-sfpplus${i + 1}`, type: "SFP_PLUS_10G", speed: "10 Gbps" })),
          { name: "sfp28-1", type: "QSFP28_100G", speed: "25 Gbps" }
        ]
      },
      {
        category: "router",
        name: "Router MikroTik hEX RB750Gr3",
        vendor: "MikroTik",
        model: "hEX RB750Gr3",
        defaultUHeight: 1,
        powerWatts: 10,
        weightKg: 0.4,
        defaultWidth: 120,
        defaultHeight: 46,
        color: "#1d4ed8",
        // blue-700
        iconName: "Router",
        description: "Router VPN/PPPoE 5 c\u1ED5ng Gigabit nh\u1ECF g\u1ECDn ph\u1ED5 bi\u1EBFn cho v\u0103n ph\xF2ng & chi nh\xE1nh",
        defaultPorts: Array.from({ length: 5 }, (_, i) => ({
          name: `ether${i + 1}`,
          type: "RJ45_1G",
          speed: "1 Gbps"
        }))
      },
      {
        category: "switch",
        name: "Switch Ruijie 24P PoE+ 4x10G",
        vendor: "Ruijie",
        model: "RG-NBS3200-24GT4XS-P",
        defaultUHeight: 1,
        powerWatts: 370,
        weightKg: 4.5,
        defaultWidth: 150,
        defaultHeight: 54,
        color: "#0284c7",
        iconName: "Server",
        description: "Switch Ruijie Reyee Cloud L2+ 24x 1G PoE+ (370W) + 4x 10G SFP+ Uplink",
        defaultPorts: [
          ...Array.from({ length: 24 }, (_, i) => ({ name: `Gi0/${i + 1}`, type: "RJ45_1G", speed: "1 Gbps", poe: true })),
          ...Array.from({ length: 4 }, (_, i) => ({ name: `Te0/${25 + i}`, type: "SFP_PLUS_10G", speed: "10 Gbps" }))
        ]
      },
      {
        category: "switch",
        name: "Switch H3C S5130S 24P PoE+",
        vendor: "H3C",
        model: "S5130S-28P-PWR-EI",
        defaultUHeight: 1,
        powerWatts: 380,
        weightKg: 5.2,
        defaultWidth: 150,
        defaultHeight: 54,
        color: "#0369a1",
        iconName: "Server",
        description: "Switch doanh nghi\u1EC7p H3C 24x GE PoE+ + 4x SFP 1G/10G \u1ED5n \u0111\u1ECBnh chu\u1EA9n TCVN",
        defaultPorts: [
          ...Array.from({ length: 24 }, (_, i) => ({ name: `GE1/0/${i + 1}`, type: "RJ45_1G", speed: "1 Gbps", poe: true })),
          ...Array.from({ length: 4 }, (_, i) => ({ name: `XGE1/0/${25 + i}`, type: "SFP_PLUS_10G", speed: "10 Gbps" }))
        ]
      },
      {
        category: "switch",
        name: "Switch TP-Link Omada 24P PoE+",
        vendor: "TP-Link Omada",
        model: "TL-SG2428P",
        defaultUHeight: 1,
        powerWatts: 250,
        weightKg: 3.4,
        defaultWidth: 150,
        defaultHeight: 52,
        color: "#0ea5e9",
        iconName: "Server",
        description: "Switch JetStream Omada SDN 24x Gigabit PoE+ (250W) + 4x SFP",
        defaultPorts: [
          ...Array.from({ length: 24 }, (_, i) => ({ name: `Port_${i + 1}`, type: "RJ45_1G", speed: "1 Gbps", poe: true })),
          ...Array.from({ length: 4 }, (_, i) => ({ name: `SFP_${25 + i}`, type: "SFP_PLUS_10G", speed: "1 Gbps" }))
        ]
      },
      {
        category: "camera",
        name: "Camera IP Dahua WizMind 4MP",
        vendor: "Dahua",
        model: "IPC-HFW5442E-ZE",
        defaultUHeight: 0,
        powerWatts: 12,
        weightKg: 0.95,
        defaultWidth: 68,
        defaultHeight: 68,
        color: "#d97706",
        iconName: "Video",
        description: "Camera IP th\xE2n tr\u1EE5 AI WizMind ePoE h\u1ED3ng ngo\u1EA1i 50m chu\u1EA9n IP67",
        defaultPorts: [
          { name: "PoE_LAN", type: "RJ45_1G", speed: "100 Mbps", poe: true }
        ]
      },
      {
        category: "camera",
        name: "Camera IP Uniview LightHunter",
        vendor: "Uniview",
        model: "IPC2124SR3-APF40",
        defaultUHeight: 0,
        powerWatts: 9,
        weightKg: 0.55,
        defaultWidth: 66,
        defaultHeight: 66,
        color: "#ea580c",
        iconName: "Video",
        description: "Camera IP Uniview 4MP g\xF3c quan s\xE1t 85\xB0 h\u1ED3ng ngo\u1EA1i ban \u0111\xEAm c\xF3 m\xE0u",
        defaultPorts: [
          { name: "PoE_LAN", type: "RJ45_1G", speed: "100 Mbps", poe: true }
        ]
      },
      // 7. Server Rack & Infrastructure
      {
        category: "rack",
        name: "Server Rack 42U Standard",
        vendor: "HACHIHI Cabinets",
        model: "SR-42U-600x1000",
        defaultUHeight: 42,
        powerWatts: 0,
        weightKg: 110,
        defaultWidth: 160,
        defaultHeight: 180,
        color: "#1e293b",
        // slate-800
        iconName: "Box",
        description: "T\u1EE7 rack m\u1EA1ng & m\xE1y ch\u1EE7 ti\xEAu chu\u1EA9n 19 inch 42U, s\xE2u 1000mm c\u1EEDa l\u01B0\u1EDBi",
        defaultPorts: []
      },
      {
        category: "cloud",
        name: "Cloud / Internet WAN",
        vendor: "VNPT / Viettel / AWS",
        model: "Cloud Gateway",
        defaultUHeight: 0,
        powerWatts: 0,
        weightKg: 0,
        defaultWidth: 140,
        defaultHeight: 90,
        color: "#6366f1",
        // indigo-500
        iconName: "Cloud",
        description: "\u0110\u01B0\u1EDDng truy\u1EC1n Internet B\u0103ng th\xF4ng r\u1ED9ng / FTTH / VPN MPLS",
        defaultPorts: [
          { name: "ISP_Link1", type: "FIBER_LC", speed: "1 Gbps" },
          { name: "ISP_Link2", type: "RJ45_1G", speed: "1 Gbps" }
        ]
      },
      {
        category: "telecom_tower",
        name: "C\u1ED9t ph\xE1t s\xF3ng & Tr\u1EE5c Riser",
        vendor: "Telecom Riser",
        model: "Riser Shaft Vertical",
        defaultUHeight: 0,
        powerWatts: 0,
        weightKg: 0,
        defaultWidth: 80,
        defaultHeight: 80,
        color: "#059669",
        // emerald-600
        iconName: "Radio",
        description: "Tr\u1EE5c k\u1EF9 thu\u1EADt \u0111\u1EE9ng k\u1EBFt n\u1ED1i xuy\xEAn su\u1ED1t c\xE1c t\u1EA7ng (Vertical Riser Backbone)",
        defaultPorts: [
          { name: "Riser_Backbone_Up", type: "FIBER_LC", speed: "100G" },
          { name: "Riser_Backbone_Down", type: "FIBER_LC", speed: "100G" }
        ]
      }
    ];
    CATEGORY_ACCENT_COLORS = {
      core_switch: "#1E40AF",
      switch: "#1D4ED8",
      router: "#155EEF",
      gateway: "#155EEF",
      firewall: "#DC2626",
      server: "#475569",
      storage: "#475569",
      patch_panel: "#475569",
      workstation: "#475569",
      printer: "#475569",
      ap: "#16A34A",
      telecom_tower: "#16A34A",
      camera: "#7C3AED",
      nvr: "#7C3AED",
      cloud: "#0891B2",
      odf: "#0891B2",
      ups: "#E11D48",
      pdu: "#E11D48",
      electrical_panel: "#E11D48",
      sensor: "#0D9488",
      iot: "#059669",
      rack: "#1E293B"
    };
    LEGACY_AND_DEFAULT_CATALOG_COLORS = /* @__PURE__ */ new Set([
      "#0284c7",
      "#0ea5e9",
      "#38bdf8",
      "#2563eb",
      "#dc2626",
      "#475569",
      "#0f766e",
      "#10b981",
      "#f59e0b",
      "#d97706",
      "#06b6d4",
      "#64748b",
      "#e11d48",
      "#9333ea",
      "#be123c",
      "#1d4ed8",
      "#0369a1",
      "#ea580c",
      "#1e293b",
      "#6366f1",
      "#059669",
      "#1e40af",
      "#155eef",
      "#16a34a",
      "#7c3aed",
      "#0891b2",
      "#0d9488"
    ]);
  }
});

// src/utils/rackGeometry.ts
function isRackNodeCollapsed(rackNode) {
  return Boolean(rackNode.customData?.collapsed);
}
function getEffectiveRackDisplayHeight(rackNode) {
  return isRackNodeCollapsed(rackNode) ? CANVAS_RACK_COLLAPSED_H : rackNode.height;
}
function clampRackUnits(units) {
  if (!Number.isFinite(units)) return 42;
  return Math.max(4, Math.min(60, Math.round(units)));
}
function getAssetUHeight(asset) {
  if (!asset) return 1;
  if (asset.rackUnitHeight && asset.rackUnitHeight >= 1) {
    return Math.round(asset.rackUnitHeight);
  }
  const byModel = DEVICE_CATALOG.find((p) => p.model === asset.model);
  if (byModel && byModel.defaultUHeight >= 1) {
    return byModel.defaultUHeight;
  }
  if (asset.category === "server" || asset.category === "storage" || asset.category === "ups") {
    return 2;
  }
  return 1;
}
function getCanvasRackHeight(totalUnits, slotH = CANVAS_RACK_DEFAULT_SLOT_H) {
  const units = clampRackUnits(totalUnits);
  const effectiveSlotH = units > 42 ? Math.max(11, Math.min(slotH, 620 / units)) : slotH;
  return Math.round(
    CANVAS_RACK_HEADER_H + CANVAS_RACK_PAD_TOP + units * effectiveSlotH + CANVAS_RACK_PAD_BOTTOM + CANVAS_RACK_FOOTER_H
  );
}
function getRackCanvasMetrics(rackNode, totalUnits) {
  const units = totalUnits || 42;
  const slotsTopOffset = CANVAS_RACK_HEADER_H + CANVAS_RACK_PAD_TOP;
  const availableSlotsHeight = Math.max(
    units * 5,
    rackNode.height - slotsTopOffset - CANVAS_RACK_PAD_BOTTOM - CANVAS_RACK_FOOTER_H
  );
  const slotH = availableSlotsHeight / units;
  const slotsX = rackNode.x + CANVAS_RACK_RAIL_W;
  const slotsWidth = Math.max(60, rackNode.width - CANVAS_RACK_RAIL_W - 10);
  const slotsY = rackNode.y + slotsTopOffset;
  return {
    units,
    slotH,
    slotsTopOffset,
    slotsX,
    slotsWidth,
    slotsY,
    slotsBottomY: slotsY + availableSlotsHeight,
    availableSlotsHeight
  };
}
function getRackSlotsForSide(rack, side = "front") {
  return side === "rear" ? rack.rearSlots || {} : rack.slots || {};
}
function getSlotSpanRect(startU, unitHeight, totalUnits, slotH) {
  const topU = Math.min(totalUnits, startU + unitHeight - 1);
  const topRowIndex = totalUnits - topU;
  return {
    top: topRowIndex * slotH,
    height: unitHeight * slotH
  };
}
function getRackStatistics(rack, assets) {
  const totalUnits = rack.totalUnits || 42;
  const frontUsedSet = /* @__PURE__ */ new Set();
  const rearUsedSet = /* @__PURE__ */ new Set();
  const countedAssetIds = /* @__PURE__ */ new Set();
  const overflowItems = [];
  let frontDevicesCount = 0;
  let rearDevicesCount = 0;
  for (const [uStr, devId] of Object.entries(rack.slots || {})) {
    const startU = parseInt(uStr, 10);
    const dev = assets[devId];
    if (Number.isNaN(startU) || !dev) continue;
    frontDevicesCount++;
    countedAssetIds.add(devId);
    const uH = getAssetUHeight(dev);
    if (startU < 1 || startU + uH - 1 > totalUnits) {
      overflowItems.push({ assetId: devId, name: dev.name, side: "front", startU, uHeight: uH });
    }
    for (let u = startU; u < startU + uH; u++) {
      if (u >= 1 && u <= totalUnits) frontUsedSet.add(u);
    }
  }
  for (const [uStr, devId] of Object.entries(rack.rearSlots || {})) {
    const startU = parseInt(uStr, 10);
    const dev = assets[devId];
    if (Number.isNaN(startU) || !dev) continue;
    rearDevicesCount++;
    countedAssetIds.add(devId);
    const uH = getAssetUHeight(dev);
    if (startU < 1 || startU + uH - 1 > totalUnits) {
      overflowItems.push({ assetId: devId, name: dev.name, side: "rear", startU, uHeight: uH });
    }
    for (let u = startU; u < startU + uH; u++) {
      if (u >= 1 && u <= totalUnits) rearUsedSet.add(u);
    }
  }
  let totalPowerWatts = 0;
  let totalWeightKg = 0;
  countedAssetIds.forEach((id) => {
    const dev = assets[id];
    if (dev) {
      totalPowerWatts += dev.powerWatts || 0;
      totalWeightKg += dev.weightKg || 0;
    }
  });
  const frontUsedUnits = frontUsedSet.size;
  const rearUsedUnits = rearUsedSet.size;
  const frontFreeUnits = Math.max(0, totalUnits - frontUsedUnits);
  const rearFreeUnits = Math.max(0, totalUnits - rearUsedUnits);
  const utilizationPct = Math.min(100, Math.round(frontUsedUnits / Math.max(1, totalUnits) * 100));
  const maxLoadKg = rack.maxLoadKg || 1e3;
  return {
    totalUnits,
    frontUsedUnits,
    frontFreeUnits,
    frontDevicesCount,
    rearUsedUnits,
    rearFreeUnits,
    rearDevicesCount,
    totalDevicesCount: countedAssetIds.size,
    utilizationPct,
    totalPowerWatts,
    totalWeightKg,
    maxLoadKg,
    isOverweight: totalWeightKg > maxLoadKg,
    overflowItems
  };
}
function isRackMountedTopologyShadowNode(node, assets, floorplanRackNodes, racks) {
  if (node.diagramMode !== "topology" || !node.assetId) return false;
  const asset = assets[node.assetId];
  if (!asset?.rackId || !asset?.rackUnitStart) return false;
  return floorplanRackNodes.some((rn) => {
    if (rn.diagramMode !== "floorplan") return false;
    if (node.floorId && rn.floorId && node.floorId !== rn.floorId) return false;
    const rack = racks.find(
      (r) => r.id === rn.customData?.rackId || r.id === rn.id || r.name === rn.label
    );
    return rack?.id === asset.rackId;
  });
}
function layoutRackNodesForElevationMode(rackNodes, racks) {
  if (rackNodes.length <= 1) return rackNodes;
  let hasOverlap = false;
  for (let i = 0; i < rackNodes.length && !hasOverlap; i++) {
    const a = rackNodes[i];
    for (let j = i + 1; j < rackNodes.length; j++) {
      const b = rackNodes[j];
      const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (ox > -8 && oy > -8) {
        hasOverlap = true;
        break;
      }
    }
  }
  if (!hasOverlap) return rackNodes;
  const sorted = [...rackNodes].sort((a, b) => {
    const ra = racks.find((r) => r.id === a.customData?.rackId || r.id === a.id || r.name === a.label);
    const rb = racks.find((r) => r.id === b.customData?.rackId || r.id === b.id || r.name === b.label);
    const ua = ra?.totalUnits || a.customData?.totalUnits || 42;
    const ub = rb?.totalUnits || b.customData?.totalUnits || 42;
    if (ub !== ua) return ub - ua;
    return (a.label || "").localeCompare(b.label || "", "vi");
  });
  let cursorX = 80;
  const baseY = 80;
  const gapX = 48;
  return sorted.map((rn) => {
    const rack = racks.find((r) => r.id === rn.customData?.rackId || r.id === rn.id || r.name === rn.label);
    const units = rack?.totalUnits || rn.customData?.totalUnits || 42;
    const width = Math.max(250, rn.width);
    const height = Math.max(getCanvasRackHeight(units), rn.height);
    const placed = {
      ...rn,
      x: cursorX,
      y: baseY,
      width,
      height
    };
    cursorX += width + gapX;
    return placed;
  });
}
var CANVAS_RACK_HEADER_H, CANVAS_RACK_FOOTER_H, CANVAS_RACK_RAIL_W, CANVAS_RACK_PAD_TOP, CANVAS_RACK_PAD_BOTTOM, CANVAS_RACK_DEFAULT_SLOT_H, CANVAS_RACK_COLLAPSED_BODY_H, CANVAS_RACK_COLLAPSED_H;
var init_rackGeometry = __esm({
  "src/utils/rackGeometry.ts"() {
    init_deviceCatalog();
    CANVAS_RACK_HEADER_H = 34;
    CANVAS_RACK_FOOTER_H = 22;
    CANVAS_RACK_RAIL_W = 30;
    CANVAS_RACK_PAD_TOP = 4;
    CANVAS_RACK_PAD_BOTTOM = 4;
    CANVAS_RACK_DEFAULT_SLOT_H = 14;
    CANVAS_RACK_COLLAPSED_BODY_H = 36;
    CANVAS_RACK_COLLAPSED_H = CANVAS_RACK_HEADER_H + CANVAS_RACK_COLLAPSED_BODY_H + CANVAS_RACK_FOOTER_H;
  }
});

// src/utils/security.ts
function getUtf8ByteLength(input) {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(input).byteLength;
  }
  return input.length * 2;
}
function checkImportPayloadSize(input, maxBytes, label = "t\u1EC7p nh\u1EADp") {
  const bytes = typeof input === "string" ? getUtf8ByteLength(input) : Number(input.size) || 0;
  if (bytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024) * 10) / 10;
    const actualMb = Math.round(bytes / (1024 * 1024) * 10) / 10;
    return {
      ok: false,
      error: `Dung l\u01B0\u1EE3ng ${label} (${actualMb} MB) v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n an to\xE0n (${maxMb} MB).`
    };
  }
  return { ok: true };
}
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
    const header2 = trimmed.slice(0, commaIdx).toLowerCase();
    const payload = trimmed.slice(commaIdx + 1);
    try {
      const decoded = header2.includes(";base64") ? decodeBase64Utf8(payload) : decodeURIComponent(payload);
      if (!isSafeSvgContent(decoded)) return void 0;
      return trimmed;
    } catch {
      return void 0;
    }
  }
  return void 0;
}
var MAX_IMPORT_JSON_BYTES, MAX_EXCEL_FILE_BYTES, MAX_SCANNER_FILE_BYTES, MAX_PROJECT_NODES, MAX_PROJECT_CABLES, MAX_PROJECT_ASSETS, ALLOWED_SVG_TAGS, FORBIDDEN_SVG_TAGS, SAFE_RASTER_DATA_URI_RE;
var init_security = __esm({
  "src/utils/security.ts"() {
    MAX_IMPORT_JSON_BYTES = 15 * 1024 * 1024;
    MAX_EXCEL_FILE_BYTES = 10 * 1024 * 1024;
    MAX_SCANNER_FILE_BYTES = 5 * 1024 * 1024;
    MAX_PROJECT_NODES = 5e3;
    MAX_PROJECT_CABLES = 1e4;
    MAX_PROJECT_ASSETS = 5e3;
    ALLOWED_SVG_TAGS = /* @__PURE__ */ new Set([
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
    FORBIDDEN_SVG_TAGS = /* @__PURE__ */ new Set([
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
    SAFE_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i;
  }
});

// src/utils/canvasBackgrounds.ts
function computeHexLuminance(hex) {
  const cleaned = hex.replace("#", "").trim();
  const full = cleaned.length === 3 ? cleaned.split("").map((ch) => ch + ch).join("") : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0.95;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function resolveCanvasAppearance(settings, overrideDark) {
  const matchedPreset = settings.backgroundPreset ? CANVAS_BACKGROUND_PRESETS.find((p) => p.id === settings.backgroundPreset) : void 0;
  let backgroundColor = settings.backgroundColor || "#f8fafc";
  const usesDefaultLight = backgroundColor.toLowerCase() === "#f8fafc" && !settings.backgroundPreset;
  const darkUi = overrideDark ?? settings.isDarkMode;
  if (usesDefaultLight && darkUi) {
    backgroundColor = "#0f172a";
  } else if (matchedPreset && settings.backgroundPreset !== "custom_color") {
    backgroundColor = settings.backgroundColor || matchedPreset.backgroundColor;
  }
  const isDarkCanvas = computeHexLuminance(backgroundColor) < 0.42;
  const pattern = !settings.showGrid ? "none" : settings.backgroundPattern || matchedPreset?.pattern || "dots";
  const gridColor = matchedPreset ? matchedPreset.gridColor : isDarkCanvas ? "#334155" : "#cbd5e1";
  return {
    presetId: settings.backgroundPreset || (darkUi && usesDefaultLight ? "dark_noc" : "classic_light"),
    backgroundColor,
    gridColor,
    pattern,
    isDarkCanvas,
    labelColor: isDarkCanvas ? "#f8fafc" : "#0f172a",
    mutedLabelColor: isDarkCanvas ? "#94a3b8" : "#475569",
    imageUrl: sanitizeSafeImageUrl(settings.backgroundImageUrl),
    imageOpacity: typeof settings.backgroundImageOpacity === "number" ? Math.min(1, Math.max(0.08, settings.backgroundImageOpacity)) : 0.35,
    imageMode: settings.backgroundImageMode === "world" ? "world" : "cover"
  };
}
var CANVAS_BACKGROUND_PRESETS;
var init_canvasBackgrounds = __esm({
  "src/utils/canvasBackgrounds.ts"() {
    init_security();
    CANVAS_BACKGROUND_PRESETS = [
      {
        id: "classic_light",
        name: "S\xE1ng Chu\u1EA9n CAD",
        subtitle: "N\u1EC1n s\xE1ng d\u1ECBu, l\u01B0\u1EDBi ch\u1EA5m k\u1EF9 thu\u1EADt",
        backgroundColor: "#f8fafc",
        gridColor: "#cbd5e1",
        pattern: "dots",
        isDarkSurface: false
      },
      {
        id: "pure_white",
        name: "Tr\u1EAFng Tinh Khi\u1EBFt",
        subtitle: "S\u1EA1ch s\u1EBD \u0111\u1EC3 in \u1EA5n & ch\xE8n t\xE0i li\u1EC7u",
        backgroundColor: "#ffffff",
        gridColor: "#e2e8f0",
        pattern: "dots",
        isDarkSurface: false
      },
      {
        id: "sky_tint",
        name: "Xanh D\u01B0\u01A1ng Nh\u1EA1t",
        subtitle: "T\xF4ng xanh nh\u1EB9, \u0111\u1ED3ng b\u1ED9 giao di\u1EC7n",
        backgroundColor: "#eff6ff",
        gridColor: "#bfdbfe",
        pattern: "lines",
        isDarkSurface: false
      },
      {
        id: "engineering_grid",
        name: "Gi\u1EA5y K\u1EBB \xD4 K\u1EF9 Thu\u1EADt",
        subtitle: "K\u1EBB \xF4 vu\xF4ng CAD d\u1EC5 c\u0103n th\u1EB3ng h\xE0ng",
        backgroundColor: "#f1f5f9",
        gridColor: "#cbd5e1",
        pattern: "lines",
        isDarkSurface: false
      },
      {
        id: "blueprint_blue",
        name: "Blueprint K\u1EF9 Thu\u1EADt",
        subtitle: "B\u1EA3n v\u1EBD xanh \u0111\u1EADm chu\u1EA9n ki\u1EBFn tr\xFAc",
        backgroundColor: "#0f294a",
        gridColor: "#1e4b82",
        pattern: "lines",
        isDarkSurface: true
      },
      {
        id: "dark_noc",
        name: "T\u1ED1i NOC / Data Center",
        subtitle: "N\u1EC1n t\u1ED1i t\u01B0\u01A1ng ph\u1EA3n cao cho m\xE0n h\xECnh",
        backgroundColor: "#0b1220",
        gridColor: "#243247",
        pattern: "dots",
        isDarkSurface: true
      }
    ];
  }
});

// src/utils/legendGenerator.ts
function buildProjectLegendData(project, options) {
  const scope = options?.scope || "all";
  const includeCables = options?.includeCables ?? true;
  const activeFloor = project.floors.find((f) => f.id === project.activeFloorId);
  const scopedNodes = project.nodes.filter((n) => {
    if (n.type === "legend" || n.type === "text") return false;
    if (scope === "activeFloor" && project.activeFloorId) {
      if (n.floorId && n.floorId !== project.activeFloorId) return false;
    }
    return true;
  });
  const componentMap = /* @__PURE__ */ new Map();
  for (const node of scopedNodes) {
    const asset = node.assetId ? project.assets[node.assetId] : void 0;
    const category = asset?.category || (node.type === "rack" ? "rack" : node.type);
    const resolvedIcon = node.customIcon || asset?.customIcon || "";
    const resolvedImage = node.customImageUrl || asset?.customImageUrl || "";
    const vendorModel = [asset?.vendor, asset?.model].filter(Boolean).join(" ").trim();
    const displayBase = CATEGORY_DISPLAY_NAMES[category] || category.toUpperCase();
    const accentColor = node.style?.backgroundColor || "#1d4ed8";
    const key = [
      category,
      vendorModel || displayBase,
      resolvedIcon,
      resolvedImage ? resolvedImage.slice(0, 48) : "",
      accentColor.toLowerCase()
    ].join("::");
    const existing = componentMap.get(key);
    const watts = asset?.powerWatts || 0;
    if (existing) {
      existing.count += 1;
      existing.totalWatts += watts;
    } else {
      componentMap.set(key, {
        key,
        label: displayBase,
        subLabel: vendorModel || (node.type === "rack" ? `${node.customData?.totalUnits || 42}U Standard` : node.label),
        category,
        count: 1,
        customIcon: resolvedIcon || void 0,
        customImageUrl: resolvedImage || void 0,
        accentColor,
        totalWatts: watts
      });
    }
  }
  const components = Array.from(componentMap.values()).sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label)
  );
  const nodeIdSet = new Set(scopedNodes.map((n) => n.id));
  const cableMap = /* @__PURE__ */ new Map();
  let totalCables = 0;
  if (includeCables) {
    for (const cable of project.cables) {
      if (scope === "activeFloor") {
        if (!nodeIdSet.has(cable.sourceNodeId) && !nodeIdSet.has(cable.targetNodeId)) {
          continue;
        }
      }
      totalCables += 1;
      const color = normalizeCableColor(cable.color || "#0284c7");
      const key = `${cable.cableType}::${color}`;
      const existing = cableMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalMeters = Number((existing.totalMeters + (cable.lengthMeters || 0)).toFixed(1));
      } else {
        cableMap.set(key, {
          key,
          cableType: cable.cableType,
          label: CABLE_TYPE_LABELS[cable.cableType] || cable.cableType,
          color,
          count: 1,
          totalMeters: Number((cable.lengthMeters || 0).toFixed(1))
        });
      }
    }
  }
  const cables = Array.from(cableMap.values()).sort((a, b) => b.count - a.count);
  const totalDevices = scopedNodes.length;
  return {
    title: options?.title?.trim() || "B\u1EA2NG CH\xDA GI\u1EA2I K\xDD HI\u1EC6U THI\u1EBET B\u1ECA",
    scope,
    scopeLabel: scope === "activeFloor" ? `Ph\u1EA1m vi: ${activeFloor?.name || "T\u1EA7ng \u0111ang ch\u1ECDn"}` : "Ph\u1EA1m vi: To\xE0n b\u1ED9 d\u1EF1 \xE1n",
    totalDevices,
    totalCables,
    components,
    cables
  };
}
function computeLegendLayoutMetrics(width, height, componentCount, explicitScale) {
  const autoScale = Math.min(1.65, Math.max(0.76, width / 340));
  const scale = typeof explicitScale === "number" && Number.isFinite(explicitScale) ? Math.min(1.8, Math.max(0.7, explicitScale)) : autoScale;
  const columns = width >= 540 && componentCount >= 4 ? 2 : 1;
  const isCompact = height < 200 || width < 270;
  return {
    scale: Math.round(scale * 100) / 100,
    columns,
    isCompact
  };
}
var CATEGORY_DISPLAY_NAMES, CABLE_TYPE_LABELS;
var init_legendGenerator = __esm({
  "src/utils/legendGenerator.ts"() {
    init_cableRouting();
    CATEGORY_DISPLAY_NAMES = {
      core_switch: "Core Switch",
      switch: "Network Switch",
      router: "Router / Gateway",
      gateway: "Gateway",
      firewall: "Firewall / Security",
      server: "Server / Compute",
      storage: "Storage / NAS",
      ap: "Wi-Fi Access Point",
      camera: "Camera CCTV",
      nvr: "\u0110\u1EA7u ghi NVR",
      odf: "ODF Quang",
      patch_panel: "Patch Panel",
      ups: "B\u1ED9 l\u01B0u \u0111i\u1EC7n UPS",
      pdu: "Thanh ngu\u1ED3n PDU",
      rack: 'T\u1EE7 Rack 19"',
      workstation: "M\xE1y tr\u1EA1m PC",
      printer: "M\xE1y in m\u1EA1ng",
      cloud: "Internet / Cloud WAN",
      telecom_tower: "Tr\u1EE5c Riser / C\u1ED9t s\xF3ng",
      electrical_panel: "T\u1EE7 \u0111i\u1EC7n k\u1EF9 thu\u1EADt",
      sensor: "C\u1EA3m bi\u1EBFn / Sensor",
      iot: "Thi\u1EBFt b\u1ECB IoT",
      device: "Thi\u1EBFt b\u1ECB m\u1EA1ng"
    };
    CABLE_TYPE_LABELS = {
      CAT6_UTP: "C\xE1p m\u1EA1ng Cat6 UTP",
      CAT6A_STP: "C\xE1p m\u1EA1ng Cat6A STP",
      FIBER_SM_OS2: "C\xE1p quang Single-mode OS2",
      FIBER_MM_OM4: "C\xE1p quang Multi-mode OM4",
      DAC_10G: "C\xE1p DAC 10G/40G",
      POWER_AC: "D\xE2y ngu\u1ED3n AC 220V"
    };
  }
});

// src/utils/layerPolicy.ts
function isValidCanvasLayerId(value) {
  return typeof value === "string" && VALID_LAYER_ID_SET.has(value);
}
function resolveNodeLayer(node, assets) {
  if (node.type === "rack") return "racks";
  if (node.type === "text") return "labels";
  if (node.assetId && assets?.[node.assetId]?.category === "rack") return "racks";
  if (node.layerId && isValidCanvasLayerId(node.layerId)) {
    return node.layerId;
  }
  return "devices";
}
var LAYER_CATALOG, VALID_LAYER_ID_SET;
var init_layerPolicy = __esm({
  "src/utils/layerPolicy.ts"() {
    LAYER_CATALOG = [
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
    VALID_LAYER_ID_SET = new Set(LAYER_CATALOG.map((l) => l.id));
  }
});

// src/utils/coverageUtils.ts
function clampWifiRadiusMeters(val) {
  if (!Number.isFinite(val)) return WIFI_DEFAULT_RADIUS_M;
  const stepped = Math.round(val * 2) / 2;
  return Math.max(WIFI_MIN_RADIUS_M, Math.min(WIFI_MAX_RADIUS_M, stepped));
}
function clampWifiAngleDeg(val) {
  if (!Number.isFinite(val)) return WIFI_DEFAULT_ANGLE_DEG;
  const rounded = Math.round(val);
  return Math.max(WIFI_MIN_ANGLE_DEG, Math.min(WIFI_MAX_ANGLE_DEG, rounded));
}
function clampCameraFovDeg(val) {
  if (!Number.isFinite(val)) return CAMERA_FOV_DEFAULT_DEG;
  const rounded = Math.round(val);
  return Math.max(CAMERA_FOV_MIN_DEG, Math.min(CAMERA_FOV_MAX_DEG, rounded));
}
function clampCameraRangeMeters(val) {
  if (!Number.isFinite(val)) return CAMERA_RANGE_DEFAULT_M;
  const stepped = Math.round(val * 2) / 2;
  return Math.max(CAMERA_RANGE_MIN_M, Math.min(CAMERA_RANGE_MAX_M, stepped));
}
function computeSectorAreaSqm(radiusMeters, angleDeg) {
  const r = Math.max(0, radiusMeters);
  const clampedAngle = Math.max(0, Math.min(360, angleDeg));
  return Math.round(Math.PI * r * r * (clampedAngle / 360));
}
function resolveWifiCoverage(node, asset) {
  const rawRadius = asset?.wifiSpecs?.coverageRadiusMeters ?? (typeof node?.customData?.coverageRadiusMeters === "number" ? node.customData.coverageRadiusMeters : void 0);
  if (typeof rawRadius !== "number" || !Number.isFinite(rawRadius) || rawRadius <= 0) {
    return null;
  }
  const radiusMeters = clampWifiRadiusMeters(rawRadius);
  const rawAngle = asset?.wifiSpecs?.coverageAngleDeg ?? (typeof node?.customData?.coverageAngleDeg === "number" ? node.customData.coverageAngleDeg : WIFI_DEFAULT_ANGLE_DEG);
  const angleDeg = clampWifiAngleDeg(rawAngle);
  const isDirectional = angleDeg < 359.5;
  const areaSqm = computeSectorAreaSqm(radiusMeters, angleDeg);
  const scalePct = Math.max(1, Math.round(radiusMeters / WIFI_DEFAULT_RADIUS_M * 100));
  return {
    radiusMeters,
    angleDeg,
    isDirectional,
    areaSqm,
    scalePct
  };
}
function resolveCameraFov(node, asset) {
  const hasSpecs = Boolean(asset?.cameraSpecs);
  const hasCustom = typeof node?.customData?.fov === "number" || typeof node?.customData?.irDistance === "number";
  if (!hasSpecs && !hasCustom) {
    return null;
  }
  const rawFov = asset?.cameraSpecs?.fovAngle ?? (typeof node?.customData?.fov === "number" ? node.customData.fov : CAMERA_FOV_DEFAULT_DEG);
  const rawRange = asset?.cameraSpecs?.irDistanceMeters ?? (typeof node?.customData?.irDistance === "number" ? node.customData.irDistance : CAMERA_RANGE_DEFAULT_M);
  const fovAngle = clampCameraFovDeg(rawFov);
  const rangeMeters = clampCameraRangeMeters(rawRange);
  const isOmnidirectional = fovAngle >= 359.5;
  const areaSqm = computeSectorAreaSqm(rangeMeters, fovAngle);
  const scalePct = Math.max(1, Math.round(rangeMeters / CAMERA_RANGE_DEFAULT_M * 100));
  return {
    fovAngle,
    rangeMeters,
    isOmnidirectional,
    areaSqm,
    scalePct
  };
}
function wifiRadiusMetersToCanvasPx(radiusMeters, projectScale) {
  return radiusMeters * normalizeScalePxPerMeter(projectScale);
}
function cameraRangeMetersToCanvasPx(rangeMeters, projectScale) {
  return rangeMeters * normalizeScalePxPerMeter(projectScale) * CAMERA_FOV_SCALE_FACTOR;
}
function buildSectorSvgPath(cx, cy, radiusPx, rotationDeg, angleDeg) {
  const r = Math.max(0.5, radiusPx);
  const clampedAngle = Math.max(1, Math.min(360, angleDeg));
  if (clampedAngle >= 359.5) {
    return `M ${(cx + r).toFixed(1)} ${cy.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(cx - r).toFixed(1)} ${cy.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(cx + r).toFixed(1)} ${cy.toFixed(1)} Z`;
  }
  const rotRad = rotationDeg * Math.PI / 180;
  const halfRad = clampedAngle / 2 * Math.PI / 180;
  const x1 = cx + r * Math.cos(rotRad - halfRad);
  const y1 = cy + r * Math.sin(rotRad - halfRad);
  const x2 = cx + r * Math.cos(rotRad + halfRad);
  const y2 = cy + r * Math.sin(rotRad + halfRad);
  const largeArc = clampedAngle > 180 ? 1 : 0;
  return `M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}
var WIFI_MIN_RADIUS_M, WIFI_MAX_RADIUS_M, WIFI_DEFAULT_RADIUS_M, WIFI_MIN_ANGLE_DEG, WIFI_MAX_ANGLE_DEG, WIFI_DEFAULT_ANGLE_DEG, CAMERA_FOV_MIN_DEG, CAMERA_FOV_MAX_DEG, CAMERA_FOV_DEFAULT_DEG, CAMERA_RANGE_MIN_M, CAMERA_RANGE_MAX_M, CAMERA_RANGE_DEFAULT_M, CAMERA_FOV_SCALE_FACTOR;
var init_coverageUtils = __esm({
  "src/utils/coverageUtils.ts"() {
    init_scaleUtils();
    WIFI_MIN_RADIUS_M = 2;
    WIFI_MAX_RADIUS_M = 80;
    WIFI_DEFAULT_RADIUS_M = 18;
    WIFI_MIN_ANGLE_DEG = 30;
    WIFI_MAX_ANGLE_DEG = 360;
    WIFI_DEFAULT_ANGLE_DEG = 360;
    CAMERA_FOV_MIN_DEG = 15;
    CAMERA_FOV_MAX_DEG = 360;
    CAMERA_FOV_DEFAULT_DEG = 90;
    CAMERA_RANGE_MIN_M = 3;
    CAMERA_RANGE_MAX_M = 120;
    CAMERA_RANGE_DEFAULT_M = 30;
    CAMERA_FOV_SCALE_FACTOR = 0.4;
  }
});

// src/utils/svgExport.ts
var svgExport_exports = {};
__export(svgExport_exports, {
  computePureDiagramBounds: () => computePureDiagramBounds,
  computeViewportDiagramBounds: () => computeViewportDiagramBounds,
  exportCurrentViewToPng: () => exportCurrentViewToPng,
  exportProjectToPng: () => exportProjectToPng,
  generateCompositeBuildingSvgMarkup: () => generateCompositeBuildingSvgMarkup,
  generatePureSvgMarkup: () => generatePureSvgMarkup
});
function renderPureSvgCategoryGlyph(category, cx, cy, size, strokeColor) {
  const s = size * 0.36;
  const cat = (category || "").toLowerCase();
  const sw = Math.max(1.2, size * 0.065).toFixed(2);
  const stroke = escapeXml(strokeColor);
  if (cat === "router" || cat === "gateway") {
    return [
      `<circle cx="${cx}" cy="${cy}" r="${(s * 0.92).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
      `<path d="M ${(cx - s * 0.65).toFixed(1)} ${cy} L ${(cx + s * 0.65).toFixed(1)} ${cy} M ${cx} ${(cy - s * 0.65).toFixed(1)} L ${cx} ${(cy + s * 0.65).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />`
    ].join("");
  }
  if (cat === "firewall") {
    return [
      `<path d="M ${cx} ${(cy - s * 0.95).toFixed(1)} L ${(cx + s * 0.8).toFixed(1)} ${(cy - s * 0.55).toFixed(1)} V ${(cy + s * 0.1).toFixed(1)} C ${(cx + s * 0.8).toFixed(1)} ${(cy + s * 0.65).toFixed(1)} ${cx} ${(cy + s * 0.98).toFixed(1)} ${cx} ${(cy + s * 0.98).toFixed(1)} C ${cx} ${(cy + s * 0.98).toFixed(1)} ${(cx - s * 0.8).toFixed(1)} ${(cy + s * 0.65).toFixed(1)} ${(cx - s * 0.8).toFixed(1)} ${(cy + s * 0.1).toFixed(1)} V ${(cy - s * 0.55).toFixed(1)} Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" />`
    ].join("");
  }
  if (cat === "ap") {
    return [
      `<path d="M ${(cx - s * 0.88).toFixed(1)} ${(cy - s * 0.15).toFixed(1)} A ${(s * 1.1).toFixed(1)} ${(s * 1.1).toFixed(1)} 0 0 1 ${(cx + s * 0.88).toFixed(1)} ${(cy - s * 0.15).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />`,
      `<path d="M ${(cx - s * 0.55).toFixed(1)} ${(cy + s * 0.2).toFixed(1)} A ${(s * 0.7).toFixed(1)} ${(s * 0.7).toFixed(1)} 0 0 1 ${(cx + s * 0.55).toFixed(1)} ${(cy + s * 0.2).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />`,
      `<circle cx="${cx}" cy="${(cy + s * 0.62).toFixed(1)}" r="${(s * 0.22).toFixed(1)}" fill="${stroke}" />`
    ].join("");
  }
  if (cat === "camera" || cat === "nvr") {
    return [
      `<rect x="${(cx - s * 0.92).toFixed(1)}" y="${(cy - s * 0.52).toFixed(1)}" width="${(s * 1.32).toFixed(1)}" height="${(s * 1.04).toFixed(1)}" rx="2" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
      `<polygon points="${(cx + s * 0.42).toFixed(1)},${(cy - s * 0.12).toFixed(1)} ${(cx + s * 0.95).toFixed(1)},${(cy - s * 0.48).toFixed(1)} ${(cx + s * 0.95).toFixed(1)},${(cy + s * 0.48).toFixed(1)} ${(cx + s * 0.42).toFixed(1)},${(cy + s * 0.12).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" />`
    ].join("");
  }
  if (cat === "ups" || cat === "pdu" || cat === "electrical_panel") {
    return `<polygon points="${(cx + s * 0.15).toFixed(1)},${(cy - s * 0.95).toFixed(1)} ${(cx - s * 0.58).toFixed(1)},${(cy + s * 0.08).toFixed(1)} ${cx},${(cy + s * 0.08).toFixed(1)} ${(cx - s * 0.15).toFixed(1)},${(cy + s * 0.95).toFixed(1)} ${(cx + s * 0.58).toFixed(1)},${(cy - s * 0.08).toFixed(1)} ${cx},${(cy - s * 0.08).toFixed(1)}" fill="${stroke}" />`;
  }
  if (cat === "cloud") {
    return `<path d="M ${(cx - s * 0.55).toFixed(1)} ${(cy + s * 0.55).toFixed(1)} H ${(cx + s * 0.62).toFixed(1)} A ${(s * 0.42).toFixed(1)} ${(s * 0.42).toFixed(1)} 0 0 0 ${(cx + s * 0.52).toFixed(1)} ${(cy - s * 0.28).toFixed(1)} A ${(s * 0.55).toFixed(1)} ${(s * 0.55).toFixed(1)} 0 0 0 ${(cx - s * 0.5).toFixed(1)} ${(cy - s * 0.2).toFixed(1)} A ${(s * 0.4).toFixed(1)} ${(s * 0.4).toFixed(1)} 0 0 0 ${(cx - s * 0.55).toFixed(1)} ${(cy + s * 0.55).toFixed(1)} Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" />`;
  }
  if (cat === "odf" || cat === "patch_panel") {
    return [
      `<rect x="${(cx - s * 0.9).toFixed(1)}" y="${(cy - s * 0.48).toFixed(1)}" width="${(s * 1.8).toFixed(1)}" height="${(s * 0.96).toFixed(1)}" rx="1.5" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
      `<circle cx="${(cx - s * 0.5).toFixed(1)}" cy="${cy}" r="${(s * 0.14).toFixed(1)}" fill="${stroke}" />`,
      `<circle cx="${cx}" cy="${cy}" r="${(s * 0.14).toFixed(1)}" fill="${stroke}" />`,
      `<circle cx="${(cx + s * 0.5).toFixed(1)}" cy="${cy}" r="${(s * 0.14).toFixed(1)}" fill="${stroke}" />`
    ].join("");
  }
  if (cat === "server" || cat === "storage") {
    return [
      `<rect x="${(cx - s * 0.85).toFixed(1)}" y="${(cy - s * 0.82).toFixed(1)}" width="${(s * 1.7).toFixed(1)}" height="${(s * 0.7).toFixed(1)}" rx="1.5" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
      `<rect x="${(cx - s * 0.85).toFixed(1)}" y="${(cy + s * 0.12).toFixed(1)}" width="${(s * 1.7).toFixed(1)}" height="${(s * 0.7).toFixed(1)}" rx="1.5" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
      `<circle cx="${(cx - s * 0.5).toFixed(1)}" cy="${(cy - s * 0.47).toFixed(1)}" r="${(s * 0.12).toFixed(1)}" fill="${stroke}" />`,
      `<circle cx="${(cx - s * 0.5).toFixed(1)}" cy="${(cy + s * 0.47).toFixed(1)}" r="${(s * 0.12).toFixed(1)}" fill="${stroke}" />`
    ].join("");
  }
  if (cat === "workstation" || cat === "printer") {
    return [
      `<rect x="${(cx - s * 0.88).toFixed(1)}" y="${(cy - s * 0.72).toFixed(1)}" width="${(s * 1.76).toFixed(1)}" height="${(s * 1.12).toFixed(1)}" rx="1.8" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
      `<path d="M ${(cx - s * 0.45).toFixed(1)} ${(cy + s * 0.72).toFixed(1)} H ${(cx + s * 0.45).toFixed(1)} M ${cx} ${(cy + s * 0.4).toFixed(1)} V ${(cy + s * 0.72).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />`
    ].join("");
  }
  return [
    `<rect x="${(cx - s * 0.92).toFixed(1)}" y="${(cy - s * 0.55).toFixed(1)}" width="${(s * 1.84).toFixed(1)}" height="${(s * 1.1).toFixed(1)}" rx="2" fill="none" stroke="${stroke}" stroke-width="${sw}" />`,
    `<path d="M ${(cx - s * 0.55).toFixed(1)} ${(cy - s * 0.18).toFixed(1)} H ${(cx + s * 0.55).toFixed(1)} M ${(cx + s * 0.25).toFixed(1)} ${(cy - s * 0.36).toFixed(1)} L ${(cx + s * 0.55).toFixed(1)} ${(cy - s * 0.18).toFixed(1)} L ${(cx + s * 0.25).toFixed(1)} ${cy}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`,
    `<path d="M ${(cx + s * 0.55).toFixed(1)} ${(cy + s * 0.22).toFixed(1)} H ${(cx - s * 0.55).toFixed(1)} M ${(cx - s * 0.25).toFixed(1)} ${(cy + s * 0.04).toFixed(1)} L ${(cx - s * 0.55).toFixed(1)} ${(cy + s * 0.22).toFixed(1)} L ${(cx - s * 0.25).toFixed(1)} ${(cy + s * 0.4).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`
  ].join("");
}
function computeViewportDiagramBounds(pan, zoom, viewportSize) {
  if (!viewportSize || viewportSize.w <= 0 || viewportSize.h <= 0 || zoom <= 0) {
    return void 0;
  }
  return {
    minX: Math.round(-pan.x / zoom),
    minY: Math.round(-pan.y / zoom),
    width: Math.max(240, Math.round(viewportSize.w / zoom)),
    height: Math.max(180, Math.round(viewportSize.h / zoom))
  };
}
function escapeXml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function computePureDiagramBounds(project, options) {
  const isFloorMode = ["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode);
  const scope = options?.floorScopeId;
  const activeFloorFilter = scope === "__ALL__" ? "" : scope || (isFloorMode ? project.activeFloorId : "");
  const floorplanRackNodes = project.nodes.filter((n) => !n.hidden && n.type === "rack" && n.diagramMode === "floorplan");
  const rawNodes = project.nodes.filter((n) => {
    if (n.hidden) return false;
    if (activeFloorFilter && n.floorId && n.floorId !== activeFloorFilter) return false;
    if (isFloorMode && isRackMountedTopologyShadowNode(n, project.assets, floorplanRackNodes, project.racks)) {
      return false;
    }
    if (project.activeMode === "rack") return n.diagramMode === "rack" || n.type === "rack";
    if (n.diagramMode === "rack") return false;
    return true;
  });
  const activeNodes = project.activeMode === "rack" ? layoutRackNodesForElevationMode(rawNodes.filter((n) => n.type === "rack"), project.racks) : rawNodes;
  const activeRooms = project.rooms.filter((r) => {
    if (activeFloorFilter && r.floorId && r.floorId !== activeFloorFilter) return false;
    return true;
  });
  const activeTrays = (project.cableTrays || []).filter((tr) => {
    if (activeFloorFilter && tr.floorId && tr.floorId !== activeFloorFilter) return false;
    return true;
  });
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  activeNodes.forEach((n) => {
    const effH = n.type === "rack" ? getEffectiveRackDisplayHeight(n) : n.height;
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + effH + 42);
  });
  activeRooms.forEach((r) => {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  });
  activeTrays.forEach((tr) => {
    tr.points.forEach((pt) => {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    });
  });
  const hiddenLayers = new Set(project.settings.hiddenLayers || []);
  if (!hiddenLayers.has("cables")) {
    const activeNodeIds = new Set(activeNodes.map((n) => n.id));
    (project.cables || []).forEach((c) => {
      if (!c.controlPoints || c.controlPoints.length === 0) return;
      if (!activeNodeIds.has(c.sourceNodeId) || !activeNodeIds.has(c.targetNodeId)) return;
      c.controlPoints.forEach((pt) => {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      });
    });
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { minX: 0, minY: 0, width: 1200, height: 800 };
  }
  const pad = 70;
  return {
    minX: Math.round(minX - pad),
    minY: Math.round(minY - pad),
    width: Math.max(480, Math.round(maxX - minX + pad * 2)),
    height: Math.max(360, Math.round(maxY - minY + pad * 2))
  };
}
function generatePureSvgMarkup(project, options) {
  const bounds = options?.boundsOverride || computePureDiagramBounds(project, options);
  const whiteBg = Boolean(options?.whiteBackground);
  const appearance = resolveCanvasAppearance(
    whiteBg ? {
      ...project.settings,
      backgroundPreset: "pure_white",
      backgroundColor: "#ffffff",
      backgroundPattern: "none",
      showGrid: false
    } : project.settings,
    whiteBg ? false : options?.darkTheme
  );
  const dark = whiteBg ? false : appearance.isDarkCanvas;
  const bg = whiteBg ? "#ffffff" : appearance.backgroundColor;
  const textPrimary = whiteBg ? "#0f172a" : appearance.labelColor;
  const textMuted = whiteBg ? "#475569" : appearance.mutedLabelColor;
  const roomStroke = dark ? "#475569" : "#94a3b8";
  const scalePxPerMeter = normalizeScalePxPerMeter(project.settings.scale);
  const hiddenLayers = new Set(project.settings.hiddenLayers || []);
  const hideRooms = hiddenLayers.has("rooms");
  const hideTrays = hiddenLayers.has("trays");
  const hideCables = hiddenLayers.has("cables");
  const hideWifi = hiddenLayers.has("wifi");
  const hideFov = hiddenLayers.has("fov");
  const hideLabels = hiddenLayers.has("labels");
  const hideCableLabels = hiddenLayers.has("cable_labels") || hideLabels;
  const isFloorBased = ["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode);
  const scope = options?.floorScopeId;
  const activeFloorFilter = scope === "__ALL__" ? "" : scope || (isFloorBased ? project.activeFloorId : "");
  const floorplanRackNodes = project.nodes.filter((n) => !n.hidden && n.type === "rack" && n.diagramMode === "floorplan");
  const rawVisibleNodes = project.nodes.filter((n) => {
    if (n.hidden) return false;
    if (activeFloorFilter && n.floorId && n.floorId !== activeFloorFilter) return false;
    if (isFloorBased && isRackMountedTopologyShadowNode(n, project.assets, floorplanRackNodes, project.racks)) {
      return false;
    }
    if (project.activeMode === "rack") return n.diagramMode === "rack" || n.type === "rack";
    if (n.diagramMode === "rack") return false;
    const layer = resolveNodeLayer(n, project.assets);
    if (hiddenLayers.has(layer)) return false;
    return true;
  });
  const visibleNodes = project.activeMode === "rack" ? layoutRackNodesForElevationMode(rawVisibleNodes.filter((n) => n.type === "rack"), project.racks) : rawVisibleNodes;
  const visibleRooms = hideRooms ? [] : project.rooms.filter((r) => {
    if (activeFloorFilter && r.floorId && r.floorId !== activeFloorFilter) return false;
    return true;
  });
  const visibleTrays = hideTrays ? [] : (project.cableTrays || []).filter((tr) => {
    if (activeFloorFilter && tr.floorId && tr.floorId !== activeFloorFilter) return false;
    return tr.points && tr.points.length >= 2;
  });
  const nodeMap = new Map(visibleNodes.map((n) => [n.id, n]));
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" width="${bounds.width}" height="${bounds.height}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">`
  );
  parts.push(`<rect class="svg-bg" x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="${escapeXml(bg)}" />`);
  if (!whiteBg && !options?.skipGridPattern && appearance.pattern !== "none") {
    const g = project.settings.gridSize || 20;
    const dotColor = appearance.gridColor;
    let patternShape = `<circle cx="1.5" cy="1.5" r="1.1" fill="${escapeXml(dotColor)}" />`;
    if (appearance.pattern === "lines") {
      patternShape = `<path d="M ${g} 0 L 0 0 0 ${g}" fill="none" stroke="${escapeXml(dotColor)}" stroke-width="0.7" stroke-opacity="0.7" />`;
    } else if (appearance.pattern === "cross") {
      patternShape = `<path d="M 1 4 L 7 4 M 4 1 L 4 7" fill="none" stroke="${escapeXml(dotColor)}" stroke-width="0.9" />`;
    }
    parts.push(`<defs><pattern id="pure-grid" width="${g}" height="${g}" patternUnits="userSpaceOnUse">${patternShape}</pattern></defs>`);
    parts.push(`<rect class="svg-grid-overlay" x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="url(#pure-grid)" />`);
  }
  const safeWorldBg = sanitizeSafeImageUrl(appearance.imageUrl);
  if (safeWorldBg && appearance.imageMode === "world") {
    parts.push(`<image href="${escapeXml(safeWorldBg)}" x="0" y="0" width="1600" height="1000" preserveAspectRatio="xMidYMid meet" opacity="${appearance.imageOpacity}" />`);
  }
  for (const room of visibleRooms) {
    const fill = dark ? "#1e293b" : room.color || "#f8fafc";
    const hdrFill = dark ? "#334155" : "#e2e8f0";
    const areaSqm = (room.width * room.height / (scalePxPerMeter * scalePxPerMeter)).toFixed(0);
    const dashAttr = room.type === "utility_riser" ? 'stroke-dasharray="6 4"' : "";
    parts.push(`<g data-layer="room">`);
    parts.push(`<rect class="svg-room-body" x="${room.x}" y="${room.y}" width="${room.width}" height="${room.height}" rx="4" fill="${escapeXml(fill)}" fill-opacity="0.82" stroke="${roomStroke}" stroke-width="${Math.max(2, room.wallThickness || 3)}" ${dashAttr} />`);
    parts.push(`<rect class="svg-room-hdr" x="${room.x}" y="${room.y}" width="${room.width}" height="22" rx="4" fill="${hdrFill}" fill-opacity="0.88" />`);
    parts.push(`<text class="svg-room-title" x="${room.x + 8}" y="${room.y + 15}" fill="${dark ? "#e2e8f0" : "#334155"}" font-size="10.5" font-weight="700">${escapeXml(room.name)} \xB7 ${areaSqm}m\xB2</text>`);
    parts.push(`</g>`);
  }
  if (visibleTrays.length > 0) {
    parts.push(`<g data-layer="cable-trays">`);
    for (const tray of visibleTrays) {
      const ptsStr = tray.points.map((p) => `${p.x},${p.y}`).join(" ");
      const trayW = Math.max(8, tray.widthPx || 16);
      const baseColor = escapeXml(
        tray.color || (tray.kind === "power_tray" ? "#e11d48" : tray.kind === "conduit" ? "#0d9488" : "#0284c7")
      );
      const dashKind = tray.kind === "conduit" ? "" : 'stroke-dasharray="4 5"';
      parts.push(`<g opacity="0.88">`);
      parts.push(`<polyline points="${ptsStr}" fill="none" stroke="${baseColor}" stroke-width="${trayW}" stroke-opacity="0.14" stroke-linecap="round" stroke-linejoin="round" />`);
      parts.push(`<polyline points="${ptsStr}" fill="none" stroke="${baseColor}" stroke-width="${Math.max(2, trayW * 0.72).toFixed(1)}" stroke-opacity="0.32" ${dashKind} stroke-linecap="butt" stroke-linejoin="round" />`);
      parts.push(`<polyline points="${ptsStr}" fill="none" stroke="${baseColor}" stroke-width="1.4" stroke-opacity="0.75" stroke-dasharray="6 4" stroke-linecap="round" stroke-linejoin="round" />`);
      if (!hideLabels && tray.name) {
        const midIdx = Math.floor(tray.points.length / 2);
        const midPt = tray.points[midIdx] || tray.points[0];
        const prevPt = tray.points[Math.max(0, midIdx - 1)] || midPt;
        const labelX = (prevPt.x + midPt.x) / 2;
        const labelY = (prevPt.y + midPt.y) / 2 - trayW / 2 - 8;
        const badgeW = Math.min(180, tray.name.length * 6.2 + 16);
        parts.push(`<g transform="translate(${labelX.toFixed(1)}, ${labelY.toFixed(1)})">`);
        parts.push(`<rect class="svg-tray-badge" x="${(-badgeW / 2).toFixed(1)}" y="-8" width="${badgeW.toFixed(1)}" height="14" rx="3" fill="${dark ? "#0f172a" : "#ffffff"}" fill-opacity="0.92" stroke="${baseColor}" stroke-opacity="0.6" stroke-width="0.9" />`);
        parts.push(`<text x="0" y="2" text-anchor="middle" fill="${baseColor}" font-size="8" font-weight="700">${escapeXml(tray.name)}</text>`);
        parts.push(`</g>`);
      }
      parts.push(`</g>`);
    }
    parts.push(`</g>`);
  }
  const groupBoxes = /* @__PURE__ */ new Map();
  for (const n of visibleNodes) {
    if (!n.groupId) continue;
    const effH = n.type === "rack" ? getEffectiveRackDisplayHeight(n) : n.height;
    const g = groupBoxes.get(n.groupId);
    if (g) {
      g.minX = Math.min(g.minX, n.x);
      g.minY = Math.min(g.minY, n.y);
      g.maxX = Math.max(g.maxX, n.x + n.width);
      g.maxY = Math.max(g.maxY, n.y + effH);
      g.count += 1;
    } else {
      groupBoxes.set(n.groupId, { minX: n.x, minY: n.y, maxX: n.x + n.width, maxY: n.y + effH, count: 1 });
    }
  }
  for (const g of groupBoxes.values()) {
    if (g.count < 2) continue;
    parts.push(`<g data-layer="group-frame">`);
    parts.push(`<rect x="${g.minX - 10}" y="${g.minY - 14}" width="${g.maxX - g.minX + 20}" height="${g.maxY - g.minY + 24}" rx="10" fill="#3b82f6" fill-opacity="0.04" stroke="#3b82f6" stroke-width="1.5" stroke-dasharray="6 4" />`);
    parts.push(`<text x="${g.minX - 4}" y="${g.minY - 18}" fill="#2563eb" font-size="9" font-weight="700" font-family="ui-monospace, monospace">NH\xD3M (${g.count})</text>`);
    parts.push(`</g>`);
  }
  const nonRackNonLegend = visibleNodes.filter((n) => n.type !== "rack" && n.type !== "legend");
  if (project.settings.showCoverageRadius) {
    for (const node of nonRackNonLegend) {
      const asset = node.assetId ? project.assets[node.assetId] : void 0;
      const cx = node.x + node.width / 2;
      const cy = node.y + node.height / 2;
      const wifiCov = resolveWifiCoverage(node, asset);
      if (!hideWifi && wifiCov) {
        const radPx = wifiRadiusMetersToCanvasPx(wifiCov.radiusMeters, project.settings.scale);
        const nodeRotDeg = node.rotation || 0;
        parts.push(`<g data-layer="wifi-heatmap">`);
        if (wifiCov.isDirectional) {
          const innerSector = buildSectorSvgPath(cx, cy, radPx * 0.55, nodeRotDeg, wifiCov.angleDeg);
          const outerSector = buildSectorSvgPath(cx, cy, radPx, nodeRotDeg, wifiCov.angleDeg);
          parts.push(`<path d="${innerSector}" fill="#10b981" fill-opacity="0.16" stroke="#059669" stroke-width="1" stroke-dasharray="3 3" />`);
          parts.push(`<path d="${outerSector}" fill="#06b6d4" fill-opacity="0.09" stroke="#0891b2" stroke-width="1.5" stroke-dasharray="5 5" />`);
          if (!hideLabels) {
            const rotRad = nodeRotDeg * Math.PI / 180;
            const lx = cx + radPx * 0.68 * Math.cos(rotRad);
            const ly = cy + radPx * 0.68 * Math.sin(rotRad);
            parts.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#059669" font-size="9.5" font-weight="700">${wifiCov.radiusMeters}m \xB7 ${wifiCov.angleDeg}\xB0 (${wifiCov.areaSqm} m\xB2)</text>`);
          }
        } else {
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${(radPx * 0.55).toFixed(1)}" fill="#10b981" fill-opacity="0.16" stroke="#059669" stroke-width="1" stroke-dasharray="3 3" />`);
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${radPx.toFixed(1)}" fill="#06b6d4" fill-opacity="0.08" stroke="#0891b2" stroke-width="1.5" stroke-dasharray="5 5" />`);
          if (!hideLabels) {
            parts.push(`<text x="${cx}" y="${(cy - radPx - 6).toFixed(1)}" text-anchor="middle" fill="#059669" font-size="9.5" font-weight="700">${wifiCov.radiusMeters}m (${wifiCov.areaSqm} m\xB2)</text>`);
          }
        }
        parts.push(`</g>`);
      }
      const camFov = resolveCameraFov(node, asset);
      if (!hideFov && camFov) {
        const range = cameraRangeMetersToCanvasPx(camFov.rangeMeters, project.settings.scale);
        const nodeRotDeg = node.rotation || 0;
        const rot = nodeRotDeg * Math.PI / 180;
        parts.push(`<g data-layer="camera-fov">`);
        if (camFov.isOmnidirectional) {
          parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${range.toFixed(1)}" fill="#f59e0b" fill-opacity="0.20" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 4" />`);
        } else {
          const dPath = buildSectorSvgPath(cx, cy, range, nodeRotDeg, camFov.fovAngle);
          parts.push(`<path d="${dPath}" fill="#f59e0b" fill-opacity="0.22" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 4" />`);
        }
        if (!hideLabels) {
          const lx = camFov.isOmnidirectional ? cx : cx + range * 0.65 * Math.cos(rot);
          const ly = camFov.isOmnidirectional ? cy - range - 6 : cy + range * 0.65 * Math.sin(rot);
          parts.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#b45309" font-size="9" font-weight="700">FOV ${camFov.fovAngle}\xB0 (${camFov.rangeMeters}m)</text>`);
        }
        parts.push(`</g>`);
      }
    }
  }
  const rackNodes = visibleNodes.filter((n) => n.type === "rack");
  for (const rn of rackNodes) {
    const rack = project.racks.find(
      (r) => r.id === rn.customData?.rackId || r.id === rn.id || r.name === rn.label
    );
    const units = rack?.totalUnits || rn.customData?.totalUnits || 42;
    const isCollapsed = isRackNodeCollapsed(rn);
    const displayH = getEffectiveRackDisplayHeight(rn);
    const m = getRackCanvasMetrics(rn, units);
    const stats = rack ? getRackStatistics(rack, project.assets) : null;
    const hasRackWarning = Boolean(stats && (stats.overflowItems.length > 0 || stats.isOverweight));
    const usedU = stats?.frontUsedUnits || 0;
    const freeU = Math.max(0, units - usedU);
    const rackRot = rn.rotation || 0;
    const rackCx = rn.x + rn.width / 2;
    const rackCy = rn.y + displayH / 2;
    parts.push(
      rackRot ? `<g data-layer="rack" transform="rotate(${rackRot}, ${rackCx.toFixed(1)}, ${rackCy.toFixed(1)})">` : `<g data-layer="rack">`
    );
    parts.push(`<rect x="${rn.x}" y="${rn.y}" width="${rn.width}" height="${displayH}" rx="6" fill="#0b1120" stroke="${hasRackWarning ? "#ef4444" : "#334155"}" stroke-width="2" />`);
    parts.push(`<rect x="${rn.x + 1}" y="${rn.y + 1}" width="${rn.width - 2}" height="${CANVAS_RACK_HEADER_H}" rx="5" fill="#1e293b" />`);
    parts.push(`<text x="${rn.x + 10}" y="${rn.y + 21}" fill="#f8fafc" font-size="10.5" font-weight="700">${escapeXml(rack?.name || rn.label)} (${units}U)</text>`);
    parts.push(`<rect x="${rn.x + rn.width - 52}" y="${rn.y + 8}" width="44" height="17" rx="4" fill="#0f766e" />`);
    parts.push(`<text x="${rn.x + rn.width - 30}" y="${rn.y + 19.5}" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace">TR\u01AF\u1EDAC</text>`);
    if (isCollapsed) {
      const slotsObj = rack ? getRackSlotsForSide(rack, "front") : {};
      const devCount = Object.keys(slotsObj).length;
      const barW = Math.max(24, rn.width - 28);
      const fillW = Math.round(barW * Math.min(1, usedU / Math.max(1, units)));
      parts.push(`<rect x="${rn.x + 8}" y="${rn.y + CANVAS_RACK_HEADER_H + 5}" width="${rn.width - 16}" height="${CANVAS_RACK_COLLAPSED_BODY_H - 10}" rx="4" fill="#0f172a" stroke="#1e293b" stroke-width="1" />`);
      parts.push(`<rect x="${rn.x + 14}" y="${rn.y + CANVAS_RACK_HEADER_H + 11}" width="${barW}" height="6" rx="3" fill="#1e293b" />`);
      parts.push(`<rect x="${rn.x + 14}" y="${rn.y + CANVAS_RACK_HEADER_H + 11}" width="${fillW}" height="6" rx="3" fill="${hasRackWarning ? "#ef4444" : "#0ea5e9"}" />`);
      parts.push(`<text x="${rn.x + 14}" y="${rn.y + CANVAS_RACK_HEADER_H + 27}" fill="#cbd5e1" font-size="8.5" font-family="ui-monospace, monospace">${devCount} thi\u1EBFt b\u1ECB \xB7 Chi ti\u1EBFt thu g\u1ECDn</text>`);
    } else {
      parts.push(`<rect x="${rn.x + 4}" y="${m.slotsY}" width="${CANVAS_RACK_RAIL_W - 6}" height="${m.availableSlotsHeight}" rx="2" fill="#0f172a" />`);
      parts.push(`<rect x="${m.slotsX}" y="${m.slotsY}" width="${m.slotsWidth}" height="${m.availableSlotsHeight}" fill="#020617" stroke="#1e293b" stroke-width="1" />`);
      const labelStep = m.slotH >= 11 ? 1 : m.slotH >= 7 ? 2 : 5;
      for (let idx = 0; idx < units; idx++) {
        const uNum = units - idx;
        const rowY = m.slotsY + idx * m.slotH;
        parts.push(`<line x1="${m.slotsX}" y1="${(rowY + m.slotH).toFixed(1)}" x2="${m.slotsX + m.slotsWidth}" y2="${(rowY + m.slotH).toFixed(1)}" stroke="#1e293b" stroke-width="0.6" />`);
        if (m.slotH >= 6 && (uNum === units || uNum === 1 || uNum % labelStep === 0)) {
          const uLabel = uNum < 10 ? `U0${uNum}` : `U${uNum}`;
          parts.push(`<text x="${rn.x + CANVAS_RACK_RAIL_W - 6}" y="${(rowY + m.slotH * 0.72).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="${m.slotH >= 12 ? "8" : "6.5"}" font-weight="600" font-family="ui-monospace, monospace">${uLabel}</text>`);
        }
      }
      if (rack) {
        const slots = getRackSlotsForSide(rack, "front");
        for (const [uStr, assetId] of Object.entries(slots)) {
          const startU = parseInt(uStr, 10);
          const asset = project.assets[assetId];
          if (!asset || Number.isNaN(startU)) continue;
          const uH = getAssetUHeight(asset);
          const isOverflow = startU < 1 || startU + uH - 1 > units;
          const clampedU = Math.max(1, Math.min(units, startU));
          const rect = getSlotSpanRect(clampedU, uH, units, m.slotH);
          const px = m.slotsX + 2;
          const py = m.slotsY + rect.top + 0.8;
          const pw = Math.max(20, m.slotsWidth - 4);
          const ph = Math.max(4, rect.height - 1.6);
          const accent = isOverflow ? "#ef4444" : getCategoryAccentColor(asset.category);
          const statusDot = isOverflow ? "#ef4444" : asset.status === "online" ? "#22c55e" : "#f59e0b";
          const uTag = uH > 1 ? `U${startU}-${startU + uH - 1}` : `U${startU}`;
          parts.push(`<rect x="${px}" y="${py.toFixed(1)}" width="${pw}" height="${ph.toFixed(1)}" rx="2" fill="${isOverflow ? "#450a0a" : "#1e293b"}" stroke="${escapeXml(accent)}" stroke-width="1.1" />`);
          parts.push(`<rect x="${px}" y="${py.toFixed(1)}" width="4" height="${ph.toFixed(1)}" rx="1" fill="${escapeXml(accent)}" />`);
          if (ph >= 8) {
            parts.push(`<circle cx="${px + 10}" cy="${(py + ph / 2).toFixed(1)}" r="${Math.min(2.5, ph / 4).toFixed(1)}" fill="${statusDot}" />`);
            parts.push(`<text x="${px + 16}" y="${(py + ph / 2 + 3).toFixed(1)}" fill="#f8fafc" font-size="${Math.min(9.5, Math.max(6.5, ph * 0.55)).toFixed(1)}" font-weight="600">${escapeXml(asset.name.slice(0, 22))}${isOverflow ? " \u26A0" : ""}</text>`);
          }
          if (ph >= 10 && pw >= 120) {
            parts.push(`<text x="${px + pw - 6}" y="${(py + ph / 2 + 2.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="7.5" font-family="ui-monospace, monospace">${uTag}</text>`);
          }
        }
      }
    }
    parts.push(`<rect x="${rn.x + 1}" y="${rn.y + displayH - CANVAS_RACK_FOOTER_H - 1}" width="${rn.width - 2}" height="${CANVAS_RACK_FOOTER_H}" rx="4" fill="${hasRackWarning ? "#450a0a" : "#111827"}" />`);
    parts.push(`<text x="${rn.x + 10}" y="${rn.y + displayH - 8}" fill="${hasRackWarning ? "#fca5a5" : "#94a3b8"}" font-size="8" font-family="ui-monospace, monospace">${usedU}U d\xF9ng \xB7 ${freeU}U tr\u1ED1ng</text>`);
    parts.push(`<text x="${rn.x + rn.width - 10}" y="${rn.y + displayH - 8}" text-anchor="end" fill="${stats?.isOverweight ? "#f87171" : "#34d399"}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace">${stats?.totalPowerWatts || 0}W \xB7 ${(stats?.totalWeightKg || 0).toFixed(0)}kg</text>`);
    parts.push(`</g>`);
  }
  const exportableCables = hideCables ? [] : project.cables.filter(
    (c) => nodeMap.has(c.sourceNodeId) && nodeMap.has(c.targetNodeId)
  );
  const bundleLayout = computeCableBundleLayout(exportableCables, (id) => {
    const n = nodeMap.get(id);
    if (!n) return null;
    const effH = n.type === "rack" ? getEffectiveRackDisplayHeight(n) : n.height;
    return { x: n.x, y: n.y, width: n.width, height: effH };
  });
  for (const bundle of bundleLayout.bundles) {
    const angleDeg = Math.atan2(bundle.tangent.y, bundle.tangent.x) * 180 / Math.PI;
    const collarH = bundle.spanWidthPx + 8;
    parts.push(`<g transform="translate(${bundle.midPoint.x}, ${bundle.midPoint.y}) rotate(${angleDeg.toFixed(1)})">`);
    parts.push(`<rect x="-11" y="${(-collarH / 2).toFixed(1)}" width="22" height="${collarH.toFixed(1)}" rx="6" fill="#eff6ff" fill-opacity="${dark ? "0.22" : "0.85"}" stroke="#60a5fa" stroke-width="1.1" stroke-dasharray="3 2" />`);
    parts.push(`<line x1="-5" y1="${(-(bundle.spanWidthPx / 2 + 2)).toFixed(1)}" x2="-5" y2="${(bundle.spanWidthPx / 2 + 2).toFixed(1)}" stroke="#3b82f6" stroke-width="1.5" />`);
    parts.push(`<line x1="5" y1="${(-(bundle.spanWidthPx / 2 + 2)).toFixed(1)}" x2="5" y2="${(bundle.spanWidthPx / 2 + 2).toFixed(1)}" stroke="#3b82f6" stroke-width="1.5" />`);
    parts.push(`</g>`);
  }
  for (const cable of exportableCables) {
    const src = nodeMap.get(cable.sourceNodeId);
    const tgt = nodeMap.get(cable.targetNodeId);
    if (!src || !tgt) continue;
    const pathInfo = bundleLayout.cablePaths.get(cable.id) || computeCablePath(cable, src, tgt);
    const dash = cable.lineStyle === "dashed" ? 'stroke-dasharray="6 4"' : "";
    parts.push(`<g>`);
    parts.push(`<path d="${pathInfo.d}" fill="none" stroke="${escapeXml(cable.color || "#0284c7")}" stroke-width="${cable.strokeWidth || 2}" ${dash} stroke-linecap="round" stroke-linejoin="round" />`);
    parts.push(`</g>`);
  }
  if (project.settings.showCableCodes && !hideCableLabels) {
    for (const bundle of bundleLayout.bundles) {
      const badgeW = Math.max(76, bundle.summaryLabel.length * 5.8 + 14);
      const labelYOffset = -(bundle.spanWidthPx / 2 + 17);
      parts.push(`<g transform="translate(${bundle.midPoint.x}, ${bundle.midPoint.y + labelYOffset})">`);
      parts.push(`<rect class="svg-bundle-badge" x="${(-badgeW / 2).toFixed(1)}" y="-9" width="${badgeW.toFixed(1)}" height="18" rx="9" fill="${dark ? "#0f172a" : "#ffffff"}" stroke="#2563eb" stroke-width="1.2" />`);
      parts.push(`<text class="svg-bundle-text" x="0" y="3" text-anchor="middle" fill="${dark ? "#93c5fd" : "#1e3a8a"}" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace">${escapeXml(bundle.summaryLabel)}</text>`);
      parts.push(`</g>`);
    }
  }
  if (!hideCableLabels) {
    parts.push(`<g data-layer="cable-labeling">`);
    for (const cable of exportableCables) {
      const src = nodeMap.get(cable.sourceNodeId);
      const tgt = nodeMap.get(cable.targetNodeId);
      if (!src || !tgt) continue;
      const isBundled = bundleLayout.cableToBundleId.has(cable.id);
      const hasCustomLabel = Boolean(cable.label && cable.label.trim().length > 0);
      if (!(project.settings.showCableCodes || hasCustomLabel) || isBundled) continue;
      const pathInfo = bundleLayout.cablePaths.get(cable.id) || computeCablePath(cable, src, tgt);
      const lt = resolveCableLabelTransform(cable, pathInfo);
      const badgeText = hasCustomLabel ? lt.text : `${cable.cableCode} (${cable.bandwidth})`;
      const bw = Math.max(lt.badgeWidth, Math.min(360, Math.round(badgeText.length * lt.fontSize * 0.64 + lt.fontSize * 2 + 8)));
      const bh = lt.badgeHeight;
      const halfH = bh / 2;
      const dotR = Math.max(2.4, Math.min(4.2, lt.fontSize * 0.28));
      const cableStroke = escapeXml(cable.color || "#0284c7");
      parts.push(`<g transform="translate(${lt.x.toFixed(1)}, ${lt.y.toFixed(1)}) rotate(${lt.angleDeg.toFixed(1)})">`);
      parts.push(`<rect class="svg-cable-badge" x="${(-bw / 2).toFixed(1)}" y="${(-halfH).toFixed(1)}" width="${bw}" height="${bh}" rx="4" fill="${dark ? "#0f172a" : "#ffffff"}" fill-opacity="0.96" stroke="${cableStroke}" stroke-width="1.1" />`);
      parts.push(`<circle cx="${(-bw / 2 + dotR + 5).toFixed(1)}" cy="0" r="${dotR.toFixed(1)}" fill="${cableStroke}" />`);
      parts.push(`<text class="svg-cable-text" x="${(dotR + 1.5).toFixed(1)}" y="${(lt.fontSize * 0.35).toFixed(1)}" text-anchor="middle" fill="${dark ? "#f1f5f9" : "#0f172a"}" font-size="${lt.fontSize}" font-weight="${hasCustomLabel ? "700" : "600"}">${escapeXml(badgeText)}</text>`);
      parts.push(`</g>`);
    }
    parts.push(`</g>`);
  }
  const legendNodes = visibleNodes.filter((n) => n.type === "legend");
  legendNodes.forEach((ln, lnIdx) => {
    const legendData = buildProjectLegendData(project, {
      scope: ln.customData?.legendScope || "all",
      includeCables: ln.customData?.legendIncludeCables ?? true,
      title: ln.customData?.legendTitle || ln.label
    });
    const metrics = computeLegendLayoutMetrics(
      ln.width,
      ln.height,
      legendData.components.length,
      typeof ln.customData?.legendScale === "number" ? ln.customData.legendScale : void 0
    );
    const s = metrics.scale;
    const headerH = Math.round(34 * s);
    const footerH = Math.round(18 * s);
    const fontTitle = (11 * s).toFixed(1);
    const fontSub = (8.8 * s).toFixed(1);
    const fontRow = (10 * s).toFixed(1);
    const fontCount = (10.5 * s).toFixed(1);
    const fontCable = (9.5 * s).toFixed(1);
    const iconSize = Math.round(16 * s);
    const rowStep = Math.round(25 * s);
    const clipId = `legend-clip-${lnIdx}`;
    const legendCx = ln.x + ln.width / 2;
    const legendCy = ln.y + ln.height / 2;
    const legendRot = ln.rotation ? ` transform="rotate(${ln.rotation} ${legendCx} ${legendCy})"` : "";
    parts.push(`<defs><clipPath id="${clipId}"><rect x="${ln.x}" y="${ln.y}" width="${ln.width}" height="${ln.height}" rx="6" /></clipPath></defs>`);
    parts.push(`<g${legendRot}><g clip-path="url(#${clipId})">`);
    parts.push(`<rect class="svg-legend-bg" x="${ln.x}" y="${ln.y}" width="${ln.width}" height="${ln.height}" rx="6" fill="${dark ? "#0f172a" : "#ffffff"}" stroke="${escapeXml(ln.style?.borderColor || "#1d4ed8")}" stroke-width="2" />`);
    parts.push(`<rect x="${ln.x}" y="${ln.y}" width="${ln.width}" height="${headerH}" rx="6" fill="#1d4ed8" />`);
    parts.push(`<text x="${ln.x + 12}" y="${ln.y + Math.round(headerH * 0.62)}" fill="#ffffff" font-size="${fontTitle}" font-weight="700">${escapeXml(legendData.title.slice(0, 36))}</text>`);
    parts.push(`<text x="${ln.x + ln.width - 10}" y="${ln.y + Math.round(headerH * 0.62)}" text-anchor="end" fill="#dbeafe" font-size="${fontSub}" font-weight="700" font-family="ui-monospace, monospace">${legendData.totalDevices} TB \xB7 ${legendData.totalCables} C\xE1p</text>`);
    let rowY = ln.y + headerH + Math.round(18 * s);
    const maxBodyY = ln.y + ln.height - footerH - 4;
    if (metrics.columns === 2) {
      const colW = (ln.width - 24) / 2;
      for (let i = 0; i < legendData.components.length; i += 2) {
        if (rowY > maxBodyY) break;
        for (let c = 0; c < 2; c += 1) {
          const item = legendData.components[i + c];
          if (!item) continue;
          const colX = ln.x + 10 + c * (colW + 6);
          parts.push(`<rect x="${colX}" y="${rowY - Math.round(iconSize * 0.72)}" width="${iconSize}" height="${iconSize}" rx="3" fill="${escapeXml(item.accentColor)}" />`);
          parts.push(renderPureSvgCategoryGlyph(item.category, colX + iconSize / 2, rowY - Math.round(iconSize * 0.22), iconSize * 0.85, "#ffffff"));
          parts.push(`<text class="svg-legend-title" x="${colX + iconSize + 6}" y="${rowY}" fill="${dark ? "#f1f5f9" : "#0f172a"}" font-size="${fontRow}" font-weight="600">${escapeXml(item.label.slice(0, 22))}</text>`);
          parts.push(`<text x="${colX + colW - 4}" y="${rowY}" text-anchor="end" fill="#2563eb" font-size="${fontCount}" font-weight="800" font-family="ui-monospace, monospace">\xD7${item.count}</text>`);
        }
        rowY += rowStep;
      }
    } else {
      for (const item of legendData.components) {
        if (rowY > maxBodyY) break;
        parts.push(`<rect x="${ln.x + 12}" y="${rowY - Math.round(iconSize * 0.72)}" width="${iconSize}" height="${iconSize}" rx="3" fill="${escapeXml(item.accentColor)}" />`);
        parts.push(renderPureSvgCategoryGlyph(item.category, ln.x + 12 + iconSize / 2, rowY - Math.round(iconSize * 0.22), iconSize * 0.85, "#ffffff"));
        parts.push(`<text class="svg-legend-title" x="${ln.x + 18 + iconSize}" y="${rowY}" fill="${dark ? "#f1f5f9" : "#0f172a"}" font-size="${fontRow}" font-weight="600">${escapeXml(item.label)} (${escapeXml(item.subLabel.slice(0, 22))})</text>`);
        parts.push(`<text x="${ln.x + ln.width - 14}" y="${rowY}" text-anchor="end" fill="#2563eb" font-size="${fontCount}" font-weight="800" font-family="ui-monospace, monospace">\xD7${item.count}</text>`);
        parts.push(`<line class="svg-legend-div" x1="${ln.x + 10}" y1="${rowY + Math.round(8 * s)}" x2="${ln.x + ln.width - 10}" y2="${rowY + Math.round(8 * s)}" stroke="${dark ? "#1e293b" : "#e2e8f0"}" stroke-width="0.8" />`);
        rowY += rowStep;
      }
    }
    for (const cab of legendData.cables) {
      if (rowY > maxBodyY) break;
      parts.push(`<line x1="${ln.x + 12}" y1="${rowY - 3}" x2="${ln.x + 28}" y2="${rowY - 3}" stroke="${escapeXml(cab.color)}" stroke-width="3" />`);
      parts.push(`<text class="svg-legend-sub" x="${ln.x + 36}" y="${rowY}" fill="${dark ? "#cbd5e1" : "#334155"}" font-size="${fontCable}" font-weight="600">${escapeXml(cab.label)}</text>`);
      parts.push(`<text class="svg-legend-sub" x="${ln.x + ln.width - 14}" y="${rowY}" text-anchor="end" fill="${dark ? "#94a3b8" : "#475569"}" font-size="${fontCable}" font-weight="700" font-family="ui-monospace, monospace">\xD7${cab.count} (${cab.totalMeters}m)</text>`);
      rowY += Math.round(22 * s);
    }
    parts.push(`<rect class="svg-legend-footer-bg" x="${ln.x}" y="${ln.y + ln.height - footerH}" width="${ln.width}" height="${footerH}" fill="${dark ? "#1e293b" : "#f8fafc"}" />`);
    parts.push(`<line class="svg-legend-div" x1="${ln.x}" y1="${ln.y + ln.height - footerH}" x2="${ln.x + ln.width}" y2="${ln.y + ln.height - footerH}" stroke="${dark ? "#334155" : "#e2e8f0"}" stroke-width="0.9" />`);
    parts.push(`<text class="svg-legend-footer-txt" x="${ln.x + 10}" y="${ln.y + ln.height - Math.round(footerH * 0.3)}" fill="${dark ? "#94a3b8" : "#64748b"}" font-size="${(8.2 * s).toFixed(1)}">T\u1EF1 \u0111\u1ED3ng b\u1ED9 \xB7 ${Math.round(s * 100)}%${metrics.columns === 2 ? " \xB7 2 c\u1ED9t" : ""}</text>`);
    parts.push(`</g></g>`);
  });
  for (const node of nonRackNonLegend) {
    const asset = node.assetId ? project.assets[node.assetId] : void 0;
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    const rotTransform = node.rotation ? ` transform="rotate(${node.rotation} ${cx} ${cy})"` : "";
    if (node.type === "text") {
      const hasCustomBg = node.style?.backgroundColor && node.style.backgroundColor !== "transparent";
      const noteBg = hasCustomBg ? node.style.backgroundColor : dark ? "#1e293b" : "#ffffff";
      const noteBorder = node.style?.borderColor || "#94a3b8";
      const noteText = node.style?.textColor || textPrimary;
      parts.push(`<g${rotTransform}>`);
      parts.push(`<rect${!hasCustomBg ? ' class="svg-card-neutral"' : ""} x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="6" fill="${escapeXml(noteBg)}" fill-opacity="0.94" stroke="${escapeXml(noteBorder)}" stroke-width="1.2" stroke-dasharray="4 3" />`);
      parts.push(`<text${!node.style?.textColor ? ' class="svg-label-primary"' : ""} x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${escapeXml(noteText)}" font-size="${node.style?.fontSize || 11.5}" font-weight="600">${escapeXml(node.label)}</text>`);
      parts.push(`</g>`);
      continue;
    }
    if (node.type === "zone") {
      const zBorder = node.style?.borderColor || "#155eef";
      const zBg = node.style?.backgroundColor && node.style.backgroundColor !== "transparent" ? node.style.backgroundColor : "#eff6ff";
      parts.push(`<g${rotTransform}>`);
      parts.push(`<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="8" fill="${escapeXml(zBg)}" fill-opacity="0.32" stroke="${escapeXml(zBorder)}" stroke-width="1.5" stroke-dasharray="6 4" />`);
      parts.push(`<text x="${node.x + 10}" y="${node.y + 18}" fill="${escapeXml(zBorder)}" font-size="10.5" font-weight="700">${escapeXml(node.label)}</text>`);
      parts.push(`</g>`);
      continue;
    }
    if (node.type === "wall") {
      const wallBg = node.style?.backgroundColor || (dark ? "#475569" : "#64748b");
      const wallBorder = node.style?.borderColor || (dark ? "#94a3b8" : "#334155");
      parts.push(`<g${rotTransform}>`);
      parts.push(`<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="2" fill="${escapeXml(wallBg)}" stroke="${escapeXml(wallBorder)}" stroke-width="1.5" />`);
      if (!hideLabels && node.label) {
        parts.push(`<text class="svg-label-muted" x="${cx}" y="${node.y + node.height + 12}" text-anchor="middle" fill="${textMuted}" font-size="9.5" font-weight="600">${escapeXml(node.label)}</text>`);
      }
      parts.push(`</g>`);
      continue;
    }
    const rawBg = node.style?.backgroundColor || "#1d4ed8";
    const useEnterpriseCard = !node.style?.shape && isStandardCatalogNodeColor(rawBg);
    const categoryAccent = getCategoryAccentColor(asset?.category || node.type);
    const bgColor = useEnterpriseCard ? dark ? "#1e293b" : "#ffffff" : rawBg;
    const borderColor = useEnterpriseCard ? dark ? "#334155" : "#cbd5e1" : node.style?.borderColor || "#334155";
    const radius = node.style?.shape === "circle" ? Math.max(node.width, node.height) / 2 : node.style?.shape === "rect" ? 2 : 8;
    const isDirectional = Boolean(resolveCameraFov(node, asset)) || Boolean(resolveWifiCoverage(node, asset)?.isDirectional);
    const sx = !isDirectional && node.flipX ? -1 : 1;
    const sy = !isDirectional && node.flipY ? -1 : 1;
    const mirrorTransform = sx !== 1 || sy !== 1 ? ` transform="translate(${cx}, ${cy}) scale(${sx}, ${sy}) translate(${-cx}, ${-cy})"` : "";
    parts.push(`<g data-layer="device">`);
    parts.push(`<g${rotTransform}>`);
    parts.push(`<rect${useEnterpriseCard ? ' class="svg-card-neutral"' : ""} x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${radius}" fill="${escapeXml(bgColor)}" stroke="${escapeXml(borderColor)}" stroke-width="${useEnterpriseCard ? 1.4 : node.style?.borderWidth || 2}" />`);
    const dotPadX = node.style?.shape === "circle" ? Math.max(12, node.width * 0.16) : 8;
    const dotPadY = node.style?.shape === "circle" ? Math.max(10, node.height * 0.16) : 8;
    const dotCx = sx < 0 ? node.x + dotPadX : node.x + node.width - dotPadX;
    const dotCy = sy < 0 ? node.y + node.height - dotPadY : node.y + dotPadY;
    const statusFill = !asset || asset.status === "online" ? "#16a34a" : asset.status === "standby" ? "#f59e0b" : "#dc2626";
    parts.push(`<circle cx="${dotCx.toFixed(1)}" cy="${dotCy.toFixed(1)}" r="2.8" fill="${statusFill}" />`);
    const imgUrl = sanitizeSafeImageUrl(node.customImageUrl || asset?.customImageUrl);
    const iconTag = node.customIcon || asset?.customIcon;
    const badgeSize = Math.min(36, Math.max(20, Math.min(node.width, node.height) * 0.62));
    const brandDef = iconTag ? BRAND_LOGO_MAP[iconTag] : void 0;
    if (imgUrl) {
      const imgSize = Math.min(node.width, node.height) * 0.66;
      if (mirrorTransform) parts.push(`<g data-mirror="${sx},${sy}"${mirrorTransform}>`);
      parts.push(`<image href="${escapeXml(imgUrl)}" x="${cx - imgSize / 2}" y="${cy - imgSize / 2}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" />`);
      if (mirrorTransform) parts.push(`</g>`);
    } else if (brandDef) {
      const bx = cx - badgeSize / 2;
      const by = cy - badgeSize / 2;
      const fs = brandDef.shortCode.length >= 5 ? "7" : brandDef.shortCode.length >= 4 ? "8" : "9.5";
      parts.push(`<rect x="${bx}" y="${by}" width="${badgeSize}" height="${badgeSize}" rx="6" fill="${brandDef.bgColor}" stroke="${brandDef.accentColor}" stroke-width="1.4" />`);
      parts.push(`<text x="${cx}" y="${cy + 3.2}" text-anchor="middle" fill="${brandDef.accentColor}" font-size="${fs}" font-weight="800">${escapeXml(brandDef.shortCode)}</text>`);
    } else if (iconTag && iconTag.startsWith("iso_")) {
      const s = Math.min(node.width, node.height) * 0.28;
      const isoTag = iconTag.replace(/^iso_/, "").slice(0, 6).toUpperCase();
      if (mirrorTransform) parts.push(`<g data-mirror="${sx},${sy}"${mirrorTransform}>`);
      parts.push(`<polygon points="${cx},${cy - s} ${cx + s * 1.15},${cy - s * 0.35} ${cx},${cy + s * 0.3} ${cx - s * 1.15},${cy - s * 0.35}" fill="#f8fafc" fill-opacity="0.92" stroke="#0f172a" stroke-width="1.2" />`);
      parts.push(`<polygon points="${cx - s * 1.15},${cy - s * 0.35} ${cx},${cy + s * 0.3} ${cx},${cy + s * 1.05} ${cx - s * 1.15},${cy + s * 0.4}" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.2" />`);
      parts.push(`<polygon points="${cx + s * 1.15},${cy - s * 0.35} ${cx},${cy + s * 0.3} ${cx},${cy + s * 1.05} ${cx + s * 1.15},${cy + s * 0.4}" fill="#94a3b8" stroke="#0f172a" stroke-width="1.2" />`);
      if (mirrorTransform) parts.push(`</g>`);
      parts.push(`<text x="${cx}" y="${cy + s * 0.1}" text-anchor="middle" fill="#0f172a" font-size="6.5" font-weight="800">${escapeXml(isoTag)}</text>`);
    } else if (useEnterpriseCard) {
      parts.push(`<rect x="${cx - badgeSize / 2}" y="${cy - badgeSize / 2}" width="${badgeSize}" height="${badgeSize}" rx="7" fill="${escapeXml(categoryAccent)}" />`);
      if (mirrorTransform) parts.push(`<g data-mirror="${sx},${sy}"${mirrorTransform}>`);
      parts.push(renderPureSvgCategoryGlyph(asset?.category || node.type, cx, cy, badgeSize, "#ffffff"));
      if (mirrorTransform) parts.push(`</g>`);
    } else {
      parts.push(`<rect x="${cx - badgeSize / 2}" y="${cy - badgeSize / 2}" width="${badgeSize}" height="${badgeSize}" rx="7" fill="rgba(0,0,0,0.24)" />`);
      if (mirrorTransform) parts.push(`<g data-mirror="${sx},${sy}"${mirrorTransform}>`);
      parts.push(renderPureSvgCategoryGlyph(asset?.category || node.type, cx, cy, badgeSize, node.style?.iconColor || "#ffffff"));
      if (mirrorTransform) parts.push(`</g>`);
    }
    parts.push(`</g>`);
    if (!hideLabels) {
      const labelText = asset?.name || node.label;
      parts.push(`<text class="svg-label-primary" x="${cx}" y="${node.y + node.height + 14}" text-anchor="middle" fill="${textPrimary}" font-size="11" font-weight="700">${escapeXml(labelText)}</text>`);
      if (project.settings.showIpAddresses && (asset?.ipAddress || asset?.vlan)) {
        const ipVlan = [
          asset?.ipAddress || "",
          asset?.vlan ? `V${String(asset.vlan).split(",")[0].trim()}` : ""
        ].filter(Boolean).join(" \xB7 ");
        const pillW = Math.max(54, Math.min(180, ipVlan.length * 5.6 + 12));
        parts.push(`<rect class="svg-ip-pill" x="${(cx - pillW / 2).toFixed(1)}" y="${node.y + node.height + 18}" width="${pillW.toFixed(1)}" height="14" rx="3" fill="${dark ? "#0f172a" : "#f1f5f9"}" stroke="${dark ? "#334155" : "#e2e8f0"}" stroke-width="0.7" />`);
        parts.push(`<text class="svg-ip-text" x="${cx}" y="${node.y + node.height + 28}" text-anchor="middle" fill="${textMuted}" font-size="9" font-family="ui-monospace, monospace">${escapeXml(ipVlan)}</text>`);
      }
    }
    parts.push(`</g>`);
  }
  if (options?.includeTitleBlock) {
    const tbW = 340;
    const tbH = 44;
    const tbX = bounds.minX + bounds.width - tbW - 14;
    const tbY = bounds.minY + bounds.height - tbH - 14;
    parts.push(`<rect class="svg-titleblock" x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" rx="4" fill="${dark ? "#0f172a" : "#ffffff"}" fill-opacity="0.95" stroke="#1d4ed8" stroke-width="1.5" />`);
    parts.push(`<text class="svg-titleblock-title" x="${tbX + 10}" y="${tbY + 17}" fill="${dark ? "#93c5fd" : "#1e3a8a"}" font-size="10.5" font-weight="700">${escapeXml(project.name)}</text>`);
    parts.push(`<text class="svg-titleblock-sub" x="${tbX + 10}" y="${tbY + 33}" fill="${dark ? "#94a3b8" : "#475569"}" font-size="9">HACHIHI Designer \xB7 ${escapeXml(project.author)} \xB7 v${escapeXml(project.version)}</text>`);
  }
  parts.push(`</svg>`);
  return parts.join("\n");
}
function generateCompositeBuildingSvgMarkup(project, options) {
  const sortedFloors = [...project.floors || []].sort((a, b) => a.level - b.level);
  const isFloorBased = ["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode);
  if (sortedFloors.length <= 1 || !isFloorBased) {
    return generatePureSvgMarkup(project, { ...options, floorScopeId: "__ALL__" });
  }
  const whiteBg = Boolean(options?.whiteBackground);
  const appearance = resolveCanvasAppearance(
    whiteBg ? {
      ...project.settings,
      backgroundPreset: "pure_white",
      backgroundColor: "#ffffff",
      backgroundPattern: "none",
      showGrid: false
    } : project.settings,
    whiteBg ? false : options?.darkTheme
  );
  const dark = whiteBg ? false : appearance.isDarkCanvas;
  const bg = whiteBg ? "#ffffff" : appearance.backgroundColor;
  const cols = sortedFloors.length <= 2 ? sortedFloors.length : 2;
  const cardW = 860;
  const headerH = 34;
  const gap = 28;
  const pad = 32;
  const cards = sortedFloors.map((floor) => {
    const b = computePureDiagramBounds(project, { floorScopeId: floor.id });
    const aspect = b.height / Math.max(1, b.width);
    const bodyH = Math.max(320, Math.min(680, Math.round(cardW * aspect)));
    const innerSvg = generatePureSvgMarkup(project, {
      ...options,
      floorScopeId: floor.id,
      boundsOverride: b,
      includeTitleBlock: false,
      skipGridPattern: true
    });
    const innerContentMatch = innerSvg.match(/^<svg[^>]*>([\s\S]*)<\/svg>$/);
    const innerContent = innerContentMatch ? innerContentMatch[1] : "";
    const floorNodes = project.nodes.filter((n) => !n.hidden && n.floorId === floor.id);
    const floorRacks = floorNodes.filter((n) => n.type === "rack").length;
    return {
      floor,
      bounds: b,
      bodyH,
      totalH: headerH + bodyH,
      innerContent,
      nodeCount: floorNodes.length,
      rackCount: floorRacks
    };
  });
  const rows = Math.ceil(cards.length / cols);
  const rowHeights = [];
  for (let r = 0; r < rows; r++) {
    let maxH = 0;
    for (let c = 0; c < cols; c++) {
      const card = cards[r * cols + c];
      if (card) maxH = Math.max(maxH, card.totalH);
    }
    rowHeights.push(maxH);
  }
  const totalW = pad * 2 + cols * cardW + Math.max(0, cols - 1) * gap;
  const titleBlockSpace = options?.includeTitleBlock ? 64 : 0;
  const totalH = pad * 2 + rowHeights.reduce((sum, h) => sum + h, 0) + Math.max(0, rows - 1) * gap + titleBlockSpace;
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">`
  );
  parts.push(`<rect class="svg-bg" x="0" y="0" width="${totalW}" height="${totalH}" fill="${escapeXml(bg)}" />`);
  let curY = pad;
  for (let r = 0; r < rows; r++) {
    const rowH = rowHeights[r];
    for (let c = 0; c < cols; c++) {
      const card = cards[r * cols + c];
      if (!card) continue;
      const x = pad + c * (cardW + gap);
      const y = curY;
      parts.push(`<g data-layer="floor-card" data-floor-id="${escapeXml(card.floor.id)}" data-floor-layer="${escapeXml(card.floor.id)}">`);
      parts.push(
        `<rect class="svg-card-neutral" x="${x}" y="${y}" width="${cardW}" height="${card.totalH}" rx="10" fill="${dark ? "#0f172a" : "#ffffff"}" stroke="${dark ? "#334155" : "#cbd5e1"}" stroke-width="1.6" />`
      );
      parts.push(
        `<rect class="svg-room-hdr" x="${x + 1}" y="${y + 1}" width="${cardW - 2}" height="${headerH - 1}" rx="9" fill="${dark ? "#1e293b" : "#e2e8f0"}" />`
      );
      parts.push(
        `<text class="svg-room-title" x="${x + 14}" y="${y + 22}" fill="${dark ? "#f1f5f9" : "#0f172a"}" font-size="13" font-weight="700">${escapeXml(card.floor.name)}</text>`
      );
      parts.push(
        `<text class="svg-label-muted" x="${x + cardW - 14}" y="${y + 22}" text-anchor="end" fill="${dark ? "#94a3b8" : "#475569"}" font-size="11" font-family="ui-monospace, monospace">${card.nodeCount} ph\u1EA7n t\u1EED \xB7 ${card.rackCount} Rack</text>`
      );
      parts.push(
        `<svg x="${x + 2}" y="${y + headerH}" width="${cardW - 4}" height="${card.bodyH - 2}" viewBox="${card.bounds.minX} ${card.bounds.minY} ${card.bounds.width} ${card.bounds.height}" preserveAspectRatio="xMidYMid meet">${card.innerContent}</svg>`
      );
      parts.push(`</g>`);
    }
    curY += rowH + gap;
  }
  if (options?.includeTitleBlock) {
    const tbW = 380;
    const tbH = 44;
    const tbX = totalW - tbW - pad;
    const tbY = totalH - tbH - 12;
    parts.push(`<rect class="svg-titleblock" x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" rx="4" fill="${dark ? "#0f172a" : "#ffffff"}" fill-opacity="0.96" stroke="#1d4ed8" stroke-width="1.5" />`);
    parts.push(`<text class="svg-titleblock-title" x="${tbX + 10}" y="${tbY + 17}" fill="${dark ? "#93c5fd" : "#1e3a8a"}" font-size="10.5" font-weight="700">${escapeXml(project.name)} \u2014 To\xE0n b\u1ED9 (${sortedFloors.length} t\u1EA7ng)</text>`);
    parts.push(`<text class="svg-titleblock-sub" x="${tbX + 10}" y="${tbY + 33}" fill="${dark ? "#94a3b8" : "#475569"}" font-size="9">HACHIHI Designer \xB7 ${escapeXml(project.author)} \xB7 v${escapeXml(project.version)}</text>`);
  }
  parts.push(`</svg>`);
  return parts.join("\n");
}
function rasterizeSvgToPngDownload(svgMarkup, bounds, backgroundColor, filename, onSuccess, onError) {
  try {
    const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const urlApi = window.URL || window.webkitURL || window;
    const blobUrl = urlApi.createObjectURL(svgBlob);
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(2, 4800 / Math.max(1, bounds.width), 3600 / Math.max(1, bounds.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bounds.width * scale));
      canvas.height = Math.max(1, Math.round(bounds.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        urlApi.revokeObjectURL(blobUrl);
        onError?.("Tr\xECnh duy\u1EC7t kh\xF4ng h\u1ED7 tr\u1EE3 k\u1EBFt xu\u1EA5t Canvas PNG.");
        return;
      }
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      urlApi.revokeObjectURL(blobUrl);
      onSuccess?.();
    };
    img.onerror = () => {
      urlApi.revokeObjectURL(blobUrl);
      onError?.("Kh\xF4ng th\u1EC3 k\u1EBFt xu\u1EA5t h\xECnh \u1EA3nh PNG t\u1EEB SVG.");
    };
    img.src = blobUrl;
  } catch (err) {
    onError?.(err instanceof Error ? err.message : String(err));
  }
}
function exportProjectToPng(project, onSuccess, onError) {
  const bounds = computePureDiagramBounds(project);
  const svgMarkup = generatePureSvgMarkup(project, {
    darkTheme: project.settings.isDarkMode,
    includeTitleBlock: true
  });
  const appearance = resolveCanvasAppearance(project.settings, project.settings.isDarkMode);
  const safeName = project.name.trim().replace(/\s+/g, "_") || "HACHIHI_Project";
  rasterizeSvgToPngDownload(
    svgMarkup,
    bounds,
    appearance.backgroundColor,
    `${safeName}_HighRes.png`,
    onSuccess,
    onError
  );
}
function exportCurrentViewToPng(project, viewport, options, onSuccess, onError) {
  const whiteBackground = options?.whiteBackground ?? true;
  const bounds = (viewport ? computeViewportDiagramBounds(viewport.pan, viewport.zoom, viewport.viewportSize) : void 0) || computePureDiagramBounds(project);
  const svgMarkup = generatePureSvgMarkup(project, {
    darkTheme: whiteBackground ? false : project.settings.isDarkMode,
    includeTitleBlock: options?.includeTitleBlock ?? false,
    boundsOverride: bounds,
    whiteBackground
  });
  const appearance = resolveCanvasAppearance(project.settings, project.settings.isDarkMode);
  const safeName = project.name.trim().replace(/\s+/g, "_") || "HACHIHI_Project";
  rasterizeSvgToPngDownload(
    svgMarkup,
    bounds,
    whiteBackground ? "#ffffff" : appearance.backgroundColor,
    `${safeName}_QuickView.png`,
    onSuccess,
    onError
  );
}
var BRAND_LOGO_MAP;
var init_svgExport = __esm({
  "src/utils/svgExport.ts"() {
    init_cableRouting();
    init_rackGeometry();
    init_canvasBackgrounds();
    init_legendGenerator();
    init_deviceCatalog();
    init_security();
    init_layerPolicy();
    init_scaleUtils();
    init_coverageUtils();
    BRAND_LOGO_MAP = {
      logo_cisco: { shortCode: "CISCO", accentColor: "#049fd9", bgColor: "#0c4a6e" },
      logo_mikrotik: { shortCode: "MT", accentColor: "#f8fafc", bgColor: "#1e293b" },
      logo_fortinet: { shortCode: "FTNT", accentColor: "#ef4444", bgColor: "#450a0a" },
      logo_aruba: { shortCode: "ARUBA", accentColor: "#f97316", bgColor: "#431407" },
      logo_ubiquiti: { shortCode: "UniFi", accentColor: "#38bdf8", bgColor: "#0f172a" },
      logo_ruijie: { shortCode: "RG", accentColor: "#60a5fa", bgColor: "#172554" },
      logo_h3c: { shortCode: "H3C", accentColor: "#f43f5e", bgColor: "#3b0764" },
      logo_tplink: { shortCode: "OMADA", accentColor: "#2dd4bf", bgColor: "#134e4a" },
      logo_dell: { shortCode: "DELL", accentColor: "#38bdf8", bgColor: "#082f49" },
      logo_hikvision: { shortCode: "HIK", accentColor: "#f87171", bgColor: "#1e1b4b" },
      logo_apc: { shortCode: "APC", accentColor: "#4ade80", bgColor: "#052e16" },
      logo_hachihi: { shortCode: "HCH", accentColor: "#ffffff", bgColor: "#1d4ed8" }
    };
  }
});

// src/services/export/capture2D.ts
function generate2DSvgString(project, options) {
  const darkTheme = options?.darkTheme ?? project.settings.isDarkMode;
  const includeTitleBlock = options?.includeTitleBlock ?? true;
  const meta = scanProjectFloors(project, options?.floorScope ?? "all");
  if (meta.hasMultipleFloors && meta.isFloorBasedMode && meta.resolvedFloorId === "__ALL__") {
    return generateCompositeBuildingSvgMarkup(project, {
      darkTheme,
      includeTitleBlock
    });
  }
  return generatePureSvgMarkup(project, {
    darkTheme,
    includeTitleBlock,
    floorScopeId: meta.resolvedFloorId
  });
}
function download2DHighResPng(project, floorScope = "active") {
  const meta = scanProjectFloors(project, floorScope);
  const scopedProject = meta.resolvedFloorId && meta.resolvedFloorId !== "__ALL__" && meta.resolvedFloorId !== "__SINGLE__" ? { ...project, activeFloorId: meta.resolvedFloorId } : project;
  return new Promise((resolve, reject) => {
    exportProjectToPng(
      scopedProject,
      () => resolve(),
      (errMsg) => reject(new Error(errMsg))
    );
  });
}
function download2DQuickViewPng(project, viewport, whiteBackground = true) {
  return new Promise((resolve, reject) => {
    exportCurrentViewToPng(
      project,
      viewport,
      { whiteBackground, includeTitleBlock: false },
      () => resolve(),
      (errMsg) => reject(new Error(errMsg))
    );
  });
}
async function render2DPngBlob(project, options) {
  const whiteBackground = options?.whiteBackground ?? false;
  const meta = scanProjectFloors(project, options?.floorScope ?? "active");
  const floorScopeId = meta.resolvedFloorId;
  const bounds = (options?.viewport ? computeViewportDiagramBounds(
    options.viewport.pan,
    options.viewport.zoom,
    options.viewport.viewportSize
  ) : void 0) || computePureDiagramBounds(project, { floorScopeId });
  const svgMarkup = meta.hasMultipleFloors && meta.isFloorBasedMode && floorScopeId === "__ALL__" && !options?.viewport ? generateCompositeBuildingSvgMarkup(project, {
    darkTheme: whiteBackground ? false : project.settings.isDarkMode,
    includeTitleBlock: options?.includeTitleBlock ?? true,
    whiteBackground
  }) : generatePureSvgMarkup(project, {
    darkTheme: whiteBackground ? false : project.settings.isDarkMode,
    includeTitleBlock: options?.includeTitleBlock ?? true,
    boundsOverride: bounds,
    whiteBackground,
    floorScopeId
  });
  const appearance = resolveCanvasAppearance(project.settings, project.settings.isDarkMode);
  const bgColor = whiteBackground ? "#ffffff" : appearance.backgroundColor;
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const urlApi = window.URL || window.webkitURL || window;
  const blobUrl = urlApi.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Kh\xF4ng th\u1EC3 k\u1EBFt xu\u1EA5t h\xECnh \u1EA3nh PNG t\u1EEB b\u1EA3n v\u1EBD 2D."));
      image.src = blobUrl;
    });
    const scale = Math.min(3, Math.max(1.5, 2200 / Math.max(bounds.width, bounds.height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(480, Math.round(bounds.width * scale));
    canvas.height = Math.max(360, Math.round(bounds.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Tr\xECnh duy\u1EC7t kh\xF4ng h\u1ED7 tr\u1EE3 2D Canvas \u0111\u1EC3 t\u1EA1o \u1EA3nh PNG.");
    }
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(
      (resolve) => canvas.toBlob((b) => resolve(b), "image/png", 1)
    );
    if (!blob) {
      throw new Error("Kh\xF4ng th\u1EC3 chuy\u1EC3n \u0111\u1ED5i b\u1EA3n v\u1EBD 2D sang PNG Blob.");
    }
    return blob;
  } finally {
    urlApi.revokeObjectURL(blobUrl);
  }
}
var init_capture2D = __esm({
  "src/services/export/capture2D.ts"() {
    init_svgExport();
    init_canvasBackgrounds();
    init_exportService();
  }
});

// src/services/export/capture3D.ts
async function blobToUint8Array(blob) {
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}
async function capture3DSnapshotStrict(captureFn, options) {
  if (!captureFn) {
    throw new Error(
      "Ch\u01B0a th\u1EC3 xu\u1EA5t 3D v\xEC khung nh\xECn 3D \u0111ang t\u1EAFt ho\u1EB7c ch\u01B0a kh\u1EDFi t\u1EA1o WebGL. Vui l\xF2ng chuy\u1EC3n sang ch\u1EBF \u0111\u1ED9 3D tr\u01B0\u1EDBc."
    );
  }
  const result = await captureFn({
    width: options?.width ?? 1920,
    height: options?.height ?? 1080,
    background: options?.background ?? "light",
    preset: options?.preset
  });
  if (!result || !result.blob || result.blob.size === 0 || !result.dataUrl.startsWith("data:image/png")) {
    throw new Error("\u1EA2nh ch\u1EE5p 3D WebGL kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c khung h\xECnh tr\u1ED1ng.");
  }
  const bytes = await blobToUint8Array(result.blob);
  return {
    preset: result.preset,
    label: CAMERA_PRESET_LABELS[result.preset] || "G\xF3c nh\xECn 3D",
    dataUrl: result.dataUrl,
    bytes,
    width: result.width,
    height: result.height,
    background: result.background
  };
}
async function capture3DAnglesStrict(captureFn, angles, options) {
  if (!captureFn) {
    throw new Error(
      "Ch\u01B0a th\u1EC3 xu\u1EA5t b\u1EA3n v\u1EBD 3D v\xEC khung nh\xECn 3D ch\u01B0a s\u1EB5n s\xE0ng. H\xE3y chuy\u1EC3n sang ch\u1EBF \u0111\u1ED9 3D tr\u01B0\u1EDBc khi xu\u1EA5t."
    );
  }
  const targetAngles = angles.length > 0 ? angles : ["iso"];
  const snapshots = [];
  for (const preset of targetAngles) {
    const snap = await capture3DSnapshotStrict(captureFn, {
      width: options?.width ?? 1920,
      height: options?.height ?? 1080,
      background: options?.background ?? "light",
      preset
    });
    snapshots.push(snap);
  }
  return snapshots;
}
var init_capture3D = __esm({
  "src/services/export/capture3D.ts"() {
    init_exportTypes();
  }
});

// src/services/tracker.ts
var tracker_exports = {};
__export(tracker_exports, {
  TRACK_BATCH_SIZE: () => TRACK_BATCH_SIZE,
  TRACK_FLUSH_INTERVAL_MS: () => TRACK_FLUSH_INTERVAL_MS,
  TRACK_MAX_QUEUE_SIZE: () => TRACK_MAX_QUEUE_SIZE,
  detectClientDevice: () => detectClientDevice,
  flushTrackEvents: () => flushTrackEvents,
  getClientLanguage: () => getClientLanguage,
  getClientResolution: () => getClientResolution,
  getOrCreateSessionId: () => getOrCreateSessionId,
  getPendingTrackQueueSize: () => getPendingTrackQueueSize,
  getVisitId: () => getVisitId,
  resetVisitTrackerForTest: () => resetVisitTrackerForTest,
  trackEvent: () => trackEvent,
  trackExport: () => trackExport,
  trackSave: () => trackSave,
  trackTemplate: () => trackTemplate,
  trackVisit: () => trackVisit
});
function generateId(prefix) {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
function getVisitId() {
  if (!cachedVisitId) {
    cachedVisitId = generateId("v");
  }
  return cachedVisitId;
}
function getOrCreateSessionId() {
  if (cachedSessionId) return cachedSessionId;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (existing && existing.trim()) {
        cachedSessionId = existing.trim().slice(0, 80);
        return cachedSessionId;
      }
      const created = generateId("s");
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
      cachedSessionId = created;
      return created;
    }
  } catch {
  }
  cachedSessionId = generateId("s");
  return cachedSessionId;
}
function detectClientDevice() {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent || "";
  let formFactor = "Desktop";
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || /Android/i.test(ua) && !/Mobile/i.test(ua)) {
    formFactor = "Tablet";
  } else if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) {
    formFactor = "Mobile";
  }
  let os = "Other";
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Linux/i.test(ua)) os = "Linux";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\/|CriOS\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";
  return `${formFactor} \xB7 ${os} \xB7 ${browser}`;
}
function getClientLanguage() {
  if (typeof navigator === "undefined") return "vi";
  return (navigator.language || "vi").slice(0, 32);
}
function getClientResolution() {
  if (typeof window === "undefined") return "";
  const w = window.screen?.width || window.innerWidth || 0;
  const h = window.screen?.height || window.innerHeight || 0;
  return w > 0 && h > 0 ? `${w}x${h}` : "";
}
function clearScheduledFlush() {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}
function scheduleBatchFlush(delayMs = TRACK_FLUSH_INTERVAL_MS) {
  if (flushTimer !== null || pendingQueue.length === 0) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushTrackEvents();
  }, delayMs);
  if (typeof flushTimer === "object" && flushTimer !== null && "unref" in flushTimer) {
    flushTimer.unref?.();
  }
}
function handleVisibilityChangeFlush() {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    void flushTrackEvents({ useBeacon: true });
  }
}
function handlePageHideFlush() {
  void flushTrackEvents({ useBeacon: true });
}
function ensureLifecycleFlushListeners() {
  if (lifecycleListenersRegistered || typeof window === "undefined") return;
  if (typeof window.addEventListener !== "function") return;
  lifecycleListenersRegistered = true;
  window.addEventListener("pagehide", handlePageHideFlush);
  window.addEventListener("beforeunload", handlePageHideFlush);
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", handleVisibilityChangeFlush);
  }
}
function getPendingTrackQueueSize() {
  return pendingQueue.length;
}
function resetVisitTrackerForTest() {
  hasTrackedVisit = false;
  cachedVisitId = null;
  cachedSessionId = null;
  pendingQueue = [];
  transientRetryCount = 0;
  recentEventTimestamps.clear();
  clearScheduledFlush();
  if (lifecycleListenersRegistered && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
    window.removeEventListener("pagehide", handlePageHideFlush);
    window.removeEventListener("beforeunload", handlePageHideFlush);
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", handleVisibilityChangeFlush);
    }
  }
  lifecycleListenersRegistered = false;
}
function isMeaningfulEvent(action, detail) {
  if (!VALID_TRACK_ACTIONS.has(action)) return false;
  if ((action === "template" || action === "export") && !detail.trim()) {
    return false;
  }
  return true;
}
function shouldCoalesceRecentDuplicate(action, detail, nowMs) {
  const key = `${action}:${detail}`;
  const lastMs = recentEventTimestamps.get(key);
  const windowMs = action === "save" ? SAVE_COALESCE_WINDOW_MS : DUPLICATE_COALESCE_WINDOW_MS;
  if (typeof lastMs === "number" && nowMs - lastMs < windowMs) {
    return true;
  }
  recentEventTimestamps.set(key, nowMs);
  if (recentEventTimestamps.size > 100) {
    for (const [k, ts] of recentEventTimestamps.entries()) {
      if (nowMs - ts >= SAVE_COALESCE_WINDOW_MS) {
        recentEventTimestamps.delete(k);
      }
    }
  }
  return false;
}
async function flushTrackEvents(options) {
  clearScheduledFlush();
  if (pendingQueue.length === 0) return 0;
  const batch = pendingQueue.slice(0, 20);
  pendingQueue = pendingQueue.slice(batch.length);
  if (pendingQueue.length > 0) {
    scheduleBatchFlush();
  }
  const bodyJson = JSON.stringify({ events: batch });
  try {
    if (options?.useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function" && typeof Blob === "function") {
      const sent = navigator.sendBeacon("/api/track", new Blob([bodyJson], { type: "application/json" }));
      if (sent) {
        transientRetryCount = 0;
        return batch.length;
      }
    }
    if (typeof window === "undefined" || typeof fetch !== "function") {
      return 0;
    }
    const res = await fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: bodyJson,
      keepalive: true
    });
    if (res && !res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    transientRetryCount = 0;
    return batch.length;
  } catch {
    if (!options?.useBeacon && transientRetryCount < MAX_TRANSIENT_RETRIES) {
      transientRetryCount += 1;
      pendingQueue = [...batch, ...pendingQueue].slice(0, TRACK_MAX_QUEUE_SIZE);
      scheduleBatchFlush(TRACK_FLUSH_INTERVAL_MS * 2);
    }
    return 0;
  }
}
function trackEvent(action, detail = "") {
  try {
    if (typeof window === "undefined") return;
    const normalizedDetail = String(detail || "").trim().slice(0, 300);
    if (!isMeaningfulEvent(action, normalizedDetail)) return;
    if (shouldCoalesceRecentDuplicate(action, normalizedDetail, Date.now())) return;
    ensureLifecycleFlushListeners();
    const payload = {
      visitId: getVisitId(),
      sessionId: getOrCreateSessionId(),
      action,
      detail: normalizedDetail,
      device: detectClientDevice(),
      language: getClientLanguage(),
      resolution: getClientResolution()
    };
    if (pendingQueue.length >= TRACK_MAX_QUEUE_SIZE) {
      pendingQueue.shift();
    }
    pendingQueue.push(payload);
    if (pendingQueue.length >= TRACK_BATCH_SIZE) {
      void flushTrackEvents();
    } else {
      scheduleBatchFlush();
    }
  } catch {
  }
}
function trackVisit() {
  if (hasTrackedVisit) return;
  hasTrackedVisit = true;
  const path = typeof window !== "undefined" && window.location?.pathname ? window.location.pathname : "/";
  trackEvent("visit", path);
}
function trackTemplate(detail) {
  trackEvent("template", detail);
}
function trackSave(detail = "") {
  trackEvent("save", detail);
}
function trackExport(detail) {
  trackEvent("export", detail);
}
var TRACK_BATCH_SIZE, TRACK_FLUSH_INTERVAL_MS, TRACK_MAX_QUEUE_SIZE, MAX_TRANSIENT_RETRIES, SAVE_COALESCE_WINDOW_MS, DUPLICATE_COALESCE_WINDOW_MS, VALID_TRACK_ACTIONS, SESSION_STORAGE_KEY, cachedVisitId, cachedSessionId, hasTrackedVisit, pendingQueue, flushTimer, lifecycleListenersRegistered, transientRetryCount, recentEventTimestamps;
var init_tracker = __esm({
  "src/services/tracker.ts"() {
    TRACK_BATCH_SIZE = 5;
    TRACK_FLUSH_INTERVAL_MS = 2e3;
    TRACK_MAX_QUEUE_SIZE = 50;
    MAX_TRANSIENT_RETRIES = 2;
    SAVE_COALESCE_WINDOW_MS = 3e4;
    DUPLICATE_COALESCE_WINDOW_MS = 5e3;
    VALID_TRACK_ACTIONS = /* @__PURE__ */ new Set(["visit", "template", "save", "export"]);
    SESSION_STORAGE_KEY = "hachihi_track_session_id";
    cachedVisitId = null;
    cachedSessionId = null;
    hasTrackedVisit = false;
    pendingQueue = [];
    flushTimer = null;
    lifecycleListenersRegistered = false;
    transientRetryCount = 0;
    recentEventTimestamps = /* @__PURE__ */ new Map();
  }
});

// src/services/export/exportPng.ts
var exportPng_exports = {};
__export(exportPng_exports, {
  runExportPng: () => runExportPng
});
async function runExportPng(project, config) {
  const baseName = sanitizeExportBaseName(project.name);
  if (config.contentScope === "2d") {
    if (config.quickView) {
      await download2DQuickViewPng(
        project,
        config.viewport2D,
        config.whiteBackground2D ?? true
      );
      trackExport("png:quick_2d");
      return { exportedFiles: [`${baseName}_QuickView.png`] };
    }
    await download2DHighResPng(project, config.floorScope ?? "active");
    trackExport("png:2d");
    return { exportedFiles: [`${baseName}_HighRes.png`] };
  }
  if (config.contentScope === "3d") {
    const snap3D2 = await capture3DSnapshotStrict(config.capture3D, {
      width: 1920,
      height: 1080,
      background: config.background3D ?? "light"
    });
    const filename = `${baseName}_3D_${snap3D2.preset.toUpperCase()}.png`;
    triggerBlobDownload(new Blob([new Uint8Array(snap3D2.bytes)], { type: "image/png" }), filename);
    trackExport(config.quickView ? "png:quick_3d" : "png:3d");
    return {
      exportedFiles: [filename],
      width: snap3D2.width,
      height: snap3D2.height
    };
  }
  const snap3D = await capture3DSnapshotStrict(config.capture3D, {
    width: 1920,
    height: 1080,
    background: config.background3D ?? "light"
  });
  const blob2D = await render2DPngBlob(project, {
    viewport: config.quickView ? config.viewport2D : void 0,
    whiteBackground: config.quickView ? config.whiteBackground2D ?? true : false,
    includeTitleBlock: !config.quickView,
    floorScope: config.floorScope ?? "active"
  });
  const file2D = `${baseName}_2D.png`;
  const file3D = `${baseName}_3D_${snap3D.preset.toUpperCase()}.png`;
  triggerBlobDownload(blob2D, file2D);
  triggerBlobDownload(new Blob([new Uint8Array(snap3D.bytes)], { type: "image/png" }), file3D);
  trackExport("png:both");
  return {
    exportedFiles: [file2D, file3D],
    width: snap3D.width,
    height: snap3D.height
  };
}
var init_exportPng = __esm({
  "src/services/export/exportPng.ts"() {
    init_capture2D();
    init_capture3D();
    init_exportTypes();
    init_tracker();
  }
});

// src/services/export/exportSvg.ts
var exportSvg_exports = {};
__export(exportSvg_exports, {
  runExportSvg: () => runExportSvg
});
function runExportSvg(project, contentScope = "2d", floorScope = "all") {
  if (contentScope === "3d") {
    throw new Error(
      '\u0110\u1ECBnh d\u1EA1ng Vector SVG ch\u1EC9 h\u1ED7 tr\u1EE3 b\u1EA3n v\u1EBD 2D CAD. Vui l\xF2ng ch\u1ECDn Ph\u1EA1m vi n\u1ED9i dung "B\u1EA3n v\u1EBD 2D" ho\u1EB7c "C\u1EA3 2D v\xE0 3D", ho\u1EB7c ch\u1ECDn xu\u1EA5t PNG / PDF cho m\xF4 h\xECnh 3D.'
    );
  }
  const svgData = generate2DSvgString(project, {
    darkTheme: project.settings.isDarkMode,
    includeTitleBlock: true,
    floorScope
  });
  const baseName = sanitizeExportBaseName(project.name);
  const filename = `${baseName}.svg`;
  triggerBlobDownload(new Blob([svgData], { type: "image/svg+xml;charset=utf-8" }), filename);
  trackExport("svg");
  return { filename };
}
var init_exportSvg = __esm({
  "src/services/export/exportSvg.ts"() {
    init_capture2D();
    init_exportTypes();
    init_tracker();
  }
});

// src/cad/core/CADRegistry.ts
function createCadId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
var CADHandleAllocator;
var init_CADRegistry = __esm({
  "src/cad/core/CADRegistry.ts"() {
    CADHandleAllocator = class {
      constructor(doc) {
        this.usedHandles = /* @__PURE__ */ new Set();
        this.seed = Math.max(256, doc?.nextHandleSeed ?? 256);
        if (doc) {
          if (doc.header?.$HANDSEED) {
            const parsedSeed = parseInt(doc.header.$HANDSEED.trim(), 16);
            if (Number.isFinite(parsedSeed) && parsedSeed > this.seed) {
              this.seed = parsedSeed;
            }
          }
          const registerPairs = (pairs) => {
            if (!pairs) return;
            for (const p of pairs) {
              if (p.code === 5 || p.code === 105) {
                this.register(String(p.value));
              }
            }
          };
          for (const e of doc.entities || []) {
            if (e.handle) this.register(e.handle);
            if (e.type === "INSERT" && e.attributes) {
              for (const att of e.attributes) {
                if (att.handle) this.register(att.handle);
                registerPairs(att.rawPairs);
              }
            }
            registerPairs(e.rawDxf);
          }
          for (const l of Object.values(doc.layers || {})) {
            if (l.handle) this.register(l.handle);
            registerPairs(l.rawPairs);
          }
          for (const lt of Object.values(doc.lineTypes || {})) {
            if (lt.handle) this.register(lt.handle);
            registerPairs(lt.rawPairs);
          }
          for (const st of Object.values(doc.textStyles || {})) {
            if (st.handle) this.register(st.handle);
            registerPairs(st.rawPairs);
          }
          for (const ds of Object.values(doc.dimStyles || {})) {
            if (ds.handle) this.register(ds.handle);
            registerPairs(ds.rawPairs);
          }
          for (const lo of doc.layouts || []) {
            if (lo.handle) this.register(lo.handle);
            registerPairs(lo.rawPairs);
          }
          for (const b of Object.values(doc.blocks || {})) {
            if (b.handle) this.register(b.handle);
            registerPairs(b.rawHeaderPairs);
            registerPairs(b.rawEndblkPairs);
            for (const e of b.entities || []) {
              if (e.handle) this.register(e.handle);
              if (e.type === "INSERT" && e.attributes) {
                for (const att of e.attributes) {
                  if (att.handle) this.register(att.handle);
                  registerPairs(att.rawPairs);
                }
              }
              registerPairs(e.rawDxf);
            }
          }
          registerPairs(doc.rawSections?.classes);
          registerPairs(doc.rawSections?.objects);
          for (const tbl of doc.rawSections?.extraTables || []) {
            if (tbl.handle) this.register(tbl.handle);
            registerPairs(tbl.rawHeaderPairs);
            registerPairs(tbl.rawPairs);
          }
        }
      }
      register(handle) {
        const norm = handle.trim().toUpperCase();
        if (!norm) return;
        this.usedHandles.add(norm);
        const parsed = parseInt(norm, 16);
        if (Number.isFinite(parsed) && parsed >= this.seed) {
          this.seed = parsed + 1;
        }
      }
      allocate() {
        while (true) {
          const candidate = this.seed.toString(16).toUpperCase();
          this.seed += 1;
          if (!this.usedHandles.has(candidate)) {
            this.usedHandles.add(candidate);
            return candidate;
          }
        }
      }
      getNextSeed() {
        return this.seed;
      }
    };
  }
});

// src/cad/core/CADDocument.ts
function createDefaultLayer(name = "0", colorIndex = 7) {
  return {
    id: `layer_${name}`,
    name,
    colorIndex,
    lineType: "CONTINUOUS",
    lineWeight: -3,
    visible: true,
    frozen: false,
    locked: false,
    plottable: true
  };
}
function createEmptyCADDocument(name = "B\u1EA3n v\u1EBD AutoCAD m\u1EDBi", options) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const allocator = new CADHandleAllocator();
  const layer0 = createDefaultLayer("0", 7);
  layer0.handle = allocator.allocate();
  return {
    id: createCadId("cad"),
    name,
    projectId: options?.projectId,
    schemaVersion: CAD_SCHEMA_VERSION,
    header: {
      $ACADVER: "AC1015",
      $INSUNITS: options?.insUnits ?? 4,
      $MEASUREMENT: 1,
      $LUNITS: 2,
      $DIMSCALE: 1,
      $LTSCALE: 1,
      $TEXTSIZE: 250,
      $CLAYER: "0",
      $INSBASE: { x: 0, y: 0, z: 0 }
    },
    layers: {
      "0": layer0
    },
    lineTypes: {
      CONTINUOUS: {
        name: "CONTINUOUS",
        description: "Solid line",
        pattern: [],
        totalLength: 0,
        handle: allocator.allocate()
      },
      DASHED: {
        name: "DASHED",
        description: "Dashed __ __ __ __",
        pattern: [12, -6],
        totalLength: 18,
        handle: allocator.allocate()
      },
      CENTER: {
        name: "CENTER",
        description: "Center ____ _ ____ _",
        pattern: [30, -6, 6, -6],
        totalLength: 48,
        handle: allocator.allocate()
      }
    },
    textStyles: {
      STANDARD: {
        name: "STANDARD",
        fontFile: "txt",
        fixedHeight: 0,
        widthFactor: 1,
        obliqueAngle: 0,
        handle: allocator.allocate()
      }
    },
    dimStyles: {
      STANDARD: {
        name: "STANDARD",
        dimscale: 1,
        dimtxt: 180,
        dimasz: 180,
        dimexo: 62.5,
        dimexe: 125,
        dimlfac: 1,
        dimdec: 2,
        handle: allocator.allocate()
      }
    },
    blocks: {},
    layouts: [
      {
        name: "Model",
        tabOrder: 0,
        isModelSpace: true
      }
    ],
    entities: [],
    extents: { minX: 0, minY: 0, maxX: 1e4, maxY: 8e3 },
    nextHandleSeed: allocator.getNextSeed(),
    metadata: {
      sourceFileName: `${name}.dxf`,
      sourceFileSizeBytes: 0,
      sourceFormat: "new",
      acadVersion: "AC1015 (AutoCAD 2000+)",
      hasRawRoundTripData: false,
      missingFonts: [],
      missingXrefs: [],
      unknownEntityTypes: {},
      securityWarnings: [],
      importTimestamp: now
    },
    underlay: {
      enabled: true,
      opacity: 0.72,
      offsetX: 0,
      offsetY: 0,
      scaleToCanvasPx: 0.05,
      rotationDeg: 0,
      locked: true,
      showIn3D: true
    },
    createdAt: now,
    updatedAt: now
  };
}
function isCADLayerVisible(doc, layerName) {
  const layer = doc.layers[layerName];
  if (!layer) return true;
  return layer.visible && !layer.frozen;
}
var CAD_SCHEMA_VERSION;
var init_CADDocument = __esm({
  "src/cad/core/CADDocument.ts"() {
    init_CADRegistry();
    CAD_SCHEMA_VERSION = 1;
  }
});

// src/cad/core/CADUnits.ts
function getCADUnitMeta(code) {
  if (typeof code === "number" && CAD_UNIT_CATALOG[code]) {
    return CAD_UNIT_CATALOG[code];
  }
  return CAD_UNIT_CATALOG[4];
}
function convertCADDistanceToMeters(distance, unitCode) {
  const meta = getCADUnitMeta(unitCode);
  return distance * meta.metersPerUnit;
}
var CAD_UNIT_CATALOG;
var init_CADUnits = __esm({
  "src/cad/core/CADUnits.ts"() {
    CAD_UNIT_CATALOG = {
      0: { code: 0, shortLabel: "unit", labelVi: "Kh\xF4ng \u0111\u01A1n v\u1ECB (Unitless)", metersPerUnit: 1 },
      1: { code: 1, shortLabel: "in", labelVi: "Inch (in)", metersPerUnit: 0.0254 },
      2: { code: 2, shortLabel: "ft", labelVi: "Feet (ft)", metersPerUnit: 0.3048 },
      3: { code: 3, shortLabel: "mi", labelVi: "D\u1EB7m (Miles)", metersPerUnit: 1609.344 },
      4: { code: 4, shortLabel: "mm", labelVi: "Milim\xE9t (mm)", metersPerUnit: 1e-3 },
      5: { code: 5, shortLabel: "cm", labelVi: "Centim\xE9t (cm)", metersPerUnit: 0.01 },
      6: { code: 6, shortLabel: "m", labelVi: "M\xE9t (m)", metersPerUnit: 1 },
      7: { code: 7, shortLabel: "km", labelVi: "Kil\xF4m\xE9t (km)", metersPerUnit: 1e3 },
      10: { code: 10, shortLabel: "yd", labelVi: "Yard (yd)", metersPerUnit: 0.9144 },
      14: { code: 14, shortLabel: "dm", labelVi: "Decim\xE9t (dm)", metersPerUnit: 0.1 }
    };
  }
});

// src/cad/core/CADUnderlayTransform.ts
function networkCanvasToCadPoint(canvasPt, underlay) {
  const s = Number.isFinite(underlay.scaleToCanvasPx) && Math.abs(underlay.scaleToCanvasPx) > 1e-8 ? underlay.scaleToCanvasPx : 0.05;
  const rad = -((underlay.rotationDeg || 0) * Math.PI) / 180;
  const c = Math.cos(rad);
  const sn = Math.sin(rad);
  const dx = canvasPt.x - (underlay.offsetX || 0);
  const dy = canvasPt.y - (underlay.offsetY || 0);
  const sx = dx * c - dy * sn;
  const sy = dx * sn + dy * c;
  return {
    x: sx / s,
    y: -sy / s
  };
}
var init_CADUnderlayTransform = __esm({
  "src/cad/core/CADUnderlayTransform.ts"() {
    init_CADUnits();
    init_scaleUtils();
  }
});

// src/cad/core/CADTextEncoding.ts
function encodeAutoCadUnicode(raw, maxEncodedChars) {
  const input = String(raw ?? "").replace(/[\r\n]+/g, " ");
  const limit = typeof maxEncodedChars === "number" && maxEncodedChars > 0 ? Math.floor(maxEncodedChars) : Number.POSITIVE_INFINITY;
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    const token = code > 127 ? `\\U+${code.toString(16).toUpperCase().padStart(4, "0")}` : input[i];
    if (out.length + token.length > limit) {
      break;
    }
    out += token;
  }
  return out;
}
function sanitizeDxfSymbolName(raw, fallback = "0", maxLen = 255) {
  const input = String(raw ?? "").replace(/[\r\n]+/g, " ").trim();
  if (!input) return fallback;
  const hasLeadingStar = input.startsWith("*");
  const body = hasLeadingStar ? input.slice(1) : input;
  const asciiFolded = body.replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[<>\\/"':;?*|=`,\x00-\x1f\u007f-\uffff]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "").trim();
  const normalized = (hasLeadingStar ? `*${asciiFolded}` : asciiFolded).slice(0, maxLen).trim();
  return normalized || fallback;
}
var init_CADTextEncoding = __esm({
  "src/cad/core/CADTextEncoding.ts"() {
  }
});

// src/cad/export/CADSerializer.ts
function cleanStr(val) {
  return String(val ?? "").replace(/[\r\n]+/g, " ");
}
function encodeDisplayText(val, maxEncodedChars = 250) {
  return encodeAutoCadUnicode(cleanStr(val), maxEncodedChars);
}
function appendMTextValuePairs(pairs, rawText) {
  const normalized = cleanStr(rawText);
  if (!normalized) {
    pairs.push({ code: 1, value: "" });
    return;
  }
  const encoded = encodeAutoCadUnicode(normalized);
  if (encoded.length <= 250) {
    pairs.push({ code: 1, value: encoded });
    return;
  }
  let cursor = 0;
  const chunks = [];
  while (cursor < encoded.length) {
    let end = Math.min(encoded.length, cursor + 250);
    if (end < encoded.length) {
      const lastEscStart = encoded.lastIndexOf("\\U+", end - 1);
      if (lastEscStart >= cursor && lastEscStart + 7 > end) {
        end = lastEscStart;
      }
      if (end <= cursor) {
        end = Math.min(encoded.length, cursor + 250);
      }
    }
    chunks.push(encoded.slice(cursor, end));
    cursor = end;
  }
  for (let i = 0; i < chunks.length - 1; i++) {
    pairs.push({ code: 3, value: chunks[i] });
  }
  pairs.push({ code: 1, value: chunks[chunks.length - 1] ?? "" });
}
function fmtFloat(n) {
  if (!Number.isFinite(n)) return "0";
  if (Math.abs(n) < 1e-10) return "0";
  return Number(n.toFixed(6)).toString();
}
function formatDxfPairs(pairs) {
  const out = [];
  for (const p of pairs) {
    out.push(String(p.code));
    if (typeof p.value === "number") {
      const isInt = p.code >= 60 && p.code <= 79 || p.code >= 90 && p.code <= 99 || p.code >= 160 && p.code <= 179 || p.code >= 270 && p.code <= 299 || p.code >= 370 && p.code <= 389 || p.code >= 400 && p.code <= 409 || p.code >= 420 && p.code <= 429 || p.code >= 440 && p.code <= 459 || p.code >= 1060 && p.code <= 1071;
      out.push(isInt ? String(Math.round(p.value)) : fmtFloat(p.value));
    } else {
      out.push(cleanStr(String(p.value)));
    }
  }
  return out.join("\n");
}
function pushPoint(pairs, baseCode, pt) {
  pairs.push(
    { code: baseCode, value: pt.x },
    { code: baseCode + 10, value: pt.y },
    { code: baseCode + 20, value: pt.z ?? 0 }
  );
}
function ensureOwnerInRecordPairs(recordPairs, ownerHandle, handleCode = 5) {
  if (!ownerHandle || recordPairs.length === 0) return recordPairs;
  const out = recordPairs.map((p) => ({ code: p.code, value: p.value }));
  const xdataStartIdx = out.findIndex((p) => p.code === 1001);
  const limit = xdataStartIdx >= 0 ? xdataStartIdx : out.length;
  for (let i = 0; i < limit; i++) {
    if (out[i].code === 330) {
      out[i] = { code: 330, value: ownerHandle };
      return out;
    }
  }
  let insertIdx = 1;
  for (let i = 0; i < limit; i++) {
    if (out[i].code === handleCode || out[i].code === 5 || out[i].code === 105) {
      insertIdx = i + 1;
      break;
    }
  }
  out.splice(insertIdx, 0, { code: 330, value: ownerHandle });
  return out;
}
function appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle) {
  pairs.push({ code: 5, value: handle });
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: "AcDbEntity" });
  }
  if (entity.space === "paper") {
    pairs.push({ code: 67, value: 1 });
  }
  pairs.push({ code: 8, value: sanitizeDxfSymbolName(entity.layer || "0", "0") });
  if (entity.lineType && entity.lineType !== "BYLAYER") {
    pairs.push({ code: 6, value: sanitizeDxfSymbolName(entity.lineType, "CONTINUOUS") });
  }
  if (typeof entity.colorIndex === "number" && entity.colorIndex !== 256) {
    pairs.push({ code: 62, value: entity.colorIndex });
  }
  if (typeof entity.trueColor === "number") {
    pairs.push({ code: 420, value: entity.trueColor });
  }
  if (typeof entity.lineTypeScale === "number" && entity.lineTypeScale !== 1) {
    pairs.push({ code: 48, value: entity.lineTypeScale });
  }
  if (typeof entity.lineWeight === "number" && entity.lineWeight !== -3) {
    pairs.push({ code: 370, value: entity.lineWeight });
  }
  if (entity.visible === false) {
    pairs.push({ code: 60, value: 1 });
  }
}
function appendXData(pairs, entity) {
  if (!entity.xdata || entity.xdata.length === 0) return;
  for (const xd of entity.xdata) {
    pairs.push({ code: 1001, value: xd.appName });
    for (const v of xd.values) {
      pairs.push(v);
    }
  }
}
function patchRawPairsForUntouchedEntity(raw, entity, handle, allocator, ownerHandle) {
  const segments = [];
  let currentSeg = [];
  for (const p of raw) {
    if (p.code === 0 && currentSeg.length > 0) {
      segments.push(currentSeg);
      currentSeg = [];
    }
    currentSeg.push({ code: p.code, value: p.value });
  }
  if (currentSeg.length > 0) {
    segments.push(currentSeg);
  }
  if (segments.length === 0) return [];
  const mainRaw = segments[0];
  let mainPatched = [];
  let hasHandle = false;
  let hasLayer = false;
  let inXData = false;
  for (const p of mainRaw) {
    if (p.code === 1001) {
      inXData = true;
    }
    if (!inXData) {
      if (p.code === 5) {
        mainPatched.push({ code: 5, value: handle });
        hasHandle = true;
        continue;
      }
      if (p.code === 8) {
        mainPatched.push({ code: 8, value: entity.layer || "0" });
        hasLayer = true;
        continue;
      }
      if (p.code === 60) {
        mainPatched.push({ code: 60, value: entity.visible === false ? 1 : 0 });
        continue;
      }
    }
    mainPatched.push(p);
  }
  if ((!hasHandle || !hasLayer) && mainPatched.length > 0) {
    const head = mainPatched[0];
    const rest = mainPatched.slice(1);
    const additions = [];
    if (!hasHandle) additions.push({ code: 5, value: handle });
    if (!hasLayer) additions.push({ code: 8, value: entity.layer || "0" });
    mainPatched = [head, ...additions, ...rest];
  }
  mainPatched = ensureOwnerInRecordPairs(mainPatched, ownerHandle, 5);
  const result = [...mainPatched];
  for (let s = 1; s < segments.length; s++) {
    let sub = segments[s];
    const subHandlePair = sub.find((p) => p.code === 5);
    if (subHandlePair) {
      allocator.register(String(subHandlePair.value));
    } else if (sub.length > 0) {
      const subH = allocator.allocate();
      sub = [sub[0], { code: 5, value: subH }, ...sub.slice(1)];
    }
    sub = ensureOwnerInRecordPairs(sub, handle, 5);
    result.push(...sub);
  }
  return result;
}
function serializeHeaderToPairs(header2, nextHandleSeed) {
  const existingSeed = header2.$HANDSEED ? parseInt(header2.$HANDSEED.trim(), 16) : 0;
  const resolvedSeed = Math.max(
    256,
    Number.isFinite(existingSeed) ? existingSeed : 0,
    nextHandleSeed ?? 0
  );
  const pairs = [
    { code: 9, value: "$ACADVER" },
    { code: 1, value: header2.$ACADVER || "AC1015" },
    { code: 9, value: "$DWGCODEPAGE" },
    { code: 3, value: header2.$DWGCODEPAGE || "ANSI_1252" },
    { code: 9, value: "$HANDSEED" },
    { code: 5, value: resolvedSeed.toString(16).toUpperCase() },
    { code: 9, value: "$INSUNITS" },
    { code: 70, value: header2.$INSUNITS ?? 4 },
    { code: 9, value: "$MEASUREMENT" },
    { code: 70, value: header2.$MEASUREMENT ?? 1 },
    { code: 9, value: "$LUNITS" },
    { code: 70, value: header2.$LUNITS ?? 2 },
    { code: 9, value: "$DIMSCALE" },
    { code: 40, value: header2.$DIMSCALE ?? 1 },
    { code: 9, value: "$LTSCALE" },
    { code: 40, value: header2.$LTSCALE ?? 1 },
    { code: 9, value: "$TEXTSIZE" },
    { code: 40, value: header2.$TEXTSIZE ?? 250 },
    { code: 9, value: "$CLAYER" },
    { code: 8, value: sanitizeDxfSymbolName(header2.$CLAYER || "0", "0") }
  ];
  if (header2.$INSBASE) {
    pairs.push({ code: 9, value: "$INSBASE" });
    pushPoint(pairs, 10, header2.$INSBASE);
  }
  if (header2.$EXTMIN) {
    pairs.push({ code: 9, value: "$EXTMIN" });
    pushPoint(pairs, 10, header2.$EXTMIN);
  }
  if (header2.$EXTMAX) {
    pairs.push({ code: 9, value: "$EXTMAX" });
    pushPoint(pairs, 10, header2.$EXTMAX);
  }
  if (header2.$LIMMIN) {
    pairs.push(
      { code: 9, value: "$LIMMIN" },
      { code: 10, value: header2.$LIMMIN.x },
      { code: 20, value: header2.$LIMMIN.y }
    );
  }
  if (header2.$LIMMAX) {
    pairs.push(
      { code: 9, value: "$LIMMAX" },
      { code: 10, value: header2.$LIMMAX.x },
      { code: 20, value: header2.$LIMMAX.y }
    );
  }
  if (header2.$UCSORG) {
    pairs.push({ code: 9, value: "$UCSORG" });
    pushPoint(pairs, 10, header2.$UCSORG);
  }
  if (header2.$UCSXDIR) {
    pairs.push({ code: 9, value: "$UCSXDIR" });
    pushPoint(pairs, 10, header2.$UCSXDIR);
  }
  if (header2.$UCSYDIR) {
    pairs.push({ code: 9, value: "$UCSYDIR" });
    pushPoint(pairs, 10, header2.$UCSYDIR);
  }
  if (header2.extra) {
    for (const [varName, varPairs] of Object.entries(header2.extra)) {
      if (EMITTED_HEADER_VARS.has(varName) || !Array.isArray(varPairs) || varPairs.length === 0) {
        continue;
      }
      pairs.push({ code: 9, value: varName });
      for (const p of varPairs) {
        pairs.push({ code: p.code, value: p.value });
      }
    }
  }
  return pairs;
}
function patchTableRawPairs(rawPairs, handleCode, handle, replacements, flagsTransform, ownerHandle) {
  const out = [];
  const xdataStartIdx = rawPairs.findIndex((p) => p.code === 1001);
  const seen = /* @__PURE__ */ new Set();
  for (let i = 0; i < rawPairs.length; i++) {
    const p = rawPairs[i];
    const inXData = xdataStartIdx >= 0 && i >= xdataStartIdx;
    if (!inXData) {
      if (p.code === handleCode) {
        out.push({ code: handleCode, value: handle });
        seen.add(handleCode);
        continue;
      }
      if (p.code === 70 && flagsTransform) {
        out.push({ code: 70, value: flagsTransform(Number(p.value) || 0) });
        seen.add(70);
        continue;
      }
      if (p.code in replacements) {
        seen.add(p.code);
        const val = replacements[p.code];
        if (val !== void 0) {
          out.push({ code: p.code, value: val });
        }
        continue;
      }
    }
    out.push({ code: p.code, value: p.value });
  }
  if (!seen.has(handleCode) && out.length > 0) {
    out.splice(1, 0, { code: handleCode, value: handle });
  }
  return ensureOwnerInRecordPairs(out, ownerHandle, handleCode);
}
function serializeLayerToPairs(layer, allocator, includeAcDb, ownerHandle) {
  const handle = layer.handle || allocator.allocate();
  allocator.register(handle);
  const color = layer.visible ? Math.abs(layer.colorIndex || 7) : -Math.abs(layer.colorIndex || 7);
  if (layer.rawPairs && layer.rawPairs.length > 0) {
    const patched = patchTableRawPairs(
      layer.rawPairs,
      5,
      handle,
      {
        2: sanitizeDxfSymbolName(layer.name, "0"),
        62: color,
        6: sanitizeDxfSymbolName(layer.lineType || "CONTINUOUS", "CONTINUOUS"),
        370: layer.lineWeight ?? -3,
        420: typeof layer.trueColor === "number" ? layer.trueColor : void 0,
        290: layer.plottable === false ? 0 : 1
      },
      (existing) => existing & ~5 | (layer.frozen ? 1 : 0) | (layer.locked ? 4 : 0),
      ownerHandle
    );
    if (typeof layer.trueColor === "number" && !patched.some((p) => p.code === 420)) {
      const xdIdx = patched.findIndex((p) => p.code === 1001);
      const insertAt = xdIdx >= 0 ? xdIdx : patched.length;
      patched.splice(insertAt, 0, { code: 420, value: layer.trueColor });
    }
    return patched;
  }
  const flags = (layer.frozen ? 1 : 0) | (layer.locked ? 4 : 0);
  const pairs = [
    { code: 0, value: "LAYER" },
    { code: 5, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: "AcDbSymbolTableRecord" });
    pairs.push({ code: 100, value: "AcDbLayerTableRecord" });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(layer.name, "0") },
    { code: 70, value: flags },
    { code: 62, value: color },
    { code: 6, value: sanitizeDxfSymbolName(layer.lineType || "CONTINUOUS", "CONTINUOUS") }
  );
  if (typeof layer.trueColor === "number") {
    pairs.push({ code: 420, value: layer.trueColor });
  }
  if (layer.plottable === false) {
    pairs.push({ code: 290, value: 0 });
  }
  pairs.push({ code: 370, value: layer.lineWeight ?? -3 });
  return pairs;
}
function serializeLineTypeToPairs(lt, allocator, includeAcDb, ownerHandle) {
  const handle = lt.handle || allocator.allocate();
  allocator.register(handle);
  if (lt.rawPairs && lt.rawPairs.length > 0) {
    return patchTableRawPairs(
      lt.rawPairs,
      5,
      handle,
      {
        2: sanitizeDxfSymbolName(lt.name, "CONTINUOUS"),
        3: lt.description || ""
      },
      void 0,
      ownerHandle
    );
  }
  const pairs = [
    { code: 0, value: "LTYPE" },
    { code: 5, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: "AcDbSymbolTableRecord" });
    pairs.push({ code: 100, value: "AcDbLinetypeTableRecord" });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(lt.name, "CONTINUOUS") },
    { code: 70, value: 0 },
    { code: 3, value: lt.description || "" },
    { code: 72, value: 65 },
    { code: 73, value: lt.pattern.length },
    { code: 40, value: lt.totalLength || 0 }
  );
  for (const dash of lt.pattern) {
    pairs.push({ code: 49, value: dash }, { code: 74, value: 0 });
  }
  return pairs;
}
function serializeTextStyleToPairs(style, allocator, includeAcDb, ownerHandle) {
  const handle = style.handle || allocator.allocate();
  allocator.register(handle);
  if (style.rawPairs && style.rawPairs.length > 0) {
    return patchTableRawPairs(
      style.rawPairs,
      5,
      handle,
      {
        2: sanitizeDxfSymbolName(style.name, "STANDARD"),
        40: style.fixedHeight || 0,
        41: style.widthFactor || 1,
        50: style.obliqueAngle || 0,
        3: style.fontFile || "txt",
        4: style.bigFontFile || ""
      },
      void 0,
      ownerHandle
    );
  }
  const pairs = [
    { code: 0, value: "STYLE" },
    { code: 5, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: "AcDbSymbolTableRecord" });
    pairs.push({ code: 100, value: "AcDbTextStyleTableRecord" });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(style.name, "STANDARD") },
    { code: 70, value: style.isShapeFile ? 1 : 0 },
    { code: 40, value: style.fixedHeight || 0 },
    { code: 41, value: style.widthFactor || 1 },
    { code: 50, value: style.obliqueAngle || 0 },
    { code: 71, value: 0 },
    { code: 42, value: style.fixedHeight || 2.5 },
    { code: 3, value: style.fontFile || "txt" },
    { code: 4, value: style.bigFontFile || "" }
  );
  return pairs;
}
function serializeDimStyleToPairs(ds, allocator, includeAcDb, ownerHandle) {
  const handle = ds.handle || allocator.allocate();
  allocator.register(handle);
  if (ds.rawPairs && ds.rawPairs.length > 0) {
    return patchTableRawPairs(
      ds.rawPairs,
      105,
      handle,
      {
        2: sanitizeDxfSymbolName(ds.name, "STANDARD"),
        40: ds.dimscale || 1,
        41: ds.dimasz || 180,
        42: ds.dimexo || 62.5,
        44: ds.dimexe || 125,
        140: ds.dimtxt || 180,
        144: ds.dimlfac || 1,
        271: ds.dimdec ?? 2
      },
      void 0,
      ownerHandle
    );
  }
  const pairs = [
    { code: 0, value: "DIMSTYLE" },
    { code: 105, value: handle }
  ];
  if (ownerHandle) {
    pairs.push({ code: 330, value: ownerHandle });
  }
  if (includeAcDb) {
    pairs.push({ code: 100, value: "AcDbSymbolTableRecord" });
    pairs.push({ code: 100, value: "AcDbDimStyleTableRecord" });
  }
  pairs.push(
    { code: 2, value: sanitizeDxfSymbolName(ds.name, "STANDARD") },
    { code: 70, value: 0 },
    { code: 40, value: ds.dimscale || 1 },
    { code: 41, value: ds.dimasz || 180 },
    { code: 42, value: ds.dimexo || 62.5 },
    { code: 44, value: ds.dimexe || 125 },
    { code: 140, value: ds.dimtxt || 180 },
    { code: 144, value: ds.dimlfac || 1 },
    { code: 271, value: ds.dimdec ?? 2 }
  );
  return pairs;
}
function serializeEntityToPairs(entity, allocator, options) {
  const includeAcDb = options?.includeAcDb ?? true;
  const preferRaw = options?.preferRawIfUntouched ?? true;
  const ownerHandle = options?.ownerHandle;
  const handle = entity.handle || allocator.allocate();
  allocator.register(handle);
  if (entity.type === "UNKNOWN") {
    if (entity.rawDxf && entity.rawDxf.length > 0) {
      return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
    }
    return [];
  }
  if (preferRaw && !entity.dirty && entity.rawDxf && entity.rawDxf.length > 0) {
    return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
  }
  const pairs = [];
  switch (entity.type) {
    case "LINE": {
      pairs.push({ code: 0, value: "LINE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbLine" });
      pushPoint(pairs, 10, entity.start);
      pushPoint(pairs, 11, entity.end);
      break;
    }
    case "POINT": {
      pairs.push({ code: 0, value: "POINT" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbPoint" });
      pushPoint(pairs, 10, entity.position);
      break;
    }
    case "CIRCLE": {
      pairs.push({ code: 0, value: "CIRCLE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbCircle" });
      pushPoint(pairs, 10, entity.center);
      pairs.push({ code: 40, value: Math.max(1e-4, entity.radius) });
      break;
    }
    case "ARC": {
      pairs.push({ code: 0, value: "ARC" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) {
        pairs.push({ code: 100, value: "AcDbCircle" });
      }
      pushPoint(pairs, 10, entity.center);
      pairs.push({ code: 40, value: Math.max(1e-4, entity.radius) });
      if (includeAcDb) {
        pairs.push({ code: 100, value: "AcDbArc" });
      }
      pairs.push({ code: 50, value: entity.startAngle }, { code: 51, value: entity.endAngle });
      break;
    }
    case "LWPOLYLINE": {
      pairs.push({ code: 0, value: "LWPOLYLINE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbPolyline" });
      pairs.push(
        { code: 90, value: entity.vertices.length },
        { code: 70, value: entity.closed ? 1 : 0 }
      );
      if (typeof entity.constantWidth === "number") {
        pairs.push({ code: 43, value: entity.constantWidth });
      }
      if (entity.elevation) {
        pairs.push({ code: 38, value: entity.elevation });
      }
      for (const v of entity.vertices) {
        pairs.push({ code: 10, value: v.x }, { code: 20, value: v.y });
        if (typeof v.startWidth === "number") pairs.push({ code: 40, value: v.startWidth });
        if (typeof v.endWidth === "number") pairs.push({ code: 41, value: v.endWidth });
        if (v.bulge) pairs.push({ code: 42, value: v.bulge });
      }
      break;
    }
    case "POLYLINE": {
      pairs.push({ code: 0, value: "POLYLINE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) {
        pairs.push({ code: 100, value: entity.is3D ? "AcDb3dPolyline" : "AcDb2dPolyline" });
      }
      const flags = (entity.closed ? 1 : 0) | (entity.is3D ? 8 : 0) | (entity.isPolygonMesh ? 16 : 0);
      pairs.push(
        { code: 66, value: 1 },
        { code: 10, value: 0 },
        { code: 20, value: 0 },
        { code: 30, value: 0 },
        { code: 70, value: flags }
      );
      appendXData(pairs, entity);
      for (const v of entity.vertices) {
        const vh = allocator.allocate();
        pairs.push({ code: 0, value: "VERTEX" }, { code: 5, value: vh }, { code: 330, value: handle });
        if (includeAcDb) {
          pairs.push({ code: 100, value: "AcDbEntity" });
          pairs.push({ code: 100, value: "AcDbVertex" });
          pairs.push({ code: 100, value: entity.is3D ? "AcDb3dPolylineVertex" : "AcDb2dVertex" });
        }
        pairs.push(
          { code: 8, value: entity.layer || "0" },
          { code: 10, value: v.x },
          { code: 20, value: v.y },
          { code: 30, value: v.z ?? 0 }
        );
        if (v.bulge) pairs.push({ code: 42, value: v.bulge });
      }
      pairs.push({ code: 0, value: "SEQEND" }, { code: 5, value: allocator.allocate() }, { code: 330, value: handle });
      if (includeAcDb) {
        pairs.push({ code: 100, value: "AcDbEntity" });
      }
      pairs.push({ code: 8, value: entity.layer || "0" });
      return pairs;
    }
    case "SPLINE": {
      pairs.push({ code: 0, value: "SPLINE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbSpline" });
      pairs.push(
        { code: 70, value: entity.closed ? 1 : 0 },
        { code: 71, value: entity.degree || 3 },
        { code: 72, value: entity.knots.length },
        { code: 73, value: entity.controlPoints.length },
        { code: 74, value: entity.fitPoints.length }
      );
      for (const k of entity.knots) pairs.push({ code: 40, value: k });
      if (entity.weights) {
        for (const w of entity.weights) pairs.push({ code: 41, value: w });
      }
      for (const cp of entity.controlPoints) pushPoint(pairs, 10, cp);
      for (const fp of entity.fitPoints) pushPoint(pairs, 11, fp);
      break;
    }
    case "ELLIPSE": {
      pairs.push({ code: 0, value: "ELLIPSE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbEllipse" });
      pushPoint(pairs, 10, entity.center);
      pushPoint(pairs, 11, entity.majorAxisEndPoint);
      pairs.push(
        { code: 40, value: entity.axisRatio },
        { code: 41, value: entity.startParam },
        { code: 42, value: entity.endParam }
      );
      break;
    }
    case "HATCH": {
      if (entity.rawDxf && entity.rawDxf.length > 0) {
        return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
      }
      pairs.push({ code: 0, value: "HATCH" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbHatch" });
      pairs.push(
        { code: 10, value: 0 },
        { code: 20, value: 0 },
        { code: 30, value: 0 },
        { code: 2, value: entity.patternName || "SOLID" },
        { code: 70, value: entity.solidFill ? 1 : 0 },
        { code: 71, value: 0 },
        { code: 91, value: entity.boundaryLoops.length }
      );
      for (const loop of entity.boundaryLoops) {
        pairs.push({ code: 92, value: 2 }, { code: 72, value: 0 }, { code: 73, value: 1 }, { code: 93, value: loop.length });
        for (const p of loop) {
          pairs.push({ code: 10, value: p.x }, { code: 20, value: p.y });
        }
      }
      pairs.push({ code: 75, value: 0 }, { code: 76, value: 1 });
      break;
    }
    case "SOLID": {
      pairs.push({ code: 0, value: "SOLID" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbTrace" });
      pushPoint(pairs, 10, entity.points[0]);
      pushPoint(pairs, 11, entity.points[1]);
      pushPoint(pairs, 12, entity.points[2]);
      pushPoint(pairs, 13, entity.points[3]);
      break;
    }
    case "3DFACE": {
      pairs.push({ code: 0, value: "3DFACE" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbFace" });
      pushPoint(pairs, 10, entity.vertices[0]);
      pushPoint(pairs, 11, entity.vertices[1]);
      pushPoint(pairs, 12, entity.vertices[2]);
      pushPoint(pairs, 13, entity.vertices[3]);
      break;
    }
    case "TEXT": {
      pairs.push({ code: 0, value: "TEXT" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbText" });
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 40, value: entity.height },
        { code: 1, value: encodeDisplayText(entity.text, 250) },
        { code: 50, value: entity.rotation || 0 },
        { code: 41, value: entity.widthFactor || 1 },
        { code: 51, value: entity.obliqueAngle || 0 },
        { code: 7, value: sanitizeDxfSymbolName(entity.style || "STANDARD", "STANDARD") },
        { code: 72, value: entity.hAlign || 0 }
      );
      if (entity.secondAlignmentPoint || entity.hAlign || entity.vAlign) {
        pushPoint(pairs, 11, entity.secondAlignmentPoint || entity.position);
      }
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbText" });
      if (entity.vAlign) {
        pairs.push({ code: 73, value: entity.vAlign });
      }
      break;
    }
    case "MTEXT": {
      pairs.push({ code: 0, value: "MTEXT" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbMText" });
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 40, value: entity.height },
        { code: 41, value: entity.width || 0 },
        { code: 71, value: entity.attachmentPoint || 1 },
        { code: 72, value: 5 }
      );
      appendMTextValuePairs(pairs, entity.rawText || entity.plainText);
      pairs.push(
        { code: 7, value: sanitizeDxfSymbolName(entity.style || "STANDARD", "STANDARD") },
        { code: 50, value: entity.rotation || 0 }
      );
      break;
    }
    case "ATTRIB":
    case "ATTDEF": {
      pairs.push({ code: 0, value: entity.type });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) {
        pairs.push({ code: 100, value: "AcDbText" });
      }
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 40, value: entity.height },
        { code: 1, value: encodeDisplayText(entity.text, 250) },
        { code: 50, value: entity.rotation || 0 },
        { code: 7, value: sanitizeDxfSymbolName(entity.style || "STANDARD", "STANDARD") }
      );
      if (includeAcDb) {
        pairs.push({
          code: 100,
          value: entity.type === "ATTRIB" ? "AcDbAttribute" : "AcDbAttributeDefinition"
        });
      }
      if (entity.type === "ATTDEF") {
        pairs.push({ code: 3, value: encodeDisplayText(entity.prompt || "", 250) });
      }
      pairs.push({ code: 2, value: sanitizeDxfSymbolName(entity.tag, "TAG") }, { code: 70, value: entity.flags || 0 });
      break;
    }
    case "DIMENSION": {
      pairs.push({ code: 0, value: "DIMENSION" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbDimension" });
      if (entity.blockName) pairs.push({ code: 2, value: sanitizeDxfSymbolName(entity.blockName, "DIM") });
      pushPoint(pairs, 10, entity.defPoint);
      pushPoint(pairs, 11, entity.textMidPoint);
      pairs.push({ code: 70, value: entity.subTypeCode || 0 });
      if (entity.text) pairs.push({ code: 1, value: encodeDisplayText(entity.text, 250) });
      pairs.push({ code: 3, value: sanitizeDxfSymbolName(entity.style || "STANDARD", "STANDARD") });
      if (includeAcDb) {
        pairs.push({ code: 100, value: "AcDbAlignedDimension" });
      }
      if (entity.defPoint2) pushPoint(pairs, 13, entity.defPoint2);
      if (entity.defPoint3) pushPoint(pairs, 14, entity.defPoint3);
      if (entity.defPoint4) pushPoint(pairs, 15, entity.defPoint4);
      if (typeof entity.rotation === "number") pairs.push({ code: 50, value: entity.rotation });
      break;
    }
    case "LEADER":
    case "MLEADER": {
      if (entity.rawDxf && entity.rawDxf.length > 0) {
        return patchRawPairsForUntouchedEntity(entity.rawDxf, entity, handle, allocator, ownerHandle);
      }
      pairs.push({ code: 0, value: entity.type });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbLeader" });
      pairs.push({ code: 71, value: entity.hasArrowhead ? 1 : 0 }, { code: 76, value: entity.vertices.length });
      for (const v of entity.vertices) pushPoint(pairs, 10, v);
      break;
    }
    case "INSERT": {
      pairs.push({ code: 0, value: "INSERT" });
      appendCommonEntityProps(pairs, entity, handle, includeAcDb, ownerHandle);
      if (includeAcDb) pairs.push({ code: 100, value: "AcDbBlockReference" });
      if (entity.attributes && entity.attributes.length > 0) {
        pairs.push({ code: 66, value: 1 });
      }
      pairs.push({ code: 2, value: sanitizeDxfSymbolName(entity.blockName, "BLOCK") });
      pushPoint(pairs, 10, entity.position);
      pairs.push(
        { code: 41, value: entity.scale.x || 1 },
        { code: 42, value: entity.scale.y || 1 },
        { code: 43, value: entity.scale.z || 1 },
        { code: 50, value: entity.rotation || 0 }
      );
      if (entity.columnCount && entity.columnCount > 1) {
        pairs.push({ code: 70, value: entity.columnCount }, { code: 44, value: entity.columnSpacing || 0 });
      }
      if (entity.rowCount && entity.rowCount > 1) {
        pairs.push({ code: 71, value: entity.rowCount }, { code: 45, value: entity.rowSpacing || 0 });
      }
      appendXData(pairs, entity);
      if (entity.attributes && entity.attributes.length > 0) {
        for (const att of entity.attributes) {
          const ah = att.handle || allocator.allocate();
          allocator.register(ah);
          pairs.push({ code: 0, value: "ATTRIB" }, { code: 5, value: ah }, { code: 330, value: handle });
          if (includeAcDb) {
            pairs.push({ code: 100, value: "AcDbEntity" }, { code: 100, value: "AcDbText" });
          }
          pairs.push({ code: 8, value: sanitizeDxfSymbolName(att.layer || entity.layer || "0", "0") });
          pushPoint(pairs, 10, att.position);
          pairs.push(
            { code: 40, value: att.height || 2.5 },
            { code: 1, value: encodeDisplayText(att.text || "", 250) },
            { code: 50, value: att.rotation || 0 },
            { code: 7, value: sanitizeDxfSymbolName(att.style || "STANDARD", "STANDARD") }
          );
          if (includeAcDb) pairs.push({ code: 100, value: "AcDbAttribute" });
          pairs.push({ code: 2, value: sanitizeDxfSymbolName(att.tag || "", "TAG") }, { code: 70, value: 0 });
        }
        pairs.push({ code: 0, value: "SEQEND" }, { code: 5, value: allocator.allocate() }, { code: 330, value: handle });
        if (includeAcDb) {
          pairs.push({ code: 100, value: "AcDbEntity" });
        }
        pairs.push({ code: 8, value: sanitizeDxfSymbolName(entity.layer || "0", "0") });
      }
      return pairs;
    }
  }
  appendXData(pairs, entity);
  return pairs;
}
function serializeBlockToPairs(block, allocator, options) {
  const includeAcDb = options?.includeAcDb ?? true;
  const preferRaw = options?.preferRawIfUntouched ?? true;
  const ownerHandle = options?.ownerHandle;
  const blockHandle = block.handle || allocator.allocate();
  allocator.register(blockHandle);
  const pairs = [];
  const safeBlockName = sanitizeDxfSymbolName(block.name, "BLOCK");
  if (preferRaw && block.rawHeaderPairs && block.rawHeaderPairs.length > 0) {
    pairs.push(
      ...patchTableRawPairs(
        block.rawHeaderPairs,
        5,
        blockHandle,
        {
          2: safeBlockName,
          3: safeBlockName,
          10: block.basePoint?.x ?? 0,
          20: block.basePoint?.y ?? 0,
          30: block.basePoint?.z ?? 0,
          1: block.xrefPath ?? ""
        },
        (existing) => block.isXref || block.xrefPath ? existing | 4 : existing & ~4,
        ownerHandle
      )
    );
  } else {
    pairs.push({ code: 0, value: "BLOCK" }, { code: 5, value: blockHandle });
    if (ownerHandle) {
      pairs.push({ code: 330, value: ownerHandle });
    }
    if (includeAcDb) {
      pairs.push({ code: 100, value: "AcDbEntity" }, { code: 8, value: "0" }, { code: 100, value: "AcDbBlockBegin" });
    } else {
      pairs.push({ code: 8, value: "0" });
    }
    pairs.push(
      { code: 2, value: safeBlockName },
      { code: 70, value: block.isXref || block.xrefPath ? 4 : 0 }
    );
    pushPoint(pairs, 10, block.basePoint || { x: 0, y: 0, z: 0 });
    pairs.push({ code: 3, value: safeBlockName });
    pairs.push({ code: 1, value: block.xrefPath || "" });
  }
  for (const ent of block.entities) {
    pairs.push(
      ...serializeEntityToPairs(ent, allocator, {
        includeAcDb,
        preferRawIfUntouched: preferRaw,
        ownerHandle
      })
    );
  }
  if (preferRaw && block.rawEndblkPairs && block.rawEndblkPairs.length > 0) {
    const existingEndHandle = block.rawEndblkPairs.find((p) => p.code === 5)?.value;
    const endHandle = existingEndHandle ? String(existingEndHandle) : allocator.allocate();
    allocator.register(endHandle);
    pairs.push(...patchTableRawPairs(block.rawEndblkPairs, 5, endHandle, {}, void 0, ownerHandle));
  } else {
    const endHandle = allocator.allocate();
    pairs.push({ code: 0, value: "ENDBLK" }, { code: 5, value: endHandle });
    if (ownerHandle) {
      pairs.push({ code: 330, value: ownerHandle });
    }
    if (includeAcDb) {
      pairs.push({ code: 100, value: "AcDbEntity" }, { code: 8, value: "0" }, { code: 100, value: "AcDbBlockEnd" });
    } else {
      pairs.push({ code: 8, value: "0" });
    }
  }
  return pairs;
}
function splitRawTableRecords(rawPairs, expectedRecordType) {
  const headerPairs = [];
  const records = [];
  let current = null;
  let inRecords = false;
  const flushCurrent = () => {
    if (!current || current.length === 0) return;
    const typeUpper = String(current[0].value).toUpperCase();
    if (typeUpper === expectedRecordType) {
      let name = "";
      let handle;
      for (const p of current) {
        if (p.code === 2 && !name) name = String(p.value).trim();
        else if ((p.code === 5 || p.code === 105) && !handle) handle = String(p.value).trim().toUpperCase();
      }
      records.push({ name, handle, rawPairs: current });
    }
    current = null;
  };
  for (const p of rawPairs) {
    if (p.code === 0) {
      inRecords = true;
      flushCurrent();
      current = [{ code: p.code, value: p.value }];
    } else if (!inRecords) {
      headerPairs.push({ code: p.code, value: p.value });
    } else if (current) {
      current.push({ code: p.code, value: p.value });
    }
  }
  flushCurrent();
  return { headerPairs, records };
}
function buildSymbolTablePairs(tableName, tableHandle, records, includeAcDb) {
  const pairs = [
    { code: 0, value: "TABLE" },
    { code: 2, value: tableName },
    { code: 5, value: tableHandle },
    { code: 330, value: "0" }
  ];
  if (includeAcDb) {
    pairs.push({ code: 100, value: "AcDbSymbolTable" });
  }
  pairs.push({ code: 70, value: records.length });
  for (const rec of records) {
    pairs.push(...rec);
  }
  pairs.push({ code: 0, value: "ENDTAB" });
  return pairs;
}
function collectDocumentAppIds(doc, extraAppIds = ["ACAD", "HACHIHI_NET"]) {
  const seen = /* @__PURE__ */ new Set();
  const ordered = [];
  const addName = (rawName) => {
    const clean2 = sanitizeDxfSymbolName(rawName, "");
    if (!clean2) return;
    const key = clean2.toUpperCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(clean2);
  };
  addName("ACAD");
  for (const appId of extraAppIds) {
    addName(appId);
  }
  const existingAppIdTable = doc.rawSections?.extraTables?.find(
    (t) => t.name.toUpperCase() === "APPID"
  );
  if (existingAppIdTable) {
    const { records } = splitRawTableRecords(existingAppIdTable.rawPairs, "APPID");
    for (const rec of records) {
      if (rec.name) addName(rec.name);
    }
  }
  const scanEntity = (ent) => {
    if (ent.xdata) {
      for (const xd of ent.xdata) {
        if (xd.appName) addName(xd.appName);
      }
    }
    if (ent.rawDxf) {
      for (const p of ent.rawDxf) {
        if (p.code === 1001) addName(String(p.value));
      }
    }
    if (ent.type === "INSERT" && ent.attributes) {
      for (const att of ent.attributes) {
        if (att.rawPairs) {
          for (const p of att.rawPairs) {
            if (p.code === 1001) addName(String(p.value));
          }
        }
      }
    }
  };
  for (const ent of doc.entities || []) {
    scanEntity(ent);
  }
  for (const blk of Object.values(doc.blocks || {})) {
    for (const ent of blk.entities || []) {
      scanEntity(ent);
    }
  }
  return ordered;
}
function buildAppIdTablePairs(doc, allocator, includeAcDb, extraAppIds = ["ACAD", "HACHIHI_NET"]) {
  const existingTable = doc.rawSections?.extraTables?.find(
    (t) => t.name.toUpperCase() === "APPID"
  );
  const tableHandle = existingTable?.handle || allocator.allocate();
  allocator.register(tableHandle);
  const existingByUpper = /* @__PURE__ */ new Map();
  if (existingTable) {
    const { records } = splitRawTableRecords(existingTable.rawPairs, "APPID");
    for (const rec of records) {
      if (rec.name) {
        existingByUpper.set(rec.name.toUpperCase(), rec);
      }
    }
  }
  const appNames = collectDocumentAppIds(doc, extraAppIds);
  const recordPairsList = [];
  for (const appName of appNames) {
    const existing = existingByUpper.get(appName.toUpperCase());
    const recHandle = existing?.handle || allocator.allocate();
    allocator.register(recHandle);
    if (existing?.rawPairs?.length) {
      recordPairsList.push(
        patchTableRawPairs(
          existing.rawPairs,
          5,
          recHandle,
          { 2: appName },
          void 0,
          tableHandle
        )
      );
    } else {
      const pairs = [
        { code: 0, value: "APPID" },
        { code: 5, value: recHandle },
        { code: 330, value: tableHandle }
      ];
      if (includeAcDb) {
        pairs.push(
          { code: 100, value: "AcDbSymbolTableRecord" },
          { code: 100, value: "AcDbRegAppTableRecord" }
        );
      }
      pairs.push({ code: 2, value: appName }, { code: 70, value: 0 });
      recordPairsList.push(pairs);
    }
  }
  return buildSymbolTablePairs("APPID", tableHandle, recordPairsList, includeAcDb);
}
function buildBlockRecordTableAndOwners(doc, allocator, includeAcDb) {
  const existingTable = doc.rawSections?.extraTables?.find(
    (t) => t.name.toUpperCase() === "BLOCK_RECORD"
  );
  const tableHandle = existingTable?.handle || allocator.allocate();
  allocator.register(tableHandle);
  const existingByUpper = /* @__PURE__ */ new Map();
  const existingOrder = [];
  if (existingTable) {
    const { records } = splitRawTableRecords(existingTable.rawPairs, "BLOCK_RECORD");
    for (const rec of records) {
      if (rec.name) {
        const up = rec.name.toUpperCase();
        existingByUpper.set(up, rec);
        existingOrder.push(rec.name);
      }
    }
  }
  const seenUpper = /* @__PURE__ */ new Set();
  const orderedBlockNames = [];
  const addBlockName = (rawName) => {
    const safe = sanitizeDxfSymbolName(rawName, "BLOCK");
    const up = safe.toUpperCase();
    if (seenUpper.has(up)) return;
    seenUpper.add(up);
    orderedBlockNames.push(safe);
  };
  addBlockName("*Model_Space");
  addBlockName("*Paper_Space");
  for (const blk of Object.values(doc.blocks || {})) {
    addBlockName(blk.name);
  }
  for (const name of existingOrder) {
    addBlockName(name);
  }
  const blockOwnerHandles = /* @__PURE__ */ new Map();
  const recordPairsList = [];
  for (const blockName of orderedBlockNames) {
    const upper = blockName.toUpperCase();
    const existing = existingByUpper.get(upper);
    const recHandle = existing?.handle || allocator.allocate();
    allocator.register(recHandle);
    blockOwnerHandles.set(upper, recHandle);
    if (existing?.rawPairs?.length) {
      recordPairsList.push(
        patchTableRawPairs(
          existing.rawPairs,
          5,
          recHandle,
          { 2: blockName },
          void 0,
          tableHandle
        )
      );
    } else {
      const pairs = [
        { code: 0, value: "BLOCK_RECORD" },
        { code: 5, value: recHandle },
        { code: 330, value: tableHandle }
      ];
      if (includeAcDb) {
        pairs.push(
          { code: 100, value: "AcDbSymbolTableRecord" },
          { code: 100, value: "AcDbBlockTableRecord" }
        );
      }
      pairs.push({ code: 2, value: blockName });
      recordPairsList.push(pairs);
    }
  }
  return {
    blockRecordTablePairs: buildSymbolTablePairs("BLOCK_RECORD", tableHandle, recordPairsList, includeAcDb),
    modelSpaceOwnerHandle: blockOwnerHandles.get("*MODEL_SPACE"),
    paperSpaceOwnerHandle: blockOwnerHandles.get("*PAPER_SPACE"),
    blockOwnerHandles
  };
}
function serializeExtraTableWithOwners(tbl, allocator, includeAcDb) {
  const tableHandle = tbl.handle || allocator.allocate();
  allocator.register(tableHandle);
  const { headerPairs, records } = splitRawTableRecords(tbl.rawPairs, tbl.name.toUpperCase());
  const patchedHeader = [
    { code: 0, value: "TABLE" },
    { code: 2, value: tbl.name }
  ];
  let hasTableHandle = false;
  let hasTableOwner = false;
  for (const p of headerPairs) {
    if (p.code === 5) {
      patchedHeader.push({ code: 5, value: tableHandle });
      hasTableHandle = true;
    } else if (p.code === 330) {
      patchedHeader.push({ code: 330, value: "0" });
      hasTableOwner = true;
    } else {
      patchedHeader.push({ code: p.code, value: p.value });
    }
  }
  if (!hasTableHandle) {
    patchedHeader.splice(2, 0, { code: 5, value: tableHandle });
  }
  if (!hasTableOwner) {
    const hIdx = patchedHeader.findIndex((p) => p.code === 5);
    patchedHeader.splice(hIdx >= 0 ? hIdx + 1 : 2, 0, { code: 330, value: "0" });
  }
  if (includeAcDb && !patchedHeader.some((p) => p.code === 100)) {
    const h70 = patchedHeader.findIndex((p) => p.code === 70);
    patchedHeader.splice(h70 >= 0 ? h70 : patchedHeader.length, 0, {
      code: 100,
      value: "AcDbSymbolTable"
    });
  }
  const out = [...patchedHeader];
  for (const rec of records) {
    let recPairs = rec.rawPairs.map((p) => ({ code: p.code, value: p.value }));
    const recHandle = rec.handle || allocator.allocate();
    allocator.register(recHandle);
    if (!rec.handle && recPairs.length > 0) {
      recPairs.splice(1, 0, { code: 5, value: recHandle });
    }
    recPairs = ensureOwnerInRecordPairs(recPairs, tableHandle, 5);
    out.push(...recPairs);
  }
  out.push({ code: 0, value: "ENDTAB" });
  return out;
}
function serializeDocumentBlocksSection(doc, allocator, includeAcDb, preferRawIfUntouched, blockOwnerHandles, modelSpaceOwnerHandle, paperSpaceOwnerHandle) {
  const pairs = [{ code: 0, value: "SECTION" }, { code: 2, value: "BLOCKS" }];
  const blocksList = Object.values(doc.blocks || {});
  const hasModelSpace = blocksList.some((b) => b.name.toUpperCase() === "*MODEL_SPACE");
  const hasPaperSpace = blocksList.some((b) => b.name.toUpperCase() === "*PAPER_SPACE");
  if (!hasModelSpace) {
    pairs.push(
      ...serializeBlockToPairs(
        {
          id: "blk_model_space",
          name: "*Model_Space",
          basePoint: { x: 0, y: 0, z: 0 },
          entities: []
        },
        allocator,
        { includeAcDb, preferRawIfUntouched: false, ownerHandle: modelSpaceOwnerHandle }
      )
    );
  }
  if (!hasPaperSpace) {
    pairs.push(
      ...serializeBlockToPairs(
        {
          id: "blk_paper_space",
          name: "*Paper_Space",
          basePoint: { x: 0, y: 0, z: 0 },
          entities: [],
          isPaperSpace: true
        },
        allocator,
        { includeAcDb, preferRawIfUntouched: false, ownerHandle: paperSpaceOwnerHandle }
      )
    );
  }
  for (const block of blocksList) {
    const safeUpper = sanitizeDxfSymbolName(block.name, "BLOCK").toUpperCase();
    const ownerHandle = blockOwnerHandles.get(block.name.toUpperCase()) ?? blockOwnerHandles.get(safeUpper) ?? modelSpaceOwnerHandle;
    pairs.push(
      ...serializeBlockToPairs(block, allocator, {
        includeAcDb,
        preferRawIfUntouched,
        ownerHandle
      })
    );
  }
  pairs.push({ code: 0, value: "ENDSEC" });
  return pairs;
}
function computeMaxHandleFromPairs(pairs) {
  let maxHandle = 0;
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i];
    if (p.code === 9 && String(p.value).trim() === "$HANDSEED") {
      i += 1;
      continue;
    }
    if (p.code === 5 || p.code === 105) {
      const parsed = parseInt(String(p.value).trim(), 16);
      if (Number.isFinite(parsed) && parsed > maxHandle) {
        maxHandle = parsed;
      }
    }
  }
  return maxHandle;
}
var EMITTED_HEADER_VARS;
var init_CADSerializer = __esm({
  "src/cad/export/CADSerializer.ts"() {
    init_CADTextEncoding();
    EMITTED_HEADER_VARS = /* @__PURE__ */ new Set([
      "$ACADVER",
      "$DWGCODEPAGE",
      "$INSUNITS",
      "$MEASUREMENT",
      "$LUNITS",
      "$DIMSCALE",
      "$LTSCALE",
      "$TEXTSIZE",
      "$CLAYER",
      "$INSBASE",
      "$EXTMIN",
      "$EXTMAX",
      "$LIMMIN",
      "$LIMMAX",
      "$UCSORG",
      "$UCSXDIR",
      "$UCSYDIR",
      "$HANDSEED"
    ]);
  }
});

// src/cad/core/CADTransform.ts
function multiplyAffine2D(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
  ];
}
function createTranslation2D(tx, ty) {
  return [1, 0, 0, 1, tx, ty];
}
function createRotation2D(angleDeg) {
  const rad = angleDeg * Math.PI / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [cos, sin, -sin, cos, 0, 0];
}
function createScale2D(sx, sy) {
  return [sx, 0, 0, sy, 0, 0];
}
function applyAffine2D(m, pt) {
  return {
    x: m[0] * pt.x + m[2] * pt.y + m[4],
    y: m[1] * pt.x + m[3] * pt.y + m[5]
  };
}
function buildInsertTransform2D(position, scale, rotationDeg, basePoint = { x: 0, y: 0 }) {
  const tPos = createTranslation2D(position.x, position.y);
  const r = createRotation2D(rotationDeg || 0);
  const s = createScale2D(
    Number.isFinite(scale.x) && scale.x !== 0 ? scale.x : 1,
    Number.isFinite(scale.y) && scale.y !== 0 ? scale.y : 1
  );
  const tBase = createTranslation2D(-basePoint.x, -basePoint.y);
  return multiplyAffine2D(multiplyAffine2D(multiplyAffine2D(tPos, r), s), tBase);
}
function decomposeAffine2D(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  const scaleX = Math.hypot(m[0], m[1]) || 1;
  const scaleY = (Math.hypot(m[2], m[3]) || 1) * (det < 0 ? -1 : 1);
  const rotationDeg = Math.atan2(m[1], m[0]) * 180 / Math.PI;
  return {
    tx: m[4],
    ty: m[5],
    scaleX,
    scaleY,
    rotationDeg,
    hasNegativeFlip: det < 0
  };
}
var IDENTITY_2D;
var init_CADTransform = __esm({
  "src/cad/core/CADTransform.ts"() {
    IDENTITY_2D = [1, 0, 0, 1, 0, 0];
  }
});

// src/cad/geometry/CADCurve.ts
function normalizeAngleDeg(deg) {
  let res = deg % 360;
  if (res < 0) res += 360;
  return res;
}
function tessellateArc(center, radius, startDeg, endDeg, segmentsPerFullCircle = 48) {
  if (!(radius > 0)) return [{ x: center.x, y: center.y }];
  const s = normalizeAngleDeg(startDeg);
  const e = normalizeAngleDeg(endDeg);
  let sweep = e - s;
  if (sweep <= 0) sweep += 360;
  const count = Math.max(4, Math.ceil(sweep / 360 * segmentsPerFullCircle));
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const aRad = (s + sweep * i / count) * Math.PI / 180;
    pts.push({
      x: center.x + radius * Math.cos(aRad),
      y: center.y + radius * Math.sin(aRad)
    });
  }
  return pts;
}
function tessellateBulgeSegment(p1, p2, bulge, maxChordSegments = 24) {
  if (!Number.isFinite(bulge) || Math.abs(bulge) < 1e-6) {
    return [p1, p2];
  }
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 1e-8) return [p1];
  const theta = 4 * Math.atan(bulge);
  const sinHalf = Math.sin(Math.abs(theta) / 2);
  if (sinHalf < 1e-8) return [p1, p2];
  const radius = chord / (2 * sinHalf);
  const sagitta = Math.abs(bulge) * (chord / 2);
  const distToCenter = radius - sagitta;
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;
  const ux = dx / chord;
  const uy = dy / chord;
  const nx = -uy;
  const ny = ux;
  const sign = bulge > 0 ? Math.abs(theta) <= Math.PI ? 1 : -1 : Math.abs(theta) <= Math.PI ? -1 : 1;
  const cx = midX + sign * nx * distToCenter;
  const cy = midY + sign * ny * distToCenter;
  const startAngle = Math.atan2(p1.y - cy, p1.x - cx);
  const steps = Math.max(3, Math.min(maxChordSegments, Math.ceil(Math.abs(theta) / (Math.PI * 2) * 36)));
  const pts = [p1];
  for (let i = 1; i < steps; i++) {
    const a = startAngle + theta * i / steps;
    pts.push({
      x: cx + radius * Math.cos(a),
      y: cy + radius * Math.sin(a)
    });
  }
  pts.push(p2);
  return pts;
}
function tessellatePolyline(vertices, closed, segmentsPerBulge = 20) {
  if (vertices.length === 0) return [];
  if (vertices.length === 1) return [{ x: vertices[0].x, y: vertices[0].y }];
  const out = [];
  const segCount = closed ? vertices.length : vertices.length - 1;
  for (let i = 0; i < segCount; i++) {
    const v1 = vertices[i];
    const v2 = vertices[(i + 1) % vertices.length];
    const bulge = v1.bulge ?? 0;
    const pts = tessellateBulgeSegment({ x: v1.x, y: v1.y }, { x: v2.x, y: v2.y }, bulge, segmentsPerBulge);
    for (let j = 0; j < pts.length; j++) {
      if (i > 0 && j === 0) continue;
      out.push(pts[j]);
    }
  }
  return out;
}
function tessellateEllipse(entity, segments = 48) {
  const cx = entity.center.x;
  const cy = entity.center.y;
  const mx = entity.majorAxisEndPoint.x;
  const my = entity.majorAxisEndPoint.y;
  const majorLen = Math.hypot(mx, my);
  if (majorLen < 1e-8) return [{ x: cx, y: cy }];
  const angle = Math.atan2(my, mx);
  const minorLen = majorLen * (entity.axisRatio || 1);
  const cosRot = Math.cos(angle);
  const sinRot = Math.sin(angle);
  let start = entity.startParam ?? 0;
  let end = entity.endParam ?? Math.PI * 2;
  if (end <= start) end += Math.PI * 2;
  const sweep = Math.min(Math.PI * 2, end - start);
  const steps = Math.max(8, Math.ceil(sweep / (Math.PI * 2) * segments));
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = start + sweep * i / steps;
    const lx = majorLen * Math.cos(t);
    const ly = minorLen * Math.sin(t);
    pts.push({
      x: cx + lx * cosRot - ly * sinRot,
      y: cy + lx * sinRot + ly * cosRot
    });
  }
  return pts;
}
function tessellateSpline(entity, samples = 48) {
  const ctrl = entity.controlPoints;
  if (!ctrl || ctrl.length === 0) {
    return (entity.fitPoints || []).map((p) => ({ x: p.x, y: p.y }));
  }
  if (ctrl.length <= 2) {
    return ctrl.map((p) => ({ x: p.x, y: p.y }));
  }
  const degree = Math.max(1, Math.min(entity.degree || 3, ctrl.length - 1));
  const n = ctrl.length - 1;
  let knots = entity.knots;
  const expectedKnots = n + degree + 2;
  if (!knots || knots.length < expectedKnots) {
    knots = [];
    for (let i = 0; i < expectedKnots; i++) {
      if (i <= degree) knots.push(0);
      else if (i >= expectedKnots - degree - 1) knots.push(n - degree + 1);
      else knots.push(i - degree);
    }
  }
  const uMin = knots[degree];
  const uMax = knots[n + 1];
  if (!(uMax > uMin)) {
    return ctrl.map((p) => ({ x: p.x, y: p.y }));
  }
  const evaluateAt = (u) => {
    const clampedU = Math.min(uMax - 1e-9, Math.max(uMin, u));
    let k = degree;
    for (let i = degree; i <= n; i++) {
      if (clampedU >= knots[i] && clampedU < knots[i + 1]) {
        k = i;
        break;
      }
    }
    const d = [];
    for (let j = 0; j <= degree; j++) {
      const idx = Math.max(0, Math.min(n, k - degree + j));
      const p = ctrl[idx];
      const w = entity.weights?.[idx] ?? 1;
      d.push({ x: p.x * w, y: p.y * w, z: p.z * w, w });
    }
    for (let r = 1; r <= degree; r++) {
      for (let j = degree; j >= r; j--) {
        const leftIdx = k - degree + j;
        const rightIdx = k + 1 + j - r;
        const denom = knots[rightIdx] - knots[leftIdx];
        const alpha = denom > 1e-10 ? (clampedU - knots[leftIdx]) / denom : 0;
        d[j] = {
          x: (1 - alpha) * d[j - 1].x + alpha * d[j].x,
          y: (1 - alpha) * d[j - 1].y + alpha * d[j].y,
          z: (1 - alpha) * d[j - 1].z + alpha * d[j].z,
          w: (1 - alpha) * d[j - 1].w + alpha * d[j].w
        };
      }
    }
    const res = d[degree];
    const invW = Math.abs(res.w) > 1e-9 ? 1 / res.w : 1;
    return { x: res.x * invW, y: res.y * invW };
  };
  const pts = [];
  const stepCount = Math.max(16, Math.min(160, samples));
  for (let i = 0; i <= stepCount; i++) {
    const u = uMin + (uMax - uMin) * i / stepCount;
    pts.push(evaluateAt(u));
  }
  if (entity.closed && pts.length > 2) {
    pts.push({ ...pts[0] });
  }
  return pts;
}
function decodeAutoCadText(rawText) {
  if (!rawText) return "";
  return rawText.replace(/\\U\+([0-9A-Fa-f]{4})/gi, (_m, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCharCode(code) : _m;
  }).replace(/%%[dD]/g, "\xB0").replace(/%%[pP]/g, "\xB1").replace(/%%[cC]/g, "\u2205").replace(/%%[uUoO]/g, "");
}
function stripMTextFormatting(rawText) {
  if (!rawText) return "";
  let text = rawText.replace(/\\P/g, "\n").replace(/\\~/g, " ").replace(/\\\{/g, "__LBRACE__").replace(/\\\}/g, "__RBRACE__").replace(/\\\\/g, "__BSLASH__");
  text = text.replace(/\\U\+([0-9A-Fa-f]{4})/gi, (_m, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCharCode(code) : _m;
  });
  text = text.replace(/\\[fFCcHhWwQqTtAa]\s*[^;{}]*;/g, "");
  text = text.replace(/\\S([^;{}]*);/g, (_m, frac) => frac.replace("^", "/").replace("#", "/"));
  text = text.replace(/\\[LlOoKk]/g, "");
  text = text.replace(/[{}]/g, "");
  text = text.replace(/%%[dD]/g, "\xB0").replace(/%%[pP]/g, "\xB1").replace(/%%[cC]/g, "\u2205").replace(/%%[uUoO]/g, "");
  return text.replace(/__LBRACE__/g, "{").replace(/__RBRACE__/g, "}").replace(/__BSLASH__/g, "\\").trim();
}
var init_CADCurve = __esm({
  "src/cad/geometry/CADCurve.ts"() {
  }
});

// src/cad/geometry/CADBounds.ts
var CADBounds_exports = {};
__export(CADBounds_exports, {
  areExtentsSignificantlyDifferent: () => areExtentsSignificantlyDifferent,
  boundsContainedIn: () => boundsContainedIn,
  boundsIntersect: () => boundsIntersect,
  computeEntitiesBoundingBox: () => computeEntitiesBoundingBox,
  computeEntityBounds2D: () => computeEntityBounds2D,
  computeSmartFitExtents: () => computeSmartFitExtents,
  emptyBounds: () => emptyBounds,
  expandBoundsPoint: () => expandBoundsPoint,
  isValidBounds: () => isValidBounds,
  mergeBounds: () => mergeBounds,
  recomputeDocumentExtents: () => recomputeDocumentExtents
});
function emptyBounds() {
  return {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity
  };
}
function isValidBounds(b) {
  return Boolean(
    b && Number.isFinite(b.minX) && Number.isFinite(b.minY) && Number.isFinite(b.maxX) && Number.isFinite(b.maxY)
  );
}
function expandBoundsPoint(b, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  if (x < b.minX) b.minX = x;
  if (y < b.minY) b.minY = y;
  if (x > b.maxX) b.maxX = x;
  if (y > b.maxY) b.maxY = y;
}
function mergeBounds(a, b) {
  if (!isValidBounds(a)) return { ...b };
  if (!isValidBounds(b)) return { ...a };
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY)
  };
}
function boundsIntersect(a, b) {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
}
function boundsContainedIn(inner, outer) {
  return inner.minX >= outer.minX && inner.minY >= outer.minY && inner.maxX <= outer.maxX && inner.maxY <= outer.maxY;
}
function expandTransformedPoints(b, pts, m) {
  for (const p of pts) {
    const tp = applyAffine2D(m, p);
    expandBoundsPoint(b, tp.x, tp.y);
  }
}
function computeEntityBounds2D(entity, blocks, transform = IDENTITY_2D, depth = 0, visitingBlocks) {
  const b = emptyBounds();
  switch (entity.type) {
    case "LINE":
      expandTransformedPoints(b, [entity.start, entity.end], transform);
      break;
    case "POINT":
      expandTransformedPoints(b, [entity.position], transform);
      break;
    case "CIRCLE": {
      const r = Math.max(0, entity.radius);
      const pts = [
        { x: entity.center.x - r, y: entity.center.y - r },
        { x: entity.center.x + r, y: entity.center.y - r },
        { x: entity.center.x + r, y: entity.center.y + r },
        { x: entity.center.x - r, y: entity.center.y + r }
      ];
      expandTransformedPoints(b, pts, transform);
      break;
    }
    case "ARC": {
      const pts = tessellateArc(entity.center, entity.radius, entity.startAngle, entity.endAngle, 24);
      expandTransformedPoints(b, pts, transform);
      break;
    }
    case "LWPOLYLINE":
    case "POLYLINE": {
      const pts = tessellatePolyline(entity.vertices, entity.closed, 12);
      expandTransformedPoints(b, pts, transform);
      break;
    }
    case "SPLINE": {
      const pts = tessellateSpline(entity, 32);
      expandTransformedPoints(b, pts, transform);
      break;
    }
    case "ELLIPSE": {
      const pts = tessellateEllipse(entity, 32);
      expandTransformedPoints(b, pts, transform);
      break;
    }
    case "HATCH": {
      for (const loop of entity.boundaryLoops) {
        expandTransformedPoints(b, loop, transform);
      }
      break;
    }
    case "SOLID": {
      expandTransformedPoints(b, entity.points, transform);
      break;
    }
    case "3DFACE": {
      expandTransformedPoints(b, entity.vertices, transform);
      break;
    }
    case "TEXT":
    case "ATTRIB":
    case "ATTDEF": {
      const h = Math.max(1, entity.height || 2.5);
      const len = Math.max(1, (entity.text || " ").length);
      const w = len * h * 0.65 * (entity.type === "TEXT" ? entity.widthFactor || 1 : 1);
      const rad = (entity.rotation || 0) * Math.PI / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const p0 = entity.position;
      let minLx = 0;
      let maxLx = w;
      if (entity.type === "TEXT") {
        if (entity.hAlign === 1 || entity.hAlign === 4) {
          minLx = -w / 2;
          maxLx = w / 2;
        } else if (entity.hAlign === 2) {
          minLx = -w;
          maxLx = 0;
        }
      }
      expandTransformedPoints(
        b,
        [
          { x: p0.x + minLx * c, y: p0.y + minLx * s },
          { x: p0.x + maxLx * c, y: p0.y + maxLx * s },
          { x: p0.x + minLx * c - h * s, y: p0.y + minLx * s + h * c },
          { x: p0.x + maxLx * c - h * s, y: p0.y + maxLx * s + h * c }
        ],
        transform
      );
      break;
    }
    case "MTEXT": {
      const h = Math.max(1, entity.height || 2.5);
      const lines = (entity.plainText || " ").split("\n");
      const maxChars = lines.reduce((m, l) => Math.max(m, l.length), 1);
      const w = entity.width > 0 ? entity.width : maxChars * h * 0.65;
      const totalH = lines.length * h * 1.35;
      const rad = (entity.rotation || 0) * Math.PI / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const p0 = entity.position;
      const att = entity.attachmentPoint || 1;
      const col = (att - 1) % 3;
      const row = Math.floor((att - 1) / 3);
      const minLx = col === 0 ? 0 : col === 1 ? -w / 2 : -w;
      const maxLx = minLx + w;
      const maxLy = row === 0 ? 0 : row === 1 ? totalH / 2 : totalH;
      const minLy = maxLy - totalH;
      expandTransformedPoints(
        b,
        [
          { x: p0.x + minLx * c - minLy * s, y: p0.y + minLx * s + minLy * c },
          { x: p0.x + maxLx * c - minLy * s, y: p0.y + maxLx * s + minLy * c },
          { x: p0.x + minLx * c - maxLy * s, y: p0.y + minLx * s + maxLy * c },
          { x: p0.x + maxLx * c - maxLy * s, y: p0.y + maxLx * s + maxLy * c }
        ],
        transform
      );
      break;
    }
    case "DIMENSION": {
      const anchorPts = [];
      if (entity.defPoint2) anchorPts.push(entity.defPoint2);
      if (entity.defPoint3) anchorPts.push(entity.defPoint3);
      if (entity.defPoint4) anchorPts.push(entity.defPoint4);
      const isNearOrigin = (pt) => Math.hypot(pt.x, pt.y) < 1e-3;
      const anchorBounds = emptyBounds();
      for (const ap of anchorPts) expandBoundsPoint(anchorBounds, ap.x, ap.y);
      const skipOriginDefPoint = isValidBounds(anchorBounds) && isNearOrigin(entity.defPoint) && Math.hypot(
        (anchorBounds.minX + anchorBounds.maxX) / 2,
        (anchorBounds.minY + anchorBounds.maxY) / 2
      ) > 250;
      const pts = [];
      if (!skipOriginDefPoint) pts.push(entity.defPoint);
      if (!(isNearOrigin(entity.textMidPoint) && skipOriginDefPoint)) {
        pts.push(entity.textMidPoint);
      }
      pts.push(...anchorPts);
      expandTransformedPoints(b, pts, transform);
      break;
    }
    case "LEADER":
    case "MLEADER": {
      expandTransformedPoints(b, entity.vertices, transform);
      break;
    }
    case "INSERT": {
      expandTransformedPoints(b, [entity.position], transform);
      if (blocks && depth < 32) {
        const blk = blocks[entity.blockName];
        const stack = visitingBlocks || /* @__PURE__ */ new Set();
        if (blk && !stack.has(entity.blockName)) {
          stack.add(entity.blockName);
          const mLocal = buildInsertTransform2D(
            entity.position,
            entity.scale,
            entity.rotation,
            blk.basePoint
          );
          const combined = [
            transform[0] * mLocal[0] + transform[2] * mLocal[1],
            transform[1] * mLocal[0] + transform[3] * mLocal[1],
            transform[0] * mLocal[2] + transform[2] * mLocal[3],
            transform[1] * mLocal[2] + transform[3] * mLocal[3],
            transform[0] * mLocal[4] + transform[2] * mLocal[5] + transform[4],
            transform[1] * mLocal[4] + transform[3] * mLocal[5] + transform[5]
          ];
          for (const sub of blk.entities) {
            const subB = computeEntityBounds2D(sub, blocks, combined, depth + 1, stack);
            if (isValidBounds(subB)) {
              expandBoundsPoint(b, subB.minX, subB.minY);
              expandBoundsPoint(b, subB.maxX, subB.maxY);
            }
          }
          stack.delete(entity.blockName);
        }
      }
      if (entity.attributes) {
        for (const att of entity.attributes) {
          expandTransformedPoints(b, [att.position], transform);
        }
      }
      break;
    }
    case "UNKNOWN": {
      if (entity.dxfType === "VIEWPORT" && entity.previewPoint && entity.rawDxf) {
        const w = Number(entity.rawDxf.find((p) => p.code === 40)?.value) || 0;
        const h = Number(entity.rawDxf.find((p) => p.code === 41)?.value) || 0;
        if (w > 0 && h > 0) {
          expandTransformedPoints(
            b,
            [
              { x: entity.previewPoint.x - w / 2, y: entity.previewPoint.y - h / 2 },
              { x: entity.previewPoint.x + w / 2, y: entity.previewPoint.y + h / 2 }
            ],
            transform
          );
          break;
        }
      }
      if (entity.previewPoint) {
        expandTransformedPoints(b, [entity.previewPoint], transform);
      }
      break;
    }
  }
  return b;
}
function recomputeDocumentExtents(doc) {
  let acc = emptyBounds();
  for (const ent of doc.entities) {
    const eb = computeEntityBounds2D(ent, doc.blocks);
    ent.bounds = isValidBounds(eb) ? eb : void 0;
    if (isValidBounds(eb)) {
      acc = mergeBounds(acc, eb);
    }
  }
  if (!isValidBounds(acc)) {
    return { minX: 0, minY: 0, maxX: 1e4, maxY: 8e3 };
  }
  return acc;
}
function computeEntitiesBoundingBox(entities, blocks) {
  let acc = emptyBounds();
  for (const ent of entities) {
    const eb = computeEntityBounds2D(ent, blocks);
    if (isValidBounds(eb)) {
      acc = mergeBounds(acc, eb);
    }
  }
  if (!isValidBounds(acc)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  return acc;
}
function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * Math.max(0, Math.min(1, q));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  const frac = pos - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}
function computeSmartFitExtents(doc, options) {
  const excludeOutliers = options?.excludeOutliers !== false;
  const targetSpace = options?.space ?? "model";
  let candidates = doc.entities.filter(
    (e) => e.visible !== false && (targetSpace === "paper" ? e.space === "paper" : e.space !== "paper") && isCADLayerVisible(doc, e.layer)
  );
  if (candidates.length === 0 && targetSpace === "model") {
    candidates = doc.entities.filter(
      (e) => e.visible !== false && isCADLayerVisible(doc, e.layer)
    );
  }
  if (candidates.length === 0) {
    candidates = doc.entities.filter(
      (e) => targetSpace === "paper" ? e.space === "paper" : true
    );
  }
  const boxes = [];
  let visibleRaw = emptyBounds();
  for (const ent of candidates) {
    const eb = ent.bounds && isValidBounds(ent.bounds) ? ent.bounds : computeEntityBounds2D(ent, doc.blocks);
    if (!isValidBounds(eb)) continue;
    boxes.push(eb);
    visibleRaw = mergeBounds(visibleRaw, eb);
  }
  if (!isValidBounds(visibleRaw)) {
    return isValidBounds(doc.extents) ? { ...doc.extents } : { minX: 0, minY: 0, maxX: 1e4, maxY: 8e3 };
  }
  if (!excludeOutliers || boxes.length < 6) {
    return visibleRaw;
  }
  const cxs = boxes.map((b) => (b.minX + b.maxX) / 2).sort((a, b) => a - b);
  const cys = boxes.map((b) => (b.minY + b.maxY) / 2).sort((a, b) => a - b);
  const q05X = quantile(cxs, 0.05);
  const q95X = quantile(cxs, 0.95);
  const q25X = quantile(cxs, 0.25);
  const q75X = quantile(cxs, 0.75);
  const q05Y = quantile(cys, 0.05);
  const q95Y = quantile(cys, 0.95);
  const q25Y = quantile(cys, 0.25);
  const q75Y = quantile(cys, 0.75);
  const coreSpanX = Math.max(1e-3, q95X - q05X, (q75X - q25X) * 1.5);
  const coreSpanY = Math.max(1e-3, q95Y - q05Y, (q75Y - q25Y) * 1.5);
  const coreSize = Math.max(coreSpanX, coreSpanY, 1);
  const marginX = Math.max(coreSpanX * 2.5, coreSize * 2);
  const marginY = Math.max(coreSpanY * 2.5, coreSize * 2);
  const maxEntitySpan = coreSize * 6;
  let cluster = emptyBounds();
  let kept = 0;
  for (const eb of boxes) {
    const cx = (eb.minX + eb.maxX) / 2;
    const cy = (eb.minY + eb.maxY) / 2;
    const span = Math.max(eb.maxX - eb.minX, eb.maxY - eb.minY);
    if (span <= maxEntitySpan && cx >= q05X - marginX && cx <= q95X + marginX && cy >= q05Y - marginY && cy <= q95Y + marginY && eb.minX >= q05X - marginX * 1.6 && eb.maxX <= q95X + marginX * 1.6 && eb.minY >= q05Y - marginY * 1.6 && eb.maxY <= q95Y + marginY * 1.6) {
      cluster = mergeBounds(cluster, eb);
      kept++;
    }
  }
  if (kept >= Math.max(3, Math.floor(boxes.length * 0.85)) && isValidBounds(cluster)) {
    const visW = Math.max(1e-3, visibleRaw.maxX - visibleRaw.minX);
    const visH = Math.max(1e-3, visibleRaw.maxY - visibleRaw.minY);
    const clusW = Math.max(1e-3, cluster.maxX - cluster.minX);
    const clusH = Math.max(1e-3, cluster.maxY - cluster.minY);
    if (clusW < visW * 0.5 || clusH < visH * 0.5) {
      return cluster;
    }
  }
  return visibleRaw;
}
function areExtentsSignificantlyDifferent(a, b) {
  if (!isValidBounds(a) || !isValidBounds(b)) return false;
  const wa = Math.max(1e-3, a.maxX - a.minX);
  const ha = Math.max(1e-3, a.maxY - a.minY);
  const wb = Math.max(1e-3, b.maxX - b.minX);
  const hb = Math.max(1e-3, b.maxY - b.minY);
  const ratioW = Math.max(wa / wb, wb / wa);
  const ratioH = Math.max(ha / hb, hb / ha);
  return ratioW > 1.6 || ratioH > 1.6;
}
var init_CADBounds = __esm({
  "src/cad/geometry/CADBounds.ts"() {
    init_CADDocument();
    init_CADTransform();
    init_CADCurve();
  }
});

// src/cad/export/DXFRoundTripWriter.ts
function writeRoundTripDxf(doc) {
  const hasAnyRawSection = Boolean(
    doc.metadata.hasRawRoundTripData || doc.rawSections?.classes?.length || doc.rawSections?.objects?.length || doc.rawSections?.thumbnail?.length || doc.rawSections?.extraTables?.length
  );
  if (!hasAnyRawSection) {
    return writeCleanDxf(doc);
  }
  const allocator = new CADHandleAllocator(doc);
  const acadVer = doc.header.$ACADVER || "AC1015";
  const includeAcDb = acadVer !== "AC1009" && acadVer !== "AC1006";
  const updatedExtents = recomputeDocumentExtents(doc);
  const ltypeTableHandle = allocator.allocate();
  const layerTableHandle = allocator.allocate();
  const styleTableHandle = allocator.allocate();
  const dimstyleTableHandle = allocator.allocate();
  const ltypes = Object.values(doc.lineTypes).map(
    (lt) => serializeLineTypeToPairs(lt, allocator, includeAcDb, ltypeTableHandle)
  );
  const layers = Object.values(doc.layers).map(
    (l) => serializeLayerToPairs(l, allocator, includeAcDb, layerTableHandle)
  );
  const styles = Object.values(doc.textStyles).map(
    (s) => serializeTextStyleToPairs(s, allocator, includeAcDb, styleTableHandle)
  );
  const dimstyles = Object.values(doc.dimStyles).map(
    (d) => serializeDimStyleToPairs(d, allocator, includeAcDb, dimstyleTableHandle)
  );
  const appIdTablePairs = buildAppIdTablePairs(doc, allocator, includeAcDb);
  const {
    blockRecordTablePairs,
    modelSpaceOwnerHandle,
    paperSpaceOwnerHandle,
    blockOwnerHandles
  } = buildBlockRecordTableAndOwners(doc, allocator, includeAcDb);
  const coreAndHandledNames = /* @__PURE__ */ new Set([
    "LTYPE",
    "LAYER",
    "STYLE",
    "DIMSTYLE",
    "APPID",
    "BLOCK_RECORD"
  ]);
  const extraTablePairs = [];
  for (const tbl of doc.rawSections?.extraTables || []) {
    if (!tbl.name || coreAndHandledNames.has(tbl.name.toUpperCase())) continue;
    extraTablePairs.push(...serializeExtraTableWithOwners(tbl, allocator, includeAcDb));
  }
  const tableSectionPairs = [
    { code: 0, value: "SECTION" },
    { code: 2, value: "TABLES" },
    ...buildSymbolTablePairs("LTYPE", ltypeTableHandle, ltypes, includeAcDb),
    ...buildSymbolTablePairs("LAYER", layerTableHandle, layers, includeAcDb),
    ...buildSymbolTablePairs("STYLE", styleTableHandle, styles, includeAcDb),
    ...appIdTablePairs,
    ...buildSymbolTablePairs("DIMSTYLE", dimstyleTableHandle, dimstyles, includeAcDb),
    ...blockRecordTablePairs,
    ...extraTablePairs,
    { code: 0, value: "ENDSEC" }
  ];
  const blockSectionPairs = serializeDocumentBlocksSection(
    doc,
    allocator,
    includeAcDb,
    true,
    blockOwnerHandles,
    modelSpaceOwnerHandle,
    paperSpaceOwnerHandle
  );
  const entitySectionPairs = [{ code: 0, value: "SECTION" }, { code: 2, value: "ENTITIES" }];
  for (const entity of doc.entities) {
    entitySectionPairs.push(
      ...serializeEntityToPairs(entity, allocator, {
        includeAcDb,
        preferRawIfUntouched: true,
        ownerHandle: entity.space === "paper" ? paperSpaceOwnerHandle : modelSpaceOwnerHandle
      })
    );
  }
  entitySectionPairs.push({ code: 0, value: "ENDSEC" });
  const classesSectionPairs = doc.rawSections?.classes && doc.rawSections.classes.length > 0 ? [
    { code: 0, value: "SECTION" },
    { code: 2, value: "CLASSES" },
    ...doc.rawSections.classes,
    { code: 0, value: "ENDSEC" }
  ] : [];
  const objectsSectionPairs = doc.rawSections?.objects && doc.rawSections.objects.length > 0 ? [
    { code: 0, value: "SECTION" },
    { code: 2, value: "OBJECTS" },
    ...doc.rawSections.objects,
    { code: 0, value: "ENDSEC" }
  ] : [];
  const thumbnailSectionPairs = doc.rawSections?.thumbnail && doc.rawSections.thumbnail.length > 0 ? [
    { code: 0, value: "SECTION" },
    { code: 2, value: "THUMBNAILIMAGE" },
    ...doc.rawSections.thumbnail,
    { code: 0, value: "ENDSEC" }
  ] : [];
  const maxHandle = computeMaxHandleFromPairs([
    ...classesSectionPairs,
    ...tableSectionPairs,
    ...blockSectionPairs,
    ...entitySectionPairs,
    ...objectsSectionPairs
  ]);
  const nextSeed = Math.max(256, maxHandle + 1);
  const headerWithExtents = {
    ...doc.header,
    $ACADVER: acadVer,
    $HANDSEED: nextSeed.toString(16).toUpperCase(),
    $EXTMIN: { x: updatedExtents.minX, y: updatedExtents.minY, z: 0 },
    $EXTMAX: { x: updatedExtents.maxX, y: updatedExtents.maxY, z: 0 }
  };
  const pairs = [
    { code: 999, value: `Round-trip DXF by HACHIHI AutoCAD Engine v${APP_VERSION} (${APP_BUILD_HASH})` },
    { code: 0, value: "SECTION" },
    { code: 2, value: "HEADER" },
    ...serializeHeaderToPairs(headerWithExtents, nextSeed),
    { code: 0, value: "ENDSEC" },
    ...classesSectionPairs,
    ...tableSectionPairs,
    ...blockSectionPairs,
    ...entitySectionPairs,
    ...objectsSectionPairs,
    ...thumbnailSectionPairs,
    { code: 0, value: "EOF" }
  ];
  return formatDxfPairs(pairs);
}
var init_DXFRoundTripWriter = __esm({
  "src/cad/export/DXFRoundTripWriter.ts"() {
    init_appInfo();
    init_CADRegistry();
    init_CADBounds();
    init_CADSerializer();
    init_DXFWriter();
  }
});

// src/cad/export/DXFWriter.ts
function writeCleanDxf(doc) {
  const allocator = new CADHandleAllocator(doc);
  const includeAcDb = true;
  const headerWithExtents = {
    ...doc.header,
    $ACADVER: doc.header.$ACADVER || "AC1015",
    $EXTMIN: { x: doc.extents.minX, y: doc.extents.minY, z: 0 },
    $EXTMAX: { x: doc.extents.maxX, y: doc.extents.maxY, z: 0 }
  };
  const effectiveLineTypes = {
    CONTINUOUS: {
      id: "lt_continuous",
      name: "CONTINUOUS",
      description: "Solid line",
      pattern: [],
      totalLength: 0
    },
    ...doc.lineTypes
  };
  const ltypeTableHandle = allocator.allocate();
  const layerTableHandle = allocator.allocate();
  const styleTableHandle = allocator.allocate();
  const dimstyleTableHandle = allocator.allocate();
  const ltypes = Object.values(effectiveLineTypes).map(
    (lt) => serializeLineTypeToPairs(lt, allocator, includeAcDb, ltypeTableHandle)
  );
  const layers = Object.values(doc.layers).map(
    (l) => serializeLayerToPairs(l, allocator, includeAcDb, layerTableHandle)
  );
  const styles = Object.values(doc.textStyles).map(
    (s) => serializeTextStyleToPairs(s, allocator, includeAcDb, styleTableHandle)
  );
  const dimstyles = Object.values(doc.dimStyles).map(
    (d) => serializeDimStyleToPairs(d, allocator, includeAcDb, dimstyleTableHandle)
  );
  const appIdTablePairs = buildAppIdTablePairs(doc, allocator, includeAcDb, ["ACAD", "HACHIHI_NET"]);
  const {
    blockRecordTablePairs,
    modelSpaceOwnerHandle,
    paperSpaceOwnerHandle,
    blockOwnerHandles
  } = buildBlockRecordTableAndOwners(doc, allocator, includeAcDb);
  const tablePairs = [
    { code: 0, value: "SECTION" },
    { code: 2, value: "TABLES" },
    ...buildSymbolTablePairs("LTYPE", ltypeTableHandle, ltypes, includeAcDb),
    ...buildSymbolTablePairs("LAYER", layerTableHandle, layers, includeAcDb),
    ...buildSymbolTablePairs("STYLE", styleTableHandle, styles, includeAcDb),
    ...appIdTablePairs,
    ...buildSymbolTablePairs("DIMSTYLE", dimstyleTableHandle, dimstyles, includeAcDb),
    ...blockRecordTablePairs,
    { code: 0, value: "ENDSEC" }
  ];
  const blockPairs = serializeDocumentBlocksSection(
    doc,
    allocator,
    includeAcDb,
    false,
    blockOwnerHandles,
    modelSpaceOwnerHandle,
    paperSpaceOwnerHandle
  );
  const entityPairs = [{ code: 0, value: "SECTION" }, { code: 2, value: "ENTITIES" }];
  for (const entity of doc.entities) {
    entityPairs.push(
      ...serializeEntityToPairs(entity, allocator, {
        includeAcDb,
        preferRawIfUntouched: false,
        ownerHandle: entity.space === "paper" ? paperSpaceOwnerHandle : modelSpaceOwnerHandle
      })
    );
  }
  entityPairs.push({ code: 0, value: "ENDSEC" });
  const maxHandle = computeMaxHandleFromPairs([...tablePairs, ...blockPairs, ...entityPairs]);
  const nextSeed = Math.max(256, maxHandle + 1);
  const headerWithHandseed = {
    ...headerWithExtents,
    $HANDSEED: nextSeed.toString(16).toUpperCase()
  };
  const pairs = [
    { code: 999, value: `Exported by HACHIHI AutoCAD Studio v${APP_VERSION} (${APP_BUILD_HASH})` },
    { code: 0, value: "SECTION" },
    { code: 2, value: "HEADER" },
    ...serializeHeaderToPairs(headerWithHandseed, nextSeed),
    { code: 0, value: "ENDSEC" },
    ...tablePairs,
    ...blockPairs,
    ...entityPairs,
    { code: 0, value: "EOF" }
  ];
  return formatDxfPairs(pairs);
}
function buildNetworkSymbolBlock(name, colorIndex, allocator) {
  const mkId = (prefix) => `${prefix}_${allocator.getNextSeed()}`;
  return {
    id: `blk_${name}`,
    name,
    handle: allocator.allocate(),
    basePoint: { x: 0, y: 0, z: 0 },
    isXref: false,
    entities: [
      {
        id: mkId("blk_rect"),
        handle: allocator.allocate(),
        type: "LWPOLYLINE",
        layer: "0",
        colorIndex,
        vertices: [
          { x: -0.5, y: -0.5 },
          { x: 0.5, y: -0.5 },
          { x: 0.5, y: 0.5 },
          { x: -0.5, y: 0.5 }
        ],
        closed: true,
        elevation: 0,
        preservationTier: "supported",
        dirty: true
      },
      {
        id: mkId("blk_diag1"),
        handle: allocator.allocate(),
        type: "LINE",
        layer: "0",
        colorIndex,
        start: { x: -0.5, y: -0.5, z: 0 },
        end: { x: 0.5, y: 0.5, z: 0 },
        preservationTier: "supported",
        dirty: true
      },
      {
        id: mkId("blk_att_tag"),
        handle: allocator.allocate(),
        type: "ATTDEF",
        layer: "0",
        colorIndex: 7,
        position: { x: -0.5, y: 0.6, z: 0 },
        height: 0.16,
        rotation: 0,
        style: "STANDARD",
        tag: "TAG",
        prompt: "Device Tag",
        text: "DEV-01",
        flags: 0,
        preservationTier: "supported",
        dirty: true
      },
      {
        id: mkId("blk_att_model"),
        handle: allocator.allocate(),
        type: "ATTDEF",
        layer: "0",
        colorIndex: 8,
        position: { x: -0.5, y: -0.75, z: 0 },
        height: 0.13,
        rotation: 0,
        style: "STANDARD",
        tag: "MODEL",
        prompt: "Device Model",
        text: "HACHIHI",
        flags: 0,
        preservationTier: "supported",
        dirty: true
      },
      {
        id: mkId("blk_att_ip"),
        handle: allocator.allocate(),
        type: "ATTDEF",
        layer: "0",
        colorIndex: 3,
        position: { x: -0.5, y: -0.95, z: 0 },
        height: 0.13,
        rotation: 0,
        style: "STANDARD",
        tag: "IP",
        prompt: "IP Address",
        text: "",
        flags: 0,
        preservationTier: "supported",
        dirty: true
      }
    ]
  };
}
function writeCombinedCadAndNetworkDxf(cadDoc, project, options) {
  const allocator = new CADHandleAllocator(cadDoc);
  const scale = cadDoc.underlay.scaleToCanvasPx || 0.05;
  const textHeight = Math.max(8 / scale, 0.05);
  const netRotation = -(cadDoc.underlay.rotationDeg || 0);
  const projectScalePxPerM = normalizeScalePxPerMeter(project.settings?.scale);
  const rawScope = options?.floorScope ?? project.activeFloorId ?? "all";
  const targetFloorId = rawScope === "all" || rawScope === "__ALL__" ? null : rawScope === "active" ? project.activeFloorId : rawScope;
  const roomFloorMap = new Map((project.rooms || []).map((r) => [r.id, r.floorId]));
  const getNodeFloorId = (n) => {
    const assetRoomId = n.assetId ? project.assets?.[n.assetId]?.roomId : void 0;
    return n.floorId || (assetRoomId ? roomFloorMap.get(assetRoomId) : void 0) || project.activeFloorId;
  };
  const rooms = targetFloorId ? project.rooms.filter((r) => r.floorId === targetFloorId) : project.rooms;
  const nodes = (project.nodes || []).filter((n) => !n.hidden && (!targetFloorId || getNodeFloorId(n) === targetFloorId));
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const cables = (project.cables || []).filter((c) => nodeMap.has(c.sourceNodeId) && nodeMap.has(c.targetNodeId));
  const allTrays = project.cableTrays || [];
  const networkLayers = {
    HACHIHI_ROOMS: { id: "layer_HACHIHI_ROOMS", name: "HACHIHI_ROOMS", colorIndex: 8, lineType: "DASHED", lineWeight: 25, visible: true, frozen: false, locked: false, plottable: true },
    HACHIHI_RACKS: { id: "layer_HACHIHI_RACKS", name: "HACHIHI_RACKS", colorIndex: 4, lineType: "CONTINUOUS", lineWeight: 35, visible: true, frozen: false, locked: false, plottable: true },
    HACHIHI_DEVICES: { id: "layer_HACHIHI_DEVICES", name: "HACHIHI_DEVICES", colorIndex: 5, lineType: "CONTINUOUS", lineWeight: 30, visible: true, frozen: false, locked: false, plottable: true },
    HACHIHI_CABLES: { id: "layer_HACHIHI_CABLES", name: "HACHIHI_CABLES", colorIndex: 3, lineType: "CONTINUOUS", lineWeight: 25, visible: true, frozen: false, locked: false, plottable: true },
    HACHIHI_LABELS: { id: "layer_HACHIHI_LABELS", name: "HACHIHI_LABELS", colorIndex: 2, lineType: "CONTINUOUS", lineWeight: 18, visible: true, frozen: false, locked: false, plottable: true }
  };
  const mergedBlocks = { ...cadDoc.blocks };
  if (!mergedBlocks.HACHIHI_DEV_SYM) {
    mergedBlocks.HACHIHI_DEV_SYM = buildNetworkSymbolBlock("HACHIHI_DEV_SYM", 5, allocator);
  }
  if (!mergedBlocks.HACHIHI_RACK_SYM) {
    mergedBlocks.HACHIHI_RACK_SYM = buildNetworkSymbolBlock("HACHIHI_RACK_SYM", 4, allocator);
  }
  const mergedLineTypes = {
    ...cadDoc.lineTypes,
    ...cadDoc.lineTypes.DASHED ? {} : {
      DASHED: {
        id: "lt_dashed",
        name: "DASHED",
        description: "Dashed __ __ __",
        pattern: [0.5, -0.25],
        totalLength: 0.75
      }
    }
  };
  const mergedDoc = {
    ...cadDoc,
    lineTypes: mergedLineTypes,
    layers: { ...cadDoc.layers, ...networkLayers },
    blocks: mergedBlocks,
    entities: [...cadDoc.entities]
  };
  const pushPolylineRect = (layer, x, y, w, h, colorIndex) => {
    const corners = [
      networkCanvasToCadPoint({ x, y }, cadDoc.underlay),
      networkCanvasToCadPoint({ x: x + w, y }, cadDoc.underlay),
      networkCanvasToCadPoint({ x: x + w, y: y + h }, cadDoc.underlay),
      networkCanvasToCadPoint({ x, y: y + h }, cadDoc.underlay)
    ];
    const ent = {
      id: `net_poly_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "LWPOLYLINE",
      layer,
      colorIndex,
      vertices: corners.map((c) => ({ x: c.x, y: c.y })),
      closed: true,
      elevation: 0,
      preservationTier: "supported",
      dirty: true
    };
    mergedDoc.entities.push(ent);
  };
  const pushLabel = (x, y, text, colorIndex, sizeScale = 1) => {
    if (!text.trim()) return;
    const p = networkCanvasToCadPoint({ x, y }, cadDoc.underlay);
    mergedDoc.entities.push({
      id: `net_txt_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "TEXT",
      layer: "HACHIHI_LABELS",
      colorIndex,
      position: { x: p.x, y: p.y, z: 0 },
      height: textHeight * sizeScale,
      rotation: netRotation,
      text: text.replace(/[\r\n]+/g, " "),
      style: "STANDARD",
      hAlign: 0,
      vAlign: 0,
      widthFactor: 1,
      obliqueAngle: 0,
      preservationTier: "supported",
      dirty: true
    });
  };
  for (const room of rooms) {
    pushPolylineRect("HACHIHI_ROOMS", room.x, room.y, room.width, room.height, 8);
    pushLabel(room.x + 8, room.y + 18, room.name, 8, 1.1);
  }
  for (const node of nodes) {
    const layer = node.type === "rack" ? "HACHIHI_RACKS" : "HACHIHI_DEVICES";
    const color = node.type === "rack" ? 4 : 5;
    const blockName = node.type === "rack" ? "HACHIHI_RACK_SYM" : "HACHIHI_DEV_SYM";
    const c0 = networkCanvasToCadPoint({ x: node.x, y: node.y }, cadDoc.underlay);
    const c1 = networkCanvasToCadPoint({ x: node.x + node.width, y: node.y }, cadDoc.underlay);
    const c3 = networkCanvasToCadPoint({ x: node.x, y: node.y + node.height }, cadDoc.underlay);
    const cadCenter = networkCanvasToCadPoint(
      { x: node.x + node.width / 2, y: node.y + node.height / 2 },
      cadDoc.underlay
    );
    const cadW = Math.max(0.01, Math.hypot(c1.x - c0.x, c1.y - c0.y));
    const cadH = Math.max(0.01, Math.hypot(c3.x - c0.x, c3.y - c0.y));
    const asset = node.assetId ? project.assets[node.assetId] : void 0;
    const tagText = (node.label || asset?.name || node.id).replace(/[\r\n]+/g, " ");
    const modelText = (asset?.model || asset?.vendor || (node.type === "rack" ? "Rack 42U" : "Device")).replace(/[\r\n]+/g, " ");
    const ipText = (asset?.ipAddress || "").replace(/[\r\n]+/g, " ");
    const tagPos = networkCanvasToCadPoint({ x: node.x, y: node.y + node.height + 14 }, cadDoc.underlay);
    const modelPos = networkCanvasToCadPoint({ x: node.x, y: node.y + node.height + 26 }, cadDoc.underlay);
    const ipPos = networkCanvasToCadPoint({ x: node.x, y: node.y + node.height + 38 }, cadDoc.underlay);
    mergedDoc.entities.push({
      id: `net_ins_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "INSERT",
      layer,
      colorIndex: color,
      blockName,
      position: { x: cadCenter.x, y: cadCenter.y, z: 0 },
      scale: { x: cadW, y: cadH, z: 1 },
      rotation: netRotation,
      attributes: [
        {
          id: `net_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: "TAG",
          text: tagText,
          position: { x: tagPos.x, y: tagPos.y, z: 0 },
          height: textHeight * 0.85,
          rotation: netRotation,
          style: "STANDARD",
          layer: "HACHIHI_LABELS"
        },
        {
          id: `net_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: "MODEL",
          text: modelText,
          position: { x: modelPos.x, y: modelPos.y, z: 0 },
          height: textHeight * 0.72,
          rotation: netRotation,
          style: "STANDARD",
          layer: "HACHIHI_LABELS"
        },
        {
          id: `net_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: "IP",
          text: ipText || "-",
          position: { x: ipPos.x, y: ipPos.y, z: 0 },
          height: textHeight * 0.72,
          rotation: netRotation,
          style: "STANDARD",
          layer: "HACHIHI_LABELS"
        }
      ],
      xdata: [
        {
          appName: "HACHIHI_NET",
          values: [
            { code: 1e3, value: node.type },
            { code: 1e3, value: tagText },
            { code: 1e3, value: modelText },
            { code: 1e3, value: ipText || "N/A" }
          ]
        }
      ],
      preservationTier: "supported",
      dirty: true
    });
  }
  for (const cable of cables) {
    const src = nodeMap.get(cable.sourceNodeId);
    const tgt = nodeMap.get(cable.targetNodeId);
    if (!src || !tgt) continue;
    const pathInfo = computeCablePath(cable, src, tgt);
    const pts = pathInfo.pts.map((p) => networkCanvasToCadPoint(p, cadDoc.underlay));
    const r1 = { x: src.x, y: src.y, width: src.width, height: src.height };
    const r2 = { x: tgt.x, y: tgt.y, width: tgt.width, height: tgt.height };
    const traysOnFloor = allTrays.length > 0 ? allTrays.filter((t) => !t.floorId || t.floorId === src.floorId || t.floorId === tgt.floorId) : [];
    const cableMeters = traysOnFloor.length > 0 ? calculateTrayAwareCableLengthMeters(cable, r1, r2, traysOnFloor, projectScalePxPerM).meters : estimateCableLengthMeters(cable, r1, r2, projectScalePxPerM);
    mergedDoc.entities.push({
      id: `net_cab_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "LWPOLYLINE",
      layer: "HACHIHI_CABLES",
      colorIndex: 3,
      vertices: pts.map((p) => ({ x: p.x, y: p.y })),
      closed: false,
      elevation: 0,
      xdata: [
        {
          appName: "HACHIHI_NET",
          values: [
            { code: 1e3, value: cable.cableCode },
            { code: 1e3, value: cable.cableType },
            { code: 1040, value: cableMeters }
          ]
        }
      ],
      preservationTier: "supported",
      dirty: true
    });
    const baseLabel = cable.label ? `${cable.cableCode} - ${cable.label}` : cable.cableCode;
    const label = `${baseLabel} (${cable.cableType}, ${cableMeters}m)`;
    pushLabel(pathInfo.midPoint.x, pathInfo.midPoint.y - 6, label, 2, 0.72);
  }
  mergedDoc.nextHandleSeed = allocator.getNextSeed();
  const hasRoundTrip = Boolean(
    mergedDoc.metadata.hasRawRoundTripData || mergedDoc.rawSections?.classes?.length || mergedDoc.rawSections?.objects?.length || mergedDoc.rawSections?.thumbnail?.length || mergedDoc.rawSections?.extraTables?.length
  );
  return hasRoundTrip ? writeRoundTripDxf(mergedDoc) : writeCleanDxf(mergedDoc);
}
var init_DXFWriter = __esm({
  "src/cad/export/DXFWriter.ts"() {
    init_appInfo();
    init_cableRouting();
    init_scaleUtils();
    init_CADRegistry();
    init_CADUnderlayTransform();
    init_CADSerializer();
    init_DXFRoundTripWriter();
  }
});

// src/utils/dxfExporter.ts
function sanitizeDxfFileBaseName(name) {
  const cleaned = (name || "HACHIHI_Project").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "");
  return cleaned || "HACHIHI_Project";
}
function generateProjectDxf(project, options) {
  const pxPerMeter = normalizeScalePxPerMeter(project.settings?.scale);
  const sortedFloors = [...project.floors || []].sort((a, b) => a.level - b.level);
  const isFloorBased = ["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode);
  const roomFloorMap = new Map((project.rooms || []).map((r) => [r.id, r.floorId]));
  const getNodeFloorId = (n) => {
    const assetRoomId = n.assetId ? project.assets?.[n.assetId]?.roomId : void 0;
    return n.floorId || (assetRoomId ? roomFloorMap.get(assetRoomId) : void 0) || project.activeFloorId;
  };
  const rawScope = options?.floorScope ?? "all";
  const targetSingleFloorId = rawScope === "active" ? project.activeFloorId : rawScope !== "all" && rawScope !== "__ALL__" && sortedFloors.some((f) => f.id === rawScope) ? rawScope : null;
  const floorsToRender = targetSingleFloorId ? sortedFloors.filter((f) => f.id === targetSingleFloorId) : isFloorBased && sortedFloors.length > 1 ? sortedFloors : [];
  const floorOffsetX = /* @__PURE__ */ new Map();
  if (floorsToRender.length > 1) {
    let cursorX = 0;
    for (const fl of floorsToRender) {
      let minX = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      project.rooms.filter((r) => r.floorId === fl.id).forEach((r) => {
        minX = Math.min(minX, r.x);
        maxX = Math.max(maxX, r.x + r.width);
      });
      project.nodes.filter((n) => !n.hidden && getNodeFloorId(n) === fl.id).forEach((n) => {
        minX = Math.min(minX, n.x);
        maxX = Math.max(maxX, n.x + n.width);
      });
      const baseMin = Number.isFinite(minX) ? minX : 0;
      const spanW = Number.isFinite(maxX) ? Math.max(600, maxX - baseMin) : 900;
      floorOffsetX.set(fl.id, cursorX - baseMin);
      cursorX += spanW + 240;
    }
  } else if (targetSingleFloorId) {
    floorOffsetX.set(targetSingleFloorId, 0);
  }
  const scopedRooms = targetSingleFloorId ? project.rooms.filter((r) => r.floorId === targetSingleFloorId) : project.rooms;
  const scopedNodes = (project.nodes || []).filter((n) => {
    if (n.hidden) return false;
    if (!targetSingleFloorId) return true;
    return getNodeFloorId(n) === targetSingleFloorId;
  });
  const scopedNodeIds = new Set(scopedNodes.map((n) => n.id));
  const scopedCables = (project.cables || []).filter(
    (c) => scopedNodeIds.has(c.sourceNodeId) && scopedNodeIds.has(c.targetNodeId)
  );
  let maxY = 1e3;
  let minXPx = 0;
  let maxXPx = 1200;
  scopedNodes.forEach((n) => {
    const ox = floorsToRender.length > 1 ? floorOffsetX.get(getNodeFloorId(n)) ?? 0 : 0;
    minXPx = Math.min(minXPx, n.x + ox);
    maxXPx = Math.max(maxXPx, n.x + ox + n.width + 120);
    maxY = Math.max(maxY, n.y + n.height + 120);
  });
  scopedRooms.forEach((r) => {
    const ox = floorsToRender.length > 1 ? floorOffsetX.get(r.floorId) ?? 0 : 0;
    minXPx = Math.min(minXPx, r.x + ox);
    maxXPx = Math.max(maxXPx, r.x + ox + r.width + 120);
    maxY = Math.max(maxY, r.y + r.height + 120);
  });
  const toCadX = (px) => Number((px / pxPerMeter).toFixed(4));
  const toCadY = (py) => Number(((maxY - py) / pxPerMeter).toFixed(4));
  const toCadTextHeight = (pxHeight) => Number(Math.max(0.08, pxHeight / pxPerMeter).toFixed(4));
  const doc = createEmptyCADDocument(project.name || "HACHIHI_Project");
  doc.header.$ACADVER = "AC1015";
  doc.header.$DWGCODEPAGE = "ANSI_1252";
  doc.header.$INSUNITS = 6;
  doc.header.$MEASUREMENT = 1;
  doc.header.$LUNITS = 2;
  doc.header.$TEXTSIZE = 0.25;
  doc.extents = {
    minX: toCadX(minXPx),
    minY: 0,
    maxX: toCadX(maxXPx),
    maxY: toCadY(0)
  };
  doc.layers = {
    "0": doc.layers["0"],
    ROOMS: { id: "layer_ROOMS", name: "ROOMS", colorIndex: 8, lineType: "CONTINUOUS", lineWeight: 25, visible: true, frozen: false, locked: false, plottable: true },
    RACKS: { id: "layer_RACKS", name: "RACKS", colorIndex: 4, lineType: "CONTINUOUS", lineWeight: 35, visible: true, frozen: false, locked: false, plottable: true },
    DEVICES: { id: "layer_DEVICES", name: "DEVICES", colorIndex: 5, lineType: "CONTINUOUS", lineWeight: 30, visible: true, frozen: false, locked: false, plottable: true },
    CABLES: { id: "layer_CABLES", name: "CABLES", colorIndex: 3, lineType: "CONTINUOUS", lineWeight: 25, visible: true, frozen: false, locked: false, plottable: true },
    LABELS: { id: "layer_LABELS", name: "LABELS", colorIndex: 7, lineType: "CONTINUOUS", lineWeight: 18, visible: true, frozen: false, locked: false, plottable: true }
  };
  const allocator = new CADHandleAllocator(doc);
  const blocks = {
    HACHIHI_DEV_SYM: buildNetworkSymbolBlock("HACHIHI_DEV_SYM", 5, allocator),
    HACHIHI_RACK_SYM: buildNetworkSymbolBlock("HACHIHI_RACK_SYM", 4, allocator)
  };
  doc.blocks = blocks;
  const pushText = (layer, xPx, yPx, pxHeight, rawText, colorIndex) => {
    const clean2 = String(rawText ?? "").replace(/[\r\n]+/g, " ").trim();
    if (!clean2) return;
    doc.entities.push({
      id: `dxf_txt_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "TEXT",
      layer,
      colorIndex,
      position: { x: toCadX(xPx), y: toCadY(yPx), z: 0 },
      height: toCadTextHeight(pxHeight),
      rotation: 0,
      text: clean2,
      style: "STANDARD",
      hAlign: 0,
      vAlign: 0,
      widthFactor: 1,
      obliqueAngle: 0,
      preservationTier: "supported",
      dirty: true
    });
  };
  if (floorsToRender.length > 1) {
    floorsToRender.forEach((fl) => {
      const ox = floorOffsetX.get(fl.id) ?? 0;
      pushText("LABELS", ox + 10, 24, 18, `TANG: ${fl.name}`, 4);
    });
  }
  scopedRooms.forEach((room) => {
    const ox = floorsToRender.length > 1 ? floorOffsetX.get(room.floorId) ?? 0 : 0;
    const rx = room.x + ox;
    const ry = room.y;
    doc.entities.push({
      id: `dxf_room_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "LWPOLYLINE",
      layer: "ROOMS",
      colorIndex: 8,
      vertices: [
        { x: toCadX(rx), y: toCadY(ry) },
        { x: toCadX(rx + room.width), y: toCadY(ry) },
        { x: toCadX(rx + room.width), y: toCadY(ry + room.height) },
        { x: toCadX(rx), y: toCadY(ry + room.height) }
      ],
      closed: true,
      elevation: 0,
      preservationTier: "supported",
      dirty: true
    });
    pushText("LABELS", rx + 10, ry + 18, 12, room.name, 8);
  });
  const nodeMap = new Map(scopedNodes.map((n) => [n.id, n]));
  scopedNodes.forEach((node) => {
    const fId = getNodeFloorId(node);
    const ox = floorsToRender.length > 1 && fId ? floorOffsetX.get(fId) ?? 0 : 0;
    const layer = node.type === "rack" ? "RACKS" : "DEVICES";
    const color = node.type === "rack" ? 4 : 5;
    const blockName = node.type === "rack" ? "HACHIHI_RACK_SYM" : "HACHIHI_DEV_SYM";
    const asset = node.assetId ? project.assets[node.assetId] : void 0;
    const tagText = (node.label || asset?.name || node.id).replace(/[\r\n]+/g, " ");
    const modelText = (asset?.model || asset?.vendor || (node.type === "rack" ? "Rack 42U" : "Device")).replace(/[\r\n]+/g, " ");
    const ipText = (asset?.ipAddress || "").replace(/[\r\n]+/g, " ");
    const cx = toCadX(node.x + ox + node.width / 2);
    const cy = toCadY(node.y + node.height / 2);
    const scaleX = Number(Math.max(0.05, node.width / pxPerMeter).toFixed(4));
    const scaleY = Number(Math.max(0.05, node.height / pxPerMeter).toFixed(4));
    const cadRot = Number((-(node.rotation || 0)).toFixed(3));
    doc.entities.push({
      id: `dxf_ins_${allocator.getNextSeed()}`,
      handle: allocator.allocate(),
      type: "INSERT",
      layer,
      colorIndex: color,
      blockName,
      position: { x: cx, y: cy, z: 0 },
      scale: { x: scaleX, y: scaleY, z: 1 },
      rotation: cadRot,
      attributes: [
        {
          id: `dxf_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: "TAG",
          text: tagText,
          position: { x: toCadX(node.x + ox), y: toCadY(node.y + node.height + 16), z: 0 },
          height: toCadTextHeight(10),
          rotation: 0,
          style: "STANDARD",
          layer: "LABELS"
        },
        {
          id: `dxf_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: "MODEL",
          text: modelText,
          position: { x: toCadX(node.x + ox), y: toCadY(node.y + node.height + 28), z: 0 },
          height: toCadTextHeight(8),
          rotation: 0,
          style: "STANDARD",
          layer: "LABELS"
        },
        {
          id: `dxf_att_${allocator.getNextSeed()}`,
          handle: allocator.allocate(),
          tag: "IP",
          text: ipText || "-",
          position: { x: toCadX(node.x + ox), y: toCadY(node.y + node.height + 40), z: 0 },
          height: toCadTextHeight(8),
          rotation: 0,
          style: "STANDARD",
          layer: "LABELS"
        }
      ],
      xdata: [
        {
          appName: "HACHIHI_NET",
          values: [
            { code: 1e3, value: node.type },
            { code: 1e3, value: tagText },
            { code: 1e3, value: modelText },
            { code: 1e3, value: ipText || "N/A" }
          ]
        }
      ],
      preservationTier: "supported",
      dirty: true
    });
  });
  scopedCables.forEach((cable) => {
    const src = nodeMap.get(cable.sourceNodeId);
    const tgt = nodeMap.get(cable.targetNodeId);
    if (!src || !tgt) return;
    const srcFloor = getNodeFloorId(src);
    const tgtFloor = getNodeFloorId(tgt);
    const oxSrc = floorsToRender.length > 1 && srcFloor ? floorOffsetX.get(srcFloor) ?? 0 : 0;
    const oxTgt = floorsToRender.length > 1 && tgtFloor ? floorOffsetX.get(tgtFloor) ?? 0 : 0;
    const srcAdjusted = oxSrc !== 0 ? { ...src, x: src.x + oxSrc } : src;
    const tgtAdjusted = oxTgt !== 0 ? { ...tgt, x: tgt.x + oxTgt } : tgt;
    const pathInfo = computeCablePath(cable, srcAdjusted, tgtAdjusted);
    if (pathInfo.pts.length >= 2) {
      doc.entities.push({
        id: `dxf_cab_${allocator.getNextSeed()}`,
        handle: allocator.allocate(),
        type: "LWPOLYLINE",
        layer: "CABLES",
        colorIndex: 3,
        vertices: pathInfo.pts.map((p) => ({ x: toCadX(p.x), y: toCadY(p.y) })),
        closed: false,
        elevation: 0,
        preservationTier: "supported",
        dirty: true
      });
    }
    const dxfCableLabel = cable.label ? `${cable.cableCode} - ${cable.label}` : cable.cableCode;
    pushText("LABELS", pathInfo.midPoint.x, pathInfo.midPoint.y - 6, 8, dxfCableLabel, 2);
  });
  doc.nextHandleSeed = allocator.getNextSeed();
  return writeCleanDxf(doc);
}
function exportProjectToDxf(project, options) {
  const dxfContent = generateProjectDxf(project, options);
  const filename = `${sanitizeDxfFileBaseName(project.name)}_AutoCAD.dxf`;
  const blob = new Blob([dxfContent], { type: "application/dxf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}
var init_dxfExporter = __esm({
  "src/utils/dxfExporter.ts"() {
    init_cableRouting();
    init_scaleUtils();
    init_CADDocument();
    init_CADRegistry();
    init_DXFWriter();
  }
});

// src/cad/core/CADColorPalette.ts
function toHexByte(n) {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
}
function trueColorToHex(trueColor) {
  const masked = trueColor & 16777215;
  return `#${masked.toString(16).padStart(6, "0")}`;
}
function aciToHex(aci, lightBackground = false) {
  const abs = Math.abs(Math.trunc(aci));
  if (abs === 7 || abs === 256) {
    return lightBackground ? "#1e293b" : "#e2e8f0";
  }
  if (BASE_ACI_COLORS[abs]) {
    return BASE_ACI_COLORS[abs];
  }
  if (abs >= 10 && abs <= 249) {
    const rgb = CHROMA_RGB[abs - 10];
    if (rgb) {
      return `#${toHexByte(rgb[0])}${toHexByte(rgb[1])}${toHexByte(rgb[2])}`;
    }
  }
  return lightBackground ? "#1e293b" : "#e2e8f0";
}
function resolveLayerColorHex(layer, lightBackground = false) {
  if (!layer) return lightBackground ? "#1e293b" : "#e2e8f0";
  if (typeof layer.trueColor === "number") {
    return trueColorToHex(layer.trueColor);
  }
  return aciToHex(layer.colorIndex, lightBackground);
}
function resolveEntityColorHex(entity, doc, options) {
  const lightBg = Boolean(options?.lightBackground);
  if (typeof entity.trueColor === "number") {
    return trueColorToHex(entity.trueColor);
  }
  const aci = entity.colorIndex;
  if (aci === 0 && options?.parentBlockColorHex) {
    return options.parentBlockColorHex;
  }
  if (aci === void 0 || aci === 256 || aci === 0) {
    const layer = doc.layers[entity.layer] || doc.layers["0"];
    return resolveLayerColorHex(layer, lightBg);
  }
  return aciToHex(aci, lightBg);
}
var BASE_ACI_COLORS, CHROMA_RGB;
var init_CADColorPalette = __esm({
  "src/cad/core/CADColorPalette.ts"() {
    BASE_ACI_COLORS = {
      0: "#ffffff",
      // ByBlock
      1: "#ff0000",
      // Red
      2: "#ffff00",
      // Yellow
      3: "#00ff00",
      // Green
      4: "#00ffff",
      // Cyan
      5: "#0000ff",
      // Blue
      6: "#ff00ff",
      // Magenta
      7: "#e2e8f0",
      // White/Black adaptive default
      8: "#808080",
      // Dark gray
      9: "#c0c0c0",
      // Light gray
      250: "#333333",
      251: "#505050",
      252: "#696969",
      253: "#828282",
      254: "#bebebe",
      255: "#ffffff",
      256: "#e2e8f0"
      // ByLayer fallback
    };
    CHROMA_RGB = [
      [255, 0, 0],
      [255, 127, 127],
      [165, 0, 0],
      [165, 82, 82],
      [127, 0, 0],
      [127, 63, 63],
      [76, 0, 0],
      [76, 38, 38],
      [38, 0, 0],
      [38, 19, 19],
      [255, 63, 0],
      [255, 159, 127],
      [165, 41, 0],
      [165, 103, 82],
      [127, 31, 0],
      [127, 79, 63],
      [76, 19, 0],
      [76, 47, 38],
      [38, 9, 0],
      [38, 23, 19],
      [255, 127, 0],
      [255, 191, 127],
      [165, 82, 0],
      [165, 124, 82],
      [127, 63, 0],
      [127, 95, 63],
      [76, 38, 0],
      [76, 57, 38],
      [38, 19, 0],
      [38, 28, 19],
      [255, 191, 0],
      [255, 223, 127],
      [165, 124, 0],
      [165, 145, 82],
      [127, 95, 0],
      [127, 111, 63],
      [76, 57, 0],
      [76, 66, 38],
      [38, 28, 0],
      [38, 33, 19],
      [255, 255, 0],
      [255, 255, 127],
      [165, 165, 0],
      [165, 165, 82],
      [127, 127, 0],
      [127, 127, 63],
      [76, 76, 0],
      [76, 76, 38],
      [38, 38, 0],
      [38, 38, 19],
      [191, 255, 0],
      [223, 255, 127],
      [124, 165, 0],
      [145, 165, 82],
      [95, 127, 0],
      [111, 127, 63],
      [57, 76, 0],
      [66, 76, 38],
      [28, 38, 0],
      [33, 38, 19],
      [127, 255, 0],
      [191, 255, 127],
      [82, 165, 0],
      [124, 165, 82],
      [63, 127, 0],
      [95, 127, 63],
      [38, 76, 0],
      [57, 76, 38],
      [19, 38, 0],
      [28, 38, 19],
      [63, 255, 0],
      [159, 255, 127],
      [41, 165, 0],
      [103, 165, 82],
      [31, 127, 0],
      [79, 127, 63],
      [19, 76, 0],
      [47, 76, 38],
      [9, 38, 0],
      [23, 38, 19],
      [0, 255, 0],
      [127, 255, 127],
      [0, 165, 0],
      [82, 165, 82],
      [0, 127, 0],
      [63, 127, 63],
      [0, 76, 0],
      [38, 76, 38],
      [0, 38, 0],
      [19, 38, 19],
      [0, 255, 63],
      [127, 255, 159],
      [0, 165, 41],
      [82, 165, 103],
      [0, 127, 31],
      [63, 127, 79],
      [0, 76, 19],
      [38, 76, 47],
      [0, 38, 9],
      [19, 38, 23],
      [0, 255, 127],
      [127, 255, 191],
      [0, 165, 82],
      [82, 165, 124],
      [0, 127, 63],
      [63, 127, 95],
      [0, 76, 38],
      [38, 76, 57],
      [0, 38, 19],
      [19, 38, 28],
      [0, 255, 191],
      [127, 255, 223],
      [0, 165, 124],
      [82, 165, 145],
      [0, 127, 95],
      [63, 127, 111],
      [0, 76, 57],
      [38, 76, 66],
      [0, 38, 28],
      [19, 38, 33],
      [0, 255, 255],
      [127, 255, 255],
      [0, 165, 165],
      [82, 165, 165],
      [0, 127, 127],
      [63, 127, 127],
      [0, 76, 76],
      [38, 76, 76],
      [0, 38, 38],
      [19, 38, 38],
      [0, 191, 255],
      [127, 223, 255],
      [0, 124, 165],
      [82, 145, 165],
      [0, 95, 127],
      [63, 111, 127],
      [0, 57, 76],
      [38, 66, 76],
      [0, 28, 38],
      [19, 33, 38],
      [0, 127, 255],
      [127, 191, 255],
      [0, 82, 165],
      [82, 124, 165],
      [0, 63, 127],
      [63, 95, 127],
      [0, 38, 76],
      [38, 57, 76],
      [0, 19, 38],
      [19, 28, 38],
      [0, 63, 255],
      [127, 159, 255],
      [0, 41, 165],
      [82, 103, 165],
      [0, 31, 127],
      [63, 79, 127],
      [0, 19, 76],
      [38, 47, 76],
      [0, 9, 38],
      [19, 23, 38],
      [0, 0, 255],
      [127, 127, 255],
      [0, 0, 165],
      [82, 82, 165],
      [0, 0, 127],
      [63, 63, 127],
      [0, 0, 76],
      [38, 38, 76],
      [0, 0, 38],
      [19, 19, 38],
      [63, 0, 255],
      [159, 127, 255],
      [41, 0, 165],
      [103, 82, 165],
      [31, 0, 127],
      [79, 63, 127],
      [19, 0, 76],
      [47, 38, 76],
      [9, 0, 38],
      [23, 19, 38],
      [127, 0, 255],
      [191, 127, 255],
      [82, 0, 165],
      [124, 82, 165],
      [63, 0, 127],
      [95, 63, 127],
      [38, 0, 76],
      [57, 38, 76],
      [19, 0, 38],
      [28, 19, 38],
      [191, 0, 255],
      [223, 127, 255],
      [124, 0, 165],
      [145, 82, 165],
      [95, 0, 127],
      [111, 63, 127],
      [57, 0, 76],
      [66, 38, 76],
      [28, 0, 38],
      [33, 19, 38],
      [255, 0, 255],
      [255, 127, 255],
      [165, 0, 165],
      [165, 82, 165],
      [127, 0, 127],
      [127, 63, 127],
      [76, 0, 76],
      [76, 38, 76],
      [38, 0, 38],
      [38, 19, 38],
      [255, 0, 191],
      [255, 127, 223],
      [165, 0, 124],
      [165, 82, 145],
      [127, 0, 95],
      [127, 63, 111],
      [76, 0, 57],
      [76, 38, 66],
      [38, 0, 28],
      [38, 19, 33],
      [255, 0, 127],
      [255, 127, 191],
      [165, 0, 82],
      [165, 82, 124],
      [127, 0, 63],
      [127, 63, 95],
      [76, 0, 38],
      [76, 38, 57],
      [38, 0, 19],
      [38, 19, 28],
      [255, 0, 63],
      [255, 127, 159],
      [165, 0, 41],
      [165, 82, 103],
      [127, 0, 31],
      [127, 63, 79],
      [76, 0, 19],
      [76, 38, 47],
      [38, 0, 9],
      [38, 19, 23]
    ];
  }
});

// src/cad/rendering/CADViewport.ts
var init_CADViewport = __esm({
  "src/cad/rendering/CADViewport.ts"() {
  }
});

// src/cad/rendering/CADTextRenderer.ts
function formatDimensionDisplayText(entity, doc) {
  const ds = doc.dimStyles[entity.style] || doc.dimStyles[entity.style?.toUpperCase()] || doc.dimStyles["STANDARD"];
  const decimals = ds?.dimdec ?? 2;
  const lfac = ds?.dimlfac ?? 1;
  const val = (entity.measuredValue || 0) * lfac;
  const formatted = Number.isFinite(val) ? val.toFixed(Math.max(0, Math.min(4, decimals))) : "0";
  if (!entity.text || entity.text === "<>") {
    return formatted;
  }
  return decodeAutoCadText(entity.text).replace(/<>/g, formatted);
}
var init_CADTextRenderer = __esm({
  "src/cad/rendering/CADTextRenderer.ts"() {
    init_CADTransform();
    init_CADCurve();
    init_CADViewport();
  }
});

// src/cad/rendering/CADSVGRenderer.ts
function escapeXml2(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function renderCADDocumentToSvg(doc, options) {
  const width = options?.width ?? 800;
  const height = options?.height ?? 520;
  const lightBg = Boolean(options?.lightBackground);
  const maxEntities = options?.maxEntities ?? 5e4;
  const nonScalingAttr = options?.vectorEffectNonScalingStroke ? ' vector-effect="non-scaling-stroke"' : "";
  const strokeWidthAttr = options?.vectorEffectNonScalingStroke ? "1.15" : "1";
  const minTextSvgSize = options?.minTextSvgSize ?? 0.2;
  const tagInteractive = Boolean(options?.tagEntitiesForInteractiveHtml);
  const ext = options?.extents ?? (options?.fitMode === "raw" ? doc.extents : computeSmartFitExtents(doc));
  const spanX = Math.max(1e-3, ext.maxX - ext.minX);
  const spanY = Math.max(1e-3, ext.maxY - ext.minY);
  const defaultPad = Math.max(24, Math.round(Math.min(width, height) * 0.03));
  const pad = Math.min(
    Math.floor(Math.min(width, height) * 0.2),
    Math.max(8, options?.padding ?? defaultPad)
  );
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const cx = (ext.minX + ext.maxX) / 2;
  const cy = (ext.minY + ext.maxY) / 2;
  const mapPt = (p) => ({
    x: Number((width / 2 + (p.x - cx) * scale).toFixed(2)),
    y: Number((height / 2 - (p.y - cy) * scale).toFixed(2))
  });
  const fragments = [];
  const emitEntity = (ent, transform, depth, visited2, parentColor, parentLayer) => {
    if (fragments.length >= maxEntities) return;
    if (ent.visible === false || !isCADLayerVisible(doc, ent.layer)) return;
    const color = resolveEntityColorHex(ent, doc, {
      lightBackground: lightBg,
      parentBlockColorHex: parentColor
    });
    const xf = (p) => applyAffine2D(transform, p);
    const layerLabel = decodeAutoCadText(parentLayer || ent.layer);
    const layerAttr = tagInteractive ? ` data-layer="${escapeXml2(layerLabel)}"` : "";
    const dec = transform === IDENTITY_2D ? null : decomposeAffine2D(transform);
    const scaleAvg = dec ? (Math.abs(dec.scaleX) + Math.abs(dec.scaleY)) / 2 : 1;
    switch (ent.type) {
      case "LINE": {
        const a = mapPt(xf(ent.start));
        const b = mapPt(xf(ent.end));
        fragments.push(
          `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
        );
        break;
      }
      case "CIRCLE": {
        const c = mapPt(xf(ent.center));
        const r = Number((ent.radius * scaleAvg * scale).toFixed(2));
        if (r > 0.15) {
          fragments.push(
            `<circle cx="${c.x}" cy="${c.y}" r="${r}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "ARC": {
        const pts = tessellateArc(ent.center, ent.radius, ent.startAngle, ent.endAngle, 20).map((p) => mapPt(xf(p)));
        const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
        fragments.push(
          `<path d="${d}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
        );
        break;
      }
      case "LWPOLYLINE":
      case "POLYLINE": {
        const pts = tessellatePolyline(ent.vertices, ent.closed, 12).map((p) => mapPt(xf(p)));
        if (pts.length >= 2) {
          const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
          fragments.push(
            `<path d="${d}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "ELLIPSE": {
        const pts = tessellateEllipse(ent, 24).map((p) => mapPt(xf(p)));
        if (pts.length >= 2) {
          const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
          fragments.push(
            `<path d="${d}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "SPLINE": {
        const pts = tessellateSpline(ent, 24).map((p) => mapPt(xf(p)));
        if (pts.length >= 2) {
          const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
          fragments.push(
            `<path d="${d}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "HATCH": {
        const fillOpacity = ent.solidFill ? "0.2" : "0.08";
        for (const loop of ent.boundaryLoops) {
          if (loop.length < 2) continue;
          const pts = loop.map((p) => mapPt(xf(p)));
          const d = `${pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ")} Z`;
          fragments.push(
            `<path d="${d}" fill="${color}" fill-opacity="${fillOpacity}" stroke="${color}" stroke-opacity="0.45" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "SOLID": {
        const pts = ent.points.map((p) => mapPt(xf(p)));
        if (pts.length >= 3) {
          const d = `${pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ")} Z`;
          fragments.push(
            `<path d="${d}" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "3DFACE": {
        const pts = ent.vertices.map((p) => mapPt(xf(p)));
        if (pts.length >= 3) {
          const d = `${pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ")} Z`;
          fragments.push(
            `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="0.7" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "TEXT":
      case "ATTRIB":
      case "MTEXT": {
        const rawContent = ent.type === "MTEXT" ? stripMTextFormatting(ent.plainText || ent.rawText) : decodeAutoCadText(ent.text);
        if (!rawContent) break;
        const svgSize = Math.min(180, Math.max(0, ent.height * scaleAvg * scale));
        if (svgSize < minTextSvgSize) break;
        const lines = rawContent.split("\n").slice(0, 8);
        const p = mapPt(xf(ent.position));
        const rotDeg = ((ent.rotation || 0) + (dec?.rotationDeg || 0)) % 360;
        const rotAttr = Math.abs(rotDeg) > 0.25 ? ` transform="rotate(${(-rotDeg).toFixed(2)} ${p.x} ${p.y})"` : "";
        let anchor = "start";
        if (ent.type === "TEXT") {
          if (ent.hAlign === 1 || ent.hAlign === 4) anchor = "middle";
          else if (ent.hAlign === 2) anchor = "end";
        } else if (ent.type === "MTEXT") {
          const a = ent.attachmentPoint || 1;
          if (a === 2 || a === 5 || a === 8) anchor = "middle";
          else if (a === 3 || a === 6 || a === 9) anchor = "end";
        }
        const textClass = tagInteractive ? ' class="cad-text"' : "";
        const lineH = Number((svgSize * 1.25).toFixed(3));
        const fontStr = svgSize < 1 ? svgSize.toFixed(3) : svgSize.toFixed(2);
        const contentXml = lines.length === 1 ? escapeXml2(lines[0].slice(0, 120)) : lines.map(
          (ln, idx) => `<tspan x="${p.x}" dy="${idx === 0 ? 0 : lineH}">${escapeXml2(ln.slice(0, 120))}</tspan>`
        ).join("");
        fragments.push(
          `<text${textClass}${layerAttr} x="${p.x}" y="${p.y}" fill="${color}" font-size="${fontStr}" text-anchor="${anchor}" font-family="Inter, Segoe UI, sans-serif"${rotAttr}>${contentXml}</text>`
        );
        break;
      }
      case "DIMENSION": {
        const p2 = ent.defPoint2 ? mapPt(xf(ent.defPoint2)) : null;
        const p3 = ent.defPoint3 ? mapPt(xf(ent.defPoint3)) : null;
        const dPt = mapPt(xf(ent.defPoint));
        const mid = mapPt(xf(ent.textMidPoint));
        if (p2 && p3) {
          fragments.push(
            `<path d="M${p2.x} ${p2.y} L${dPt.x} ${dPt.y} L${mid.x} ${mid.y} M${p3.x} ${p3.y} L${mid.x} ${mid.y}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}" stroke-opacity="0.75"${nonScalingAttr}${layerAttr} />`
          );
        }
        const label = formatDimensionDisplayText(ent, doc);
        if (label) {
          const ds = doc.dimStyles[ent.style] || doc.dimStyles["STANDARD"];
          const dimTextWorld = (ds?.dimtxt || doc.header.$TEXTSIZE || 0) * (ds?.dimscale || doc.header.$DIMSCALE || 1);
          const fallbackDimH = Math.max(1, (ent.measuredValue || 100) * 0.055);
          const resolvedWorldH = dimTextWorld > 0 ? dimTextWorld : fallbackDimH;
          const dimFontSize = Math.min(24, Math.max(0, resolvedWorldH * scaleAvg * scale));
          if (dimFontSize >= minTextSvgSize) {
            const textClass = tagInteractive ? ' class="cad-text"' : "";
            const fontStr = dimFontSize < 1 ? dimFontSize.toFixed(3) : dimFontSize.toFixed(2);
            const rotDeg = ((ent.rotation || 0) + (dec?.rotationDeg || 0)) % 360;
            const rotAttr = Math.abs(rotDeg) > 0.25 ? ` transform="rotate(${(-rotDeg).toFixed(2)} ${mid.x} ${mid.y})"` : "";
            fragments.push(
              `<text${textClass}${layerAttr} x="${mid.x}" y="${mid.y}" fill="${color}" font-size="${fontStr}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif"${rotAttr}>${escapeXml2(label.slice(0, 48))}</text>`
            );
          }
        }
        break;
      }
      case "LEADER":
      case "MLEADER": {
        if (ent.vertices.length >= 2) {
          const pts = ent.vertices.map((v) => mapPt(xf(v)));
          const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
          fragments.push(
            `<path d="${d}" fill="none" stroke="${color}" stroke-width="${strokeWidthAttr}"${nonScalingAttr}${layerAttr} />`
          );
        }
        break;
      }
      case "INSERT": {
        const blk = doc.blocks[ent.blockName];
        if (!blk || depth > 10 || visited2.has(ent.blockName)) break;
        visited2.add(ent.blockName);
        const lm = buildInsertTransform2D(ent.position, ent.scale, ent.rotation, blk.basePoint);
        const nextT = [
          transform[0] * lm[0] + transform[2] * lm[1],
          transform[1] * lm[0] + transform[3] * lm[1],
          transform[0] * lm[2] + transform[2] * lm[3],
          transform[1] * lm[2] + transform[3] * lm[3],
          transform[0] * lm[4] + transform[2] * lm[5] + transform[4],
          transform[1] * lm[4] + transform[3] * lm[5] + transform[5]
        ];
        for (const sub of blk.entities) {
          emitEntity(sub, nextT, depth + 1, visited2, color, ent.layer);
        }
        visited2.delete(ent.blockName);
        break;
      }
      default:
        break;
    }
  };
  const visited = /* @__PURE__ */ new Set();
  for (const ent of doc.entities) {
    emitEntity(ent, IDENTITY_2D, 0, visited);
  }
  const bg = lightBg ? "#f8fafc" : "#0b111e";
  const bodyMarkup = tagInteractive ? `<g id="cad-content">${fragments.join("")}</g>` : fragments.join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${bg}"/>${bodyMarkup}</svg>`;
}
var init_CADSVGRenderer = __esm({
  "src/cad/rendering/CADSVGRenderer.ts"() {
    init_CADColorPalette();
    init_CADDocument();
    init_CADTransform();
    init_CADBounds();
    init_CADCurve();
    init_CADTextRenderer();
  }
});

// src/cad/export/CADExportValidator.ts
function validateCadDocumentForExport(doc) {
  const warningsVi = [];
  const errorsVi = [];
  if (!doc || !Array.isArray(doc.entities)) {
    errorsVi.push("T\xE0i li\u1EC7u CAD kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c thi\u1EBFu danh s\xE1ch \u0111\u1ED1i t\u01B0\u1EE3ng.");
    return { valid: false, warningsVi, errorsVi };
  }
  const seenHandles = /* @__PURE__ */ new Set();
  let duplicateHandles = 0;
  let missingBlocks = 0;
  let missingLayers = 0;
  for (const ent of doc.entities) {
    if (ent.handle) {
      const norm = ent.handle.trim().toUpperCase();
      if (seenHandles.has(norm)) duplicateHandles++;
      seenHandles.add(norm);
    }
    if (!doc.layers[ent.layer]) {
      missingLayers++;
    }
    if (ent.type === "INSERT" && !doc.blocks[ent.blockName]) {
      missingBlocks++;
    }
  }
  if (duplicateHandles > 0) {
    warningsVi.push(`C\xF3 ${duplicateHandles} handle tr\xF9ng l\u1EB7p \u2014 b\u1ED9 xu\u1EA5t s\u1EBD t\u1EF1 \u0111\u1ED9ng c\u1EA5p handle duy nh\u1EA5t.`);
  }
  if (missingLayers > 0) {
    warningsVi.push(`C\xF3 ${missingLayers} \u0111\u1ED1i t\u01B0\u1EE3ng thu\u1ED9c layer ch\u01B0a khai b\xE1o \u2014 s\u1EBD t\u1EF1 \u0111\u1ED9ng b\u1ED5 sung v\xE0o b\u1EA3ng LAYER.`);
  }
  if (missingBlocks > 0) {
    warningsVi.push(`C\xF3 ${missingBlocks} Block ch\xE8n (INSERT) thi\u1EBFu \u0111\u1ECBnh ngh\u0129a Block t\u01B0\u01A1ng \u1EE9ng.`);
  }
  if (doc.entities.length === 0) {
    warningsVi.push("B\u1EA3n v\u1EBD CAD hi\u1EC7n kh\xF4ng c\xF3 \u0111\u1ED1i t\u01B0\u1EE3ng n\xE0o.");
  }
  return {
    valid: errorsVi.length === 0,
    warningsVi,
    errorsVi
  };
}
var init_CADExportValidator = __esm({
  "src/cad/export/CADExportValidator.ts"() {
  }
});

// src/utils/brandLogoSvg.ts
function getHachihiLogoSvgMarkup(size = 28, variant = "light", idSuffix = "mark") {
  const gradId = `hachihiSvgBg_${idSuffix}`;
  const isDark = variant === "dark";
  const startStop = isDark ? "#2563EB" : "#155EEF";
  const endStop = isDark ? "#1E293B" : "#0F172A";
  const frameStroke = isDark ? "#7DD3FC" : "#60A5FA";
  const frameOpacity = isDark ? "0.62" : "0.45";
  const outerBorder = isDark ? '<rect x="0.75" y="0.75" width="62.5" height="62.5" rx="13.25" stroke="#38BDF8" stroke-opacity="0.35" stroke-width="1.5"/>' : '<rect x="0.75" y="0.75" width="62.5" height="62.5" rx="13.25" stroke="#1E40AF" stroke-opacity="0.22" stroke-width="1.5"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;flex-shrink:0;">
  <defs>
    <linearGradient id="${gradId}" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${startStop}"/>
      <stop offset="100%" stop-color="${endStop}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="url(#${gradId})"/>
  ${outerBorder}
  <rect x="6" y="6" width="52" height="52" rx="10" stroke="${frameStroke}" stroke-opacity="${frameOpacity}" stroke-width="1.25"/>
  <path d="M19 16V48M45 16V48M19 32H45" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M24 20V27L29 32L24 37V44M40 20V27L35 32L40 37V44" stroke="#38BDF8" stroke-opacity="0.88" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="19" cy="16" r="3" fill="#38BDF8"/>
  <circle cx="45" cy="16" r="3" fill="#FBBF24"/>
  <circle cx="19" cy="48" r="3" fill="#38BDF8"/>
  <circle cx="45" cy="48" r="3" fill="#FBBF24"/>
  <circle cx="19" cy="32" r="3.2" fill="#38BDF8"/>
  <circle cx="45" cy="32" r="3.2" fill="#FBBF24"/>
  <circle cx="32" cy="32" r="3.4" fill="#38BDF8"/>
</svg>`;
}
var init_brandLogoSvg = __esm({
  "src/utils/brandLogoSvg.ts"() {
  }
});

// src/utils/pdfScale.ts
var pdfScale_exports = {};
__export(pdfScale_exports, {
  DEFAULT_PDF_MARGINS_MM: () => DEFAULT_PDF_MARGINS_MM,
  computeA4ScaleMetrics: () => computeA4ScaleMetrics,
  computePdfViewportFitScale: () => computePdfViewportFitScale,
  getPaperDimensionsMm: () => getPaperDimensionsMm,
  normalizePdfMargins: () => normalizePdfMargins
});
function normalizePdfMargins(margins, fallback = DEFAULT_PDF_MARGINS_MM) {
  const clamp = (val, fb) => {
    const n = typeof val === "number" ? val : Number(val);
    if (!Number.isFinite(n)) return fb;
    return Math.round(Math.max(0, Math.min(40, n)) * 10) / 10;
  };
  return {
    top: clamp(margins?.top, fallback.top),
    right: clamp(margins?.right, fallback.right),
    bottom: clamp(margins?.bottom, fallback.bottom),
    left: clamp(margins?.left, fallback.left)
  };
}
function computePdfViewportFitScale(contentWidth, contentHeight, viewportWidthMm, viewportHeightMm, options) {
  const autoFit = options?.autoFit ?? true;
  const paddingMm = Math.max(0, options?.paddingMm ?? 2);
  const safeContentW = Math.max(1e-3, contentWidth);
  const safeContentH = Math.max(1e-3, contentHeight);
  const safeVpW = Math.max(10, viewportWidthMm);
  const safeVpH = Math.max(10, viewportHeightMm);
  const availW = Math.max(4, safeVpW - paddingMm * 2);
  const availH = Math.max(4, safeVpH - paddingMm * 2);
  const fitScale = Math.min(availW / safeContentW, availH / safeContentH);
  let appliedScale = fitScale;
  if (!autoFit && options?.targetScaleDenominator && options.targetScaleDenominator > 0) {
    const pxPerMeter = normalizeScalePxPerMeter(options.pxPerMeter);
    const mmPerMeter = 1e3 / options.targetScaleDenominator;
    const requestedScale = mmPerMeter / pxPerMeter;
    if (Number.isFinite(requestedScale) && requestedScale > 0) {
      appliedScale = requestedScale;
    }
  }
  const width = Number((safeContentW * appliedScale).toFixed(2));
  const height = Number((safeContentH * appliedScale).toFixed(2));
  const offsetX = Number(((safeVpW - width) / 2).toFixed(2));
  const offsetY = Number(((safeVpH - height) / 2).toFixed(2));
  const clipped = width > safeVpW + 0.05 || height > safeVpH + 0.05;
  return {
    scale: appliedScale,
    width,
    height,
    offsetX,
    offsetY,
    clipped
  };
}
function getPaperDimensionsMm(paperSize, orientation) {
  const baseMap = {
    A4: { short: 210, long: 297, format: "a4" },
    A3: { short: 297, long: 420, format: "a3" },
    A2: { short: 420, long: 594, format: "a2" },
    A1: { short: 594, long: 841, format: "a1" }
  };
  const spec = baseMap[paperSize] || baseMap.A4;
  return orientation === "landscape" ? { widthMm: spec.long, heightMm: spec.short, format: spec.format } : { widthMm: spec.short, heightMm: spec.long, format: spec.format };
}
function computeA4ScaleMetrics(bounds, pxPerMeterRaw, orientation = "landscape", options) {
  const dims = getPaperDimensionsMm(options?.paperSize || "A4", orientation);
  const pageWidthMm = dims.widthMm;
  const pageHeightMm = dims.heightMm;
  const marginsMm = normalizePdfMargins(options?.margins);
  const marginMm = Number(
    ((marginsMm.top + marginsMm.right + marginsMm.bottom + marginsMm.left) / 4).toFixed(2)
  );
  const framePaddingMm = 5;
  const headerHeightMm = 15;
  const scaleStripHeightMm = 9;
  const titleBlockHeightMm = 23;
  const includeLegendPanel = options?.includeLegendPanel ?? true;
  const autoFit = options?.autoFit ?? true;
  const contentW = Math.max(60, pageWidthMm - marginsMm.left - marginsMm.right - framePaddingMm);
  const contentH = Math.max(
    60,
    pageHeightMm - marginsMm.top - marginsMm.bottom - framePaddingMm - headerHeightMm - scaleStripHeightMm - titleBlockHeightMm
  );
  const legendReserveW = includeLegendPanel && orientation === "landscape" ? 66 : 0;
  const legendReserveH = includeLegendPanel && orientation === "portrait" ? 54 : 0;
  const drawAreaWidthMm = Math.max(60, contentW - legendReserveW - (legendReserveW > 0 ? 3 : 0));
  const drawAreaHeightMm = Math.max(60, contentH - legendReserveH - (legendReserveH > 0 ? 3 : 0));
  const safeW = Math.max(100, bounds.width);
  const safeH = Math.max(100, bounds.height);
  const pxPerMeter = normalizeScalePxPerMeter(pxPerMeterRaw);
  const fit = computePdfViewportFitScale(safeW, safeH, drawAreaWidthMm, drawAreaHeightMm, {
    autoFit,
    paddingMm: 2,
    targetScaleDenominator: options?.targetScaleDenominator,
    pxPerMeter
  });
  const mmPerWorldPx = fit.scale;
  const renderedDrawWidthMm = fit.width;
  const renderedDrawHeightMm = fit.height;
  const printedMmPerMeter = mmPerWorldPx * pxPerMeter;
  const realWorldWidthMeters = Number((safeW / pxPerMeter).toFixed(2));
  const realWorldHeightMeters = Number((safeH / pxPerMeter).toFixed(2));
  const engineeringRatioDenominator = Math.max(1, Math.round(1e3 / Math.max(0.05, printedMmPerMeter)));
  const scaleRatioLabel = `1:${engineeringRatioDenominator}`;
  const candidateTotals = [0.5, 1, 2, 4, 5, 10, 20, 40, 50, 100, 200, 500];
  let chosenTotal = 5;
  let bestDist = Infinity;
  for (const m of candidateTotals) {
    const wMm = m * printedMmPerMeter;
    if (wMm >= 22 && wMm <= 56) {
      chosenTotal = m;
      bestDist = 0;
      break;
    }
    const dist = Math.abs(wMm - 38);
    if (dist < bestDist) {
      bestDist = dist;
      chosenTotal = m;
    }
  }
  const rawBarWidthMm = chosenTotal * printedMmPerMeter;
  const clampedBarWidthMm = Number(Math.max(18, Math.min(64, rawBarWidthMm)).toFixed(2));
  const segments = 4;
  const segmentMeters = Number((chosenTotal / segments).toFixed(2));
  const ticks = [0, Number((chosenTotal / 2).toFixed(2)), chosenTotal];
  return {
    pageWidthMm,
    pageHeightMm,
    marginMm,
    marginsMm,
    drawAreaWidthMm: Number(drawAreaWidthMm.toFixed(2)),
    drawAreaHeightMm: Number(drawAreaHeightMm.toFixed(2)),
    renderedDrawWidthMm,
    renderedDrawHeightMm,
    mmPerWorldPx,
    pxPerMeter,
    printedMmPerMeter: Number(printedMmPerMeter.toFixed(3)),
    realWorldWidthMeters,
    realWorldHeightMeters,
    engineeringRatioDenominator,
    scaleRatioLabel,
    autoFitApplied: autoFit,
    scaleBar: {
      totalMeters: chosenTotal,
      segmentMeters,
      segments,
      barWidthMm: clampedBarWidthMm,
      ticks
    }
  };
}
var DEFAULT_PDF_MARGINS_MM;
var init_pdfScale = __esm({
  "src/utils/pdfScale.ts"() {
    init_scaleUtils();
    DEFAULT_PDF_MARGINS_MM = {
      top: 8,
      right: 8,
      bottom: 8,
      left: 8
    };
  }
});

// src/utils/pdfExporter.ts
var pdfExporter_exports = {};
__export(pdfExporter_exports, {
  DEFAULT_PDF_MARGINS_MM: () => DEFAULT_PDF_MARGINS_MM,
  buildA4PdfArtifact: () => buildA4PdfArtifact,
  buildCadDocumentPdfArtifact: () => buildCadDocumentPdfArtifact,
  buildTechnicalPdfArtifact: () => buildTechnicalPdfArtifact,
  computeA4ScaleMetrics: () => computeA4ScaleMetrics,
  computePdfViewportFitScale: () => computePdfViewportFitScale,
  exportCadDocumentToPdf: () => exportCadDocumentToPdf,
  exportCanvasToA4Pdf: () => exportCanvasToA4Pdf,
  exportTechnicalPdf: () => exportTechnicalPdf,
  fitBoxPreserveAspectRatio: () => fitBoxPreserveAspectRatio,
  getPaperDimensionsMm: () => getPaperDimensionsMm,
  normalizePdfMargins: () => normalizePdfMargins,
  sanitizeClonedDocForHtml2Canvas: () => sanitizeClonedDocForHtml2Canvas
});
function emitPdfProgress(onProgress, percent, stage, currentPage, totalPages) {
  if (!onProgress) return;
  try {
    onProgress({
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      stage,
      currentPage,
      totalPages
    });
  } catch {
  }
}
async function yieldForProgressUi(onProgress) {
  if (!onProgress || typeof window === "undefined") return;
  await new Promise((resolve) => window.setTimeout(resolve, 0));
}
function parseDrawingScaleDenominator(drawingScale) {
  if (!drawingScale) return void 0;
  const match = drawingScale.match(/1\s*:\s*(\d+(?:\.\d+)?)/);
  if (!match) return void 0;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : void 0;
}
function resolvePdfFloorSheets(project, floorScope) {
  const sortedFloors = [...project.floors || []].sort((a, b) => a.level - b.level);
  const isFloorBased = ["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode);
  if (floorScope === "active") {
    const active = sortedFloors.find((f) => f.id === project.activeFloorId);
    if (active) {
      return [{ floorScopeId: active.id, label: active.name, isComposite: false }];
    }
  } else if (floorScope && floorScope !== "all" && floorScope !== "__ALL__") {
    const matched = sortedFloors.find((f) => f.id === floorScope);
    if (matched) {
      return [{ floorScopeId: matched.id, label: matched.name, isComposite: false }];
    }
  }
  if (isFloorBased && sortedFloors.length > 1) {
    return [
      {
        floorScopeId: "__ALL__",
        label: `To\xE0n b\u1ED9 t\xF2a nh\xE0 (${sortedFloors.length} t\u1EA7ng)`,
        isComposite: true
      },
      ...sortedFloors.map((f) => ({
        floorScopeId: f.id,
        label: f.name,
        isComposite: false
      }))
    ];
  }
  const single = sortedFloors[0];
  return [
    {
      floorScopeId: sortedFloors.length > 1 ? "__ALL__" : single?.id || "__ALL__",
      label: sortedFloors.length > 1 ? `To\xE0n b\u1ED9 t\xF2a nh\xE0 (${sortedFloors.length} t\u1EA7ng)` : single?.name || "To\xE0n b\u1ED9 b\u1EA3n v\u1EBD",
      isComposite: false
    }
  ];
}
function fitBoxPreserveAspectRatio(srcW, srcH, boxW, boxH) {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeBoxW = Math.max(1, boxW);
  const safeBoxH = Math.max(1, boxH);
  const ratio = Math.min(safeBoxW / safeSrcW, safeBoxH / safeSrcH);
  const width = Number((safeSrcW * ratio).toFixed(2));
  const height = Number((safeSrcH * ratio).toFixed(2));
  const offsetX = Number(((safeBoxW - width) / 2).toFixed(2));
  const offsetY = Number(((safeBoxH - height) / 2).toFixed(2));
  return { width, height, offsetX, offsetY };
}
function mmToPx(mm) {
  return Math.round(mm * MM_TO_PX_96DPI);
}
function escapeHtml(input) {
  return String(input).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function sanitizeClonedDocForHtml2Canvas(clonedDoc) {
  const styleNodes = Array.from(clonedDoc.querySelectorAll('style, link[rel="stylesheet"]'));
  for (const node of styleNodes) {
    if (node.tagName === "STYLE") {
      const css = node.textContent || "";
      if (css.includes("oklch(") || css.includes("oklab(") || css.includes("color-mix(") || css.includes("--tw-")) {
        node.remove();
      }
    } else if (node.tagName === "LINK") {
      const href = node.href || "";
      if (!href.includes("fonts.googleapis.com")) {
        node.remove();
      }
    }
  }
  clonedDoc.documentElement.classList.remove("dark");
  clonedDoc.documentElement.style.backgroundColor = "#ffffff";
  clonedDoc.documentElement.style.color = "#0f172a";
  clonedDoc.body.style.backgroundColor = "#ffffff";
  clonedDoc.body.style.color = "#0f172a";
  clonedDoc.body.style.margin = "0";
  clonedDoc.body.style.padding = "0";
}
async function rasterizeSvgMarkupToPng(svgMarkup, bounds, backgroundColor = "#ffffff") {
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const urlApi = window.URL || window.webkitURL || window;
  const blobUrl = urlApi.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Kh\xF4ng th\u1EC3 k\u1EBFt xu\u1EA5t SVG sang \u1EA3nh cho PDF."));
      image.src = blobUrl;
    });
    const safeBoundsW = Math.max(1, bounds.width);
    const safeBoundsH = Math.max(1, bounds.height);
    const targetMaxDim = 2800;
    const minDimScale = Math.max(480 / safeBoundsW, 360 / safeBoundsH, 1.75);
    const maxDimScale = 3600 / Math.max(safeBoundsW, safeBoundsH);
    const scale = Math.min(
      Math.max(minDimScale, Math.min(3, targetMaxDim / Math.max(safeBoundsW, safeBoundsH))),
      Math.max(1.75, maxDimScale)
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(120, Math.round(safeBoundsW * scale));
    canvas.height = Math.max(120, Math.round(safeBoundsH * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Tr\xECnh duy\u1EC7t kh\xF4ng h\u1ED7 tr\u1EE3 2D Canvas \u0111\u1EC3 t\u1EA1o PDF.");
    }
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    urlApi.revokeObjectURL(blobUrl);
  }
}
function buildLegendHtml(legendData, orientation) {
  const maxComponents = orientation === "landscape" ? 14 : 8;
  const maxCables = orientation === "landscape" ? 8 : 5;
  const visibleComponents = legendData.components.slice(0, maxComponents);
  const visibleCables = legendData.cables.slice(0, maxCables);
  const totalWatts = legendData.components.reduce((sum, c) => sum + c.totalWatts, 0);
  const totalMeters = legendData.cables.reduce((sum, c) => sum + c.totalMeters, 0);
  const compRows = visibleComponents.length === 0 ? `<tr><td colspan="3" style="padding:8px 6px;color:#64748b;text-align:center;font-size:9px;">Ch\u01B0a c\xF3 thi\u1EBFt b\u1ECB tr\xEAn ph\u1EA1m vi ch\u1ECDn</td></tr>` : visibleComponents.map((item) => {
    const safeImg = sanitizeSafeImageUrl(item.customImageUrl);
    const swatch = safeImg ? `<img src="${escapeHtml(safeImg)}" style="width:14px;height:14px;object-fit:contain;border-radius:2px;display:block;" />` : `<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${escapeHtml(item.accentColor)};border:1px solid #cbd5e1;"></span>`;
    return `
              <tr style="border-bottom:1px solid #e2e8f0;">
                <td style="padding:3.5px 4px;width:18px;vertical-align:middle;">${swatch}</td>
                <td style="padding:3.5px 4px;vertical-align:middle;">
                  <div style="font-size:9px;font-weight:700;color:#0f172a;line-height:1.2;">${escapeHtml(item.label)}</div>
                  <div style="font-size:8px;color:#475569;line-height:1.2;">${escapeHtml(item.subLabel.slice(0, 26))}</div>
                </td>
                <td style="padding:3.5px 4px;text-align:right;vertical-align:middle;font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:700;color:#155eef;white-space:nowrap;">\xD7${item.count}</td>
              </tr>
            `;
  }).join("");
  const cableRows = visibleCables.length === 0 ? "" : visibleCables.map((cab) => {
    return `
              <tr style="border-bottom:1px solid #e2e8f0;">
                <td style="padding:3px 4px;width:20px;vertical-align:middle;">
                  <span style="display:inline-block;width:14px;height:3px;background:${escapeHtml(cab.color)};border-radius:1px;"></span>
                </td>
                <td style="padding:3px 4px;font-size:8.5px;font-weight:600;color:#1e293b;vertical-align:middle;">${escapeHtml(cab.label)}</td>
                <td style="padding:3px 4px;text-align:right;font-family:'JetBrains Mono',monospace;font-size:8.5px;color:#334155;vertical-align:middle;white-space:nowrap;">\xD7${cab.count} (${cab.totalMeters}m)</td>
              </tr>
            `;
  }).join("");
  return `
    <div style="border:1px solid #cbd5e1;background:#ffffff;display:flex;flex-direction:column;height:100%;box-sizing:border-box;">
      <div style="background:#14213d;color:#ffffff;padding:5px 8px;display:flex;align-items:center;justify-content:space-between;">
        <span style="font-size:9.5px;font-weight:700;letter-spacing:0.03em;">CH\xDA GI\u1EA2I K\xDD HI\u1EC6U (LEGEND)</span>
        <span style="font-size:8px;color:#cbd5e1;font-family:'JetBrains Mono',monospace;">${escapeHtml(legendData.scope === "activeFloor" ? "T\u1EA7ng hi\u1EC7n t\u1EA1i" : "To\xE0n d\u1EF1 \xE1n")}</span>
      </div>
      <div style="flex:1;overflow:hidden;padding:4px 6px;display:flex;flex-direction:column;gap:6px;">
        <div>
          <div style="font-size:8px;font-weight:700;color:#475569;margin-bottom:2px;letter-spacing:0.04em;">THI\u1EBET B\u1ECA (${legendData.totalDevices})</div>
          <table style="width:100%;border-collapse:collapse;">
            <tbody>${compRows}</tbody>
          </table>
          ${legendData.components.length > maxComponents ? `<div style="font-size:8px;color:#64748b;padding-top:2px;">+ ${legendData.components.length - maxComponents} nh\xF3m thi\u1EBFt b\u1ECB kh\xE1c...</div>` : ""}
        </div>
        ${visibleCables.length > 0 ? `<div>
                <div style="font-size:8px;font-weight:700;color:#475569;margin-bottom:2px;letter-spacing:0.04em;">TUY\u1EBEN C\xC1P (${legendData.totalCables})</div>
                <table style="width:100%;border-collapse:collapse;">
                  <tbody>${cableRows}</tbody>
                </table>
              </div>` : ""}
      </div>
      <div style="border-top:1px solid #cbd5e1;background:#f8fafc;padding:4px 8px;display:flex;justify-content:space-between;font-size:8.5px;font-family:'JetBrains Mono',monospace;color:#0f172a;">
        <span>C\xE1p: <strong>${totalMeters.toFixed(1)}m</strong></span>
        <span>C\xF4ng su\u1EA5t: <strong>${totalWatts}W</strong></span>
      </div>
    </div>
  `;
}
function buildScaleBarHtml(metrics, customDrawingScale) {
  const barPx = Math.min(220, mmToPx(metrics.scaleBar.barWidthMm));
  const segPx = Math.max(14, Math.round(barPx / metrics.scaleBar.segments));
  const segsHtml = Array.from({ length: metrics.scaleBar.segments }).map((_, idx) => {
    const bg = idx % 2 === 0 ? "#0f172a" : "#ffffff";
    return `<div style="width:${segPx}px;height:6px;background:${bg};border-right:${idx < metrics.scaleBar.segments - 1 ? "1px solid #0f172a" : "none"};box-sizing:border-box;"></div>`;
  }).join("");
  const scaleBadge = metrics.autoFitApplied ? `${metrics.scaleRatioLabel} (Auto-Fit)` : customDrawingScale && customDrawingScale !== metrics.scaleRatioLabel ? `${metrics.scaleRatioLabel} \xB7 ${customDrawingScale}` : metrics.scaleRatioLabel;
  return `
    <div style="border-top:1px solid #cbd5e1;background:#f8fafc;padding:4px 8px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box;flex-shrink:0;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="font-size:8px;font-weight:700;color:#0f172a;letter-spacing:0.03em;">TH\u01AF\u1EDAC T\u1EF6 L\u1EC6</span>
        <div style="display:flex;flex-direction:column;">
          <div style="display:flex;border:1px solid #0f172a;width:${segPx * metrics.scaleBar.segments}px;">
            ${segsHtml}
          </div>
          <div style="display:flex;justify-content:space-between;width:${segPx * metrics.scaleBar.segments}px;margin-top:1px;font-family:'JetBrains Mono',monospace;font-size:7.5px;color:#334155;">
            <span>0m</span>
            <span>${metrics.scaleBar.ticks[1]}m</span>
            <span>${metrics.scaleBar.ticks[2]}m</span>
          </div>
        </div>
      </div>
      <div style="text-align:right;font-family:'JetBrains Mono',monospace;font-size:8px;color:#475569;">
        <div><strong style="color:#155eef;">${escapeHtml(scaleBadge)}</strong></div>
        <div>Khung: ${metrics.realWorldWidthMeters}m \xD7 ${metrics.realWorldHeightMeters}m \xB7 ${metrics.pxPerMeter}px/m</div>
      </div>
    </div>
  `;
}
function buildTitleBlockHtml(project, metrics, options) {
  const dateStr = (/* @__PURE__ */ new Date()).toLocaleDateString("vi-VN");
  const paperLabel = options.paperSize || "A4";
  const scaleText = options.drawingScale.trim() ? `${metrics.scaleRatioLabel} (${options.drawingScale.trim()})` : metrics.scaleRatioLabel;
  return `
    <table style="width:100%;border-collapse:collapse;border:1.5px solid #14213d;font-size:9px;background:#ffffff;color:#0f172a;">
      <tbody>
        <tr>
          <td rowspan="2" style="border:1px solid #14213d;padding:5px 8px;width:36%;vertical-align:middle;">
            <div style="display:flex;align-items:center;gap:8px;">
              ${getHachihiLogoSvgMarkup(24, "light", `pdf_${options.pageNumber}`)}
              <div style="min-width:0;">
                <div style="font-size:8px;font-weight:700;color:#155eef;letter-spacing:0.04em;">HACHIHI NETWORK &amp; ELECTRICAL DESIGNER \xB7 hachihi.vn</div>
                <div style="font-size:11px;font-weight:800;color:#0f172a;margin-top:2px;">${escapeHtml(project.name)}</div>
                <div style="font-size:7.5px;color:#475569;margin-top:1px;">${options.subtitle ? `${escapeHtml(options.subtitle)} \xB7 ` : ""}Hotline: 093 384 2126 \xB7 App v${escapeHtml(APP_VERSION)} (${escapeHtml(APP_BUILD_HASH)})</div>
              </div>
            </div>
          </td>
          <td style="border:1px solid #14213d;padding:4px 7px;">
            <span style="color:#64748b;">S\u1ED1 hi\u1EC7u:</span> <strong style="font-family:'JetBrains Mono',monospace;">${escapeHtml(options.drawingCode)}</strong>
          </td>
          <td style="border:1px solid #14213d;padding:4px 7px;">
            <span style="color:#64748b;">T\u1EF7 l\u1EC7:</span> <strong style="font-family:'JetBrains Mono',monospace;">${escapeHtml(scaleText)}</strong>
          </td>
          <td style="border:1px solid #14213d;padding:4px 7px;">
            <span style="color:#64748b;">Kh\u1ED5 gi\u1EA5y:</span> <strong>ISO ${escapeHtml(paperLabel)} (${options.orientation === "landscape" ? "Ngang" : "D\u1ECDc"})</strong>
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #14213d;padding:4px 7px;">
            <span style="color:#64748b;">K\u1EF9 s\u01B0:</span> <strong>${escapeHtml(project.author || "K\u1EF9 s\u01B0 h\u1EC7 th\u1ED1ng")}</strong>
          </td>
          <td style="border:1px solid #14213d;padding:4px 7px;">
            <span style="color:#64748b;">Ng\xE0y xu\u1EA5t:</span> <strong style="font-family:'JetBrains Mono',monospace;">${dateStr}</strong>
          </td>
          <td style="border:1px solid #14213d;padding:4px 7px;">
            <span style="color:#64748b;">Phi\xEAn b\u1EA3n:</span> <strong style="font-family:'JetBrains Mono',monospace;">T\xE0i li\u1EC7u v${escapeHtml(project.version)} \xB7 Ph\u1EA7n m\u1EC1m v${escapeHtml(APP_VERSION)} \xB7 Trang ${options.pageNumber}/${options.totalPages}</strong>
          </td>
        </tr>
      </tbody>
    </table>
  `;
}
function createA4DrawingPageElement(project, metrics, legendData, options) {
  const paperLabel = options.paperSize || "A4";
  const pagePxW = mmToPx(metrics.pageWidthMm);
  const pagePxH = mmToPx(metrics.pageHeightMm);
  const margins = metrics.marginsMm || normalizePdfMargins();
  const activeFloor = project.floors.find((f) => f.id === project.activeFloorId);
  const floorBadge = options.floorLabel || (activeFloor ? activeFloor.name : "To\xE0n b\u1ED9 t\u1EA7ng");
  const pageNumber = options.pageNumber ?? 1;
  const pageEl = document.createElement("div");
  pageEl.style.width = `${pagePxW}px`;
  pageEl.style.height = `${pagePxH}px`;
  pageEl.style.overflow = "hidden";
  pageEl.style.padding = `${mmToPx(margins.top)}px ${mmToPx(margins.right)}px ${mmToPx(margins.bottom)}px ${mmToPx(margins.left)}px`;
  pageEl.style.boxSizing = "border-box";
  pageEl.style.background = "#ffffff";
  pageEl.style.color = "#0f172a";
  pageEl.style.fontFamily = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  pageEl.style.display = "flex";
  pageEl.style.flexDirection = "column";
  const flexDirection = options.orientation === "landscape" ? "row" : "column";
  const legendPanelHtml = options.includeLegendPanel ? `<div style="${options.orientation === "landscape" ? `width:${mmToPx(66)}px;min-height:0;flex-shrink:0;` : `width:100%;height:${mmToPx(54)}px;flex-shrink:0;`}">${buildLegendHtml(legendData, options.orientation)}</div>` : "";
  pageEl.innerHTML = `
    <div style="border:1.5px solid #14213d;flex:1;display:flex;flex-direction:column;padding:8px;box-sizing:border-box;gap:8px;background:#ffffff;min-height:0;">
      <!-- Top Sheet Header -->
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #155eef;padding-bottom:5px;flex-shrink:0;">
        <div>
          <div style="font-size:8.5px;font-weight:700;color:#155eef;letter-spacing:0.05em;">B\u1EA2N V\u1EBC K\u1EF8 THU\u1EACT H\u1EA0 T\u1EA6NG M\u1EA0NG &amp; \u0110I\u1EC6N</div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;margin-top:1px;">${escapeHtml(project.name)}</div>
        </div>
        <div style="text-align:right;font-size:9px;color:#475569;font-family:'JetBrains Mono',monospace;">
          <div>Ch\u1EBF \u0111\u1ED9: <strong style="color:#0f172a;">${escapeHtml(project.activeMode.toUpperCase())}</strong> \xB7 ${escapeHtml(floorBadge)}</div>
          <div>Chu\u1EA9n xu\u1EA5t: ISO ${escapeHtml(paperLabel)} ${metrics.pageWidthMm}\xD7${metrics.pageHeightMm}mm \xB7 ${escapeHtml(metrics.scaleRatioLabel)}</div>
        </div>
      </div>

      <!-- Canvas Drawing Viewport + Non-overlapping Scale Bar + Optional Legend Panel -->
      <div style="flex:1;display:flex;flex-direction:${flexDirection};gap:10px;min-height:0;align-items:stretch;">
        <div style="flex:1;min-width:0;min-height:0;border:1px solid #cbd5e1;background:#ffffff;display:flex;flex-direction:column;box-sizing:border-box;">
          <div data-pdf-diagram-viewport="true" style="flex:1;min-height:0;width:100%;background:#ffffff;box-sizing:border-box;"></div>
          ${buildScaleBarHtml(metrics, options.drawingScale)}
        </div>
        ${legendPanelHtml}
      </div>

      <!-- Bottom Engineering Title Block -->
      <div style="flex-shrink:0;">
        ${buildTitleBlockHtml(project, metrics, {
    drawingCode: options.drawingCode,
    drawingScale: options.drawingScale,
    orientation: options.orientation,
    paperSize: paperLabel,
    pageNumber,
    totalPages: options.totalPages,
    subtitle: `S\u01A1 \u0111\u1ED3 ${project.activeMode.toUpperCase()} \xB7 ${floorBadge}`
  })}
      </div>
    </div>
  `;
  return pageEl;
}
function createA4AppendixPageElement(project, metrics, options) {
  const pagePxW = mmToPx(metrics.pageWidthMm);
  const pagePxH = mmToPx(metrics.pageHeightMm);
  const margins = metrics.marginsMm || normalizePdfMargins();
  const pageEl = document.createElement("div");
  pageEl.style.width = `${pagePxW}px`;
  pageEl.style.height = `${pagePxH}px`;
  pageEl.style.overflow = "hidden";
  pageEl.style.padding = `${mmToPx(margins.top)}px ${mmToPx(margins.right)}px ${mmToPx(margins.bottom)}px ${mmToPx(margins.left)}px`;
  pageEl.style.boxSizing = "border-box";
  pageEl.style.background = "#ffffff";
  pageEl.style.color = "#0f172a";
  pageEl.style.fontFamily = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  pageEl.style.display = "flex";
  pageEl.style.flexDirection = "column";
  pageEl.innerHTML = `
    <div style="border:1.5px solid #14213d;flex:1;display:flex;flex-direction:column;padding:10px;box-sizing:border-box;gap:8px;background:#ffffff;">
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #155eef;padding-bottom:5px;flex-shrink:0;">
        <div>
          <div style="font-size:8.5px;font-weight:700;color:#155eef;letter-spacing:0.05em;">PH\u1EE4 L\u1EE4C H\u1ED2 S\u01A0 K\u1EF8 THU\u1EACT</div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;">${escapeHtml(options.title)}</div>
        </div>
        <div style="font-size:9px;color:#475569;font-family:'JetBrains Mono',monospace;">
          ${escapeHtml(project.name)} \xB7 Trang ${options.pageNumber}/${options.totalPages}
        </div>
      </div>

      <div style="flex:1;overflow:hidden;">
        ${options.bodyHtml}
      </div>

      <div style="flex-shrink:0;">
        ${buildTitleBlockHtml(project, metrics, {
    drawingCode: options.drawingCode,
    drawingScale: options.drawingScale,
    orientation: options.orientation,
    paperSize: options.paperSize,
    pageNumber: options.pageNumber,
    totalPages: options.totalPages,
    subtitle: options.title
  })}
      </div>
    </div>
  `;
  return pageEl;
}
function buildRackAppendixHtml(project) {
  const cards = project.racks.slice(0, 4).map((rack) => {
    const stats = getRackStatistics(rack, project.assets);
    const frontEntries = Object.entries(rack.slots || {}).sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 14);
    const rearEntries = Object.entries(rack.rearSlots || {}).sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 14);
    const renderRows = (entries) => {
      if (entries.length === 0) {
        return `<tr><td colspan="2" style="padding:4px;text-align:center;color:#94a3b8;font-size:8.5px;">Tr\u1ED1ng</td></tr>`;
      }
      return entries.map(([uStr, assetId]) => {
        const asset = project.assets[assetId];
        const u = parseInt(uStr, 10);
        const h = asset ? getAssetUHeight(asset) : 1;
        const uLabel = h > 1 ? `U${u}-${u + h - 1}` : `U${u}`;
        return `
              <tr>
                <td style="border:1px solid #cbd5e1;padding:2.5px 5px;font-family:'JetBrains Mono',monospace;font-size:8.5px;width:44px;">${uLabel}</td>
                <td style="border:1px solid #cbd5e1;padding:2.5px 5px;font-size:8.5px;">${escapeHtml(asset?.name || assetId)}</td>
              </tr>
            `;
      }).join("");
    };
    return `
        <div style="border:1px solid #cbd5e1;padding:8px;background:#ffffff;box-sizing:border-box;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px;">
            <div>
              <div style="font-size:10px;font-weight:700;color:#0f172a;">${escapeHtml(rack.name)} (${rack.totalUnits}U)</div>
              <div style="font-size:8.5px;color:#475569;">Tr\u01B0\u1EDBc: ${stats.frontUsedUnits}U \xB7 Sau: ${stats.rearUsedUnits}U \xB7 Tr\u1ED1ng tr\u01B0\u1EDBc: ${stats.frontFreeUnits}U</div>
            </div>
            <div style="text-align:right;font-family:'JetBrains Mono',monospace;font-size:8.5px;">
              <div style="font-weight:700;color:#155eef;">${stats.totalPowerWatts} W</div>
              <div style="color:#475569;">${stats.totalWeightKg.toFixed(1)}/${rack.maxLoadKg || 1e3} kg</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div>
              <div style="font-size:8.5px;font-weight:700;color:#334155;margin-bottom:3px;">M\u1EB7t Tr\u01B0\u1EDBc (${frontEntries.length})</div>
              <table style="width:100%;border-collapse:collapse;"><tbody>${renderRows(frontEntries)}</tbody></table>
            </div>
            <div>
              <div style="font-size:8.5px;font-weight:700;color:#334155;margin-bottom:3px;">M\u1EB7t Sau (${rearEntries.length})</div>
              <table style="width:100%;border-collapse:collapse;"><tbody>${renderRows(rearEntries)}</tbody></table>
            </div>
          </div>
        </div>
      `;
  }).join("");
  return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">${cards}</div>`;
}
function buildScheduleAppendixHtml(project) {
  const assets = Object.values(project.assets).slice(0, 22);
  const cables = project.cables.slice(0, 22);
  const assetRows = assets.map((a) => {
    const rackName = project.racks.find((r) => r.id === a.rackId)?.name || "\u2014";
    return `
        <tr>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;font-family:'JetBrains Mono',monospace;">${escapeHtml(a.assetTag)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;font-weight:600;">${escapeHtml(a.name)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;">${escapeHtml(`${a.vendor} ${a.model}`)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;font-family:'JetBrains Mono',monospace;">${escapeHtml(a.ipAddress || "\u2014")}${a.vlan ? ` (V${escapeHtml(a.vlan)})` : ""}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;">${a.rackId ? escapeHtml(`${rackName} \xB7 U${a.rackUnitStart}`) : "\u2014"}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;text-align:right;font-family:'JetBrains Mono',monospace;">${a.powerWatts || 0}W</td>
        </tr>
      `;
  }).join("");
  const cableRows = cables.map((c) => {
    const src = project.nodes.find((n) => n.id === c.sourceNodeId)?.label || c.sourceNodeId;
    const tgt = project.nodes.find((n) => n.id === c.targetNodeId)?.label || c.targetNodeId;
    return `
        <tr>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;font-family:'JetBrains Mono',monospace;">${escapeHtml(c.cableCode)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;">${escapeHtml(src)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;">${escapeHtml(tgt)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;">${escapeHtml(c.cableType)}</td>
          <td style="border:1px solid #cbd5e1;padding:3px 5px;text-align:right;font-family:'JetBrains Mono',monospace;">${escapeHtml(c.bandwidth)} \xB7 ${c.lengthMeters || 0}m</td>
        </tr>
      `;
  }).join("");
  return `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:8.5px;">
      <div>
        <div style="font-size:9.5px;font-weight:700;color:#0f172a;margin-bottom:4px;">1. Danh m\u1EE5c thi\u1EBFt b\u1ECB (${Object.keys(project.assets).length})</div>
        <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">M\xE3 TS</th>
              <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">Thi\u1EBFt b\u1ECB</th>
              <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">Model / H\xE3ng</th>
              <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">IP / VLAN</th>
              <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">Rack / U</th>
              <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:right;">C\xF4ng su\u1EA5t</th>
            </tr>
          </thead>
          <tbody>${assetRows}</tbody>
        </table>
      </div>
      ${cables.length > 0 ? `<div>
              <div style="font-size:9.5px;font-weight:700;color:#0f172a;margin-bottom:4px;">2. Danh b\u1EA1 \u0111\u1EA5u n\u1ED1i c\xE1p (${project.cables.length})</div>
              <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;">
                <thead>
                  <tr style="background:#f1f5f9;">
                    <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">M\xE3 c\xE1p</th>
                    <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">Ngu\u1ED3n</th>
                    <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">\u0110\xEDch</th>
                    <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:left;">Chu\u1EA9n c\xE1p</th>
                    <th style="border:1px solid #cbd5e1;padding:3.5px 5px;text-align:right;">T\u1ED1c \u0111\u1ED9 / D\xE0i</th>
                  </tr>
                </thead>
                <tbody>${cableRows}</tbody>
              </table>
            </div>` : ""}
    </div>
  `;
}
function stampDiagramIntoPdfViewport(pdf, pageEl, viewportSelector, diagramPngDataUrl, srcWidth, srcHeight, pageWidthMm, pageHeightMm, options) {
  const pageRect = pageEl.getBoundingClientRect();
  const vpEl = pageEl.querySelector(viewportSelector);
  const vpRect = vpEl ? vpEl.getBoundingClientRect() : pageRect;
  const boxXmm = (vpRect.left - pageRect.left) / Math.max(1, pageRect.width) * pageWidthMm;
  const boxYmm = (vpRect.top - pageRect.top) / Math.max(1, pageRect.height) * pageHeightMm;
  const boxWmm = vpRect.width / Math.max(1, pageRect.width) * pageWidthMm;
  const boxHmm = vpRect.height / Math.max(1, pageRect.height) * pageHeightMm;
  const fit = computePdfViewportFitScale(srcWidth, srcHeight, boxWmm, boxHmm, {
    autoFit: options?.autoFit ?? true,
    paddingMm: options?.paddingMm ?? 2,
    targetScaleDenominator: options?.targetScaleDenominator,
    pxPerMeter: options?.pxPerMeter
  });
  if (fit.clipped && pdf.saveGraphicsState && pdf.rect && pdf.clip && pdf.restoreGraphicsState) {
    pdf.saveGraphicsState();
    pdf.rect(boxXmm, boxYmm, boxWmm, boxHmm, null);
    pdf.clip();
    pdf.addImage(
      diagramPngDataUrl,
      "PNG",
      boxXmm + fit.offsetX,
      boxYmm + fit.offsetY,
      fit.width,
      fit.height,
      void 0,
      "FAST"
    );
    pdf.restoreGraphicsState();
  } else {
    pdf.addImage(
      diagramPngDataUrl,
      "PNG",
      boxXmm + fit.offsetX,
      boxYmm + fit.offsetY,
      fit.width,
      fit.height,
      void 0,
      "FAST"
    );
  }
  return fit;
}
async function buildA4PdfArtifact(project, options) {
  const orientation = options?.orientation || "landscape";
  const autoFit = options?.autoFit ?? true;
  const margins = normalizePdfMargins(options?.margins);
  const onProgress = options?.onProgress;
  const includeLegendPanel = options?.includeLegendPanel ?? true;
  const includeRackElevation = options?.includeRackElevation ?? false;
  const includeTables = options?.includeTables ?? false;
  const drawingCode = options?.drawingCode?.trim() || "NET-ELV-01";
  const drawingScale = options?.drawingScale?.trim() || "";
  const targetScaleDenom = parseDrawingScaleDenominator(drawingScale);
  const legendScope = options?.legendScope || (["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode) ? "activeFloor" : "all");
  emitPdfProgress(onProgress, 8, "\u0110ang t\xEDnh BoundingBox & l\u1EC1 kh\u1ED5 gi\u1EA5y A4...");
  const floorSheets = resolvePdfFloorSheets(project, options?.floorScope ?? "active");
  const firstSheetScopeId = floorSheets[0]?.floorScopeId ?? "__ALL__";
  const bounds = computePureDiagramBounds(project, { floorScopeId: firstSheetScopeId });
  const scaleMetrics = computeA4ScaleMetrics(bounds, project.settings.scale, orientation, {
    includeLegendPanel,
    autoFit,
    targetScaleDenominator: targetScaleDenom,
    margins
  });
  const hasRackPage = includeRackElevation && project.racks.length > 0;
  const hasSchedulePage = includeTables && (Object.keys(project.assets).length > 0 || project.cables.length > 0);
  const totalPages = floorSheets.length + (hasRackPage ? 1 : 0) + (hasSchedulePage ? 1 : 0);
  if (typeof document === "undefined") {
    const { jsPDF: jsPDF2 } = await import("jspdf");
    const pdf = new jsPDF2({ orientation, unit: "mm", format: "a4", compress: true });
    let pageIdx = 0;
    for (const sheet of floorSheets) {
      if (pageIdx > 0) pdf.addPage("a4", orientation);
      pageIdx++;
      pdf.setFontSize(13);
      pdf.text(`HACHIHI 2D CAD - ${sheet.label}`, 12, 16);
      emitPdfProgress(
        onProgress,
        20 + pageIdx / Math.max(1, totalPages) * 65,
        `\u0110ang t\u1EA1o trang ${pageIdx}/${totalPages}...`,
        pageIdx,
        totalPages
      );
    }
    if (hasRackPage) {
      if (pageIdx > 0) pdf.addPage("a4", orientation);
      pageIdx++;
      pdf.text(`Rack Elevation Appendix (${project.racks.length})`, 12, 16);
    }
    if (hasSchedulePage) {
      if (pageIdx > 0) pdf.addPage("a4", orientation);
      pageIdx++;
      pdf.text(`Schedule Appendix`, 12, 16);
    }
    const safeName = (project.name || "HACHIHI_Network_Design").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "HACHIHI_Technical_Drawing";
    const uint8 = new Uint8Array(pdf.output("arraybuffer"));
    emitPdfProgress(onProgress, 100, "Ho\xE0n t\u1EA5t xu\u1EA5t t\u1EC7p PDF A4", pageIdx, pageIdx);
    return {
      blob: new Blob([uint8], { type: "application/pdf" }),
      uint8,
      filename: `${safeName}_A4_Technical.pdf`,
      pageCount: pageIdx,
      scaleMetrics
    };
  }
  const jobs = [];
  let nextPage = 1;
  for (let sIdx = 0; sIdx < floorSheets.length; sIdx++) {
    const sheet = floorSheets[sIdx];
    emitPdfProgress(
      onProgress,
      15 + (sIdx + 1) / Math.max(1, floorSheets.length) * 28,
      `\u0110ang k\u1EBFt xu\u1EA5t s\u01A1 \u0111\u1ED3 SVG (${sheet.label})...`,
      sIdx + 1,
      totalPages
    );
    await yieldForProgressUi(onProgress);
    const sheetBounds = computePureDiagramBounds(project, { floorScopeId: sheet.floorScopeId });
    const sheetMetrics = computeA4ScaleMetrics(sheetBounds, project.settings.scale, orientation, {
      includeLegendPanel,
      autoFit,
      targetScaleDenominator: targetScaleDenom,
      margins
    });
    const pureSvg = sheet.isComposite ? generateCompositeBuildingSvgMarkup(project, { darkTheme: false, includeTitleBlock: false }) : generatePureSvgMarkup(project, {
      darkTheme: false,
      includeTitleBlock: false,
      floorScopeId: sheet.floorScopeId
    });
    const diagramPngDataUrl = await rasterizeSvgMarkupToPng(pureSvg, sheetBounds);
    const sheetProject = sheet.floorScopeId !== "__ALL__" && project.floors.some((f) => f.id === sheet.floorScopeId) ? { ...project, activeFloorId: sheet.floorScopeId } : project;
    const sheetLegendData = buildProjectLegendData(sheetProject, {
      scope: sheet.isComposite ? "all" : legendScope,
      includeCables: true
    });
    jobs.push({
      kind: "2d_diagram",
      diagramPngDataUrl,
      bounds: sheetBounds,
      element: createA4DrawingPageElement(sheetProject, sheetMetrics, sheetLegendData, {
        orientation,
        includeLegendPanel,
        drawingCode,
        drawingScale,
        pageNumber: nextPage++,
        floorLabel: sheet.label,
        totalPages
      })
    });
  }
  if (hasRackPage) {
    jobs.push({
      kind: "appendix",
      element: createA4AppendixPageElement(project, scaleMetrics, {
        orientation,
        drawingCode,
        drawingScale,
        pageNumber: nextPage++,
        totalPages,
        title: `H\u1ED3 s\u01A1 b\u1ED1 tr\xED T\u1EE7 Rack (${project.racks.length} t\u1EE7)`,
        bodyHtml: buildRackAppendixHtml(project)
      })
    });
  }
  if (hasSchedulePage) {
    jobs.push({
      kind: "appendix",
      element: createA4AppendixPageElement(project, scaleMetrics, {
        orientation,
        drawingCode,
        drawingScale,
        pageNumber: nextPage++,
        totalPages,
        title: "Danh m\u1EE5c Thi\u1EBFt b\u1ECB & Tuy\u1EBFn c\xE1p",
        bodyHtml: buildScheduleAppendixHtml(project)
      })
    });
  }
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf")
  ]);
  const stagingRoot = document.createElement("div");
  stagingRoot.style.position = "fixed";
  stagingRoot.style.left = "-99999px";
  stagingRoot.style.top = "0";
  stagingRoot.style.zIndex = "-1";
  stagingRoot.style.background = "#ffffff";
  stagingRoot.setAttribute("aria-hidden", "true");
  jobs.forEach((j) => stagingRoot.appendChild(j.element));
  document.body.appendChild(stagingRoot);
  try {
    await new Promise((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    const pdf = new jsPDF({
      orientation,
      unit: "mm",
      format: "a4",
      compress: true
    });
    const pixelRatio = options?.pixelRatio ?? 2;
    const pagePxW = mmToPx(scaleMetrics.pageWidthMm);
    const pagePxH = mmToPx(scaleMetrics.pageHeightMm);
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      emitPdfProgress(
        onProgress,
        50 + (i + 0.5) / Math.max(1, jobs.length) * 42,
        `\u0110ang render trang PDF ${i + 1}/${jobs.length}...`,
        i + 1,
        jobs.length
      );
      await yieldForProgressUi(onProgress);
      const canvas = await html2canvas(job.element, {
        scale: pixelRatio,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        width: pagePxW,
        height: pagePxH,
        windowWidth: pagePxW,
        windowHeight: pagePxH,
        onclone: (clonedDoc) => sanitizeClonedDocForHtml2Canvas(clonedDoc)
      });
      const imgData = canvas.toDataURL("image/png");
      if (i > 0) {
        pdf.addPage("a4", orientation);
      }
      pdf.addImage(
        imgData,
        "PNG",
        0,
        0,
        scaleMetrics.pageWidthMm,
        scaleMetrics.pageHeightMm,
        void 0,
        "FAST"
      );
      if (job.kind === "2d_diagram") {
        stampDiagramIntoPdfViewport(
          pdf,
          job.element,
          '[data-pdf-diagram-viewport="true"]',
          job.diagramPngDataUrl,
          job.bounds.width,
          job.bounds.height,
          scaleMetrics.pageWidthMm,
          scaleMetrics.pageHeightMm,
          {
            autoFit,
            paddingMm: 2,
            targetScaleDenominator: targetScaleDenom,
            pxPerMeter: project.settings.scale
          }
        );
      }
    }
    emitPdfProgress(onProgress, 96, "\u0110ang \u0111\xF3ng g\xF3i t\u1EC7p PDF ho\xE0n ch\u1EC9nh...", jobs.length, jobs.length);
    const safeName = (project.name || "HACHIHI_Network_Design").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "HACHIHI_Technical_Drawing";
    const filename = `${safeName}_A4_Technical.pdf`;
    const arrayBuffer = pdf.output("arraybuffer");
    const uint8 = new Uint8Array(arrayBuffer);
    const blob = new Blob([uint8], { type: "application/pdf" });
    emitPdfProgress(onProgress, 100, `\u0110\xE3 t\u1EA1o xong ${filename}`, jobs.length, jobs.length);
    return {
      blob,
      uint8,
      filename,
      pageCount: jobs.length,
      scaleMetrics
    };
  } finally {
    stagingRoot.remove();
  }
}
async function exportCanvasToA4Pdf(project, options) {
  const artifact = await buildA4PdfArtifact(project, options);
  const urlApi = window.URL || window.webkitURL;
  const blobUrl = urlApi.createObjectURL(artifact.blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = artifact.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => urlApi.revokeObjectURL(blobUrl), 1500);
  return {
    filename: artifact.filename,
    pageCount: artifact.pageCount,
    scaleMetrics: artifact.scaleMetrics
  };
}
function create3DFramePageElement(project, capture, metrics, legendData, options) {
  const margins = metrics.marginsMm || normalizePdfMargins();
  const headerTotalMm = 14;
  const titleBlockMm = 21;
  const padMm = 2.5;
  const legendReserveW = options.includeLegendPanel && options.orientation === "landscape" ? 66 : 0;
  const legendReserveH = options.includeLegendPanel && options.orientation === "portrait" ? 54 : 0;
  const boxXmm = margins.left + padMm;
  const boxYmm = margins.top + padMm + headerTotalMm + 2;
  const boxWmm = Math.max(
    60,
    metrics.pageWidthMm - margins.left - margins.right - padMm * 2 - legendReserveW - (legendReserveW > 0 ? 3 : 0)
  );
  const boxHmm = Math.max(
    60,
    metrics.pageHeightMm - margins.top - margins.bottom - padMm * 2 - headerTotalMm - titleBlockMm - 4 - legendReserveH - (legendReserveH > 0 ? 3 : 0)
  );
  const pagePxW = mmToPx(metrics.pageWidthMm);
  const pagePxH = mmToPx(metrics.pageHeightMm);
  const drawBoxW = mmToPx(boxWmm);
  const drawBoxH = mmToPx(boxHmm);
  const activeFloor = project.floors.find((f) => f.id === project.activeFloorId);
  const floorBadge = activeFloor ? activeFloor.name : "To\xE0n b\u1ED9 t\u1EA7ng";
  const pageEl = document.createElement("div");
  pageEl.style.width = `${pagePxW}px`;
  pageEl.style.height = `${pagePxH}px`;
  pageEl.style.overflow = "hidden";
  pageEl.style.padding = `${mmToPx(margins.top)}px ${mmToPx(margins.right)}px ${mmToPx(margins.bottom)}px ${mmToPx(margins.left)}px`;
  pageEl.style.boxSizing = "border-box";
  pageEl.style.background = "#ffffff";
  pageEl.style.color = "#0f172a";
  pageEl.style.fontFamily = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  pageEl.style.display = "flex";
  pageEl.style.flexDirection = "column";
  const flexDirection = options.orientation === "landscape" ? "row" : "column";
  const legendPanelHtml = options.includeLegendPanel ? `<div style="${options.orientation === "landscape" ? `width:${mmToPx(66)}px;height:${drawBoxH}px;flex-shrink:0;` : `width:100%;height:${mmToPx(54)}px;flex-shrink:0;`}">${buildLegendHtml(legendData, options.orientation)}</div>` : "";
  const viewBgHex = capture.background === "dark" ? "#0b1120" : "#ffffff";
  pageEl.innerHTML = `
    <div style="border:1.5px solid #14213d;flex:1;display:flex;flex-direction:column;padding:8px;box-sizing:border-box;gap:8px;background:#ffffff;">
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #155eef;padding-bottom:5px;flex-shrink:0;">
        <div>
          <div style="font-size:8.5px;font-weight:700;color:#155eef;letter-spacing:0.05em;">M\xD4 H\xCCNH KH\xD4NG GIAN 3D H\u1EA0 T\u1EA6NG \xB7 ${escapeHtml(capture.label.toUpperCase())}</div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;margin-top:1px;">${escapeHtml(project.name)}</div>
        </div>
        <div style="text-align:right;font-size:9px;color:#475569;font-family:'JetBrains Mono',monospace;">
          <div>Ch\u1EBF \u0111\u1ED9: <strong style="color:#0f172a;">3D ${escapeHtml(project.activeMode.toUpperCase())}</strong> \xB7 ${escapeHtml(floorBadge)}</div>
          <div>Kh\u1ED5 gi\u1EA5y: ISO ${options.paperSize} (${options.orientation === "landscape" ? "Ngang" : "D\u1ECDc"}) \xB7 Trang ${options.pageNumber}/${options.totalPages}</div>
        </div>
      </div>

      <div style="flex:1;display:flex;flex-direction:${flexDirection};gap:10px;min-height:0;align-items:stretch;">
        <div style="position:relative;width:${drawBoxW}px;height:${drawBoxH}px;border:1px solid #cbd5e1;background:${viewBgHex};box-sizing:border-box;flex:1;"></div>
        ${legendPanelHtml}
      </div>

      <div style="flex-shrink:0;">
        ${buildTitleBlockHtml(project, metrics, {
    drawingCode: options.drawingCode,
    drawingScale: options.drawingScale || "3D Perspective",
    orientation: options.orientation,
    paperSize: options.paperSize,
    pageNumber: options.pageNumber,
    totalPages: options.totalPages,
    subtitle: `${capture.label} \xB7 ${floorBadge}`
  })}
      </div>
    </div>
  `;
  return {
    pageEl,
    imageBoxMm: {
      x: boxXmm,
      y: boxYmm,
      w: boxWmm,
      h: boxHmm
    }
  };
}
async function buildTechnicalPdfArtifact(project, options) {
  const contentScope = options?.contentScope || "2d";
  const paperSize = options?.paperSize || "A4";
  const orientation = options?.orientation || "landscape";
  const autoFit = options?.autoFit ?? true;
  const margins = normalizePdfMargins(options?.margins);
  const onProgress = options?.onProgress;
  const includeDiagram = options?.includeDiagram ?? true;
  const includeLegendPanel = options?.includeLegendPanel ?? true;
  const includeRackElevation = options?.includeRackElevation ?? false;
  const includeTables = options?.includeTables ?? false;
  const includeCadPage = Boolean(options?.includeCad && options?.cadDocument);
  const cadDoc = options?.cadDocument ?? null;
  const drawingCode = options?.drawingCode?.trim() || "NET-ELV-01";
  const drawingScale = options?.drawingScale?.trim() || "";
  const targetScaleDenom = parseDrawingScaleDenominator(drawingScale);
  const captures3D = options?.captures3D || [];
  if ((contentScope === "3d" || contentScope === "both") && includeDiagram && captures3D.length === 0) {
    throw new Error("Kh\xF4ng c\xF3 \u1EA3nh ch\u1EE5p 3D h\u1EE3p l\u1EC7 \u0111\u1EC3 \u0111\u01B0a v\xE0o t\xE0i li\u1EC7u PDF.");
  }
  if (contentScope === "2d" && paperSize === "A4" && includeDiagram && !includeCadPage) {
    return buildA4PdfArtifact(project, options);
  }
  emitPdfProgress(onProgress, 10, `\u0110ang t\xEDnh BoundingBox & l\u1EC1 kh\u1ED5 ${paperSize}...`);
  const include2DPage = includeDiagram && (contentScope === "2d" || contentScope === "both");
  const floorSheets = include2DPage ? resolvePdfFloorSheets(project, options?.floorScope ?? "all") : [];
  const primaryFloorScopeId = floorSheets[0]?.floorScopeId ?? "__ALL__";
  const paperDims = getPaperDimensionsMm(paperSize, orientation);
  const bounds = computePureDiagramBounds(project, { floorScopeId: primaryFloorScopeId });
  const scaleMetrics = computeA4ScaleMetrics(bounds, project.settings.scale, orientation, {
    includeLegendPanel,
    paperSize,
    autoFit,
    targetScaleDenominator: targetScaleDenom,
    margins
  });
  const legendScope = options?.legendScope || (["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode) ? "activeFloor" : "all");
  const safeName = (project.name || "HACHIHI_Network_Design").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "HACHIHI_Technical_Drawing";
  const scopeSuffix = contentScope === "3d" ? "3D" : contentScope === "both" ? "2D_3D" : "2D";
  const cadSuffix = includeCadPage ? "_With_CAD" : "";
  const filename = `${safeName}_${paperSize}_${scopeSuffix}${cadSuffix}_Technical.pdf`;
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: paperDims.format,
    compress: true
  });
  const captures3DToRender = includeDiagram && (contentScope === "3d" || contentScope === "both") ? captures3D : [];
  const hasRackPage = includeRackElevation && project.racks.length > 0;
  const hasSchedulePage = includeTables && (Object.keys(project.assets).length > 0 || project.cables.length > 0);
  const cadSheetCount = includeCadPage ? 1 : 0;
  const totalPages = floorSheets.length + captures3DToRender.length + (hasRackPage ? 1 : 0) + (hasSchedulePage ? 1 : 0) + cadSheetCount;
  if (totalPages === 0) {
    throw new Error("Vui l\xF2ng ch\u1ECDn \xEDt nh\u1EA5t m\u1ED9t n\u1ED9i dung (S\u01A1 \u0111\u1ED3, T\u1EE7 Rack ho\u1EB7c B\u1EA3ng th\u1ED1ng k\xEA) \u0111\u1EC3 xu\u1EA5t PDF.");
  }
  if (typeof document === "undefined") {
    let pageIdx = 0;
    for (const sheet of floorSheets) {
      if (pageIdx > 0) pdf.addPage(paperDims.format, orientation);
      pageIdx++;
      pdf.setFontSize(13);
      pdf.text(`HACHIHI 2D CAD - ${safeName} (${sheet.label})`, 12, 16);
    }
    for (const cap of captures3DToRender) {
      if (pageIdx > 0) pdf.addPage(paperDims.format, orientation);
      pageIdx++;
      const fit = fitBoxPreserveAspectRatio(
        cap.width,
        cap.height,
        paperDims.widthMm - 20,
        paperDims.heightMm - 42
      );
      pdf.setFontSize(12);
      pdf.text(`HACHIHI 3D (${cap.preset.toUpperCase()}) - ${safeName}`, 12, 15);
      pdf.addImage(
        cap.dataUrl,
        "PNG",
        10 + fit.offsetX,
        22 + fit.offsetY,
        fit.width,
        fit.height,
        void 0,
        "FAST"
      );
    }
    if (hasRackPage) {
      if (pageIdx > 0) pdf.addPage(paperDims.format, orientation);
      pageIdx++;
      pdf.text(`Rack Elevation Appendix (${project.racks.length})`, 12, 16);
    }
    if (hasSchedulePage) {
      if (pageIdx > 0) pdf.addPage(paperDims.format, orientation);
      pageIdx++;
      pdf.text(`Schedule Appendix`, 12, 16);
    }
    if (includeCadPage && cadDoc) {
      if (pageIdx > 0) pdf.addPage(paperDims.format, orientation);
      pageIdx++;
      const cadFit = computeSmartFitExtents(cadDoc);
      const extInfo = formatCadExtentSummary(cadDoc, cadFit);
      pdf.setFontSize(13);
      pdf.text(`HACHIHI CAD Studio - ${cadDoc.name || "CAD Drawing"}`, 12, 16);
      pdf.setFontSize(10);
      pdf.text(`Extents: ${extInfo.widthLabel} x ${extInfo.heightLabel} | Auto-Fit: ${autoFit}`, 12, 24);
    }
    const uint8 = new Uint8Array(pdf.output("arraybuffer"));
    emitPdfProgress(onProgress, 100, `\u0110\xE3 t\u1EA1o xong ${filename}`, pageIdx, pageIdx);
    return {
      blob: new Blob([uint8], { type: "application/pdf" }),
      uint8,
      filename,
      pageCount: pageIdx,
      scaleMetrics
    };
  }
  const [{ default: html2canvas }] = await Promise.all([import("html2canvas")]);
  const legendData = buildProjectLegendData(project, {
    scope: legendScope,
    includeCables: true
  });
  const jobs = [];
  let pageCursor = 1;
  for (let sIdx = 0; sIdx < floorSheets.length; sIdx++) {
    const sheet = floorSheets[sIdx];
    emitPdfProgress(
      onProgress,
      14 + (sIdx + 1) / Math.max(1, floorSheets.length) * 24,
      `\u0110ang k\u1EBFt xu\u1EA5t s\u01A1 \u0111\u1ED3 2D (${sheet.label})...`,
      sIdx + 1,
      totalPages
    );
    await yieldForProgressUi(onProgress);
    const sheetBounds = computePureDiagramBounds(project, { floorScopeId: sheet.floorScopeId });
    const sheetMetrics = computeA4ScaleMetrics(sheetBounds, project.settings.scale, orientation, {
      includeLegendPanel,
      paperSize,
      autoFit,
      targetScaleDenominator: targetScaleDenom,
      margins
    });
    const pureSvg = sheet.isComposite ? generateCompositeBuildingSvgMarkup(project, { darkTheme: false, includeTitleBlock: false }) : generatePureSvgMarkup(project, {
      darkTheme: false,
      includeTitleBlock: false,
      floorScopeId: sheet.floorScopeId
    });
    const diagramPngDataUrl = await rasterizeSvgMarkupToPng(pureSvg, sheetBounds);
    const sheetProject = sheet.floorScopeId !== "__ALL__" && project.floors.some((f) => f.id === sheet.floorScopeId) ? { ...project, activeFloorId: sheet.floorScopeId } : project;
    const sheetLegendData = buildProjectLegendData(sheetProject, {
      scope: sheet.isComposite ? "all" : legendScope,
      includeCables: true
    });
    const el2d = createA4DrawingPageElement(sheetProject, sheetMetrics, sheetLegendData, {
      orientation,
      paperSize,
      includeLegendPanel,
      drawingCode,
      drawingScale,
      pageNumber: pageCursor++,
      floorLabel: sheet.label,
      totalPages
    });
    jobs.push({
      kind: "2d_diagram",
      element: el2d,
      diagramPngDataUrl,
      bounds: sheetBounds
    });
  }
  for (const cap of captures3DToRender) {
    const { pageEl, imageBoxMm } = create3DFramePageElement(project, cap, scaleMetrics, legendData, {
      orientation,
      paperSize,
      includeLegendPanel,
      drawingCode,
      drawingScale,
      pageNumber: pageCursor++,
      totalPages
    });
    jobs.push({ kind: "3d_frame", element: pageEl, capture: cap, imageBoxMm });
  }
  if (hasRackPage) {
    jobs.push({
      kind: "dom",
      element: createA4AppendixPageElement(project, scaleMetrics, {
        orientation,
        paperSize,
        drawingCode,
        drawingScale,
        pageNumber: pageCursor++,
        totalPages,
        title: `H\u1ED3 s\u01A1 b\u1ED1 tr\xED T\u1EE7 Rack (${project.racks.length} t\u1EE7)`,
        bodyHtml: buildRackAppendixHtml(project)
      })
    });
  }
  if (hasSchedulePage) {
    jobs.push({
      kind: "dom",
      element: createA4AppendixPageElement(project, scaleMetrics, {
        orientation,
        paperSize,
        drawingCode,
        drawingScale,
        pageNumber: pageCursor++,
        totalPages,
        title: "Danh m\u1EE5c Thi\u1EBFt b\u1ECB & Tuy\u1EBFn c\xE1p",
        bodyHtml: buildScheduleAppendixHtml(project)
      })
    });
  }
  if (includeCadPage && cadDoc) {
    emitPdfProgress(
      onProgress,
      42,
      `\u0110ang x\u1EED l\xFD b\u1EA3n v\u1EBD CAD Studio (${cadDoc.entities.length.toLocaleString("vi-VN")} th\u1EF1c th\u1EC3)...`
    );
    await yieldForProgressUi(onProgress);
    const cadFit = computeSmartFitExtents(cadDoc);
    const spanX = Math.max(1e-3, cadFit.maxX - cadFit.minX);
    const spanY = Math.max(1e-3, cadFit.maxY - cadFit.minY);
    const aspect = spanX / spanY;
    const svgW = aspect >= 1 ? 2400 : Math.max(720, Math.round(2400 * aspect));
    const svgH = aspect >= 1 ? Math.max(720, Math.round(2400 / aspect)) : 2400;
    const svgPad = Math.max(36, Math.round(Math.min(svgW, svgH) * 0.035));
    const cadSvg = renderCADDocumentToSvg(cadDoc, {
      width: svgW,
      height: svgH,
      lightBackground: true,
      extents: cadFit,
      padding: svgPad,
      maxEntities: 15e4,
      vectorEffectNonScalingStroke: true
    });
    const cadPng = await rasterizeSvgMarkupToPng(
      cadSvg,
      { minX: 0, minY: 0, width: svgW, height: svgH },
      "#f8fafc"
    );
    const cadMetersX = convertCADDistanceToMeters(spanX, cadDoc.header.$INSUNITS);
    const cadDenom = Math.max(1, Math.round(cadMetersX * 1e3 / Math.max(50, paperDims.widthMm - margins.left - margins.right - 8)));
    const cadScaleText = autoFit ? `1 : ${cadDenom} (Auto-Fit ${paperSize})` : drawingScale || `1 : ${cadDenom}`;
    const cadPxPerMeter = Math.max(1, svgW - svgPad * 2) / Math.max(1e-4, cadMetersX);
    const cadPageEl = createCadPdfPageElement(cadDoc, cadFit, {
      paperSize,
      orientation,
      lightBackground: true,
      drawingCode: `${drawingCode}-CAD`,
      drawingScale: cadScaleText,
      pageWidthMm: paperDims.widthMm,
      pageHeightMm: paperDims.heightMm,
      margins,
      pageNumber: pageCursor++,
      totalPages
    });
    jobs.push({
      kind: "cad_sheet",
      element: cadPageEl,
      diagramPngDataUrl: cadPng,
      srcW: svgW,
      srcH: svgH,
      cadPxPerMeter
    });
  }
  const stagingRoot = document.createElement("div");
  stagingRoot.style.position = "fixed";
  stagingRoot.style.left = "-99999px";
  stagingRoot.style.top = "0";
  stagingRoot.style.zIndex = "-1";
  stagingRoot.style.background = "#ffffff";
  stagingRoot.setAttribute("aria-hidden", "true");
  jobs.forEach((j) => stagingRoot.appendChild(j.element));
  document.body.appendChild(stagingRoot);
  try {
    await new Promise((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    const pixelRatio = options?.pixelRatio ?? 2;
    const pagePxW = mmToPx(scaleMetrics.pageWidthMm);
    const pagePxH = mmToPx(scaleMetrics.pageHeightMm);
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      emitPdfProgress(
        onProgress,
        48 + (i + 0.5) / Math.max(1, jobs.length) * 44,
        `\u0110ang render trang PDF ${i + 1}/${jobs.length}...`,
        i + 1,
        jobs.length
      );
      await yieldForProgressUi(onProgress);
      const canvas = await html2canvas(job.element, {
        scale: pixelRatio,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        width: pagePxW,
        height: pagePxH,
        windowWidth: pagePxW,
        windowHeight: pagePxH,
        onclone: (clonedDoc) => sanitizeClonedDocForHtml2Canvas(clonedDoc)
      });
      const frameData = canvas.toDataURL("image/png");
      if (i > 0) {
        pdf.addPage(paperDims.format, orientation);
      }
      pdf.addImage(
        frameData,
        "PNG",
        0,
        0,
        scaleMetrics.pageWidthMm,
        scaleMetrics.pageHeightMm,
        void 0,
        "FAST"
      );
      if (job.kind === "2d_diagram") {
        stampDiagramIntoPdfViewport(
          pdf,
          job.element,
          '[data-pdf-diagram-viewport="true"]',
          job.diagramPngDataUrl,
          job.bounds.width,
          job.bounds.height,
          scaleMetrics.pageWidthMm,
          scaleMetrics.pageHeightMm,
          {
            autoFit,
            paddingMm: 2,
            targetScaleDenominator: targetScaleDenom,
            pxPerMeter: project.settings.scale
          }
        );
      } else if (job.kind === "3d_frame") {
        const fit = computePdfViewportFitScale(
          job.capture.width,
          job.capture.height,
          job.imageBoxMm.w,
          job.imageBoxMm.h,
          { autoFit: true, paddingMm: 1 }
        );
        pdf.addImage(
          job.capture.dataUrl,
          "PNG",
          job.imageBoxMm.x + fit.offsetX,
          job.imageBoxMm.y + fit.offsetY,
          fit.width,
          fit.height,
          void 0,
          "FAST"
        );
      } else if (job.kind === "cad_sheet") {
        stampDiagramIntoPdfViewport(
          pdf,
          job.element,
          '[data-cad-pdf-viewport="true"]',
          job.diagramPngDataUrl,
          job.srcW,
          job.srcH,
          paperDims.widthMm,
          paperDims.heightMm,
          {
            autoFit,
            paddingMm: 1.5,
            targetScaleDenominator: targetScaleDenom,
            pxPerMeter: job.cadPxPerMeter
          }
        );
      }
    }
    emitPdfProgress(onProgress, 96, "\u0110ang t\u1EA1o t\u1EC7p PDF ho\xE0n ch\u1EC9nh...", jobs.length, jobs.length);
    const arrayBuffer = pdf.output("arraybuffer");
    const uint8 = new Uint8Array(arrayBuffer);
    const blob = new Blob([uint8], { type: "application/pdf" });
    emitPdfProgress(onProgress, 100, `\u0110\xE3 t\u1EA1o xong ${filename}`, jobs.length, jobs.length);
    return {
      blob,
      uint8,
      filename,
      pageCount: jobs.length,
      scaleMetrics
    };
  } finally {
    stagingRoot.remove();
  }
}
async function exportTechnicalPdf(project, options) {
  const artifact = await buildTechnicalPdfArtifact(project, options);
  const urlApi = window.URL || window.webkitURL;
  const blobUrl = urlApi.createObjectURL(artifact.blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = artifact.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => urlApi.revokeObjectURL(blobUrl), 1500);
  return {
    filename: artifact.filename,
    pageCount: artifact.pageCount,
    scaleMetrics: artifact.scaleMetrics
  };
}
function formatCadExtentSummary(doc, extents) {
  const unitMeta = getCADUnitMeta(doc.header.$INSUNITS);
  const spanX = Math.max(1e-3, extents.maxX - extents.minX);
  const spanY = Math.max(1e-3, extents.maxY - extents.minY);
  const metersX = convertCADDistanceToMeters(spanX, doc.header.$INSUNITS);
  const metersY = convertCADDistanceToMeters(spanY, doc.header.$INSUNITS);
  const fmtDim = (v, m) => doc.header.$INSUNITS === 6 || doc.header.$INSUNITS === 0 ? `${v.toFixed(1)} ${unitMeta.shortLabel}` : `${v.toFixed(0)} ${unitMeta.shortLabel} (${m.toFixed(2)}m)`;
  return {
    unitLabel: `${unitMeta.shortLabel} \u2014 ${unitMeta.labelVi}`,
    widthLabel: fmtDim(spanX, metersX),
    heightLabel: fmtDim(spanY, metersY),
    approxScaleLabel: `${metersX.toFixed(1)}m \xD7 ${metersY.toFixed(1)}m`
  };
}
function createCadPdfPageElement(doc, fitExtents, options) {
  const pagePxW = mmToPx(options.pageWidthMm);
  const pagePxH = mmToPx(options.pageHeightMm);
  const margins = options.margins || normalizePdfMargins({ top: 7, right: 7, bottom: 7, left: 7 });
  const pageEl = document.createElement("div");
  pageEl.style.width = `${pagePxW}px`;
  pageEl.style.height = `${pagePxH}px`;
  pageEl.style.overflow = "hidden";
  pageEl.style.background = "#ffffff";
  pageEl.style.padding = `${mmToPx(margins.top)}px ${mmToPx(margins.right)}px ${mmToPx(margins.bottom)}px ${mmToPx(margins.left)}px`;
  pageEl.style.boxSizing = "border-box";
  pageEl.style.fontFamily = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  pageEl.style.display = "flex";
  pageEl.style.flexDirection = "column";
  pageEl.style.color = "#0f172a";
  const extInfo = formatCadExtentSummary(doc, fitExtents);
  const layerList = Object.values(doc.layers);
  const visibleLayers = layerList.filter((l) => l.visible && !l.frozen).length;
  const exportDate = (/* @__PURE__ */ new Date()).toLocaleDateString("vi-VN");
  const bgSurface = options.lightBackground ? "#f8fafc" : "#0b111e";
  const blockCount = Object.keys(doc.blocks).filter(
    (name) => !name.startsWith("*Model_Space") && !name.startsWith("*Paper_Space")
  ).length;
  const pageNumber = options.pageNumber ?? 1;
  const totalPages = options.totalPages ?? 1;
  pageEl.innerHTML = `
    <div style="border:1.5px solid #14213d;flex:1;display:flex;flex-direction:column;padding:8px;box-sizing:border-box;gap:8px;background:#ffffff;min-height:0;">
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #155eef;padding-bottom:5px;flex-shrink:0;">
        <div>
          <div style="font-size:8.5px;font-weight:700;color:#155eef;letter-spacing:0.06em;">B\u1EA2N V\u1EBC K\u1EF8 THU\u1EACT CAD VECTOR \xB7 ${escapeHtml(doc.metadata.acadVersion.split(" ")[0])}</div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;margin-top:1px;">${escapeHtml(doc.name || "HACHIHI CAD Drawing")}</div>
        </div>
        <div style="text-align:right;font-size:9px;color:#475569;font-family:'JetBrains Mono',monospace;">
          <div>Ph\u1EA1m vi th\u1EF1c: <strong style="color:#0f172a;">${escapeHtml(extInfo.approxScaleLabel)}</strong> \xB7 \u0110\u01A1n v\u1ECB: ${escapeHtml(getCADUnitMeta(doc.header.$INSUNITS).shortLabel)}</div>
          <div>Kh\u1ED5 gi\u1EA5y: ISO ${options.paperSize} (${options.orientation === "landscape" ? "Ngang" : "D\u1ECDc"}) \xB7 Trang ${pageNumber}/${totalPages}</div>
        </div>
      </div>

      <div data-cad-pdf-viewport="true" style="flex:1;min-height:0;border:1px solid #cbd5e1;background:${bgSurface};box-sizing:border-box;"></div>

      <div style="border:1.5px solid #14213d;display:grid;grid-template-columns:1.5fr 2fr 1.6fr 1.2fr;background:#ffffff;font-size:9px;color:#0f172a;flex-shrink:0;">
        <div style="border-right:1px solid #14213d;padding:5px 7px;display:flex;align-items:center;gap:6px;">
          <div style="flex-shrink:0;">${getHachihiLogoSvgMarkup(22)}</div>
          <div>
            <div style="font-size:9px;font-weight:800;letter-spacing:0.05em;color:#14213d;">HACHIHI</div>
            <div style="font-size:7.5px;font-weight:600;color:#64748b;text-transform:uppercase;">CAD Studio Engineering</div>
            <div style="font-size:7px;color:#475569;font-family:'JetBrains Mono',monospace;">v${escapeHtml(APP_VERSION)} \xB7 #${escapeHtml(APP_BUILD_HASH)}</div>
          </div>
        </div>
        <div style="border-right:1px solid #14213d;padding:5px 8px;">
          <div style="font-size:7.5px;color:#64748b;text-transform:uppercase;font-weight:700;">T\xEAn t\u1EC7p / B\u1EA3n v\u1EBD CAD</div>
          <div style="font-size:10.5px;font-weight:800;color:#0f172a;margin:2px 0;">${escapeHtml(doc.name || "HACHIHI CAD")}</div>
          <div style="font-size:8px;color:#475569;">
            K\xEDch th\u01B0\u1EDBc W\xD7H: <strong>${escapeHtml(extInfo.widthLabel)}</strong> \xD7 <strong>${escapeHtml(extInfo.heightLabel)}</strong>
          </div>
        </div>
        <div style="border-right:1px solid #14213d;padding:5px 8px;">
          <div style="font-size:7.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Th\xF4ng s\u1ED1 DXF / Layer</div>
          <div style="font-size:8px;color:#0f172a;margin-top:2px;">
            \u0110\u1ED1i t\u01B0\u1EE3ng: <strong>${doc.entities.length.toLocaleString("vi-VN")}</strong> \xB7 Block: <strong>${blockCount}</strong>
          </div>
          <div style="font-size:8px;color:#475569;margin-top:1px;">
            Layer hi\u1EC3n th\u1ECB: <strong>${visibleLayers}/${layerList.length}</strong> \xB7 $INSUNITS: ${doc.header.$INSUNITS}
          </div>
        </div>
        <div style="padding:5px 8px;font-family:'JetBrains Mono',monospace;">
          <div style="display:flex;justify-content:space-between;font-size:8px;">
            <span style="color:#64748b;">M\xE3 BV:</span>
            <strong>${escapeHtml(options.drawingCode)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:8px;margin-top:1px;">
            <span style="color:#64748b;">T\u1EF7 l\u1EC7:</span>
            <strong>${escapeHtml(options.drawingScale)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:8px;margin-top:1px;">
            <span style="color:#64748b;">Kh\u1ED5 / Ng\xE0y:</span>
            <strong>${options.paperSize} \xB7 ${exportDate}</strong>
          </div>
        </div>
      </div>
    </div>
  `;
  return pageEl;
}
async function buildCadDocumentPdfArtifact(doc, options) {
  const paperSize = options?.paperSize || "A4";
  const autoFit = options?.autoFit ?? true;
  const margins = normalizePdfMargins(options?.margins, { top: 7, right: 7, bottom: 7, left: 7 });
  const onProgress = options?.onProgress;
  emitPdfProgress(
    onProgress,
    10,
    `\u0110ang t\xEDnh BoundingBox CAD (${doc.entities.length.toLocaleString("vi-VN")} th\u1EF1c th\u1EC3)...`
  );
  await yieldForProgressUi(onProgress);
  const fitExtents = computeSmartFitExtents(doc);
  const extSpanX = Math.max(1e-3, fitExtents.maxX - fitExtents.minX);
  const extSpanY = Math.max(1e-3, fitExtents.maxY - fitExtents.minY);
  const orientation = options?.orientation === "landscape" || options?.orientation === "portrait" ? options.orientation : extSpanY > extSpanX * 1.15 ? "portrait" : "landscape";
  const lightBackground = options?.lightBackground ?? true;
  const drawingCode = options?.drawingCode?.trim() || "CAD-ELV-01";
  const paperDims = getPaperDimensionsMm(paperSize, orientation);
  const metersX = convertCADDistanceToMeters(extSpanX, doc.header.$INSUNITS);
  const availWmm = Math.max(50, paperDims.widthMm - margins.left - margins.right - 8);
  const autoScaleDenom = Math.max(1, Math.round(metersX * 1e3 / availWmm));
  const drawingScale = options?.drawingScale?.trim() || (autoFit ? `1 : ${autoScaleDenom} (Auto-Fit ${paperSize})` : `1 : ${autoScaleDenom}`);
  const safeName = (doc.name || "hachihi_cad").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "hachihi_cad";
  const filename = `${safeName}_${paperSize}.pdf`;
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: paperDims.format,
    compress: true
  });
  if (typeof document === "undefined") {
    const extInfo = formatCadExtentSummary(doc, fitExtents);
    pdf.setFontSize(13);
    pdf.text(`HACHIHI CAD Drawing (${paperSize}) - ${safeName}`, 12, 16);
    pdf.setFontSize(10);
    pdf.text(`Version: ${doc.metadata.acadVersion} | Units: ${extInfo.unitLabel}`, 12, 24);
    pdf.text(
      `Extents: ${extInfo.widthLabel} x ${extInfo.heightLabel} | Entities: ${doc.entities.length}`,
      12,
      31
    );
    const uint8 = new Uint8Array(pdf.output("arraybuffer"));
    emitPdfProgress(onProgress, 100, `\u0110\xE3 t\u1EA1o xong ${filename}`, 1, 1);
    return {
      blob: new Blob([uint8], { type: "application/pdf" }),
      uint8,
      filename,
      pageCount: 1,
      paperSize,
      orientation
    };
  }
  emitPdfProgress(onProgress, 26, `\u0110ang k\u1EBFt xu\u1EA5t h\xECnh vector CAD (${paperSize})...`, 1, 1);
  await yieldForProgressUi(onProgress);
  const aspect = extSpanX / extSpanY;
  const svgW = aspect >= 1 ? 2400 : Math.max(720, Math.round(2400 * aspect));
  const svgH = aspect >= 1 ? Math.max(720, Math.round(2400 / aspect)) : 2400;
  const svgPad = Math.max(36, Math.round(Math.min(svgW, svgH) * 0.035));
  const svgMarkup = renderCADDocumentToSvg(doc, {
    width: svgW,
    height: svgH,
    lightBackground,
    extents: fitExtents,
    padding: svgPad,
    maxEntities: 15e4,
    vectorEffectNonScalingStroke: true
  });
  emitPdfProgress(onProgress, 48, "\u0110ang chuy\u1EC3n \u0111\u1ED5i CAD SVG sang \u1EA3nh \u0111\u1ED9 n\xE9t cao...", 1, 1);
  await yieldForProgressUi(onProgress);
  const bgSurface = lightBackground ? "#f8fafc" : "#0b111e";
  const diagramPngDataUrl = await rasterizeSvgMarkupToPng(
    svgMarkup,
    {
      minX: 0,
      minY: 0,
      width: svgW,
      height: svgH
    },
    bgSurface
  );
  emitPdfProgress(onProgress, 68, `\u0110ang d\u1EF1ng khung trang ${paperSize} & l\u1EC1 gi\u1EA5y...`, 1, 1);
  await yieldForProgressUi(onProgress);
  const [{ default: html2canvas }] = await Promise.all([import("html2canvas")]);
  const pageEl = createCadPdfPageElement(doc, fitExtents, {
    paperSize,
    orientation,
    lightBackground,
    drawingCode,
    drawingScale,
    pageWidthMm: paperDims.widthMm,
    pageHeightMm: paperDims.heightMm,
    margins
  });
  const stagingRoot = document.createElement("div");
  stagingRoot.style.position = "fixed";
  stagingRoot.style.left = "-99999px";
  stagingRoot.style.top = "0";
  stagingRoot.style.zIndex = "-1";
  stagingRoot.style.background = "#ffffff";
  stagingRoot.setAttribute("aria-hidden", "true");
  stagingRoot.appendChild(pageEl);
  document.body.appendChild(stagingRoot);
  try {
    await new Promise((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
    const pixelRatio = options?.pixelRatio ?? 2;
    const pagePxW = mmToPx(paperDims.widthMm);
    const pagePxH = mmToPx(paperDims.heightMm);
    const canvas = await html2canvas(pageEl, {
      scale: pixelRatio,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
      width: pagePxW,
      height: pagePxH,
      windowWidth: pagePxW,
      windowHeight: pagePxH,
      onclone: (clonedDoc) => sanitizeClonedDocForHtml2Canvas(clonedDoc)
    });
    emitPdfProgress(onProgress, 86, "\u0110ang \xE1p d\u1EE5ng t\u1EF7 l\u1EC7 Viewport & \u0111\xF3ng g\xF3i PDF...", 1, 1);
    await yieldForProgressUi(onProgress);
    const frameData = canvas.toDataURL("image/png");
    pdf.addImage(frameData, "PNG", 0, 0, paperDims.widthMm, paperDims.heightMm, void 0, "FAST");
    const svgContentW = Math.max(1, svgW - svgPad * 2);
    const cadPxPerMeter = svgContentW / Math.max(1e-4, metersX);
    stampDiagramIntoPdfViewport(
      pdf,
      pageEl,
      '[data-cad-pdf-viewport="true"]',
      diagramPngDataUrl,
      svgW,
      svgH,
      paperDims.widthMm,
      paperDims.heightMm,
      {
        autoFit,
        paddingMm: 1.5,
        targetScaleDenominator: parseDrawingScaleDenominator(options?.drawingScale),
        pxPerMeter: cadPxPerMeter
      }
    );
    const uint8 = new Uint8Array(pdf.output("arraybuffer"));
    emitPdfProgress(onProgress, 100, `\u0110\xE3 t\u1EA1o xong ${filename}`, 1, 1);
    return {
      blob: new Blob([uint8], { type: "application/pdf" }),
      uint8,
      filename,
      pageCount: 1,
      paperSize,
      orientation
    };
  } finally {
    stagingRoot.remove();
  }
}
async function exportCadDocumentToPdf(doc, options) {
  const artifact = await buildCadDocumentPdfArtifact(doc, options);
  const urlApi = window.URL || window.webkitURL;
  const blobUrl = urlApi.createObjectURL(artifact.blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = artifact.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => urlApi.revokeObjectURL(blobUrl), 1500);
  return artifact;
}
var MM_TO_PX_96DPI;
var init_pdfExporter = __esm({
  "src/utils/pdfExporter.ts"() {
    init_CADUnits();
    init_CADBounds();
    init_CADSVGRenderer();
    init_appInfo();
    init_svgExport();
    init_legendGenerator();
    init_rackGeometry();
    init_security();
    init_brandLogoSvg();
    init_pdfScale();
    MM_TO_PX_96DPI = 96 / 25.4;
  }
});

// src/cad/export/CADExportService.ts
function escapeHtmlText(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function triggerDownload(content, mimeType, fileName) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
function buildSafeCadExportFileName(baseName, suffix, ext) {
  const clean2 = (baseName || "hachihi_cad").replace(/[^\w\u00C0-\u1EF9-]+/g, "_").replace(/^_+|_+$/g, "");
  return `${clean2 || "hachihi_cad"}${suffix}.${ext}`;
}
var CADExportService, cadExportService;
var init_CADExportService = __esm({
  "src/cad/export/CADExportService.ts"() {
    init_CADColorPalette();
    init_CADDocument();
    init_CADUnits();
    init_CADCurve();
    init_CADBounds();
    init_CADSVGRenderer();
    init_CADExportValidator();
    init_DXFRoundTripWriter();
    init_DXFWriter();
    CADExportService = class {
      exportToRoundTripDxfString(doc) {
        validateCadDocumentForExport(doc);
        return writeRoundTripDxf(doc);
      }
      exportToCleanDxfString(doc) {
        validateCadDocumentForExport(doc);
        return writeCleanDxf(doc);
      }
      exportCombinedDxfString(doc, project, options) {
        validateCadDocumentForExport(doc);
        return writeCombinedCadAndNetworkDxf(doc, project, options);
      }
      exportToSvgString(doc) {
        const fitExtents = computeSmartFitExtents(doc);
        const spanX = Math.max(1e-3, fitExtents.maxX - fitExtents.minX);
        const spanY = Math.max(1e-3, fitExtents.maxY - fitExtents.minY);
        const aspect = spanX / spanY;
        const width = aspect >= 1 ? 1800 : Math.max(800, Math.round(1400 * aspect));
        const height = aspect >= 1 ? Math.max(800, Math.round(1800 / aspect)) : 1400;
        return renderCADDocumentToSvg(doc, {
          width,
          height,
          lightBackground: false,
          extents: fitExtents,
          maxEntities: 12e4,
          padding: Math.max(36, Math.round(Math.min(width, height) * 0.04))
        });
      }
      /**
       * Generates a standalone offline HTML viewer embedding crisp CAD vector SVG
       * with interactive mouse-wheel zoom, drag pan, Fit, Text toggle, Layer filter & Theme toggle.
       */
      exportToHtmlString(doc, options) {
        const lightBg = Boolean(options?.lightBackground);
        const fitExtents = computeSmartFitExtents(doc);
        const spanX = Math.max(1e-3, fitExtents.maxX - fitExtents.minX);
        const spanY = Math.max(1e-3, fitExtents.maxY - fitExtents.minY);
        const aspect = spanX / spanY;
        const svgW = aspect >= 1 ? 1920 : Math.max(960, Math.round(1600 * aspect));
        const svgH = aspect >= 1 ? Math.max(960, Math.round(1920 / aspect)) : 1600;
        const pad = Math.max(48, Math.round(Math.min(svgW, svgH) * 0.055));
        const rawSvg = renderCADDocumentToSvg(doc, {
          width: svgW,
          height: svgH,
          lightBackground: lightBg,
          extents: fitExtents,
          padding: pad,
          maxEntities: options?.maxEntities ?? 15e4,
          vectorEffectNonScalingStroke: true,
          fitMode: "smart",
          minTextSvgSize: 0.12,
          tagEntitiesForInteractiveHtml: true
        });
        const safeTitle = escapeHtmlText(doc.name || "HACHIHI CAD Drawing");
        const safeVersion = escapeHtmlText(doc.metadata.acadVersion.split(" ")[0]);
        const unitMeta = getCADUnitMeta(doc.header.$INSUNITS);
        const visibleLayerCount = Object.values(doc.layers).filter((l) => l.visible && !l.frozen).length;
        const layerCounts = {};
        for (const ent of doc.entities) {
          const lbl = decodeAutoCadText(ent.layer);
          layerCounts[lbl] = (layerCounts[lbl] || 0) + 1;
        }
        const layerItems = Object.values(doc.layers).filter((l) => isCADLayerVisible(doc, l.name)).map((l) => ({
          name: decodeAutoCadText(l.name),
          color: resolveLayerColorHex(l, lightBg),
          count: layerCounts[decodeAutoCadText(l.name)] || 0
        })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count).slice(0, 80);
        const layerRowsHtml = layerItems.map(
          (item) => `<label class="layer-row">
          <input type="checkbox" checked data-layer-toggle="${escapeHtmlText(item.name)}" />
          <span class="swatch" style="background:${escapeHtmlText(item.color)}"></span>
          <span class="layer-name" title="${escapeHtmlText(item.name)}">${escapeHtmlText(item.name)}</span>
          <span class="layer-count">${item.count}</span>
        </label>`
        ).join("");
        return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle} \u2014 HACHIHI CAD Interactive Viewer</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: ${lightBg ? "#f8fafc" : "#0b111e"};
      color: ${lightBg ? "#0f172a" : "#f1f5f9"};
    }
    body.theme-light { background: #f8fafc; color: #0f172a; }
    body.theme-dark { background: #0b111e; color: #f1f5f9; }
    body.hide-cad-text .cad-text { display: none; }
    .topbar {
      position: fixed;
      top: 12px;
      left: 12px;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.88);
      border: 1px solid rgba(51, 65, 85, 0.9);
      color: #f8fafc;
      backdrop-filter: blur(8px);
      font-size: 12px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
      max-width: calc(100vw - 24px);
    }
    .topbar .badge {
      padding: 2px 6px;
      border-radius: 6px;
      background: rgba(6, 182, 212, 0.18);
      color: #67e8f9;
      font-weight: 700;
      font-size: 11px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .topbar .title {
      font-weight: 700;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 280px;
    }
    .topbar .meta {
      color: #94a3b8;
      font-size: 11px;
      white-space: nowrap;
    }
    #cad-stage {
      width: 100vw;
      height: 100vh;
      cursor: grab;
      touch-action: none;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    #cad-stage.panning { cursor: grabbing; }
    #cad-stage svg {
      width: 100%;
      height: 100%;
      display: block;
      user-select: none;
    }
    @media print {
      .topbar, .hud, .layer-drawer { display: none !important; }
      html, body, #cad-stage {
        width: 100% !important;
        height: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: visible !important;
      }
      #cad-stage svg {
        width: 100% !important;
        height: 100% !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
      }
    }
    .layer-drawer {
      position: fixed;
      right: 16px;
      bottom: 66px;
      z-index: 25;
      width: 268px;
      max-height: 55vh;
      display: none;
      flex-direction: column;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.94);
      border: 1px solid rgba(51, 65, 85, 0.95);
      color: #e2e8f0;
      backdrop-filter: blur(10px);
      box-shadow: 0 14px 30px rgba(0, 0, 0, 0.45);
      font-size: 12px;
    }
    .layer-drawer.open { display: flex; }
    .layer-drawer-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      border-bottom: 1px solid rgba(51, 65, 85, 0.8);
      font-weight: 600;
      font-size: 11px;
    }
    .layer-drawer-actions {
      display: flex;
      gap: 6px;
    }
    .layer-drawer-actions button {
      border: 1px solid rgba(71, 85, 105, 0.8);
      background: rgba(30, 41, 59, 0.9);
      color: #67e8f9;
      border-radius: 6px;
      padding: 2px 6px;
      font-size: 10px;
      cursor: pointer;
    }
    .layer-drawer-list {
      overflow-y: auto;
      padding: 4px 6px;
    }
    .layer-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      border-radius: 6px;
      cursor: pointer;
    }
    .layer-row:hover { background: rgba(51, 65, 85, 0.45); }
    .layer-row .swatch {
      width: 10px;
      height: 10px;
      border-radius: 3px;
      flex-shrink: 0;
      border: 1px solid rgba(255,255,255,0.25);
    }
    .layer-row .layer-name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 11px;
    }
    .layer-row .layer-count {
      font-size: 10px;
      color: #94a3b8;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .hud {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 6px 8px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(51, 65, 85, 0.9);
      color: #e2e8f0;
      backdrop-filter: blur(8px);
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
      font-size: 12px;
    }
    .hud button {
      border: 1px solid transparent;
      background: transparent;
      color: #e2e8f0;
      border-radius: 8px;
      padding: 5px 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .hud button:hover { background: rgba(51, 65, 85, 0.75); color: #ffffff; }
    .hud button.primary { background: rgba(6, 182, 212, 0.22); color: #67e8f9; }
    .hud button.primary:hover { background: rgba(6, 182, 212, 0.36); color: #ffffff; }
    .hud button.active { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.4); }
    .hud .zoom-label {
      min-width: 52px;
      text-align: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      color: #22d3ee;
    }
    .hud .sep { width: 1px; height: 18px; background: rgba(71, 85, 105, 0.8); margin: 0 2px; }
    @media (max-width: 640px) { .topbar .meta { display: none; } }
  </style>
</head>
<body class="${lightBg ? "theme-light" : "theme-dark"}">
  <div class="topbar">
    <span class="badge">CAD HTML</span>
    <span class="title">${safeTitle}</span>
    <span class="meta">${safeVersion} \xB7 ${doc.entities.length.toLocaleString("vi-VN")} \u0111\u1ED1i t\u01B0\u1EE3ng \xB7 ${visibleLayerCount} l\u1EDBp \xB7 ${escapeHtmlText(unitMeta.shortLabel)}</span>
  </div>

  <div id="cad-stage">${rawSvg}</div>

  <div class="layer-drawer" id="layer-drawer">
    <div class="layer-drawer-header">
      <span>L\u1EDBp CAD (${layerItems.length})</span>
      <div class="layer-drawer-actions">
        <button type="button" id="btn-layers-all">Hi\u1EC7n h\u1EBFt</button>
        <button type="button" id="btn-layers-none">\u1EA8n h\u1EBFt</button>
      </div>
    </div>
    <div class="layer-drawer-list">${layerRowsHtml || '<div style="padding:8px;color:#94a3b8;font-size:11px;">Kh\xF4ng c\xF3 l\u1EDBp n\xE0o hi\u1EC3n th\u1ECB.</div>'}</div>
  </div>

  <div class="hud" id="cad-hud">
    <button type="button" id="btn-zoom-out" title="Thu nh\u1ECF (-)">\u2212</button>
    <button type="button" id="btn-zoom-reset" class="zoom-label" title="\u0110\u1EB7t l\u1EA1i 100%">100%</button>
    <button type="button" id="btn-zoom-in" title="Ph\xF3ng to (+)">+</button>
    <div class="sep"></div>
    <button type="button" id="btn-zoom-fit" class="primary" title="V\u1EEBa c\u1EE5m b\u1EA3n v\u1EBD ch\xEDnh (F)">V\u1EEBa khung</button>
    <button type="button" id="btn-toggle-text" class="active" title="B\u1EADt / T\u1EAFt ch\u1EEF & k\xEDch th\u01B0\u1EDBc">Ch\u1EEF</button>
    <button type="button" id="btn-toggle-layers" title="B\u1EADt / T\u1EAFt b\u1EA3ng L\u1EDBp CAD">L\u1EDBp</button>
    <button type="button" id="btn-toggle-bg" title="\u0110\u1ED5i n\u1EC1n S\xE1ng / T\u1ED1i">N\u1EC1n</button>
  </div>

  <script>
    (function () {
      var stage = document.getElementById('cad-stage');
      var svg = stage ? stage.querySelector('svg') : null;
      var zoomLabel = document.getElementById('btn-zoom-reset');
      var btnIn = document.getElementById('btn-zoom-in');
      var btnOut = document.getElementById('btn-zoom-out');
      var btnFit = document.getElementById('btn-zoom-fit');
      var btnBg = document.getElementById('btn-toggle-bg');
      var btnText = document.getElementById('btn-toggle-text');
      var btnLayers = document.getElementById('btn-toggle-layers');
      var drawer = document.getElementById('layer-drawer');
      var btnAll = document.getElementById('btn-layers-all');
      var btnNone = document.getElementById('btn-layers-none');
      if (!stage || !svg) return;

      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

      var INITIAL = { x: 0, y: 0, w: ${svgW}, h: ${svgH} };
      var vb = { x: INITIAL.x, y: INITIAL.y, w: INITIAL.w, h: INITIAL.h };
      var MIN_W = 2;
      var MAX_W = INITIAL.w * 20;

      function applyViewBox() {
        svg.setAttribute('viewBox', vb.x.toFixed(2) + ' ' + vb.y.toFixed(2) + ' ' + vb.w.toFixed(2) + ' ' + vb.h.toFixed(2));
        if (zoomLabel) {
          var pct = Math.round((INITIAL.w / vb.w) * 100);
          zoomLabel.textContent = pct + '%';
        }
      }

      function zoomAtClient(factor, clientX, clientY) {
        var rect = stage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var scale = Math.max(vb.w / rect.width, vb.h / rect.height);
        var renderedW = vb.w / scale;
        var renderedH = vb.h / scale;
        var offsetX = (rect.width - renderedW) / 2;
        var offsetY = (rect.height - renderedH) / 2;
        var rx = (clientX - rect.left - offsetX) / Math.max(1, renderedW);
        var ry = (clientY - rect.top - offsetY) / Math.max(1, renderedH);
        var worldX = vb.x + rx * vb.w;
        var worldY = vb.y + ry * vb.h;
        var nextW = Math.max(MIN_W, Math.min(MAX_W, vb.w / factor));
        var nextH = (nextW / INITIAL.w) * INITIAL.h;
        vb.w = nextW;
        vb.h = nextH;
        vb.x = worldX - rx * vb.w;
        vb.y = worldY - ry * vb.h;
        applyViewBox();
      }

      function resetView() {
        vb = { x: INITIAL.x, y: INITIAL.y, w: INITIAL.w, h: INITIAL.h };
        applyViewBox();
      }

      stage.addEventListener('wheel', function (e) {
        e.preventDefault();
        var factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        zoomAtClient(factor, e.clientX, e.clientY);
      }, { passive: false });

      var dragging = false;
      var startClient = { x: 0, y: 0 };
      var startVb = { x: 0, y: 0 };

      stage.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 && e.button !== 1) return;
        dragging = true;
        startClient = { x: e.clientX, y: e.clientY };
        startVb = { x: vb.x, y: vb.y };
        stage.classList.add('panning');
        try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      });

      stage.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var rect = stage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var scale = Math.max(vb.w / rect.width, vb.h / rect.height);
        vb.x = startVb.x - (e.clientX - startClient.x) * scale;
        vb.y = startVb.y - (e.clientY - startClient.y) * scale;
        applyViewBox();
      });

      function endDrag() {
        dragging = false;
        stage.classList.remove('panning');
      }
      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);

      if (btnIn) btnIn.addEventListener('click', function () {
        var r = stage.getBoundingClientRect();
        zoomAtClient(1.25, r.left + r.width / 2, r.top + r.height / 2);
      });
      if (btnOut) btnOut.addEventListener('click', function () {
        var r = stage.getBoundingClientRect();
        zoomAtClient(1 / 1.25, r.left + r.width / 2, r.top + r.height / 2);
      });
      if (btnFit) btnFit.addEventListener('click', resetView);
      if (zoomLabel) zoomLabel.addEventListener('click', resetView);
      if (btnBg) btnBg.addEventListener('click', function () {
        var bgRect = svg.querySelector('rect');
        var isLight = document.body.classList.contains('theme-light');
        if (isLight) {
          document.body.classList.remove('theme-light');
          document.body.classList.add('theme-dark');
          if (bgRect) bgRect.setAttribute('fill', '#0b111e');
        } else {
          document.body.classList.remove('theme-dark');
          document.body.classList.add('theme-light');
          if (bgRect) bgRect.setAttribute('fill', '#f8fafc');
        }
      });

      if (btnText) btnText.addEventListener('click', function () {
        var hidden = document.body.classList.toggle('hide-cad-text');
        btnText.classList.toggle('active', !hidden);
      });

      function setLayerVisible(layerName, visible) {
        var nodes = svg.querySelectorAll('[data-layer]');
        for (var i = 0; i < nodes.length; i++) {
          if (nodes[i].getAttribute('data-layer') === layerName) {
            nodes[i].style.display = visible ? '' : 'none';
          }
        }
      }

      if (btnLayers && drawer) {
        btnLayers.addEventListener('click', function () {
          var isOpen = drawer.classList.toggle('open');
          btnLayers.classList.toggle('active', isOpen);
        });
        drawer.addEventListener('change', function (e) {
          var t = e.target;
          if (t && t.getAttribute && t.hasAttribute('data-layer-toggle')) {
            setLayerVisible(t.getAttribute('data-layer-toggle'), !!t.checked);
          }
        });
        if (btnAll) btnAll.addEventListener('click', function () {
          var boxes = drawer.querySelectorAll('input[data-layer-toggle]');
          for (var i = 0; i < boxes.length; i++) {
            boxes[i].checked = true;
            setLayerVisible(boxes[i].getAttribute('data-layer-toggle'), true);
          }
        });
        if (btnNone) btnNone.addEventListener('click', function () {
          var boxes = drawer.querySelectorAll('input[data-layer-toggle]');
          for (var i = 0; i < boxes.length; i++) {
            boxes[i].checked = false;
            setLayerVisible(boxes[i].getAttribute('data-layer-toggle'), false);
          }
        });
      }

      window.addEventListener('keydown', function (e) {
        if (e.key === 'f' || e.key === 'F') resetView();
        else if (e.key === '+' || e.key === '=') {
          var r1 = stage.getBoundingClientRect();
          zoomAtClient(1.2, r1.left + r1.width / 2, r1.top + r1.height / 2);
        } else if (e.key === '-') {
          var r2 = stage.getBoundingClientRect();
          zoomAtClient(1 / 1.2, r2.left + r2.width / 2, r2.top + r2.height / 2);
        }
      });

      applyViewBox();
    })();
  </script>
</body>
</html>`;
      }
      downloadRoundTripDxf(doc) {
        const content = this.exportToRoundTripDxfString(doc);
        triggerDownload(content, "application/dxf", buildSafeCadExportFileName(doc.name, "_roundtrip", "dxf"));
      }
      downloadCleanDxf(doc) {
        const content = this.exportToCleanDxfString(doc);
        triggerDownload(content, "application/dxf", buildSafeCadExportFileName(doc.name, "_clean", "dxf"));
      }
      downloadCombinedDxf(doc, project, options) {
        const content = this.exportCombinedDxfString(doc, project, options);
        triggerDownload(
          content,
          "application/dxf",
          buildSafeCadExportFileName(`${doc.name}_${project.name}`, "_combined", "dxf")
        );
      }
      downloadSvg(doc) {
        const svg = this.exportToSvgString(doc);
        triggerDownload(svg, "image/svg+xml;charset=utf-8", buildSafeCadExportFileName(doc.name, "", "svg"));
      }
      downloadHtml(doc, options) {
        const html = this.exportToHtmlString(doc, options);
        triggerDownload(html, "text/html;charset=utf-8", buildSafeCadExportFileName(doc.name, "_viewer", "html"));
      }
      async exportToPdfArtifact(doc, options) {
        const { buildCadDocumentPdfArtifact: buildCadDocumentPdfArtifact2 } = await Promise.resolve().then(() => (init_pdfExporter(), pdfExporter_exports));
        return buildCadDocumentPdfArtifact2(doc, options);
      }
      async downloadPdf(doc, options) {
        const { exportCadDocumentToPdf: exportCadDocumentToPdf2 } = await Promise.resolve().then(() => (init_pdfExporter(), pdfExporter_exports));
        return exportCadDocumentToPdf2(doc, options);
      }
    };
    cadExportService = new CADExportService();
  }
});

// src/services/export/exportDxf.ts
var exportDxf_exports = {};
__export(exportDxf_exports, {
  runExportDxf: () => runExportDxf
});
function runExportDxf(project, contentScope = "2d", floorScope = "all", options) {
  if (contentScope === "3d") {
    throw new Error(
      '\u0110\u1ECBnh d\u1EA1ng AutoCAD DXF ch\u1EC9 \xE1p d\u1EE5ng cho b\u1EA3n v\u1EBD m\u1EB7t b\u1EB1ng 2D CAD. Vui l\xF2ng ch\u1ECDn "B\u1EA3n v\u1EBD 2D" ho\u1EB7c "C\u1EA3 2D v\xE0 3D".'
    );
  }
  if (options?.includeCad && options?.cadDocument) {
    cadExportService.downloadCombinedDxf(options.cadDocument, project, { floorScope });
    const filename2 = buildSafeCadExportFileName(
      `${options.cadDocument.name}_${project.name}`,
      "_combined",
      "dxf"
    );
    trackExport("dxf:combined_cad");
    return { filename: filename2 };
  }
  const filename = exportProjectToDxf(project, { floorScope });
  trackExport("dxf");
  return { filename: filename || `${sanitizeExportBaseName(project.name)}_AutoCAD.dxf` };
}
var init_exportDxf = __esm({
  "src/services/export/exportDxf.ts"() {
    init_dxfExporter();
    init_CADExportService();
    init_exportTypes();
    init_tracker();
  }
});

// src/services/export/exportPdf.ts
var exportPdf_exports = {};
__export(exportPdf_exports, {
  buildExportPdfForBundle: () => buildExportPdfForBundle,
  runExportPdf: () => runExportPdf
});
async function runExportPdf(project, config) {
  const needs3D = config.includeDiagram && (config.contentScope === "3d" || config.contentScope === "both");
  config.onProgress?.({
    percent: 4,
    stage: needs3D ? "\u0110ang ch\u1EE5p \u1EA3nh kh\xF4ng gian 3D WebGL..." : "\u0110ang chu\u1EA9n b\u1ECB d\u1EEF li\u1EC7u xu\u1EA5t PDF..."
  });
  let captures3D = void 0;
  if (needs3D) {
    const angles = config.cameraAngles3D && config.cameraAngles3D.length > 0 ? config.cameraAngles3D : [];
    captures3D = angles.length > 0 ? await capture3DAnglesStrict(config.capture3D, angles, {
      width: 1920,
      height: 1080,
      background: config.background3D ?? "light"
    }) : [
      await capture3DSnapshotStrict(config.capture3D, {
        width: 1920,
        height: 1080,
        background: config.background3D ?? "light"
      })
    ];
  }
  const res = await exportTechnicalPdf(project, {
    contentScope: config.contentScope,
    floorScope: config.floorScope,
    paperSize: config.paperSize || "A4",
    orientation: config.orientation,
    autoFit: config.autoFit ?? true,
    margins: config.margins,
    drawingCode: config.drawingCode,
    drawingScale: config.drawingScale,
    includeDiagram: config.includeDiagram,
    includeLegendPanel: config.includeLegendPanel,
    includeRackElevation: config.includeRackElevation,
    includeTables: config.includeTables,
    includeCad: config.includeCad,
    cadDocument: config.cadDocument,
    captures3D,
    onProgress: config.onProgress
  });
  trackExport(`pdf:${config.paperSize || "A4"}_${config.contentScope}${config.includeCad ? "_with_cad" : ""}`);
  return res;
}
async function buildExportPdfForBundle(project, config) {
  const needs3D = config.includeDiagram && (config.contentScope === "3d" || config.contentScope === "both");
  if (needs3D) {
    config.onProgress?.({ percent: 6, stage: "\u0110ang ch\u1EE5p \u1EA3nh 3D cho h\u1ED3 s\u01A1 b\xE0n giao..." });
  }
  const captures3D = needs3D ? config.cameraAngles3D && config.cameraAngles3D.length > 0 ? await capture3DAnglesStrict(config.capture3D, config.cameraAngles3D, {
    width: 1920,
    height: 1080,
    background: config.background3D ?? "light"
  }) : [
    await capture3DSnapshotStrict(config.capture3D, {
      width: 1920,
      height: 1080,
      background: config.background3D ?? "light"
    })
  ] : void 0;
  const pdfArtifact = await buildTechnicalPdfArtifact(project, {
    contentScope: config.contentScope,
    floorScope: config.floorScope,
    paperSize: config.paperSize || "A4",
    orientation: config.orientation,
    autoFit: config.autoFit ?? true,
    margins: config.margins,
    drawingCode: config.drawingCode,
    drawingScale: config.drawingScale,
    includeDiagram: config.includeDiagram,
    includeLegendPanel: config.includeLegendPanel,
    includeRackElevation: config.includeRackElevation,
    includeTables: config.includeTables,
    includeCad: config.includeCad,
    cadDocument: config.cadDocument,
    captures3D,
    onProgress: config.onProgress
  });
  return { pdfArtifact, captures3D: captures3D || [] };
}
var init_exportPdf = __esm({
  "src/services/export/exportPdf.ts"() {
    init_pdfExporter();
    init_capture3D();
    init_tracker();
  }
});

// src/utils/designModes.ts
function getDesignModeMeta(mode) {
  return DESIGN_MODES.find((m) => m.id === mode) || DESIGN_MODES[0];
}
var DESIGN_MODES;
var init_designModes = __esm({
  "src/utils/designModes.ts"() {
    DESIGN_MODES = [
      {
        id: "topology",
        group: "logic",
        groupLabel: "Logic",
        label: "S\u01A1 \u0111\u1ED3 logic",
        shortLabel: "S\u01A1 \u0111\u1ED3 logic",
        description: "S\u01A1 \u0111\u1ED3 k\u1EBFt n\u1ED1i m\u1EA1ng LAN/WAN, VLAN v\xE0 \u0111\u1ECBnh tuy\u1EBFn"
      },
      {
        id: "multisite",
        group: "logic",
        groupLabel: "Logic",
        label: "\u0110a chi nh\xE1nh",
        shortLabel: "\u0110a chi nh\xE1nh",
        description: "K\u1EBFt n\u1ED1i WAN / SD-WAN gi\u1EEFa tr\u1EE5 s\u1EDF v\xE0 chi nh\xE1nh"
      },
      {
        id: "floorplan",
        group: "physical",
        groupLabel: "V\u1EADt l\xFD",
        label: "M\u1EB7t b\u1EB1ng",
        shortLabel: "M\u1EB7t b\u1EB1ng",
        description: "B\u1ED1 tr\xED ph\xF2ng k\u1EF9 thu\u1EADt, v\u1ECB tr\xED thi\u1EBFt b\u1ECB v\xE0 tuy\u1EBFn c\xE1p theo t\u1EA7ng"
      },
      {
        id: "rack",
        group: "physical",
        groupLabel: "V\u1EADt l\xFD",
        label: "T\u1EE7 rack",
        shortLabel: "T\u1EE7 rack",
        description: "S\u1EAFp x\u1EBFp thi\u1EBFt b\u1ECB theo khe U chu\u1EA9n 19 inch"
      },
      {
        id: "fiber",
        group: "physical",
        groupLabel: "V\u1EADt l\xFD",
        label: "C\xE1p quang",
        shortLabel: "C\xE1p quang",
        description: "Tr\u1EE5c c\xE1p quang ODF, h\xE0n n\u1ED1i v\xE0 \u0111\u1EA5u n\u1ED1i Patch Panel"
      },
      {
        id: "cctv",
        group: "subsystem",
        groupLabel: "H\u1EC7 th\u1ED1ng ph\u1EE5",
        label: "Camera",
        shortLabel: "Camera",
        description: "B\u1ED1 tr\xED Camera IP, g\xF3c qu\xE9t FOV v\xE0 \u0111\u1EA7u ghi NVR"
      },
      {
        id: "wifi",
        group: "subsystem",
        groupLabel: "H\u1EC7 th\u1ED1ng ph\u1EE5",
        label: "Wi-Fi",
        shortLabel: "Wi-Fi",
        description: "Quy ho\u1EA1ch v\xF9ng ph\u1EE7 s\xF3ng v\xE0 b\xE1n k\xEDnh ph\xE1t Wi-Fi"
      },
      {
        id: "electrical",
        group: "subsystem",
        groupLabel: "H\u1EC7 th\u1ED1ng ph\u1EE5",
        label: "H\u1EC7 th\u1ED1ng \u0111i\u1EC7n",
        shortLabel: "\u0110i\u1EC7n & UPS",
        description: "C\u1EA5p ngu\u1ED3n UPS, thanh ngu\u1ED3n PDU v\xE0 t\u1EE7 \u0111i\u1EC7n k\u1EF9 thu\u1EADt"
      }
    ];
  }
});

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

// src/utils/htmlViewerExporter.ts
var htmlViewerExporter_exports = {};
__export(htmlViewerExporter_exports, {
  exportProjectToHtmlViewer: () => exportProjectToHtmlViewer,
  generateStandaloneViewerHtml: () => generateStandaloneViewerHtml,
  generateStandaloneViewerHtmlAsync: () => generateStandaloneViewerHtmlAsync,
  loadViewer3DRuntimeJs: () => loadViewer3DRuntimeJs2
});
async function loadViewer3DRuntimeJs2() {
  const mod = await Promise.resolve().then(() => (init_viewer3dRuntimeBundle(), viewer3dRuntimeBundle_exports));
  return mod.loadViewer3DRuntimeJs();
}
function escapeHtml2(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function safeEmbedJson(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function buildViewerProjectPayload(project, options) {
  const settingsCopy = { ...project.settings || {} };
  delete settingsCopy.backgroundImageDataUrl;
  if (options?.background3D) {
    settingsCopy.isDarkMode = options.background3D === "dark";
  }
  const sanitizedNodes = (project.nodes || []).map((node) => {
    if (!node.customData) return node;
    const customCopy = { ...node.customData };
    delete customCopy.image;
    delete customCopy.dataUrl;
    return {
      ...node,
      customData: customCopy
    };
  });
  return {
    id: project.id,
    name: project.name,
    author: project.author,
    version: project.version,
    schemaVersion: project.schemaVersion,
    lastModified: project.lastModified,
    activeMode: project.activeMode,
    activeBuildingId: project.activeBuildingId,
    activeFloorId: project.activeFloorId,
    settings: settingsCopy,
    buildings: project.buildings || [],
    floors: project.floors || [],
    rooms: project.rooms || [],
    racks: project.racks || [],
    nodes: sanitizedNodes,
    cables: project.cables || [],
    cableTrays: project.cableTrays || [],
    vlans: project.vlans || [],
    subnets: project.subnets || [],
    patchLinks: project.patchLinks || [],
    assets: project.assets || {}
  };
}
function generateStandaloneViewerHtml(project, options) {
  const contentScope = options?.contentScope ?? "both";
  const startIn3D = contentScope !== "2d";
  const assets = Object.values(project.assets);
  const viewerPayload = buildViewerProjectPayload(project, options);
  const floorScopeReq = options?.floorScope ?? "all";
  const floorMetadata = scanProjectFloors(project, floorScopeReq);
  const floorContextPayload = serializeFloorContext(project, floorScopeReq);
  const embeddedProjectJson = safeEmbedJson(viewerPayload);
  const embeddedFloorContextJson = safeEmbedJson(floorContextPayload);
  const isFloorBasedMode = floorMetadata.isFloorBasedMode;
  const sortedFloors = [...project.floors].sort((a, b) => a.level - b.level);
  const hasMultiFloors = floorMetadata.hasMultipleFloors;
  const defaultFloor2d = hasMultiFloors ? options?.floorScope && floorMetadata.resolvedFloorId !== "__ALL__" ? floorMetadata.resolvedFloorId : isFloorBasedMode && sortedFloors.some((f) => f.id === project.activeFloorId) ? project.activeFloorId : "__ALL__" : "__SINGLE__";
  const defaultFloor3d = hasMultiFloors ? options?.floorScope && floorMetadata.resolvedFloorId !== "__ALL__" ? floorMetadata.resolvedFloorId : "__ALL__" : "__SINGLE__";
  const view2dModes = [project.activeMode];
  if (project.activeMode !== "floorplan" && (hasMultiFloors || project.rooms.length > 0)) {
    view2dModes.push("floorplan");
  }
  if (project.activeMode !== "topology" && project.nodes.length > 0) {
    view2dModes.push("topology");
  }
  if (project.activeMode !== "rack" && project.racks.length > 0) {
    view2dModes.push("rack");
  }
  const mode2dOptionsHtml = view2dModes.length > 1 ? view2dModes.map((modeId) => {
    const meta = getDesignModeMeta(modeId);
    const sel = modeId === project.activeMode ? " selected" : "";
    return `<option value="${escapeHtml2(modeId)}"${sel}>${escapeHtml2(meta.label)}</option>`;
  }).join("") : "";
  const floorOptionsHtml = hasMultiFloors ? [
    `<option value="__ALL__"${defaultFloor3d === "__ALL__" ? " selected" : ""}>To\xE0n b\u1ED9 t\xF2a nh\xE0 (${sortedFloors.length} t\u1EA7ng)</option>`,
    ...sortedFloors.map((f) => {
      const sel = f.id === defaultFloor3d ? " selected" : "";
      return `<option value="${escapeHtml2(f.id)}"${sel}>${escapeHtml2(f.name)}</option>`;
    })
  ].join("") : "";
  const floor2dOptionsHtml = hasMultiFloors ? [
    `<option value="__ALL__"${defaultFloor2d === "__ALL__" ? " selected" : ""}>To\xE0n b\u1ED9 t\xF2a nh\xE0 (${sortedFloors.length} t\u1EA7ng)</option>`,
    ...sortedFloors.map((f) => {
      const sel = f.id === defaultFloor2d ? " selected" : "";
      return `<option value="${escapeHtml2(f.id)}"${sel}>${escapeHtml2(f.name)}</option>`;
    })
  ].join("") : "";
  let initialSvgMarkup = "";
  const view2dTemplates = [];
  for (const modeId of view2dModes) {
    const modeProject = modeId === project.activeMode ? project : { ...project, activeMode: modeId };
    if (hasMultiFloors) {
      const allSvg = generateCompositeBuildingSvgMarkup(modeProject, {
        darkTheme: false,
        includeTitleBlock: true
      });
      if (modeId === project.activeMode && defaultFloor2d === "__ALL__") {
        initialSvgMarkup = allSvg;
      }
      view2dTemplates.push(
        `<template data-view2d-mode="${escapeHtml2(modeId)}" data-floor2d-id="__ALL__">${allSvg}</template>`
      );
      for (const f of sortedFloors) {
        const floorSvg = generatePureSvgMarkup(
          { ...modeProject, activeFloorId: f.id },
          { darkTheme: false, includeTitleBlock: true, floorScopeId: f.id }
        );
        if (modeId === project.activeMode && f.id === defaultFloor2d) {
          initialSvgMarkup = floorSvg;
        }
        view2dTemplates.push(
          `<template data-view2d-mode="${escapeHtml2(modeId)}" data-floor2d-id="${escapeHtml2(f.id)}">${floorSvg}</template>`
        );
      }
    } else {
      const singleSvg = generatePureSvgMarkup(modeProject, {
        darkTheme: false,
        includeTitleBlock: true
      });
      if (modeId === project.activeMode) {
        initialSvgMarkup = singleSvg;
      }
      view2dTemplates.push(
        `<template data-view2d-mode="${escapeHtml2(modeId)}" data-floor2d-id="__SINGLE__">${singleSvg}</template>`
      );
    }
  }
  const svgMarkup = initialSvgMarkup || generatePureSvgMarkup(project, { darkTheme: false, includeTitleBlock: true });
  const floor2dTemplatesHtml = view2dTemplates.join("\n");
  const deviceRowsHtml = assets.map(
    (a) => `
    <tr>
      <td><code>${escapeHtml2(a.assetTag)}</code></td>
      <td><strong>${escapeHtml2(a.name)}</strong></td>
      <td>${escapeHtml2(a.category)}</td>
      <td>${escapeHtml2(a.vendor)} ${escapeHtml2(a.model)}</td>
      <td><code>${escapeHtml2(a.ipAddress || "\u2014")}</code></td>
      <td>${escapeHtml2(a.vlan || "\u2014")}</td>
      <td>${a.powerWatts || 0} W</td>
    </tr>`
  ).join("");
  const cableRowsHtml = project.cables.map((c) => {
    const src = project.nodes.find((n) => n.id === c.sourceNodeId)?.label || c.sourceNodeId;
    const tgt = project.nodes.find((n) => n.id === c.targetNodeId)?.label || c.targetNodeId;
    return `
      <tr>
        <td><code>${escapeHtml2(c.cableCode)}</code></td>
        <td>${escapeHtml2(src)}</td>
        <td>${escapeHtml2(tgt)}</td>
        <td>${escapeHtml2(c.cableType)}</td>
        <td>${escapeHtml2(c.bandwidth)}</td>
        <td>${c.lengthMeters || 0} m</td>
      </tr>`;
  }).join("");
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="referrer" content="no-referrer" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; base-uri 'none';" />
  <title>${escapeHtml2(project.name)} \u2014 HACHIHI Interactive 3D &amp; 2D Viewer</title>
  <style>
    :root {
      --bg-app: #f8fafc;
      --bg-surface: #ffffff;
      --bg-subtle: #f1f5f9;
      --bg-card-hud: rgba(255, 255, 255, 0.94);
      --border-col: #e2e8f0;
      --border-btn: #cbd5e1;
      --text-main: #0f172a;
      --text-muted: #475569;
      --text-accent: #1d4ed8;
      --hdr-bg: #1d4ed8;
      --hdr-border: #1e40af;
      --vp2d-bg: #eef2f6;
      --table-hover: #f8fafc;
      --code-bg: #f1f5f9;
    }
    body.theme-dark {
      --bg-app: #090e1a;
      --bg-surface: #0f172a;
      --bg-subtle: #1e293b;
      --bg-card-hud: rgba(15, 23, 42, 0.94);
      --border-col: #1e293b;
      --border-btn: #334155;
      --text-main: #f1f5f9;
      --text-muted: #94a3b8;
      --text-accent: #60a5fa;
      --hdr-bg: #0f172a;
      --hdr-border: #1e293b;
      --vp2d-bg: #0b1120;
      --table-hover: #1e293b;
      --code-bg: #1e293b;
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg-app);
      color: var(--text-main);
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      transition: background 0.18s ease, color 0.18s ease;
    }
    header {
      background: var(--hdr-bg);
      border-bottom: 1px solid var(--hdr-border);
      color: #fff;
      padding: 8px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    header h1 { margin: 0; font-size: 14.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
    header .badge {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(255,255,255,0.18);
      letter-spacing: 0.03em;
    }
    header .meta { font-size: 11px; opacity: 0.9; margin-top: 1px; }
    .hdr-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .hdr-collapse-btn {
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.28);
      color: #ffffff;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .hdr-collapse-btn:hover { background: rgba(255,255,255,0.25); border-color: rgba(255,255,255,0.45); }
    .collapsed-strip {
      background: var(--hdr-bg);
      border-bottom: 1px solid var(--hdr-border);
      color: #ffffff;
      padding: 3px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 11.5px;
      flex-shrink: 0;
    }
    .toolbar {
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-col);
      padding: 6px 12px;
      display: flex;
      gap: 5px;
      align-items: center;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    .btn-group {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    .divider { width: 1px; height: 20px; background: var(--border-col); margin: 0 3px; }
    button, select {
      -webkit-appearance: none;
      appearance: none;
      border: 1px solid var(--border-btn);
      background: var(--bg-surface);
      color: var(--text-main);
      padding: 4px 9px;
      border-radius: 6px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.12s, border-color 0.12s, color 0.12s;
      font-family: inherit;
      outline: none;
      user-select: none;
      line-height: 1.35;
    }
    select {
      padding-right: 22px;
      background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
      background-position: calc(100% - 11px) 50%, calc(100% - 7px) 50%;
      background-size: 4px 4px, 4px 4px;
      background-repeat: no-repeat;
    }
    button:hover, select:hover { background-color: var(--bg-subtle); border-color: #94a3b8; }
    button:focus-visible, select:focus-visible { box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.45); }
    button.active { background: #1d4ed8; color: #ffffff; border-color: #1d4ed8; }
    button.active:hover { background: #1e40af; }
    button.active-teal { background: #0f766e; color: #ffffff; border-color: #0f766e; }
    button.active-amber { background: #d97706; color: #ffffff; border-color: #d97706; }
    .theme-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: var(--bg-subtle);
    }
    body.theme-dark .theme-btn {
      background: #1e293b;
      color: #fde68a;
      border-color: #475569;
    }
    .icon-btn-compact {
      padding: 4px 7px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--text-muted);
    }
    .restore-pill {
      position: fixed;
      top: 8px;
      right: 12px;
      z-index: 40;
      background: var(--bg-card-hud);
      color: var(--text-main);
      border: 1px solid var(--border-btn);
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.22);
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .restore-pill.footer-restore {
      top: auto;
      bottom: 8px;
      right: 12px;
    }
    .spacer { flex: 1 1 12px; }
    main { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 0; position: relative; }
    .viewport-2d {
      flex: 1 1 0%;
      min-height: 520px;
      overflow: hidden;
      background: var(--vp2d-bg);
      position: relative;
      cursor: grab;
      touch-action: none;
      transition: background 0.18s ease;
    }
    .viewport-2d:active { cursor: grabbing; }
    #stage {
      position: absolute;
      inset: 0;
      transform-origin: 0 0;
      width: 100%;
      height: 100%;
      will-change: transform;
    }
    #stage svg { width: 100%; height: 100%; display: block; }
    /* Seamless 2D CAD SVG Dark Mode Overrides */
    body.theme-dark #stage svg .svg-bg { fill: #0b1120 !important; }
    body.theme-dark #stage svg .svg-grid-overlay { opacity: 0.24; }
    body.theme-dark #stage svg .svg-room-body { fill: #172033 !important; stroke: #475569 !important; }
    body.theme-dark #stage svg .svg-room-hdr { fill: #263449 !important; }
    body.theme-dark #stage svg .svg-room-title { fill: #e2e8f0 !important; }
    body.theme-dark #stage svg .svg-tray-badge { fill: #0f172a !important; }
    body.theme-dark #stage svg .svg-card-neutral { fill: #1e293b !important; stroke: #475569 !important; }
    body.theme-dark #stage svg .svg-label-primary { fill: #f1f5f9 !important; }
    body.theme-dark #stage svg .svg-label-muted { fill: #94a3b8 !important; }
    body.theme-dark #stage svg .svg-ip-pill { fill: #0f172a !important; stroke: #334155 !important; }
    body.theme-dark #stage svg .svg-ip-text { fill: #cbd5e1 !important; }
    body.theme-dark #stage svg .svg-cable-badge { fill: #0f172a !important; }
    body.theme-dark #stage svg .svg-cable-text { fill: #f1f5f9 !important; }
    body.theme-dark #stage svg .svg-bundle-badge { fill: #0f172a !important; }
    body.theme-dark #stage svg .svg-bundle-text { fill: #93c5fd !important; }
    body.theme-dark #stage svg .svg-legend-bg { fill: #0f172a !important; }
    body.theme-dark #stage svg .svg-legend-div { stroke: #334155 !important; }
    body.theme-dark #stage svg .svg-legend-title { fill: #f1f5f9 !important; }
    body.theme-dark #stage svg .svg-legend-sub { fill: #cbd5e1 !important; }
    body.theme-dark #stage svg .svg-legend-footer-bg { fill: #1e293b !important; }
    body.theme-dark #stage svg .svg-legend-footer-txt { fill: #94a3b8 !important; }
    body.theme-dark #stage svg .svg-titleblock { fill: #0f172a !important; stroke: #3b82f6 !important; }
    body.theme-dark #stage svg .svg-titleblock-title { fill: #93c5fd !important; }
    body.theme-dark #stage svg .svg-titleblock-sub { fill: #94a3b8 !important; }

    .viewport-3d {
      flex: 1 1 0%;
      min-height: 540px;
      position: relative;
      overflow: hidden;
      background: #e8eff7;
      user-select: none;
    }
    .viewport-3d.theme-dark { background: #0b1120; }
    #canvas3dHost {
      width: 100%;
      height: 100%;
      position: absolute;
      inset: 0;
    }
    #labels3dLayer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      z-index: 5;
    }
    .label-3d-tag {
      position: absolute;
      transform: translate(-50%, -100%);
      background: rgba(15, 23, 42, 0.88);
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.45);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10.5px;
      font-weight: 600;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 2px 6px rgba(0,0,0,0.28);
    }
    .hud-card {
      position: absolute;
      z-index: 10;
      background: var(--bg-card-hud);
      color: var(--text-main);
      border: 1px solid var(--border-btn);
      border-radius: 10px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
      font-size: 11.5px;
      -webkit-backdrop-filter: blur(6px);
      backdrop-filter: blur(6px);
    }
    .hud-mini-btn {
      padding: 2px 6px;
      font-size: 10.5px;
      border-radius: 5px;
      background: var(--bg-subtle);
      color: var(--text-muted);
      border: 1px solid var(--border-col);
    }
    .hud-icon-btn {
      padding: 1px 6px;
      font-size: 11px;
      line-height: 1.25;
      border-radius: 5px;
      background: var(--bg-subtle);
      color: var(--text-muted);
      border: 1px solid var(--border-col);
    }
    #xyzGizmoPanel {
      top: 10px;
      right: 10px;
      padding: 5px 6px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
    }
    #xyzGizmoPanel .gizmo-head {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    #xyzGizmoPanel[data-collapsed="true"] svg { display: none; }
    #xyzGizmoPanel .gizmo-cap { font-size: 9.5px; font-weight: 700; color: var(--text-muted); letter-spacing: 0.05em; }
    #dockBottomLeft {
      bottom: 12px;
      left: 10px;
      padding: 6px 9px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      max-width: calc(100% - 20px);
    }
    #dockBottomLeft[data-collapsed="true"] .dock-main-controls,
    #dockBottomLeft[data-collapsed="true"] #dockRenderSub { display: none; }
    #dockBottomLeft:not([data-collapsed="true"]) .dock-collapsed-bar { display: none; }
    .dock-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .dock-sub-row {
      padding-top: 5px;
      border-top: 1px dashed var(--border-col);
      width: 100%;
    }
    #dockBottomLeft label {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 600;
    }
    #dockBottomLeft input[type="range"] { width: 78px; accent-color: #1d4ed8; cursor: pointer; }
    #dockBottomLeft button, #dockBottomLeft select { padding: 3px 8px; font-size: 11px; }
    #dockBottomLeft select { padding-right: 20px; }
    #inspector3dCard {
      top: 108px;
      right: 10px;
      width: 266px;
      max-height: calc(100% - 170px);
      overflow-y: auto;
      padding: 9px 11px;
    }
    #inspector3dCard[data-collapsed="true"] .insp-body-wrap { display: none; }
    #inspector3dCard .insp-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px;
      border-bottom: 1px solid var(--border-col);
      padding-bottom: 6px;
      margin-bottom: 7px;
    }
    #inspector3dCard[data-collapsed="true"] .insp-head { border-bottom: none; padding-bottom: 0; margin-bottom: 0; }
    #inspector3dCard .insp-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
    #inspector3dCard .insp-title { font-weight: 700; font-size: 12.5px; word-break: break-word; }
    #inspector3dCard .insp-sub { font-size: 10.5px; color: var(--text-muted); margin-top: 2px; }
    #inspector3dCard .insp-close { padding: 2px 7px; font-size: 12px; line-height: 1.2; }
    .insp-grid { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; font-size: 11px; margin-bottom: 8px; }
    .insp-grid .k { color: var(--text-muted); font-weight: 600; }
    .insp-grid .v { font-weight: 600; word-break: break-word; text-align: right; }
    .insp-u-list {
      margin: 6px 0 8px;
      padding: 6px;
      border-radius: 6px;
      background: rgba(148, 163, 184, 0.14);
      max-height: 140px;
      overflow-y: auto;
      font-size: 10.5px;
    }
    .insp-u-item { display: flex; justify-content: space-between; gap: 6px; padding: 2px 0; border-bottom: 1px dashed rgba(148,163,184,0.28); }
    .insp-u-item:last-child { border-bottom: none; }
    #btnFocusObject { width: 100%; background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
    #btnFocusObject:hover { background: #1e40af; }
    #webglFallback {
      position: absolute;
      inset: 0;
      z-index: 25;
      background: rgba(15, 23, 42, 0.96);
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      text-align: center;
      gap: 10px;
    }
    .webgl-diag-card {
      max-width: 480px;
      width: 100%;
      background: rgba(30, 41, 59, 0.92);
      border: 1px solid rgba(148, 163, 184, 0.35);
      border-radius: 12px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    }
    .webgl-diag-meta {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      font-size: 11px;
      color: #cbd5e1;
    }
    .webgl-diag-meta code {
      background: rgba(15, 23, 42, 0.85);
      color: #fbbf24;
      border: 1px solid rgba(251, 191, 36, 0.35);
      padding: 2px 6px;
      border-radius: 4px;
    }
    .webgl-diag-msg {
      margin: 0;
      font-size: 12px;
      line-height: 1.5;
      color: #cbd5e1;
      word-break: break-word;
    }
    .webgl-diag-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      margin-top: 4px;
    }
    .btn-retry-3d {
      background: #1d4ed8;
      color: #ffffff;
      border-color: #2563eb;
      font-weight: 600;
    }
    .btn-retry-3d:hover { background: #1e40af; }
    .btn-fallback-2d {
      background: rgba(51, 65, 85, 0.9);
      color: #f8fafc;
      border-color: #475569;
    }
    .btn-fallback-2d:hover { background: #475569; }
    .tables { max-width: 1280px; width: 100%; margin: 16px auto; padding: 0 20px 40px; overflow-x: auto; }
    .table-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
    .search-input {
      border: 1px solid var(--border-btn);
      background: var(--bg-surface);
      color: var(--text-main);
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12px;
      min-width: 240px;
      font-family: inherit;
      outline: none;
    }
    .search-input:focus { border-color: #3b82f6; }
    table { width: 100%; border-collapse: collapse; background: var(--bg-surface); border: 1px solid var(--border-col); margin-top: 8px; font-size: 12px; }
    th, td { border: 1px solid var(--border-col); padding: 8px 10px; text-align: left; }
    th { background: var(--bg-subtle); font-weight: 700; color: var(--text-main); }
    tbody tr:hover { background: var(--table-hover); }
    code { background: var(--code-bg); padding: 1px 5px; border-radius: 4px; font-size: 11px; font-family: ui-monospace, monospace; }
    footer {
      border-top: 1px solid var(--border-col);
      background: var(--bg-surface);
      padding: 6px 16px;
      font-size: 11px;
      color: var(--text-muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      flex-shrink: 0;
    }
    .hidden { display: none !important; }
    @media (max-width: 768px) {
      #inspector3dCard { width: calc(100% - 20px); top: auto; bottom: 68px; max-height: 40vh; }
    }
  </style>
</head>
<body>
  <header id="appHeader">
    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
      ${getHachihiLogoSvgMarkup(28, "light", "viewer_hdr")}
      <div style="min-width:0;">
        <h1>
          <span>${escapeHtml2(project.name)}</span>
          <span class="badge">3D / 2D OFFLINE VIEWER</span>
        </h1>
        <div class="meta">HACHIHI Infrastructure Viewer \xB7 T\xE1c gi\u1EA3: ${escapeHtml2(project.author)} \xB7 Phi\xEAn b\u1EA3n: ${escapeHtml2(project.version)}</div>
      </div>
    </div>
    <div class="hdr-right">
      <div class="meta">${assets.length} Thi\u1EBFt b\u1ECB \xB7 ${project.racks.length} T\u1EE7 Rack \xB7 ${project.cables.length} Tuy\u1EBFn c\xE1p \xB7 ${project.floors.length} T\u1EA7ng</div>
      <button type="button" id="btnToggleHeader" class="hdr-collapse-btn" title="Thu g\u1ECDn thanh ti\xEAu \u0111\u1EC1">Thu g\u1ECDn \u25B4</button>
    </div>
  </header>

  <div id="headerCollapsedBar" class="collapsed-strip hidden">
    <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml2(project.name)}</span>
    <button type="button" id="btnExpandHeader" class="hdr-collapse-btn" title="M\u1EDF r\u1ED9ng thanh ti\xEAu \u0111\u1EC1">M\u1EDF ti\xEAu \u0111\u1EC1 \u25BE</button>
  </div>

  <div id="mainToolbar" class="toolbar">
    <div id="controls3dGroup" class="btn-group${startIn3D ? "" : " hidden"}">
      <button type="button" data-preset="iso" class="preset-btn active" title="G\xF3c nh\xECn Isometric (Ph\xEDm 1)">Isometric</button>
      <button type="button" data-preset="top" class="preset-btn" title="Chi\u1EBFu b\u1EB1ng t\u1EEB tr\xEAn xu\u1ED1ng (Ph\xEDm 2)">Tr\xEAn xu\u1ED1ng</button>
      <button type="button" data-preset="front" class="preset-btn" title="Nh\xECn tr\u1EF1c di\u1EC7n (Ph\xEDm 3)">Tr\u1EF1c di\u1EC7n</button>
      <button type="button" data-preset="back" class="preset-btn" title="Nh\xECn t\u1EEB m\u1EB7t sau (Ph\xEDm 4)">M\u1EB7t sau</button>
      <button type="button" data-preset="left" class="preset-btn" title="Nh\xECn t\u1EEB b\xEAn tr\xE1i (Ph\xEDm 5)">B\xEAn tr\xE1i</button>
      <button type="button" data-preset="right" class="preset-btn" title="Nh\xECn t\u1EEB b\xEAn ph\u1EA3i (Ph\xEDm 6)">B\xEAn ph\u1EA3i</button>
      <button type="button" data-preset="backIso" class="preset-btn" title="G\xF3c ch\xE9o ph\xEDa sau (Ph\xEDm 7)">Ch\xE9o sau</button>
      <span class="divider"></span>
      <button type="button" id="btnAutoRotate" title="T\u1EF1 \u0111\u1ED9ng xoay ngang 360\xB0 (Ph\xEDm R)">Xoay 360\xB0</button>
      <button type="button" id="btn3dZoomIn" title="Ph\xF3ng to">+</button>
      <button type="button" id="btn3dZoomOut" title="Thu nh\u1ECF">-</button>
      <button type="button" id="btn3dFit" title="\u0110\u01B0a to\xE0n b\u1ED9 c\xF4ng tr\xECnh v\xE0o gi\u1EEFa khung h\xECnh (Ph\xEDm F)">V\u1EEBa khung</button>
    </div>

    <div id="controls2dGroup" class="btn-group${startIn3D ? " hidden" : ""}">
      ${mode2dOptionsHtml ? `<select id="selMode2d" title="Ch\u1ECDn ch\u1EBF \u0111\u1ED9 b\u1EA3n v\u1EBD 2D">${mode2dOptionsHtml}</select>` : ""}
      ${floor2dOptionsHtml ? `<select id="selFloor2d" title="Ch\u1ECDn t\u1EA7ng hi\u1EC3n th\u1ECB trong S\u01A1 \u0111\u1ED3 2D">${floor2dOptionsHtml}</select>` : ""}
      <button type="button" id="btnZoomIn">Ph\xF3ng to (+)</button>
      <button type="button" id="btnZoomOut">Thu nh\u1ECF (-)</button>
      <button type="button" id="btnReset">V\u1EEBa m\xE0n h\xECnh</button>
    </div>

    <span class="spacer"></span>

    <div class="btn-group">
      <button type="button" id="tab3D" class="${startIn3D ? "active" : ""}">Kh\xF4ng gian 3D</button>
      <button type="button" id="tabDiag" class="${startIn3D ? "" : "active"}">S\u01A1 \u0111\u1ED3 2D</button>
      <button type="button" id="tabDevices">Thi\u1EBFt b\u1ECB (${assets.length})</button>
      <button type="button" id="tabCables">C\xE1p n\u1ED1i (${project.cables.length})</button>
      <span class="divider"></span>
      <button type="button" id="btn3dTheme" class="theme-btn" title="Chuy\u1EC3n \u0111\u1ED5i giao di\u1EC7n S\xE1ng / T\u1ED1i to\xE0n c\u1EE5c">
        <svg id="iconThemeSun" class="hidden" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        <svg id="iconThemeMoon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
        <span id="lblThemeToggle">N\u1EC1n t\u1ED1i</span>
      </button>
      <button type="button" id="btnToggleToolbar" class="icon-btn-compact" title="Thu g\u1ECDn thanh c\xF4ng c\u1EE5 \u0111\u1EC3 xem to\xE0n m\xE0n h\xECnh">\u25B4</button>
    </div>
  </div>

  <button type="button" id="toolbarRestorePill" class="restore-pill hidden" title="M\u1EDF l\u1EA1i thanh c\xF4ng c\u1EE5">M\u1EDF c\xF4ng c\u1EE5 \u25BE</button>

  <main>
    <div id="view3D" class="viewport-3d${startIn3D ? "" : " hidden"}">
      <div id="canvas3dHost"></div>
      <div id="labels3dLayer" class="hidden"></div>

      <div id="xyzGizmoPanel" class="hud-card" data-collapsed="false" title="Tr\u1EE5c t\u1ECDa \u0111\u1ED9 XYZ (Nh\u1EA5p X/Y/Z \u0111\u1EC3 chuy\u1EC3n h\u01B0\u1EDBng camera)">
        <div class="gizmo-head">
          <span class="gizmo-cap">XYZ</span>
          <button type="button" id="btnToggleGizmo" class="hud-icon-btn" title="Thu g\u1ECDn / M\u1EDF r\u1ED9ng la b\xE0n XYZ">\u2212</button>
        </div>
        <svg width="76" height="76" viewBox="0 0 76 76" style="overflow:visible">
          <circle cx="38" cy="38" r="30" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="1" />
          <g id="gizmoLayer">
            <g id="gizmoX" style="cursor:pointer">
              <line id="gizmoNegX" x1="38" y1="38" x2="26" y2="38" stroke="#ef4444" stroke-opacity="0.35" stroke-width="1.4" stroke-dasharray="2 2" stroke-linecap="round" />
              <line id="gizmoPosX" x1="38" y1="38" x2="60" y2="38" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round" />
              <circle id="gizmoDotX" cx="60" cy="38" r="2.8" fill="#ef4444" />
              <text id="gizmoTxtX" x="68" y="41" fill="#ef4444" font-size="10" font-weight="700" text-anchor="middle">X</text>
            </g>
            <g id="gizmoY" style="cursor:pointer">
              <line id="gizmoNegY" x1="38" y1="38" x2="38" y2="50" stroke="#22c55e" stroke-opacity="0.35" stroke-width="1.4" stroke-dasharray="2 2" stroke-linecap="round" />
              <line id="gizmoPosY" x1="38" y1="38" x2="38" y2="16" stroke="#22c55e" stroke-width="2.4" stroke-linecap="round" />
              <circle id="gizmoDotY" cx="38" cy="16" r="2.8" fill="#22c55e" />
              <text id="gizmoTxtY" x="38" y="10" fill="#22c55e" font-size="10" font-weight="700" text-anchor="middle">Y</text>
            </g>
            <g id="gizmoZ" style="cursor:pointer">
              <line id="gizmoNegZ" x1="38" y1="38" x2="46" y2="29" stroke="#3b82f6" stroke-opacity="0.35" stroke-width="1.4" stroke-dasharray="2 2" stroke-linecap="round" />
              <line id="gizmoPosZ" x1="38" y1="38" x2="24" y2="53" stroke="#3b82f6" stroke-width="2.4" stroke-linecap="round" />
              <circle id="gizmoDotZ" cx="24" cy="53" r="2.8" fill="#3b82f6" />
              <text id="gizmoTxtZ" x="18" y="61" fill="#3b82f6" font-size="10" font-weight="700" text-anchor="middle">Z</text>
            </g>
          </g>
          <circle cx="38" cy="38" r="2.8" fill="#64748b" />
        </svg>
      </div>

      <div id="inspector3dCard" class="hud-card hidden" data-collapsed="false">
        <div class="insp-head">
          <div style="min-width:0;">
            <div id="inspTitle" class="insp-title">\u0110\u1ED1i t\u01B0\u1EE3ng</div>
            <div id="inspSub" class="insp-sub">Chi ti\u1EBFt k\u1EF9 thu\u1EADt</div>
          </div>
          <div class="insp-actions">
            <button type="button" id="inspCollapse" class="hud-icon-btn" title="Thu g\u1ECDn / M\u1EDF r\u1ED9ng chi ti\u1EBFt">\u2212</button>
            <button type="button" id="inspClose" class="insp-close" title="\u0110\xF3ng b\u1EA3ng chi ti\u1EBFt">\xD7</button>
          </div>
        </div>
        <div class="insp-body-wrap">
          <div id="inspBody"></div>
          <button type="button" id="btnFocusObject">H\u01B0\u1EDBng camera v\xE0o \u0111\xE2y</button>
        </div>
      </div>

      <div id="dockBottomLeft" class="hud-card" data-collapsed="false">
        <div class="dock-collapsed-bar">
          <button type="button" id="btnExpandDock" class="active" title="M\u1EDF b\u1EA3ng \u0111i\u1EC1u khi\u1EC3n 3D">\u0110i\u1EC1u khi\u1EC3n 3D \u25B4</button>
        </div>
        <div class="dock-row dock-main-controls">
          ${floorOptionsHtml ? `<label>T\u1EA7ng: <select id="selFloor3d">${floorOptionsHtml}</select></label>` : ""}
          <label title="\u0110i\u1EC1u ch\u1EC9nh kho\u1EA3ng c\xE1ch gi\xE3n t\u1EA7ng / l\u1EDBp 3D">
            <span>Gi\xE3n t\u1EA7ng:</span>
            <input type="range" id="rngExplode3d" min="0" max="2" step="0.1" value="0" />
            <span id="valExplode3d">0.0</span>
          </label>
          <button type="button" id="togRooms3d" class="active">Ph\xF2ng &amp; T\u01B0\u1EDDng</button>
          <button type="button" id="togCables3d" class="active">D\xE2y c\xE1p 3D</button>
          <button type="button" id="togAxes3d" class="active">Tr\u1EE5c XYZ</button>
          <button type="button" id="togLabels3d">Nh\xE3n t\xEAn</button>
          <button type="button" id="btnToggleRender3d" title="T\xF9y ch\u1ECDn hi\u1EC3n th\u1ECB: Khung d\xE2y, Ch\u1EA5t l\u01B0\u1EE3ng, B\xF3ng \u0111\u1ED5, Nhi\u1EC7t 3D">Hi\u1EC3n th\u1ECB \u25BE</button>
          <button type="button" id="btnCollapseDock" class="hud-mini-btn" title="Thu g\u1ECDn thanh \u0111i\u1EC1u khi\u1EC3n 3D">Thu g\u1ECDn \u25BE</button>
        </div>
        <div id="dockRenderSub" class="dock-row dock-sub-row hidden">
          <button type="button" id="togWireframe3d" title="B\u1EADt/t\u1EAFt ch\u1EBF \u0111\u1ED9 khung d\xE2y (Ph\xEDm W)">Khung d\xE2y</button>
          <span style="font-size:10.5px;color:var(--text-muted);font-weight:600;">Ch\u1EA5t l\u01B0\u1EE3ng:</span>
          <button type="button" id="qualLow3d" class="qual-btn" data-qual="low">Th\u1EA5p</button>
          <button type="button" id="qualMed3d" class="qual-btn" data-qual="medium">TB</button>
          <button type="button" id="qualHigh3d" class="qual-btn active" data-qual="high">Cao</button>
          <button type="button" id="togShadows3d" class="active-amber">B\xF3ng \u0111\u1ED5</button>
          <button type="button" id="togThermal3d" class="active-teal">Nhi\u1EC7t 3D</button>
        </div>
      </div>

      <div id="webglFallback" class="hidden" role="alert" aria-live="polite">
        <div class="webgl-diag-card">
          <strong id="webglFallbackTitle">Kh\xF4ng th\u1EC3 kh\u1EDFi t\u1EA1o khung h\xECnh 3D WebGL</strong>
          <div class="webgl-diag-meta">
            <span>B\u01B0\u1EDBc: <code id="webglErrorStep">\u2014</code></span>
            <span>M\xE3: <code id="webglErrorCode">\u2014</code></span>
          </div>
          <p id="webglErrorMsg" class="webgl-diag-msg">Vui l\xF2ng th\u1EED kh\u1EDFi t\u1EA1o l\u1EA1i 3D ho\u1EB7c chuy\u1EC3n sang tab S\u01A1 \u0111\u1ED3 2D \u0111\u1EC3 xem b\u1EA3n v\u1EBD CAD.</p>
          <div class="webgl-diag-actions">
            <button type="button" id="btnRetry3D" class="btn-retry-3d">Th\u1EED l\u1EA1i 3D</button>
            <button type="button" id="btnFallback2D" class="btn-fallback-2d">M\u1EDF S\u01A1 \u0111\u1ED3 2D</button>
          </div>
        </div>
      </div>
    </div>

    <div id="viewDiag" class="viewport-2d${startIn3D ? " hidden" : ""}">
      <div id="stage">${svgMarkup}</div>
    </div>
    ${floor2dTemplatesHtml}

    <div id="viewDevices" class="tables hidden">
      <div class="table-bar">
        <h2 style="margin:0;font-size:16px;">Danh s\xE1ch Thi\u1EBFt b\u1ECB (${assets.length})</h2>
        <input id="filterDevices" class="search-input" type="search" placeholder="T\xECm theo t\xEAn, m\xE3 TS, IP, model..." />
      </div>
      <table>
        <thead><tr><th>M\xE3 TS</th><th>T\xEAn</th><th>Lo\u1EA1i</th><th>Model</th><th>IP</th><th>VLAN</th><th>C\xF4ng su\u1EA5t</th></tr></thead>
        <tbody id="tbodyDevices">${deviceRowsHtml}</tbody>
      </table>
    </div>

    <div id="viewCables" class="tables hidden">
      <div class="table-bar">
        <h2 style="margin:0;font-size:16px;">Danh b\u1EA1 \u0110\u1EA5u n\u1ED1i C\xE1p (${project.cables.length})</h2>
        <input id="filterCables" class="search-input" type="search" placeholder="T\xECm theo m\xE3 c\xE1p, thi\u1EBFt b\u1ECB ngu\u1ED3n/\u0111\xEDch..." />
      </div>
      <table>
        <thead><tr><th>M\xE3 c\xE1p</th><th>Ngu\u1ED3n</th><th>\u0110\xEDch</th><th>Lo\u1EA1i c\xE1p</th><th>B\u0103ng th\xF4ng</th><th>D\xE0i (m)</th></tr></thead>
        <tbody id="tbodyCables">${cableRowsHtml}</tbody>
      </table>
    </div>
  </main>

  <footer id="appFooter">
    <span>${escapeHtml2(APP_PRODUCT_NAME)} \xB7 Phi\xEAn b\u1EA3n ${escapeHtml2(APP_VERSION)} (${escapeHtml2(APP_BUILD_HASH)})</span>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <span>${escapeHtml2(BRAND_INFO.websiteLabel)} \xB7 Hotline: ${escapeHtml2(BRAND_INFO.hotlineDisplay)}</span>
      <button type="button" id="btnToggleFooter" class="hud-mini-btn" title="Thu g\u1ECDn thanh ch\xE2n trang">Thu g\u1ECDn \u25BE</button>
    </div>
  </footer>
  <button type="button" id="footerRestorePill" class="restore-pill footer-restore hidden" title="Hi\u1EC3n th\u1ECB l\u1EA1i thanh ch\xE2n trang">Th\xF4ng tin \u25B4</button>

  <script type="application/json" id="hachihi-project-data">${embeddedProjectJson}</script>
  <script type="application/json" id="hachihi-floor-metadata">${embeddedFloorContextJson}</script>
  <script>${options?.viewer3DRuntimeJs ?? ""}</script>
  <script>
    (function(){
      var dataEl = document.getElementById('hachihi-project-data');
      var floorMetaEl = document.getElementById('hachihi-floor-metadata');
      var baseProject = dataEl ? JSON.parse(dataEl.textContent || '{}') : {};
      var floorContext = floorMetaEl ? JSON.parse(floorMetaEl.textContent || '{}') : {};
      window.HachihiProjectData = Object.assign({}, baseProject, floorContext);
      var startIn3D = ${startIn3D ? "true" : "false"};
      var view3dEl = document.getElementById('view3D');

      var globalState = {
        isDark: Boolean(baseProject.settings && baseProject.settings.isDarkMode)
      };

      var onThemeChanged = null;
      function syncGlobalTheme(){
        document.body.classList.toggle('theme-dark', globalState.isDark);
        if(view3dEl) view3dEl.classList.toggle('theme-dark', globalState.isDark);
        var lbl = document.getElementById('lblThemeToggle');
        var sun = document.getElementById('iconThemeSun');
        var moon = document.getElementById('iconThemeMoon');
        if(lbl) lbl.textContent = globalState.isDark ? 'Ch\u1EBF \u0111\u1ED9 s\xE1ng' : 'Ch\u1EBF \u0111\u1ED9 t\u1ED1i';
        if(sun) sun.classList.toggle('hidden', !globalState.isDark);
        if(moon) moon.classList.toggle('hidden', globalState.isDark);
        if(onThemeChanged) onThemeChanged(globalState.isDark);
      }
      syncGlobalTheme();

      var btnTheme = document.getElementById('btn3dTheme');
      if(btnTheme){
        btnTheme.onclick = function(){
          globalState.isDark = !globalState.isDark;
          syncGlobalTheme();
        };
      }

      // --- Collapsible Global Bars (Header, Toolbar, Footer, HUDs) ---
      var viewer3d = null;
      function triggerResize(){
        if(viewer3d) viewer3d.resize();
      }
      var appHeader = document.getElementById('appHeader');
      var headerCollapsedBar = document.getElementById('headerCollapsedBar');
      var btnToggleHeader = document.getElementById('btnToggleHeader');
      var btnExpandHeader = document.getElementById('btnExpandHeader');
      if(btnToggleHeader){
        btnToggleHeader.onclick = function(){
          appHeader.classList.add('hidden');
          headerCollapsedBar.classList.remove('hidden');
          triggerResize();
        };
      }
      if(btnExpandHeader){
        btnExpandHeader.onclick = function(){
          headerCollapsedBar.classList.add('hidden');
          appHeader.classList.remove('hidden');
          triggerResize();
        };
      }

      var mainToolbar = document.getElementById('mainToolbar');
      var toolbarRestorePill = document.getElementById('toolbarRestorePill');
      var btnToggleToolbar = document.getElementById('btnToggleToolbar');
      if(btnToggleToolbar){
        btnToggleToolbar.onclick = function(){
          mainToolbar.classList.add('hidden');
          toolbarRestorePill.classList.remove('hidden');
          triggerResize();
        };
      }
      if(toolbarRestorePill){
        toolbarRestorePill.onclick = function(){
          toolbarRestorePill.classList.add('hidden');
          mainToolbar.classList.remove('hidden');
          triggerResize();
        };
      }

      var appFooter = document.getElementById('appFooter');
      var footerRestorePill = document.getElementById('footerRestorePill');
      var btnToggleFooter = document.getElementById('btnToggleFooter');
      if(btnToggleFooter){
        btnToggleFooter.onclick = function(){
          appFooter.classList.add('hidden');
          footerRestorePill.classList.remove('hidden');
          triggerResize();
        };
      }
      if(footerRestorePill){
        footerRestorePill.onclick = function(){
          footerRestorePill.classList.add('hidden');
          appFooter.classList.remove('hidden');
          triggerResize();
        };
      }

      var xyzGizmoPanel = document.getElementById('xyzGizmoPanel');
      var btnToggleGizmo = document.getElementById('btnToggleGizmo');
      if(xyzGizmoPanel && btnToggleGizmo){
        btnToggleGizmo.onclick = function(){
          var nextCol = xyzGizmoPanel.getAttribute('data-collapsed') !== 'true';
          xyzGizmoPanel.setAttribute('data-collapsed', nextCol ? 'true' : 'false');
          btnToggleGizmo.textContent = nextCol ? '+' : '\u2212';
        };
      }

      var dockBottomLeft = document.getElementById('dockBottomLeft');
      var btnCollapseDock = document.getElementById('btnCollapseDock');
      var btnExpandDock = document.getElementById('btnExpandDock');
      if(dockBottomLeft && btnCollapseDock && btnExpandDock){
        btnCollapseDock.onclick = function(){ dockBottomLeft.setAttribute('data-collapsed', 'true'); };
        btnExpandDock.onclick = function(){ dockBottomLeft.setAttribute('data-collapsed', 'false'); };
      }

      var btnToggleRender3d = document.getElementById('btnToggleRender3d');
      var dockRenderSub = document.getElementById('dockRenderSub');
      if(btnToggleRender3d && dockRenderSub){
        btnToggleRender3d.onclick = function(){
          var hiddenNow = dockRenderSub.classList.toggle('hidden');
          btnToggleRender3d.textContent = hiddenNow ? 'Hi\u1EC3n th\u1ECB \u25BE' : 'Hi\u1EC3n th\u1ECB \u25B4';
          btnToggleRender3d.classList.toggle('active', !hiddenNow);
        };
      }

      var inspCardEl = document.getElementById('inspector3dCard');
      var inspCollapseBtn = document.getElementById('inspCollapse');
      if(inspCardEl && inspCollapseBtn){
        inspCollapseBtn.onclick = function(){
          var nextCol = inspCardEl.getAttribute('data-collapsed') !== 'true';
          inspCardEl.setAttribute('data-collapsed', nextCol ? 'true' : 'false');
          inspCollapseBtn.textContent = nextCol ? '+' : '\u2212';
        };
      }

      // --- 2D Pan, Zoom (Pointer-Anchored) & Multi-Floor Switch ---
      var stage = document.getElementById('stage');
      var vp2d = document.getElementById('viewDiag');
      var scale = 1, tx = 0, ty = 0, dragging2d = false, sx = 0, sy = 0;
      function apply2d(){ stage.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')'; }
      function zoom2dAt(factor, clientX, clientY){
        var rect = vp2d.getBoundingClientRect();
        var px = (typeof clientX === 'number' ? clientX : rect.left + rect.width / 2) - rect.left;
        var py = (typeof clientY === 'number' ? clientY : rect.top + rect.height / 2) - rect.top;
        var nextScale = Math.min(8, Math.max(0.25, scale * factor));
        var ratio = nextScale / scale;
        tx = px - (px - tx) * ratio;
        ty = py - (py - ty) * ratio;
        scale = nextScale;
        apply2d();
      }
      vp2d.addEventListener('pointerdown', function(e){
        if(e.button !== 0 && e.pointerType === 'mouse') return;
        dragging2d = true;
        sx = e.clientX - tx;
        sy = e.clientY - ty;
      });
      window.addEventListener('pointermove', function(e){
        if(!dragging2d) return;
        tx = e.clientX - sx;
        ty = e.clientY - sy;
        apply2d();
      });
      window.addEventListener('pointerup', function(){ dragging2d = false; });
      window.addEventListener('pointercancel', function(){ dragging2d = false; });
      vp2d.addEventListener('wheel', function(e){
        e.preventDefault();
        zoom2dAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY);
      }, { passive: false });
      document.getElementById('btnZoomIn').onclick = function(){ zoom2dAt(1.2); };
      document.getElementById('btnZoomOut').onclick = function(){ zoom2dAt(0.82); };
      document.getElementById('btnReset').onclick = function(){ scale = 1; tx = 0; ty = 0; apply2d(); };

      var selFloor2d = document.getElementById('selFloor2d');
      var selMode2d = document.getElementById('selMode2d');
      var selFloor3dEl = document.getElementById('selFloor3d');
      var defaultMode2d = ${safeEmbedJson(project.activeMode)};
      var defaultFloor2d = ${safeEmbedJson(defaultFloor2d)};
      var defaultFloor3d = ${safeEmbedJson(defaultFloor3d)};
      var activeViewerFloorScope = startIn3D ? defaultFloor3d : defaultFloor2d;
      var onViewer3dFloorChange = null;

      function applyFloorLayerVisibility(fid){
        var layerEls = stage ? stage.querySelectorAll('[data-floor-layer]') : [];
        for(var i = 0; i < layerEls.length; i++){
          var layerFid = layerEls[i].getAttribute('data-floor-layer');
          layerEls[i].style.display = (!fid || fid === '__ALL__' || fid === '__SINGLE__' || layerFid === fid) ? '' : 'none';
        }
        var cards = stage ? stage.querySelectorAll('[data-layer="floor-card"][data-floor-id]') : [];
        for(var j = 0; j < cards.length; j++){
          cards[j].style.cursor = 'pointer';
          cards[j].onclick = (function(targetFloorId){
            return function(){ setActiveViewerFloor(targetFloorId); };
          })(cards[j].getAttribute('data-floor-id'));
        }
      }

      function sync2dStageView(){
        var mid = selMode2d ? selMode2d.value : defaultMode2d;
        var fid = selFloor2d ? selFloor2d.value : activeViewerFloorScope;
        var tpls = document.querySelectorAll('template[data-floor2d-id]');
        var matched = null;
        for(var i = 0; i < tpls.length; i++){
          var tMode = tpls[i].getAttribute('data-view2d-mode') || defaultMode2d;
          var tFloor = tpls[i].getAttribute('data-floor2d-id');
          if(tMode === mid && tFloor === fid){
            matched = tpls[i];
            break;
          }
          if(!matched && tFloor === fid){
            matched = tpls[i];
          }
        }
        if(matched){
          stage.innerHTML = matched.innerHTML;
          scale = 1; tx = 0; ty = 0; apply2d();
        }
        applyFloorLayerVisibility(fid);
      }

      function setActiveViewerFloor(fid){
        if(!fid) return;
        activeViewerFloorScope = fid;
        if(window.HachihiProjectData){
          window.HachihiProjectData.activeFloorScope = fid;
        }
        if(selFloor2d && selFloor2d.value !== fid){
          selFloor2d.value = fid;
        }
        sync2dStageView();
        if(selFloor3dEl && selFloor3dEl.value !== fid){
          selFloor3dEl.value = fid;
        }
        if(onViewer3dFloorChange){
          onViewer3dFloorChange(fid);
        }
      }

      if(selFloor2d){
        selFloor2d.addEventListener('change', function(){
          setActiveViewerFloor(selFloor2d.value);
        });
      }
      if(selMode2d){
        selMode2d.addEventListener('change', sync2dStageView);
      }
      applyFloorLayerVisibility(defaultFloor2d);

      window.HachihiFloorNav = {
        getFloors: function(){
          return (window.HachihiProjectData && window.HachihiProjectData.floors) ? window.HachihiProjectData.floors : (baseProject.floors || []);
        },
        getActiveFloor: function(){
          return activeViewerFloorScope;
        },
        setFloor: function(fid){
          setActiveViewerFloor(fid);
        }
      };

      // --- Searchable BOM Tables ---
      function wireTableFilter(inputId, tbodyId){
        var inp = document.getElementById(inputId);
        var tb = document.getElementById(tbodyId);
        if(!inp || !tb) return;
        inp.addEventListener('input', function(){
          var q = (inp.value || '').toLowerCase().trim();
          var rows = tb.querySelectorAll('tr');
          for(var i = 0; i < rows.length; i++){
            var txt = (rows[i].textContent || '').toLowerCase();
            rows[i].style.display = !q || txt.indexOf(q) !== -1 ? '' : 'none';
          }
        });
      }
      wireTableFilter('filterDevices', 'tbodyDevices');
      wireTableFilter('filterCables', 'tbodyCables');

      // --- 3D Interactive Scene Engine ---
      function escText(v){
        return String(v == null ? '' : v)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }

      function disposeViewer3d(){
        if(viewer3d && typeof viewer3d.dispose === 'function'){
          viewer3d.dispose();
        }
        viewer3d = null;
      }

      function showWebglDiagnostic(step, code, err){
        var fallbackEl = document.getElementById('webglFallback');
        var stepEl = document.getElementById('webglErrorStep');
        var codeEl = document.getElementById('webglErrorCode');
        var msgEl = document.getElementById('webglErrorMsg');
        if(stepEl) stepEl.textContent = String(step || 'unknown');
        if(codeEl) codeEl.textContent = String(code || 'WEBGL_INIT_ERROR');
        var detail = err && err.message ? String(err.message) : '';
        var baseMsg =
          code === 'WEBGL_CONTEXT_LOST'
            ? 'Ng\u1EEF c\u1EA3nh \u0111\u1ED3 h\u1ECDa WebGL 3D \u0111\xE3 b\u1ECB ng\u1EAFt k\u1EBFt n\u1ED1i. Nh\u1EA5n "Th\u1EED l\u1EA1i 3D" \u0111\u1EC3 kh\xF4i ph\u1EE5c ho\u1EB7c chuy\u1EC3n sang S\u01A1 \u0111\u1ED3 2D.'
            : 'Kh\xF4ng th\u1EC3 kh\u1EDFi t\u1EA1o b\u1ED9 k\u1EBFt xu\u1EA5t 3D WebGL tr\xEAn tr\xECnh duy\u1EC7t n\xE0y. Vui l\xF2ng th\u1EED l\u1EA1i ho\u1EB7c xem b\u1EA3n v\u1EBD \u1EDF S\u01A1 \u0111\u1ED3 2D.';
        if(msgEl){
          msgEl.textContent = detail ? baseMsg + ' (' + detail + ')' : baseMsg;
        }
        disposeViewer3d();
        if(fallbackEl) fallbackEl.classList.remove('hidden');
      }

      function hideWebglDiagnostic(){
        var fallbackEl = document.getElementById('webglFallback');
        if(fallbackEl) fallbackEl.classList.add('hidden');
      }

      function probeWebglSupport(){
        try {
          var probeCanvas = document.createElement('canvas');
          var gl =
            probeCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
            probeCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
            probeCanvas.getContext('experimental-webgl');
          return Boolean(gl);
        } catch (_e) {
          return false;
        }
      }

      function init3DViewer(){
        if(viewer3d) return;
        hideWebglDiagnostic();
        var Runtime = window.HachihiViewer3D;
        var host = document.getElementById('canvas3dHost');
        if(!Runtime || !host){
          showWebglDiagnostic('runtime-check', 'RUNTIME_MISSING', new Error('Thi\u1EBFu Runtime 3D ho\u1EB7c khung ch\u1EE9a #canvas3dHost'));
          return;
        }
        if(!probeWebglSupport()){
          showWebglDiagnostic('webgl-capability', 'WEBGL_UNSUPPORTED', new Error('Tr\xECnh duy\u1EC7t ch\u01B0a b\u1EADt WebGL ho\u1EB7c GPU kh\xF4ng kh\u1EA3 d\u1EE5ng'));
          return;
        }

        var initStep = 'renderer-create';
        var renderer = null;
        var controls = null;
        var ro = null;
        var worldRoot = null;
        var shadowTex = null;
        var lockBadgeTex = null;
        var rafId = 0;
        var isDisposed = false;
        var onKeyDownHandler = null;
        var onPointerDownHandler = null;
        var onPointerUpHandler = null;
        var onDblClickHandler = null;
        var onContextLostHandler = null;

        function cleanupLocalResources(){
          if(isDisposed) return;
          isDisposed = true;
          if(rafId !== 0){
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          if(ro){
            try { ro.disconnect(); } catch (_e) {}
            ro = null;
          }
          if(onKeyDownHandler){
            window.removeEventListener('keydown', onKeyDownHandler);
            onKeyDownHandler = null;
          }
          if(renderer && renderer.domElement){
            if(onPointerDownHandler) renderer.domElement.removeEventListener('pointerdown', onPointerDownHandler);
            if(onPointerUpHandler) renderer.domElement.removeEventListener('pointerup', onPointerUpHandler);
            if(onDblClickHandler) renderer.domElement.removeEventListener('dblclick', onDblClickHandler);
            if(onContextLostHandler) renderer.domElement.removeEventListener('webglcontextlost', onContextLostHandler);
          }
          if(controls){
            try { controls.dispose(); } catch (_e) {}
            controls = null;
          }
          if(worldRoot && Runtime.disposeObjectTree){
            try { Runtime.disposeObjectTree(worldRoot); worldRoot.clear(); } catch (_e) {}
          }
          if(shadowTex && shadowTex.dispose){ try { shadowTex.dispose(); } catch (_e) {} }
          if(lockBadgeTex && lockBadgeTex.dispose){ try { lockBadgeTex.dispose(); } catch (_e) {} }
          if(renderer){
            try { renderer.dispose(); } catch (_e) {}
            renderer = null;
          }
          if(host){
            host.innerHTML = '';
          }
          onThemeChanged = null;
          onViewer3dFloorChange = null;
        }

        try {
          var THREE = Runtime.THREE;
          var OrbitControls = Runtime.OrbitControls;
          var isSoftwareGl = Runtime.detectSoftwareGl();
          renderer = new THREE.WebGLRenderer({
            antialias: !isSoftwareGl,
            powerPreference: isSoftwareGl ? 'low-power' : 'high-performance'
          });

          var hasManyFloors = Array.isArray(baseProject.floors) && baseProject.floors.length > 1;
          var initViewAllFloors = hasManyFloors && (activeViewerFloorScope === '__ALL__' || activeViewerFloorScope === '__SINGLE__' || !activeViewerFloorScope);
          var initActiveFloorId = (!initViewAllFloors && activeViewerFloorScope && activeViewerFloorScope !== '__ALL__' && activeViewerFloorScope !== '__SINGLE__')
            ? activeViewerFloorScope
            : (baseProject.activeFloorId || '');

          var state = {
            viewAllFloors: initViewAllFloors,
            activeFloorId: initActiveFloorId,
            explodeSpread: 0,
            showRooms: true,
            showCables: true,
            showAxes: true,
            showLabels: false,
            autoRotate: false,
            wireframeMode: false,
            renderQuality: isSoftwareGl ? 'medium' : 'high',
            shadowsEnabled: !isSoftwareGl,
            showThermalHeatmap: true,
            activePreset: 'iso',
            selectedId: undefined,
            selectedType: undefined
          };

          function computeDpr(){
            if(Runtime.getPixelRatioForQuality){
              return Runtime.getPixelRatioForQuality(state.renderQuality, window.devicePixelRatio || 1, isSoftwareGl);
            }
            return Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2);
          }

          initStep = 'renderer-mount';
          var w = host.clientWidth || window.innerWidth || 1000;
          var h = host.clientHeight || 600;
          renderer.setPixelRatio(computeDpr());
          renderer.setSize(w, h);
          if(THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
          renderer.domElement.style.display = 'block';
          renderer.domElement.style.width = '100%';
          renderer.domElement.style.height = '100%';
          renderer.domElement.style.touchAction = 'none';
          host.innerHTML = '';
          host.appendChild(renderer.domElement);

          onContextLostHandler = function(e){
            if(e && e.preventDefault) e.preventDefault();
            showWebglDiagnostic('context-lost', 'WEBGL_CONTEXT_LOST', new Error('WebGL rendering context lost'));
          };
          renderer.domElement.addEventListener('webglcontextlost', onContextLostHandler, false);

          initStep = 'scene-setup';
          var scene = new THREE.Scene();
          var camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 220);
          camera.position.set(13, 11.5, 13.5);

          controls = new OrbitControls(camera, renderer.domElement);
          controls.enableDamping = !isSoftwareGl;
          controls.dampingFactor = 0.08;
          controls.maxPolarAngle = Math.PI / 2 - 0.03;
          controls.minPolarAngle = 0.04;
          controls.minDistance = 2.5;
          controls.maxDistance = 60;
          controls.autoRotateSpeed = 1.6;
          controls.target.set(0, 0.4, 0);
          controls.update();

          var studioRig = Runtime.setupStudioEnvironment(scene, renderer, globalState.isDark, isSoftwareGl);
          if(studioRig.setShadowsEnabled){
            studioRig.setShadowsEnabled(state.shadowsEnabled && !isSoftwareGl);
          }
          if(studioRig.setRenderQuality){
            studioRig.setRenderQuality(state.renderQuality, isSoftwareGl, state.shadowsEnabled && !isSoftwareGl);
          }

          shadowTex = Runtime.createContactShadowTexture();
          lockBadgeTex = Runtime.createLockBadgeTexture();
          worldRoot = new THREE.Group();
          worldRoot.name = 'infrastructure_world_root';
          scene.add(worldRoot);

        var axesGroup = Runtime.createWorldAxesHelper(2.6);
        axesGroup.visible = state.showAxes;
        scene.add(axesGroup);

        var worldBounds = { minX: -8, maxX: 8, minY: 0, maxY: 3, minZ: -6, maxZ: 6, centerX: 0, centerY: 0.4, centerZ: 0, size: 16 };
        var nodeGroups = new Map();
        var transitioning = false;
        var targetCamPos = new THREE.Vector3();
        var targetCtrlTarget = new THREE.Vector3();
        var rotMatrix = new THREE.Matrix4();
        var labelEls = [];
        var labelsLayer = document.getElementById('labels3dLayer');
        var labelProjVec = new THREE.Vector3();

        function syncLabelsOverlay(){
          if(!labelsLayer) return;
          if(!state.showLabels){
            labelsLayer.classList.add('hidden');
            return;
          }
          labelsLayer.classList.remove('hidden');
          var width = host.clientWidth || 1;
          var height = host.clientHeight || 1;
          var idx = 0;
          nodeGroups.forEach(function(entry){
            var pos = entry.group.position;
            var yOff = entry.node.type === 'rack' ? 2.45 : 0.95;
            labelProjVec.set(pos.x, pos.y + yOff, pos.z).project(camera);
            if(labelProjVec.z > 1 || labelProjVec.z < -1) return;
            var sxPx = (labelProjVec.x * 0.5 + 0.5) * width;
            var syPx = (-labelProjVec.y * 0.5 + 0.5) * height;
            if(sxPx < -40 || sxPx > width + 40 || syPx < -20 || syPx > height + 40) return;

            var el = labelEls[idx];
            if(!el){
              el = document.createElement('div');
              el.className = 'label-3d-tag';
              labelsLayer.appendChild(el);
              labelEls.push(el);
            }
            el.style.display = 'block';
            el.style.left = sxPx.toFixed(1) + 'px';
            el.style.top = syPx.toFixed(1) + 'px';
            el.textContent = entry.node.label || entry.node.id;
            idx++;
          });
          for(var j = idx; j < labelEls.length; j++){
            labelEls[j].style.display = 'none';
          }
        }

        function updateCornerGizmo(){
          Runtime.extractCameraRotationMatrix(camera, rotMatrix);
          var projected = Runtime.projectCornerAxesFromCameraMatrix(rotMatrix, 38, 22, 9);
          var layer = document.getElementById('gizmoLayer');
          for(var i = 0; i < projected.length; i++){
            var item = projected[i];
            var grp = document.getElementById('gizmo' + item.axis);
            var posL = document.getElementById('gizmoPos' + item.axis);
            var negL = document.getElementById('gizmoNeg' + item.axis);
            var dot = document.getElementById('gizmoDot' + item.axis);
            var txt = document.getElementById('gizmoTxt' + item.axis);
            if(!grp || !posL || !negL || !dot || !txt) continue;
            posL.setAttribute('x2', item.px.toFixed(1));
            posL.setAttribute('y2', item.py.toFixed(1));
            negL.setAttribute('x2', item.nx.toFixed(1));
            negL.setAttribute('y2', item.ny.toFixed(1));
            dot.setAttribute('cx', item.px.toFixed(1));
            dot.setAttribute('cy', item.py.toFixed(1));
            txt.setAttribute('x', item.tx.toFixed(1));
            txt.setAttribute('y', (item.ty + 3.2).toFixed(1));
            grp.setAttribute('opacity', item.opacity.toFixed(2));
            if(layer) layer.appendChild(grp);
          }
        }

        var needsRender = true;
        var lastTime = performance.now();

        function scheduleFrame(){
          if(isDisposed || rafId !== 0) return;
          rafId = requestAnimationFrame(tick);
        }
        function requestRender(){
          if(isDisposed) return;
          needsRender = true;
          scheduleFrame();
        }

        function tick(now){
          rafId = 0;
          if(isDisposed || !renderer || !controls) return;
          var dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;
          var stillAnimating = false;

          if(transitioning){
            var alpha = isSoftwareGl ? 1 : 1 - Math.exp(-9 * dt);
            camera.position.lerp(targetCamPos, alpha);
            controls.target.lerp(targetCtrlTarget, alpha);
            if(camera.position.distanceTo(targetCamPos) < 0.04 && controls.target.distanceTo(targetCtrlTarget) < 0.04){
              camera.position.copy(targetCamPos);
              controls.target.copy(targetCtrlTarget);
              transitioning = false;
            } else {
              stillAnimating = true;
            }
          }

          var dampingChanged = controls.update();
          if(needsRender || dampingChanged || stillAnimating || state.autoRotate){
            needsRender = false;
            renderer.render(scene, camera);
            updateCornerGizmo();
            syncLabelsOverlay();
          }

          if(stillAnimating || state.autoRotate || (controls.enableDamping && dampingChanged)){
            scheduleFrame();
          }
        }

        function computePose(preset){
          var cx = worldBounds.centerX, cy = worldBounds.centerY, cz = worldBounds.centerZ;
          var span = Math.max(12, worldBounds.size);
          var pos = new THREE.Vector3();
          var tgt = new THREE.Vector3(cx, cy, cz);
          if(preset === 'top'){
            pos.set(cx + 0.01, cy + span * 1.12, cz + 0.01);
          } else if(preset === 'front'){
            pos.set(cx, cy + span * 0.14, cz + span * 0.94);
          } else if(preset === 'back'){
            pos.set(cx, cy + span * 0.14, cz - span * 0.94);
          } else if(preset === 'left'){
            pos.set(cx - span * 0.94, cy + span * 0.14, cz + 0.01);
          } else if(preset === 'right'){
            pos.set(cx + span * 0.94, cy + span * 0.14, cz + 0.01);
          } else if(preset === 'backIso'){
            pos.set(cx - span * 0.72, cy + span * 0.56, cz - span * 0.76);
          } else {
            pos.set(cx + span * 0.72, cy + span * 0.56, cz + span * 0.76);
          }
          return { pos: pos, tgt: tgt };
        }

        function applyPreset(preset, immediate){
          state.activePreset = preset;
          var btns = document.querySelectorAll('.preset-btn');
          for(var i = 0; i < btns.length; i++){
            btns[i].classList.toggle('active', btns[i].getAttribute('data-preset') === preset);
          }
          var pose = computePose(preset);
          targetCamPos.copy(pose.pos);
          targetCtrlTarget.copy(pose.tgt);
          if(immediate){
            camera.position.copy(targetCamPos);
            controls.target.copy(targetCtrlTarget);
            controls.update();
            transitioning = false;
          } else {
            transitioning = true;
          }
          requestRender();
        }

        function rebuildWorld(reframe){
          var keepSet = new Set([shadowTex, lockBadgeTex]);
          Runtime.disposeObjectTree(worldRoot, keepSet);
          worldRoot.clear();

          var projForBuild = Object.assign({}, baseProject, {
            activeFloorId: state.activeFloorId || baseProject.activeFloorId,
            settings: Object.assign({}, baseProject.settings || {}, { isDarkMode: globalState.isDark })
          });

          var effShadow = state.shadowsEnabled && !isSoftwareGl;
          var populated = Runtime.populateInfrastructure3DWorld(
            worldRoot,
            projForBuild,
            state.selectedId,
            {
              showRooms: state.showRooms,
              showCables: state.showCables,
              explodeSpread: state.explodeSpread,
              castShadow: effShadow,
              shadowTex: shadowTex,
              lockBadgeTex: lockBadgeTex,
              viewAllFloors: state.viewAllFloors,
              renderQuality: state.renderQuality,
              wireframe: state.wireframeMode,
              showThermalHeatmap: state.showThermalHeatmap
            }
          );

          if(Runtime.applyGlobalShadowMapping){
            Runtime.applyGlobalShadowMapping(renderer, scene, effShadow);
          }
          if(Runtime.applySceneWireframeMode && state.wireframeMode){
            Runtime.applySceneWireframeMode(worldRoot, true);
          }
          if(!isSoftwareGl && renderer.compile){
            renderer.compile(scene, camera);
          }

          worldBounds = populated.bounds;
          nodeGroups = populated.nodeGroups;
          controls.maxDistance = Math.max(48, worldBounds.size * 2.8);
          camera.far = Math.max(180, worldBounds.size * 6);
          camera.updateProjectionMatrix();

          if(reframe){
            applyPreset(state.activePreset, true);
          } else {
            requestRender();
          }
        }

        initStep = 'world-build';
        rebuildWorld(true);

        initStep = 'initial-render';
        needsRender = false;
        renderer.render(scene, camera);
        updateCornerGizmo();
        syncLabelsOverlay();

        onThemeChanged = function(isDark){
          if(isDisposed) return;
          studioRig.updateTheme(isDark);
          rebuildWorld(false);
        };

        controls.addEventListener('change', requestRender);
        controls.addEventListener('start', function(){ transitioning = false; });

        ro = new ResizeObserver(function(){
          if(isDisposed || view3dEl.classList.contains('hidden')) return;
          var nw = host.clientWidth || 800;
          var nh = host.clientHeight || 500;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
          requestRender();
        });
        ro.observe(host);

        // --- Raycaster Click-to-Inspect ---
        var raycaster = new THREE.Raycaster();
        var pointerNdc = new THREE.Vector2();
        var downClient = null;
        var inspTitle = document.getElementById('inspTitle');
        var inspSub = document.getElementById('inspSub');
        var inspBody = document.getElementById('inspBody');
        var focusedWorldPoint = null;

        function findRackBySelect(selectId, node){
          var racks = baseProject.racks || [];
          for(var i = 0; i < racks.length; i++){
            var r = racks[i];
            if(r.id === selectId || (node && node.customData && r.id === node.customData.rackId) || (node && r.name === node.label)){
              return r;
            }
          }
          return null;
        }

        function showInspectorForHit(picked){
          if(!picked){
            state.selectedId = undefined;
            state.selectedType = undefined;
            focusedWorldPoint = null;
            inspCardEl.classList.add('hidden');
            rebuildWorld(false);
            return;
          }
          state.selectedId = picked.selectId;
          state.selectedType = picked.selectType;
          focusedWorldPoint = picked.point.clone();

          if(picked.selectType === 'edge'){
            var cable = (baseProject.cables || []).find(function(c){ return c.id === picked.selectId; });
            if(!cable) return;
            var srcNode = (baseProject.nodes || []).find(function(n){ return n.id === cable.sourceNodeId; });
            var tgtNode = (baseProject.nodes || []).find(function(n){ return n.id === cable.targetNodeId; });
            inspTitle.textContent = cable.cableCode || 'Tuy\u1EBFn c\xE1p';
            inspSub.textContent = (srcNode ? srcNode.label : 'Ngu\u1ED3n') + ' \u2192 ' + (tgtNode ? tgtNode.label : '\u0110\xEDch');
            inspBody.innerHTML =
              '<div class="insp-grid">' +
              '<span class="k">Lo\u1EA1i c\xE1p</span><span class="v">' + escText(cable.cableType || '\u2014') + '</span>' +
              '<span class="k">B\u0103ng th\xF4ng</span><span class="v">' + escText(cable.bandwidth || '\u2014') + '</span>' +
              '<span class="k">Chi\u1EC1u d\xE0i</span><span class="v">' + escText((cable.lengthMeters || 0) + ' m') + '</span>' +
              '<span class="k">Ki\u1EC3u \u0111i d\xE2y</span><span class="v">' + escText(cable.routingType || 'orthogonal') + '</span>' +
              '</div>';
            inspCardEl.classList.remove('hidden');
            rebuildWorld(false);
            return;
          }

          var entry = nodeGroups.get(picked.nodeId);
          var node = entry ? entry.node : (baseProject.nodes || []).find(function(n){ return n.id === picked.nodeId; });
          if(!node) return;
          if(entry){
            focusedWorldPoint.copy(entry.group.position);
            focusedWorldPoint.y += node.type === 'rack' ? 1.1 : 0.45;
          }
          var asset = node.assetId && baseProject.assets ? baseProject.assets[node.assetId] : null;
          var floorObj = (baseProject.floors || []).find(function(f){ return f.id === node.floorId; });

          if(picked.selectType === 'rack'){
            var rack = findRackBySelect(picked.selectId, node);
            var rackAssets = Object.values(baseProject.assets || {}).filter(function(a){ return rack && a.rackId === rack.id; });
            rackAssets.sort(function(a, b){ return (b.uPosition || 0) - (a.uPosition || 0); });
            var usedU = rackAssets.reduce(function(sum, a){ return sum + (a.uHeight || 1); }, 0);
            var totalW = rackAssets.reduce(function(sum, a){ return sum + (a.powerWatts || 0); }, 0);
            inspTitle.textContent = (rack && rack.name) || node.label || 'T\u1EE7 Rack';
            inspSub.textContent = 'T\u1EE7 Rack \xB7 ' + usedU + '/' + ((rack && rack.totalUnits) || (rack && rack.totalU) || 42) + 'U \xB7 ' + totalW + 'W';
            var html = '<div class="insp-grid">' +
              (floorObj ? '<span class="k">T\u1EA7ng</span><span class="v">' + escText(floorObj.name) + '</span>' : '') +
              '<span class="k">Thi\u1EBFt b\u1ECB trong t\u1EE7</span><span class="v">' + rackAssets.length + '</span>' +
              '<span class="k">T\u1ED5ng c\xF4ng su\u1EA5t</span><span class="v">' + totalW + ' W</span>' +
              '</div>';
            if(rackAssets.length > 0){
              html += '<div class="insp-u-list">' + rackAssets.map(function(a){
                return '<div class="insp-u-item"><span><strong>U' + (a.uPosition || '?') + '</strong> \xB7 ' + escText(a.name) + '</span><span>' + escText(a.ipAddress || a.model || a.category || '') + '</span></div>';
              }).join('') + '</div>';
            }
            inspBody.innerHTML = html;
          } else {
            inspTitle.textContent = (asset && asset.name) || node.label || 'Thi\u1EBFt b\u1ECB';
            inspSub.textContent = asset ? ((asset.vendor || '') + ' ' + (asset.model || '')).trim() || asset.category : node.type;
            inspBody.innerHTML =
              '<div class="insp-grid">' +
              (asset && asset.assetTag ? '<span class="k">M\xE3 TS</span><span class="v">' + escText(asset.assetTag) + '</span>' : '') +
              (floorObj ? '<span class="k">T\u1EA7ng</span><span class="v">' + escText(floorObj.name) + '</span>' : '') +
              (asset && asset.ipAddress ? '<span class="k">IP</span><span class="v">' + escText(asset.ipAddress) + '</span>' : '') +
              (asset && asset.vlan ? '<span class="k">VLAN</span><span class="v">' + escText(asset.vlan) + '</span>' : '') +
              (asset && asset.powerWatts ? '<span class="k">C\xF4ng su\u1EA5t</span><span class="v">' + escText(asset.powerWatts + ' W') + '</span>' : '') +
              '<span class="k">T\u1ECDa \u0111\u1ED9 CAD</span><span class="v">X:' + Math.round(node.x) + ' \xB7 Y:' + Math.round(node.y) + '</span>' +
              '</div>';
          }
          inspCardEl.classList.remove('hidden');
          rebuildWorld(false);
        }

        function pickAt(clientX, clientY){
          var rect = renderer.domElement.getBoundingClientRect();
          pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          var hits = raycaster.intersectObjects(worldRoot.children, true);
          for(var i = 0; i < hits.length; i++){
            var ud = hits[i].object.userData || {};
            if(ud.selectType === 'edge' && (ud.selectId || ud.cableId)){
              return { selectType: 'edge', selectId: String(ud.selectId || ud.cableId), nodeId: '', point: hits[i].point };
            }
            if(ud.selectType && ud.selectId && ud.nodeId){
              return { selectType: ud.selectType, selectId: String(ud.selectId), nodeId: String(ud.nodeId), point: hits[i].point };
            }
          }
          return null;
        }

        onPointerDownHandler = function(e){
          if(e.button === 0) downClient = { x: e.clientX, y: e.clientY };
          else downClient = null;
        };
        onPointerUpHandler = function(e){
          if(!downClient || e.button !== 0) return;
          var dist = Math.hypot(e.clientX - downClient.x, e.clientY - downClient.y);
          downClient = null;
          if(dist <= 5){
            showInspectorForHit(pickAt(e.clientX, e.clientY));
          }
        };
        onDblClickHandler = function(e){
          var picked = pickAt(e.clientX, e.clientY);
          if(picked){
            showInspectorForHit(picked);
            if(focusedWorldPoint){
              var dir = camera.position.clone().sub(controls.target).normalize();
              targetCtrlTarget.copy(focusedWorldPoint);
              targetCamPos.copy(focusedWorldPoint).add(dir.multiplyScalar(5.5));
              targetCamPos.y = Math.max(focusedWorldPoint.y + 1.8, targetCamPos.y);
              transitioning = true;
              requestRender();
            }
          }
        };
        renderer.domElement.addEventListener('pointerdown', onPointerDownHandler);
        renderer.domElement.addEventListener('pointerup', onPointerUpHandler);
        renderer.domElement.addEventListener('dblclick', onDblClickHandler);

        document.getElementById('inspClose').onclick = function(){ showInspectorForHit(null); };
        document.getElementById('btnFocusObject').onclick = function(){
          if(!focusedWorldPoint) return;
          var dir = camera.position.clone().sub(controls.target).normalize();
          targetCtrlTarget.copy(focusedWorldPoint);
          targetCamPos.copy(focusedWorldPoint).add(dir.multiplyScalar(5.2));
          targetCamPos.y = Math.max(focusedWorldPoint.y + 1.6, targetCamPos.y);
          transitioning = true;
          requestRender();
        };

        // --- Camera Toolbar & Keyboard Shortcuts ---
        var presetButtons = document.querySelectorAll('.preset-btn');
        for(var p = 0; p < presetButtons.length; p++){
          presetButtons[p].onclick = function(){
            applyPreset(this.getAttribute('data-preset'), false);
          };
        }
        document.getElementById('gizmoX').onclick = function(){ applyPreset('right', false); };
        document.getElementById('gizmoY').onclick = function(){ applyPreset('top', false); };
        document.getElementById('gizmoZ').onclick = function(){ applyPreset('front', false); };

        var btnAutoRotate = document.getElementById('btnAutoRotate');
        btnAutoRotate.onclick = function(){
          state.autoRotate = !state.autoRotate;
          controls.autoRotate = state.autoRotate;
          btnAutoRotate.classList.toggle('active-teal', state.autoRotate);
          requestRender();
        };

        document.getElementById('btn3dZoomIn').onclick = function(){
          transitioning = false;
          var dir = camera.position.clone().sub(controls.target);
          var d = Math.max(controls.minDistance, dir.length() * 0.78);
          camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(d));
          controls.update();
          requestRender();
        };
        document.getElementById('btn3dZoomOut').onclick = function(){
          transitioning = false;
          var dir = camera.position.clone().sub(controls.target);
          var d = Math.min(controls.maxDistance, dir.length() * 1.25);
          camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(d));
          controls.update();
          requestRender();
        };
        document.getElementById('btn3dFit').onclick = function(){ applyPreset(state.activePreset, false); };

        onViewer3dFloorChange = function(v){
          if(v === '__ALL__' || v === '__SINGLE__'){
            state.viewAllFloors = hasManyFloors;
          } else {
            state.viewAllFloors = false;
            state.activeFloorId = v;
          }
          rebuildWorld(true);
        };

        var selFloor = document.getElementById('selFloor3d');
        if(selFloor){
          selFloor.onchange = function(){
            setActiveViewerFloor(selFloor.value);
          };
        }

        var rngExplode = document.getElementById('rngExplode3d');
        var valExplode = document.getElementById('valExplode3d');
        if(rngExplode){
          rngExplode.oninput = function(){
            state.explodeSpread = parseFloat(rngExplode.value) || 0;
            if(valExplode) valExplode.textContent = state.explodeSpread.toFixed(1);
            rebuildWorld(false);
          };
        }

        function wireToggle(btnId, key, activeCls, onAfter){
          var btn = document.getElementById(btnId);
          if(!btn) return;
          btn.classList.toggle(activeCls, Boolean(state[key]));
          btn.onclick = function(){
            state[key] = !state[key];
            btn.classList.toggle(activeCls, Boolean(state[key]));
            if(onAfter) onAfter();
          };
        }
        wireToggle('togRooms3d', 'showRooms', 'active', function(){ rebuildWorld(false); });
        wireToggle('togCables3d', 'showCables', 'active', function(){ rebuildWorld(false); });
        wireToggle('togAxes3d', 'showAxes', 'active', function(){
          axesGroup.visible = state.showAxes;
          xyzGizmoPanel.classList.toggle('hidden', !state.showAxes);
          requestRender();
        });
        wireToggle('togLabels3d', 'showLabels', 'active', function(){ syncLabelsOverlay(); });
        wireToggle('togWireframe3d', 'wireframeMode', 'active', function(){
          if(Runtime.applySceneWireframeMode){
            Runtime.applySceneWireframeMode(worldRoot, state.wireframeMode);
            requestRender();
          } else {
            rebuildWorld(false);
          }
        });
        wireToggle('togShadows3d', 'shadowsEnabled', 'active-amber', function(){
          var eff = state.shadowsEnabled && !isSoftwareGl;
          if(studioRig.setShadowsEnabled) studioRig.setShadowsEnabled(eff);
          else if(Runtime.applyGlobalShadowMapping) Runtime.applyGlobalShadowMapping(renderer, scene, eff);
          requestRender();
        });
        wireToggle('togThermal3d', 'showThermalHeatmap', 'active-teal', function(){
          rebuildWorld(false);
        });

        var qualButtons = document.querySelectorAll('.qual-btn');
        function syncQualButtons(){
          for(var q = 0; q < qualButtons.length; q++){
            qualButtons[q].classList.toggle('active', qualButtons[q].getAttribute('data-qual') === state.renderQuality);
          }
        }
        syncQualButtons();
        for(var q = 0; q < qualButtons.length; q++){
          qualButtons[q].onclick = function(){
            state.renderQuality = this.getAttribute('data-qual') || 'high';
            syncQualButtons();
            renderer.setPixelRatio(computeDpr());
            if(studioRig.setRenderQuality){
              studioRig.setRenderQuality(state.renderQuality, isSoftwareGl, state.shadowsEnabled && !isSoftwareGl);
            }
            rebuildWorld(false);
          };
        }

        onKeyDownHandler = function(e){
          if(isDisposed || view3dEl.classList.contains('hidden')) return;
          if(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
          if(e.key === '1') applyPreset('iso', false);
          else if(e.key === '2') applyPreset('top', false);
          else if(e.key === '3') applyPreset('front', false);
          else if(e.key === '4') applyPreset('back', false);
          else if(e.key === '5') applyPreset('left', false);
          else if(e.key === '6') applyPreset('right', false);
          else if(e.key === '7') applyPreset('backIso', false);
          else if(e.key === 'f' || e.key === 'F') applyPreset(state.activePreset, false);
          else if(e.key === 'r' || e.key === 'R') btnAutoRotate.click();
          else if(e.key === 'w' || e.key === 'W') {
            var wfBtn = document.getElementById('togWireframe3d');
            if(wfBtn) wfBtn.click();
          } else if(e.key === 'l' || e.key === 'L') {
            var lbBtn = document.getElementById('togLabels3d');
            if(lbBtn) lbBtn.click();
          }
        };
        window.addEventListener('keydown', onKeyDownHandler);

        viewer3d = {
          resize: function(){
            if(isDisposed || !renderer || view3dEl.classList.contains('hidden')) return;
            var nw = host.clientWidth || 800;
            var nh = host.clientHeight || 500;
            camera.aspect = nw / nh;
            camera.updateProjectionMatrix();
            renderer.setSize(nw, nh);
            requestRender();
          },
          dispose: cleanupLocalResources
        };
        } catch (err) {
          var errCode =
            initStep === 'renderer-create'
              ? 'RENDERER_INIT_FAILED'
              : initStep === 'world-build'
              ? 'SCENE_BUILD_FAILED'
              : initStep === 'initial-render'
              ? 'FIRST_RENDER_FAILED'
              : 'WEBGL_INIT_ERROR';
          cleanupLocalResources();
          showWebglDiagnostic(initStep, errCode, err);
        }
      }

      // --- Tab Switching ---
      var tabs = [
        { btn: 'tab3D', view: 'view3D', ctrl: 'controls3dGroup' },
        { btn: 'tabDiag', view: 'viewDiag', ctrl: 'controls2dGroup' },
        { btn: 'tabDevices', view: 'viewDevices', ctrl: null },
        { btn: 'tabCables', view: 'viewCables', ctrl: null }
      ];
      function showTab(targetBtn){
        for(var i = 0; i < tabs.length; i++){
          var t = tabs[i];
          var isMatch = t.btn === targetBtn;
          document.getElementById(t.view).classList.toggle('hidden', !isMatch);
          document.getElementById(t.btn).classList.toggle('active', isMatch);
          if(t.ctrl){
            document.getElementById(t.ctrl).classList.toggle('hidden', !isMatch);
          }
        }
        if(targetBtn === 'tab3D'){
          if(!viewer3d) init3DViewer();
          else viewer3d.resize();
        }
      }
      document.getElementById('tab3D').onclick = function(){ showTab('tab3D'); };
      document.getElementById('tabDiag').onclick = function(){ showTab('tabDiag'); };
      document.getElementById('tabDevices').onclick = function(){ showTab('tabDevices'); };
      document.getElementById('tabCables').onclick = function(){ showTab('tabCables'); };
      document.getElementById('btnFallback2D').onclick = function(){ showTab('tabDiag'); };
      var btnRetry3DEl = document.getElementById('btnRetry3D');
      if(btnRetry3DEl){
        btnRetry3DEl.onclick = function(){
          disposeViewer3d();
          hideWebglDiagnostic();
          init3DViewer();
        };
      }
      window.addEventListener('pagehide', disposeViewer3d);

      if(startIn3D){
        init3DViewer();
      }
    })();
  </script>
</body>
</html>`;
}
async function generateStandaloneViewerHtmlAsync(project, options) {
  const viewer3DRuntimeJs = options?.viewer3DRuntimeJs ?? await loadViewer3DRuntimeJs2();
  return generateStandaloneViewerHtml(project, {
    ...options,
    viewer3DRuntimeJs
  });
}
async function exportProjectToHtmlViewer(project, options) {
  const html = await generateStandaloneViewerHtmlAsync(project, options);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const suffix = options?.contentScope === "3d" ? "_3D_Viewer.html" : "_Viewer.html";
  link.download = `${project.name.replace(/\s+/g, "_")}${suffix}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  trackExport(`html:${options?.contentScope || "2d"}`);
}
var init_htmlViewerExporter = __esm({
  "src/utils/htmlViewerExporter.ts"() {
    init_svgExport();
    init_designModes();
    init_appInfo();
    init_brandLogoSvg();
    init_tracker();
    init_exportService();
  }
});

// src/utils/poeCalculator.ts
function roundWatts(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 10) / 10;
}
function getPoeCategoryLabel(category) {
  switch (category) {
    case "camera":
      return "Camera IP";
    case "ap":
      return "Wi-Fi AP";
    case "workstation":
      return "M\xE1y tr\u1EA1m / VoIP";
    case "printer":
      return "M\xE1y in m\u1EA1ng";
    case "router":
      return "Router";
    case "gateway":
      return "Gateway";
    case "firewall":
      return "Firewall";
    case "switch":
    case "core_switch":
      return "Switch PoE (PD)";
    default:
      return "Thi\u1EBFt b\u1ECB PoE";
  }
}
function resolvePoeDeviceRole(asset) {
  if (PASSIVE_OR_NON_PD_CATEGORIES.has(asset.category)) return "none";
  if (asset.poeRole === "none") return "none";
  if (asset.poeRole === "pse") return "pse";
  if (asset.poeRole === "pd") return "pd";
  if (asset.poeEnabled === true) return "pd";
  const poePortCount = (asset.ports || []).filter((p) => p.poe === true).length;
  if (PSE_CANDIDATE_CATEGORIES.has(asset.category)) {
    if (typeof asset.poeBudgetWatts === "number" && asset.poeBudgetWatts > 0) {
      return "pse";
    }
    if (poePortCount > 0) return "pse";
  }
  if (asset.category === "router" || asset.category === "gateway") {
    if (typeof asset.poeBudgetWatts === "number" && asset.poeBudgetWatts > 0) {
      return "pse";
    }
    if (poePortCount >= 2) return "pse";
  }
  if (asset.poeEnabled === false) return "none";
  if (typeof asset.poeWatts === "number" && asset.poeWatts > 0 || typeof asset.poePower === "number" && asset.poePower > 0) {
    return "pd";
  }
  const hasPoePort = (asset.ports || []).some(
    (p) => p.poe === true || typeof p.poeWatts === "number" && p.poeWatts > 0 || typeof p.poePower === "number" && p.poePower > 0
  );
  if (hasPoePort) return "pd";
  if (asset.category === "camera" || asset.category === "ap") return "pd";
  return "none";
}
function isPseDevice(asset) {
  return resolvePoeDeviceRole(asset) === "pse";
}
function resolvePseBudgetWatts(asset) {
  if (typeof asset.poeBudgetWatts === "number" && Number.isFinite(asset.poeBudgetWatts)) {
    return roundWatts(Math.max(0, asset.poeBudgetWatts));
  }
  const poePorts = (asset.ports || []).filter((p) => p.poe === true);
  const explicitPortWattsSum = poePorts.reduce((sum, p) => {
    const portW = typeof p.poeWatts === "number" && p.poeWatts > 0 ? p.poeWatts : typeof p.poePower === "number" && p.poePower > 0 ? p.poePower : 0;
    return sum + portW;
  }, 0);
  if (explicitPortWattsSum > 0) {
    return roundWatts(explicitPortWattsSum);
  }
  const ratedWatts = typeof asset.powerWatts === "number" && asset.powerWatts > 0 ? asset.powerWatts : 0;
  if (asset.category === "nvr") {
    return ratedWatts > 0 ? Math.round(ratedWatts * 0.6) : poePorts.length * 15;
  }
  if (ratedWatts > 0) {
    return roundWatts(ratedWatts);
  }
  return poePorts.length * 15;
}
function isPoeConsumerDevice(asset) {
  return resolvePoeDeviceRole(asset) === "pd";
}
function resolveDevicePoeWatts(asset) {
  const poePorts = (asset.ports || []).filter(
    (p) => p.poe === true || typeof p.poeWatts === "number" && p.poeWatts > 0 || typeof p.poePower === "number" && p.poePower > 0
  );
  const poePortCount = Math.max(poePorts.length, 1);
  const explicitAssetPoe = typeof asset.poeWatts === "number" && Number.isFinite(asset.poeWatts) && asset.poeWatts >= 0 ? asset.poeWatts : typeof asset.poePower === "number" && Number.isFinite(asset.poePower) && asset.poePower >= 0 ? asset.poePower : null;
  if (explicitAssetPoe !== null) {
    return {
      watts: roundWatts(explicitAssetPoe),
      source: "asset_poe_watts",
      poePortCount
    };
  }
  const portWattsSum = (asset.ports || []).reduce((sum, port) => {
    if (port.poe === false) return sum;
    if (typeof port.poeWatts === "number" && port.poeWatts > 0) {
      return sum + port.poeWatts;
    }
    if (typeof port.poePower === "number" && port.poePower > 0) {
      return sum + port.poePower;
    }
    return sum;
  }, 0);
  if (portWattsSum > 0) {
    return {
      watts: roundWatts(portWattsSum),
      source: "port_poe_watts",
      poePortCount
    };
  }
  if (typeof asset.powerWatts === "number" && asset.powerWatts > 0) {
    return {
      watts: roundWatts(asset.powerWatts),
      source: "device_power",
      poePortCount
    };
  }
  const defaultWatts = asset.category === "ap" ? 18 : asset.category === "camera" ? 12 : 15;
  return {
    watts: defaultWatts,
    source: "default",
    poePortCount
  };
}
function classifyPoeStandard(watts) {
  if (watts <= 15.4) {
    return { id: "802.3af", label: "802.3af" };
  }
  if (watts <= 30) {
    return { id: "802.3at", label: "802.3at+" };
  }
  if (watts <= 60) {
    return { id: "802.3bt-3", label: "802.3bt" };
  }
  return { id: "802.3bt-4", label: "802.3bt+" };
}
function getActiveProjectAssets(project) {
  const activeIds = /* @__PURE__ */ new Set();
  const nodeIdByAssetId = /* @__PURE__ */ new Map();
  for (const node of project.nodes) {
    if (!node.assetId) continue;
    activeIds.add(node.assetId);
    if (!nodeIdByAssetId.has(node.assetId)) {
      nodeIdByAssetId.set(node.assetId, node.id);
    }
  }
  for (const rack of project.racks) {
    for (const assetId of Object.values(rack.slots || {})) {
      if (assetId) activeIds.add(assetId);
    }
    for (const assetId of Object.values(rack.rearSlots || {})) {
      if (assetId) activeIds.add(assetId);
    }
  }
  const assets = [];
  for (const assetId of activeIds) {
    const asset = project.assets[assetId];
    if (asset) assets.push(asset);
  }
  return { assets, nodeIdByAssetId };
}
function computeAssetsPoeSummary(assets, nodeIdByAssetId) {
  const devices = [];
  const pseDevices = [];
  for (const asset of assets) {
    if (isPseDevice(asset)) {
      const budgetWatts = resolvePseBudgetWatts(asset);
      const poePortCount = (asset.ports || []).filter((p) => p.poe === true).length;
      pseDevices.push({
        assetId: asset.id,
        nodeId: nodeIdByAssetId?.get(asset.id),
        name: asset.name,
        model: asset.model,
        budgetWatts,
        poePortCount
      });
      continue;
    }
    if (isPoeConsumerDevice(asset)) {
      const resolved = resolveDevicePoeWatts(asset);
      const std = classifyPoeStandard(resolved.watts);
      devices.push({
        assetId: asset.id,
        nodeId: nodeIdByAssetId?.get(asset.id),
        name: asset.name,
        category: asset.category,
        categoryLabel: getPoeCategoryLabel(asset.category),
        model: asset.model,
        ipAddress: asset.ipAddress || "",
        watts: resolved.watts,
        poePortCount: resolved.poePortCount,
        poeStandard: std.id,
        poeStandardLabel: std.label,
        source: resolved.source,
        status: asset.status
      });
    }
  }
  devices.sort((a, b) => b.watts - a.watts || a.name.localeCompare(b.name, "vi"));
  pseDevices.sort((a, b) => b.budgetWatts - a.budgetWatts || a.name.localeCompare(b.name, "vi"));
  const totalPoeWatts = roundWatts(devices.reduce((sum, d) => sum + d.watts, 0));
  const totalPoeBudgetWatts = roundWatts(pseDevices.reduce((sum, p) => sum + p.budgetWatts, 0));
  const rawHeadroom = totalPoeBudgetWatts - totalPoeWatts;
  const headroomWatts = Number.isFinite(rawHeadroom) ? Math.round(rawHeadroom * 10) / 10 : 0;
  const utilizationPct = totalPoeBudgetWatts > 0 ? Math.round(totalPoeWatts / totalPoeBudgetWatts * 100) : null;
  let status = "nominal";
  if (totalPoeWatts === 0) {
    status = "idle";
  } else if (totalPoeBudgetWatts === 0) {
    status = "no_pse";
  } else if (totalPoeWatts > totalPoeBudgetWatts) {
    status = "overload";
  } else if (utilizationPct !== null && utilizationPct >= 80) {
    status = "warning";
  }
  const bucketMap = {
    camera: { label: "Camera IP / CCTV", count: 0, totalWatts: 0 },
    ap: { label: "B\u1ED9 ph\xE1t Wi-Fi (AP)", count: 0, totalWatts: 0 },
    other: { label: "Thi\u1EBFt b\u1ECB PoE kh\xE1c", count: 0, totalWatts: 0 }
  };
  for (const item of devices) {
    const key = item.category === "camera" ? "camera" : item.category === "ap" ? "ap" : "other";
    bucketMap[key].count += 1;
    bucketMap[key].totalWatts = roundWatts(bucketMap[key].totalWatts + item.watts);
  }
  const byCategory = Object.entries(bucketMap).filter(([, val]) => val.count > 0).map(([key, val]) => ({
    key,
    label: val.label,
    count: val.count,
    totalWatts: val.totalWatts,
    percentage: totalPoeWatts > 0 ? Math.round(val.totalWatts / totalPoeWatts * 100) : 0
  })).sort((a, b) => b.totalWatts - a.totalWatts);
  return {
    totalPoeWatts,
    poweredDeviceCount: devices.length,
    totalPoeBudgetWatts,
    pseDeviceCount: pseDevices.length,
    headroomWatts,
    utilizationPct,
    status,
    byCategory,
    devices,
    pseDevices
  };
}
function formatSwitchShortName(name, maxLen = 14) {
  const trimmed = name.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1)}\u2026`;
}
function computeSwitchPoeBreakdown(project) {
  const nodeById = new Map(project.nodes.map((n) => [n.id, n]));
  const nodeIdsByAssetId = /* @__PURE__ */ new Map();
  for (const node of project.nodes) {
    if (!node.assetId) continue;
    const list = nodeIdsByAssetId.get(node.assetId) || [];
    list.push(node.id);
    nodeIdsByAssetId.set(node.assetId, list);
  }
  const { assets, nodeIdByAssetId } = getActiveProjectAssets(project);
  const switchAssetMap = /* @__PURE__ */ new Map();
  for (const asset of assets) {
    if (isPseDevice(asset) || asset.category === "switch" || asset.category === "core_switch") {
      switchAssetMap.set(asset.id, asset);
    }
  }
  const adjacency = /* @__PURE__ */ new Map();
  const addEdge = (a, b) => {
    if (!a || !b || a === b) return;
    let setA = adjacency.get(a);
    if (!setA) {
      setA = /* @__PURE__ */ new Set();
      adjacency.set(a, setA);
    }
    setA.add(b);
  };
  for (const cable of project.cables) {
    addEdge(cable.sourceNodeId, cable.targetNodeId);
    addEdge(cable.targetNodeId, cable.sourceNodeId);
  }
  for (const asset of assets) {
    const srcNodes = nodeIdsByAssetId.get(asset.id);
    if (!srcNodes || srcNodes.length === 0) continue;
    for (const port of asset.ports || []) {
      const targetDevId = port.connectedTarget?.deviceId;
      if (!targetDevId) continue;
      const tgtNodes = nodeIdsByAssetId.get(targetDevId);
      if (!tgtNodes || tgtNodes.length === 0) continue;
      addEdge(srcNodes[0], tgtNodes[0]);
      addEdge(tgtNodes[0], srcNodes[0]);
    }
  }
  const findServingSwitchAssetId = (startNodeId) => {
    const visited = /* @__PURE__ */ new Set([startNodeId]);
    const queue = [{ nodeId: startNodeId, depth: 0 }];
    while (queue.length > 0) {
      const current = queue.shift();
      if (current.depth >= 4) continue;
      const neighbors = adjacency.get(current.nodeId);
      if (!neighbors) continue;
      for (const nextNodeId of neighbors) {
        if (visited.has(nextNodeId)) continue;
        visited.add(nextNodeId);
        const nextNode = nodeById.get(nextNodeId);
        if (!nextNode) continue;
        if (nextNode.assetId && switchAssetMap.has(nextNode.assetId)) {
          return nextNode.assetId;
        }
        const nextAsset = nextNode.assetId ? project.assets[nextNode.assetId] : void 0;
        const isPassthrough = nextNode.type === "riser" || nextAsset && PASSIVE_PASSTHROUGH_CATEGORIES.has(nextAsset.category);
        if (isPassthrough) {
          queue.push({ nodeId: nextNodeId, depth: current.depth + 1 });
        }
      }
    }
    return null;
  };
  const pdsBySwitchId = /* @__PURE__ */ new Map();
  const unassignedPds = [];
  const processedPdAssetIds = /* @__PURE__ */ new Set();
  for (const asset of assets) {
    if (!isPoeConsumerDevice(asset) || processedPdAssetIds.has(asset.id)) continue;
    processedPdAssetIds.add(asset.id);
    const resolved = resolveDevicePoeWatts(asset);
    const std = classifyPoeStandard(resolved.watts);
    const pdItem = {
      assetId: asset.id,
      nodeId: nodeIdByAssetId.get(asset.id),
      name: asset.name,
      categoryLabel: getPoeCategoryLabel(asset.category),
      poeStandardLabel: std.label,
      watts: resolved.watts
    };
    const candidateNodeIds = nodeIdsByAssetId.get(asset.id) || [];
    let servingSwitchId = null;
    for (const nId of candidateNodeIds) {
      servingSwitchId = findServingSwitchAssetId(nId);
      if (servingSwitchId) break;
    }
    if (servingSwitchId && switchAssetMap.has(servingSwitchId)) {
      const list = pdsBySwitchId.get(servingSwitchId) || [];
      list.push(pdItem);
      pdsBySwitchId.set(servingSwitchId, list);
    } else {
      unassignedPds.push(pdItem);
    }
  }
  const switches = [];
  for (const swAsset of switchAssetMap.values()) {
    const connectedPds = (pdsBySwitchId.get(swAsset.id) || []).sort(
      (a, b) => b.watts - a.watts || a.name.localeCompare(b.name, "vi")
    );
    const consumedWatts = roundWatts(connectedPds.reduce((s, d) => s + d.watts, 0));
    const pseCapable = isPseDevice(swAsset);
    const budgetWatts = pseCapable ? resolvePseBudgetWatts(swAsset) : roundWatts(typeof swAsset.poeBudgetWatts === "number" ? swAsset.poeBudgetWatts : 0);
    if (!pseCapable && budgetWatts === 0 && consumedWatts === 0) {
      continue;
    }
    const rawHeadroom = budgetWatts - consumedWatts;
    const headroomWatts = Number.isFinite(rawHeadroom) ? Math.round(rawHeadroom * 10) / 10 : 0;
    const utilizationPct = budgetWatts > 0 ? Math.round(consumedWatts / budgetWatts * 100) : null;
    let status = "nominal";
    if (consumedWatts === 0) {
      status = "idle";
    } else if (budgetWatts === 0) {
      status = "overload";
    } else if (consumedWatts > budgetWatts) {
      status = "overload";
    } else if (utilizationPct !== null && utilizationPct >= 80) {
      status = "warning";
    }
    switches.push({
      assetId: swAsset.id,
      nodeId: nodeIdByAssetId.get(swAsset.id),
      name: swAsset.name,
      shortName: formatSwitchShortName(swAsset.name),
      model: swAsset.model,
      category: swAsset.category,
      isPse: pseCapable,
      consumedWatts,
      budgetWatts,
      headroomWatts,
      utilizationPct,
      status,
      poePortCount: (swAsset.ports || []).filter((p) => p.poe === true).length,
      connectedPds
    });
  }
  switches.sort(
    (a, b) => b.consumedWatts - a.consumedWatts || b.budgetWatts - a.budgetWatts || a.name.localeCompare(b.name, "vi")
  );
  unassignedPds.sort((a, b) => b.watts - a.watts || a.name.localeCompare(b.name, "vi"));
  const unassignedWatts = roundWatts(unassignedPds.reduce((s, d) => s + d.watts, 0));
  const totalConsumedWatts = roundWatts(
    switches.reduce((s, sw) => s + sw.consumedWatts, 0) + unassignedWatts
  );
  const totalBudgetWatts = roundWatts(switches.reduce((s, sw) => s + sw.budgetWatts, 0));
  return {
    switches,
    unassignedPds,
    unassignedWatts,
    totalConsumedWatts,
    totalBudgetWatts
  };
}
function computeProjectPoeSummary(project) {
  const { assets, nodeIdByAssetId } = getActiveProjectAssets(project);
  return computeAssetsPoeSummary(assets, nodeIdByAssetId);
}
function computeUpsBatteryRuntime(input) {
  const loadW = Math.max(0, input.totalLoadWatts || 0);
  const ah = Math.max(0, input.batteryAh || 0);
  const voltage = Math.max(12, input.batteryVoltageV ?? 12);
  const count = Math.max(1, Math.round(input.batteryCount ?? 1));
  const eff = Math.max(0.5, Math.min(0.98, input.inverterEfficiency ?? 0.85));
  const dod = Math.max(0.4, Math.min(0.95, input.dodFactor ?? 0.8));
  const batteryEnergyWh = Math.round(ah * voltage * count);
  const nominalUsableWh = batteryEnergyWh * eff * dod;
  if (loadW <= 0 || ah <= 0 || nominalUsableWh <= 0) {
    return {
      batteryEnergyWh,
      usableEnergyWh: Math.round(nominalUsableWh),
      runtimeMinutes: 0,
      runtimeHours: 0,
      status: "idle",
      derateFactor: 1
    };
  }
  const cRate = loadW / eff / Math.max(1, batteryEnergyWh);
  const derateFactor = Math.round(Math.max(0.55, Math.min(1, Math.pow(0.05 / Math.max(0.01, cRate), 0.15))) * 1e3) / 1e3;
  const usableEnergyWh = Math.round(nominalUsableWh * derateFactor);
  const runtimeHours = Math.round(usableEnergyWh / loadW * 100) / 100;
  const runtimeMinutes = Math.max(1, Math.round(usableEnergyWh / loadW * 60));
  const status = runtimeMinutes >= 30 ? "adequate" : runtimeMinutes >= 10 ? "short" : "critical";
  return {
    batteryEnergyWh,
    usableEnergyWh,
    runtimeMinutes,
    runtimeHours,
    status,
    derateFactor
  };
}
function normalizePoeSearchText(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().trim();
}
function matchesPoeSearch(haystack, query) {
  const normQuery = normalizePoeSearchText(query);
  if (!normQuery) return true;
  const normHaystack = normalizePoeSearchText(haystack);
  const tokens = normQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => normHaystack.includes(token));
}
function computeBomPoeReport(project, options) {
  const floorId = options?.floorId && options.floorId !== "all" ? options.floorId : void 0;
  const searchQuery = (options?.searchQuery || "").trim();
  const minWatts = typeof options?.minWatts === "number" && Number.isFinite(options.minWatts) && options.minWatts >= 0 ? options.minWatts : null;
  const maxWatts = typeof options?.maxWatts === "number" && Number.isFinite(options.maxWatts) && options.maxWatts >= 0 ? options.maxWatts : null;
  const floorNameById = /* @__PURE__ */ new Map();
  for (const floor of project.floors || []) {
    floorNameById.set(floor.id, floor.name);
  }
  const roomFloorById = /* @__PURE__ */ new Map();
  for (const room of project.rooms || []) {
    if (room.floorId) roomFloorById.set(room.id, room.floorId);
  }
  const rackById = new Map(project.racks.map((r) => [r.id, r]));
  const nodeFloorByAssetId = /* @__PURE__ */ new Map();
  for (const node of project.nodes || []) {
    if (!node.assetId || !node.floorId || nodeFloorByAssetId.has(node.assetId)) continue;
    nodeFloorByAssetId.set(node.assetId, node.floorId);
  }
  const resolveAssetFloorId2 = (asset) => {
    if (asset.floorId) return asset.floorId;
    const nodeFloor = nodeFloorByAssetId.get(asset.id);
    if (nodeFloor) return nodeFloor;
    if (asset.rackId) {
      const rack = rackById.get(asset.rackId);
      if (rack?.floorId) return rack.floorId;
      if (rack?.roomId && roomFloorById.has(rack.roomId)) return roomFloorById.get(rack.roomId);
    }
    if (asset.roomId && roomFloorById.has(asset.roomId)) {
      return roomFloorById.get(asset.roomId);
    }
    return project.activeFloorId || void 0;
  };
  const { assets: rawAssets, nodeIdByAssetId } = getActiveProjectAssets(project);
  const floorFilteredAssets = floorId ? rawAssets.filter((asset) => resolveAssetFloorId2(asset) === floorId) : rawAssets;
  const summary = computeAssetsPoeSummary(floorFilteredAssets, nodeIdByAssetId);
  const floorScopedProject = floorId ? {
    ...project,
    assets: Object.fromEntries(floorFilteredAssets.map((a) => [a.id, a])),
    nodes: project.nodes.filter((n) => {
      const asset = n.assetId ? project.assets[n.assetId] : void 0;
      const resolved = n.floorId || (asset ? resolveAssetFloorId2(asset) : void 0);
      return !resolved || resolved === floorId;
    })
  } : project;
  const switchBreakdown = computeSwitchPoeBreakdown(floorScopedProject);
  const switchItemByAssetId = new Map(switchBreakdown.switches.map((sw) => [sw.assetId, sw]));
  const enrichLocation = (assetId) => {
    const asset = project.assets[assetId];
    const resolvedFloorId = asset ? resolveAssetFloorId2(asset) : void 0;
    const floorName = (resolvedFloorId ? floorNameById.get(resolvedFloorId) : void 0) || "Ch\u01B0a g\xE1n t\u1EA7ng";
    const rack = asset?.rackId ? rackById.get(asset.rackId) : void 0;
    return {
      asset,
      resolvedFloorId,
      floorName,
      rackId: rack?.id,
      rackName: rack?.name
    };
  };
  const allDevices = summary.devices.map((item) => {
    const loc = enrichLocation(item.assetId);
    return {
      ...item,
      vendor: loc.asset?.vendor || "\u2014",
      floorId: loc.resolvedFloorId,
      floorName: loc.floorName,
      rackId: loc.rackId,
      rackName: loc.rackName,
      sourceLabel: POE_SOURCE_LABELS[item.source]
    };
  });
  const allPseDevices = summary.pseDevices.map((pse) => {
    const loc = enrichLocation(pse.assetId);
    const swStat = switchItemByAssetId.get(pse.assetId);
    const consumedWatts = swStat?.consumedWatts ?? 0;
    const headroomWatts = swStat?.headroomWatts ?? Math.round((pse.budgetWatts - consumedWatts) * 10) / 10;
    const utilizationPct = pse.budgetWatts > 0 ? Math.round(consumedWatts / pse.budgetWatts * 100) : null;
    let status = "nominal";
    if (consumedWatts === 0) status = "idle";
    else if (pse.budgetWatts === 0 || consumedWatts > pse.budgetWatts) status = "overload";
    else if (utilizationPct !== null && utilizationPct >= 80) status = "warning";
    const category = loc.asset?.category || "switch";
    return {
      ...pse,
      category,
      categoryLabel: category === "core_switch" ? "Core Switch" : category === "switch" ? "Switch PoE" : category === "nvr" ? "NVR PoE" : getPoeCategoryLabel(category),
      vendor: loc.asset?.vendor || "\u2014",
      ipAddress: loc.asset?.ipAddress || "",
      floorId: loc.resolvedFloorId,
      floorName: loc.floorName,
      rackId: loc.rackId,
      rackName: loc.rackName,
      consumedWatts,
      headroomWatts,
      utilizationPct,
      status,
      connectedPdCount: swStat?.connectedPds.length ?? 0
    };
  });
  const devicesBySearch = searchQuery ? allDevices.filter(
    (d) => matchesPoeSearch(
      `${d.name} ${d.vendor} ${d.model} ${d.categoryLabel} ${d.poeStandardLabel} ${d.ipAddress} ${d.floorName} ${d.rackName || ""}`,
      searchQuery
    )
  ) : allDevices;
  const devices = devicesBySearch.filter((d) => {
    if (minWatts !== null && d.watts < minWatts) return false;
    if (maxWatts !== null && d.watts > maxWatts) return false;
    return true;
  });
  const pseDevices = searchQuery ? allPseDevices.filter(
    (p) => matchesPoeSearch(
      `${p.name} ${p.vendor} ${p.model} ${p.categoryLabel} ${p.ipAddress} ${p.floorName} ${p.rackName || ""}`,
      searchQuery
    )
  ) : allPseDevices;
  return {
    summary,
    switchBreakdown,
    devices,
    pseDevices,
    filteredTotalPoeWatts: roundWatts(devices.reduce((sum, d) => sum + d.watts, 0)),
    filteredTotalBudgetWatts: roundWatts(pseDevices.reduce((sum, p) => sum + p.budgetWatts, 0)),
    isFiltered: Boolean(floorId || searchQuery || minWatts !== null || maxWatts !== null),
    appliedMinWatts: minWatts,
    appliedMaxWatts: maxWatts
  };
}
var PASSIVE_OR_NON_PD_CATEGORIES, PSE_CANDIDATE_CATEGORIES, PASSIVE_PASSTHROUGH_CATEGORIES, POE_SOURCE_LABELS, POE_BUDGET_STATUS_LABELS;
var init_poeCalculator = __esm({
  "src/utils/poeCalculator.ts"() {
    PASSIVE_OR_NON_PD_CATEGORIES = /* @__PURE__ */ new Set([
      "rack",
      "ups",
      "pdu",
      "electrical_panel",
      "cloud",
      "telecom_tower",
      "odf",
      "patch_panel"
    ]);
    PSE_CANDIDATE_CATEGORIES = /* @__PURE__ */ new Set([
      "switch",
      "core_switch",
      "nvr"
    ]);
    PASSIVE_PASSTHROUGH_CATEGORIES = /* @__PURE__ */ new Set(["patch_panel", "odf"]);
    POE_SOURCE_LABELS = {
      asset_poe_watts: "Th\xF4ng s\u1ED1 PoE",
      port_poe_watts: "C\u1ED5ng PoE",
      device_power: "C\xF4ng su\u1EA5t TB",
      default: "M\u1EB7c \u0111\u1ECBnh chu\u1EA9n"
    };
    POE_BUDGET_STATUS_LABELS = {
      idle: "Ch\u01B0a c\xF3 t\u1EA3i",
      nominal: "\u1ED4n \u0111\u1ECBnh",
      warning: "C\u1EA3nh b\xE1o (>= 80%)",
      overload: "Qu\xE1 t\u1EA3i PoE",
      no_pse: "Ch\u01B0a c\xF3 Switch PSE"
    };
  }
});

// src/utils/portCompatibility.ts
function getPortMediaFamily(portType) {
  switch (portType) {
    case "POWER_C13":
      return "power";
    case "CONSOLE":
      return "console";
    case "SFP_PLUS_10G":
    case "QSFP_40G":
    case "QSFP28_100G":
    case "FIBER_LC":
    case "FIBER_SC":
      return "fiber";
    case "RJ45_1G":
    case "RJ45_10G":
    default:
      return "copper";
  }
}
function getPortBandwidthGbps(port) {
  const speedText = (port.speed || "").toUpperCase().trim();
  const match = speedText.match(/(\d+(?:\.\d+)?)\s*(G|M)/);
  if (match) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val > 0) {
      return match[2] === "M" ? val / 1e3 : val;
    }
  }
  if (port.type === "QSFP28_100G") return 100;
  if (port.type === "QSFP_40G") return 40;
  if (port.type === "RJ45_10G" || port.type === "SFP_PLUS_10G" || port.type === "FIBER_LC" || port.type === "FIBER_SC") {
    return 10;
  }
  return 1;
}
function isPortOccupied(port) {
  return port.status === "up" || Boolean(port.connectedCableId) || Boolean(port.connectedTarget);
}
function resolveSuggestedCableType(sourcePort, targetPort) {
  if (!sourcePort && !targetPort) return "CAT6_UTP";
  const ref = sourcePort || targetPort;
  const family = getPortMediaFamily(ref.type);
  if (family === "power") return "POWER_AC";
  if (family === "fiber") {
    if (ref.type === "FIBER_SC" || ref.type === "FIBER_LC") return "FIBER_SM_OS2";
    return "FIBER_MM_OM4";
  }
  const gbps = Math.min(
    sourcePort ? getPortBandwidthGbps(sourcePort) : 10,
    targetPort ? getPortBandwidthGbps(targetPort) : 10
  );
  return gbps >= 10 ? "CAT6A_STP" : "CAT6_UTP";
}
function evaluatePortPairCompatibility(sourceAsset, sourcePort, targetAsset, targetPort) {
  if (sourceAsset && targetAsset && sourceAsset.id === targetAsset.id) {
    return {
      compatible: false,
      level: "error",
      reasons: ["Kh\xF4ng th\u1EC3 n\u1ED1i d\xE2y c\xE1p t\u1EEB m\u1ED9t thi\u1EBFt b\u1ECB v\xE0o ch\xEDnh n\xF3."]
    };
  }
  const errorReasons = [];
  const warningReasons = [];
  if (sourcePort && isPortOccupied(sourcePort)) {
    errorReasons.push(`C\u1ED5ng ngu\u1ED3n ${sourcePort.name} \u0111ang \u0111\u01B0\u1EE3c n\u1ED1i v\u1EDBi tuy\u1EBFn c\xE1p kh\xE1c.`);
  }
  if (targetPort && isPortOccupied(targetPort)) {
    errorReasons.push(`C\u1ED5ng \u0111\xEDch ${targetPort.name} \u0111ang \u0111\u01B0\u1EE3c n\u1ED1i v\u1EDBi tuy\u1EBFn c\xE1p kh\xE1c.`);
  }
  if (sourcePort && targetPort) {
    const srcFamily = getPortMediaFamily(sourcePort.type);
    const tgtFamily = getPortMediaFamily(targetPort.type);
    if (srcFamily !== tgtFamily) {
      if (srcFamily === "power" || tgtFamily === "power") {
        errorReasons.push(
          `Kh\xF4ng th\u1EC3 n\u1ED1i c\u1ED5ng ngu\u1ED3n AC (${sourcePort.type}) v\u1EDBi c\u1ED5ng d\u1EEF li\u1EC7u/\u0111i\u1EC1u khi\u1EC3n (${targetPort.type}).`
        );
      } else if (srcFamily === "console" || tgtFamily === "console") {
        errorReasons.push(
          `C\u1ED5ng qu\u1EA3n tr\u1ECB Console (${sourcePort.type === "CONSOLE" ? sourcePort.name : targetPort.name}) ch\u1EC9 n\u1ED1i v\u1EDBi c\u1ED5ng Console t\u01B0\u01A1ng \u1EE9ng.`
        );
      } else {
        errorReasons.push(
          `Kh\xF4ng t\u01B0\u01A1ng th\xEDch v\u1EADt l\xFD: c\u1ED5ng ${srcFamily === "copper" ? "\u0111\u1ED3ng RJ45" : "quang SFP/Fiber"} (${sourcePort.name}) kh\xF4ng th\u1EC3 n\u1ED1i tr\u1EF1c ti\u1EBFp v\u1EDBi c\u1ED5ng ${tgtFamily === "copper" ? "\u0111\u1ED3ng RJ45" : "quang SFP/Fiber"} (${targetPort.name}).`
        );
      }
    } else if (srcFamily === "fiber" && sourcePort.type !== targetPort.type) {
      const isPlugA = sourcePort.type === "FIBER_LC" || sourcePort.type === "FIBER_SC";
      const isPlugB = targetPort.type === "FIBER_LC" || targetPort.type === "FIBER_SC";
      if (isPlugA && isPlugB) {
        warningReasons.push(
          `Kh\xE1c \u0111\u1EA7u n\u1ED1i quang (${sourcePort.type} \u2194 ${targetPort.type}): c\u1EA7n d\xF9ng d\xE2y nh\u1EA3y quang chuy\u1EC3n \u0111\u1EA7u LC\u2013SC.`
        );
      }
    }
    if (errorReasons.length === 0 && (srcFamily === "copper" || srcFamily === "fiber")) {
      const srcGbps = getPortBandwidthGbps(sourcePort);
      const tgtGbps = getPortBandwidthGbps(targetPort);
      if (srcGbps !== tgtGbps) {
        const minGbps = Math.min(srcGbps, tgtGbps);
        warningReasons.push(
          `Ch\xEAnh l\u1EC7ch t\u1ED1c \u0111\u1ED9 (${sourcePort.speed} \u2194 ${targetPort.speed}): k\u1EBFt n\u1ED1i s\u1EBD ch\u1EA1y \u1EDF m\u1EE9c ${minGbps >= 1 ? `${minGbps} Gbps` : `${Math.round(minGbps * 1e3)} Mbps`}.`
        );
      }
    }
  }
  if (errorReasons.length > 0) {
    return {
      compatible: false,
      level: "error",
      reasons: errorReasons
    };
  }
  const suggestedCableType = resolveSuggestedCableType(sourcePort, targetPort);
  if (warningReasons.length > 0) {
    return {
      compatible: true,
      level: "warning",
      reasons: warningReasons,
      suggestedCableType
    };
  }
  return {
    compatible: true,
    level: "ok",
    reasons: [],
    suggestedCableType
  };
}
var init_portCompatibility = __esm({
  "src/utils/portCompatibility.ts"() {
  }
});

// src/utils/engineeringValidator.ts
function resolveUpsActiveWatts(asset) {
  const rawPowerW = typeof asset.powerWatts === "number" && Number.isFinite(asset.powerWatts) ? Math.max(0, asset.powerWatts) : 0;
  const rawVa = typeof asset.upsSpecs?.ratedVa === "number" && Number.isFinite(asset.upsSpecs.ratedVa) ? Math.max(0, asset.upsSpecs.ratedVa) : 0;
  const rawPf = asset.upsSpecs?.powerFactor;
  const hasBadPf = rawPf !== void 0 && (!Number.isFinite(rawPf) || rawPf <= 0 || rawPf > 1);
  const pf = !hasBadPf && typeof rawPf === "number" ? rawPf : 0.8;
  if (rawVa > 0 && rawPowerW > rawVa) {
    return {
      activeWatts: Math.round(rawVa * pf),
      ratedVa: rawVa,
      powerFactor: pf,
      hasInvalidSpecs: true,
      invalidReason: `C\xF4ng su\u1EA5t t\xE1c d\u1EE5ng (${rawPowerW}W) l\u1EDBn h\u01A1n c\xF4ng su\u1EA5t bi\u1EC3u ki\u1EBFn (${rawVa}VA)`
    };
  }
  if (hasBadPf) {
    const fallbackW = rawPowerW > 0 ? Math.round(rawPowerW) : rawVa > 0 ? Math.round(rawVa * 0.8) : 0;
    return {
      activeWatts: fallbackW,
      ratedVa: rawVa,
      powerFactor: 0.8,
      hasInvalidSpecs: true,
      invalidReason: `H\u1EC7 s\u1ED1 c\xF4ng su\u1EA5t PF (${rawPf}) kh\xF4ng h\u1EE3p l\u1EC7 (c\u1EA7n 0 < PF <= 1)`
    };
  }
  const activeWatts = rawPowerW > 0 ? Math.round(rawPowerW) : rawVa > 0 ? Math.round(rawVa * pf) : 0;
  return {
    activeWatts,
    ratedVa: rawVa,
    powerFactor: pf,
    hasInvalidSpecs: false
  };
}
function parseIpv4ToInt(ip) {
  const parts = String(ip || "").trim().split(".");
  if (parts.length !== 4) return null;
  let acc = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    acc = acc * 256 + n;
  }
  return acc >>> 0;
}
function parseCidrRange(cidr) {
  const [ipPart, prefixPart] = String(cidr || "").trim().split("/");
  if (!ipPart || prefixPart === void 0 || !/^\d{1,2}$/.test(prefixPart)) return null;
  const prefix = Number(prefixPart);
  if (prefix < 0 || prefix > 32) return null;
  const ipInt = parseIpv4ToInt(ipPart);
  if (ipInt === null) return null;
  const mask = prefix === 0 ? 0 : 4294967295 << 32 - prefix >>> 0;
  const networkInt = (ipInt & mask) >>> 0;
  const broadcastInt = (networkInt | ~mask >>> 0) >>> 0;
  return { cidr: `${ipPart}/${prefix}`, networkInt, broadcastInt, prefix };
}
function isIpInCidr(ip, cidr) {
  const ipInt = parseIpv4ToInt(ip);
  const range = parseCidrRange(cidr);
  if (ipInt === null || !range) return false;
  return ipInt >= range.networkInt && ipInt <= range.broadcastInt;
}
function doCidrsOverlap(cidrA, cidrB) {
  const a = parseCidrRange(cidrA);
  const b = parseCidrRange(cidrB);
  if (!a || !b) return false;
  return a.networkInt <= b.broadcastInt && b.networkInt <= a.broadcastInt;
}
function findAssetPort(asset, portIdOrName) {
  if (!asset || !portIdOrName || portIdOrName === "Auto") return void 0;
  return (asset.ports || []).find((p) => p.id === portIdOrName || p.name === portIdOrName);
}
function hasStructuredStpEnabled(asset) {
  const mode = asset?.l2Config?.stpMode;
  return mode === "stp" || mode === "rstp" || mode === "mstp" || mode === "pvst";
}
function hasTextRedundancyHint(cables) {
  return cables.some(
    (c) => /\b(STP|RSTP|MSTP|LACP|LAG|ISL|MLAG|STACK|VPC)\b/i.test(
      `${c.cableCode || ""} ${c.label || ""} ${c.notes || ""}`
    )
  );
}
function detectL2SwitchingLoops(project) {
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const switchIds = /* @__PURE__ */ new Set();
  for (const n of project.nodes) {
    const asset = n.assetId ? project.assets[n.assetId] : void 0;
    const cat = asset?.category;
    if (cat === "switch" || cat === "core_switch") {
      switchIds.add(n.id);
    }
  }
  if (switchIds.size < 2) return [];
  const pairCablesMap = /* @__PURE__ */ new Map();
  const adjSimple = /* @__PURE__ */ new Map();
  switchIds.forEach((id) => adjSimple.set(id, /* @__PURE__ */ new Map()));
  for (const c of project.cables) {
    if (c.cableType === "POWER_AC") continue;
    if (!switchIds.has(c.sourceNodeId) || !switchIds.has(c.targetNodeId)) continue;
    if (c.sourceNodeId === c.targetNodeId) continue;
    const srcNode = nodeMap.get(c.sourceNodeId);
    const tgtNode = nodeMap.get(c.targetNodeId);
    const srcAsset = srcNode?.assetId ? project.assets[srcNode.assetId] : void 0;
    const tgtAsset = tgtNode?.assetId ? project.assets[tgtNode.assetId] : void 0;
    const srcPort = findAssetPort(srcAsset, c.sourcePortId);
    const tgtPort = findAssetPort(tgtAsset, c.targetPortId);
    if (srcPort?.portMode === "routed" || tgtPort?.portMode === "routed") {
      continue;
    }
    const pairKey = c.sourceNodeId < c.targetNodeId ? `${c.sourceNodeId}::${c.targetNodeId}` : `${c.targetNodeId}::${c.sourceNodeId}`;
    const list = pairCablesMap.get(pairKey) || [];
    list.push(c);
    pairCablesMap.set(pairKey, list);
    const srcNeighbors = adjSimple.get(c.sourceNodeId);
    const fwdList = srcNeighbors.get(c.targetNodeId) || [];
    fwdList.push(c);
    srcNeighbors.set(c.targetNodeId, fwdList);
    const tgtNeighbors = adjSimple.get(c.targetNodeId);
    const revList = tgtNeighbors.get(c.sourceNodeId) || [];
    revList.push(c);
    tgtNeighbors.set(c.sourceNodeId, revList);
  }
  const loops = [];
  for (const [pairKey, cablesBetween] of pairCablesMap.entries()) {
    if (cablesBetween.length < 2) continue;
    const [idA, idB] = pairKey.split("::");
    const nodeA = nodeMap.get(idA);
    const nodeB = nodeMap.get(idB);
    const assetA = nodeA?.assetId ? project.assets[nodeA.assetId] : void 0;
    const assetB = nodeB?.assetId ? project.assets[nodeB.assetId] : void 0;
    const isAllLacp = cablesBetween.every((c) => {
      const sNode = nodeMap.get(c.sourceNodeId);
      const tNode = nodeMap.get(c.targetNodeId);
      const sAsset = sNode?.assetId ? project.assets[sNode.assetId] : void 0;
      const tAsset = tNode?.assetId ? project.assets[tNode.assetId] : void 0;
      const sPort = findAssetPort(sAsset, c.sourcePortId);
      const tPort = findAssetPort(tAsset, c.targetPortId);
      return Boolean(
        sPort?.portMode === "lacp_member" && tPort?.portMode === "lacp_member" && sPort.lacpGroup?.trim() && tPort.lacpGroup?.trim() && sPort.lacpGroup.trim() === tPort.lacpGroup.trim()
      );
    });
    const sharedMlagDomain = Boolean(
      assetA?.l2Config?.mlagDomain?.trim() && assetA.l2Config.mlagDomain.trim() === assetB?.l2Config?.mlagDomain?.trim()
    );
    const bothStp = hasStructuredStpEnabled(assetA) && hasStructuredStpEnabled(assetB);
    let status = "suspected_loop";
    let reason = "Ph\xE1t hi\u1EC7n nhi\u1EC1u c\xE1p \u0111\u1EA5u song song gi\u1EEFa 2 Switch m\xE0 ch\u01B0a c\u1EA5u h\xECnh LACP (Port-Channel), MLAG ho\u1EB7c STP/RSTP.";
    if (isAllLacp) {
      status = "protected_redundancy";
      reason = "C\xE1c tuy\u1EBFn song song \u0111\xE3 gh\xE9p k\xEAnh LACP \u0111\u1ED3ng nh\u1EA5t hai \u0111\u1EA7u.";
    } else if (sharedMlagDomain) {
      status = "protected_redundancy";
      reason = "Hai Switch thu\u1ED9c c\xF9ng mi\u1EC1n MLAG/Stack.";
    } else if (bothStp) {
      status = "protected_redundancy";
      reason = "C\u1EA3 hai Switch \u0111\xE3 b\u1EADt STP/RSTP trong c\u1EA5u h\xECnh thi\u1EBFt b\u1ECB.";
    } else if (hasTextRedundancyHint(cablesBetween)) {
      status = "unverified";
      reason = "C\xF3 ghi ch\xFA RSTP/LACP b\u1EB1ng ch\u1EEF tr\xEAn c\xE1p nh\u01B0ng thi\u1EBFu c\u1EA5u h\xECnh LACP tr\xEAn c\u1ED5ng ho\u1EB7c ch\u1EBF \u0111\u1ED9 STP tr\xEAn Switch.";
    }
    loops.push({
      nodeIds: [idA, idB],
      cableIds: cablesBetween.map((c) => c.id),
      cycleLabels: [nodeA?.label || idA, nodeB?.label || idB],
      status,
      kind: "parallel_links",
      reason
    });
  }
  if (switchIds.size >= 3) {
    const visited = /* @__PURE__ */ new Set();
    const seenRingSignatures = /* @__PURE__ */ new Set();
    const dfs = (current, parentId, stack) => {
      visited.add(current);
      stack.push(current);
      const neighbors = adjSimple.get(current);
      if (neighbors) {
        for (const [nextId] of neighbors.entries()) {
          if (nextId === parentId) continue;
          const idxInStack = stack.indexOf(nextId);
          if (idxInStack !== -1) {
            const cycleNodeIds = stack.slice(idxInStack);
            if (cycleNodeIds.length >= 3) {
              const sig = [...cycleNodeIds].sort().join("|");
              if (!seenRingSignatures.has(sig)) {
                seenRingSignatures.add(sig);
                const ringCables = [];
                for (let i = 0; i < cycleNodeIds.length; i++) {
                  const u = cycleNodeIds[i];
                  const v = cycleNodeIds[(i + 1) % cycleNodeIds.length];
                  const hopCables = adjSimple.get(u)?.get(v) || [];
                  if (hopCables.length > 0) ringCables.push(hopCables[0]);
                }
                const allStp = cycleNodeIds.every((id) => {
                  const node = nodeMap.get(id);
                  const asset = node?.assetId ? project.assets[node.assetId] : void 0;
                  return hasStructuredStpEnabled(asset);
                });
                let status = "suspected_loop";
                let reason = "Ph\xE1t hi\u1EC7n m\u1EA1ch v\xF2ng gi\u1EEFa c\xE1c Switch m\xE0 ch\u01B0a c\u1EA5u h\xECnh STP/RSTP tr\xEAn t\u1EEBng Switch trong v\xF2ng.";
                if (allStp) {
                  status = "protected_redundancy";
                  reason = "T\u1EA5t c\u1EA3 Switch trong m\u1EA1ch v\xF2ng \u0111\xE3 b\u1EADt STP/RSTP.";
                } else if (hasTextRedundancyHint(ringCables)) {
                  status = "unverified";
                  reason = "C\xE1p c\xF3 ghi ch\xFA RSTP/STP b\u1EB1ng ch\u1EEF nh\u01B0ng thi\u1EBFu khai b\xE1o stpMode c\xF3 c\u1EA5u tr\xFAc tr\xEAn to\xE0n b\u1ED9 Switch.";
                }
                loops.push({
                  nodeIds: cycleNodeIds,
                  cableIds: ringCables.map((c) => c.id),
                  cycleLabels: cycleNodeIds.map((id) => nodeMap.get(id)?.label || id),
                  status,
                  kind: "ring_topology",
                  reason
                });
              }
            }
          } else if (!visited.has(nextId)) {
            dfs(nextId, current, stack);
          }
        }
      }
      stack.pop();
    };
    for (const swId of switchIds) {
      if (!visited.has(swId)) {
        dfs(swId, null, []);
      }
    }
  }
  return loops;
}
function runEngineeringAudit(project) {
  const issues = [];
  const { assets } = getActiveProjectAssets(project);
  const ipMap = /* @__PURE__ */ new Map();
  for (const a of assets) {
    const ip = (a.ipAddress || "").trim();
    if (!ip || ip === "0.0.0.0" || ip.toLowerCase() === "dhcp") continue;
    const list = ipMap.get(ip) || [];
    list.push(a.id);
    ipMap.set(ip, list);
  }
  for (const [ip, assetIds] of ipMap.entries()) {
    if (assetIds.length > 1) {
      const names = assetIds.map((id) => project.assets[id]?.name || id).join(", ");
      const firstNode = project.nodes.find((n) => n.assetId === assetIds[0]);
      issues.push({
        id: `dup_ip_${ip}`,
        severity: "error",
        category: "ip",
        title: `Tr\xF9ng \u0111\u1ECBa ch\u1EC9 IP: ${ip}`,
        description: `${assetIds.length} thi\u1EBFt b\u1ECB \u0111ang d\xF9ng chung IP ${ip}: ${names}.`,
        targetType: "node",
        targetId: firstNode?.id || ""
      });
    }
  }
  const portUseMap = /* @__PURE__ */ new Map();
  for (const c of project.cables) {
    if (c.sourcePortId && c.sourcePortId !== "Auto") {
      const key = `${c.sourceNodeId}::${c.sourcePortId}`;
      portUseMap.set(key, [...portUseMap.get(key) || [], c.id]);
    }
    if (c.targetPortId && c.targetPortId !== "Auto") {
      const key = `${c.targetNodeId}::${c.targetPortId}`;
      portUseMap.set(key, [...portUseMap.get(key) || [], c.id]);
    }
  }
  for (const [key, cableIds] of portUseMap.entries()) {
    if (cableIds.length > 1) {
      const [nodeId, portId] = key.split("::");
      const nodeLabel = project.nodes.find((n) => n.id === nodeId)?.label || nodeId;
      issues.push({
        id: `dup_port_${key}`,
        severity: "error",
        category: "port",
        title: `Xung \u0111\u1ED9t c\u1ED5ng ${portId} tr\xEAn ${nodeLabel}`,
        description: `${cableIds.length} d\xE2y c\xE1p \u0111ang \u0111\u1EA5u c\xF9ng v\xE0o c\u1ED5ng ${portId}.`,
        targetType: "edge",
        targetId: cableIds[0]
      });
    }
  }
  const attachedDataCableCountByNode = /* @__PURE__ */ new Map();
  for (const c of project.cables) {
    if (c.cableType === "POWER_AC") continue;
    attachedDataCableCountByNode.set(
      c.sourceNodeId,
      (attachedDataCableCountByNode.get(c.sourceNodeId) || 0) + 1
    );
    if (c.targetNodeId !== c.sourceNodeId) {
      attachedDataCableCountByNode.set(
        c.targetNodeId,
        (attachedDataCableCountByNode.get(c.targetNodeId) || 0) + 1
      );
    }
  }
  for (const [nodeId, attachedCount] of attachedDataCableCountByNode.entries()) {
    const node = project.nodes.find((n) => n.id === nodeId);
    const asset = node?.assetId ? project.assets[node.assetId] : void 0;
    if (!asset || !Array.isArray(asset.ports) || asset.ports.length === 0) continue;
    const dataPorts = asset.ports.filter((p) => getPortMediaFamily(p.type) !== "power");
    if (dataPorts.length > 0 && attachedCount > dataPorts.length) {
      issues.push({
        id: `port_capacity_exceeded_${nodeId}`,
        severity: "error",
        category: "port",
        title: `V\u01B0\u1EE3t s\u1ED1 c\u1ED5ng kh\u1EA3 d\u1EE5ng tr\xEAn ${node?.label || asset.name}`,
        description: `Thi\u1EBFt b\u1ECB \u0111ang \u0111\u1EA5u ${attachedCount} tuy\u1EBFn c\xE1p d\u1EEF li\u1EC7u nh\u01B0ng ch\u1EC9 khai b\xE1o ${dataPorts.length} c\u1ED5ng m\u1EA1ng.`,
        targetType: "node",
        targetId: nodeId
      });
    }
  }
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const clearAuditOccupation = (port) => port ? { ...port, status: "unlinked", connectedCableId: void 0, connectedTarget: void 0 } : port;
  for (const c of project.cables) {
    const srcNode = nodeMap.get(c.sourceNodeId);
    const tgtNode = nodeMap.get(c.targetNodeId);
    const srcAsset = srcNode?.assetId ? project.assets[srcNode.assetId] : void 0;
    const tgtAsset = tgtNode?.assetId ? project.assets[tgtNode.assetId] : void 0;
    const srcPort = srcAsset && c.sourcePortId && c.sourcePortId !== "Auto" ? srcAsset.ports.find((p) => p.id === c.sourcePortId || p.name === c.sourcePortId) : void 0;
    const tgtPort = tgtAsset && c.targetPortId && c.targetPortId !== "Auto" ? tgtAsset.ports.find((p) => p.id === c.targetPortId || p.name === c.targetPortId) : void 0;
    if (srcPort && tgtPort) {
      const compat = evaluatePortPairCompatibility(
        srcAsset,
        clearAuditOccupation(srcPort),
        tgtAsset,
        clearAuditOccupation(tgtPort)
      );
      if (compat.level === "error") {
        issues.push({
          id: `port_incompat_${c.id}`,
          severity: "error",
          category: "port",
          title: `C\u1ED5ng kh\xF4ng t\u01B0\u01A1ng th\xEDch tr\xEAn ${c.cableCode}`,
          description: compat.reasons[0] || `C\u1ED5ng ${srcPort.name} (${srcPort.type}) kh\xF4ng th\u1EC3 n\u1ED1i v\u1EDBi ${tgtPort.name} (${tgtPort.type}).`,
          targetType: "edge",
          targetId: c.id
        });
      } else if (compat.level === "warning") {
        issues.push({
          id: `port_speed_warn_${c.id}`,
          severity: "warning",
          category: "port",
          title: `Ch\xEAnh l\u1EC7ch chu\u1EA9n/t\u1ED1c \u0111\u1ED9 c\u1ED5ng tr\xEAn ${c.cableCode}`,
          description: compat.reasons[0] || `Ki\u1EC3m tra th\xF4ng s\u1ED1 c\u1ED5ng ${srcPort.name} \u2194 ${tgtPort.name}.`,
          targetType: "edge",
          targetId: c.id
        });
      }
    }
    const srcFamily = srcPort ? getPortMediaFamily(srcPort.type) : void 0;
    const tgtFamily = tgtPort ? getPortMediaFamily(tgtPort.type) : void 0;
    if (c.cableType === "POWER_AC") {
      if (srcFamily && srcFamily !== "power" || tgtFamily && tgtFamily !== "power") {
        issues.push({
          id: `media_power_mismatch_${c.id}`,
          severity: "error",
          category: "port",
          title: `Sai d\xE2y ngu\u1ED3n \u0111\u1EA5u c\u1ED5ng d\u1EEF li\u1EC7u (${c.cableCode})`,
          description: `D\xE2y ngu\u1ED3n AC (${c.cableCode}) \u0111ang g\u1EAFn v\xE0o c\u1ED5ng m\u1EA1ng/qu\u1EA3n tr\u1ECB kh\xF4ng ph\u1EA3i c\u1ED5ng ngu\u1ED3n.`,
          targetType: "edge",
          targetId: c.id
        });
      }
    } else if (c.cableType === "FIBER_SM_OS2" || c.cableType === "FIBER_MM_OM4") {
      if (srcFamily === "copper" || tgtFamily === "copper") {
        issues.push({
          id: `media_fiber_on_rj45_${c.id}`,
          severity: "error",
          category: "port",
          title: `\u0110\u1EA5u c\xE1p quang v\xE0o c\u1ED5ng RJ45 (${c.cableCode})`,
          description: `Tuy\u1EBFn c\xE1p quang ${c.cableCode} \u0111ang \u0111\u1EA5u v\xE0o c\u1ED5ng \u0111\u1ED3ng RJ45 (${srcPort?.name || tgtPort?.name}).`,
          targetType: "edge",
          targetId: c.id
        });
      }
    }
    const len = Number(c.lengthMeters) || 0;
    if ((c.cableType === "CAT6_UTP" || c.cableType === "CAT6A_STP") && len > 100) {
      issues.push({
        id: `copper_distance_${c.id}`,
        severity: "error",
        category: "connectivity",
        title: `V\u01B0\u1EE3t gi\u1EDBi h\u1EA1n 100m c\xE1p \u0111\u1ED3ng (${c.cableCode})`,
        description: `Tuy\u1EBFn ${c.cableCode} d\xE0i ${len}m v\u01B0\u1EE3t ng\u01B0\u1EE1ng t\u1ED1i \u0111a 100m chu\u1EA9n TIA-568 \u0111\u1ED1i v\u1EDBi c\xE1p xo\u1EAFn \u0111\xF4i.`,
        targetType: "edge",
        targetId: c.id
      });
    } else if (c.cableType === "CAT6_UTP" && (c.bandwidth === "10G" || c.bandwidth === "25G" || c.bandwidth === "40G" || c.bandwidth === "100G") && len > 55) {
      issues.push({
        id: `cat6_10g_distance_${c.id}`,
        severity: "warning",
        category: "connectivity",
        title: `CAT6 UTP ch\u1EA1y ${c.bandwidth} v\u01B0\u1EE3t 55m (${c.cableCode})`,
        description: `Tuy\u1EBFn ${c.cableCode} d\xE0i ${len}m d\xF9ng CAT6_UTP \u1EDF t\u1ED1c \u0111\u1ED9 ${c.bandwidth} v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n 55m chu\u1EA9n TIA-568-C.2 / IEEE 802.3an; n\xEAn n\xE2ng c\u1EA5p l\xEAn CAT6A_STP ho\u1EB7c c\xE1p quang.`,
        targetType: "edge",
        targetId: c.id
      });
    } else if (c.cableType === "DAC_10G" && len > 7) {
      issues.push({
        id: `dac_distance_${c.id}`,
        severity: "warning",
        category: "connectivity",
        title: `C\xE1p DAC v\u01B0\u1EE3t 7m (${c.cableCode})`,
        description: `Tuy\u1EBFn DAC ${c.cableCode} d\xE0i ${len}m v\u01B0\u1EE3t chu\u1EA9n th\u1EE5 \u0111\u1ED9ng 7m; c\xE2n nh\u1EAFc chuy\u1EC3n sang c\xE1p quang ho\u1EB7c AOC.`,
        targetType: "edge",
        targetId: c.id
      });
    } else if (c.cableType === "FIBER_SM_OS2" || c.cableType === "FIBER_MM_OM4") {
      if (c.cableType === "FIBER_MM_OM4" && len > 400 && (c.bandwidth === "10G" || c.bandwidth === "25G" || c.bandwidth === "40G" || c.bandwidth === "100G")) {
        issues.push({
          id: `om4_distance_${c.id}`,
          severity: "warning",
          category: "connectivity",
          title: `Quang OM4 v\u01B0\u1EE3t t\u1EA7m 400m (${c.cableCode})`,
          description: `Tuy\u1EBFn OM4 ${c.cableCode} d\xE0i ${len}m \u1EDF t\u1ED1c \u0111\u1ED9 ${c.bandwidth} v\u01B0\u1EE3t khuy\u1EBFn ngh\u1ECB 400m; c\xE2n nh\u1EAFc d\xF9ng quang Single-mode OS2.`,
          targetType: "edge",
          targetId: c.id
        });
      }
      const opticalBudget = computeOpticalLinkBudget({
        cableType: c.cableType,
        lengthMeters: len,
        connectorCount: c.fiberConnectors,
        spliceCount: c.fiberSplices,
        transceiverBudgetDb: c.transceiverBudgetDb
      });
      if (opticalBudget.status === "exceeded") {
        issues.push({
          id: `optical_budget_exceeded_${c.id}`,
          severity: "error",
          category: "connectivity",
          title: `V\u01B0\u1EE3t qu\u1EF9 suy hao quang (${c.cableCode})`,
          description: `T\u1ED5ng suy hao ${opticalBudget.totalLossDb} dB v\u01B0\u1EE3t ng\u01B0\u1EE1ng thu ph\xE1t ${opticalBudget.transceiverBudgetDb} dB (\xE2m ${Math.abs(opticalBudget.marginDb)} dB).`,
          targetType: "edge",
          targetId: c.id
        });
      } else if (opticalBudget.status === "marginal") {
        issues.push({
          id: `optical_budget_marginal_${c.id}`,
          severity: "warning",
          category: "connectivity",
          title: `Suy hao quang s\xE1t ng\u01B0\u1EE1ng (${c.cableCode})`,
          description: `Qu\u1EF9 d\u1EF1 ph\xF2ng quang tr\xEAn ${c.cableCode} ch\u1EC9 c\xF2n +${opticalBudget.marginDb} dB (${opticalBudget.totalLossDb}/${opticalBudget.transceiverBudgetDb} dB).`,
          targetType: "edge",
          targetId: c.id
        });
      }
    }
    if (c.cableType === "POWER_AC") continue;
    if (srcAsset && tgtAsset && srcAsset.vlan && tgtAsset.vlan) {
      const srcVlans = srcAsset.vlan.split(",").map((v) => v.trim()).filter(Boolean);
      const tgtVlans = tgtAsset.vlan.split(",").map((v) => v.trim()).filter(Boolean);
      const hasOverlap = srcVlans.some((v) => tgtVlans.includes(v));
      if (!hasOverlap && srcVlans.length === 1 && tgtVlans.length === 1) {
        issues.push({
          id: `vlan_mismatch_${c.id}`,
          severity: "warning",
          category: "vlan",
          title: `L\u1EC7ch VLAN tr\xEAn tuy\u1EBFn ${c.cableCode}`,
          description: `${srcAsset.name} (VLAN ${srcAsset.vlan}) n\u1ED1i v\u1EDBi ${tgtAsset.name} (VLAN ${tgtAsset.vlan}) kh\xF4ng tr\xF9ng VLAN.`,
          targetType: "edge",
          targetId: c.id
        });
      }
    }
  }
  const connectedNodeIds = /* @__PURE__ */ new Set();
  project.cables.forEach((c) => {
    connectedNodeIds.add(c.sourceNodeId);
    connectedNodeIds.add(c.targetNodeId);
  });
  for (const node of project.nodes) {
    if (node.type === "rack" || node.type === "text" || node.type === "zone" || node.type === "legend") continue;
    if (!connectedNodeIds.has(node.id)) {
      issues.push({
        id: `unconnected_${node.id}`,
        severity: "warning",
        category: "connectivity",
        title: `Thi\u1EBFt b\u1ECB ch\u01B0a \u0111\u1EA5u c\xE1p: ${node.label}`,
        description: `N\xFAt ${node.label} ch\u01B0a c\xF3 k\u1EBFt n\u1ED1i c\xE1p n\xE0o tr\xEAn s\u01A1 \u0111\u1ED3.`,
        targetType: "node",
        targetId: node.id
      });
    }
  }
  for (const rack of project.racks) {
    const stats = getRackStatistics(rack, project.assets);
    if (stats.overflowItems.length > 0) {
      issues.push({
        id: `rack_overflow_${rack.id}`,
        severity: "error",
        category: "rack",
        title: `V\u01B0\u1EE3t chi\u1EC1u cao U t\u1EA1i ${rack.name}`,
        description: `${stats.overflowItems.length} thi\u1EBFt b\u1ECB v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n ${rack.totalUnits}U c\u1EE7a t\u1EE7.`,
        targetType: "rack",
        targetId: rack.id
      });
    }
    if (stats.isOverweight) {
      issues.push({
        id: `rack_weight_${rack.id}`,
        severity: "error",
        category: "rack",
        title: `Qu\xE1 t\u1EA3i tr\u1ECDng t\u1EA1i ${rack.name}`,
        description: `T\u1ED5ng t\u1EA3i ${stats.totalWeightKg.toFixed(1)} kg v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n ${stats.maxLoadKg} kg.`,
        targetType: "rack",
        targetId: rack.id
      });
    }
  }
  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  const rackMap = new Map(project.racks.map((r) => [r.id, r]));
  const firstNodeByAssetId = /* @__PURE__ */ new Map();
  for (const n of project.nodes) {
    if (n.assetId && !firstNodeByAssetId.has(n.assetId)) {
      firstNodeByAssetId.set(n.assetId, n);
    }
  }
  const powerAdjByAssetId = /* @__PURE__ */ new Map();
  for (const c of project.cables) {
    if (c.cableType !== "POWER_AC") continue;
    const srcA = nodeMap.get(c.sourceNodeId)?.assetId;
    const tgtA = nodeMap.get(c.targetNodeId)?.assetId;
    if (!srcA || !tgtA || srcA === tgtA) continue;
    if (!powerAdjByAssetId.has(srcA)) powerAdjByAssetId.set(srcA, /* @__PURE__ */ new Set());
    if (!powerAdjByAssetId.has(tgtA)) powerAdjByAssetId.set(tgtA, /* @__PURE__ */ new Set());
    powerAdjByAssetId.get(srcA).add(tgtA);
    powerAdjByAssetId.get(tgtA).add(srcA);
  }
  const fedUpsIdsByAssetId = /* @__PURE__ */ new Map();
  const linkFedUps = (assetId, upsId) => {
    if (!fedUpsIdsByAssetId.has(assetId)) fedUpsIdsByAssetId.set(assetId, /* @__PURE__ */ new Set());
    fedUpsIdsByAssetId.get(assetId).add(upsId);
  };
  for (const a of assets) {
    if (a.category === "ups") continue;
    if (a.fedByUpsId && project.assets[a.fedByUpsId]?.category === "ups") {
      linkFedUps(a.id, a.fedByUpsId);
    } else if (a.fedByPduId) {
      const pdu = project.assets[a.fedByPduId];
      if (pdu?.fedByUpsId && project.assets[pdu.fedByUpsId]?.category === "ups") {
        linkFedUps(a.id, pdu.fedByUpsId);
      }
    }
  }
  const upsAssets = assets.filter((a) => a.category === "ups");
  for (const ups of upsAssets) {
    const seen = /* @__PURE__ */ new Set([ups.id]);
    const queue = [ups.id];
    while (queue.length > 0) {
      const currId = queue.shift();
      const neighbors = powerAdjByAssetId.get(currId);
      if (!neighbors) continue;
      for (const nextId of neighbors) {
        if (seen.has(nextId)) continue;
        seen.add(nextId);
        const nextAsset = project.assets[nextId];
        if (!nextAsset || nextAsset.category === "ups") continue;
        linkFedUps(nextId, ups.id);
        if (nextAsset.category === "pdu" || nextAsset.category === "electrical_panel") {
          queue.push(nextId);
        }
      }
    }
  }
  const resolveDomainInfo = (asset) => {
    const explicit = (asset.upsSpecs?.powerDomain || asset.powerDomain || "").trim();
    if (explicit) {
      return { id: `domain:${explicit}`, label: `Mi\u1EC1n \u0111i\u1EC7n: ${explicit}` };
    }
    if (asset.rackId) {
      const rackName = rackMap.get(asset.rackId)?.name || asset.rackId;
      return { id: `rack:${asset.rackId}`, label: rackName };
    }
    const fId = asset.floorId || firstNodeByAssetId.get(asset.id)?.floorId;
    if (fId) {
      const flrName = floorMap.get(fId)?.name || fId;
      return { id: `floor:${fId}`, label: flrName };
    }
    return { id: "default", label: "M\u1EB7c \u0111\u1ECBnh (To\xE0n s\u01A1 \u0111\u1ED3)" };
  };
  const domainBuckets = /* @__PURE__ */ new Map();
  const ensureBucket = (domainId, domainLabel) => {
    let b = domainBuckets.get(domainId);
    if (!b) {
      b = {
        domainId,
        domainLabel,
        upsAssets: [],
        upsActiveWattsList: [],
        installedCapacityWatts: 0,
        loadWatts: 0,
        deviceCount: 0,
        firstTargetNodeId: ""
      };
      domainBuckets.set(domainId, b);
    }
    return b;
  };
  const upsDomainByUpsId = /* @__PURE__ */ new Map();
  const floorDomainsWithUps = /* @__PURE__ */ new Set();
  const rackDomainsWithUps = /* @__PURE__ */ new Set();
  for (const ups of upsAssets) {
    const dom = resolveDomainInfo(ups);
    upsDomainByUpsId.set(ups.id, dom);
    if (dom.id.startsWith("floor:")) floorDomainsWithUps.add(dom.id);
    if (dom.id.startsWith("rack:")) rackDomainsWithUps.add(dom.id);
    const firstNode = firstNodeByAssetId.get(ups.id);
    const resolvedPower = resolveUpsActiveWatts(ups);
    const bucket = ensureBucket(dom.id, dom.label);
    bucket.upsAssets.push(ups);
    bucket.upsActiveWattsList.push(resolvedPower.activeWatts);
    bucket.installedCapacityWatts += resolvedPower.activeWatts;
    if (!bucket.firstTargetNodeId && firstNode?.id) {
      bucket.firstTargetNodeId = firstNode.id;
    }
    if (resolvedPower.hasInvalidSpecs) {
      issues.push({
        id: `ups_invalid_specs_${ups.id}`,
        severity: "warning",
        category: "power",
        title: `Th\xF4ng s\u1ED1 c\xF4ng su\u1EA5t UPS kh\xF4ng nh\u1EA5t qu\xE1n: ${ups.name}`,
        description: `${resolvedPower.invalidReason}. H\u1EC7 th\u1ED1ng s\u1EED d\u1EE5ng ${resolvedPower.activeWatts}W (S\xD7PF) \u0111\u1EC3 ki\u1EC3m tra an to\xE0n.`,
        targetType: "node",
        targetId: firstNode?.id || ""
      });
    }
    if (resolvedPower.activeWatts <= 0) {
      issues.push({
        id: `ups_missing_capacity_${ups.id}`,
        severity: "warning",
        category: "power",
        title: `UPS ch\u01B0a khai b\xE1o c\xF4ng su\u1EA5t \u0111\u1ECBnh m\u1EE9c: ${ups.name}`,
        description: `UPS "${ups.name}" \u0111ang c\xF3 c\xF4ng su\u1EA5t 0W n\xEAn kh\xF4ng \u0111\u01B0\u1EE3c t\xEDnh v\xE0o kh\u1EA3 n\u0103ng c\u1EA5p t\u1EA3i d\u1EF1 ph\xF2ng.`,
        targetType: "node",
        targetId: firstNode?.id || ""
      });
    }
    const upsSpecs = ups.upsSpecs;
    if (!(upsSpecs && upsSpecs.batteryAh > 0 && upsSpecs.batteryVoltageV > 0 && upsSpecs.batteryCount > 0)) {
      issues.push({
        id: `ups_missing_battery_specs_${ups.id}`,
        severity: "warning",
        category: "power",
        title: `UPS ch\u01B0a khai b\xE1o th\xF4ng s\u1ED1 \u1EAFc quy: ${ups.name}`,
        description: `C\u1EA7n nh\u1EADp dung l\u01B0\u1EE3ng (Ah), \u0111i\u1EC7n \xE1p (V) v\xE0 s\u1ED1 b\xECnh \u1EAFc quy cho UPS "${ups.name}" \u0111\u1EC3 t\xEDnh ch\xEDnh x\xE1c th\u1EDDi gian l\u01B0u \u0111i\u1EC7n.`,
        targetType: "node",
        targetId: firstNode?.id || ""
      });
    }
  }
  let totalPowerWatts = 0;
  for (const a of assets) {
    if (a.category === "ups") continue;
    const w = typeof a.powerWatts === "number" && Number.isFinite(a.powerWatts) ? Math.max(0, a.powerWatts) : 0;
    totalPowerWatts += w;
    let dom;
    const feederUpsIds = fedUpsIdsByAssetId.get(a.id);
    if (feederUpsIds && feederUpsIds.size > 0) {
      const primaryUpsId = Array.from(feederUpsIds)[0];
      dom = upsDomainByUpsId.get(primaryUpsId);
    }
    if (!dom) {
      const explicitDom = (a.powerDomain || "").trim();
      if (explicitDom) {
        dom = { id: `domain:${explicitDom}`, label: `Mi\u1EC1n \u0111i\u1EC7n: ${explicitDom}` };
      } else if (a.rackId && rackDomainsWithUps.has(`rack:${a.rackId}`)) {
        dom = {
          id: `rack:${a.rackId}`,
          label: rackMap.get(a.rackId)?.name || a.rackId
        };
      } else {
        const fId = a.floorId || firstNodeByAssetId.get(a.id)?.floorId || (a.rackId ? rackMap.get(a.rackId)?.floorId : void 0);
        if (fId && floorDomainsWithUps.has(`floor:${fId}`)) {
          dom = { id: `floor:${fId}`, label: floorMap.get(fId)?.name || fId };
        } else if (domainBuckets.has("default")) {
          dom = { id: "default", label: "M\u1EB7c \u0111\u1ECBnh (To\xE0n s\u01A1 \u0111\u1ED3)" };
        } else {
          dom = resolveDomainInfo(a);
        }
      }
    }
    const bucket = ensureBucket(dom.id, dom.label);
    bucket.loadWatts += w;
    bucket.deviceCount += 1;
    if (!bucket.firstTargetNodeId) {
      const fn = firstNodeByAssetId.get(a.id);
      if (fn?.id) bucket.firstTargetNodeId = fn.id;
    }
  }
  let upsCapacityWatts = 0;
  const activeDomainRuntimes = [];
  const powerDomains = [];
  for (const bucket of domainBuckets.values()) {
    const hasNPlus1 = bucket.upsAssets.length >= 2 && bucket.upsAssets.some((u) => u.upsSpecs?.redundancyMode === "n_plus_1");
    const hasParallel = bucket.upsAssets.length >= 2 && bucket.upsAssets.some((u) => u.upsSpecs?.redundancyMode === "parallel");
    const redundancyMode = hasNPlus1 ? "n_plus_1" : hasParallel ? "parallel" : "standalone";
    let effectiveCapacityWatts = bucket.installedCapacityWatts;
    if (redundancyMode === "n_plus_1") {
      const maxSingle = Math.max(0, ...bucket.upsActiveWattsList);
      effectiveCapacityWatts = Math.max(0, bucket.installedCapacityWatts - maxSingle);
    }
    upsCapacityWatts += effectiveCapacityWatts;
    let domainTotalRawWh = 0;
    let effWeighted = 0;
    let dodWeighted = 0;
    let batteryBankCount = 0;
    let singleUpsSpecs;
    for (const u of bucket.upsAssets) {
      const sp = u.upsSpecs;
      if (sp && sp.batteryAh > 0 && sp.batteryVoltageV > 0 && sp.batteryCount > 0) {
        const rawWh = sp.batteryAh * sp.batteryVoltageV * sp.batteryCount;
        domainTotalRawWh += rawWh;
        effWeighted += rawWh * (sp.inverterEfficiency ?? 0.85);
        dodWeighted += rawWh * (sp.dodFactor ?? 0.8);
        batteryBankCount += 1;
        singleUpsSpecs = sp;
      }
    }
    let domainRuntimeMinutes = 0;
    if (bucket.loadWatts > 0 && domainTotalRawWh > 0) {
      if (batteryBankCount === 1 && singleUpsSpecs) {
        domainRuntimeMinutes = computeUpsBatteryRuntime({
          totalLoadWatts: bucket.loadWatts,
          batteryAh: singleUpsSpecs.batteryAh,
          batteryVoltageV: singleUpsSpecs.batteryVoltageV,
          batteryCount: singleUpsSpecs.batteryCount,
          inverterEfficiency: singleUpsSpecs.inverterEfficiency,
          dodFactor: singleUpsSpecs.dodFactor
        }).runtimeMinutes;
      } else {
        domainRuntimeMinutes = computeUpsBatteryRuntime({
          totalLoadWatts: bucket.loadWatts,
          batteryAh: domainTotalRawWh / 12,
          batteryVoltageV: 12,
          batteryCount: 1,
          inverterEfficiency: effWeighted / domainTotalRawWh,
          dodFactor: dodWeighted / domainTotalRawWh
        }).runtimeMinutes;
      }
      if (domainRuntimeMinutes > 0) {
        activeDomainRuntimes.push(domainRuntimeMinutes);
      }
    }
    const utilizationPct = effectiveCapacityWatts > 0 ? Math.round(bucket.loadWatts / effectiveCapacityWatts * 100) : null;
    let domainStatus = "adequate";
    if (bucket.upsAssets.length === 0) {
      domainStatus = "no_ups";
    } else if (bucket.loadWatts === 0) {
      domainStatus = "idle";
    } else if (effectiveCapacityWatts > 0 && bucket.loadWatts > effectiveCapacityWatts) {
      domainStatus = "overload";
    } else if (effectiveCapacityWatts > 0 && bucket.loadWatts > effectiveCapacityWatts * 0.85) {
      domainStatus = "warning";
    }
    if (bucket.upsAssets.length > 0 && effectiveCapacityWatts > 0 && bucket.loadWatts > effectiveCapacityWatts * 0.85) {
      const isOverload = bucket.loadWatts > effectiveCapacityWatts;
      const scopeHint = bucket.domainId === "default" ? "" : ` [${bucket.domainLabel}]`;
      issues.push({
        id: `ups_overload_${bucket.domainId}`,
        severity: isOverload ? "error" : "warning",
        category: "power",
        title: isOverload ? `Qu\xE1 t\u1EA3i c\xF4ng su\u1EA5t UPS${scopeHint}` : `T\u1EA3i UPS v\u01B0\u1EE3t ng\u01B0\u1EE1ng an to\xE0n 85%${scopeHint}`,
        description: `Ph\u1EE5 t\u1EA3i trong mi\u1EC1n ${bucket.domainLabel} \u0111\u1EA1t ${bucket.loadWatts}W v\u01B0\u1EE3t ${isOverload ? "c\xF4ng su\u1EA5t kh\u1EA3 d\u1EE5ng" : "ng\u01B0\u1EE1ng 85%"} (${effectiveCapacityWatts}W${redundancyMode !== "standalone" ? ` \xB7 d\u1EF1 ph\xF2ng ${redundancyMode.toUpperCase()}` : ""}).`,
        targetType: bucket.firstTargetNodeId ? "node" : "rack",
        targetId: bucket.firstTargetNodeId || project.racks[0]?.id || ""
      });
    }
    if (bucket.upsAssets.length > 0 || bucket.loadWatts > 0) {
      powerDomains.push({
        domainId: bucket.domainId,
        domainLabel: bucket.domainLabel,
        upsAssetIds: bucket.upsAssets.map((u) => u.id),
        upsNames: bucket.upsAssets.map((u) => u.name),
        installedCapacityWatts: bucket.installedCapacityWatts,
        effectiveCapacityWatts,
        redundancyMode,
        loadWatts: bucket.loadWatts,
        deviceCount: bucket.deviceCount,
        utilizationPct,
        runtimeMinutes: domainRuntimeMinutes,
        status: domainStatus
      });
    }
  }
  const poeSummary = computeProjectPoeSummary(project);
  const totalPoeWattsEstimate = poeSummary.totalPoeWatts;
  if (poeSummary.status === "overload") {
    const primaryPse = poeSummary.pseDevices[0];
    issues.push({
      id: "poe_budget_overload",
      severity: "error",
      category: "power",
      title: "Qu\xE1 t\u1EA3i ng\xE2n s\xE1ch ngu\u1ED3n PoE",
      description: `T\u1ED5ng ti\xEAu th\u1EE5 PoE (${poeSummary.totalPoeWatts}W t\u1EEB ${poeSummary.poweredDeviceCount} thi\u1EBFt b\u1ECB) v\u01B0\u1EE3t ng\xE2n s\xE1ch PSE kh\u1EA3 d\u1EE5ng (${poeSummary.totalPoeBudgetWatts}W).`,
      targetType: "node",
      targetId: primaryPse?.nodeId || ""
    });
  } else if (poeSummary.status === "no_pse") {
    issues.push({
      id: "poe_missing_pse",
      severity: "warning",
      category: "power",
      title: "Ch\u01B0a c\xF3 thi\u1EBFt b\u1ECB c\u1EA5p ngu\u1ED3n PoE (Switch/NVR)",
      description: `D\u1EF1 \xE1n c\xF3 ${poeSummary.poweredDeviceCount} thi\u1EBFt b\u1ECB d\xF9ng ngu\u1ED3n PoE (${poeSummary.totalPoeWatts}W) nh\u01B0ng ch\u01B0a khai b\xE1o Switch PoE ho\u1EB7c NVR PoE.`,
      targetType: "node",
      targetId: poeSummary.devices[0]?.nodeId || ""
    });
  }
  const switchPoeBreakdown = computeSwitchPoeBreakdown(project);
  for (const sw of switchPoeBreakdown.switches) {
    if (sw.status === "overload") {
      issues.push({
        id: `poe_switch_overload_${sw.assetId}`,
        severity: "error",
        category: "power",
        title: `Qu\xE1 t\u1EA3i PoE tr\xEAn ${sw.name}`,
        description: `${sw.name} \u0111ang c\u1EA5p ${sw.consumedWatts}W cho ${sw.connectedPds.length} thi\u1EBFt b\u1ECB PoE, v\u01B0\u1EE3t ng\xE2n s\xE1ch ${sw.budgetWatts}W.`,
        targetType: "node",
        targetId: sw.nodeId || ""
      });
    } else if (sw.status === "warning") {
      issues.push({
        id: `poe_switch_warning_${sw.assetId}`,
        severity: "warning",
        category: "power",
        title: `PoE g\u1EA7n ng\u01B0\u1EE1ng t\u1EA3i tr\xEAn ${sw.name} (${sw.utilizationPct}%)`,
        description: `${sw.name} \u0111ang d\xF9ng ${sw.consumedWatts}W/${sw.budgetWatts}W (${sw.utilizationPct}%).`,
        targetType: "node",
        targetId: sw.nodeId || ""
      });
    }
  }
  const subnets = project.subnets || [];
  const vlans = project.vlans || [];
  const validSubnets = [];
  for (const sub of subnets) {
    const parsed = parseCidrRange(sub.cidr);
    if (!parsed) {
      issues.push({
        id: `invalid_cidr_${sub.id}`,
        severity: "error",
        category: "ip",
        title: `CIDR kh\xF4ng h\u1EE3p l\u1EC7: ${sub.cidr}`,
        description: `Subnet "${sub.name}" c\xF3 \u0111\u1ECBnh d\u1EA1ng CIDR kh\xF4ng h\u1EE3p l\u1EC7 (v\xED d\u1EE5 \u0111\xFAng: 10.10.20.0/24).`,
        targetType: "node",
        targetId: ""
      });
    } else {
      validSubnets.push({ spec: sub, range: parsed });
    }
  }
  for (let i = 0; i < validSubnets.length; i++) {
    for (let j = i + 1; j < validSubnets.length; j++) {
      if (doCidrsOverlap(validSubnets[i].spec.cidr, validSubnets[j].spec.cidr)) {
        issues.push({
          id: `overlap_cidr_${validSubnets[i].spec.id}_${validSubnets[j].spec.id}`,
          severity: "error",
          category: "ip",
          title: `Ch\u1ED3ng d\u1EA3i Subnet: ${validSubnets[i].spec.cidr} \u2194 ${validSubnets[j].spec.cidr}`,
          description: `Hai Subnet "${validSubnets[i].spec.name}" v\xE0 "${validSubnets[j].spec.name}" c\xF3 d\u1EA3i \u0111\u1ECBa ch\u1EC9 IP tr\xF9ng l\u1EB7p.`,
          targetType: "node",
          targetId: ""
        });
      }
    }
  }
  if (validSubnets.length > 0) {
    for (const a of assets) {
      const ip = (a.ipAddress || "").trim();
      if (!ip || ip === "0.0.0.0" || ip.toLowerCase() === "dhcp" || parseIpv4ToInt(ip) === null) continue;
      const matchingSubnet = validSubnets.find((s) => isIpInCidr(ip, s.spec.cidr));
      const firstNode = project.nodes.find((n) => n.assetId === a.id);
      if (!matchingSubnet) {
        issues.push({
          id: `ip_outside_subnet_${a.id}`,
          severity: "warning",
          category: "ip",
          title: `IP ngo\xE0i danh b\u1EA1 Subnet: ${a.name} (${ip})`,
          description: `Thi\u1EBFt b\u1ECB ${a.name} c\xF3 IP ${ip} kh\xF4ng thu\u1ED9c b\u1EA5t k\u1EF3 d\u1EA3i CIDR n\xE0o \u0111\xE3 khai b\xE1o trong Danh b\u1EA1 Subnet.`,
          targetType: "node",
          targetId: firstNode?.id || ""
        });
      } else if (matchingSubnet.spec.vlanId !== void 0 && a.vlan) {
        const assetVlanNums = a.vlan.split(",").map((v) => Number(v.trim())).filter((n) => Number.isFinite(n) && n > 0);
        if (assetVlanNums.length === 1 && assetVlanNums[0] !== matchingSubnet.spec.vlanId) {
          issues.push({
            id: `ip_vlan_subnet_mismatch_${a.id}`,
            severity: "error",
            category: "vlan",
            title: `L\u1EC7ch Subnet\u2013VLAN: ${a.name}`,
            description: `IP ${ip} thu\u1ED9c Subnet "${matchingSubnet.spec.name}" (VLAN ${matchingSubnet.spec.vlanId}) nh\u01B0ng thi\u1EBFt b\u1ECB g\xE1n VLAN ${assetVlanNums[0]}.`,
            targetType: "node",
            targetId: firstNode?.id || ""
          });
        }
      }
    }
  }
  if (vlans.length > 0) {
    const declaredVlanSet = new Set(vlans.map((v) => String(v.vlanId)));
    for (const a of assets) {
      const rawVlans = (a.vlan || "").split(",").map((v) => v.trim()).filter(Boolean);
      const undeclared = rawVlans.filter((v) => /^\d+$/.test(v) && !declaredVlanSet.has(v));
      if (undeclared.length > 0) {
        const firstNode = project.nodes.find((n) => n.assetId === a.id);
        issues.push({
          id: `undeclared_vlan_${a.id}`,
          severity: "warning",
          category: "vlan",
          title: `VLAN ch\u01B0a khai b\xE1o: VLAN ${undeclared.join(", ")} (${a.name})`,
          description: `Thi\u1EBFt b\u1ECB ${a.name} s\u1EED d\u1EE5ng VLAN ${undeclared.join(", ")} ch\u01B0a c\xF3 trong Danh b\u1EA1 VLAN c\u1EE7a d\u1EF1 \xE1n.`,
          targetType: "node",
          targetId: firstNode?.id || ""
        });
      }
    }
  }
  const l2Loops = detectL2SwitchingLoops(project);
  for (const loop of l2Loops) {
    if (loop.status === "protected_redundancy") continue;
    const isSuspected = loop.status === "suspected_loop";
    issues.push({
      id: `l2_loop_${loop.kind}_${loop.nodeIds.join("_")}`,
      severity: isSuspected ? "error" : "warning",
      category: "connectivity",
      title: isSuspected ? `V\xF2ng l\u1EB7p L2 ch\u01B0a c\xF3 ch\u1ED1ng l\u1EB7p: ${loop.cycleLabels.join(" \u2194 ")}` : `Ch\u01B0a x\xE1c minh ch\u1ED1ng l\u1EB7p L2 (ch\u1EC9 c\xF3 ghi ch\xFA ch\u1EEF): ${loop.cycleLabels.join(" \u2194 ")}`,
      description: loop.reason,
      targetType: "node",
      targetId: loop.nodeIds[0] || ""
    });
  }
  const estimatedCurrentAmps220V = Number((totalPowerWatts / (220 * 0.85)).toFixed(1));
  const estimatedUpsRuntimeMinutes = activeDomainRuntimes.length > 0 ? Math.min(...activeDomainRuntimes) : 0;
  const resolveCheckFromIssues = (domain, label, checkedCount, insufficientDetail, matchedIssues, passedDetail) => {
    if (checkedCount <= 0 && matchedIssues.length === 0) {
      return { domain, label, status: "insufficient_data", detail: insufficientDetail, checkedCount: 0 };
    }
    const errCount = matchedIssues.filter((i) => i.severity === "error").length;
    const warnCount = matchedIssues.filter((i) => i.severity === "warning").length;
    if (errCount > 0) {
      return {
        domain,
        label,
        status: "error",
        detail: `${errCount} l\u1ED7i nghi\xEAm tr\u1ECDng${warnCount > 0 ? `, ${warnCount} c\u1EA3nh b\xE1o` : ""}`,
        checkedCount
      };
    }
    if (warnCount > 0) {
      return {
        domain,
        label,
        status: "warning",
        detail: `${warnCount} c\u1EA3nh b\xE1o c\u1EA7n ki\u1EC3m tra`,
        checkedCount
      };
    }
    return { domain, label, status: "passed", detail: passedDetail, checkedCount };
  };
  const staticIpAssetCount = assets.filter((a) => {
    const ip = (a.ipAddress || "").trim();
    return Boolean(ip && ip !== "0.0.0.0" && ip.toLowerCase() !== "dhcp");
  }).length;
  const resolvedPortCheckCount = project.cables.filter(
    (c) => c.cableType !== "POWER_AC" && (c.sourcePortId && c.sourcePortId !== "Auto" || c.targetPortId && c.targetPortId !== "Auto")
  ).length + Array.from(attachedDataCableCountByNode.keys()).filter((nodeId) => {
    const n = nodeMap.get(nodeId);
    const a = n?.assetId ? project.assets[n.assetId] : void 0;
    return Boolean(a && a.ports.some((p) => getPortMediaFamily(p.type) !== "power"));
  }).length;
  const vlanPairCount = vlans.length + project.cables.filter((c) => {
    if (c.cableType === "POWER_AC") return false;
    const sa = nodeMap.get(c.sourceNodeId)?.assetId ? project.assets[nodeMap.get(c.sourceNodeId).assetId] : void 0;
    const ta = nodeMap.get(c.targetNodeId)?.assetId ? project.assets[nodeMap.get(c.targetNodeId).assetId] : void 0;
    return Boolean(sa?.vlan && ta?.vlan);
  }).length;
  const measuredDistanceCables = project.cables.filter(
    (c) => c.cableType !== "POWER_AC" && (Number(c.lengthMeters) || 0) > 0
  ).length;
  const fiberMeasuredCables = project.cables.filter(
    (c) => (c.cableType === "FIBER_SM_OS2" || c.cableType === "FIBER_MM_OM4") && ((Number(c.lengthMeters) || 0) > 0 || c.fiberConnectors !== void 0 || c.fiberSplices !== void 0)
  ).length;
  const interSwitchLinkCount = project.cables.filter((c) => {
    if (c.cableType === "POWER_AC") return false;
    const sa = nodeMap.get(c.sourceNodeId)?.assetId ? project.assets[nodeMap.get(c.sourceNodeId).assetId] : void 0;
    const ta = nodeMap.get(c.targetNodeId)?.assetId ? project.assets[nodeMap.get(c.targetNodeId).assetId] : void 0;
    const isSw = (cat) => cat === "switch" || cat === "core_switch";
    return isSw(sa?.category) && isSw(ta?.category);
  }).length;
  const checks = [
    resolveCheckFromIssues(
      "ip_plan",
      "Quy ho\u1EA1ch IP & Subnet",
      staticIpAssetCount + subnets.length,
      "Ch\u01B0a khai b\xE1o IP t\u0129nh ho\u1EB7c Subnet",
      issues.filter((i) => i.category === "ip"),
      `\u0110\xE3 ki\u1EC3m ${staticIpAssetCount} IP t\u0129nh`
    ),
    resolveCheckFromIssues(
      "ports",
      "C\u1ED5ng k\u1EBFt n\u1ED1i & Dung l\u01B0\u1EE3ng c\u1ED5ng",
      resolvedPortCheckCount,
      "C\xE1c tuy\u1EBFn c\xE1p \u0111ang \u1EDF ch\u1EBF \u0111\u1ED9 c\u1ED5ng Auto v\xE0 thi\u1EBFu c\u1EA5u h\xECnh c\u1ED5ng",
      issues.filter((i) => i.category === "port"),
      `Kh\xF4ng tr\xF9ng c\u1ED5ng hay v\u01B0\u1EE3t s\u1ED1 c\u1ED5ng`
    ),
    resolveCheckFromIssues(
      "vlan",
      "Ph\xE2n \u0111o\u1EA1n VLAN",
      vlanPairCount,
      "Ch\u01B0a g\xE1n VLAN cho thi\u1EBFt b\u1ECB ho\u1EB7c danh b\u1EA1 VLAN",
      issues.filter((i) => i.category === "vlan"),
      `VLAN \u0111\u1ED3ng b\u1ED9 gi\u1EEFa thi\u1EBFt b\u1ECB & tuy\u1EBFn c\xE1p`
    ),
    resolveCheckFromIssues(
      "rack",
      "Kh\xF4ng gian U & T\u1EA3i tr\u1ECDng Rack",
      project.racks.length,
      "D\u1EF1 \xE1n ch\u01B0a c\xF3 t\u1EE7 Rack",
      issues.filter((i) => i.category === "rack"),
      `\u0110\u1EA1t tr\xEAn ${project.racks.length} t\u1EE7 Rack`
    ),
    resolveCheckFromIssues(
      "poe",
      "Ng\xE2n s\xE1ch ngu\u1ED3n PoE",
      poeSummary.poweredDeviceCount + poeSummary.pseDevices.length,
      "Ch\u01B0a c\xF3 thi\u1EBFt b\u1ECB PoE ho\u1EB7c Switch/NVR PoE",
      issues.filter((i) => i.id.startsWith("poe_")),
      `${poeSummary.totalPoeWatts}W / ${poeSummary.totalPoeBudgetWatts}W kh\u1EA3 d\u1EE5ng`
    ),
    resolveCheckFromIssues(
      "ups",
      "C\xF4ng su\u1EA5t & L\u01B0u \u0111i\u1EC7n UPS",
      upsAssets.length,
      "Ch\u01B0a khai b\xE1o b\u1ED9 l\u01B0u \u0111i\u1EC7n UPS",
      issues.filter((i) => i.id.startsWith("ups_")),
      estimatedUpsRuntimeMinutes > 0 ? `\u0110\u1EA1t t\u1EA3i & l\u01B0u \u0111i\u1EC7n ~${estimatedUpsRuntimeMinutes} ph\xFAt` : `\u0110\u1EA1t t\u1EA3i UPS (${upsCapacityWatts}W)`
    ),
    resolveCheckFromIssues(
      "cable_distance",
      "C\u1EF1 ly c\xE1p TIA-568 / DAC",
      measuredDistanceCables,
      "Ch\u01B0a c\xF3 chi\u1EC1u d\xE0i c\xE1p \u0111o (m) \u0111\u1EC3 ki\u1EC3m tra",
      issues.filter(
        (i) => i.id.startsWith("copper_distance_") || i.id.startsWith("cat6_10g_distance_") || i.id.startsWith("dac_distance_") || i.id.startsWith("om4_distance_")
      ),
      `${measuredDistanceCables} tuy\u1EBFn trong gi\u1EDBi h\u1EA1n chu\u1EA9n`
    ),
    resolveCheckFromIssues(
      "optical_budget",
      "Qu\u1EF9 suy hao tuy\u1EBFn quang",
      fiberMeasuredCables,
      "Ch\u01B0a c\xF3 tuy\u1EBFn c\xE1p quang c\xF3 chi\u1EC1u d\xE0i/suy hao",
      issues.filter((i) => i.id.startsWith("optical_budget_")),
      `${fiberMeasuredCables} tuy\u1EBFn quang \u0111\u1EA1t ng\u01B0\u1EE1ng dB`
    ),
    resolveCheckFromIssues(
      "l2_loop",
      "Ch\u1ED1ng l\u1EB7p v\xF2ng L2 (STP/LACP)",
      interSwitchLinkCount,
      "Ch\u01B0a c\xF3 t\u1EEB 2 Switch k\u1EBFt n\u1ED1i li\xEAn th\xF4ng",
      issues.filter((i) => i.id.startsWith("l2_loop_")),
      l2Loops.length > 0 ? `D\u1EF1 ph\xF2ng c\xF3 b\u1EA3o v\u1EC7 (${l2Loops.length} nh\xE1nh)` : `Kh\xF4ng ph\xE1t hi\u1EC7n v\xF2ng l\u1EB7p L2`
    )
  ];
  return {
    issues,
    powerDomains,
    checks,
    summary: {
      totalDevices: assets.length,
      totalCables: project.cables.length,
      totalPowerWatts,
      estimatedCurrentAmps220V,
      totalPoeWattsEstimate,
      upsCapacityWatts,
      estimatedUpsRuntimeMinutes,
      errorCount: issues.filter((i) => i.severity === "error").length,
      warningCount: issues.filter((i) => i.severity === "warning").length
    }
  };
}
function buildPatchAndCableSchedule(project) {
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const roomMap = new Map(project.rooms.map((r) => [r.id, r]));
  const cableRows = project.cables.map((c) => {
    const srcNode = nodeMap.get(c.sourceNodeId);
    const tgtNode = nodeMap.get(c.targetNodeId);
    const srcAsset = srcNode?.assetId ? project.assets[srcNode.assetId] : void 0;
    const tgtAsset = tgtNode?.assetId ? project.assets[tgtNode.assetId] : void 0;
    const room = tgtAsset?.roomId ? roomMap.get(tgtAsset.roomId) : srcAsset?.roomId ? roomMap.get(srcAsset.roomId) : void 0;
    return {
      id: c.id,
      sourceKind: "cable",
      cableCode: c.cableCode,
      patchPanelOrSource: srcAsset?.name || srcNode?.label || c.sourceNodeId,
      sourcePort: c.sourcePortId || "Auto",
      targetDevice: tgtAsset?.name || tgtNode?.label || c.targetNodeId,
      targetPort: c.targetPortId || "Auto",
      cableType: c.cableType,
      bandwidth: c.bandwidth,
      lengthMeters: c.lengthMeters || 0,
      vlan: c.vlan || tgtAsset?.vlan || srcAsset?.vlan || "\u2014",
      roomName: room?.name || "\u2014",
      status: c.status,
      notes: c.notes || c.label || ""
    };
  });
  const patchRows = (project.patchLinks || []).map((p) => {
    const panelAsset = project.assets[p.patchPanelAssetId];
    return {
      id: p.id,
      sourceKind: "manual_patch",
      cableCode: p.cableCode || "PATCH",
      patchPanelOrSource: panelAsset?.name || p.patchPanelAssetId,
      sourcePort: p.patchPort,
      targetDevice: p.targetDeviceName,
      targetPort: p.targetPort || "Wall-Jack",
      cableType: "CAT6A_STP",
      bandwidth: "1G",
      lengthMeters: 0,
      vlan: p.vlan || panelAsset?.vlan || "\u2014",
      roomName: p.roomName || "\u2014",
      status: "active",
      notes: p.notes || ""
    };
  });
  return [...cableRows, ...patchRows].sort(
    (a, b) => a.cableCode.localeCompare(b.cableCode, void 0, { numeric: true })
  );
}
function escapeCsvCell(val) {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
function formatScheduleCsv(rows) {
  const header2 = [
    "Ma Cap",
    "Nguon / Patch Panel",
    "Cong Nguon",
    "Thiet Bi Dich",
    "Cong Dich",
    "Loai Cap",
    "Bang Thong",
    "Chieu Dai (m)",
    "VLAN",
    "Phong / Khu Vuc",
    "Trang Thai",
    "Ghi Chu"
  ].join(",");
  const lines = rows.map(
    (r) => [
      r.cableCode,
      r.patchPanelOrSource,
      r.sourcePort,
      r.targetDevice,
      r.targetPort,
      r.cableType,
      r.bandwidth,
      r.lengthMeters,
      r.vlan,
      r.roomName,
      r.status,
      r.notes
    ].map(escapeCsvCell).join(",")
  );
  return [header2, ...lines].join("\n");
}
var init_engineeringValidator = __esm({
  "src/utils/engineeringValidator.ts"() {
    init_rackGeometry();
    init_poeCalculator();
    init_cableRouting();
    init_portCompatibility();
    init_scaleUtils();
  }
});

// src/utils/cadBomExtractor.ts
function polylineLength2D(pts, closed = false) {
  if (pts.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  if (closed && pts.length >= 2) {
    const last = pts[pts.length - 1];
    const first = pts[0];
    total += Math.hypot(first.x - last.x, first.y - last.y);
  }
  return total;
}
function transformPoints2D(pts, m) {
  if (m === IDENTITY_2D) return pts;
  return pts.map((p) => applyAffine2D(m, p));
}
function computeCadCurveLengthDrawingUnits(entity, transform = IDENTITY_2D) {
  switch (entity.type) {
    case "LINE": {
      const a = applyAffine2D(transform, entity.start);
      const b = applyAffine2D(transform, entity.end);
      return Math.hypot(b.x - a.x, b.y - a.y);
    }
    case "LWPOLYLINE": {
      const sampled = tessellatePolyline(entity.vertices, Boolean(entity.closed), 20);
      return polylineLength2D(transformPoints2D(sampled, transform), false);
    }
    case "POLYLINE": {
      const sampled = tessellatePolyline(entity.vertices, Boolean(entity.closed), 20);
      return polylineLength2D(transformPoints2D(sampled, transform), false);
    }
    case "ARC": {
      const sampled = tessellateArc(entity.center, entity.radius, entity.startAngle, entity.endAngle, 48);
      return polylineLength2D(transformPoints2D(sampled, transform), false);
    }
    case "CIRCLE": {
      const sampled = tessellateArc(entity.center, entity.radius, 0, 360, 48);
      return polylineLength2D(transformPoints2D(sampled, transform), false);
    }
    case "ELLIPSE": {
      const sampled = tessellateEllipse(entity, 48);
      return polylineLength2D(transformPoints2D(sampled, transform), false);
    }
    case "SPLINE": {
      const sampled = tessellateSpline(entity, 48);
      return polylineLength2D(transformPoints2D(sampled, transform), Boolean(entity.closed));
    }
    default:
      return 0;
  }
}
function classifyCadLayerForBom(layerName) {
  const norm = layerName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  if (!norm || norm === "0" || norm === "DEFPOINTS") return "ignored";
  if (norm.startsWith("HACHIHI_")) return "ignored";
  if (/(WALL|TUONG|DOOR|CUA|WINDOW|GRID|AXIS|TRUC|DIM|TEXT|ANNO|HATCH|FURNITURE|NOI_THAT|STAIR|CAU_THANG|COLUMN|COT|FLOOR|SAN)/.test(
    norm
  )) {
    return "ignored";
  }
  if (/(TRAY|MANG|LADDER|THANG_CAP|TRUNKING)/.test(norm)) {
    return "network_tray";
  }
  if (/(CONDUIT|ONG_GEN|\bGEN\b|\bPVC\b|\bEMT\b|\bHDPE\b|ONG_LUON)/.test(norm)) {
    return "conduit";
  }
  if (/(OM4|MULTIMODE|MM_FIBER|FIBER_MM)/.test(norm)) {
    return "FIBER_MM_OM4";
  }
  if (/(FIBER|QUANG|OS2|SINGLEMODE|OPTIC|FO_|_FO)/.test(norm)) {
    return "FIBER_SM_OS2";
  }
  if (/(CAT6A|6A|STP|FTP|SFTP)/.test(norm)) {
    return "CAT6A_STP";
  }
  if (/(POWER|DIEN|NGUON|UPS|AC_220|CAP_DIEN|ELV_PWR|LIGHTING)/.test(norm)) {
    return "POWER_AC";
  }
  if (/(CAT6|CAT5|LAN|DATA|NETWORK|MANG|WIFI|AP_|CCTV|CAM|ELV|CABLE|DAY_MANG)/.test(norm)) {
    return "CAT6_UTP";
  }
  return "ignored";
}
function extractBomQuantitiesFromCad(doc, options) {
  const unitCode = doc.header?.$INSUNITS ?? 4;
  const unitMeta = getCADUnitMeta(unitCode);
  const includeHidden = Boolean(options?.includeHiddenLayers);
  const includeBlocks = options?.includeBlocks !== false;
  const userMappings = options?.layerMappings || {};
  const layerBuckets = /* @__PURE__ */ new Map();
  const getOrCreateLayerBucket = (layerName) => {
    const existing = layerBuckets.get(layerName);
    if (existing) return existing;
    const autoTarget = classifyCadLayerForBom(layerName);
    const effectiveTarget = userMappings[layerName] ?? autoTarget;
    const next = {
      entityCount: 0,
      rawUnits: 0,
      autoTarget,
      effectiveTarget
    };
    layerBuckets.set(layerName, next);
    return next;
  };
  const accumulateEntity = (entity, transform, inheritedLayer, depth, visitedBlocks) => {
    if (entity.visible === false) return;
    const layerName = entity.layer === "0" && inheritedLayer ? inheritedLayer : entity.layer || "0";
    if (!includeHidden && !isCADLayerVisible(doc, layerName)) return;
    if (entity.type === "INSERT") {
      if (!includeBlocks || depth >= MAX_INSERT_TRAVERSAL_DEPTH) return;
      if (visitedBlocks.has(entity.blockName)) return;
      const blockDef = doc.blocks[entity.blockName];
      if (!blockDef || blockDef.entities.length === 0) return;
      const localInsertMat = buildInsertTransform2D(
        entity.position,
        entity.scale,
        entity.rotation,
        blockDef.basePoint
      );
      const insertMat = multiplyAffine2D(transform, localInsertMat);
      const nextVisited = new Set(visitedBlocks);
      nextVisited.add(entity.blockName);
      for (const child of blockDef.entities) {
        accumulateEntity(child, insertMat, layerName, depth + 1, nextVisited);
      }
      return;
    }
    const rawLen = computeCadCurveLengthDrawingUnits(entity, transform);
    if (!(rawLen > 0) || !Number.isFinite(rawLen)) return;
    const bucket = getOrCreateLayerBucket(layerName);
    bucket.entityCount += 1;
    bucket.rawUnits += rawLen;
  };
  for (const ent of doc.entities) {
    accumulateEntity(ent, IDENTITY_2D, void 0, 0, /* @__PURE__ */ new Set());
  }
  const cableMetersByType = {};
  const cableCountsByType = {};
  const cableLayerSets = /* @__PURE__ */ new Map();
  let trayMetersRaw = 0;
  let trayEntityCount = 0;
  let conduitMetersRaw = 0;
  let conduitEntityCount = 0;
  let totalLinearEntities = 0;
  let totalExtractedMetersRaw = 0;
  const layers = [];
  for (const [layerName, bucket] of layerBuckets.entries()) {
    const meters = Math.round(convertCADDistanceToMeters(bucket.rawUnits, unitCode) * 10) / 10;
    layers.push({
      layerName,
      entityCount: bucket.entityCount,
      rawDrawingUnits: Math.round(bucket.rawUnits * 100) / 100,
      meters,
      autoTarget: bucket.autoTarget,
      effectiveTarget: bucket.effectiveTarget
    });
    totalLinearEntities += bucket.entityCount;
    if (bucket.effectiveTarget === "ignored") continue;
    totalExtractedMetersRaw += meters;
    if (bucket.effectiveTarget === "network_tray") {
      trayMetersRaw += meters;
      trayEntityCount += bucket.entityCount;
    } else if (bucket.effectiveTarget === "conduit") {
      conduitMetersRaw += meters;
      conduitEntityCount += bucket.entityCount;
    } else {
      const cType = bucket.effectiveTarget;
      cableMetersByType[cType] = Math.round(((cableMetersByType[cType] || 0) + meters) * 10) / 10;
      cableCountsByType[cType] = (cableCountsByType[cType] || 0) + bucket.entityCount;
      let set = cableLayerSets.get(cType);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        cableLayerSets.set(cType, set);
      }
      set.add(layerName);
    }
  }
  layers.sort((a, b) => {
    const aActive = a.effectiveTarget !== "ignored" ? 1 : 0;
    const bActive = b.effectiveTarget !== "ignored" ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    return b.meters - a.meters;
  });
  const cableBreakdown = Object.keys(cableMetersByType).map((cType) => ({
    cableType: cType,
    entityCount: cableCountsByType[cType] || 0,
    meters: cableMetersByType[cType] || 0,
    layers: Array.from(cableLayerSets.get(cType) || [])
  }));
  return {
    documentId: doc.id,
    documentName: doc.name,
    unitCode,
    unitLabel: unitMeta.labelVi,
    totalLinearEntities,
    totalExtractedMeters: Math.round(totalExtractedMetersRaw * 10) / 10,
    cableMetersByType,
    cableCountsByType,
    cableBreakdown,
    trayMeters: Math.round(trayMetersRaw * 10) / 10,
    trayEntityCount,
    conduitMeters: Math.round(conduitMetersRaw * 10) / 10,
    conduitEntityCount,
    layers
  };
}
var MAX_INSERT_TRAVERSAL_DEPTH;
var init_cadBomExtractor = __esm({
  "src/utils/cadBomExtractor.ts"() {
    init_CADTransform();
    init_CADDocument();
    init_CADUnits();
    init_CADCurve();
    MAX_INSERT_TRAVERSAL_DEPTH = 12;
  }
});

// src/data/bomPricingCatalog.json
var bomPricingCatalog_default;
var init_bomPricingCatalog = __esm({
  "src/data/bomPricingCatalog.json"() {
    bomPricingCatalog_default = {
      catalogVersion: "2026.11-vn",
      currency: "VND",
      updatedAt: "2026-11-18",
      sourceLabel: "HACHIHI Reference Catalog (JSON)",
      quotationDefaults: {
        defaultAuxMaterialPct: 5,
        defaultLaborUnitPriceVnd: 65e4
      },
      deviceCategoryDefaults: {
        core_switch: { sku: "HCH-SW-CORE-100G", unitPriceVnd: 85e6, supplier: "HACHIHI Enterprise" },
        switch: { sku: "HCH-SW-POE-24P", unitPriceVnd: 125e5, supplier: "HACHIHI Network" },
        router: { sku: "HCH-RTR-EDGE", unitPriceVnd: 78e5, supplier: "HACHIHI Network" },
        gateway: { sku: "HCH-GW-SDWAN", unitPriceVnd: 95e5, supplier: "HACHIHI Network" },
        firewall: { sku: "HCH-FW-NGFW", unitPriceVnd: 32e6, supplier: "HACHIHI Security" },
        server: { sku: "HCH-SRV-2U-XEON", unitPriceVnd: 68e6, supplier: "HACHIHI Compute" },
        storage: { sku: "HCH-NAS-SAN-4B", unitPriceVnd: 265e5, supplier: "HACHIHI Storage" },
        ups: { sku: "HCH-UPS-ONL-3K", unitPriceVnd: 185e5, supplier: "HACHIHI Power" },
        pdu: { sku: "HCH-PDU-1U-8OUT", unitPriceVnd: 185e4, supplier: "HACHIHI Power" },
        odf: { sku: "HCH-ODF-24FO-1U", unitPriceVnd: 145e4, supplier: "HACHIHI Fiber" },
        patch_panel: { sku: "HCH-PP-24P-CAT6", unitPriceVnd: 125e4, supplier: "HACHIHI Cabling" },
        rack: { sku: "HCH-RK-42U-800", unitPriceVnd: 165e5, supplier: "HACHIHI Rack" },
        ap: { sku: "HCH-AP-WIFI6", unitPriceVnd: 42e5, supplier: "HACHIHI Wireless" },
        camera: { sku: "HCH-CAM-4K-AI", unitPriceVnd: 345e4, supplier: "HACHIHI CCTV" },
        nvr: { sku: "HCH-NVR-32CH", unitPriceVnd: 142e5, supplier: "HACHIHI CCTV" },
        cloud: { sku: "HCH-WAN-ISP", unitPriceVnd: 0, supplier: "Nh\xE0 m\u1EA1ng ISP" },
        telecom_tower: { sku: "HCH-BTS-5G", unitPriceVnd: 45e6, supplier: "HACHIHI Telecom" },
        workstation: { sku: "HCH-WS-OFFICE", unitPriceVnd: 16e6, supplier: "HACHIHI Endpoint" },
        printer: { sku: "HCH-PRT-LAN", unitPriceVnd: 68e5, supplier: "HACHIHI Endpoint" },
        electrical_panel: { sku: "HCH-EL-MDB-3P", unitPriceVnd: 12e6, supplier: "HACHIHI Power" },
        other: { sku: "HCH-DEV-GEN", unitPriceVnd: 25e5, supplier: "HACHIHI Partner" }
      },
      modelOverrides: [
        { pattern: "nexus\\s*9336", flags: "i", sku: "CS-N9K-9336C", unitPriceVnd: 195e6, supplier: "Cisco Systems" },
        { pattern: "c9300|catalyst\\s*9300", flags: "i", sku: "CS-C9300-48P", unitPriceVnd: 72e6, supplier: "Cisco Systems" },
        { pattern: "cx\\s*6300", flags: "i", sku: "AR-JL661A-48G", unitPriceVnd: 58e6, supplier: "Aruba HPE" },
        { pattern: "fortigate\\s*200f", flags: "i", sku: "FG-200F-BDL", unitPriceVnd: 86e6, supplier: "Fortinet" },
        { pattern: "ccr2004", flags: "i", sku: "MT-CCR2004-16G", unitPriceVnd: 148e5, supplier: "MikroTik" },
        { pattern: "rb750", flags: "i", sku: "MT-RB750GR3", unitPriceVnd: 195e4, supplier: "MikroTik" },
        { pattern: "poweredge\\s*r760", flags: "i", sku: "DL-R760-2U", unitPriceVnd: 145e6, supplier: "Dell Technologies" },
        { pattern: "synology|rs2423", flags: "i", sku: "SY-NAS-PRO", unitPriceVnd: 38e6, supplier: "Synology" },
        { pattern: "srt3000|smart-ups", flags: "i", sku: "APC-SRT3000XLI", unitPriceVnd: 345e5, supplier: "APC Schneider" },
        { pattern: "nbs3200", flags: "i", sku: "RJ-NBS3200-24P", unitPriceVnd: 98e5, supplier: "Ruijie Reyee" },
        { pattern: "u6-pro|unifi", flags: "i", sku: "UB-U6-PRO", unitPriceVnd: 465e4, supplier: "Ubiquiti" },
        { pattern: "2cd2186|acusense", flags: "i", sku: "HK-2CD2186G2", unitPriceVnd: 385e4, supplier: "Hikvision" },
        { pattern: "nvr5232|ds-7732", flags: "i", sku: "HK-NVR-32CH-4K", unitPriceVnd: 149e5, supplier: "Hikvision" }
      ],
      cablePricePerMeter: {
        CAT6_UTP: { sku: "HCH-CAB-CAT6U", unitPriceVnd: 12500, supplier: "LS / AMP CommScope" },
        CAT6A_STP: { sku: "HCH-CAB-CAT6AS", unitPriceVnd: 24e3, supplier: "AMP CommScope" },
        FIBER_SM_OS2: { sku: "HCH-CAB-OS2-8FO", unitPriceVnd: 18500, supplier: "Vinacap / LS" },
        FIBER_MM_OM4: { sku: "HCH-CAB-OM4-8FO", unitPriceVnd: 34e3, supplier: "Corning / CommScope" },
        DAC_10G: { sku: "HCH-DAC-10G-3M", unitPriceVnd: 22e4, supplier: "Cisco / FS" },
        POWER_AC: { sku: "HCH-PWR-3X25", unitPriceVnd: 32e3, supplier: "Cadivi TCVN" }
      },
      accessoryPrices: {
        acc_keystone_copper: { sku: "HCH-ACC-KJ-C6", unitPriceVnd: 45e3, supplier: "AMP CommScope" },
        acc_patch_cord_copper: { sku: "HCH-ACC-PC-C6-2M", unitPriceVnd: 85e3, supplier: "LS Simple" },
        acc_fiber_pigtail_lc: { sku: "HCH-ACC-PIG-LC", unitPriceVnd: 55e3, supplier: "HACHIHI Fiber" },
        acc_fiber_patch_cord: { sku: "HCH-ACC-FPC-LC3M", unitPriceVnd: 135e3, supplier: "HACHIHI Fiber" },
        acc_cage_nuts: { sku: "HCH-ACC-M6-NUT", unitPriceVnd: 6500, supplier: "HACHIHI Rack" },
        acc_cable_manager_1u: { sku: "HCH-ACC-CM-1U", unitPriceVnd: 32e4, supplier: "HACHIHI Rack" },
        acc_tia606_labels: { sku: "HCH-ACC-LBL-606", unitPriceVnd: 12e3, supplier: "Brother / HACHIHI" },
        acc_poe_injector_deficit: { sku: "HCH-ACC-POE-30W", unitPriceVnd: 68e4, supplier: "TP-Link / Ruijie" },
        acc_tray_straight: { sku: "HCH-MG-TRAY-100", unitPriceVnd: 165e3, supplier: "HACHIHI M&E" },
        acc_tray_fittings: { sku: "HCH-MG-FIT-CT", unitPriceVnd: 145e3, supplier: "HACHIHI M&E" },
        acc_conduit_pvc: { sku: "HCH-MG-PVC-D25", unitPriceVnd: 22e3, supplier: "Sino / Panasonic" }
      }
    };
  }
});

// src/utils/bomPricingCatalog.ts
function normalizeSkuPriceEntry(raw, fallback) {
  if (!raw || typeof raw !== "object") return fallback ? { ...fallback } : null;
  const obj = raw;
  const sku = typeof obj.sku === "string" && obj.sku.trim() ? obj.sku.trim() : fallback?.sku || "";
  const unitPriceVnd = Number(obj.unitPriceVnd);
  const supplier = typeof obj.supplier === "string" && obj.supplier.trim() ? obj.supplier.trim() : fallback?.supplier || "HACHIHI Partner";
  if (!sku || !Number.isFinite(unitPriceVnd) || unitPriceVnd < 0) {
    return fallback ? { ...fallback } : null;
  }
  return {
    sku,
    unitPriceVnd: Math.round(unitPriceVnd),
    supplier
  };
}
function normalizePriceMap(rawMap, baseMap) {
  const out = {};
  for (const [k, baseVal] of Object.entries(baseMap)) {
    out[k] = { ...baseVal };
  }
  if (rawMap && typeof rawMap === "object") {
    for (const [k, val] of Object.entries(rawMap)) {
      const normalized = normalizeSkuPriceEntry(val, out[k]);
      if (normalized) out[k] = normalized;
    }
  }
  return out;
}
function validateAndMergePricingCatalog(payload, sourceOverride) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, error: "T\u1EC7p danh m\u1EE5c gi\xE1 ph\u1EA3i l\xE0 m\u1ED9t \u0111\u1ED1i t\u01B0\u1EE3ng JSON h\u1EE3p l\u1EC7." };
  }
  const obj = payload;
  const hasAnyPriceSection = obj.deviceCategoryDefaults || obj.modelOverrides || obj.cablePricePerMeter || obj.accessoryPrices;
  if (!hasAnyPriceSection) {
    return {
      ok: false,
      error: "JSON thi\u1EBFu c\xE1c nh\xF3m gi\xE1 chu\u1EA9n (deviceCategoryDefaults, cablePricePerMeter, accessoryPrices...)."
    };
  }
  const base = DEFAULT_PRICING_CATALOG;
  const deviceCategoryDefaults = normalizePriceMap(obj.deviceCategoryDefaults, base.deviceCategoryDefaults);
  const cablePricePerMeter = normalizePriceMap(
    obj.cablePricePerMeter,
    base.cablePricePerMeter
  );
  const accessoryPrices = normalizePriceMap(obj.accessoryPrices, base.accessoryPrices);
  const modelOverrides = Array.isArray(obj.modelOverrides) ? obj.modelOverrides.map((item) => {
    if (!item || typeof item !== "object") return null;
    const m = item;
    const pattern = typeof m.pattern === "string" ? m.pattern.trim() : "";
    const sku = typeof m.sku === "string" ? m.sku.trim() : "";
    const unitPriceVnd = Number(m.unitPriceVnd);
    const supplier = typeof m.supplier === "string" && m.supplier.trim() ? m.supplier.trim() : "Partner";
    const flags = typeof m.flags === "string" ? m.flags : "i";
    if (!pattern || !sku || !Number.isFinite(unitPriceVnd) || unitPriceVnd < 0) return null;
    try {
      void new RegExp(pattern, flags);
    } catch {
      return null;
    }
    return {
      pattern,
      flags,
      sku,
      unitPriceVnd: Math.round(unitPriceVnd),
      supplier
    };
  }).filter((r) => r !== null) : [...base.modelOverrides];
  const qRaw = obj.quotationDefaults && typeof obj.quotationDefaults === "object" ? obj.quotationDefaults : {};
  const catalog = {
    catalogVersion: typeof obj.catalogVersion === "string" && obj.catalogVersion.trim() ? obj.catalogVersion.trim() : base.catalogVersion,
    currency: "VND",
    updatedAt: typeof obj.updatedAt === "string" && obj.updatedAt.trim() ? obj.updatedAt.trim() : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    sourceLabel: sourceOverride || (typeof obj.sourceLabel === "string" && obj.sourceLabel.trim() ? obj.sourceLabel.trim() : "Danh m\u1EE5c gi\xE1 t\xF9y ch\u1EC9nh (JSON)"),
    quotationDefaults: {
      defaultAuxMaterialPct: Number.isFinite(Number(qRaw.defaultAuxMaterialPct)) ? Math.max(0, Math.min(50, Number(qRaw.defaultAuxMaterialPct))) : base.quotationDefaults?.defaultAuxMaterialPct ?? 5,
      defaultLaborUnitPriceVnd: Number.isFinite(Number(qRaw.defaultLaborUnitPriceVnd)) ? Math.max(0, Math.round(Number(qRaw.defaultLaborUnitPriceVnd))) : base.quotationDefaults?.defaultLaborUnitPriceVnd ?? 65e4
    },
    deviceCategoryDefaults,
    modelOverrides: modelOverrides.length > 0 ? modelOverrides : [...base.modelOverrides],
    cablePricePerMeter,
    accessoryPrices
  };
  return { ok: true, catalog };
}
function loadActivePricingCatalog() {
  try {
    if (typeof localStorage === "undefined") return DEFAULT_PRICING_CATALOG;
    const raw = localStorage.getItem(CUSTOM_CATALOG_STORAGE_KEY);
    if (!raw) return DEFAULT_PRICING_CATALOG;
    const parsed = JSON.parse(raw);
    const res = validateAndMergePricingCatalog(parsed);
    return res.ok ? res.catalog : DEFAULT_PRICING_CATALOG;
  } catch {
    return DEFAULT_PRICING_CATALOG;
  }
}
function loadBomPriceOverrides() {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(PRICE_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const clean2 = {};
    for (const [k, v] of Object.entries(parsed)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) clean2[k] = Math.round(n);
    }
    return clean2;
  } catch {
    return {};
  }
}
function buildGeneratedSku(category, vendor, model) {
  const clean2 = (s, max) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, max);
  const vCode = clean2(vendor, 3) || "GEN";
  const cCode = clean2(category, 3) || "DEV";
  const mCode = clean2(model, 8) || "STD";
  return `${vCode}-${cCode}-${mCode}`;
}
function resolveDeviceSkuAndPrice(key, category, vendor, model, overrides, catalog) {
  const activeCatalog = catalog || loadActivePricingCatalog();
  const modelMatch = activeCatalog.modelOverrides.find((o) => {
    try {
      return new RegExp(o.pattern, o.flags || "i").test(model);
    } catch {
      return false;
    }
  });
  const catBase = activeCatalog.deviceCategoryDefaults[category] || activeCatalog.deviceCategoryDefaults.other || DEFAULT_PRICING_CATALOG.deviceCategoryDefaults.other;
  const sku = modelMatch ? modelMatch.sku : buildGeneratedSku(category, vendor, model);
  const supplier = modelMatch ? modelMatch.supplier : vendor && vendor !== "Ch\u01B0a r\xF5" ? vendor : catBase.supplier;
  const defaultPrice = modelMatch ? modelMatch.unitPriceVnd : catBase.unitPriceVnd;
  const customPrice = overrides?.[key] ?? overrides?.[sku];
  return {
    sku,
    unitPriceVnd: typeof customPrice === "number" && Number.isFinite(customPrice) ? customPrice : defaultPrice,
    supplier
  };
}
function resolveCableSkuAndPrice(cableType, overrides, catalog) {
  const activeCatalog = catalog || loadActivePricingCatalog();
  const base = activeCatalog.cablePricePerMeter[cableType] || activeCatalog.cablePricePerMeter.CAT6_UTP || DEFAULT_PRICING_CATALOG.cablePricePerMeter.CAT6_UTP;
  const customPrice = overrides?.[`cable::${cableType}`] ?? overrides?.[base.sku];
  return {
    sku: base.sku,
    unitPriceVnd: typeof customPrice === "number" && Number.isFinite(customPrice) ? customPrice : base.unitPriceVnd,
    supplier: base.supplier
  };
}
function resolveAccessorySkuAndPrice(accId, overrides, catalog) {
  const activeCatalog = catalog || loadActivePricingCatalog();
  const base = activeCatalog.accessoryPrices[accId] || {
    sku: `HCH-${accId.replace(/^acc_/, "").toUpperCase().slice(0, 10)}`,
    unitPriceVnd: 5e4,
    supplier: "HACHIHI Partner"
  };
  const customPrice = overrides?.[`acc::${accId}`] ?? overrides?.[base.sku];
  return {
    sku: base.sku,
    unitPriceVnd: typeof customPrice === "number" && Number.isFinite(customPrice) ? customPrice : base.unitPriceVnd,
    supplier: base.supplier
  };
}
var PRICE_OVERRIDES_STORAGE_KEY, CUSTOM_CATALOG_STORAGE_KEY, DEFAULT_PRICING_CATALOG;
var init_bomPricingCatalog2 = __esm({
  "src/utils/bomPricingCatalog.ts"() {
    init_bomPricingCatalog();
    PRICE_OVERRIDES_STORAGE_KEY = "hachihi_bom_price_overrides_v1";
    CUSTOM_CATALOG_STORAGE_KEY = "hachihi_bom_pricing_catalog_v1";
    DEFAULT_PRICING_CATALOG = {
      catalogVersion: bomPricingCatalog_default.catalogVersion || "2026.11-vn",
      currency: "VND",
      updatedAt: bomPricingCatalog_default.updatedAt || "2026-11-18",
      sourceLabel: bomPricingCatalog_default.sourceLabel || "HACHIHI Reference Catalog (JSON)",
      quotationDefaults: {
        defaultAuxMaterialPct: Number(bomPricingCatalog_default.quotationDefaults?.defaultAuxMaterialPct) || 5,
        defaultLaborUnitPriceVnd: Number(bomPricingCatalog_default.quotationDefaults?.defaultLaborUnitPriceVnd) || 65e4
      },
      deviceCategoryDefaults: bomPricingCatalog_default.deviceCategoryDefaults,
      modelOverrides: bomPricingCatalog_default.modelOverrides,
      cablePricePerMeter: bomPricingCatalog_default.cablePricePerMeter,
      accessoryPrices: bomPricingCatalog_default.accessoryPrices
    };
  }
});

// src/utils/bomAggregator.ts
function getCategoryLabelVi(cat) {
  if (!cat) return "Thi\u1EBFt b\u1ECB kh\xE1c";
  return CATEGORY_LABELS_VI[cat] || cat;
}
function classifyAssetSystem(category) {
  if (category === "ap") return "wifi";
  if (category === "camera" || category === "nvr") return "cctv";
  if (category === "odf" || category === "patch_panel") return "fiber_patch";
  if (category === "rack") return "rack";
  if (ELECTRICAL_CATEGORIES.has(category)) return "power";
  if (category === "server" || category === "storage" || category === "workstation" || category === "printer") {
    return "compute";
  }
  return "network";
}
function classifyCableSystem(cable, nodeMap, assets) {
  if (cable.cableType === "POWER_AC") return "power";
  if (cable.cableType === "FIBER_SM_OS2" || cable.cableType === "FIBER_MM_OM4") return "fiber_patch";
  const tgt = nodeMap.get(cable.targetNodeId);
  const src = nodeMap.get(cable.sourceNodeId);
  const tgtCat = tgt?.assetId ? assets[tgt.assetId]?.category : void 0;
  const srcCat = src?.assetId ? assets[src.assetId]?.category : void 0;
  if (tgtCat === "camera" || tgtCat === "nvr" || srcCat === "camera" || srcCat === "nvr") return "cctv";
  if (tgtCat === "ap" || srcCat === "ap") return "wifi";
  return "network";
}
function resolveAssetFloorId(asset, project) {
  if (asset.floorId) return asset.floorId;
  if (asset.roomId) {
    const rm = project.rooms.find((r) => r.id === asset.roomId);
    if (rm?.floorId) return rm.floorId;
  }
  if (asset.rackId) {
    const rk = project.racks.find((r) => r.id === asset.rackId);
    if (rk?.floorId) return rk.floorId;
  }
  const nd = project.nodes.find((n) => n.assetId === asset.id);
  if (nd?.floorId) return nd.floorId;
  return project.activeFloorId || project.floors[0]?.id || "";
}
function formatDevicePreview(asset) {
  const parts = [asset.name];
  if (asset.vlan) parts.push(`(VLAN ${asset.vlan})`);
  else if (asset.ipAddress) parts.push(`(${asset.ipAddress})`);
  return parts.join(" ");
}
function clampNumber(val, min, max, fallback) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}
function computeTrayLengthMeters(tray, pxPerMeter) {
  if (!tray.points || tray.points.length < 2) return 0;
  let px = 0;
  for (let i = 0; i < tray.points.length - 1; i++) {
    px += Math.hypot(tray.points[i + 1].x - tray.points[i].x, tray.points[i + 1].y - tray.points[i].y);
  }
  const effectiveScale = normalizeScalePxPerMeter(pxPerMeter);
  return Math.round(px / effectiveScale * 10) / 10;
}
function computeSingleCableOrderMeters(cable, nodeMap, floorMap, assumptions) {
  const raw = Math.max(0, Number(cable.lengthMeters) || 0);
  const isDac = cable.cableType === "DAC_10G";
  const isFiber = FIBER_CABLE_TYPES.has(cable.cableType);
  const usesSpool = isFiber || COPPER_BULK_CABLE_TYPES.has(cable.cableType);
  const srcNode = nodeMap.get(cable.sourceNodeId);
  const tgtNode = nodeMap.get(cable.targetNodeId);
  const srcFl = srcNode?.floorId ? floorMap.get(srcNode.floorId) : void 0;
  const tgtFl = tgtNode?.floorId ? floorMap.get(tgtNode.floorId) : void 0;
  const verticalRise = !isDac && srcFl && tgtFl && srcFl.id !== tgtFl.id ? Math.abs(srcFl.level - tgtFl.level) * assumptions.floorHeightMeters : 0;
  const drop = isDac ? 0 : 2 * assumptions.dropHeightMeters;
  const serviceLoop = usesSpool ? 2 * assumptions.serviceLoopMetersPerEnd : 0;
  const lossPct = isFiber ? assumptions.fiberLossPct : isDac ? 0 : assumptions.copperLossPct;
  return Math.round((raw + verticalRise + drop + serviceLoop) * (1 + lossPct / 100) * 10) / 10;
}
function computeProjectBomStats(project, options) {
  const hasExplicitReserve = typeof options?.reservePct === "number" && Number.isFinite(options.reservePct);
  const reservePct = clampNumber(options?.reservePct, 0, 50, DEFAULT_BOM_ASSUMPTIONS.copperLossPct);
  const copperLossPct = clampNumber(
    options?.copperLossPct,
    0,
    50,
    hasExplicitReserve ? reservePct : DEFAULT_BOM_ASSUMPTIONS.copperLossPct
  );
  const fiberLossPct = clampNumber(
    options?.fiberLossPct,
    0,
    50,
    hasExplicitReserve ? reservePct : DEFAULT_BOM_ASSUMPTIONS.fiberLossPct
  );
  const serviceLoopMetersPerEnd = clampNumber(
    options?.serviceLoopMetersPerEnd,
    0,
    15,
    hasExplicitReserve && options?.serviceLoopMetersPerEnd === void 0 ? 0 : DEFAULT_BOM_ASSUMPTIONS.serviceLoopMetersPerEnd
  );
  const copperSpoolMeters = clampNumber(options?.copperSpoolMeters, 50, 2e3, DEFAULT_BOM_ASSUMPTIONS.copperSpoolMeters);
  const fiberSpoolMeters = clampNumber(options?.fiberSpoolMeters, 100, 5e3, DEFAULT_BOM_ASSUMPTIONS.fiberSpoolMeters);
  const defaultBuildingFloorHeight = clampNumber(
    project.buildings?.[0]?.floorHeightMeters,
    2,
    12,
    DEFAULT_BOM_ASSUMPTIONS.floorHeightMeters
  );
  const floorHeightMeters = clampNumber(options?.floorHeightMeters, 2, 12, defaultBuildingFloorHeight);
  const dropHeightMeters = clampNumber(options?.dropHeightMeters, 0, 15, DEFAULT_BOM_ASSUMPTIONS.dropHeightMeters);
  const priceOverrides = options?.priceOverrides ?? loadBomPriceOverrides();
  const pricingCatalog = options?.pricingCatalog ?? loadActivePricingCatalog();
  const auxMaterialPct = clampNumber(options?.auxMaterialPct, 0, 100, 0);
  const laborWorkdays = clampNumber(options?.laborWorkdays, 0, 1e4, 0);
  const laborUnitPriceVnd = clampNumber(options?.laborUnitPriceVnd, 0, 1e8, 0);
  const cadExtraction = options?.cadDocument && options?.cadExtractEnabled !== false ? extractBomQuantitiesFromCad(options.cadDocument, {
    layerMappings: options.cadLayerMappings
  }) : null;
  const assumptions = {
    serviceLoopMetersPerEnd,
    dropHeightMeters,
    floorHeightMeters,
    copperLossPct,
    fiberLossPct,
    copperSpoolMeters,
    fiberSpoolMeters,
    upsHeadroomPct: DEFAULT_BOM_ASSUMPTIONS.upsHeadroomPct
  };
  const floorFilter = options?.floorId && options.floorId !== "all" ? options.floorId : void 0;
  const categoryFilter = options?.category && options.category !== "all" ? options.category : void 0;
  const query = (options?.searchQuery || "").trim().toLowerCase();
  const floorMap = new Map(project.floors.map((f) => [f.id, f]));
  const floorNameMap = new Map(project.floors.map((f) => [f.id, f.name]));
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const nodeIdsByAssetId = /* @__PURE__ */ new Map();
  for (const n of project.nodes) {
    if (!n.assetId) continue;
    const list = nodeIdsByAssetId.get(n.assetId);
    if (list) list.push(n.id);
    else nodeIdsByAssetId.set(n.assetId, [n.id]);
  }
  const { assets: activeAssets } = getActiveProjectAssets(project);
  const allAssets = activeAssets;
  const allRacks = project.racks || [];
  const allCables = project.cables || [];
  const allTrays = project.cableTrays || [];
  const floorFilteredAssets = allAssets.filter((asset) => {
    if (!floorFilter) return true;
    return resolveAssetFloorId(asset, project) === floorFilter;
  });
  const floorFilteredRacks = allRacks.filter((rack) => {
    if (!floorFilter) return true;
    const rackFloor = rack.floorId || project.nodes.find((n) => n.customData?.rackId === rack.id || n.id === rack.id)?.floorId;
    return rackFloor === floorFilter;
  });
  const floorFilteredCables = allCables.filter((cable) => {
    if (!floorFilter) return true;
    const src = nodeMap.get(cable.sourceNodeId);
    const tgt = nodeMap.get(cable.targetNodeId);
    return src?.floorId === floorFilter || tgt?.floorId === floorFilter;
  });
  const floorFilteredTrays = allTrays.filter((tray) => {
    if (!floorFilter) return true;
    return !tray.floorId || tray.floorId === floorFilter;
  });
  let totalRackU = 0;
  let usedRackU = 0;
  for (const rk of floorFilteredRacks) {
    const st = getRackStatistics(rk, project.assets || {});
    totalRackU += st.totalUnits;
    usedRackU += st.frontUsedUnits;
  }
  let totalWatts = 0;
  let totalAssetWeightKg = 0;
  let networkDeviceCount = 0;
  let electricalDeviceCount = 0;
  for (const a of floorFilteredAssets) {
    totalWatts += Number(a.powerWatts) || 0;
    totalAssetWeightKg += Number(a.weightKg) || 0;
    if (NETWORK_CATEGORIES.has(a.category)) networkDeviceCount += 1;
    if (ELECTRICAL_CATEGORIES.has(a.category)) electricalDeviceCount += 1;
  }
  const nonRackAssets = floorFilteredAssets.filter((a) => a.category !== "rack");
  const rackAssets = floorFilteredAssets.filter((a) => a.category === "rack");
  const totalRackCabinets = Math.max(floorFilteredRacks.length, rackAssets.length);
  const cableBaseSummary = computeProjectCableSummary(floorFilteredCables);
  const filteredRooms = project.rooms.filter((r) => !floorFilter || r.floorId === floorFilter);
  const filteredFloors = project.floors.filter((f) => !floorFilter || f.id === floorFilter);
  const pxPerMeter = normalizeScalePxPerMeter(project.settings?.scale);
  const roomAreaSum = filteredRooms.reduce((sum, r) => {
    return sum + Math.round(r.width / pxPerMeter * (r.height / pxPerMeter) * 10) / 10;
  }, 0);
  const totalAreaM2 = roomAreaSum > 0 ? Math.round(roomAreaSum * 10) / 10 : Math.round(
    filteredFloors.reduce((sum, f) => sum + (f.widthMeters || 0) * (f.depthMeters || 0), 0) * 10
  ) / 10;
  const recommendedUpsVa = totalWatts > 0 ? Math.ceil(totalWatts * (1 + assumptions.upsHeadroomPct / 100) / 0.8) : 0;
  const categorySet = /* @__PURE__ */ new Map();
  const deviceGroupMap = /* @__PURE__ */ new Map();
  const assetCostMap = /* @__PURE__ */ new Map();
  for (const asset of floorFilteredAssets) {
    const cat = asset.category || "other";
    const catLabel = getCategoryLabelVi(cat);
    categorySet.set(cat, catLabel);
    const vendor = (asset.vendor || "Ch\u01B0a r\xF5").trim();
    const model = (asset.model || asset.name || "Generic").trim();
    const key = `${cat}::${vendor}::${model}`;
    const uH = asset.rackId || cat === "rack" ? getAssetUHeight(asset) : 0;
    const watts = Number(asset.powerWatts) || 0;
    const weight = Number(asset.weightKg) || 0;
    const flName = floorNameMap.get(resolveAssetFloorId(asset, project)) || "Ch\u01B0a g\xE1n t\u1EA7ng";
    const priceInfo = resolveDeviceSkuAndPrice(key, cat, vendor, model, priceOverrides, pricingCatalog);
    assetCostMap.set(asset.id, priceInfo.unitPriceVnd);
    const existing = deviceGroupMap.get(key);
    const linkedNodes = nodeIdsByAssetId.get(asset.id) || [];
    if (existing) {
      existing.quantity += 1;
      existing.totalWatts += watts;
      existing.totalWeightKg = Math.round((existing.totalWeightKg + weight) * 10) / 10;
      existing.totalPriceVnd += existing.unitPriceVnd;
      existing.devicePreviews.push(formatDevicePreview(asset));
      if (!existing.floorNames.includes(flName)) existing.floorNames.push(flName);
      existing.assetIds.push(asset.id);
      linkedNodes.forEach((nid) => {
        if (!existing.nodeIds.includes(nid)) existing.nodeIds.push(nid);
      });
    } else {
      deviceGroupMap.set(key, {
        key,
        sku: priceInfo.sku,
        supplier: priceInfo.supplier,
        category: cat,
        categoryLabel: catLabel,
        vendor,
        model,
        unit: cat === "rack" ? "T\u1EE7" : "C\xE1i",
        quantity: 1,
        uSizeLabel: uH > 0 ? `${uH}U` : "\u2014",
        uHeight: uH,
        unitWatts: watts,
        totalWatts: watts,
        unitWeightKg: weight,
        totalWeightKg: Math.round(weight * 10) / 10,
        unitPriceVnd: priceInfo.unitPriceVnd,
        totalPriceVnd: priceInfo.unitPriceVnd,
        devicePreviews: [formatDevicePreview(asset)],
        floorNames: [flName],
        assetIds: [asset.id],
        nodeIds: [...linkedNodes]
      });
    }
  }
  for (const rk of floorFilteredRacks) {
    const matchedRackAsset = rackAssets.some(
      (a) => a.id === rk.id || a.rackId === rk.id || a.name === rk.name
    );
    if (matchedRackAsset) continue;
    categorySet.set("rack", getCategoryLabelVi("rack"));
    const model = `SR-${rk.totalUnits}U-${rk.widthMm}x${rk.depthMm}`;
    const key = `rack::HACHIHI::${model}`;
    const flName = floorNameMap.get(rk.floorId || "") || "Ch\u01B0a g\xE1n t\u1EA7ng";
    const priceInfo = resolveDeviceSkuAndPrice(key, "rack", "HACHIHI", model, priceOverrides, pricingCatalog);
    const rackNodeIds = project.nodes.filter((n) => n.customData?.rackId === rk.id || n.id === rk.id).map((n) => n.id);
    const existing = deviceGroupMap.get(key);
    if (existing) {
      existing.quantity += 1;
      existing.totalWeightKg = Math.round((existing.totalWeightKg + 110) * 10) / 10;
      existing.totalPriceVnd += existing.unitPriceVnd;
      existing.devicePreviews.push(rk.name);
      if (!existing.floorNames.includes(flName)) existing.floorNames.push(flName);
      rackNodeIds.forEach((nid) => {
        if (!existing.nodeIds.includes(nid)) existing.nodeIds.push(nid);
      });
    } else {
      deviceGroupMap.set(key, {
        key,
        sku: priceInfo.sku,
        supplier: priceInfo.supplier,
        category: "rack",
        categoryLabel: getCategoryLabelVi("rack"),
        vendor: "HACHIHI",
        model,
        unit: "T\u1EE7",
        quantity: 1,
        uSizeLabel: `${rk.totalUnits}U`,
        uHeight: rk.totalUnits,
        unitWatts: 0,
        totalWatts: 0,
        unitWeightKg: 110,
        totalWeightKg: 110,
        unitPriceVnd: priceInfo.unitPriceVnd,
        totalPriceVnd: priceInfo.unitPriceVnd,
        devicePreviews: [rk.name],
        floorNames: [flName],
        assetIds: [],
        nodeIds: rackNodeIds
      });
    }
  }
  const allDeviceRows = Array.from(deviceGroupMap.values()).sort(
    (a, b) => a.categoryLabel.localeCompare(b.categoryLabel, "vi") || b.quantity - a.quantity || a.model.localeCompare(b.model)
  );
  const filteredDeviceRows = allDeviceRows.filter((row) => {
    if (categoryFilter && row.category !== categoryFilter) return false;
    if (query) {
      const hay = `${row.sku} ${row.categoryLabel} ${row.vendor} ${row.model} ${row.devicePreviews.join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
  let totalTrayRoutedCableCount = 0;
  const trayInfoByCableId = /* @__PURE__ */ new Map();
  if (allTrays.length > 0) {
    for (const c of floorFilteredCables) {
      const src = nodeMap.get(c.sourceNodeId);
      const tgt = nodeMap.get(c.targetNodeId);
      if (!src || !tgt) continue;
      const traysOnFloor = allTrays.filter((t) => !t.floorId || t.floorId === src.floorId || t.floorId === tgt.floorId);
      if (traysOnFloor.length === 0) continue;
      const r1 = { x: src.x, y: src.y, width: src.width, height: src.height };
      const r2 = { x: tgt.x, y: tgt.y, width: tgt.width, height: tgt.height };
      const info = calculateTrayAwareCableLengthMeters(c, r1, r2, traysOnFloor, pxPerMeter);
      trayInfoByCableId.set(c.id, info);
      if (info.routedViaTrayName) totalTrayRoutedCableCount += 1;
    }
  }
  const cableBaseByType = new Map(cableBaseSummary.byType.map((r) => [r.cableType, r]));
  const combinedCableTypeOrder = [];
  for (const row of cableBaseSummary.byType) {
    combinedCableTypeOrder.push(row.cableType);
  }
  if (cadExtraction) {
    for (const item of cadExtraction.cableBreakdown) {
      if (item.meters > 0 && !cableBaseByType.has(item.cableType)) {
        combinedCableTypeOrder.push(item.cableType);
      }
    }
  }
  const totalCombinedRawCableMeters = Math.round(
    combinedCableTypeOrder.reduce((sum, cType) => {
      const dMeters = cableBaseByType.get(cType)?.totalMeters || 0;
      const cMeters = cadExtraction?.cableMetersByType[cType] || 0;
      return sum + dMeters + cMeters;
    }, 0) * 10
  ) / 10;
  const allCableRows = combinedCableTypeOrder.map((cableType) => {
    const baseRow = cableBaseByType.get(cableType);
    const meta = CABLE_TYPE_META[cableType];
    const diagramRawMeters = baseRow?.totalMeters || 0;
    const cadRawMeters = cadExtraction?.cableMetersByType[cableType] || 0;
    const cadEntityCount = cadExtraction?.cableCountsByType[cableType] || 0;
    const raw = Math.round((diagramRawMeters + cadRawMeters) * 10) / 10;
    const isFiber = FIBER_CABLE_TYPES.has(cableType);
    const isCopperBulk = COPPER_BULK_CABLE_TYPES.has(cableType);
    const isDac = cableType === "DAC_10G";
    const usesSpool = isFiber || isCopperBulk;
    const matchingCables = floorFilteredCables.filter((c) => c.cableType === cableType);
    const diagramCount = matchingCables.length;
    let verticalRiseRaw = 0;
    let trayRoutedCount = 0;
    let trayEstimatedMetersRaw = cadRawMeters;
    for (const c of matchingCables) {
      const srcNode = nodeMap.get(c.sourceNodeId);
      const tgtNode = nodeMap.get(c.targetNodeId);
      if (!isDac) {
        const srcFl = srcNode?.floorId ? floorMap.get(srcNode.floorId) : void 0;
        const tgtFl = tgtNode?.floorId ? floorMap.get(tgtNode.floorId) : void 0;
        if (srcFl && tgtFl && srcFl.id !== tgtFl.id) {
          verticalRiseRaw += Math.abs(srcFl.level - tgtFl.level) * floorHeightMeters;
        }
      }
      const trayDiag = trayInfoByCableId.get(c.id);
      if (trayDiag?.routedViaTrayName) {
        trayRoutedCount += 1;
        trayEstimatedMetersRaw += trayDiag.meters;
      } else {
        trayEstimatedMetersRaw += Number(c.lengthMeters) || 0;
      }
    }
    const verticalRiseTotal = Math.round(verticalRiseRaw * 10) / 10;
    const dropTotal = isDac ? 0 : Math.round(diagramCount * 2 * dropHeightMeters * 10) / 10;
    const serviceLoopMeters = usesSpool ? Math.round(diagramCount * 2 * serviceLoopMetersPerEnd * 10) / 10 : 0;
    const lossPct = isFiber ? fiberLossPct : isDac ? 0 : copperLossPct;
    const totalWithReserve = Math.round((raw + verticalRiseTotal + dropTotal + serviceLoopMeters) * (1 + lossPct / 100) * 10) / 10;
    const reserveMeters = Math.round((totalWithReserve - raw) * 10) / 10;
    const spoolLen = isFiber ? fiberSpoolMeters : meta?.supports305mBox ? copperSpoolMeters : void 0;
    const estimatedSpools = spoolLen && totalWithReserve > 0 ? Math.ceil(totalWithReserve / spoolLen) : void 0;
    const priceInfo = resolveCableSkuAndPrice(cableType, priceOverrides, pricingCatalog);
    const qtyForCost = isDac ? Math.max(diagramCount, cadEntityCount) : totalWithReserve;
    const totalPriceVnd = Math.round(qtyForCost * priceInfo.unitPriceVnd);
    const percentage = totalCombinedRawCableMeters > 0 ? Math.round(raw / totalCombinedRawCableMeters * 1e3) / 10 : 0;
    const cableCodes = matchingCables.map((c) => `${c.cableCode || c.id} (${c.lengthMeters || 0}m)`);
    if (cadRawMeters > 0) {
      cableCodes.push(`CAD (${cadEntityCount} n\xE9t \xB7 ${cadRawMeters}m)`);
    }
    return {
      cableType,
      sku: priceInfo.sku,
      supplier: priceInfo.supplier,
      label: baseRow?.label || meta?.label || cableType,
      shortLabel: baseRow?.shortLabel || meta?.shortLabel || cableType,
      color: baseRow?.color || getDefaultCableColorForType(cableType),
      count: diagramCount,
      rawMeters: raw,
      diagramRawMeters,
      cadRawMeters,
      cadEntityCount,
      verticalRiseMeters: verticalRiseTotal,
      dropHeightMeters: dropTotal,
      serviceLoopMeters,
      lossPct,
      reserveMeters,
      totalWithReserveMeters: totalWithReserve,
      percentage,
      spoolLengthMeters: spoolLen,
      estimatedRolls305m: meta?.supports305mBox ? estimatedSpools : void 0,
      estimatedSpools,
      unitPriceVnd: priceInfo.unitPriceVnd,
      totalPriceVnd,
      trayRoutedCount,
      trayEstimatedMeters: Math.round(trayEstimatedMetersRaw * 10) / 10,
      cableCodes,
      cableIds: matchingCables.map((c) => c.id)
    };
  });
  const totalCableWithReserveMeters = Math.round(allCableRows.reduce((s, r) => s + r.totalWithReserveMeters, 0) * 10) / 10;
  const cableRows = allCableRows.filter((row) => {
    if (categoryFilter && categoryFilter !== "cabling") return false;
    if (query) {
      const hay = `${row.sku} ${row.label} ${row.shortLabel} ${row.cableType} ${row.cableCodes.join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
  if (allCableRows.length > 0) {
    categorySet.set("cabling", getCategoryLabelVi("cabling"));
  }
  const floorRows = project.floors.slice().sort((a, b) => a.level - b.level).filter((fl) => !floorFilter || fl.id === floorFilter).map((fl) => {
    const roomsOnFloor = project.rooms.filter((r) => r.floorId === fl.id);
    const assetsOnFloor = allAssets.filter((a) => resolveAssetFloorId(a, project) === fl.id);
    const racksOnFloor = allRacks.filter((r) => r.floorId === fl.id);
    const cablesOnFloor = allCables.filter((c) => {
      const s = nodeMap.get(c.sourceNodeId);
      const t = nodeMap.get(c.targetNodeId);
      return s?.floorId === fl.id || t?.floorId === fl.id;
    });
    const roomsArea = roomsOnFloor.reduce(
      (s, r) => s + Math.round(r.width / pxPerMeter * (r.height / pxPerMeter) * 10) / 10,
      0
    );
    const areaM2 = fl.widthMeters && fl.depthMeters ? Math.round(fl.widthMeters * fl.depthMeters * 10) / 10 : Math.round(roomsArea * 10) / 10;
    const estimatedCostVnd = assetsOnFloor.reduce((s, a) => s + (assetCostMap.get(a.id) || 0), 0);
    return {
      floorId: fl.id,
      floorName: fl.name,
      level: fl.level,
      roomCount: roomsOnFloor.length,
      areaM2,
      deviceCount: assetsOnFloor.length,
      rackCount: racksOnFloor.length,
      cableCount: cablesOnFloor.length,
      totalPowerWatts: assetsOnFloor.reduce((s, a) => s + (a.powerWatts || 0), 0),
      totalWeightKg: Math.round(assetsOnFloor.reduce((s, a) => s + (a.weightKg || 0), 0) * 10) / 10,
      estimatedCostVnd
    };
  }).filter((row) => {
    if (!query) return true;
    return row.floorName.toLowerCase().includes(query);
  });
  const roomRows = filteredRooms.map((rm) => {
    const flName = floorNameMap.get(rm.floorId) || "\u2014";
    const assetsInRoom = floorFilteredAssets.filter((a) => {
      if (a.roomId === rm.id) return true;
      const nd = project.nodes.find((n) => n.assetId === a.id && n.floorId === rm.floorId);
      if (!nd) return false;
      const cx = nd.x + nd.width / 2;
      const cy = nd.y + nd.height / 2;
      return cx >= rm.x && cx <= rm.x + rm.width && cy >= rm.y && cy <= rm.y + rm.height;
    });
    const racksInRoom = floorFilteredRacks.filter((rk) => rk.roomId === rm.id);
    const areaM2 = Math.round(rm.width / pxPerMeter * (rm.height / pxPerMeter) * 10) / 10;
    return {
      roomId: rm.id,
      roomName: rm.name,
      floorId: rm.floorId,
      floorName: flName,
      areaM2,
      deviceCount: assetsInRoom.length,
      rackCount: racksInRoom.length,
      totalPowerWatts: assetsInRoom.reduce((s, a) => s + (Number(a.powerWatts) || 0), 0),
      totalWeightKg: Math.round(assetsInRoom.reduce((s, a) => s + (Number(a.weightKg) || 0), 0) * 10) / 10,
      estimatedCostVnd: assetsInRoom.reduce((s, a) => s + (assetCostMap.get(a.id) || 0), 0),
      devicePreviews: assetsInRoom.slice(0, 6).map((a) => a.name)
    };
  });
  const systemBuckets = new Map(
    SYSTEM_GROUP_META.map((m) => [
      m.key,
      {
        systemKey: m.key,
        systemLabel: m.label,
        deviceCount: 0,
        cableCount: 0,
        cableMeters: 0,
        totalPowerWatts: 0,
        totalWeightKg: 0,
        estimatedCostVnd: 0,
        itemSummaries: []
      }
    ])
  );
  for (const row of allDeviceRows) {
    const sysKey = classifyAssetSystem(row.category);
    const bucket = systemBuckets.get(sysKey);
    bucket.deviceCount += row.quantity;
    bucket.totalPowerWatts += row.totalWatts;
    bucket.totalWeightKg = Math.round((bucket.totalWeightKg + row.totalWeightKg) * 10) / 10;
    bucket.estimatedCostVnd += row.totalPriceVnd;
    bucket.itemSummaries.push(`${row.quantity}\xD7 ${row.vendor} ${row.model}`);
  }
  for (const cable of floorFilteredCables) {
    const sysKey = classifyCableSystem(cable, nodeMap, project.assets || {});
    const bucket = systemBuckets.get(sysKey);
    const len = computeSingleCableOrderMeters(cable, nodeMap, floorMap, assumptions);
    const cablePrice = resolveCableSkuAndPrice(cable.cableType, priceOverrides, pricingCatalog);
    bucket.cableCount += 1;
    bucket.cableMeters = Math.round((bucket.cableMeters + len) * 10) / 10;
    bucket.estimatedCostVnd += Math.round((cable.cableType === "DAC_10G" ? 1 : len) * cablePrice.unitPriceVnd);
  }
  const systemRows = Array.from(systemBuckets.values()).filter(
    (s) => s.deviceCount > 0 || s.cableCount > 0
  );
  const rackComponents = [];
  const rackSummaryRows = [];
  for (const rk of floorFilteredRacks) {
    const flName = floorNameMap.get(rk.floorId || "") || "Ch\u01B0a g\xE1n t\u1EA7ng";
    const st = getRackStatistics(rk, project.assets || {});
    const rackComps = [];
    const sides = [
      { side: "front", label: "M\u1EB7t tr\u01B0\u1EDBc (Front)" },
      { side: "rear", label: "M\u1EB7t sau (Rear)" }
    ];
    for (const s of sides) {
      const slots = getRackSlotsForSide(rk, s.side);
      const items = [];
      for (const [uStr, assetId] of Object.entries(slots)) {
        const startU = parseInt(uStr, 10);
        const asset = project.assets?.[assetId];
        if (Number.isNaN(startU) || !asset) continue;
        items.push({
          rackId: rk.id,
          rackName: rk.name,
          floorName: flName,
          side: s.side,
          sideLabel: s.label,
          startU,
          uHeight: getAssetUHeight(asset),
          assetId: asset.id,
          assetTag: asset.assetTag || "",
          deviceName: asset.name,
          category: asset.category,
          categoryLabel: getCategoryLabelVi(asset.category),
          vendor: asset.vendor || "",
          model: asset.model || "",
          powerWatts: Number(asset.powerWatts) || 0,
          weightKg: Number(asset.weightKg) || 0
        });
      }
      items.sort((a, b) => b.startU - a.startU);
      rackComps.push(...items);
      rackComponents.push(...items);
    }
    const rackCabPrice = resolveDeviceSkuAndPrice(
      `rack::HACHIHI::SR-${rk.totalUnits}U-${rk.widthMm}x${rk.depthMm}`,
      "rack",
      "HACHIHI",
      `SR-${rk.totalUnits}U`,
      priceOverrides,
      pricingCatalog
    ).unitPriceVnd;
    const compCost = rackComps.reduce((sum, rc) => sum + (assetCostMap.get(rc.assetId) || 0), 0);
    rackSummaryRows.push({
      rackId: rk.id,
      rackName: rk.name,
      floorName: flName,
      totalUnits: st.totalUnits,
      usedUnits: st.frontUsedUnits,
      utilizationPct: st.totalUnits > 0 ? Math.round(st.frontUsedUnits / st.totalUnits * 100) : 0,
      componentCount: rackComps.length,
      totalPowerWatts: st.totalPowerWatts,
      totalWeightKg: st.totalWeightKg,
      estimatedCostVnd: rackCabPrice + compCost
    });
  }
  const inferredAccessories = [];
  const pushAccessory = (base) => {
    const pricing = resolveAccessorySkuAndPrice(base.id, priceOverrides, pricingCatalog);
    inferredAccessories.push({
      ...base,
      sku: pricing.sku,
      supplier: pricing.supplier,
      unitPriceVnd: pricing.unitPriceVnd,
      totalPriceVnd: Math.round(base.orderQty * pricing.unitPriceVnd)
    });
  };
  const copperCables = floorFilteredCables.filter((c) => COPPER_BULK_CABLE_TYPES.has(c.cableType));
  const fiberCables = floorFilteredCables.filter((c) => FIBER_CABLE_TYPES.has(c.cableType));
  const patchPanelCount = floorFilteredAssets.filter((a) => a.category === "patch_panel").length;
  const odfCount = floorFilteredAssets.filter((a) => a.category === "odf").length;
  if (copperCables.length > 0) {
    const qtyEnds = copperCables.length * 2;
    pushAccessory({
      id: "acc_keystone_copper",
      group: "C\xE1p \u0111\u1ED3ng",
      name: "H\u1EA1t m\u1EA1ng RJ45 / Nh\xE2n Keystone Cat6/Cat6A",
      spec: "2 \u0111\u1EA7u b\u1EA5m / keystone cho m\u1ED7i tuy\u1EBFn c\xE1p \u0111\u1ED3ng",
      unit: "C\xE1i",
      calculatedQty: qtyEnds,
      orderQty: Math.ceil(qtyEnds * 1.05),
      sourceRule: `2 \xD7 ${copperCables.length} tuy\u1EBFn c\xE1p \u0111\u1ED3ng (+5% d\u1EF1 ph\xF2ng b\u1EA5m h\u1ECFng)`,
      sourceCount: copperCables.length
    });
    pushAccessory({
      id: "acc_patch_cord_copper",
      group: "C\xE1p \u0111\u1ED3ng",
      name: "D\xE2y nh\u1EA3y m\u1EA1ng Patch Cord Cat6 (1.5m\u20132m)",
      spec: "\u0110\u1EA5u n\u1ED1i t\u1EEB Patch Panel v\xE0o Switch & t\u1EEB \u1ED5 c\u1EAFm t\u1EDBi thi\u1EBFt b\u1ECB",
      unit: "S\u1EE3i",
      calculatedQty: qtyEnds,
      orderQty: qtyEnds,
      sourceRule: `2 s\u1EE3i \xD7 ${copperCables.length} tuy\u1EBFn c\xE1p \u0111\u1ED3ng`,
      sourceCount: copperCables.length
    });
  }
  if (fiberCables.length > 0) {
    const fiberEnds = fiberCables.length * 2;
    pushAccessory({
      id: "acc_fiber_pigtail_lc",
      group: "C\xE1p quang",
      name: "D\xE2y h\xE0n quang Pigtail & \u1ED0ng co nhi\u1EC7t (LC Duplex)",
      spec: "2 \u0111\u1EA7u h\xE0n quang cho m\u1ED7i tuy\u1EBFn c\xE1p quang tr\u1EE5c",
      unit: "B\u1ED9",
      calculatedQty: fiberEnds,
      orderQty: fiberEnds + 2,
      sourceRule: `2 \xD7 ${fiberCables.length} tuy\u1EBFn c\xE1p quang (+2 d\u1EF1 ph\xF2ng h\xE0n)`,
      sourceCount: fiberCables.length
    });
    pushAccessory({
      id: "acc_fiber_patch_cord",
      group: "C\xE1p quang",
      name: "D\xE2y nh\u1EA3y quang Patch Cord LC-LC Duplex (3m)",
      spec: "\u0110\u1EA5u n\u1ED1i gi\u1EEFa h\u1ED9p ODF v\xE0 module SFP quang",
      unit: "S\u1EE3i",
      calculatedQty: fiberEnds,
      orderQty: fiberEnds,
      sourceRule: `2 s\u1EE3i \xD7 ${fiberCables.length} tuy\u1EBFn c\xE1p quang`,
      sourceCount: fiberCables.length
    });
  }
  let diagramTrayMeters = 0;
  let diagramConduitMeters = 0;
  let trayFittingCount = 0;
  for (const t of floorFilteredTrays) {
    const m = computeTrayLengthMeters(t, pxPerMeter);
    if (t.kind === "conduit") {
      diagramConduitMeters += m;
    } else {
      diagramTrayMeters += m;
      trayFittingCount += Math.max(0, t.points.length - 2);
    }
  }
  const cadTrayMeters = cadExtraction?.trayMeters || 0;
  const cadConduitMeters = cadExtraction?.conduitMeters || 0;
  const trayMeters = diagramTrayMeters + cadTrayMeters;
  const conduitMeters = diagramConduitMeters + cadConduitMeters;
  const trayTotalMeters = Math.round((trayMeters + conduitMeters) * 10) / 10;
  if (trayMeters > 0) {
    const orderTrayM = Math.ceil(trayMeters * 1.05);
    const diagramTrayCount = floorFilteredTrays.filter((t) => t.kind !== "conduit").length;
    const ruleParts = [];
    if (diagramTrayCount > 0) ruleParts.push(`${diagramTrayCount} tuy\u1EBFn m\xE1ng s\u01A1 \u0111\u1ED3 (${Math.round(diagramTrayMeters * 10) / 10}m)`);
    if (cadTrayMeters > 0) ruleParts.push(`${cadExtraction?.trayEntityCount || 0} n\xE9t CAD (${cadTrayMeters}m)`);
    pushAccessory({
      id: "acc_tray_straight",
      group: "M\xE1ng c\xE1p & \u1ED0ng gen",
      name: "M\xE1ng c\xE1p s\u01A1n t\u0129nh \u0111i\u1EC7n 100\xD750mm (k\xE8m n\u1EAFp & ty ren)",
      spec: "T\xEDnh t\u1EEB t\u1ED5ng chi\u1EC1u d\xE0i c\xE1c tuy\u1EBFn m\xE1ng m\u1EA1ng/\u0111i\u1EC7n v\u1EBD tr\xEAn m\u1EB7t b\u1EB1ng & CAD",
      unit: "M\xE9t",
      calculatedQty: Math.round(trayMeters * 10) / 10,
      orderQty: orderTrayM,
      sourceRule: `${ruleParts.join(" + ")} (+5% n\u1ED1i gh\xE9p)`,
      sourceCount: diagramTrayCount + (cadExtraction?.trayEntityCount || 0)
    });
    if (trayFittingCount > 0) {
      pushAccessory({
        id: "acc_tray_fittings",
        group: "M\xE1ng c\xE1p & \u1ED0ng gen",
        name: "Co L 90\xB0 / T\xEA ng\xE3 ba chuy\u1EC3n h\u01B0\u1EDBng m\xE1ng c\xE1p 100\xD750mm",
        spec: "Suy ra t\u1EEB c\xE1c \u0111i\u1EC3m g\u1EA5p kh\xFAc (vertex) tr\xEAn tuy\u1EBFn m\xE1ng c\xE1p",
        unit: "C\xE1i",
        calculatedQty: trayFittingCount,
        orderQty: trayFittingCount,
        sourceRule: `${trayFittingCount} \u0111i\u1EC3m r\u1EBD g\xF3c tr\xEAn \u0111\u01B0\u1EDDng m\xE1ng c\xE1p`,
        sourceCount: trayFittingCount
      });
    }
  }
  if (conduitMeters > 0) {
    const orderConduitM = Math.ceil(conduitMeters * 1.1);
    const diagramConduitCount = floorFilteredTrays.filter((t) => t.kind === "conduit").length;
    const ruleParts = [];
    if (diagramConduitCount > 0) ruleParts.push(`${diagramConduitCount} tuy\u1EBFn gen s\u01A1 \u0111\u1ED3 (${Math.round(diagramConduitMeters * 10) / 10}m)`);
    if (cadConduitMeters > 0) ruleParts.push(`${cadExtraction?.conduitEntityCount || 0} n\xE9t CAD (${cadConduitMeters}m)`);
    pushAccessory({
      id: "acc_conduit_pvc",
      group: "M\xE1ng c\xE1p & \u1ED0ng gen",
      name: "\u1ED0ng lu\u1ED3n d\xE2y ch\u1ED1ng ch\xE1y PVC D25",
      spec: "T\xEDnh t\u1EEB tuy\u1EBFn \u1ED1ng gen PVC tr\xEAn m\u1EB7t b\u1EB1ng & b\u1EA3n v\u1EBD CAD",
      unit: "M\xE9t",
      calculatedQty: Math.round(conduitMeters * 10) / 10,
      orderQty: orderConduitM,
      sourceRule: `${ruleParts.join(" + ")} (+10% c\u1EAFt n\u1ED1i)`,
      sourceCount: diagramConduitCount + (cadExtraction?.conduitEntityCount || 0)
    });
  }
  if (totalRackCabinets > 0 || rackComponents.length > 0) {
    const cageNutQty = totalRackCabinets * 20 + rackComponents.length * 4;
    pushAccessory({
      id: "acc_cage_nuts",
      group: "T\u1EE7 Rack & Patch",
      name: "B\u1ED9 \u1ED1c l\u1ED3ng M6 & long \u0111\u1EC1n nh\u1EF1a l\u1EAFp t\u1EE7 Rack",
      spec: "20 b\u1ED9 c\u01A1 b\u1EA3n/t\u1EE7 + 4 b\u1ED9/thi\u1EBFt b\u1ECB g\u1EAFn khe U",
      unit: "B\u1ED9",
      calculatedQty: cageNutQty,
      orderQty: Math.ceil(cageNutQty / 20) * 20,
      sourceRule: `${totalRackCabinets} t\u1EE7 Rack, ${rackComponents.length} thi\u1EBFt b\u1ECB g\u1EAFn U (l\xE0m tr\xF2n g\xF3i 20)`,
      sourceCount: totalRackCabinets + rackComponents.length
    });
    const cableMgrQty = Math.max(totalRackCabinets, Math.ceil((copperCables.length + fiberCables.length) / 24));
    if (cableMgrQty > 0) {
      pushAccessory({
        id: "acc_cable_manager_1u",
        group: "T\u1EE7 Rack & Patch",
        name: "Thanh qu\u1EA3n l\xFD c\xE1p ngang 1U c\xF3 n\u1EAFp \u0111\u1EADy",
        spec: "1 thanh / m\u1ED7i 24 tuy\u1EBFn \u0111\u1EA5u n\u1ED1i ho\u1EB7c t\u1ED1i thi\u1EC3u 1 thanh/t\u1EE7",
        unit: "Thanh",
        calculatedQty: cableMgrQty,
        orderQty: cableMgrQty,
        sourceRule: `${totalRackCabinets} t\u1EE7 Rack \xB7 ${patchPanelCount} Patch Panel \xB7 ${odfCount} ODF`,
        sourceCount: totalRackCabinets
      });
    }
  }
  const totalPhysicalRoutes = copperCables.length + fiberCables.length;
  if (totalPhysicalRoutes > 0) {
    pushAccessory({
      id: "acc_tia606_labels",
      group: "T\u1EE7 Rack & Patch",
      name: "B\u1ED9 nh\xE3n \u0111\xE1nh s\u1ED1 c\xE1p & c\u1ED5ng chu\u1EA9n TIA-606-C",
      spec: "G\u1EAFn 2 \u0111\u1EA7u m\u1ED7i tuy\u1EBFn c\xE1p v\xE0 m\u1EB7t tr\u01B0\u1EDBc thi\u1EBFt b\u1ECB \u0111\u1EA5u n\u1ED1i",
      unit: "B\u1ED9 nh\xE3n",
      calculatedQty: totalPhysicalRoutes * 2,
      orderQty: totalPhysicalRoutes * 2,
      sourceRule: `2 nh\xE3n \xD7 ${totalPhysicalRoutes} tuy\u1EBFn c\xE1p c\u1EA5u tr\xFAc`,
      sourceCount: totalPhysicalRoutes
    });
  }
  const poeSummary = computeProjectPoeSummary(project);
  if (poeSummary.totalPoeWatts > 0 && (poeSummary.status === "no_pse" || poeSummary.status === "overload")) {
    const deficitWatts = Math.max(0, poeSummary.totalPoeWatts - poeSummary.totalPoeBudgetWatts);
    const injectorQty = Math.max(1, Math.ceil(deficitWatts / 30));
    pushAccessory({
      id: "acc_poe_injector_deficit",
      group: "Ngu\u1ED3n & PoE",
      name: "B\u1ED9 c\u1EA5p ngu\u1ED3n PoE+ Injector 802.3at (30W) / Switch PoE b\u1ED5 sung",
      spec: `B\xF9 ph\u1EA7n thi\u1EBFu h\u1EE5t ng\xE2n s\xE1ch PoE (${deficitWatts} W)`,
      unit: "C\xE1i",
      calculatedQty: injectorQty,
      orderQty: injectorQty,
      sourceRule: `T\u1EA3i PoE ${poeSummary.totalPoeWatts}W v\u01B0\u1EE3t ng\xE2n s\xE1ch PSE ${poeSummary.totalPoeBudgetWatts}W`,
      sourceCount: poeSummary.poweredDeviceCount
    });
  }
  const devicesTotalVnd = allDeviceRows.reduce((s, r) => s + r.totalPriceVnd, 0);
  const cablesTotalVnd = allCableRows.reduce((s, r) => s + r.totalPriceVnd, 0);
  const accessoriesTotalVnd = inferredAccessories.reduce((s, r) => s + r.totalPriceVnd, 0);
  const estimatedGrandTotalVnd = devicesTotalVnd + cablesTotalVnd + accessoriesTotalVnd;
  const auxMaterialCostVnd = Math.round(estimatedGrandTotalVnd * (auxMaterialPct / 100));
  const laborTotalVnd = Math.round(laborWorkdays * laborUnitPriceVnd);
  const finalQuotationTotalVnd = estimatedGrandTotalVnd + auxMaterialCostVnd + laborTotalVnd;
  const quotation = {
    materialSubtotalVnd: estimatedGrandTotalVnd,
    auxMaterialPct,
    auxMaterialCostVnd,
    laborWorkdays,
    laborUnitPriceVnd,
    laborTotalVnd,
    finalQuotationTotalVnd
  };
  const cadCableTotalRawMeters = cadExtraction ? cadExtraction.cableBreakdown.reduce((s, b) => s + b.meters, 0) : 0;
  const routeTotalMeters = Math.round((cableBaseSummary.totalMeters + cadCableTotalRawMeters) * 10) / 10;
  const typeTotalMeters = Math.round(allCableRows.reduce((s, r) => s + r.rawMeters, 0) * 10) / 10;
  const floorTotalMetersRaw = floorFilteredCables.reduce((sum, c) => {
    const s = nodeMap.get(c.sourceNodeId);
    const t = nodeMap.get(c.targetNodeId);
    const resolvedFloor = s?.floorId || t?.floorId || project.activeFloorId;
    if (floorFilter && resolvedFloor !== floorFilter) return sum;
    return sum + (Number.isFinite(Number(c.lengthMeters)) ? Math.max(0, Number(c.lengthMeters)) : 0);
  }, 0);
  const floorTotalMeters = Math.round((floorTotalMetersRaw + cadCableTotalRawMeters) * 10) / 10;
  const deltaMeters = Math.round(Math.max(Math.abs(routeTotalMeters - typeTotalMeters), Math.abs(routeTotalMeters - floorTotalMeters)) * 10) / 10;
  const warnings = [];
  const over100mCopper = copperCables.filter((c) => (c.lengthMeters || 0) > 100);
  if (over100mCopper.length > 0) {
    warnings.push({
      severity: "warning",
      code: "TIA_COPPER_100M",
      message: `${over100mCopper.length} tuy\u1EBFn c\xE1p \u0111\u1ED3ng d\xE0i > 100m (v\u01B0\u1EE3t chu\u1EA9n TIA-568: ${over100mCopper.slice(0, 3).map((c) => c.cableCode || c.id).join(", ")}). C\xE2n nh\u1EAFc chuy\u1EC3n sang c\xE1p quang ho\u1EB7c th\xEAm Switch trung gian.`
    });
  }
  const over55mCat6HighSpeed = copperCables.filter(
    (c) => c.cableType === "CAT6_UTP" && (c.lengthMeters || 0) > 55 && (c.lengthMeters || 0) <= 100 && (c.bandwidth === "10G" || c.bandwidth === "25G" || c.bandwidth === "40G" || c.bandwidth === "100G")
  );
  if (over55mCat6HighSpeed.length > 0) {
    warnings.push({
      severity: "warning",
      code: "TIA_CAT6_10G_55M",
      message: `${over55mCat6HighSpeed.length} tuy\u1EBFn CAT6 UTP t\u1ED1c \u0111\u1ED9 10G+ d\xE0i > 55m (${over55mCat6HighSpeed.slice(0, 3).map((c) => c.cableCode || c.id).join(", ")}); n\xEAn \u0111\u1ED5i sang CAT6A STP ho\u1EB7c c\xE1p quang.`
    });
  }
  const zeroLengthCables = floorFilteredCables.filter((c) => !c.lengthMeters || c.lengthMeters <= 0);
  if (zeroLengthCables.length > 0) {
    warnings.push({
      severity: "warning",
      code: "CABLE_ZERO_LENGTH",
      message: `${zeroLengthCables.length} tuy\u1EBFn c\xE1p ch\u01B0a c\xF3 chi\u1EC1u d\xE0i th\u1EF1c t\u1EBF (> 0m); t\u1ED5ng m\xE9t c\xE1p c\xF3 th\u1EC3 b\u1ECB thi\u1EBFu.`
    });
  }
  if (floorFilteredCables.length > 0 && (!project.settings?.scale || project.settings.scale === 25)) {
    warnings.push({
      severity: "info",
      code: "DEFAULT_SCALE_UNSET",
      message: `B\u1EA3n v\u1EBD \u0111ang d\xF9ng t\u1EC9 l\u1EC7 m\u1EB7c \u0111\u1ECBnh (${project.settings?.scale || 25} px/m). H\xE3y hi\u1EC7u chu\u1EA9n th\u01B0\u1EDBc \u0111o tr\u01B0\u1EDBc khi ch\u1ED1t \u0111\u01A1n \u0111\u1EB7t h\xE0ng c\xE1p.`
    });
  }
  const unportedCables = floorFilteredCables.filter(
    (c) => !c.sourcePortId || c.sourcePortId === "Auto" || !c.targetPortId || c.targetPortId === "Auto"
  );
  if (unportedCables.length > 0) {
    warnings.push({
      severity: "info",
      code: "MISSING_PORT_ASSIGNMENT",
      message: `${unportedCables.length} tuy\u1EBFn c\xE1p ch\u01B0a g\xE1n c\u1ED5ng \u0111\u1EA5u n\u1ED1i c\u1EE5 th\u1EC3 (\u0111ang \u0111\u1EC3 Auto); n\xEAn g\xE1n c\u1ED5ng \u0111\u1EC3 xu\u1EA5t nh\xE3n TIA-606-C ch\xEDnh x\xE1c.`
    });
  }
  const passiveOrStructuralCategories = /* @__PURE__ */ new Set(["rack", "cloud", "patch_panel", "odf"]);
  const incompleteSpecAssets = floorFilteredAssets.filter((a) => {
    if (passiveOrStructuralCategories.has(a.category)) return false;
    const modelStr = (a.model || "").trim().toLowerCase();
    return !modelStr || modelStr === "standard" || modelStr === "generic" || !a.powerWatts || a.powerWatts <= 0;
  });
  if (incompleteSpecAssets.length > 0) {
    warnings.push({
      severity: "info",
      code: "MISSING_DEVICE_SPECS",
      message: `${incompleteSpecAssets.length} thi\u1EBFt b\u1ECB ho\u1EA1t \u0111\u1ED9ng ch\u01B0a \u0111\u1EE7 Model ho\u1EB7c c\xF4ng su\u1EA5t \u0111i\u1EC7n (W) (${incompleteSpecAssets.slice(0, 3).map((a) => a.name).join(", ")}); d\u1EF1 to\xE1n t\u1EA3i UPS c\xF3 th\u1EC3 th\u1EA5p h\u01A1n th\u1EF1c t\u1EBF.`
    });
  }
  const precision = {
    routeTotalMeters,
    typeTotalMeters,
    floorTotalMeters,
    deltaMeters,
    isConsistent: deltaMeters <= 0.2,
    warnings
  };
  return {
    reservePct: copperLossPct,
    assumptions,
    kpis: {
      deviceCount: nonRackAssets.length,
      rackCount: totalRackCabinets,
      usedRackU,
      totalRackU,
      networkDeviceCount,
      electricalDeviceCount,
      cableCount: cableBaseSummary.totalCount,
      rawCableMeters: totalCombinedRawCableMeters,
      totalCableWithReserveMeters,
      trayTotalMeters,
      trayRoutedCableCount: totalTrayRoutedCableCount,
      totalPowerWatts: totalWatts,
      totalPowerKw: Math.round(totalWatts / 1e3 * 100) / 100,
      recommendedUpsVa,
      totalWeightKg: Math.round(totalAssetWeightKg * 10) / 10,
      roomCount: filteredRooms.length,
      totalAreaM2,
      rackComponentCount: rackComponents.length,
      devicesTotalVnd,
      cablesTotalVnd,
      accessoriesTotalVnd,
      estimatedGrandTotalVnd
    },
    quotation,
    cadExtraction,
    deviceRows: filteredDeviceRows,
    cableRows,
    floorRows,
    roomRows,
    systemRows,
    rackSummaryRows,
    rackComponents,
    inferredAccessories,
    precision,
    availableCategories: Array.from(categorySet.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "vi"))
  };
}
var CATEGORY_LABELS_VI, DEFAULT_BOM_ASSUMPTIONS, NETWORK_CATEGORIES, ELECTRICAL_CATEGORIES, SYSTEM_GROUP_META, FIBER_CABLE_TYPES, COPPER_BULK_CABLE_TYPES;
var init_bomAggregator = __esm({
  "src/utils/bomAggregator.ts"() {
    init_cableRouting();
    init_poeCalculator();
    init_scaleUtils();
    init_rackGeometry();
    init_cadBomExtractor();
    init_bomPricingCatalog2();
    CATEGORY_LABELS_VI = {
      core_switch: "Switch Core",
      switch: "Switch M\u1EA1ng",
      router: "Router / Gateway",
      gateway: "Gateway / Bi\xEAn",
      firewall: "T\u01B0\u1EDDng l\u1EEDa Firewall",
      server: "M\xE1y ch\u1EE7 Server",
      storage: "L\u01B0u tr\u1EEF SAN / NAS",
      ups: "B\u1ED9 l\u01B0u \u0111i\u1EC7n UPS",
      pdu: "Thanh ngu\u1ED3n PDU",
      odf: "H\u1ED9p ph\u1ED1i quang ODF",
      patch_panel: "Patch Panel",
      rack: 'T\u1EE7 Rack 19"',
      rack_cabinet: 'T\u1EE7 Rack 19"',
      ap: "Wi-Fi Access Point",
      camera: "Camera CCTV",
      nvr: "\u0110\u1EA7u ghi NVR / DVR",
      cloud: "Cloud / WAN ISP",
      telecom_tower: "Tr\u1EA1m ph\xE1t s\xF3ng BTS",
      workstation: "M\xE1y tr\u1EA1m / PC",
      printer: "M\xE1y in m\u1EA1ng",
      electrical_panel: "T\u1EE7 \u0111i\u1EC7n MDB / DB",
      sensor: "C\u1EA3m bi\u1EBFn IoT",
      iot: "Thi\u1EBFt b\u1ECB IoT",
      cabling: "C\xE1p k\u1EBFt n\u1ED1i",
      other: "Thi\u1EBFt b\u1ECB kh\xE1c"
    };
    DEFAULT_BOM_ASSUMPTIONS = {
      serviceLoopMetersPerEnd: 3,
      dropHeightMeters: 0,
      floorHeightMeters: 3.8,
      copperLossPct: 15,
      fiberLossPct: 10,
      copperSpoolMeters: 305,
      fiberSpoolMeters: 1e3,
      upsHeadroomPct: 30
    };
    NETWORK_CATEGORIES = /* @__PURE__ */ new Set([
      "core_switch",
      "switch",
      "router",
      "gateway",
      "firewall",
      "ap",
      "camera",
      "nvr",
      "cloud",
      "server",
      "storage",
      "workstation",
      "patch_panel"
    ]);
    ELECTRICAL_CATEGORIES = /* @__PURE__ */ new Set([
      "ups",
      "pdu",
      "electrical_panel",
      "breaker",
      "generator",
      "ats",
      "transformer"
    ]);
    SYSTEM_GROUP_META = [
      { key: "network", label: "M\u1EA1ng l\xF5i & Chuy\u1EC3n m\u1EA1ch (Core/Dist/FW/Router)" },
      { key: "wifi", label: "M\u1EA1ng kh\xF4ng d\xE2y (Wi-Fi AP)" },
      { key: "cctv", label: "Camera Gi\xE1m s\xE1t & \u0110\u1EA7u ghi (CCTV / NVR)" },
      { key: "fiber_patch", label: "\u0110\u1EA5u n\u1ED1i Quang & \u0110\u1ED3ng (ODF / Patch Panel)" },
      { key: "rack", label: 'T\u1EE7 Rack 19" & C\u01A1 kh\xED' },
      { key: "power", label: "Ngu\u1ED3n \u0111i\u1EC7n, UPS & T\u1EE7 \u0111i\u1EC7n" },
      { key: "compute", label: "M\xE1y ch\u1EE7, L\u01B0u tr\u1EEF & Thi\u1EBFt b\u1ECB \u0111\u1EA7u cu\u1ED1i" }
    ];
    FIBER_CABLE_TYPES = /* @__PURE__ */ new Set(["FIBER_SM_OS2", "FIBER_MM_OM4"]);
    COPPER_BULK_CABLE_TYPES = /* @__PURE__ */ new Set(["CAT6_UTP", "CAT6A_STP"]);
  }
});

// src/utils/bomCsvExporter.ts
var init_bomCsvExporter = __esm({
  "src/utils/bomCsvExporter.ts"() {
    init_bomAggregator();
    init_handoverBundle();
    init_tracker();
  }
});

// src/utils/poeExport.ts
function describePoeReportFilterScope(project, options) {
  const parts = [];
  if (options?.floorId && options.floorId !== "all") {
    const floorName = project.floors.find((f) => f.id === options.floorId)?.name || options.floorId;
    parts.push(`T\u1EA7ng: ${floorName}`);
  } else {
    parts.push("T\u1EA5t c\u1EA3 c\xE1c t\u1EA7ng");
  }
  const search = (options?.searchQuery || "").trim();
  if (search) {
    parts.push(`T\xECm ki\u1EBFm: "${search}"`);
  }
  const hasMin = typeof options?.minWatts === "number" && Number.isFinite(options.minWatts) && options.minWatts >= 0;
  const hasMax = typeof options?.maxWatts === "number" && Number.isFinite(options.maxWatts) && options.maxWatts >= 0;
  if (hasMin && hasMax) {
    parts.push(`C\xF4ng su\u1EA5t: ${options.minWatts}\u2013${options.maxWatts} W`);
  } else if (hasMin) {
    parts.push(`C\xF4ng su\u1EA5t >= ${options.minWatts} W`);
  } else if (hasMax) {
    parts.push(`C\xF4ng su\u1EA5t <= ${options.maxWatts} W`);
  }
  return parts.join(" | ");
}
var init_poeExport = __esm({
  "src/utils/poeExport.ts"() {
    init_poeCalculator();
    init_bomCsvExporter();
    init_handoverBundle();
    init_tracker();
  }
});

// src/utils/excelService.ts
var excelService_exports = {};
__export(excelService_exports, {
  buildDetailedBomExcelWorkbook: () => buildDetailedBomExcelWorkbook,
  buildPoeStatsExcelWorkbook: () => buildPoeStatsExcelWorkbook,
  buildProjectExcelUint8Array: () => buildProjectExcelUint8Array,
  buildProjectExcelWorkbook: () => buildProjectExcelWorkbook,
  downloadExcelTemplate: () => downloadExcelTemplate,
  exportBomDetailedExcel: () => exportBomDetailedExcel,
  exportPoeStatsExcel: () => exportPoeStatsExcel,
  exportProjectToExcel: () => exportProjectToExcel,
  parseExcelDevices: () => parseExcelDevices
});
async function getExcelJS() {
  const mod = await import("exceljs");
  return mod.default ?? mod;
}
function addStyledSheet(wb, sheetName, columns, rows) {
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1 }]
  });
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  rows.forEach((row) => ws.addRow(row));
  const headerRow = ws.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1D4ED8" }
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      top: { style: "thin", color: { argb: "FF1E40AF" } },
      bottom: { style: "thin", color: { argb: "FF1E40AF" } },
      left: { style: "thin", color: { argb: "FF3B82F6" } },
      right: { style: "thin", color: { argb: "FF3B82F6" } }
    };
  });
  for (let r = 2; r <= rows.length + 1; r++) {
    const dataRow = ws.getRow(r);
    dataRow.eachCell((cell) => {
      cell.border = {
        bottom: { style: "hair", color: { argb: "FFCBD5E1" } }
      };
    });
  }
  if (columns.length > 0 && rows.length > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: rows.length + 1, column: columns.length }
    };
  }
  return ws;
}
async function triggerWorkbookDownload(wb, fileName) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
async function downloadExcelTemplate() {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = "HACHIHI Network & Electrical Designer";
  const columns = [
    { header: "M\xE3 T\xE0i S\u1EA3n (Asset Tag)", key: "assetTag", width: 20 },
    { header: "T\xEAn Thi\u1EBFt B\u1ECB", key: "name", width: 22 },
    { header: "Lo\u1EA1i Thi\u1EBFt B\u1ECB", key: "category", width: 16 },
    { header: "H\xE3ng S\u1EA3n Xu\u1EA5t", key: "vendor", width: 16 },
    { header: "Model", key: "model", width: 22 },
    { header: "\u0110\u1ECBa Ch\u1EC9 IP", key: "ip", width: 16 },
    { header: "Subnet Mask", key: "mask", width: 16 },
    { header: "Gateway", key: "gateway", width: 16 },
    { header: "VLAN", key: "vlan", width: 12 },
    { header: "T\u1EA7ng", key: "floor", width: 24 },
    { header: "Ph\xF2ng", key: "room", width: 28 },
    { header: "T\u1EE7 Rack", key: "rack", width: 28 },
    { header: "M\u1EB7t T\u1EE7 (front/rear)", key: "rackSide", width: 18 },
    { header: "V\u1ECB Tr\xED U", key: "uSlot", width: 12 },
    { header: "S\u1ED1 U", key: "uHeight", width: 8 },
    { header: "C\xF4ng Su\u1EA5t (W)", key: "watts", width: 14 },
    { header: "Kh\u1ED1i L\u01B0\u1EE3ng (kg)", key: "weight", width: 15 },
    { header: "Tr\u1EA1ng Th\xE1i", key: "status", width: 12 }
  ];
  const sampleRows = [
    {
      assetTag: "AST-0001",
      name: "SW-CORE-01",
      category: "core_switch",
      vendor: "Cisco",
      model: "Nexus 9336C-FX2",
      ip: "10.10.0.1",
      mask: "255.255.255.0",
      gateway: "10.10.0.254",
      vlan: "10, 20, 99",
      floor: "T\u1EA7ng 1 - S\u1EA3nh & L\u1EC5 t\xE2n",
      room: "Ph\xF2ng Server / MDF T\u1EA7ng 1",
      rack: "Rack MDF-01 (42U Server Room)",
      rackSide: "front",
      uSlot: 40,
      uHeight: 1,
      watts: 450,
      weight: 10.2,
      status: "online"
    },
    {
      assetTag: "AST-0002",
      name: "SW-ACCESS-FL01",
      category: "switch",
      vendor: "Cisco",
      model: "Catalyst C9300-24P",
      ip: "10.10.1.2",
      mask: "255.255.255.0",
      gateway: "10.10.1.1",
      vlan: "10, 20",
      floor: "T\u1EA7ng 1 - S\u1EA3nh & L\u1EC5 t\xE2n",
      room: "Ph\xF2ng Server / MDF T\u1EA7ng 1",
      rack: "Rack MDF-01 (42U Server Room)",
      rackSide: "front",
      uSlot: 36,
      uHeight: 1,
      watts: 380,
      weight: 7.4,
      status: "online"
    },
    {
      assetTag: "AST-0003",
      name: "SRV-DATABASE-01",
      category: "server",
      vendor: "Dell",
      model: "PowerEdge R760",
      ip: "10.10.50.11",
      mask: "255.255.255.0",
      gateway: "10.10.50.1",
      vlan: "50",
      floor: "T\u1EA7ng 1 - S\u1EA3nh & L\u1EC5 t\xE2n",
      room: "Ph\xF2ng Server / MDF T\u1EA7ng 1",
      rack: "Rack MDF-01 (42U Server Room)",
      rackSide: "front",
      uSlot: 24,
      uHeight: 2,
      watts: 750,
      weight: 28.5,
      status: "online"
    },
    {
      assetTag: "AST-0004",
      name: "CAM-CONG-CHINH",
      category: "camera",
      vendor: "Hikvision",
      model: "DS-2CD2186G2-ISU",
      ip: "10.10.100.11",
      mask: "255.255.255.0",
      gateway: "10.10.100.1",
      vlan: "100",
      floor: "T\u1EA7ng 1 - S\u1EA3nh & L\u1EC5 t\xE2n",
      room: "S\u1EA3nh L\u1EC5 t\xE2n & Check-in",
      rack: "",
      rackSide: "",
      uSlot: "",
      uHeight: 0,
      watts: 12,
      weight: 0.6,
      status: "online"
    }
  ];
  addStyledSheet(wb, "Mau_Thiet_Bi", columns, sampleRows);
  await triggerWorkbookDownload(wb, "HACHIHI_Mau_Nhap_Thiet_Bi.xlsx");
  trackTemplate("excel_device");
}
async function buildProjectExcelWorkbook(project) {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = project.author || "HACHIHI Designer";
  wb.created = /* @__PURE__ */ new Date();
  const assets = Object.values(project.assets);
  const totalWatts = assets.reduce((s, a) => s + (a.powerWatts || 0), 0);
  const totalWeightKg = assets.reduce((s, a) => s + (a.weightKg || 0), 0);
  const totalCableMeters = project.cables.reduce((s, c) => s + (c.lengthMeters || 0), 0);
  addStyledSheet(
    wb,
    "Tong_Quan",
    [
      { header: "H\u1EA1ng M\u1EE5c", key: "item", width: 32 },
      { header: "Gi\xE1 Tr\u1ECB", key: "value", width: 34 },
      { header: "Ghi Ch\xFA", key: "note", width: 42 }
    ],
    [
      { item: "T\xEAn D\u1EF1 \xC1n", value: project.name, note: `HACHIHI Network & Electrical Designer v${APP_VERSION} (${APP_BUILD_HASH})` },
      { item: "K\u1EF9 S\u01B0 / T\xE1c Gi\u1EA3", value: project.author, note: "" },
      { item: "Phi\xEAn B\u1EA3n T\xE0i Li\u1EC7u", value: project.version, note: `\u1EE8ng d\u1EE5ng v${APP_VERSION}` },
      { item: "Th\u1EDDi Gian Xu\u1EA5t", value: (/* @__PURE__ */ new Date()).toLocaleString("vi-VN"), note: "" },
      { item: "T\u1ED5ng S\u1ED1 T\xF2a Nh\xE0", value: project.buildings.length, note: "" },
      { item: "T\u1ED5ng S\u1ED1 T\u1EA7ng", value: project.floors.length, note: "" },
      { item: "T\u1ED5ng S\u1ED1 Ph\xF2ng / Khu V\u1EF1c", value: project.rooms.length, note: "" },
      { item: "T\u1ED5ng S\u1ED1 T\u1EE7 Rack", value: project.racks.length, note: "" },
      { item: "T\u1ED5ng S\u1ED1 Thi\u1EBFt B\u1ECB", value: assets.length, note: "" },
      { item: "T\u1ED5ng S\u1ED1 Tuy\u1EBFn C\xE1p", value: project.cables.length, note: `T\u1ED5ng chi\u1EC1u d\xE0i: ${totalCableMeters.toFixed(1)} m` },
      { item: "T\u1ED5ng C\xF4ng Su\u1EA5t \u0110i\u1EC7n (W)", value: totalWatts, note: `${(totalWatts / 1e3).toFixed(2)} kW` },
      { item: "T\u1ED5ng Kh\u1ED1i L\u01B0\u1EE3ng Thi\u1EBFt B\u1ECB (kg)", value: Number(totalWeightKg.toFixed(1)), note: "" }
    ]
  );
  const bomMap = /* @__PURE__ */ new Map();
  assets.forEach((a) => {
    const key = `${a.category}__${a.vendor}__${a.model}`;
    const existing = bomMap.get(key);
    const uH = a.rackId ? getAssetUHeight(a) : 0;
    if (existing) {
      existing.qty += 1;
    } else {
      bomMap.set(key, {
        category: a.category,
        vendor: a.vendor,
        model: a.model,
        qty: 1,
        uEach: uH,
        wattsEach: a.powerWatts || 0,
        weightEach: a.weightKg || 0
      });
    }
  });
  const bomRows = Array.from(bomMap.values()).map((item, idx) => ({
    stt: idx + 1,
    category: item.category,
    vendor: item.vendor,
    model: item.model,
    unit: "C\xE1i",
    qty: item.qty,
    uSize: item.uEach || "-",
    wattsEach: item.wattsEach,
    totalWatts: item.wattsEach * item.qty,
    totalWeight: Number((item.weightEach * item.qty).toFixed(1))
  }));
  project.racks.forEach((rk) => {
    bomRows.push({
      stt: bomRows.length + 1,
      category: "rack_cabinet",
      vendor: "HACHIHI",
      model: `T\u1EE7 Rack ${rk.totalUnits}U (${rk.widthMm}x${rk.depthMm}mm)`,
      unit: "T\u1EE7",
      qty: 1,
      uSize: rk.totalUnits,
      wattsEach: 0,
      totalWatts: 0,
      totalWeight: 110
    });
  });
  const cableBomMap = /* @__PURE__ */ new Map();
  project.cables.forEach((c) => {
    const existing = cableBomMap.get(c.cableType);
    if (existing) {
      existing.totalMeters += c.lengthMeters || 0;
    } else {
      cableBomMap.set(c.cableType, { type: c.cableType, totalMeters: c.lengthMeters || 0 });
    }
  });
  cableBomMap.forEach((cb) => {
    bomRows.push({
      stt: bomRows.length + 1,
      category: "cabling",
      vendor: "Standard",
      model: cb.type,
      unit: "M\xE9t (m)",
      qty: Number(cb.totalMeters.toFixed(1)),
      uSize: "-",
      wattsEach: 0,
      totalWatts: 0,
      totalWeight: 0
    });
  });
  const bomSheet = addStyledSheet(
    wb,
    "BOM_Vat_Tu",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "Nh\xF3m Thi\u1EBFt B\u1ECB", key: "category", width: 16 },
      { header: "H\xE3ng S\u1EA3n Xu\u1EA5t", key: "vendor", width: 18 },
      { header: "Model / M\xE3 Hi\u1EC7u", key: "model", width: 30 },
      { header: "\u0110\u01A1n V\u1ECB", key: "unit", width: 10 },
      { header: "S\u1ED1 L\u01B0\u1EE3ng", key: "qty", width: 12 },
      { header: "K\xEDch C\u1EE1 (U)", key: "uSize", width: 12 },
      { header: "C\xF4ng Su\u1EA5t \u0110\u01A1n V\u1ECB (W)", key: "wattsEach", width: 20 },
      { header: "T\u1ED5ng C\xF4ng Su\u1EA5t (W)", key: "totalWatts", width: 20 },
      { header: "T\u1ED5ng Kh\u1ED1i L\u01B0\u1EE3ng (kg)", key: "totalWeight", width: 20 }
    ],
    bomRows
  );
  if (bomRows.length > 0) {
    for (let r = 2; r <= bomRows.length + 1; r++) {
      const staticVal = Number(bomRows[r - 2].totalWatts) || 0;
      bomSheet.getCell(`I${r}`).value = { formula: `F${r}*H${r}`, result: staticVal };
    }
    const lastDataRow = bomRows.length + 1;
    const sumRowIdx = lastDataRow + 1;
    const totalW = bomRows.reduce((s, r) => s + (Number(r.totalWatts) || 0), 0);
    const totalKg = Number(bomRows.reduce((s, r) => s + (Number(r.totalWeight) || 0), 0).toFixed(1));
    const sumRow = bomSheet.getRow(sumRowIdx);
    sumRow.getCell(4).value = "T\u1ED4NG C\u1ED8NG BOM V\u1EACT T\u01AF";
    sumRow.getCell(9).value = { formula: `SUM(I2:I${lastDataRow})`, result: totalW };
    sumRow.getCell(10).value = { formula: `SUM(J2:J${lastDataRow})`, result: totalKg };
    sumRow.eachCell((cell) => {
      cell.font = { bold: true, size: 11 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
      cell.border = { top: { style: "thin", color: { argb: "FF1D4ED8" } } };
    });
  }
  const devicesRows = assets.map((a, idx) => {
    const floor = project.floors.find((f) => f.id === a.floorId)?.name || "Ch\u01B0a g\xE1n";
    const room = project.rooms.find((r) => r.id === a.roomId)?.name || "Ch\u01B0a g\xE1n";
    const rack = project.racks.find((rk) => rk.id === a.rackId)?.name || "";
    const uHeight = getAssetUHeight(a);
    return {
      stt: idx + 1,
      assetTag: a.assetTag,
      name: a.name,
      category: a.category,
      vendor: a.vendor,
      model: a.model,
      ip: a.ipAddress,
      mask: a.subnetMask,
      gateway: a.gateway,
      mac: a.macAddress,
      vlan: a.vlan,
      floor,
      room,
      rack,
      rackSide: a.rackId ? a.rackSide === "rear" ? "Sau" : "Tr\u01B0\u1EDBc" : "",
      uPos: a.rackUnitStart ? uHeight > 1 ? `U${a.rackUnitStart}-U${a.rackUnitStart + uHeight - 1}` : `U${a.rackUnitStart}` : "",
      watts: a.powerWatts || 0,
      weight: a.weightKg || 0,
      ports: a.ports?.length || 0,
      status: a.status
    };
  });
  addStyledSheet(
    wb,
    "Danh_Sach_Thiet_Bi",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "M\xE3 T\xE0i S\u1EA3n", key: "assetTag", width: 15 },
      { header: "T\xEAn Thi\u1EBFt B\u1ECB", key: "name", width: 22 },
      { header: "Ph\xE2n Lo\u1EA1i", key: "category", width: 15 },
      { header: "H\xE3ng S\u1EA3n Xu\u1EA5t", key: "vendor", width: 16 },
      { header: "Model", key: "model", width: 22 },
      { header: "\u0110\u1ECBa Ch\u1EC9 IP", key: "ip", width: 16 },
      { header: "Subnet Mask", key: "mask", width: 16 },
      { header: "Gateway", key: "gateway", width: 16 },
      { header: "MAC", key: "mac", width: 18 },
      { header: "VLAN", key: "vlan", width: 12 },
      { header: "T\u1EA7ng", key: "floor", width: 24 },
      { header: "Ph\xF2ng", key: "room", width: 24 },
      { header: "T\u1EE7 Rack", key: "rack", width: 24 },
      { header: "M\u1EB7t T\u1EE7", key: "rackSide", width: 10 },
      { header: "V\u1ECB Tr\xED U", key: "uPos", width: 12 },
      { header: "C\xF4ng Su\u1EA5t (W)", key: "watts", width: 14 },
      { header: "Kh\u1ED1i L\u01B0\u1EE3ng (kg)", key: "weight", width: 15 },
      { header: "S\u1ED1 C\u1ED5ng", key: "ports", width: 10 },
      { header: "Tr\u1EA1ng Th\xE1i", key: "status", width: 12 }
    ],
    devicesRows
  );
  const cablesRows = project.cables.map((c, idx) => {
    const srcNode = project.nodes.find((n) => n.id === c.sourceNodeId);
    const tgtNode = project.nodes.find((n) => n.id === c.targetNodeId);
    const srcAsset = srcNode?.assetId ? project.assets[srcNode.assetId] : void 0;
    const tgtAsset = tgtNode?.assetId ? project.assets[tgtNode.assetId] : void 0;
    return {
      stt: idx + 1,
      code: c.cableCode,
      label: c.label || "",
      type: c.cableType,
      bw: c.bandwidth,
      length: c.lengthMeters,
      srcName: srcNode?.label || "Ch\u01B0a r\xF5",
      srcIp: srcAsset?.ipAddress || "",
      srcPort: c.sourcePortId || "Auto",
      tgtName: tgtNode?.label || "Ch\u01B0a r\xF5",
      tgtIp: tgtAsset?.ipAddress || "",
      tgtPort: c.targetPortId || "Auto",
      vlan: c.vlan || "",
      routing: c.routingType,
      status: c.status,
      notes: c.notes || ""
    };
  });
  addStyledSheet(
    wb,
    "Ket_Noi_Cap",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "M\xE3 D\xE2y C\xE1p", key: "code", width: 15 },
      { header: "Nh\xE3n", key: "label", width: 16 },
      { header: "Lo\u1EA1i C\xE1p", key: "type", width: 16 },
      { header: "B\u0103ng Th\xF4ng", key: "bw", width: 12 },
      { header: "Chi\u1EC1u D\xE0i (m)", key: "length", width: 14 },
      { header: "Thi\u1EBFt B\u1ECB Ngu\u1ED3n", key: "srcName", width: 20 },
      { header: "IP Ngu\u1ED3n", key: "srcIp", width: 15 },
      { header: "C\u1ED5ng Ngu\u1ED3n", key: "srcPort", width: 14 },
      { header: "Thi\u1EBFt B\u1ECB \u0110\xEDch", key: "tgtName", width: 20 },
      { header: "IP \u0110\xEDch", key: "tgtIp", width: 15 },
      { header: "C\u1ED5ng \u0110\xEDch", key: "tgtPort", width: 14 },
      { header: "VLAN", key: "vlan", width: 12 },
      { header: "\u0110\u1ECBnh Tuy\u1EBFn", key: "routing", width: 14 },
      { header: "Tr\u1EA1ng Th\xE1i", key: "status", width: 12 },
      { header: "Ghi Ch\xFA", key: "notes", width: 24 }
    ],
    cablesRows
  );
  const rackDetailsRows = [];
  project.racks.forEach((rk) => {
    const stats = getRackStatistics(rk, project.assets);
    const floorName = project.floors.find((f) => f.id === rk.floorId)?.name || "Ch\u01B0a g\xE1n";
    const roomName = project.rooms.find((r) => r.id === rk.roomId)?.name || "Ch\u01B0a g\xE1n";
    const slotRows = [];
    Object.entries(rk.slots || {}).forEach(([u, devId]) => {
      slotRows.push({ side: "Tr\u01B0\u1EDBc (Front)", startU: parseInt(u, 10), devId });
    });
    Object.entries(rk.rearSlots || {}).forEach(([u, devId]) => {
      slotRows.push({ side: "Sau (Rear)", startU: parseInt(u, 10), devId });
    });
    slotRows.sort((a, b) => b.startU - a.startU);
    if (slotRows.length === 0) {
      rackDetailsRows.push({
        rackName: rk.name,
        size: `${rk.totalUnits}U (${rk.widthMm}x${rk.depthMm}mm)`,
        loc: `${floorName} / ${roomName}`,
        uSummary: `${stats.frontUsedUnits}U / ${stats.frontFreeUnits}U`,
        watts: stats.totalPowerWatts,
        load: `${stats.totalWeightKg.toFixed(1)} / ${stats.maxLoadKg}`,
        side: "-",
        uPos: "-",
        devName: "(T\u1EE7 tr\u1ED1ng)",
        model: "-",
        ip: "-"
      });
    } else {
      slotRows.forEach((row) => {
        const dev = project.assets[row.devId];
        const uH = getAssetUHeight(dev);
        rackDetailsRows.push({
          rackName: rk.name,
          size: `${rk.totalUnits}U (${rk.widthMm}x${rk.depthMm}mm)`,
          loc: `${floorName} / ${roomName}`,
          uSummary: `${stats.frontUsedUnits}U / ${stats.frontFreeUnits}U`,
          watts: stats.totalPowerWatts,
          load: `${stats.totalWeightKg.toFixed(1)} / ${stats.maxLoadKg}`,
          side: row.side,
          uPos: uH > 1 ? `U${row.startU}-U${row.startU + uH - 1}` : `U${row.startU}`,
          devName: dev?.name || row.devId,
          model: dev?.model || "",
          ip: dev?.ipAddress || ""
        });
      });
    }
  });
  addStyledSheet(
    wb,
    "Tu_Rack_Chi_Tiet",
    [
      { header: "T\u1EE7 Rack", key: "rackName", width: 26 },
      { header: "K\xEDch Th\u01B0\u1EDBc", key: "size", width: 22 },
      { header: "V\u1ECB Tr\xED", key: "loc", width: 32 },
      { header: "U \u0110\xE3 D\xF9ng / Tr\u1ED1ng (Tr\u01B0\u1EDBc)", key: "uSummary", width: 22 },
      { header: "T\u1ED5ng C\xF4ng Su\u1EA5t T\u1EE7 (W)", key: "watts", width: 20 },
      { header: "T\u1ED5ng T\u1EA3i T\u1EE7 (kg)", key: "load", width: 18 },
      { header: "M\u1EB7t G\xE1", key: "side", width: 14 },
      { header: "V\u1ECB Tr\xED U", key: "uPos", width: 12 },
      { header: "Thi\u1EBFt B\u1ECB", key: "devName", width: 22 },
      { header: "Model", key: "model", width: 22 },
      { header: "IP", key: "ip", width: 16 }
    ],
    rackDetailsRows
  );
  const areaRows = [];
  project.floors.forEach((fl) => {
    const roomsOnFloor = project.rooms.filter((r) => r.floorId === fl.id);
    const assetsOnFloor = assets.filter((a) => a.floorId === fl.id);
    const floorWatts = assetsOnFloor.reduce((s, a) => s + (a.powerWatts || 0), 0);
    areaRows.push({
      floor: fl.name,
      room: "(To\xE0n t\u1EA7ng)",
      type: fl.description,
      area: Number((fl.widthMeters * fl.depthMeters).toFixed(1)),
      count: assetsOnFloor.length,
      watts: floorWatts
    });
    roomsOnFloor.forEach((rm) => {
      const assetsInRoom = assetsOnFloor.filter((a) => a.roomId === rm.id);
      const roomWatts = assetsInRoom.reduce((s, a) => s + (a.powerWatts || 0), 0);
      const roomScale = normalizeScalePxPerMeter(project.settings?.scale);
      const areaM2 = rm.width * rm.height / roomScale ** 2;
      areaRows.push({
        floor: fl.name,
        room: rm.name,
        type: rm.type,
        area: Number(areaM2.toFixed(1)),
        count: assetsInRoom.length,
        watts: roomWatts
      });
    });
  });
  addStyledSheet(
    wb,
    "Theo_Khu_Vuc",
    [
      { header: "T\u1EA7ng", key: "floor", width: 26 },
      { header: "Ph\xF2ng / Khu V\u1EF1c", key: "room", width: 28 },
      { header: "Lo\u1EA1i Kh\xF4ng Gian", key: "type", width: 26 },
      { header: "Di\u1EC7n T\xEDch (m\xB2)", key: "area", width: 16 },
      { header: "S\u1ED1 Thi\u1EBFt B\u1ECB", key: "count", width: 14 },
      { header: "C\xF4ng Su\u1EA5t (W)", key: "watts", width: 16 }
    ],
    areaRows
  );
  return wb;
}
async function buildProjectExcelUint8Array(project) {
  const wb = await buildProjectExcelWorkbook(project);
  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
async function exportProjectToExcel(project) {
  const wb = await buildProjectExcelWorkbook(project);
  const fileName = `${project.name.replace(/\s+/g, "_")}_Ho_So_Ha_Tang.xlsx`;
  await triggerWorkbookDownload(wb, fileName);
  trackExport("excel");
}
async function buildDetailedBomExcelWorkbook(project, options) {
  const stats = computeProjectBomStats(project, options);
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = `${project.author || "HACHIHI"} \xB7 v${APP_VERSION}`;
  wb.created = /* @__PURE__ */ new Date();
  addStyledSheet(
    wb,
    "Tong_Hop",
    [
      { header: "Ch\u1EC9 ti\xEAu D\u1EF1 to\xE1n", key: "item", width: 34 },
      { header: "Gi\xE1 tr\u1ECB", key: "value", width: 24 },
      { header: "\u0110\u01A1n v\u1ECB / Ghi ch\xFA", key: "note", width: 46 }
    ],
    [
      { item: "D\u1EF1 \xE1n", value: project.name, note: `HACHIHI v${APP_VERSION} (${APP_BUILD_HASH})` },
      { item: "Thi\u1EBFt b\u1ECB ho\u1EA1t \u0111\u1ED9ng", value: stats.kpis.deviceCount, note: `${stats.kpis.networkDeviceCount} TB m\u1EA1ng \xB7 ${stats.kpis.electricalDeviceCount} TB \u0111i\u1EC7n` },
      { item: 'T\u1EE7 Server Rack 19"', value: stats.kpis.rackCount, note: `${stats.kpis.usedRackU}/${stats.kpis.totalRackU}U \u0111\xE3 l\u1EAFp \u0111\u1EB7t` },
      { item: "S\u1ED1 tuy\u1EBFn c\xE1p", value: stats.kpis.cableCount, note: `T\u1ED5ng chi\u1EC1u d\xE0i g\u1ED1c: ${stats.kpis.rawCableMeters} m` },
      { item: "T\u1ED5ng c\xE1p \u0111\u1EB7t h\xE0ng (k\xE8m d\u1EF1 ph\xF2ng & hao h\u1EE5t)", value: stats.kpis.totalCableWithReserveMeters, note: "m (t\xEDnh t\u1EEB gi\u1EA3 \u0111\u1ECBnh \u1EDF sheet Gia_Dinh_BOM)" },
      { item: "T\u1ED5ng c\xF4ng su\u1EA5t \u0111i\u1EC7n", value: stats.kpis.totalPowerWatts, note: `W (${stats.kpis.totalPowerKw} kW) \xB7 \u0110\u1EC1 xu\u1EA5t UPS >= ${stats.kpis.recommendedUpsVa} VA` },
      { item: "T\u1ED5ng kh\u1ED1i l\u01B0\u1EE3ng thi\u1EBFt b\u1ECB & t\u1EE7", value: stats.kpis.totalWeightKg, note: "kg" },
      { item: "D\u1EF1 to\xE1n Thi\u1EBFt b\u1ECB & T\u1EE7 Rack (VN\u0110)", value: stats.kpis.devicesTotalVnd, note: "VN\u0110 (ch\u01B0a VAT)" },
      { item: "D\u1EF1 to\xE1n D\xE2y c\xE1p (VN\u0110)", value: stats.kpis.cablesTotalVnd, note: "VN\u0110 (t\xEDnh theo m\xE9t \u0111\u1EB7t h\xE0ng)" },
      { item: "D\u1EF1 to\xE1n Ph\u1EE5 ki\u1EC7n & M\xE1ng c\xE1p (VN\u0110)", value: stats.kpis.accessoriesTotalVnd, note: "VN\u0110" },
      { item: "T\u1ED4NG D\u1EF0 TO\xC1N V\u1EACT T\u01AF T\u1EA0M T\xCDNH (VN\u0110)", value: stats.kpis.estimatedGrandTotalVnd, note: "VN\u0110" },
      { item: `V\u1EADt t\u01B0 ph\u1EE5 thi c\xF4ng (${stats.quotation.auxMaterialPct}%)`, value: stats.quotation.auxMaterialCostVnd, note: "H\u1EA1t m\u1EA1ng, d\xE2y th\xEDt, \u1ED1ng ru\u1ED9t g\xE0..." },
      { item: `Nh\xE2n c\xF4ng thi c\xF4ng (${stats.quotation.laborWorkdays} c\xF4ng)`, value: stats.quotation.laborTotalVnd, note: `${stats.quotation.laborWorkdays} c\xF4ng \xD7 ${stats.quotation.laborUnitPriceVnd.toLocaleString("vi-VN")} \u0111/c\xF4ng` },
      { item: "T\u1ED4NG B\xC1O GI\xC1 HO\xC0N THI\u1EC6N (VN\u0110)", value: stats.quotation.finalQuotationTotalVnd, note: "V\u1EADt t\u01B0 + V\u1EADt t\u01B0 ph\u1EE5 + Nh\xE2n c\xF4ng (ch\u01B0a VAT)" },
      { item: "\u0110\u1ED1i so\xE1t ch\xE9o t\u1ED5ng m\xE9t c\xE1p (Tuy\u1EBFn / Lo\u1EA1i / T\u1EA7ng)", value: stats.precision.isConsistent ? "Kh\u1EDBp ho\xE0n to\xE0n" : `L\u1EC7ch ${stats.precision.deltaMeters} m`, note: `${stats.precision.routeTotalMeters}m / ${stats.precision.typeTotalMeters}m / ${stats.precision.floorTotalMeters}m` }
    ]
  );
  const detailRows = [];
  stats.deviceRows.forEach((d, i) => {
    detailRows.push({
      stt: i + 1,
      sku: d.sku,
      group: "Thi\u1EBFt b\u1ECB & T\u1EE7 Rack",
      type: d.categoryLabel,
      spec: `${d.vendor} \xB7 ${d.model}`,
      unit: d.unit,
      qty: d.quantity,
      unitW: d.unitWatts,
      totalW: d.totalWatts,
      unitKg: d.unitWeightKg,
      totalKg: d.totalWeightKg,
      unitPrice: d.unitPriceVnd,
      totalPrice: d.totalPriceVnd,
      note: d.devicePreviews.slice(0, 6).join(", ")
    });
  });
  const cableStartIdx = detailRows.length + 2;
  stats.cableRows.forEach((c) => {
    const verticalNote = c.verticalRiseMeters > 0 ? ` \xB7 +${c.verticalRiseMeters}m v\u01B0\u1EE3t t\u1EA7ng` : "";
    const dropNote = c.dropHeightMeters > 0 ? ` \xB7 +${c.dropHeightMeters}m th\u1EA3 tr\u1EA7n` : "";
    detailRows.push({
      stt: detailRows.length + 1,
      sku: c.sku,
      group: "D\xE2y c\xE1p k\u1EBFt n\u1ED1i",
      type: c.label,
      spec: `${c.count} tuy\u1EBFn \xB7 g\u1ED1c ${c.rawMeters}m${verticalNote}${dropNote} \xB7 +${c.serviceLoopMeters}m \u0111\u1EA7u c\xE1p \xB7 +${c.lossPct}%`,
      unit: "m",
      qty: c.totalWithReserveMeters,
      unitW: 0,
      totalW: 0,
      unitKg: 0,
      totalKg: 0,
      unitPrice: c.unitPriceVnd,
      totalPrice: c.totalPriceVnd,
      note: c.estimatedSpools ? `~${c.estimatedSpools} cu\u1ED9n (${c.spoolLengthMeters}m/cu\u1ED9n)` : `${c.count} tuy\u1EBFn`
    });
  });
  const detailWs = addStyledSheet(
    wb,
    "Chi_Tiet_BOM",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "M\xE3 SKU", key: "sku", width: 18 },
      { header: "Nh\xF3m", key: "group", width: 18 },
      { header: "H\u1EA1ng m\u1EE5c", key: "type", width: 24 },
      { header: "H\xE3ng / Quy c\xE1ch", key: "spec", width: 34 },
      { header: "\u0110VT", key: "unit", width: 8 },
      { header: "S\u1ED1 l\u01B0\u1EE3ng", key: "qty", width: 12 },
      { header: "CS \u0111\u01A1n v\u1ECB (W)", key: "unitW", width: 14 },
      { header: "T\u1ED5ng CS (W)", key: "totalW", width: 14 },
      { header: "KL \u0111\u01A1n v\u1ECB (kg)", key: "unitKg", width: 14 },
      { header: "T\u1ED5ng KL (kg)", key: "totalKg", width: 14 },
      { header: "\u0110\u01A1n gi\xE1 (VN\u0110)", key: "unitPrice", width: 16 },
      { header: "Th\xE0nh ti\u1EC1n (VN\u0110)", key: "totalPrice", width: 18 },
      { header: "Ghi ch\xFA", key: "note", width: 32 }
    ],
    detailRows
  );
  if (detailRows.length > 0) {
    for (let r = 2; r < cableStartIdx; r++) {
      const item = detailRows[r - 2];
      detailWs.getCell(`I${r}`).value = { formula: `G${r}*H${r}`, result: Number(item.totalW) || 0 };
      detailWs.getCell(`K${r}`).value = { formula: `G${r}*J${r}`, result: Number(item.totalKg) || 0 };
      detailWs.getCell(`M${r}`).value = { formula: `G${r}*L${r}`, result: Number(item.totalPrice) || 0 };
    }
    const lastRow = detailRows.length + 1;
    for (let r = cableStartIdx; r <= lastRow; r++) {
      const item = detailRows[r - 2];
      detailWs.getCell(`M${r}`).value = { formula: `ROUND(G${r}*L${r},0)`, result: Number(item.totalPrice) || 0 };
    }
    const sumRow = detailWs.getRow(lastRow + 1);
    sumRow.getCell(5).value = "T\u1ED4NG C\u1ED8NG CHI TI\u1EBET BOM";
    sumRow.getCell(9).value = { formula: `SUM(I2:I${lastRow})`, result: stats.kpis.totalPowerWatts };
    sumRow.getCell(11).value = { formula: `SUM(K2:K${lastRow})`, result: stats.kpis.totalWeightKg };
    sumRow.getCell(13).value = {
      formula: `SUM(M2:M${lastRow})`,
      result: stats.kpis.devicesTotalVnd + stats.kpis.cablesTotalVnd
    };
    sumRow.eachCell((c) => {
      c.font = { bold: true, size: 11 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
    });
  }
  addStyledSheet(
    wb,
    "Theo_Tang",
    [
      { header: "T\u1EA7ng", key: "floorName", width: 28 },
      { header: "S\u1ED1 ph\xF2ng", key: "roomCount", width: 12 },
      { header: "Di\u1EC7n t\xEDch (m\xB2)", key: "areaM2", width: 14 },
      { header: "Thi\u1EBFt b\u1ECB", key: "deviceCount", width: 12 },
      { header: "T\u1EE7 Rack", key: "rackCount", width: 12 },
      { header: "Tuy\u1EBFn c\xE1p", key: "cableCount", width: 12 },
      { header: "T\u1ED5ng \u0111i\u1EC7n (W)", key: "totalPowerWatts", width: 16 },
      { header: "Kh\u1ED1i l\u01B0\u1EE3ng (kg)", key: "totalWeightKg", width: 16 }
    ],
    stats.floorRows.map((fl) => ({
      floorName: fl.floorName,
      roomCount: fl.roomCount,
      areaM2: fl.areaM2,
      deviceCount: fl.deviceCount,
      rackCount: fl.rackCount,
      cableCount: fl.cableCount,
      totalPowerWatts: fl.totalPowerWatts,
      totalWeightKg: fl.totalWeightKg
    }))
  );
  const floorById = new Map(project.floors.map((f) => [f.id, f]));
  const nodeById = new Map(project.nodes.map((n) => [n.id, n]));
  const routeRows = (project.cables || []).map((c, idx) => {
    const srcNode = nodeById.get(c.sourceNodeId);
    const tgtNode = nodeById.get(c.targetNodeId);
    const src = srcNode?.label || "\u2014";
    const tgt = tgtNode?.label || "\u2014";
    const rawM = Number(c.lengthMeters) || 0;
    const isDac = c.cableType === "DAC_10G";
    const isFiber = c.cableType === "FIBER_SM_OS2" || c.cableType === "FIBER_MM_OM4";
    const srcFl = srcNode?.floorId ? floorById.get(srcNode.floorId) : void 0;
    const tgtFl = tgtNode?.floorId ? floorById.get(tgtNode.floorId) : void 0;
    const verticalM = !isDac && srcFl && tgtFl && srcFl.id !== tgtFl.id ? Math.round(Math.abs(srcFl.level - tgtFl.level) * stats.assumptions.floorHeightMeters * 10) / 10 : 0;
    const dropM = isDac ? 0 : Math.round(stats.assumptions.dropHeightMeters * 2 * 10) / 10;
    const loopM = isDac || c.cableType === "POWER_AC" ? 0 : stats.assumptions.serviceLoopMetersPerEnd * 2;
    const loss = isFiber ? stats.assumptions.fiberLossPct : isDac ? 0 : stats.assumptions.copperLossPct;
    const totalM = Math.round((rawM + verticalM + dropM + loopM) * (1 + loss / 100) * 10) / 10;
    return {
      stt: idx + 1,
      code: c.cableCode || c.id,
      type: c.cableType,
      src,
      tgt,
      rawMeters: rawM,
      verticalMeters: verticalM,
      dropMeters: dropM,
      loopMeters: loopM,
      lossPct: loss,
      totalMeters: totalM
    };
  });
  const routesWs = addStyledSheet(
    wb,
    "Cap_Tung_Tuyen",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "M\xE3 tuy\u1EBFn c\xE1p", key: "code", width: 16 },
      { header: "Lo\u1EA1i c\xE1p", key: "type", width: 16 },
      { header: "Thi\u1EBFt b\u1ECB ngu\u1ED3n", key: "src", width: 22 },
      { header: "Thi\u1EBFt b\u1ECB \u0111\xEDch", key: "tgt", width: 22 },
      { header: "D\xE0i ngang (m)", key: "rawMeters", width: 14 },
      { header: "V\u01B0\u1EE3t t\u1EA7ng (m)", key: "verticalMeters", width: 14 },
      { header: "Th\u1EA3 tr\u1EA7n 2 \u0111\u1EA7u (m)", key: "dropMeters", width: 18 },
      { header: "\u0110\u1EA7u c\xE1p A/B (m)", key: "loopMeters", width: 16 },
      { header: "Hao h\u1EE5t (%)", key: "lossPct", width: 12 },
      { header: "T\u1ED5ng \u0111\u1EB7t h\xE0ng (m)", key: "totalMeters", width: 18 }
    ],
    routeRows
  );
  if (routeRows.length > 0) {
    for (let r = 2; r <= routeRows.length + 1; r++) {
      const item = routeRows[r - 2];
      const isDac = item.type === "DAC_10G";
      const isBulk = !isDac && item.type !== "POWER_AC";
      const isFiber = item.type === "FIBER_SM_OS2" || item.type === "FIBER_MM_OM4";
      if (!isDac) {
        routesWs.getCell(`H${r}`).value = { formula: "Gia_Dinh_BOM!$B$8*2", result: item.dropMeters };
      }
      if (isBulk) {
        routesWs.getCell(`I${r}`).value = { formula: "Gia_Dinh_BOM!$B$2*2", result: item.loopMeters };
      }
      if (!isDac) {
        routesWs.getCell(`J${r}`).value = {
          formula: isFiber ? "Gia_Dinh_BOM!$B$4" : "Gia_Dinh_BOM!$B$3",
          result: item.lossPct
        };
      }
      routesWs.getCell(`K${r}`).value = {
        formula: `ROUND((F${r}+G${r}+H${r}+I${r})*(1+J${r}/100),1)`,
        result: item.totalMeters
      };
    }
    const lastR = routeRows.length + 1;
    const sumR = routesWs.getRow(lastR + 1);
    sumR.getCell(4).value = "T\u1ED4NG CHI\u1EC0U D\xC0I C\xC1P";
    sumR.getCell(6).value = {
      formula: `SUM(F2:F${lastR})`,
      result: routeRows.reduce((s, x) => s + x.rawMeters, 0)
    };
    sumR.getCell(7).value = {
      formula: `SUM(G2:G${lastR})`,
      result: Number(routeRows.reduce((s, x) => s + x.verticalMeters, 0).toFixed(1))
    };
    sumR.getCell(11).value = {
      formula: `SUM(K2:K${lastR})`,
      result: Number(routeRows.reduce((s, x) => s + x.totalMeters, 0).toFixed(1))
    };
    sumR.eachCell((c) => {
      c.font = { bold: true, size: 11 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
    });
  }
  addStyledSheet(
    wb,
    "Phu_Kien_Suy_Ra",
    [
      { header: "M\xE3 SKU", key: "sku", width: 18 },
      { header: "Nh\xF3m", key: "group", width: 18 },
      { header: "T\xEAn v\u1EADt t\u01B0 / ph\u1EE5 ki\u1EC7n", key: "name", width: 38 },
      { header: "Quy c\xE1ch", key: "spec", width: 38 },
      { header: "\u0110VT", key: "unit", width: 10 },
      { header: "SL t\xEDnh to\xE1n", key: "calcQty", width: 14 },
      { header: "SL \u0111\u1EC1 xu\u1EA5t \u0111\u1EB7t", key: "orderQty", width: 15 },
      { header: "\u0110\u01A1n gi\xE1 (VN\u0110)", key: "unitPrice", width: 16 },
      { header: "Th\xE0nh ti\u1EC1n (VN\u0110)", key: "totalPrice", width: 18 },
      { header: "Quy t\u1EAFc truy v\u1EBFt t\u1EEB b\u1EA3n v\u1EBD", key: "sourceRule", width: 42 }
    ],
    stats.inferredAccessories.map((acc) => ({
      sku: acc.sku,
      group: acc.group,
      name: acc.name,
      spec: acc.spec,
      unit: acc.unit,
      calcQty: acc.calculatedQty,
      orderQty: acc.orderQty,
      unitPrice: acc.unitPriceVnd,
      totalPrice: acc.totalPriceVnd,
      sourceRule: acc.sourceRule
    }))
  );
  addStyledSheet(
    wb,
    "Theo_He_Thong",
    [
      { header: "H\u1EC7 th\u1ED1ng", key: "systemLabel", width: 36 },
      { header: "Thi\u1EBFt b\u1ECB", key: "deviceCount", width: 12 },
      { header: "Tuy\u1EBFn c\xE1p", key: "cableCount", width: 12 },
      { header: "M\xE9t c\xE1p \u0111\u1EB7t h\xE0ng (m)", key: "cableMeters", width: 20 },
      { header: "C\xF4ng su\u1EA5t (W)", key: "totalPowerWatts", width: 15 },
      { header: "D\u1EF1 to\xE1n (VN\u0110)", key: "estimatedCostVnd", width: 20 },
      { header: "Chi ti\u1EBFt h\u1EA1ng m\u1EE5c", key: "items", width: 45 }
    ],
    stats.systemRows.map((sys) => ({
      systemLabel: sys.systemLabel,
      deviceCount: sys.deviceCount,
      cableCount: sys.cableCount,
      cableMeters: sys.cableMeters,
      totalPowerWatts: sys.totalPowerWatts,
      estimatedCostVnd: sys.estimatedCostVnd,
      items: sys.itemSummaries.join("; ")
    }))
  );
  addStyledSheet(
    wb,
    "Gia_Dinh_BOM",
    [
      { header: "Th\xF4ng s\u1ED1 gi\u1EA3 \u0111\u1ECBnh BOM", key: "param", width: 40 },
      { header: "Gi\xE1 tr\u1ECB \xE1p d\u1EE5ng", key: "value", width: 18 },
      { header: "\u0110\u01A1n v\u1ECB", key: "unit", width: 14 },
      { header: "Gi\u1EA3i th\xEDch c\xF4ng th\u1EE9c", key: "note", width: 48 }
    ],
    [
      { param: "D\u1EF1 ph\xF2ng m\u1ED7i \u0111\u1EA7u c\xE1p (Service loop)", value: stats.assumptions.serviceLoopMetersPerEnd, unit: "m / \u0111\u1EA7u", note: "C\u1ED9ng th\xEAm 2 \u0111\u1EA7u m\u1ED7i tuy\u1EBFn tr\u01B0\u1EDBc khi nh\xE2n hao h\u1EE5t" },
      { param: "H\u1EC7 s\u1ED1 hao h\u1EE5t c\xE1p \u0111\u1ED3ng", value: stats.assumptions.copperLossPct, unit: "%", note: "\xC1p d\u1EE5ng cho Cat6, Cat6A v\xE0 d\xE2y ngu\u1ED3n" },
      { param: "H\u1EC7 s\u1ED1 hao h\u1EE5t c\xE1p quang", value: stats.assumptions.fiberLossPct, unit: "%", note: "\xC1p d\u1EE5ng cho OS2 v\xE0 OM4" },
      { param: "Quy c\xE1ch cu\u1ED9n c\xE1p \u0111\u1ED3ng", value: stats.assumptions.copperSpoolMeters, unit: "m / cu\u1ED9n", note: "L\xE0m tr\xF2n l\xEAn s\u1ED1 nguy\xEAn cu\u1ED9n (m\u1EB7c \u0111\u1ECBnh 305m)" },
      { param: "Quy c\xE1ch cu\u1ED9n c\xE1p quang", value: stats.assumptions.fiberSpoolMeters, unit: "m / cu\u1ED9n", note: "L\xE0m tr\xF2n l\xEAn s\u1ED1 nguy\xEAn cu\u1ED9n (m\u1EB7c \u0111\u1ECBnh 1000m)" },
      { param: "H\u1EC7 s\u1ED1 d\u1EF1 ph\xF2ng c\xF4ng su\u1EA5t UPS", value: stats.assumptions.upsHeadroomPct, unit: "%", note: "H\u1EC7 s\u1ED1 an to\xE0n tr\u01B0\u1EDBc khi quy \u0111\u1ED5i VA (cos \u03C6 = 0.8)" },
      { param: "Chi\u1EC1u cao th\u1EA3 tr\u1EA7n / l\xEAn xu\u1ED1ng (Drop)", value: stats.assumptions.dropHeightMeters, unit: "m / \u0111\u1EA7u", note: "C\u1ED9ng 2 \u0111\u1EA7u m\u1ED7i tuy\u1EBFn (tr\u1EEB DAC) tr\u01B0\u1EDBc khi nh\xE2n hao h\u1EE5t" },
      { param: "Chi\u1EC1u cao th\xF4ng t\u1EA7ng chu\u1EA9n", value: stats.assumptions.floorHeightMeters, unit: "m / t\u1EA7ng", note: "Nh\xE2n v\u1EDBi s\u1ED1 t\u1EA7ng ch\xEAnh l\u1EC7ch c\u1EE7a tuy\u1EBFn c\xE1p li\xEAn t\u1EA7ng" }
    ]
  );
  return wb;
}
async function exportBomDetailedExcel(project, options) {
  const wb = await buildDetailedBomExcelWorkbook(project, options);
  const fileName = `${project.name.replace(/\s+/g, "_")}_BOM_Du_Toan.xlsx`;
  await triggerWorkbookDownload(wb, fileName);
  trackExport("excel_bom");
}
async function buildPoeStatsExcelWorkbook(project, options) {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = project.author || "HACHIHI Network & Electrical Designer";
  wb.created = /* @__PURE__ */ new Date();
  const report = computeBomPoeReport(project, options);
  const { summary, devices, pseDevices } = report;
  const filterScope = describePoeReportFilterScope(project, options);
  const overviewRows = [
    { item: "T\xEAn D\u1EF1 \xC1n", value: project.name || "HACHIHI Project", note: `HACHIHI v${APP_VERSION}` },
    { item: "Th\u1EDDi Gian Xu\u1EA5t", value: (/* @__PURE__ */ new Date()).toLocaleString("vi-VN"), note: "" },
    { item: "Ph\u1EA1m Vi / B\u1ED9 L\u1ECDc \xC1p D\u1EE5ng", value: filterScope, note: report.isFiltered ? "\u0110ang b\u1EADt b\u1ED9 l\u1ECDc" : "To\xE0n b\u1ED9 d\u1EF1 \xE1n" },
    { item: "S\u1ED1 Thi\u1EBFt B\u1ECB Ti\xEAu Th\u1EE5 PoE (PD)", value: devices.length, note: `T\u1ED5ng trong v\xF9ng t\u1EA7ng: ${summary.poweredDeviceCount} thi\u1EBFt b\u1ECB` },
    { item: "T\u1ED5ng C\xF4ng Su\u1EA5t Ti\xEAu Th\u1EE5 PoE (\u0111ang l\u1ECDc) (W)", value: report.filteredTotalPoeWatts, note: "T\u1ED5ng c\xF4ng su\u1EA5t c\u1EE7a c\xE1c thi\u1EBFt b\u1ECB kh\u1EDBp b\u1ED9 l\u1ECDc" },
    { item: "T\u1ED5ng C\xF4ng Su\u1EA5t Ti\xEAu Th\u1EE5 PoE (v\xF9ng t\u1EA7ng) (W)", value: summary.totalPoeWatts, note: "T\u1ED5ng t\u1EA3i PoE c\u1EE7a to\xE0n t\u1EA7ng / d\u1EF1 \xE1n" },
    { item: "S\u1ED1 Thi\u1EBFt B\u1ECB C\u1EA5p Ngu\u1ED3n PoE (PSE)", value: summary.pseDeviceCount, note: "Switch PoE / NVR PoE" },
    { item: "T\u1ED5ng Ng\xE2n S\xE1ch Ngu\u1ED3n PoE (PSE) (W)", value: summary.totalPoeBudgetWatts, note: "" },
    { item: "C\xF4ng Su\u1EA5t PoE D\u1EF1 Ph\xF2ng (W)", value: summary.headroomWatts, note: POE_BUDGET_STATUS_LABELS[summary.status] },
    { item: "M\u1EE9c S\u1EED D\u1EE5ng PoE (%)", value: summary.utilizationPct !== null ? `${summary.utilizationPct}%` : "\u2014", note: "" }
  ];
  summary.byCategory.forEach((cat) => {
    overviewRows.push({
      item: `Ph\xE2n b\u1ED5 nh\xF3m: ${cat.label}`,
      value: cat.totalWatts,
      note: `${cat.count} thi\u1EBFt b\u1ECB (${cat.percentage}% t\u1ED5ng t\u1EA3i PoE)`
    });
  });
  addStyledSheet(
    wb,
    "Tong_Quan_PoE",
    [
      { header: "Ch\u1EC9 S\u1ED1 / H\u1EA1ng M\u1EE5c PoE", key: "item", width: 42 },
      { header: "Gi\xE1 Tr\u1ECB", key: "value", width: 30 },
      { header: "Ghi Ch\xFA", key: "note", width: 44 }
    ],
    overviewRows
  );
  const pdRows = devices.map((dev, idx) => ({
    stt: idx + 1,
    name: dev.name,
    category: dev.categoryLabel,
    vendor: dev.vendor,
    model: dev.model || "\u2014",
    ip: dev.ipAddress || "\u2014",
    floor: dev.floorName,
    rack: dev.rackName || "\u2014",
    standard: dev.poeStandardLabel,
    source: dev.sourceLabel,
    ports: dev.poePortCount,
    watts: dev.watts
  }));
  const pdSheet = addStyledSheet(
    wb,
    "Thiet_Bi_Tieu_Thu_PoE",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "T\xEAn Thi\u1EBFt B\u1ECB", key: "name", width: 26 },
      { header: "Lo\u1EA1i", key: "category", width: 16 },
      { header: "H\xE3ng S\u1EA3n Xu\u1EA5t", key: "vendor", width: 16 },
      { header: "Model", key: "model", width: 24 },
      { header: "\u0110\u1ECBa Ch\u1EC9 IP", key: "ip", width: 16 },
      { header: "T\u1EA7ng", key: "floor", width: 24 },
      { header: "T\u1EE7 Rack", key: "rack", width: 20 },
      { header: "Chu\u1EA9n PoE", key: "standard", width: 12 },
      { header: "Ngu\u1ED3n \u0110\u1ECBnh M\u1EE9c", key: "source", width: 18 },
      { header: "S\u1ED1 C\u1ED5ng PoE", key: "ports", width: 13 },
      { header: "C\xF4ng Su\u1EA5t PoE (W)", key: "watts", width: 18 }
    ],
    pdRows
  );
  if (pdRows.length > 0) {
    const lastPdRow = pdRows.length + 1;
    const sumRow = pdSheet.getRow(lastPdRow + 1);
    sumRow.getCell(2).value = `T\u1ED4NG C\xD4NG SU\u1EA4T TI\xCAU TH\u1EE4 PoE (${pdRows.length} thi\u1EBFt b\u1ECB)`;
    sumRow.getCell(12).value = {
      formula: `SUM(L2:L${lastPdRow})`,
      result: report.filteredTotalPoeWatts
    };
    sumRow.eachCell((c) => {
      c.font = { bold: true, size: 11 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
      c.border = { top: { style: "thin", color: { argb: "FF1D4ED8" } } };
    });
  }
  const pseRows = pseDevices.map((pse, idx) => ({
    stt: idx + 1,
    name: pse.name,
    category: pse.categoryLabel,
    vendor: pse.vendor,
    model: pse.model || "\u2014",
    ip: pse.ipAddress || "\u2014",
    floor: pse.floorName,
    rack: pse.rackName || "\u2014",
    ports: pse.poePortCount || 0,
    pdCount: pse.connectedPdCount,
    consumedWatts: pse.consumedWatts,
    budgetWatts: pse.budgetWatts,
    headroomWatts: pse.headroomWatts,
    utilization: pse.utilizationPct !== null ? `${pse.utilizationPct}%` : "\u2014",
    status: POE_BUDGET_STATUS_LABELS[pse.status]
  }));
  const pseSheet = addStyledSheet(
    wb,
    "Thiet_Bi_Cap_Nguon_PSE",
    [
      { header: "STT", key: "stt", width: 7 },
      { header: "Thi\u1EBFt B\u1ECB C\u1EA5p Ngu\u1ED3n", key: "name", width: 26 },
      { header: "Lo\u1EA1i", key: "category", width: 16 },
      { header: "H\xE3ng S\u1EA3n Xu\u1EA5t", key: "vendor", width: 16 },
      { header: "Model", key: "model", width: 24 },
      { header: "\u0110\u1ECBa Ch\u1EC9 IP", key: "ip", width: 16 },
      { header: "T\u1EA7ng", key: "floor", width: 24 },
      { header: "T\u1EE7 Rack", key: "rack", width: 20 },
      { header: "C\u1ED5ng PoE", key: "ports", width: 11 },
      { header: "TB \u0110ang C\u1EA5p", key: "pdCount", width: 13 },
      { header: "\u0110\xE3 C\u1EA5p (W)", key: "consumedWatts", width: 14 },
      { header: "Ng\xE2n S\xE1ch (W)", key: "budgetWatts", width: 15 },
      { header: "D\u1EF1 Ph\xF2ng (W)", key: "headroomWatts", width: 15 },
      { header: "M\u1EE9c T\u1EA3i (%)", key: "utilization", width: 13 },
      { header: "Tr\u1EA1ng Th\xE1i", key: "status", width: 20 }
    ],
    pseRows
  );
  if (pseRows.length > 0) {
    const lastPseRow = pseRows.length + 1;
    const totalConsumed = Math.round(pseDevices.reduce((s, p) => s + p.consumedWatts, 0) * 10) / 10;
    const sumRow = pseSheet.getRow(lastPseRow + 1);
    sumRow.getCell(2).value = `T\u1ED4NG NGU\u1ED2N C\u1EA4P PoE (${pseRows.length} thi\u1EBFt b\u1ECB)`;
    sumRow.getCell(11).value = {
      formula: `SUM(K2:K${lastPseRow})`,
      result: totalConsumed
    };
    sumRow.getCell(12).value = {
      formula: `SUM(L2:L${lastPseRow})`,
      result: report.filteredTotalBudgetWatts
    };
    sumRow.getCell(13).value = {
      formula: `L${lastPseRow + 1}-K${lastPseRow + 1}`,
      result: Math.round((report.filteredTotalBudgetWatts - totalConsumed) * 10) / 10
    };
    sumRow.eachCell((c) => {
      c.font = { bold: true, size: 11 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
      c.border = { top: { style: "thin", color: { argb: "FF1D4ED8" } } };
    });
  }
  const baseName = sanitizeArchiveBaseName(project.name || "HACHIHI_Project");
  return {
    wb,
    report,
    filename: `${baseName}_PoE_Statistics.xlsx`
  };
}
async function exportPoeStatsExcel(project, options) {
  const { wb, report, filename } = await buildPoeStatsExcelWorkbook(project, options);
  await triggerWorkbookDownload(wb, filename);
  trackExport("poe_excel");
  return { filename, report };
}
function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}
function extractCsvRows(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length && rows.length < MAX_EXCEL_IMPORT_ROWS + 1; i++) {
    const vals = parseCsvLine(lines[i]);
    const rec = {};
    headers.forEach((h, idx) => {
      if (h) rec[h] = vals[idx] || "";
    });
    rows.push(rec);
  }
  return rows;
}
function cellToString(val) {
  if (val === null || val === void 0) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val).trim();
  }
  if (typeof val === "object") {
    if ("text" in val && typeof val.text === "string") return val.text.trim();
    if ("result" in val && val.result !== void 0) return String(val.result).trim();
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((rt) => rt.text).join("").trim();
    }
  }
  return "";
}
async function parseExcelDevices(file, project) {
  const sizeCheck = checkImportPayloadSize(file, MAX_EXCEL_FILE_BYTES, file.name || "t\u1EC7p Excel/CSV");
  if (!sizeCheck.ok) {
    throw new Error(sizeCheck.error);
  }
  const isCsv = file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv";
  let rawRows = [];
  if (isCsv) {
    const text = await file.text();
    rawRows = extractCsvRows(text);
  } else {
    const [buffer, ExcelJS] = await Promise.all([file.arrayBuffer(), getExcelJS()]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    if (!wb.worksheets.length) {
      throw new Error("File Excel kh\xF4ng c\xF3 sheet d\u1EEF li\u1EC7u n\xE0o.");
    }
    const ws = wb.worksheets.find((s) => s.name.includes("Thiet_Bi") || s.name.includes("Devices")) || wb.worksheets[0];
    const headerRow = ws.getRow(1);
    const headers = [];
    headerRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
      headers[colNum] = cellToString(cell.value);
    });
    ws.eachRow({ includeEmpty: false }, (row, rowNum) => {
      if (rowNum === 1) return;
      if (rawRows.length > MAX_EXCEL_IMPORT_ROWS) return;
      const rec = {};
      let hasAny = false;
      row.eachCell({ includeEmpty: false }, (cell, colNum) => {
        const key = headers[colNum];
        const val = cellToString(cell.value);
        if (key && val !== "") {
          rec[key] = val;
          hasAny = true;
        }
      });
      if (hasAny) rawRows.push(rec);
    });
  }
  if (rawRows.length === 0) {
    throw new Error("Sheet Excel/CSV tr\u1ED1ng, kh\xF4ng t\xECm th\u1EA5y d\xF2ng thi\u1EBFt b\u1ECB n\xE0o.");
  }
  if (rawRows.length > MAX_EXCEL_IMPORT_ROWS) {
    throw new Error(`S\u1ED1 l\u01B0\u1EE3ng d\xF2ng (${rawRows.length}) v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n an to\xE0n (${MAX_EXCEL_IMPORT_ROWS} d\xF2ng).`);
  }
  const newAssets = { ...project.assets };
  const newNodes = [...project.nodes];
  const updatedRacks = project.racks.map((r) => ({
    ...r,
    slots: { ...r.slots },
    rearSlots: { ...r.rearSlots || {} }
  }));
  let dropX = 350;
  let dropY = 200;
  let importedCount = 0;
  rawRows.forEach((row, idx) => {
    const rawName = row["T\xEAn Thi\u1EBFt B\u1ECB"] || row["Device Name"];
    if (!rawName && !row["M\xE3 T\xE0i S\u1EA3n"] && !row["M\xE3 T\xE0i S\u1EA3n (Asset Tag)"]) return;
    importedCount++;
    const assetTag = String(row["M\xE3 T\xE0i S\u1EA3n (Asset Tag)"] || row["M\xE3 T\xE0i S\u1EA3n"] || `AST-${String(idx + 1).padStart(4, "0")}`);
    const name = String(rawName || `Device-${idx + 1}`);
    const category = String(row["Lo\u1EA1i Thi\u1EBFt B\u1ECB"] || row["Ph\xE2n Lo\u1EA1i"] || "switch").toLowerCase().trim();
    const vendor = String(row["H\xE3ng S\u1EA3n Xu\u1EA5t"] || row["H\xE3ng"] || "Cisco");
    const model = String(row["Model"] || "Standard");
    const ipAddress = String(row["\u0110\u1ECBa Ch\u1EC9 IP"] || row["IP Address"] || `192.168.10.${50 + idx}`);
    const subnetMask = String(row["Subnet Mask"] || "255.255.255.0");
    const gateway = String(row["Gateway"] || "192.168.10.1");
    const vlan = row["VLAN"] !== void 0 && row["VLAN"] !== "" ? String(row["VLAN"]) : "10";
    const powerWatts = parseInt(row["C\xF4ng Su\u1EA5t (W)"], 10) || 150;
    const weightKg = parseFloat(row["Kh\u1ED1i L\u01B0\u1EE3ng (kg)"]) || 5;
    const uHeightRaw = parseInt(row["S\u1ED1 U"], 10);
    const assetId = `dev_import_${Date.now()}_${idx}`;
    const preset = DEVICE_CATALOG.find((d) => d.category === category) || DEVICE_CATALOG[0];
    const rackName = row["T\u1EE7 Rack"]?.trim();
    const sideRaw = String(row["M\u1EB7t T\u1EE7 (front/rear)"] || row["M\u1EB7t T\u1EE7"] || "front").toLowerCase();
    const rackSide = sideRaw.includes("rear") || sideRaw.includes("sau") ? "rear" : "front";
    const uSlotRaw = row["V\u1ECB Tr\xED U (1-42)"] || row["V\u1ECB Tr\xED U"];
    const uSlot = uSlotRaw ? parseInt(uSlotRaw.replace(/\D/g, ""), 10) : void 0;
    let targetRackId = void 0;
    if (rackName) {
      const matchedRack = updatedRacks.find((r) => r.name.toLowerCase().includes(rackName.toLowerCase()));
      if (matchedRack) {
        targetRackId = matchedRack.id;
        if (uSlot && uSlot >= 1 && uSlot <= matchedRack.totalUnits) {
          if (rackSide === "rear") {
            matchedRack.rearSlots[uSlot] = assetId;
          } else {
            matchedRack.slots[uSlot] = assetId;
          }
        }
      }
    }
    const floorName = row["T\u1EA7ng"]?.trim();
    const matchedFloor = floorName ? project.floors.find((f) => f.name.toLowerCase().includes(floorName.toLowerCase())) : void 0;
    const roomName = row["Ph\xF2ng"]?.trim();
    const matchedRoom = roomName ? project.rooms.find((r) => r.name.toLowerCase().includes(roomName.toLowerCase())) : void 0;
    const ports = preset.defaultPorts.map((p, pIdx) => ({
      id: `port_${pIdx + 1}`,
      name: p.name,
      type: p.type,
      poe: p.poe,
      speed: p.speed,
      status: "unlinked"
    }));
    const newAsset = {
      id: assetId,
      name,
      category: preset.category,
      vendor,
      model,
      assetTag,
      serialNumber: `SN${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
      ipAddress,
      subnetMask,
      gateway,
      macAddress: `00:50:56:${Math.floor(Math.random() * 90 + 10)}:${Math.floor(Math.random() * 90 + 10)}:FF`,
      vlan,
      status: "online",
      powerWatts,
      weightKg,
      floorId: matchedFloor?.id || project.activeFloorId,
      roomId: matchedRoom?.id,
      rackId: targetRackId,
      rackUnitStart: uSlot,
      rackUnitHeight: !Number.isNaN(uHeightRaw) && uHeightRaw >= 1 ? uHeightRaw : preset.defaultUHeight || 1,
      rackSide: targetRackId ? rackSide : void 0,
      ports
    };
    newAssets[assetId] = newAsset;
    newNodes.push({
      id: `node_import_${Date.now()}_${idx}`,
      diagramMode: project.activeMode,
      floorId: matchedFloor?.id || project.activeFloorId,
      type: "device",
      assetId,
      label: name,
      x: dropX,
      y: dropY,
      width: preset.defaultWidth,
      height: preset.defaultHeight,
      rotation: 0,
      style: {
        backgroundColor: preset.color,
        borderColor: "#334155",
        borderWidth: 2,
        borderStyle: "solid",
        opacity: 1,
        textColor: "#ffffff"
      }
    });
    dropX += 180;
    if (dropX > 900) {
      dropX = 350;
      dropY += 100;
    }
  });
  return { newAssets, newNodes, updatedRacks, importedCount };
}
var MAX_EXCEL_IMPORT_ROWS;
var init_excelService = __esm({
  "src/utils/excelService.ts"() {
    init_deviceCatalog();
    init_appInfo();
    init_bomAggregator();
    init_poeCalculator();
    init_poeExport();
    init_handoverBundle();
    init_rackGeometry();
    init_security();
    init_scaleUtils();
    init_tracker();
    MAX_EXCEL_IMPORT_ROWS = 2e3;
  }
});

// src/utils/handoverBundle.ts
import { zipSync, strToU8 } from "fflate";
function sanitizeArchiveBaseName(name) {
  const cleaned = (name || "HACHIHI_Project").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "");
  return cleaned || "HACHIHI_Project";
}
function buildHandoverZipBytes(input) {
  const {
    project,
    floorScope,
    pdfBytes,
    pdfFilename,
    excelBytes,
    excelFilename,
    captured3DImages,
    viewerOptions,
    viewer3DRuntimeJs,
    includeCad,
    cadDocument
  } = input;
  const baseName = sanitizeArchiveBaseName(project.name);
  const isFloorBased = ["floorplan", "cctv", "wifi", "fiber"].includes(project.activeMode);
  const hasMultiFloors = (project.floors?.length ?? 0) > 1;
  const resolvedScope = floorScope ?? viewerOptions?.floorScope ?? "all";
  const pureSvg = hasMultiFloors && isFloorBased && (resolvedScope === "all" || resolvedScope === "__ALL__") ? generateCompositeBuildingSvgMarkup(project, {
    darkTheme: false,
    includeTitleBlock: true
  }) : generatePureSvgMarkup(project, {
    darkTheme: false,
    includeTitleBlock: true,
    floorScopeId: resolvedScope === "active" ? project.activeFloorId : resolvedScope === "all" ? "__ALL__" : resolvedScope
  });
  const dxfText = generateProjectDxf(project, { floorScope: resolvedScope });
  const viewerHtml = generateStandaloneViewerHtml(project, {
    ...viewerOptions,
    floorScope: resolvedScope,
    viewer3DRuntimeJs: viewer3DRuntimeJs ?? viewerOptions?.viewer3DRuntimeJs
  });
  const scheduleRows = buildPatchAndCableSchedule(project);
  const scheduleCsv = formatScheduleCsv(scheduleRows);
  const auditReport = runEngineeringAudit(project);
  const projectJson = JSON.stringify(project, null, 2);
  const extra3DNames = (captured3DImages || []).filter((img) => img.bytes && img.bytes.byteLength > 0).map((img, i) => `08_${String(i + 1).padStart(2, "0")}_${img.filename}`);
  const cadEntries = [];
  if (includeCad && cadDocument) {
    const cadSvgName = `09_${buildSafeCadExportFileName(cadDocument.name, "_CAD_Studio", "svg")}`;
    const cadRoundTripName = `10_${buildSafeCadExportFileName(cadDocument.name, "_CAD_RoundTrip", "dxf")}`;
    const cadCombinedName = `11_${buildSafeCadExportFileName(`${cadDocument.name}_${project.name}`, "_CAD_Combined", "dxf")}`;
    const cadHtmlName = `12_${buildSafeCadExportFileName(cadDocument.name, "_CAD_Viewer", "html")}`;
    cadEntries.push(
      { filename: cadSvgName, content: cadExportService.exportToSvgString(cadDocument) },
      { filename: cadRoundTripName, content: cadExportService.exportToRoundTripDxfString(cadDocument) },
      {
        filename: cadCombinedName,
        content: cadExportService.exportCombinedDxfString(cadDocument, project, {
          floorScope: resolvedScope
        })
      },
      { filename: cadHtmlName, content: cadExportService.exportToHtmlString(cadDocument, { lightBackground: true }) }
    );
  }
  const readmeLines = [
    `HACHIHI NETWORK & ELECTRICAL DESIGNER \u2014 HO SO BAN GIAO HA TANG`,
    `Du an: ${project.name}`,
    `Tac gia: ${project.author}`,
    `Phien ban: ${project.version}`,
    `Che do xuat: ${includeCad && cadDocument ? `Xuat ca ban ve & CAD Studio (${cadDocument.name})` : "Chi xuat ban ve thiet ke"}`,
    `Xuat luc: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `Thiet bi: ${auditReport.summary.totalDevices} | Tuyen cap: ${auditReport.summary.totalCables} | Tu Rack: ${project.racks.length}`,
    `Cong suat uoc tinh: ${auditReport.summary.totalPowerWatts} W (~${auditReport.summary.estimatedCurrentAmps220V} A)`,
    `Kiem tra ky thuat: ${auditReport.summary.errorCount} loi, ${auditReport.summary.warningCount} canh bao`,
    ``,
    `Danh sach tep trong goi ban giao:`,
    pdfBytes ? `- 01_${pdfFilename || `${baseName}_A4_Technical.pdf`}` : null,
    excelBytes ? `- 02_${excelFilename || `${baseName}_Ho_So_Ha_Tang.xlsx`}` : null,
    `- 03_${baseName}_CAD_Vector.svg`,
    `- 04_${baseName}_AutoCAD.dxf`,
    `- 05_${baseName}_ReadOnly_Viewer.html`,
    `- 06_${baseName}_Patch_Cable_Schedule.csv`,
    `- 07_${baseName}_Project_Backup.json`,
    ...extra3DNames.map((n) => `- ${n}`),
    ...cadEntries.map((c) => `- ${c.filename}`)
  ].filter(Boolean).join("\n");
  const files = {
    "00_README_Ban_Giao.txt": strToU8(readmeLines),
    [`03_${baseName}_CAD_Vector.svg`]: strToU8(pureSvg),
    [`04_${baseName}_AutoCAD.dxf`]: strToU8(dxfText),
    [`05_${baseName}_ReadOnly_Viewer.html`]: strToU8(viewerHtml),
    [`06_${baseName}_Patch_Cable_Schedule.csv`]: strToU8("\uFEFF" + scheduleCsv),
    [`07_${baseName}_Project_Backup.json`]: strToU8(projectJson)
  };
  if (pdfBytes && pdfBytes.byteLength > 0) {
    files[`01_${pdfFilename || `${baseName}_A4_Technical.pdf`}`] = pdfBytes;
  }
  if (excelBytes && excelBytes.byteLength > 0) {
    files[`02_${excelFilename || `${baseName}_Ho_So_Ha_Tang.xlsx`}`] = excelBytes;
  }
  if (captured3DImages && captured3DImages.length > 0) {
    captured3DImages.forEach((img, i) => {
      if (img.bytes && img.bytes.byteLength > 0) {
        files[`08_${String(i + 1).padStart(2, "0")}_${img.filename}`] = img.bytes;
      }
    });
  }
  for (const cadFile of cadEntries) {
    files[cadFile.filename] = strToU8(cadFile.content);
  }
  const zipBytes = zipSync(files, { level: 6 });
  return {
    bytes: zipBytes,
    filename: `${baseName}${includeCad && cadDocument ? "_With_CAD" : ""}_Handover_Bundle.zip`,
    entries: Object.keys(files).sort()
  };
}
async function exportHandoverZipBundle(project, options) {
  options?.onProgress?.({ percent: 15, stage: "\u0110ang t\u1EA1o b\u1EA3ng Excel & d\u1EEF li\u1EC7u tr\xECnh xem 3D..." });
  const [{ buildA4PdfArtifact: buildA4PdfArtifact2 }, { buildProjectExcelUint8Array: buildProjectExcelUint8Array2 }, viewer3DRuntimeJs] = await Promise.all([
    Promise.resolve().then(() => (init_pdfExporter(), pdfExporter_exports)),
    Promise.resolve().then(() => (init_excelService(), excelService_exports)),
    loadViewer3DRuntimeJs2()
  ]);
  const [pdfArtifact, excelBytes] = await Promise.all([
    options?.customPdfArtifact ? Promise.resolve(options.customPdfArtifact) : buildA4PdfArtifact2(project, {
      floorScope: options?.floorScope,
      orientation: options?.orientation || "landscape",
      autoFit: options?.autoFit ?? true,
      margins: options?.margins,
      drawingCode: options?.drawingCode || "NET-ELV-01",
      drawingScale: options?.drawingScale || "",
      includeLegendPanel: options?.includeLegendPanel ?? true,
      includeRackElevation: options?.includeRackElevation ?? true,
      includeTables: options?.includeTables ?? true
    }),
    buildProjectExcelUint8Array2(project)
  ]);
  options?.onProgress?.({ percent: 65, stage: "\u0110ang n\xE9n c\xE1c t\u1EC7p h\u1ED3 s\u01A1 v\xE0o g\xF3i ZIP..." });
  const baseName = sanitizeArchiveBaseName(project.name);
  const archive = buildHandoverZipBytes({
    project,
    floorScope: options?.floorScope,
    pdfBytes: pdfArtifact.uint8,
    pdfFilename: pdfArtifact.filename,
    excelBytes,
    excelFilename: `${baseName}_Ho_So_Ha_Tang.xlsx`,
    captured3DImages: options?.captured3DImages,
    viewerOptions: options?.viewerOptions,
    viewer3DRuntimeJs,
    includeCad: options?.includeCad,
    cadDocument: options?.cadDocument
  });
  const blob = new Blob([new Uint8Array(archive.bytes)], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = archive.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  trackExport("handover_bundle");
  options?.onProgress?.({ percent: 100, stage: `\u0110\xE3 n\xE9n xong ${archive.filename}` });
  return {
    filename: archive.filename,
    totalBytes: archive.bytes.byteLength,
    entries: archive.entries
  };
}
var init_handoverBundle = __esm({
  "src/utils/handoverBundle.ts"() {
    init_svgExport();
    init_dxfExporter();
    init_htmlViewerExporter();
    init_engineeringValidator();
    init_tracker();
    init_CADExportService();
  }
});

// src/services/export/exportBundle.ts
var exportBundle_exports = {};
__export(exportBundle_exports, {
  runExportBundle: () => runExportBundle
});
async function runExportBundle(project, config) {
  const baseName = sanitizeExportBaseName(project.name);
  config.onProgress?.({ percent: 4, stage: "\u0110ang chu\u1EA9n b\u1ECB \u0111\xF3ng g\xF3i h\u1ED3 s\u01A1 PDF & Excel..." });
  const { pdfArtifact, captures3D } = await buildExportPdfForBundle(project, {
    contentScope: config.contentScope,
    floorScope: config.floorScope,
    paperSize: "A4",
    orientation: config.orientation,
    autoFit: config.autoFit ?? true,
    margins: config.margins,
    drawingCode: config.drawingCode,
    drawingScale: config.drawingScale,
    includeDiagram: true,
    includeLegendPanel: config.includeLegendPanel,
    includeRackElevation: config.includeRackElevation,
    includeTables: config.includeTables,
    includeCad: config.includeCad,
    cadDocument: config.cadDocument,
    background3D: config.background3D,
    cameraAngles3D: config.cameraAngles3D,
    capture3D: config.capture3D,
    onProgress: (p) => {
      config.onProgress?.({
        percent: Math.round(5 + p.percent * 0.6),
        stage: p.stage,
        currentPage: p.currentPage,
        totalPages: p.totalPages
      });
    }
  });
  const captured3DImages = captures3D.map((cap) => ({
    filename: `${baseName}_3D_${cap.preset.toUpperCase()}.png`,
    bytes: cap.bytes
  }));
  return exportHandoverZipBundle(project, {
    floorScope: config.floorScope,
    drawingCode: config.drawingCode,
    drawingScale: config.drawingScale,
    orientation: config.orientation,
    autoFit: config.autoFit ?? true,
    margins: config.margins,
    includeLegendPanel: config.includeLegendPanel,
    includeRackElevation: config.includeRackElevation,
    includeTables: config.includeTables,
    includeCad: config.includeCad,
    cadDocument: config.cadDocument,
    customPdfArtifact: {
      uint8: pdfArtifact.uint8,
      filename: pdfArtifact.filename
    },
    captured3DImages,
    viewerOptions: {
      contentScope: config.contentScope,
      background3D: config.background3D,
      floorScope: config.floorScope
    },
    onProgress: (p) => {
      config.onProgress?.({
        percent: Math.round(66 + p.percent * 0.34),
        stage: p.stage
      });
    }
  });
}
var init_exportBundle = __esm({
  "src/services/export/exportBundle.ts"() {
    init_handoverBundle();
    init_exportPdf();
    init_exportTypes();
  }
});

// src/services/export/exportService.ts
function escapeAttrAndText(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function safeSerializeJsonForScript(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function scanProjectFloors(project, floorScope = "all") {
  const sortedFloors = [...project.floors || []].filter((f) => Boolean(f && f.id)).sort((a, b) => a.level - b.level);
  const rooms = project.rooms || [];
  const nodes = (project.nodes || []).filter((n) => !n.hidden);
  const racks = project.racks || [];
  const cables = project.cables || [];
  const roomFloorById = /* @__PURE__ */ new Map();
  for (const r of rooms) {
    roomFloorById.set(r.id, r.floorId);
  }
  const buildingFloorHeight = project.buildings?.[0]?.floorHeightMeters ?? 3.5;
  const nodeFloorById = /* @__PURE__ */ new Map();
  for (const n of nodes) {
    const assetRoomId = n.assetId ? project.assets?.[n.assetId]?.roomId : void 0;
    const fId = n.floorId || (assetRoomId ? roomFloorById.get(assetRoomId) : void 0) || project.activeFloorId;
    if (fId) nodeFloorById.set(n.id, fId);
  }
  const summaries = sortedFloors.map((floor) => {
    const roomCount = rooms.filter((r) => r.floorId === floor.id).length;
    const floorNodes = nodes.filter((n) => nodeFloorById.get(n.id) === floor.id);
    const floorNodeIds = new Set(floorNodes.map((n) => n.id));
    const rackCountFromRacks = racks.filter((r) => {
      if (r.roomId && roomFloorById.get(r.roomId) === floor.id) return true;
      const matchingRackNode = floorNodes.find(
        (n) => n.customData?.rackId === r.id || n.assetId && project.assets?.[n.assetId]?.rackId === r.id
      );
      return Boolean(matchingRackNode);
    }).length;
    const rackCountFromNodes = floorNodes.filter((n) => n.type === "rack").length;
    const rackCount = Math.max(rackCountFromRacks, rackCountFromNodes);
    const cableCount = cables.filter(
      (c) => floorNodeIds.has(c.sourceNodeId) || floorNodeIds.has(c.targetNodeId)
    ).length;
    return {
      id: floor.id,
      name: floor.name,
      level: floor.level,
      buildingId: floor.buildingId,
      elevationMeters: Math.round((floor.level - 1) * buildingFloorHeight * 100) / 100,
      widthMeters: floor.widthMeters ?? 20,
      heightMeters: floor.depthMeters ?? 14,
      roomCount,
      nodeCount: floorNodes.length,
      rackCount,
      cableCount
    };
  });
  const hasMultipleFloors = summaries.length > 1;
  const isFloorBasedMode = FLOOR_BASED_MODES.has(project.activeMode);
  let resolvedFloorId = "__ALL__";
  if (!hasMultipleFloors) {
    resolvedFloorId = summaries[0]?.id || project.activeFloorId || "__SINGLE__";
  } else if (floorScope === "active") {
    resolvedFloorId = summaries.some((f) => f.id === project.activeFloorId) ? project.activeFloorId : "__ALL__";
  } else if (floorScope === "all" || floorScope === "__ALL__" || !floorScope) {
    resolvedFloorId = "__ALL__";
  } else if (summaries.some((f) => f.id === floorScope)) {
    resolvedFloorId = floorScope;
  }
  return {
    hasMultipleFloors,
    totalFloors: summaries.length,
    activeFloorId: project.activeFloorId,
    requestedFloorScope: floorScope,
    resolvedFloorId,
    isFloorBasedMode,
    floors: summaries
  };
}
function serializeFloorContext(project, floorScope = "all") {
  const floorMetadata = scanProjectFloors(project, floorScope);
  const rooms = project.rooms || [];
  const nodes = (project.nodes || []).filter((n) => !n.hidden);
  const racks = project.racks || [];
  const cables = project.cables || [];
  const roomFloorById = /* @__PURE__ */ new Map();
  rooms.forEach((r) => roomFloorById.set(r.id, r.floorId));
  const nodeFloorById = /* @__PURE__ */ new Map();
  nodes.forEach((n) => {
    const assetRoomId = n.assetId ? project.assets?.[n.assetId]?.roomId : void 0;
    const fId = n.floorId || (assetRoomId ? roomFloorById.get(assetRoomId) : void 0) || project.activeFloorId;
    if (fId) nodeFloorById.set(n.id, fId);
  });
  const floorLayerIds = {};
  for (const floor of floorMetadata.floors) {
    const roomIds = rooms.filter((r) => r.floorId === floor.id).map((r) => r.id);
    const floorNodes = nodes.filter((n) => nodeFloorById.get(n.id) === floor.id);
    const nodeIds = floorNodes.map((n) => n.id);
    const nodeIdSet = new Set(nodeIds);
    const rackIds = racks.filter(
      (r) => r.roomId && roomFloorById.get(r.roomId) === floor.id || floorNodes.some(
        (n) => n.customData?.rackId === r.id || n.assetId && project.assets?.[n.assetId]?.rackId === r.id
      )
    ).map((r) => r.id);
    const cableIds = cables.filter((c) => nodeIdSet.has(c.sourceNodeId) || nodeIdSet.has(c.targetNodeId)).map((c) => c.id);
    floorLayerIds[floor.id] = { roomIds, nodeIds, rackIds, cableIds };
  }
  return {
    id: project.id,
    name: project.name,
    author: project.author,
    version: project.version,
    activeMode: project.activeMode,
    activeBuildingId: project.activeBuildingId,
    activeFloorId: project.activeFloorId,
    activeFloorScope: floorMetadata.resolvedFloorId,
    floorMetadata,
    floors: floorMetadata.floors,
    floorLayerIds
  };
}
function buildFloorNavigationBarHtml(floorMetadata, activeFloorSelection = floorMetadata.resolvedFloorId) {
  if (!floorMetadata.hasMultipleFloors) return "";
  const allSelected = activeFloorSelection === "__ALL__" || !activeFloorSelection;
  const allBtn = `<button type="button" class="floor-nav-btn${allSelected ? " active" : ""}" data-floor-nav="__ALL__" aria-pressed="${allSelected ? "true" : "false"}" title="Hi\u1EC3n th\u1ECB to\xE0n b\u1ED9 ${floorMetadata.totalFloors} t\u1EA7ng c\xF9ng l\xFAc"><span>To\xE0n b\u1ED9 t\xF2a nh\xE0</span><span class="floor-nav-count">${floorMetadata.totalFloors} t\u1EA7ng</span></button>`;
  const floorBtns = floorMetadata.floors.map((floor) => {
    const isSelected = activeFloorSelection === floor.id;
    const countText = `${floor.nodeCount} TB`;
    const tooltip = `${floor.name} \xB7 ${floor.roomCount} ph\xF2ng \xB7 ${floor.nodeCount} thi\u1EBFt b\u1ECB \xB7 ${floor.cableCount} c\xE1p`;
    return `<button type="button" class="floor-nav-btn${isSelected ? " active" : ""}" data-floor-nav="${escapeAttrAndText(floor.id)}" aria-pressed="${isSelected ? "true" : "false"}" title="${escapeAttrAndText(tooltip)}"><span>${escapeAttrAndText(floor.name)}</span><span class="floor-nav-count">${escapeAttrAndText(countText)}</span></button>`;
  }).join("");
  return `<nav id="floorNavBar" class="floor-nav-bar" aria-label="\u0110i\u1EC1u h\u01B0\u1EDBng t\u1EA7ng t\xF2a nh\xE0">
    <span class="floor-nav-label">T\u1EA7ng hi\u1EC3n th\u1ECB:</span>
    <div class="floor-nav-tabs" role="tablist" aria-label="Danh s\xE1ch t\u1EA7ng">${allBtn}${floorBtns}</div>
  </nav>`;
}
function injectFloorNavigationIntoHtml(html, project, floorScope = "all") {
  const floorContext = serializeFloorContext(project, floorScope);
  const metadataJson = safeSerializeJsonForScript(floorContext);
  let output = html;
  if (!output.includes('id="hachihi-floor-metadata"')) {
    const metadataTag = `<script type="application/json" id="hachihi-floor-metadata">${metadataJson}</script>`;
    output = output.includes("</body>") ? output.replace("</body>", `${metadataTag}
</body>`) : `${output}
${metadataTag}`;
  }
  if (!output.includes("window.HachihiProjectData")) {
    const hydrateScript = `<script>
(function(){
  try {
    var metaEl = document.getElementById('hachihi-floor-metadata');
    var parsedMeta = metaEl ? JSON.parse(metaEl.textContent || '{}') : ${metadataJson};
    window.HachihiProjectData = Object.assign(window.HachihiProjectData || {}, parsedMeta);
  } catch (e) {}
})();
</script>`;
    output = output.includes("</body>") ? output.replace("</body>", `${hydrateScript}
</body>`) : `${output}
${hydrateScript}`;
  }
  return output;
}
var FLOOR_BASED_MODES, ExportService;
var init_exportService = __esm({
  "src/services/export/exportService.ts"() {
    init_exportTypes();
    init_exportTypes();
    FLOOR_BASED_MODES = /* @__PURE__ */ new Set(["floorplan", "cctv", "wifi", "fiber"]);
    ExportService = {
      scanProjectFloors(project, floorScope = "all") {
        return scanProjectFloors(project, floorScope);
      },
      getFloorMetadata(project, floorScope = "all") {
        return scanProjectFloors(project, floorScope);
      },
      serializeFloorContext(project, floorScope = "all") {
        return serializeFloorContext(project, floorScope);
      },
      buildFloorNavigationHtml(project, floorScope = "all") {
        const meta = scanProjectFloors(project, floorScope);
        return buildFloorNavigationBarHtml(meta, meta.resolvedFloorId);
      },
      async exportPng(project, config) {
        const { runExportPng: runExportPng2 } = await Promise.resolve().then(() => (init_exportPng(), exportPng_exports));
        return runExportPng2(project, config);
      },
      async exportSvg(project, contentScope = "2d", floorScope = "all") {
        const { runExportSvg: runExportSvg2 } = await Promise.resolve().then(() => (init_exportSvg(), exportSvg_exports));
        return runExportSvg2(project, contentScope, floorScope);
      },
      async exportDxf(project, contentScope = "2d", floorScope = "all", options) {
        const { runExportDxf: runExportDxf2 } = await Promise.resolve().then(() => (init_exportDxf(), exportDxf_exports));
        return runExportDxf2(project, contentScope, floorScope, options);
      },
      async computePdfViewportTransform(project, config) {
        const [{ computePureDiagramBounds: computePureDiagramBounds2 }, { computeA4ScaleMetrics: computeA4ScaleMetrics2, computePdfViewportFitScale: computePdfViewportFitScale2 }, { computeSmartFitExtents: computeSmartFitExtents2 }] = await Promise.all([
          Promise.resolve().then(() => (init_svgExport(), svgExport_exports)),
          Promise.resolve().then(() => (init_pdfScale(), pdfScale_exports)),
          Promise.resolve().then(() => (init_CADBounds(), CADBounds_exports))
        ]);
        const paperSize = config?.paperSize || "A4";
        const orientation = config?.orientation || "landscape";
        const autoFit = config?.autoFit ?? true;
        const includeLegendPanel = config?.includeLegendPanel ?? true;
        let boundingBox;
        if (config?.cadDocument) {
          const ext = computeSmartFitExtents2(config.cadDocument);
          boundingBox = {
            minX: ext.minX,
            minY: ext.minY,
            width: Math.max(1, ext.maxX - ext.minX),
            height: Math.max(1, ext.maxY - ext.minY)
          };
        } else {
          const floorScopeId = config?.floorScope === "active" ? project.activeFloorId : config?.floorScope === "all" || !config?.floorScope ? "__ALL__" : config.floorScope;
          boundingBox = computePureDiagramBounds2(project, { floorScopeId });
        }
        const scaleMatch = config?.drawingScale?.match(/1\s*:\s*(\d+(?:\.\d+)?)/);
        const targetScaleDenominator = scaleMatch ? Number(scaleMatch[1]) : void 0;
        const metrics = computeA4ScaleMetrics2(boundingBox, project.settings.scale, orientation, {
          includeLegendPanel,
          paperSize,
          autoFit,
          targetScaleDenominator,
          margins: config?.margins
        });
        const transform = computePdfViewportFitScale2(
          boundingBox.width,
          boundingBox.height,
          metrics.drawAreaWidthMm,
          metrics.drawAreaHeightMm,
          {
            autoFit,
            paddingMm: 2,
            targetScaleDenominator,
            pxPerMeter: project.settings.scale
          }
        );
        return {
          boundingBox,
          viewportMm: {
            width: metrics.drawAreaWidthMm,
            height: metrics.drawAreaHeightMm
          },
          transform,
          marginsMm: metrics.marginsMm,
          scaleRatioLabel: metrics.scaleRatioLabel,
          autoFit
        };
      },
      async exportPdf(project, config) {
        const { runExportPdf: runExportPdf2 } = await Promise.resolve().then(() => (init_exportPdf(), exportPdf_exports));
        return runExportPdf2(project, config);
      },
      async exportBundle(project, config) {
        const { runExportBundle: runExportBundle2 } = await Promise.resolve().then(() => (init_exportBundle(), exportBundle_exports));
        return runExportBundle2(project, config);
      },
      async generateHtmlViewerString(project, options) {
        const { generateStandaloneViewerHtmlAsync: generateStandaloneViewerHtmlAsync2 } = await Promise.resolve().then(() => (init_htmlViewerExporter(), htmlViewerExporter_exports));
        const rawHtml = await generateStandaloneViewerHtmlAsync2(project, options);
        return injectFloorNavigationIntoHtml(rawHtml, project, options?.floorScope ?? "all");
      },
      async exportHtmlViewer(project, options) {
        const html = await this.generateHtmlViewerString(project, options);
        const baseName = sanitizeExportBaseName(project.name);
        const suffix = options?.contentScope === "3d" ? "_3D_Viewer.html" : "_Viewer.html";
        const filename = `${baseName}${suffix}`;
        triggerBlobDownload(new Blob([html], { type: "text/html;charset=utf-8" }), filename);
        const { trackExport: trackExport2 } = await Promise.resolve().then(() => (init_tracker(), tracker_exports));
        trackExport2(`html:${options?.contentScope || "2d"}`);
        return { filename };
      }
    };
  }
});

// src/server/export/exportHtmlConfig.ts
init_appInfo();
import crypto2 from "node:crypto";
var ALL_SCOPES = ["2d", "3d", "both"];
function sha256Hex(value) {
  return crypto2.createHash("sha256").update(value).digest("hex");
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

// src/server/export/exportHtmlAuth.ts
import crypto3 from "node:crypto";

// src/server/export/exportHtmlTypes.ts
var ExportApiError = class extends Error {
  constructor(status, code, message, details = [], retryAfterSec) {
    super(message);
    /** true khi service đã tự ghi dòng nhật ký cho lỗi này (controller không ghi lần nữa). */
    this.logged = false;
    this.name = "ExportApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSec = retryAfterSec;
  }
};
var DEFAULT_EXPORT_OPTIONS = {
  contentScope: "both",
  background3D: "light",
  floorScope: "all"
};

// src/server/export/exportHtmlAuth.ts
function extractBearerToken(authorization) {
  const value = Array.isArray(authorization) ? authorization[0] : authorization;
  if (!value) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(value.trim());
  return match ? match[1] : null;
}
function authenticateClient(authorization, clients) {
  const token = extractBearerToken(authorization);
  if (!token) {
    throw new ExportApiError(401, "UNAUTHORIZED", "Thi\u1EBFu ho\u1EB7c sai \u0111\u1ECBnh d\u1EA1ng header Authorization (Bearer API_KEY).");
  }
  const providedHash = Buffer.from(sha256Hex(token), "hex");
  let matched = null;
  for (const client of clients) {
    const expected = Buffer.from(client.apiKeyHash, "hex");
    if (expected.length === providedHash.length && crypto3.timingSafeEqual(expected, providedHash)) {
      matched = client;
    }
  }
  if (!matched) {
    throw new ExportApiError(401, "UNAUTHORIZED", "API Key kh\xF4ng h\u1EE3p l\u1EC7.");
  }
  if (!matched.enabled) {
    throw new ExportApiError(403, "FORBIDDEN", "API Key \u0111\xE3 b\u1ECB kh\xF3a ho\u1EB7c kh\xF4ng c\xF3 quy\u1EC1n s\u1EED d\u1EE5ng.");
  }
  return matched;
}

// src/server/export/exportHtmlFilename.ts
init_exportTypes();
import crypto4 from "node:crypto";
function generateRequestId(now = /* @__PURE__ */ new Date()) {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto4.randomBytes(4).toString("hex").toUpperCase();
  return `REQ-${y}${m}${d}-${rand}`;
}
function safeBaseName(projectName) {
  const raw = typeof projectName === "string" ? projectName : "";
  const cleaned = sanitizeExportBaseName(raw.replace(/[\u0000-\u001f\u007f]/g, " "));
  return cleaned.length > 80 ? cleaned.slice(0, 80).replace(/_+$/g, "") || "HACHIHI_Project" : cleaned;
}
function viewerSuffix(contentScope) {
  return contentScope === "3d" ? "_3D_Viewer.html" : "_Viewer.html";
}
function buildDownloadFilename(projectName, contentScope) {
  return `${safeBaseName(projectName)}${viewerSuffix(contentScope)}`;
}
function buildJsonDriveFilename(requestId) {
  return `${requestId}_Project.json`;
}
function buildHtmlDriveFilename(requestId, projectName, contentScope) {
  return `${requestId}_${safeBaseName(projectName)}${viewerSuffix(contentScope)}`;
}
function asciiFallbackFilename(filename) {
  return filename.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9._-]+/g, "_");
}
function buildContentDisposition(filename) {
  const fallback = asciiFallbackFilename(filename);
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

// src/server/export/exportHtmlIdempotency.ts
var IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:\-]{1,200}$/;
function stableStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  }
  const obj = value;
  const keys = Object.keys(obj).filter((k) => obj[k] !== void 0).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}
function computePayloadHash(envelope) {
  return sha256Hex(stableStringify(envelope));
}
function computeIdempotencyScope(clientId, idempotencyKey) {
  return sha256Hex(`${clientId}:${idempotencyKey}`);
}
function parseIdempotencyKey(header2) {
  const raw = Array.isArray(header2) ? header2[0] : header2;
  if (raw === void 0) return void 0;
  const key = raw.trim();
  if (!key) return void 0;
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new ExportApiError(
      400,
      "INVALID_REQUEST",
      "Idempotency-Key kh\xF4ng h\u1EE3p l\u1EC7.",
      ["Ch\u1EC9 d\xF9ng ch\u1EEF, s\u1ED1 v\xE0 c\xE1c k\xFD t\u1EF1 . _ : - (t\u1ED1i \u0111a 200 k\xFD t\u1EF1)."]
    );
  }
  return key;
}

// src/server/export/exportHtmlRateLimit.ts
var WINDOW_MS = 6e4;
var hits = /* @__PURE__ */ new Map();
var inFlight = 0;
function acquireExportSlot(clientId, limitPerMin, maxConcurrent, now = Date.now()) {
  const recent = (hits.get(clientId) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limitPerMin) {
    const retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1e3));
    hits.set(clientId, recent);
    throw new ExportApiError(
      429,
      "RATE_LIMITED",
      `V\u01B0\u1EE3t gi\u1EDBi h\u1EA1n ${limitPerMin} request/ph\xFAt.`,
      [],
      retryAfter
    );
  }
  if (inFlight >= maxConcurrent) {
    throw new ExportApiError(429, "RATE_LIMITED", "M\xE1y ch\u1EE7 \u0111ang x\u1EED l\xFD qu\xE1 nhi\u1EC1u request xu\u1EA5t \u0111\u1ED3ng th\u1EDDi.", [], 5);
  }
  recent.push(now);
  hits.set(clientId, recent);
  inFlight += 1;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      inFlight = Math.max(0, inFlight - 1);
    }
  };
}

// src/server/export/exportHtmlService.ts
init_exportService();

// src/utils/projectStorage.ts
init_security();
init_layerPolicy();
var CURRENT_SCHEMA_VERSION = 5;
var AUTO_SNAPSHOT_INTERVAL_MS = 10 * 60 * 1e3;
var DEFAULT_CANVAS_SETTINGS = {
  gridSize: 20,
  snapToGrid: true,
  showRulers: true,
  showGrid: true,
  showPortLabels: true,
  showIpAddresses: true,
  showCableCodes: true,
  showCoverageRadius: true,
  unit: "m",
  scale: 30,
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
  const settings = {
    ...DEFAULT_CANVAS_SETTINGS,
    ...rawSettings,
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

// src/server/google/googleErrorHandler.ts
var GoogleApiError = class extends Error {
  constructor(operation, status, detail, cause) {
    super(`Google API l\u1ED7i khi ${operation}${status ? ` (HTTP ${status})` : ""}${detail ? `: ${detail}` : ""}`);
    this.name = "GoogleApiError";
    this.status = status;
    this.operation = operation;
    this.transient = status === void 0 || status === 408 || status === 429 || status >= 500;
    if (cause !== void 0) this.cause = cause;
  }
};
var SAFE_REASON = /^[A-Za-z0-9_ .:-]{1,80}$/;
async function googleErrorFromResponse(operation, res) {
  let reason;
  try {
    const parsed = await res.json();
    const candidate = parsed?.error?.errors?.[0]?.reason || parsed?.error?.status;
    if (candidate && SAFE_REASON.test(candidate)) reason = candidate;
  } catch {
  }
  return new GoogleApiError(operation, res.status, reason);
}
function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function withRetry(fn, opts = {}) {
  const attempts = opts.attempts ?? 3;
  const base = opts.baseDelayMs ?? 300;
  const sleep = opts.sleep ?? defaultSleep;
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const transient = err instanceof GoogleApiError ? err.transient : true;
      if (!transient || i === attempts - 1) break;
      await sleep(base * 2 ** i + Math.floor(Math.random() * 100));
    }
  }
  throw lastErr;
}
function mapGoogleError(err) {
  if (err instanceof ExportApiError) return err;
  if (err instanceof GoogleApiError && !err.transient) {
    return new ExportApiError(502, "GOOGLE_API_ERROR", "Google API t\u1EEB ch\u1ED1i y\xEAu c\u1EA7u l\u01B0u tr\u1EEF.", [
      `operation: ${err.operation}`,
      ...err.status ? [`status: ${err.status}`] : []
    ]);
  }
  return new ExportApiError(503, "STORAGE_UNAVAILABLE", "Kh\xF4ng th\u1EC3 l\u01B0u v\xE0o Google Drive ho\u1EB7c Google Sheets l\xFAc n\xE0y.", [
    "C\xF3 th\u1EC3 th\u1EED l\u1EA1i v\u1EDBi c\xF9ng Idempotency-Key."
  ]);
}

// src/server/export/exportHtmlValidator.ts
var VALID_SCOPES = ["2d", "3d", "both"];
var MAX_JSON_DEPTH = 64;
var MAX_FLOOR_ID_LENGTH = 128;
var MAX_METADATA_VALUE_LENGTH = 200;
var FORBIDDEN_METADATA_KEYS = /^(folder|file|drive|parent|path|local|dir|root|url|uri|token|secret|password|credential|api[-_]?key|private|email|account|service|authorization)/i;
function isPlainObject(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}
function exceedsJsonDepth(value, maxDepth = MAX_JSON_DEPTH) {
  const stack = [{ v: value, d: 1 }];
  while (stack.length > 0) {
    const { v, d } = stack.pop();
    if (v === null || typeof v !== "object") continue;
    if (d > maxDepth) return true;
    const children = Array.isArray(v) ? v : Object.values(v);
    for (const child of children) stack.push({ v: child, d: d + 1 });
  }
  return false;
}
function assertJsonContentType(contentType) {
  const raw = Array.isArray(contentType) ? contentType[0] : contentType;
  const mime = (raw || "").split(";")[0].trim().toLowerCase();
  if (mime !== "application/json") {
    throw new ExportApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type ph\u1EA3i l\xE0 application/json.");
  }
}
function parseOptions(raw) {
  const options = { ...DEFAULT_EXPORT_OPTIONS };
  if (raw === void 0 || raw === null) return options;
  if (!isPlainObject(raw)) {
    throw new ExportApiError(400, "INVALID_REQUEST", "`options` ph\u1EA3i l\xE0 m\u1ED9t \u0111\u1ED1i t\u01B0\u1EE3ng JSON.");
  }
  const details = [];
  const allowed = /* @__PURE__ */ new Set(["contentScope", "background3D", "floorScope"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) {
      details.push(`T\xF9y ch\u1ECDn kh\xF4ng \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3: ${key}`);
    }
  }
  if (raw.contentScope !== void 0) {
    if (typeof raw.contentScope === "string" && VALID_SCOPES.includes(raw.contentScope)) {
      options.contentScope = raw.contentScope;
    } else {
      details.push('contentScope ph\u1EA3i l\xE0 "2d", "3d" ho\u1EB7c "both".');
    }
  }
  if (raw.background3D !== void 0) {
    if (raw.background3D === "light" || raw.background3D === "dark") {
      options.background3D = raw.background3D;
    } else {
      details.push('background3D ph\u1EA3i l\xE0 "light" ho\u1EB7c "dark".');
    }
  }
  if (raw.floorScope !== void 0) {
    if (typeof raw.floorScope === "string" && raw.floorScope.length > 0 && raw.floorScope.length <= MAX_FLOOR_ID_LENGTH && !/[\u0000-\u001f\u007f]/.test(raw.floorScope)) {
      options.floorScope = raw.floorScope;
    } else {
      details.push('floorScope ph\u1EA3i l\xE0 "all", "active" ho\u1EB7c m\u1ED9t floorId h\u1EE3p l\u1EC7.');
    }
  }
  if (details.length > 0) {
    throw new ExportApiError(400, "INVALID_REQUEST", "T\xF9y ch\u1ECDn xu\u1EA5t kh\xF4ng h\u1EE3p l\u1EC7.", details);
  }
  return options;
}
function parseMetadata(raw) {
  if (raw === void 0 || raw === null) return {};
  if (!isPlainObject(raw)) {
    throw new ExportApiError(400, "INVALID_REQUEST", "`metadata` ph\u1EA3i l\xE0 m\u1ED9t \u0111\u1ED1i t\u01B0\u1EE3ng JSON.");
  }
  const forbidden = Object.keys(raw).filter((k) => FORBIDDEN_METADATA_KEYS.test(k));
  if (forbidden.length > 0) {
    throw new ExportApiError(
      400,
      "INVALID_REQUEST",
      "metadata ch\u1EE9a tr\u01B0\u1EDDng kh\xF4ng \u0111\u01B0\u1EE3c ph\xE9p.",
      forbidden.map((k) => `Kh\xF4ng \u0111\u01B0\u1EE3c g\u1EEDi tr\u01B0\u1EDDng: ${k}`)
    );
  }
  const clean2 = (v) => {
    if (typeof v !== "string") return void 0;
    const s = v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, MAX_METADATA_VALUE_LENGTH);
    return s || void 0;
  };
  return {
    source: clean2(raw.source),
    requestedBy: clean2(raw.requestedBy),
    externalReference: clean2(raw.externalReference)
  };
}
function parseEnvelope(body, client) {
  if (!isPlainObject(body)) {
    throw new ExportApiError(400, "INVALID_REQUEST", "Request body ph\u1EA3i l\xE0 m\u1ED9t \u0111\u1ED1i t\u01B0\u1EE3ng JSON.");
  }
  if (!isPlainObject(body.project)) {
    throw new ExportApiError(400, "INVALID_REQUEST", "Thi\u1EBFu tr\u01B0\u1EDDng b\u1EAFt bu\u1ED9c `project` (\u0111\u1ED1i t\u01B0\u1EE3ng JSON).");
  }
  if (exceedsJsonDepth(body)) {
    throw new ExportApiError(400, "INVALID_REQUEST", `JSON l\u1ED3ng qu\xE1 s\xE2u (t\u1ED1i \u0111a ${MAX_JSON_DEPTH} c\u1EA5p).`);
  }
  const options = parseOptions(body.options);
  const metadata = parseMetadata(body.metadata);
  if (!client.allowedScopes.includes(options.contentScope)) {
    throw new ExportApiError(
      403,
      "FORBIDDEN",
      `API Key kh\xF4ng c\xF3 quy\u1EC1n xu\u1EA5t contentScope "${options.contentScope}".`
    );
  }
  return { project: body.project, options, metadata };
}
function assertFloorScopeExists(floorScope, project) {
  if (floorScope === "all" || floorScope === "active") return;
  const exists = (project.floors || []).some((f) => f && f.id === floorScope);
  if (!exists) {
    throw new ExportApiError(404, "FLOOR_NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y t\u1EA7ng \u0111\u01B0\u1EE3c y\xEAu c\u1EA7u.", [
      `floorScope: ${floorScope}`
    ]);
  }
}
function firstQueryValue(v) {
  const value = Array.isArray(v) ? v[0] : v;
  return typeof value === "string" && value !== "" ? value : void 0;
}
function optionsFromQuery(query) {
  const raw = {};
  for (const key of ["contentScope", "background3D", "floorScope"]) {
    const v = firstQueryValue(query?.[key]);
    if (v !== void 0) raw[key] = v;
  }
  return parseOptions(Object.keys(raw).length > 0 ? raw : void 0);
}
function metadataFromQuery(query) {
  const raw = {};
  for (const key of ["source", "requestedBy", "externalReference"]) {
    const v = firstQueryValue(query?.[key]);
    if (v !== void 0) raw[key] = v;
  }
  return parseMetadata(Object.keys(raw).length > 0 ? raw : void 0);
}
function parseExportRequest(body, client, query) {
  if (!isPlainObject(body)) {
    throw new ExportApiError(400, "INVALID_REQUEST", "Request body ph\u1EA3i l\xE0 m\u1ED9t \u0111\u1ED1i t\u01B0\u1EE3ng JSON.");
  }
  if (isPlainObject(body.project)) {
    return { ...parseEnvelope(body, client), mode: "envelope" };
  }
  if (!("nodes" in body) && !("assets" in body)) {
    throw new ExportApiError(
      400,
      "INVALID_REQUEST",
      "Thi\u1EBFu tr\u01B0\u1EDDng b\u1EAFt bu\u1ED9c `project`.",
      ['G\u1EEDi {"project": {...}} ho\u1EB7c g\u1EEDi nguy\xEAn n\u1ED9i dung file JSON d\u1EF1 \xE1n l\xE0m body.']
    );
  }
  if (exceedsJsonDepth(body)) {
    throw new ExportApiError(400, "INVALID_REQUEST", `JSON l\u1ED3ng qu\xE1 s\xE2u (t\u1ED1i \u0111a ${MAX_JSON_DEPTH} c\u1EA5p).`);
  }
  const options = optionsFromQuery(query);
  const metadata = metadataFromQuery(query);
  if (!client.allowedScopes.includes(options.contentScope)) {
    throw new ExportApiError(403, "FORBIDDEN", `API Key kh\xF4ng c\xF3 quy\u1EC1n xu\u1EA5t contentScope "${options.contentScope}".`);
  }
  return { project: body, options, metadata, mode: "raw" };
}

// src/server/export/exportHtmlService.ts
var LEASE_GRACE_MS = 3e4;
function defaultGenerateHtml(project, options) {
  return ExportService.generateHtmlViewerString(project, options);
}
function leaseValid(m, timeoutMs, nowMs) {
  const updated = Date.parse(m.updatedAt);
  return Number.isFinite(updated) && nowMs - updated < timeoutMs + LEASE_GRACE_MS;
}
function looksLikeHtml(html) {
  return /^\s*<!doctype html/i.test(html) && /<\/html>\s*$/i.test(html);
}
function buildLogRecord(base, status, logSync, durationMs, now, error) {
  return {
    timestamp: now.toISOString(),
    request_id: base.requestId,
    idempotency_key: base.idempotencyKey ?? "",
    client_id: base.clientId,
    project_id: base.projectId ?? "",
    project_name: base.projectName ?? "",
    requested_by: base.metadata?.requestedBy ?? "",
    source: base.metadata?.source ?? "",
    json_filename: base.jsonFilename ?? "",
    json_drive_file_id: base.jsonFileId ?? "",
    html_filename: base.htmlFilename ?? "",
    html_drive_file_id: base.htmlFileId ?? "",
    html_scope: base.options.contentScope,
    background_3d: base.options.background3D,
    floor_scope: base.options.floorScope,
    payload_size_bytes: base.payloadSizeBytes,
    html_size_bytes: base.htmlSizeBytes ?? "",
    duration_ms: durationMs,
    status,
    error_code: error?.code ?? "",
    error_message: error?.message ?? "",
    exporter_version: base.exporterVersion,
    api_version: base.apiVersion,
    retry_count: base.retryCount,
    log_sync_status: logSync
  };
}
async function runExportHtml(input, deps) {
  const { drive, sheets, config } = deps;
  const now = () => deps.now?.() ?? /* @__PURE__ */ new Date();
  const generateHtml = deps.generateHtml ?? defaultGenerateHtml;
  const timings = { exportMs: 0, driveMs: 0, sheetsMs: 0 };
  const elapsed = () => Date.now() - input.startedAtMs;
  const scope = input.idempotencyKey ? computeIdempotencyScope(input.client.clientId, input.idempotencyKey) : void 0;
  let requestId = input.requestId;
  let stored = null;
  if (scope) {
    let candidates;
    try {
      const t02 = Date.now();
      candidates = await drive.findManifestsByIdempotencyScope(scope);
      timings.driveMs += Date.now() - t02;
    } catch (err) {
      throw mapGoogleError(err);
    }
    const existing = candidates[0] ?? null;
    if (existing) {
      const m = existing.manifest;
      if (m.payloadHash !== input.payloadHash) {
        throw new ExportApiError(
          409,
          "IDEMPOTENCY_CONFLICT",
          "Idempotency-Key n\xE0y \u0111\xE3 \u0111\u01B0\u1EE3c d\xF9ng v\u1EDBi m\u1ED9t payload kh\xE1c.",
          [`request_id g\u1ED1c: ${m.requestId}`]
        );
      }
      if (m.status === "COMPLETED" && m.htmlFileId && m.jsonFileId && m.sheetsLogged) {
        try {
          const html2 = await drive.downloadFile(m.htmlFileId);
          return {
            requestId: m.requestId,
            html: html2,
            filename: buildDownloadFilename(m.projectName, m.options.contentScope),
            htmlDriveFileId: m.htmlFileId,
            jsonDriveFileId: m.jsonFileId,
            durationMs: elapsed(),
            replayed: true,
            warningsCount: 0,
            timings
          };
        } catch (err) {
          throw mapGoogleError(err);
        }
      }
      if (m.status === "IN_PROGRESS" && leaseValid(m, config.timeoutMs, now().getTime())) {
        throw new ExportApiError(
          409,
          "REQUEST_IN_PROGRESS",
          "Request v\u1EDBi Idempotency-Key n\xE0y \u0111ang \u0111\u01B0\u1EE3c x\u1EED l\xFD.",
          [`request_id: ${m.requestId}`],
          5
        );
      }
      stored = existing;
      requestId = m.requestId;
    }
  }
  const migrated = migrateAndValidateProject(input.project);
  if (!migrated.ok) {
    throw new ExportApiError(422, "INVALID_PROJECT", "D\u1EEF li\u1EC7u d\u1EF1 \xE1n kh\xF4ng h\u1EE3p l\u1EC7.", [migrated.error]);
  }
  const normalizedProject = migrated.project;
  assertFloorScopeExists(input.options.floorScope, normalizedProject);
  const projectId = String(normalizedProject.id ?? "");
  const projectName = String(normalizedProject.name ?? "");
  const jsonFilename = buildJsonDriveFilename(requestId);
  const htmlFilename = buildHtmlDriveFilename(requestId, projectName, input.options.contentScope);
  const logBase = () => ({
    requestId,
    clientId: input.client.clientId,
    idempotencyKey: input.idempotencyKey,
    projectId,
    projectName,
    options: input.options,
    metadata: input.metadata,
    payloadSizeBytes: input.payloadSizeBytes,
    retryCount: manifest.retryCount,
    apiVersion: config.apiVersion,
    exporterVersion: config.exporterVersion
  });
  const createdAt = now().toISOString();
  const manifest = stored ? {
    ...stored.manifest,
    status: "IN_PROGRESS",
    retryCount: stored.manifest.retryCount + 1,
    errorCode: void 0,
    updatedAt: createdAt
  } : {
    requestId,
    clientId: input.client.clientId,
    idempotencyScope: scope,
    payloadHash: input.payloadHash,
    status: "IN_PROGRESS",
    sheetsLogged: false,
    retryCount: 0,
    projectId,
    projectName,
    options: input.options,
    metadata: input.metadata,
    payloadSizeBytes: input.payloadSizeBytes,
    createdAt,
    updatedAt: createdAt
  };
  let manifestFileId;
  try {
    const t02 = Date.now();
    if (stored) {
      await drive.updateManifest(stored.fileId, manifest);
      manifestFileId = stored.fileId;
    } else {
      const created = await drive.createManifest(manifest);
      manifestFileId = created.fileId;
      if (scope) {
        const all = await drive.findManifestsByIdempotencyScope(scope);
        if (all[0] && all[0].fileId !== created.fileId) {
          await drive.deleteManifest(created.fileId).catch(() => void 0);
          throw new ExportApiError(
            409,
            "REQUEST_IN_PROGRESS",
            "Request v\u1EDBi Idempotency-Key n\xE0y \u0111ang \u0111\u01B0\u1EE3c x\u1EED l\xFD.",
            [`request_id: ${all[0].manifest.requestId}`],
            5
          );
        }
      }
    }
    timings.driveMs += Date.now() - t02;
  } catch (err) {
    throw mapGoogleError(err);
  }
  const setManifest = async (status, patch = {}) => {
    Object.assign(manifest, patch, { status, updatedAt: now().toISOString() });
    await drive.updateManifest(manifestFileId, manifest);
  };
  const logBestEffort = async (status, code, message) => {
    try {
      await sheets.appendLog(
        buildLogRecord(
          {
            ...logBase(),
            jsonFilename: manifest.jsonFilename,
            jsonFileId: manifest.jsonFileId,
            htmlFilename: manifest.htmlFilename,
            htmlFileId: manifest.htmlFileId,
            htmlSizeBytes: manifest.htmlSizeBytes
          },
          status,
          "SYNCED",
          elapsed(),
          now(),
          { code, message }
        )
      );
      return true;
    } catch {
      return false;
    }
  };
  const failWith = async (status, error) => {
    await setManifest(status, { errorCode: error.code }).catch(() => void 0);
    error.logged = await logBestEffort(status, error.code, error.message);
    throw error;
  };
  let existingJson;
  let existingHtml;
  if (stored) {
    try {
      const t02 = Date.now();
      const files = await drive.findByRequestId(requestId);
      timings.driveMs += Date.now() - t02;
      existingJson = files.find((f) => f.appProperties?.fileRole === "source_json");
      existingHtml = files.find((f) => f.appProperties?.fileRole === "exported_html");
    } catch (err) {
      return failWith("FAILED", mapGoogleError(err));
    }
  }
  let html;
  if (existingHtml) {
    try {
      html = await drive.downloadFile(existingHtml.id);
    } catch (err) {
      return failWith("PARTIAL_STORAGE", mapGoogleError(err));
    }
  } else {
    const t02 = Date.now();
    try {
      html = await generateHtml(normalizedProject, {
        contentScope: input.options.contentScope,
        background3D: input.options.background3D,
        floorScope: input.options.floorScope
      });
    } catch {
      return failWith("FAILED", new ExportApiError(500, "EXPORT_FAILED", "Kh\xF4ng th\u1EC3 t\u1EA1o HTML Viewer t\u1EEB d\u1EF1 \xE1n n\xE0y."));
    }
    timings.exportMs = Date.now() - t02;
  }
  const htmlBytes = Buffer.byteLength(html, "utf8");
  if (!html || !looksLikeHtml(html)) {
    return failWith("FAILED", new ExportApiError(500, "EXPORT_FAILED", "B\u1ED9 xu\u1EA5t HTML tr\u1EA3 v\u1EC1 n\u1ED9i dung kh\xF4ng h\u1EE3p l\u1EC7."));
  }
  if (htmlBytes > config.maxHtmlBytes) {
    return failWith(
      "FAILED",
      new ExportApiError(500, "EXPORT_FAILED", "HTML sinh ra v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n dung l\u01B0\u1EE3ng cho ph\xE9p.", [
        `html_size_bytes: ${htmlBytes}`
      ])
    );
  }
  manifest.htmlSizeBytes = htmlBytes;
  const jsonContent = input.rawJsonText ?? JSON.stringify(input.originalRequest, null, 2);
  const common = {
    requestId,
    projectId,
    apiVersion: config.apiVersion,
    exporterVersion: config.exporterVersion
  };
  try {
    const t02 = Date.now();
    if (existingJson) {
      manifest.jsonFileId = existingJson.id;
    } else {
      const f = await drive.uploadJson({ ...common, filename: jsonFilename, content: jsonContent });
      manifest.jsonFileId = f.id;
    }
    manifest.jsonFilename = jsonFilename;
    timings.driveMs += Date.now() - t02;
  } catch (err) {
    return failWith("FAILED", mapGoogleError(err));
  }
  try {
    const t02 = Date.now();
    if (existingHtml) {
      manifest.htmlFileId = existingHtml.id;
    } else {
      const f = await drive.uploadHtml({ ...common, filename: htmlFilename, content: html });
      manifest.htmlFileId = f.id;
    }
    manifest.htmlFilename = htmlFilename;
    timings.driveMs += Date.now() - t02;
  } catch (err) {
    return failWith("PARTIAL_STORAGE", mapGoogleError(err));
  }
  const t0 = Date.now();
  try {
    const record = buildLogRecord(
      {
        ...logBase(),
        jsonFilename: manifest.jsonFilename,
        jsonFileId: manifest.jsonFileId,
        htmlFilename: manifest.htmlFilename,
        htmlFileId: manifest.htmlFileId,
        htmlSizeBytes: htmlBytes
      },
      "COMPLETED",
      "SYNCED",
      elapsed(),
      now()
    );
    await withRetry(() => sheets.appendLog(record), deps.retry);
  } catch {
    timings.sheetsMs = Date.now() - t0;
    await setManifest("PENDING_LOG", { errorCode: "STORAGE_UNAVAILABLE" }).catch(() => void 0);
    const err = new ExportApiError(
      503,
      "STORAGE_UNAVAILABLE",
      "\u0110\xE3 l\u01B0u file l\xEAn Google Drive nh\u01B0ng ch\u01B0a ghi \u0111\u01B0\u1EE3c nh\u1EADt k\xFD Google Sheets.",
      [
        `request_id: ${requestId}`,
        "G\u1EEDi l\u1EA1i v\u1EDBi c\xF9ng Idempotency-Key \u0111\u1EC3 ghi l\u1EA1i nh\u1EADt k\xFD; file Drive s\u1EBD kh\xF4ng b\u1ECB t\u1EA1o l\u1EA1i."
      ],
      10
    );
    err.logged = true;
    throw err;
  }
  timings.sheetsMs = Date.now() - t0;
  await setManifest("COMPLETED", {
    sheetsLogged: true,
    completedAt: now().toISOString(),
    errorCode: void 0
  }).catch(() => void 0);
  return {
    requestId,
    html,
    filename: buildDownloadFilename(projectName, input.options.contentScope),
    htmlDriveFileId: manifest.htmlFileId,
    jsonDriveFileId: manifest.jsonFileId,
    durationMs: elapsed(),
    replayed: false,
    warningsCount: migrated.warnings.length,
    timings
  };
}
async function runExportHtmlWithoutStorage(input, deps) {
  const generateHtml = deps.generateHtml ?? defaultGenerateHtml;
  const migrated = migrateAndValidateProject(input.project);
  if (!migrated.ok) {
    throw new ExportApiError(422, "INVALID_PROJECT", "D\u1EEF li\u1EC7u d\u1EF1 \xE1n kh\xF4ng h\u1EE3p l\u1EC7.", [migrated.error]);
  }
  const project = migrated.project;
  assertFloorScopeExists(input.options.floorScope, project);
  const t0 = Date.now();
  let html;
  try {
    html = await generateHtml(project, {
      contentScope: input.options.contentScope,
      background3D: input.options.background3D,
      floorScope: input.options.floorScope
    });
  } catch {
    throw new ExportApiError(500, "EXPORT_FAILED", "Kh\xF4ng th\u1EC3 t\u1EA1o HTML Viewer t\u1EEB d\u1EF1 \xE1n n\xE0y.");
  }
  const exportMs = Date.now() - t0;
  if (!html || !looksLikeHtml(html)) {
    throw new ExportApiError(500, "EXPORT_FAILED", "B\u1ED9 xu\u1EA5t HTML tr\u1EA3 v\u1EC1 n\u1ED9i dung kh\xF4ng h\u1EE3p l\u1EC7.");
  }
  const htmlBytes = Buffer.byteLength(html, "utf8");
  if (htmlBytes > deps.config.maxHtmlBytes) {
    throw new ExportApiError(500, "EXPORT_FAILED", "HTML sinh ra v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n dung l\u01B0\u1EE3ng cho ph\xE9p.", [
      `html_size_bytes: ${htmlBytes}`
    ]);
  }
  return {
    requestId: input.requestId,
    html,
    filename: buildDownloadFilename(project.name, input.options.contentScope),
    durationMs: Date.now() - input.startedAtMs,
    replayed: false,
    warningsCount: migrated.warnings.length,
    timings: { exportMs, driveMs: 0, sheetsMs: 0 }
  };
}

// src/server/google/googleAuth.ts
import crypto5 from "node:crypto";
var GOOGLE_SCOPES = [
  // Cần scope `drive` đầy đủ vì thư mục gốc do quản trị viên tạo sẵn và chia sẻ cho Service Account
  // (scope drive.file chỉ thấy file do chính ứng dụng tạo).
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/spreadsheets"
].join(" ");
var ALLOWED_TOKEN_HOSTS = /* @__PURE__ */ new Set(["oauth2.googleapis.com", "www.googleapis.com"]);
function parseServiceAccountCredentials(base64) {
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
  } catch {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 kh\xF4ng gi\u1EA3i m\xE3 \u0111\u01B0\u1EE3c th\xE0nh JSON.");
  }
  const email = parsed.client_email;
  const key = parsed.private_key;
  if (typeof email !== "string" || typeof key !== "string" || !key.includes("PRIVATE KEY")) {
    throw new Error("Service Account JSON thi\u1EBFu client_email ho\u1EB7c private_key.");
  }
  const tokenUri = typeof parsed.token_uri === "string" ? parsed.token_uri : "https://oauth2.googleapis.com/token";
  let host = "";
  try {
    const u = new URL(tokenUri);
    host = u.protocol === "https:" ? u.hostname : "";
  } catch {
    host = "";
  }
  if (!ALLOWED_TOKEN_HOSTS.has(host)) {
    throw new Error("token_uri c\u1EE7a Service Account kh\xF4ng thu\u1ED9c Google.");
  }
  return { client_email: email, private_key: key, token_uri: tokenUri };
}
function b64url(input) {
  return Buffer.from(input).toString("base64url");
}
function signServiceAccountJwt(creds, nowSec, subject) {
  const header2 = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: creds.client_email,
    scope: GOOGLE_SCOPES,
    aud: creds.token_uri,
    iat: nowSec,
    exp: nowSec + 3600
  };
  if (subject) claims.sub = subject;
  const unsigned = `${b64url(JSON.stringify(header2))}.${b64url(JSON.stringify(claims))}`;
  const signature = crypto5.createSign("RSA-SHA256").update(unsigned).sign(creds.private_key);
  return `${unsigned}.${b64url(signature)}`;
}
var GoogleTokenProvider = class {
  constructor(creds, subject, deps = {}) {
    this.creds = creds;
    this.subject = subject;
    this.cached = null;
    this.inflight = null;
    this.fetchFn = deps.fetchFn ?? fetch;
    this.now = deps.now ?? Date.now;
  }
  async getAccessToken() {
    if (this.cached && this.cached.expiresAtMs - 6e4 > this.now()) return this.cached.token;
    if (!this.inflight) {
      this.inflight = this.fetchToken().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }
  async fetchToken() {
    const assertion = signServiceAccountJwt(this.creds, Math.floor(this.now() / 1e3), this.subject);
    let res;
    try {
      res = await this.fetchFn(this.creds.token_uri, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion
        }).toString(),
        signal: AbortSignal.timeout(15e3)
      });
    } catch (err) {
      throw new GoogleApiError("l\u1EA5y access token", void 0, "network", err);
    }
    if (!res.ok) throw await googleErrorFromResponse("l\u1EA5y access token", res);
    const data = await res.json();
    if (!data.access_token) throw new GoogleApiError("l\u1EA5y access token", res.status, "empty_token");
    this.cached = {
      token: data.access_token,
      expiresAtMs: this.now() + Math.max(60, data.expires_in ?? 3600) * 1e3
    };
    return data.access_token;
  }
};

// src/server/google/googleDriveService.ts
import crypto6 from "node:crypto";
var DRIVE_API = "https://www.googleapis.com/drive/v3";
var DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3";
var FOLDER_MIME = "application/vnd.google-apps.folder";
var FILE_FIELDS = "id,name,mimeType,createdTime,appProperties";
var MULTIPART_MAX_BYTES = 4 * 1024 * 1024;
var REQUEST_TIMEOUT_MS = 6e4;
function driveQuote(value) {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}
function appProp(key, value) {
  const max = 124 - Buffer.byteLength(key, "utf8") - 4;
  let out = value;
  while (Buffer.byteLength(out, "utf8") > max) out = out.slice(0, -1);
  return out;
}
var GoogleDriveService = class {
  constructor(config, tokens, deps = {}) {
    this.config = config;
    this.tokens = tokens;
    this.folderCache = /* @__PURE__ */ new Map();
    this.fetchFn = deps.fetchFn ?? fetch;
    this.now = deps.now ?? (() => /* @__PURE__ */ new Date());
    this.retry = deps.retry ?? {};
  }
  // ---------- HTTP ----------
  async call(operation, url, init = {}) {
    return withRetry(async () => {
      const token = await this.tokens.getAccessToken();
      let res;
      try {
        res = await this.fetchFn(url, {
          ...init,
          headers: { ...init.headers, Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
      } catch (err) {
        throw new GoogleApiError(operation, void 0, "network", err);
      }
      if (!res.ok) throw await googleErrorFromResponse(operation, res);
      return res;
    }, this.retry);
  }
  async listFiles(operation, q, orderBy = "createdTime", pageSize = 100) {
    const params = new URLSearchParams({
      q,
      fields: `files(${FILE_FIELDS})`,
      pageSize: String(pageSize),
      orderBy,
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true"
    });
    const res = await this.call(operation, `${DRIVE_API}/files?${params.toString()}`);
    const data = await res.json();
    return data.files || [];
  }
  // ---------- Thư mục ----------
  async findOrCreateFolder(name, parentId) {
    const cacheKey = `${parentId}/${name}`;
    const cached2 = this.folderCache.get(cacheKey);
    if (cached2) return cached2;
    const found = await this.listFiles(
      "t\xECm th\u01B0 m\u1EE5c",
      `name = ${driveQuote(name)} and ${driveQuote(parentId)} in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
      "createdTime",
      1
    );
    if (found[0]) {
      this.folderCache.set(cacheKey, found[0].id);
      return found[0].id;
    }
    const res = await this.call(
      "t\u1EA1o th\u01B0 m\u1EE5c",
      `${DRIVE_API}/files?supportsAllDrives=true&fields=id`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] })
      }
    );
    const created = await res.json();
    this.folderCache.set(cacheKey, created.id);
    return created.id;
  }
  async baseFolder(kind) {
    const explicit = kind === "json" ? this.config.jsonFolderId : kind === "html" ? this.config.htmlFolderId : this.config.systemFolderId;
    if (explicit) return explicit;
    const root = this.config.rootFolderId;
    if (!root) throw new GoogleApiError("x\xE1c \u0111\u1ECBnh th\u01B0 m\u1EE5c l\u01B0u tr\u1EEF", 400, "folder_not_configured");
    const name = kind === "json" ? "JSON_ARCHIVE" : kind === "html" ? "HTML_EXPORTS" : "SYSTEM";
    return this.findOrCreateFolder(name, root);
  }
  /** <base>/<YYYY>/<MM> theo UTC (mục 6.1). */
  async datedFolder(kind) {
    const base = await this.baseFolder(kind);
    const d = this.now();
    const year = await this.findOrCreateFolder(String(d.getUTCFullYear()), base);
    return this.findOrCreateFolder(String(d.getUTCMonth() + 1).padStart(2, "0"), year);
  }
  async manifestFolder() {
    const system = await this.baseFolder("system");
    return this.findOrCreateFolder("manifests", system);
  }
  // ---------- Upload ----------
  buildMultipart(metadata, mimeType, content) {
    const boundary = `hachihi_${crypto6.randomBytes(12).toString("hex")}`;
    const head = Buffer.from(
      `--${boundary}\r
Content-Type: application/json; charset=UTF-8\r
\r
${JSON.stringify(metadata)}\r
--${boundary}\r
Content-Type: ${mimeType}\r
\r
`,
      "utf8"
    );
    const tail = Buffer.from(`\r
--${boundary}--`, "utf8");
    return { body: Buffer.concat([head, Buffer.from(content, "utf8"), tail]), boundary };
  }
  async createFile(operation, metadata, mimeType, content) {
    const size = Buffer.byteLength(content, "utf8");
    if (size <= MULTIPART_MAX_BYTES) {
      const { body, boundary } = this.buildMultipart(metadata, mimeType, content);
      const res = await this.call(
        operation,
        `${DRIVE_UPLOAD}/files?uploadType=multipart&supportsAllDrives=true&fields=${FILE_FIELDS}`,
        { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body) }
      );
      return await res.json();
    }
    const init = await this.call(
      operation,
      `${DRIVE_UPLOAD}/files?uploadType=resumable&supportsAllDrives=true&fields=${FILE_FIELDS}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": mimeType,
          "X-Upload-Content-Length": String(size)
        },
        body: JSON.stringify(metadata)
      }
    );
    const location = init.headers.get("location");
    if (!location || !location.startsWith("https://www.googleapis.com/")) {
      throw new GoogleApiError(operation, init.status, "missing_upload_session");
    }
    const put = await this.call(operation, location, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: new Uint8Array(Buffer.from(content, "utf8"))
    });
    return await put.json();
  }
  fileProps(input, role) {
    const props = {
      requestId: appProp("requestId", input.requestId),
      fileRole: role,
      apiVersion: appProp("apiVersion", input.apiVersion),
      exporterVersion: appProp("exporterVersion", input.exporterVersion)
    };
    if (input.projectId) props.projectId = appProp("projectId", input.projectId);
    return props;
  }
  async uploadJson(input) {
    const parent = await this.datedFolder("json");
    return this.createFile(
      "upload JSON",
      { name: input.filename, mimeType: "application/json", parents: [parent], appProperties: this.fileProps(input, "source_json") },
      "application/json; charset=UTF-8",
      input.content
    );
  }
  async uploadHtml(input) {
    const parent = await this.datedFolder("html");
    return this.createFile(
      "upload HTML",
      { name: input.filename, mimeType: "text/html", parents: [parent], appProperties: this.fileProps(input, "exported_html") },
      "text/html; charset=UTF-8",
      input.content
    );
  }
  // ---------- Tra cứu ----------
  /** Tìm file JSON/HTML đã upload cho một request (dùng khi retry để không tạo file trùng). */
  async findByRequestId(requestId) {
    const files = await this.listFiles(
      "t\xECm file theo requestId",
      `appProperties has { key='requestId' and value=${driveQuote(requestId)} } and trashed = false`
    );
    return files.filter((f) => f.appProperties?.fileRole !== "manifest");
  }
  async downloadFile(fileId) {
    if (!/^[A-Za-z0-9_-]{10,100}$/.test(fileId)) {
      throw new GoogleApiError("t\u1EA3i file", 400, "invalid_file_id");
    }
    const res = await this.call("t\u1EA3i file", `${DRIVE_API}/files/${fileId}?alt=media&supportsAllDrives=true`);
    return res.text();
  }
  // ---------- Manifest ----------
  manifestProps(m) {
    const props = {
      requestId: appProp("requestId", m.requestId),
      fileRole: "manifest",
      status: m.status
    };
    if (m.idempotencyScope) props.idemScope = appProp("idemScope", m.idempotencyScope);
    return props;
  }
  async createManifest(manifest) {
    const parent = await this.manifestFolder();
    const file = await this.createFile(
      "t\u1EA1o manifest",
      {
        name: `${manifest.requestId}_manifest.json`,
        mimeType: "application/json",
        parents: [parent],
        appProperties: this.manifestProps(manifest)
      },
      "application/json; charset=UTF-8",
      JSON.stringify(manifest)
    );
    return { fileId: file.id, createdTime: file.createdTime, manifest };
  }
  async updateManifest(fileId, manifest) {
    const { body, boundary } = this.buildMultipart(
      { appProperties: this.manifestProps(manifest) },
      "application/json; charset=UTF-8",
      JSON.stringify(manifest)
    );
    await this.call(
      "c\u1EADp nh\u1EADt manifest",
      `${DRIVE_UPLOAD}/files/${fileId}?uploadType=multipart&supportsAllDrives=true&fields=id`,
      { method: "PATCH", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body) }
    );
  }
  async toStored(file) {
    try {
      const text = await this.downloadFile(file.id);
      return { fileId: file.id, createdTime: file.createdTime, manifest: JSON.parse(text) };
    } catch (err) {
      if (err instanceof SyntaxError) return null;
      throw err;
    }
  }
  async getManifest(requestId) {
    const files = await this.listFiles(
      "t\xECm manifest",
      `appProperties has { key='requestId' and value=${driveQuote(requestId)} } and appProperties has { key='fileRole' and value='manifest' } and trashed = false`,
      "createdTime",
      1
    );
    return files[0] ? this.toStored(files[0]) : null;
  }
  /** Trả danh sách manifest cùng phạm vi idempotency, cũ nhất trước (dùng để chọn "người thắng"). */
  async findManifestsByIdempotencyScope(scope) {
    const files = await this.listFiles(
      "t\xECm manifest theo idempotency",
      `appProperties has { key='idemScope' and value=${driveQuote(appProp("idemScope", scope))} } and appProperties has { key='fileRole' and value='manifest' } and trashed = false`,
      "createdTime"
    );
    const out = [];
    for (const f of files) {
      const stored = await this.toStored(f);
      if (stored) out.push(stored);
    }
    return out;
  }
  /** Chỉ dùng để dọn manifest TRÙNG do chính request này vừa tạo (cleanup có kiểm soát). */
  async deleteManifest(fileId) {
    await this.call("x\xF3a manifest tr\xF9ng", `${DRIVE_API}/files/${fileId}?supportsAllDrives=true`, { method: "DELETE" });
  }
};

// src/server/trackService.ts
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

// src/server/google/googleSheetsService.ts
var SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
var REQUEST_TIMEOUT_MS2 = 3e4;
var API_LOG_COLUMNS = [
  "timestamp",
  "request_id",
  "idempotency_key",
  "client_id",
  "project_id",
  "project_name",
  "requested_by",
  "source",
  "json_filename",
  "json_drive_file_id",
  "html_filename",
  "html_drive_file_id",
  "html_scope",
  "background_3d",
  "floor_scope",
  "payload_size_bytes",
  "html_size_bytes",
  "duration_ms",
  "status",
  "error_code",
  "error_message",
  "exporter_version",
  "api_version",
  "retry_count",
  "log_sync_status"
];
var LAST_COLUMN = "Y";
var NUMERIC_COLUMNS = /* @__PURE__ */ new Set([
  "payload_size_bytes",
  "html_size_bytes",
  "duration_ms",
  "retry_count"
]);
function recordToRow(record) {
  return API_LOG_COLUMNS.map((col) => {
    const v = record[col];
    if (NUMERIC_COLUMNS.has(col)) return typeof v === "number" && Number.isFinite(v) ? v : "";
    return sanitizeSpreadsheetCell(v, col === "error_message" ? 300 : 256);
  });
}
function rowToRecord(row) {
  const rec = {};
  API_LOG_COLUMNS.forEach((col, i) => {
    const cell = row[i];
    if (NUMERIC_COLUMNS.has(col)) rec[col] = cell === void 0 || cell === "" ? "" : Number(cell);
    else rec[col] = cell === void 0 || cell === null ? "" : String(cell);
  });
  return rec;
}
var GoogleSheetsService = class {
  constructor(config, tokens, deps = {}) {
    this.config = config;
    this.tokens = tokens;
    this.ready = null;
    this.fetchFn = deps.fetchFn ?? fetch;
    this.retry = deps.retry ?? {};
  }
  get sheetRef() {
    return `'${this.config.worksheetName}'`;
  }
  async call(operation, url, init = {}) {
    return withRetry(async () => {
      const token = await this.tokens.getAccessToken();
      let res;
      try {
        res = await this.fetchFn(url, {
          ...init,
          headers: {
            ...init.headers,
            Authorization: `Bearer ${token}`,
            ...init.body ? { "Content-Type": "application/json; charset=UTF-8" } : {}
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS2)
        });
      } catch (err) {
        throw new GoogleApiError(operation, void 0, "network", err);
      }
      if (!res.ok) throw await googleErrorFromResponse(operation, res);
      return res;
    }, this.retry);
  }
  valuesUrl(range, query = "") {
    return `${SHEETS_API}/${this.config.spreadsheetId}/values/${encodeURIComponent(range)}${query}`;
  }
  /** Bảo đảm worksheet tồn tại và có hàng tiêu đề (chạy một lần mỗi process). */
  ensureReady() {
    if (!this.ready) {
      this.ready = this.doEnsureReady().catch((err) => {
        this.ready = null;
        throw err;
      });
    }
    return this.ready;
  }
  async doEnsureReady() {
    const meta = await this.call(
      "ki\u1EC3m tra spreadsheet",
      `${SHEETS_API}/${this.config.spreadsheetId}?fields=sheets.properties.title`
    );
    const data = await meta.json();
    const exists = (data.sheets || []).some((s) => s.properties?.title === this.config.worksheetName);
    if (!exists) {
      await this.call("t\u1EA1o worksheet", `${SHEETS_API}/${this.config.spreadsheetId}:batchUpdate`, {
        method: "POST",
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: this.config.worksheetName } } }] })
      });
    }
    const header2 = await this.call("\u0111\u1ECDc ti\xEAu \u0111\u1EC1", this.valuesUrl(`${this.sheetRef}!A1:${LAST_COLUMN}1`));
    const headerData = await header2.json();
    if (!headerData.values?.[0]?.length) {
      await this.call(
        "ghi ti\xEAu \u0111\u1EC1",
        this.valuesUrl(`${this.sheetRef}!A1:${LAST_COLUMN}1`, "?valueInputOption=RAW"),
        { method: "PUT", body: JSON.stringify({ values: [[...API_LOG_COLUMNS]] }) }
      );
    }
  }
  /** Số dòng (1-based) của request_id, hoặc null. Chỉ đọc cột B, không đọc cả bảng. */
  async findRowNumber(requestId) {
    const res = await this.call("tra c\u1EE9u request_id", this.valuesUrl(`${this.sheetRef}!B2:B`));
    const data = await res.json();
    const rows = data.values || [];
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      if (rows[i]?.[0] === requestId) return i + 2;
    }
    return null;
  }
  async findByRequestId(requestId) {
    await this.ensureReady();
    const row = await this.findRowNumber(requestId);
    if (!row) return null;
    const res = await this.call("\u0111\u1ECDc d\xF2ng log", this.valuesUrl(`${this.sheetRef}!A${row}:${LAST_COLUMN}${row}`));
    const data = await res.json();
    return data.values?.[0] ? rowToRecord(data.values[0]) : null;
  }
  /** Upsert theo request_id: retry không bao giờ tạo bản ghi logic thứ hai. */
  async appendLog(record) {
    await this.ensureReady();
    const row = await this.findRowNumber(record.request_id);
    const values = [recordToRow(record)];
    if (row) {
      await this.call(
        "c\u1EADp nh\u1EADt log",
        this.valuesUrl(`${this.sheetRef}!A${row}:${LAST_COLUMN}${row}`, "?valueInputOption=RAW"),
        { method: "PUT", body: JSON.stringify({ values }) }
      );
      return;
    }
    await this.call(
      "ghi log",
      this.valuesUrl(`${this.sheetRef}!A:${LAST_COLUMN}`, ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS"),
      { method: "POST", body: JSON.stringify({ values }) }
    );
  }
  async updateLogStatus(requestId, patch) {
    const current = await this.findByRequestId(requestId);
    if (!current) {
      throw new GoogleApiError("c\u1EADp nh\u1EADt tr\u1EA1ng th\xE1i log", 404, "log_not_found");
    }
    await this.appendLog({ ...current, ...patch, request_id: requestId });
  }
};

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

// src/server/google/googleExportStorage.ts
var cached = null;
function getGoogleExportStorage(env = process.env) {
  const cfg = loadGoogleStorageConfig(env);
  if (!cfg.ok) return { ok: false, missing: cfg.missing };
  const cacheKey = [
    cfg.config.serviceAccountBase64.length,
    cfg.config.spreadsheetId,
    cfg.config.worksheetName,
    cfg.config.rootFolderId,
    cfg.config.jsonFolderId,
    cfg.config.htmlFolderId,
    cfg.config.systemFolderId,
    cfg.config.impersonateUser
  ].join("|");
  if (cached && cached.key === cacheKey) return { ok: true, storage: cached.storage };
  let creds;
  try {
    creds = parseServiceAccountCredentials(cfg.config.serviceAccountBase64);
  } catch (err) {
    return { ok: false, missing: [err instanceof Error ? err.message : "GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 kh\xF4ng h\u1EE3p l\u1EC7"] };
  }
  const tokens = new GoogleTokenProvider(creds, cfg.config.impersonateUser);
  const storage = {
    drive: new GoogleDriveService(cfg.config, tokens),
    sheets: new GoogleSheetsService(cfg.config, tokens)
  };
  cached = { key: cacheKey, storage };
  return { ok: true, storage };
}

// src/server/export/exportHtmlController.ts
var SKIP_FAILURE_LOG = /* @__PURE__ */ new Set(["UNAUTHORIZED", "FORBIDDEN", "RATE_LIMITED", "REQUEST_IN_PROGRESS", "API_DISABLED", "METHOD_NOT_ALLOWED"]);
function header(headers, name) {
  const v = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : v;
}
function errorResponse(requestId, err) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Request-ID": requestId
  };
  if (err.retryAfterSec) headers["Retry-After"] = String(err.retryAfterSec);
  return {
    status: err.status,
    headers,
    body: JSON.stringify({
      success: false,
      request_id: requestId,
      error_code: err.code,
      message: err.message,
      details: err.details
    })
  };
}
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new ExportApiError(504, "EXPORT_TIMEOUT", "Qu\xE1 th\u1EDDi gian x\u1EED l\xFD. C\xF3 th\u1EC3 th\u1EED l\u1EA1i v\u1EDBi c\xF9ng Idempotency-Key.")),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
function defaultGetStorage() {
  const res = getGoogleExportStorage();
  if (!res.ok) return { ok: false };
  return { ok: true, drive: res.storage.drive, sheets: res.storage.sheets };
}
async function handleExportHtmlRequest(req, deps = {}) {
  const startedAtMs = Date.now();
  const requestId = generateRequestId(deps.now?.());
  const config = deps.config ?? loadExportApiConfig();
  const log = deps.log ?? ((entry) => console.info(JSON.stringify(entry)));
  let client;
  let idempotencyKey;
  let releaseSlot;
  let payloadSize = 0;
  let projectIdForLog = "";
  let optionsForLog = DEFAULT_EXPORT_OPTIONS;
  let metadataForLog = {};
  let effectiveRequestId = requestId;
  try {
    if ((req.method || "").toUpperCase() !== "POST") {
      throw new ExportApiError(405, "METHOD_NOT_ALLOWED", "Ch\u1EC9 h\u1ED7 tr\u1EE3 ph\u01B0\u01A1ng th\u1EE9c POST.");
    }
    if (!config.enabled) {
      throw new ExportApiError(404, "API_DISABLED", "API xu\u1EA5t HTML ch\u01B0a \u0111\u01B0\u1EE3c b\u1EADt.");
    }
    if (config.clients.length === 0) {
      log({
        event: "export_html_config_error",
        request_id: requestId,
        message: "Kh\xF4ng n\u1EA1p \u0111\u01B0\u1EE3c API Key n\xE0o: ki\u1EC3m tra EXPORT_API_KEYS_JSON (JSON h\u1EE3p l\u1EC7, kh\xF3a >= 16 k\xFD t\u1EF1) ho\u1EB7c EXPORT_API_KEY."
      });
    }
    client = authenticateClient(header(req.headers, "authorization"), config.clients);
    releaseSlot = acquireExportSlot(client.clientId, client.rateLimit, config.maxConcurrent);
    idempotencyKey = parseIdempotencyKey(req.headers["idempotency-key"]);
    assertJsonContentType(header(req.headers, "content-type"));
    const rawText = req.rawBody === void 0 ? void 0 : Buffer.isBuffer(req.rawBody) ? req.rawBody.toString("utf8") : req.rawBody;
    payloadSize = req.rawBody !== void 0 ? Buffer.byteLength(req.rawBody) : req.rawByteLength ?? Number(header(req.headers, "content-length") || 0);
    if (payloadSize > config.maxBodyBytes) {
      throw new ExportApiError(
        413,
        "PAYLOAD_TOO_LARGE",
        `JSON v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n ${config.maxBodyBytes} byte.`
      );
    }
    let body;
    if (rawText !== void 0) {
      if (!rawText.trim()) throw new ExportApiError(400, "INVALID_REQUEST", "Request body r\u1ED7ng.");
      try {
        body = JSON.parse(rawText);
      } catch {
        throw new ExportApiError(400, "INVALID_REQUEST", "Request body kh\xF4ng ph\u1EA3i JSON h\u1EE3p l\u1EC7.");
      }
    } else if (req.parsedBody !== void 0) {
      body = req.parsedBody;
      if (!payloadSize) payloadSize = Buffer.byteLength(JSON.stringify(body));
      if (payloadSize > config.maxBodyBytes) {
        throw new ExportApiError(413, "PAYLOAD_TOO_LARGE", `JSON v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n ${config.maxBodyBytes} byte.`);
      }
    } else {
      throw new ExportApiError(400, "INVALID_REQUEST", "Request body r\u1ED7ng.");
    }
    const envelope = parseExportRequest(body, client, req.query);
    const requestMode = envelope.mode;
    optionsForLog = envelope.options;
    metadataForLog = envelope.metadata;
    const projectRecord = envelope.project;
    projectIdForLog = typeof projectRecord.id === "string" ? projectRecord.id.slice(0, 120) : "";
    const storageNone = config.storageMode === "none";
    const storage = storageNone ? { ok: false } : (deps.getStorage ?? defaultGetStorage)();
    if (!storageNone && !storage.ok) {
      log({ event: "export_html_config_error", request_id: requestId, message: "Google storage ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5u h\xECnh \u0111\u1EA7y \u0111\u1EE7." });
      throw new ExportApiError(503, "STORAGE_UNAVAILABLE", "D\u1ECBch v\u1EE5 l\u01B0u tr\u1EEF Google ch\u01B0a s\u1EB5n s\xE0ng.");
    }
    const hashSource = requestMode === "raw" ? { rawProject: body, options: envelope.options, metadata: envelope.metadata } : body;
    const result = await withTimeout(
      storageNone || !storage.ok ? runExportHtmlWithoutStorage(
        { requestId, project: envelope.project, options: envelope.options, startedAtMs },
        { config, generateHtml: deps.generateHtml }
      ) : runExportHtml(
        {
          requestId,
          client,
          idempotencyKey,
          originalRequest: body,
          rawJsonText: rawText,
          project: envelope.project,
          options: envelope.options,
          metadata: envelope.metadata,
          payloadHash: computePayloadHash(hashSource),
          payloadSizeBytes: payloadSize,
          startedAtMs
        },
        {
          drive: storage.drive,
          sheets: storage.sheets,
          config,
          generateHtml: deps.generateHtml,
          now: deps.now,
          retry: deps.retry
        }
      ),
      config.timeoutMs
    );
    effectiveRequestId = result.requestId;
    const htmlBytes = Buffer.byteLength(result.html, "utf8");
    if (config.maxResponseBytes && htmlBytes > config.maxResponseBytes) {
      throw new ExportApiError(
        413,
        "RESPONSE_TOO_LARGE",
        result.htmlDriveFileId ? "HTML \u0111\xE3 \u0111\u01B0\u1EE3c l\u01B0u l\xEAn Google Drive nh\u01B0ng qu\xE1 l\u1EDBn \u0111\u1EC3 tr\u1EA3 tr\u1EF1c ti\u1EBFp qua n\u1EC1n t\u1EA3ng hi\u1EC7n t\u1EA1i." : "HTML qu\xE1 l\u1EDBn \u0111\u1EC3 tr\u1EA3 tr\u1EF1c ti\u1EBFp qua n\u1EC1n t\u1EA3ng hi\u1EC7n t\u1EA1i. H\xE3y ch\u1EA1y API b\u1EB1ng Express/VPS.",
        [
          `html_size_bytes: ${htmlBytes}`,
          ...result.htmlDriveFileId ? [`drive_html_file_id: ${result.htmlDriveFileId}`] : [],
          `request_id: ${result.requestId}`
        ]
      );
    }
    log({
      event: "export_html",
      request_id: result.requestId,
      client_id: client.clientId,
      project_id: projectIdForLog,
      payload_size: payloadSize,
      html_size: htmlBytes,
      export_duration: result.timings.exportMs,
      drive_upload_duration: result.timings.driveMs,
      sheets_write_duration: result.timings.sheetsMs,
      total_duration: Date.now() - startedAtMs,
      status: result.replayed ? "REPLAYED" : "COMPLETED",
      error_code: ""
    });
    const headers = {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": buildContentDisposition(result.filename),
      "X-Request-ID": result.requestId,
      "X-Export-Status": "completed",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    };
    if (result.htmlDriveFileId && result.jsonDriveFileId) {
      headers["X-Drive-HTML-File-ID"] = result.htmlDriveFileId;
      headers["X-Drive-JSON-File-ID"] = result.jsonDriveFileId;
    } else {
      headers["X-Storage"] = "none";
    }
    if (result.replayed) headers["X-Idempotent-Replay"] = "true";
    if (result.warningsCount > 0) headers["X-Export-Warnings"] = String(result.warningsCount);
    return { status: 200, headers, body: result.html };
  } catch (raw) {
    const err = raw instanceof ExportApiError ? raw : new ExportApiError(500, "EXPORT_FAILED", "L\u1ED7i n\u1ED9i b\u1ED9 khi x\u1EED l\xFD y\xEAu c\u1EA7u xu\u1EA5t.");
    if (!(raw instanceof ExportApiError)) {
      log({ event: "export_html_unexpected", request_id: requestId, error_name: raw instanceof Error ? raw.name : typeof raw });
    }
    if (client && config.storageMode !== "none" && !err.logged && !SKIP_FAILURE_LOG.has(err.code)) {
      try {
        const storage = (deps.getStorage ?? defaultGetStorage)();
        if (storage.ok) {
          await storage.sheets.appendLog(
            buildLogRecord(
              {
                requestId: effectiveRequestId,
                clientId: client.clientId,
                idempotencyKey,
                projectId: projectIdForLog,
                options: optionsForLog,
                metadata: metadataForLog,
                payloadSizeBytes: payloadSize,
                retryCount: 0,
                apiVersion: config.apiVersion,
                exporterVersion: config.exporterVersion
              },
              "FAILED",
              "SYNCED",
              Date.now() - startedAtMs,
              deps.now?.() ?? /* @__PURE__ */ new Date(),
              { code: err.code, message: err.message }
            )
          );
        }
      } catch {
      }
    }
    log({
      event: "export_html",
      request_id: effectiveRequestId,
      client_id: client?.clientId ?? "",
      project_id: projectIdForLog,
      payload_size: payloadSize,
      total_duration: Date.now() - startedAtMs,
      status: "FAILED",
      error_code: err.code
    });
    return errorResponse(effectiveRequestId, err);
  } finally {
    releaseSlot?.();
  }
}

// src/server/vercel/exportHtml.ts
async function readStream(req, limit) {
  if (typeof req.on !== "function" || req.readableEnded) return void 0;
  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    req.on?.("data", (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += buf.length;
      if (total <= limit + 1) chunks.push(buf);
    });
    req.on?.("end", () => resolve(Buffer.concat(chunks)));
    req.on?.("error", () => resolve(Buffer.alloc(0)));
  });
}
async function handler(req, res) {
  const config = loadExportApiConfig();
  let rawBody;
  let parsedBody;
  if (req.body !== void 0 && req.body !== null) {
    if (Buffer.isBuffer(req.body) || typeof req.body === "string") rawBody = req.body;
    else parsedBody = req.body;
  } else {
    rawBody = await readStream(req, config.maxBodyBytes);
  }
  let query = req.query;
  if (!query && req.url) {
    const qs = new URL(req.url, "http://localhost").searchParams;
    query = Object.fromEntries(qs.entries());
  }
  const out = await handleExportHtmlRequest({ method: req.method, headers: req.headers || {}, rawBody, parsedBody, query });
  res.status(out.status);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.end(out.body);
}
export {
  handler as default
};

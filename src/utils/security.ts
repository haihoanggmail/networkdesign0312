/**
 * Security utilities for image URL sanitization, SVG payload validation, and XSS-safe escaping.
 */

export const MAX_IMPORT_JSON_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_EXCEL_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_SCANNER_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PROJECT_NODES = 5000;
export const MAX_PROJECT_CABLES = 10000;
export const MAX_PROJECT_ASSETS = 5000;
export const MAX_BUNDLE_PROJECTS = 50;

export function getUtf8ByteLength(input: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input).byteLength;
  }
  return input.length * 2;
}

export function checkImportPayloadSize(
  input: string | { size: number; name?: string },
  maxBytes: number,
  label = 'tệp nhập'
): { ok: true } | { ok: false; error: string } {
  const bytes = typeof input === 'string' ? getUtf8ByteLength(input) : Number(input.size) || 0;
  if (bytes > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    const actualMb = Math.round((bytes / (1024 * 1024)) * 10) / 10;
    return {
      ok: false,
      error: `Dung lượng ${label} (${actualMb} MB) vượt quá giới hạn an toàn (${maxMb} MB).`
    };
  }
  return { ok: true };
}

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'defs',
  'symbol',
  'title',
  'desc',
  'metadata',
  'lineargradient',
  'radialgradient',
  'stop',
  'pattern',
  'clippath',
  'mask',
  'marker',
  'filter',
  'fegaussianblur',
  'fedropshadow',
  'feoffset',
  'feblend',
  'fecolormatrix',
  'fecomposite',
  'feflood',
  'femerge',
  'femergenode',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'path',
  'text',
  'tspan',
  'textpath',
  'use',
  'image',
  'style',
  'a'
]);

const FORBIDDEN_SVG_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'meta',
  'link',
  'base',
  'animate',
  'animatetransform',
  'animatemotion',
  'set',
  'handler',
  'listener',
  'html',
  'body',
  'audio',
  'video'
]);

const SAFE_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i;

function decodeHtmlAndXmlEntities(raw: string): string {
  let current = raw;
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    colon: ':',
    tab: '\t',
    newline: '\n'
  };
  for (let pass = 0; pass < 3; pass++) {
    const next = current
      .replace(/&#x([0-9a-f]{1,6});?/gi, (_, hex: string) => {
        const cp = Number.parseInt(hex, 16);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&#(\d{1,7});?/g, (_, dec: string) => {
        const cp = Number.parseInt(dec, 10);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&([a-z]+);/gi, (full: string, name: string) => named[name.toLowerCase()] ?? full);
    if (next === current) break;
    current = next;
  }
  return current;
}

function normalizeControlAndSpace(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f) {
      out += value[i];
    }
  }
  return out.toLowerCase();
}

function isSafeCssStyleValue(rawCss: string): boolean {
  const decoded = decodeHtmlAndXmlEntities(rawCss);
  const compact = normalizeControlAndSpace(decoded);
  if (
    compact.includes('@import') ||
    compact.includes('expression(') ||
    compact.includes('-moz-binding') ||
    compact.includes('behavior:') ||
    compact.includes('javascript:') ||
    compact.includes('vbscript:') ||
    compact.includes('data:text/html')
  ) {
    return false;
  }
  // Check url(...) targets inside CSS: allow only internal url(#id) references
  const urlMatches = decoded.matchAll(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi);
  for (const match of urlMatches) {
    const target = normalizeControlAndSpace(match[2] || '');
    if (!target.startsWith('#')) {
      return false;
    }
  }
  return true;
}

function isSafeSvgHrefAttribute(tagName: string, attrValue: string): boolean {
  const decoded = decodeHtmlAndXmlEntities(attrValue).trim();
  if (!decoded) return true;
  const compact = normalizeControlAndSpace(decoded);

  if (
    compact.startsWith('javascript:') ||
    compact.startsWith('vbscript:') ||
    compact.startsWith('data:text/html') ||
    compact.startsWith('http:') ||
    compact.startsWith('https:') ||
    compact.startsWith('//')
  ) {
    return false;
  }

  if (tagName === 'use') {
    return compact.startsWith('#');
  }
  if (tagName === 'image') {
    return SAFE_RASTER_DATA_URI_RE.test(decoded);
  }
  if (compact.startsWith('data:')) {
    return SAFE_RASTER_DATA_URI_RE.test(decoded);
  }
  return compact.startsWith('#');
}

function isSafeSvgAttribute(tagName: string, rawAttrName: string, rawAttrValue: string): boolean {
  const attrName = decodeHtmlAndXmlEntities(rawAttrName).trim().toLowerCase();
  if (!attrName) return true;

  // Reject any DOM event handler attributes (onload, onclick, onbegin, onerror, etc.)
  if (attrName.startsWith('on')) return false;

  const decodedVal = decodeHtmlAndXmlEntities(rawAttrValue);
  const compactVal = normalizeControlAndSpace(decodedVal);

  if (
    compactVal.includes('javascript:') ||
    compactVal.includes('vbscript:') ||
    compactVal.includes('data:text/html')
  ) {
    return false;
  }

  if (attrName === 'href' || attrName === 'xlink:href' || attrName === 'src') {
    return isSafeSvgHrefAttribute(tagName, decodedVal);
  }

  if (attrName === 'style') {
    return isSafeCssStyleValue(decodedVal);
  }

  // Reject external url(...) in presentation attributes such as fill, stroke, filter, clip-path, mask, marker-*
  if (compactVal.includes('url(') && !isSafeCssStyleValue(decodedVal)) {
    return false;
  }

  return true;
}

function validateSvgWithDomParser(trimmed: string): boolean | null {
  if (typeof DOMParser === 'undefined') return null;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'image/svg+xml');
    if (doc.getElementsByTagName('parsererror').length > 0) {
      return false;
    }
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg') {
      return false;
    }

    const walk = (el: Element): boolean => {
      const localTag = (el.localName || el.tagName || '').toLowerCase();
      if (!localTag || FORBIDDEN_SVG_TAGS.has(localTag) || !ALLOWED_SVG_TAGS.has(localTag)) {
        return false;
      }
      if (localTag === 'style') {
        if (!isSafeCssStyleValue(el.textContent || '')) {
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

function validateSvgWithTokenizer(trimmed: string): boolean {
  // Strip XML/SVG comments safely before inspecting tags
  const withoutComments = trimmed.replace(/<!--[\s\S]*?-->/g, '');
  let pos = 0;
  let foundRootSvg = false;

  while (pos < withoutComments.length) {
    const lt = withoutComments.indexOf('<', pos);
    if (lt === -1) break;

    const rest = withoutComments.slice(lt);
    // Permit XML prolog / DOCTYPE declaration only without SYSTEM/ENTITY payloads
    if (rest.startsWith('<?')) {
      const endPi = withoutComments.indexOf('?>', lt + 2);
      if (endPi === -1) return false;
      pos = endPi + 2;
      continue;
    }
    if (/^<!DOCTYPE\b/i.test(rest)) {
      if (/\b(?:ENTITY|SYSTEM)\b/i.test(rest.slice(0, 256))) return false;
      const gt = withoutComments.indexOf('>', lt + 2);
      if (gt === -1) return false;
      pos = gt + 1;
      continue;
    }
    if (rest.startsWith('<![CDATA[')) {
      const endCdata = withoutComments.indexOf(']]>', lt + 9);
      if (endCdata === -1) return false;
      pos = endCdata + 3;
      continue;
    }
    if (rest.startsWith('</')) {
      const endClose = withoutComments.indexOf('>', lt + 2);
      if (endClose === -1) return false;
      pos = endClose + 1;
      continue;
    }

    // Parse opening/self-closing tag respecting quoted attributes
    let cursor = lt + 1;
    while (cursor < withoutComments.length && /[^\s/>]/.test(withoutComments[cursor])) {
      cursor++;
    }
    const rawTagName = withoutComments.slice(lt + 1, cursor).trim().toLowerCase();
    const localTag = rawTagName.includes(':') ? rawTagName.split(':').pop() || '' : rawTagName;
    if (!localTag || FORBIDDEN_SVG_TAGS.has(localTag) || !ALLOWED_SVG_TAGS.has(localTag)) {
      return false;
    }
    if (!foundRootSvg) {
      if (localTag !== 'svg') return false;
      foundRootSvg = true;
    }

    let quote: '"' | "'" | null = null;
    let tagEnd = -1;
    for (let i = cursor; i < withoutComments.length; i++) {
      const ch = withoutComments[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '>') {
          tagEnd = i;
          break;
        }
      }
    }
    if (tagEnd === -1) return false;

    const attrSlice = withoutComments.slice(cursor, tagEnd);
    const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRegex.exec(attrSlice)) !== null) {
      const aName = attrMatch[1];
      const aVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
      if (!isSafeSvgAttribute(localTag, aName, aVal)) {
        return false;
      }
    }

    if (localTag === 'style' && !attrSlice.trimEnd().endsWith('/')) {
      const closeStyleIdx = withoutComments.toLowerCase().indexOf('</style', tagEnd + 1);
      if (closeStyleIdx === -1) return false;
      const cssBody = withoutComments.slice(tagEnd + 1, closeStyleIdx);
      if (!isSafeCssStyleValue(cssBody)) return false;
    }

    pos = tagEnd + 1;
  }

  return foundRootSvg;
}

export function isSafeSvgContent(svgMarkup: string): boolean {
  if (!svgMarkup || typeof svgMarkup !== 'string') return false;
  const trimmed = svgMarkup.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return false;

  const domResult = validateSvgWithDomParser(trimmed);
  if (domResult !== null) {
    return domResult;
  }
  return validateSvgWithTokenizer(trimmed);
}

function decodeBase64Utf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, '');
  const nodeBuffer = (
    globalThis as {
      Buffer?: { from(input: string, enc: string): { toString(enc: string): string } };
    }
  ).Buffer;
  if (typeof nodeBuffer !== 'undefined') {
    return nodeBuffer.from(cleaned, 'base64').toString('utf8');
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/**
 * Validates that an image URL is safe for <img> or SVG <image href="...">.
 * Blocks javascript:, data:text/html, remote http(s):// tracking/taint URLs, and unsafe SVG scripts/handlers.
 */
export function sanitizeSafeImageUrl(
  rawUrl?: string | null,
  options?: { allowSanitizedSvg?: boolean }
): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  // Reject protocol-relative and explicit remote URLs or script protocols
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('http:') ||
    lower.startsWith('https:') ||
    lower.startsWith('//')
  ) {
    return undefined;
  }

  // Allow safe in-memory object URLs created internally
  if (lower.startsWith('blob:')) {
    return trimmed;
  }

  // Allow safe raster Data URLs
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }

  // Validate SVG Data URLs strictly before permitting
  if (lower.startsWith('data:image/svg+xml')) {
    if (options?.allowSanitizedSvg === false) return undefined;
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx === -1) return undefined;
    const header = trimmed.slice(0, commaIdx).toLowerCase();
    const payload = trimmed.slice(commaIdx + 1);
    try {
      const decoded = header.includes(';base64')
        ? decodeBase64Utf8(payload)
        : decodeURIComponent(payload);
      if (!isSafeSvgContent(decoded)) return undefined;
      return trimmed;
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export function escapeXmlAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

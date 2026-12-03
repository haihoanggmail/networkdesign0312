/**
 * AutoCAD DXF text encoding and codepage utilities.
 * - Encodes non-ASCII Unicode display text into universal `\U+XXXX` escapes (truncating AFTER encoding to stay <= 255 DXF chars).
 * - Sanitizes AutoCAD symbol table names (LAYER, LTYPE, STYLE, BLOCK, DIMSTYLE) without forbidden characters such as `\`.
 * - Resolves `$DWGCODEPAGE` (e.g. `ANSI_1258` for Vietnamese Windows-1258) to WHATWG TextDecoder labels.
 */

const DXF_CODEPAGE_MAP: Record<string, string> = {
  ANSI_1250: 'windows-1250',
  ANSI_1251: 'windows-1251',
  ANSI_1252: 'windows-1252',
  ANSI_1253: 'windows-1253',
  ANSI_1254: 'windows-1254',
  ANSI_1255: 'windows-1255',
  ANSI_1256: 'windows-1256',
  ANSI_1257: 'windows-1257',
  ANSI_1258: 'windows-1258',
  ANSI_874: 'windows-874',
  ANSI_932: 'shift_jis',
  ANSI_936: 'gbk',
  ANSI_949: 'euc-kr',
  ANSI_950: 'big5',
  DOS437: 'windows-1252',
  DOS850: 'windows-1252',
  DOS866: 'ibm866',
  UTF8: 'utf-8',
  'UTF-8': 'utf-8'
};

/**
 * Encodes non-ASCII characters (code point > 127) into AutoCAD `\U+XXXX` escapes.
 * When `maxEncodedChars` is provided (default 250 for DXF 255-char safety), truncates AFTER
 * encoding so `\U+XXXX` tokens are never split mid-escape and output never exceeds DXF limits.
 */
export function encodeAutoCadUnicode(raw: string, maxEncodedChars?: number): string {
  const input = String(raw ?? '').replace(/[\r\n]+/g, ' ');
  const limit =
    typeof maxEncodedChars === 'number' && maxEncodedChars > 0
      ? Math.floor(maxEncodedChars)
      : Number.POSITIVE_INFINITY;
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    const token =
      code > 127
        ? `\\U+${code.toString(16).toUpperCase().padStart(4, '0')}`
        : input[i];
    if (out.length + token.length > limit) {
      break;
    }
    out += token;
  }
  return out;
}

/**
 * Sanitizes AutoCAD symbol table names (layers, blocks, styles, linetypes, attribute tags).
 * AutoCAD strictly forbids `<>\/":;?*|=\`` inside symbol names (so `\U+XXXX` must NEVER be used here).
 */
export function sanitizeDxfSymbolName(raw: string, fallback = '0', maxLen = 255): string {
  const input = String(raw ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (!input) return fallback;

  const hasLeadingStar = input.startsWith('*');
  const body = hasLeadingStar ? input.slice(1) : input;

  const asciiFolded = body
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Replace AutoCAD forbidden symbol chars + any remaining non-ASCII with '_'
    .replace(/[<>\\/"':;?*|=`,\x00-\x1f\u007f-\uffff]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .trim();

  const normalized = (hasLeadingStar ? `*${asciiFolded}` : asciiFolded).slice(0, maxLen).trim();
  return normalized || fallback;
}

export function resolveDxfCodePageEncoding(codePage?: string, acadVer?: string): string {
  const verUpper = (acadVer || '').trim().toUpperCase();
  const verMatch = verUpper.match(/^AC(\d{4})$/);
  if (verMatch && Number(verMatch[1]) >= 1021) {
    // AutoCAD 2007 (AC1021) and newer always store DXF text in UTF-8
    return 'utf-8';
  }

  const cpUpper = (codePage || '').trim().toUpperCase();
  if (!cpUpper) return 'utf-8';
  return DXF_CODEPAGE_MAP[cpUpper] || 'utf-8';
}

function extractHeaderTagFromAsciiPrefix(prefix: string, tagName: string): string | undefined {
  const escaped = tagName.replace('$', '\\$');
  const re = new RegExp(`(?:^|\\r?\\n)\\s*9\\s*\\r?\\n\\s*${escaped}\\s*\\r?\\n\\s*\\d+\\s*\\r?\\n([^\\r\\n]*)`, 'i');
  const m = prefix.match(re);
  return m ? m[1].trim() : undefined;
}

function hasUtf8Bom(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
}

/**
 * Inspects an ASCII DXF byte buffer/prefix for UTF-8 BOM, `$ACADVER`, and `$DWGCODEPAGE`
 * to select the authoritative TextDecoder:
 * - UTF-8 when a UTF-8 BOM is present or `$ACADVER` is AC1021 (AutoCAD 2007) or newer.
 * - Otherwise follows `$DWGCODEPAGE` (e.g. `ANSI_1258` -> `windows-1258`).
 */
export function detectDxfEncodingFromBytes(bytes: Uint8Array): string {
  if (!bytes || bytes.length === 0) return 'utf-8';
  if (hasUtf8Bom(bytes)) return 'utf-8';

  const headSlice = bytes.subarray(0, Math.min(bytes.length, 32_768));
  let headLatin1 = '';
  try {
    headLatin1 = new TextDecoder('latin1').decode(headSlice);
  } catch {
    return 'utf-8';
  }

  const acadVer = extractHeaderTagFromAsciiPrefix(headLatin1, '$ACADVER');
  const codePage = extractHeaderTagFromAsciiPrefix(headLatin1, '$DWGCODEPAGE');
  return resolveDxfCodePageEncoding(codePage, acadVer);
}

export function decodeDxfBytesWithCodepage(bytes: Uint8Array): { text: string; encoding: string } {
  const encoding = detectDxfEncodingFromBytes(bytes);
  try {
    return {
      text: new TextDecoder(encoding, { fatal: false }).decode(bytes),
      encoding
    };
  } catch {
    return {
      text: new TextDecoder('utf-8', { fatal: false }).decode(bytes),
      encoding: 'utf-8'
    };
  }
}

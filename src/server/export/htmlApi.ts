import { validateProjectStrict } from '../admin/templateValidation';
import { CURRENT_SCHEMA_VERSION } from '../../utils/projectStorage';
import { generateSharedHtmlViewerString } from '../../services/export/sharedHtmlExport';
import { loadViewer3DRuntimeJs } from '../../utils/viewer3dRuntimeBundle';
import type { HtmlViewerContentScope } from '../../utils/htmlViewerExporter';
import { recalculateAutoCableLengths } from '../../utils/cableRouting';

export const MAX_EXPORT_JSON_BYTES = 4 * 1024 * 1024;
const MAX_HTML_BYTES = 16 * 1024 * 1024;
const encoder = new TextEncoder();
export type ExportApiEnv = { EXPORT_API_KEY?: string; EXPORT_MAX_REQUESTS_PER_MIN?: string };
export type RuntimeLoader = () => Promise<string>;
const limits = new Map<string, { minute: number; count: number }>();
const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
function json(status: number, code: string, message: string, requestId: string, extra = {}) {
  return new Response(JSON.stringify({ success: false, error: { code, message, requestId }, ...extra }), { status, headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8', 'X-Request-Id': requestId, ...(status === 429 ? {'Retry-After':'60'} : {}) } });
}
async function matchesSecret(a: string, b: string) {
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', encoder.encode(a)), crypto.subtle.digest('SHA-256', encoder.encode(b))]);
  const l = new Uint8Array(x), r = new Uint8Array(y); let diff = 0;
  for (let i = 0; i < l.length; i++) diff |= l[i] ^ r[i];
  return diff === 0;
}
async function readBody(req: Request): Promise<string> {
  if (Number(req.headers.get('content-length')) > MAX_EXPORT_JSON_BYTES) throw new RangeError('BODY_TOO_LARGE');
  const reader = req.body?.getReader(); if (!reader) return '';
  const chunks: Uint8Array[] = []; let size = 0;
  try { for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > MAX_EXPORT_JSON_BYTES) { await reader.cancel(); throw new RangeError('BODY_TOO_LARGE'); } chunks.push(part.value); } } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder('utf-8', {fatal:true}).decode(bytes);
}
function isRecord(v: unknown): v is Record<string, unknown> { return !!v && typeof v === 'object' && !Array.isArray(v); }
// Reject malformed raw structures before migration can silently drop them. Limit nesting and work.
function checkRaw(raw: unknown): string | undefined {
  if (!isRecord(raw) || !isRecord(raw.assets) || !Array.isArray(raw.nodes)) return 'Thiếu assets hoặc nodes trong JSON dự án.';
  if (raw.schemaVersion !== undefined && (typeof raw.schemaVersion !== 'number' || !Number.isInteger(raw.schemaVersion) || raw.schemaVersion < 1 || raw.schemaVersion > CURRENT_SCHEMA_VERSION)) return 'Phiên bản schema không được hỗ trợ.';
  const sizes: Record<string, number> = {nodes:2000,cables:4000,floors:30,rooms:1000,racks:500,cableTrays:500,measurements:1000,buildings:30};
  if (Object.keys(raw.assets).length > 2000) return 'Quá nhiều thiết bị.';
  for (const [name,max] of Object.entries(sizes)) {
    const entries = raw[name]; if (entries === undefined) continue;
    if (!Array.isArray(entries) || entries.length > max) return `Danh sách ${name} không hợp lệ hoặc quá giới hạn ${max}.`;
    const ids = new Set<string>();
    for (const entry of entries) { if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id || ids.has(entry.id)) return `ID không hợp lệ hoặc trùng trong ${name}.`; ids.add(entry.id); }
  }
  const nodeIds = new Set((raw.nodes as Record<string, unknown>[]).map(n=>n.id));
  if (Array.isArray(raw.cables)) for (const c of raw.cables) if (!nodeIds.has(c.sourceNodeId) || !nodeIds.has(c.targetNodeId)) return 'Tuyến cáp tham chiếu thiết bị không tồn tại.';
  const numeric = new Set(['x','y','width','height','level','widthMeters','depthMeters','heightMeters','elevationMeters','baseElevationMeters','floorHeightMeters','strokeWidth','wallThickness','wallThicknessMm','powerWatts','lengthMeters','slackFactor','fontSize','borderWidth','uPosition','uHeight','totalUnits','totalU','elevationZ','scale','gridSize','rotation','widthPx','labelFontSize','labelRotation']);
  let count = 0;
  function walk(v: unknown, depth: number): boolean {
    if (++count > 350000 || depth > 35) return false;
    if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) <= 1e12;
    if (Array.isArray(v)) return v.length <= 20000 && v.every(x=>walk(x,depth+1));
    if (isRecord(v)) return Object.entries(v).every(([k,x]) => !['__proto__','constructor','prototype'].includes(k) && (!numeric.has(k) || x === null || typeof x === 'number') && walk(x,depth+1));
    // Reject executable markup and attribute injection. Raster data URLs and ordinary names are accepted.
    if (typeof v === 'string') return !/<\s*\/?\s*(script|iframe|object|embed|base|meta|link|form|foreignObject)\b/i.test(v) && !/["']\s*(?:on\w+|srcdoc)\s*=/i.test(v) && !/^\s*javascript:/i.test(v);
    return true;
  }
  return walk(raw,0) ? undefined : 'Dữ liệu chứa giá trị, cấu trúc hoặc nội dung không an toàn.';
}
export async function handleHtmlApi(request: Request, env: ExportApiEnv, runtime: RuntimeLoader = loadViewer3DRuntimeJs): Promise<Response> {
  const id = crypto.randomUUID();
  const url = new URL(request.url);
  const fail = (status:number, code:string, message:string) => json(status,code,message,id);
  if (request.method !== 'POST') return new Response(JSON.stringify({success:false,error:{code:'METHOD_NOT_ALLOWED',message:'Dùng POST.',requestId:id}}),{status:405,headers:{...baseHeaders,Allow:'POST','Content-Type':'application/json'}});
  const key = env.EXPORT_API_KEY?.trim();
  if (!key || key.length < 24) return fail(503,'API_NOT_CONFIGURED','Chưa cấu hình EXPORT_API_KEY (tối thiểu 24 ký tự).');
  const provided = request.headers.get('authorization') || '';
  if (provided.length > 1024 || !await matchesSecret(provided, `Bearer ${key}`)) return fail(401,'UNAUTHORIZED','API Key không hợp lệ.');
  const minute = Math.floor(Date.now()/60000); const old = limits.get('authorized');
  const state = old?.minute === minute ? old : {minute,count:0}; limits.set('authorized',state);
  const configured = Number(env.EXPORT_MAX_REQUESTS_PER_MIN || 10); const limit = Number.isFinite(configured) ? Math.max(1,Math.min(60,configured)) : 10;
  if (++state.count > limit) return fail(429,'RATE_LIMIT','Quá số lần gọi API trong phút.');
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return fail(415,'UNSUPPORTED_MEDIA_TYPE','Gửi Content-Type: application/json.');
  const scope = url.searchParams.get('scope') || 'both'; const theme = url.searchParams.get('theme') || 'light'; const floorScope = url.searchParams.get('floor') || 'all';
  if (!['2d','3d','both'].includes(scope) || !['light','dark'].includes(theme)) return fail(400,'INVALID_OPTIONS','scope=2d|3d|both; theme=light|dark.');
  let raw: unknown;
  try { raw=JSON.parse(await readBody(request)); } catch(e) { return e instanceof RangeError && e.message==='BODY_TOO_LARGE' ? fail(413,'BODY_TOO_LARGE','JSON tối đa 4 MiB.') : fail(400,'INVALID_JSON','JSON không hợp lệ.'); }
  try {
    const rawError=checkRaw(raw); if(rawError) return fail(422,'INVALID_PROJECT',rawError);
    const checked=validateProjectStrict(raw); if(!checked.ok) return fail(422,'INVALID_PROJECT',checked.error);
    const project=recalculateAutoCableLengths(checked.project);
    if (!['all','active'].includes(floorScope) && !project.floors.some(f=>f.id===floorScope)) return fail(422,'INVALID_FLOOR','Không tìm thấy tầng.');
    if (url.pathname.endsWith('/validate')) return new Response(JSON.stringify({success:true,requestId:id,stats:checked.stats,warnings:checked.warnings}),{headers:{...baseHeaders,'Content-Type':'application/json; charset=utf-8','X-Request-Id':id}});
    let runtimeJs='';
    if(scope!=='2d') { try { runtimeJs=await runtime(); if(!runtimeJs.includes('HachihiViewer3D')) throw new Error('runtime'); } catch { return fail(503,'RUNTIME_UNAVAILABLE','Không tải được runtime 3D. Hãy kiểm tra build và static assets.'); } }
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    const html=await generateSharedHtmlViewerString(project,{contentScope:scope as HtmlViewerContentScope,background3D:theme as 'light'|'dark',floorScope,viewer3DRuntimeJs:runtimeJs,scriptNonce:nonce});
    if(encoder.encode(html).length>MAX_HTML_BYTES) return fail(413,'OUTPUT_TOO_LARGE','HTML vượt quá 16 MiB. Hãy giảm dung lượng bản vẽ.');
    const name=(url.searchParams.get('filename') || project.name || 'project').replace(/\.html$/i,'').replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,100)||'project';
    return new Response(html,{headers:{...baseHeaders,'Content-Type':'text/html; charset=utf-8','Content-Disposition':`attachment; filename="${name}.html"`,'X-Request-Id':id}});
  } catch (err) { console.error('[html-export]',id, err instanceof Error ? err.name : 'Unknown'); return fail(500,'EXPORT_FAILED','Không thể xuất HTML. Dùng Request ID để tra log.'); }
}

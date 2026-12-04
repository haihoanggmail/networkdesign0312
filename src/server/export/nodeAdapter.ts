import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleHtmlApi, MAX_EXPORT_JSON_BYTES } from './htmlApi';
export async function handleNodeHtmlApi(req: IncomingMessage & {body?: unknown}, res: ServerResponse) {
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    // Vercel may supply parsed body. Validate serialized size as well as Content-Length.
    let body: Uint8Array | undefined;
    if (req.method === 'POST') {
      if (Number(headers.get('content-length')) > MAX_EXPORT_JSON_BYTES) { res.statusCode=413; res.setHeader('Content-Type','application/json');res.end(JSON.stringify({success:false,error:{code:'BODY_TOO_LARGE',message:'JSON tối đa 4 MiB.'}}));return; }
      if (req.body !== undefined) body = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
      else { const chunks: Buffer[]=[]; let size=0; for await (const chunk of req) {const b=Buffer.from(chunk);size+=b.length;if(size>MAX_EXPORT_JSON_BYTES){res.statusCode=413;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({success:false,error:{code:'BODY_TOO_LARGE',message:'JSON tối đa 4 MiB.'}}));return;}chunks.push(b);} body=Buffer.concat(chunks); }
    }
    const request = new Request(new URL(req.url || '/', 'https://localhost'), { method:req.method || 'GET', headers, ...(body ? {body:new Uint8Array(body)} : {}) });
    const response = await handleHtmlApi(request,{EXPORT_API_KEY:process.env.EXPORT_API_KEY,EXPORT_MAX_REQUESTS_PER_MIN:process.env.EXPORT_MAX_REQUESTS_PER_MIN});
    res.statusCode=response.status;response.headers.forEach((value,key)=>res.setHeader(key,value));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) { console.error('[html-export-node]', err instanceof Error ? err.name : 'Unknown', err instanceof Error ? err.stack?.split('\n').slice(1, 7).join('\n') : ''); res.statusCode=500;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({success:false,error:{code:'EXPORT_FAILED',message:'Lỗi xử lý API.'}})); }
}

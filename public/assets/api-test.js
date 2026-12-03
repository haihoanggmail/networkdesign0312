'use strict';
const get = id => document.getElementById(id);
async function run(validate){
 const file=get('file').files[0], key=get('key').value;
 if(!file||key.length<24){get('status').textContent='Hãy chọn JSON và nhập API Key hợp lệ.';return;}
 if(file.size>4*1024*1024){get('status').textContent='File vượt 4 MiB.';return;}
 get('send').disabled=get('validate').disabled=true;get('status').textContent='Đang xử lý…';const started=performance.now();
 try{
 const url=validate?'/api/v1/project/validate':'/api/v1/export/html?'+new URLSearchParams({scope:get('scope').value,theme:get('theme').value});
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:file});
 if(!r.ok||validate){get('status').textContent=`HTTP ${r.status}\n${await r.text()}`;return;}
 if(!r.headers.get('content-type')?.startsWith('text/html'))throw Error('Máy chủ chưa trả HTML đúng định dạng.');
 const blob=await r.blob(), objectUrl=URL.createObjectURL(blob);const a=document.createElement('a');a.href=objectUrl;a.download=file.name.replace(/\.json$/i,'')+'_viewer.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
 get('status').textContent=`HTTP 200 · ${Math.round(performance.now()-started)} ms · ${Math.round(blob.size/1024)} KiB\nRequest ID: ${r.headers.get('x-request-id')||'—'}`;
 }catch(e){get('status').textContent='Lỗi: '+e.message;}finally{get('send').disabled=get('validate').disabled=false;}
}
get('form').addEventListener('submit',e=>{e.preventDefault();void run(false);});get('validate').addEventListener('click',()=>void run(true));

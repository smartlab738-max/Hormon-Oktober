/**
 * Secure autosave gateway for smartlab738-max/Hormon-Oktober.
 * Never store PATs or passwords here; configure secrets on Cloudflare Workers.
 * The repository and paths are FIXED, never taken from client input.
 */
const REPO = 'smartlab738-max/Hormon-Oktober';
const BRANCH = 'main';
const LAPI_PATH = 'lapi/rekap-data/rekap-listrik.json';
const BMS_PREFIX = 'bms-data/';
const ALLOWED_ORIGIN = 'https://smartlab738-max.github.io';
const MAX_BODY = 9_000_000;
const SESSION_SECONDS = 30 * 86400;
const TE = new TextEncoder(), TD = new TextDecoder();
const SHA = /^[a-f0-9]{40}$/i;
const MONTH = /^20\d\d-(0[1-9]|1[0-2])$/;
const SENSOR = /^DPM-[A-Za-z0-9_.-]{3,125}$/;
const TIMESTAMP = /^(20\d\d-\d\d-\d\d)[ T]([01]\d|2[0-3]):00:00$/;

function reply(data, status = 200, origin = '') {
 const headers = {
  'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, Authorization',
  'Vary':'Origin'
 };
 if (origin === ALLOWED_ORIGIN) headers['Access-Control-Allow-Origin'] = origin;
 return new Response(JSON.stringify(data), {status, headers});
}
function failure(message,status=400,origin=''){return reply({ok:false,error:message},status,origin)}
function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function url64(bytes){return base64(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function from64(str){let b=str.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(b+'='.repeat((4-b.length%4)%4)),x=>x.charCodeAt(0))}
async function signingKey(secret){return crypto.subtle.importKey('raw',TE.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
async function sessionCreate(secret){
 const exp=Math.floor(Date.now()/1000)+SESSION_SECONDS;
 const payload=url64(TE.encode(JSON.stringify({v:1,aud:'hormon-editor',exp})));
 const signature=url64(new Uint8Array(await crypto.subtle.sign('HMAC',await signingKey(secret),TE.encode(payload))));
 return {session:payload+'.'+signature,expiresAt:new Date(exp*1000).toISOString()};
}
async function sessionValid(secret,header){
 if(!header?.startsWith('Bearer '))return false;
 try{
  const [payload,sig,...extra]=header.slice(7).split('.');
  if(!payload||!sig||extra.length)return false;
  if(!(await crypto.subtle.verify('HMAC',await signingKey(secret),from64(sig),TE.encode(payload))))return false;
  const j=JSON.parse(TD.decode(from64(payload)));
  return j.v===1&&j.aud==='hormon-editor'&&Number.isInteger(j.exp)&&j.exp>Math.floor(Date.now()/1000);
 }catch{return false}
}
async function constantEqual(a,b){
 const [h1,h2]=await Promise.all([crypto.subtle.digest('SHA-256',TE.encode(a)),crypto.subtle.digest('SHA-256',TE.encode(b))]);
 const x=new Uint8Array(h1),y=new Uint8Array(h2);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
function githubHeaders(token){return {'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'hormon-october-safe-autosave'}}
async function ghRequest(token,method,path,data=null,allowMissing=false){
 const url='https://api.github.com/repos/'+REPO+'/'+path;
 const res=await fetch(url,{method,headers:{...githubHeaders(token),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,cache:'no-store'});
 const obj=await res.json().catch(()=>({}));
 if(allowMissing&&res.status===404)return null;
 if(!res.ok){
  const status=(res.status===409||res.status===422)?409:(res.status===404?404:502);
  throw Object.assign(new Error('GitHub HTTP '+res.status+': '+(obj.message||'gagal mengakses repository')),{status});
 }
 return obj;
}
async function fetchFile(token,path,optional=false){
 const meta=await ghRequest(token,'GET','contents/'+path+'?ref='+BRANCH,null,optional);
 if(meta===null)return {sha:null,data:null};
 if(!SHA.test(meta?.sha||''))throw Object.assign(new Error('Metadata SHA GitHub tidak valid.'),{status:502});
 let encoded=meta.encoding==='base64'&&meta.content?meta.content:null;
 if(!encoded){
  const blob=await ghRequest(token,'GET','git/blobs/'+encodeURIComponent(meta.sha));
  if(blob.encoding!=='base64'||!blob.content)throw Object.assign(new Error('Isi file database tidak dapat dibaca.'),{status:502});
  encoded=blob.content;
 }
 let parsed;
 try{parsed=JSON.parse(TD.decode(from64(encoded.replace(/\s/g,''))))}
 catch{throw Object.assign(new Error('JSON database repository rusak atau bukan JSON.'),{status:502})}
 return {sha:meta.sha,data:parsed};
}
async function putFile(token,path,sha,data,message){
 const req={message,content:base64(TE.encode(JSON.stringify(data))),branch:BRANCH};
 if(sha)req.sha=sha;
 const response=await ghRequest(token,'PUT','contents/'+path,req);
 if(!SHA.test(response.content?.sha||''))throw Object.assign(new Error('GitHub tidak mengonfirmasi SHA yang baru.'),{status:502});
 return response.content.sha;
}
function isRealDate(date){
 const m=/^(20\d\d)-(\d\d)-(\d\d)$/.exec(date);if(!m)return false;
 const y=+m[1],mon=+m[2],day=+m[3];
 return mon>=1&&mon<=12&&day>=1&&day<=new Date(Date.UTC(y,mon,0)).getUTCDate();
}
function validRow(row){return Array.isArray(row)&&row.length===6&&row.every(v=>v===null||(typeof v==='number'&&Number.isFinite(v)))}
function checkPayload(month,payload){
 if(!payload||payload.month!==month||payload.schema!==1||!payload.panels||typeof payload.panels!=='object'||Array.isArray(payload.panels))return false;
 for(const [panel,items] of Object.entries(payload.panels)){
  if(!SENSOR.test(panel)||!items||typeof items!=='object'||Array.isArray(items))return false;
  for(const [ts,row] of Object.entries(items)){
   const m=TIMESTAMP.exec(ts);if(!m||!isRealDate(m[1])||m[1].slice(0,7)!==month||!validRow(row))return false;
  }
 }
 return true;
}
function equalRow(a,b){return JSON.stringify(a??null)===JSON.stringify(b??null)}
function cleanOp(month,op){
 if(!op||!SENSOR.test(op.panel||''))return false;
 const m=TIMESTAMP.exec(op.timestamp||'');
 return Boolean(m&&isRealDate(m[1])&&m[1].slice(0,7)===month&&validRow(op.next)&&(op.previous===null||validRow(op.previous)));
}
async function bmsApply(env,input){
 const month=input?.month,ops=input?.ops;
 if(!MONTH.test(month||'')||!Array.isArray(ops)||ops.length===0||ops.length>15000)return {status:400,data:{error:'Bulan/daftar perubahan BMS tidak valid (maksimal 15.000).'}};
 if(ops.some(op=>!cleanOp(month,op)))return {status:400,data:{error:'Parameter, timestamp, atau enam nilai BMS tidak valid.'}};
 const keys=new Set();for(const op of ops){const k=op.panel+'\t'+op.timestamp;if(keys.has(k))return {status:400,data:{error:'Pembacaan duplikat dalam batch.'}};keys.add(k)}
 const path=BMS_PREFIX+month+'.json';
 const {sha,data:current}=await fetchFile(env.GITHUB_TOKEN,path,true);
 const db=current??{schema:1,month,panels:{}};
 if(!checkPayload(month,db))throw Object.assign(new Error('Format JSON BMS di GitHub tidak sesuai. Tidak ada file yang ditimpa.'),{status:409});
 const conflicts=[],changed=[];
 for(const op of ops){
  const remote=db.panels[op.panel]?.[op.timestamp]??null;
  if(equalRow(remote,op.next))continue;  // request idempotent
  if(!equalRow(remote,op.previous)){conflicts.push(op.panel+' @ '+op.timestamp);continue}
  changed.push(op);
 }
 if(conflicts.length)return {status:409,data:{error:'Pembacaan telah berubah di GitHub. Draf lokal tidak dihapus; periksa dan gabungkan dahulu.',conflicts:conflicts.slice(0,25),conflictCount:conflicts.length}};
 if(!changed.length)return {status:200,data:{ok:true,month,sha,changed:0,alreadySaved:true}};
 for(const op of changed){db.panels[op.panel]??={};db.panels[op.panel][op.timestamp]=op.next}
 db.updatedAt=new Date().toISOString();
 const nextSha=await putFile(env.GITHUB_TOKEN,path,sha,db,'Autosave BMS '+month+' (validated per-reading changes)');
 return {status:200,data:{ok:true,month,sha:nextSha,changed:changed.length}};
}
export default {
 async fetch(request,env){
  const origin=request.headers.get('Origin')||'',url=new URL(request.url);
  if(request.method==='OPTIONS'){
   if(origin!==ALLOWED_ORIGIN)return failure('Origin tidak diizinkan',403);
   return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'3600','Vary':'Origin'}});
  }
  if(origin&&origin!==ALLOWED_ORIGIN)return failure('Origin tidak diizinkan',403);
  const configured=Boolean(env.GITHUB_TOKEN&&env.EDITOR_PASSWORD&&env.SESSION_SECRET);
  try{
   if(url.pathname==='/api/health'&&request.method==='GET')return reply({ok:true,repo:REPO,path:LAPI_PATH,bmsPath:BMS_PREFIX+'YYYY-MM.json',configured,autosave:true},200,origin);
   if(!configured)return failure('Server belum dikonfigurasi: tiga Cloudflare Secrets diperlukan.',503,origin);
   if(url.pathname==='/api/login'&&request.method==='POST'){
    const raw=await request.text();if(raw.length>1500)return failure('Permintaan login terlalu besar.',413,origin);
    const body=JSON.parse(raw||'{}');
    if(typeof body.password!=='string'||!body.password||body.password.length>256)return failure('Kata sandi tidak valid.',400,origin);
    if(!(await constantEqual(body.password,env.EDITOR_PASSWORD)))return failure('Kata sandi editor salah.',401,origin);
    return reply({ok:true,...await sessionCreate(env.SESSION_SECRET)},200,origin);
   }
   if(url.pathname==='/api/db'&&request.method==='GET'){
    const db=await fetchFile(env.GITHUB_TOKEN,LAPI_PATH);
    if(!Array.isArray(db.data.panels)||!db.data.readings||typeof db.data.readings!=='object')return failure('Struktur database Lapi tidak cocok.',502,origin);
    return reply({sha:db.sha,db:db.data},200,origin);
   }
   if(url.pathname==='/api/save'&&request.method==='POST'){
    if(!(await sessionValid(env.SESSION_SECRET,request.headers.get('Authorization'))))return failure('Login editor diperlukan atau sesi berakhir.',401,origin);
    if(Number(request.headers.get('Content-Length')||0)>MAX_BODY)return failure('Data terlalu besar.',413,origin);
    const raw=await request.text();if(TE.encode(raw).length>MAX_BODY)return failure('Data terlalu besar.',413,origin);
    const body=JSON.parse(raw),db=body.db;
    if(!SHA.test(body.expectedSha||'')||!db||!Array.isArray(db.panels)||!db.readings||typeof db.readings!=='object'||!db.snapshots||typeof db.snapshots!=='object')return failure('Struktur database Lapi atau SHA tidak valid.',400,origin);
    const remote=await fetchFile(env.GITHUB_TOKEN,LAPI_PATH);
    if(remote.sha!==body.expectedSha)return failure('Versi data Lapi di GitHub sudah berubah. Simpan backup JSON dan gabungkan dahulu.',409,origin);
    const newSha=await putFile(env.GITHUB_TOKEN,LAPI_PATH,remote.sha,db,'Autosave rekap Lapi Engineering');
    return reply({ok:true,sha:newSha},200,origin);
   }
   if(url.pathname==='/api/bms/apply'&&request.method==='POST'){
    if(!(await sessionValid(env.SESSION_SECRET,request.headers.get('Authorization'))))return failure('Login editor diperlukan atau sesi berakhir.',401,origin);
    if(Number(request.headers.get('Content-Length')||0)>MAX_BODY)return failure('Data BMS terlalu besar.',413,origin);
    const raw=await request.text();if(TE.encode(raw).length>MAX_BODY)return failure('Data BMS terlalu besar.',413,origin);
    const result=await bmsApply(env,JSON.parse(raw));return reply(result.data,result.status,origin);
   }
   const m=/^\/api\/bms\/month\/(20\d\d-(?:0[1-9]|1[0-2]))$/.exec(url.pathname);
   if(m&&request.method==='GET'){
    const {sha,data}=await fetchFile(env.GITHUB_TOKEN,BMS_PREFIX+m[1]+'.json',true);
    return reply({ok:true,sha,payload:data??{schema:1,month:m[1],panels:{}}},200,origin);
   }
   return failure('Endpoint tidak dikenal.',404,origin);
  }catch(err){
   // Never return secret values or raw authorization headers.
   return failure(err?.status===409?err.message:(err?.status===400?'Format permintaan tidak valid.':err?.message||'Server error.'),err?.status||500,origin);
  }
 }
};

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import api from './api.mjs';
import {createAIService} from './ai.mjs';
const aiHandler=createAIService();

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const port=Number(process.env.PORT||4173);
const host=process.env.HOST||'127.0.0.1';
const origin=new URL(process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||'http://localhost:'+port);
if(!['http:','https:'].includes(origin.protocol)||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password)throw Error('PUBLIC_ORIGIN must be a bare HTTP(S) origin');
const secure=origin.protocol==='https:';
if(!secure&&(!['127.0.0.1','::1','localhost'].includes(host)||!['127.0.0.1','[::1]','localhost'].includes(origin.hostname)))throw Error('HTTP is permitted only on localhost. Use HTTPS PUBLIC_ORIGIN and a TLS reverse proxy for deployment.');
const pw=process.env.AGRO_ADMIN_PASSWORD||'';
const enabled=pw.length>=14;
if(pw&&!enabled)throw Error('AGRO_ADMIN_PASSWORD must have at least 14 characters');
const dbPath=path.resolve(process.env.AGRO_DB_PATH||path.join(root,'data','agro-nova.sqlite'));
fs.mkdirSync(path.dirname(dbPath),{recursive:true});
const sql=new DatabaseSync(dbPath);
sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
sql.exec(fs.readFileSync(path.join(root,'server','schema.sql'),'utf8'));
const DB={prepare(q){let args=[];return {bind(...a){args=a;return this},first(){return sql.prepare(q).get(...args)},all(){return {results:sql.prepare(q).all(...args)}},run(){return sql.prepare(q).run(...args)}}},batch(ss){sql.exec('BEGIN');try{for(const s of ss)s.run();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}};
const sessions=new Map(),TTL=30*60*1000,limit=8,windowMs=60*1000;let tries=0,windowStart=Date.now();
const digest=v=>createHash('sha256').update(v).digest();
const key=v=>digest(v).toString('hex');
const tokenFrom=req=>{for(const v of (req.headers.get('cookie')||'').split(';')){const [k,t]=v.trim().split('=');if(k==='agro_admin'&&/^[a-f0-9]{64}$/.test(t||''))return t}return ''};
function admin(req){const t=tokenFrom(req);if(!t)return false;const e=sessions.get(key(t));if(!e||e<Date.now()){sessions.delete(key(t));return false}return true}
function cookie(value,age){return 'agro_admin='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'')}
function json(data,status=200,headers={}){return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}})}
function login(req,body){
  if(!enabled)return json({error:'Set AGRO_ADMIN_PASSWORD on the server first'},503);
  if(Date.now()-windowStart>windowMs){windowStart=Date.now();tries=0}
  if(tries>=limit)return json({error:'Too many attempts. Wait one minute.'},429,{'Retry-After':'60'});
  tries++;
  if(typeof body?.password!=='string'||body.password.length>256||!timingSafeEqual(digest(body.password),digest(pw)))return json({error:'Incorrect administrator password'},403);
  for(const [k,e] of sessions)if(e<Date.now())sessions.delete(k);
  // One administrator account; a new login revokes the previous session.
  sessions.clear();
  const t=randomBytes(32).toString('hex');sessions.set(key(t),Date.now()+TTL);
  return json({ok:true},200,{'Set-Cookie':cookie(t,TTL/1000)});
}
const types={'index.html':'text/html; charset=utf-8','style.css':'text/css; charset=utf-8','app.js':'text/javascript; charset=utf-8','upgrade.js':'text/javascript; charset=utf-8','ai.js':'text/javascript; charset=utf-8','sw.js':'text/javascript; charset=utf-8','manifest.json':'application/manifest+json'};
const assets=new Map(Object.entries(types).map(([f,type])=>['/'+f,{body:fs.readFileSync(path.join(root,'docs',f)),type}]));
const MAX_BODY=1500000;
async function route(raw){
  // Accept only origin-form request targets; use configured public origin, not client Host.
  if(!raw.url?.startsWith('/')||raw.url.startsWith('//')||raw.url.includes('\\'))return json({error:'Invalid request target'},400);
  const url=new URL(raw.url,origin);
  if(url.origin!==origin.origin)return json({error:'Invalid origin'},400);
  if(!url.pathname.startsWith('/api/')){
    if(!['GET','HEAD'].includes(raw.method))return json({error:'Method not allowed'},405);
    const a=assets.get(url.pathname==='/'?'/index.html':url.pathname);
    return a?new Response(raw.method==='HEAD'?null:a.body,{headers:{'Content-Type':a.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'}}):json({error:'Not found'},404);
  }
  const headers=new Headers(raw.headers),write=raw.method!=='GET';
  if(write){
    if(!['POST','DELETE'].includes(raw.method))return json({error:'Method not allowed'},405);
    if(headers.get('origin')!==origin.origin)return json({error:'Origin not allowed'},403);
    if(!headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required'},415);
    if(Number(headers.get('content-length')||0)>MAX_BODY)return json({error:'Request too large'},413);
  }
  let size=0,parts=[];
  if(write)for await(const part of raw){size+=part.length;if(size>MAX_BODY)return json({error:'Request too large'},413);parts.push(part)}
  const req=new Request(url,{method:raw.method,headers,body:write?Buffer.concat(parts):undefined});
  if(url.pathname==='/api/admin/login'&&req.method==='POST'){
    let body;try{body=await req.json()}catch{return json({error:'Invalid JSON'},400)}
    return login(req,body);
  }
  if(url.pathname==='/api/admin/logout'&&req.method==='POST'){
    if(!admin(req))return json({error:'Administrator access required'},403);
    sessions.delete(key(tokenFrom(req)));return json({ok:true},200,{'Set-Cookie':cookie('',0)});
  }
  if(url.pathname.startsWith('/api/ai/'))return aiHandler(req);
  // Authentication comes only from a server-created session, never from incoming identity headers.
  try{return await api(req,{DB},url,admin(req))}catch(e){return json({error:String(e.message||'Request failed')},400)}
}
const server=http.createServer(async(req,res)=>{
  try{const r=await route(req);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}
  catch(e){console.error('Request failed:',e.message);if(!res.headersSent)res.writeHead(500,{'Content-Type':'application/json'});res.end('{"error":"Request failed"}')}
});
server.requestTimeout=15000;
server.listen(port,host,()=>console.log('AGRO NOVA listening at '+origin.origin+(enabled?' (admin enabled)':' (view-only: configure admin password)')));

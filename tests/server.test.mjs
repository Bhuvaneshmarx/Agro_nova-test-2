import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import net from 'node:net';

async function freePort(){const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const port=s.address().port;await new Promise(r=>s.close(r));return port}

test('server auth, persistence, dataset validation and frontend assets',async()=>{
  const directory=await mkdtemp(path.join(tmpdir(),'agronova-'));
  const port=await freePort(),base='http://127.0.0.1:'+port;
  const password='Test-only-password-1234';
  let child;
  async function boot(){
    child=spawn(process.execPath,['server/server.mjs'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PUBLIC_ORIGIN:base,AGRO_DB_PATH:path.join(directory,'agro.sqlite'),AGRO_ADMIN_PASSWORD:password},stdio:['ignore','pipe','pipe']});
    await new Promise((resolve,reject)=>{let timeout=setTimeout(()=>reject(Error('Server startup timed out')),5000);child.stdout.on('data',b=>{if(b.toString().includes('listening')){clearTimeout(timeout);resolve()}});child.on('exit',code=>{clearTimeout(timeout);reject(Error('Server exit '+code))})});
  }
  async function stop(){if(child&&child.exitCode===null){child.kill();await once(child,'exit')}child=null}
  async function call(url,method='GET',body,cookie='',extra={}){
    const headers={...extra};if(method!=='GET'){headers['Content-Type']='application/json';headers.Origin=extra.Origin||base}if(cookie)headers.Cookie=cookie;
    const r=await fetch(base+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
    return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
  }
  try{
    await boot();
    assert.equal((await call('/api/state')).data.admin,false);
    assert.equal((await call('/api/ai/settings','POST',{key:'bad'})).status,400);
    assert.equal((await call('/api/ai/status')).data.configured,false);
    assert.equal((await call('/api/admin/config','POST',{battery:91})).status,403);
    assert.equal((await call('/api/admin/config','POST',{battery:91},'',{'oai-authenticated-user-email':'owner@example.com','oai-authenticated-user-id':'fake'})).status,403);
    assert.equal((await call('/api/admin/login','POST',{password:'wrong'})).status,403);
    let login=await call('/api/admin/login','POST',{password});assert.equal(login.status,200);const cookie=login.cookie;assert.ok(cookie);
    assert.equal((await call('/api/session','GET',undefined,cookie)).data.admin,true);
    const fake='sk-test_fake_key_for_test_only';
    assert.equal((await call('/api/ai/settings','POST',{key:fake},cookie,{Origin:'https://bad.example'})).status,403);
    const visitor=await call('/api/ai/settings','POST',{key:fake});
    assert.equal(visitor.status,200);assert.ok(visitor.cookie);
    const aiStatus=await call('/api/ai/status','GET',undefined,visitor.cookie);
    assert.equal(aiStatus.data.configured,true);assert.ok(!JSON.stringify(aiStatus).includes(fake));
    assert.equal((await call('/api/ai/status')).data.configured,false);
    assert.equal((await call('/api/admin/config','POST',{battery:91},visitor.cookie)).status,403);
    assert.equal((await call('/api/ai/analyze','POST',{},'')).status,503);
    assert.equal((await call('/api/ai/settings','DELETE',{},visitor.cookie)).status,200);
    assert.equal((await call('/api/ai/status','GET',undefined,visitor.cookie)).data.configured,false);
    assert.equal((await call('/api/admin/config','POST',{battery:91,low:30,high:70,flow:2},cookie)).status,200);
    assert.equal((await call('/api/state')).data.config.battery,91);
    assert.equal((await call('/api/admin/config','POST',{battery:101},cookie)).status,400);
    assert.equal((await call('/api/admin/config','POST',{battery:1},cookie,{Origin:'https://bad.example'})).status,403);
    for(const [kind,rows] of [['crop',[{name:'Rice',source:'Example only',tempMin:20,tempMax:35}]],['soil',[{name:'Loam',source:'Example only',phMin:6,phMax:7}]],['disease',[{name:'Test disease',crop:'Rice',source:'Example only',humidityMin:85,rain:'yes'}]]]){
      assert.equal((await call('/api/admin/records','POST',{kind,rows},cookie)).status,200);
    }
    let state=(await call('/api/state')).data;assert.equal(state.records.length,3);const record=state.records.find(r=>r.kind==='crop');
    assert.equal((await call('/api/admin/records','POST',{kind:'crop',id:record.id,rows:[{name:'Edited rice',source:'Example only'}]},cookie)).status,200);
    assert.equal((await call('/api/admin/records','POST',{kind:'crop',rows:[{name:'Bad',source:'Test',tempMin:30,tempMax:10}]},cookie)).status,400);
    assert.equal((await call('/api/admin/records','DELETE',{id:record.id})).status,403);
    assert.equal((await call('/api/admin/records','DELETE',{id:record.id},cookie)).status,200);
    for(const file of ['/','/style.css','/app.js','/upgrade.js','/ai.js','/manifest.json','/sw.js'])assert.equal((await fetch(base+file)).status,200);
    assert.equal((await fetch(base+'/.env')).status,404);
    assert.equal((await call('/api/admin/logout','POST',{},cookie)).status,200);
    assert.equal((await call('/api/session','GET',undefined,cookie)).data.admin,false);
    await stop();await boot();state=(await call('/api/state')).data;assert.equal(state.records.length,2);assert.equal(state.config.battery,91);
  }finally{await stop();await rm(directory,{recursive:true,force:true})}
});

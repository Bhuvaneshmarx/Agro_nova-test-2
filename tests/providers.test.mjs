import test from 'node:test';
import assert from 'node:assert/strict';
import {createAIService} from '../server/ai.mjs';
import {PROVIDERS} from '../server/providers.mjs';
const example={mode:'soil',context:'{"source":"DEMO"}',question:'Describe visual soil properties',language:'English',image:'data:image/jpeg;base64,AAAA'};
test('all eight provider adapters route credentials and vision correctly',async()=>{
 for(const [id,provider] of Object.entries(PROVIDERS)){
   let seen,token='test-key-'+id+'-1234567890';
   const handler=createAIService({fetchImpl:async(url,options)=>{
     seen={url,options,body:JSON.parse(options.body)};
     if(provider.kind==='responses')return Response.json({output:[{type:'message',content:[{type:'output_text',text:'Mock result'}]}]});
     if(provider.kind==='anthropic')return Response.json({content:[{type:'text',text:'Mock result'}],stop_reason:'end_turn'});
     return Response.json({choices:[{message:{content:'Mock result'},finish_reason:'stop'}]});
   }});
   let cookie='';
   async function call(path,method='GET',body){const r=await handler(new Request('https://agro.test'+path,{method,headers:{cookie},body:body===undefined?undefined:JSON.stringify(body)}));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()}}
   let model=Object.keys(provider.models)[0];
   assert.equal((await call('/api/ai/settings','POST',{provider:id,model:'wrong-model',key:token})).status,400,id);
   const save=await call('/api/ai/settings','POST',{provider:id,model,key:token});assert.equal(save.status,200,id);assert.equal(save.data.provider,id);assert.ok(!JSON.stringify(save).includes(token));
   assert.equal((await call('/api/ai/analyze','POST',{...example,provider:'wrong'})).status,409,id);
   if(!provider.vision){assert.equal((await call('/api/ai/analyze','POST',example)).status,400);assert.equal(seen,undefined)}
   let result=await call('/api/ai/analyze','POST',{...example,provider:id,model,image:provider.vision?example.image:''});
   assert.equal(result.status,200,id);assert.equal(result.data.answer,'Mock result');assert.equal(result.data.provider,id);assert.equal(seen.url,provider.url);assert.equal(seen.options.redirect,'error');assert.equal(seen.body.model,model);
   if(provider.kind==='anthropic'){assert.equal(seen.options.headers['x-api-key'],token);assert.equal(seen.options.headers.Authorization,undefined);assert.equal(seen.body.messages[0].content[0].source.media_type,'image/jpeg')}
   else assert.equal(seen.options.headers.Authorization,'Bearer '+token);
   if(provider.vision)assert.ok(JSON.stringify(seen.body).includes('AAAA'),id);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createAIService} from '../server/ai.mjs';
const payload={mode:'soil',context:'{"source":"DEMO"}',question:'Identify visible properties',language:'English',image:'data:image/jpeg;base64,AAAA'};
function client(handler){
  let cookie='';
  return async(path,method='GET',body)=>{
    const r=await handler(new Request('https://test.invalid'+path,{method,headers:{Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)}));
    const value=r.headers.get('set-cookie');if(value){assert.match(value,/HttpOnly; SameSite=Strict; Max-Age=3600; Secure/);cookie=value.split(';')[0]}
    return {status:r.status,data:await r.json(),cookie};
  }
}
test('independent visitor keys, provider contract, limits, removal and expiry',async()=>{
  let requests=[],now=1700000000000;
  const aliceKey='sk-test_alice_key_for_mock_only',bobKey='sk-test_bob_key_for_mock_only';
  const handler=createAIService({fetchImpl:async(url,options)=>{
    requests.push({url,options});return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Mock soil observations. Lab confirmation required.'}]}]});
  },clock:()=>now});
  const alice=client(handler),bob=client(handler),stranger=client(handler);
  assert.equal((await alice('/api/ai/analyze','POST',payload)).status,503);
  assert.equal((await alice('/api/ai/settings','POST',{key:'bad'})).status,400);
  assert.equal((await alice('/api/ai/settings','POST',{key:aliceKey,model:'arbitrary'})).status,400);
  const a=await alice('/api/ai/settings','POST',{key:aliceKey,model:'gpt-6-luna'});
  const b=await bob('/api/ai/settings','POST',{key:bobKey,model:'gpt-6.2-sol'});
  assert.equal(a.status,200);assert.equal(b.status,200);assert.notEqual(a.cookie,b.cookie);
  assert.ok(!JSON.stringify(a).includes(aliceKey));assert.ok(!JSON.stringify(b).includes(bobKey));
  assert.equal((await stranger('/api/ai/status')).data.configured,false);
  assert.equal((await stranger('/api/ai/analyze','POST',payload)).status,503);
  assert.equal((await alice('/api/ai/status')).data.model,'gpt-6-luna');
  assert.equal((await bob('/api/ai/status')).data.model,'gpt-6.2-sol');
  assert.equal((await alice('/api/ai/analyze','POST',{...payload,image:'https://bad.invalid/photo'})).status,400);
  assert.equal((await alice('/api/ai/analyze','POST',payload)).status,200);
  assert.equal((await bob('/api/ai/analyze','POST',payload)).status,200);
  assert.equal(requests[0].options.headers.Authorization,'Bearer '+aliceKey);
  assert.equal(requests[1].options.headers.Authorization,'Bearer '+bobKey);
  assert.equal(requests[0].url,'https://api.openai.com/v1/responses');
  let provider=JSON.parse(requests[0].options.body);assert.equal(provider.store,false);assert.equal(provider.model,'gpt-6-luna');assert.equal(provider.input[0].content[1].type,'input_image');
  for(let i=0;i<5;i++)assert.equal((await alice('/api/ai/analyze','POST',{...payload,image:''})).status,200);
  assert.equal((await alice('/api/ai/analyze','POST',payload)).status,429);
  assert.equal((await bob('/api/ai/analyze','POST',payload)).status,200);
  assert.equal((await alice('/api/ai/settings','DELETE',{})).status,200);
  assert.equal((await alice('/api/ai/analyze','POST',payload)).status,503);
  assert.equal((await bob('/api/ai/status')).data.configured,true);
  now+=3600001;assert.equal((await bob('/api/ai/status')).data.configured,false);assert.equal((await bob('/api/ai/analyze','POST',payload)).status,503);
});
test('provider errors never expose provider response body or credential',async()=>{
  const handler=createAIService({fetchImpl:async()=>new Response('secret provider response',{status:401})});
  const call=client(handler);await call('/api/ai/settings','POST',{key:'sk-test_fake_api_key_for_mock_only'});
  const r=await call('/api/ai/analyze','POST',{...payload,image:''});assert.equal(r.status,502);assert.ok(!JSON.stringify(r).includes('secret provider response'));assert.match(r.data.error,/rejected the API key/);
});

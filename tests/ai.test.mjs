import test from 'node:test';
import assert from 'node:assert/strict';
import {createAIService} from '../server/ai.mjs';
test('AI key security, multimodal provider contract, request limits and key removal',async()=>{
  let requests=[],apiKey='sk-test_fake_api_key_for_mock_only';
  const handler=createAIService({fetchImpl:async(url,options)=>{
    requests.push({url,options});return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Mock soil observations. Lab confirmation required.'}]}]});
  },clock:()=>1700000000000});
  async function call(path,method='GET',body,admin=false){const r=await handler(new Request('https://test.invalid'+path,{method,body:body===undefined?undefined:JSON.stringify(body)}),admin);return {status:r.status,data:await r.json()}}
  assert.equal((await call('/api/ai/settings','POST',{key:apiKey})).status,403);
  assert.equal((await call('/api/ai/settings','POST',{key:'bad'},true)).status,400);
  assert.equal((await call('/api/ai/settings','POST',{key:apiKey,model:'arbitrary-model'},true)).status,400);
  const save=await call('/api/ai/settings','POST',{key:apiKey,model:'gpt-6-luna'},true);
  assert.equal(save.status,200);assert.ok(!JSON.stringify(save).includes(apiKey));
  const status=await call('/api/ai/status');assert.equal(status.data.configured,true);assert.ok(!JSON.stringify(status).includes(apiKey));
  const payload={mode:'soil',context:'{"source":"DEMO"}',question:'Identify visible properties',language:'English',image:'data:image/jpeg;base64,AAAA'};
  assert.equal((await call('/api/ai/analyze','POST',payload)).status,403);
  assert.equal((await call('/api/ai/analyze','POST',{...payload,image:'https://malicious.invalid/photo'},true)).status,400);
  const result=await call('/api/ai/analyze','POST',payload,true);
  assert.equal(result.status,200);assert.match(result.data.answer,/Mock soil/);assert.equal(requests[0].url,'https://api.openai.com/v1/responses');
  assert.equal(requests[0].options.headers.Authorization,'Bearer '+apiKey);
  const provider=JSON.parse(requests[0].options.body);assert.equal(provider.store,false);assert.equal(provider.model,'gpt-6-luna');assert.equal(provider.input[0].content[1].type,'input_image');assert.match(provider.input[0].content[0].text,/DEMO/);
  for(let i=0;i<5;i++)assert.equal((await call('/api/ai/analyze','POST',{...payload,image:''},true)).status,200);
  assert.equal((await call('/api/ai/analyze','POST',payload,true)).status,429);
  assert.equal((await call('/api/ai/settings','DELETE',{},true)).status,200);
  assert.equal((await call('/api/ai/analyze','POST',payload,true)).status,503);
});
test('provider errors never expose provider response body or credential',async()=>{
  const handler=createAIService({fetchImpl:async()=>new Response('secret provider response',{status:401})});
  const request=(path,method,body)=>handler(new Request('https://x.invalid'+path,{method,body:JSON.stringify(body)}),true);
  await request('/api/ai/settings','POST',{key:'sk-test_fake_api_key_for_mock_only'});
  const r=await request('/api/ai/analyze','POST',{mode:'overview',context:'{}',question:'',language:'English'});
  assert.equal(r.status,502);const text=await r.text();assert.ok(!text.includes('secret provider response'));assert.match(text,/rejected the API key/);
});

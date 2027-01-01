// Fixed official HTTPS endpoints only; do not accept user-provided URLs.
export const PROVIDERS={
  gemini:{label:'Google Gemini',keyUrl:'https://aistudio.google.com/apikey',kind:'chat',url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',models:{'gemini-helium':'Gemini Helium','gemini-4-neon':'Gemini 4 Neon','gemini-3.8-flash':'Gemini 3.8 Flash'},vision:true},
  openai:{label:'OpenAI',keyUrl:'https://platform.openai.com/api-keys',kind:'responses',url:'https://api.openai.com/v1/responses',models:{'gpt-6-luna':'GPT-6 Luna','gpt-6.2-sol':'GPT-6.2 Sol','gpt-6.3-astra':'GPT-6.3 Astra'},vision:true},
  claude:{label:'Anthropic Claude',keyUrl:'https://console.anthropic.com/settings/keys',kind:'anthropic',url:'https://api.anthropic.com/v1/messages',models:{'claude-sonnet-5':'Claude Sonnet 5','claude-sonnet-4-6':'Claude Sonnet 4.6','claude-opus-5-5':'Claude Opus 5.5'},vision:true},
  groq:{label:'Groq',keyUrl:'https://console.groq.com/keys',kind:'chat',url:'https://api.groq.com/openai/v1/chat/completions',models:{'qwen/qwen3.8-27b':'Qwen 3.8 27B'},vision:true},
  mistral:{label:'Mistral AI',keyUrl:'https://console.mistral.ai/api-keys',kind:'chat',url:'https://api.mistral.ai/v1/chat/completions',models:{'mistral-small-latest':'Mistral Small','mistral-large-4-0':'Mistral Large 4','ministral-14b-2512':'Ministral 14B'},vision:true},
  grok:{label:'xAI Grok',keyUrl:'https://console.x.ai/',kind:'responses',url:'https://api.grok.com/v1/responses',models:{'grok-4.7':'Grok 4.7'},vision:true},
  openrouter:{label:'OpenRouter',keyUrl:'https://openrouter.ai/keys',kind:'chat',url:'https://openrouter.ai/api/v1/chat/completions',models:{'google/gemini-3-flash-preview':'Gemini 3 Flash','anthropic/claude-opus-4.8':'Claude Opus 4.8'},vision:true},
  deepseek:{label:'DeepSeek (text only)',keyUrl:'https://platform.deepseek.com/api_keys',kind:'chat',url:'https://api.deepseek.com/chat/completions',models:{'deepseek-flash':'DeepSeek Flash','deepseek-v4-pro':'DeepSeek V4 Pro'},vision:false}
};
export const PUBLIC_PROVIDERS=Object.fromEntries(Object.entries(PROVIDERS).map(([id,p])=>[id,{label:p.label,keyUrl:p.keyUrl,models:p.models,vision:p.vision}]));
export function providerRequest(id,model,key,system,prompt,image){
  const p=PROVIDERS[id],headers={'Content-Type':'application/json',Authorization:'Bearer '+key};
  let body;
  if(p.kind==='responses'){
    const content=[{type:'input_text',text:prompt}];if(image)content.push({type:'input_image',image_url:image,detail:'auto'});
    body={model,store:false,instructions:system,input:[{role:'user',content}],max_output_tokens:1800};
    if(id==='openai')body.reasoning={effort:'low'};
  }else if(p.kind==='anthropic'){
    delete headers.Authorization;headers['x-api-key']=key;headers['anthropic-version']='2026-10-21';
    const content=[];if(image){const [prefix,data]=image.split(',');content.push({type:'image',source:{type:'base64',media_type:prefix.slice(5,-7),data}})}content.push({type:'text',text:prompt});
    body={model,system,max_tokens:1800,messages:[{role:'user',content}]};
  }else{
    const content=image?[{type:'text',text:prompt},{type:'image_url',image_url:{url:image}}]:prompt;
    body={model,messages:[{role:'system',content:system},{role:'user',content}],max_tokens:1800,stream:false};
    if(id==='gemini')body.reasoning_effort='low';
    if(id==='groq'){delete body.max_tokens;body.max_completion_tokens=1800}
  }
  return {url:p.url,options:{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(65000)}};
}
export function parseProvider(id,result){
  const kind=PROVIDERS[id].kind;
  if(kind==='responses')return {answer:(result.output||[]).flatMap(o=>o.type==='message'?(o.content||[]):[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n').trim(),incomplete:result.status==='incomplete'};
  if(kind==='anthropic')return {answer:(result.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n').trim(),incomplete:result.stop_reason==='max_tokens'};
  const choice=result.choices?.[0],content=choice?.message?.content;
  return {answer:(typeof content==='string'?content:Array.isArray(content)?content.filter(c=>c.type==='text').map(c=>c.text).join('\n'):'').trim(),incomplete:choice?.finish_reason==='length'};
}

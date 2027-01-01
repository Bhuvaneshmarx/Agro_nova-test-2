/* AGRO NOVA AI extension — keeps original modules, adds a secure advisory workspace. */
const aiModes={overview:'Complete farm analysis',soil:'Soil photo & sensor analysis',disease:'Plant health & disease screening',crops:'Crop & variety recommendation',irrigation:'Irrigation advice',weather:'Weather impact analysis',market:'Market & selling advice',water:'Water efficiency',question:'Ask a farming question'};
const aiProviders={"gemini":{"label":"Google Gemini","keyUrl":"https://aistudio.google.com/apikey","models":{"gemini-helium":"Gemini Helium","gemini-4-neon":"Gemini 4 Neon","gemini-3.8-flash":"Gemini 3.8 Flash"},"vision":true},"openai":{"label":"OpenAI","keyUrl":"https://platform.openai.com/api-keys","models":{"gpt-6-luna":"GPT-6 Luna","gpt-6.2-sol":"GPT-6.2 Sol","gpt-6.3-astra":"GPT-6.3 Astra"},"vision":true},"claude":{"label":"Anthropic Claude","keyUrl":"https://console.anthropic.com/settings/keys","models":{"claude-sonnet-5":"Claude Sonnet 5","claude-sonnet-4-6":"Claude Sonnet 4.6","claude-opus-5-5":"Claude Opus 5.5"},"vision":true},"groq":{"label":"Groq","keyUrl":"https://console.groq.com/keys","models":{"qwen/qwen3.8-27b":"Qwen 3.8 27B"},"vision":true},"mistral":{"label":"Mistral AI","keyUrl":"https://console.mistral.ai/api-keys","models":{"mistral-small-latest":"Mistral Small","mistral-large-4-0":"Mistral Large 4","ministral-14b-2512":"Ministral 14B"},"vision":true},"grok":{"label":"xAI Grok","keyUrl":"https://console.x.ai/","models":{"grok-4.7":"Grok 4.7"},"vision":true},"openrouter":{"label":"OpenRouter","keyUrl":"https://openrouter.ai/keys","models":{"google/gemini-3-flash-preview":"Gemini 3 Flash","anthropic/claude-opus-4.8":"Claude Opus 4.8"},"vision":true},"deepseek":{"label":"DeepSeek (text only)","keyUrl":"https://platform.deepseek.com/api_keys","models":{"deepseek-flash":"DeepSeek Flash","deepseek-v4-pro":"DeepSeek V4 Pro"},"vision":false}};
let aiState={mode:'overview',crop:'',soil:'',question:'',image:'',imageLabel:'',consent:false,answer:'',resultModel:'',busy:false,status:'',configured:false,available:false,model:'gpt-6-luna',provider:'openai',draftProvider:'openai',draftModel:'gpt-6-luna',stream:null,cameraStarting:false};
const previousRender=render,previousBind=bind;
const aiSource=()=>data.source==='ESP32'?((wifiConnected||connected)&&Date.now()-deviceFreshAt<9000?'ESP32 live reading':'ESP32 last-known reading'):data.source==='Demo'?'DEMO / illustrative':data.time?'Manual or imported':'Unconfirmed';
function aiBadge(){return aiState.configured?'API key configured':aiState.available?'API key required':'Backend unavailable'}
function aiProvider(){return aiProviders[aiState.draftProvider]}
function aiMatches(){return aiState.configured&&aiState.provider===aiState.draftProvider&&aiState.model===aiState.draftModel}
function aiProviderCard(){
  const p=aiProvider();
  return card('AI provider setup','<p>Choose an AI provider and connect your own API key. No administrator login is required. Your key stays in a private, temporary server session.</p><div class="ai-provider-state"><span id="aiProviderStatus" class="pill gray">'+safe(aiBadge())+'</span><span class="muted">'+safe(aiState.configured?'Connected: '+aiProviders[aiState.provider].label+' · '+aiState.model:'No provider connected')+'</span></div><div class="form"><div><label for="aiProviderField">AI provider</label><select id="aiProviderField">'+Object.entries(aiProviders).map(([id,v])=>'<option value="'+id+'" '+(aiState.draftProvider===id?'selected':'')+'>'+safe(v.label)+'</option>').join('')+'</select></div><div><label for="aiModelField">AI model</label><select id="aiModelField">'+Object.entries(p.models).map(([id,name])=>'<option value="'+id+'" '+(aiState.draftModel===id?'selected':'')+'>'+safe(name)+'</option>').join('')+'</select></div><div class="wide">'+input('aiKeyField',p.label+' API key','','password','autocomplete="off" spellcheck="false" placeholder="Paste your personal API key"')+'</div></div><div class="tool-actions"><button id="aiSaveKey">Connect API key</button><button class="outline" id="aiRemoveKey">Remove key</button><a href="'+safe(p.keyUrl)+'" target="_blank" rel="noopener noreferrer">Get '+safe(p.label)+' API key</a></div>'+notice(p.vision?'Supports text and uploaded/captured images.':'This integration accepts text and sensor data only. Choose another provider for photos.',!p.vision)+'<p class="muted">Keys are removed on request, expiry after one hour, or server restart. Switching providers replaces your current key. Usage is billed by the selected provider. Model access and free quotas depend on your account.</p><div id="aiKeyStatus" role="status"></div>');
}

nav.splice(1,0,['ai','✦','AI farm assistant']);
const aiLinks={overview:'overview',monitor:'overview',soil:'soil',disease:'disease',crops:'crops',irrigation:'irrigation',weather:'weather',market:'market',water:'water'};
for(const [p,mode] of Object.entries(aiLinks)){
  const original=pages[p];pages[p]=()=>original()+'<div class="section-gap">'+card('AI analysis','<div class="ai-action-row"><div><b>'+safe(aiModes[mode])+'</b><p class="muted">Combine current field information with AI guidance. Existing tools remain available.</p></div><button data-ai-mode="'+mode+'">✦ Open AI analysis</button></div>')+'</div>';
}
function aiMessage(){if(!aiState.available)return 'AI needs the included Node.js backend. GitHub Pages can show this workspace and camera preview, but cannot safely process an API key.';if(!aiMatches())return 'Connect a key for the selected provider and model above.';if(aiState.image&&!aiProvider().vision)return 'This provider is text only. Remove the image or choose a vision provider.';return 'Ready to analyze with '+aiProvider().label+'. Each request may incur API charges.'}
function aiPage(){
  const active=!!aiState.stream;
  return heading('AI farm assistant','Multimodal analysis using your field measurements, reference data, questions and photos.',tag(aiBadge(),aiState.configured?'':'amber'))+
  '<div class="ai-hero"><div><span class="hero-kicker">FIELD INTELLIGENCE</span><h2>See more. Understand your field.</h2><p>Get evidence-aware guidance for your soil, crops, irrigation, weather and market decisions.</p></div><div class="ai-hero-mark" aria-hidden="true">✦</div></div>'+
  '<div class="section-gap">'+(aiState.available?aiProviderCard():card('AI provider setup',notice('Connect the Node.js backend to enable secure personal API keys. This static GitHub Pages copy cannot process credentials.',true)))+'</div><div class="grid two section-gap">'+card('Analysis workspace','<div class="form"><div class="wide"><label for="aiMode">What would you like to analyze?</label><select id="aiMode">'+Object.entries(aiModes).map(([k,v])=>'<option value="'+k+'" '+(k===aiState.mode?'selected':'')+'>'+safe(v)+'</option>').join('')+'</select></div>'+input('aiCrop','Crop or variety (optional)',aiState.crop,'text','maxlength="120"')+input('aiSoil','Known soil type (optional)',aiState.soil,'text','maxlength="120"')+'<div class="wide"><label for="aiQuestion">Question or field notes (optional)</label><textarea id="aiQuestion" maxlength="2000" rows="4" placeholder="Describe the crop, symptom or decision you need help with.">'+safe(aiState.question)+'</textarea></div></div><div id="aiContext"><div class="ai-context">'+row('Reading source',safe(aiSource()))+row('Soil moisture',fmt(data.moisture,'%'))+row('Temperature',fmt(data.temp,'°C'))+row('Humidity',fmt(data.humidity,'%'))+row('Stored reference records',catalog.length)+'</div></div><div class="muted">Weather, dated market entries and relevant uploaded reference records are included when present. Results reflect the snapshot at the time of request.</div>')+
  card('Photo & live camera','<p>Use a close, well-lit photo of soil or a plant. Capture the field surface, not people or private information.</p><div class="ai-camera-frame"><video id="aiVideo" autoplay playsinline muted '+(active?'':'hidden')+'></video><div id="aiCameraEmpty" '+(active?'hidden':'')+'><span aria-hidden="true">◎</span><strong>Camera preview</strong><small>Start your laptop or phone camera</small></div></div><div class="tool-actions"><button id="aiStartCam" '+(active||aiState.cameraStarting?'disabled':'')+'>Start camera</button><button class="outline" id="aiCapture" '+(!active?'disabled':'')+'>Capture frame</button><button class="outline" id="aiStopCam" '+(!active&&!aiState.cameraStarting?'disabled':'')+'>Stop camera</button></div><label for="aiPhoto">Or upload a soil / leaf image</label><input id="aiPhoto" type="file" accept="image/jpeg,image/png,image/webp"><div id="aiPreview">'+(aiState.image?'<div class="ai-preview"><img src="'+safe(aiState.image)+'" alt="Selected image for screening"><div><b>'+safe(aiState.imageLabel)+'</b><p class="muted">Selected, not uploaded yet.</p><button class="outline" id="aiClearPhoto">Remove image</button></div></div>':'<p class="muted">No photo selected. Text-only analysis is also available.</p>')+'</div><div id="aiCameraStatus" role="status"></div>')+'</div>'+
  '<div class="section-gap">'+card('Run analysis','<div id="aiReadyStatus">'+notice(safe(aiMessage()),!aiState.configured)+'</div><label class="ai-consent"><input id="aiConsent" type="checkbox" '+(aiState.consent?'checked':'')+'> <span>I agree to send the selected image and field context (if present) to '+safe(aiProvider().label)+' for this request. I understand this may incur charges.</span></label><div class="tool-actions"><button id="aiRun" '+(!aiMatches()||!aiState.available||!aiState.consent||aiState.busy||(aiState.image&&!aiProvider().vision)?'disabled':'')+'>'+(aiState.busy?'Analyzing…':'✦ Analyze field')+'</button><button class="outline" id="aiSettingsJump">API key settings</button></div><p class="muted">Camera video is not streamed to the AI. Only the captured or uploaded still image is sent when you press Analyze.</p><div id="aiRunStatus" role="status">'+safe(aiState.status)+'</div>')+'</div>'+
  '<div class="section-gap">'+card('AI findings','<div id="aiResult">'+(aiState.answer?'<div class="row">'+tag(safe(aiState.resultModel),'gray')+'<button class="outline" id="aiCopy">Copy findings</button></div><div class="ai-answer">'+safe(aiState.answer)+'</div>':'<div class="ai-empty"><span>✦</span><p>Your analysis will appear here.</p></div>')+'</div>'+notice('AI is advisory. Photos can suggest visual characteristics and possible symptoms, but cannot measure pH, NPK, exact moisture, or confirm pathogens. Verify with sensors, a lab or an agricultural specialist. The AI never operates the pump.',true))+'</div>';
}
pages.ai=aiPage;
function aiSyncControls(){
  if($('aiProviderStatus'))$('aiProviderStatus').textContent=aiBadge();
  if($('aiReadyStatus'))$('aiReadyStatus').innerHTML=notice(safe(aiMessage()),!aiState.configured);
  if($('aiRun'))$('aiRun').disabled=!aiMatches()||!aiState.available||!aiState.consent||aiState.busy||(aiState.image&&!aiProvider().vision);
}
async function aiRefreshStatus(){
  const before=aiState.available,oldProvider=aiState.provider,oldModel=aiState.model;
  try{const j=await apiV2('/api/ai/status');aiState.available=!!j.available;aiState.configured=!!j.configured;aiState.provider=Object.hasOwn(aiProviders,j.provider)?j.provider:'openai';aiState.model=j.model||Object.keys(aiProviders[aiState.provider].models)[0];if(aiState.configured){aiState.draftProvider=aiState.provider;aiState.draftModel=aiState.model}}catch{aiState.available=false;aiState.configured=false}
  if(oldProvider!==aiState.provider||oldModel!==aiState.model)aiState.consent=false;
  if(page==='ai'&&(before!==aiState.available||aiState.available))render();else aiSyncControls();
}
let cameraGeneration=0;
function aiStopCamera(){cameraGeneration++;aiState.cameraStarting=false;if(aiState.stream)for(const t of aiState.stream.getTracks())t.stop();aiState.stream=null}
async function aiStartCamera(){
  if(!navigator.mediaDevices?.getUserMedia){toast('Camera needs HTTPS or localhost and a supported browser.');return}
  if(aiState.stream||aiState.cameraStarting)return;
  const generation=++cameraGeneration;aiState.cameraStarting=true;render();
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
    if(generation!==cameraGeneration||page!=='ai'){stream.getTracks().forEach(t=>t.stop());return}
    aiState.stream=stream;
  }catch(e){if(generation===cameraGeneration)toast('Camera unavailable. Check camera permission, or upload a photo.')}
  finally{if(generation===cameraGeneration){aiState.cameraStarting=false;if(page==='ai')render()}}
}
function aiCompress(source,w,h){
  if(!w||!h)throw Error('Image is not ready. Wait for the camera preview.');
  const scale=Math.min(1,960/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  const url=canvas.toDataURL('image/jpeg',.78);if(url.length>1100000)throw Error('Image too large. Choose a smaller photo.');return url;
}
async function aiUpload(file){
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Choose a JPEG, PNG or WebP photo under 15 MB.');
  const objectURL=URL.createObjectURL(file);
  try{const img=new Image();img.src=objectURL;await img.decode();if(page!=='ai')return;aiState.image=aiCompress(img,img.naturalWidth,img.naturalHeight);aiState.imageLabel='Uploaded photo';render()}finally{URL.revokeObjectURL(objectURL)}
}
function aiContextSnapshot(){
  const latest={source:aiSource(),timestamp:data.time?new Date(data.time).toISOString():null,moisturePercent:data.moisture,tempC:data.temp,humidityPercent:data.humidity,rainSensor:data.rain,ph:data.ph,ec:data.ec,pumpCommand:data.pump,flowSensor:data.flow};
  const refs=catalog.filter(r=>!aiState.crop||r.kind==='soil'||String(r.crop||r.name||'').toLowerCase().includes(aiState.crop.toLowerCase())).slice(0,18).map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['id'].includes(k)).map(([k,v])=>[k,typeof v==='string'?v.slice(0,300):v])));
  const forecast=weather?{city:weather.city,cachedAt:weather.fetched||weather.time||weather.fetchedAt||null,current:weather.current||null,daily:weather.daily||null}:null;
  const readings=history.slice(-8).map(r=>({timestamp:r.time,source:r.source,moisture:r.moisture,temp:r.temp,humidity:r.humidity,rain:r.rain}));
  return JSON.stringify({current:latest,history:readings,crop:aiState.crop,knownSoil:aiState.soil,location:settings.city,forecast,marketEntries:market.slice(-10),referenceRecords:refs,referenceStatus:serverOnline?'Shared dataset; source fields are user-provided':'Cached or unavailable dataset',manualBattery:config.battery,estimatedFlowLpm:settings.flow}).slice(0,24000);
}
async function aiRun(){
  if(aiState.busy||!aiState.available||!aiMatches()||!aiState.consent||(aiState.image&&!aiProvider().vision))return;
  if(aiState.mode==='question'&&!aiState.question.trim()&&!aiState.image){toast('Enter a question or select an image.');return}
  const language={'en-IN':'English','ta-IN':'Tamil','hi-IN':'Hindi','te-IN':'Telugu'}[val('lang')]||'English';const payload={provider:aiState.provider,model:aiState.model,mode:aiState.mode,question:aiState.question,language,context:aiContextSnapshot(),image:aiState.image};
  aiState.busy=true;aiState.consent=false;aiState.answer='';aiState.status='Analyzing your field snapshot…';render();
  try{const j=await apiV2('/api/ai/analyze','POST',payload);
    aiState.answer=j.answer;aiState.resultModel=(aiProviders[j.provider]?.label||'AI')+' · '+j.model;aiState.status=j.incomplete?'Analysis returned partial output. Review carefully.':'Analysis completed. Verify findings before acting.';
  }catch(e){aiState.status=e.message}
  finally{aiState.busy=false;if(page==='ai')render()}
}
render=function(){if(page!=='ai'&&(aiState.stream||aiState.cameraStarting))aiStopCamera();previousRender();if(page==='ai'&&aiState.stream&&$('aiVideo')){$('aiVideo').srcObject=aiState.stream;$('aiVideo').play?.().catch(()=>{})}};
bind=function(){
  previousBind();
  document.querySelectorAll('[data-ai-mode]').forEach(b=>b.onclick=()=>{aiState.mode=b.dataset.aiMode;go('ai')});
  if($('aiProviderField'))$('aiProviderField').onchange=e=>{aiState.draftProvider=e.target.value;aiState.draftModel=Object.keys(aiProvider().models)[0];aiState.consent=false;render()};
  if($('aiModelField'))$('aiModelField').onchange=e=>{aiState.draftModel=e.target.value;aiState.consent=false;if($('aiConsent'))$('aiConsent').checked=false;aiSyncControls()};
  on('aiSaveKey',async()=>{const field=$('aiKeyField'),key=field?.value.trim()||'';if(field)field.value='';try{const j=await apiV2('/api/ai/settings','POST',{key,provider:aiState.draftProvider,model:aiState.draftModel});aiState.available=true;aiState.configured=j.configured;aiState.model=j.model;aiState.provider=j.provider;aiState.consent=false;render();if($('aiKeyStatus'))out('aiKeyStatus','Your personal API key is connected for this browser. It will be verified on your first analysis.')}catch(e){if($('aiKeyStatus'))out('aiKeyStatus',e.message)}});
  on('aiRemoveKey',async()=>{try{await apiV2('/api/ai/settings','DELETE',{});aiState.configured=false;aiState.consent=false;render();if($('aiKeyStatus'))out('aiKeyStatus','API key removed.')}catch(e){if($('aiKeyStatus'))out('aiKeyStatus',e.message)}});
  if(page!=='ai')return;
  for(const [el,key] of [['aiMode','mode'],['aiCrop','crop'],['aiSoil','soil'],['aiQuestion','question']])if($(el))$(el).oninput=e=>aiState[key]=e.target.value;
  if($('aiConsent'))$('aiConsent').onchange=e=>{aiState.consent=e.target.checked;aiSyncControls()};
  on('aiSettingsJump',()=>{$('aiKeyField')?.scrollIntoView({behavior:'smooth',block:'center'});$('aiKeyField')?.focus()});
  on('aiStartCam',aiStartCamera);on('aiStopCam',()=>{aiStopCamera();render()});
  on('aiCapture',()=>{try{const video=$('aiVideo');aiState.image=aiCompress(video,video.videoWidth,video.videoHeight);aiState.imageLabel='Captured camera frame';render()}catch(e){toast(e.message)}});
  if($('aiPhoto'))$('aiPhoto').onchange=async e=>{try{await aiUpload(e.target.files[0])}catch(e){toast(e.message)}};
  on('aiClearPhoto',()=>{aiState.image='';aiState.imageLabel='';render()});on('aiRun',aiRun);
  on('aiCopy',async()=>{try{await navigator.clipboard.writeText(aiState.answer);toast('Findings copied')}catch{toast('Clipboard unavailable')}});
};
const oldGo=go;go=function(p){oldGo(p);if(p==='ai')aiRefreshStatus()};
window.addEventListener('pagehide',aiStopCamera);
render();aiRefreshStatus();

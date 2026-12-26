const KEY='my-assistant-tasks-v1';
let tasks=load();let toastTimer;let swRegistration=null;
const $=s=>document.querySelector(s);
function load(){
  try{
    const value=JSON.parse(localStorage.getItem(KEY));
    if(!Array.isArray(value))return [];
    return value.filter(t=>t&&typeof t==='object'&&typeof t.title==='string'&&typeof t.at==='string'&&Number.isFinite(Date.parse(t.at)));
  }catch{return []}
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(tasks))}
  catch{show('Не удалось сохранить задачи: проверьте свободное место на iPhone.',6000)}
  render();
}
function dateLabel(d){return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(d)}
function timeLabel(d){return new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'}).format(d)}
function dayLabel(d){const now=new Date(),tom=new Date();tom.setDate(now.getDate()+1);const key=x=>x.toDateString();return key(d)===key(now)?'Сегодня':key(d)===key(tom)?'Завтра':dateLabel(d)}
function parseTask(text){
 let s=String(text||'').trim().replace(/[.!?…]+$/,'').replace(/через\s+тридцать(?=\s+(?:сек|мин))/gi,'через 30').replace(/через\s+двадцать(?=\s+(?:сек|мин))/gi,'через 20'),now=new Date(),date=new Date(now),time=false,relative=false;
 const numbers={один:1,одна:1,одну:1,одного:1,два:2,две:2,двух:2,три:3,трёх:3,три:3,четыре:4,четырёх:4,пять:5,пяти:5,шесть:6,шести:6,семь:7,семи:7,восемь:8,восьми:8,девять:9,девяти:9,десять:10,десяти:10};
 const amount=v=>/^\d+$/.test(v)?Number(v):numbers[v]||0;
 const units='секунд(?:у|ы|а)?|сек\.?|минут(?:у|ы|а)?|мин\.?|час(?:а|ов)?|ч\.?|день|дня|дней';
 const amountPattern='(?:\\d+|один|одна|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)';
 const secondsRel=s.match(/(?:^|\s)через\s+(\d+|один|одна|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)\s*секунд(?:у|ы|а)?(?=\s|$)/i);
 if(secondsRel){const n=amount(secondsRel[1]);if(n>0){date=new Date(now.getTime()+n*1000);relative=true;s=s.replace(secondsRel[0],' ')}}
 const rel=relative?null:s.match(new RegExp('(?:^|\\s)через\\s+(полминуты|полчаса|полтора\\s+часа|(?:(?:'+amountPattern+')\\s*)?(?:'+units+')(?:\\s+и?\\s*(?:(?:'+amountPattern+')\\s*)?(?:'+units+'))?)','i'));
 if(rel){let total=0;const phrase=rel[1].toLowerCase();if(phrase==='полминуты')total=.5;else if(phrase==='полчаса')total=30;else if(phrase.startsWith('полтора'))total=90;else{const piecePattern=new RegExp('(?:(\\d+|[а-яё]+)\\s*)?('+units+')','gi'),pieces=[...phrase.matchAll(piecePattern)];for(const piece of pieces){const n=piece[1]?amount(piece[1]):1,u=piece[2].toLowerCase();total+=n*(/^сек/.test(u)?1/60:/^мин/.test(u)?1:/^(?:день|дня|дней)$/.test(u)?1440:60)}}if(total>0){date=new Date(now.getTime()+total*60000);relative=true;s=s.replace(rel[0],' ')}}
 if(!relative){
  // A dot is a time separator only after «в»: otherwise «2.5 кг» becomes 02:05.
  const tm=s.match(/(?:^|\s)в\s+(\d{1,2})[:.](\d{2})(?=\s|$)/i)||s.match(/(?:^|\s)(\d{1,2}):(\d{2})(?=\s|$)/);
  if(tm){
   const h=+tm[1],m=+tm[2];
   if(h>23||m>59)return {error:'Такого времени не бывает. Укажите, например, «в 15:00».'};
   date.setHours(h,m,0,0);time=true;s=s.replace(tm[0],' ');
  }else{
   const hr=s.match(/(?:^|\s)в\s+(\d{1,2})(?:\s*(?:час(?:а|ов)?|ч\.?))?(?=\s|$)/i);
   if(hr){
    const h=+hr[1];
    if(h>23)return {error:'Такого времени не бывает. Укажите, например, «в 15:00».'};
    date.setHours(h,0,0,0);time=true;s=s.replace(hr[0],' ');
   }
  }
  if(/(?:^|\s)послезавтра(?=\s|$)/i.test(s)){date.setDate(date.getDate()+2);s=s.replace(/(?:^|\s)послезавтра(?=\s|$)/i,' ')}
  else if(/(?:^|\s)завтра(?=\s|$)/i.test(s)){date.setDate(date.getDate()+1);s=s.replace(/(?:^|\s)завтра(?=\s|$)/i,' ')}
  else if(/(?:^|\s)сегодня(?=\s|$)/i.test(s))s=s.replace(/(?:^|\s)сегодня(?=\s|$)/i,' ');
 }
 if(!relative&&!time)return {error:'Укажите время, например «в 15:00» или «через час».'};
 if(date<=now)return {error:'Это время уже прошло. Укажите будущее время.'};
 // Remove every polite prefix, not just «Напомни» in «Напомни, мне, ...».
 while(/^(?:напомни(?:ть)?|пожалуйста|мне)(?=\s|$|[,;:])[\s,;:]*/i.test(s))s=s.replace(/^(?:напомни(?:ть)?|пожалуйста|мне)(?=\s|$|[,;:])[\s,;:]*/i,'');
 s=s.replace(/\s+/g,' ').trim();return {title:s||'Напоминание',at:date.toISOString()}
}
const NUMBER_KEY=KEY+'-counter';
let counter=tasks.reduce((max,t)=>Math.max(max,Number.isInteger(t.number)&&t.number>0?t.number:0),Number(localStorage.getItem(NUMBER_KEY))||0);
function nextNumber(){
  localStorage.setItem(NUMBER_KEY,String(++counter));
  return counter;
}
if(tasks.some(t=>!Number.isInteger(t.number)||t.number<1)){
  for(const t of tasks)if(!Number.isInteger(t.number)||t.number<1)t.number=nextNumber();
  save();
}
function saveSorted(){tasks.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));save()}
function addTask(title,at){
  const item={id:crypto.randomUUID(),number:nextNumber(),title,at,done:false};
  tasks.push(item);
  saveSorted();
  updateReminder(item);
  return item;
}
const numerals={один:1,одна:1,одну:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,семнадцать:17,восемнадцать:18,девятнадцать:19,двадцать:20,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90,сто:100};
function readNumber(text){
  if(/^\d+$/.test(text))return Number(text);
  const parts=text.split(' ').map(word=>numerals[word]);
  if(parts.length===1)return parts[0];
  if(parts.length===2&&parts[0]>=20&&parts[0]<100&&parts[1]<10)return parts[0]+parts[1];
}
function moveTask(command){
  let s=String(command||'').toLowerCase().replace(/ё/g,'е').replace(/[,.!?;:…]/g,' ').replace(/[№#]/g,' номер ').replace(/\s+/g,' ').trim();
  s=s.replace(/\s+/g,' ').replace(/(?:^|\s)пожалуйста(?=\s|$)/g,' ').trim().replace(/\s+/g,' ');
  // Only commands that explicitly mention a task are moves. «Перенеси встречу на 15:00» is a new task.
  const verb=s.match(/^(?:перенеси|перенести|перенесите|сдвинь|сдвинуть|передвинь|отложи) (?:мне )?(?:задачу|напоминание)(?= |$)/);
  if(!verb)return null;
  s=s.slice(verb[0].length).trim().replace(/^(?:под )?(?:номер(?:ом)? )?/,'');
  const match=s.match(/^(.+?)(?: (позже|позднее|вперед|раньше|назад|попозже))? на (?:([а-я\d ]+?) )?(секунд[уы]?|сек|минут[уы]?|мин|час(?:а|ов)?|ч|день|дня|дней)(?: (позже|позднее|вперед|раньше|назад|попозже))?$/);
  const example={error:'Скажите: «Перенеси задачу номер три на 23 минуты позже».'};
  if(!match)return example;
  const [,id,before,amount,unit,after]=match;
  const number=readNumber(id),n=amount?readNumber(amount):1;
  const direction=before||after;
  if(!number||!n||!direction||(before&&after))return example;
  const task=tasks.find(t=>t.number===number);
  if(!task)return {error:`Задача №${number} не найдена.`};
  if(task.done)return {error:`Задача №${number} уже выполнена.`};
  const seconds=unit.startsWith('с')?1:unit.startsWith('м')?60:unit.startsWith('ч')?3600:86400;
  const sign=['раньше','назад'].includes(direction)?-1:1;
  const date=new Date(Date.parse(task.at)+sign*n*seconds*1000);
  if(!Number.isFinite(date.getTime()))return example;
  if(date<=new Date())return {error:'Новое время уже прошло. Задача осталась без изменений.'};
  const oldAt=task.at;
  task.at=date.toISOString();task.notified=false;
  const oldId=task.pushId;task.pushId=null;
  saveSorted();
  updateReminder(task,Date.parse(oldAt)>Date.now()?oldId:null);
  return {task};
}
function render(){
 const box=$('#tasks');
 const upcoming=tasks.filter(t=>!t.done),finished=tasks.filter(t=>t.done);
 $('#count').textContent=upcoming.length?`${upcoming.length} ${plural(upcoming.length,['задача','задачи','задач'])}`:'';
 if(!tasks.length){box.innerHTML='<div class="empty">Пока задач нет.<br>Нажмите микрофон и скажите: «Позвонить через 30 секунд».</div>';return}
 box.replaceChildren();let prev='';
 for(const t of [...upcoming,...finished]){
   const d=new Date(t.at),group=dayLabel(d);
   if(group!==prev){const head=document.createElement('div');head.className='task-group';head.textContent=group;box.append(head);prev=group}
   const row=document.createElement('article');row.className='task'+(t.done?' done':'');
   row.innerHTML=`<div class="task-time"><strong>№${t.number}</strong><br>${timeLabel(d)}</div><div class="task-main"><div class="task-title"></div><div class="task-date">${dateLabel(d)}</div></div><div class="task-actions"><button class="small-btn toggle" title="${t.done?'Вернуть':'Выполнено'}">${t.done?'↶':'✓'}</button><button class="small-btn delete" title="Удалить">×</button></div>`;
   row.querySelector('.task-title').textContent=t.title;
   row.querySelector('.toggle').onclick=()=>{
     t.done=!t.done;
     if(t.done)cancelPush(t);else{t.notified=false;updateReminder(t)}
     save();
   };
   row.querySelector('.delete').onclick=()=>{cancelPush(t);tasks=tasks.filter(x=>x.id!==t.id);save()};
   box.append(row);
 }
}
function plural(n,w){const x=n%10,y=n%100;return w[(x===1&&y!==11)?0:(x>=2&&x<=4&&(y<12||y>14))?1:2]}
function show(msg,duration=3600){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),duration)}
const taskInput=$('#task-input'),voiceHint=$('#voice-hint');
function submitTask(text,voice=false){
  const move=moveTask(text.trim());
  const p=move||parseTask(text);
  if(p.error){voiceHint.textContent=p.error;show(p.error);return}
  const task=move?p.task:addTask(p.title,p.at);
  if(voice)lastAdded=text;else taskInput.value='';
  const d=new Date(task.at);
  voiceHint.textContent=`${move?'Перенесено':'Добавлено'}: №${task.number} · ${dayLabel(d)}, ${timeLabel(d)}`;
  show(voiceHint.textContent);
}
taskInput.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  if(session){stopVoice(session);return}
  if(lastAdded&&taskInput.value===lastAdded){taskInput.value='';lastAdded='';return}
  submitTask(taskInput.value);
});
taskInput.addEventListener('input',()=>{lastAdded=''});
const voiceButton=$('#voice-btn');
let session=null,lastAdded='';
function recording(on){
  voiceButton.classList.toggle('listening',on);
  voiceButton.setAttribute('aria-pressed',String(on));
  voiceButton.setAttribute('aria-label',on?'Остановить запись':'Сказать задачу');
}
function complete(s,message){
  if(session!==s)return;
  session=null;
  clearTimeout(s.timer);
  recording(false);
  voiceButton.disabled=false;
  s.release?.();
  if(!s.text){voiceHint.textContent=message||'Речь не распознана. Повторите фразу.';return}
  taskInput.value=s.text;
  submitTask(s.text,true);
}
// Warm disk storage only. Don't initialize ONNX while opening the task list.
const runtimeBase='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/';
const modelBase='https://huggingface.co/onnx-community/whisper-tiny/resolve/main/';
let warmup=null;
async function cacheVoiceFiles(){
  if(engine||session||document.hidden||!window.caches||warmup)return;
  const controller=warmup=new AbortController();
  // Ask iOS to keep the downloaded model instead of evicting it as temporary data.
  navigator.storage?.persist?.().catch(()=>{});
  try{
    for(const [key,base,files] of [
      ['assistant-runtime-3.8.1',runtimeBase,['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm']],
      ['transformers-cache',modelBase,['config.json','generation_config.json','preprocessor_config.json','tokenizer_config.json','tokenizer.json','onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx']]
    ]){
      const store=await caches.open(key);
      const cached=new Set((await store.keys()).map(r=>r.url));
      for(const file of files){
        if(controller.signal.aborted||document.hidden||session||engine)return;
        const url=base+file;
        if(cached.has(url))continue;
        const response=await fetch(url,{signal:controller.signal});
        if(response.status!==200)return;
        await store.put(url,response);
      }
    }
  }catch{/* Optional: the worker can fetch missing files on demand. */}
  finally{warmup=null}
}
// One model and one WASM heap per open app, with strictly sequential requests.
function whisperWorker(){
  let model;
  self.onmessage=async ({data:{samples,id}})=>{
    try{
      if(samples){
        const result=await model(samples,{language:'ru',task:'transcribe',max_new_tokens:64});
        self.postMessage({id,text:result.text.trim()});
        return;
      }
      // ORT 1.21 requests a 65536-page maximum even in single-threaded mode.
      // Limit only that shared allocation, only in this isolated worker.
      const Memory=WebAssembly.Memory;
      WebAssembly.Memory=class extends Memory{
        constructor(options){
          super(options.shared&&options.maximum===65536&&options.initial===256
            ? {...options,maximum:6144}:options);
        }
      };
      const base=runtimeBase;
      const cache=await self.caches?.open('assistant-runtime-3.8.1').catch(()=>null);
      const urls=[];
      async function asset(file){
        const url=base+file;
        if(!cache)return url;
        let response=await cache.match(url).catch(()=>null);
        if(!response){
          response=await fetch(url);
          if(!response.ok)throw Error(`HTTP ${response.status}: ${file}`);
          await cache.put(url,response.clone()).catch(()=>{});
        }
        const blobURL=URL.createObjectURL(await response.blob());
        urls.push(blobURL);
        return blobURL;
      }
      const {pipeline,env}=await import(await asset('transformers.min.js'));
      env.allowLocalModels=false;
      env.backends.onnx.wasm.numThreads=1;
      env.backends.onnx.wasm.wasmPaths={
        mjs:await asset('ort-wasm-simd-threaded.jsep.mjs'),
        wasm:await asset('ort-wasm-simd-threaded.jsep.wasm')
      };
      env.useBrowserCache=typeof caches!=='undefined';
      model=await pipeline('automatic-speech-recognition','onnx-community/whisper-tiny',{
        device:'wasm',dtype:'q8',session_options:{enableCpuMemArena:false,enableMemPattern:false}
      });
      urls.forEach(url=>URL.revokeObjectURL(url));
      WebAssembly.Memory=Memory;
      self.postMessage({ready:true});
    }catch(err){self.postMessage({error:String(err?.message||err).slice(0,120)})}
  };
}
const BUSY_KEY='assistant-whisper-busy-v38';
let engine=null,ready=false,loadTimer,serial=0;
function releaseModel(){
  clearTimeout(loadTimer);
  engine?.terminate();engine=null;ready=false;
  localStorage.removeItem(BUSY_KEY);
  voiceButton.disabled=false;
}
function voiceFailure(message){
  releaseModel();
  if(session)complete(session,message);else voiceHint.textContent=message;
  voiceButton.setAttribute('aria-label','Повторить загрузку Whisper Tiny');
}
function preload(){
  if(engine)return;
  localStorage.setItem(BUSY_KEY,'loading');
  let url;
  try{
    const source=new Blob([`const runtimeBase=${JSON.stringify(runtimeBase)};(${whisperWorker.toString()})();`],{type:'text/javascript'});
    url=URL.createObjectURL(source);
    engine=new Worker(url,{type:'module'});
  }catch{voiceFailure('Не удалось запустить Whisper Tiny. Нажмите микрофон для повтора.');return}
  finally{if(url)URL.revokeObjectURL(url)}
  const worker=engine;
  loadTimer=setTimeout(()=>voiceFailure('Загрузка прервана. Нажмите микрофон для повтора.'),120000);
  worker.onerror=e=>{if(engine===worker)voiceFailure('Whisper Tiny: '+(e.message||'сбой загрузки. Нажмите микрофон для повтора.'))};
  worker.onmessage=({data})=>{
    if(engine!==worker)return;
    if(data.error){
      voiceFailure(`Whisper Tiny · ${ready?'распознавание':'загрузка'}: ${data.error}. Нажмите микрофон для повтора.`);
      return;
    }
    localStorage.removeItem(BUSY_KEY);
    if(data.ready){
      clearTimeout(loadTimer);ready=true;
      if(session?.samples)sendSamples(session);
    }else if(session&&session.id===data.id){
      session.text=data.text;complete(session,'Whisper не распознал слова. Повторите фразу.');
    }
  };
  worker.postMessage({});
}
function sendSamples(s){
  if(session!==s||!s.samples)return;
  clearTimeout(s.timer);
  s.timer=setTimeout(()=>voiceFailure('Whisper не ответил. Повторите запись.'),60000);
  voiceHint.textContent='Распознаю речь…';
  localStorage.setItem(BUSY_KEY,'transcribing');
  const samples=s.samples;s.samples=null;
  try{engine.postMessage({samples,id:s.id},[samples.buffer])}
  catch{voiceFailure('Не удалось передать запись. Повторите попытку.')}
}
async function transcribe(s,blob){
  let stage='декодирование';
  try{
    const audio=await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer());
    const samples=audio.getChannelData(0).slice();
    if(session!==s)return;
    if(!samples.some(x=>Math.abs(x)>.003))return complete(s,'В записи тишина. Проверьте выбранный микрофон.');
    s.samples=samples;
    if(ready)sendSamples(s);
    else{
      clearTimeout(s.timer);
      voiceHint.textContent='Запись получена. Подготавливаю распознавание…';
    }
  }catch(err){
    if(session!==s)return;
    localStorage.removeItem(BUSY_KEY);
    complete(s,`Whisper Tiny · ${stage}: ${String(err?.message||err).slice(0,155)}`);
  }
}
let micStream=null;
async function acquireMic(){
  if(micStream?.getAudioTracks().some(t=>t.readyState==='live'&&!t.muted))return micStream;
  releaseMic();
  const stream=await navigator.mediaDevices.getUserMedia({audio:{noiseSuppression:false,echoCancellation:false,autoGainControl:false}});
  micStream=stream;
  for(const track of stream.getAudioTracks()){
    track.addEventListener('ended',()=>{if(micStream===stream)micStream=null},{once:true});
    track.addEventListener('mute',()=>{if(micStream===stream&&!session){stream.getTracks().forEach(t=>t.stop());micStream=null}},{once:true});
  }
  return stream;
}
function releaseMic(){
  const stream=micStream;micStream=null;
  stream?.getTracks().forEach(track=>track.stop());
}
async function listenLocal(s){
  try{
    // Reuse one permission and stream for all recordings in this app session.
    const stream=await acquireMic();
    if(session!==s)return;
    if(document.hidden)return complete(s,'Откройте помощник и нажмите микрофон снова.');
    s.release=null;
    const rec=new MediaRecorder(stream),chunks=[];
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    rec.onerror=()=>complete(s,'Ошибка записи микрофона.');
    rec.onstop=()=>{
      if(session!==s)return;
      recording(false);s.stopping=true;voiceButton.disabled=true;
      clearTimeout(s.timer);
      s.timer=setTimeout(()=>voiceFailure('Whisper не ответил. Нажмите микрофон для перезапуска.'),60000);
      if(!chunks.length)return complete(s,'Запись пустая. Повторите фразу.');
      const blob=new Blob(chunks,{type:rec.mimeType});
      chunks.length=0;s.release=null;s.stop=null;
      transcribe(s,blob);
    };
    s.stop=()=>{s.timer=setTimeout(()=>complete(s,'Не удалось завершить запись.'),5000);rec.stop()};
    rec.start();
    recording(true);
    voiceHint.textContent='Идёт запись. Нажмите микрофон ещё раз для распознавания.';
    clearTimeout(s.timer);s.timer=setTimeout(()=>stopVoice(s),20000);
    // Start only once the recorder has the microphone, in parallel with speech.
    preload();
  }catch(err){complete(s,'Микрофон: '+err.name+'. Проверьте разрешение на запись.')}
}
function stopVoice(s){
  if(session!==s||s.stopping)return;
  clearTimeout(s.timer);s.stopping=true;recording(false);
  voiceHint.textContent='Обрабатываю запись…';
  if(!s.stop)return complete(s,'Запись отменена.');
  try{s.stop()}catch{complete(s,'Не удалось завершить запись.')}
}
voiceButton.onclick=()=>{
  if(session)return stopVoice(session);
  warmup?.abort();
  const s=session={text:'',stopping:false,id:++serial};
  lastAdded='';
  voiceHint.textContent='Включаю микрофон…';
  s.timer=setTimeout(()=>stopVoice(s),25000);
  listenLocal(s);
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)warmup?.abort();
  if(document.hidden&&session?.stop&&!session.stopping){session.text='';complete(session,'Запись прервана.')}
});
window.addEventListener('pagehide',event=>{
  warmup?.abort();
  if(session)complete(session,'Запись прервана.');
  releaseMic();
  if(!event.persisted||!ready||localStorage.getItem(BUSY_KEY))releaseModel();
});
const notifyButton=$('#notify-btn'),REMINDER_KEY='my-assistant-reminders-enabled';let remindersEnabled=localStorage.getItem(REMINDER_KEY)==='true';
function paintReminderSwitch(){notifyButton.setAttribute('aria-checked',String(remindersEnabled));notifyButton.setAttribute('aria-label',remindersEnabled?'Напоминания включены':'Напоминания выключены')}
paintReminderSwitch();
notifyButton.onclick=async()=>{
  const turnOn=!remindersEnabled;
  notifyButton.disabled=true;
  try{
  if(turnOn){
    const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const isInstalled=!!navigator.standalone||window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches;
    if(isIOS&&!isInstalled){show('Для push откройте помощник с иконки на экране «Домой».',7000);return}
    if(!oneSignalReady||!oneSignal||!hasPushEndpoint()){reportPushStatus();return}
    if(!oneSignal.Notifications.permission)await oneSignal.Notifications.requestPermission();
    if(oneSignal.Notifications.permission&&!oneSignal.User.PushSubscription.optedIn)await oneSignal.User.PushSubscription.optIn();
    if(!oneSignal.Notifications.permission){show('Разрешите уведомления в настройках iPhone.',6000);return}
  }
  remindersEnabled=turnOn;
  localStorage.setItem(REMINDER_KEY,String(remindersEnabled));
  paintReminderSwitch();
  if(remindersEnabled){
    const pushAllowed=(oneSignal&&oneSignal.Notifications.permission)||('Notification'in window&&Notification.permission==='granted');
    if(!hasPushEndpoint())show('Напоминания включены в приложении. Для push при заблокированном телефоне впишите адрес сервера в push-config.js.',6500);
    else if(pushAllowed){show('Напоминания включены. Проверяю push…',3000);setTimeout(reportPushStatus,1500)}
    else show('Напоминания включены в приложении. Разрешите уведомления, чтобы получать push на заблокированный экран.',6500);
    syncPendingPushes();
  }else{
    const hadPush=tasks.some(t=>t.pushId);
    tasks.forEach(t=>{if(t.pushId)cancelPush(t)});
    if(hadPush)save();
    show('Напоминания выключены.');
  }
  }catch{show('Не удалось переключить уведомления. Повторите попытку.',6000)}
  finally{notifyButton.disabled=false}
};
$('#today-label').textContent=dateLabel(new Date());render();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(r=>{swRegistration=r}).catch(()=>{});
setInterval(()=>{if(!remindersEnabled)return;const now=Date.now();for(const t of tasks){if(!t.done&&!t.notified&&new Date(t.at).getTime()<=now){t.notified=true;save();const reminderText='⏰ Напоминание: '+t.title;if(!t.pushId&&'Notification'in window&&Notification.permission==='granted'&&swRegistration&&'showNotification'in swRegistration)swRegistration.showNotification('Напоминание',{body:t.title,tag:t.id}).catch(()=>show(reminderText,10000));else show(reminderText,10000)}}},1000);
// --- Push-уведомления через OneSignal и серверный планировщик ---
const PUSH_USER_KEY='my-assistant-push-user';
let pushUserId=localStorage.getItem(PUSH_USER_KEY);
if(!pushUserId){pushUserId='assistant-'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));localStorage.setItem(PUSH_USER_KEY,pushUserId)}
const pushConfig=window.ASSISTANT_PUSH||{};
let oneSignal=null,oneSignalReady=false,oneSignalError='';
function hasPushEndpoint(){return /^https:\/\//.test(pushConfig.endpoint||'')}
function cancelPush(task){
  const id=task.pushId;task.pushId=null;
  if(id)removePush(id).then(ok=>{if(!ok)show('Не удалось отменить старое уведомление.',6500)});
}
async function removePush(id){
  try{
    const res=await fetch(pushConfig.endpoint.replace(/\/$/,'')+'/cancel',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
    return res.ok&&(await res.json()).ok===true;
  }catch{return false}
}
async function updateReminder(task,oldId){
  const cancelled=oldId?removePush(oldId):true;
  const result=await schedulePush(task);
  if(!await cancelled)show('Старый push может прийти.'+(result.error?' Новый push не запланирован.':''),7500);
  else if(result.error)show(`№${task.number}: push не запланирован — ${result.error}`,6500);
  else if(result.ok)show(`Push для №${task.number} запланирован на ${timeLabel(new Date(task.at))}.`);
  else if(remindersEnabled&&(!oneSignalReady||!pushSubscribed())&&!task.pushId)show('Задача сохранена. Жду подключения push.');
}
const pendingPush=new WeakMap();
async function schedulePush(task){
  if(!remindersEnabled||task.done||task.pushId||!tasks.includes(task)||!hasPushEndpoint()||!oneSignalReady||!pushSubscribed())return {skipped:true};
  if(new Date(task.at).getTime()<=Date.now()+2000)return {skipped:true};
  if(pendingPush.get(task)?.at===task.at)return {skipped:true};
  const request={at:task.at};
  pendingPush.set(task,request);
  try{
    const res=await fetch(pushConfig.endpoint.replace(/\/$/,'')+'/schedule',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({taskId:task.id,externalId:pushUserId,title:task.title,at:task.at})});
    const data=await res.json().catch(()=>({}));
    if(pendingPush.get(task)!==request||task.at!==request.at||task.done||!tasks.includes(task)||!remindersEnabled){
      if(data.id&&!await removePush(data.id))show('Старый push может прийти.',6500);
      return {skipped:true};
    }
    if(!res.ok||!data.id)return {error:data.error||'сервер не принял задачу'};
    task.pushId=data.id;
    save();
    return {ok:true};
  }catch{return {error:'нет связи с сервером push'}}
  finally{if(pendingPush.get(task)===request)pendingPush.delete(task)}
}
function pushSubscribed(){try{return !!oneSignal?.User?.PushSubscription?.id}catch{return false}}
function waitForPushSubscription(timeout=10000){
  return new Promise(resolve=>{
    const started=Date.now();
    const check=()=>{
      let id='';
      try{id=oneSignal?.User?.PushSubscription?.id||''}catch{}
      if(id||Date.now()-started>=timeout)return resolve(!!id);
      setTimeout(check,250);
    };
    check();
  });
}
let syncingPushes=false;
async function syncPendingPushes(){
  if(syncingPushes||!remindersEnabled||!oneSignalReady||!hasPushEndpoint())return;
  syncingPushes=true;
  try{
    // On first launch the push token appears later than login().
    await waitForPushSubscription();
    if(!remindersEnabled)return;
    let scheduled=0,failed=0,lastError='';
    for(const t of tasks){
      if(t.done||t.pushId||new Date(t.at).getTime()<=Date.now()+2000)continue;
      const r=await schedulePush(t);
      if(r.ok)scheduled++;else if(r.error){failed++;lastError=r.error}
    }
    if(scheduled||failed)save();
    if(failed)show('Push не запланирован для '+failed+' задач: '+lastError,7000);
    else if(scheduled)show('Push-напоминания запланированы: '+scheduled+'.',4500);
  }finally{syncingPushes=false}
}
async function reportPushStatus(){
  if(oneSignalError){show('Push-сервис не подключился: '+oneSignalError,7000);return}
  if(!oneSignal){show('Push-сервис ещё загружается. Подождите пару секунд и включите снова.',6000);return}
  if(!remindersEnabled)return;
  let subId='';
  try{subId=(oneSignal.User&&oneSignal.User.PushSubscription)?(oneSignal.User.PushSubscription.id||''):''}catch{}
  let perm=false;
  try{perm=!!(oneSignal.Notifications&&oneSignal.Notifications.permission)}catch{}
  if(!subId&&perm)subId=await waitForPushSubscription(5000)?oneSignal.User.PushSubscription.id:'';
  if(!remindersEnabled)return;
  if(subId&&perm&&oneSignal.User.PushSubscription.optedIn)show('Push подключены: устройство подписано.',5000);
  else if(perm)show('Разрешение есть, но подписка не создана. Убедитесь, что приложение открыто с иконки «Домой» (нужен iOS 16.4+).',7000);
  else show('Разрешение на уведомления не получено. Разрешите их в настройках iPhone и включите снова.',7000);
}
if(pushConfig.appId){
  window.OneSignalDeferred=window.OneSignalDeferred||[];
  window.OneSignalDeferred.push(async OneSignal=>{
    try{
      await OneSignal.init({appId:pushConfig.appId});
      await OneSignal.login(pushUserId);
      oneSignal=OneSignal;
      oneSignalReady=true;
      if(remindersEnabled)syncPendingPushes();
    }catch(e){console.warn('OneSignal init:',e);oneSignalError=e&&e.message?e.message:String(e)}
  });
}
voiceHint.textContent='Нажмите микрофон, скажите задачу и нажмите ещё раз.';
if(navigator.standalone||matchMedia('(display-mode: standalone)').matches){
  setTimeout(cacheVoiceFiles,1500);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&!engine)setTimeout(cacheVoiceFiles,1500);
  });
}

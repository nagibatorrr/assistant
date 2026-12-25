const KEY='my-assistant-tasks-v1';
let tasks=load();let toastTimer;let swRegistration=null;
const $=s=>document.querySelector(s);
function load(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}}
function save(){localStorage.setItem(KEY,JSON.stringify(tasks));render()}
function dateLabel(d){return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(d)}
function timeLabel(d){return new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'}).format(d)}
function dayLabel(d){const now=new Date(),tom=new Date();tom.setDate(now.getDate()+1);const key=x=>x.toDateString();return key(d)===key(now)?'Сегодня':key(d)===key(tom)?'Завтра':dateLabel(d)}
function parseTask(text){
 let s=text.trim().replace(/[.!?…]+$/,'').replace(/через\s+тридцать(?=\s+(?:сек|мин))/gi,'через 30').replace(/через\s+двадцать(?=\s+(?:сек|мин))/gi,'через 20'),now=new Date(),date=new Date(now),time=null,relative=false;
 const numbers={один:1,одна:1,одну:1,одного:1,два:2,две:2,двух:2,три:3,трёх:3,три:3,четыре:4,четырёх:4,пять:5,пяти:5,шесть:6,шести:6,семь:7,семи:7,восемь:8,восьми:8,девять:9,девяти:9,десять:10,десяти:10};
 const amount=v=>/^\d+$/.test(v)?Number(v):numbers[v]||0;
 const units='секунд(?:у|ы|а)?|сек\.?|минут(?:у|ы|а)?|мин\.?|час(?:а|ов)?|ч\.?|день|дня|дней';
 const amountPattern='(?:\\d+|один|одна|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)';
 const secondsRel=s.match(/(?:^|\s)через\s+(\d+|один|одна|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)\s*секунд(?:у|ы|а)?(?=\s|$)/i);
 if(secondsRel){const n=amount(secondsRel[1]);if(n>0){date=new Date(now.getTime()+n*1000);relative=true;s=s.replace(secondsRel[0],' ')}}
 const rel=relative?null:s.match(new RegExp('(?:^|\\s)через\\s+(полминуты|полчаса|полтора\\s+часа|(?:(?:'+amountPattern+')\\s*)?(?:'+units+')(?:\\s+и?\\s*(?:(?:'+amountPattern+')\\s*)?(?:'+units+'))?)','i'));
 if(rel){let total=0;const phrase=rel[1].toLowerCase();if(phrase==='полминуты')total=.5;else if(phrase==='полчаса')total=30;else if(phrase.startsWith('полтора'))total=90;else{const piecePattern=new RegExp('(?:(\\d+|[а-яё]+)\\s*)?('+units+')','gi'),pieces=[...phrase.matchAll(piecePattern)];for(const piece of pieces){const n=piece[1]?amount(piece[1]):1,u=piece[2].toLowerCase();total+=n*(/^сек/.test(u)?1/60:/^мин/.test(u)?1:/^(?:день|дня|дней)$/.test(u)?1440:60)}}if(total>0){date=new Date(now.getTime()+total*60000);relative=true;s=s.replace(rel[0],' ')}}
 if(!relative){const tm=s.match(/(?:в\s*)?(\d{1,2})[:.](\d{2})/);if(tm){date.setHours(+tm[1],+tm[2],0,0);time=tm[0];s=s.replace(tm[0],' ')}else{const hr=s.match(/\bв\s+(\d{1,2})\s*(?:час(?:а|ов)?|ч\.?)(?!\w)/i);if(hr){date.setHours(+hr[1],0,0,0);time=hr[0];s=s.replace(hr[0],' ')}}
  if(/(?:^|\s)послезавтра(?=\s|$)/i.test(s)){date.setDate(date.getDate()+2);s=s.replace(/(?:^|\s)послезавтра(?=\s|$)/i,' ')}else if(/(?:^|\s)завтра(?=\s|$)/i.test(s)){date.setDate(date.getDate()+1);s=s.replace(/(?:^|\s)завтра(?=\s|$)/i,' ')}else if(/(?:^|\s)сегодня(?=\s|$)/i.test(s))s=s.replace(/(?:^|\s)сегодня(?=\s|$)/i,' ')}
 if(!relative&&!time)return {error:'Укажите время, например «в 15:00» или «через час».'};if(date<=now)return {error:'Это время уже прошло. Укажите будущее время.'};s=s.replace(/^\s*(напомни(?:ть)?|пожалуйста|мне)\s*/i,'').replace(/\s+/g,' ').trim();return {title:s||'Напоминание',at:date.toISOString()}
}
function conflicts(candidate,skip){const start=new Date(candidate.at).getTime(),end=start+30*60000;return tasks.filter(t=>t.id!==skip&&!t.done).filter(t=>{const a=new Date(t.at).getTime();return start<a+30*60000&&a<end})}
function addTask(title,at){const item={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),title,at,done:false};const overlaps=conflicts(item);tasks.push(item);tasks.sort((a,b)=>new Date(a.at)-new Date(b.at));save();if(overlaps.length)show('Задача добавлена. Внимание: это время пересекается с «'+overlaps[0].title+'».');else show('Задача добавлена.');if(remindersEnabled&&new Date(item.at).getTime()>Date.now()+2000){if(!hasPushEndpoint())show('Задача добавлена. Push не настроен: укажите адрес сервера в push-config.js.',6000);else if(oneSignalReady)schedulePush(item).then(r=>{if(r.ok){save();show('Push-напоминание запланировано.',4000)}else if(r.error)show('Задача добавлена, но push не запланирован: '+r.error,6500)})}}
function render(){
 const box=$('#tasks');
 const upcoming=tasks.filter(t=>!t.done),finished=tasks.filter(t=>t.done);
 $('#count').textContent=upcoming.length?`${upcoming.length} ${plural(upcoming.length,['задача','задачи','задач'])}`:'';
 if(!tasks.length){box.innerHTML='<div class="empty">Пока задач нет.<br>Нажмите микрофон и скажите: «Позвонить через 30 секунд».</div>';return}
 const ordered=[...upcoming,...finished];box.innerHTML='';let prev='';for(const t of ordered){const d=new Date(t.at),group=dayLabel(d);if(group!==prev){const head=document.createElement('div');head.className='task-group';head.textContent=group;box.append(head);prev=group}const conflictsHere=t.done?[]:conflicts(t,t.id);if(conflictsHere.length){const warning=document.createElement('div');warning.className='conflict';warning.textContent=`Пересечение по времени: «${t.title}» совпадает с «${conflictsHere[0].title}».`;box.append(warning)}const row=document.createElement('article');row.className='task'+(t.done?' done':'');row.innerHTML=`<div class="task-time">${timeLabel(d)}</div><div class="task-main"><div class="task-title"></div><div class="task-date">${dateLabel(d)}</div></div><div class="task-actions"><button class="small-btn toggle" title="${t.done?'Вернуть':'Выполнено'}">${t.done?'↶':'✓'}</button><button class="small-btn delete" title="Удалить">×</button></div>`;row.querySelector('.task-title').textContent=t.title;row.querySelector('.toggle').onclick=()=>{if(t.done){t.done=false;t.notified=false;save();if(remindersEnabled&&new Date(t.at).getTime()>Date.now())schedulePush(t).then(r=>{if(r.ok)save()})}else{t.done=true;if(t.pushId)cancelPush(t);save()}};row.querySelector('.delete').onclick=()=>{if(t.pushId)cancelPush(t);tasks=tasks.filter(x=>x.id!==t.id);save()};box.append(row)}}
function plural(n,w){const x=n%10,y=n%100;return w[(x===1&&y!==11)?0:(x>=2&&x<=4&&(y<12||y>14))?1:2]}
function show(msg,duration=3600){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),duration)}
const taskInput=$('#task-input'),voiceHint=$('#voice-hint');
function submitTask(text){const t=(text||'').trim();if(!t){show('Введите задачу и время.');return}const p=parseTask(t);if(p.error){show(p.error);return}addTask(p.title,p.at);if(taskInput)taskInput.value='';if(voiceHint)voiceHint.textContent='Добавлено: '+p.title;}
taskInput.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  if(session){stopVoice(session);return}
  if(lastAdded&&taskInput.value===lastAdded){taskInput.value='';lastAdded='';return}
  submitTask(taskInput.value);
});
taskInput.addEventListener('input',()=>{lastAdded=''});
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const voiceButton=$('#voice-btn');
const modeButton=$('#voice-mode');
let localVoice=!SpeechRecognition||localStorage.getItem('voice-mode')==='whisper';
let session=null,modelPromise=null,lastAdded='';
function paintMode(){
  if(modeButton)modeButton.textContent='Распознавание: '+(localVoice?'Whisper Tiny':'Safari');
}
paintMode();
if(modeButton)modeButton.onclick=()=>{
  if(!SpeechRecognition)return;
  localVoice=!localVoice;
  localStorage.setItem('voice-mode',localVoice?'whisper':'safari');
  paintMode();
  voiceHint.textContent=localVoice?'Нажмите микрофон и говорите. Первая загрузка — около 50 МБ.':'Нажмите микрофон и говорите.';
};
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
  if(modeButton)modeButton.disabled=false;
  s.release?.();
  if(!s.text){voiceHint.textContent=message||'Нет текста. Попробуйте другой режим под полем ввода.';return}
  taskInput.value=s.text;
  const parsed=parseTask(s.text);
  if(parsed.error){voiceHint.textContent=parsed.error;return}
  lastAdded=s.text;
  addTask(parsed.title,parsed.at);
  voiceHint.textContent='Добавлено: '+parsed.title+' · '+timeLabel(new Date(parsed.at));
}
function listenSafari(s){
  const rec=new SpeechRecognition();
  rec.lang='ru-RU';rec.continuous=false;rec.interimResults=true;
  s.release=()=>{try{rec.abort()}catch{}};
  s.stop=()=>{
    s.timer=setTimeout(()=>complete(s,'Safari не вернул текст. Нажмите «Распознавание: Safari» и повторите.'),5000);
    rec.stop();
  };
  rec.onstart=()=>{if(session===s&&!s.stopping)voiceHint.textContent='Слушаю… Для остановки нажмите ещё раз.'};
  rec.onresult=e=>{
    if(session!==s)return;
    const parts=Array.from(e.results);
    const text=parts.map(p=>p[0]?.transcript||'').join(' ').trim();
    if(!text)return;
    taskInput.value=s.text=text;
    taskInput.scrollLeft=taskInput.scrollWidth;
    if(parts.every(p=>p.isFinal))complete(s);
  };
  rec.onerror=e=>complete(s,e.error==='not-allowed'?'Нет разрешения на распознавание речи.':`Safari: ${e.error}. Выберите Whisper под полем и повторите.`);
  rec.onend=()=>complete(s,'Safari завершил запись без текста. Выберите Whisper под полем и повторите.');
  rec.start();
}
async function loadWhisper(){
  const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
  env.allowLocalModels=false;
  env.backends.onnx.wasm.numThreads=1;
  return pipeline('automatic-speech-recognition','onnx-community/whisper-tiny',{
    device:'wasm',dtype:'q8',session_options:{enableCpuMemArena:false,enableMemPattern:false}
  });
}
async function transcribe(s,blob){
  let stage='декодирование';
  try{
    const audio=await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer());
    const samples=audio.getChannelData(0);
    if(session!==s)return;
    if(!samples.some(x=>Math.abs(x)>.003))return complete(s,'В записи тишина. Проверьте выбранный микрофон.');
    stage='загрузка';
    voiceHint.textContent='Загружаю Whisper Tiny… При первом запуске около 50 МБ.';
    modelPromise??=loadWhisper().catch(err=>{modelPromise=null;throw err});
    const model=await modelPromise;
    if(session!==s)return;
    voiceHint.textContent='Распознаю речь на устройстве…';
    stage='распознавание';
    const result=await model(samples,{language:'ru',task:'transcribe',max_new_tokens:64});
    s.text=result.text.trim();
    complete(s,'Whisper не распознал слова. Повторите фразу.');
  }catch(err){
    if(stage==='распознавание'&&session===s){
      const failed=modelPromise;modelPromise=null;
      failed?.then(model=>model.dispose()).catch(()=>{});
    }
    complete(s,`Whisper Tiny · ${stage}: ${String(err?.message||err).slice(0,155)}`);
  }
}
async function listenLocal(s){
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:{noiseSuppression:false,echoCancellation:false,autoGainControl:false}});
    const release=()=>stream.getTracks().forEach(track=>track.stop());
    if(session!==s)return release();
    s.release=release;
    const rec=new MediaRecorder(stream),chunks=[];
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    rec.onerror=()=>complete(s,'Ошибка записи микрофона.');
    rec.onstop=()=>{
      release();
      if(session!==s)return;
      recording(false);s.stopping=true;
      clearTimeout(s.timer);
      s.timer=setTimeout(()=>complete(s,'Whisper не ответил за две минуты.'),120000);
      if(!chunks.length)return complete(s,'Запись пустая. Повторите фразу.');
      transcribe(s,new Blob(chunks,{type:rec.mimeType}));
    };
    s.stop=()=>{s.timer=setTimeout(()=>complete(s,'Не удалось завершить запись.'),5000);rec.stop()};
    rec.start();
    voiceHint.textContent='Идёт запись. Нажмите микрофон ещё раз для распознавания.';
    clearTimeout(s.timer);s.timer=setTimeout(()=>stopVoice(s),20000);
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
  const s=session={text:'',stopping:false};
  lastAdded='';recording(true);
  if(modeButton)modeButton.disabled=true;
  voiceHint.textContent='Включаю микрофон…';
  s.timer=setTimeout(()=>stopVoice(s),25000);
  try{if(localVoice)listenLocal(s);else listenSafari(s)}catch(err){complete(s,'Ошибка микрофона: '+err.name)}
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&session&&!session.stopping){session.text='';complete(session,'Запись прервана.')}
});
const notifyButton=$('#notify-btn'),REMINDER_KEY='my-assistant-reminders-enabled';let remindersEnabled=localStorage.getItem(REMINDER_KEY)!=='false';
function paintReminderSwitch(){notifyButton.setAttribute('aria-checked',String(remindersEnabled));notifyButton.setAttribute('aria-label',remindersEnabled?'Напоминания включены':'Напоминания выключены')}
paintReminderSwitch();
notifyButton.onclick=async()=>{
  const turnOn=!remindersEnabled;
  if(turnOn){
    const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const isInstalled=!!navigator.standalone||window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches;
    if(isIOS&&!isInstalled){show('Для push откройте помощник с иконки на экране «Домой», затем включите тумблер.',7000)}
    else if(oneSignalReady&&oneSignal){
      try{await oneSignal.Notifications.requestPermission()}catch{}
    }else if('Notification'in window&&Notification.permission==='default'){
      try{await Notification.requestPermission()}catch{}
    }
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
async function cancelPush(task){
  const id=task.pushId;
  if(!id)return;
  task.pushId=null;
  if(!hasPushEndpoint())return;
  try{await fetch(pushConfig.endpoint.replace(/\/$/,'')+'/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})})}catch{}
}
async function schedulePush(task){
  if(!remindersEnabled||task.done||task.pushId||!hasPushEndpoint()||!oneSignalReady)return {skipped:true};
  if(new Date(task.at).getTime()<=Date.now()+2000)return {skipped:true};
  try{
    const res=await fetch(pushConfig.endpoint.replace(/\/$/,'')+'/schedule',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({taskId:task.id,externalId:pushUserId,title:task.title,at:task.at})});
    const data=await res.json().catch(()=>({}));
    if(!res.ok||!data.id)return {error:data.error||'сервер не принял задачу'};
    task.pushId=data.id;
    return {ok:true};
  }catch{return {error:'нет связи с сервером push'}}
}
let syncingPushes=false;
async function syncPendingPushes(){
  if(syncingPushes||!remindersEnabled||!oneSignalReady||!hasPushEndpoint())return;
  syncingPushes=true;
  let scheduled=0,failed=0,lastError='';
  for(const t of tasks){
    if(t.done||t.pushId||new Date(t.at).getTime()<=Date.now()+2000)continue;
    const r=await schedulePush(t);
    if(r.ok)scheduled++;else if(r.error){failed++;lastError=r.error}
  }
  syncingPushes=false;
  if(scheduled||failed)save();
  if(failed)show('Push не запланирован для '+failed+' задач: '+lastError,7000);
  else if(scheduled)show('Push-напоминания запланированы: '+scheduled+'.',4500);
}
function reportPushStatus(){
  if(oneSignalError){show('Push-сервис не подключился: '+oneSignalError,7000);return}
  if(!oneSignal){show('Push-сервис ещё загружается. Подождите пару секунд и включите снова.',6000);return}
  let subId='';
  try{subId=(oneSignal.User&&oneSignal.User.PushSubscription)?(oneSignal.User.PushSubscription.id||''):''}catch{}
  let perm=false;
  try{perm=!!(oneSignal.Notifications&&oneSignal.Notifications.permission)}catch{}
  if(subId)show('Push подключены: устройство подписано.',5000);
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

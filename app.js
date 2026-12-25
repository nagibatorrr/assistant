const KEY='my-assistant-tasks-v1';
let tasks=load();let toastTimer;let swRegistration=null;
const $=s=>document.querySelector(s);
function load(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}}
function save(){localStorage.setItem(KEY,JSON.stringify(tasks));render()}
function dateLabel(d){return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(d)}
function timeLabel(d){return new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'}).format(d)}
function dayLabel(d){const now=new Date(),tom=new Date();tom.setDate(now.getDate()+1);const key=x=>x.toDateString();return key(d)===key(now)?'Сегодня':key(d)===key(tom)?'Завтра':dateLabel(d)}
function parseTask(text){
 let s=text.trim(),now=new Date(),date=new Date(now),time=null,relative=false;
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
function render(){const box=$('#tasks');const upcoming=tasks.filter(t=>!t.done),finished=tasks.filter(t=>t.done);$('#count').textContent=upcoming.length?`${upcoming.length} ${plural(upcoming.length,['задача','задачи','задач'])}`:'';if(!tasks.length){box.innerHTML='<div class="empty">Пока задач нет.<br>Удерживайте микрофон внизу и скажите первую задачу.</div>';return}const ordered=[...upcoming,...finished];box.innerHTML='';let prev='';for(const t of ordered){const d=new Date(t.at),group=dayLabel(d);if(group!==prev){const head=document.createElement('div');head.className='task-group';head.textContent=group;box.append(head);prev=group}const conflictsHere=t.done?[]:conflicts(t,t.id);if(conflictsHere.length){const warning=document.createElement('div');warning.className='conflict';warning.textContent=`Пересечение по времени: «${t.title}» совпадает с «${conflictsHere[0].title}».`;box.append(warning)}const row=document.createElement('article');row.className='task'+(t.done?' done':'');row.innerHTML=`<div class="task-time">${timeLabel(d)}</div><div class="task-main"><div class="task-title"></div><div class="task-date">${dateLabel(d)}</div></div><div class="task-actions"><button class="small-btn toggle" title="${t.done?'Вернуть':'Выполнено'}">${t.done?'↶':'✓'}</button><button class="small-btn delete" title="Удалить">×</button></div>`;row.querySelector('.task-title').textContent=t.title;row.querySelector('.toggle').onclick=()=>{if(t.done){t.done=false;t.notified=false;save();if(remindersEnabled&&new Date(t.at).getTime()>Date.now())schedulePush(t).then(r=>{if(r.ok)save()})}else{t.done=true;if(t.pushId)cancelPush(t);save()}};row.querySelector('.delete').onclick=()=>{if(t.pushId)cancelPush(t);tasks=tasks.filter(x=>x.id!==t.id);save()};box.append(row)}}
function plural(n,w){const x=n%10,y=n%100;return w[(x===1&&y!==11)?0:(x>=2&&x<=4&&(y<12||y>14))?1:2]}
function show(msg,duration=3600){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),duration)}
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;let recognition=null,voiceHandled=false,finalTranscript='',stopRequested=false;
const voiceButton=$('#voice-btn'),voiceHint=$('#voice-hint');
function handleVoiceText(spoken){if(voiceHandled||!spoken.trim())return;voiceHandled=true;const parsed=parseTask(spoken.trim());if(parsed.error){voiceHint.textContent=`Распознано: ${spoken}`;show(`Не удалось создать задачу: «${spoken}». ${parsed.error}`)}else{addTask(parsed.title,parsed.at);voiceHint.textContent=`Добавлено: ${parsed.title}`}}
function startListening(){if(recognition)return;if(!SpeechRecognition){show('Распознавание речи недоступно в этом браузере. Попробуйте открыть приложение с иконки на экране Домой.');return}voiceHandled=false;finalTranscript='';stopRequested=false;let latestTranscript='';recognition=new SpeechRecognition();recognition.lang='ru-RU';recognition.interimResults=true;recognition.maxAlternatives=1;recognition.onstart=()=>{voiceButton.classList.add('listening');voiceHint.textContent='Слушаю… отпустите кнопку, чтобы закончить';navigator.vibrate?.(20)};recognition.onresult=e=>{let current='',final='';for(let i=0;i<e.results.length;i++){const words=e.results[i][0].transcript;if(e.results[i].isFinal)final+=words+' ';current+=words+' '}latestTranscript=current.trim();if(final.trim())finalTranscript=final.trim();if(latestTranscript)voiceHint.textContent=`Слышу: ${latestTranscript}`};recognition.onerror=e=>{if(stopRequested&&(e.error==='aborted'||e.error==='no-speech'))return;voiceHint.textContent='Не удалось распознать речь. Попробуйте ещё раз';show(e.error==='not-allowed'?'Разрешите доступ к микрофону в настройках iPhone.':`Ошибка распознавания: ${e.error}`)};recognition.onend=()=>{const spoken=finalTranscript||latestTranscript;if(spoken)handleVoiceText(spoken);else if(voiceHint.textContent.startsWith('Слушаю')||voiceHint.textContent==='Обрабатываю запись…'){voiceHint.textContent='Речь не распознана — удерживайте микрофон и скажите всю фразу';show('Safari не распознал речь. Удерживайте микрофон, пока говорите, и отпустите после окончания фразы.')}voiceButton.classList.remove('listening');recognition=null;stopRequested=false};try{recognition.start()}catch{recognition=null;voiceButton.classList.remove('listening');show('Не удалось включить микрофон. Попробуйте ещё раз.')}}
function stopListening(){if(!recognition)return;voiceButton.classList.remove('listening');stopRequested=true;if(voiceHint.textContent.startsWith('Слушаю'))voiceHint.textContent='Обрабатываю запись…';try{recognition.stop()}catch{recognition=null;stopRequested=false;voiceHint.textContent='Нажмите и удерживайте микрофон, чтобы сказать задачу'}}
voiceButton.addEventListener('pointerdown',e=>{e.preventDefault();startListening()});
window.addEventListener('pointerup',stopListening,{passive:true});
window.addEventListener('pointercancel',stopListening,{passive:true});
voiceButton.addEventListener('touchstart',e=>{e.preventDefault();startListening()},{passive:false});
window.addEventListener('touchend',stopListening,{passive:true});
window.addEventListener('touchcancel',stopListening,{passive:true});
voiceButton.addEventListener('contextmenu',e=>e.preventDefault());
voiceButton.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();startListening()}});voiceButton.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();stopListening()}});
const notifyButton=$('#notify-btn'),REMINDER_KEY='my-assistant-reminders-enabled';let remindersEnabled=localStorage.getItem(REMINDER_KEY)!=='false';
function paintReminderSwitch(){notifyButton.setAttribute('aria-checked',String(remindersEnabled));notifyButton.setAttribute('aria-label',remindersEnabled?'Напоминания включены':'Напоминания выключены')}
paintReminderSwitch();
notifyButton.onclick=async()=>{
  const turnOn=!remindersEnabled;
  if(turnOn){
    if(oneSignalReady&&oneSignal){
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
    else if(pushAllowed)show('Напоминания включены. Push придут, даже если телефон заблокирован.',4500);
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
let oneSignal=null,oneSignalReady=false;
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
if(pushConfig.appId){
  window.OneSignalDeferred=window.OneSignalDeferred||[];
  window.OneSignalDeferred.push(async OneSignal=>{
    try{
      await OneSignal.init({appId:pushConfig.appId,serviceWorkerPath:pushConfig.workerPath||'/assistant/push/onesignal/OneSignalSDKWorker.js',serviceWorkerParam:{scope:pushConfig.workerScope||'/assistant/push/onesignal/'}});
      await OneSignal.login(pushUserId);
      oneSignal=OneSignal;
      oneSignalReady=true;
      if(remindersEnabled)syncPendingPushes();
    }catch(e){console.warn('OneSignal init:',e)}
  });
}

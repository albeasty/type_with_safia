import {DEFAULTS,STAGES,ALPHABET,sanitizeSettings,buildQueue,nextInput,accuracy,visiblePart,cleanHistory} from './engine.mjs';
const $=id=>document.getElementById(id);
let audioContext;
const SETTINGS_KEY='ladno.settings.v1',HISTORY_KEY='ladno.history.v1';
let settings={...DEFAULTS},history=[],storageAvailable=true;
try{settings=sanitizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}'));history=cleanHistory(JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]'))}catch{storageAvailable=false}
let queue=[],taskIndex=0,position=0,status='ready',session=null,draft=null;
let motionFrame=0,motionX=0,lastFrame=0;
let lineTask=null;
function motionPreference(stage) {
 const key=stage==='phrases'?'phraseMotion':'practiceMotion';
 if(typeof settings[key]==='boolean')return settings[key];
 if(settings.stage===stage && (stage!=='phrases'||settings.phraseMotionEnabled))return settings.motion;
 return stage==='phrases'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
}
settings.motion=motionPreference(settings.stage);
settings.phraseMotionEnabled=true;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function save(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));localStorage.setItem(HISTORY_KEY,JSON.stringify(history));storageAvailable=true}catch{storageAvailable=false}showStorage()}
function showStorage(){const n=$('storageNotice');n.hidden=storageAvailable;if(!storageAvailable)n.textContent='Браузер не смог сохранить данные. Заниматься можно, но настройки и результаты могут исчезнуть после закрытия страницы.'}
function cancelSpeech(){if('speechSynthesis'in window)window.speechSynthesis.cancel()}
function say(text){
 if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){setFeedback('Голос недоступен');return}
 cancelSpeech();const utterance=new SpeechSynthesisUtterance(text);utterance.lang='ru-RU';utterance.rate=.78;
 const voice=window.speechSynthesis.getVoices().find(v=>/^ru(?:-|_)/i.test(v.lang));if(voice)utterance.voice=voice;
 utterance.onerror=event=>{if(!['canceled','interrupted'].includes(event.error))setFeedback('Проверьте русский голос в настройках устройства.')};
 window.speechSynthesis.speak(utterance);
}
const charNames={' ':'пробел','.':'точка',',':'запятая','!':'восклицательный знак','?':'вопросительный знак',':':'двоеточие',';':'точка с запятой','-':'дефис','—':'тире','«':'кавычки','»':'кавычки','ё':'ё'};
const symbolKeys={',':['.','Shift + .'],'!':['1','Shift + 1'],'?':['7','Shift + 7'],':':['6','Shift + 6'],';':['4','Shift + 4'],'"':['2','Shift + 2'],'«':['2','Shift + 2'],'»':['2','Shift + 2'],'—':['-','клавиша дефиса']};
function charName(c){return charNames[c]||c?.toLocaleUpperCase('ru')||''}
function target(){return queue[taskIndex]||''}
function setFeedback(message,error=false){$('feedback').textContent=message;$('feedback').classList.toggle('error',error);$('feedback').classList.remove('success');$('targetText').classList.remove('incorrect')}
function showPress(character,correct){const f=$('feedback');f.replaceChildren();const glyph=document.createElement('strong');glyph.className='pressed-character';glyph.textContent=character===' '?'Пробел':character.toLocaleUpperCase('ru');const message=document.createElement('span');message.textContent=correct?'✓ Верно!':'× Ещё раз';f.append(glyph,message);f.classList.toggle('error',!correct);f.classList.toggle('success',correct);$('targetText').classList.toggle('incorrect',!correct)}
function focusInput(){if(status==='active')$('targetStage').focus({preventScroll:true})}
function applyAppearance(){
 $('soundButton').setAttribute('aria-pressed',settings.sound);
 document.documentElement.dataset.theme=settings.theme;
 document.documentElement.classList.toggle('large',settings.fontSize>=160);
 document.documentElement.style.setProperty('--target-size',settings.fontSize+'px');
 $('sizeLabel').textContent=settings.fontSize;$('sizeDown').disabled=settings.fontSize<=48;$('sizeUp').disabled=settings.fontSize>=240;
 $('keyboardSection').hidden=!settings.keyboard||status==='complete';
 document.querySelector('meta[name="theme-color"]').content={light:'#cdeaff',warm:'#f8efdb',dark:'#0b1732'}[settings.theme];renderTarget();
}
function updateSize(delta){settings.fontSize=Math.min(240,Math.max(48,settings.fontSize+delta));applyAppearance();save();focusInput()}
function resetLesson(){
 cancelSpeech();try{queue=buildQueue(settings)}catch{settings.useCustom=false;queue=buildQueue(settings)}
 taskIndex=0;position=0;status='ready';session=null;lineTask=null;
 $('practiceView').hidden=false;$('teacherView').hidden=true;$('completePanel').hidden=true;
 document.querySelector('.exercise-card').hidden=false;
 document.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',!settings.useCustom&&settings.stage===button.dataset.mode));
 $('lessonTitle').textContent=settings.useCustom?'Свои задания':STAGES[settings.stage].label;
 updateStatus();applyAppearance();setFeedback('');
}
function start(){
 unlockSound();
 if(status!=='ready')return;session={date:new Date().toISOString(),stage:settings.stage,custom:settings.useCustom,correct:0,errors:0,completed:0,total:queue.length,wrong:{},finished:false};
 status='active';updateStatus();setFeedback('');focusInput();
}
function pause(){if(status!=='active')return;status='paused';cancelSpeech();updateStatus();setFeedback('')}
function resume(){unlockSound();if(status!=='paused')return;status='active';updateStatus();setFeedback('');focusInput()}
function updateStatus(){
 const active=status==='active',paused=status==='paused';
 $('pauseCover').hidden=!paused;$('targetStage').setAttribute('aria-label',active?'Печатайте на клавиатуре':paused?'Занятие на паузе':'Задание для печати');
 $('startButton').hidden=status!=='ready';$('pauseButton').hidden=!['active','paused'].includes(status);$('pauseButton').setAttribute('aria-pressed',!paused);$('pauseButton').querySelector('span').textContent=paused?'Продолжить':'Пауза';
 $('finishButton').hidden=!['active','paused'].includes(status);$('listenButton').hidden=paused;
 $('taskCount').textContent=`Задание ${Math.min(taskIndex+1,queue.length)} из ${queue.length}`;
 $('progressFill').style.width=((taskIndex+1)/queue.length*100)+'%';
 $('inputLabel').textContent=paused?'Сначала нажмите «Продолжить»':`Нажмите ${target()[position]===' '?'пробел':`«${charName(target()[position])}»`} на клавиатуре`;
 renderTarget();
}
function renderTarget(){
 stopMotion();
 if(!queue.length||status==='complete'||$('practiceView').hidden)return;
 const text=target(), el=$('targetText'), stage=$('targetStage');
 const phrases=settings.stage==='phrases'&&!settings.singleLetter;
 const moving=settings.motion&&settings.speed>0&&!settings.singleLetter;
 const part=phrases?{text,start:0}:visiblePart(text,position,settings.singleLetter||settings.fontSize>=160);
 const letter=part.text.length===1&&part.text!==' ';
 stage.classList.toggle('line',part.text.length>1);
 stage.parentElement.classList.toggle('solo',letter);
 el.classList.toggle('letter',letter);
 el.replaceChildren();
 el.setAttribute('aria-label',`Задание: ${text}. Сейчас ${charName(text[position])}.`);
 [...part.text].forEach((c,i)=>{
  const span=document.createElement('span'),offset=i+part.start;
  span.textContent=c===' '&&part.text.length===1?'Пробел':letter?c.toUpperCase():c;
  span.className=(offset<position?'done':offset===position?'current':'')+(c===' '?' blank-space':'');
  span.setAttribute('aria-hidden','true');el.append(span)
 });
 el.style.transform='';
 // Only the text moves. Keep the active character inside both edges even at maximum zoom.
 const bounds=stage.getBoundingClientRect(),current=el.querySelector('.current').getBoundingClientRect();
 const left=bounds.left+16-current.left,right=bounds.right-16-current.right;
 const clamp=x=>Math.min(right,Math.max(left,x));
 if(phrases&&moving&&status!=='ready'){
  if(lineTask!==taskIndex)motionX=clamp(bounds.width*.38+left);
  motionX=clamp(motionX);
  lineTask=taskIndex;
  el.style.transform=`translateX(${motionX}px)`;
  if(status==='active')startPhraseMotion(left);
 }else{
  lineTask=null;
  motionX=clamp(el.offsetWidth>bounds.width?left+bounds.width*.18:0);
  el.style.transform=`translateX(${motionX}px)`;
  if(!phrases&&moving&&status==='active'&&!letter)startPhraseMotion(left);
 }
 updateKeyboard(text[position]);updateHint(text[position]);
}
function stopMotion(){cancelAnimationFrame(motionFrame);motionFrame=0;lastFrame=0}
function startPhraseMotion(leftLimit){
 const el=$('targetText');
 function step(t){
  if(lastFrame)motionX=Math.max(leftLimit,motionX-settings.speed*Math.min((t-lastFrame)/1000,.06));
  el.style.transform=`translateX(${motionX}px)`;lastFrame=t;
  if(motionX>leftLimit)motionFrame=requestAnimationFrame(step);
 }
 motionFrame=requestAnimationFrame(step);
}

const FINGERS=[['ёйфя','левый мизинец'],['цыч','левый безымянный'],['увс','левый средний'],['камепи','левый указательный'],['нртьго','правый указательный'],['шлб','правый средний'],['щдю','правый безымянный'],['зжэхъ.','правый мизинец']];
function updateHint(c){
 const finger=FINGERS.find(([letters])=>letters.includes(c?.toLowerCase()));
 const hint=symbolKeys[c]?charName(c)+' · '+symbolKeys[c][1]:c===' '?'Пробел · большой палец':finger?finger[1]+(finger[1].includes('мизинец')?'':' палец'):'Нажмите «'+charName(c)+'»';
 $('fingerHint').textContent=hint[0].toUpperCase()+hint.slice(1);
}
function buildKeyboard(){
 const root=$('keyboard');root.replaceChildren();
 const red='1234567890-=уеыаоэяию',yellow='ёъь.';
 const backspace='<svg class="icon" viewBox="0 0 24 24"><path d="M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6"/></svg>';
 const command='<svg class="icon" viewBox="0 0 24 24"><path d="M9 9H6a3 3 0 1 1 3-3v12a3 3 0 1 1-3-3h12a3 3 0 1 1-3 3V6a3 3 0 1 1 3 3Z"/></svg>';
 for(const [i,row]of ['ё1234567890-=','йцукенгшщзхъ','фывапролджэ','ячсмитьбю.',''].entries()){
  const r=document.createElement('div');r.className='key-row';
  const add=(label,c,units=1,extra='control')=>{
   const key=document.createElement('span');key.className='key '+extra;key.dataset.key=c;
   key.style.setProperty('--units',units);key.setAttribute('aria-hidden','true');
   if(label===backspace||label===command)key.innerHTML=label;
   else key.textContent=label;
   r.append(key);
  };
  if(i===1)add('Tab','Tab',1.5);
  if(i===2)add('Caps','CapsLock',1.8);
  if(i===3)add('Shift','Shift',2.3);
  for(const c of row)add(c.toUpperCase(),c,1,(red.includes(c)?'red-key':yellow.includes(c)?'yellow-key':'blue-key')+('ао'.includes(c)?' home':''));
  if(i===0)add(backspace,'Backspace',2);
  if(i===1)add('\\','Backslash',1.5);
  if(i===2)add('Enter','Enter',2.2);
  if(i===3)add('Shift','ShiftRight',2.7);
  if(i===4){
   add('Ctrl','Control',1.4);add(command,'Meta',1.3);add('Alt','Alt',1.3);
   add('Пробел',' ',7,'control space');
   add('Alt','AltRight',1.3);add(command,'MetaRight',1.3);add('Ctrl','ControlRight',1.4)
  }
  root.append(r);
 }
}
function updateKeyboard(c){
 const symbol=symbolKeys[c],key=symbol?.[0]??c?.toLowerCase();
 const shift=symbol?.[1].startsWith('Shift')===true;
 document.querySelectorAll('.key').forEach(el=>{
  el.classList.toggle('expected',el.dataset.key===key||(el.dataset.key==='Shift'&&shift));
 });
}
function acceptInput(text){
 if(status!=='active'||!text)return;const result=nextInput({target:target(),position},text);playTone(result.errors===0);position=result.position;session.correct+=result.correct;session.errors+=result.errors;
 for(const [c,n]of Object.entries(result.wrong))session.wrong[c]=(session.wrong[c]||0)+n;
 if(result.complete){session.completed++;taskIndex++;position=0;if(taskIndex===queue.length){finish(true);return}updateStatus();}
 else updateStatus();showPress([...text].at(-1),result.errors===0);focusInput();
}
function finish(finished=false){
 if(!session||!['active','paused'].includes(status))return;cancelSpeech();stopMotion();session.finished=finished;
 if(session.correct+session.errors||session.completed){history.push({...session,wrong:{...session.wrong}});history=history.slice(-100);save()}
 status='complete';document.querySelector('.exercise-card').hidden=true;$('keyboardSection').hidden=true;$('completePanel').hidden=false;
 $('completeTitle').textContent=finished?'Хорошая работа!':'На сегодня достаточно';$('completeText').textContent=`Выполнено заданий: ${session.completed} из ${session.total}. Можно повторить или отдохнуть.`;$('repeatButton').focus({preventScroll:true});
}
function openDialog(id){pause();$(id).showModal();document.body.classList.add('dialog-open')}
function closeDialog(id){$(id).close();document.body.classList.remove('dialog-open')}
function openAppearance(){pause();renderAppearance();openDialog('appearanceDialog')}
function renderAppearance(){
 $('appearanceBody').innerHTML=`<div class="field"><label for="fontSlider">Размер букв: <output id="fontOutput">${settings.fontSize}</output></label><input id="fontSlider" type="range" min="48" max="240" step="16" value="${settings.fontSize}"><div class="preview-letter" id="letterPreview" style="font-size:${Math.min(settings.fontSize,160)}px">а</div><p>В режиме «Фразы» строка остаётся целой. Для одной буквы включите настройку ниже.</p></div>
 <div class="field"><label class="check-label"><input id="singleSetting" type="checkbox" ${settings.singleLetter?'checked':''}> Всегда показывать одну букву</label></div>
 <fieldset class="field plain-fieldset"><legend>Цвета</legend><div class="theme-options">${[['light','Светлая','#ffffff','#17284a'],['warm','Тёплая','#fffaf0','#29344a'],['dark','Тёмная','#0b1732','#f4f6ff']].map(([id,name,bg,ink])=>`<button class="theme-option" data-theme-choice="${id}" aria-pressed="${settings.theme===id}"><span class="theme-swatch" style="background:${bg};color:${ink}">Аа</span>${name}</button>`).join('')}</div></fieldset>
 <div class="field"><label class="check-label"><input id="keyboardSetting" type="checkbox" ${settings.keyboard?'checked':''}> Показывать клавиатуру-подсказку</label></div>
 <div class="field"><label class="check-label"><input id="soundSetting" type="checkbox" ${settings.sound?'checked':''}> Мягкие звуки нажатий</label><p>Верно — два восходящих тона. Ошибка — один мягкий низкий тон.</p></div><div class="field"><label class="check-label"><input id="motionSetting" type="checkbox" ${settings.motion?'checked':''}> Двигать строку справа налево</label><p>Включайте, только если так удобнее. Начать можно с неподвижного текста.</p><div class="motion-controls"><label for="speedSlider">Скорость</label><input id="speedSlider" type="range" min="0" max="60" step="1" value="${settings.speed}"><output id="speedOutput">${settings.speed===0?'Стоп':settings.speed}</output><button id="stopMovement" class="secondary">Остановить строку</button></div><p>При значении 0 строка стоит на месте. Кнопка «Пауза» останавливает всё занятие.</p></div>`;
 $('fontSlider').oninput=e=>{settings.fontSize=Number(e.target.value);$('fontOutput').textContent=settings.fontSize;$('letterPreview').style.fontSize=Math.min(settings.fontSize,160)+'px';applyAppearance();save()};
 for(const [id,key]of [['singleSetting','singleLetter'],['keyboardSetting','keyboard'],['soundSetting','sound'],['motionSetting','motion']])$(id).onchange=e=>{settings[key]=e.target.checked;if(key==='motion')settings[settings.stage==='phrases'?'phraseMotion':'practiceMotion']=settings.motion;applyAppearance();save()};
 document.querySelectorAll('[data-theme-choice]').forEach(b=>b.onclick=()=>{settings.theme=b.dataset.themeChoice;applyAppearance();save();document.querySelectorAll('[data-theme-choice]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.themeChoice===settings.theme))});
 $('speedSlider').oninput=e=>{settings.speed=Number(e.target.value);$('speedOutput').textContent=settings.speed===0?'Стоп':settings.speed;save()};
 $('stopMovement').onclick=()=>{settings.speed=0;$('speedSlider').value=0;$('speedOutput').textContent='Стоп';stopMotion();save()};
}
function showTeacher(){pause();draft={...settings,letters:[...settings.letters]};$('practiceView').hidden=true;$('teacherView').hidden=false;renderTeacher();$('teacherTitle').focus({preventScroll:true})}
function renderTeacher(){
 const total=history.reduce((a,x)=>({correct:a.correct+x.correct,errors:a.errors+x.errors,completed:a.completed+x.completed}),{correct:0,errors:0,completed:0});
 const errors={};history.forEach(s=>Object.entries(s.wrong).forEach(([c,n])=>{if(Number.isFinite(n)&&n>0)errors[c]=(errors[c]||0)+n}));
 const weak=Object.entries(errors).sort((a,b)=>b[1]-a[1]).slice(0,8),acc=accuracy(total.correct,total.errors);
 $('teacherView').innerHTML=`<div class="section-heading"><div><p class="eyebrow">НАСТРОЙКИ И РЕЗУЛЬТАТЫ</p><h1 id="teacherTitle" tabindex="-1">Преподавателю</h1></div><button class="secondary" id="backToLesson">Вернуться к занятию</button></div>
 <div class="teacher-grid"><div><section class="panel"><h2>Подберите задание</h2><div class="field"><div class="lesson-options">${Object.entries(STAGES).map(([key,s])=>`<button class="lesson-choice" data-stage="${key}" aria-pressed="${draft.stage===key}">${s.step}. ${s.label}<span>${{letters:'а · о',pairs:'ао · оа',words:'мама · дом',phrases:'Родная земля…'}[key]}</span></button>`).join('')}</div></div>
 <div class="field"><label>Буквы для шагов 1 и 2</label><div class="letter-choices" role="group" aria-label="Доступные буквы">${ALPHABET.map(c=>`<button class="letter-choice" data-letter="${c}" aria-pressed="${draft.letters.includes(c)}" aria-label="Буква ${c}">${c}</button>`).join('')}</div><p>Выберите одну или несколько букв. В готовых словах и фразах используются и другие буквы.</p></div>
 <div class="field"><label for="taskNumber">Сколько заданий в занятии</label><select id="taskNumber">${[4,8,12,20].map(n=>`<option ${draft.count===n?'selected':''} value="${n}">${n}</option>`).join('')}</select></div>
 <div class="field"><label class="check-label"><input id="customSetting" type="checkbox" ${draft.useCustom?'checked':''}> Использовать свои задания</label><label for="customText" class="note">Каждое задание — с новой строки</label><textarea id="customText" rows="5" maxlength="5000" placeholder="мама\nпапа\nмама дома">${esc(draft.custom)}</textarea><p>Можно вставить текст. Длинные строки делятся на короткие задания. Выберите «Фразы», чтобы печатать целую строку. Регистр букв не учитывается.</p></div>
 <p id="teacherError" class="form-error" role="alert" hidden></p><div class="teacher-save"><button id="applyLesson" class="primary full" style="margin:0">Сохранить и открыть задание</button><p class="note">Если занятие начато, его текущий результат сохранится.</p></div></section></div>
 <div><section class="panel"><h2>Маленькие шаги вперёд</h2>${history.length?`<div class="stats-grid"><div class="stat"><strong>${total.completed}</strong><span>выполнено заданий</span></div><div class="stat"><strong>${acc===null?'—':acc+'%'}</strong><span>точность нажатий</span></div></div><p class="note">Точность — доля верных нажатий среди всех попыток. Незавершённые занятия тоже учитываются.</p>`:'<p>Результаты появятся после первого занятия.</p><p class="note">Сначала попробуйте несколько букв. Здесь будет видно, что уже получается.</p>'}
 <h3>Что можно повторить</h3><div>${weak.length?weak.map(([c,n])=>`<span class="letter-result">${esc(charName(c))} · ${n}</span>`).join(''):'<p class="note">Пока нет букв для повторения.</p>'}</div>${weak.length?'<p class="note">Рядом с буквой — число неверных попыток за сохранённые занятия.</p>':''}</section>
 <section class="panel"><h2>Последние занятия</h2>${history.length?`<ul class="history-list">${history.slice(-6).reverse().map(s=>`<li>${s.custom?'Свои задания':STAGES[s.stage]?.label||'Занятие'} · ${s.completed} из ${s.total} заданий<span>${esc(new Date(s.date).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}))} · ${accuracy(s.correct,s.errors)??'—'}% · ${s.finished?'завершено':'остановлено'}</span></li>`).join('')}</ul>`:'<p class="note">История пока пуста.</p>'}</section>
 <section class="panel"><h2>Перед занятием</h2><p>Выберите удобный размер букв и цвета. Подключите физическую клавиатуру и включите русскую раскладку.</p><p>Начинайте с посильных заданий. Если ученица устала, можно сделать паузу или закончить.</p><p class="note">Настройки и последние 100 занятий хранятся только в этом браузере на этом устройстве. Между устройствами они не синхронизируются. Очистка данных браузера может удалить их.</p></section></div></div>`;
 $('backToLesson').onclick=()=>{$('teacherView').hidden=true;$('practiceView').hidden=false;renderTarget();(status==='paused'?$('pauseButton'):status==='complete'?$('repeatButton'):$('startButton')).focus({preventScroll:true})};
 document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{draft.stage=b.dataset.stage;document.querySelectorAll('[data-stage]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.stage===draft.stage))});
 document.querySelectorAll('[data-letter]').forEach(b=>b.onclick=()=>{const c=b.dataset.letter;draft.letters=draft.letters.includes(c)?draft.letters.filter(x=>x!==c):[...draft.letters,c];b.setAttribute('aria-pressed',draft.letters.includes(c))});
 $('taskNumber').onchange=e=>draft.count=Number(e.target.value);$('customSetting').onchange=e=>draft.useCustom=e.target.checked;$('customText').oninput=e=>draft.custom=e.target.value;
 $('applyLesson').onclick=()=>{
 const error=$('teacherError');error.hidden=true;
 if(!draft.useCustom&&['letters','pairs'].includes(draft.stage)&&!draft.letters.length){error.hidden=false;error.textContent='Выберите хотя бы одну букву.';return}
 if(draft.useCustom&&!draft.custom.trim()){error.hidden=false;error.textContent='Добавьте свои задания или выключите их использование.';return}
 if(draft.useCustom&&/[^а-яёa-z0-9\s.,!?;:()\-—«»"'/%+=№]/i.test(draft.custom)){error.hidden=false;error.textContent='Используйте буквы, цифры и обычные знаки препинания. Уберите эмодзи и специальные символы.';return}
 if(session&&['active','paused'].includes(status))finish(false);
 settings=sanitizeSettings({...settings,motion:motionPreference(draft.stage),stage:draft.stage,letters:draft.letters,count:draft.count,useCustom:draft.useCustom,custom:draft.custom});save();resetLesson();$('startButton').focus({preventScroll:true});
 };
}
$('sizeUp').onclick=()=>updateSize(16);$('sizeDown').onclick=()=>updateSize(-16);$('startButton').onclick=start;
$('pauseButton').onclick=()=>status==='paused'?resume():pause();$('finishButton').onclick=()=>finish(false);
$('repeatButton').onclick=()=>{resetLesson();start()};$('otherLessonButton').onclick=showTeacher;
$('teacherButton').onclick=showTeacher;$('viewButton').onclick=openAppearance;$('helpButton').onclick=()=>openDialog('helpDialog');
$('soundButton').onclick=()=>{
 settings.sound=!settings.sound;save();
 $('soundButton').setAttribute('aria-pressed',settings.sound);
 if(settings.sound)playTone(true);
 focusInput();
};
document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{
 const stage=button.dataset.mode;
 if(settings.stage===stage&&!settings.useCustom&&status!=='complete')return;
 if(session&&['active','paused'].includes(status))finish(false);
 if(settings.stage!=='phrases')settings.practiceCount=settings.count;
 settings=sanitizeSettings({...settings,stage,useCustom:false,count:stage==='phrases'?12:settings.practiceCount||8,motion:motionPreference(stage)});
 save();resetLesson();
});
$('listenButton').onclick=()=>{const t=target();say(t.length===1?`Нажмите на клавиатуре: ${charName(t)}.`:`Наберите: ${t}. Сейчас нажмите: ${charName(t[position])}.`);focusInput()};
document.addEventListener('keydown',e=>{
 if(!['active','ready'].includes(status)||$('practiceView').hidden||document.querySelector('dialog[open]'))return;
 if(e.target.closest('input,textarea,select,[contenteditable="true"]'))return;
 if(e.key==='Escape'&&status==='active'){e.preventDefault();pause();$('pauseButton').focus({preventScroll:true});return}
 if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.repeat)return;
 if((e.key===' '||e.key==='Enter')&&e.target.closest('button,a'))return;
 if([...e.key].length===1){e.preventDefault();if(status==='ready')start();acceptInput(e.key)}
});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDialog(b.dataset.close));
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>document.body.classList.remove('dialog-open')));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',()=>{if(session&&['active','paused'].includes(status)){if(session.correct+session.errors){history.push({...session,wrong:{...session.wrong},finished:false});history=history.slice(-100);save();session=null;status='complete'}}cancelSpeech();stopMotion()});
window.addEventListener('pageshow',e=>{if(e.persisted)resetLesson()});
window.addEventListener('resize',()=>renderTarget());
if(document.modelContext?.registerTool){const lifecycle=new AbortController();
 const register=tool=>{try{Promise.resolve(document.modelContext.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{})}catch{}};
 register({name:'read_lesson_state',title:'Прочитать состояние занятия',description:'Read the visible lesson status and current character; does not modify data.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute(input){if(input&&Object.keys(input).length)throw new Error('No arguments expected');return {status,stage:settings.stage,task:taskIndex+1,total:queue.length,character:target()[position]||null}}});
 register({name:'pause_lesson',title:'Поставить занятие на паузу',description:'Pause an active lesson using the same action as the visible Pause button.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false},execute(input){if(input&&Object.keys(input).length)throw new Error('No arguments expected');if(status!=='active')throw new Error('Lesson is not active');pause();return {status}}});
}
buildKeyboard();resetLesson();showStorage();
document.fonts?.ready.then(renderTarget);


function unlockSound(){if(!settings.sound)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{})}catch{}}
function playTone(correct){if(!settings.sound)return;unlockSound();if(!audioContext||audioContext.state==='closed')return;try{const now=audioContext.currentTime;const notes=correct?[523.25,659.25]:[293.66];notes.forEach((hz,i)=>{const osc=audioContext.createOscillator(),gain=audioContext.createGain(),t=now+i*.09;osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.07,t+.015);gain.gain.exponentialRampToValueAtTime(.001,t+.19);osc.connect(gain);gain.connect(audioContext.destination);osc.start(t);osc.stop(t+.21)})}catch{}}
async function prepareOffline(){const badge=$('offlineStatus');if(!('serviceWorker'in navigator)){badge.textContent='Офлайн-режим недоступен в этом браузере';return}try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;badge.classList.add('saved');badge.textContent=navigator.onLine?'Доступно офлайн':'Работаем без интернета';window.addEventListener('online',()=>badge.textContent='Доступно офлайн');window.addEventListener('offline',()=>badge.textContent='Работаем без интернета')}catch{badge.textContent='Для офлайн-режима откройте сайт по HTTPS и загрузите его с интернетом.'}}
prepareOffline();

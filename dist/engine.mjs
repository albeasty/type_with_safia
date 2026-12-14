export const DEFAULTS = Object.freeze({theme:'light',fontSize:112,season:"sky",keyboard:true,sound:true,motion:false,speed:24,stage:'letters',letters:['а','о'],count:8,useCustom:false,custom:''});
export const STAGES = {letters:{label:'Буквы',step:1,title:'Начнём с А и О'},pairs:{label:'Слоги',step:2,title:'Печатаем слоги'},words:{label:'Слова',step:3,title:'Знакомые слова'},phrases:{label:'Фразы',step:4,title:'Печатаем фразы'}};
export const ALPHABET = [...'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'];
const WORDS=['мама','папа','дом','кот','рука','окно','луна','вода','утро','книга','школа','мир'];
export const SEASONS={sky:'Горы',winter:'Новый год',spring:'Весна',summer:'Лето',autumn:'Осень'};

// Short excerpts in Russian. The reference is a caption, never part of the exercise.
const abai='М. Ауэзов · «Путь Абая»';
const spider='Ы. Алтынсарин · «Муравей, паук и ласточка»';
const ant='Ы. Алтынсарин · «Муравьиная мера»';
export const EXCERPTS=[
 ['Мальчик спешил домой.',abai],
 ['До самой весны его единственным занятием было чтение книг.',abai],
 ['Абай становился превосходным рассказчиком.',abai],
 ['Ну и торопится же мальчуган в аул!',abai],
 ['Отец и его сын шли по полю.',spider],
 ['Видишь, вон ползет паук.',spider],
 ['Что он делает?',spider],
 ['Он плетет свою паутину.',spider],
 ['Три путника встретились у одного родника.','Ы. Алтынсарин · «Чистый родник»'],
 ['Скажи-ка, муравей, куда ты несешь это зерно?',ant],
 ['А сколько зерен ты съедаешь за год?',ant],
 ['Одно зерно.',ant]
];
function syllables(letters){
 const consonants=letters.filter(c=>'бвгджзклмнпрстфхцчшщ'.includes(c));
 const vowels=letters.filter(c=>'аеёиоуыэюя'.includes(c));
 const starts=consonants.length?consonants:['м','п','с','л','н','р','т','к'];
 const ends=vowels.length?vowels:['а','о','у','и'];
 return starts.flatMap(c=>ends.map(v=>c+v));
}
export function sanitizeSettings(raw={}){
 const d={...DEFAULTS,...raw};
 delete d.singleLetter;
 d.season=Object.hasOwn(SEASONS,d.season)?d.season:'sky';
 d.theme=['light','dark','warm'].includes(d.theme)?d.theme:'light';d.stage=STAGES[d.stage]?d.stage:'letters';
 d.fontSize=Math.min(240,Math.max(48,Number(d.fontSize)||112));d.speed=Math.min(60,Math.max(0,Number(d.speed)||0));
 d.count=[4,8,12,20].includes(Number(d.count))?Number(d.count):8;
 d.letters=Array.isArray(d.letters)?[...new Set(d.letters.filter(x=>ALPHABET.includes(x)))]:['а','о'];if(!d.letters.length)d.letters=['а','о'];
 for(const k of ['keyboard','sound','motion','useCustom'])d[k]=d[k]===true;
 d.custom=typeof d.custom==='string'?d.custom.slice(0,5000):'';return d;
}
export function customTasks(text){
 const lines=text.replace(/\r/g,'').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean),result=[];
 for(const line of lines){let part='';for(const word of line.split(' ')){if(part&&part.length+word.length+1>60){result.push(part);part=''}if(word.length>60){if(part){result.push(part);part=''}for(let i=0;i<word.length;i+=60)result.push(word.slice(i,i+60))}else{part+=(part?' ':'')+word}}if(part)result.push(part)}return result;
}
export function buildQueue(settings){
 const s=sanitizeSettings(settings);let pool;
 if(s.useCustom){
  pool=customTasks(s.custom);
  if(s.stage==='letters')pool=pool.flatMap(line=>[...line.replaceAll(' ','')]);
  if(s.stage==='pairs'||s.stage==='words')pool=pool.flatMap(line=>line.split(' '));
  if(!pool.length)throw new Error('Добавьте хотя бы одну букву, слово или фразу.');
 }else if(s.stage==='letters'){
  pool=[...s.letters,...s.letters.map(c=>c.toUpperCase())];
 }else if(s.stage==='pairs')pool=syllables(s.letters);
 else pool=s.stage==='words'?WORDS:EXCERPTS.map(([text])=>text);
 return Array.from({length:s.count},(_,i)=>pool[i%pool.length]);
}
export function needsShift(c){
 return !!c && c.toUpperCase()===c && c.toLowerCase()!==c;
}
export function matches(actual,expected,shiftKey=false){
 const normalize=c=>c.normalize('NFC').replace(/[–—]/g,'-').replace(/[«»“”]/g,'"');
 return normalize(actual)===normalize(expected)&&(!needsShift(expected)||shiftKey===true);
}
export function nextInput(state,text,shiftKey=false){
 let position=state.position,correct=0,errors=0;const wrong={};
 for(const c of [...text]){if(position>=state.target.length)break;const expected=state.target[position];if(matches(c,expected,shiftKey)){position++;correct++}else{errors++;wrong[expected]=(wrong[expected]||0)+1}}
 return {position,correct,errors,wrong,complete:position>=state.target.length};
}
export function accuracy(correct,errors){return correct+errors?Math.round(correct/(correct+errors)*100):null;}
export function cleanHistory(raw){return Array.isArray(raw)?raw.filter(x=>x&&typeof x.date==='string'&&Number.isFinite(x.correct)&&Number.isFinite(x.errors)&&x.correct>=0&&x.errors>=0&&Number.isFinite(x.completed)&&x.completed>=0).slice(-100).map(x=>({...x,wrong:x.wrong&&typeof x.wrong==='object'?x.wrong:{}})):[];}

export const DEFAULTS = Object.freeze({theme:'light',fontSize:112,singleLetter:false,keyboard:true,sound:true,motion:false,speed:24,stage:'letters',letters:['а','о'],count:8,useCustom:false,custom:''});
export const STAGES = {letters:{label:'Буквы',step:1,title:'Начнём с А и О'},pairs:{label:'Сочетания',step:2,title:'Соединим буквы'},words:{label:'Слова',step:3,title:'Знакомые слова'},phrases:{label:'Фразы',step:4,title:'Печатаем фразы'}};
export const ALPHABET = [...'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'];
const WORDS=['мама','папа','дом','кот','рука','окно','луна','вода','утро','книга','школа','мир'];
// Russian renderings of Kazakh proverbs, followed by original punctuation drills.
const PHRASES=[
 'Родная земля — золотая колыбель.',
 'Тепло родины жарче огня.',
 'Человек без родины — соловей без леса.',
 'Любовь к родине начинается у семейного очага.',
 'Кто знает много пословиц?',
 'Расскажи что-нибудь о родном крае!',
 'Что дороже: золото или родная земля?',
 'Я записал два слова: дом и семья.',
 'Ты знаешь эту пословицу? Прочитай её вслух!',
 'Кто-то читал пословицы, а кто-то записывал их.',
 'Мой друг спросил: «Что для тебя значит родина?»',
 'Одни вспоминали пословицы; другие придумывали примеры.'
];
export function sanitizeSettings(raw={}){
 const d={...DEFAULTS,...raw};
 d.theme=['light','dark','warm'].includes(d.theme)?d.theme:'light';d.stage=STAGES[d.stage]?d.stage:'letters';
 d.fontSize=Math.min(240,Math.max(48,Number(d.fontSize)||112));d.speed=Math.min(60,Math.max(0,Number(d.speed)||0));
 d.count=[4,8,12,20].includes(Number(d.count))?Number(d.count):8;
 d.letters=Array.isArray(d.letters)?[...new Set(d.letters.filter(x=>ALPHABET.includes(x)))]:['а','о'];if(!d.letters.length)d.letters=['а','о'];
 for(const k of ['singleLetter','keyboard','sound','motion','useCustom'])d[k]=d[k]===true;
 d.custom=typeof d.custom==='string'?d.custom.slice(0,5000):'';return d;
}
export function customTasks(text){
 const lines=text.replace(/\r/g,'').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean),result=[];
 for(const line of lines){let part='';for(const word of line.split(' ')){if(part&&part.length+word.length+1>60){result.push(part);part=''}if(word.length>60){if(part){result.push(part);part=''}for(let i=0;i<word.length;i+=60)result.push(word.slice(i,i+60))}else{part+=(part?' ':'')+word}}if(part)result.push(part)}return result;
}
export function buildQueue(settings){
 const s=sanitizeSettings(settings);let pool;
 if(s.useCustom){pool=customTasks(s.custom);if(!pool.length)throw new Error('Добавьте хотя бы одну букву, слово или фразу.');}
 else if(s.stage==='letters')pool=s.letters;
 else if(s.stage==='pairs')pool=s.letters.flatMap((x,i)=>[x+s.letters[(i+1)%s.letters.length],x+x]);
 else pool=s.stage==='words'?WORDS:PHRASES;
 return Array.from({length:s.count},(_,i)=>pool[i%pool.length]);
}
export function matches(actual,expected){
 const normalize=c=>c.normalize('NFC').toLocaleLowerCase('ru').replace(/[–—]/g,'-').replace(/[«»“”]/g,'"');
 return normalize(actual)===normalize(expected);
}
export function nextInput(state,text){
 let position=state.position,correct=0,errors=0;const wrong={};
 for(const c of [...text]){if(position>=state.target.length)break;const expected=state.target[position];if(matches(c,expected)){position++;correct++}else{errors++;wrong[expected]=(wrong[expected]||0)+1}}
 return {position,correct,errors,wrong,complete:position>=state.target.length};
}
export function accuracy(correct,errors){return correct+errors?Math.round(correct/(correct+errors)*100):null;}
export function visiblePart(target,position,single){
 if(single)return {text:target[position]||target.at(-1)||'',start:Math.min(position,target.length-1)};
 if(target.length<=18)return {text:target,start:0};
 let start=target.lastIndexOf(' ',Math.max(0,position-1))+1;if(target[position]===' ')start=position;
 let end=target.indexOf(' ',Math.max(start,position)+1);if(end===-1)end=target.length;
 if(end-start>16){start=position;end=Math.min(end,start+10)}return {text:target.slice(start,end),start};
}
export function cleanHistory(raw){return Array.isArray(raw)?raw.filter(x=>x&&typeof x.date==='string'&&Number.isFinite(x.correct)&&Number.isFinite(x.errors)&&x.correct>=0&&x.errors>=0&&Number.isFinite(x.completed)&&x.completed>=0).slice(-100).map(x=>({...x,wrong:x.wrong&&typeof x.wrong==='object'?x.wrong:{}})):[];}

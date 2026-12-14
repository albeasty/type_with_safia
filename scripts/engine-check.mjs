import assert from 'node:assert/strict';
import {DEFAULTS,phraseWindow,PracticeClock,clockLabel,SEASONS,buildQueue,nextInput,accuracy,customTasks,sanitizeSettings,needsShift,matches} from '../dist/engine.mjs';
import {BOOKS,READING} from '../dist/library.mjs';
assert.deepEqual(buildQueue({...DEFAULTS,count:4}),['а','о','А','О']);
assert.deepEqual(buildQueue({...DEFAULTS,stage:'pairs',count:4}),['ма','мо','па','по']);
assert.deepEqual(buildQueue({...DEFAULTS,stage:'pairs',letters:['с','и','у'],count:4}),['си','су','си','су']);
assert.equal(buildQueue({...DEFAULTS,stage:'words'})[0],'мама');
assert.equal(buildQueue({...DEFAULTS,stage:'words',fontSize:240,singleLetter:true})[0],'мама');
assert.equal(sanitizeSettings({singleLetter:true}).singleLetter,undefined);
for(const season of Object.keys(SEASONS))assert.equal(sanitizeSettings({season}).season,season);
assert.equal(sanitizeSettings({season:'invalid'}).season,'sky');
for(const [actual,expected,shift,pass] of [
 ['м','М',false,false],['М','М',false,false],['М','М',true,true],['м','М',true,false],
 ['М','м',true,false],['м','м',false,true],['Ё','Ё',false,false],['Ё','Ё',true,true],
 ['е','ё',false,false],['-','—',false,true],['"','«',true,true],['?','?',true,true]
])assert.equal(matches(actual,expected,shift),pass);
let r=nextInput({target:'Мама',position:0},'м');assert.equal(r.errors,1);assert.equal(r.position,0);
r=nextInput({target:'а',position:0},'sа');assert.equal(r.wrong.а,1);assert.equal(r.correct,1);assert.ok(r.complete);
const phrases=buildQueue({...DEFAULTS,stage:'phrases',count:12});
assert.equal(BOOKS.length,20);assert.equal(READING.length,300);
assert.equal(new Set(phrases).size,READING.length);
assert.deepEqual(phrases,READING.map(row=>row.text));
assert.ok(!phrases.join('').match(/[^А-Яа-яёЁ «»,.!?—-]/));
assert.equal(BOOKS.flatMap(b=>b.paragraphs).join(' '),phrases.join(' '));
for(const minutes of [0,1,2,5,10]){
 const settings=sanitizeSettings({minutes,phraseMinutes:minutes});
 assert.equal(settings.minutes,minutes);assert.equal(settings.phraseMinutes,minutes);
 assert.equal(buildQueue({...settings,stage:'words',count:4}).length,12);
 assert.equal(buildQueue({...settings,stage:'phrases',count:4}).length,phrases.length);
}
let now=0;
const clock=new PracticeClock(()=>now);
now=15000;assert.equal(clock.elapsed(),0);clock.run();now+=5000;clock.pause();
now+=60000;assert.equal(clock.elapsed(),5000);clock.run();now+=55000;
assert.equal(clock.elapsed(),60000);assert.equal(clockLabel(600000),'10:00');
assert.equal(clockLabel(1),'0:01');assert.equal(clockLabel(-10),'0:00');
const custom=buildQueue({stage:'phrases',useCustom:true,custom:'Один. Два!\nТри?'});
assert.equal(custom.join(' '),'Один. Два! Три?');
for(const [index,target] of phrases.entries()){
 assert.ok(READING[index].book.title);
 const end=phraseWindow(phrases,index,target.length,index);
 const next=phraseWindow(phrases,(index+1)%phrases.length,0,index+1);
 assert.equal(end.line[end.cursor],' ');
 assert.equal(next.line[next.cursor],phrases[(index+1)%phrases.length][0]);
 assert.equal(end.line.slice(end.cursor-10,end.cursor+31),next.line.slice(next.cursor-11,next.cursor+30));
 let position=0;
 for(const c of target){
  if(needsShift(c))assert.equal(nextInput({target,position},c,false).position,position);
  const result=nextInput({target,position},c,needsShift(c));
  assert.equal(result.position,++position);
  assert.equal(result.complete,position===target.length);
 }
}
assert.equal(accuracy(8,2),80);assert.equal(accuracy(0,0),null);
assert.deepEqual(customTasks('  мама\n\nпапа  дома '),['мама','папа дома']);
assert.ok(customTasks('слово '.repeat(100)).every(x=>x.length<=60));
assert.throws(()=>buildQueue({...DEFAULTS,useCustom:true,custom:' '}));
assert.equal(sanitizeSettings({fontSize:999}).fontSize,240);
assert.deepEqual(sanitizeSettings({letters:[]}).letters,['а','о']);
console.log('PASS: four exercise modes, Shift and case, all literary excerpts, custom texts, feedback, settings and backgrounds.');

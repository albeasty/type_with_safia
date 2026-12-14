import assert from 'node:assert/strict';
import {DEFAULTS,EXCERPTS,SEASONS,buildQueue,nextInput,accuracy,customTasks,sanitizeSettings,needsShift,matches} from '../dist/engine.mjs';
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
assert.equal(new Set(phrases).size,12);
for(const [index,target] of phrases.entries()){
 assert.equal(EXCERPTS[index][0],target);assert.ok(EXCERPTS[index][1]);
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

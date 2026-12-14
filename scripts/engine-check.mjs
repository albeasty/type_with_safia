import assert from 'node:assert/strict';
import {DEFAULTS,buildQueue,nextInput,accuracy,visiblePart,customTasks,sanitizeSettings} from '../dist/engine.mjs';
assert.deepEqual(buildQueue({...DEFAULTS,count:4}),['а','о','а','о']);
assert.equal(buildQueue({...DEFAULTS,stage:'pairs',letters:['ф'],count:4}).join(''),'фффффффф');
for(const stage of ['words','phrases'])assert.equal(buildQueue({...DEFAULTS,stage}).length,8);
let r=nextInput({target:'мама дома',position:0},'МамА ');assert.equal(r.position,5);assert.equal(r.errors,0);
r=nextInput({target:'а',position:0},'sа');assert.equal(r.correct,1);assert.equal(r.errors,1);assert.equal(r.wrong.а,1);assert.ok(r.complete);
assert.equal(nextInput({target:'ё',position:0},'е').position,0);
assert.equal(nextInput({target:'а',position:0},'аооо').correct,1);
assert.equal(accuracy(8,2),80);assert.equal(accuracy(0,0),null);
assert.deepEqual(visiblePart('мама',2,true),{text:'м',start:2});
const phrase='сегодня мы читаем очень интересную книгу';
for(let i=0;i<phrase.length;i++){const p=visiblePart(phrase,i,false);assert.ok(i>=p.start&&i<p.start+p.text.length,`character ${i} visible`)}
assert.deepEqual(customTasks('  мама\n\nпапа  дома '),['мама','папа дома']);
assert.ok(customTasks('слово '.repeat(100)).every(x=>x.length<=60));
assert.throws(()=>buildQueue({...DEFAULTS,useCustom:true,custom:' '}));
assert.equal(sanitizeSettings({fontSize:999}).fontSize,240);
assert.deepEqual(sanitizeSettings({letters:[]}).letters,['а','о']);
console.log('PASS: lesson generation, Cyrillic input, errors, case, spaces, completion, accuracy, custom texts, readable segments and setting bounds.');

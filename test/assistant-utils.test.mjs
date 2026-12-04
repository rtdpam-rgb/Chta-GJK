import test from'node:test';import assert from'node:assert/strict';import{BUILTIN_ASSISTANTS,normalizeAssistant,saveAssistant,removeAssistant,filterAssistants,duplicateAssistant}from'../assistant-utils.mjs';
test('built-ins are unique and contain instructions',()=>{assert.ok(BUILTIN_ASSISTANTS.length>=6);assert.equal(new Set(BUILTIN_ASSISTANTS.map(x=>x.id)).size,BUILTIN_ASSISTANTS.length);assert.ok(BUILTIN_ASSISTANTS.every(x=>x.instructions))});
test('normalizes and validates custom assistants',()=>{const x=normalizeAssistant({name:' A ',instructions:' B ',category:' Dev '});assert.equal(x.name,'A');assert.equal(x.category,'Dev');assert.equal(normalizeAssistant({name:'x'}),null);assert.equal(normalizeAssistant({name:'x',instructions:'y',builtin:true}),null);assert.equal(normalizeAssistant({name:'x',instructions:'z'.repeat(3000)}).instructions.length,2000)});
test('saves and updates by stable id',()=>{const a=[],x=saveAssistant(a,{name:'Study buddy',instructions:'Teach'});assert.ok(x.id);saveAssistant(a,{id:x.id,name:'Study coach',instructions:'Teach clearly'});assert.equal(a.length,1);assert.equal(a[0].name,'Study coach')});
test('deletes custom assistants only',()=>{const a=[{id:'c'},{id:'b',builtin:true}];assert.equal(removeAssistant(a,'c'),true);assert.equal(removeAssistant(a,'b'),false)});
test('filters by query and category',()=>{const a=[{id:'1',name:'Code Partner',category:'Development',description:'Debug apps'},{id:'2',name:'Writing Coach',category:'Writing'}];assert.deepEqual(filterAssistants(a,'debug').map(x=>x.id),['1']);assert.deepEqual(filterAssistants(a,'','writing').map(x=>x.id),['2']);assert.deepEqual(filterAssistants(null),[])});

test('duplicates built-in and custom assistants into independent editable copies',()=>{const items=[];const copy=duplicateAssistant(items,BUILTIN_ASSISTANTS[0],123);assert.ok(copy.id.startsWith('assistant-copy-123-'));assert.equal(copy.name,'Copy of General Assistant');assert.equal(copy.instructions,BUILTIN_ASSISTANTS[0].instructions);assert.equal(items.length,1);copy.instructions='Changed';assert.notEqual(BUILTIN_ASSISTANTS[0].instructions,copy.instructions);assert.equal(duplicateAssistant(null,BUILTIN_ASSISTANTS[0]),null);assert.equal(duplicateAssistant([],{}),null)});

test('sorts assistants by favorites, recent usage, and name without mutating input', async()=>{
 const {sortAssistants}=await import('../assistant-utils.mjs');
 const items=[{id:'b',name:'Beta'},{id:'a',name:'Alpha'},{id:'c',name:'Charlie'}];
 assert.deepEqual(sortAssistants(items,{mode:'favorites',favorites:['b']}).map(x=>x.id),['b','a','c']);
 assert.deepEqual(sortAssistants(items,{mode:'recent',recentlyUsed:{a:10,c:30}}).map(x=>x.id),['c','a','b']);
 assert.deepEqual(sortAssistants(items,{mode:'name'}).map(x=>x.id),['a','b','c']);
 assert.deepEqual(items.map(x=>x.id),['b','a','c']);
 assert.deepEqual(sortAssistants(null),[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendRecoverySnapshot } from './storage-recovery.mjs';
const now=2_000_000_000_000;
const backup=ids=>({format:'chta-gjk-local-backup',chats:ids.map(id=>({id,messages:[{id:id+'-1'},{id:id+'-2'}]})),folders:[]});
const candidate=(id,createdAt,data,score=90)=>({id,createdAt,backup:data,integrityVerified:true,quality:{score,grade:score>=90?'excellent':'good',label:score>=90?'Excellent':'Good',chatCount:data.chats.length,messageCount:data.chats.length*2}});
test('excludes unverified and invalid snapshots',()=>{
 const valid=candidate('ok',now-1000,backup(['a']));
 const result=recommendRecoverySnapshot([{...valid,integrityVerified:false},{...valid,id:'bad',quality:{score:0,grade:'invalid'}}],backup(['a']),now);
 assert.equal(result.recommended,null);assert.deepEqual(result.candidates,[]);
});
test('balances quality, freshness and overlap with current chats',()=>{
 const result=recommendRecoverySnapshot([candidate('newer',now-500,backup(['x']),95),candidate('overlap',now-2000,backup(['a','b','c']),86)],backup(['a','b','c']),now);
 assert.equal(result.recommended.id,'overlap');assert.equal(result.recommended.comparison.sharedChats,3);
});
test('returns ranked alternatives and handles empty history',()=>{
 const result=recommendRecoverySnapshot([candidate('older',now-10*86400000,backup(['a']),80),candidate('newer',now-1000,backup(['a']),80)],backup(['a']),now);
 assert.equal(result.recommended.id,'newer');assert.equal(result.alternatives.length,1);
 assert.equal(recommendRecoverySnapshot([],backup(['a']),now).recommended,null);
});

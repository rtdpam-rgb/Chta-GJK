import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecoverySnapshotTimeline } from './storage-recovery.mjs';
const makeBackup=(ids,messages=1,folders=0)=>({format:'chta-gjk-local-backup',chats:ids.map(id=>({id,messages:Array.from({length:messages},(_,i)=>({id:id+'-'+i}))})),folders:Array.from({length:folders},(_,i)=>({id:'folder-'+i}))});
const item=(id,createdAt,backup)=>({id,createdAt,backup,integrityVerified:true});
test('timeline compares each verified snapshot with the previous older point',()=>{
 const timeline=buildRecoverySnapshotTimeline([
  item('new',300,makeBackup(['a','c'],4,3)),
  item('old',100,makeBackup(['a','b'],2,1)),
  item('middle',200,makeBackup(['a','b','c'],2,2)),
  {...item('unverified',400,makeBackup(['z'])),integrityVerified:false}
 ]);
 assert.deepEqual(timeline.map(x=>x.id),['new','middle','old']);
 const newest=timeline[0];
 assert.equal(newest.changes.addedChats,0);
 assert.equal(newest.changes.removedChats,1);
 assert.equal(newest.changes.messageDelta,2);
 assert.equal(newest.changes.folderDelta,1);
 assert.equal(newest.folderCount,3);
 assert.equal(timeline[2].baseline,true);
});
test('timeline ignores malformed, duplicate and unverified records',()=>{
 const valid=item('same',10,makeBackup(['a']));
 const result=buildRecoverySnapshotTimeline([valid,{...valid,createdAt:20},item('bad',30,null),{...valid,id:'no',integrityVerified:false}]);
 assert.equal(result.length,1);assert.equal(result[0].id,'same');
});
test('empty timeline is safe',()=>assert.deepEqual(buildRecoverySnapshotTimeline(null),[]));

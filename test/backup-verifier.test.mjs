import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyBackupPayload} from '../backup-verifier.mjs';

const validBackup={format:'chta-gjk-local-backup',version:2,chats:[{}],folders:[]};
const inspectImportData=backup=>backup?.format==='chta-gjk-local-backup'
  ? {kind:'Full backup',version:backup.version,chatCount:backup.chats.length,folderCount:backup.folders.length,exportedAt:'2026-12-04T00:00:00.000Z'}
  : null;

test('verifies a standard backup without changing it',async()=>{
  const result=await verifyBackupPayload(validBackup,{inspectImportData});
  assert.equal(result.valid,true);
  assert.equal(result.type,'standard');
  assert.equal(result.metadata.chatCount,1);
});

test('checks transfer integrity before validating embedded backup',async()=>{
  const pack={format:'chta-gjk-device-transfer',version:1,backup:validBackup};
  const result=await verifyBackupPayload(pack,{inspectImportData,inspectTransferPack:async()=>true});
  assert.equal(result.valid,true);
  assert.equal(result.type,'transfer');
  const rejected=await verifyBackupPayload(pack,{inspectImportData,inspectTransferPack:async()=>false});
  assert.equal(rejected.valid,false);
  assert.equal(rejected.reason,'integrity-check-failed');
});

test('requires a passphrase and verifies encrypted plaintext',async()=>{
  const envelope={format:'chta-gjk-encrypted-backup',version:1};
  const missing=await verifyBackupPayload(envelope,{inspectImportData,decryptBackup:async()=>validBackup});
  assert.equal(missing.requiresPassphrase,true);
  const verified=await verifyBackupPayload(envelope,{inspectImportData,decryptBackup:async(_file,password)=>password==='correct horse'?validBackup:null,passphrase:'correct horse'});
  assert.equal(verified.valid,true);
  assert.equal(verified.type,'encrypted');
});

test('rejects invalid files and failed decryption',async()=>{
  assert.equal((await verifyBackupPayload(null,{inspectImportData})).valid,false);
  const failed=await verifyBackupPayload({format:'chta-gjk-encrypted-backup'},{inspectImportData,decryptBackup:async()=>{throw new Error('wrong password')},passphrase:'incorrect'});
  assert.equal(failed.reason,'decrypt-failed');
  assert.equal((await verifyBackupPayload({format:'random'},{inspectImportData})).valid,false);
});

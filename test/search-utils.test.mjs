import test from 'node:test';
import assert from 'node:assert/strict';
import { searchChats } from '../search-utils.mjs';

const chats = [
  {id:'a',title:'Weekend planning',tag:'travel',updated:10,messages:[
    {role:'user',text:'Plan a weekend trip to Jaipur'},
    {role:'assistant',text:'Here are three places to visit'}
  ]},
  {id:'b',title:'Study notes',tag:'learning',updated:20,messages:[
    {role:'user',text:'Explain quantum computing in simple words'},
    {role:'assistant',text:'Quantum bits can represent states'}
  ]},
  {id:'c',title:'Archived Jaipur ideas',tag:'travel',archived:true,updated:5,messages:[
    {role:'user',text:'Jaipur food and markets'},
    {role:'assistant',text:'Try local food in Jaipur'}
  ]}
];

test('search is case-insensitive and matches all query words', () => {
  const results = searchChats(chats, 'JAIPUR weekend');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'a');
  assert.equal(results[0].matchCount, 1);
});

test('search counts matching messages and keeps archived conversations discoverable', () => {
  const results = searchChats(chats, 'jaipur');
  const archived = results.find(item => item.id === 'c');
  assert.ok(archived);
  assert.equal(archived.archived, true);
  assert.equal(archived.matchCount, 2);
  assert.equal(archived.matchedRole, 'user');
});

test('title and tag matches are searchable and title matches rank first', () => {
  const results = searchChats(chats, 'study');
  assert.equal(results[0].id, 'b');
  assert.equal(results[0].matchedRole, 'title');
  assert.equal(results[0].matchCount, 0);
});

test('empty and whitespace-only queries return no results', () => {
  assert.deepEqual(searchChats(chats, ''), []);
  assert.deepEqual(searchChats(chats, '   '), []);
});

test('queries whose words are spread across title and messages still find the chat', () => {
  const results = searchChats(chats, 'weekend three');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'a');
  assert.equal(results[0].matchCount, 0);
  assert.match(results[0].snippet, /weekend trip/i);
  assert.equal(results[0].matchedRole, 'user');
});

test('search ignores punctuation differences between the query and saved text', () => {
  const results = searchChats(chats, 'weekend, trip!');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'a');
});

test('search applies Unicode compatibility normalization', () => {
  const fullWidthChat = [{
    id: 'unicode',
    title: 'Study notes',
    messages: [{ role: 'user', text: 'Ｃｏｍｐｕｔｉｎｇ basics' }]
  }];
  const results = searchChats(fullWidthChat, 'computing');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'unicode');
});

test('search keeps Hindi text searchable after Unicode normalization', () => {
  const hindiChats = [{
    id: 'hindi',
    title: 'हिंदी नोट्स',
    messages: [{ role: 'user', text: 'भारत की राजधानी दिल्ली है।' }]
  }];
  const results = searchChats(hindiChats, 'राजधानी दिल्ली');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'hindi');
});

test('search snippets point to the match after punctuation and repeated whitespace', () => {
  const text = 'word,   '.repeat(40) + 'TARGET ' + 'tail '.repeat(30);
  const results = searchChats([
    { id:'long', title:'Long message', messages:[{role:'assistant',text}], updated:30 }
  ], 'target');
  assert.equal(results.length, 1);
  assert.match(results[0].snippet, /TARGET/i);
});

test('search safely handles malformed chat collections and missing message arrays', () => {
  assert.deepEqual(searchChats(null, 'needle'), []);
  const results = searchChats([{id:'empty',title:'',messages:null}], 'new');
  assert.equal(results.length, 1);
  assert.equal(results[0].title, 'New chat');
});

test('search snippets map normalized offsets back across punctuation and compatibility characters', () => {
  const text = ('word!!!   '.repeat(60)) + 'ＴＡＲＧＥＴ ' + 'tail '.repeat(30);
  const results = searchChats([
    { id:'normalized-long', title:'Long normalized message', messages:[{role:'assistant',text}], updated:40 }
  ], 'target');
  assert.equal(results.length, 1);
  assert.match(results[0].snippet, /ＴＡＲＧＥＴ/i);
});

test('speaker filter searches only the selected message role', () => {
  const results = searchChats(chats, 'quantum', { role: 'assistant' });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'b');
  assert.equal(results[0].matchedRole, 'assistant');
  const userResults = searchChats(chats, 'explain', { role: 'user' });
  assert.equal(userResults.length, 1);
  assert.equal(userResults[0].id, 'b');
  assert.equal(userResults[0].matchedRole, 'user');
});

test('date filters include both boundary dates and exclude chats outside the range', () => {
  const dated = [
    {id:'before',title:'Notes',updated:new Date(2026,0,1,12).getTime(),messages:[{role:'user',text:'needle'}]},
    {id:'inside',title:'Notes',updated:new Date(2026,0,2,12).getTime(),messages:[{role:'user',text:'needle'}]},
    {id:'after',title:'Notes',updated:new Date(2026,0,3,12).getTime(),messages:[{role:'user',text:'needle'}]}
  ];
  const results = searchChats(dated, 'needle', {from:'2026-01-02',to:'2026-01-02'});
  assert.deepEqual(results.map(item=>item.id), ['inside']);
});

test('speaker filters do not accidentally match chat titles or tags', () => {
  const onlyTitle = [{id:'title-only',title:'quantum notes',tag:'quantum',messages:[]}];
  assert.deepEqual(searchChats(onlyTitle, 'quantum', {role:'user'}), []);
});

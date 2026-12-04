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
});

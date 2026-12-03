'use strict';
// Browser-independent behavioral tests with separate phone storage and minimal DOM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'notes-share.js'), 'utf8');
const prefix = 'matsuyama-2026-note-v1:';
const inboxKey = 'matsuyama-2026-received-notes-v1';
const id = 'd2-kadoya';
let passed = 0;
function test(name, action) { action(); passed++; console.log('PASS ' + name); }
function storage(initial = {}) {
 const values = new Map(Object.entries(initial));
 return {
  values, failWrites:false,
  get length() { return values.size; },
  key(index) { return [...values.keys()][index] ?? null; },
  getItem(key) { return values.get(key) ?? null; },
  setItem(key, value) { if (this.failWrites) throw new Error('QuotaExceededError'); values.set(key, String(value)); },
  removeItem(key) { values.delete(key); }
 };
}
function phone(store = storage(), hash = '') {
 const elements = new Map(), listeners = new Map();
 function element(tag = 'div') {
  return {
   tagName:tag, children:[], textContent:'', hidden:false, value:'', listeners:{},
   append(...children) { this.children.push(...children); },
   replaceChildren(...children) { this.children = children; },
   addEventListener(name, fn) { this.listeners[name] = fn; },
   showModal() { this.open = true; }, close() { this.open = false; },
   focus() {}, select() {}, click() {}
  };
 }
 const document = {
  getElementById(key) { if (!elements.has(key)) elements.set(key, element()); return elements.get(key); },
  createElement:element
 };
 const context = {
  document, localStorage:store, navigator:{}, module:{exports:{}},
  location:{origin:'https://mizi150622-ctrl.github.io',pathname:'/matsuyama-trip/',search:'',hash},
  TextEncoder, TextDecoder, Uint8Array, btoa, atob, URL, Blob,
  Event:class Event { constructor(type) { this.type = type; } },
  tripNoteDrafts:new Map(),
  setTimeout() { return 1; },
  addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
  dispatchEvent(event) { for (const fn of listeners.get(event.type) || []) fn(event); }
 };
 context.window = context;
 context.history = {replaceState(_state, _title, url) { context.location.hash = new URL(url, context.location.origin).hash; }};
 vm.createContext(context);
 vm.runInContext(source, context, {filename:'notes-share.js'});
 return {
  context, store, elements, codec:context.module.exports, api:context.MatsuyamaOpinions,
  receive(data) { context.location.hash = '#opinions=' + context.module.exports.encode(data); context.MatsuyamaOpinions.receiveHash(); },
  storedInbox() { return JSON.parse(store.getItem(inboxKey) || '[]'); },
  status() { return document.getElementById('opinion-status').textContent; }
 };
}
function snapshot(text, hour = 1, noteId = id) {
 return {version:1,sentAt:`2026-12-03T${String(hour).padStart(2, '0')}:00:00.000Z`,notes:[{id:noteId,text}]};
}
function texts(node) { return [node.textContent, ...node.children.flatMap(texts)]; }

test('two phones transfer Korean, emoji, newlines while retaining receiver local notes', () => {
 const mom = phone(storage({[prefix + id]:'도미밥 먹고 싶어 🍊\n엄마 의견!',unrelated:'must not be shared'}));
 const daughter = phone(storage({[prefix + id]:'내가 적은 원래 의견'}));
 const sent = mom.api.collect();
 assert.equal(sent.notes.length, 1);
 const encoded = mom.codec.encode(sent);
 assert.equal(daughter.codec.decode(encoded).notes[0].text, '도미밥 먹고 싶어 🍊\n엄마 의견!');
 daughter.context.location.hash = '#opinions=' + encoded;
 daughter.api.receiveHash();
 assert.equal(daughter.store.getItem(prefix + id), '내가 적은 원래 의견');
 assert.equal(daughter.api.latest(id).text, sent.notes[0].text);
 assert.equal(daughter.context.location.hash, '#itinerary');
 assert.equal(mom.store.getItem(inboxKey), null);
 const reopened = phone(daughter.store);
 assert.equal(reopened.api.latest(id).text, sent.notes[0].text);
});

test('same link deduplicates while A -> B -> A retains the new A timestamp', () => {
 const p = phone();
 const a = snapshot('A', 1), b = snapshot('B', 2), newA = snapshot('A', 3);
 p.receive(a); p.receive(a);
 assert.equal(p.storedInbox().length, 1);
 p.receive(b); p.receive(newA);
 assert.equal(p.storedInbox().length, 3);
 assert.equal(p.api.latest(id).text, 'A');
 assert.equal(p.api.latest(id).sentAt, newA.sentAt);
});

test('older links do not regress latest opinion', () => {
 const p = phone();
 p.receive(snapshot('최신 의견', 5));
 p.receive(snapshot('예전 의견', 2));
 assert.equal(p.api.latest(id).text, '최신 의견');
 assert.equal(p.storedInbox().length, 2);
});

test('deleted itinerary IDs and omitted opinions remain readable', () => {
 const p = phone();
 p.receive(snapshot('지난 일정 의견', 1, 'd2-goshiki'));
 p.receive({version:1,sentAt:'2026-12-03T02:00:00Z',notes:[]});
 assert.equal(p.api.latest('d2-goshiki').text, '지난 일정 의견');
 assert(texts(p.elements.get('opinion-received-list')).some(t => t.includes('이전 일정 · d2-goshiki')));
});

test('partially corrupted inbox preserves valid entries and original raw recovery', () => {
 const good = snapshot('정상 기록', 1, 'd1-flight');
 const raw = JSON.stringify([good, {broken:true}]);
 const p = phone(storage({[inboxKey]:raw}));
 assert.equal(p.api.latest('d1-flight').text, '정상 기록');
 p.receive(snapshot('새 기록', 2));
 assert.equal(p.storedInbox().length, 2);
 assert.equal(p.api.latest('d1-flight').text, '정상 기록');
 const recoveryKey = [...p.store.values.keys()].find(k => k.startsWith(inboxKey + '-recovery-'));
 assert(recoveryKey);
 assert.equal(p.store.getItem(recoveryKey), raw);
});

test('invalid inbox JSON is preserved as a recovery copy', () => {
 const p = phone(storage({[inboxKey]:'{invalid JSON'}));
 p.receive(snapshot('새 기록'));
 const recoveryKey = [...p.store.values.keys()].find(k => k.startsWith(inboxKey + '-recovery-'));
 assert.equal(p.store.getItem(recoveryKey), '{invalid JSON');
 assert.equal(p.storedInbox().length, 1);
});

test('quota failure retains received text in memory and keeps original link', () => {
 const store = storage({[prefix + id]:'원래 기록'});
 store.failWrites = true;
 const p = phone(store);
 p.receive(snapshot('저장 실패해도 읽을 수 있는 내용 🍊'));
 assert.equal(p.api.latest(id).text, '저장 실패해도 읽을 수 있는 내용 🍊');
 assert.equal(store.getItem(prefix + id), '원래 기록');
 assert.equal(store.getItem(inboxKey), null);
 assert(p.context.location.hash.startsWith('#opinions='));
 assert.match(p.status(), /저장하지 못했어요/);
});

test('malformed links and invalid payload schemas leave stored data untouched', () => {
 const p = phone(storage({[prefix + id]:'보존할 기록'}));
 p.receive(snapshot('받은 기록'));
 const before = JSON.stringify([...p.store.values]);
 for (const encoded of ['%%%','eyJ2ZXJzaW9uIjoyfQ', 'x'.repeat(260000)]) {
  p.context.location.hash = '#opinions=' + encoded;
  p.api.receiveHash();
  assert.equal(JSON.stringify([...p.store.values]), before);
  assert.equal(p.api.latest(id).text, '받은 기록');
  assert.match(p.status(), /읽지 못했어요/);
 }
 assert.throws(() => p.codec.encode({version:1,sentAt:'bad-date',notes:[]}));
 assert.throws(() => p.codec.encode(snapshot('x', 1, '__proto__')));
 assert.throws(() => p.codec.encode({...snapshot('x'),notes:[{id,text:'a'},{id,text:'b'}]}));
});

test('HTML-like opinions are rendered as literal text', () => {
 const p = phone();
 const hostile = '<img src=x onerror=alert(1)> & <script>bad()</script>';
 p.receive(snapshot(hostile));
 assert(texts(p.elements.get('opinion-received-list')).includes(hostile));
 assert.equal(p.api.latest(id).text, hostile);
});

test('second tab merges newly saved records and refreshes on storage event', () => {
 const store = storage();
 const first = phone(store), second = phone(store);
 first.receive(snapshot('첫 탭 기록', 1, 'd1-flight'));
 second.receive(snapshot('둘째 탭 기록', 2, 'd2-kadoya'));
 assert.equal(second.storedInbox().length, 2);
 first.context.dispatchEvent({type:'storage',key:inboxKey});
 assert.equal(first.api.latest('d2-kadoya').text, '둘째 탭 기록');
 assert.equal(first.api.latest('d1-flight').text, '첫 탭 기록');
});

test('unsaved in-memory drafts override stale local text during export', () => {
 const p = phone(storage({[prefix + id]:'오래된 저장 내용'}));
 p.context.tripNoteDrafts.set(id, {value:'저장 실패한 새 의견',saved:false});
 assert.equal(p.api.collect().notes[0].text, '저장 실패한 새 의견');
 p.context.tripNoteDrafts.set(id, {value:'',saved:false});
 assert.equal(p.api.collect().notes.length, 0);
});

console.log(`All ${passed} opinion sharing tests passed.`);

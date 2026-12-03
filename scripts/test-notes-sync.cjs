const assert = require('node:assert/strict');
const {createClient,NOTE_PREFIX}=require('../notes-sync.js');
let count=0;
const uuid=()=>`00000000-0000-4000-8000-${String(++count).padStart(12,'0')}`;
class Storage {
 constructor(seed={}){this.data=new Map(Object.entries(seed));}
 get length(){return this.data.size;}
 key(i){return [...this.data.keys()][i];}
 getItem(k){return this.data.get(k)??null;}
 setItem(k,v){if(this.fail)throw Error('quota');this.data.set(k,v);}
 removeItem(k){if(this.fail)throw Error('quota');this.data.delete(k);}
}
function server(){
 const notes=new Map();let offline=false, hold;
 const fetcher=async(url,options)=>{
  if(offline)throw Error('offline');
  const token=options.headers.Authorization;
  if(!options.method)return {ok:true,status:200,json:async()=>({notes:[...notes.values()].filter(n=>n.token===token).map(({token,...n})=>n)})};
  const id=url.split('/').pop(),body=JSON.parse(options.body),key=token+':'+id+':'+body.device,current=notes.get(key);
  if(hold){const wait=hold;hold=null;await wait;}
  if((current?.revision??null)!==body.baseRevision)return {ok:false,status:409,json:async()=>({error:'conflict',note:current})};
  const note={id,device:body.device,text:body.text,revision:uuid(),updatedAt:new Date().toISOString()};notes.set(key,{...note,token});return {ok:true,status:200,json:async()=>({note})};
 };
 return {fetcher,notes,set offline(v){offline=v;},hold(p){hold=p;}};
}
const room='a'.repeat(64);
function phone(service,store=new Storage(),device=uuid()){return {store,device,client:createClient({storage:store,fetcher:service.fetcher,room,device,uuid})};}
async function sync(p){await p.client.refresh();await p.client.flush();}
(async()=>{
 let service=server(),mom=phone(service,new Storage({[NOTE_PREFIX+'d1-arrival']:'엄마의 도미밥 🍊\n두 줄'})),daughter=phone(service);
 await sync(mom);await sync(daughter);
 assert.equal(daughter.client.others('d1-arrival')[0].text,'엄마의 도미밥 🍊\n두 줄');assert.equal(mom.store.getItem(NOTE_PREFIX+'d1-arrival'),'엄마의 도미밥 🍊\n두 줄');console.log('PASS auto-migrates existing Korean/emoji notes and shows them on another phone');
 daughter.client.edit('d1-arrival','진경의 의견');await daughter.client.flush();await mom.client.refresh();assert.equal(mom.client.value('d1-arrival'),'엄마의 도미밥 🍊\n두 줄');assert.equal(mom.client.others('d1-arrival')[0].text,'진경의 의견');console.log('PASS both devices retain their own editable opinions and see the other');
 service.offline=true;mom.client.edit('d1-arrival','비행기 모드에서 수정');await mom.client.flush();assert.match(mom.client.status('d1-arrival'),/임시 저장|연결/);
 const reopened=phone(service,mom.store,mom.device);assert.equal(reopened.client.value('d1-arrival'),'비행기 모드에서 수정');service.offline=false;await sync(reopened);await daughter.client.refresh();assert.equal(daughter.client.others('d1-arrival')[0].text,'비행기 모드에서 수정');console.log('PASS offline edits survive reopening and upload after reconnect');
 const staleStore=new Storage({[NOTE_PREFIX+'d1-arrival']:'아주 오래된 폰 내용'}),sameDevice=phone(service,staleStore,mom.device);await sync(sameDevice);assert.equal(sameDevice.client.value('d1-arrival'),'비행기 모드에서 수정');assert.equal(sameDevice.client.state.legacy['d1-arrival'],'아주 오래된 폰 내용');console.log('PASS stale local migration never overwrites existing server content');
 const a=phone(service,reopened.store,mom.device),b=phone(service,reopened.store,mom.device);await a.client.refresh();await b.client.refresh();a.client.edit('d1-arrival','다른 창 A');b.client.edit('d1-arrival','다른 창 B');await a.client.flush();await b.client.flush();assert.equal(b.client.state.conflicts['d1-arrival'].draft,'다른 창 B');assert.equal(b.client.state.conflicts['d1-arrival'].server.text,'다른 창 A');b.client.resolve('d1-arrival','mine');await b.client.flush();assert.equal(b.client.value('d1-arrival'),'다른 창 B');console.log('PASS concurrent same-device edits preserve both copies and require explicit resolution');
 service=server();const fast=phone(service);await fast.client.refresh();let release;service.hold(new Promise(r=>release=r));fast.client.edit('d2-lunch','첫 입력');const sending=fast.client.flush();await Promise.resolve();fast.client.edit('d2-lunch','계속 입력한 최신 내용');release();await sending;await fast.client.flush();assert.equal(fast.client.value('d2-lunch'),'계속 입력한 최신 내용');assert.equal(fast.client.state.pending['d2-lunch'],undefined);console.log('PASS edits during in-flight save are not erased');
 const badStorage=new Storage();badStorage.fail=true;const unsaved=phone(service,badStorage);await unsaved.client.refresh();unsaved.client.edit('d2-lunch','저장소 오류여도 화면 유지');assert.equal(unsaved.client.value('d2-lunch'),'저장소 오류여도 화면 유지');assert.match(unsaved.client.status('d2-lunch'),/저장하지 못/);console.log('PASS storage failure retains in-memory draft with honest status');
 const missing=createClient({storage:new Storage(),fetcher:()=>{throw Error('must not fetch');},room:'',device:uuid(),uuid});missing.edit('d3-old-stop','이전 일정 의견');await missing.refresh();await missing.flush();assert.equal(missing.value('d3-old-stop'),'이전 일정 의견');assert.match(missing.status('d3-old-stop'),/연결 링크/);console.log('PASS disconnected visitors retain notes without unauthorized requests');
 assert.equal(missing.edit('__proto__','bad'),false);assert.equal(missing.edit('d1-arrival','x'.repeat(20001)),false);console.log('PASS invalid IDs and oversized input rejected');
 console.log('All 9 automatic opinion sync tests passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

/* Shared opinions: each browser owns its drafts; other browsers see live copies. */
(function(root) {
 'use strict';
 const API_ORIGIN = 'https://matsuyama-mom-december-2026.mizi150622.chatgpt.site';
 const NOTE_PREFIX='matsuyama-2026-note-v1:';
 const ROOM_KEY='matsuyama-2026-room-v1';
 const DEVICE_KEY='matsuyama-2026-device-v1';
 const validId=id=>typeof id==='string' && /^d[1-4]-[a-z0-9-]{1,80}$/.test(id);
 const validNote=n=>n && validId(n.id) && typeof n.device==='string' && typeof n.text==='string' && n.text.length<=20000 && typeof n.revision==='string';
 function createClient({storage,fetcher,room,device,uuid,onChange=()=>{},now=()=>Date.now()}) {
  const stateKey='matsuyama-2026-sync-v1:'+room;
  const journalPrefix=stateKey+':outbox:';
  let state={migrated:false,own:{},pending:{},conflicts:{},legacy:{}};
  let storageOK=true, connected=false, busy=false, fetching=false, lastError='', serverNotes=[];
  const drafts=new Map();
  try { const raw=storage.getItem(stateKey);if(raw){const value=JSON.parse(raw);if(!value||typeof value!=='object')throw Error('state');for(const key of ['own','pending','conflicts','legacy'])if(!value[key]||typeof value[key]!=='object'||Array.isArray(value[key]))throw Error('state');state=value;}}catch{storageOK=false;}
  // Individual queued writes survive a different tab saving an older state snapshot.
  try {for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(journalPrefix))continue;let pending;try{pending=JSON.parse(storage.getItem(key));}catch{continue;}if(!pending||!validId(pending.id)||typeof pending.text!=='string'||typeof pending.mutationId!=='string')continue;const current=state.pending[pending.id];if(!current||pending.editedAt>current.editedAt||(pending.editedAt===current.editedAt&&pending.mutationId>current.mutationId))state.pending[pending.id]=pending;}}catch{storageOK=false;}
  function persist(){try{storage.setItem(stateKey,JSON.stringify(state));storageOK=true;}catch{storageOK=false;}}
  function removeJournal(mutationId){try{storage.removeItem(journalPrefix+mutationId);}catch{storageOK=false;}}
  function journal(id,pending){try{storage.setItem(journalPrefix+pending.mutationId,JSON.stringify({id,...pending}));}catch{storageOK=false;}}
  function local(id){if(drafts.has(id))return drafts.get(id);try{return storage.getItem(NOTE_PREFIX+id)||'';}catch{storageOK=false;return '';}}
  function allLocal(){const result={};try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(NOTE_PREFIX)){const id=key.slice(NOTE_PREFIX.length);if(validId(id))result[id]=storage.getItem(key)||'';}}}catch{storageOK=false;}for(const [id,text] of drafts)result[id]=text;return result;}
  function notify(){onChange();}
  function queue(id,text,baseRevision){const previous=state.pending[id];state.pending[id]={text,baseRevision,mutationId:uuid(),editedAt:now()};journal(id,state.pending[id]);if(previous)removeJournal(previous.mutationId);delete state.conflicts[id];persist();}
  function edit(id,text){
   if(!validId(id)||typeof text!=='string'||text.length>20000)return false;
   drafts.set(id,text);try{if(text)storage.setItem(NOTE_PREFIX+id,text);else storage.removeItem(NOTE_PREFIX+id);}catch{storageOK=false;}
   if(room)queue(id,text,state.pending[id]?.baseRevision ?? state.own[id]?.revision ?? null);
   notify();return true;
  }
  function value(id){return state.pending[id]?.text ?? state.conflicts[id]?.draft ?? state.own[id]?.text ?? local(id);}
  function status(id){
   if(!storageOK)return '이 폰에 임시 저장하지 못했어요. 서버 저장 상태를 확인하고 닫기 전 내용을 복사해 주세요.';
   if(!room)return '두 분이 같은 연결 링크로 한 번 열면 자동 저장이 시작돼요. 지금 의견은 이 폰에 보관돼요.';
   if(state.conflicts[id])return '다른 창에서 수정한 내용과 겹쳤어요. 두 내용을 아래에서 확인해 주세요.';
   if(state.pending[id])return connected?'서버에 저장 중이에요…':'이 폰에 임시 저장했어요. 연결되면 자동 저장돼요.';
   if(!connected)return lastError || '서버에 연결하는 중이에요…';
   if(state.own[id])return '✓ 서버에 저장했어요. 다른 폰에서도 확인할 수 있어요.';
   return '입력하면 서버에 자동 저장돼요.';
  }
  async function request(path,options={}){
   const response=await fetcher(API_ORIGIN+path,{...options,headers:{Authorization:'Bearer '+room,'Content-Type':'application/json'},cache:'no-store',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(12000):undefined});
   let body={};try{body=await response.json();}catch{}
   return {response,body};
  }
  async function refresh(){
   if(!room||fetching||busy)return;
   fetching=true;
   try{
    const {response,body}=await request('/api/notes');
    if(!response.ok||!Array.isArray(body.notes)||!body.notes.every(validNote))throw Error(response.status===401||response.status===403?'연결 링크를 다시 확인해 주세요. 의견은 이 폰에 남아 있어요.':'서버 연결이 잠시 끊겼어요. 자동으로 다시 연결해요.');
    connected=true;lastError='';serverNotes=body.notes;
    for(const note of serverNotes.filter(n=>n.device===device))state.own[note.id]=note;
    if(!state.migrated){
     for(const [id,text] of Object.entries(allLocal())){
      if(!text.trim()||state.pending[id]||state.conflicts[id])continue;
      if(!state.own[id])queue(id,text,null);
      else if(text!==state.own[id].text)state.legacy[id]=text;
     }
     state.migrated=true;
    }
    persist();notify();
   }catch(error){connected=false;lastError=error.message||'서버에 연결하지 못했어요. 자동으로 다시 시도해요.';notify();}
   finally{fetching=false;}
  }
  async function flush(){
   if(!room||busy||fetching||!connected)return;
   busy=true;
   try{
    for(const id of Object.keys(state.pending)){
     const pending=state.pending[id];if(!pending||state.conflicts[id])continue;
     let result;
     try{result=await request('/api/notes/'+encodeURIComponent(id),{method:'PUT',body:JSON.stringify({device,text:pending.text,baseRevision:pending.baseRevision,mutationId:pending.mutationId})});}
     catch{connected=false;lastError='연결되면 임시 저장한 의견을 자동으로 올려요.';break;}
     const {response,body}=result;
     if(response.status===409){
      if(!validNote(body.note)){connected=false;break;}
      state.own[id]=body.note;
      // An acknowledged retry is already saved; preserve edits made while it was in flight.
      if(body.note.text===pending.text){
       if(state.pending[id]?.mutationId===pending.mutationId)delete state.pending[id];
       else if(state.pending[id])state.pending[id].baseRevision=body.note.revision;
      }else{
       const current=state.pending[id];
       state.conflicts[id]={draft:current?.text??pending.text,server:body.note};
       delete state.pending[id];
      }
     }else if(response.ok&&validNote(body.note)){
      state.own[id]=body.note;
      if(state.pending[id]?.mutationId===pending.mutationId)delete state.pending[id];
      else if(state.pending[id])state.pending[id].baseRevision=body.note.revision;
     }else{connected=false;lastError='서버 저장에 실패했어요. 의견은 이 폰에 남아 있으며 다시 시도해요.';break;}
     removeJournal(pending.mutationId);
     if(state.pending[id])journal(id,state.pending[id]);
     persist();notify();
    }
   }finally{busy=false;notify();}
  }
  function resolve(id,choice){const conflict=state.conflicts[id];if(!conflict)return;
   if(choice==='server'){state.legacy[id]=conflict.draft;drafts.delete(id);delete state.conflicts[id];persist();notify();}
   else{queue(id,conflict.draft,conflict.server.revision);notify();}
  }
  function others(id){return serverNotes.filter(n=>n.id===id&&n.device!==device&&n.text.trim()).sort((a,b)=>String(a.updatedAt).localeCompare(String(b.updatedAt)));}
  return {edit,value,status,refresh,flush,resolve,others,allLocal,get state(){return state;},get room(){return room;},get device(){return device;},get connected(){return connected;},get storageOK(){return storageOK;},get allRemote(){return serverNotes;}};
 }
 const exported={createClient,NOTE_PREFIX,ROOM_KEY,DEVICE_KEY,validId};
 if(typeof module!=='undefined'&&module.exports)module.exports=exported;
 if(!root.document)return;
 let room='',device='',identitySaved=true;
 try{room=localStorage.getItem(ROOM_KEY)||'';device=localStorage.getItem(DEVICE_KEY)||'';}catch{identitySaved=false;}
 const match=location.hash.match(/^#room=([a-f0-9]{64})$/);
 if(match){room=match[1];try{localStorage.setItem(ROOM_KEY,room);history.replaceState(null,'',location.pathname+location.search+'#itinerary');}catch{identitySaved=false;}}
 if(!/^[a-f0-9]{64}$/.test(room))room='';
 if(!/^[a-f0-9-]{36}$/.test(device)){device=crypto.randomUUID();try{localStorage.setItem(DEVICE_KEY,device);}catch{identitySaved=false;}}
 let debounce;
 const safeStorage={get length(){try{return localStorage.length;}catch{return 0;}},key:index=>localStorage.key(index),getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)};
 const client=createClient({storage:safeStorage,fetcher:(...args)=>fetch(...args),room,device,uuid:()=>crypto.randomUUID(),onChange:()=>render()});
 function makeText(tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
 function legacyRecords(){const records=[];
  for(const [id,text] of Object.entries(client.state.legacy))records.push({id,text});
  try{const inbox=JSON.parse(localStorage.getItem('matsuyama-2026-received-notes-v1')||'[]');if(Array.isArray(inbox))for(const snapshot of inbox)if(Array.isArray(snapshot?.notes))for(const note of snapshot.notes)if(validId(note.id)&&typeof note.text==='string')records.push(note);}catch{}
  return records.filter((note,i,all)=>all.findIndex(other=>other.id===note.id&&other.text===note.text)===i);
 }
 function renderArchive(){
  const list=document.getElementById('opinion-archive-list'),section=document.getElementById('opinion-archive');if(!list||!section)return;
  list.replaceChildren();const records=legacyRecords();
  for(const [id,text] of Object.entries(client.allLocal()))if(text.trim()&&!root.tripNoteLabels?.[id])records.push({id,text});
  for(const note of client.allRemote)if(note.text.trim()&&!root.tripNoteLabels?.[note.id]&&!records.some(n=>n.id===note.id&&n.text===note.text))records.push(note);
  section.hidden=!records.length;
  for(const note of records){const article=document.createElement('article');article.append(makeText('strong',root.tripNoteLabels?.[note.id]||'이전 일정 · '+note.id),makeText('p',note.text));list.append(article);}
 }
 function render(){
  const info=document.getElementById('memo-storage-info');if(info)info.textContent=!identitySaved?'연결 정보를 이 폰에 저장하지 못했어요. 연결 링크를 보관하고 브라우저 저장 설정을 확인해 주세요.':room?'입력하면 자동 저장되고, 다른 폰의 의견은 약 3초마다 새로 표시돼요.':'처음 한 번만 두 분이 같은 연결 링크로 열어 주세요. 이후에는 의견이 자동 저장돼요.';
  document.querySelectorAll('[data-note-id]').forEach(field=>{
   const id=field.dataset.noteId,memo=field.closest('.stop-memo'),content=memo.querySelector('.memo-content');
   const next=client.value(id);if(document.activeElement!==field&&field.value!==next)field.value=next;
   const status=document.getElementById('memo-status-'+id);status.textContent=client.status(id);status.classList.toggle('memo-error',!client.storageOK||!!client.state.conflicts[id]);
   let box=content.querySelector('.live-opinions');if(!box){box=document.createElement('div');box.className='live-opinions';content.prepend(box);}box.replaceChildren();
   const others=client.others(id);for(const note of others){const entry=document.createElement('div');entry.className='received-opinion';entry.append(makeText('strong','다른 폰에서 남긴 의견'),makeText('p',note.text));box.append(entry);}
   const conflict=client.state.conflicts[id];if(conflict){const entry=document.createElement('div');entry.className='opinion-conflict';entry.append(makeText('strong','다른 창에 저장된 의견'),makeText('p',conflict.server.text||'(빈 의견)'));for(const [choice,label] of [['mine','내 초안으로 저장'],['server','서버 의견 사용']]){const button=makeText('button',label,'button outline');button.type='button';button.addEventListener('click',()=>{client.resolve(id,choice);client.flush();});entry.append(button);}box.append(entry);}
   let badge=memo.querySelector('.received-badge');const signature=JSON.stringify([others.map(n=>[n.device,n.revision]),conflict?.server.revision]);if(others.length||conflict){if(!badge){badge=makeText('span','함께 보는 의견','received-badge');memo.querySelector('summary').append(badge);}if(memo.dataset.receivedRevision!==signature)memo.open=true;}else badge?.remove();memo.dataset.receivedRevision=signature;
  });renderArchive();
 }
 function bind(panel){panel.querySelectorAll('[data-note-id]').forEach(field=>{if(field.dataset.syncBound)return;field.dataset.syncBound='true';field.maxLength=20000;field.value=client.value(field.dataset.noteId);field.addEventListener('input',()=>{client.edit(field.dataset.noteId,field.value);clearTimeout(debounce);debounce=setTimeout(()=>client.flush(),500);});field.addEventListener('blur',render);});render();}
 async function tick(){if(document.hidden)return;await client.refresh();await client.flush();}
 root.MatsuyamaSync={client,bind,render};
 root.addEventListener('online',tick);root.addEventListener('focus',tick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
 setInterval(tick,3000);tick();
})(typeof window==='undefined'?globalThis:window);

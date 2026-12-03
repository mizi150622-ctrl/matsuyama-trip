/* Portable opinion snapshots. No credentials or notes are sent to a server. */
(function (root) {
 'use strict';
 const prefix = 'matsuyama-2026-note-v1:';
 const inboxKey = 'matsuyama-2026-received-notes-v1';
 const hashPrefix = '#opinions=';
 const maxBytes = 180000;
 function validate(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.notes) || data.notes.length > 100 ||
      typeof data.sentAt !== 'string' || !Number.isFinite(Date.parse(data.sentAt))) throw Error('Invalid opinions');
  const seen = new Set();
  for (const note of data.notes) {
   if (!note || typeof note.id !== 'string' || !/^d[1-4]-[a-z0-9-]{1,80}$/.test(note.id) || seen.has(note.id) ||
       typeof note.text !== 'string' || !note.text.trim() || note.text.length > 20000) throw Error('Invalid note');
   seen.add(note.id);
  }
  if (new TextEncoder().encode(JSON.stringify(data)).length > maxBytes) throw Error('Opinions too large');
  return {version:1, sentAt:data.sentAt, notes:data.notes.map(n=>({id:n.id,text:n.text}))};
 }
 function encode(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(validate(data)));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 function decode(encoded) {
  if (!encoded || encoded.length > maxBytes * 1.4 || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw Error('Invalid link');
  const binary = atob(encoded.replace(/-/g,'+').replace(/_/g,'/'));
  return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0)))));
 }
 function merge(inbox, snapshot) {
  const key = JSON.stringify(snapshot);
  return inbox.some(s=>JSON.stringify(s)===key) ? inbox : [...inbox,snapshot];
 }
 const api = {prefix,inboxKey,hashPrefix,validate,encode,decode,merge};
 if (typeof module !== 'undefined' && module.exports) module.exports = api;
 if (!root.document) return;
 let inbox = [], saved = true;
 function readInbox() {
  const raw=localStorage.getItem(inboxKey)||'[]';
  let data;try{data=JSON.parse(raw);}catch{return {items:[],bad:true,raw};}
  if(!Array.isArray(data))return {items:[],bad:true,raw};
  const items=[];let bad=false;
  for(const item of data){try{items.push(validate(item));}catch{bad=true;}}
  return {items,bad,raw};
 }
 try {inbox=readInbox().items;} catch {saved=false;}
 const status = document.getElementById('opinion-status');
 const panel = document.getElementById('opinion-received-list');
 const shareDialog = document.getElementById('opinion-share-dialog');
 const shareUrl = document.getElementById('opinion-share-url');
 const sentLabel = stamp => new Date(stamp).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const nameOf = id => root.tripNoteLabels?.[id] || '이전 일정 · '+id;
 function latest(id) {for(const s of inbox.slice().sort((a,b)=>Date.parse(b.sentAt)-Date.parse(a.sentAt))){const n=s.notes.find(n=>n.id===id);if(n)return {...n,sentAt:s.sentAt};}return null;}
 function render() {
  panel.replaceChildren();
  for (const snapshot of inbox.slice().sort((a,b)=>Date.parse(b.sentAt)-Date.parse(a.sentAt))) {
   const heading=document.createElement('h4');heading.textContent=sentLabel(snapshot.sentAt)+'에 보낸 의견';panel.append(heading);
   for(const note of snapshot.notes){const item=document.createElement('article');const title=document.createElement('strong');title.textContent=nameOf(note.id);const body=document.createElement('p');body.textContent=note.text;item.append(title,body);panel.append(item);}
  }
  document.getElementById('opinion-inbox').hidden=!inbox.length;
  document.getElementById('opinion-received-count').textContent=String(new Set(inbox.flatMap(s=>s.notes.map(n=>n.id))).size);
  root.dispatchEvent(new Event('opinions-updated'));
 }
 function receive(snapshot, fromHash=false) {
  snapshot=validate(snapshot);
  saved=false;
  try {
   const stored=readInbox();
   for(const item of stored.items)inbox=merge(inbox,item);
   inbox=merge(inbox,snapshot);
   if(stored.bad)localStorage.setItem(inboxKey+'-recovery-'+Date.now(),stored.raw);
   localStorage.setItem(inboxKey,JSON.stringify(inbox));saved=true;
  }catch{inbox=merge(inbox,snapshot);} 
  render();
  status.textContent=saved?'받은 의견을 저장했어요. 일정 아래 의견 칸과 ‘받은 의견 모아보기’에서 볼 수 있어요.':'받은 의견을 화면에 표시했지만 이 기기에 저장하지 못했어요. 링크나 파일을 보관해 주세요.';
  if(fromHash && saved) history.replaceState(null,'',location.pathname+location.search+'#itinerary');
  if(root.showReceivedNoteDay && snapshot.notes.length)root.showReceivedNoteDay(snapshot.notes[0].id);
 }
 function receiveHash() {
  if(!location.hash.startsWith(hashPrefix))return;
  try{receive(decode(location.hash.slice(hashPrefix.length)),true);}catch{status.textContent='의견 링크를 읽지 못했어요. 엄마 폰에서 의견 보내기를 다시 눌러 보내 주세요. 기존 의견은 그대로예요.';}
 }
 function collect() {
  const notes=new Map();
  try {for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(prefix))notes.set(key.slice(prefix.length),localStorage.getItem(key)||'');}}catch{}
  for(const [id,draft] of root.tripNoteDrafts || [])notes.set(id,draft.value);
  return validate({version:1,sentAt:new Date().toISOString(),notes:[...notes].filter(([,v])=>v.trim()).map(([id,text])=>({id,text}))});
 }
 function download(data) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='matsuyama-opinions.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function shareOpinions(copyOnly=false) {
  let snapshot, url;
  try{snapshot=collect();if(!snapshot.notes.length){status.textContent='이 폰에 적은 의견이 없어요. 의견을 적은 엄마 폰에서 이 버튼을 눌러 주세요.';return;}url=location.origin+location.pathname+hashPrefix+encode(snapshot);}catch{status.textContent='의견을 보내지 못했어요. 한 의견을 20,000자 이내로 줄여 주세요. 기존 내용은 그대로예요.';return;}
  if(url.length>7000){
   const file=new File([JSON.stringify(snapshot)],'matsuyama-opinions.json',{type:'application/json'});
   if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'엄마의 의견',text:'여행 사이트에서 의견 파일 열기를 눌러 주세요.'});return;}catch(e){if(e.name==='AbortError')return;}}
   download(snapshot);status.textContent='의견이 길어 파일로 저장했어요. 카톡으로 파일을 보내고 받는 폰에서 ‘의견 파일 열기’를 눌러 주세요.';return;
  }
  if(copyOnly){try{await navigator.clipboard.writeText(url);status.textContent='의견 링크를 복사했어요. 카톡에 붙여넣어 보내 주세요.';return;}catch{}}
  if(!copyOnly && navigator.share){try{await navigator.share({title:'엄마의 의견 · 마쓰야마',text:'이 링크를 열면 일정별 의견을 볼 수 있어요.',url});return;}catch(e){if(e.name==='AbortError')return;}}
  shareUrl.value=url;shareDialog.showModal();shareUrl.focus();shareUrl.select();
 }
 document.getElementById('send-opinions').addEventListener('click',()=>shareOpinions());
 document.getElementById('copy-opinions-direct').addEventListener('click',()=>shareOpinions(true));
 document.getElementById('copy-opinions').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(shareUrl.value);shareDialog.close();status.textContent='의견 링크를 복사했어요. 카톡에 붙여넣어 보내 주세요.';}catch{shareUrl.focus();shareUrl.select();document.getElementById('opinion-copy-status').textContent='주소를 길게 눌러 복사해 주세요.';}});
 document.getElementById('close-opinion-share').addEventListener('click',()=>shareDialog.close());
 document.getElementById('open-opinions').addEventListener('click',()=>document.getElementById('opinion-file').click());
 document.getElementById('opinion-file').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try{if(file.size>maxBytes)throw Error('Too big');receive(JSON.parse(await file.text()));}catch{status.textContent='의견 파일을 읽지 못했어요. 의견 보내기로 받은 파일인지 확인해 주세요. 기존 의견은 그대로예요.';}event.target.value='';
 });
 root.addEventListener('hashchange',receiveHash);
 root.addEventListener('storage',event=>{if(event.key===inboxKey){try{for(const item of readInbox().items)inbox=merge(inbox,item);render();}catch{}}});
 root.MatsuyamaOpinions={latest,render,collect,receiveHash};
 render();receiveHash();
})(typeof window==='undefined'?globalThis:window);

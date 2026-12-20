/* ExamOS cloud sync: offline-first Supabase sync with persistent per-device sessions. */
(()=>{'use strict';
const SUPABASE_URL='https://fqlzockpatvxnqciquae.supabase.co';
const SUPABASE_KEY='sb_publishable_ghrTT5m0dFCzXXSx0Qi0HA_R0R6FrdH';
const KEYS=['examos-study-v1','examos-topics-v1','examos-notes-v1','examos-beta-lab-v1'];
const FOCUS_KEY='examos-focus-session-v1';
const PENDING_FOCUS='examos-focus-pending-v1';
const $=id=>document.getElementById(id);
let client=null,user=null,suppress=false,syncing=false,authBusy=false;
let focusChannel=null,pushTimer=null;
const rawSet=Storage.prototype.setItem,rawRemove=Storage.prototype.removeItem;
const dirtyKey=key=>'examos-cloud-dirty:'+key;
function isDirty(key){return localStorage.getItem(dirtyKey(key))==='1'}
function markDirty(key){rawSet.call(localStorage,dirtyKey(key),'1')}
function clearDirty(key){rawRemove.call(localStorage,dirtyKey(key))}
const status=(message,kind='')=>{const p=$('accountSyncText'),b=$('syncStatusLabel'),d=$('syncStatusDot');if(p)p.textContent=message;if(b)b.textContent=kind==='ok'?'Cloud sync enabled':kind==='busy'?'Syncing…':kind==='error'?'Sync needs attention':user?'Signed in · waiting for network':'Not signed in';if(d)d.dataset.state=kind||'local';const side=$('syncStatus');if(side)side.textContent=user?(navigator.onLine?'Cloud sync connected':'Offline · changes saved on this device'):'Cloud sync not connected';};
function localPayload(key){const raw=localStorage.getItem(key);if(raw!==null){try{return JSON.parse(raw)}catch{return null}}if(key==='examos-study-v1'&&window.ExamOS)return window.ExamOS.state;if(key==='examos-topics-v1')return window.ExamOSDesk?.topics||[];if(key==='examos-notes-v1')return window.ExamOSDesk?.personalNotes||[];if(key==='examos-beta-lab-v1')return {cards:[],questions:[],scores:[]};return null}
function setLocal(key,payload){suppress=true;try{rawSet.call(localStorage,key,JSON.stringify(payload))}finally{suppress=false}}
function mergeNoteSnapshots(local,remote){
 const localNotes=Array.isArray(local)?local:[];
 const remoteNotes=Array.isArray(remote)?remote:[];
 // A pending local full-list edit is authoritative, including note deletions.
 if(isDirty('examos-notes-v1'))return localNotes;
 const notes=new Map();
 for(const note of [...remoteNotes,...localNotes]){
  if(!note||note.id===undefined||note.id===null)continue;
  const id=String(note.id),previous=notes.get(id);
  if(!previous||String(note.updated||note.created||'')>=String(previous.updated||previous.created||''))notes.set(id,note);
 }
 return [...notes.values()].sort((a,b)=>String(a.created||'').localeCompare(String(b.created||'')));
}
function applyInMemory(){
 // Cloud data updates must never throw the user back to Overview or disturb the open screen.
 const activeView=document.querySelector('.view.active')?.id;
 const activeNav=document.querySelector('.nav-item[data-view].active')?.dataset.view;
 const pageName=$('pageName')?.textContent;
 const sidebarWasOpen=$('sidebar')?.classList.contains('open');
 const study=localPayload('examos-study-v1');
 if(study&&window.ExamOS?.applyCloudState)window.ExamOS.applyCloudState(study);
 window.ExamOSDesk?.applyCloudData?.({topics:localPayload('examos-topics-v1'),notes:localPayload('examos-notes-v1')});
 window.ExamOSFocus?.refresh?.();
 if(activeView){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===activeView));}
 if(activeNav){document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===activeNav));}
 if($('pageName')&&pageName)$('pageName').textContent=pageName;
 if(sidebarWasOpen)$('sidebar')?.classList.add('open');
 window.dispatchEvent(new CustomEvent('examos:cloud-updated'));
}
async function pushKey(key){
 if(!user||!navigator.onLine||!isDirty(key))return;
 const payload=localPayload(key);if(payload===null)return;
 try{const {error}=await client.from('examos_sync_records').upsert({user_id:user.id,record_key:key,payload,updated_at:new Date().toISOString()},{onConflict:'user_id,record_key'});if(error)throw error;clearDirty(key)}
 catch(e){console.error('ExamOS cloud save failed',e);status('Cloud save failed. Your changes are safe on this device; reconnect or use Sync now to retry.','error');throw e}
}
async function pushPending(){
 if(!user||!navigator.onLine)return;
 if(syncing){schedulePendingPush(500);return}
 syncing=true;let failed=false,attempted=false;
 try{for(const key of KEYS){if(isDirty(key)){attempted=true;try{await pushKey(key)}catch{failed=true}}}}
 finally{syncing=false}
 if(failed)status('Some changes are still waiting to sync. Your local data is safe; reconnect or use Sync now to retry.','error');
 else if(attempted)status('All changes synced.','ok');
}
function schedulePendingPush(delay=700){if(pushTimer)clearTimeout(pushTimer);pushTimer=setTimeout(()=>{pushTimer=null;pushPending()},delay)}
function mergeStudySnapshots(local,remote){
 const localState=local&&typeof local==='object'?local:{};
 const remoteState=remote&&typeof remote==='object'?remote:{};
 const merged={...(isDirty('examos-study-v1')?remoteState:localState),...(isDirty('examos-study-v1')?localState:remoteState)};
 const deletedSessionIds=new Set([...(Array.isArray(remoteState.deletedSessionIds)?remoteState.deletedSessionIds:[]),...(Array.isArray(localState.deletedSessionIds)?localState.deletedSessionIds:[])].map(String));
 merged.deletedSessionIds=[...deletedSessionIds];
 const sessions=new Map();
 // Merge distinct logs, while honoring deletion tombstones from either device.
 for(const session of [...(Array.isArray(remoteState.sessions)?remoteState.sessions:[]),...(Array.isArray(localState.sessions)?localState.sessions:[])]){
  if(session&&session.id!==undefined&&session.id!==null&&!deletedSessionIds.has(String(session.id)))sessions.set(String(session.id),session);
 }
 merged.sessions=[...sessions.values()].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
 // Merge calendar events by stable ID so devices retain each other's events.
 const events=new Map();
 for(const event of [...(Array.isArray(remoteState.events)?remoteState.events:[]),...(Array.isArray(localState.events)?localState.events:[])]){
  if(!event||event.id===undefined||event.id===null)continue;
  const id=String(event.id),previous=events.get(id);
  const stamp=x=>String(x.updatedAt||x.deletedAt||x.createdAt||'');
  if(!previous||stamp(event)>=stamp(previous))events.set(id,event);
 }
 merged.events=[...events.values()];
 return merged;
}
async function pullAndPushFirstSync(){
 if(syncing||!user)return;
 if(!navigator.onLine){status('You are offline. ExamOS is using this device; changes will sync when internet returns.','');return}
 syncing=true;status('Checking your cloud records…','busy');
 try{
  const {data,error}=await client.from('examos_sync_records').select('record_key,payload').eq('user_id',user.id);
  if(error)throw error;
  const remote=new Map((data||[]).map(r=>[r.record_key,r.payload]));
  const writes=[];
  for(const key of KEYS){
   const local=localPayload(key);
   if(key==='examos-study-v1'&&remote.has(key)){
    const cloud=remote.get(key);
    const merged=mergeStudySnapshots(local,cloud);
    setLocal(key,merged);
    if(JSON.stringify(merged)!==JSON.stringify(cloud))writes.push({user_id:user.id,record_key:key,payload:merged,updated_at:new Date().toISOString()});
   }
   else if(key==='examos-notes-v1'&&remote.has(key)){
    const cloud=remote.get(key);
    const merged=mergeNoteSnapshots(local,cloud);
    setLocal(key,merged);
    if(JSON.stringify(merged)!==JSON.stringify(cloud))writes.push({user_id:user.id,record_key:key,payload:merged,updated_at:new Date().toISOString()});
   }
   else if(isDirty(key)){if(local!==null)writes.push({user_id:user.id,record_key:key,payload:local,updated_at:new Date().toISOString()});}
   else if(remote.has(key)){setLocal(key,remote.get(key));}
   else if(local!==null){writes.push({user_id:user.id,record_key:key,payload:local,updated_at:new Date().toISOString()});}
  }
  if(writes.length){const result=await client.from('examos_sync_records').upsert(writes,{onConflict:'user_id,record_key'});if(result.error)throw result.error;for(const row of writes)clearDirty(row.record_key)}
  applyInMemory();status('Cloud records checked. Live sync is active on connected devices.','ok');
 }catch(e){console.error('ExamOS initial cloud sync failed',e);status('Cloud unavailable. Your study data remains saved on this device and will retry.','error')}
 finally{syncing=false}
}

async function getFocusSession(){
 if(!user||!client||!navigator.onLine)return null;
 const {data,error}=await client.from('examos_sync_records').select('payload').eq('user_id',user.id).eq('record_key',FOCUS_KEY).maybeSingle();
 if(error)throw error;return data?.payload||null;
}
async function publishFocusSession(payload){
 if(!user||!client||!navigator.onLine){rawSet.call(localStorage,PENDING_FOCUS,JSON.stringify(payload));return false}
 const {error}=await client.from('examos_sync_records').upsert({user_id:user.id,record_key:FOCUS_KEY,payload,updated_at:new Date().toISOString()},{onConflict:'user_id,record_key'});
 if(error){rawSet.call(localStorage,PENDING_FOCUS,JSON.stringify(payload));console.error('ExamOS focus event sync failed',error);status('Focus session is saved here; cloud update will retry when connected.','error');return false}
 try{const pending=JSON.parse(localStorage.getItem(PENDING_FOCUS)||'null');if(pending&&pending.sessionId===payload.sessionId&&Number(pending.updatedAt)<=Number(payload.updatedAt))rawRemove.call(localStorage,PENDING_FOCUS)}catch{}
 return true;
}
async function flushPendingFocus(){try{const payload=JSON.parse(localStorage.getItem(PENDING_FOCUS)||'null');if(payload&&user&&navigator.onLine)await publishFocusSession(payload)}catch(e){console.warn('Pending focus event could not sync',e)}}
function emitFocusSession(payload){if(payload)window.dispatchEvent(new CustomEvent('examos:focus-session',{detail:payload}))}
async function fetchFocusSession(){
 if(!user||!client||!navigator.onLine)return;
 const {data,error}=await client.from('examos_sync_records').select('payload').eq('user_id',user.id).eq('record_key',FOCUS_KEY).maybeSingle();
 if(error){console.error('ExamOS focus session fetch failed',error);return}
 if(data?.payload)emitFocusSession(data.payload);
}
function applyRealtimeRecord(row){
 if(!row||!row.record_key)return;
 const key=row.record_key;
 if(key===FOCUS_KEY){if(row.payload)emitFocusSession(row.payload);return}
 if(!KEYS.includes(key)||!row.payload)return;
 // Never replace a device's unsent edits with an incoming snapshot.
 if(isDirty(key)){schedulePendingPush(250);return}
 const incoming=row.payload;
 if(key==='examos-study-v1'){
  const merged=mergeStudySnapshots(localPayload(key),incoming);
  setLocal(key,merged);
  if(JSON.stringify(merged)!==JSON.stringify(incoming)){markDirty(key);schedulePendingPush(250)}
 }else if(key==='examos-notes-v1'){
  const merged=incoming;
  setLocal(key,merged);
 }else setLocal(key,incoming);
 applyInMemory();
 status('Live update received from your other device.','ok');
}
async function pullRealtimeSnapshot(){
 if(!user||!client||!navigator.onLine||syncing)return;
 syncing=true;
 try{
  const {data,error}=await client.from('examos_sync_records').select('record_key,payload').eq('user_id',user.id);
  if(error)throw error;
  const remote=new Map((data||[]).map(r=>[r.record_key,r.payload]));
  for(const key of KEYS){
   if(!remote.has(key)||isDirty(key))continue;
   const incoming=remote.get(key);
   if(key==='examos-study-v1'){
    const merged=mergeStudySnapshots(localPayload(key),incoming);
    setLocal(key,merged);
    if(JSON.stringify(merged)!==JSON.stringify(incoming)){markDirty(key)}
   }else setLocal(key,incoming);
  }
  applyInMemory();
  status('Latest account data received.','ok');
 }catch(e){console.error('ExamOS realtime refresh failed',e);status('Could not fetch the latest cloud data. Local data is safe.','error')}
 finally{syncing=false;if(KEYS.some(isDirty))schedulePendingPush(250)}
}
function watchRealtime(){
 if(!user||!client)return;
 if(focusChannel){client.removeChannel(focusChannel);focusChannel=null}
 focusChannel=client.channel('examos-account-live-'+user.id)
  .on('postgres_changes',{event:'*',schema:'public',table:'examos_sync_records',filter:'user_id=eq.'+user.id},change=>{
   if(change.eventType==='DELETE')return;
   applyRealtimeRecord(change.new);
   pullRealtimeSnapshot();
  }).subscribe((state,error)=>{
   if(state==='SUBSCRIBED')status('Live sync connected. Changes appear on your other signed-in devices.','ok');
   else if(state==='CHANNEL_ERROR'||state==='TIMED_OUT'){console.error('ExamOS realtime channel error',error);status('Live sync connection interrupted. Local saves continue; reconnecting…','error')}
  });
 fetchFocusSession();flushPendingFocus();
}
window.ExamOSCloud={publishFocusSession,getFocusSession,isConnected:()=>!!user};
window.addEventListener('online',()=>{if(user){schedulePendingPush(150);flushPendingFocus();fetchFocusSession()}});

function schedulePush(key){if(suppress||!KEYS.includes(key))return;markDirty(key);if(user){status('Saved on this device · syncing changes…','busy');schedulePendingPush()}}
function showAuth(){
 const box=$('syncAuthBox');if(!box)return;
 box.innerHTML=user?'<div class="sync-account"><span>Connected as <b>'+escapeHtml(user.user_metadata?.username||user.email?.split('@')[0]||'ExamOS user')+'</b></span><button type="button" class="secondary-btn" id="syncSignOutBtn">Sign out</button></div>':'<label class="sync-email-label" for="syncUsername">Username</label><input id="syncUsername" type="text" minlength="3" maxlength="24" autocomplete="username" placeholder="Choose a username"><label class="sync-email-label" for="syncPassword">Password</label><input id="syncPassword" type="password" minlength="8" autocomplete="current-password" placeholder="At least 8 characters"><div class="sync-auth-actions"><button type="button" class="primary-btn" id="syncCreateBtn">Create account</button><button type="button" class="secondary-btn" id="syncLoginBtn">Sign in</button></div><small>No email address is needed. Use the same private username and password on your PC and phone. Keep your password private.</small>';
 $('syncCreateBtn')?.addEventListener('click',()=>authenticate('create'));$('syncLoginBtn')?.addEventListener('click',()=>authenticate('login'));$('syncSignOutBtn')?.addEventListener('click',signOut);
}
async function manualSync(){if(!user){status('Sign in to sync your data.','error');return}const b=$('syncNowBtn');if(b)b.disabled=true;try{while(syncing)await new Promise(resolve=>setTimeout(resolve,100));await pullAndPushFirstSync();await fetchFocusSession();await flushPendingFocus()}finally{if(b)b.disabled=false}}
 function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function credentials(){const username=$('syncUsername')?.value.trim().toLowerCase(),password=$('syncPassword')?.value||'';if(!username||! /^[a-z0-9][a-z0-9_-]{2,23}$/.test(username)){status('Username must be 3–24 characters: letters, numbers, _ or -; start with a letter or number.','error');return null}if(password.length<8){status('Use a password with at least 8 characters.','error');return null}return {username,password,email:username+'@accounts.examos.invalid'}}
async function authenticate(mode){
 if(authBusy)return;const input=credentials();if(!input)return;authBusy=true;
 const create=$('syncCreateBtn'),login=$('syncLoginBtn');if(create)create.disabled=true;if(login)login.disabled=true;
 status(mode==='create'?'Creating your private ExamOS account…':'Signing in to ExamOS…','busy');
 try{
  if(mode==='create'){const {data,error}=await client.auth.signUp({email:input.email,password:input.password,options:{data:{username:input.username}}});if(error)throw error;if(!data.session)throw new Error('Supabase still requires email confirmation. Check Authentication settings.');user=data.user;showAuth();await pullAndPushFirstSync();watchRealtime()}
  else{const {data,error}=await client.auth.signInWithPassword({email:input.email,password:input.password});if(error)throw error;user=data.user;showAuth();await pullAndPushFirstSync();watchRealtime()}
 }catch(e){console.error('ExamOS account authentication failed',e);status(e.message||'Could not authenticate. Check username and password.','error')}
 finally{authBusy=false;if($('syncCreateBtn'))$('syncCreateBtn').disabled=false;if($('syncLoginBtn'))$('syncLoginBtn').disabled=false}
}
async function signOut(){await client.auth.signOut();user=null;showAuth();status('Signed out. This device keeps its local copy.')}
async function start(){
 if(!window.supabase?.createClient){status('Cloud library did not load. Check your internet connection.','error');return}
 client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 const {data:{session},error}=await client.auth.getSession();if(error)console.error(error);
 user=session?.user||null;showAuth();
 if(user){await pullAndPushFirstSync();watchRealtime()}else status('Create a username and password, then use them on your other device.');
 client.auth.onAuthStateChange((event,session)=>{
  const next=session?.user||null;
  if(next&&(!user||next.id!==user.id)){user=next;showAuth();queueMicrotask(async()=>{await pullAndPushFirstSync();watchRealtime()})}
  else if(!next&&user){user=null;if(focusChannel){client.removeChannel(focusChannel);focusChannel=null}showAuth();status('Signed out. Your local data remains on this device.')}
 });
}
const originalSetItem=Storage.prototype.setItem;
Storage.prototype.setItem=function(key,value){const result=originalSetItem.call(this,key,value);if(this===localStorage)schedulePush(String(key));return result};
document.addEventListener('DOMContentLoaded',()=>{const box=$('syncAuthBox');if(box)box.innerHTML='<p>Loading secure sign-in…</p>';const syncButton=$('syncNowBtn');syncButton?.addEventListener('click',manualSync);start().catch(e=>{console.error(e);status('Cloud sync could not start: '+e.message,'error')})});
})();
/* ExamOS cloud sync: Supabase Auth + per-user JSON records. */
(()=>{'use strict';
const SUPABASE_URL='https://fqlzockpatvxnqciquae.supabase.co';
const SUPABASE_KEY='sb_publishable_ghrTT5m0dFCzXXSx0Qi0HA_R0R6FrdH';
const KEYS=['examos-study-v1','examos-topics-v1','examos-notes-v1','examos-beta-lab-v1'];
const $=id=>document.getElementById(id);
let client=null,user=null,channel=null,suppress=false,pushTimer=null,syncing=false;
const rawSet=Storage.prototype.setItem,rawRemove=Storage.prototype.removeItem;
const dirtyKey=key=>'examos-cloud-dirty:'+key;
function isDirty(key){return localStorage.getItem(dirtyKey(key))==='1'}
function markDirty(key){rawSet.call(localStorage,dirtyKey(key),'1')}
const status=(message,kind='')=>{const p=$('accountSyncText'),b=$('syncStatusLabel'),d=$('syncStatusDot');if(p)p.textContent=message;if(b)b.textContent=kind==='ok'?'Cloud sync enabled':kind==='busy'?'Syncing…':kind==='error'?'Sync needs attention':user?'Signed in · sync paused':'Not signed in';if(d)d.dataset.state=kind||'local';};
function localPayload(key){
 const raw=localStorage.getItem(key);
 if(raw!==null){try{return JSON.parse(raw)}catch{return null}}
 if(key==='examos-study-v1'&&window.ExamOS)return window.ExamOS.state;
 if(key==='examos-topics-v1')return window.ExamOSDesk?.topics||[];
 if(key==='examos-notes-v1')return window.ExamOSDesk?.personalNotes||[];
 if(key==='examos-beta-lab-v1')return {cards:[],questions:[],scores:[]};
 return null;
}
function setLocal(key,payload){suppress=true;try{localStorage.setItem(key,JSON.stringify(payload))}finally{suppress=false}}
async function pullAndPushFirstSync(){
 if(syncing||!user)return;syncing=true;status('Checking your cloud records…','busy');
 try{
  const {data,error}=await client.from('examos_sync_records').select('record_key,payload').eq('user_id',user.id);
  if(error)throw error;
  const remote=new Map((data||[]).map(r=>[r.record_key,r.payload]));
  const writes=[];
  for(const key of KEYS){
   if(remote.has(key)){setLocal(key,remote.get(key))}
   else{
    const payload=localPayload(key);
    if(payload!==null)writes.push({user_id:user.id,record_key:key,payload,updated_at:new Date().toISOString()});
   }
  }
  if(writes.length){const result=await client.from('examos_sync_records').upsert(writes,{onConflict:'user_id,record_key'});if(result.error)throw result.error;for(const row of writes)rawRemove.call(localStorage,dirtyKey(row.record_key));}
  status('This device is connected. Your ExamOS data is synced.','ok');
  listen();
  if(remote.size)location.reload();
 }catch(e){console.error('ExamOS initial cloud sync failed',e);status('Could not sync: '+(e.message||'Check Supabase settings.'),'error')}
 finally{syncing=false}
}
async function pushKey(key){
 if(!user||suppress)return;
 const payload=localPayload(key);if(payload===null)return;
 status('Saving changes to cloud…','busy');
 const {error}=await client.from('examos_sync_records').upsert({user_id:user.id,record_key:key,payload,updated_at:new Date().toISOString()},{onConflict:'user_id,record_key'});
 if(error){console.error('ExamOS cloud save failed',error);status('Cloud save failed. Your changes remain on this device. '+error.message,'error')}
 else status('All changes synced.','ok');
}
function schedulePush(key){if(suppress||!KEYS.includes(key))return;markDirty(key);if(!user||!navigator.onLine)return;clearTimeout(pushTimer);pushTimer=setTimeout(()=>pushPending(),500)}
async function pushPending(){if(!user||!navigator.onLine)return;for(const key of KEYS)if(isDirty(key))await pushKey(key)}
function listen(){
 if(channel)client.removeChannel(channel);
 channel=client.channel('examos-sync-'+user.id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'examos_sync_records',filter:'user_id=eq.'+user.id},payload=>applyRemote(payload.new)).on('postgres_changes',{event:'INSERT',schema:'public',table:'examos_sync_records',filter:'user_id=eq.'+user.id},payload=>applyRemote(payload.new)).subscribe();
}
function applyRemote(row){
 if(!row||!KEYS.includes(row.record_key))return;
 const current=localPayload(row.record_key);
 if(JSON.stringify(current)===JSON.stringify(row.payload))return;
 setLocal(row.record_key,row.payload);
 status('A change arrived from another device. Refreshing ExamOS…','busy');
 location.reload();
}
function showAuth(){
 const box=$('syncAuthBox');if(!box)return;
 box.innerHTML=user?'<div class="sync-account"><span>Connected as <b>'+escapeHtml(user.user_metadata?.username||user.email?.split('@')[0]||'ExamOS user')+'</b></span><button type="button" class="secondary-btn" id="syncSignOutBtn">Sign out</button></div>':'<label class="sync-email-label" for="syncUsername">Username</label><input id="syncUsername" type="text" minlength="3" maxlength="24" autocomplete="username" placeholder="Choose a username"><label class="sync-email-label" for="syncPassword">Password</label><input id="syncPassword" type="password" minlength="8" autocomplete="current-password" placeholder="At least 8 characters"><div class="sync-auth-actions"><button type="button" class="primary-btn" id="syncCreateBtn">Create account</button><button type="button" class="secondary-btn" id="syncLoginBtn">Sign in</button></div><small>No email address is needed. Use the same username and password on your PC and phone. Keep your password private.</small>';
 $('syncCreateBtn')?.addEventListener('click',()=>authenticate('create'));
 $('syncLoginBtn')?.addEventListener('click',()=>authenticate('login'));
 $('syncSignOutBtn')?.addEventListener('click',signOut);
}
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function credentials(){
 const username=$('syncUsername')?.value.trim().toLowerCase();
 const password=$('syncPassword')?.value||'';
 if(!username||! /^[a-z0-9][a-z0-9_-]{2,23}$/.test(username)){status('Username must be 3–24 characters: letters, numbers, _ or -; start with a letter or number.','error');return null}
 if(password.length<8){status('Use a password with at least 8 characters.','error');return null}
 return {username,password,email:username+'@accounts.examos.invalid'};
}
async function authenticate(mode){
 const input=credentials();if(!input)return;
 const create=$('syncCreateBtn'),login=$('syncLoginBtn');if(create)create.disabled=true;if(login)login.disabled=true;
 status(mode==='create'?'Creating your private ExamOS account…':'Signing in to ExamOS…','busy');
 try{
  if(mode==='create'){
   const {data,error}=await client.auth.signUp({email:input.email,password:input.password,options:{data:{username:input.username}}});
   if(error)throw error;
   if(!data.session){status('Supabase requires email confirmation. Disable Confirm email in Authentication settings, then try creating the account again.','error')}
   else{user=data.user;showAuth();await pullAndPushFirstSync()}
  }else{
   const {data,error}=await client.auth.signInWithPassword({email:input.email,password:input.password});
   if(error)throw error;
   user=data.user;showAuth();await pullAndPushFirstSync();
  }
 }catch(e){console.error('ExamOS account authentication failed',e);status(e.message||'Could not authenticate. Check username and password.','error')}
 finally{if($('syncCreateBtn'))$('syncCreateBtn').disabled=false;if($('syncLoginBtn'))$('syncLoginBtn').disabled=false}
}
async function signOut(){await client.auth.signOut();user=null;if(channel){client.removeChannel(channel);channel=null}showAuth();status('Signed out. This device keeps its local copy.')}
async function start(){
 if(!window.supabase?.createClient){status('Cloud library did not load. Check your internet connection.','error');return}
 client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
 const {data:{session},error}=await client.auth.getSession();if(error)console.error(error);
 user=session?.user||null;showAuth();
 if(user)await pullAndPushFirstSync();else status('Create a username and password, then use them on your other device.');
 client.auth.onAuthStateChange((event,session)=>{
  const next=session?.user||null;
  if(next&&(!user||next.id!==user.id)){user=next;showAuth();setTimeout(()=>pullAndPushFirstSync(),0)}
  else if(!next&&user){user=null;if(channel)client.removeChannel(channel);channel=null;showAuth();status('Signed out. Your local data remains on this device.')}
 });
 const original=Storage.prototype.setItem;
 Storage.prototype.setItem=function(key,value){const result=original.call(this,key,value);if(this===localStorage)schedulePush(String(key));return result};
 window.addEventListener('online',()=>{if(user)pushPending()});
}
document.addEventListener('DOMContentLoaded',()=>{
 const box=$('syncAuthBox');if(box)box.innerHTML='<p>Loading secure sign-in…</p>';
 start().catch(e=>{console.error(e);status('Cloud sync could not start: '+e.message,'error')});
});
})();
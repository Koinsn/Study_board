/* StudyOS manual-only sync. Supabase normalized tables are the cloud source of truth.
   Local storage remains intact and is never cleared by this module. */
(()=>{'use strict';
const SUPABASE_URL='https://fqlzockpatvxnqciquae.supabase.co';
const SUPABASE_KEY='sb_publishable_ghrTT5m0dFCzXXSx0Qi0HA_R0R6FrdH';
const KEYS=['examos-study-v1','examos-topics-v1','examos-notes-v1','examos-beta-lab-v1'];
const FOCUS_KEY='examos-focus-session-v1';
const APP_STATE_ID='00000000-0000-4000-8000-000000000001';
const BETA_STATE_ID='00000000-0000-4000-8000-000000000002';
const $=id=>document.getElementById(id);
let client=null,user=null,syncing=false,authBusy=false,syncChannel=null,deviceId=localStorage.getItem('examos-device-id')||crypto.randomUUID();
localStorage.setItem('examos-device-id',deviceId);
const status=(message,kind='')=>{const p=$('accountSyncText'),b=$('syncStatusLabel'),d=$('syncStatusDot');if(p)p.textContent=message;if(b)b.textContent=kind==='ok'?'Cloud sync ready':kind==='busy'?'Syncing…':kind==='error'?'Sync needs attention':user?'Signed in · sync enabled':'Not signed in';if(d)d.dataset.state=kind||'local';const side=$('syncStatus');if(side)side.textContent=user?'Sync on open and cross-device updates':'Cloud sync not connected';const lockMessage=$('accountLockMessage');if(lockMessage&&document.documentElement.classList.contains('account-locked'))lockMessage.textContent=message};
function local(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return v??fallback}catch{return fallback}}
function saveLocal(key,value){localStorage.setItem(key,JSON.stringify(value))}
function stamp(x){return String(x?.updatedAt||x?.updated||x?.updated_at||x?.createdAt||x?.created||'')}
function mergeRows(localRows,remoteRows){const map=new Map();for(const x of [...(remoteRows||[]),...(localRows||[])]){if(!x||x.id==null)continue;const id=String(x.id),old=map.get(id);if(!old||stamp(x)>=stamp(old))map.set(id,x)}return [...map.values()]}
function ensureIds(rows){return (Array.isArray(rows)?rows:[]).map(x=>{const id=String(x?.id||'');const valid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);return {...x,...(!valid&&id?{legacyId:id}:{}),id:valid?id:crypto.randomUUID()}})}
function appState(){return local('examos-study-v1',window.ExamOS?.state||{})}
function toTopic(x){return {id:x.id,user_id:user.id,subject:x.subject||'',title:x.title||'Untitled',status:['unread','reading','learned','revision'].includes(x.status)?x.status:'unread',note:x.note||'',extra:x,updated_at:stamp(x)||new Date().toISOString(),created_at:x.createdAt||x.created||new Date().toISOString(),deleted_at:x.deletedAt||null}}
function fromTopic(x){return {...(x.extra||{}),id:x.id,subject:x.subject,title:x.title,status:x.status,note:x.note,updatedAt:x.updated_at,createdAt:x.created_at,deletedAt:x.deleted_at}}
function toNote(x){return {id:x.id,user_id:user.id,title:x.title||'Untitled',subject:x.subject||'',content:x.content||'',extra:x,updated_at:stamp(x)||new Date().toISOString(),created_at:x.createdAt||x.created||new Date().toISOString(),deleted_at:x.deletedAt||null}}
function fromNote(x){return {...(x.extra||{}),id:x.id,title:x.title,subject:x.subject,content:x.content,updated:x.updated_at,created:x.created_at,deletedAt:x.deleted_at}}
function toEvent(x){return {id:x.id,user_id:user.id,event_date:x.date||x.event_date,title:x.title||'Untitled',event_type:x.type||x.event_type||'Study plan',event_time:x.time||x.event_time||null,subject:x.subject||'',note:x.note||'',extra:x,updated_at:stamp(x)||new Date().toISOString(),created_at:x.createdAt||x.created||new Date().toISOString(),deleted_at:x.deletedAt||null}}
function fromEvent(x){return {...(x.extra||{}),id:x.id,date:x.event_date,title:x.title,type:x.event_type,time:x.event_time,subject:x.subject,note:x.note,updatedAt:x.updated_at,createdAt:x.created_at,deletedAt:x.deleted_at}}
function toSession(x){return {id:x.id,user_id:user.id,session_date:x.date||x.session_date,subject:x.subject||'',topic:x.topic||x.note||'',duration_seconds:Math.max(0,Math.round(Number(x.duration_seconds??x.durationSeconds??Number(x.minutes||0)*60))),session_data:x,updated_at:stamp(x)||new Date().toISOString(),created_at:x.createdAt||x.created||new Date().toISOString(),deleted_at:x.deletedAt||null}}
function fromSession(x){const d={...(x.session_data||{}),id:x.id,date:x.session_date,subject:x.subject,topic:x.topic};if(d.durationSeconds==null)d.durationSeconds=Math.max(0,Number(x.duration_seconds)||0);if(d.minutes==null)d.minutes=Math.round(Number(x.duration_seconds||0)/60);return d}
async function upsert(table,rows,conflict='id'){if(!rows.length)return;const {error}=await client.from(table).upsert(rows,{onConflict:conflict});if(error)throw error}
async function fetchRows(table){const {data,error}=await client.from(table).select('*').eq('user_id',user.id);if(error)throw error;return data||[]}
async function syncAppAndBeta(){
 const remote=await fetchRows('examos_beta_records');
 const app=remote.find(x=>x.id===APP_STATE_ID),lab=remote.find(x=>x.id===BETA_STATE_ID);
 const hasApp=localStorage.getItem('examos-study-v1')!==null,hasBeta=localStorage.getItem('examos-beta-lab-v1')!==null;
 let state=appState(),beta=local('examos-beta-lab-v1',{cards:[],questions:[],scores:[]});
 state.events=ensureIds(state.events||[]);state.sessions=ensureIds(state.sessions||[]);
 if(app?.record_data&&!hasApp)state=app.record_data;
 else if(app?.record_data){state={...app.record_data,...state};for(const k of ['sessions','events'])state[k]=mergeRows(state[k],app.record_data[k])}
 if(lab?.record_data&&!hasBeta)beta=lab.record_data;
 else if(lab?.record_data){beta={...lab.record_data,...beta};for(const k of ['cards','questions','scores'])beta[k]=mergeRows(beta[k],lab.record_data[k])}
 saveLocal('examos-study-v1',state);saveLocal('examos-beta-lab-v1',beta);
 await upsert('examos_beta_records',[
  {id:APP_STATE_ID,user_id:user.id,record_type:'app_state',record_data:state,updated_at:new Date().toISOString()},
  {id:BETA_STATE_ID,user_id:user.id,record_type:'beta_lab',record_data:beta,updated_at:new Date().toISOString()}
 ]);
}
async function syncCollection({table,key,to,from}){let rows=ensureIds(local(key,[]));saveLocal(key,rows);await upsert(table,rows.map(to));const remote=await fetchRows(table);const merged=mergeRows(rows,remote.map(from));saveLocal(key,merged);return merged}
async function syncAll({broadcast=true,quiet=false}={}){
 if(syncing)return;if(!user){status('Sign in before syncing.','error');return}
 if(!navigator.onLine){status('You are offline. Your local data is safe; connect and press Sync now.','error');return}
 syncing=true;const b=$('syncNowBtn');if(b)b.disabled=true;if(!quiet)status('Syncing your records…','busy');
 try{
  await syncAppAndBeta();
  await syncCollection({table:'examos_topics',key:'examos-topics-v1',to:toTopic,from:fromTopic});
  await syncCollection({table:'examos_notes',key:'examos-notes-v1',to:toNote,from:fromNote});
  let state=appState();
  let events=ensureIds(state.events||[]);state.events=events;saveLocal('examos-study-v1',state);
  await upsert('examos_calendar_events',events.map(toEvent));
  events=mergeRows(events,(await fetchRows('examos_calendar_events')).map(fromEvent));
  state=appState();state.events=events;saveLocal('examos-study-v1',state);
  let sessions=ensureIds(state.sessions||[]);state.sessions=sessions;saveLocal('examos-study-v1',state);
  await upsert('examos_study_sessions',sessions.map(toSession));
  sessions=mergeRows(sessions,(await fetchRows('examos_study_sessions')).map(fromSession));
  state=appState();state.events=events;state.sessions=sessions;saveLocal('examos-study-v1',state);
  const pending=local(FOCUS_KEY,null);if(pending){const {data:result,error}=await client.rpc('examos_focus_action',{p_action:pending.event||'started',p_payload:pending});if(error)throw error;if(result?.accepted===false&&result.payload){const s=appState();s.timer=result.payload.status==='running'||result.payload.status==='paused'?result.payload:null;saveLocal('examos-study-v1',s)}localStorage.removeItem(FOCUS_KEY)}
  const {data:focusRow,error:focusError}=await client.from('examos_focus_sessions').select('payload').eq('user_id',user.id).maybeSingle();if(focusError)throw focusError;const focus=focusRow?.payload?{payload:focusRow.payload}:null;
  if(focus?.payload){const p=focus.payload,cur=appState().timer;if(!cur||cur.sessionId!==p.sessionId||!cur.updatedAt||Number(p.updatedAt||0)>Number(cur.updatedAt||0)){const s=appState();if(p.status==='running'||p.status==='paused'){s.timer={sessionId:p.sessionId,status:p.status,startedAt:p.startedAt||null,sessionStartedAt:p.sessionStartedAt||p.startedAt||null,elapsedMs:Number(p.elapsedMs)||0,targetSeconds:p.targetSeconds,subject:p.subject||'',topic:p.topic||'',updatedAt:p.updatedAt}}else if(p.status==='finished'||p.status==='discarded'){if(p.session&&!s.sessions.some(x=>x.id===p.sessionId))s.sessions.push(p.session);if(!cur||cur.sessionId===p.sessionId||Number(p.updatedAt||0)>Number(cur.updatedAt||0))s.timer=null}s.updatedAt=Date.now();saveLocal('examos-study-v1',s)}}
  window.ExamOS?.applyCloudState?.(appState());window.ExamOSDesk?.applyCloudData?.({topics:local('examos-topics-v1',[]),notes:local('examos-notes-v1',[])});window.ExamOSFocus?.refresh?.();window.dispatchEvent(new CustomEvent('examos:cloud-updated'));
  if(broadcast&&syncChannel){const sent=await syncChannel.send({type:'broadcast',event:'sync-complete',payload:{deviceId,at:Date.now()}});if(sent==='error')console.warn('Could not notify other signed-in devices');}
  if(!quiet)status('Sync complete.','ok');
 }catch(e){console.error('StudyOS sync failed',e);status('Sync failed: '+(e.message||'Please retry. Your local data has not been cleared.'),'error')}
 finally{syncing=false;if(b)b.disabled=false}
}
function watchOtherDevices(){
 if(syncChannel){client.removeChannel(syncChannel);syncChannel=null}
 if(!user)return;
 syncChannel=client.channel('examos-sync-'+user.id);
 syncChannel.on('broadcast',{event:'sync-complete'},({payload})=>{
  if(!payload||payload.deviceId===deviceId)return;
  if(!syncing&&navigator.onLine)syncAll({broadcast:false,quiet:true});
 });
 syncChannel.on('broadcast',{event:'focus-updated'},async({payload})=>{if(!payload||payload.deviceId===deviceId||!navigator.onLine)return;try{if(payload.focus?.sessionId)window.dispatchEvent(new CustomEvent('examos:focus-session',{detail:payload.focus}));else{const focus=await getFocusSession();if(focus)window.dispatchEvent(new CustomEvent('examos:focus-session',{detail:focus}))}}catch(e){console.warn('Could not refresh shared focus session',e)}});
 syncChannel.subscribe((state)=>{if(state==='SUBSCRIBED')console.info('StudyOS cross-device sync notifications connected')});
}
function setPrivacyLock(locked){const root=document.documentElement;if(locked){localStorage.setItem('examos-account-locked','1');root.classList.add('account-locked');document.querySelectorAll('dialog[open]').forEach(d=>d.close())}else{localStorage.removeItem('examos-account-locked');root.classList.remove('account-locked')}const gate=$('accountLockScreen');if(gate)gate.hidden=!locked}
function showAuth(){const box=$('syncAuthBox');if(box){box.innerHTML=user?'<div class="sync-account"><span>Connected as <b>'+esc(user.user_metadata?.username||user.email?.split('@')[0]||'StudyOS user')+'</b></span><button type="button" class="secondary-btn" id="syncSignOutBtn">Sign out</button></div>':'<label class="sync-email-label" for="syncUsername">Username</label><input id="syncUsername" type="text" minlength="3" maxlength="24" autocomplete="username" placeholder="Choose a username"><label class="sync-email-label" for="syncPassword">Password</label><input id="syncPassword" type="password" minlength="8" autocomplete="current-password" placeholder="At least 8 characters"><div class="sync-auth-actions"><button type="button" class="primary-btn" id="syncCreateBtn">Create account</button><button type="button" class="secondary-btn" id="syncLoginBtn">Sign in</button></div><small>Use the same private username and password on your PC and phone. Keep your password private.</small>'}
 $('syncCreateBtn')&&( $('syncCreateBtn').onclick=()=>authenticate('create','sync'));$('syncLoginBtn')&&($('syncLoginBtn').onclick=()=>authenticate('login','sync'));$('syncSignOutBtn')&&($('syncSignOutBtn').onclick=signOut);const gate=$('accountLockScreen');if(gate){gate.hidden=!!user&&localStorage.getItem('examos-account-locked')!=='1';$('lockLoginBtn')&&($('lockLoginBtn').onclick=()=>authenticate('login','lock'));$('lockCreateBtn')&&($('lockCreateBtn').onclick=()=>authenticate('create','lock'))}}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function credentials(prefix='sync'){const username=$(prefix==='lock'?'lockUsername':'syncUsername')?.value.trim().toLowerCase(),password=$(prefix==='lock'?'lockPassword':'syncPassword')?.value||'';if(!username||!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(username)){status('Username must be 3–24 characters: letters, numbers, _ or -; start with a letter or number.','error');return null}if(password.length<8){status('Use a password with at least 8 characters.','error');return null}return {username,password,email:username+'@accounts.examos.invalid'}}
async function authenticate(mode,prefix='sync'){if(authBusy)return;const input=credentials(prefix);if(!input)return;authBusy=true;status(mode==='create'?'Creating your private account…':'Signing in…','busy');try{if(mode==='create'){const {data,error}=await client.auth.signUp({email:input.email,password:input.password,options:{data:{username:input.username}}});if(error)throw error;if(!data.session)throw new Error('Supabase still requires email confirmation. Check Authentication settings.');user=data.user}else{const {data,error}=await client.auth.signInWithPassword({email:input.email,password:input.password});if(error)throw error;user=data.user}const owner=localStorage.getItem('examos-cache-owner-id');if(owner&&owner!==user.id){await client.auth.signOut();user=null;throw new Error('This device contains private data for a different StudyOS account. Sign in with the account previously used on this device.')}if(!owner)localStorage.setItem('examos-cache-owner-id',user.id);showAuth();watchOtherDevices();await syncAll({quiet:true});setPrivacyLock(false);showAuth()}catch(e){console.error(e);status(e.message||'Authentication failed.','error')}finally{authBusy=false}}
async function signOut(){setPrivacyLock(true);if(syncChannel){await client.removeChannel(syncChannel);syncChannel=null}await client.auth.signOut();user=null;showAuth();status('You are signed out. Sign in to sync your devices.','error')}
async function publishFocusSession(payload){if(!user||!navigator.onLine){saveLocal(FOCUS_KEY,payload);return null}const {data,error}=await client.rpc('examos_focus_action',{p_action:payload.event||'started',p_payload:payload});if(error)throw error;if(data?.accepted===false)return data.payload||null;localStorage.removeItem(FOCUS_KEY);const saved=data?.payload||payload;if(syncChannel)await syncChannel.send({type:'broadcast',event:'focus-updated',payload:{deviceId,at:Date.now(),focus:saved}});return saved}
async function getFocusSession(){if(!user||!navigator.onLine)return null;const {data,error}=await client.from('examos_focus_sessions').select('payload').eq('user_id',user.id).maybeSingle();if(error)throw error;return data?.payload||null}
window.ExamOSCloud={publishFocusSession,getFocusSession,isConnected:()=>!!user,manualSync:syncAll};
async function start(){if(!window.supabase?.createClient){status('Cloud library did not load. Check your internet connection.','error');return}client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const {data:{session},error}=await client.auth.getSession();if(error)console.error(error);user=session?.user||null;if(localStorage.getItem('examos-account-locked')==='1')setPrivacyLock(true);if(user){const owner=localStorage.getItem('examos-cache-owner-id');if(owner&&owner!==user.id){await client.auth.signOut();user=null;setPrivacyLock(true)}else if(!owner)localStorage.setItem('examos-cache-owner-id',user.id)}showAuth();if(user){watchOtherDevices();await syncAll({quiet:true});setPrivacyLock(false);showAuth()}else status('You are signed out. Sign in to sync your devices. Your local data remains on this device.','error');client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){user=null;setPrivacyLock(true);if(syncChannel){client.removeChannel(syncChannel);syncChannel=null}showAuth();status('You are signed out. Sign in to sync your devices.','error')}else if(event==='SIGNED_IN'&&session?.user){user=session.user;showAuth();watchOtherDevices();if(!authBusy)syncAll({quiet:true})}})}
document.addEventListener('DOMContentLoaded',()=>{const box=$('syncAuthBox');if(box)box.innerHTML='<p>Loading secure sign-in…</p>';$('syncNowBtn')?.addEventListener('click',syncAll);start().catch(e=>{console.error(e);status('Cloud sync could not start: '+e.message,'error')})});
})();
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const KEY = 'examos-study-v1';
const SUBJECTS = [
  ['Applied Mechanics II',2],['Structural Analysis II',3],['Physics',4],['Thermal Science',2],
  ['Steel and Timber Design',3],['RCC Design',3],['Soil Mechanics',4],['Strength of Materials',3]
];
const seed = {subjects:SUBJECTS.map(([name,credits])=>({name,credits,status:'Not started'})),blocks:[],tasks:[],sessions:[],events:[],timer:null,settings:{theme:'light',focusLength:3000}};
let state = load();
let taskFilter = 'all';
let installPrompt = null;
function load(){try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&Array.isArray(v.subjects))return {...seed,...v};}catch{}return structuredClone(seed)}
function save(){localStorage.setItem(KEY,JSON.stringify(state));render()}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function el(id){return document.getElementById(id)}
window.ExamOSDialog={ask(message,{title="Please confirm",eyebrow="EXAMOS",confirmText="Confirm",cancelText="Cancel",danger=false}={}){const d=document.getElementById("appMessageDialog");if(!d)return Promise.resolve(false);document.getElementById("appMessageEyebrow").textContent=eyebrow;document.getElementById("appMessageTitle").textContent=title;document.getElementById("appMessageText").textContent=message;const y=document.getElementById("appMessageConfirm"),n=document.getElementById("appMessageCancel");y.textContent=confirmText;n.textContent=cancelText;n.hidden=false;y.classList.toggle("danger-btn",danger);d.showModal();return new Promise(resolve=>{const done=v=>{y.removeEventListener("click",yes);n.removeEventListener("click",no);d.removeEventListener("cancel",cancel);d.close();resolve(v)},yes=()=>done(true),no=()=>done(false),cancel=e=>{e.preventDefault();done(false)};y.addEventListener("click",yes,{once:true});n.addEventListener("click",no,{once:true});d.addEventListener("cancel",cancel,{once:true})})},inform(message,{title="Notice",eyebrow="EXAMOS",buttonText="Got it"}={}){const d=document.getElementById("appMessageDialog");if(!d)return Promise.resolve();document.getElementById("appMessageEyebrow").textContent=eyebrow;document.getElementById("appMessageTitle").textContent=title;document.getElementById("appMessageText").textContent=message;const y=document.getElementById("appMessageConfirm"),n=document.getElementById("appMessageCancel");y.textContent=buttonText;n.hidden=true;y.classList.remove("danger-btn");d.showModal();return new Promise(resolve=>{const done=()=>{y.removeEventListener("click",done);n.hidden=false;d.close();resolve()};y.addEventListener("click",done,{once:true});d.addEventListener("cancel",e=>{e.preventDefault();done()},{once:true})})}};
function dateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function startOfWeek(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d}
function thisWeekMinutes(){const start=startOfWeek();return state.sessions.filter(s=>{const d=new Date(s.date+'T12:00:00');return d>=start}).reduce((n,s)=>n+Number(s.minutes||0),0)}
function timeLabel(t){if(!t)return '';const [h,m]=t.split(':').map(Number);const suffix=h>=12?'PM':'AM';return (h%12||12)+':'+String(m).padStart(2,'0')+' '+suffix}
function subjectOptions(selected=''){return state.subjects.map(s=>'<option '+(s.name===selected?'selected':'')+' value="'+esc(s.name)+'">'+esc(s.name)+'</option>').join('')}
function go(view){try{sessionStorage.setItem('examos-active-view',view)}catch{}document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+view));document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));el('pageName').textContent={home:'Overview',calendar:'Calendar',subjects:'Subjects & notes',logs:'Study log',settings:'Settings',timetable:'Calendar',subjects:'Subjects',topics:'Reading list',tasks:'Tasks',refresh:'Refresh',beta:'Beta Lab'}[view]||'Overview';el('sidebar').classList.remove('open');}
function openModal(id){const d=el(id);if(d?.showModal)d.showModal()}
function render(){
  const now=new Date();el('todayDate').textContent=now.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  const h=now.getHours();el('greeting').textContent=(h<12?'Good morning.':h<18?'Good afternoon.':'Good evening.');
  el('activeCount').textContent=state.subjects.length;
  const done=state.tasks.filter(t=>t.done).length;if(el('doneCount'))el('doneCount').textContent=done;if(el('taskCountLabel'))el('taskCountLabel').textContent='of '+state.tasks.length+' tasks';
  const mins=thisWeekMinutes();el('weekHours').textContent=mins>=60?(mins/60).toFixed(mins%60?1:0)+'h':mins+'m';
  renderToday();renderTasks();renderSubjects();renderWeek();
}
function renderToday(){
 if(!el('todayBlocks'))return;
 const blocks=state.blocks.filter(b=>Number(b.day)===new Date().getDay()).sort((a,b)=>a.time.localeCompare(b.time));
 el('todayBlocks').innerHTML=blocks.length?blocks.map(b=>'<div class="study-block"><span class="block-time">'+timeLabel(b.time)+'</span><span class="block-name">'+esc(b.subject)+'</span><span class="block-duration">'+b.duration+' min</span></div>').join(''):'<div class="empty-state">Nothing scheduled yet. Add a study block when you know your plan.</div>';
}
function taskMarkup(t){return '<label class="task-row '+(t.done?'done':'')+'"><input type="checkbox" data-task="'+t.id+'" '+(t.done?'checked':'')+'><span>'+esc(t.title)+'</span>'+(t.subject?'<small class="task-subject">'+esc(t.subject)+'</small>':'')+'</label>'}
function renderTasks(){
 const open=state.tasks.filter(t=>!t.done).slice(0,5);
 if(el('homeTasks'))el('homeTasks').innerHTML=open.length?open.map(taskMarkup).join(''):'<div class="empty-state">No pending tasks. Add one small next step.</div>';
 const filtered=state.tasks.filter(t=>taskFilter==='all'||(taskFilter==='done'?t.done:!t.done));
 el('fullTaskList').innerHTML=filtered.length?filtered.map(taskMarkup).join(''):'<div class="empty-state">No tasks in this view.</div>';
}
function renderSubjects(){
 if(el('subjectSnapshot'))el('subjectSnapshot').innerHTML=state.subjects.slice(0,8).map(s=>'<div class="subject-mini"><span class="credits">'+s.credits+' cr</span><b>'+esc(s.name)+'</b><small>'+esc(s.status)+'</small></div>').join('');
 el('subjectList').innerHTML=state.subjects.map((s,i)=>'<article class="subject-card"><span class="subject-number">'+String(i+1).padStart(2,'0')+'</span><div class="subject-info"><b>'+esc(s.name)+'</b><small>'+s.credits+' credits</small></div><select aria-label="Preparation status for '+esc(s.name)+'" data-status="'+esc(s.name)+'"><option '+(s.status==='Not started'?'selected':'')+'>Not started</option><option '+(s.status==='Studying'?'selected':'')+'>Studying</option><option '+(s.status==='Revision'?'selected':'')+'>Revision</option><option '+(s.status==='Exam ready'?'selected':'')+'>Exam ready</option></select></article>').join('');
 const opts=subjectOptions();el('taskSubject').innerHTML='<option value="">No subject</option>'+opts;el('blockSubject').innerHTML=opts;el('sessionSubject').innerHTML=opts;
}
function renderWeek(){
 if(!el('weekStrip')||!el('weekGrid'))return;
 const today=new Date().getDay();
 el('weekStrip').innerHTML=DAYS.map((d,i)=>'<div class="day-chip '+(i===today?'today':'')+'"><b>'+d+'</b><small>'+(i===today?'Today':'')+'</small></div>').join('');
 el('weekGrid').innerHTML=DAYS.map((d,i)=>{const items=state.blocks.filter(b=>Number(b.day)===i).sort((a,b)=>a.time.localeCompare(b.time));return '<div class="day-column"><h3>'+d+'</h3>'+(items.length?items.map(b=>'<div class="study-block"><span class="block-time">'+timeLabel(b.time)+'</span><span class="block-name">'+esc(b.subject)+'</span><span class="block-duration">'+b.duration+' min</span><button class="remove-block" data-remove-block="'+b.id+'" aria-label="Remove block">×</button></div>').join(''):'<div class="day-empty">—</div>')+'</div>'}).join('');
}
function addTask(title,subject=''){state.tasks.unshift({id:crypto.randomUUID(),title:title.trim(),subject,done:false,created:Date.now()});save()}
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-view]');if(nav){go(nav.dataset.view);return}
 const open=e.target.closest('[data-open]');if(open){openModal(open.dataset.open);return}
 const check=e.target.closest('[data-task]');if(check){const t=state.tasks.find(x=>x.id===check.dataset.task);if(t){t.done=check.checked;save()}return}
 const filter=e.target.closest('[data-filter]');if(filter){taskFilter=filter.dataset.filter;document.querySelectorAll('.filter').forEach(b=>b.classList.toggle('active',b===filter));renderTasks();return}
 const remove=e.target.closest('[data-remove-block]');if(remove){state.blocks=state.blocks.filter(b=>b.id!==remove.dataset.removeBlock);save();return}
});
el('quickTaskForm')?.addEventListener('submit',e=>{e.preventDefault();const input=el('quickTaskInput');if(input.value.trim()){addTask(input.value);input.value=''}});
el('taskForm').addEventListener('submit',e=>{e.preventDefault();if(el('taskInput').value.trim()){addTask(el('taskInput').value,el('taskSubject').value);el('taskInput').value='';el('taskSubject').value=''}});
el('scheduleForm').addEventListener('submit',e=>{if(e.submitter?.classList.contains('close-btn'))return;e.preventDefault();state.blocks.push({id:crypto.randomUUID(),subject:el('blockSubject').value,day:Number(el('blockDay').value),time:el('blockTime').value,duration:Number(el('blockDuration').value)});el('scheduleModal').close();save()});
el('logSessionBtn')?.addEventListener('click',()=>openModal('sessionModal'));
el('sessionForm').addEventListener('submit',e=>{if(e.submitter?.classList.contains('close-btn'))return;e.preventDefault();state.sessions.push({id:crypto.randomUUID(),date:dateKey(),subject:el('sessionSubject').value,minutes:Number(el('sessionMinutes').value),note:el('sessionNote').value.trim()});el('sessionModal').close();el('sessionNote').value='';save()});
document.addEventListener('change',e=>{const sel=e.target.closest('[data-status]');if(sel){const s=state.subjects.find(x=>x.name===sel.dataset.status);if(s){s.status=sel.value;save()}}});
el('menuBtn').addEventListener('click',()=>el('sidebar').classList.toggle('open'));
el('exportBtn').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({...state,topics,notes:personalNotes},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='examos-backup-'+dateKey()+'.json';a.click();URL.revokeObjectURL(a.href)});
el('resetDataBtn')?.addEventListener('click',async()=>{if(!await window.ExamOSDialog.ask('This permanently clears locally saved study data on this device. Export a backup first if you may need it.',{title:'Reset this device?',eyebrow:'DANGER ZONE',confirmText:'Reset local data',danger:true}))return;localStorage.removeItem(KEY);localStorage.removeItem('examos-topics-v1');localStorage.removeItem('examos-notes-v1');location.reload()});
el('importFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||!Array.isArray(data.subjects)||!Array.isArray(data.tasks)||!Array.isArray(data.blocks)||!Array.isArray(data.sessions))throw new Error('Invalid ExamOS backup');state={...seed,...data};if(Array.isArray(data.topics)){topics=data.topics;localStorage.setItem('examos-topics-v1',JSON.stringify(topics));}if(Array.isArray(data.notes)){personalNotes=data.notes;localStorage.setItem('examos-notes-v1',JSON.stringify(personalNotes));}save();renderDesk();await window.ExamOSDialog.inform('Your backup has been restored on this device.',{title:'Backup restored',eyebrow:'DATA & BACKUP'})}catch(err){await window.ExamOSDialog.inform('The backup could not be imported: '+err.message,{title:'Import failed',eyebrow:'DATA & BACKUP'})}e.target.value=''});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();
try{const savedView=sessionStorage.getItem('examos-active-view');if(savedView&&document.getElementById('view-'+savedView))go(savedView)}catch{}
window.ExamOS={get state(){return state},save,render,go,subjectOptions,applyCloudState(payload){if(payload&&typeof payload==='object'){state={...seed,...payload};render();}}};


/* Global, delegated dialog dismissal: works for dynamically opened note/topic dialogs too. */
document.addEventListener('click',event=>{
 const closeButton=event.target.closest('button[data-close]');
 if(closeButton){
  const dialog=document.getElementById(closeButton.dataset.close);
  if(dialog instanceof HTMLDialogElement && dialog.open){
   event.preventDefault();
   event.stopImmediatePropagation();
   dialog.close();
  }
  return;
 }
 const dialog=event.target;
 if(dialog instanceof HTMLDialogElement && dialog.open && dialog.classList.contains('modal')){
  const rect=dialog.getBoundingClientRect();
  const outside=event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom;
  if(outside) dialog.close();
 }
},true);
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const openDialog=document.querySelector('dialog[open]');
 if(openDialog){event.preventDefault();openDialog.close();}
},true);

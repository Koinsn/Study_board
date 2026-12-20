/* Topic-first study desk. Subject topics are deliberately user-entered until the official old-curriculum syllabus is verified. */
const TOPIC_KEY='examos-topics-v1';
const NOTES_KEY='examos-notes-v1';
let personalNotes=readPersonalNotes();
let editingPersonalNoteId=null;
const topicSeed=[];
let topics=readTopics();
let editingNoteId=null;
window.ExamOSDesk={get topics(){return topics},get personalNotes(){return personalNotes},get editingPersonalNoteId(){return editingPersonalNoteId},replacePersonalNotes(list){personalNotes=Array.isArray(list)?list:[];renderPersonalNotes()},applyCloudData({topics:nextTopics,notes:nextNotes}={}){if(Array.isArray(nextTopics))topics=nextTopics;if(Array.isArray(nextNotes))personalNotes=nextNotes;renderDesk()},openPersonalNote,saveNote:savePersonalNote};
function readPersonalNotes(){try{const v=JSON.parse(localStorage.getItem(NOTES_KEY));return Array.isArray(v)?v:[]}catch{return []}}
function savePersonalNotes(){localStorage.setItem(NOTES_KEY,JSON.stringify(personalNotes));renderPersonalNotes()}
function renderPersonalNotes(){
 const list=topicEl('notesList');if(!list)return;
 list.innerHTML=personalNotes.length?personalNotes.slice().sort((a,b)=>(b.updated||b.created||'').localeCompare(a.updated||a.created||'')).map(n=>'<article class="personal-note-card"><div class="personal-note-meta"><span>'+(n.subject?topicEsc(n.subject):'General note')+'</span><small>'+topicEsc(n.updated||n.created||'')+'</small></div><h3>'+topicEsc(n.title)+'</h3><p>'+topicEsc(n.content)+'</p><div class="personal-note-actions"><button type="button" class="quiet-btn" data-edit-note="'+n.id+'">Edit</button><button type="button" class="quiet-btn" data-delete-note="'+n.id+'">Delete</button></div></article>').join(''):'<div class="empty-state">No notes yet. Create a note whenever you want to save an explanation, formula, idea, or reminder.</div>';
}
function openPersonalNote(id=null){
 editingPersonalNoteId=id;const n=personalNotes.find(x=>x.id===id);topicEl('noteModalTitle').textContent=n?'Edit note':'Create a note';topicEl('noteTitle').value=n?.title||'';topicEl('noteSubject').value=n?.subject||'';topicEl('noteContent').value=n?.content||'';topicEl('noteModal').showModal();
}
function readTopics(){try{const v=JSON.parse(localStorage.getItem(TOPIC_KEY));return Array.isArray(v)?v:topicSeed}catch{return topicSeed}}
function saveTopics(){localStorage.setItem(TOPIC_KEY,JSON.stringify(topics));renderDesk()}
function todayISO(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function topicEsc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function topicEl(id){return document.getElementById(id)}
function topicStateLabel(s){return ({unread:'Not read',reading:'In progress',learned:'Studied',revision:'Needs revision'})[s]||'Not read'}
function nextTopic(){const pending=topics.filter(t=>t.status!=='learned');const due=pending.filter(t=>t.status==='revision');return due[0]||pending.find(t=>t.status==='reading')||pending[0]||null}
function renderDesk(){
 const subjectOptions=state.subjects.map(s=>'<option value="'+topicEsc(s.name)+'">'+topicEsc(s.name)+'</option>').join('');
 for(const id of ['newTopicSubject','studySubject']){const select=topicEl(id);if(select&&!select.options.length)select.innerHTML=subjectOptions;}
 const next=nextTopic();const card=topicEl('nextTopicCard');
 if(card)card.innerHTML=next?'<div class="next-subject">'+topicEsc(next.subject)+'</div><h2>'+topicEsc(next.title)+'</h2><p>'+(next.status==='revision'?'This topic is marked for revision.':next.status==='reading'?'Continue where you stopped.':'Start with this topic from your reading list.')+'</p><div class="next-actions"><button class="primary-btn" data-topic-start="'+next.id+'">Start focus timer</button><button class="quiet-btn" data-topic-status="'+next.id+'" data-status="revision">Mark for revision</button></div>':'<div class="empty-state">Your reading list is empty. Add topics from your confirmed syllabus to build today\'s study queue.</div>';
 const count=topics.length,done=topics.filter(t=>t.status==='learned').length,rev=topics.filter(t=>t.status==='revision').length;
 if(topicEl('topicProgress'))topicEl('topicProgress').textContent=count?done+' / '+count+' topics studied':'No topics added';
 if(topicEl('topicProgressBar'))topicEl('topicProgressBar').style.width=(count?done/count*100:0)+'%';
 if(topicEl('revisionCount'))topicEl('revisionCount').textContent=rev;
 if(topicEl('topicList'))topicEl('topicList').innerHTML=topics.length?topics.map(t=>'<article class="topic-row"><div class="topic-main"><small>'+topicEsc(t.subject)+'</small><b>'+topicEsc(t.title)+'</b>'+(t.note?'<p>'+topicEsc(t.note)+'</p>':'')+'</div><select data-topic-status="'+t.id+'" aria-label="Topic status"><option value="unread" '+(t.status==='unread'?'selected':'')+'>Not read</option><option value="reading" '+(t.status==='reading'?'selected':'')+'>In progress</option><option value="learned" '+(t.status==='learned'?'selected':'')+'>Studied</option><option value="revision" '+(t.status==='revision'?'selected':'')+'>Needs revision</option></select><button class="topic-delete" data-topic-delete="'+t.id+'" aria-label="Delete topic">×</button></article>').join(''):'<div class="empty-state">No topics yet. Add a chapter or topic to start tracking what you read.</div>';
 renderPersonalNotes();
}
function openStudyTopic(id){
 const t=topics.find(x=>x.id===id);if(!t)return;t.status='reading';saveTopics();
 if(window.ExamOSFocus?.startTopic){window.ExamOSFocus.startTopic(t.subject,t.title);return;}
 const subject=topicEl('studySubject');const title=topicEl('studyTopic');const note=topicEl('studyNote');if(subject)subject.value=t.subject;if(title)title.value=t.title;if(note)note.value='';
 topicEl('studyModal')?.showModal();
}
document.addEventListener('click',e=>{
 const start=e.target.closest('[data-topic-start]');if(start){openStudyTopic(start.dataset.topicStart);return}
 const noteToggle=e.target.closest('[data-note-toggle]');if(noteToggle){editingNoteId=noteToggle.dataset.noteToggle;renderDesk();return}
 const noteSave=e.target.closest('[data-note-save]');if(noteSave){const t=topics.find(x=>x.id===noteSave.dataset.noteSave);const field=topicEl('topicList')?.querySelector('[data-note-input="'+noteSave.dataset.noteSave+'"]');if(t&&field){t.notes=field.value;editingNoteId=null;saveTopics()}return}
 if(e.target.closest('[data-note-cancel]')){editingNoteId=null;renderDesk();return}
 const editNote=e.target.closest('[data-edit-note]');if(editNote){openPersonalNote(editNote.dataset.editNote);return}
 const deleteNote=e.target.closest('[data-delete-note]');if(deleteNote){if(confirm('Delete this note?')){personalNotes=personalNotes.filter(n=>n.id!==deleteNote.dataset.deleteNote);savePersonalNotes()}return}
 const del=e.target.closest('[data-topic-delete]');if(del){topics=topics.filter(t=>t.id!==del.dataset.topicDelete);saveTopics();return}
 const status=e.target.closest('[data-topic-status]');if(status&&status.tagName==='BUTTON'){const t=topics.find(x=>x.id===status.dataset.topicStatus);if(t){t.status=status.dataset.status;saveTopics()}return}
});
document.addEventListener('change',e=>{const s=e.target.closest('select[data-topic-status]');if(s){const t=topics.find(x=>x.id===s.dataset.topicStatus);if(t){t.status=s.value;saveTopics()}}});
function savePersonalNote(event){
 if(event)event.preventDefault();
 const titleField=topicEl('noteTitle');
 const subjectField=topicEl('noteSubject');
 const contentField=topicEl('noteContent');
 const title=titleField?.value.trim()||'';
 const subject=subjectField?.value||'';
 const content=contentField?.value.trim()||'';
 if(!title){alert('Please enter a note title.');titleField?.focus();return;}
 if(!content){alert('Please enter your note content.');contentField?.focus();return;}
 const now=todayISO();
 const id=editingPersonalNoteId||('note-'+Date.now()+'-'+Math.random().toString(36).slice(2,8));
 const next=personalNotes.filter(n=>n.id!==id);
 next.push({id,title,subject,content,created:personalNotes.find(n=>n.id===id)?.created||now,updated:now});
 try{
  const serialized=JSON.stringify(next);
  localStorage.setItem(NOTES_KEY,serialized);
  const check=JSON.parse(localStorage.getItem(NOTES_KEY)||'[]');
  if(!Array.isArray(check)||!check.some(n=>n.id===id))throw new Error('The browser did not confirm the saved note.');
  personalNotes=check;
  editingPersonalNoteId=null;
  renderPersonalNotes();
  titleField.value='';
  if(subjectField)subjectField.value='';
  contentField.value='';
  const dialog=topicEl('noteModal');
  if(dialog?.open)dialog.close();
 }catch(error){
  console.error('ExamOS note save failed:',error);
  alert('Note could not be saved. Browser storage may be blocked or full. '+error.message);
 }
}
topicEl('newNoteBtn')?.addEventListener('click',()=>openPersonalNote());
topicEl('saveNoteBtn')?.addEventListener('click',savePersonalNote);

topicEl('noteModal')?.querySelectorAll('[data-close="noteModal"]').forEach(b=>b.addEventListener('click',()=>topicEl('noteModal').close()));
topicEl('noteModal')?.addEventListener('click',e=>{if(e.target===topicEl('noteModal'))topicEl('noteModal').close()});
topicEl('topicModal')?.querySelectorAll('[data-close="topicModal"]').forEach(b=>b.addEventListener('click',()=>topicEl('topicModal').close()));
topicEl('topicModal')?.addEventListener('click',e=>{if(e.target===topicEl('topicModal'))topicEl('topicModal').close()});
topicEl('topicForm')?.addEventListener('submit',e=>{e.preventDefault();const subject=topicEl('newTopicSubject').value,title=topicEl('newTopicTitle').value.trim(),note=topicEl('newTopicNote').value.trim();if(!title)return;topics.push({id:crypto.randomUUID(),subject,title,note,status:'unread',created:todayISO()});topicEl('newTopicTitle').value='';topicEl('newTopicNote').value='';topicEl('topicModal').close();saveTopics()});
topicEl('studyForm')?.addEventListener('submit',e=>{e.preventDefault();const subject=topicEl('studySubject').value,title=topicEl('studyTopic').value.trim(),minutes=Number(topicEl('studyDuration').value),note=topicEl('studyNote').value.trim(),confidence=topicEl('studyConfidence').value;const t=topics.find(x=>x.subject===subject&&x.title===title);if(t)t.status=confidence==='low'?'revision':'learned';state.sessions.push({id:crypto.randomUUID(),date:todayISO(),subject,minutes,note:title+(note?' — '+note:''),confidence});save();saveTopics();topicEl('studyModal').close()});
document.addEventListener('click',e=>{const close=e.target.closest('[data-close]');if(!close)return;const dialog=topicEl(close.dataset.close);if(!dialog)return;e.preventDefault();e.stopPropagation();if(dialog.open)dialog.close();},true);
renderDesk();
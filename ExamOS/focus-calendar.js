let NepaliDate=null;try{({NepaliDate}=await import("https://esm.sh/nepdate-core@1.0.0"))}catch(error){console.warn("Nepali date conversion is unavailable offline; timer and calendar events still work.",error)}
const app=window.ExamOS;
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const localISO=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
const parseISO=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d,12)};
const formatDuration=seconds=>{seconds=Math.max(0,Math.floor(seconds));return pad(Math.floor(seconds/60))+":"+pad(seconds%60)};
let tick=null, calendarCursor=new Date(new Date().getFullYear(),new Date().getMonth(),1), selectedDate=localISO(new Date()), logRange="day";
const bsFor=d=>{try{return NepaliDate.fromGregorian({year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()}).short({order:"dmy",separator:"/",pad:false})}catch{return "BS unavailable"}};
const bsLong=d=>{try{return NepaliDate.fromGregorian({year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()}).long({weekday:false})}catch{return "Nepali date unavailable"}};
function refreshSubjects(){const opts=app.state.subjects.map(s=>'<option value="'+s.name.replace(/&/g,"&amp;")+'">'+s.name+'</option>').join("");$("focusSubject").innerHTML=opts;$("focusSubject").value=app.state.timer?.subject||app.state.subjects[0]?.name||"";$("defaultFocusLength").value=String(app.state.settings?.focusLength||3000);$("focusLength").value=String(app.state.settings?.focusLength||3000);$("focusTopicOptions").innerHTML=(window.ExamOSDesk?.topics||[]).map(t=>'<option value="'+t.title.replace(/"/g,"&quot;")+'"></option>').join("");}
function elapsedMs(t){if(!t)return 0;return (t.elapsedMs||0)+(t.status==="running"?Math.max(0,Date.now()-t.startedAt):0)}
function timerUI(){const t=app.state.timer;if(!t){$("timerRing").style.setProperty("--timer-progress","0%");$("timerDisplay").textContent=formatDuration(Number($("focusLength").value));$("timerState").textContent="READY";$("timerSubtext").textContent="FOCUS TIME";$("timerStart").hidden=false;$("timerPause").hidden=true;$("timerFinish").hidden=true;$("timerReset").hidden=true;$("timerMessage").textContent="Your actual study time is recorded when you finish.";return}
 const elapsed=Math.floor(elapsedMs(t)/1000),remaining=Math.max(0,t.targetSeconds-elapsed),reached=elapsed>=t.targetSeconds;
 $("timerDisplay").textContent=(reached?"+":"")+formatDuration(reached?elapsed-t.targetSeconds:remaining);
 $("timerRing").style.setProperty("--timer-progress",Math.min(100,elapsed/t.targetSeconds*100)+"%");
 $("timerState").textContent=t.status==="paused"?"PAUSED":reached?"TARGET REACHED":"FOCUSING";
 $("timerSubtext").textContent=reached?"OVERTIME":t.status==="paused"?"PAUSED":"TIME LEFT";
 $("timerStart").hidden=t.status==="running";$("timerStart").textContent="Resume";
 $("timerPause").hidden=t.status!=="running";$("timerFinish").hidden=false;$("timerReset").hidden=false;
 $("focusSubject").value=t.subject;$("focusSubject").disabled=true;$("focusTopic").value=t.topic||"";$("focusTopic").disabled=true;$("focusLength").value=String(t.targetSeconds);$("focusLength").disabled=true;
 $("timerMessage").textContent=reached?"Target reached. Finish when you are ready; actual time keeps counting.":t.status==="paused"?"Timer paused. Resume when you are ready.":"Stay with this topic. You can pause anytime.";
 if(t.status==="running"&&reached&&!t.notified){t.notified=true;app.save();try{if("vibrate"in navigator)navigator.vibrate([180,80,180]);if("Notification"in window&&Notification.permission==="granted")new Notification("Focus target reached",{body:"Finish your session when you're ready."})}catch{}}
}
function resetTimer(){app.state.timer=null;$("focusSubject").disabled=false;$("focusTopic").disabled=false;$("focusLength").disabled=false;app.save();timerUI()}
function finishTimer(){const t=app.state.timer;if(!t)return;const minutes=Math.max(1,Math.round(elapsedMs(t)/60000));app.state.sessions.push({id:crypto.randomUUID(),date:localISO(new Date()),subject:t.subject,minutes,note:t.topic||"Focus session",startedAt:t.startedAt,endedAt:Date.now(),source:"timer"});app.state.timer=null;$("focusSubject").disabled=false;$("focusTopic").disabled=false;$("focusLength").disabled=false;app.save();timerUI();renderLogs();alert("Saved "+minutes+" minutes of focused study.")}
$("timerStart").addEventListener("click",()=>{const old=app.state.timer;if(old?.status==="paused"){old.status="running";old.startedAt=Date.now()}else if(!old){app.state.timer={status:"running",startedAt:Date.now(),elapsedMs:0,targetSeconds:Number($("focusLength").value),subject:$("focusSubject").value,topic:$("focusTopic").value.trim(),notified:false}}app.save();timerUI();if(tick)clearInterval(tick);tick=setInterval(timerUI,1000)});
$("timerPause").addEventListener("click",()=>{const t=app.state.timer;if(!t)return;t.elapsedMs=elapsedMs(t);t.status="paused";t.startedAt=null;app.save();timerUI()});
$("timerFinish").addEventListener("click",finishTimer);
$("timerReset").addEventListener("click",()=>{if(confirm("Discard this timer session without saving it?"))resetTimer()});
$("focusLength").addEventListener("change",()=>{if(!app.state.timer)timerUI()});
$("defaultFocusLength").addEventListener("change",e=>{app.state.settings.focusLength=Number(e.target.value);app.save();if(!app.state.timer)$("focusLength").value=e.target.value;});
function monthName(d){return d.toLocaleDateString("en",{month:"long",year:"numeric"})}
function renderCalendar(){renderDashboardEvents();const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth(),first=new Date(y,m,1),start=new Date(y,m,1-first.getDay()),today=localISO(new Date());$("calendarMonthTitle").textContent=monthName(calendarCursor);$("calendarBsMonth").textContent=bsLong(new Date(y,m,15));let cells="";for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const key=localISO(d),events=app.state.events.filter(e=>e.date===key);cells+='<button class="calendar-day '+(d.getMonth()!==m?'muted-day ':'')+(key===today?'today ':'')+(key===selectedDate?'selected':'')+'" data-calendar-date="'+key+'"><span class="ad-day">'+d.getDate()+'</span><span class="bs-day">'+bsFor(d)+'</span>'+(events.length?'<span>'+events.slice(0,3).map(()=>'<i class="event-dot"></i>').join("")+'</span>':'')+'</button>'} $("calendarGrid").innerHTML=cells;renderSelectedDay()}
function renderDashboardEvents(){const key=localISO(new Date());const items=app.state.events.filter(e=>e.date===key);const target=$("dashboardEvents");if(target)target.innerHTML=items.length?items.map(e=>'<article class="event-item"><b>'+escapeHtml(e.title)+'</b><small>'+(e.time||"All day")+' · '+escapeHtml(e.type||"Event")+'</small></article>').join(""):'<div class="empty-state">Nothing planned today. Add an event from Calendar when you need one.</div>'}
function renderSelectedDay(){const d=parseISO(selectedDate);$("selectedDateTitle").textContent=d.toLocaleDateString("en",{weekday:"long",month:"long",day:"numeric",year:"numeric"});$("selectedBsDate").textContent=bsLong(d);const events=app.state.events.filter(e=>e.date===selectedDate);$("selectedDayEvents").innerHTML=events.length?events.map(e=>'<article class="event-item"><button data-event-delete="'+e.id+'" aria-label="Delete event">×</button><b>'+escapeHtml(e.title)+'</b><small>'+(e.time||"All day")+(e.type?" · "+escapeHtml(e.type):"")+'</small>'+(e.note?'<p>'+escapeHtml(e.note)+'</p>':'')+'</article>').join(""):'<div class="empty-state">Nothing planned for this day yet.</div>'}
function escapeHtml(s){return String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
$("calendarPrev").addEventListener("click",()=>{calendarCursor.setMonth(calendarCursor.getMonth()-1);renderCalendar()});$("calendarNext").addEventListener("click",()=>{calendarCursor.setMonth(calendarCursor.getMonth()+1);renderCalendar()});$("calendarToday").addEventListener("click",()=>{calendarCursor=new Date(new Date().getFullYear(),new Date().getMonth(),1);selectedDate=localISO(new Date());renderCalendar()});
$("calendarGrid").addEventListener("click",e=>{const b=e.target.closest("[data-calendar-date]");if(b){selectedDate=b.dataset.calendarDate;renderCalendar()}});
function addEvent(){ $("eventTitle").value="";$("eventType").value="Study plan";$("eventTime").value="";$("eventNote").value="";$("eventModal").showModal() }
$("addCalendarEvent").addEventListener("click",addEvent);$("addDayEvent").addEventListener("click",addEvent);$("closeEventModal").addEventListener("click",()=>$("eventModal").close());
$("eventForm").addEventListener("submit",e=>{e.preventDefault();const title=$("eventTitle").value.trim();if(!title)return;app.state.events.push({id:crypto.randomUUID(),date:selectedDate,title,time:$("eventTime").value,type:$("eventType").value,note:$("eventNote").value.trim()});$("eventModal").close();app.save();renderCalendar()});
$("selectedDayEvents").addEventListener("click",e=>{const b=e.target.closest("[data-event-delete]");if(b){app.state.events=app.state.events.filter(x=>x.id!==b.dataset.eventDelete);app.save();renderCalendar()}});
function renderLogs(){const sessions=app.state.sessions.slice().sort((a,b)=>(b.endedAt||new Date(b.date).getTime())-(a.endedAt||new Date(a.date).getTime()));const today=localISO(new Date()),weekStart=new Date();weekStart.setHours(0,0,0,0);weekStart.setDate(weekStart.getDate()-weekStart.getDay());const monthStart=localISO(new Date(new Date().getFullYear(),new Date().getMonth(),1));const matches=sessions.filter(s=>{if(logRange==="day")return s.date===today;if(logRange==="week")return new Date(s.date+"T12:00:00")>=weekStart;if(logRange==="month")return s.date>=monthStart;return true});const total=matches.reduce((a,s)=>a+Number(s.minutes||0),0);$("logSummary").innerHTML='<div class="log-stat"><small>Sessions</small><b>'+matches.length+'</b></div><div class="log-stat"><small>Study time</small><b>'+Math.floor(total/60)+'h '+total%60+'m</b></div><div class="log-stat"><small>Subjects</small><b>'+new Set(matches.map(s=>s.subject)).size+'</b></div>';$("logRangeTotal").textContent=matches.length+" sessions · "+total+" minutes";$("logList").innerHTML=matches.length?matches.map(s=>'<article class="log-entry"><div class="log-time">'+new Date(s.date+"T12:00:00").toLocaleDateString("en",{month:"short",day:"numeric"})+'</div><div class="log-entry-main"><b>'+escapeHtml(s.subject)+'</b><small>'+escapeHtml(s.note||"Study session")+'</small></div><span class="log-duration">'+s.minutes+' min</span></article>').join(""):'<div class="empty-state">No study sessions in this period yet. Start a focus timer on Overview.</div>'}
document.querySelectorAll("[data-log-range]").forEach(b=>b.addEventListener("click",()=>{logRange=b.dataset.logRange;document.querySelectorAll("[data-log-range]").forEach(x=>x.classList.toggle("active",x===b));renderLogs()}));
document.querySelectorAll("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>{const theme=b.dataset.themeChoice;app.state.settings.theme=theme;applyTheme();app.save()}));
function applyTheme(){const choice=app.state.settings?.theme||"light",dark=choice==="dark"||(choice==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.body.dataset.theme=dark?"dark":"light";document.querySelectorAll("[data-theme-choice]").forEach(b=>b.classList.toggle("active",b.dataset.themeChoice===choice))}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.view==="calendar")renderCalendar();if(b.dataset.view==="logs")renderLogs();if(b.dataset.view==="settings")applyTheme()}));
$("exportBtn").addEventListener("click",()=>{}); // The existing app backup handler owns export.
$("importFile").addEventListener("change",()=>setTimeout(()=>{renderCalendar();renderLogs();refreshSubjects()},500));
refreshSubjects();applyTheme();timerUI();renderCalendar();renderLogs();\nwindow.ExamOSFocus={startTopic(subject,topic){if(app.state.timer){alert("Finish or reset your current timer before starting another topic.");return} $("focusSubject").value=subject;$("focusTopic").value=topic;$("timerStart").click();}};
if(app.state.timer?.status==="running"){tick=setInterval(timerUI,1000)}

/* Daily proverb and a separate non-study break timer */
const thoughts=[
 ["Little by little, a little becomes a lot.","Proverb"],
 ["It always seems impossible until it's done.","A reminder"],
 ["A journey of a thousand miles begins with a single step.","Proverb"],
 ["Slow progress is still progress.","A reminder"],
 ["The secret of getting ahead is getting started.","A reminder"],
 ["Small daily improvements lead to remarkable results.","A reminder"],
 ["After a pause, the mind can return with fresh strength.","A study thought"],
 ["Great things are done by a series of small things brought together.","A reminder"]
];
const dayIndex=Math.floor(Date.now()/86400000)%thoughts.length;
$("dailyProverb").textContent="“"+thoughts[dayIndex][0]+"”";
$("dailyProverbType").textContent=thoughts[dayIndex][1]+" · changes daily";
let refreshRemaining=0,refreshEnd=0,refreshInterval=null,refreshPaused=false;
const refreshTips={2:"Look away from the screen, relax your shoulders, and breathe slowly.",5:"Stand up, stretch, drink water, and take a short walk."};
function refreshDisplay(){const mm=pad(Math.floor(refreshRemaining/60)),ss=pad(refreshRemaining%60);$("refreshCountdown").textContent=mm+":"+ss}
function stopRefresh(){if(refreshInterval)clearInterval(refreshInterval);refreshInterval=null;refreshRemaining=0;refreshPaused=false;$("refreshTimer").hidden=true;document.querySelectorAll("[data-refresh-minutes]").forEach(b=>b.disabled=false)}
function tickRefresh(){refreshRemaining=Math.max(0,Math.ceil((refreshEnd-Date.now())/1000));refreshDisplay();if(refreshRemaining<=0){clearInterval(refreshInterval);refreshInterval=null;refreshPaused=true;$("refreshHint").textContent="Break complete. Take a breath, then return to your subject.";$("refreshStop").textContent="Done";try{if("vibrate"in navigator)navigator.vibrate([120,70,120])}catch{}}}
document.querySelectorAll("[data-refresh-minutes]").forEach(b=>b.addEventListener("click",()=>{if(refreshInterval)clearInterval(refreshInterval);const mins=Number(b.dataset.refreshMinutes);refreshRemaining=mins*60;refreshEnd=Date.now()+refreshRemaining*1000;refreshPaused=false;$("refreshHint").textContent=refreshTips[mins];$("refreshTimer").hidden=false;$("refreshStop").textContent="End break";document.querySelectorAll("[data-refresh-minutes]").forEach(x=>x.disabled=true);refreshDisplay();refreshInterval=setInterval(tickRefresh,250)}));
$("refreshStop").addEventListener("click",stopRefresh);

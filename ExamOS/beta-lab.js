(()=> {
'use strict';
const KEY='examos-beta-lab-v1';
const subjects=['Applied Mechanics II','Structural Analysis II','Physics','Thermal Science','Steel and Timber Design','RCC Design','Soil Mechanics','Strength of Materials'];
const blank={cards:[],questions:[],scores:[]};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data=load(),reviewId=null,quizIndex=0,quizAnswers=[],quizFinished=false;
function load(){try{const v=JSON.parse(localStorage.getItem(KEY));return v&&Array.isArray(v.cards)&&Array.isArray(v.questions)&&Array.isArray(v.scores)?v:{...blank}}catch{return {...blank}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch(e){alert('Beta Lab could not save in this browser: '+e.message);return false}}
function localKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}\nfunction today(){return localKey(new Date())}
function due(c){return !c.due||c.due<=today()}
function days(n){const d=new Date();d.setDate(d.getDate()+n);return localKey(d)}
function renderCards(){
 const dueCards=data.cards.filter(due);
 $('betaCardCount').textContent=data.cards.length;$('betaDueCount').textContent=dueCards.length;
 const host=$('betaReview');
 if(!data.cards.length){host.innerHTML='<div class="empty-state">No flashcards yet. Add a question above to start.</div>';return}
 if(!dueCards.length){host.innerHTML='<div class="beta-success">✨ All caught up. Next review: '+esc(data.cards.map(c=>c.due).sort()[0]||'later')+'.</div>';return}
 const c=dueCards[0];reviewId=c.id;
 host.innerHTML='<div class="beta-review-card"><small>'+esc(c.subject)+' · '+dueCards.length+' due</small><h3>'+esc(c.q)+'</h3><button class="secondary-btn" id="betaShowAnswer" type="button">Show answer</button><div id="betaAnswer" hidden><p>'+esc(c.a)+'</p><div class="beta-rating"><span>How well did you recall it?</span><button type="button" data-rate="again">Again</button><button type="button" data-rate="hard">Hard</button><button type="button" data-rate="good">Good</button><button type="button" data-rate="easy">Easy</button></div></div></div>';
}
function renderQuiz(){
 $('betaQuizCount').textContent=data.questions.length;
 const host=$('betaQuizArea');
 if(!data.questions.length){host.innerHTML='<div class="empty-state">Add questions to create your own mini test.</div>';return}
 if(quizFinished){
 const correct=quizAnswers.filter((v,i)=>v===data.questions[i].correct).length;
 host.innerHTML='<div class="beta-quiz-result"><b>'+correct+' / '+data.questions.length+' correct</b><p>'+Math.round(correct/data.questions.length*100)+'% · Attempt completed</p><button type="button" class="secondary-btn" id="betaRestartQuiz">Try again</button></div>';return
 }
 const q=data.questions[quizIndex];if(!q){quizIndex=0;return renderQuiz()}
 host.innerHTML='<div class="beta-quiz-question"><div class="beta-quiz-progress">QUESTION '+(quizIndex+1)+' OF '+data.questions.length+'</div><h3>'+esc(q.q)+'</h3><div class="beta-answer-options">'+q.opts.map((o,i)=>'<button type="button" class="beta-answer-option '+(quizAnswers[quizIndex]===i?'selected':'')+'" data-answer="'+i+'"><b>'+String.fromCharCode(65+i)+'</b>'+esc(o)+'</button>').join('')+'</div><div class="beta-quiz-nav"><button type="button" class="secondary-btn" id="betaPrev" '+(quizIndex===0?'disabled':'')+'>Previous</button><button type="button" class="primary-btn" id="betaNext">'+(quizIndex===data.questions.length-1?'Finish test':'Next')+'</button></div></div>';
}
function renderScores(){
 const host=$('betaScoreList'),sum=$('betaScoreSummary');
 if(!data.scores.length){sum.innerHTML='';host.innerHTML='<div class="empty-state">No mock results yet. Add your first practice score.</div>';return}
 const avg=data.scores.reduce((n,s)=>n+s.percent,0)/data.scores.length;
 sum.innerHTML='<div class="beta-score-metric"><strong>'+avg.toFixed(1)+'%</strong><span>Average across '+data.scores.length+' practice test'+(data.scores.length===1?'':'s')+'</span></div>';
 host.innerHTML=data.scores.slice().reverse().map(s=>'<div class="beta-score-row"><div><b>'+esc(s.name)+'</b><small>'+esc(s.subject)+' · '+esc(s.date)+'</small></div><strong>'+s.marks+'/'+s.total+' <em>'+s.percent.toFixed(1)+'%</em></strong><button type="button" class="beta-delete" data-delete-score="'+s.id+'" aria-label="Delete result">×</button></div>').join('');
}
function render(){renderCards();renderQuiz();renderScores()}
$('betaCardForm')?.addEventListener('submit',e=>{e.preventDefault();const q=$('betaCardQ').value.trim(),a=$('betaCardA').value.trim();if(!q||!a)return;data.cards.push({id:crypto.randomUUID(),subject:$('betaCardSubject').value,q,a,due:today(),interval:0});if(save()){e.target.reset();renderCards()}});
$('betaQuizForm')?.addEventListener('submit',e=>{e.preventDefault();const q=$('betaQuizQ').value.trim(),opts=['A','B','C','D'].map(k=>$('betaOpt'+k).value.trim());if(!q||opts.some(x=>!x))return;data.questions.push({id:crypto.randomUUID(),q,opts,correct:Number($('betaCorrect').value)});if(save()){e.target.reset();quizIndex=0;quizAnswers=[];quizFinished=false;renderQuiz()}});
$('betaScoreForm')?.addEventListener('submit',e=>{e.preventDefault();const marks=Number($('betaMarks').value),total=Number($('betaTotal').value),name=$('betaTestName').value.trim();if(!name||!Number.isFinite(marks)||!Number.isFinite(total)||total<=0||marks<0||marks>total){alert('Enter valid marks: obtained must be between 0 and total.');return}data.scores.push({id:crypto.randomUUID(),subject:$('betaScoreSubject').value,name,marks,total,percent:marks/total*100,date:today()});if(save()){e.target.reset();$('betaTotal').value='100';renderScores()}});
document.addEventListener('click',e=>{
 if(e.target.closest('#betaShowAnswer')){$('betaAnswer').hidden=false;return}
 const rate=e.target.closest('[data-rate]');if(rate){const c=data.cards.find(x=>x.id===reviewId);if(!c)return;const r=rate.dataset.rate;const interval=r==='again'?1:r==='hard'?Math.max(1,Math.round((c.interval||1)*1.2)):r==='good'?Math.max(2,(c.interval||0)*2):Math.max(4,(c.interval||1)*3);c.interval=interval;c.due=days(interval);if(save())renderCards();return}
 const ans=e.target.closest('[data-answer]');if(ans){quizAnswers[quizIndex]=Number(ans.dataset.answer);renderQuiz();return}
 if(e.target.closest('#betaPrev')){quizIndex=Math.max(0,quizIndex-1);renderQuiz();return}
 if(e.target.closest('#betaNext')){if(quizAnswers[quizIndex]===undefined){alert('Choose an answer first.');return}if(quizIndex===data.questions.length-1)quizFinished=true;else quizIndex++;renderQuiz();return}
 if(e.target.closest('#betaRestartQuiz')){quizIndex=0;quizAnswers=[];quizFinished=false;renderQuiz();return}
 const del=e.target.closest('[data-delete-score]');if(del){data.scores=data.scores.filter(s=>s.id!==del.dataset.deleteScore);if(save())renderScores();return}
 if(e.target.closest('#betaClearBtn')){if(confirm('Clear only Beta Lab flashcards, quiz questions and mock scores? Your main ExamOS data will not be touched.')){data={...blank};save();quizIndex=0;quizAnswers=[];quizFinished=false;render()}return}
});
render();
})();
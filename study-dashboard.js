/* LedgerPeer signed-in home: renders "Today" and "Focus topics" into #lpToday
   whenever the student workspace (#hubView) is shown. Uses LedgerStudyFocus. */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function examTile(F){
 const x=F.nextExam();
 if(!x)return '<div class="lp-tile exam"><span class="lp-tile-label">Next exam</span><span class="lp-tile-main">No date yet</span><p class="lp-tile-sub">Add an exam countdown so your plan has a deadline.</p><a class="lp-link" href="hub.html#countdownGrid">Add countdown →</a></div>';
 const when=x.days===0?'Today':x.days===1?'Tomorrow':x.days+' days';
 return '<div class="lp-tile exam"><span class="lp-tile-label">Next exam</span><span class="lp-tile-main">'+esc(when)+'</span><p class="lp-tile-sub">'+esc(x.label||'Exam')+(x.subject?' · '+esc(x.subject):'')+'</p><a class="lp-link" href="hub.html#countdownGrid">All countdowns →</a></div>';
}
function attemptTile(F){
 const a=F.latestAttempt();
 if(!a)return '<div class="lp-tile attempt"><span class="lp-tile-label">Last attempt</span><span class="lp-tile-main">None yet</span><p class="lp-tile-sub">Import a marked mock, progress test or chapter set to start your analysis.</p><a class="lp-link" href="add-exam.html">Add attempt →</a></div>';
 return '<div class="lp-tile attempt"><span class="lp-tile-label">Last attempt</span><span class="lp-tile-main">'+(a.score==null?esc(a.label):esc(a.score)+'%')+'</span><p class="lp-tile-sub">'+esc(a.title)+(a.subject?' · '+esc(a.subject):'')+'</p><a class="lp-link" href="'+esc(a.url)+'">Review answers →</a></div>';
}
function planTile(F){
 const tasks=F.todayTasks();
 if(!tasks.length)return '<div class="lp-tile plan"><span class="lp-tile-label">Today\'s plan</span><span class="lp-tile-main">Free</span><p class="lp-tile-sub">Nothing scheduled. Add a focus topic below or plan a session.</p><a class="lp-link" href="study-planner.html">Open planner →</a></div>';
 const items=tasks.slice(0,3).map(t=>'<li>'+esc(t.title)+(t.date<new Date().toISOString().slice(0,10)?' <small>(overdue)</small>':'')+'</li>').join('');
 return '<div class="lp-tile plan"><span class="lp-tile-label">Today\'s plan</span><span class="lp-tile-main">'+tasks.length+' task'+(tasks.length===1?'':'s')+'</span><ul>'+items+'</ul><a class="lp-link" href="study-planner.html">Open planner →</a></div>';
}
function focusList(F){
 const list=F.weakTopics(3);
 let body;
 if(!list.length){
  body='<p class="lp-empty">Focus topics appear once your attempts have at least 3 marked, topic-tagged answers per topic. <a href="add-exam.html">Import an attempt</a> or tag questions in <a href="hub.html">My Revision</a>.</p>';
 }else{
  body='<ol>'+list.map((t,i)=>{
   const planned=F.isPlanned(t.subject,t.chapter);
   return '<li><div><div class="lp-focus-name">'+esc(t.chapter)+'</div><div class="lp-focus-meta">'+esc(t.paper||t.subject)+' · '+esc(t.pct)+'% ('+esc(t.correct)+'/'+esc(t.total)+') · '+esc(t.level)+'</div></div>'+
    '<div class="lp-focus-actions"><a href="'+esc(t.notesUrl)+'">Read notes</a><a href="hub.html">Review mistakes</a><button type="button" data-plan-index="'+i+'"'+(planned?' disabled':'')+'>'+(planned?'✓ Planned':'+ Plan today')+'</button></div>'+
    '<div class="lp-bar'+(t.pct>=60?' mid':'')+'" aria-hidden="true"><span style="width:'+Math.max(3,Math.min(100,t.pct))+'%"></span></div></li>';
  }).join('')+'</ol>';
 }
 return '<section class="lp-focus" aria-labelledby="lpFocusTitle"><div class="lp-focus-head"><h3 id="lpFocusTitle">Focus topics</h3><p>Your weakest topics from marked attempts.</p></div>'+body+'</section>';
}
function render(){
 const host=document.getElementById('lpToday'),F=window.LedgerStudyFocus;
 if(!host||!F)return;
 try{F.syncSnapshot();}catch(e){}
 host.innerHTML='<div class="lp-today-grid">'+examTile(F)+attemptTile(F)+planTile(F)+'</div>'+focusList(F);
 const list=F.weakTopics(3);
 host.querySelectorAll('[data-plan-index]').forEach(btn=>btn.addEventListener('click',()=>{
  const t=list[Number(btn.dataset.planIndex)];if(!t)return;
  F.planTopic(t.subject,t.chapter,t.pct<60?'High':'Medium');
  render();
  const again=document.querySelector('#lpToday [data-plan-index="'+btn.dataset.planIndex+'"]');
  if(again)again.focus();
 }));
}
function init(){
 const hub=document.getElementById('hubView');
 if(!hub)return;
 if(!hub.hidden)render();
 new MutationObserver(()=>{if(!hub.hidden)render();}).observe(hub,{attributes:true,attributeFilter:['hidden']});
 // Cloud sync may hydrate newer data after the workspace first appears.
 window.addEventListener('storage',()=>{if(!hub.hidden)render();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!hub.hidden)render();});
}
window.LedgerDashboard={render};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

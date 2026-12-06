/* LedgerPeer Correction Builder (inside each debriefed exam, view.html).
   Turns the wrong answers of one saved attempt into a PDF correction report,
   pairing each wrong question with its personal-hub-debrief-v2 debrief.
   Wrong = graded incorrect AND the student's answer is evidenced (answered,
   partially answered or confirmed unanswered). Unresolved answers and
   ungraded questions are listed as left out, never counted as wrong.
   Nothing here writes to the saved attempt: a loaded debrief file only
   affects the report being built. */
(function(root){
 'use strict';
 function readJSON(key,fallback){
  try{const v=JSON.parse(root.localStorage.getItem(key)||'null');return v==null?fallback:v;}catch(e){return fallback;}
 }
 function attempts(){
  let list=readJSON('tymba_custom_exams',[]);
  if(!Array.isArray(list))list=[];
  const dismissed=readJSON('tymba_dismissed_exams',[]);
  if(Array.isArray(dismissed)&&dismissed.length)list=list.filter(e=>dismissed.indexOf(e.id)===-1);
  if(root.ExamModel&&typeof root.ExamModel.normalize==='function'){try{list=root.ExamModel.normalize(list);}catch(e){}}
  return list.filter(e=>e&&e.id&&root.localStorage.getItem('tymba_exam_data:'+e.id));
 }
 function label(meta){
  let type='';
  if(root.ExamModel&&typeof root.ExamModel.label==='function'){try{type=root.ExamModel.label(meta);}catch(e){}}
  const title=String(meta.title||'').trim();
  return [meta.subject,title&&title!==type?title:'',type].filter(Boolean).join(' · ');
 }
 function el(tag,attrs,text){
  const x=document.createElement(tag);
  for(const k in attrs||{}){if(k==='class')x.className=attrs[k];else x.setAttribute(k,attrs[k]);}
  if(text!=null)x.textContent=text;
  return x;
 }
 // opts.meta + opts.questions: build for that one attempt (the exam's own debrief page).
 // Without them, a picker lists every saved attempt.
 function mount(host,opts){
  opts=opts||{};
  const E=root.LedgerPeerCorrectionPDF;
  if(!host)return;
  if(!E){host.textContent='The correction builder could not load. Refresh the page and try again.';return;}
  const fixed=!!(opts.meta&&Array.isArray(opts.questions));
  const list=fixed?[opts.meta]:attempts();
  host.replaceChildren();
  host.appendChild(el('p',{class:'cb-intro'},fixed?'Done with your debrief? Download a tidy PDF of every wrong answer in this exam next to its debrief: topic, reasoning, calculation, justification and what to practise next. ✍️':'Pick an attempt and get a tidy PDF with every wrong answer next to its debrief: topic, reasoning, calculation, justification and what to practise next. ✍️'));
  if(!list.length){
   host.appendChild(el('p',{class:'cb-empty'},'No saved attempts yet. Add an attempt first, then come back to build your correction report. 🌱'));
   return;
  }
  const form=el('div',{class:'cb-controls'});
  const pickWrap=el('label',{class:'cb-field'});pickWrap.appendChild(el('span',null,'ATTEMPT'));
  const pick=el('select',{id:'cbAttempt'});
  list.slice().reverse().forEach(m=>{const o=el('option',{value:m.id},label(m));pick.appendChild(o);});
  pickWrap.appendChild(pick);if(!fixed)form.appendChild(pickWrap);
  const orderWrap=el('label',{class:'cb-field'});orderWrap.appendChild(el('span',null,'ORDER'));
  const order=el('select',{id:'cbOrder'});
  [['qno','Question number'],['chapter','Group by syllabus topic']].forEach(([v,t])=>order.appendChild(el('option',{value:v},t)));
  orderWrap.appendChild(order);form.appendChild(orderWrap);
  const fileWrap=el('label',{class:'cb-field cb-file'});
  fileWrap.appendChild(el('span',null,'DEBRIEF JSON (OPTIONAL)'));
  const file=el('input',{type:'file',accept:'.json,application/json',id:'cbDebriefFile'});
  fileWrap.appendChild(file);form.appendChild(fileWrap);
  host.appendChild(form);
  const source=el('p',{class:'cb-source',role:'status'});host.appendChild(source);
  const stats=el('div',{class:'cb-stats'});host.appendChild(stats);
  const preview=el('ol',{class:'cb-preview'});host.appendChild(preview);
  const button=el('button',{type:'button',class:'addexam-btn cb-build'},'Build correction PDF 📄');
  host.appendChild(button);
  const result=el('p',{class:'cb-result',role:'status','aria-live':'polite'});host.appendChild(result);

  let meta=null,questions=[],overlay=null;
  function load(){
   meta=list.find(m=>m.id===pick.value)||null;overlay=null;file.value='';result.textContent='';
   if(fixed){questions=opts.questions;refresh();return;}
   try{questions=JSON.parse(root.localStorage.getItem('tymba_exam_data:'+pick.value)||'[]');if(!Array.isArray(questions))questions=[];}
   catch(e){questions=[];result.textContent='Could not read this attempt: '+e.message;}
   refresh();
  }
  function current(){return overlay?overlay.questions:questions;}
  function refresh(){
   const qs=current();
   const plan=E.compose(meta||{},qs,{},'wrong',false,{order:order.value});
   const withDebrief=plan.rows.filter(r=>E.hasDebrief(r.source)).length;
   source.textContent=overlay
    ?'Using the debrief file you loaded ('+overlay.applied+' questions matched'+(overlay.unknown.length?', ignored unknown Q'+overlay.unknown.join(', Q'):'')+'). Your saved attempt is not changed.'
    :'Using the debrief saved with this attempt. You can also load a debrief JSON file for this report.';
   stats.replaceChildren();
   [[plan.rows.length,'wrong answers'],[withDebrief,'with a debrief'],[plan.unresolved.length,'unresolved (left out)'],[plan.ungraded.length,'not graded (left out)']]
    .forEach(([n,t])=>{const s=el('div',{class:'cb-stat'});s.appendChild(el('strong',null,String(n)));s.appendChild(el('span',null,t));stats.appendChild(s);});
   preview.replaceChildren();
   plan.rows.forEach(r=>{
    const q=r.source,li=el('li');
    li.appendChild(el('strong',null,'Q'+q.qno));
    li.appendChild(document.createTextNode(' · '+(String(q.chapter||'').trim()||'Not tagged')+' '));
    li.appendChild(el('span',{class:E.hasDebrief(q)?'cb-ok':'cb-missing'},E.hasDebrief(q)?'✓ debrief':'no debrief yet'));
    preview.appendChild(li);
   });
   button.disabled=!plan.rows.length;
   if(!plan.rows.length)result.textContent=plan.unresolved.length?'No confirmed wrong answers. Some answers are unresolved, so they are not counted as wrong.':'No wrong answers in this attempt. Amazing work! 🎉';
   else if(plan.missing.length)result.textContent=plan.missing.length+' wrong answer(s) have no debrief yet. The PDF will mark them as a draft, or load a debrief JSON first.';
   else result.textContent='All set! Every wrong answer has its debrief. 💪';
  }
  file.addEventListener('change',async()=>{
   const f=file.files&&file.files[0];if(!f)return;
   try{
    overlay=E.overlayDebrief(questions,await f.text(),meta);
    if(!overlay.applied)throw Error('None of its question numbers match this attempt.');
    refresh();
   }catch(e){overlay=null;file.value='';refresh();result.textContent='Could not use that debrief: '+(e&&e.message||e);}
  });
  pick.addEventListener('change',load);
  order.addEventListener('change',refresh);
  button.addEventListener('click',async()=>{
   const plan=E.compose(meta,current(),{},'wrong',false,{order:order.value});
   if(!plan.rows.length)return;
   button.disabled=true;const text=button.textContent;button.textContent='Building your PDF…';
   try{
    const bytes=await E.generate(plan,null);
    await E.download(bytes,'LedgerPeer-Correction-Report-'+E.filename(meta.subject)+'-'+E.filename(meta.title||meta.id)+(plan.draft?'-DRAFT':'')+'.pdf');
    result.textContent='Your correction report is downloading. Go get those marks back! 🚀';
   }catch(e){result.textContent='Could not build the PDF: '+(e&&e.message||String(e));}
   finally{button.disabled=false;button.textContent=text;}
  });
  load();
 }
 root.LedgerPeerCorrectionBuilder={mount,attempts};
})(typeof window!=='undefined'?window:globalThis);

/* LedgerPeer study focus: connects attempt analysis, notes and the study planner.
   Reads the student's saved attempts, countdowns and planner tasks (localStorage,
   cloud-synced by auth.js) and turns them into "what to do next".
   Requires subject-catalog.js, acca-published-data.js, syllabus-catalog.js,
   exam-model.js and chapter-analysis.js to be loaded first. */
(function(root){
'use strict';
const PLANNER_KEY='mkb_productivity_v1';
const SNAPSHOT_KEY='personal_hub_mastery_snapshot_v1';
const storage=()=>root.localStorage;
function read(key,fallback){
 try{const v=JSON.parse(storage().getItem(key)||'null');return v==null?fallback:v;}catch(e){return fallback;}
}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function today(){return iso(new Date());}
function exams(){
 const list=read('tymba_custom_exams',[]);
 if(!Array.isArray(list)||!root.ExamModel)return [];
 return root.ExamModel.analysisExams(root.ExamModel.normalize(list),storage());
}
function paperCode(subject){
 try{return root.LedgerSyllabus?.code(subject)||String(subject||'').split(/\s*·\s*/)[0].trim();}
 catch(e){return String(subject||'').split(/\s*·\s*/)[0].trim();}
}
function topicCode(chapter){const m=String(chapter||'').match(/^([A-Z]\d{1,2})\s*·/);return m?m[1]:'';}
function notesUrl(subject,chapter){
 const p=paperCode(subject),t=topicCode(chapter);
 if(!p)return 'notes.html';
 return 'notes.html?paper='+encodeURIComponent(p)+(t?'&topic='+encodeURIComponent(t):'');
}
/* Topics with enough evidence (3+ scored, tagged answers), weakest first. */
function topics(){
 if(!root.ChapterAnalysis)return [];
 let subjects=[];
 try{subjects=root.ChapterAnalysis.aggregate(exams(),storage());}catch(e){return [];}
 const out=[];
 subjects.forEach(s=>s.chapters.forEach(c=>{
  if(c.total<3)return;
  out.push({subject:s.subject,paper:paperCode(s.subject),chapter:c.chapter,topic:topicCode(c.chapter),pct:c.pct,correct:c.correct,total:c.total,level:c.level,notesUrl:notesUrl(s.subject,c.chapter)});
 }));
 return out.sort((a,b)=>a.pct-b.pct||b.total-a.total);
}
function weakTopics(limit){return topics().filter(t=>t.pct<80).slice(0,limit||3);}
/* Keep the Study Planner's "Suggested revisions" fed with current analysis. */
function syncSnapshot(){
 const list=topics().map(t=>({subject:t.subject,chapter:t.chapter,pct:t.pct}));
 const next=JSON.stringify(list),prev=storage().getItem(SNAPSHOT_KEY);
 if(list.length&&next!==prev)storage().setItem(SNAPSHOT_KEY,next);
 return list;
}
function nextExam(){
 const list=read('tymba_countdowns',[]);
 if(!Array.isArray(list))return null;
 const now=new Date();now.setHours(0,0,0,0);
 const upcoming=list.map(c=>{
  const d=new Date(String(c.date)+'T00:00:00');
  return Object.assign({},c,{days:Math.round((d-now)/86400000)});
 }).filter(c=>Number.isFinite(c.days)&&c.days>=0).sort((a,b)=>a.days-b.days);
 return upcoming[0]||null;
}
function latestAttempt(){
 const list=exams().map(e=>({e,t:Date.parse(e.attemptedAt||e.createdAt)||0})).sort((a,b)=>b.t-a.t);
 if(!list.length)return null;
 const e=list[0].e;
 let questions=null;try{questions=JSON.parse(storage().getItem('tymba_exam_data:'+e.id)||'null');}catch(err){}
 let score=null;
 if(Array.isArray(questions)){
  const scored=questions.filter(q=>typeof q.is_correct==='boolean');
  if(scored.length)score=Math.round(scored.filter(q=>q.is_correct).length/scored.length*100);
 }
 return {id:e.id,title:e.title||root.ExamModel.label(e),subject:e.subject,label:root.ExamModel.label(e),score,url:'view.html?id='+encodeURIComponent(e.id)};
}
function planner(){
 const db=read(PLANNER_KEY,{});
 return Object.assign({events:[],tasks:[],sessions:[]},db&&typeof db==='object'?db:{});
}
function todayTasks(){
 const t=today();
 return planner().tasks.filter(x=>x&&!x.done&&x.date&&x.date<=t).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
}
function taskTitle(chapter){return 'Revise '+String(chapter||'').replace(/^[A-Z]\d{1,2}\s*·\s*/,'');}
function isPlanned(subject,chapter){
 const title=taskTitle(chapter),p=paperCode(subject);
 return planner().tasks.some(x=>x&&!x.done&&x.title===title&&(!x.paper||paperCode(x.paper)===p));
}
/* Adds a revision task for today in the Study Planner. Returns false if already planned. */
function planTopic(subject,chapter,priority){
 if(isPlanned(subject,chapter))return false;
 const db=planner();
 const p=paperCode(subject);
 db.tasks.push({title:taskTitle(chapter),paper:p,subject:p,topic:String(chapter||''),date:today(),priority:priority||'High',
  id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),done:false,source:'study-focus'});
 storage().setItem(PLANNER_KEY,JSON.stringify(db));
 return true;
}
root.LedgerStudyFocus={topics,weakTopics,syncSnapshot,nextExam,latestAttempt,todayTasks,planTopic,isPlanned,notesUrl,paperCode,topicCode};
})(typeof window!=='undefined'?window:globalThis);

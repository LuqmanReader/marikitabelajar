/* Study focus: weak topics from marked attempts feed the dashboard, notes links and planner. */
const assert=require('node:assert/strict');
const store=new Map();
global.window=global;
global.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
require('../subject-catalog.js');require('../acca-published-data.js');require('../syllabus-catalog.js');
require('../exam-model.js');require('../chapter-analysis.js');require('../study-focus.js');
const F=window.LedgerStudyFocus;
const qs=spec=>spec.flatMap(([chapter,c,w])=>[...Array(c).fill(true),...Array(w).fill(false)].map(ok=>({chapter,is_correct:ok}))).map((q,i)=>({qno:i+1,...q}));
const subject='PM · Performance Management';
localStorage.setItem('tymba_custom_exams',JSON.stringify([{id:'e1',title:'PM Mock 1',subject,testType:'mock',testNumber:1,attemptedAt:'2026-11-20'}]));
localStorage.setItem('tymba_exam_data:e1',JSON.stringify(qs([['B1 · Activity-based costing',1,4],['C3 · Limiting factors',2,2],['D3 · Standard costing',5,0],['C1 · Relevant cost analysis',1,1]])));

const weak=F.weakTopics(3);
assert.deepEqual(weak.map(t=>t.topic),['B1','C3'],'Weakest first; strong topics and thin evidence (<3 answers) are excluded');
assert.equal(weak[0].pct,20);
assert.equal(weak[0].notesUrl,'notes.html?paper=PM&topic=B1','Weak topic deep-links to its notes chapter');

const latest=F.latestAttempt();
assert.equal(latest.score,56,'Latest attempt score uses scored answers');
assert.equal(latest.url,'view.html?id=e1');

assert.equal(F.planTopic(subject,'B1 · Activity-based costing','High'),true);
assert.equal(F.planTopic(subject,'B1 · Activity-based costing','High'),false,'The same topic is not planned twice');
const tasks=JSON.parse(localStorage.getItem('mkb_productivity_v1')).tasks;
assert.equal(tasks.length,1);
assert.equal(tasks[0].title,'Revise Activity-based costing');
assert.equal(tasks[0].paper,'PM');
assert.equal(F.todayTasks().length,1,"Planned topic appears in today's plan");
assert.equal(F.isPlanned('PM','B1 · Activity-based costing'),true,'Notes page (paper code) and dashboard (full subject) agree');

F.syncSnapshot();
const snap=JSON.parse(localStorage.getItem('personal_hub_mastery_snapshot_v1'));
assert(snap.some(s=>s.chapter==='B1 · Activity-based costing'&&s.pct===20),'Study Planner suggestions receive the current topic analysis');

localStorage.setItem('tymba_countdowns',JSON.stringify([{label:'Past',date:'2020-01-01'},{label:'PM final',date:'2999-06-01',subject}]));
assert.equal(F.nextExam().label,'PM final','Past countdowns are ignored');
console.log('PASS: Study focus links attempts, notes and the planner.');

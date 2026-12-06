/* Forgiving JSON import for the manual ChatGPT debrief.
   Syntax problems are repaired; grading and immutability rules still apply. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const base=path.resolve(__dirname,'..');
const w=new JSDOM('<!doctype html><body></body>',{url:'https://ledgerpeer.example/',runScripts:'outside-only'}).window;
for(const f of ['subject-catalog.js','official-exam-registry.js','acca-published-data.js','syllabus-catalog.js','chapter-analysis.js','revision-flow.js'])
 w.eval(fs.readFileSync(path.join(base,f),'utf8'));
const F=w.RevisionFlow;
const subject=w.SubjectCatalog.papers.find(p=>p.code==='FA2').label;
const topics=w.LedgerSyllabus.resolve(w.localStorage,subject).topics;
const questions=[1,2,3].map(n=>({qno:n,is_correct:n!==2,qtext:'<p><strong>Question</strong><strong>&nbsp;</strong>'+n+' about the trial balance.</p>',
 options:[{text:'<p>A</p>',checked:true},{text:'<p>B</p>',checked:false}],your_answer:'A',correct_answer:n===2?'B':'A',original_marks:n===2?0:2,original_max_marks:2}));
const meta={id:'exam-json',subject,testType:'mock',testNumber:1,title:'Mock 1'};
const head={schema:'personal-hub-debrief-v2',exam_id:meta.id,paper:subject,paper_code:'FA2',attempt_signature:F.signature(questions)};
const item=n=>({qno:n,chapter:topics[0],topic_status:'matched',topic_confidence:'high',topic_evidence:'trial balance',
 topic_reason:'Direct match.',reasoning:'Explain.',calculation:'Not applicable',justification:'Recorded answer.',focus:'Practise.'});
const full=JSON.stringify({...head,questions:[item(1),item(2),item(3)]},null,2);
const expectError=(raw,pattern)=>assert.throws(()=>F.review(raw,questions,meta),pattern);

// 1. Prose + ```json fence.
let r=F.review('Here is your JSON:\n```json\n'+full+'\n```\nLet me know if you need more!',questions,meta);
assert.equal(r.count,3);
// 2. Smart quotes used as delimiters, curly quotes inside text kept.
const smart=full.replace(/"/g,'“').replace(/“(\s*[,:}\]])/g,'”$1');
r=F.review(smart,questions,meta);assert.equal(r.count,3);
const inner=full.replace('"Explain."','"The “matching” concept, then the method."');
r=F.review(inner,questions,meta);assert.match(r.questions[0].reasoning,/“matching”/);
// 3. Trailing commas, raw line breaks in strings, NBSP and zero-width chars.
const messy=full.replace('"Explain."','"Line one\nLine two"').replace(/"Practise."\n  \}/g,'"Practise.",\n  }').replace(/\n  \]/,',\n  ]').replace(/  /g,'  ')+'​';
r=F.review(messy,questions,meta);assert.equal(r.count,3);assert.equal(r.questions[0].reasoning,'Line one\nLine two');
assert(r.warnings.some(x=>/Fixed small formatting/.test(x)));
// 4. Reply cut off mid-question: complete questions are recovered.
const cut=full.slice(0,full.indexOf('"qno": 3')+30);
r=F.review('```json\n'+cut,questions,meta);
assert.equal(r.count,2);assert(r.warnings.some(x=>/cut off\. Recovered 2/.test(x)));
assert(r.warnings.some(x=>/Partial response: 2 of 3/.test(x)));
// 5. Several batch replies pasted together are merged.
const b1=JSON.stringify({...head,questions:[item(1),item(2)]}),b2=JSON.stringify({...head,questions:[item(3)]});
r=F.review('Batch 1\n```json\n'+b1+'\n```\nBatch 2\n```json\n'+b2+'\n```',questions,meta);
assert.equal(r.count,3);assert(r.warnings.some(x=>/Merged 2 pasted JSON parts/.test(x)));
expectError(b1+b2.replace(meta.id,'other-exam'),/different attempts/);
// 6. Clear next-step messages.
expectError('   ',/response box is empty/);
expectError('Sure! Q1 is about the trial balance.',/no JSON/);
expectError('{"schema":"personal-hub-debrief-v2","exam_id":"exam-json","questions":[{"qno":1,"chapter":"A1',/cut off before the first question/);
expectError('{"schema":"personal-hub-debrief-v2" "exam_id":"x"}',/formatting mistake/);
// 7. Repairs never loosen the grading rules.
const tampered=full.replace('"qno": 2,','"qno": 2, "is_correct": true, "original_marks": 2,');
r=F.review('```json\n'+tampered.slice(0,tampered.indexOf('"qno": 3')),questions,meta);
assert.equal(r.questions[1].is_correct,false);assert.equal(r.questions[1].original_marks,0);
expectError('```json\n'+cut.replace(meta.id,'not-this-exam'),/another attempt/);
expectError(cut.replace(/"chapter": "[^"]*"/,'"chapter": "Made up"'),/not in the approved syllabus/);
// 8. Prompt: all questions in one request, compact HTML, strict output contract at the end.
const prompt=F.prompt(meta,questions.slice(0,2),topics,questions);
assert(!/BATCH/.test(prompt));
assert(prompt.includes('exactly 2 question items'),'Self-check for a complete reply');
assert(!prompt.includes('&nbsp;')&&!prompt.includes('<strong>'),'Formatting noise is removed from the request');
assert(prompt.includes('Question 1 about the trial balance.'));
assert(prompt.includes('each once: [1,2]'));
assert(prompt.lastIndexOf('OUTPUT FORMAT')>prompt.lastIndexOf('QUESTION DATA:'),'Output rules come last');
assert(prompt.includes('"attempt_signature":"'+F.signature(questions)+'"'),'Template carries the full-attempt signature');
console.log('PASS: forgiving debrief JSON import (fences, smart quotes, commas, truncation, batches) with grading rules intact.');

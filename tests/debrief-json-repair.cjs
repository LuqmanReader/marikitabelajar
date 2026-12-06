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
assert(prompt.includes('exactly one item for each of these qno: [1,2]'),'Self-check for a complete reply');
assert(!prompt.includes('&nbsp;')&&!prompt.includes('<strong>'),'Formatting noise is removed from the request');
assert(prompt.includes('Question 1 about the trial balance.'));
assert(prompt.lastIndexOf('BEFORE YOU REPLY, CHECK')>prompt.lastIndexOf('QUESTION DATA:'),'Output checks come last');
assert(prompt.includes('"attempt_signature":"'+F.signature(questions)+'"'),'Template carries the full-attempt signature');
// 9. Thin or placeholder teaching is flagged so it is asked for again, never silently accepted as done.
const numericQ={qno:9,qtext:'<p>Opening inventory $12,400, purchases $56,000, closing inventory $9,800. What is cost of sales?</p>',options:[],correct_answer:'$58,600'};
const thinIssues=F.quality({...numericQ,reasoning:'See above.',calculation:'Not applicable',justification:'Correct.',focus:'Revise.'});
for(const k of ['reasoning is a placeholder','calculation has no working','explanation is too short','practice focus is too vague'])assert(thinIssues.includes(k),'missing issue '+k);
const rich={...numericQ,
 reasoning:'Cost of sales matches the cost of goods sold against revenue. Start from opening inventory, add purchases for the period, then deduct closing inventory still held at the year end.',
 calculation:'Opening inventory 12,400\n+ Purchases 56,000\n- Closing inventory 9,800\n= Cost of sales 58,600',
 justification:'$58,600 is right because closing inventory is deducted, not added. Adding it gives $78,200, and ignoring opening inventory gives $46,200, which are the two traps.',
 focus:'Do five cost of sales workings with inventory adjustments.'};
assert.deepEqual(Array.from(F.quality(rich)),[]);
assert(F.quality({...rich,calculation:'Cost of sales = 58,600'}).includes('calculation skips steps'));
assert(F.quality({...rich,calculation:'12,400 + 56,000 - 9,800 = 48,600'}).includes('calculation does not reach the correct answer'));
assert(!F.prompt(meta,questions,topics,questions).includes('"justification"'),'Prompt no longer asks for a separate justification');
// Dates and exam years are not figures; a reasoned "no computation" sentence is accepted.
const dated={...rich,qno:10,qtext:'<p>On 1 March 20X5 a lawyer wrote about a claim. At 31 December 2022, how should this be disclosed?</p>',options:[{text:'Provision'},{text:'Contingent liability'}],correct_answer:'Contingent liability',calculation:'Not applicable'};
assert.deepEqual(Array.from(F.quality(dated)),[],'Dates do not demand a calculation');
const classify={...numericQ,calculation:'Not applicable: the amounts are only classified between capital and revenue expenditure, nothing is computed.'};
assert(!F.quality({...rich,...classify}).includes('calculation has no working'));
r=F.review(full,questions,meta);
assert(r.warnings.some(x=>/too thin to revise from: Q1/.test(x)),'Thin answers are reported on import');
const fullPrompt=F.prompt(meta,questions,topics,questions);
assert(fullPrompt.includes('TEACHING STANDARD')&&fullPrompt.includes('Never cut explanations short'),'Prompt asks for full teaching detail');
// Linked questions (e.g. Q39-Q41 using Q38's partnership scenario) carry the shared scenario.
const lead={qno:38,is_correct:false,qtext:'<p>The following information relates to questions 38 to 40.</p><p>Arin and Bunny share profits equally. Net profit was $175,000.</p><p>What is total equity?</p>',options:[],your_answer:'1',correct_answer:'2',original_marks:0,original_max_marks:2};
const linked=[lead,{...lead,qno:39,qtext:'<p>What will each partner receive as a share of residual profit?</p>'},{...lead,qno:40,qtext:'<p>What total profit will Arin receive?</p>'}];
const followUp=F.prompt({...meta,id:'linked'},[linked[1]],topics,linked);
assert(followUp.includes('"shared_scenario_from":"Q38"')&&followUp.includes('Net profit was $175,000'),'Follow-up for Q39 includes the Q38 scenario');
assert(!/up to \d+ words/.test(fullPrompt),'No word caps on teaching fields');
console.log('PASS: forgiving debrief JSON import (fences, smart quotes, commas, truncation, batches) with grading rules intact.');

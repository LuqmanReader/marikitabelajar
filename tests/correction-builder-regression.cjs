/* Correction Builder regression: wrong-answer selection, debrief overlay and
   report PDF. Install pdf-lib@1.17.1 before running with Node. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const L=require('pdf-lib');
globalThis.PDFLib=L;
globalThis.window=globalThis;
globalThis.localStorage={getItem(){return null},setItem(){}};
for(const f of ['../pdf-extraction-audit.js','../correction-pdf.js'])
 vm.runInThisContext(fs.readFileSync(path.join(__dirname,f),'utf8'),{filename:f});
const E=globalThis.LedgerPeerCorrectionPDF;
const meta={id:'attempt-1',subject:'FA2 · Maintaining Financial Records',title:'Mock 2',testType:'mock',testNumber:2,correct:2,total:6};
const opt=(text,checked)=>({text,checked});
const questions=[
 {qno:1,qtext:'Which is revenue?',options:[opt('Sales',true),opt('Rent paid',false)],your_answer:'Sales',correct_answer:'Sales',is_correct:true},
 {qno:2,qtext:'Depreciation charge?',options:[opt('$100',true),opt('$200',false)],your_answer:'$100',correct_answer:'$200',is_correct:false},
 {qno:3,qtext:'Unclear capture',options:[opt('A',false),opt('B',false)],your_answer:null,correct_answer:'B',is_correct:false},
 {qno:4,qtext:'Skipped question',options:[opt('A',false),opt('B',false)],source_result:'not_answered',correct_answer:'A',is_correct:false},
 {qno:5,qtext:'Not graded',options:[opt('A',true)],your_answer:'A',correct_answer:'',is_correct:null},
 {qno:6,qtext:'Accruals entry?',options:[opt('Dr expense',true)],your_answer:'Dr expense',correct_answer:'Cr accrual',is_correct:false}
];
assert.equal(E.isWrong(questions[1]),true,'Answered + incorrect is wrong');
assert.equal(E.isWrong(questions[2]),false,'Unresolved answers are never counted as wrong');
assert.equal(E.isWrong(questions[3]),true,'A confirmed unanswered question lost the mark');
assert.equal(E.isWrong(questions[4]),false,'Ungraded is not wrong');
const debrief={schema:'personal-hub-debrief-v2',exam_id:'attempt-1',questions:[
 {qno:2,chapter:'D4 · Depreciation',topic_status:'matched',topic_confidence:'high',topic_evidence:'Depreciation charge',topic_reason:'Straight-line depreciation.',reasoning:'Use cost less residual over life.',calculation:'(1,000 - 0) / 5 = 200',justification:'Key is $200.',focus:'Practise 5 depreciation calcs.',is_correct:true,correct_answer:'HACKED'},
 {qno:6,chapter:'C2 · Accruals',topic_status:'matched',topic_confidence:'medium',topic_evidence:'',topic_reason:'Accrued expense.',reasoning:'Expense incurred, not yet paid.',calculation:'Not applicable',justification:'Credit accrual.',focus:'Accrual journals.'},
 {qno:99,reasoning:'stray'}]};
const over=E.overlayDebrief(questions,JSON.stringify(debrief),meta);
assert.equal(over.applied,2);
assert.deepEqual(over.unknown,['99']);
assert.equal(over.questions[1].calculation,'(1,000 - 0) / 5 = 200');
assert.equal(over.questions[1].is_correct,false,'Debrief cannot change grades');
assert.equal(over.questions[1].correct_answer,'$200','Debrief cannot change answer keys');
assert.equal(questions[1].calculation,undefined,'Saved attempt is not mutated');
assert.throws(()=>E.overlayDebrief(questions,{...debrief,exam_id:'other'},meta),/different attempt/);
assert.throws(()=>E.overlayDebrief(questions,{...debrief,schema:'v1'},meta),/Unsupported/);
assert.throws(()=>E.overlayDebrief(questions,'{nope',meta),/not valid JSON/);
const plan=E.compose(meta,over.questions,{},'wrong',false);
assert.deepEqual(plan.rows.map(r=>r.qno),[2,4,6]);
assert.deepEqual(Array.from(plan.unresolved),[3]);
assert.deepEqual(Array.from(plan.ungraded),[5]);
assert.deepEqual(Array.from(plan.missing),[4],'Q4 has no debrief yet');
const grouped=E.compose(meta,over.questions,{},'wrong',false,{order:'chapter'});
assert.deepEqual(grouped.rows.map(r=>r.qno),[6,2,4],'Grouped by topic, untagged last');
(async()=>{
 const pdf=await L.PDFDocument.load(await E.generate(plan,null));
 assert.equal(pdf.getPageCount(),5,'Cover + overview + one page per wrong answer');
 console.log('PASS: correction builder selects wrong answers only, overlays debriefs safely and builds the report PDF');
})().catch(e=>{console.error(e);process.exitCode=1;});
// Attempts saved before capture tracking: a recorded answer counts as answered.
{
 const legacy={qno:7,qtext:'Old import',options:[{text:'A'},{text:'B'}],your_answer:'A',correct_answer:'B',is_correct:false};
 assert.equal(E.isWrong(legacy),true,'Legacy recorded answer that was marked wrong is wrong');
 assert.equal(E.isWrong({...legacy,your_answer:''}),false,'Legacy blank answer stays unresolved');
 assert.equal(E.isWrong({...legacy,answer_capture_status:'not_captured'}),false,'Explicit not_captured stays unresolved');
}

/* LedgerPeer shared app navigation for signed-in pages.
   Injected at the top of <body>; re-inserted if a page re-renders its body. */
(function(){
'use strict';
if(new URLSearchParams(location.search).has('embedded'))return;
const links=[
 ['index.html#access','Home',['index.html','']],
 ['notes.html','Notes',['notes.html']],
 ['hub.html','Revision',['hub.html','view.html','tymbaflex-revision.html','tymbaflex-bridge.html']],
 ['study.html','Plan',['study.html','study-planner.html','study-planner-3d.html','calendar.html']],
 ['add-exam.html','+ Add attempt',['add-exam.html']]
];
const file=location.pathname.split('/').pop();
function build(){
 const nav=document.createElement('nav');
 nav.className='lp-appnav';nav.id='lpAppNav';nav.setAttribute('aria-label','LedgerPeer sections');
 const brand=document.createElement('a');brand.className='lp-appnav-brand';brand.href='index.html#access';
 brand.innerHTML='LEDGER<span>PEER</span>';nav.append(brand);
 const list=document.createElement('div');list.className='lp-appnav-links';
 links.forEach(([href,label,files])=>{
  const a=document.createElement('a');a.href=href;a.textContent=label;
  if(files.includes(file)){a.setAttribute('aria-current','page');}
  if(href==='add-exam.html')a.className='lp-appnav-cta';
  list.append(a);
 });
 nav.append(list);return nav;
}
function ensure(){
 if(!document.body||document.getElementById('lpAppNav'))return;
 document.body.insertBefore(build(),document.body.firstChild);
}
function init(){
 ensure();
 new MutationObserver(ensure).observe(document.body,{childList:true});
}
if(document.body)init();else document.addEventListener('DOMContentLoaded',init);
})();

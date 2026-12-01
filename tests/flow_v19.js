// Сценарий v19: главный экран, чтение CRM с прогрессом, автопропуск, «Изменить», шаг назад. Мок scp-api повторяет ноду «Диалог».
const {chromium}=require('playwright');const path=require('path');const L=require('./logic.js');
const out=process.env.OUT||'/tmp/w/out/';const turns={};const log=[];
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CONSOLE',m.text()));
await p.addInitScript(()=>sessionStorage.setItem('scp-pass','a'.repeat(64)));
await p.route('**/scp-api',async r=>{const q=JSON.parse(r.request().postData());
 if(q.action==='catalog')return r.fulfill({json:{view:L.output(L.KB,{step:'start',facts:{}})}});
 if(q.action==='feedback')return r.fulfill({json:{ok:true}});
 const T=turns[q.id]||={};const from=q.from??q.turn-1;log.push([q.turn,from,q.goto||'',q.choice||q.text.slice(0,20)]);
 const copy=x=>x&&JSON.parse(JSON.stringify(x));
 let prev=L.resume(L.KB,copy(T[from]),copy(T[q.turn-1]),q);const url=/https?:\/\/\S+/.exec(q.text);
 L.resetCase(prev,q.text,url?{}:null);
 if(url){await new Promise(s=>setTimeout(s,5000));prev.facts={record:{entity:'mcdsoft_contract',id:'0b6f7f0e-1111-2222-3333-444455556666'},type:'Гибридное заселение',stage:L.KB.stage.choices[5].label,date:'/Date(1764590400000)/',signing:'Электронный',card:{house:'Кутузовский кв-л-2-3',settlementStart:'22.09.2026',zos:'20.07.2026'}}}
 const st=await L.advance(L.KB,prev,{...q,text:q.text.replace(/https?:\/\/\S+/g,'').trim()});const auto=L.autoSkip(L.KB,st);T[q.turn]=st;
 r.fulfill({json:{...L.output(L.KB,st),auto}})});
const S=()=>p.evaluate(()=>({step:chat.view.step,turn:chat.turn,base:chat.base,msgs:chat.messages.length,nodes:document.querySelector('#log').children.length,autos:[...document.querySelectorAll('.autorow b')].map(x=>x.textContent)}));
await p.goto('file://'+path.resolve(__dirname,'../v19/scp-chat-v19.html'));await p.waitForTimeout(900);
console.log('start scrollTop',await p.evaluate(()=>document.querySelector('#scroll').scrollTop),'cards',await p.locator('#choices.first button').count());
await p.hover('#choices.first button >> nth=1');await p.waitForTimeout(350);await p.screenshot({path:out+'v19-1-start.png'});
await p.fill('#question','Клиент просит удалить документы по заселению https://crm.onlinecrm.tech/main.aspx?etn=mcdsoft_contract&id=0b6f7f0e-1111-2222-3333-444455556666&pagetype=entityrecord');
await p.keyboard.press('Enter');await p.waitForTimeout(2600);await p.screenshot({path:out+'v19-2-crm.png'});
await p.waitForSelector('.autorow',{timeout:15000});await p.waitForTimeout(1200);await p.screenshot({path:out+'v19-3-auto.png'});console.log('after link',await S());
// обычный ответ, затем шаг назад
const pick=async()=>{if(await p.$('#choices details.picker:not([open])'))await p.click('#choices summary');await p.click('#choices .suggest, #choices .pills button, #choices .list button');await p.waitForTimeout(1100)};
// «Изменить» у автопропуска, другой ответ, затем шаг назад
await p.click('.autorow button >> nth=1');await p.waitForTimeout(600);console.log('edit',await S());await p.screenshot({path:out+'v19-4-edit.png'});
await p.click('#choices .pills button:not(.crm), #choices .list button:not(.crm)');await p.waitForTimeout(1200);console.log('edited',await S());
await p.click('#fresh2');await p.waitForTimeout(600);console.log('back',await S());
// назад к теме через алгоритм: факты CRM остаются
await p.click('#trail button.st >> nth=0');await p.waitForTimeout(600);console.log('to start',await S(),'intro',await p.evaluate(()=>!document.querySelector('#intro').hidden));
await p.click('#choices.first button >> nth=1');await p.waitForTimeout(1300);console.log('topic again',await S());
for(let i=0;i<8&&!(await p.evaluate(()=>chat.view.terminal));i++)await pick();
await p.waitForTimeout(800);await p.screenshot({path:out+'v19-5-final.png'});console.log('final',await S(),'terminal',await p.evaluate(()=>chat.view.terminal));
await p.reload();await p.waitForTimeout(700);console.log('reload',await S());
await p.click('#fresh');await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);await p.screenshot({path:out+'v19-6-mobile.png'});
console.log(JSON.stringify(log));await b.close()})();

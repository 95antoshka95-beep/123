const {chromium}=require('playwright');const L=require('/tmp/w/logic.js');const fs=require('fs');
const states={};const out='/tmp/w/out/';
console.log('type opts',L.KB.type.choices.map(c=>c.label),'stage sample',L.KB.stage.choices.slice(0,3).map(c=>c.label));
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900},recordVideo:{dir:out,size:{width:1440,height:900}}});const p=await ctx.newPage();
p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CONSOLE',m.text()));
await p.addInitScript(()=>sessionStorage.setItem('scp-pass','a'.repeat(64)));
await p.route('**/scp-api',async r=>{const q=JSON.parse(r.request().postData());let st=states[q.id]||{step:'start'};let v;
 if(q.action==='catalog')v=L.output(L.KB,st);
 else if(q.action==='feedback'){console.log('FEEDBACK',q.turn,q.stars);return r.fulfill({json:{ok:true}})}
 else{const url=/https?:\/\/\S+/.exec(q.text);if(url)await new Promise(s=>setTimeout(s,1800));st=await L.advance(L.KB,st,{text:q.text.replace(/https?:\/\/\S+/g,''),choice:q.choice,source:q.source});
  if(url)st.facts={record:{entity:'mcdsoft_contract',id:'0b6f7f0e-1111-2222-3333-444455556666'},type:'Гибридное заселение',stage:L.KB.stage.choices[5].label,date:'/Date(1764590400000)/',signing:'Электронный',card:{house:'Кутузовский кв-л-2-3',settlementStart:'22.09.2026',settlementEnd:'31.07.2026',commissioning:'21.07.2026',zos:'20.07.2026',handover:'Онлайн'}};
  else st.facts=(states[q.id]||{}).facts||{};
  states[q.id]=st;v=L.output(L.KB,st)}
 r.fulfill({json:q.action==='catalog'?{view:v}:v})});
await p.goto('file:///workspace/repo123/v18/scp-chat-v18.html');await p.waitForTimeout(900);await p.screenshot({path:out+'1-start.png'});
await p.fill('#question','Клиент просит удалить документы по заселению https://crm.onlinecrm.tech/main.aspx?etn=mcdsoft_contract&id=0b6f7f0e-1111-2222-3333-444455556666&pagetype=entityrecord');
await p.keyboard.press('Enter');await p.waitForTimeout(700);await p.screenshot({path:out+'2-reading.png'});
await p.waitForSelector('#choices .suggest');await p.waitForTimeout(1200);await p.screenshot({path:out+'3-stage.png'});
console.log('step',await p.evaluate(()=>chat.view.step),'suggest',await p.textContent('#choices .suggest'));
// mark first node to prove it is not re-rendered
await p.evaluate(()=>{document.querySelector('#log').firstElementChild.dataset.keep='1'});
await p.keyboard.press('Enter');await p.waitForTimeout(1300);await p.screenshot({path:out+'4-type.png'});
console.log('step',await p.evaluate(()=>chat.view.step),'crm pill',await p.evaluate(()=>document.querySelector('#choices .crm')?.textContent));
for(let i=0;i<8;i++){const s=await p.$('#choices .suggest');const c=s||await p.$('#choices .pills button, #choices .list button');if(!c)break;
 if(!s&&await p.$('#choices details.picker:not([open])')){await p.click('#choices summary');}
 await c.click();await p.waitForTimeout(1100);}
await p.waitForTimeout(900);await p.screenshot({path:out+'5-final.png'});
console.log(await p.evaluate(()=>[chat.view.step,'terminal='+chat.view.terminal,'kept='+!!document.querySelector('#log [data-keep]'),'nodes='+document.querySelector('#log').children.length,'msgs='+chat.messages.length,'fbbars='+document.querySelectorAll('#log .fb').length].join(' ')));
await p.click('.fb >> nth=0');await p.waitForTimeout(500);
await p.click('#rate');await p.waitForTimeout(300);await p.click('#stars button >> nth=3');await p.click('#save');await p.waitForTimeout(500);await p.screenshot({path:out+'6-rated.png'});
// reload keeps the dialog
await p.reload();await p.waitForTimeout(700);console.log('after reload nodes',await p.evaluate(()=>document.querySelector('#log').children.length));
await p.click('#fresh');await p.waitForTimeout(500);console.log('fresh nodes',await p.evaluate(()=>document.querySelector('#log').children.length+' intro='+!document.querySelector('#intro').hidden));
await p.setViewportSize({width:390,height:844});await p.click('text=Сроки заселения');await p.waitForTimeout(1200);await p.screenshot({path:out+'7-mobile.png'});
await ctx.close();await b.close()})();

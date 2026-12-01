const {chromium}=require('playwright');const L=require('/tmp/w/logic.js');
const states={};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.addInitScript(()=>sessionStorage.setItem('scp-pass','a'.repeat(64)));
await p.route('**/scp-api',async r=>{const q=JSON.parse(r.request().postData());let st=states[q.id]||{step:'start'};let v;
 if(q.action==='catalog')v=L.output(L.KB,st);
 else if(q.action==='feedback')return r.fulfill({json:{ok:true}});
 else{const url=/https?:\/\/\S+/.exec(q.text);st=await L.advance(L.KB,st,{text:q.text.replace(/https?:\/\/\S+/g,''),choice:q.choice,source:q.source});
  if(url)st.facts={record:{entity:'mcdsoft_contract',id:'0b6f7f0e-1111-2222-3333-444455556666'},type:'Онлайн',stage:'Подписание АПП',date:'/Date(1764590400000)/',signing:'Госуслуги',card:{house:'ЖК Митино Парк, корп. 12',settlementStart:'15.10.2026',settlementEnd:'30.12.2026',commissioning:'01.09.2026',zos:'20.08.2026',btiAmount:'−4 210 ₽',handover:'Онлайн'}};
  else st.facts=(states[q.id]||{}).facts||{};
  states[q.id]=st;v=L.output(L.KB,st)}
 r.fulfill({json:q.action==='catalog'?{view:v}:v})});
await p.goto('file:///tmp/w/chat_new.html');await p.waitForTimeout(800);await p.screenshot({path:'/tmp/w/n1.png'});
await p.fill('#question','Клиент просит исправить ошибку в документах https://crm.onlinecrm.tech/main.aspx?etn=mcdsoft_contract&id=0b6f7f0e-1111-2222-3333-444455556666&pagetype=entityrecord');
await p.keyboard.press('Enter');await p.waitForTimeout(900);await p.screenshot({path:'/tmp/w/n2.png'});
for(let i=0;i<8;i++){const s=await p.$('#choices .suggest');const c=s||await p.$('#choices .pills button, #choices .cards button, #choices .list button');if(!c)break;
 if(!s&&await p.$('#choices details.picker')){await p.click('#choices summary');}
 await c.click();await p.waitForTimeout(500);}
await p.waitForTimeout(500);await p.screenshot({path:'/tmp/w/n3.png'});
console.log(await p.evaluate(()=>chat.view.step+' terminal='+chat.view.terminal));
await p.setViewportSize({width:390,height:844});await p.screenshot({path:'/tmp/w/n4.png',fullPage:false});
await b.close()})();

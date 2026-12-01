const {chromium}=require('playwright');const L=require('/tmp/w/logic.js');const states={};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.addInitScript(()=>sessionStorage.setItem('scp-pass','a'.repeat(64)));
await p.route('**/scp-api',async r=>{const q=JSON.parse(r.request().postData());let st=states[q.id]||{step:'start'};let v;
 if(q.action==='feedback'){console.log('FEEDBACK',q.stars);return r.fulfill({json:{ok:true}})}
 if(q.action!=='catalog'){st=await L.advance(L.KB,st,{text:q.text,choice:q.choice,source:q.source});states[q.id]=st}
 v=L.output(L.KB,st);r.fulfill({json:q.action==='catalog'?{view:v}:v})});
await p.goto('file:///tmp/w/chat_new.html');await p.waitForTimeout(600);
await p.click('text=Вопрос о документах УК');await p.waitForTimeout(500);
await p.click('#choices >> text=Нет');await p.waitForTimeout(600);
await p.click('.fb >> nth=0');await p.waitForTimeout(400);
await p.screenshot({path:'/tmp/w/n5.png'});
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);await p.screenshot({path:'/tmp/w/n6.png'});
await b.close()})();

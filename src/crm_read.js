try {let a;for(const load of [()=> $input.first().json,()=> $json,()=> $('Учётка CRM').first().json,()=> $items('Учётка CRM')[0].json]){try{const v=load();if(v?.record_id){a=v;break}}catch{}} if(!a)return [{json:{note:'CRM не получила параметры карточки (CRM_INPUT).'}}];const LOGIN=a.login,PASS=a.secret;if(!LOGIN||!PASS)return [{json:{note:'Не удалось получить учётку CRM (CRM_ACCOUNT).'}}];const SVC='https://crm.onlinecrm.tech/XRMServices/2011/OrganizationData.svc/';
await $page.goto(SVC, { waitUntil: 'networkidle2', timeout: 60000 });

// ── вход через fam.pik.ru, если нужно ──
if (await $page.$('input[type="password"]')) {
 if(!/^https:\/\/(?:fam|fam-server)\.pik\.ru(?:\/|$)/i.test($page.url())) return [{json:{note:'Для входа требуется проверить адрес провайдера (CRM_SSO).'}}];
  await $page.evaluate(() => { const cb = document.querySelector('input[type="checkbox"]'); if (cb && !cb.checked) cb.click(); });
  const loginInput = await $page.$('input[type="text"]');
  if (loginInput) { await loginInput.click({ clickCount: 3 }); await loginInput.type(LOGIN, { delay: 30 }); }
  const passInput = await $page.$('input[type="password"]');
  await passInput.click({ clickCount: 3 });
  await passInput.type(PASS, { delay: 30 });
  await Promise.all([
    $page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {}),
    $page.evaluate(() => {
      for (const b of document.querySelectorAll('button, input[type="submit"]'))
        if ((b.textContent || b.value || '').includes('Continue')) { b.click(); return; }
      document.querySelector('button[type="submit"]')?.click();
    }),
  ]);
}
if (!$page.url().startsWith('https://crm.onlinecrm.tech')) await $page.goto(SVC, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
if (await $page.$('input[type="password"]')) return [{ json: { note:'CRM запросила повторный вход (CRM_LOGIN).' } }];


const rec={id:a.record_id,entity:a.entity};
const target=SVC.split('/XRMServices')[0]+'/main.aspx?etn='+rec.entity+'&id='+rec.id+'&pagetype=entityrecord';
await $page.goto(target,{waitUntil:'domcontentloaded',timeout:45000});
await $page.waitForFunction(()=>Array.from(document.querySelectorAll('iframe')).some(f=>{try{return f.contentDocument?.querySelector('#mcdsoft_settlement_type_d,[id$="_c"][title="Тип заселения"]')||f.contentDocument?.body?.innerText?.includes('Тип заселения')}catch{return false}}),{timeout:15000}).catch(()=>{});
let signing='';
async function readLabeledField(label){
 for(const frame of $page.frames()){
  const value=await frame.evaluate(label=>{
   const cell=[...document.querySelectorAll('[id$="_c"]')].find(e=>e.textContent.trim()===label||e.getAttribute('title')===label);
   const field=cell&&document.getElementById(cell.id.slice(0,-2)+'_d');
   return field?.innerText?.trim()||'';
  },label).catch(()=>'');
  if(value&&value!=='--')return value;
 }return '';
}
if(rec.entity==='mcdsoft_contract'){
 for(const frame of $page.frames()){
  signing=await frame.evaluate(()=>{
   const normalize=value=>{
    const clean=String(value||'').trim();
    if(/^электронн(?:ый|ое|ая)$/i.test(clean))return 'Электронный';
    if(/^бумажн(?:ый|ое|ая)$/i.test(clean)||/^на бумаге$/i.test(clean))return 'Бумажный';
    return '';
   };
   const label=[...document.querySelectorAll('[id$="_c"]')].find(e=>e.textContent.trim()==='Способ подписания'||e.getAttribute('title')==='Способ подписания');
   const field=label&&document.getElementById(label.id.slice(0,-2)+'_d');
   if(!field)return '';
   const selected=field.querySelector('input:checked,option:checked,[aria-checked="true"],[aria-selected="true"]');
   if(selected){
    for(const value of [selected.labels?.[0]?.innerText,selected.textContent,selected.getAttribute('aria-label'),selected.getAttribute('title'),selected.parentElement?.innerText]){
     const name=normalize(value);if(name)return name;
    }
   }
   return normalize(field.innerText);
  }).catch(()=>'');
  if(signing)break;
 }
}
const cardFields={"house":["Дом","Наименование дома"],"settlementStart":["Дата начала заселения (факт)","Дата начала заселения факт"],"settlementEnd":["Дата окончания заселения (план)","Дата окончания заселения план"],"commissioning":["Дата распоряжения о вводе в эксплуатацию (факт)","Дата распоряжения о вводе в эксплуатацию факт","Дата РВЭ (факт)"],"zos":["Дата ЗОС (факт)","Дата ЗОС факт"],"btiAmount":["Сумма доплаты (возврата) БТИ","Сумма доплаты/возврата БТИ","Сумма доплаты (возврата) по БТИ"],"btiSurcharge":["Сумма доплаты БТИ","Сумма доплаты по БТИ"],"btiRefund":["Сумма возврата БТИ","Сумма возврата по БТИ"],"handover":["Передача объекта","Передача объекта?"]};
const readCardFields=function readCardFields(labels){
 const clean=text=>String(text??'').replace(/\s+/g,' ').trim();
 const normal=text=>clean(text).toLowerCase().replace(/ё/g,'е').replace(/\s*\?$/,'');
 const fields=[...document.querySelectorAll('[id$="_c"]')];
 const result={};
 for(const [key,names] of Object.entries(labels)){
  const aliases=new Set(names.map(normal));
  for(const header of fields){
   if(![header.getAttribute('title'),header.textContent].some(text=>aliases.has(normal(text))))continue;
   const value=document.getElementById(header.id.slice(0,-2)+'_d');
   if(!value)continue;
   const picked=value.querySelector('select option:checked,input:checked,[aria-checked="true"]');
   if(picked){
    const text=clean(picked.labels?.[0]?.innerText||picked.textContent||picked.getAttribute('aria-label')||picked.getAttribute('title'));
    if(text&&!/^[-—–]+$/.test(text)){result[key]=text.slice(0,250);break;}
   }
   let raw=clean(value.innerText);
   const title=clean(value.getAttribute('title'));
   if(/^(settlementStart|settlementEnd|commissioning|zos)$/.test(key)){
    const date=raw.match(/\b\d{2}\.\d{2}\.\d{4}\b/)?.[0];
    if(!date)continue;
    raw=date;
   }else if(title&&!/выберите|щелкните|нажмите/i.test(title)&&/^(handover|house)$/.test(key)){
    raw=title;
   }
   if(!raw||/^[-—–]+$/.test(raw)||/^выберите|^щелкните/i.test(raw))continue;
   result[key]=raw.slice(0,250);break;
  }
 }
 return result;
};
async function readCard(){
 const values={};
 for(const frame of $page.frames()){
  const found=await frame.evaluate(readCardFields,cardFields).catch(()=>({}));
  for(const [key,value] of Object.entries(found))if(!Object.hasOwn(values,key))values[key]=value;
 }
 return values;
}
const card=await readCard();
// Тип заселения: ищем поле по id и по подписи, значение берём из выбранной опции, видимого текста или title.
const readTypeField=function readTypeField(){
 const clean=text=>String(text??'').replace(/\s+/g,' ').trim();
 const cells=[...document.querySelectorAll('[id$="_d"][id*="settlement_type"],[id$="_d"][id*="settlementtype"]')];
 for(const header of document.querySelectorAll('[id$="_c"]')){
  if(![header.textContent,header.getAttribute('title')].some(text=>/^тип заселения[\s:*]*$/i.test(clean(text))))continue;
  const cell=document.getElementById(header.id.slice(0,-2)+'_d');
  if(cell&&!cells.includes(cell))cells.push(cell);
 }
 if(!cells.length){
  const hit=(document.body?.innerText||'').match(/Тип заселения[\s:]*((?:гибридн[а-яё]*|онлайн|офлайн|оффлайн)[- ]*заселени[а-яё]*)/i);
  return hit?[clean(hit[1])]:null;
 }
 const seen=[];
 for(const cell of cells){
  const picked=cell.querySelector('select option:checked,input:checked,[aria-checked="true"],[aria-selected="true"]');
  seen.push(clean(picked?.labels?.[0]?.innerText||picked?.textContent),clean(cell.innerText),clean(cell.getAttribute('title')));
 }
 return seen.filter(text=>text&&!/^[-—–]+$/.test(text)&&!/^(?:выберите|щелкните|нажмите)/i.test(text));
};
const typeName=value=>/гибрид/i.test(value)?'Гибридное заселение':/оф+лайн/i.test(value)?'Офлайн-заселение':/онлайн/i.test(value)?'Онлайн-заселение':'';
let typeSeen=null;
async function readType(wait){
 const until=Date.now()+wait;
 for(;;){
  for(const frame of $page.frames()){
   const seen=await frame.evaluate(readTypeField).catch(()=>null);
   if(!seen)continue;
   if(!typeSeen||seen.length)typeSeen=seen;
   for(const value of seen){const name=typeName(value);if(name)return name}
  }
  if(Date.now()>=until)return '';
  await new Promise(resolve=>setTimeout(resolve,400));
 }
}
let type=await readType(rec.entity==='mcdsoft_property'?6000:0);
let stage='',date='',note='';
if(rec.entity==='mcdsoft_contract'){
 const selector='#header_notescontrol .tabLink';
 const deadline=Date.now()+12000;
 let hit=null;
 while(Date.now()<deadline&&!hit){
  for(const frame of $page.frames()){
   hit=await frame.evaluate(()=>{const doc=document;
 const wall=doc.querySelector('#notescontrolactivityContainer_notescontrol');
 if(!wall||!wall.getClientRects().length)return null;
 let latest=null;
 for(const row of wall.querySelectorAll('.post[entitylogicalname="mcdsoft_change_step"][statecode="Completed"]')){
  const stage=row.querySelector('.acTitle')?.textContent.trim();
  const date=row.querySelector('.modifiedOnDate')?.textContent.trim();
  const hit=/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})$/.exec(date||'');
  if(!stage||!hit)continue;
  const time=hit[3]+hit[2]+hit[1]+hit[4]+hit[5];
  if(!latest||time>latest.time)latest={stage,date,time,ambiguous:false};
  else if(time===latest.time&&stage!==latest.stage)latest.ambiguous=true;
 }
 return latest;
}).catch(()=>null);
   if(hit)break;
   const tab=await frame.evaluate(selector=>{
    const header=[...document.querySelectorAll(selector)].find(e=>[e.textContent,e.getAttribute('title')].some(v=>v?.trim().toLowerCase()==='действия'));
    if(!header||header.classList.contains('active')||!header.getClientRects().length)return false;
    header.click();return true;
   },selector).catch(()=>false);
   if(tab)break;
  }
  if(!hit)await new Promise(resolve=>setTimeout(resolve,350));
 }
 if(hit&&!hit.ambiguous){stage=hit.stage;date=hit.date;}
 else note=hit?'В «Действиях» несколько переходов на разные экраны с одинаковым временем. Сверь порядок записей.':'В «Действиях» не удалось прочитать ни одного завершённого перехода. Проверь, видит ли учётка n8n вкладку и последние шестерёнки.';
}
if(rec.entity==='mcdsoft_contract'){
 let propertyId='';
 for(const frame of $page.frames()){
  propertyId=await frame.evaluate(()=>{
   const label=[...document.querySelectorAll('[id$="_c"]')].find(e=>[e.textContent,e.getAttribute('title')].some(s=>/^(?:объект недвижимости|объект|он)$/i.test(s?.trim()||'')));
   const field=label&&document.getElementById(label.id.slice(0,-2)+'_d');
   for(const link of field?.querySelectorAll('a[href],[lookuptypename],[data-entityname]')||[]){
    const url=new URL(link.getAttribute('href')||location.href,location.href);
    const kind=url.searchParams.get('etn')||link.getAttribute('lookuptypename')||link.getAttribute('data-entityname');
    const id=(url.searchParams.get('id')||link.getAttribute('oid')||link.getAttribute('data-id')||'').replace(/[{}]/g,'');
    if(url.origin===location.origin&&kind==='mcdsoft_property'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return id;
   }return '';
  }).catch(()=>'');if(propertyId)break;
 }
 if(propertyId){
  try{
   await $page.goto('https://crm.onlinecrm.tech/main.aspx?etn=mcdsoft_property&id='+propertyId+'&pagetype=entityrecord',{waitUntil:'networkidle2',timeout:15000});
   await $page.waitForFunction(()=>[document,...[...document.querySelectorAll('iframe')].map(frame=>{try{return frame.contentDocument}catch{return null}})].some(doc=>doc?.querySelector('#mcdsoft_settlement_type_d')),{timeout:5000}).catch(()=>{});
   const property=await readCard();
   for(const name of ['house','settlementStart','settlementEnd','commissioning','zos'])if(property[name])card[name]=property[name];
   typeSeen=null;
   const linked=await readType(4000);
   if(linked)type=linked;
  }catch{}
 }
}
return [{json:{type,stage,date,signing,card,note:note||(type?'':typeSeen===null?'Поле «Тип заселения» не найдено на форме CRM (CRM_TYPE). Выбери значение вручную.':typeSeen.length?'Поле «Тип заселения» есть, но значение «'+typeSeen[0].slice(0,60)+'» не распознано (CRM_TYPE_VALUE). Выбери значение вручную.':'Поле «Тип заселения» в CRM пустое (CRM_TYPE_EMPTY). Выбери значение вручную.')}}];

}catch{return [{json:{note:'CRM недоступна. Укажи данные вручную.'}}]}
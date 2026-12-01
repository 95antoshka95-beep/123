<script>
const CFG={key:'',url:"https://cc-tgbot.pik.ru/n8n/webhook/scp-api"};try{CFG.key=sessionStorage.getItem('scp-pass')||''}catch{}
const KB=__KB__;
function norm(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim()}
function same(a,b){return norm(a)===norm(b)}
function clientChanged(text){
 const t=norm(text);
 if(/(?:^| )не (?:друг|нов|следующ)/.test(t))return false;
 return /(?:^| )(?:друг(?:ой|ая|ого|ому|ую)|нов(?:ый|ая|ого|ому|ую)|следующ(?:ий|ая|его|ему|ую)) (?:клиент|сделк)/.test(t)||/^(?:сменить сделку|сменить клиента)$/.test(t)
}
function resetCase(state,text,record){
 const old=state.facts?.record;
 if(clientChanged(text)||(old&&record&&(old.entity!==record.entity||old.id.toLowerCase()!==record.id.toLowerCase()))){
 state.step='start';state.facts={note:'Новая сделка. Прикрепи ссылку или укажи данные вручную.'};state.trail=[];state.unknown=false;return true
 }return false
}
function rule(step,text){
 const t=norm(text);
 if(step==='start'){
 const services=[[/пик обмер|уточненн.*план|обмерн.*план/, 'measure'],[/пик оценк|оценк.*недвижим/, 'valuation'],[/техническ.*документац|техплан/, 'techdocs'],[/налогов.*вычет/, 'tax'],[/продленн.*гарант/, 'warranty'],[/страхован|полис/, 'insurance']];
 if(/(?:^| )forma(?: |$)|форст|портланд|лобачевского|кутузовском/.test(t))return 'forma';
 if(/срок.*заселен|смс.*перенос|перенос.*заселен/.test(t))return 'dates';
 if(services.some(([test])=>test.test(t)))return 'products';
 if(/бти/.test(t)&&/реквизит|возврат|заявлен|не поступ/.test(t))return 'bti';
 if(/акт.*осмотр|замечани/.test(t)&&!/фамили|паспорт/.test(t))return 'inspection';
 if(/ипу|вкладыш|дкп|прям.*продаж/.test(t))return 'missing';
 if(/отказ.*(сам|коммент)|критич.*коммент/.test(t))return 'critical';
 if(/почему.*(ук|управля)|подписант/.test(t))return 'uk';
 const act=/(?:^| )(?:апп|акт(?:е|а)?)(?: |$)/.test(t);
const signed=/(?:после подписания|уже подписан|уже подписал|подписан(?:ы|а)?(?: |$)|подписали)/.test(t)&&!/(?:не |до )подпис|еще предстоит подпис/.test(t);
if(act&&signed&&/ошиб|опечат|неверн|перепут|исправ|поправ/.test(t))return 'postError';
 if(/ошиб|измен|исправ|скоррект/.test(t))return 'signed';
 if(/удал|убра|убер|исключ/.test(t))return 'doc';
 }
 if(step==='postError'&&/фамили|отчеств|паспортн|прописк|(?:^| )фио(?: |$)/.test(t)&&!/(не связ|не в фамил|не в паспорт|фамили.{0,8}верн)/.test(t))return 'postPassport';
 if(step==='complete'||step==='cross'||step==='missing'){
 const meter=/ипу|счетчик|прибор.*учет/.test(t);
 if(/дкп|купл.*продаж|прям.*продаж/.test(t)&&/акт|апп|подпис/.test(t))return 'saleTransfer';
 if(meter&&/не хвата|нет |отсут|не загруз|не наш|не вид|пропал/.test(t))return 'meterSignature';
 if(meter&&/вкладыш|показан|неверн|перепут|не совпад/.test(t))return 'meterCheck';
 if(/после подпис|уже подпис|акт подписан|подписали/.test(t)&&/ошиб|опечат|неверн|исправ|поправ/.test(t))return 'postError';
 }
 if(step==='products'){
 const services=[[/пик обмер|уточненн.*план|обмерн.*план/, 'measure'],[/пик оценк|оценк.*недвижим/, 'valuation'],[/техническ.*документац|техплан/, 'techdocs'],[/налогов.*вычет/, 'tax'],[/продленн.*гарант/, 'warranty'],[/страхован|полис/, 'insurance']];
 const matches=services.filter(([test])=>test.test(t));return matches.length===1?matches[0][1]:null;
 }
 if(step==='doc'){
 if(/дс|доп.*соглаш|продлен|гост/.test(t))return 'ds';
 if(/бг|(^| )ду( |$)|голосован|договор.*упр/.test(t))return 'stageUK';
 if(/документ.*заселен/.test(t))return 'stage';
 }
 return null
}
async function advance(kb,state,input,classify){
 let {step='start',facts={}}=state;
 if(!kb[step]?.choices)step='start';
 let text=input.text||'',choice=input.choice;
 if(step==='complete'&&same(choice,'Другая ситуация'))return {step:'cross',facts,trail:[]};
 const trail=[];
 for(let i=0;i<3;i++){
 const item=kb[step], options=item.choices||[];
 if(item.help==='type'&&/^офлайн(?: |$)/.test(norm(choice||text)))return {step:'onsite',facts,trail};
 if(!options.length)break;
 if(choice==='?'||same(text,'Не знаю'))return {step,facts,trail,unknown:true};
 let match=options.find(o=>same(o.label,choice||text));
 if(!match&&!choice&&text){
 let target=rule(step,text);
 match=options.find(o=>o.next===target);
 if(!match&&classify){const label=await classify(step,item,text);match=options.find(o=>o.label===label)}
 }
 if(!match)break;
 trail.push({step,answer:match.label,source:input.source==='crm'?'crm_confirmed':'manager'});
 step=match.next;
 if(choice||!['doc','postError','products'].includes(step))break;
 }
 return {step,facts,trail}
}
function output(kb,state){
 const item=kb[state.step];
 let prompt=item.text;if(state.unknown){prompt=({signed:'Открой в сделке «Действия» и проверь, есть ли в истории «Подпись АПП квартиры». Если история недоступна, передай случай лидеру через «Оценить ответ».',postPassport:'Проверь в чате, присылал ли клиент сканы всех страниц паспорта. После проверки выбери ответ здесь.',task:'Проверь открытые задачи сделки по этому же вопросу. До проверки отложи создание обращения.'})[state.step]||(item.help==='stage'?'Открой «Действия» в сделке и сверь последний переход на экран к моменту сообщения клиента. Выбери найденное название или приложи ссылку на сделку.':item.help==='type'?'Открой объект недвижимости из сделки, посмотри поле «Тип заселения» и выбери его значение.':'Данных пока недостаточно. Уточни это условие у клиента или лидера и вернись к выбору ниже.');}else if(state.step==='postPassport'&&state.trail?.some(t=>t.step==='postError'&&t.source==='manager')&&state.trail.length>1){prompt='Сверь ошибку в документе с данными CRM. '+prompt;}const rows=[prompt,...[['Рабочая группа',item.group],['Категория',item.category],['Подкатегория',item.sub],['Тег',item.tag],['Что указать в описании',item.note]].filter(x=>x[1]).map(x=>x.join(' — '))];
 return {step:state.step,script:typeof item.script==='string'?item.script.trim():'',text:rows.join('\n'),options:(item.choices||[]).map(o=>o.label),help:item.help,facts:state.facts||{},notice:state.notice||'',unknown:!!state.unknown,terminal:!item.choices}
}

const el=id=>document.getElementById(id);
function element(tag,txt,cls){const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e}
function button(label,fn,cls){const b=element('button',label,cls);b.type='button';b.onclick=fn;return b}
let key='scp-studio-v10-'+CFG.key.slice(-10);
const blank=()=>({id:crypto.randomUUID(),turn:0,base:0,goto:'',messages:[],view:output(KB,{step:'start'}),start:output(KB,{step:'start'}),state:{step:'start'}});
let chat;try{chat=JSON.parse(sessionStorage.getItem(key))}catch{}chat=chat||blank();
let busy=false,stars=0;
function persist(){try{sessionStorage.setItem(key,JSON.stringify(chat))}catch{}}
function cleanText(s){return s.replace(/https?\\:/gi,v=>v.replace('\\','')).replace(/\\&/g,'&').replace(/&amp;/g,'&')}
function crmUrl(text){const m=cleanText(text).match(/https?:\/\/[^\s<>]+/i);if(!m)return null;try{const u=new URL(m[0].replace(/[),.;]+$/,''));const id=(u.searchParams.get('id')||'').replace(/[{}]/g,'');const entity=u.searchParams.get('etn');if(u.origin!=='https://crm.onlinecrm.tech'||u.pathname!=='/main.aspx'||!['mcdsoft_contract','mcdsoft_property'].includes(entity)||!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))return null;return {id,entity,url:u.href}}catch{return null}}
function crmDate(value){const m=String(value).match(/^\/Date\((\d+)(?:[+-]\d+)?\)\/$/);const t=m?new Date(Number(m[1])):String(value).includes('T')?new Date(value):null;return t&&!isNaN(t)?new Intl.DateTimeFormat('ru',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Moscow'}).format(t):value}
function dealFields(f){
 const c=f.card||{};
 const amounts=c.btiAmount?[['Сумма доплаты (возврата) БТИ',c.btiAmount]]:[['Доплата БТИ',c.btiSurcharge],['Возврат БТИ',c.btiRefund]];
 return [
  ['Дом',c.house],
  ['Дата начала заселения (факт)',c.settlementStart],
  ['Дата окончания заселения (план)',c.settlementEnd],
  ['Тип заселения',f.type],
  ['Экран заселения',f.stage],
  ['Время перехода',f.date&&crmDate(f.date)],
  ['Дата распоряжения о вводе в эксплуатацию (факт)',c.commissioning],
  ['Дата ЗОС (факт)',c.zos],
  ...amounts,
  ['Передача объекта',c.handover],
  ['Способ подписания',f.signing]
 ].filter(([,value])=>value);
}
function details(f){
 if(!f?.record)return f?.note||'Сделка пока не прикреплена.';
 return [f.record.entity==='mcdsoft_property'?'Объект недвижимости':'Сделка',...dealFields(f).map(([label,value])=>label+' · '+value),f.note].filter(Boolean).join('\n');
}
let factsKey=null,factsData=null;
function factsWait(){const sk=element('div','','skel');sk.append(element('i'),element('i'),element('i'),element('i'),element('i'));el('facts').replaceChildren(sk);factsKey=factsData=''}
function drawFacts(){const v=chat.view;factsCard(v.facts,v.help==='type'?'type':v.help==='stage'&&v.step!=='signed'?'stage':'')}
function factsCard(f,hot){
 const host=el('facts'),open=el('crmOpen'),data=JSON.stringify(f||null),k=data+hot;if(k===factsKey)return;
 const anim=ready&&data!==factsData;factsKey=k;factsData=data;host.classList.remove('in');if(anim){void host.offsetWidth;host.classList.add('in')}
 host.replaceChildren();open.hidden=true;
 if(!f?.record){host.append(element('p',f?.note||'Сделка пока не прикреплена. Вставь ссылку — помощник прочитает экран, тип заселения и даты.','empty'));return}
 const r=f.record,c=f.card||{},deal=element('div','','deal');
 deal.append(element('div',r.entity==='mcdsoft_property'?'Объект недвижимости':'Сделка','id'));if(c.house)deal.append(element('div',c.house,'addr'));
 if(f.stage){const s=element('div','','screen');s.append(element('small','Экран заселения'),element('b',f.stage));if(f.date)s.append(element('span','Переход · '+crmDate(f.date)));if(hot==='stage')s.classList.add('hot');deal.append(s)}
 const dl=element('dl','','kv');
 for(const [label,value] of dealFields(f)){if(label==='Дом'||label==='Экран заселения'||label==='Время перехода')continue;const d=element('div'),dd=element('dd');if(label==='Тип заселения'||label==='Способ подписания')dd.append(element('span',value,'tag '+(/офлайн/i.test(value)?'a':label==='Тип заселения'?'o':'g')));else dd.textContent=value;if(hot==='type'&&label==='Тип заселения')d.classList.add('hot');d.append(element('dt',label),dd);dl.append(d)}
 if(dl.children.length)deal.append(dl);if(f.note)deal.append(element('div',f.note,'note'));host.append(deal);
 open.href=r.url||('https://crm.onlinecrm.tech/main.aspx?etn='+r.entity+'&id='+r.id+'&pagetype=entityrecord');open.hidden=false;
}
function trailCard(){
 const host=el('trail'),had=host.children.length;host.replaceChildren();const ms=chat.messages;
 const step=(q,answer,cls,go,crm)=>{const st=element(go?'button':'div','','st'+cls);if(go){st.type='button';st.onclick=go;st.title='Вернуться к этому шагу'}const b=element('b',answer,cls?'':'w');if(crm)b.append(element('em','из CRM'));st.append(element('small',q.split('\n')[0].slice(0,110)),b);host.append(st)};
 const said=m=>m.text.replace(/https?:\/\/\S+/gi,'').trim()||'Ссылка CRM';
 if(ms.length)step(chat.start?.text||'Что хочет сделать клиент?',said(ms[0]),' ch',()=>backTo(-1));
 for(let i=1;i<ms.length;i++){const m=ms[i];if(m.me||m.crm)continue;
  if(m.auto){step(m.auto.question,m.auto.answer,' ch',()=>editAuto(i),true);continue}
  const next=ms.slice(i+1).find(x=>x.me);
  if(next)step(m.text,said(next),' ch',m.view?()=>backTo(i):null);else step(m.text,m.end?'Готово':'Ожидает ответа',m.end?' end':'')}
 if(ready)[...host.children].forEach((c,i)=>{if(i>=had)c.classList.add('in')});
 el('trailCard').hidden=!host.children.length;
}
// Шаг назад: возвращаемся к вопросу i (−1 — к выбору темы). Сервер продолжит от состояния хода base.
function cut(n){const log=el('log');while(log.children.length>n)log.lastChild.remove();chat.messages.length=n;shown=n}
function backTo(i){
 if(busy)return;const facts=chat.view.facts;
 if(i<0){cut(0);chat.view={...chat.start,facts};chat.base=0;chat.goto=''}
 else{const m=chat.messages[i];if(!m?.view)return;cut(i+1);chat.view={...m.view,facts:m.view.facts||facts};chat.base=m.t;chat.goto=m.goto||''}
 persist();draw();toast('Вернулись на шаг назад')
}
function editAuto(i){
 if(busy)return;const m=chat.messages[i],a=m?.auto;if(!a)return;
 const view={...chat.view,step:a.step,text:a.question,options:a.options,help:a.kind,terminal:false,unknown:false,script:'',notice:''};
 cut(i);chat.messages.push({text:a.question,script:'',end:false,view,t:m.t,goto:a.step});chat.view=view;chat.base=m.t;chat.goto=a.step;persist();draw()
}
function stepBack(){const ms=chat.messages;for(let i=ms.length-2;i>=0;i--)if(ms[i].view&&!ms[i].me)return backTo(i);backTo(-1)}
function toast(t){const n=el('toast');n.textContent=t;n.classList.remove('on');void n.offsetWidth;n.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>n.classList.remove('on'),2600)}
function copied(b,label){b.textContent='✓ Скопировано';b.classList.add('ok');setTimeout(()=>{b.textContent=label;b.classList.remove('ok')},1800)}
function addClientScript(box,text){
 if(!text)return;
 const section=element('section','','client-script');
 const title=element('strong','Скрипт для клиента');
 const content=element('p',text);
 const copy=button('⧉ Скопировать скрипт',async()=>{
  try{await navigator.clipboard.writeText(text);copied(copy,'⧉ Скопировать скрипт');toast('Скрипт скопирован')}
  catch{
   const field=element('textarea');
   field.value=text;field.readOnly=true;field.setAttribute('aria-label','Скрипт для копирования');
   section.append(field);field.focus();field.select();
   copy.textContent='Нажми Ctrl+C';copy.disabled=true;
  }
 },'btn acc');
 section.append(title,content,copy);box.append(section);
}
const IC=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
const TOPICS=[
 [/удал/,'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>','ДС, документы по заселению, БГ и ДУ'],
 [/после подпис|апп/,'<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/>','Опечатка в уже подписанном акте'],
 [/измен|исправ/,'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>','Ошибка в данных до подписания'],
 [/отказ|коммент/,'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M10 10l4 4M14 10l-4 4"/>','Клиент не хочет править сам'],
 [/ук(?: |$)|управля/,'<path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 9h5a1 1 0 0 1 1 1v11M3 21h18M8 8h2M8 12h2M8 16h2"/>','Почему эта УК и кто подписант'],
 [/продукт/,'<path d="M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z"/>','Обмер, оценка, техплан, вычет, страховка'],
 [/не хватает|неверн/,'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M10.5 12.5a1.8 1.8 0 1 1 2.5 1.7c-.6.3-1 .7-1 1.3M12 18v.2"/>','ИПУ, вкладыш, ДКП'],
 [/бти/,'<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v10a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3M3 7h17a1 1 0 0 1 1 1v3h-4a2 2 0 0 0 0 4h4"/>','Доплата, возврат, заявление'],
 [/замечан|осмотр/,'<path d="M9 4h6v3H9zM9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3"/><path d="M9 14l2 2 4-4"/>','Акт осмотра и дефекты'],
 [/forma/,'<path d="M3 11l9-7 9 7M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>','Форст, Портленд, Лобачевского'],
 [/срок|смс/,'<path d="M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 10h16M8 3v4M16 3v4"/><path d="M12 13.5v3l2 1"/>','Перенос дат и уведомления']
];
function topic(label){const t=norm(label);return TOPICS.find(x=>x[0].test(t))||[0,'<circle cx="12" cy="12" r="3"/>','']}
function showChoices(v){const host=el('choices');host.replaceChildren();host.className='';if(!v.options.length)return;
const f=v.facts||{},candidate=v.help==='type'?f.type:v.help==='stage'&&v.step!=='signed'?f.stage:null;
const pick=v.options.find(s=>same(s,candidate));
if(pick){const b=button('',()=>submit(pick,pick,'crm'),'suggest'),t=element('span','','st');t.append(element('small','из CRM · '+(v.help==='type'?'тип заселения':'экран заселения')),element('b',pick));b.append(t,element('span','Подтвердить','go'),element('kbd','Enter'));b.setAttribute('aria-label','Подтвердить · '+pick);host.append(b)}
const first=v.step==='start',long=!first&&v.options.length>8,box=element('div','',long?'list':first?'cards':'pills');if(first&&!chat.messages.length)host.className='first';
const fill=(q,anim)=>{box.replaceChildren();v.options.forEach((s,i)=>{if(!norm(s).includes(norm(q)))return;const crm=s===pick,b=button(s,()=>crm?submit(s,s,'crm'):submit(s,s));if(first)b.textContent=({'Отказывается сам вносить комментарии':'Отказ от самостоятельной правки','Задаёт вопрос о документах УК':'Вопрос о документах УК','Изменить данные в документах':'Исправить данные'})[s]||s;if(first){const [,icon,hint]=topic(s),name=b.textContent,ic=element('i'),go=element('u');ic.innerHTML=IC(icon);go.innerHTML=IC('<path d="M7 17L17 7M9 7h8v8"/>');b.textContent='';b.append(ic,element('span',name),go);if(hint)b.append(element('small',hint))}if(crm){b.classList.add('crm');b.append(element('em','из CRM'));if(long)box.prepend(b);else box.append(b)}else box.append(b);if(anim&&ready){b.classList.add('in');b.style.animationDelay=Math.min(i*32,320)+'ms'}});if(!box.children.length)box.append(element('p','Совпадений нет.'))};fill('',true);
if(first)box.onpointermove=e=>{const b=e.target.closest('button');if(!b)return;const r=b.getBoundingClientRect();b.style.setProperty('--mx',(e.clientX-r.left)+'px');b.style.setProperty('--my',(e.clientY-r.top)+'px')};
if(long){const d=element('details','','picker');d.append(element('summary',v.help==='stage'?(pick?'Выбрать другой экран':'Выбрать экран вручную'):'Все варианты · '+v.options.length));const filter=element('input');filter.placeholder=v.help==='stage'?'Поиск по названию экрана':'Поиск по вариантам';filter.oninput=()=>fill(filter.value);d.append(filter,box);host.append(d)}else host.append(box);
if(!first&&!v.unknown)host.append(button('Не знаю — подскажи, где посмотреть',()=>submit('Не знаю','?'),'alt'));
}
const BOT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z"/></svg>';
const TICK='<svg class="tick" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3.2L13 5"/></svg>';
function feedbackBar(bar){
 const lbl=element('span','Ответ помог?','lbl fbx'),up=button('👍',async()=>{if(!CFG.key||up.disabled)return;up.disabled=down.disabled=true;try{await api({action:'feedback',turn:chat.turn,stars:5,comment:''});up.classList.add('on');lbl.textContent='Спасибо, записал'}catch(e){up.disabled=down.disabled=false;el('status').textContent=e.message}},'btn ln fb fbx'),down=button('👎',()=>{stars=2;rating();el('dialog').showModal();el('comment').focus()},'btn ln fb fbx');
 up.setAttribute('aria-label','Ответ помог');down.setAttribute('aria-label','Ответ не помог');bar.append(element('span','','sp fbx'),lbl,up,down);
}
function message(m){
 if(m.crm){const box=element('div','','crmrow'),lines=m.text.split('\n'),g=element('div','','crmgrid');box.append(element('b',lines[0]),g);for(const l of lines.slice(1)){const i=l.indexOf(' · ');if(i<0){box.append(element('p',l));continue}const d=element('div');d.append(element('small',l.slice(0,i)),element('span',l.slice(i+3)));g.append(d)}if(!g.children.length)g.remove();return box}
 if(m.auto){const box=element('div','','autorow'),b=button('Изменить',()=>editAuto(chat.messages.indexOf(m)));box.append(element('i','⚡'),element('small','Взял из CRM · '+(m.auto.kind==='type'?'тип заселения':'экран заселения')),element('b',m.auto.answer),b);return box}
 const row=element('div','',m.me?'msg me':'msg');
 if(m.me){const b=element('div',m.text,'bubble');if(crmUrl(m.text)){b.textContent=m.text.replace(/https?:\/\/\S+/gi,'').trim();if(b.textContent)b.append(element('br'));b.append(element('span',crmUrl(m.text).entity==='mcdsoft_contract'?'↗  Сделка CRM':'↗  Объект CRM','linkchip'))}row.append(b);return row}
 const av=element('div','','bot');av.innerHTML=BOT;row.append(av);
 const route=m.text.startsWith('Передай обращение.\n');
 if(!route&&!m.end&&!m.script){row.append(element('div',m.text,'bubble'));return row}
 const card=element('div','',m.end&&!route?'ans done':'ans'),head=element('div','','ans-h'),body=element('div','','ans-b');
 let lead=m.text,fields=[];if(route){[lead,...fields]=m.text.split('\n')}
 head.append(element('span',route?'Обращение в SD':m.end?'Готовый ответ':'Подсказка','badge'+(route?'':' g')),element('small',route?'Маршрут по ОЗ · проверь поля перед созданием':m.end?'Конец алгоритма':'Можно отправить клиенту'));
 if(m.end&&!route)head.firstChild.insertAdjacentHTML('afterbegin',TICK);
 body.append(element('p',lead,'lead'));
 if(fields.length){const dl=element('div','','route');for(const r of fields){const [name,...value]=r.split(' — ');const d=element('div');d.append(element('small',name),element('b',value.join(' — ')));dl.append(d)}body.append(dl)}
 addClientScript(body,m.script);card.append(head,body);
 if(route||m.end){const actions=element('div','','sdactions');
  if(route){const open=element('a','Мои обращения в SD ↗','btn ln');
   open.href='https://sd.picompany.ru/#data/oa.1/lst.901/s%3Dds.9408%20Asc%20false&sk%3D0&t%3D50&g%3Dds.9346%20Asc%20false&a%3Dds.9346%20Count';open.target='_blank';open.rel='noopener noreferrer';
   const copy=button('⧉ Скопировать маршрут',async()=>{try{await navigator.clipboard.writeText(fields.join('\n'));copied(copy,'⧉ Скопировать маршрут');toast('Маршрут скопирован')}catch{const area=element('textarea','','field');area.value=fields.join('\n');area.readOnly=true;area.setAttribute('aria-label','Маршрут для копирования');actions.after(area);area.focus();area.select();copy.textContent='Нажми Ctrl+C';copy.disabled=true}},'btn ln');
   actions.append(open,copy)}
  if(m===chat.messages[chat.messages.length-1])feedbackBar(actions);
  if(actions.children.length)card.append(actions)}
 row.append(card);return row
}
// Прогресс чтения CRM. Сервер отвечает одним запросом, поэтому этапы идут по времени прошлых чтений (хранится в браузере).
function crmWait(record){
 const deal=record.entity==='mcdsoft_contract',kind='scp-crm-ms-'+(deal?'c':'p');
 let past=[];try{past=JSON.parse(localStorage.getItem(kind))||[]}catch{}
 const total=past.length?[...past].sort((a,b)=>a-b)[past.length>>1]:deal?30000:24000;
 const names=deal?['Вхожу в CRM','Открываю сделку','Читаю поля','Ищу экран в «Действиях»','Смотрю тип заселения в объекте']:['Вхожу в CRM','Открываю объект','Читаю поля','Ищу тип заселения'];
 const box=element('div','','crmload'),head=element('div','','h'),left=element('span'),bar=element('div','','bar'),fill=element('i'),list=element('ol');
 head.append(element('b','Читаю карточку CRM'),left);bar.append(fill);names.forEach(n=>list.append(element('li',n)));box.append(head,bar,list);
 const t0=performance.now();
 const tick=()=>{const ms=performance.now()-t0,p=ms<total?ms/total*.92:.92+.07*(1-Math.exp(-(ms-total)/20000));fill.style.width=(p*100).toFixed(1)+'%';
  const rest=Math.ceil((total-ms)/1000);left.textContent=rest>0?'осталось ~'+rest+' с':'дольше обычного, ещё читаю…';
  const at=Math.min(names.length-1,Math.floor(Math.min(ms/total,.999)*names.length));[...list.children].forEach((li,i)=>{li.className=i<at?'ok':i===at?'now':''})};
 tick();const timer=setInterval(tick,250);
 box.stop=()=>clearInterval(timer);
 box.done=async()=>{clearInterval(timer);const ms=performance.now()-t0;if(ms>3000){past.push(Math.round(ms));try{localStorage.setItem(kind,JSON.stringify(past.slice(-7)))}catch{}}
  fill.style.width='100%';left.textContent='готово';[...list.children].forEach(li=>li.className='ok');await new Promise(r=>setTimeout(r,450))};
 return box
}
async function loadCatalog(){
 if(!CFG.key||chat.turn)return;
 const current=chat.id;
 try{
  const {view}=await api({action:'catalog'});
  if(chat.id===current&&!chat.turn&&!busy&&view?.options){const changed=JSON.stringify(view.options)!==JSON.stringify(chat.view.options);chat.view=view;chat.start=view;if(changed)draw();}
 }catch{}
}
let shown=0,shownId='',ready=false;
function fold(n){if(n.hidden||!n.offsetHeight)return;n.style.height=n.offsetHeight+'px';n.classList.add('fold');void n.offsetHeight;n.style.height='0px'}
function unfold(n){n.classList.remove('fold');n.style.height=''}
function toEnd(smooth){const s=el('scroll');s.scrollTo({top:s.scrollHeight,behavior:smooth?'smooth':'auto'})}
function draw(){
 const log=el('log'),ms=chat.messages;
 if(shownId!==chat.id||shown>ms.length){log.replaceChildren();shown=0;shownId=chat.id}
 el('intro').hidden=!!ms.length;unfold(el('intro'));
 if(shown<ms.length)log.querySelectorAll('.fbx').forEach(n=>{const a=n.parentNode;n.remove();if(!a.children.length)a.remove()});
 for(let i=shown;i<ms.length;i++){const n=message(ms[i]);if(ready){n.classList.add('in');n.style.animationDelay=((i-shown)*110)+'ms'}log.append(n)}
 shown=ms.length;
 showChoices(chat.view);unfold(el('choices'));drawFacts();trailCard();
 el('sideAttach').textContent=chat.view.facts?.record?'Сменить сделку':'Прикрепить ссылку';el('sideAttach').className=chat.view.facts?.record?'btn ln':'btn acc';el('status').textContent=chat.view.notice||'';el('rate').disabled=!chat.turn;el('fresh2').hidden=!ms.length;el('mode').textContent=CFG?'Помощник менеджера':'Локальный просмотр';if(ms.length)toEnd(ready);else el('scroll').scrollTo({top:0,behavior:ready?'smooth':'auto'});ready=true}
async function api(p){const r=await fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...p,key:CFG.key,id:chat.id})});if(!r.ok)throw Error('Сервер вернул HTTP '+r.status);const obj=await r.json();if(obj.error){if(['KEY_FORMAT','NOT_INSTALLED','EXPIRED'].includes(obj.code)){el('passHint').textContent=obj.code==='EXPIRED'?'Пропуск истёк. Попроси организатора продлить доступ.':'Проверь код пилота.';el('passBox').showModal()}throw Error(obj.error)}return obj}
async function submit(raw,choice,source){
 const v=chat.view,f=v.facts||{},known=v.help==='type'?f.type:v.help==='stage'&&v.step!=='signed'?f.stage:null;
 if(!busy&&choice&&choice!=='?'&&!source&&!chat.goto&&known&&v.options.includes(choice)&&!same(choice,known)){
 el('diffText').textContent='В CRM — «'+known+'». Выбрано вручную — «'+choice+'». Продолжить с выбранным значением?';
 el('diffCancel').onclick=()=>el('override').close();el('diffUse').onclick=()=>{el('override').close();submit(raw,choice,'manual')};el('override').showModal();return
 }if(busy||!raw.trim())return;const text=cleanText(raw.trim()),record=crmUrl(text);
 if(!choice&&!source&&!record&&f.record&&!v.options.length&&!clientChanged(text)){
   const box=el('sameDeal');
   el('sameYes').onclick=()=>{box.close();submit(raw,null,'same')};
   el('sameNo').onclick=()=>{box.close();chat=blank();submit(raw,null,'new')};
   box.showModal();return;
 }
if(/https?:\/\//i.test(text)&&!record){el('status').textContent='Нужна ссылка CRM на сделку или объект недвижимости.';return}
busy=true;const draft=el('question').value;el('question').value='';el('question').disabled=true;
const controls=[...document.querySelectorAll('#send button,#fresh,#sideAttach,#rate')];const before=controls.map(b=>b.disabled);controls.forEach(b=>b.disabled=true);el('status').textContent='';
fold(el('intro'));fold(el('choices'));const mine=choice&&v.help==='stage'&&v.step!=='signed'&&source!=='crm'&&choice!=='?'?'Выбранный экран · '+text:text,t0=performance.now();const pending=message({me:true,text:mine}), waiting=record?crmWait(record):element('div','','waiting');pending.classList.add('in');if(record)factsWait();waiting.setAttribute('role','status');if(!record)waiting.append(element('i'),element('i'),element('i'),element('span','Готовлю ответ…'));el('log').append(pending,waiting);toEnd(true);
try{let v;if(CFG)v=await api({action:'turn',turn:chat.turn+1,from:chat.base,goto:chat.goto||undefined,text,choice,source});else{resetCase(chat.state,text,record);chat.state=await advance(KB,chat.state,{text:text.replace(/https?:\/\/\S+/gi,''),choice,source});if(record)chat.state.facts={record,note:'Локальный просмотр. Чтение карточки доступно в n8n.'};v=output(KB,chat.state)}
if(!Array.isArray(v.options))throw Error('Не удалось прочитать ответ вебхука.');
if(waiting.done)await waiting.done();
const lag=450-(performance.now()-t0);if(lag>0)await new Promise(r=>setTimeout(r,lag));
chat.turn++;const t=chat.turn;chat.base=t;chat.goto='';chat.messages.push({me:true,text:mine,t});waiting.remove();if(shownId===chat.id)shown++;if(record)chat.messages.push({crm:true,text:details(v.facts),t});for(const a of v.auto||[])chat.messages.push({auto:a,t});
const candidate=v.help==='type'?v.facts?.type:v.help==='stage'&&v.step!=='signed'?v.facts?.stage:null;
const question=!v.unknown&&candidate&&v.options.some(o=>same(o,candidate))?'В CRM найдено значение «'+candidate+'». Подтвердить его для этого вопроса?':v.text;
chat.messages.push({text:question,script:v.script||'',end:!!v.terminal,view:v.terminal?undefined:v,t});chat.view=v;el('question').value='';persist();draw()
}catch(e){pending.remove();waiting.stop?.();waiting.remove();el('question').value=draft||text;el('intro').hidden=!!chat.messages.length;unfold(el('intro'));factsKey=null;drawFacts();el('status').textContent='Ответ не получен. '+e.message}finally{busy=false;unfold(el('choices'));el('question').disabled=false;controls.forEach((b,i)=>b.disabled=before[i]);el('rate').disabled=!chat.turn;toEnd(true);el('question').focus({preventScroll:true})}}
el('send').onsubmit=e=>{e.preventDefault();submit(el('question').value)};el('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();const s=!el('question').value.trim()&&document.querySelector('#choices .suggest');if(s)s.click();else submit(el('question').value)}};
el('attach').onclick=el('sideAttach').onclick=()=>{if(busy)return;el('urlError').textContent='';el('urlBox').value='';el('attachBox').showModal();el('urlBox').focus()};el('back').onclick=()=>el('attachBox').close();el('read').onclick=()=>{const rec=crmUrl(el('urlBox').value);if(!rec){el('urlError').textContent='Проверь адрес. Нужна ссылка на сделку или объект CRM.';return}el('attachBox').close();submit([el('question').value.trim(),rec.url].filter(Boolean).join(' '))};
el('fresh2').onclick=stepBack;el('fresh').onclick=()=>{if(busy)return;chat=blank();el('question').value='';persist();draw();loadCatalog()};
el('rate').onclick=()=>{stars=0;rating();el('dialog').showModal()};el('cancel').onclick=()=>el('dialog').close();
function rating(){el('save').disabled=!stars;el('stars').replaceChildren(...[1,2,3,4,5].map(n=>{const b=button(n<=stars?'★':'☆',()=>{stars=n;rating()});b.setAttribute('aria-label',String(n)+' из 5');return b}))}rating();
el('save').onclick=async()=>{el('save').disabled=true;try{if(CFG)await api({action:'feedback',turn:chat.turn,stars,comment:el('comment').value});else{chat.feedback={stars,comment:el('comment').value};persist()}el('dialog').close();toast('Оценка сохранена');stars=0;el('comment').value=''}catch(e){el('dialog').close();el('status').textContent=e.message}finally{rating()}};draw();


const passBox=el('passBox');
passBox.oncancel=e=>e.preventDefault();
el('passForm').onsubmit=e=>{
  e.preventDefault();
  const code=el('passCode').value.trim();
  if(!/^[a-f0-9]{64}$/.test(code)){el('passHint').textContent='Скопируй код целиком.';return}
  CFG.key=code;
  key='scp-studio-v10-'+code.slice(-10);
  try{sessionStorage.setItem('scp-pass',code);chat=JSON.parse(sessionStorage.getItem(key))||blank()}catch{chat=blank()}
  el('passCode').value='';el('passHint').textContent='';passBox.close();draw();loadCatalog()
};
if(!CFG.key)passBox.showModal();else loadCatalog();
</script></html>

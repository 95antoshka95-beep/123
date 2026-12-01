let b=$json.body;
const invalid=reason=>[{json:{query:"SELECT 'no' AS permit,'"+reason+"' AS reason"}}];
try{
 if(b==null || b==='' || (typeof b==='object'&&!Object.keys(b).length)){
   const bin=Object.keys($input.first().binary||{})[0];
   if(bin)b=(await this.helpers.getBinaryDataBuffer(0,bin)).toString('utf8');
 }
 if(b?.type==='Buffer'&&Array.isArray(b.data))b=Buffer.from(b.data).toString('utf8');
 if(typeof b==='string')b=JSON.parse(b);
}catch{return invalid('BODY')}
if(!b||!['turn','feedback','catalog'].includes(b.action))return invalid('BODY');
if(typeof b.key!=='string'||!/^[a-f0-9]{64}$/.test(b.key))return invalid('KEY_FORMAT');
if(b.action==='catalog'){
 const hash="SHA2('"+b.key+"',256)";
 const allowed="EXISTS(SELECT 1 FROM scp_invite WHERE key_hash="+hash+" AND expires>UTC_TIMESTAMP())";
 return [{json:{action:'catalog',record:null,query:"SELECT IF("+allowed+",'yes','no') AS permit, 'EXPIRED' AS reason, NULL AS prev"}}];
}
if(typeof b.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.id)||!Number.isInteger(b.turn)||b.turn<1||b.turn>10000)return invalid('SESSION');
if(b.action==='feedback'&&(!Number.isInteger(b.stars)||b.stars<1||b.stars>5))return invalid('RATING');
const text=String(b.text||'').slice(0,3500).replace(/https?\\:/gi,v=>v.replace('\\','')).replace(/\\&/g,'&').replace(/&amp;/g,'&');
if(b.action==='turn'&&!text.trim())return invalid('EMPTY');
const hash="SHA2('"+b.key+"',256)", scope="key_hash="+hash+" AND chat='"+b.id+"'";
const cached="(SELECT reply FROM scp_turn WHERE "+scope+" AND turn="+b.turn+")";
// Шаг назад: from — ход, от состояния которого продолжаем (по умолчанию предыдущий). last — последний ход, из него берём карточку CRM при возврате к началу.
const from=Number.isInteger(b.from)&&b.from>=0&&b.from<b.turn?b.from:b.turn-1;
const prev="(SELECT state FROM scp_turn WHERE "+scope+" AND turn="+from+")";
const last="(SELECT state FROM scp_turn WHERE "+scope+" AND turn="+(b.turn-1)+")";
const allowed="EXISTS(SELECT 1 FROM scp_invite WHERE key_hash="+hash+" AND expires>UTC_TIMESTAMP())";
const seq=b.action==='feedback'?cached+" IS NOT NULL":from===0?'TRUE':prev+" IS NOT NULL";
const exists="EXISTS(SELECT 1 FROM scp_invite WHERE key_hash="+hash+")";
const reason="CASE WHEN NOT "+exists+" THEN 'NOT_INSTALLED' WHEN NOT "+allowed+" THEN 'EXPIRED' WHEN NOT ("+seq+") THEN 'HISTORY' ELSE 'OK' END";
const query="SELECT IF("+allowed+" AND ("+seq+"),'yes','no') AS permit,"+reason+" AS reason,"+cached+" AS cached,"+prev+" AS prev,"+last+" AS last";
const url=text.match(/https:\/\/[^\s<>]+/i)?.[0]||'';
const m=/^https:\/\/crm\.onlinecrm\.tech\/main\.aspx\?([^#\s]+)/i.exec(url);
let record=null;
if(m){const params=Object.fromEntries(m[1].split('&').map(p=>p.split('=')));const id=String(params.id||'').replace(/%7b|%7d|[{}]/gi,'');if(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)&&['mcdsoft_contract','mcdsoft_property'].includes(params.etn))record={id,entity:params.etn}}
return [{json:{action:b.action,text,choice:String(b.choice||'').slice(0,255),source:b.source,turn:b.turn,from,goto:/^[A-Za-z0-9_]{1,64}$/.test(String(b.goto||''))?String(b.goto):'',stars:b.stars,comment:String(b.comment||'').slice(0,1800),record,hasURL:!!url,scope,hash,id:b.id,query}}]

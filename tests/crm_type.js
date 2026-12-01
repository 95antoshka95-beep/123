const {chromium}=require('playwright');const fs=require('fs');
const src=fs.readFileSync('/workspace/repo123/src/crm_read.js','utf8');
const fn=src.slice(src.indexOf('const readTypeField=function'),src.indexOf('const typeName='));
const tn=src.match(/const typeName=.*\n/)[0];
const cases={
 strict:'<table><tr><td id="mcdsoft_settlement_type_c"><span>Тип заселения</span></td><td id="mcdsoft_settlement_type_d"><div><span>Гибридное заселение</span></div></td></tr></table>',
 short:'<td id="x_c" title="Тип заселения">Тип заселения *</td><td id="x_d"><span>Онлайн</span></td>',
 select:'<td id="x_c">Тип заселения</td><td id="x_d"><select style="display:none"><option>Онлайн-заселение</option><option selected>Офлайн-заселение</option><option>Гибридное заселение</option></select></td>',
 empty:'<td id="x_c">Тип заселения</td><td id="x_d"><span>--</span></td>',
 odd:'<td id="x_c">Тип заселения</td><td id="x_d"><span>Смешанный</span></td>',
 textonly:'<div>Тип заселения</div><div>Гибридное заселение</div>',
 none:'<td id="y_c">Дом</td><td id="y_d">Кутузовский</td>'};
(async()=>{const b=await chromium.launch();const p=await b.newPage();
for(const [k,h] of Object.entries(cases)){await p.setContent('<table><tr>'+h+'</tr></table>');
 const seen=await p.evaluate(fn+';readTypeField()');const typeName=eval('('+tn.replace('const typeName=','').replace(/;\s*$/,'')+')');
 console.log(k,JSON.stringify(seen),'=>',seen?seen.map(typeName).find(Boolean)||'':'(no field)')}
await b.close()})();

# Сборка v19: python3 build.py  (из корня репо). Подставляет шаблоны и чтение CRM в ноды воркфлоу v16.
import json
r=lambda p:open(p,encoding='utf-8').read()
t=r('src/chat_tpl.html')
for k,f in [('__FAV__','fav.txt'),('__IMG1__','img1.txt'),('__IMG2__','img2.txt')]:t=t.replace(k,r('src/'+f).strip())
chat=t.replace('__SCRIPT__',r('src/chat_script.js').replace('__KB__',r('src/kb_src.txt')))
ed=r('src/ed_tpl.html')+r('src/ed.script')  # NB: в v17 к ed.script добавлены preview() и flag/dirty — см. v17/scp-editor-v17.html как эталон
wf=json.load(open('src/original-v16.json',encoding='utf-8'))
code=lambda h:'return [{json:{html:'+json.dumps(h,ensure_ascii=False)+'}}];'
for n in wf['nodes']:
    if n['name']=='Интерфейс':n['parameters']['jsCode']=code(chat)
    if n['name']=='Интерфейс редактора':n['parameters']['jsCode']=code(r('v17/scp-editor-v17.html'))
    if n['name']=='Чтение CRM':n['parameters']['scriptCode']=r('src/crm_read.js')
    if n['name']=='Диалог':n['parameters']['jsCode']=r('src/dialog.js')
    if n['name']=='Проверка':n['parameters']['jsCode']=r('src/check.js')
wf['name']=wf['name'].replace('v16','v19')
open('v19/scp-chat-v19.html','w',encoding='utf-8').write(chat)
json.dump(wf,open('v19/servis-chaty-pomoshnik-v19.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)

# Серверная логика для тестов — та же, что в ноде «Диалог».
open('tests/logic.js','w',encoding='utf-8').write('const KB='+r('src/kb_src.txt')+';\n'+r('src/dialog.js').split('\nconst req=')[0]+'\nmodule.exports={KB,advance,output,resetCase,autoSkip,resume};\n')

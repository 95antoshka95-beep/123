# Сборка v17: python3 build.py  (из корня репо). Подставляет шаблоны в ноды воркфлоу v16.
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
wf['name']=wf['name'].replace('v16','v17')
json.dump(wf,open('v17/servis-chaty-pomoshnik-v17.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)

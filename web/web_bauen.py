# Baut die Web-App nach docs/ (GitHub Pages) aus denselben Dateien wie die Android-App.
# docs/ocr enthält Texterkennung und PDF-Leser und wird hier nicht neu erzeugt.
import os,re,shutil,hashlib,json
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(H); Q=R+'/projekt/app/src/main/assets'; Z=R+'/docs'
os.makedirs(Z+'/ocr',exist_ok=True)
for n in os.listdir(Z):
    if n in('ocr','.nojekyll') or n.startswith('icon-'): continue
    p=Z+'/'+n; shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
open(Z+'/.nojekyll','w').close()
shutil.copytree(Q,Z,dirs_exist_ok=True); shutil.copy(H+'/web.js',Z); shutil.copy(H+'/ocr-worker.js',Z+'/ocr')
h=open(Z+'/index.html',encoding='utf8').read(); v=re.search(r'app-version" content="([^"]+)',h)[1]
def R1(a,b):
    global h; assert h.count(a)==1,a; h=h.replace(a,b)
R1("default-src 'self' 'unsafe-inline' data: blob:","default-src 'self' 'unsafe-inline' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:")
R1('<title>','<link rel="manifest" href="app.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-180.png">\n<meta name="description" content="Dienstplan fotografieren, Kalender füllen, Brutto und Netto sehen">\n<meta name="apple-mobile-web-app-title" content="JustWork">\n<title>')
R1('</style>','@media (min-width:640px){body{max-width:560px;margin:0 auto;box-shadow:0 0 0 1px var(--linie)}html{background:var(--feld)}#blatt{left:50%;right:auto;width:560px;margin-left:-280px}#toast{left:50%;right:auto;width:528px;margin-left:-264px}}\n</style>')
R1('<script src="lohn.js">','<script src="web.js"></script>\n<script src="lohn.js">')
h=re.sub(r'<script src="([\w.]+)"',rf'<script src="\1?v={v}"',h); open(Z+'/index.html','w',encoding='utf8',newline='\n').write(h)
m={'name':'JustWork','short_name':'JustWork','description':'Dienstplan fotografieren, Kalender füllen, Brutto und Netto sehen','lang':'de','id':'./','start_url':'./','scope':'./','display':'standalone','background_color':'#fef1e3','theme_color':'#2a1a52','icons':[{'src':f'icon-{g}.png','sizes':f'{g}x{g}','type':'image/png','purpose':z} for g,z in ((192,'any'),(512,'any'),(512,'maskable'))]}
json.dump(m,open(Z+'/app.webmanifest','w',encoding='utf8'),ensure_ascii=False,indent=1)
l=['./','app.webmanifest','icon-180.png','icon-192.png','icon-512.png']+re.findall(r'src="([\w.]+\?v=[^"]+)"',h)+[f'ocr/ocr-worker.js?v={v}','ocr/ort.wasm.min.js','ocr/ort-wasm-simd-threaded.mjs']+sorted('img/'+f for f in os.listdir(Z+'/img'))
k=hashlib.sha256(b''.join(open(Z+'/'+(x.split('?')[0] if x!='./' else 'index.html'),'rb').read() for x in l)).hexdigest()[:12]
s=open(H+'/sw.js',encoding='utf8').read().replace('@@KENNUNG@@',v+'-'+k).replace('@@LISTE@@',json.dumps(l)); open(Z+'/sw.js','w',encoding='utf8',newline='\n').write(s)
print('Web-App',v,'gebaut:',len(l),'Dateien für offline,',round(sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(Z) for f in fs)/1e6,1),'MB gesamt')

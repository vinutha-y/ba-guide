import json, sys, re, os
HERE=os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
R=os.path.join(HERE,'data')+'/'
mods={}
for f in 'ABCDE':
    d=json.load(open(R+f'res_{f}.json'))
    mods.update(d)
extra=json.load(open(R+'res_F.json'))
import os
yt={'videos':[],'insights':[],'interview_qa':[],'career':[]}
for fn in ['yt_long.json','yt_shorts.json']:
    if os.path.exists(R+fn):
        d=json.load(open(R+fn))
        for k in yt: yt[k]+=d.get(k,[])
seen=set();yt['videos']=[v for v in yt['videos'] if not (v['id'] in seen or seen.add(v['id']))]
print('yt videos',len(yt['videos']),'insights',len(yt['insights']),'qa',len(yt['interview_qa']),'career',len(yt['career']))
missing=[f'M{i:02d}' for i in range(1,26) if f'M{i:02d}' not in mods]
print('modules',len(mods),'missing',missing)
bad=[]
for k,m in mods.items():
    for r in m.get('resources',[]):
        if not str(r.get('url','')).startswith('http'): bad.append((k,r.get('title')))
print('resources',sum(len(m.get('resources',[])) for m in mods.values()),'bad urls',bad)
print('picks',sum(1 for m in mods.values() for r in m['resources'] if r.get('pick')))
data=json.dumps({'mods':mods,'extra':extra,'yt':yt},ensure_ascii=False).replace('</','<\\/')
mode = sys.argv[1] if len(sys.argv)>1 else 'artifact'   # artifact | local | deploy
local = mode=='local'
deploy = mode=='deploy'
base = '../vendor/node_modules/three/' if local else 'https://cdn.jsdelivr.net/npm/three@0.128.0/'
libs=['build/three.min.js','examples/js/shaders/CopyShader.js','examples/js/shaders/LuminosityHighPassShader.js','examples/js/postprocessing/EffectComposer.js','examples/js/postprocessing/RenderPass.js','examples/js/postprocessing/ShaderPass.js','examples/js/postprocessing/UnrealBloomPass.js']
head='''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1__VIEWPORT__">
__PWA__<title>Vinutha's BA Guide</title>
<meta name="description" content="Vinutha's roadmap to becoming a Business Analyst: 25 modules across 7 phases, ECBA exam preparation, and a track sheet. Every learning resource is free.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300&family=Jost:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
'''+open('style.css').read()+'''
</style>
</head>
<body>
'''
import os
T='track/'
tcss=''.join(open(T+f).read()+'\n' for f in ['timer.css','tracker.css'] if os.path.exists(T+f))
tjs=''.join('<script>\n'+open(T+f).read()+'\n</script>\n' for f in (['store.js']+(['sync.js'] if deploy else [])+['glass.js','runner.js','timer.js','tracker.js']) if os.path.exists(T+f))
PWA = '<meta name="theme-color" content="#241709">\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="BA Guide">\n'
head=head.replace('__VIEWPORT__', ', viewport-fit=cover').replace('__PWA__', PWA if deploy else '')
head=head.replace('</style>', tcss+'</style>')
out = head + open('body.html').read() + '\n<script>'+('window.__DEPLOY__=true;' if deploy else '')+'window.DATA='+data+';</script>\n' + ''.join(f'<script src="{base}{l}"></script>\n' for l in libs) + tjs + '<script>\n'+open('hero.js').read()+'\n</script>\n<script>\n'+open('app.js').read()+'\n</script>\n</body>\n</html>\n'
name='local.html' if local else os.path.join(HERE,'..','public','index.html') if deploy else 'index.html'
if deploy: os.makedirs(os.path.dirname(name), exist_ok=True)
SW = '''<script>
if (window.__DEPLOY__ && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
}
</script>
'''
if deploy: out = out.replace('</body>', SW + '</body>')
open(name,'w').write(out)
print(name, len(out)//1024,'KB')

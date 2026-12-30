# Lê as Catacumbas do Rei Caído (static/regions/dungeon_01.tmj) e gera static/capital3d/dungeon_dados.js.
# Uso, na raiz do projeto: python tools/gerar_relevo_dungeon.py [imagem de conferência]   (precisa de numpy e Pillow)
# Andável e paredes são os da camada colisao. As listas são à mão, em blocos do Tiled: PECAS = colisões que são móveis e não parede; RECORTES = arte usada como textura.
# Depois de rodar, gere de novo colisoes_dungeon.json (docs/capital-3d.md).
import base64, io, json, sys
import numpy as np
from PIL import Image
from relevo_mapa import N, casas, comps, desenho, dil, milimetros, ret, retangulos, u8, b64

REGIAO, INICIO = 'dungeon_01', (8,7)
CAVERNA=(0,37.5,14.2,59)
PECAS=[(2,.5,4,4),(11,.5,13,4),(13,16.5,16,18.5),(22,18,24,20),(33,19,35,21),(25.2,14.9,26.9,17.6),(20.1,17.6,21.7,22.2),(36.2,17.6,37.8,22.2),(31,25,33,27.2),(22.2,29.8,23.8,34),(34.2,29.8,35.8,34),
 (3.4,25.6,5.6,29.6),(7.9,25.6,10,29.6),(15,32.4,17,36),(54.4,32.6,56.6,36.6),(16.5,3.8,18,6.2),(15.2,41.6,16.7,43.7),(56.2,4,58,6.4),(56.4,47.9,57.9,50.05),(23.2,45.8,24.8,48),(41.2,38,42.8,39.6),(56.4,22,57.8,23.6),(48.2,31,49.6,32.8),(52.5,45.2,53.7,46.4),(47,22,48.1,24.45),(56.9,30,58,32.2),(42.7,45.8,44.3,48.2),(4.9,39.7,6.3,42.2),(24.1,51.1,25.3,53),(32.6,51.2,33.8,53),(3.7,49.7,5.1,51.7)]
RECORTES=dict(azul=(20.4,19.15,21.5,21.6),vermelho=(22.4,31,23.5,33.6),cruz=(3.72,26,5.22,29.1),espada=(8.2,26,9.7,29.1),esqueleto=(15.15,32.7,16.85,35.75),altar=(14,16.55,15,18.5))

m=json.load(open(f'static/regions/{REGIAO}.tmj',encoding='utf8')); arte=desenho(REGIAO).convert('RGB'); a=np.asarray(arte).astype(float); r,g,b=a[...,0],a[...,1],a[...,2]
fechado=np.zeros((N,N),bool); muros=[]; fora=[]
def fecha(m,q): # parede fina que cai entre duas casas ainda fecha uma
    x0,z0,x1,z1=[round(v*2) for v in q]
    if x1<=x0: x0=int(q[0]+q[2]); x1=x0+1
    if z1<=z0: z0=int(q[1]+q[3]); z1=z0+1
    m[z0:z1,x0:x1]=True
azul=casas(((b-r>25)&(g>45)).astype(float),8)>.4
for o in next(l for l in m['layers'] if l['name']=='colisao')['objects']:
    q=[o['x']/32,o['y']/32,(o['x']+o['width'])/32,(o['y']+o['height'])/32]; fecha(fechado,q); cx,cz=(q[0]+q[2])/2,(q[1]+q[3])/2
    if any(p[0]<cx<p[2] and p[1]<cz<p[3] for p in PECAS): continue
    px=np.median(a[max(0,round(q[1]*32)):round(q[3]*32),max(0,round(q[0]*32)):round(q[2]*32)].reshape(-1,3),0) # topo de parede é cinza e claro; água e pedra solta não
    if px.mean()>72 and px.max()-px.min()<26: muros.append([round(v,2) for v in q])
    else: fora.append(([round(v,1) for v in q],[int(v) for v in px]))
for q in ((0,59,28.2,60),(30,59,60,60),(12,47,13.2,48.2)): fecha(fechado,q) # fora do portão, no fim do mapa, e uma fresta na muralha da caverna
x,y=[int(v*2) for v in INICIO]; alc=np.zeros((N,N),bool); alc[y,x]=True; fila=[(y,x)]
for y,x in fila:
    for c in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
        if 0<=c[0]<N and 0<=c[1]<N and not fechado[c] and not alc[c]: alc[c]=True; fila.append(c)
muro=np.zeros((N,N),bool)
for q in muros: fecha(muro,q)
cav=np.zeros((N,N),bool); ret(cav,*CAVERNA,True)
agua=azul&cav&~alc
movel=np.zeros((N,N),bool) # embaixo dos móveis e na beira do lago também tem chão
for q in PECAS: ret(movel,*q,True)
for q,_ in fora: fecha(movel,q)
chao=(alc|movel|(muro&dil(alc)))&~agua
musgo=casas(((g-b>38)&(g>r-4)).astype(float),12)
H=np.where(agua,-1.4,0.)
marca=alc*2+agua*4
piso=np.stack([u8(255*cav),u8(0*H),u8(musgo*255*1.6),u8(marca+chao*8)],-1)
ouro=casas(((r>205)&(g>110)&(b<130)&(r-b>90)).astype(float),8)>.045; fogo=[]
for c in comps(ouro): fogo.append([round(float(np.mean([p[1] for p in c])+.5)/2,2),round(float(np.mean([p[0] for p in c])+.5)/2,2)])
def recorte(q):
    f=io.BytesIO(); arte.crop([round(v*32) for v in q]).save(f,'PNG',optimize=True); return 'data:image/png;base64,'+base64.b64encode(f.getvalue()).decode()
t=lambda v:json.dumps(v,separators=(',',':'))
open('static/capital3d/dungeon_dados.js','w',encoding='utf8',newline='\n').write(f"""// Catacumbas do Rei Caído em casas de 16 px (120 x 120), tiradas de static/regions/{REGIAO}.tmj por tools/gerar_relevo_dungeon.py.
// alto e coluna (sem uso aqui): milímetros + 8 m; piso: caverna, nada, musgo, marcas (2 dá para andar, 4 água, 8 tem chão); caixas: x, y, largura e altura fechadas; muros: [x0, z0, x1, z1] em blocos; arte: recortes do próprio mapa.
window.MINA = {{ alto: "{b64(milimetros(H))}", coluna: "{b64(milimetros(H))}", piso: "{b64(piso)}", caixas: {t([int(v) for v in retangulos(alc)])}, borda: [], agua: [[[6.3,43.6,-.3,1.5],[6.6,45.6,-.3,3.4],[7.8,47.8,-.3,3.2],[8.8,50.6,-.3,2.4],[8.2,53,-.3,3],[8.7,55.8,-.3,1.4]]], muros: {t(muros)}, arte: {t({k:recorte(q) for k,q in RECORTES.items()})} }};
""")
print('andável',alc.sum(),'muros',len(muros),'água',agua.sum()); print('fogo no desenho:',fogo)
if len(sys.argv)>1:
    p=a.copy(); k=lambda v:np.repeat(np.repeat(v,16,0),16,1)[...,None]
    for v,c in ((chao,(255,255,255)),(alc,(0,255,0)),(muro,(255,0,0)),(agua,(0,0,255))): p=np.where(k(v),p*.6+np.array(c)*.4,p)
    Image.fromarray(p.astype(np.uint8)).resize((1300,1300)).save(sys.argv[1])
    print('colisões que não são muro:',fora)

# Forja Abandonada: não existe desenho 2D dela, então as listas abaixo SÃO o mapa. Gera static/capital3d/forja_dados.js.
# Uso, na raiz do projeto: python tools/gerar_relevo_forja.py   (precisa de numpy)
# Tudo em blocos do Tiled. SALAS e PASSAGENS = chão; LAVA = rios (o 3D usa os mesmos pontos); PONTES passam por cima da lava; MOVEIS = o que static/capital3d/forja.js põe no lugar e não se atravessa.
# Depois de rodar, gere de novo colisoes_forja.json e o .tmj (docs/capital-3d.md).
import json
import numpy as np
from relevo_mapa import N, milimetros, ret, retangulos, u8, b64

INICIO=(30,55)
SALAS=[(23,48,37,59),(4,41,20,56),(40,41,56,56),(20,24,40,41),(3,21,16,37),(44,21,57,37),(16,3,44,18)] # porta, golens, autômatos, bigorna, fornalhas, canil, grande fornalha
PASSAGENS=[(28,40,32,49),(19,49,24,53),(36,49,41,53),(10,36,14,42),(46,36,50,42),(15,30,21,34),(39,30,45,34),(28,17,32,25),(4,8,17,12),(6,11,10,22),(43,9,53,13),(49,12,53,22)]
PONTES=[(16.4,30,19.6,34),(40.4,30,43.6,34),(19.4,8.4,22.6,11.6),(37.4,9.4,40.6,12.6)]
LAVA=[[(21,5),(21,14),(18,20),(18,38.5)],[(18,26),(17.4,27.2),(13,27.2),(13,31.5)],[(39,5),(39,14),(42,20),(42,38.4),(38.6,43.6)]]
BICAS=[21,39] # x das bicas na parede do norte, de onde a lava cai
MEIA,BEIRA=.62,1.12 # meia largura da lava e até onde ninguém pisa
MOVEIS=[(23.4,3,36.6,7),(26.4,10,33.6,13.2),(26.6,31,33.4,33.8),(23.4,36.2,24.8,37.6),(35.2,36.2,36.6,37.6),(3,22,7.4,25),(3,27,7.4,30),(3,32,7.4,35),
 (5.2,51.2,6.8,52.8),(16.2,42.7,17.8,44.3),(51.7,42.2,53.3,43.8),(42.2,52.2,43.8,53.8),(4.4,42,8.6,44.4),(40.6,41.4,45.4,43),(54.2,45.6,56,49.6),
 (44.9,21.6,47.9,23.8),(54,21.6,57,23.8),(44,27.4,46,30.4),(5.4,54.2,7.6,55.6),(53.6,53.4,55.8,54.8),(17.6,54,19.6,55.6),(23.2,48.4,25,50.2),(35.2,48.4,36.8,50),(20.4,24.6,22.6,26.2),(37.4,24.6,39.6,26.2),(20.4,39.2,22,40.8),(38,39.2,39.6,40.8),(41,15.6,43.4,17.4),(16.4,15.6,17.6,17.4),
 (4,8,5,12),(33.4,54.6,36,55.6),(23,58.2,28,59),(32,58.2,37,59)]
CORRENTES=[((26.8,33),(24.1,36.9)),((33.2,33),(35.9,36.9))]

yy,xx=np.mgrid[:N,:N]; X=(xx+.5)/2; Z=(yy+.5)/2
def suaviza(p,vezes=3):
    for _ in range(vezes):
        q=[p[0]]
        for a,b in zip(p,p[1:]): q+=[tuple(u*.75+v*.25 for u,v in zip(a,b)),tuple(u*.25+v*.75 for u,v in zip(a,b))]
        p=q+[p[-1]]
    r=[p[0]]
    for c in p[1:]:
        if np.hypot(c[0]-r[-1][0],c[1]-r[-1][1])>.6: r.append(c)
    return r
def longe(pontos):
    d=np.full((N,N),99.)
    for (a,b),(c,e) in zip(pontos,pontos[1:]):
        t=np.clip(((X-a)*(c-a)+(Z-b)*(e-b))/((c-a)**2+(e-b)**2),0,1); d=np.minimum(d,np.hypot(X-a-(c-a)*t,Z-b-(e-b)*t))
    return d

cursos=[suaviza(c) for c in LAVA]; dl=np.minimum.reduce([longe(c) for c in cursos])
for x in BICAS: dl=np.minimum(dl,longe([(x,3),(x,5)]))
chao=np.zeros((N,N),bool); ponte=chao.copy(); movel=chao.copy()
for q in SALAS+PASSAGENS: ret(chao,*q,True)
for q in PONTES: ret(ponte,*q,True)
for q in MOVEIS: ret(movel,*q,True)
for a,b in CORRENTES: movel|=longe([a,b])<.45
livre=chao&~movel&((dl>BEIRA)|ponte)
alc=np.zeros((N,N),bool); y,x=[int(v*2) for v in INICIO[::-1]]; alc[y,x]=True; fila=[(y,x)]
for y,x in fila:
    for c in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
        if 0<=c[0]<N and 0<=c[1]<N and livre[c] and not alc[c]: alc[c]=True; fila.append(c)
print('andável',alc.sum(),'sem caminho',(livre&~alc).sum())
lava=dl<MEIA+.3; rocha=~chao&~lava; aberto=~rocha
p=np.pad(chao,1); encosta=np.any([p[1+a:N+1+a,1+b:N+1+b] for a in(-1,0,1) for b in(-1,0,1)],0) # ali vai a parede de blocos
# coluna de rocha: sobe com a distância do chão; ao sul de um lugar aberto fica baixa, para não tapar a câmera
dist=np.full((N,N),40.); sul=np.full((N,N),40.); anda=np.full(N,40.)
for dy in range(-10,11):
    for dx in range(-10,11): dist=np.where(np.roll(np.pad(aberto,10),(dy,dx),(0,1))[10:-10,10:-10],np.minimum(dist,np.hypot(dy,dx)),dist)
for y in range(N): anda=np.where(aberto[y],0,anda+1); sul[y]=anda
col=.45+np.minimum(dist,9)*.4; col=np.where(sul<16,np.minimum(col,.25+np.maximum(0,sul-2)*.2),col)
rocha&=~encosta
piso=np.stack([u8(0*X),u8(0*X),u8(0*X),u8(rocha*1+alc*2+lava*4+(chao&(ponte|(dl>MEIA+.12)))*8+(encosta&~chao&~lava)*16)],-1)
rios=[[[round(x,2),round(z,2),-.26,MEIA] for x,z in c] for c in cursos]
for x,c in zip(BICAS,(rios[0],rios[2])): c[:1]=[[x,3.1,1.75,.5],[x,3.75,1.6,.5],[x,4.15,-.2,.55],[x,5,-.26,MEIA]]
t=lambda v:json.dumps(v,separators=(',',':'))
open('static/capital3d/forja_dados.js','w',encoding='utf8',newline='\n').write(f"""// Forja Abandonada em casas de 16 px (120 x 120), escrita por tools/gerar_relevo_forja.py: mude lá, não aqui.
// alto: chão; coluna: topo da rocha (milímetros + 8 m); piso: três sem uso e as marcas (1 rocha, 2 dá para andar, 4 lava, 8 tem chão, 16 embaixo da parede); caixas: x, y, largura e altura fechadas; agua: rios de lava [x, z, altura, meia largura]; salas e pontes: [x0, z0, x1, z1] em blocos.
window.MINA = {{ alto: "{b64(milimetros(0*X))}", coluna: "{b64(milimetros(col))}", piso: "{b64(piso)}", caixas: {t([int(v) for v in retangulos(alc)])}, borda: [], agua: {t(rios)}, salas: {t(SALAS+PASSAGENS)}, pontes: {t(PONTES)} }};
""")

# Lê o desenho do Pico do Grifo (static/regions/pico_grifo.tmj) e gera static/capital3d/pico_dados.js.
# Uso, na raiz do projeto: python tools/gerar_relevo_pico.py   (precisa de numpy e Pillow)
# TRILHAS, AGUA e PONTOS são à mão, em blocos do Tiled: [x, z, altura]. O resto do relevo se acomoda entre eles.
# Depois de rodar, gere de novo colisoes_pico.json (docs/capital-3d.md).
import sys
import numpy as np
from relevo_mapa import N, box, casas, comps, desenho, dil, janela, milimetros, ret, retangulos, u8, b64, viz

a=np.asarray(desenho('pico_grifo','Chao').convert('RGB')).astype(float)
R,G,B=a[...,0],a[...,1],a[...,2]; L=(R+G+B)/3; sat=a.max(2)-a.min(2)
agua=((B-R>70)&(sat>85)).astype(float); neve=((L>165)&(B>=R-6)&(agua<1)).astype(float); verde=((G>R+4)&(G>B+40)).astype(float); terra=((R-B>70)&(R>=G)&(L>125)).astype(float)
pedra=((L<138)&(verde<1)&(agua<1)&(terra<1)).astype(float); cascalho=((L>=128)&(neve<1)&(verde<1)&(terra<1)&(agua<1)).astype(float)
Q,Nv,V,A,E,Ca=[casas(q,r) for q,r in((agua,8),(neve,10),(verde,10),(terra,10),(pedra,11),(cascalho,10))]
rocha=(E>.38)&(V<.5)&(Nv<.5)&(A<.42)

# trilha do desenho, da entrada ao ninho, com as alturas
TRILHAS=[
 [(31.2,60,0),(31.4,55,.3),(32.2,51,.7),(32.5,47.5,1.2),(33.5,44.8,1.6),(31.2,42,2),(29,39.6,2.6),(25.2,37.6,3.2),(24.4,35.6,3.6),(25.6,34.2,4),(29.4,33.3,4.6),(30.8,30.6,5.6),(30.6,27.6,6.2),(28,23.6,6.6),(24,22.2,6.9),(21.6,20.8,7.2),(22.4,19.4,7.6),(26,18.8,8.1),(32,18.5,8.6),(36.4,17.9,9),(38,16.9,9.4),(36.6,15.3,9.9),(32.4,14.4,10.4),(28.6,13.7,10.9),(26.8,12.5,11.4),(28.4,11.4,11.8),(31.8,11.5,12.2),(32.6,10.6,12.6),(33,9.8,12.9),(35.2,9.3,13.3),(36.8,7.8,13.9),(36.2,6,14.5),(33.6,5,15),(32,4.2,15.2),(31.8,1.4,15.3)],
 [(33.5,44.8,1.6),(38.6,44.2,1.8)],[(33,47.6,1.2),(37,47.2,1.5),(41.5,47.5,1.8),(46,48.6,2),(47,51.5,2),(42,51.6,2)],[(46,48.6,2),(51.6,49.4,1.9),(53.5,47,2),(54,43.6,2.3)],  # praça, mirante do leste e margem do rio
 [(24.8,34.6,4),(21.6,32.6,4.3),(18,30.4,4.5),(13,30.4,4.6)],[(28,39.8,2.6),(23.6,39.6,2.5),(20.5,38.2,2.6),(17,35.4,2.8)],                                                       # os dois terreiros do oeste
 [(28.5,23.6,6.6),(34,24,6.5),(38,22.8,6.6),(40.4,21.6,7.2),(38.6,19.8,8),(35.8,18.4,8.9)],[(38,23.4,6.6),(43,24.8,6.4),(46.2,26.6,6),(46,29,5.4),(44.4,32,4.7),(40.6,34.6,4.3),(35.8,36.6,4)],[(45.6,30.4,5.1),(48.2,31.2,5),(50.4,32,5)],[(43.4,33.4,4.5),(46,35.6,4.2)],
 [(28.4,13.6,10.9),(25.4,14.6,10.6),(22.6,14.4,10.5)],[(35.2,9.3,13.3),(31.6,8.9,13.2),(28.6,8.4,13.3),(26,7.2,13.8),(25.5,5.4,14.3)],[(22,19.6,7.4),(22,19,7.6)],
 [(30.6,45.4,1.4),(26.8,45,1.2),(22.4,46,1),(18.6,44,1.5),(15.4,42.8,1.8),(12.4,41.2,1.9),(9,41.6,2),(6,42.4,2.1)],                                                                 # ladeira do oeste, com o vau do rio
 [(31,53,.5),(27,52.2,.2),(21,51,-.2),(16.6,49.6,-.3),(14.4,52.4,-.6),(11.6,54.6,-1),(9.6,56.6,-1.2),(15,57.6,-1.2)],[(32.4,55.6,.3),(37.3,58,.1),(43,58.6,0)],[(51.6,49.4,1.9),(55,48.8,1.9),(57.5,48.4,2),(59.8,48.3,2.1)],[(32,4.2,15.2),(31,5.8,15.1)]]  # portal; estrada antiga, para Valdhar; chegada de quem vem da mina
AGUA=[
 [(9.9,8.2,13,.7),(8.6,10.4,12,1),(7.6,12.4,11.6,1),(8.2,14.2,11.2,.8),(8.4,17,8.9,.9),(7,18.8,8.7,1.4),(6.9,20.4,8.5,.8),(7,24.4,5.6,.9),(6.4,25.6,5.5,1.5),(4.8,27.4,5.2,.8),(4.9,30,5,1),(7.6,31.6,4.8,.8),(7.9,33.2,4.6,.8),(7.9,37,2.4,.8),(7.8,38.6,2.3,1.3),(9.8,40.2,2.1,.8),(13,42,1.8,.8),(13.2,43.8,1.6,.7),(12.6,47,.2,.7),(12.4,48.8,.1,1.4),(14.6,49.6,-.2,.7),(16,51.3,-.6,.5),(18.6,52.8,-.8,.5)],
 [(49.4,7.6,13.2,.8),(50.7,8.6,12.8,.6),(51,11.8,10.7,.8),(51.6,13,10.5,1.3),(53.8,14.4,10.1,.8),(54.7,15.4,9.8,.8),(54.9,17.8,8.1,.9),(54,19.4,8,1.4),(53.2,21.4,7.8,.7),(53,23.4,7.6,.7),(53.2,26.6,5.8,.8),(54,29.2,5.2,.8),(54.8,31.2,4.9,.9),(55.4,32.6,4.7,.8),(55.6,36.2,2.6,.9),(55.6,37.6,2.5,1.5),(53,39.6,2.1,.8),(50,42,1.8,.9),(46.8,44.8,1.6,.9),(48.4,46.8,1.5,.8),(51,48.2,1.4,.6)],
 [(54.2,51.5,.8,.7),(55,52.6,.6,.8),(55,55,-1.2,.9),(54.4,57.2,-1.4,.7),(53.6,60.4,-1.5,.7)]]
VAUS=[(11.6,41.2,2.3),(15.4,50.6,1.9),(50.8,48.6,1.5)]        # onde se atravessa o rio a pé
PONTOS=[(38,49.8,2),(44,53,1.9),(50,52,1.9),(36,54,.2),(35,30,5.2),(20,27.6,6.4),(48,37.4,3.4),(41,38,3.2),(8,56,-1.2)]
ALTO_Z=([0,4,9,13,18,20,27,33,38,45,52,60],[16.5,15.2,13,10.8,8.5,7.4,6.2,4.6,3,1.6,.6,-.6])  # altura média de cada faixa do desenho

def passos(l,n=60):
    for p,q in zip(l,l[1:]):
        for k in range(n+1): yield [u+(v-u)*k/n for u,v in zip(p,q)]
H=np.tile(np.interp((np.arange(N)+.5)/2,*ALTO_Z)[:,None],(1,N)); base=H.copy(); fixo=np.zeros((N,N),bool); som=np.zeros((N,N)); con=np.zeros((N,N)); via=np.zeros((N,N),bool); rio=np.zeros((N,N),bool); alt=np.zeros((N,N))
for l in TRILHAS:
    for x,z,h in passos(l):
        ret(rocha,x-.9,z-.9,x+.9,z+.9,False); ret(via,x-.9,z-.9,x+.9,z+.9,True)
        if 0<=z<60 and 0<=x<60: som[int(z*2),int(x*2)]+=h; con[int(z*2),int(x*2)]+=1
fixo|=con>0; H[fixo]=som[fixo]/con[fixo]
yy,xx=np.mgrid[:N,:N]; X=(xx+.5)/2; Z=(yy+.5)/2; perto=np.full((N,N),9.)
for l in AGUA:
    for x,z,h,r in passos(l,24):
        d=np.hypot(X-x,Z-z)-r; k=d<np.minimum(perto,1.6); alt[k]=h; perto=np.minimum(perto,d)
rio=perto<.25
leito=rio.copy()
for x,z,r in VAUS: rio&=~(np.hypot(X-x,Z-z)<r)
rocha&=~rio
for x,z,h in PONTOS: H[int(z*2),int(x*2)]=h; fixo[int(z*2),int(x*2)]=True; rocha[int(z*2),int(x*2)]=False
lascas=[]
for c in comps(rocha):
    if len(c)<14:
        for y,x in c: rocha[y,x]=False
        if len(c)>2: y,x=np.mean(c,0); lascas.append((round((x+.5)/2,2),round((y+.5)/2,2),len(c)))
for c in comps(~rocha&~rio):
    if len(c)<5:
        for y,x in c: rocha[y,x]=True
# cada pedaço de chão fica quase plano, na altura da sua faixa; as trilhas mandam; o paredão separa
LAM=.004
def assentar(H,n):
    w=np.array(viz(livre.astype(float))); s=w.sum(0)
    for _ in range(n): v=((np.array(viz(H))*w).sum(0)+LAM*base)/(s+LAM); H=np.where(livre&~fixo,v,H)
    return H
livre=~rocha&~rio; H=assentar(H,5000)
for _ in range(2): # entre duas voltas da trilha a encosta é um paredão
    d=np.max(np.where(np.array(viz(livre)),np.abs(np.array(viz(H,1))-H),0),0); rocha|=livre&~via&~fixo&(d>.42); livre=~rocha&~rio; H=assentar(H,2500)
margem=(perto<1.5)&~rio&~leito; H=np.where(margem&livre,np.maximum(H,alt+.12),H); H=np.where(leito&~rio,alt-.1,H) # a margem segura a água; no vau ela mal cobre o pé
H1=np.where(livre,H,np.nan)
# alcançável a partir da entrada, só por passagens de pelo menos um bloco (duas casas) de largura
baixo=np.pad(livre,((0,1),(0,1))); H0=np.pad(H,((0,1),(0,1)),mode='edge'); quatro=np.array([H0[:-1,:-1],H0[1:,:-1],H0[:-1,1:],H0[1:,1:]])
cabe=baixo[:-1,:-1]&baixo[1:,:-1]&baixo[:-1,1:]&baixo[1:,1:]&(np.ptp(quatro,0)<.8)
q=[(110,62)]; visto={(110,62)}; alc=np.zeros((N,N),bool)
for y,x in q:
    alc[y:y+2,x:x+2]=True
    for d in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
        if d not in visto and 0<=d[0]<N and 0<=d[1]<N and cabe[d]: visto.add(d); q.append(d)
SPAWN=[(12,30),(17,34),(8,42),(20,46),(14,52),(24,40),(40,34),(46,36),(50,32),(38,42),(54,44),(27,22),(36,21),(43,25),(31,26),(23,25),(27,14),(35,16),(22,19),(30,18),(26,7),(31,11),(36,7),(10,56),(44,52)]
print('monstros fora do alcance',[(x,z) for x,z in SPAWN if not alc[z*2:z*2+2,x*2:x*2+2].any()],'livre',livre.sum(),'alcançado',alc.sum(),'rocha',rocha.sum())
# chão da rocha no nível de baixo; coluna no nível de cima
import warnings; warnings.filterwarnings('ignore')
hi=janela(H1,4,np.nanmax); lo=janela(H1,4,np.nanmin); s=np.clip((np.where(np.isnan(hi),base,H)-lo)/np.maximum(hi-lo,.01),0,1)
perto_alto=janela(H1,2,np.nanmax); col=np.where(np.isnan(hi),base+1.6,np.where(np.isnan(perto_alto),hi+.5,perto_alto)+.15); H=np.where(rocha,np.where(np.isnan(lo),base-.6,lo)-.1,H); H=np.where(rio,alt-.55,H); col=np.maximum(col,H+.45); col=np.where(margem,np.maximum(col,alt+.5),col); H=np.where(margem&rocha,np.maximum(H,alt+.1),H)
marca=rocha*1+alc*2+rio*4
mato=np.clip((V+Nv)*1.5,0,1)*(1-np.clip(A*1.6,0,1)*.9); fala=np.stack([u8(255*np.clip(Ca*1.3+E*.8,0,1)),u8(0*V),u8(255*mato),u8(marca)],-1)
caixas=retangulos(alc)
arr=lambda l:str([[list(map(float,p)) for p in t] for t in l]).replace(' ','')
open('static/capital3d/pico_dados.js','w',encoding='utf8',newline='\n').write('// Relevo e pisos do Pico do Grifo em casas de 16 px (120 x 120), tirados do desenho de static/regions/pico_grifo.tmj por tools/gerar_relevo_pico.py.\n// alto: chão; coluna: topo da rocha (milímetros + 8 m); piso: cascalho, nada, mato ou neve, marcas (1 rocha, 2 dá para andar, 4 rio); caixas: x, y, largura e altura fechadas; agua: [x, z, altura, meia largura] em blocos.\nwindow.PICO = { alto: "%s", coluna: "%s", piso: "%s", caixas: %s, pedras: %s, agua: %s, trilhas: %s };\n'%(b64(milimetros(H)),b64(milimetros(col)),b64(fala),str(caixas).replace(' ',''),str([float(v) for p in lascas for v in p]).replace(' ',''),arr(AGUA),arr(TRILHAS)))
print('caixas',len(caixas)//4,'lascas',len(lascas))
if len(sys.argv)>1: # conferência: desenho com rocha em vermelho, alcançado em azul, rio em preto
    from PIL import Image
    d=a[::2,::2].copy(); k=lambda m:np.repeat(np.repeat(m,8,0),8,1)[...,None]
    for m,c in((rocha,(255,0,0)),(alc,(0,60,255)),(rio,(0,0,0))): d=np.where(k(m),d*.55+np.array(c)*.45,d)
    e=np.where(rocha,col,H); e=(e-e.min())/(e.max()-e.min())*255
    Image.fromarray(np.hstack([d,np.repeat(k(e),3,2)]).astype(np.uint8)).save(sys.argv[1])

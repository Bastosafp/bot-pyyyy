# Lê os três andares da Mina de Ferro (static/regions/mina_ferro*.tmj) e gera static/capital3d/mina1_dados.js, mina2_dados.js e mina3_dados.js.
# Uso, na raiz do projeto: python tools/gerar_relevo_mina.py [imagem de conferência]   (precisa de numpy e Pillow)
# O chão andável é o do mapa 2D (camada colisao); rocha é o que está bloqueado e não tem cor de chão no desenho.
# As listas são à mão, em blocos do Tiled: rocha e livre [x0, z0, x1, z1] corrigem a leitura, fecha = chão que o 2D deixa livre em cima do abismo, fundo = [x0, z0, x1, z1, altura] (lago, rio e abismo), alturas = [x, z, altura], lava = [x, z, meio comprimento, meia largura, giro].
# Depois de rodar, gere de novo colisoes_mina1.json, colisoes_mina2.json e colisoes_mina3.json (docs/capital-3d.md).
import json, sys
import numpy as np
from relevo_mapa import N, casas, comps, desenho, milimetros, resolver, ret, retangulos, u8, b64

ANDARES=[
 dict(regiao='mina_ferro',inicio=(30,55),lava=[(56.2,27,1.7,.3,1.2),(58.3,28.2,1.5,.35,.9),(46.6,29.2,.9,.3,1.1),(46.3,35.8,1.3,.3,.9),(47.8,37,1.2,.28,.6),(47.2,38.4,.7,.25,.2)],fecha=[(32,22,36,28)],
  rocha=[(37,31,46,39),(46,24,60,31),(0,0,4,21),(38,38,49,41),(43,35,49.5,39.5),(36,24,46,31),(16,10,23,17.6),(23,13,27,18.6)],
  livre=[(24.4,0,35.6,5),(24,9.6,31,13),(32,10,36.2,14.6),(5,3,15,8),(4,8,17,17),(16,9,21,12),(13,42,27,51),(8,48,23,55.6),(36,52,47,55.4),(37,43,56,52),(46,41,55.6,47),(55,30.8,57.4,36)],
  fundo=[(25,21.6,29,29,-7),(32,21.6,36.2,29,-7),(35.6,23.6,42.6,30.6,-7),(17.6,21.4,25.4,27,-7),(44.6,8,56,15.4,.4)],
  agua=dict(nivel=-1.1,curso=[[(6.5,21.5,4),(9,25,6.4),(11.5,29,6),(11.8,33,9.6),(12.6,36.4,9.4),(13.4,40.6,3.8)]],fundo=-2),
  alturas=[(30,58,0),(30,45,0),(20,53,0),(45,49,.1),(52,48,.2),(30,32,.4),(30,29.4,.5),(30,22.4,1.9),(30,18,2.1),(30,12,2.4),(30,6,2.8),(20,18.6,2.2),(8,13,2.6),(11,7,3),(38,18,2.1),(48,18,1.9),(55,20,1.7),(50,21.8,1.6),(39,6,2.8),(50,6,2.8),(1.8,31,-.7),(3,36,-.7),(7,40,-.6),(18,41,-.1),(24,40.4,0),(52,34,1.7),(50.6,40,1),(51,44,.4)]),
 dict(regiao='mina_ferro_2',inicio=(30,43),lava=[(46.6,33.4,1.1,.35,1.4),(40.6,38.6,1.3,.4,1.5),(48.7,38.4,.8,.3,1.4),(42,36.6,1.3,.25,.1),(57.2,33.2,1.7,.35,.5),(50.9,52,1.7,.7,1.2),(44.6,41.4,.5,.25,0)],
  rocha=[(15,29,24,34.6),(36,29,46,40),(0,8.4,5,20),(36,8.6,42,13.6),(46,29.6,60,39.6),(14,9.6,17,13)],
  livre=[(25.4,0,34.6,9),(6,2.6,23,14.8),(39,2.4,60,14.6),(4.6,8,9,12.6),(1.6,30.6,23.6,49.4),(22,44,38.6,58),(38,40,57,52),(18,21.6,25.2,29.8),(35,21.6,41.4,29.8),(48.6,33,58.4,43)],
  fundo=[],
  agua=dict(nivel=-1,curso=[[(-4,23,4),(4,24.6,3.2),(12,25.4,3),(19,26,2.4),(26,26.4,1.9),(30,26.4,1.9),(35,26.4,1.9),(41,26,3),(47,26,4),(54,25.6,4),(64,26.4,4)]],fundo=-1.9),
  alturas=[(30,45,0),(30,35,0),(30,29,.1),(30,26.4,.15),(30,24,.2),(30,15,.5),(30,9,.7),(20,17,.8),(14,16,1),(10,9,1.2),(40,16,.7),(50,11,1),(57,12,1.1),(10,37,-.4),(5,45,-.5),(17,46,-.3),(22,46,-.1),(42,46,.1),(48,41,.4),(50,45,.3)]),
 dict(regiao='mina_ferro_3',inicio=(30,43),
  rocha=[(0,40.6,4,46),(16,41,27,46)],
  livre=[(15,0,46,9),(17,6,46,15.4),(9,9,18,14),(20,15,40,30),(14,14.4,46,20),(19.4,29,26.6,38.6),(33.6,29,44.6,39.6),(22,45,38,58),(45,22,58,31),(52,29,59,35),(4,18.6,12,21.6),(1,26,20,39.8),(13.6,47,17.6,54),(41.6,46.4,45.6,54.6)],
  fundo=[(27.5,9.6,32.5,12.8,-4)],
  agua=None,laje=[(28,29,32,46),(26.8,24,33.2,28.8),(24,8.6,36.4,15),(27.6,5,32.4,17.6),(16,10,24,14),(36,10,45,14)],
  alturas=[(30,44,0),(30,30,0),(30,22.4,.05),(30,17.4,2.1),(30,16,2.1),(24,16,2.1),(36,16,2.1),(24,7,2.2),(36,7,2.2),(30,7,2.2),(12,11,2.3),(44,11,2.2),(9,22,0),(7,28,-.1),(9,42,-.3),(18,38,-.1),(20,28,0),(46,32,.1),(50,38,.1)])]

def ler(d):
    m=json.load(open(f"static/regions/{d['regiao']}.tmj",encoding='utf8')); fechado=np.zeros((N,N),bool)
    for l in m['layers']:
        if l['name']=='colisao':
            for o in l['objects']: ret(fechado,*[o[k]/32 for k in('x','y')],(o['x']+o['width'])/32,(o['y']+o['height'])/32,True)
    a=np.asarray(desenho(d['regiao']).convert('RGB')).astype(float); R,G,B=a[...,0],a[...,1],a[...,2]
    chao=casas(((R-B>22)&(R>G)&(R>58)).astype(float),10)>.42
    for r in d.get('fecha',[]): ret(fechado,*r,True)
    y,x=[int(v*2) for v in d['inicio'][::-1]]; alc=np.zeros((N,N),bool); alc[y,x]=True; q=[(y,x)]
    for y,x in q:
        for c in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=c[0]<N and 0<=c[1]<N and not fechado[c] and not alc[c]: alc[c]=True; q.append(c)
    return a,chao,alc

def gerar(n,d):
    a,chao,alc=ler(d); yy,xx=np.mgrid[:N,:N]; X=(xx+.5)/2; Z=(yy+.5)/2
    rocha=~alc&~chao
    for r in d['rocha']: ret(rocha,*r,True)
    for r in d['livre']: ret(rocha,*r,False)
    fundo=np.zeros((N,N),bool); H=np.full((N,N),np.nan); fixo=np.zeros((N,N),bool)
    agua=np.zeros((N,N),bool)
    for curso in (d['agua'] or {}).get('curso',[]):
        for p,q in zip(curso,curso[1:]):
            for k in range(25): x,z,r=[u+(v-u)*k/24 for u,v in zip(p,q)]; agua|=np.hypot(X-x,(Z-z))<r
    agua&=~alc; rocha&=~agua; beira=np.zeros((N,N),bool)
    if d['agua']: # as pedras do desenho em volta e dentro da água
        azul=casas(((a[...,2]-a[...,0]>45)&(a[...,2]>75)).astype(float),8)>.3
        for r in d['livre']: ret(azul,*r,True)
        borda=agua&~azul; rocha|=borda; agua&=~borda
    for x0,z0,x1,z1,h in d['fundo']:
        e=np.zeros((N,N),bool); ret(e,x0,z0,x1,z1,True)
        if h>-1: e=np.hypot((X-(x0+x1)/2)/(x1-x0)*2,(Z-(z0+z1)/2)/(z1-z0)*2)<1
        e&=~alc; fundo|=e; rocha&=~e; H[e]=h
    for x0,z0,x1,z1,h in d['fundo']: # o paredão do abismo é de rocha
        if h<-5:
            e=np.zeros((N,N),bool); ret(e,x0,z0,x1,z1,True); fora=~fundo&~rocha; anel=e&fundo&(np.roll(fora,1,0)|np.roll(fora,-1,0)|np.roll(fora,1,1)|np.roll(fora,-1,1)); beira|=anel
    rocha|=beira; fundo&=~beira
    for c in comps(rocha):
        if len(c)<5:
            for y,x in c: rocha[y,x]=beira[y,x]
    for c in comps(~rocha&~fundo&~agua&~alc): # buraquinho no meio da rocha: vira rocha
        if len(c)<9 and not any(0<=y+e<N and 0<=x+f<N and alc[y+e,x+f] for y,x in c for e,f in((1,0),(-1,0),(0,1),(0,-1))):
            for y,x in c: rocha[y,x]=True
    perto=fundo.copy() # e o que está fechado na beira do abismo também
    for x0,z0,x1,z1,h in d['fundo']:
        if h>-5: ret(perto,x0,z0,x1,z1,False)
    for _ in range(2): p=np.pad(perto,1); perto=p[1:-1,1:-1]|p[2:,1:-1]|p[:-2,1:-1]|p[1:-1,2:]|p[1:-1,:-2]
    beira|=perto&~rocha&~fundo&~agua&~alc; rocha|=beira
    livre=~rocha&~fundo&~agua
    for x,z,h in d['alturas']:
        c=(int(z*2),int(x*2)); H[c]=h; fixo[c]=True
        if not livre[c]: print('altura fora do chão',x,z)
    solo=resolver(np.where(livre,H,np.nan),livre,fixo,9000); com=np.zeros((N,N),bool)
    for c in comps(livre):
        if any(fixo[y,x] for y,x in c):
            for y,x in c: com[y,x]=True
    solo=resolver(np.where(com,solo,np.nan),np.ones((N,N),bool),com,5000)
    if d['agua']: H[agua]=d['agua']['fundo']
    H=np.where(agua|fundo,H,solo); baixo=np.where(agua|fundo,H,99.)
    for _ in range(3): p=np.pad(baixo,1,mode='edge'); baixo=np.minimum.reduce([p[1:-1,1:-1],p[2:,1:-1],p[:-2,1:-1],p[1:-1,2:],p[1:-1,:-2]])
    H=np.where(rocha,np.minimum(H,baixo),H) # a coluna desce até o fundo
    # coluna: sobe com a distância do chão aberto; ao sul de um lugar aberto fica baixa, para não tapar a câmera
    aberto=~rocha; dist=np.full((N,N),40.); 
    for dy in range(-14,15):
        for dx in range(-14,15):
            s=np.roll(np.pad(aberto,14),(dy,dx),(0,1))[14:-14,14:-14]; dist=np.where(s,np.minimum(dist,np.hypot(dy,dx)),dist)
    sul=np.full((N,N),40.); anda=np.full(N,40.); nivel=np.zeros((N,N)); topo=solo[0].copy()
    for y in range(N): vao=(com[y]|fundo[y]|agua[y])&aberto[y]; anda=np.where(vao,0,anda+1); topo=np.where(vao,solo[y],topo); sul[y]=anda; nivel[y]=topo
    alta=solo+.7+np.minimum(dist,9)*.42; col=np.where(sul<16,np.minimum(alta,np.maximum(nivel,solo)+.35+np.maximum(0,sul-2)*.2),alta); col=col+np.minimum(dist,6)/6*(1.1*np.sin(X*.55+1.3*np.sin(Z*.4))*np.cos(Z*.5+X*.17))*(sul>9); col=np.where(beira,solo+.12,np.clip(col,solo+.35,7.5))
    lava=np.zeros((N,N),bool)
    for x,z,comp,larg,g in d.get('lava',[]): u=(X-x)*np.cos(g)+(Z-z)*np.sin(g); v=-(X-x)*np.sin(g)+(Z-z)*np.cos(g); lava|=(np.abs(u)<comp)&(np.abs(v+.35*np.sin(u*3))<larg)
    lava&=rocha; col=np.where(lava,np.maximum(solo+.3,col-.55),col)
    marca=rocha*1+alc*2+(agua|fundo)*4
    laje=np.zeros((N,N))
    for r in d.get('laje',[]): ret(laje,*r,1.)
    piso=np.stack([u8(255*laje),u8(255*lava),u8(0*laje),u8(marca)],-1); caixas=retangulos(alc)
    # o que é chão no desenho mas está bloqueado, encostado em onde se anda: ganha pedras soltas para a parede não ser invisível
    borda=[(x,y) for y in range(N) for x in range(N) if livre[y,x] and not alc[y,x] and any(0<=y+e<N and 0<=x+f<N and alc[y+e,x+f] for e,f in((1,0),(-1,0),(0,1),(0,-1)))]
    curso=[[[x,z,d['agua']['nivel'],r+.4] for x,z,r in c] for c in d['agua']['curso']] if d['agua'] else []
    t=lambda v:str(v).replace(' ','')
    open(f'static/capital3d/mina{n}_dados.js','w',encoding='utf8',newline='\n').write(f"// Relevo do andar {n} da Mina de Ferro em casas de 16 px (120 x 120), tirado de static/regions/{d['regiao']}.tmj por tools/gerar_relevo_mina.py.\n// alto: chão; coluna: topo da rocha (milímetros + 8 m); piso: laje, lava, nada, marcas (1 rocha, 2 dá para andar, 4 água ou abismo); caixas: x, y, largura e altura fechadas; borda: casas fechadas sem rocha; agua: [x, z, altura, meia largura] em blocos.\nwindow.MINA = {{ alto: \"{b64(milimetros(H))}\", coluna: \"{b64(milimetros(col))}\", piso: \"{b64(piso)}\", caixas: {t(caixas)}, borda: {t([v for p in borda for v in p])}, agua: {t(curso)} }};\n")
    print(n,'andável',alc.sum(),'rocha',rocha.sum(),'fundo',fundo.sum(),'água',agua.sum(),'caixas',len(caixas)//4,'borda',len(borda))
    p=a[::2,::2].copy(); k=lambda m:np.repeat(np.repeat(m,8,0),8,1)[...,None]
    for m,c in((rocha,(255,0,0)),(alc,(0,255,0)),(agua,(0,0,255)),(fundo,(0,0,0))): p=np.where(k(m),p*.6+np.array(c)*.4,p)
    return p.astype(np.uint8)
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as p: quadros=list(p.map(gerar,(1,2,3),ANDARES))
    if len(sys.argv)>1:
        from PIL import Image
        Image.fromarray(np.hstack(quadros)).save(sys.argv[1])

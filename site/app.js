'use strict';
const classes=[
{id:'guerreiro',name:'Guerreiro',role:'A LINHA DE FRENTE',description:'Resistência, disciplina e combate próximo. O guerreiro enfrenta o perigo de frente e encontra na defesa a força para continuar.',tags:['Combate próximo','Proteção','Resistência']},
{id:'mago',name:'Mago',role:'O PODER DOS ELEMENTOS',description:'Transforme conhecimento arcano em magia. O mago canaliza os elementos e encontra na distância espaço para lançar seus feitiços.',tags:['Magia','Elementos','Ataque à distância']},
{id:'assassino',name:'Assassino',role:'UM PASSO ENTRE AS SOMBRAS',description:'Observe, aproxime-se e escolha o instante de agir. Furtividade e precisão definem o caminho de quem faz de cada abertura uma oportunidade.',tags:['Furtividade','Dano crítico','Agilidade']},
{id:'cacador',name:'Caçador',role:'O INSTINTO DA FLORESTA',description:'O caçador lê o terreno e mantém o alvo à distância. Seu caminho combina precisão, atenção e o instinto de quem conhece a natureza.',tags:['Ataque à distância','Precisão','Sobrevivência']},
{id:'curandeiro',name:'Curandeiro',role:'A LUZ QUE PERMANECE',description:'Quando o combate cobra seu preço, o curandeiro sustenta a esperança. Magia de cura e apoio fazem de sua presença uma força para os aliados.',tags:['Cura','Apoio','Magia sagrada']},
{id:'berserker',name:'Berserker',role:'A FORÇA DA FÚRIA',description:'Encare o confronto com intensidade. O berserker transforma fúria em ataques devastadores e aceita o risco de uma postura ofensiva.',tags:['Fúria','Combate próximo','Ataque']},
{id:'samurai',name:'Samurai',role:'A DISCIPLINA DA LÂMINA',description:'A força de um corte começa antes do movimento. O samurai cultiva disciplina e precisão para enfrentar o inimigo no momento certo.',tags:['Espada','Precisão','Disciplina']},
{id:'monge',name:'Monge',role:'O EQUILÍBRIO INTERIOR',description:'O corpo é instrumento; o foco, direção. O monge reúne artes marciais e energia vital em um caminho de domínio de si mesmo.',tags:['Artes marciais','Energia vital','Foco']},
{id:'bardo',name:'Bardo',role:'A MAGIA EM CADA NOTA',description:'Há poder em uma melodia que atravessa o campo de batalha. O bardo une música e magia para inspirar seus aliados e enfrentar os adversários.',tags:['Música','Apoio','Magia']}
];
const tabs=document.querySelector('.class-tabs');
let currentClass=0,currentGender='m';
classes.forEach((c,i)=>{const b=document.createElement('button');b.id='tab-'+c.id;b.setAttribute('role','tab');b.setAttribute('aria-controls','class-panel');b.textContent=c.name;b.addEventListener('click',()=>selectClass(i));b.addEventListener('keydown',e=>{let next=i;if(e.key==='ArrowRight')next=(i+1)%classes.length;else if(e.key==='ArrowLeft')next=(i+classes.length-1)%classes.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=classes.length-1;else return;e.preventDefault();selectClass(next);tabs.children[next].focus();});tabs.append(b);});
function selectClass(index){currentClass=index;const c=classes[index];Array.from(tabs.children).forEach((b,i)=>{b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1;});document.getElementById('class-panel').setAttribute('aria-labelledby','tab-'+c.id);document.getElementById('class-role').textContent=c.role;document.getElementById('class-name').textContent=c.name;document.getElementById('class-description').textContent=c.description;document.getElementById('class-symbol').textContent=['I','II','III','IV','V','VI','VII','VIII','IX'][index];const tags=document.getElementById('class-tags');tags.replaceChildren(...c.tags.map(t=>{const s=document.createElement('span');s.textContent=t;return s;}));const portrait=document.getElementById('class-portrait');if(portrait){portrait.src=`assets/classes/official/${c.id}_${currentGender}.webp`;portrait.alt=`Personagem oficial da classe ${c.name}, versão ${currentGender==='m'?'masculina':'feminina'}`;}const visual=document.querySelector('.class-visual');if(visual)visual.style.setProperty('--class-scene',`url("assets/class-scenes/${c.id}.webp")`);}
document.querySelectorAll('[data-gender]').forEach(b=>b.addEventListener('click',()=>{currentGender=b.dataset.gender;document.querySelectorAll('[data-gender]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));selectClass(currentClass);}));selectClass(0);
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});document.querySelectorAll('[data-category]').forEach(c=>c.hidden=b.dataset.filter!=='all'&&c.dataset.category!==b.dataset.filter);}));
const menu=document.querySelector('.menu-toggle');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');document.getElementById('navigation').classList.toggle('open',open);});document.querySelectorAll('#navigation a').forEach(a=>a.addEventListener('click',()=>{menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Abrir menu');document.getElementById('navigation').classList.remove('open');}));
const adventureMenu=document.querySelector('.adventure-menu');
const adventureMenuToggle=document.getElementById('adventure-menu-toggle');
const adventureMenuPanel=document.getElementById('adventure-menu-panel');
function closeAdventureMenu(returnFocus=false){if(!adventureMenuToggle||!adventureMenuPanel)return;adventureMenuToggle.setAttribute('aria-expanded','false');adventureMenuPanel.hidden=true;if(returnFocus)adventureMenuToggle.focus();}
adventureMenuToggle?.addEventListener('click',()=>{const open=adventureMenuToggle.getAttribute('aria-expanded')!=='true';adventureMenuToggle.setAttribute('aria-expanded',String(open));adventureMenuPanel.hidden=!open;});
document.addEventListener('click',(event)=>{if(adventureMenu&&!adventureMenu.contains(event.target))closeAdventureMenu();});
document.addEventListener('keydown',(event)=>{if(event.key==='Escape'&&adventureMenuToggle?.getAttribute('aria-expanded')==='true')closeAdventureMenu(true);});
document.querySelectorAll('[data-adventure-tab]').forEach((link)=>link.addEventListener('click',()=>{document.getElementById(`hub-tab-${link.dataset.adventureTab}`)?.click();closeAdventureMenu();}));
const stories=[{title:'O Selo que Ainda Respondia',paragraphs:[
'A tinta da carta ainda estava fresca quando Selene interrompeu a assinatura. Sobre a mesa, a chama de uma vela se inclinou para o chão. Não havia vento.',
'A arquimaga pousou a pena. Por um instante, ouviu-se apenas o ruído distante da capital: rodas sobre pedra, vendedores na praça, o martelo de uma oficina. Então veio uma batida sob os pés. A chama se endireitou.',
'— Isso aconteceu ontem? — perguntou Selene. O aventureiro não soube responder.',
'Ela se ajoelhou junto à parede e afastou um tapete. Havia uma inscrição no piso, quase apagada por sucessivas reformas. Um dos traços emitia uma luz azul tão fraca que parecia refletida de algum lugar. Selene encostou dois dedos na pedra. A luz desapareceu.',
'— Leve a carta ao capitão Varek. Diga que preciso do registro da caravana que você ajudou a socorrer. — A emboscada? — Principalmente o que estava sendo transportado.',
'✧',
'Varek encontrou o registro entre relatórios de feridos e pedidos de reforço. Madeira. Mantimentos. Ferramentas. Na última linha, outro escrivão havia acrescentado uma carga: pedras retiradas da Pedreira de Granito, destinadas ao reparo de uma passagem na capital.',
'— Perdemos parte da carga perto da floresta. Achei que não valesse arriscar homens para recuperar entulho.',
'O capitão arrancou uma folha do caderno e marcou o trecho da estrada. — Se encontrar alguém que ficou para trás, traga essa pessoa primeiro. As pedras podem esperar.',
'✧',
'Na margem da estrada, o aventureiro encontrou uma roda partida e sulcos cobertos por folhas. Mais adiante, sob as raízes de uma árvore, repousava um bloco de pedra do tamanho de um escudo.',
'Não era minério. Uma das faces havia sido trabalhada. Linhas rasas formavam parte de um desenho maior, interrompido pelas bordas quebradas.',
'Quando o aventureiro se aproximou, sentiu na mão a mesma pressão que antecedia sua habilidade recém-desperta. O grimório reagiu. Nenhuma página revelou uma resposta pronta. Apenas um traço surgiu na margem, reproduzindo uma das marcas da pedra.',
'O bloco vibrou uma vez. De dentro da floresta, outra vibração respondeu.',
'✧',
'Thorek examinou a peça em sua oficina. Passou o polegar sobre a superfície, aproximou uma lamparina e ficou em silêncio por tempo suficiente para que o aventureiro percebesse a mudança em seu rosto.',
'— Isto foi cortado recentemente — disse ele. — Mas estes encaixes são mais antigos que qualquer muralha que eu tenha reparado.',
'Virou o bloco. No lado oculto havia uma cavidade estreita, preenchida por resíduos de cristal. — Não era uma pedra de construção. Fazia parte de um mecanismo.',
'Selene chegou antes que ele terminasse o exame. Ao ver a inscrição reproduzida no grimório, pediu que fechassem a oficina.',
'Explicou que certas construções antigas conduziam mana através de pedra, metal e cristal. Os selos dependiam dessas ligações. Uma peça arrancada podia continuar recebendo energia, embora já não conseguisse cumprir sua função.',
'— Podemos recolocá-la? — perguntou o aventureiro. — Se encontrarmos de onde saiu — respondeu Thorek.',
'Selene observava a porta. Do outro lado, os ruídos da cidade continuavam. Mas, entre duas marteladas, veio uma batida funda. A pedra sobre a bancada respondeu. Dessa vez, todos ouviram.',
'✧',
'Naquela tarde, Varek recebeu um novo pedido de escolta. Thorek seguiria até a pedreira para identificar a estrutura danificada. Selene permaneceria na capital, procurando outras inscrições sob as construções mais recentes. O aventureiro levaria o fragmento.',
'Antes da partida, a arquimaga lhe devolveu a carta de recomendação. — Você conquistou o direito de ser ouvido pelas guildas. Agora vamos precisar que elas escutem umas às outras.',
'Na estrada, o fragmento permaneceu imóvel dentro da caixa. Só voltou a vibrar quando os primeiros paredões da pedreira surgiram no horizonte. Havia luz entre as rachaduras. E alguém já estava trabalhando lá embaixo.'
]},{title:'As Veias da Pedra',paragraphs:[
'O primeiro a recebê-los na pedreira foi Bórin. Estava diante de uma passagem interditada, com a picareta apoiada no ombro. Atrás dele, dois trabalhadores discutiam quem teria coragem de buscar as ferramentas deixadas no túnel.',
'— Se vieram buscar granito, escolheram um péssimo dia.',
'Thorek colocou a caixa no chão e ergueu a tampa. Antes que alguém tocasse no fragmento, Bórin apontou para a passagem. — Isso saiu de lá.',
'✧',
'A escavação havia alcançado uma parede enterrada sob a rocha natural. Os trabalhadores aproveitaram os primeiros blocos sem perceber as inscrições. Depois vieram os tremores. Pequenos golens surgiram entre os rejeitos, e criaturas que antes permaneciam nas galerias profundas começaram a subir.',
'Bórin mandara interromper o trabalho. — Primeiro achei que tivéssemos aberto um ninho. Então ouvi as batidas.',
'O aventureiro olhou para a caixa. — A pedra está respondendo a alguma coisa? — É o que vamos descobrir — disse Thorek.',
'✧',
'Dentro da galeria, veios azulados atravessavam a parede antiga. A luz corria por eles em intervalos irregulares, desaparecendo onde faltava o bloco. A cada interrupção, a estrutura estremecia.',
'Thorek encontrou o encaixe junto ao chão. Precisaria limpar os sulcos e fixar o fragmento sem cobrir os canais de mana.',
'Bórin examinou o teto. — Posso sustentar esta parte. Mas ninguém trabalha aqui enquanto essas criaturas continuarem descendo.',
'O aventureiro avançou primeiro. Entre pedras soltas e ferramentas abandonadas, abriu caminho até a galeria seguinte. Ali, três veios luminosos terminavam em pontos diferentes de uma mesma estrutura.',
'O grimório aqueceu em suas mãos. Nas margens, surgiram traços incompletos. Quando ele se aproximava de um veio, um deles ganhava nitidez; ao se afastar, voltava a desaparecer. Não era uma instrução. Era uma forma de comparar as marcas.',
'Levou suas observações a Thorek. O artesão dispôs os desenhos sobre uma tábua, girou um deles e apontou para a parede. — A peça fecha este percurso. Mas precisamos aliviar a pressão antes de encaixá-la.',
'✧',
'Havia três pequenas cavidades na estrutura. Duas estavam obstruídas por cascalho. A terceira desaparecia atrás de uma massa de pedra que se moveu quando Bórin aproximou a lamparina.',
'O golem se ergueu lentamente. Trazia no peito lascas da parede antiga. Entre elas, a mana se acumulava numa luz pulsante.',
'O primeiro golpe atingiu o chão onde Thorek estava ajoelhado. Bórin puxou o artesão para trás. O aventureiro tomou a frente, conduzindo a criatura para longe dos suportes do teto.',
'A luta terminou junto a um carrinho tombado. Quando o golem desmoronou, a luz de seu peito se dispersou pelos veios da parede. Uma das cavidades voltou a brilhar.',
'Thorek esperou o próximo pulso. — Agora.',
'✧',
'O fragmento entrou no encaixe com um som seco. Bórin segurou a escora enquanto Thorek ajustava as presilhas. O aventureiro acompanhou os desenhos do grimório: um traço acendeu, depois outro.',
'Por um momento, nada aconteceu. Então a luz atravessou a emenda. Seguiu pela parede, alcançou as três cavidades e continuou para dentro da rocha. As batidas cessaram.',
'Da entrada da galeria veio a voz de um trabalhador: — O chão parou!',
'Bórin soltou o ar devagar. Só então perceberam quanto tempo haviam passado esperando o próximo tremor.',
'✧',
'Thorek encontrou o segundo encaixe ao recolher as ferramentas. Era estreito, protegido por uma cobertura de pedra. Diferente da fratura reparada, suas bordas estavam intactas. Havia marcas recentes nos parafusos.',
'— Aqui também faltava uma peça? — perguntou o aventureiro.',
'Bórin aproximou a luz. No interior, a poeira preservava o contorno de algo comprido. Quem o retirara havia soltado as presilhas e levado o componente inteiro.',
'Thorek examinou o mecanismo. — Isto foi desmontado.',
'✧',
'Na capital, Selene recebeu a notícia diante da inscrição descoberta em seu aposento. O traço azul agora permanecia estável. O reparo na pedreira havia alcançado a cidade.',
'Ela ouviu o relato até o fim e pediu o desenho do encaixe vazio. Depois abriu um mapa antigo. Uma linha quase apagada saía da região da pedreira e seguia até a Floresta Sombria. Perto dela havia uma anotação: Posto de manutenção — acesso sob as raízes.',
'Selene marcou o lugar numa folha nova. — Sylas conhece essas trilhas. Levem isto a ele.',
'Ao dobrar o mapa, o aventureiro percebeu uma segunda marca junto ao posto: o mesmo símbolo que o grimório havia reproduzido na estrada. Agora sabiam onde procurar. Ainda precisavam descobrir quem chegara antes.'
]}];
const reader=document.getElementById('reader');let currentStory=0;let previousOverflow='';function showStory(index){currentStory=index;const story=stories[index];document.getElementById('reader-title').textContent=story.title;const body=document.getElementById('reader-body');body.replaceChildren(...story.paragraphs.map(t=>{const p=document.createElement('p');p.textContent=t;if(t==='✧')p.className='break';return p;}));document.getElementById('previous-story').disabled=index===0;document.getElementById('next-story').disabled=index===stories.length-1;if(!reader.open){previousOverflow=document.body.style.overflow;reader.showModal();document.body.style.overflow='hidden';}reader.scrollTop=0;}
document.querySelectorAll('[data-story]').forEach(b=>b.addEventListener('click',()=>showStory(Number(b.dataset.story))));document.querySelector('.reader-close').addEventListener('click',()=>reader.close());reader.addEventListener('close',()=>{document.body.style.overflow=previousOverflow;});reader.addEventListener('click',e=>{if(e.target===reader){const r=reader.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)reader.close();}});document.getElementById('previous-story').addEventListener('click',()=>{if(currentStory>0)showStory(currentStory-1);});document.getElementById('next-story').addEventListener('click',()=>{if(currentStory<stories.length-1)showStory(currentStory+1);});
// Central de Eldora: tabs accessible por teclado e navegação assistida.
const hubTablist=document.querySelector('.hub-tabs');
if(hubTablist){
 const hubTabs=[...hubTablist.querySelectorAll('[role="tab"]')];
 function selectHubTab(tab,focus=false){
  hubTabs.forEach((item)=>{const selected=item===tab;item.setAttribute('aria-selected',String(selected));item.tabIndex=selected?0:-1;document.getElementById(item.getAttribute('aria-controls')).hidden=!selected;});
  if(focus)tab.focus();
 }
 hubTabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>selectHubTab(tab));
  tab.addEventListener('keydown',(event)=>{
   let next=index;
   if(event.key==='ArrowRight')next=(index+1)%hubTabs.length;
   else if(event.key==='ArrowLeft')next=(index+hubTabs.length-1)%hubTabs.length;
   else if(event.key==='Home')next=0;
   else if(event.key==='End')next=hubTabs.length-1;
   else return;
   event.preventDefault();selectHubTab(hubTabs[next],true);
  });
 });
 document.querySelectorAll('[data-hub-go]').forEach((button)=>button.addEventListener('click',()=>{const target=hubTabs.find((tab)=>tab.id===`hub-tab-${button.dataset.hubGo}`);if(target)selectHubTab(target);}));
}
// Dados públicos do jogo: atualização ao abrir e a cada minuto.
const eldoraApi='/api';
const dataStatus=document.getElementById('hub-data-status');
const playerSearchInput=document.getElementById('player-search-input');
let eldoraPvpRanking=[];
const pvpPageSize=20;
const pvpMaxEntries=60;
let currentPvpPage=1;
const pvpProfileCache=new Map();
const pvpProfileDetails=new Map();
let pvpSearchGeneration=0;
let eldoraSelectedPlayer=null;
let eldoraClanWarRanking=[];
let eldoraSelectedClan=null;
const formatInt=(value)=>new Intl.NumberFormat('pt-BR').format(Number(value)||0);
const apiText=(value,fallback='—')=>typeof value==='string'&&value.trim()?value.trim():fallback;
const emptyRow=(message)=>{const row=document.createElement('li');row.className='hub-empty';row.textContent=message;return row;};
async function loadEldoraEndpoint(path){
 const response=await fetch(`${eldoraApi}${path}`,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(10000)});
 const data=await response.json().catch(()=>null);
 if(!response.ok){const error=new Error(data?.error||`HTTP ${response.status}`);error.status=response.status;error.code=data?.code||'';throw error;}
 return data;
}
function loadPvpProfile(player){
 const key=normalizedClanKey(player.nome);
 if(pvpProfileDetails.has(key))return Promise.resolve(pvpProfileDetails.get(key));
 if(pvpProfileCache.has(key))return pvpProfileCache.get(key);
 const request=loadEldoraEndpoint(`/perfil?nome=${encodeURIComponent(player.nome)}`).then((result)=>{
  if(!result.profile)throw new Error('Perfil vazio');
  pvpProfileDetails.set(key,result.profile);
  return result.profile;
 }).catch((error)=>{pvpProfileCache.delete(key);console.warn(`Não foi possível carregar a ficha de ${player.nome}`,error);throw error;});
 pvpProfileCache.set(key,request);
 return request;
}
function renderPvpRanking(data){
 if(!Array.isArray(data.ranking))throw new Error('Ranking PvP indisponível');
 const selectedName=eldoraSelectedPlayer?.normalizedName||'';
 eldoraPvpRanking=data.ranking.slice(0,pvpMaxEntries);
 if(playerSearchInput)playerSearchInput.disabled=false;
 const query=(playerSearchInput?.value||'').trim().toLocaleLowerCase('pt-BR');
 const normalizedQuery=normalizedClanKey(query);
 const filteredPlayers=eldoraPvpRanking.map((player,index)=>({player,index})).filter(({player})=>{
  if(!query)return true;
  const profile=pvpProfileDetails.get(normalizedClanKey(player.nome))||{};
  const className=profile.classe||profile.class||profile.class_key||'';
  return normalizedClanKey(`${apiText(player.nome,'')} ${apiText(player.elo,'')} ${className}`).includes(normalizedQuery);
 });
 const list=document.getElementById('pvp-ranking');
 const pageCount=Math.max(1,Math.ceil(filteredPlayers.length/pvpPageSize));
 currentPvpPage=Math.min(currentPvpPage,pageCount);
 const pageStart=(currentPvpPage-1)*pvpPageSize;
 const pagePlayers=filteredPlayers.slice(pageStart,pageStart+pvpPageSize);
 const rows=pagePlayers.map(({player,index})=>{
  const row=document.createElement('li');row.className=`rank-row${index===0?' rank-first':''}`;
  const place=document.createElement('span');place.className='rank-number';place.textContent=String(player.posicao||index+1).padStart(2,'0');
  const info=document.createElement('button');info.type='button';info.className='rank-name player-profile-trigger';info.dataset.pvpIndex=String(index);info.setAttribute('aria-controls','player-profile');info.setAttribute('aria-expanded','false');info.setAttribute('aria-label',`Ver ficha de ${apiText(player.nome,'Aventureiro')}`);info.addEventListener('click',()=>selectPvpPlayer(player,index,info));
  const name=document.createElement('b');name.textContent=apiText(player.nome,'Aventureiro');
  const detail=document.createElement('small');detail.textContent=apiText(player.elo,'Elo não informado');
  info.append(name,detail);
  const score=document.createElement('span');score.className='rank-score';score.append(document.createTextNode(`${formatInt(player.pontos)} `));
  const unit=document.createElement('small');unit.textContent='PTS';score.append(unit);row.append(place,info,score);return row;
 });
 const emptyMessage=eldoraPvpRanking.length?(query?'Nenhum jogador do ranking corresponde à busca.':'O placar PvP ainda não tem jogadores classificados.'):'O placar PvP ainda não tem jogadores classificados.';
 list.replaceChildren(...(rows.length?rows:[emptyRow(emptyMessage)]));
 renderPvpPagination(filteredPlayers.length,pageCount,pageStart,query);
 document.getElementById('stat-pvp').textContent=formatInt(eldoraPvpRanking.length);
 const first=data.ranking[0];
 if(first){document.getElementById('featured-player').textContent=apiText(first.nome,'Aventureiro');document.getElementById('featured-score').textContent=`${formatInt(first.pontos)} pontos · ${apiText(first.elo,'PvP')}`;}
 if(selectedName){const selectedIndex=eldoraPvpRanking.findIndex((player)=>normalizedClanKey(player.nome)===selectedName);if(selectedIndex>=0){const trigger=[...list.querySelectorAll('.player-profile-trigger')].find((button)=>Number(button.dataset.pvpIndex)===selectedIndex)||null;selectPvpPlayer(eldoraPvpRanking[selectedIndex],selectedIndex,trigger);}else closePvpProfile();}
}
function renderPvpPagination(total,pageCount,start,query){
 const summary=document.getElementById('pvp-page-summary');
 const controls=document.getElementById('pvp-page-controls');
 const note=document.getElementById('pvp-total-note');
 if(!summary||!controls||!note)return;
 const end=Math.min(start+pvpPageSize,total);
 summary.textContent=total?`Exibindo ${start+1}–${end} de ${total} jogadores${query?' encontrados':' recebidos pela API'}`:'Nenhum jogador para exibir';
 note.textContent=`Até ${pvpMaxEntries} posições, em páginas de ${pvpPageSize}. A API do jogo retornou ${eldoraPvpRanking.length} jogador${eldoraPvpRanking.length===1?'':'es'} nesta consulta.`;
 const buttons=[];
 const previous=document.createElement('button');previous.type='button';previous.className='ranking-page-arrow';previous.textContent='← Anterior';previous.disabled=currentPvpPage<=1;previous.setAttribute('aria-label','Página anterior');previous.addEventListener('click',()=>{currentPvpPage--;renderPvpRanking({ranking:eldoraPvpRanking});});buttons.push(previous);
 for(let page=1;page<=pageCount;page++){
  const button=document.createElement('button');button.type='button';button.className='ranking-page-number';button.textContent=String(page);button.setAttribute('aria-label',`Página ${page}`);button.setAttribute('aria-current',page===currentPvpPage?'page':'false');button.disabled=page===currentPvpPage;button.addEventListener('click',()=>{currentPvpPage=page;renderPvpRanking({ranking:eldoraPvpRanking});});buttons.push(button);
 }
 const next=document.createElement('button');next.type='button';next.className='ranking-page-arrow';next.textContent='Próxima →';next.disabled=currentPvpPage>=pageCount;next.setAttribute('aria-label','Próxima página');next.addEventListener('click',()=>{currentPvpPage++;renderPvpRanking({ranking:eldoraPvpRanking});});buttons.push(next);
 controls.replaceChildren(...buttons);
}
function profileValue(value){
 if(value===undefined||value===null||value==='')return '';
 if(typeof value==='string'||typeof value==='number'||typeof value==='boolean')return String(value);
 if(Array.isArray(value))return value.map(profileValue).filter(Boolean).join(' · ');
 if(typeof value==='object'){
  if(value.nome||value.name||value.item)return String(value.nome||value.name||value.item);
  return Object.entries(value).map(([key,item])=>{const text=profileValue(item);return text?`${key}: ${text}`:'';}).filter(Boolean).join(' · ');
 }
 return '';
}
function addProfileFact(list,label,value){
 const entry=document.createElement('div');const term=document.createElement('dt');term.textContent=label;const description=document.createElement('dd');description.textContent=value||'—';entry.append(term,description);list.append(entry);
}
function renderProfileVitals(container,current,max,label,kind){
 if(!hasProfileValue(current)||!hasProfileValue(max))return;
 const value=Math.max(0,Number(current)||0);const total=Math.max(1,Number(max)||0);const card=document.createElement('div');card.className=`player-profile-vital ${kind||''}`;
 const top=document.createElement('div');top.className='player-profile-vital-top';const name=document.createElement('span');name.textContent=label;const amount=document.createElement('b');amount.textContent=`${formatInt(value)} / ${formatInt(total)}`;top.append(name,amount);
 const track=document.createElement('div');track.className='player-profile-vital-track';const fill=document.createElement('span');fill.style.width=`${Math.min(100,Math.round(value/total*100))}%`;track.append(fill);card.append(top,track);container.append(card);
}
function renderProfileStats(container,stats){
 const labels={attack:'Ataque',defense:'Defesa',initiative:'Agilidade',luck:'Sorte',magic_attack:'Ataque mágico'};
 if(!stats||typeof stats!=='object')return false;
 Object.entries(labels).forEach(([key,label])=>{if(hasProfileValue(stats[key]))addProfileFact(container,label,formatInt(stats[key]));});
 return container.childElementCount>0;
}
function renderProfileEquipment(container,equipment){
 if(!Array.isArray(equipment)||!equipment.length)return false;
 equipment.forEach((item)=>{const card=document.createElement('li');const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent=item.icon||'◇';const body=document.createElement('div');const title=document.createElement('b');title.textContent=item.name||item.display_name||item.slot||'Equipamento';const meta=document.createElement('small');meta.textContent=[item.slot,item.rarity,item.upgrade?`+${item.upgrade}`:''].filter(Boolean).join(' · ');body.append(title,meta);card.append(icon,body);container.append(card);});
 return true;
}
function profileLookupMessage(error){
 if(error?.message==='Character is not on the public PvP board')return 'Este personagem não está no ranking público atual.';
 if(error?.message==='Character profile not found')return 'O nome aparece no ranking, mas não foi encontrado na coleção users do MongoDB.';
 if(error?.message==='Character name is ambiguous')return 'Há mais de um registro com esse nome no MongoDB; precisamos identificar qual personagem pertence ao ranking.';
 if(error?.message==='Character profiles are not configured')return 'A conexão do MongoDB não está configurada nesta publicação.';
 if(error?.status===502)return 'O site não conseguiu consultar o ranking público do jogo agora. Tente novamente em instantes.';
 if(error?.status===503)return 'O site não conseguiu consultar o MongoDB. Confira a URI configurada no Cloudflare, o acesso de rede do Atlas e a permissão de leitura em eldora_db.users.';
 return 'Não foi possível consultar a ficha agora. Tente novamente em instantes.';
}
function renderPvpProfile(player,index,details={},source='unavailable',lookupMessage=''){
 const panel=document.getElementById('player-profile');const heading=document.getElementById('player-profile-name');const facts=document.getElementById('player-profile-facts');const note=document.getElementById('player-profile-note');
 const profile={...player,...details};
 heading.textContent=apiText(player.nome,'Aventureiro');facts.replaceChildren();
 const classKey=String(profile.classe||profile.class||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
 const avatar=String(profile.avatar_customizado||profile.equipped_skin||'');const validPortrait=/^(samurai|monge|mago|guerreiro|curandeiro|cacador|berserker|bardo|assassino)_[mf]$/.test(avatar)?avatar:/^(samurai|monge|mago|guerreiro|curandeiro|cacador|berserker|bardo|assassino)$/.test(classKey)?`${classKey}_m`:'';
 const portrait=document.getElementById('player-profile-portrait');const portraitWrap=portrait?.parentElement;if(portrait){if(validPortrait){portrait.src=`assets/classes/official/${validPortrait}.webp`;portrait.alt=`Personagem ${apiText(profile.classe||profile.class,'')}`;if(portraitWrap)portraitWrap.hidden=false;}else{portrait.removeAttribute('src');portrait.alt='';if(portraitWrap)portraitWrap.hidden=true;}}
 const classNames={guerreiro:'Guerreiro',mago:'Mago',monge:'Monge',samurai:'Samurai',curandeiro:'Curandeiro',cacador:'Caçador',berserker:'Berserker',bardo:'Bardo',assassino:'Assassino'};
 const classLabel=document.getElementById('player-profile-class');classLabel.textContent=classNames[classKey]||apiText(profile.classe||profile.class,source==='loading'?'CARREGANDO CLASSE':'CLASSE NÃO INFORMADA');
 const level=profile.nivel??profile.level;document.getElementById('player-profile-level').textContent=hasProfileValue(level)?`NÍVEL ${formatInt(level)}`:source==='loading'?'CARREGANDO NÍVEL':'NÍVEL NÃO INFORMADO';
 const rankingValues=[['Posição no ranking',String(player.posicao||index+1)],['Elo',profileValue(player.elo)],['Pontos de arena',hasProfileValue(player.pontos)?formatInt(player.pontos):'']];rankingValues.forEach(([label,value])=>addProfileFact(facts,label,value));
 if(hasProfileValue(profile.pvp_season_matches))addProfileFact(facts,'Partidas na temporada',formatInt(profile.pvp_season_matches));
 if(hasProfileValue(profile.pvp_season_wins))addProfileFact(facts,'Vitórias na temporada',formatInt(profile.pvp_season_wins));
 if(hasProfileValue(profile.pvp_season_losses))addProfileFact(facts,'Derrotas na temporada',formatInt(profile.pvp_season_losses));
 const vitals=document.getElementById('player-profile-vitals');vitals.replaceChildren();renderProfileVitals(vitals,profile.current_hp??profile.currentHp,profile.max_hp??profile.maxHp,'HP','hp');renderProfileVitals(vitals,profile.current_mp??profile.currentMp,profile.max_mana??profile.maxMp,'MP','mp');vitals.hidden=!vitals.childElementCount;
 const stats=document.getElementById('player-profile-stats');stats.replaceChildren();const hasStats=renderProfileStats(stats,profile.stats||profile.atributos);document.getElementById('player-profile-stats-section').hidden=!hasStats;
 const equipmentList=document.getElementById('player-profile-equipment');equipmentList.replaceChildren();const resolvedEquipment=profile.profile_equipment||profile.equipment_items;const hasEquipment=renderProfileEquipment(equipmentList,resolvedEquipment);document.getElementById('player-profile-equipment-section').hidden=!hasEquipment;
 if(source==='mongo')note.textContent='Ficha carregada da coleção pública de personagens do Eldora.';
 else if(source==='loading')note.textContent='Buscando a ficha atual no MongoDB…';
 else note.textContent=`${lookupMessage||`Não foi possível carregar a ficha de “${apiText(player.nome,'este jogador')}” do MongoDB.`} A posição, o Elo e os pontos exibidos vêm do ranking público.`;
 const retry=document.getElementById('player-profile-retry');if(retry)retry.hidden=source!=='unavailable';
 panel.hidden=false;
}
async function selectPvpPlayer(player,index,button){
 const normalizedName=normalizedClanKey(player.nome);
 eldoraSelectedPlayer={normalizedName};
 document.querySelectorAll('.player-profile-trigger').forEach((item)=>item.setAttribute('aria-expanded',String(item===button)));
 renderPvpProfile(player,index,{},'loading');
 try{
  const profile=await loadPvpProfile(player);
  if(eldoraSelectedPlayer?.normalizedName!==normalizedName)return;
  if(!profile)throw new Error('Character profile not found');
  renderPvpProfile(player,index,profile,'mongo');
 }catch(error){
  if(eldoraSelectedPlayer?.normalizedName!==normalizedName)return;
  console.warn('Não foi possível carregar a ficha do personagem',error);
  renderPvpProfile(player,index,{},'unavailable',profileLookupMessage(error));
 }
}
function hasProfileValue(value){return value!==undefined&&value!==null&&value!=='';}
function closePvpProfile(){eldoraSelectedPlayer=null;const panel=document.getElementById('player-profile');if(panel)panel.hidden=true;document.querySelectorAll('.player-profile-trigger').forEach((item)=>item.setAttribute('aria-expanded','false'));}
document.getElementById('player-profile-close')?.addEventListener('click',closePvpProfile);
document.getElementById('player-profile-retry')?.addEventListener('click',()=>{
 const selected=eldoraSelectedPlayer?.normalizedName;
 const index=eldoraPvpRanking.findIndex((player)=>normalizedClanKey(player.nome)===selected);
 if(index>=0){const trigger=[...document.querySelectorAll('.player-profile-trigger')].find((button)=>Number(button.dataset.pvpIndex)===index)||null;selectPvpPlayer(eldoraPvpRanking[index],index,trigger);}
});
function normalizedClanKey(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('pt-BR');}
function addClanFact(list,label,value){
 const entry=document.createElement('div');const term=document.createElement('dt');term.textContent=label;const description=document.createElement('dd');description.textContent=value;entry.append(term,description);list.append(entry);
}
function renderSelectedClan(clan){
 const panel=document.getElementById('clan-detail');const heading=document.getElementById('clan-detail-name');const facts=document.getElementById('clan-detail-facts');
 if(!panel||!heading||!facts||!clan)return;
 heading.textContent=apiText(clan.nome,'Clã');facts.replaceChildren();
 const hasValue=(value)=>value!==undefined&&value!==null&&value!=='';
 if(hasValue(clan.tag))addClanFact(facts,'Tag',String(clan.tag));
 if(hasValue(clan.nivel))addClanFact(facts,'Nível',formatInt(clan.nivel));
 if(hasValue(clan.membros_total))addClanFact(facts,'Integrantes',hasValue(clan.capacidade_membros)?`${formatInt(clan.membros_total)} de ${formatInt(clan.capacidade_membros)}`:formatInt(clan.membros_total));
 if(typeof clan.possui_vaga==='boolean')addClanFact(facts,'Vagas',clan.possui_vaga?'Disponíveis':'Sem vagas');
 const identifiers=[clan.nome,clan.tag].filter(Boolean).map(normalizedClanKey);
 const warIndex=eldoraClanWarRanking.findIndex((entry)=>[entry.nome,entry.tag].filter(Boolean).some((value)=>identifiers.includes(normalizedClanKey(value))));
 const war=warIndex>=0?eldoraClanWarRanking[warIndex]:null;
 if(war){
  addClanFact(facts,'Guerra de clãs',`#${formatInt(war.posicao||warIndex+1)} · ${formatInt(war.pontos)} pontos`);
  addClanFact(facts,'Resultados',`${formatInt(war.vitorias)} vitórias · ${formatInt(war.empates)} empates · ${formatInt(war.jogos)} jogos`);
 }else addClanFact(facts,'Guerra de clãs','Sem classificação no ranking retornado pela API.');
 panel.hidden=false;
}
function selectClan(clan,button){
 eldoraSelectedClan=clan;
 document.querySelectorAll('.clan-select').forEach((item)=>item.setAttribute('aria-pressed',String(item===button)));
 renderSelectedClan(clan);
}
function renderClans(data){
 if(!Array.isArray(data.clans))throw new Error('Lista de clãs indisponível');
 const previousClan=eldoraSelectedClan;
 const previousKeys=[previousClan?.tag,previousClan?.nome].filter(Boolean).map(normalizedClanKey);
 const previousIndex=previousKeys.length?data.clans.findIndex((clan)=>[clan.tag,clan.nome].filter(Boolean).some((value)=>previousKeys.includes(normalizedClanKey(value)))):-1;
 const list=document.getElementById('clan-directory-list');
 const rows=data.clans.map((clan)=>{
  const row=document.createElement('li');const button=document.createElement('button');button.type='button';button.className='clan-select';button.setAttribute('aria-pressed','false');
  const name=document.createElement('b');name.textContent=apiText(clan.nome,'Clã');
  const facts=document.createElement('span');facts.textContent=`${formatInt(clan.membros_total)} de ${formatInt(clan.capacidade_membros)} membros · Nível ${formatInt(clan.nivel)}${clan.possui_vaga?' · com vagas':''}`;
  button.append(name,facts);button.addEventListener('click',()=>selectClan(clan,button));row.append(button);return row;
 });
 list.replaceChildren(...(rows.length?rows:[emptyRow('Nenhum clã cadastrado no momento.') ]));
 if(rows.length){const selectedIndex=previousIndex>=0?previousIndex:0;selectClan(data.clans[selectedIndex],list.querySelectorAll('.clan-select')[selectedIndex]);}else{eldoraSelectedClan=null;document.getElementById('clan-detail').hidden=true;}
 document.getElementById('stat-clans').textContent=formatInt(data.total??data.clans.length);
}
function renderClanWar(data){
 if(!Array.isArray(data.ranking))throw new Error('Ranking de guerra indisponível');
 eldoraClanWarRanking=data.ranking;
 const list=document.getElementById('clan-war-ranking');
 const rows=data.ranking.map((clan,index)=>{
  const row=document.createElement('li');row.className=`rank-row${index===0?' rank-first':''}`;
  const place=document.createElement('span');place.className='rank-number';place.textContent=String(clan.posicao||index+1).padStart(2,'0');
  const info=document.createElement('span');info.className='rank-name';
  const name=document.createElement('b');name.textContent=apiText(clan.nome,'Clã');
  const record=document.createElement('small');record.textContent=`${apiText(clan.tag,'—')} · ${formatInt(clan.vitorias)} vitórias · ${formatInt(clan.empates)} empates · ${formatInt(clan.jogos)} jogos`;
  info.append(name,record);
  const score=document.createElement('span');score.className='rank-score';score.append(document.createTextNode(`${formatInt(clan.pontos)} `));
  const unit=document.createElement('small');unit.textContent='PTS';score.append(unit);row.append(place,info,score);return row;
 });
 list.replaceChildren(...(rows.length?rows:[emptyRow('Ainda não há resultados de guerra de clãs.') ]));
 if(eldoraSelectedClan)renderSelectedClan(eldoraSelectedClan);
}
function renderColiseu(data){
 const event=data.evento||{};const season=data.temporada||{};
 if(season.numero!==undefined){document.getElementById('season-number').textContent=String(season.numero).padStart(2,'0');document.getElementById('season-name').textContent='Temporada PvP';document.getElementById('season-label').textContent=`TEMPORADA ${apiText(season.status,'ATIVA').toLocaleUpperCase('pt-BR')}`;}
 if(event.next_starts_at||event.starts_at){
  const date=new Date(event.active&&event.ends_at?event.ends_at:(event.next_starts_at||event.starts_at));
  if(!Number.isNaN(date.getTime())){
   const datePart=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'2-digit',month:'short',timeZone:event.timezone||'America/Sao_Paulo'}).format(date).replaceAll('.','').toLocaleUpperCase('pt-BR');
   const timePart=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:event.timezone||'America/Sao_Paulo'}).format(date).replace(':','H');
   document.getElementById('event-date').textContent=event.active?`EM ANDAMENTO · TERMINA ${datePart} · ${timePart}`:`PRÓXIMO · ${datePart} · ${timePart}`;
   document.getElementById('event-title').textContent='Coliseu PvP';
   document.getElementById('event-description').textContent=event.active?'O Coliseu PvP entre jogadores está em andamento. Abra o jogo para acompanhar os duelos.':'A próxima disputa de jogador contra jogador está marcada. Abra o jogo para conferir a participação.';
   document.getElementById('event-format').textContent='PvP · Coliseu';
   document.getElementById('event-duration').textContent=`${formatInt(event.duration_minutes)} minutos`;
  }
 }
 const days=Array.isArray(event.days)?event.days:[];
 document.getElementById('stat-days').textContent=formatInt(days.length);
 const dayText=days.length?days.map((day)=>String(day).replace(/-feira$/,'')).join(' · '):'agenda a confirmar';
 const events=document.getElementById('event-list');
 if(events){
  const rows=[];
  const next=new Date(event.next_starts_at||event.starts_at||'');
  if(!Number.isNaN(next.getTime())){
   const row=document.createElement('article');const time=document.createElement('time');
   time.dateTime=next.toISOString();const day=document.createElement('b');day.textContent=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',timeZone:event.timezone||'America/Sao_Paulo'}).format(next);
   const month=document.createElement('span');month.textContent=new Intl.DateTimeFormat('pt-BR',{month:'short',timeZone:event.timezone||'America/Sao_Paulo'}).format(next).replace('.','').toLocaleUpperCase('pt-BR');time.append(day,month);
   const info=document.createElement('div');const title=document.createElement('b');title.textContent='Coliseu PvP';const detail=document.createElement('span');detail.textContent=`${dayText} · ${new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:event.timezone||'America/Sao_Paulo'}).format(next)}`;info.append(title,detail);
   const kind=document.createElement('span');kind.className='event-kind';kind.textContent=event.active?'AO VIVO':'ARENA';row.append(time,info,kind);rows.push(row);
  }
  if(data.temporada?.fim){const row=document.createElement('article');const time=document.createElement('time');const date=new Date(data.temporada.fim);const day=document.createElement('b');day.textContent=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',timeZone:'America/Sao_Paulo'}).format(date);const month=document.createElement('span');month.textContent=new Intl.DateTimeFormat('pt-BR',{month:'short',timeZone:'America/Sao_Paulo'}).format(date).replace('.','').toLocaleUpperCase('pt-BR');time.append(day,month);const info=document.createElement('div');const title=document.createElement('b');title.textContent=`Fim da temporada ${formatInt(data.temporada.numero)}`;const detail=document.createElement('span');detail.textContent='Encerramento previsto';info.append(title,detail);const kind=document.createElement('span');kind.className='event-kind';kind.textContent='TEMPORADA';row.append(time,info,kind);rows.push(row);}
  events.replaceChildren(...(rows.length?rows:[emptyRow('A API não informou os próximos eventos.') ]));
 }
}
let eldoraRefreshInProgress=false;
let eldoraReceivedData=false;
const eldoraSourceHasData={pvp:false,clans:false,war:false};
let pvpSearchTimer;
async function searchPvpRanking(){
 if(!eldoraSourceHasData.pvp)return;
 const generation=++pvpSearchGeneration;
 const query=playerSearchInput.value.trim();
 const normalizedQuery=normalizedClanKey(query);
 const directMatch=eldoraPvpRanking.some((player)=>normalizedClanKey(`${apiText(player.nome,'')} ${apiText(player.elo,'')}`).includes(normalizedQuery));
 if(query&&!directMatch){
  document.getElementById('pvp-ranking').replaceChildren(emptyRow('Consultando as classes dos personagens no MongoDB…'));
  await Promise.allSettled(eldoraPvpRanking.map((player)=>loadPvpProfile(player)));
 }
 if(generation===pvpSearchGeneration)renderPvpRanking({ranking:eldoraPvpRanking});
}
if(playerSearchInput)playerSearchInput.addEventListener('input',()=>{
 pvpSearchGeneration++;
 currentPvpPage=1;
 window.clearTimeout(pvpSearchTimer);
 pvpSearchTimer=window.setTimeout(searchPvpRanking,220);
});
function showUnavailableSource(key){
 if(eldoraSourceHasData[key])return;
 if(key==='pvp'){closePvpProfile();if(playerSearchInput){playerSearchInput.disabled=true;playerSearchInput.value='';}eldoraPvpRanking=[];document.getElementById('pvp-ranking').replaceChildren(emptyRow('Ranking PvP indisponível. Tentaremos novamente em 1 minuto.'));document.getElementById('stat-pvp').textContent='—';document.getElementById('featured-player').textContent='—';document.getElementById('featured-score').textContent='Ranking indisponível';document.getElementById('event-date').textContent='AGENDA INDISPONÍVEL';document.getElementById('event-title').textContent='Coliseu PvP';document.getElementById('event-description').textContent='Coliseu é PvP: jogador contra jogador. Não foi possível consultar o horário oficial do evento.';document.getElementById('event-format').textContent='—';document.getElementById('event-duration').textContent='—';document.getElementById('event-list').replaceChildren(emptyRow('Agenda indisponível. Tentaremos novamente em 1 minuto.'));}
 if(key==='clans'){eldoraSelectedClan=null;document.getElementById('clan-detail').hidden=true;document.getElementById('clan-directory-list').replaceChildren(emptyRow('Lista de clãs indisponível. Tentaremos novamente em 1 minuto.'));document.getElementById('stat-clans').textContent='—';}
 if(key==='war')document.getElementById('clan-war-ranking').replaceChildren(emptyRow('Ranking de guerra indisponível. Tentaremos novamente em 1 minuto.'));
}
async function refreshEldoraData(){
 if(!dataStatus||eldoraRefreshInProgress)return;
 eldoraRefreshInProgress=true;
 const endpoints=[
  ['pvp',()=>loadEldoraEndpoint('/pvp/coliseu/status')],
  ['clans',()=>loadEldoraEndpoint('/clan/listar')],
  ['war',()=>loadEldoraEndpoint('/clan/guerra/ranking')]
 ];
 const results=await Promise.allSettled(endpoints.map(([,load])=>load()));
 let good=0;
 const failedSources=[];
 results.forEach((result,index)=>{
  if(result.status!=='fulfilled'){const key=endpoints[index][0];failedSources.push(key);showUnavailableSource(key);return;}
  try{
   const key=endpoints[index][0];
   if(key==='pvp'){renderPvpRanking(result.value);renderColiseu(result.value);}
   if(key==='clans')renderClans(result.value);
   if(key==='war')renderClanWar(result.value);
   eldoraSourceHasData[key]=true;good++;
  }catch(error){const key=endpoints[index][0];failedSources.push(key);showUnavailableSource(key);console.warn(`Dados de ${key} inválidos`,error);}
 });
 if(good>0)eldoraReceivedData=true;
 const updated=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(new Date());
 dataStatus.dataset.state=good===3?'live':good===0?(eldoraReceivedData?'stale':'offline'):'partial';
 const marker=dataStatus.querySelector('span[aria-hidden="true"]');
 dataStatus.replaceChildren(marker||document.createElement('span'),document.createTextNode(good===3?` Dados ao vivo · atualizado às ${updated}`:good===0?(eldoraReceivedData?` API indisponível · último dado real recebido às ${updated}`:' API indisponível · nenhum dado real carregado'): `Dados parciais · ${failedSources.map((key)=>({pvp:'PvP',clans:'clãs',war:'guerra de clãs'})[key]).join(', ')} não carregado`));
 if(marker)marker.textContent='◇';
 const updatedLabel=document.getElementById('hub-updated');
 updatedLabel.textContent=good===3?`Atualizado às ${updated} · horário de Brasília`:eldoraReceivedData?`Última tentativa às ${updated} · mantendo os dados recebidos`: `Última tentativa às ${updated} · horário de Brasília`;
 const eventNote=document.getElementById('event-footnote');
 eventNote.textContent=results[0].status==='fulfilled'?'Horário recebido da API do jogo. Abra o jogo para conferir regras e participação.':eldoraSourceHasData.pvp?'Último horário oficial recebido; tentando atualizar.':'Sem conexão com a agenda oficial. Tentaremos novamente em 1 minuto.';
 eldoraRefreshInProgress=false;
}
refreshEldoraData();
window.setInterval(refreshEldoraData,60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshEldoraData();});

// A Invasão Sombria usa somente os endpoints públicos de eventos já existentes no jogo.
const invasionBannerFallback='https://raw.githubusercontent.com/Eldorabotpy/static-img/main/assets/banners/Portal%20Sombrio.png';
let invasionRefreshInProgress=false;
let invasionEventLastId='';
function invasionStateLabel(state){return ({active:'EM ANDAMENTO',scheduled:'PROGRAMADO',ended:'ENCERRADO',cancelled:'CANCELADO'})[state]||'ESTADO NÃO INFORMADO';}
function renderInvasionParticipants(data){
 const list=document.getElementById('invasion-live-participant-list');
 if(!list)return;
 const entries=Array.isArray(data?.entries)?data.entries.slice(0,5):[];
 if(!entries.length){list.replaceChildren(Object.assign(document.createElement('li'),{textContent:'Ainda não há contribuições no ranking.'}));return;}
 list.replaceChildren(...entries.map((entry,index)=>{
  const row=document.createElement('li');
  const rank=document.createElement('small');rank.textContent=`#${entry.rank||index+1}`;
  const name=document.createElement('span');name.textContent=apiText(entry.name,'Aventureiro');
  const score=document.createElement('small');score.textContent=`${formatInt(entry.points)} pts`;
  row.append(rank,name,score);return row;
 }));
}
function renderInvasionEvent(event,participants){
 const title=document.getElementById('invasion-live-title');
 const description=document.getElementById('invasion-live-description');
 const badge=document.getElementById('invasion-live-badge');
 const state=document.getElementById('invasion-live-state');
 const deadline=document.getElementById('invasion-live-deadline');
 if(title)title.textContent=apiText(event.title,'A Invasão Sombria');
 if(description)description.textContent=apiText(event.description,'Descrição não informada pela API do jogo.');
 if(badge)badge.textContent=`EVENTO · ${invasionStateLabel(event.state)}`;
 if(state)state.textContent=invasionStateLabel(event.state);
 const endDate=new Date(event.ends_at||'');
 if(deadline){
  deadline.textContent=Number.isNaN(endDate.getTime())?'Prazo não informado pela API':new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(endDate);
 }
 const banner=document.getElementById('invasion-live-banner');
 if(banner){
  banner.onerror=()=>{banner.onerror=null;banner.src=invasionBannerFallback;};
  const safeBanner=typeof event.banner==='string'&&/^https:\/\//i.test(event.banner)?event.banner:invasionBannerFallback;
  if(banner.src!==safeBanner)banner.src=safeBanner;
 }
 const participantCount=document.getElementById('invasion-live-participant-count');
 const count=event.participant_count??participants?.total;
 if(participantCount)participantCount.textContent=count===undefined||count===null?'—':formatInt(count);
 const goal=Number(event.global_goal),points=Number(event.global_points);
 const progressWrap=document.getElementById('invasion-live-progress-wrap');
 const progress=document.getElementById('invasion-live-progress');
 const progressText=document.getElementById('invasion-live-progress-text');
 const fill=document.getElementById('invasion-live-progress-fill');
 if(progressWrap&&progress&&progressText&&fill&&Number.isFinite(goal)&&goal>0&&Number.isFinite(points)){
  const percent=Math.min(100,Math.max(0,(points/goal)*100));
  progressWrap.hidden=false;
  progress.setAttribute('aria-valuenow',String(Math.round(percent)));
  progress.setAttribute('aria-valuetext',`${formatInt(points)} de ${formatInt(goal)} pontos, ${Math.round(percent)} por cento`);
  progressText.textContent=`${formatInt(points)} / ${formatInt(goal)} pts · ${Math.round(percent)}%`;
  fill.style.width=`${percent}%`;
 }else if(progressWrap){progressWrap.hidden=true;}
 renderInvasionParticipants(participants);
}
async function refreshInvasionEvent(){
 if(invasionRefreshInProgress)return;
 const stateLabel=document.getElementById('invasion-live-state');
 const participantList=document.getElementById('invasion-live-participant-list');
 invasionRefreshInProgress=true;
 try{
  const response=await loadEldoraEndpoint('/eventos');
  const events=Array.isArray(response.events)?response.events:[];
  const matches=events.filter((event)=>String(event.event_key||'').toLocaleLowerCase('pt-BR').startsWith('invasao-sombria-')||String(event.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').includes('invasao sombria'));
  const event=matches.find((item)=>item.state==='active')||matches.find((item)=>item.state==='scheduled');
  if(!event||!/^[a-f\d]{24}$/i.test(String(event.id||''))){
   invasionEventLastId='';
   document.getElementById('invasion-live-title').textContent='A Invasão Sombria';
   document.getElementById('invasion-live-description').textContent='A API oficial não retornou uma ocorrência ativa ou programada agora.';
   document.getElementById('invasion-live-badge').textContent='AGENDA OFICIAL';
   if(stateLabel)stateLabel.textContent='SEM EVENTO DISPONÍVEL';
   document.getElementById('invasion-live-deadline').textContent='—';
   document.getElementById('invasion-live-participant-count').textContent='—';
   document.getElementById('invasion-live-progress-wrap').hidden=true;
   renderInvasionParticipants(null);
   return;
  }
  const [detailResult,rankingResult]=await Promise.allSettled([
   loadEldoraEndpoint(`/eventos/${encodeURIComponent(event.id)}`),
   loadEldoraEndpoint(`/eventos/${encodeURIComponent(event.id)}/ranking?page=1`),
  ]);
  const officialEvent=detailResult.status==='fulfilled'&&detailResult.value.event?detailResult.value.event:event;
  const participants=rankingResult.status==='fulfilled'?rankingResult.value:null;
  invasionEventLastId=event.id;
  renderInvasionEvent(officialEvent,participants);
  if(rankingResult.status==='rejected'&&participantList)participantList.replaceChildren(Object.assign(document.createElement('li'),{textContent:'Lista de participantes indisponível no momento.'}));
 }catch(error){
  console.warn('Não foi possível atualizar A Invasão Sombria.',error);
  if(stateLabel)stateLabel.textContent=invasionEventLastId?'DADOS ANTERIORES · ATUALIZAÇÃO PENDENTE':'API INDISPONÍVEL';
  if(!invasionEventLastId){
   document.getElementById('invasion-live-badge').textContent='API INDISPONÍVEL';
   document.getElementById('invasion-live-description').textContent='Não foi possível consultar os dados oficiais do evento. A página tentará novamente em breve.';
   document.getElementById('invasion-live-deadline').textContent='Indisponível no momento';
   document.getElementById('invasion-live-participant-count').textContent='—';
   document.getElementById('invasion-live-progress-wrap').hidden=true;
   if(participantList)participantList.replaceChildren(Object.assign(document.createElement('li'),{textContent:'Não foi possível consultar os participantes.'}));
  }
 }finally{invasionRefreshInProgress=false;}
}
refreshInvasionEvent();
window.setInterval(refreshInvasionEvent,60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshInvasionEvent();});

// Play the cinematic hero only when motion is allowed and the viewport is desktop-sized.
const heroMotionVideo = document.querySelector('.hero-video');
if (heroMotionVideo) {
 const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
 const mobileHeroQuery = window.matchMedia('(max-width: 760px)');
 const syncHeroMotion = () => {
  if (reduceMotionQuery.matches || mobileHeroQuery.matches) {
   heroMotionVideo.pause();
   heroMotionVideo.classList.remove('is-playing');
   return;
  }
  if (heroMotionVideo.readyState === 0) heroMotionVideo.load();
  heroMotionVideo.play().then(() => heroMotionVideo.classList.add('is-playing')).catch(() => {});
 };
 syncHeroMotion();
 reduceMotionQuery.addEventListener('change', syncHeroMotion);
 mobileHeroQuery.addEventListener('change', syncHeroMotion);
}

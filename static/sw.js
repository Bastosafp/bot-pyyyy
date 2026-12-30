// Service worker do Mundo de Eldora: guarda no aparelho os arquivos do jogo (imagens, códigos, modelos 3D e letras).
// Contas, API, socket.io, pagamentos, páginas e mapas do Tiled (.tmj) nunca passam por aqui: vão direto para a rede.
// Para jogar fora tudo o que os aparelhos guardaram, mude o número de CACHE_ARQUIVOS.
const CACHE_OFFLINE = 'eldora-offline-v1';
const CACHE_ARQUIVOS = 'eldora-arquivos-v1';
const PAGINA_OFFLINE = '/static/offline.html';
const CONFERIR = 6 * 3600 * 1000; // depois disso, usa o guardado e confere em segundo plano se mudou
const GUARDADO_EM = 'x-eldora-guardado';

const FIGURA = /\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf)$/i;
const DE_FORA = { 'raw.githubusercontent.com': FIGURA, 'cdnjs.cloudflare.com': /\.(js|css)$/i, 'fonts.gstatic.com': /./ };

// Endereço com que o arquivo é guardado, ou null se ele não deve ser guardado.
function chaveDe(req, origem) {
    if (req.method !== 'GET' || req.mode === 'navigate' || req.headers.has('range')) return null;
    const url = new URL(req.url);
    if (url.origin !== origem) {
        const regra = DE_FORA[url.hostname];
        return regra && regra.test(url.pathname) ? url.origin + url.pathname : null; // o ?v= de lá é só a hora
    }
    if (!url.pathname.startsWith('/static/') || url.pathname.startsWith('/static/downloads/')) return null;
    if (FIGURA.test(url.pathname)) return url.href;
    // código e modelo: só com versão no endereço, senão uma atualização demoraria a chegar
    return /\.(js|css|json)$/i.test(url.pathname) && url.searchParams.has('v') && !/^\d{13}$/.test(url.searchParams.get('v')) ? url.href : null;
}

async function baixar(chave, req) {
    // de fora, pede com permissão de leitura (cors): resposta fechada ocuparia muito mais espaço
    const resposta = await (new URL(chave).origin === self.location.origin ? fetch(req) : fetch(chave, { mode: 'cors', credentials: 'omit' }));
    if (resposta.status !== 200) return resposta;
    guardar(chave, resposta.clone()).catch(() => {}); // sem espaço no aparelho: o jogo segue sem guardar
    return resposta;
}

async function guardar(chave, resposta) {
    const cabecalhos = new Headers({ 'content-type': resposta.headers.get('content-type') || '', [GUARDADO_EM]: String(Date.now()) });
    const corpo = await resposta.blob(), cache = await caches.open(CACHE_ARQUIVOS);
    if (new URL(chave).search) { // versão nova no lugar da antiga
        for (const velho of await cache.keys(chave, { ignoreSearch: true })) if (velho.url !== chave) await cache.delete(velho);
    }
    await cache.put(chave, new Response(corpo, { headers: cabecalhos }));
}

async function atender(evento, chave) {
    const guardado = await caches.open(CACHE_ARQUIVOS).then((c) => c.match(chave)).catch(() => null);
    if (!guardado) return baixar(chave, evento.request).catch(() => fetch(evento.request));
    if (Date.now() - Number(guardado.headers.get(GUARDADO_EM)) > CONFERIR) {
        evento.waitUntil(baixar(chave, evento.request).catch(() => {}));
    }
    return guardado;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { chaveDe };
else {
    self.addEventListener('install', (evento) => {
        evento.waitUntil(
            caches.open(CACHE_OFFLINE)
                .then((cache) => cache.add(new Request(PAGINA_OFFLINE, { cache: 'reload' })))
                .then(() => self.skipWaiting())
        );
    });

    self.addEventListener('activate', (evento) => {
        evento.waitUntil(
            caches.keys()
                .then((chaves) => Promise.all(chaves.filter((c) => c !== CACHE_OFFLINE && c !== CACHE_ARQUIVOS).map((c) => caches.delete(c))))
                .then(() => self.clients.claim())
        );
    });

    self.addEventListener('fetch', (evento) => {
        const req = evento.request;
        const chave = chaveDe(req, self.location.origin);
        if (chave) { evento.respondWith(atender(evento, chave)); return; }
        // Abertura de páginas: sem internet, mostra o aviso. Todo o resto segue normalmente para a rede.
        if (req.mode !== 'navigate' || req.method !== 'GET') return;
        evento.respondWith(fetch(req).catch(() => caches.match(PAGINA_OFFLINE)));
    });
}

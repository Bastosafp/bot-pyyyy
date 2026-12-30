// Confere o que o service worker guarda no aparelho e, principalmente, o que ele não pode guardar.
const assert = require('assert'), { chaveDe } = require('../static/sw.js');
const J = 'https://jogo.test', G = 'https://raw.githubusercontent.com/x/main/a.png';
const de = (u, extra = {}) => chaveDe({ method: 'GET', mode: 'cors', headers: new Map(), url: u.startsWith('/') ? J + u : u, ...extra }, J);
for (const u of ['/api/auth/status', '/perfil/1', '/login', '/socket.io/?EIO=4', '/api/loja/foto.png', '/static/regions/pico_grifo.tmj', '/static/js/mapa.js', '/static/js/mapa.js?v=1798639734542',
    '/static/capital3d/index.html?v=14', '/static/downloads/a.png', 'https://telegram.org/js/telegram-web-app.js', 'https://raw.githubusercontent.com/x/main/m.mp3', 'https://outro.test/a.png']) assert.strictEqual(de(u), null, u);
for (const u of ['/static/js/mapa.js?v=10030', '/static/capital3d/motor.js?v=8', '/static/images/ui/a.png', '/static/images/ui/a.png?v=2']) assert.strictEqual(de(u), J + u, u);
assert.strictEqual(de(G + '?v=1798639734542'), G);
assert.strictEqual(de('/static/a.png', { method: 'POST' }), null);
assert.strictEqual(de('/static/a.png', { mode: 'navigate' }), null);
assert.strictEqual(de('/static/a.png', { headers: new Map([['range', 'bytes=0-']]) }), null);
console.log('OK: guarda só arquivos do jogo; conta, API, mapas, páginas e sons vão direto para a rede.');

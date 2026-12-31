// Voz, montagem e publicação (31/12/2026): cada peça usa o que é do robô que a chamou, e nada de outro canal.
// Sem internet: o "buscar" e o fetch são simulados.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');

const resposta = (j, s = 200, h = {}) => new Response(JSON.stringify(j), { status: s, headers: h });
// um comum.js de mentira, que anota os pedidos
function robo(responder) {
  const pedidos = [];
  return { pedidos, RAIZ: os.tmpdir(), log() {}, dormir: async () => {}, segredo: n => 'valor-' + n, lerConfig: () => ({}),
    buscar: async (url, o = {}) => { pedidos.push({ url: String(url), o }); return responder(String(url), o); } };
}
const arquivo = () => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')), 'v.mp4'); fs.writeFileSync(f, 'video'); return f; };

test('buffer: usa o nome, o endereço e o segredo do robô que chamou', async () => {
  const c = robo(url => (url.includes('/robo/midia') ? resposta({ ok: true }) : resposta({ data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'p1' } } } })));
  const b = require('../buffer')(c, { agente: 'robo-x', workerUrl: 'X_URL_TESTE', workerSegredo: 'X_SEGREDO', categoria: '17' });
  process.env.X_URL_TESTE = 'https://x.teste/';
  try { assert.strictEqual(await b.linkPublico(arquivo(), 'a.mp4'), 'https://x.teste/midia/a.mp4'); } finally { delete process.env.X_URL_TESTE; }
  assert.strictEqual(c.pedidos[0].o.headers.authorization, 'Bearer valor-X_SEGREDO');
  assert.strictEqual((await b.criarPost({ canalId: 'c', servico: 'youtube', texto: 't', titulo: 'x', videoUrl: 'u' })).id, 'p1');
  assert.strictEqual(c.pedidos[1].o.headers['user-agent'], 'robo-x');
  assert.strictEqual(JSON.parse(c.pedidos[1].o.body).variables.input.metadata.youtube.categoryId, '17');
});

test('a marcação oficial de IA vai sempre no TikTok e no YouTube', () => {
  const b = require('../buffer')(robo(), { agente: 'x', workerUrl: 'X', workerSegredo: 'X', categoria: '25' });
  for (const servico of ['tiktok', 'youtube']) assert.strictEqual(b.montarEntrada({ servico, titulo: 'x' }).metadata[servico].isAiGenerated, true);
  assert.strictEqual(require('../youtube_envio')({ categoria: '25', canal: 'x' }).metadados({ titulo: 'x' }).status.containsSyntheticMedia, true);
});

test('youtube: sem o nome do canal a peça nem carrega, e canal errado não recebe nada', async () => {
  assert.throws(() => require('../youtube_envio')({ categoria: '25' }), /trava/);
  const y = require('../youtube_envio')({ categoria: '25', canal: 'giro60' });
  assert.ok(y.canalCerto('Giro 60', 'giro60') && !y.canalCerto('VARzeiro', 'giro60'));
  const antes = global.fetch, urls = [];
  global.fetch = async url => { urls.push(String(url)); return String(url).includes('oauth2') ? resposta({ access_token: 'a' }) : resposta({ items: [{ snippet: { title: 'Outro canal' }, contentDetails: {} }] }); };
  try { await assert.rejects(y.publicar({ arquivo: arquivo(), titulo: 't' }), /nada foi enviado/); } finally { global.fetch = antes; }
  assert.ok(!urls.some(u => u.includes('/upload/')));
});

test('meta: envio direto recusado cai no link público do robô; post que já está no ar não repete', async () => {
  let noAr = [];
  const c = robo((url, o) => {
    if (/\/me\?/.test(url)) return resposta({ id: 'pg', instagram_business_account: { id: 'ig' } });
    if (url.includes('rupload')) return resposta({ debug_info: { message: 'Request processing failed' } }, 400);
    if (url.includes('media_publish')) return resposta({ id: 'pub' });
    if (url.includes('/ig/media')) return o.method === 'POST' ? resposta({ id: 'cont' }) : resposta({ data: noAr });
    return resposta({ status_code: 'FINISHED', permalink: 'L' });
  });
  const m = require('../meta')(c, { buffer: () => ({ linkPublico: async () => 'https://x.teste/v.mp4' }), legenda: p => 'legenda de ' + p.id });
  assert.strictEqual(m.legendaDaPauta({ id: 'G1' }), 'legenda de G1');
  assert.strictEqual((await m.publicarInstagram(arquivo(), 'oi')).id, 'pub');
  assert.ok(c.pedidos.some(p => String(p.o.body).includes('video_url=https%3A%2F%2Fx.teste%2Fv.mp4')));
  noAr = [{ id: 'velho', caption: 'oi', permalink: 'L' }]; const n = c.pedidos.length;
  assert.strictEqual((await m.publicarInstagram(arquivo(), 'oi')).repetido, true);
  assert.ok(!c.pedidos.slice(n).some(p => p.o.method === 'POST'));
});

test('voz: sem estilo no config vale o do robô; a cota gasta é anotada', async () => {
  const c = robo(() => resposta({ error: { message: 'x' } }, 400)), gasto = [];
  const v = require('../voz')(c, { cotas: { contar: (...a) => gasto.push(a), esgotou() {}, apelido: () => 'g', ehCotaDiariaGoogle: () => false }, estilo: 'ESTILO DO CANAL.' });
  await assert.rejects(v.gerarGemini([{ texto: 'oi' }], {}, os.tmpdir()), /HTTP 400/);
  assert.match(JSON.parse(c.pedidos[0].o.body).contents[0].parts[0].text, /^ESTILO DO CANAL\. Leia exatamente/);
  assert.strictEqual(gasto.length, 0, 'pedido recusado não conta');
  assert.deepStrictEqual(v.escolherCortes([{ inicio: 4.8, fim: 5.4 }], 10, [50, 50]), [5.1]);
});

test('vídeo: a trilha vem do robô e as pontas não escurecem', () => {
  const v = require('../video')({ tela: { LARGURA: 1080, ALTURA: 1920 }, trilhas: () => ({ PASTA: 'p', lerCatalogo: () => [], ultimasUsadas: () => [], sortearTrilha: () => ({ arquivo: 'a.mp3' }) }) });
  assert.strictEqual(v.acharTrilha().caminho, path.join('p', 'a.mp3'));
  assert.doesNotMatch(v.filtroImagem(), /fade/);
});

// ---------------- o que veio do E Você? e do Sabia Não (31/12/2026)
const cotas = { contar() {}, esgotou() {}, apelido: () => 'g', ehCotaDiariaGoogle: () => false };

test('voz: cada lado do debate sai com a sua voz, na ordem das falas', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'lados-'));
  const c = robo(() => resposta({ error: { message: 'x' } }, 400));
  const v = require('../voz')(c, { cotas, estilo: 'E.' });
  const blocos = [{ texto: 'abre' }, { texto: 'defende', voz: 'a' }, { texto: 'critica', voz: 'b' }, { texto: 'fecha' }];
  assert.deepStrictEqual([...v.gruposDeVoz(blocos)], [['narradora', [0, 3]], ['a', [1]], ['b', [2]]]);
  await assert.rejects(v.gerarGemini([blocos[1]], {}, pasta, 'Charon', { aparar: true }), /HTTP 400/);
  assert.match(c.pedidos[0].o.body, /Charon/);
});

test('voz: modelo novo do Gemini recebe o jeito de falar à parte; o atual continua igual', () => {
  const v = require('../voz')(robo(), { cotas, estilo: 'ESTILO.' });
  assert.deepStrictEqual(v.partesGemini([{ texto: 'oi' }], {}, 'gemini-3.1-flash-tts-preview'), [{ text: 'ESTILO. Leia exatamente o texto abaixo, sem acrescentar nem tirar palavras:\n\noi' }]);
  assert.deepStrictEqual(v.partesGemini([{ texto: 'oi' }], {}, 'gemini-3.8-flash-tts'), [{ text: 'oi', speech_metadata: { style: 'ESTILO.' } }]);
  assert.strictEqual(v.fatorAceleracao(40, 50), 1);
  assert.strictEqual(v.fatorAceleracao(100, 50), 1.2, 'nunca passa de 20% mais rápido');
});

test('meta: no Sabia Não, o arquivo recusado devolve o erro com o motivo, sem usar o link público', async () => {
  const c = robo((url, o) => {
    if (/\/me\?/.test(url)) return resposta({ id: 'pg', instagram_business_account: { id: 'ig' } });
    if (url.includes('rupload')) return resposta({ debug_info: { type: 'ProcessingFailedError', message: 'Request processing failed', retriable: false } }, 400);
    if (url.includes('media_publish')) return resposta({ id: 'pub' });
    if (url.includes('/ig/media')) return o.method === 'POST' ? resposta({ id: 'cont' }) : resposta({ data: [] });
    return resposta({ status_code: 'FINISHED', status: 'motivo', permalink: 'L' });
  });
  const m = require('../meta')(c, { buffer: () => assert.fail('não era para usar o link público'), legenda: () => '', planoB: 'facebook' });
  await assert.rejects(m.publicarInstagram(arquivo(), 'oi'), /ProcessingFailedError, sem repetição, HTTP 400\) · contêiner: motivo/);
  assert.strictEqual((await m.publicarInstagramPorLink('https://f.teste/v.mp4', 'oi')).id, 'pub');
});

test('buffer: campos a mais do YouTube e título de reserva são só de quem pede; conta com ou sem @ é a mesma', () => {
  const base = { agente: 'x', workerUrl: 'X', workerSegredo: 'X', categoria: '27' };
  const simples = require('../buffer')(robo(), base), extra = require('../buffer')(robo(), { ...base, youtubeExtra: { privacy: 'public' }, tituloPadrao: 'Sabia Não?' });
  assert.ok(!('privacy' in simples.montarEntrada({ servico: 'youtube', titulo: 'a' }).metadata.youtube));
  const y = extra.montarEntrada({ servico: 'youtube', titulo: '' }).metadata.youtube;
  assert.deepStrictEqual([y.privacy, y.title, y.isAiGenerated], ['public', 'Sabia Não?', true]);
  assert.ok(simples.mesmaConta({ service: 'tiktok', name: 'canalevoce' }, 'tiktok', '@CanalEVoce') && !simples.mesmaConta({ service: 'tiktok', name: '' }, 'tiktok', ''));
});

test('youtube: acento e espaço no nome do canal não atrapalham a trava', () => {
  const y = require('../youtube_envio')({ categoria: '25', canal: 'e voce' });
  assert.ok(y.canalCerto('E Você?', 'e voce') && y.canalCerto('Canal Sabia Não', 'sabia') && !y.canalCerto('Giro 60', 'e voce'));
});

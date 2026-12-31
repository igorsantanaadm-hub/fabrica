// Reservas de voz e de busca (31/12/2026). Internet e FFmpeg de mentira: nada é gasto.
const test = require('node:test');
const assert = require('node:assert');

const cotas = { contar() {}, esgotou() {}, apelido: () => 'g', ehCotaDiariaGoogle: () => false };
const robo = responder => { const c = { RAIZ: __dirname, avisos: [], pedidos: [], log: (...a) => c.avisos.push(a.join(' ')), dormir: async () => {}, segredo: () => 'x',
  buscar: async (url, o) => { c.pedidos.push({ url, corpo: JSON.parse(o.body) }); return responder(url, o); } }; return c; };
const resposta = (j, status = 200) => ({ ok: status < 300, status, text: async () => typeof j === 'string' ? j : JSON.stringify(j), json: async () => j });
const RESERVAS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
const blocos = [{ texto: 'uma frase de teste com oito palavras aqui' }];

test('voz: a fila vai do principal às reservas, sem repetir; sem reservas, fica como sempre foi', () => {
  const v = require('../voz')(robo(), { cotas, estilo: 'E.', reservas: RESERVAS });
  assert.deepStrictEqual(v.modelosDeVoz({}), ['gemini-3.1-flash-tts-preview'].concat(RESERVAS));
  assert.deepStrictEqual(v.modelosDeVoz({ voz_gemini_modelo: RESERVAS[0] }), RESERVAS);
  assert.deepStrictEqual(v.modelosDeVoz({ voz_gemini_reservas: [] }), ['gemini-3.1-flash-tts-preview']);
  assert.deepStrictEqual(require('../voz')(robo(), { cotas, estilo: 'E.' }).modelosDeVoz({}), ['gemini-3.1-flash-tts-preview']);
});

test('voz: principal sem cota passa para a reserva e conta o motivo; todas falhando, sobe o erro da principal', async () => {
  const v = require('../voz')(robo(), { cotas, estilo: 'E.', reservas: RESERVAS });
  const usados = [];
  const grava = falham => async k => { usados.push(k.voz_gemini_modelo); if (falham.includes(k.voz_gemini_modelo)) throw new Error('sem cota ' + k.voz_gemini_modelo); return [{ duracao: 3 }]; };
  assert.strictEqual((await v.filaGemini(blocos, {}, grava([]))).nota, '');
  assert.deepStrictEqual(usados.splice(0), ['gemini-3.1-flash-tts-preview'], 'deu certo: não gasta as reservas');
  const r = await v.filaGemini(blocos, {}, grava(['gemini-3.1-flash-tts-preview']));
  assert.match(r.nota, /reserva gemini-3\.8-flash-tts: sem cota gemini-3\.1/);
  await assert.rejects(v.filaGemini(blocos, {}, grava(['gemini-3.1-flash-tts-preview'].concat(RESERVAS))), /sem cota gemini-3\.1/);
});

test('voz: reserva que leu a instrução em voz alta (áudio longo demais) é reprovada e passa para a próxima', async () => {
  const v = require('../voz')(robo(), { cotas, estilo: 'E.', reservas: RESERVAS });
  const r = await v.filaGemini(blocos, {}, async k => { if (/3\.1/.test(k.voz_gemini_modelo)) throw new Error('caiu'); return [{ duracao: /lite/.test(k.voz_gemini_modelo) ? 4 : 33 }]; });
  assert.match(r.nota, /flash-lite-tts/);
});

test('busca: a reserva só entra quando a principal falha', async () => {
  const c = robo(() => assert.fail('não era para buscar'));
  const j = await require('../busca')(c).comReserva({ consulta: 'x' }, async () => ({ results: [] }));
  assert.deepStrictEqual(j, { results: [] }, 'vazio não é falha');
});

test('busca: Parallel responde no formato da Tavily, sem notícia velha nem site de fora', async () => {
  const hoje = new Date().toISOString();
  const achados = [{ url: 'https://www12.senado.leg.br/a', title: 'A', publish_date: hoje, excerpts: ['um', 'dois'] },
    { url: 'https://senado.leg.br/velha', title: 'V', publish_date: '2020-01-01', excerpts: [] }, { url: 'https://senado.leg.br/semdata', title: 'S', excerpts: [] },
    { url: 'https://outro.com/b', title: 'B', publish_date: hoje, excerpts: [] }];
  const c = robo(() => resposta('event: message\ndata: ' + JSON.stringify({ result: { structuredContent: { results: achados } } }) + '\n'));
  const j = await require('../busca')(c).comReserva({ consulta: 'x', dias: 2, dominios: ['senado.leg.br'] }, async () => { throw new Error('Tavily: HTTP 432'); });
  assert.deepStrictEqual(j.results.map(x => x.title), ['A']);
  assert.deepStrictEqual([j.reserva, j.results[0].raw_content, j.results[0].published_date], ['Parallel', 'um\ndois', hoje]);
});

test('busca: Parallel fora do ar passa para o You.com; Firecrawl sem chave nem é chamado; tudo fora = erro da principal', async () => {
  const antes = process.env.FIRECRAWL_API_KEY; delete process.env.FIRECRAWL_API_KEY;
  try {
    const c = robo(url => /parallel/.test(url) ? resposta('fora', 503) : resposta({ result: { structuredContent: { results: { web: [{ url: 'https://a.com', title: 'T', description: 'd', snippets: ['s'] }] } } } }));
    const j = await require('../busca')(c).comReserva({ consulta: 'x' }, async () => { throw new Error('Tavily'); });
    assert.deepStrictEqual([j.reserva, j.results[0].content], ['You.com', 'd\ns']);
    const c2 = robo(() => resposta('fora', 503));
    await assert.rejects(require('../busca')(c2).comReserva({ consulta: 'x' }, async () => { throw new Error('Tavily: HTTP 432'); }), /Tavily: HTTP 432/);
    assert.ok(!c2.pedidos.some(p => /firecrawl/.test(p.url)));
  } finally { if (antes !== undefined) process.env.FIRECRAWL_API_KEY = antes; }
});

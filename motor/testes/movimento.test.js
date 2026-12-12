// 🧪 Testes do item "movimento mínimo" (nenhum trecho parado por 5 s ou mais). Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { momentosDeMudanca, batidasDeMovimento, montarProjeto, carregarCanal } = require('../producao');
const { trechosParados, mudouVisivel, conferirProjeto, PARADO_MAX } = require('../conferir');

test('o limite é de 5 s parados', () => assert.strictEqual(PARADO_MAX, 5));

test('momentos de mudança: animação curta conta; zoom lento da cena inteira não', () => {
  const js = [
    "tl.fromTo('#a',{opacity:0},{opacity:1,duration:0.45},10.00);",
    "tl.fromTo('#g',{scale:1},{scale:1.06,duration:20.00,ease:'none'},10.00);",   // câmera lenta: não conta
    "tl.to('#r',{keyframes:[{x:1,duration:2},{x:2,duration:3}]},11.00);"
  ].join('\n');
  assert.deepStrictEqual(momentosDeMudanca(js, 10, 20), [10, 10, 10.45, 11, 13, 16, 30]);
});

test('batidas: buraco de 14 s ganha batidas a cada 3,5 s; buraco de 3 s não ganha nenhuma', () => {
  assert.deepStrictEqual([...batidasDeMovimento([16, 30])], [19.5, 23, 26.5]);
  assert.deepStrictEqual([...batidasDeMovimento([0, 3, 6])], []);
});

test('detector: só um zoom imperceptível = parado; algo que entra = mudança', () => {
  const el = (x, w, op = 1) => [op, x, 100, w, 50, 'texto', 'cor', ''];
  const estados = [];
  for (let i = 0; i <= 16; i++) estados.push({ t: i * 0.5, cena: 'c1', els: [el(100 + i * 0.3, 400)] });   // anda 0,3 px a cada 0,5 s
  assert.deepStrictEqual(trechosParados(estados), [{ de: 0, ate: 8, cena: 'c1' }]);
  assert.ok(mudouVisivel([el(100, 400), null], [el(100, 400), el(50, 50)]), 'elemento novo é mudança');
  assert.ok(!mudouVisivel([el(100, 400)], [el(105, 400)]), '5 px não é mudança visível');
});

// Monta um projeto com uma cena de número segurada por 20 s (o caso dos "cartões parados" dos outros robôs)
function projetoParado(dir, formato) {
  fs.writeFileSync(path.join(dir, 'audio.m4a'), '');
  const fala = 'Foram cinquenta e quatro dias no mar até Salvador';
  const ws = fala.split(' ');
  const palavras = ws.map((p, i) => ({ p, ini: 0.6 + i * 0.35, fim: 0.9 + i * 0.35 }));
  const cena = { id: 'numero', tipo: 'numero', fala, min_segundos: 20, dados: { valor: 54, rotulo: 'dias de viagem', quando: 'cinquenta' } };
  const linha = { cenas: [{ cena, ini: 0, dur: 20, fala: { ini: 0.6, fim: palavras[palavras.length - 1].fim }, palavras }], total: 20 };
  const pasta = path.join(dir, formato.replace(':', 'x'));
  montarProjeto({ versao: 1, id: 'teste-parado', canal: 'historia', cenas: [cena] }, carregarCanal('historia'), linha, formato, pasta, dir);
  return pasta;
}

for (const formato of ['16:9', '9:16']) {
  test(`cena de 20 s (${formato}): o motor põe batidas e a conferência não acha trecho parado`, { timeout: 120000 }, async () => {
    const pasta = projetoParado(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-mov-')), formato);
    assert.match(fs.readFileSync(path.join(pasta, 'index.html'), 'utf8'), /class="reflexo"/);
    const r = await conferirProjeto(pasta, formato, { imprimir: false });
    const mov = r.find(x => /movimento/.test(x.nome));
    assert.ok(mov.ok, 'trechos parados: ' + JSON.stringify(mov.problemas));
  });
}

test('a conferência reprova a mesma cena sem as batidas', { timeout: 120000 }, async () => {
  const pasta = projetoParado(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-mov-')), '16:9');
  const html = path.join(pasta, 'index.html');
  fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/^tl\.fromTo\('#[^']*-rf\d+'.*$/gm, ''));   // tira os reflexos
  const mov = (await conferirProjeto(pasta, '16:9', { imprimir: false })).find(x => /movimento/.test(x.nome));
  assert.strictEqual(mov.ok, false);
  assert.ok(mov.problemas[0].ate - mov.problemas[0].de >= 10, 'achou o trecho longo parado');
});

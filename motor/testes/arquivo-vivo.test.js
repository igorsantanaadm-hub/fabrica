// 🧪 Testes do kit do Arquivo Vivo junto com as proteções do motor (quadro 0, fim, movimento, área segura). Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { montarProjeto, carregarCanal, linhaDoTempo, validarFicha } = require('../producao');
const { conferirProjeto } = require('../conferir');
const { escolherCortes, agrupar } = require('../voz');
const { tituloCommons } = require('../acervo');

// vinheta e encerramento (mudos) com cenas faladas no meio, sem narrar de verdade
const FICHA = { versao: 1, id: 'teste-av', canal: 'historia', documento: 1, cenas: [
  { id: 'vinheta', tipo: 'abertura', min_segundos: 2.8 },
  { id: 'ano', tipo: 'titulo', fala: 'Em mil oitocentos e oito a corte chegou', dados: { sobretitulo: '1808', titulo: 'A corte que fugiu para o Brasil' } },
  { id: 'datas', tipo: 'linha_do_tempo', fala: 'Partiu em mil oitocentos e sete e chegou em mil oitocentos e oito', dados: { eventos: [{ data: '1807', texto: 'a partida', quando: 'partiu' }, { data: '1808', texto: 'a chegada', quando: 'chegou' }] } },
  { id: 'fim', tipo: 'encerramento', min_segundos: 8 }] };

function montar(formato, ficha = FICHA) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-av-'));
  fs.writeFileSync(path.join(dir, 'audio.m4a'), '');
  const vozes = ficha.cenas.map(c => {
    if (!c.fala) return null;
    const palavras = c.fala.split(' ').map((p, i) => ({ p, ini: i * 0.35, fim: i * 0.35 + 0.3 }));
    return { arquivo: 'x', segundos: palavras.length * 0.35, palavras };
  });
  const pasta = path.join(dir, formato.replace(':', 'x'));
  montarProjeto(ficha, carregarCanal('historia'), linhaDoTempo(ficha, vozes), formato, pasta, dir);
  return { pasta, html: fs.readFileSync(path.join(pasta, 'index.html'), 'utf8') };
}

test('cena muda: passa com min_segundos e é barrada sem ele', () => {
  const { tipos } = carregarCanal('historia');
  assert.doesNotThrow(() => validarFicha(FICHA, tipos));
  assert.throws(() => validarFicha({ ...FICHA, cenas: [{ id: 'v', tipo: 'abertura' }] }, tipos), /sem fala/);
});

test('a vinheta na abertura começa acesa; no meio do vídeo continua surgindo do preto', () => {
  const { html } = montar('16:9');
  assert.match(html, /tl\.set\('#c1-vinheta',\{opacity:1\}/);
  assert.doesNotMatch(html, /'#c1-vinheta-l0',\{opacity:0/);
  const meio = montar('16:9', { ...FICHA, cenas: [FICHA.cenas[1], FICHA.cenas[0], FICHA.cenas[3]] }).html;
  assert.match(meio, /'#c2-vinheta',\{opacity:0\}/);
});

test('o encerramento não escurece no fim do vídeo', () => {
  for (const f of ['16:9', '9:16']) assert.doesNotMatch(montar(f).html, /tl\.to\('#c4-fim',\{opacity:0/);
});

test('só Short numerado reserva a faixa da plaquinha', () => {
  const topo = html => Number(html.match(/\.centro\{[^}]*?top:(\d+)px/)[1]);
  assert.strictEqual(topo(montar('9:16').html) - topo(montar('9:16', { ...FICHA, documento: undefined }).html), 70);
  assert.doesNotMatch(montar('16:9').html, /id="av-placa"/);
});

for (const formato of ['16:9', '9:16'])
  test(`kit completo (${formato}) passa na área segura e no movimento mínimo`, { timeout: 120000 }, async () => {
    const r = await conferirProjeto(montar(formato).pasta, formato, { imprimir: false });
    r.forEach(x => assert.ok(x.ok, x.nome + ': ' + x.linhas.join(' | ')));
  });

test('voz do Gemini: corta no silêncio perto da divisa e divide texto longo em poucos pedidos', () => {
  assert.deepStrictEqual(escolherCortes([{ inicio: 4.8, fim: 5.4 }, { inicio: 8, fim: 8.3 }], 10, [50, 50]), [5.1]);
  assert.deepStrictEqual(agrupar(['a'.repeat(2000), 'b'.repeat(400), 'c'.repeat(400)]), [[0, 1], [2]]);
});

test('acervo: lê o nome do arquivo na origem do Wikimedia e recusa outra origem', () => {
  assert.strictEqual(tituloCommons('https://commons.wikimedia.org/wiki/File:Dom_Jo%C3%A3o.png'), 'File:Dom João.png');
  assert.strictEqual(tituloCommons('https://exemplo.com/a.png'), null);
});

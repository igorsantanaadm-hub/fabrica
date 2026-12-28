// 🧪 Testes das novidades visuais (marcas à mão, luz no corte, diagrama, ícone animado). Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { montarProjeto, carregarCanal, validarFicha } = require('../producao');
const { conferirProjeto, caminhoDoNavegador } = require('../conferir');
const N = require('../novidades');

const ARQ = path.join(__dirname, '../../canais/historia/pilotos/novidades-piloto.json');
const ficha = () => JSON.parse(fs.readFileSync(ARQ, 'utf8'));
// linha do tempo sem narração de verdade: 0,33 s por palavra
function linhaFalsa(f) {
  let t = 0;
  const cenas = f.cenas.map(cena => {
    const ini = t, palavras = cena.fala.split(' ').map((p, i) => ({ p, ini: ini + 0.6 + i * 0.33, fim: ini + 0.85 + i * 0.33 }));
    const fim = palavras[palavras.length - 1].fim; t = fim + 0.7;
    return { cena, ini, dur: t - ini, fala: { ini: ini + 0.6, fim }, palavras };
  });
  return { cenas, total: t };
}
function montar(f, formato) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-nov-'));
  fs.writeFileSync(path.join(dir, 'audio.m4a'), '');
  const pasta = path.join(dir, formato.replace(':', 'x')), linha = linhaFalsa(f);
  montarProjeto(f, carregarCanal('historia'), linha, formato, pasta, path.dirname(ARQ));
  return { pasta, linha, html: fs.readFileSync(path.join(pasta, 'index.html'), 'utf8') };
}
async function naPagina(pasta, fn) {
  const nav = await require('puppeteer-core').launch({ executablePath: caminhoDoNavegador(), headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const pag = await nav.newPage(), erros = [];
    pag.on('pageerror', e => erros.push(e.message));
    await pag.goto(require('url').pathToFileURL(path.join(pasta, 'index.html')).href, { waitUntil: 'load' });
    await pag.waitForFunction(() => !!(window.__timelines && window.__timelines.main), { polling: 100 });
    const r = await fn(pag);
    assert.deepStrictEqual(erros, [], 'erro de JavaScript na página');
    return r;
  } finally { await nav.close(); }
}

test('a ficha do piloto passa na validação', () => validarFicha(ficha()));

test('erros de ficha saem explicados', () => {
  const erro = muda => { const f = ficha(); muda(f.cenas); try { validarFicha(f); return ''; } catch (e) { return e.message; } };
  assert.match(erro(c => { c[1].transicao = 'fogos'; }), /transicao "fogos" não existe/);
  assert.match(erro(c => { c[1].dados.caixas.length = 1; }), /2 a 5 caixas/);
  assert.match(erro(c => { delete c[2].dados.lottie; }), /icone sem dados\.lottie/);
  assert.match(erro(c => { c[3].dados.marcas[0].palavra = 'rainha'; }), /não está no texto/);
  assert.match(erro(c => { c[3].dados.marcas[0].estilo = 'neon'; }), /estilo de marca "neon"/);
});

test('o traço à mão é sempre igual para a mesma palavra (render repetível)', () => {
  assert.strictEqual(N.desenhoDaMarca('x', 'colônia', 'circulo'), N.desenhoDaMarca('x', 'colônia', 'circulo'));
  assert.notStrictEqual(N.desenhoDaMarca('x', 'colônia', 'circulo'), N.desenhoDaMarca('x', 'império', 'circulo'));
});

test('quem não usa as novidades não carrega o Lottie nem a luz', () => {
  const f = ficha(); f.cenas = [f.cenas[0]];
  const { html, pasta } = montar(f, '16:9');
  assert.doesNotMatch(html, /lottie\.min\.js|class="luz"/);
  assert.ok(!fs.existsSync(path.join(pasta, 'assets/lottie.min.js')));
});

for (const formato of ['16:9', '9:16']) {
  test(`piloto em ${formato}: área segura e movimento aprovados`, { timeout: 120000 }, async () => {
    const r = await conferirProjeto(montar(ficha(), formato).pasta, formato, { imprimir: false });
    r.forEach(x => assert.ok(x.ok, x.nome + ': ' + x.linhas.join('; ')));
  });
}

test('o ícone obedece à linha do tempo: anda, volta e repete igual', { timeout: 60000 }, async () => {
  const { pasta, linha } = montar(ficha(), '16:9'), c = linha.cenas[2];
  await naPagina(pasta, async pag => {
    const em = t => pag.evaluate(s => { window.__timelines.main.seek(s); return document.querySelector('.ic-desenho svg').innerHTML; }, t);
    const a = await em(c.ini + 1), b = await em(c.ini + 1.7), a2 = await em(c.ini + 1);
    assert.notStrictEqual(a, b, 'o desenho tem de mudar com o tempo');
    assert.strictEqual(a, a2, 'voltar no tempo tem de dar o mesmo quadro');
  });
});

test('luz no corte: acesa no corte, apagada antes e depois', { timeout: 60000 }, async () => {
  const { pasta, linha } = montar(ficha(), '9:16'), corte = linha.cenas[1].ini;
  await naPagina(pasta, async pag => {
    const luz = t => pag.evaluate(s => { window.__timelines.main.seek(s); return Number(getComputedStyle(document.querySelector('#luz1')).opacity); }, t);
    assert.strictEqual(await luz(corte - N.LUZ_ANTES - 0.1), 0);
    assert.ok(await luz(corte) > 0.9);
    assert.strictEqual(await luz(corte + N.LUZ_DEPOIS + 0.1), 0);
  });
});

test('um ícone na 1ª cena também funciona no loop do 9:16', { timeout: 60000 }, async () => {
  const f = ficha(); f.cenas = [f.cenas[2], f.cenas[0]];
  const { pasta } = montar(f, '9:16');
  const n = await naPagina(pasta, pag => pag.evaluate(() => document.querySelectorAll('.ic-desenho svg').length));
  assert.strictEqual(n, 2);   // a cena e a cópia congelada que emenda o fim no começo
});

test('diagrama de 2 a 5 caixas cabe na área segura do 9:16', { timeout: 120000 }, async () => {
  for (const n of [2, 5]) {
    const f = ficha(); f.cenas = [f.cenas[1]];
    f.cenas[0].dados.titulo = 'Como tudo começou';
    f.cenas[0].dados.caixas = Array.from({ length: n }, (_, i) => ({ texto: 'Independência reconhecida ' + 'abcde'[i] }));
    const r = await conferirProjeto(montar(f, '9:16').pasta, '9:16', { imprimir: false, movimento: false });
    assert.ok(r[0].ok, n + ' caixas: ' + r[0].linhas.join('; '));
  }
});

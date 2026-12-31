// 🧪 Testes do item "tela final curta e loop sem corte seco". Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');
const { montarProjeto, carregarCanal, EMENDA_S, TELA_FINAL_MAX } = require('../producao');
const { fracaoDiferente, conferirAreaSegura, caminhoDoNavegador } = require('../conferir');

test('tela final curta: emenda de 0,8 s e no máximo 1,5 s depois da última palavra', () => {
  assert.strictEqual(EMENDA_S, 0.8);
  assert.strictEqual(TELA_FINAL_MAX, 1.5);
});

// Ficha de 2 cenas (título → frase), com horários de palavra inventados
function montar(dir, formato, pacote = carregarCanal('historia')) {
  fs.writeFileSync(path.join(dir, 'audio.m4a'), '');
  const cenas = [
    { id: 'abertura', tipo: 'titulo', fala: 'Em novembro de mil oitocentos e sete a corte embarcou', dados: { sobretitulo: '1808', titulo: 'A corte que fugiu para o Brasil' } },
    { id: 'fecho', tipo: 'numero', fala: 'Foram cinquenta e quatro dias no mar', dados: { valor: 54, rotulo: 'dias de viagem', quando: 'cinquenta' } }
  ];
  let t = 0;
  const linha = { cenas: cenas.map(cena => {
    const ws = cena.fala.split(' '), ini = t;
    const palavras = ws.map((p, i) => ({ p, ini: ini + 0.6 + i * 0.35, fim: ini + 0.9 + i * 0.35 }));
    const dur = 0.6 + ws.length * 0.35 + 0.7; t += dur;
    return { cena, ini, dur, fala: { ini: ini + 0.6, fim: palavras[palavras.length - 1].fim }, palavras };
  }) };
  linha.total = t;
  const pasta = path.join(dir, formato.replace(':', 'x'));
  montarProjeto({ versao: 1, id: 'teste-fim', canal: 'historia', cenas }, pacote, linha, formato, pasta, dir);
  return { pasta, T: t, html: fs.readFileSync(path.join(pasta, 'index.html'), 'utf8') };
}

test('9:16: a última cena não escurece e o fim traz a cópia congelada do quadro 0', () => {
  const { html } = montar(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-fim-')), '9:16');
  assert.match(html, /id="loop" class="cena clip loop"/);
  assert.match(html, /tlLoop\.seek\(0\)/);
  assert.doesNotMatch(html, /tl\.to\('#c2-fecho',\{opacity:0/);
});

test('16:9: sem loop, a última cena escurece rápido como antes', () => {
  const { html } = montar(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-fim-')), '16:9');
  assert.doesNotMatch(html, /id="loop"/);
  assert.match(html, /tl\.to\('#c2-fecho',\{opacity:0,duration:0\.35/);
});

test('9:16: no último instante, os textos da tela estão onde estavam no quadro 0', { timeout: 60000 }, async () => {
  const { pasta, T } = montar(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-fim-')), '9:16');
  const puppeteer = require('puppeteer-core');
  const nav = await puppeteer.launch({ executablePath: caminhoDoNavegador(), headless: true, args: ['--no-sandbox'] });
  try {
    const pag = await nav.newPage();
    await pag.setViewport({ width: 1080, height: 1920 });
    await pag.goto(require('url').pathToFileURL(path.join(pasta, 'index.html')).href, { waitUntil: 'load' });
    await pag.waitForFunction(() => !!(window.__timelines && window.__timelines.main), { polling: 200 });
    // textos visíveis na camada de cima: no quadro 0 a 1ª cena; no fim, a cópia (#loop)
    const textos = (raiz) => pag.evaluate(sel => [...document.querySelectorAll(sel + ' .ano, ' + sel + ' .titulo')]
      .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim(), Math.round(r.left), Math.round(r.top), Math.round(r.width)]; }), raiz);
    await pag.evaluate(() => { window.__timelines.main.seek(0, false); });
    const inicio = await textos('#c1-abertura');
    await pag.evaluate(t => { window.__timelines.main.seek(t, false); }, T - 0.04);
    const fim = await textos('#loop');
    const op = await pag.evaluate(() => Number(getComputedStyle(document.getElementById('loop')).opacity));
    assert.deepStrictEqual(fim, inicio);
    assert.ok(op > 0.95, 'a cópia já cobre a tela no último instante (opacidade ' + op + ')');
  } finally { await nav.close(); }
});

test('chamada (quando o canal configura) fica dentro da área segura do 9:16', { timeout: 120000 }, async () => {
  const pacote = carregarCanal('historia');
  pacote.conf = Object.assign({}, pacote.conf, { chamada: { texto: 'Siga para a parte 2' } });
  const { pasta, html } = montar(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-fim-')), '9:16', pacote);
  assert.match(html, /Siga para a parte 2/);
  const r = await conferirAreaSegura(pasta, '9:16', { imprimir: false });
  assert.ok(r.ok, JSON.stringify(r.problemas));
});

test('sem chamada configurada, nada de chamada na tela', () => {
  const { html } = montar(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-fim-')), '9:16');
  assert.doesNotMatch(html, /id="chamada"/);
});

test('fracaoDiferente: quadros iguais dão 0; título trocado por outro texto passa de 2%', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-fim-'));
  const img = (nome, filtro) => { const a = path.join(dir, nome); execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', filtro, '-frames:v', '1', a]); return a; };
  const a = img('a.png', 'color=c=0x120F0B:s=320x180,drawbox=x=60:y=40:w=200:h=40:color=0xD4AF37:t=fill');
  const b = img('b.png', 'color=c=0x120F0B:s=320x180,drawbox=x=60:y=40:w=200:h=40:color=0xD4AF37:t=fill');
  const c = img('c.png', 'color=c=0x120F0B:s=320x180,drawbox=x=40:y=110:w=240:h=30:color=0xE6D8B8:t=fill');
  assert.strictEqual(fracaoDiferente(a, b), 0);
  assert.ok(fracaoDiferente(a, c) > 0.02);
});

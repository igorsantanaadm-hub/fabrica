// 🧪 Testes do item "área coberta pela interface no 9:16". Rodar: npm test
// Monta de verdade um vídeo 9:16 com os 6 tipos de cena (sem narrar e sem renderizar) e confere, no mesmo
// navegador invisível do render, que nenhum texto sai da área segura em nenhum instante.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');
const { AREA_SEGURA } = require('../cenas');
const { foraDaArea, conferirAreaSegura } = require('../conferir');
const { montarProjeto, carregarCanal } = require('../producao');

const A = AREA_SEGURA['9:16'];

test('a área segura do 9:16 segue a medida mais rígida (topo 15%, base 65%, coluna de botões à direita)', () => {
  assert.deepStrictEqual([A.y0, A.y1, A.x0, A.x1], [288, 1248, 64, 888]);
  assert.ok(A.miolo > A.y0 && A.miolo < A.y1, 'a faixa da legenda fica dentro da área');
});

test('foraDaArea: dentro dá 0; fora dá quantos px passou', () => {
  assert.strictEqual(foraDaArea({ x0: 100, x1: 800, y0: 400, y1: 500 }, A), 0);
  assert.strictEqual(foraDaArea({ x0: 100, x1: 800, y0: 1335, y1: 1427 }, A), 1427 - 1248 - 4);   // legenda antiga
  assert.strictEqual(foraDaArea({ x0: 100, x1: 950, y0: 400, y1: 500 }, A), 950 - 888 - 4);      // coluna de botões
  assert.strictEqual(foraDaArea({ x0: 100, x1: 800, y0: 200, y1: 260 }, A), 288 - 200 - 4);      // abas do topo
});

// Ficha com todos os tipos de cena; horários de palavra inventados (a conferência não precisa de voz)
function linhaFalsa(cenas) {
  let t = 0;
  return { cenas: cenas.map(c => {
    const ws = c.fala.split(/\s+/);
    const ini = t, falaIni = t + 0.6;
    const palavras = ws.map((p, i) => ({ p: p.replace(/[.,]/g, ''), ini: +(falaIni + i * 0.35).toFixed(3), fim: +(falaIni + i * 0.35 + 0.3).toFixed(3) }));
    const dur = 0.6 + ws.length * 0.35 + 0.7; t += dur;
    return { cena: c, ini, dur, fala: { ini: falaIni, fim: palavras[palavras.length - 1].fim }, palavras };
  }), get total() { return t; } };
}

test('vídeo 9:16 com os 6 tipos de cena: nenhum texto fora da área segura', { timeout: 180000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-area-'));
  // imagens de teste: uma pintura deitada (vira panorâmica) e um retrato bem alto (aparece inteiro, com moldura)
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=1600x1000', '-frames:v', '1', path.join(dir, 'deitada.png')]);
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=400x1200', '-frames:v', '1', path.join(dir, 'retrato.png')]);
  fs.writeFileSync(path.join(dir, 'audio.m4a'), '');
  const longa = 'Escoltada por navios britânicos, a frota cruzou o Atlântico de Lisboa até Salvador e depois desceu a costa até o Rio de Janeiro';
  const cenas = [
    { id: 'abertura', tipo: 'titulo', fala: 'Em novembro de mil oitocentos e sete a corte embarcou às pressas', dados: { sobretitulo: '1808', titulo: 'A corte que fugiu para o Brasil' } },
    { id: 'frase', tipo: 'texto', fala: 'Pela primeira vez um império europeu passou a ser governado a partir de uma colônia', dados: { texto: 'Pela primeira vez, um império europeu passou a ser governado a partir de uma colônia.', destaques: ['primeira'] } },
    { id: 'numero', tipo: 'numero', fala: 'Foram cinquenta e quatro dias no mar até Salvador', dados: { valor: 54, rotulo: 'dias de viagem até Salvador', quando: 'cinquenta' } },
    { id: 'datas', tipo: 'linha_do_tempo', fala: 'Em janeiro Dom João abriu os portos e em março a corte chegou ao Rio de Janeiro', dados: { eventos: [
      { data: '29 nov 1807', texto: 'A frota deixa Lisboa' }, { data: '22 jan 1808', texto: 'Chegada a Salvador', quando: 'janeiro' },
      { data: '28 jan 1808', texto: 'Portos abertos às nações amigas', quando: 'abriu' }, { data: '7 mar 1808', texto: 'A corte no Rio', quando: 'março' }] } },
    { id: 'mapa', tipo: 'mapa', fala: longa, dados: { rotulo: 'Rota aproximada da frota · 1807–1808',
      pontos: [{ nome: 'Lisboa', lon: -9.14, lat: 38.72, quando: 'Lisboa' }, { nome: 'Salvador', lon: -38.5, lat: -12.97, quando: 'Salvador' }, { nome: 'Rio de Janeiro', lon: -43.17, lat: -22.9, quando: 'Rio' }],
      rota: [[-9.14, 38.72], [-20, 22], [-31, -2], [-38.5, -12.97], [-43.17, -22.9]] } },
    { id: 'pintura', tipo: 'foto', fala: 'O embarque foi decidido em poucos dias e o cais lotou', dados: { arquivo: 'deitada.png', legenda: 'Lisboa, novembro de 1807', credito: "Henri L'Evêque, 1812 · domínio público" } },
    { id: 'retrato', tipo: 'foto', fala: 'Dom João governava no lugar da mãe', dados: { arquivo: 'retrato.png', legenda: 'Dom João VI', subtitulo: 'Príncipe regente', credito: 'Autor desconhecido · domínio público' } }
  ];
  const ficha = { versao: 1, id: 'teste-area', canal: 'historia', cenas };
  const pasta = path.join(dir, '9x16');
  montarProjeto(ficha, carregarCanal('historia'), linhaFalsa(cenas), '9:16', pasta, dir);
  const r = await conferirAreaSegura(pasta, '9:16', { imprimir: false });
  assert.ok(r.ok, 'textos fora da área:\n' + (r.problemas || []).map(p => `${p.grupo} ${p.de}–${p.ate}s y ${p.y0.toFixed(0)}–${p.y1.toFixed(0)} x ${p.x0.toFixed(0)}–${p.x1.toFixed(0)}`).join('\n'));
});

test('a conferência pega texto na faixa coberta pela interface', { timeout: 60000 }, async () => {
  // página mínima: um texto dentro da área e um na altura em que a legenda ficava antes (70% da tela)
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-area-'));
  fs.writeFileSync(path.join(pasta, 'index.html'), `<!doctype html><html><body style="margin:0">
    <div id="root" data-width="1080" data-height="1920" style="position:relative;width:1080px;height:1920px">
    <div class="cena" id="c1" style="position:absolute;inset:0">
      <div style="position:absolute;top:500px;left:200px;font-size:60px">dentro</div>
      <div style="position:absolute;top:1340px;left:200px;font-size:60px">embaixo</div></div></div>
    <script>window.__timelines = { main: { duration: () => 1, seek: () => {} } };</script></body></html>`);
  const r = await conferirAreaSegura(pasta, '9:16', { imprimir: false });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.problemas.map(p => p.grupo), ['c1 · "embaixo"']);
});

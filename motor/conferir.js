// ✅ Conferência automática do vídeo pronto (o "revisor técnico" do motor).
// Roda sozinha no fim do producao.js e também à parte:
//   node motor/conferir.js saida/H-1808-teste/H-1808-teste-16x9.mp4 saida/H-1808-teste/H-1808-teste-9x16.mp4
// Cada conferência devolve { nome, ok, detalhe }. Se alguma falhar, o comando termina com erro (código 1).
//
// Conferências de hoje:
//   1. quadro 0 não é preto (o quadro 0 vira a capa nas redes antes do play)      → no MP4
//   2. nenhum texto fora da área segura do 9:16 (legenda, crédito, número, data)  → no projeto HTML, antes do render
//   3. nenhum trecho de mais de ~5 s sem mudança visual (movimento mínimo)      → no projeto HTML, antes do render
//   4. último quadro não é preto e, no 9:16 (loop), é igual ao primeiro         → no MP4
//   5. volume em −14 LUFS (±1) e pico real até −1 dBTP, medidos com ebur128      → no MP4
// A 2 e a 3 também rodam à parte:  node motor/conferir.js --projeto saida/H-1808-teste/9x16
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');
const { AREA_SEGURA } = require('./cenas');

// Limites do quadro 0. O brilho vai de 16 (preto) a 235 (branco) no padrão de vídeo.
// - BRILHO_MAX_MIN: o ponto mais claro do quadro tem de passar disso (há texto ou imagem visível).
//   Antes da correção, o quadro 0 do piloto tinha máximo 31 (preto); o título dourado fica perto de 170.
// - BRILHO_MEDIO_MIN: a média tem de passar disso (não é uma tela preta com um pontinho claro).
const QUADRO0 = { BRILHO_MAX_MIN: 100, BRILHO_MEDIO_MIN: 20 };

// Mede o brilho (média, máximo) de um quadro do vídeo, no instante `t` (segundos).
function brilhoDoQuadro(mp4, t = 0) {
  const saida = execFileSync(FFMPEG, ['-hide_banner', '-ss', String(t), '-i', mp4, '-frames:v', '1',
    '-vf', 'signalstats,metadata=print:file=-', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const ler = chave => { const m = saida.match(new RegExp('lavfi\\.signalstats\\.' + chave + '=([\\d.]+)')); return m ? Number(m[1]) : NaN; };
  return { medio: ler('YAVG'), max: ler('YMAX') };
}

// Guarda o quadro 0 como imagem ao lado do vídeo (<video>-quadro0.png), para olhar a "capa" sem abrir o vídeo.
function salvarQuadro(mp4, t, destino) {
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(t), '-i', mp4, '-frames:v', '1', destino]);
  return destino;
}

// 1. Quadro 0 nunca preto
function quadroZero(mp4) {
  const b = brilhoDoQuadro(mp4, 0);
  const ok = b.max >= QUADRO0.BRILHO_MAX_MIN && b.medio >= QUADRO0.BRILHO_MEDIO_MIN;
  return { nome: 'quadro 0 não é preto', ok,
    detalhe: `brilho médio ${b.medio.toFixed(0)} (mín. ${QUADRO0.BRILHO_MEDIO_MIN}), máximo ${b.max.toFixed(0)} (mín. ${QUADRO0.BRILHO_MAX_MIN})` };
}

// ------------------------------------------------------------------ 2. área segura do 9:16
// Abre o projeto HTML num navegador invisível (o mesmo Chrome que o HyperFrames usa para renderizar), avança o
// vídeo de meio em meio segundo e mede onde está cada texto visível. Texto que sai da área segura é reprovado.
const TOLERANCIA = 4;          // px de folga (sombra e borda das letras)
const PASSO = 0.5;             // de quanto em quanto tempo olha a tela (segundos)

// Caminho do Chrome que o HyperFrames usa (o mesmo do render; ele baixa sozinho se faltar)
function caminhoDoNavegador() {
  const pkg = require('hyperframes/package.json');
  const bin = path.join(path.dirname(require.resolve('hyperframes/package.json')), typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.hyperframes);
  const saida = execFileSync(process.execPath, [bin, 'browser', 'path'], { encoding: 'utf8', env: Object.assign({}, process.env, { HYPERFRAMES_SKIP_SKILLS: '1' }) });
  return saida.trim().split(/\r?\n/).pop().trim();
}

// Quanto um retângulo (texto medido na tela) passa da área. 0 = está dentro.
function foraDaArea(r, a, tol = TOLERANCIA) {
  return Math.max(0, a.x0 - r.x0 - tol, r.x1 - a.x1 - tol, a.y0 - r.y0 - tol, r.y1 - a.y1 - tol);
}

// Roda DENTRO da página: lista os textos visíveis agora, com o retângulo de cada um.
// "Visível" = não escondido e com opacidade somada (dela e dos pais) acima de 0,3 (ignora o meio de um fade).
function textosVisiveisNaPagina() {
  const raiz = document.getElementById('root');
  const L = raiz.clientWidth, A = raiz.clientHeight;
  const out = [];
  const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = andar.nextNode(); n; n = andar.nextNode()) {
    const txt = n.textContent.trim();
    if (!txt) continue;
    const el = n.parentElement;
    let op = 1, oculto = false, cena = '', legenda = false;
    for (let e = el; e && e !== raiz.parentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') { oculto = true; break; }
      op *= Number(cs.opacity);
      if (!cena && e.classList && e.classList.contains('cena')) cena = e.id;
      if (e.classList && e.classList.contains('leg')) legenda = true;
    }
    if (oculto || op < 0.3) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    const r = g.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (r.right < 0 || r.bottom < 0 || r.left > L || r.top > A) continue;   // fora da tela (entrando/saindo)
    // grupo: a legenda inteira vira um aviso só; o resto, um aviso por texto de cada cena
    const grupo = legenda ? 'legenda' : (cena || 'tela') + ' · "' + txt.slice(0, 40) + '"';
    out.push({ grupo, texto: txt.slice(0, 40), cena, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom });
  }
  return out;
}

// ------------------------------------------------------------------ 3. movimento mínimo
// "Parado" = por PARADO_MAX segundos seguidos nada na tela mudou de forma visível. Não contam a legenda falada
// (muda sempre que há voz), a granulação de filme e a vinheta. Mudança visível = um elemento entra ou sai, muda de
// texto ou de cor, um traço se desenha, ou algo anda/cresce mais de MOVE_MIN px em relação ao último "quadro de
// referência" (assim um zoom tão lento que ninguém percebe também conta como parado).
const PARADO_MAX = 5;          // segundos
const MOVE_MIN = 12;           // px (≈1% da tela)

// Roda DENTRO da página: uma "foto" do estado de cada elemento (opacidade, caixa, texto, cor, traço).
function estadoVisualNaPagina() {
  const raiz = document.getElementById('root');
  const fora = e => e.closest('.leg, #grao, .vinheta, audio, script, style');
  const els = raiz.querySelectorAll('*');
  const out = [];
  // cena desenhada em <canvas>: guarda uma miniatura 9×16 em cinza, para saber se o desenho mudou
  const miniatura = cv => { const m = document.createElement('canvas'); m.width = 9; m.height = 16; const g = m.getContext('2d'); g.drawImage(cv, 0, 0, 9, 16); const p = g.getImageData(0, 0, 9, 16).data; return Array.from({ length: 144 }, (_, i) => Math.round((p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3)); };
  let cena = '';
  for (let i = 0; i < els.length; i++) {
    const e = els[i];
    if (fora(e)) { out.push(null); continue; }
    let op = 1, oculto = false;
    for (let a = e; a && a !== raiz.parentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'none' || cs.visibility === 'hidden') { oculto = true; break; }
      op *= Number(cs.opacity);
      if (op < 0.05) break;
    }
    if (oculto || op < 0.05) { out.push(null); continue; }
    if (e.classList.contains('cena') && !cena) cena = e.id;
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    let txt = '';
    for (const n of e.childNodes) if (n.nodeType === 3) txt += n.textContent;
    out.push([+op.toFixed(2), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height),
      txt.trim(), cs.color + cs.backgroundColor + cs.fill, cs.strokeDashoffset || '', e.tagName === 'CANVAS' ? miniatura(e) : null]);
  }
  return { cena, els: out };
}

// Dois estados diferem de forma visível?
function mudouVisivel(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (!x && !y) continue;
    if (!x || !y) return true;                                     // entrou ou saiu
    if (Math.abs(x[0] - y[0]) > 0.15) return true;                 // opacidade
    if (Math.max(Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2]), Math.abs(x[3] - y[3]), Math.abs(x[4] - y[4])) > MOVE_MIN) return true;
    if (x[8] && y[8] && x[8].filter((v, k) => Math.abs(v - y[8][k]) > 18).length >= 3) return true;   // o desenho mudou de verdade
    if (x[5] !== y[5] || x[6] !== y[6]) return true;               // texto (número contando) ou cor
    if (x[7] !== y[7] && Math.abs(parseFloat(x[7]) - parseFloat(y[7])) > 0.02) return true;   // traço se desenhando
  }
  return false;
}

// Recebe a sequência de estados [{ t, cena, els }] e devolve os trechos parados (≥ PARADO_MAX s).
function trechosParados(estados, limite = PARADO_MAX) {
  const trechos = [];
  let ref = estados[0], desde = estados[0] ? estados[0].t : 0, cena = ref ? ref.cena : '';
  const fecha = ate => { if (ate - desde >= limite - 1e-6) trechos.push({ de: desde, ate, cena }); };
  for (const e of estados.slice(1)) {
    if (mudouVisivel(ref.els, e.els)) { fecha(e.t); ref = e; desde = e.t; cena = e.cena; }
  }
  if (estados.length) fecha(estados[estados.length - 1].t);
  return trechos;
}

// ------------------------------------------------------------------ conferência do projeto (2 e 3 juntas)
// Uma passada só pelo navegador: a cada PASSO, mede a área segura (só no 9:16) e guarda o estado para o movimento.
async function conferirProjeto(pastaProjeto, formato, { imprimir = true, movimento = true } = {}) {
  const area = AREA_SEGURA[formato];
  const res = [];
  const puppeteer = require('puppeteer-core');
  const navegador = await puppeteer.launch({ executablePath: caminhoDoNavegador(), headless: true,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const problemas = new Map();   // área segura: um aviso por texto (ou um só para a legenda)
  const estados = [];
  try {
    const pag = await navegador.newPage();
    const html = path.resolve(pastaProjeto, 'index.html');
    const m = fs.readFileSync(html, 'utf8').match(/data-width="(\d+)" data-height="(\d+)"/);
    await pag.setViewport({ width: m ? +m[1] : 1080, height: m ? +m[2] : 1920 });
    await pag.goto(require('url').pathToFileURL(html).href, { waitUntil: 'load', timeout: 60000 });
    await pag.waitForFunction(() => !!(window.__timelines && window.__timelines.main), { timeout: 30000, polling: 200 });
    // (as funções abaixo não devolvem nada de propósito: devolver o objeto da animação ou das fontes trava o puppeteer)
    await pag.evaluate(async () => { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 8000))]);
      if (window.VZ) for (let i = 0; i < 100 && !window.__vzPronto; i++) await new Promise(r => setTimeout(r, 200)); });
    const T = await pag.evaluate(() => window.__timelines.main.duration());
    for (let i = 0; i * PASSO <= T + 1e-6; i++) {
      const t = i * PASSO;
      await pag.evaluate(s => { window.__timelines.main.seek(s, false); }, t);
      if (movimento) estados.push(Object.assign({ t }, await pag.evaluate(estadoVisualNaPagina)));
      if (!area) continue;
      const textos = await pag.evaluate(textosVisiveisNaPagina);
      for (const r of textos) {
        const passa = foraDaArea(r, area);
        if (!passa) continue;
        const p = problemas.get(r.grupo) || { grupo: r.grupo, de: t, ate: t, passa: 0, n: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
        p.ate = t; p.passa = Math.max(p.passa, passa); p.n++;
        p.x0 = Math.min(p.x0, r.x0); p.x1 = Math.max(p.x1, r.x1); p.y0 = Math.min(p.y0, r.y0); p.y1 = Math.max(p.y1, r.y1);
        problemas.set(r.grupo, p);
      }
    }
  } finally { await navegador.close(); }
  if (area) {
    const lista = [...problemas.values()];
    res.push({ nome: 'textos dentro da área segura do ' + formato, ok: !lista.length, problemas: lista,
      detalhe: lista.length ? lista.length + ' texto(s) fora da área' : 'nenhum texto fora (área ' + area.x0 + '–' + area.x1 + ' × ' + area.y0 + '–' + area.y1 + ' px)',
      linhas: lista.map(p => `${p.grupo} (${p.de.toFixed(1)}–${p.ate.toFixed(1)} s): ` +
        `ocupa x ${p.x0.toFixed(0)}–${p.x1.toFixed(0)}, y ${p.y0.toFixed(0)}–${p.y1.toFixed(0)} (passa ${p.passa.toFixed(0)} px)`) });
  }
  if (movimento) {
    const parados = trechosParados(estados);
    res.push({ nome: 'movimento mínimo no ' + formato + ' (nada parado por ' + PARADO_MAX + ' s ou mais)', ok: !parados.length, problemas: parados,
      detalhe: parados.length ? parados.length + ' trecho(s) parado(s)' : 'nenhum trecho parado',
      linhas: parados.map(p => `cena ${p.cena || '?'}: parada de ${p.de.toFixed(1)} a ${p.ate.toFixed(1)} s (${(p.ate - p.de).toFixed(1)} s sem mudança visível)`) });
  }
  if (imprimir) {
    console.log('conferência do projeto ' + formato + ':');
    res.forEach(r => { console.log('  ' + (r.ok ? '✅' : '❌') + ' ' + r.nome + ' — ' + r.detalhe); r.linhas.forEach(l => console.log('     ❌ ' + l)); });
  }
  return res;
}

// Só a área segura (atalho usado pelos testes)
async function conferirAreaSegura(pastaProjeto, formato = '9:16', { imprimir = true } = {}) {
  if (!AREA_SEGURA[formato]) return { nome: 'textos dentro da área segura do ' + formato, ok: true, detalhe: 'sem área segura definida para ' + formato };
  return (await conferirProjeto(pastaProjeto, formato, { imprimir, movimento: false }))[0];
}

// ------------------------------------------------------------------ 4. fim do vídeo
// Último quadro (o vídeo recomeça logo depois dele): não pode ser preto e, nos formatos em loop, tem de ser igual ao
// quadro 0 — senão o recomeço vira um corte seco. "Igual" = no máximo LOOP_DIF_MAX da tela muda bastante (mais de 40
// níveis de brilho). Uma nota de semelhança comum (SSIM) não serve: com fundo escuro ela dá ~0,85 até entre o título e
// uma frase qualquer.
const LOOP_DIF_MAX = 0.02;
const FORMATOS_LOOP = ['9:16'];

function fracaoDiferente(pngA, pngB) {
  const saida = execFileSync(FFMPEG, ['-hide_banner', '-i', pngA, '-i', pngB, '-lavfi',
    "[0]format=gray[a];[1]format=gray[b];[a][b]blend=all_mode=difference,lut=y='if(gt(val,40),255,0)',signalstats,metadata=print:file=-",
    '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const m = saida.match(/YAVG=([\d.]+)/);
  return m ? Number(m[1]) / 255 : NaN;
}

function fimDoVideo(mp4, formato) {
  const base = mp4.replace(/\.mp4$/i, '');
  const ultimo = base + '-ultimo.png', primeiro = base + '-quadro0.png';
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-sseof', '-0.1', '-i', mp4, '-update', '1', '-frames:v', '1', ultimo]);
  if (!fs.existsSync(primeiro)) salvarQuadro(mp4, 0, primeiro);
  const b = brilhoDoQuadro(ultimo, 0);
  const res = [{ nome: 'último quadro não é preto', ok: b.max >= QUADRO0.BRILHO_MAX_MIN && b.medio >= QUADRO0.BRILHO_MEDIO_MIN,
    detalhe: `brilho médio ${b.medio.toFixed(0)}, máximo ${b.max.toFixed(0)}` }];
  if (FORMATOS_LOOP.includes(formato)) {
    const dif = fracaoDiferente(ultimo, primeiro);
    res.push({ nome: 'loop sem corte seco (último quadro = primeiro)', ok: dif <= LOOP_DIF_MAX,
      detalhe: `${(dif * 100).toFixed(1)}% da tela diferente (máx. ${LOOP_DIF_MAX * 100}%)` });
  }
  return res;
}

// ------------------------------------------------------------------ 5. volume
// Mede o MP4 pronto (depois do render, que reconverte o áudio) com o medidor padrão EBU R128 do FFmpeg.
const VOLUME_TOL = 1;      // LU de folga em torno do alvo
const PICO_TOL = 0.3;      // dB de folga no pico (a conversão AAC mexe um pouco)
function medirVolume(arq) {
  const r = require('child_process').spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', arq, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', timeout: 300000 });
  const resumo = (r.stderr || '').split('Summary:').pop();
  const I = resumo.match(/I:\s*(-?[\d.]+) LUFS/), P = resumo.match(/True peak:\s*Peak:\s*(-?[\d.]+|-inf) dBFS/);
  return { lufs: I ? Number(I[1]) : NaN, pico: P ? Number(P[1]) : NaN };
}
function volume(mp4, alvo = { lufs: -14, pico: -1 }) {
  const v = medirVolume(mp4);
  const ok = Math.abs(v.lufs - alvo.lufs) <= VOLUME_TOL && v.pico <= alvo.pico + PICO_TOL;
  return { nome: `volume em ${alvo.lufs} LUFS (±${VOLUME_TOL}) e pico até ${alvo.pico} dBTP`, ok, medido: v,
    detalhe: `medido ${v.lufs.toFixed(1)} LUFS, pico real ${v.pico.toFixed(1)} dBTP` };
}

// Roda todas as conferências num vídeo e imprime o resultado. Devolve true se tudo passou.
function conferirVideo(mp4, { salvarCapa = true, imprimir = true, volume: alvoVolume } = {}) {
  const formato = /9x16/.test(path.basename(mp4)) ? '9:16' : '16:9';
  if (salvarCapa) salvarQuadro(mp4, 0, mp4.replace(/\.mp4$/i, '') + '-quadro0.png');
  const resultados = [quadroZero(mp4)].concat(fimDoVideo(mp4, formato), [volume(mp4, alvoVolume)]);
  if (imprimir) {
    console.log('conferência de ' + path.basename(mp4) + ':');
    resultados.forEach(r => console.log('  ' + (r.ok ? '✅' : '❌') + ' ' + r.nome + ' — ' + r.detalhe));
  }
  return resultados.every(r => r.ok);
}

if (require.main === module) (async () => {
  const args = process.argv.slice(2);
  if (args[0] === '--projeto' || args[0] === '--area') {   // conferir um projeto montado (pasta com index.html)
    if (!args[1]) { console.log('uso: node motor/conferir.js --projeto <pasta do projeto, ex.: saida/<id>/9x16>'); process.exit(1); }
    const formato = /16x9/.test(args[1]) ? '16:9' : '9:16';
    const r = await conferirProjeto(args[1], formato);
    process.exit(r.every(x => x.ok) ? 0 : 1);
  }
  const arqs = args;
  if (!arqs.length) { console.log('uso: node motor/conferir.js <video.mp4> [outro.mp4 ...]  |  --projeto <pasta do projeto>'); process.exit(1); }
  let tudoOk = true;
  for (const a of arqs) {
    if (!fs.existsSync(a)) { console.log('❌ não achei ' + a); tudoOk = false; continue; }
    if (!conferirVideo(a)) tudoOk = false;
  }
  process.exit(tudoOk ? 0 : 1);
})().catch(e => { console.error('❌ ' + e.message); process.exit(1); });
module.exports = { conferirVideo, quadroZero, brilhoDoQuadro, QUADRO0, conferirAreaSegura, conferirProjeto, fimDoVideo, medirVolume, volume, fracaoDiferente, foraDaArea, mudouVisivel, trechosParados, caminhoDoNavegador, PARADO_MAX };

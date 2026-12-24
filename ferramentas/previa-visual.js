// 👀 Prévia das variações visuais, sem voz e sem publicar nada.
// Uso: node ferramentas/previa-visual.js <canal|todos> [--n 0|1|2] [--quadros 0,1.5,4.5] [--mp4] [--dur 5] [--fps 30]
//   sem --mp4: salva fotos (PNG) dos instantes de --quadros · com --mp4: filma a cena inteira
// Saída em saida/visuais/ (fora do Git). Usa o motor de verdade (montarProjeto), com um áudio mudo.
const fs = require('fs'), path = require('path'), { execFileSync, spawn } = require('child_process');
const FFMPEG = require('ffmpeg-static'), P = require('../motor/producao'), LISTA = require('./previa-visuais.json');
const a = process.argv.slice(2), op = (n, p) => { const i = a.indexOf('--' + n); return i < 0 ? p : a[i + 1]; };
const RAIZ = path.join(__dirname, '..', 'saida', 'visuais'), DUR = +op('dur', 5), FPS = +op('fps', 30);
let chromium; try { ({ chromium } = require('playwright')); } catch (_) { console.error('falta o Playwright: npm i --no-save playwright'); process.exit(1); }

function montar(canal, n) {
  const dados = Object.assign({}, LISTA[canal][n]), tipo = dados.tipo; delete dados.tipo;
  const nome = `${canal}-${n}-${tipo}`, dir = path.join(RAIZ, 'projetos', nome); fs.mkdirSync(dir, { recursive: true });
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(DUR), path.join(dir, 'audio.m4a')]);
  const cena = { id: 'c1', tipo, fala: '', legenda: false, dados }, pacote = P.carregarCanal(canal); pacote.conf.loop = [];
  P.montarProjeto({ id: nome, cenas: [cena] }, pacote, { total: DUR, cenas: [{ cena, ini: 0, dur: DUR, fala: { ini: .2, fim: DUR - .5 }, palavras: [] }] }, '9:16', path.join(dir, 'proj'), __dirname);
  return { nome, proj: path.join(dir, 'proj') };
}
async function abrir(nav, proj) {
  const pg = await nav.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on('pageerror', e => console.error('erro na página:', e.message)); pg.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) console.error('console:', m.text()); });
  await pg.route(/^https?:/, r => r.abort()); await pg.goto('file://' + proj + '/index.html'); await pg.waitForFunction('window.__vzPronto', null, { timeout: 60000 }); return pg;
}
(async () => {
  const canais = a[0] === 'todos' ? Object.keys(LISTA) : a[0].split(','), nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const lista = canais.flatMap(c => LISTA[c].map((_, n) => [c, n]).filter(([, n]) => op('n') === undefined || +op('n') === n));
  const um = async ([c, n]) => {
    const { nome, proj } = montar(c, n), pg = await abrir(nav, proj), t0 = Date.now();
    if (!a.includes('--mp4')) { for (const t of op('quadros', '0,2,4.6').split(',')) { await pg.evaluate(x => { window.__timelines.main.seek(x); }, +t); await pg.screenshot({ path: path.join(RAIZ, `${nome}-${t}.png`) }); } }
    else { const ff = spawn(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'fast', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', path.join(RAIZ, nome + '.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
      const fim = new Promise((ok, ruim) => ff.on('close', k => k ? ruim(new Error('ffmpeg ' + k)) : ok()));
      for (let i = 0; i < DUR * FPS; i++) { await pg.evaluate(x => { window.__timelines.main.seek(x); }, i / FPS); const b = await pg.screenshot({ type: 'jpeg', quality: 95 }); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
      ff.stdin.end(); await fim; }
    await pg.close(); console.log(nome, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  };
  const fila = [...lista], N = +op('juntos', 3); await Promise.all(Array.from({ length: N }, async () => { while (fila.length) await um(fila.shift()); })); await nav.close();
})().catch(e => { console.error('❌ ' + e.message); process.exit(1); });

// 🔧 Conserto do vídeo pronto (25/12/2026): a conferência (fabrica.js) mede; aqui o robô ARRUMA o que dá e mede de novo.
//   volume fora do padrão → acerta · começo/fim preto → repete o quadro aceso mais próximo · imagem parada → zoom lento no trecho
// Nunca piora: o arquivo só é trocado se o novo tiver menos defeitos e continuar inteiro (duração, som, tamanho). Nunca lança erro.
// O que sobrar de imagem volta em "refazer": o editor do robô refaz o vídeo UMA vez e depois publica com aviso.
const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
const F = require('./fabrica');
const FPS_PADRAO = 24, DURACAO_MAX = 200, ZOOM = 0.05, CICLO = 6, BUSCA_PRETO = 1, FOLGA = 0.3, MB_MAX = 45;

function rodar(programa, args, tempo = 480000) {
  const r = spawnSync(programa, args, { encoding: 'utf8', timeout: tempo, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(programa + ' saiu com ' + r.status + ': ' + String(r.stderr).slice(-200));
  return String(r.stdout);
}
function ficha(mp4) {
  const j = JSON.parse(rodar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration,size', '-of', 'json', mp4]));
  const v = j.streams.find(s => s.codec_type === 'video'), [a, b] = String((v || {}).r_frame_rate || '').split('/').map(Number);
  return { largura: v && v.width, altura: v && v.height, fps: a && b ? a / b : FPS_PADRAO, som: j.streams.some(s => s.codec_type === 'audio'), duracao: Number(j.format.duration), mb: Number(j.format.size) / 1048576 };
}
const ehPreto = b => !!b && (b.max < F.LIMITES.brilho_max || b.medio < F.LIMITES.brilho_medio);

// Quanto falta para cada defeito (puro, testável)
function plano(m) {
  const fora = Number.isFinite(m.lufs) && Math.abs(m.lufs - F.LIMITES.lufs) > F.LIMITES.lufs_folga;
  // vídeo quase mudo não é volume baixo, é som com defeito: aumentar só traria chiado
  const ganho = fora && m.lufs > -35 ? F.LIMITES.lufs - m.lufs : 0;
  return { ganho: Math.round(ganho * 10) / 10, inicio: ehPreto(m.inicio), fim: ehPreto(m.fim), parados: (m.parados || []).map(p => ({ de: p.inicio, ate: p.inicio + p.duracao })) };
}
const temConserto = p => !!(p.ganho || p.inicio || p.fim || p.parados.length);
// zoom de 1 a 1 + ZOOM que vai e volta e termina em 1 (sem tranco na emenda) · t = segundo do vídeo (puro, testável)
function formulaZoom(parados) {
  return '1' + parados.map(p => { const d = p.ate - p.de, voltas = Math.max(1, Math.round(d / CICLO)), n = x => x.toFixed(3);
    return '+between(it,' + n(p.de) + ',' + n(p.ate) + ')*' + ZOOM + '*(1-cos(2*PI*' + voltas + '*(it-' + n(p.de) + ')/' + n(d) + '))/2'; }).join('');
}

// segundo do quadro aceso mais perto da ponta, com 0,3 s de folga (logo depois do preto a tela ainda está meio apagada); null = não achou em 1 s
function quadroAceso(mp4, duracao, noFim) {
  for (let d = 0.1; d <= BUSCA_PRETO + 0.001; d += 0.1) {
    const t = noFim ? duracao - d - 0.05 : d;
    if (t > 0 && t < duracao && !ehPreto(F.brilho(mp4, ['-ss', t.toFixed(3)], ['-frames:v', '1']))) return noFim ? Math.max(duracao / 2, t - FOLGA) : Math.min(duracao / 2, t + FOLGA);
  }
  return null;
}

function refazerArquivo(mp4, p, f, destino) {
  const entradas = ['-i', mp4], filtros = [], fotos = [];
  let atual = '0:v';
  const passo = txt => { const novo = 'v' + filtros.length; filtros.push('[' + atual + ']' + txt + '[' + novo + ']'); atual = novo; };
  if (p.parados.length) {
    passo('scale=' + f.largura * 2 + ':' + f.altura * 2 + ",zoompan=z='" + formulaZoom(p.parados) + "':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=" +
      f.largura + 'x' + f.altura + ':fps=' + f.fps.toFixed(3));
  }
  for (const [ponta, noFim] of [['inicio', false], ['fim', true]]) {
    const t = p[ponta] ? quadroAceso(mp4, f.duracao, noFim) : null;
    if (t == null) continue;
    const png = destino + '.' + ponta + '.png'; fotos.push(png);
    rodar('ffmpeg', ['-y', '-v', 'error', '-ss', t.toFixed(3), '-i', mp4, '-frames:v', '1', png]);
    entradas.push('-i', png); const n = fotos.length, novo = 'v' + filtros.length;
    filtros.push('[' + atual + '][' + n + ':v]overlay=0:0:enable=\'' + (noFim ? 'gte' : 'lte') + '(t,' + t.toFixed(3) + ")'[" + novo + ']'); atual = novo;
  }
  const mexeuImagem = filtros.length > 0;
  if (p.ganho) filtros.push('[0:a]volume=' + p.ganho + 'dB,alimiter=limit=0.8:level=false[som]');
  if (!filtros.length) return fotos;
  rodar('ffmpeg', ['-y', '-v', 'error', ...entradas, '-filter_complex', filtros.join(';'), '-map', mexeuImagem ? '[' + atual + ']' : '0:v', '-map', p.ganho ? '[som]' : '0:a',
    ...(mexeuImagem ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.1'] : ['-c:v', 'copy']),
    ...(p.ganho ? ['-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2'] : ['-c:a', 'copy']), '-movflags', '+faststart', destino]);
  return fotos;
}

// Mede, conserta e mede de novo. Devolve { avisos, consertos, refazer } (listas de frases em português).
function consertar(mp4, log = console.log) {
  const novo = mp4 + '.conserto.mp4'; let antes = null, fotos = [];
  try {
    antes = F.medir(mp4);
    const era = F.frases(antes), p = plano(antes), f = ficha(mp4);
    const sobra = m => F.frases(Object.assign({}, m, { lufs: F.LIMITES.lufs, pico: F.LIMITES.pico }));   // só defeito de imagem pede para refazer
    if (!era.length) { log('fábrica: vídeo sem defeito'); return { avisos: [], consertos: [], refazer: [] }; }
    // vídeo longo não passa por aqui (o zoom levaria muito tempo): só avisa
    if (!temConserto(p) || f.duracao > DURACAO_MAX) { log('fábrica (só aviso): ' + era.join(' · ')); return { avisos: era, consertos: [], refazer: f.duracao > DURACAO_MAX ? [] : sobra(antes) }; }
    fotos = refazerArquivo(mp4, p, f, novo);
    if (!fs.existsSync(novo)) return { avisos: era, consertos: [], refazer: sobra(antes) };
    const g = ficha(novo), depois = F.medir(novo), ficou = F.frases(depois);
    const inteiro = g.som === f.som && g.largura === f.largura && g.altura === f.altura && Math.abs(g.duracao - f.duracao) < 0.3 && g.mb <= MB_MAX;
    if (!inteiro || ficou.length >= era.length) { log('fábrica: o conserto não melhorou; fica o vídeo original (' + era.join(' · ') + ')'); return { avisos: era, consertos: [], refazer: sobra(antes) }; }
    fs.renameSync(novo, mp4);
    const consertos = era.filter(x => !ficou.includes(x));
    log('fábrica consertou: ' + consertos.join(' · ') + (ficou.length ? ' | ainda ficou: ' + ficou.join(' · ') : ''));
    return { avisos: ficou, consertos, refazer: sobra(depois) };
  } catch (e) {
    log('fábrica: não consegui consertar (' + String(e.message).slice(0, 160) + '); o vídeo segue como estava');
    return { avisos: antes ? F.frases(antes) : [], consertos: [], refazer: [] };
  } finally {
    // só os arquivos temporários criados aqui, ao lado do vídeo
    for (const a of [novo, ...fotos]) { try { fs.unlinkSync(a); } catch (e) { /* já foi movido ou nem chegou a existir */ } }
  }
}

// Defeitos que valem refazer o vídeo: só na 1ª vez (puro, testável)
const motivosParaRefazer = (checagem, refeitos) => refeitos > 0 ? [] : ((checagem && checagem.refazer) || []).map(x => 'defeito que o conserto não resolveu: ' + x);

module.exports = { consertar, motivosParaRefazer, plano, formulaZoom, ehPreto };

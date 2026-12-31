// ✂️ Cortes (25/12/2026): tira do vídeo longo os trechos que funcionam sozinhos como vídeo curto em pé (1080×1920).
// Cada corte é um capítulo INTEIRO (não corta frase no meio), sem abertura nem despedida.
// Vídeo longo em pé entra como está; deitado vai inteiro para o meio da tela, com ele mesmo desfocado no fundo.
// Aqui só se faz o arquivo: quem decide se publica é o robô.
const path = require('path');
const { spawnSync } = require('child_process');
const LARGURA = 1080, ALTURA = 1920, PADRAO = { quantos: 2, min_seg: 20, max_seg: 90 };
const semAst = t => String(t || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();

// painel: [{ tipo, cena, inicio, fim }] (horizontal.js → capitulos) · cenas: do roteiro (grudadas pelo mesmo capítulo e notícia)
// notaDe(cena): o que rende mais no canal vem antes; sem nota, vale a ordem do vídeo. Puro, testável.
function escolher(painel, cenas, opcoes = {}, notaDe = () => 1) {
  const o = Object.assign({}, PADRAO, opcoes), caps = [];
  for (const p of painel || []) {
    if (p.tipo !== 'cena') continue;
    const cn = (cenas || [])[p.cena] || {}, titulo = semAst(cn.capitulo || cn.tela), u = caps[caps.length - 1];
    if (u && cn.noticia != null && u.noticia === cn.noticia && Math.abs(u.fim - p.inicio) < 0.01) { u.fim = p.fim; continue; }
    caps.push({ titulo, noticia: cn.noticia, inicio: p.inicio, fim: p.fim, nota: Number(notaDe(cn)) || 0 });
  }
  return caps.map((x, ordem) => Object.assign(x, { ordem, duracao: x.fim - x.inicio })).filter(x => x.titulo && x.duracao >= o.min_seg && x.duracao <= o.max_seg)
    .sort((a, b) => b.nota - a.nota || a.ordem - b.ordem).slice(0, Math.max(0, o.quantos)).sort((a, b) => a.ordem - b.ordem);
}
function cortar(entrada, corte, destino) {
  const d = corte.fim - corte.inicio, medida = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', entrada], { encoding: 'utf8' });
  const [l, a] = String(medida.stdout).trim().split(',').map(Number); if (!l || !a) throw new Error('não consegui ler o vídeo longo');
  const imagem = l < a ? '[0:v]scale=' + LARGURA + ':' + ALTURA + ',setsar=1[v]'
    : '[0:v]split[a][b];[a]scale=' + LARGURA + ':' + ALTURA + ':force_original_aspect_ratio=increase,crop=' + LARGURA + ':' + ALTURA + ',boxblur=30:3,eq=brightness=-0.12[f];[b]scale=' + LARGURA + ':-2[n];[f][n]overlay=(W-w)/2:(H-h)/2,setsar=1[v]';
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', corte.inicio.toFixed(3), '-t', d.toFixed(3), '-i', entrada, '-filter_complex',
    imagem + ';[0:a]afade=t=in:d=0.08,afade=t=out:st=' + Math.max(0, d - 0.25).toFixed(3) + ':d=0.25[s]', '-map', '[v]', '-map', '[s]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2', '-movflags', '+faststart', destino], { encoding: 'utf8', timeout: 480000 });
  if (r.error) throw r.error; if (r.status !== 0) throw new Error('FFmpeg (corte): ' + String(r.stderr).slice(-200));
  return destino;
}
// Faz todos. Um corte que falha não derruba os outros (nem o vídeo longo). Devolve [{ titulo, duracao, mp4, avisos }]
function fazer({ entrada, painel, cenas, pasta, nome, opcoes, notaDe, log = console.log }) {
  return escolher(painel, cenas, opcoes, notaDe).map((x, i) => {
    try {
      const mp4 = cortar(entrada, x, path.join(pasta, nome + '-corte' + (i + 1) + '.mp4')), r = require('./conserto').consertar(mp4, log);
      log('corte ' + (i + 1) + ': ' + x.titulo + ' (' + x.duracao.toFixed(0) + ' s)'); return { titulo: x.titulo, noticia: x.noticia, duracao: Number(x.duracao.toFixed(1)), mp4, avisos: r.avisos };
    } catch (e) { log('corte "' + x.titulo + '" falhou: ' + e.message.slice(0, 160)); return null; }
  }).filter(Boolean);
}
module.exports = { escolher, cortar, fazer, PADRAO };

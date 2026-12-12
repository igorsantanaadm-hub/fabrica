// ✅ Conferência automática do vídeo pronto (o "revisor técnico" do motor).
// Roda sozinha no fim do producao.js e também à parte:
//   node motor/conferir.js saida/H-1808-teste/H-1808-teste-16x9.mp4 saida/H-1808-teste/H-1808-teste-9x16.mp4
// Cada conferência devolve { nome, ok, detalhe }. Se alguma falhar, o comando termina com erro (código 1).
//
// Conferências de hoje:
//   1. quadro 0 não é preto (o quadro 0 vira a capa nas redes antes do play)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');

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

// Roda todas as conferências num vídeo e imprime o resultado. Devolve true se tudo passou.
function conferirVideo(mp4, { salvarCapa = true, imprimir = true } = {}) {
  const resultados = [quadroZero(mp4)];
  if (salvarCapa) salvarQuadro(mp4, 0, mp4.replace(/\.mp4$/i, '') + '-quadro0.png');
  if (imprimir) {
    console.log('conferência de ' + path.basename(mp4) + ':');
    resultados.forEach(r => console.log('  ' + (r.ok ? '✅' : '❌') + ' ' + r.nome + ' — ' + r.detalhe));
  }
  return resultados.every(r => r.ok);
}

if (require.main === module) {
  const arqs = process.argv.slice(2);
  if (!arqs.length) { console.log('uso: node motor/conferir.js <video.mp4> [outro.mp4 ...]'); process.exit(1); }
  let tudoOk = true;
  for (const a of arqs) {
    if (!fs.existsSync(a)) { console.log('❌ não achei ' + a); tudoOk = false; continue; }
    if (!conferirVideo(a)) tudoOk = false;
  }
  process.exit(tudoOk ? 0 : 1);
}
module.exports = { conferirVideo, quadroZero, brilhoDoQuadro, QUADRO0 };

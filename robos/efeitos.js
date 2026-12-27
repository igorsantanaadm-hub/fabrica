// 🔊 Efeitos sonoros nos cortes (27/12/2026): um "vuuup" suave em cada troca de cena e um "pop" quando entra a chamada final.
// O sopro começa ANTES do corte e chega ao ponto mais forte junto com ele: o ouvido avisa, o olho vê.
// Os sons nascem de fórmula no FFmpeg: custo zero, sem arquivo e sem direito autoral de terceiros (mesma ideia do Fafito).
// Assunto sério (morte, crime, doença...) fica em silêncio: nem na entrada nem na saída daquela notícia toca efeito.
// Falhou qualquer coisa? Devolve null e o vídeo sai como sempre, só com voz e trilha.
//   planejar(cenas, cfg)              quais sons tocam e quando (puro, testável)
//   gravar(eventos, segundos, wav)    grava uma faixa só com os efeitos, do tamanho do vídeo
//   preparar(cenas, cfg, segundos, wav, log)   as duas coisas, sem nunca lançar erro
const { execFileSync } = require('child_process');
const { assuntoSerio } = require('./estilos');

const SONS = {
  // sopro de ar: ruído que cresce e some · "pico" = segundos até o ponto mais forte
  sopro: { formula: '0.5*(random(0)*2-1)*pow(sin(PI*t/0.4),2)', dura: 0.4, pico: 0.2, filtro: 'highpass=f=500,lowpass=f=4500' },
  // bolha curta que desce de tom
  pop: { formula: '0.5*sin(2*PI*(900-1400*t)*t)*exp(-28*t)', dura: 0.14, pico: 0, filtro: 'anull' },
};
const VOLUME = 0.5;        // padrão; o canal muda em config.yml → efeitos_sonoros.volume (0 a 1)
const DISTANCIA_MIN = 1.5; // cortes mais juntos que isso (em segundos): só o primeiro ganha som

// cenas: [{ inicio, texto, grupo, chamada }] em ordem · inicio e chamada em segundos do vídeo.
// grupo = de qual notícia a cena é: uma cena séria deixa em silêncio a notícia inteira.
function planejar(cenas, cfg) {
  const e = (cfg || {}).efeitos_sonoros || {};
  if (e.ativo !== true) return [];
  const chave = (c, i) => c.grupo == null ? 'cena' + i : c.grupo;
  const serios = new Set(cenas.filter(c => assuntoSerio(c.texto)).map(c => chave(c, cenas.indexOf(c))));
  const serio = i => serios.has(chave(cenas[i], i));
  const eventos = [];
  let ultimo = -Infinity;
  cenas.forEach((c, i) => {
    if (i > 0 && !serio(i) && !serio(i - 1) && c.inicio - ultimo >= DISTANCIA_MIN) {
      eventos.push({ som: 'sopro', em: Math.max(0, c.inicio - SONS.sopro.pico) });
      ultimo = c.inicio;
    }
    if (c.chamada != null && !serio(i)) eventos.push({ som: 'pop', em: c.chamada });
  });
  return eventos;
}

function gravar(eventos, segundos, destino, volume = VOLUME) {
  const entradas = [], filtros = [];
  eventos.forEach((ev, i) => {
    const s = SONS[ev.som];
    entradas.push('-f', 'lavfi', '-i', 'aevalsrc=' + s.formula.replace(/,/g, '\\,') + ':s=44100:d=' + s.dura);
    filtros.push('[' + i + ':a]' + s.filtro + ',adelay=' + Math.round(ev.em * 1000) + ':all=1[e' + i + ']');
  });
  // normalize=0: sem isso o FFmpeg abaixa cada som conforme a quantidade deles
  filtros.push(eventos.map((_, i) => '[e' + i + ']').join('') + 'amix=inputs=' + eventos.length + ':normalize=0,volume=' + volume +
    ',aformat=channel_layouts=stereo,apad,atrim=0:' + segundos.toFixed(3) + '[som]');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...entradas, '-filter_complex', filtros.join(';'), '-map', '[som]', destino],
    { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000 });
  return destino;
}

function preparar(cenas, cfg, segundos, destino, log = console.log) {
  try {
    const eventos = planejar(cenas, cfg);
    if (!eventos.length) return null;
    const v = Number(((cfg || {}).efeitos_sonoros || {}).volume);
    gravar(eventos, segundos, destino, v > 0 && v <= 1 ? v : VOLUME);
    log('efeitos sonoros: ' + eventos.map(e => e.som + ' em ' + e.em.toFixed(1) + ' s').join(' · '));
    return destino;
  } catch (e) {
    log('⚠️ efeitos sonoros falharam (' + String(e.stderr || e.message).slice(0, 160) + '): o vídeo sai só com voz e trilha');
    return null;
  }
}

module.exports = { SONS, planejar, gravar, preparar };

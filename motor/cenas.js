// 🎬 Cardápio de cenas do motor. Cada tipo de cena é uma função que recebe a cena já com horário e tamanho de
// tela e devolve { html, js }: o HTML da cena e as linhas de animação (GSAP) que entram na linha do tempo `tl`.
// Nenhuma cena sabe de qual canal ela é: cores e fontes chegam em `c.est` (estilo do pacote do canal).
//
// O que cada função recebe (c):
//   c.cena     a cena da ficha ({ id, tipo, fala, dados })
//   c.id       id único no HTML · c.ini / c.dur  início e duração da cena no vídeo (segundos)
//   c.fala     { ini, fim } quando a voz fala nesta cena · c.palavras  [{ p, ini, fim }] com horário no vídeo
//   c.L, c.A   largura e altura da tela · c.vertical  true no 9:16 · c.est  estilo do canal
//   c.img      (só foto) { src, w, h } da imagem já copiada para o projeto
//   c.primeira true na 1ª cena do vídeo: ela começa ACESA (o quadro 0 vira a capa; nunca preto)
//   c.ultima   true na última cena · c.emenda  true se o formato emenda o fim no começo (loop do 9:16)
//   c.area     área segura do vertical para o conteúdo (pode começar mais abaixo se o canal reservar uma faixa no alto)
//   c.ficha    a ficha inteira (ex.: o número do documento)
const { desenharMapa } = require('./mapa');

// Área segura do vertical (9:16, tela 1080×1920): o que fica fora dela pode ser coberto pela interface das redes
// (abas no topo; descrição, nome do perfil e botões embaixo; coluna de curtir/comentar/compartilhar à direita).
// Usamos a medida mais rígida entre as publicadas (só existem medidas oficiais para anúncios):
//   - YouTube Shorts: modelo de anúncio vertical do Google — 288 px no topo (15%), 672 px embaixo (35%),
//     48 px à esquerda e 192 px à direita. https://services.google.com/fh/files/helpcenter/ytadsafezones.pdf
//   - Reels (Meta): 14% no topo, 35% embaixo, 6% (≈65 px) nas laterais — guia de anúncios da Meta.
//   - TikTok: modelos de área segura no TikTok Ads (a parte de baixo cresce com o tamanho da descrição).
// Resultado: texto importante só entre 288 e 1248 px de altura (15% a 65%) e entre 64 e 888 px de largura.
// `miolo`: onde termina o conteúdo da cena; a faixa de `miolo` até `y1` fica para a legenda palavra por palavra.
const AREA_SEGURA = { '9:16': { x0: 64, x1: 888, y0: 288, y1: 1248, miolo: 1040 } };

const f2 = n => (+n).toFixed(2);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// Instante em que a voz diz `alvo` (primeira palavra que começa igual) dentro da cena; senão, `padrao`.
function momento(c, alvo, padrao) {
  const a = norm(String(alvo || '').split(/\s+/)[0]);
  if (a) { const w = c.palavras.find(p => norm(p.p).startsWith(a)); if (w) return w.ini; }
  return padrao;
}

// Horário de cada palavra de um texto escrito, casando com a fala na ordem; o que não casa é interpolado.
function horariosDoTexto(c, palavrasTexto) {
  const t = []; let j = 0;
  for (const w of palavrasTexto) {
    const k = c.palavras.findIndex((p, i) => i >= j && norm(p.p) === norm(w) && norm(w));
    if (k >= 0) { t.push(c.palavras[k].ini); j = k + 1; } else t.push(null);
  }
  const ini = c.fala.ini, fim = Math.max(c.fala.ini + 0.5, c.fala.fim - 0.4);
  return t.map((x, i) => {
    if (x != null) return x;
    let a = i - 1; while (a >= 0 && t[a] == null) a--;
    let b = i + 1; while (b < t.length && t[b] == null) b++;
    const ta = a >= 0 ? t[a] : ini, tb = b < t.length ? t[b] : fim;
    return ta + (tb - ta) * (i - a) / (b - a);
  });
}

// entrada e saída de toda cena: sobe do preto e volta ao preto (corte de documentário).
// Exceção: a 1ª cena do vídeo já começa acesa. O quadro 0 é a capa que a rede mostra antes do play;
// se ele for preto, a capa fica preta (problema achado em 25 de 31 vídeos dos outros robôs).
const entradaSaida = c => (c.primeira
  ? `tl.set('#${c.id}',{opacity:1},${f2(c.ini)});\n`
  : `tl.fromTo('#${c.id}',{opacity:0},{opacity:1,duration:0.45,ease:'power1.out'},${f2(c.ini)});\n`)
  // a última cena de um formato em loop (9:16) não escurece: o vídeo emenda no quadro de abertura (motor/producao.js)
  + (c.ultima && c.emenda ? '' : `tl.to('#${c.id}',{opacity:0,duration:0.35,ease:'power1.in'},${f2(c.ini + c.dur - 0.35)});\n`);

// fundo comum: escuro com brilho dourado suave e uma grade de mapa antigo bem apagada
const fundo = c => `<div class="papel"></div><div class="grade-fundo"></div>`;

// ================================================================== TÍTULO
function titulo(c) {
  const d = c.cena.dados || {}, v = c.vertical, id = c.id;
  const letras = [...String(d.sobretitulo || '')].map((ch, i) => `<span class="letra" id="${id}-l${i}">${esc(ch)}</span>`).join('');
  const html = fundo(c) + `<div class="centro" id="${id}-g">
    <div class="ano" style="font-size:${v ? 290 : 260}px">${letras}</div>
    <div class="fio" id="${id}-fio" style="width:${v ? 520 : 640}px"></div>
    <div class="titulo" id="${id}-t" style="font-size:${v ? 82 : 76}px;max-width:${v ? 760 : 1500}px">${esc(d.titulo)}</div>
  </div>`;
  let js = entradaSaida(c);
  if (c.primeira) {
    // abertura do vídeo: ano e título já prontos no quadro 0 (capa); o movimento vem do fio que se desenha,
    // de um brilho que passa pelo ano e do zoom lento lá embaixo
    js += `tl.fromTo('#${id}-fio',{scaleX:0.15},{scaleX:1,duration:1.2,ease:'power2.inOut'},${f2(c.ini + 0.2)});\n`;
    [...String(d.sobretitulo || '')].forEach((_, i) => {
      js += `tl.fromTo('#${id}-l${i}',{y:0},{keyframes:[{y:-14,duration:0.25,ease:'power2.out'},{y:0,duration:0.35,ease:'power2.in'}]},${f2(c.ini + 0.4 + i * 0.1)});\n`;
    });
  } else {
    [...String(d.sobretitulo || '')].forEach((_, i) => {
      js += `tl.fromTo('#${id}-l${i}',{y:90,opacity:0,rotationX:-70},{y:0,opacity:1,rotationX:0,duration:0.8,ease:'power3.out'},${f2(c.ini + 0.3 + i * 0.13)});\n`;
    });
    js += `tl.fromTo('#${id}-fio',{scaleX:0},{scaleX:1,duration:0.9,ease:'power2.inOut'},${f2(c.ini + 0.9)});\n`;
    js += `tl.fromTo('#${id}-t',{y:30,opacity:0},{y:0,opacity:1,duration:0.8,ease:'power2.out'},${f2(c.ini + 1.25)});\n`;
  }
  js += `tl.fromTo('#${id}-g',{scale:1},{scale:1.06,duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  return { html, js };
}

// ================================================================== TEXTO (frase na tela, palavra acende quando é dita)
function texto(c) {
  const d = c.cena.dados || {}, v = c.vertical, id = c.id;
  const ws = String(d.texto || c.cena.fala).split(/\s+/).filter(Boolean);
  const dest = new Set((d.destaques || []).map(norm));
  const tempos = horariosDoTexto(c, ws);
  const html = fundo(c) + `<div class="centro" id="${id}-g"><div class="frase" style="font-size:${v ? 84 : 76}px;max-width:${v ? 780 : 1450}px">`
    + ws.map((w, i) => `<span class="pal${dest.has(norm(w)) ? ' dest' : ''}" id="${id}-w${i}">${esc(w)}</span>`).join(' ')
    + `</div>${d.autor ? `<div class="autor" id="${id}-a">— ${esc(d.autor)}</div>` : ''}</div>`;
  let js = entradaSaida(c);
  // na 1ª cena a frase já é legível no quadro 0 (0.6 em vez de quase apagada) e acende inteira na fala
  const apagada = c.primeira ? 0.6 : 0.14;
  ws.forEach((w, i) => {
    js += `tl.fromTo('#${id}-w${i}',{opacity:${apagada},y:${c.primeira ? 0 : 12}},{opacity:1,y:0,duration:0.35,ease:'power2.out'},${f2(tempos[i])});\n`;
    if (dest.has(norm(w))) js += `tl.fromTo('#${id}-w${i}',{scale:1.25},{scale:1,duration:0.5,ease:'back.out(2)'},${f2(tempos[i])});\n`;
  });
  if (d.autor) js += `tl.fromTo('#${id}-a',{opacity:0},{opacity:0.8,duration:0.6},${f2(c.fala.fim)});\n`;
  js += `tl.fromTo('#${id}-g',{scale:1},{scale:1.04,duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  return { html, js };
}

// ================================================================== NÚMERO (conta até o valor quando a voz diz)
function numero(c) {
  const d = c.cena.dados || {}, v = c.vertical, id = c.id;
  const t = momento(c, d.quando, c.fala.ini + 0.3);
  const html = fundo(c) + `<div class="brilho" id="${id}-b"></div><div class="centro" id="${id}-g">
    <div class="numero" style="font-size:${v ? 340 : 300}px">${esc(d.prefixo || '')}<span id="${id}-n">0</span>${esc(d.sufixo || '')}</div>
    <svg class="sublinha" width="${v ? 560 : 620}" height="40" viewBox="0 0 600 40" preserveAspectRatio="none">
      <path id="${id}-s" d="M10,28 C150,10 330,36 590,16" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>
    <div class="rotulo" id="${id}-r" style="font-size:${v ? 50 : 46}px">${esc(d.rotulo || '')}</div>
  </div>`;
  let js = entradaSaida(c);
  if (c.primeira) {
    // abertura do vídeo: o número já aparece inteiro no quadro 0 e "pulsa" quando a voz diz
    const valor = Number(d.valor) || 0;
    js += `tl.set('#${id}-n',{textContent:${valor}},${f2(c.ini)});\n`;
    js += `tl.fromTo('#${id}-g',{scale:1},{keyframes:[{scale:1.08,duration:0.3,ease:'power2.out'},{scale:1,duration:0.5,ease:'back.out(2)'}]},${f2(t)});\n`;
    js += `tl.fromTo('#${id}-b',{opacity:0.5,scale:0.9},{opacity:1,scale:1.15,duration:1.2,ease:'power2.out'},${f2(t)});\n`;
    js += `tl.to('#${id}-s',{strokeDashoffset:0,duration:0.7,ease:'power2.inOut'},${f2(c.ini + 0.2)});\n`;
    return { html, js };
  }
  js += `tl.fromTo('#${id}-n',{textContent:0},{textContent:${Number(d.valor) || 0},duration:1.5,ease:'power2.out',snap:{textContent:1}},${f2(t)});\n`;
  js += `tl.fromTo('#${id}-g',{scale:0.9},{scale:1,duration:0.7,ease:'back.out(1.8)'},${f2(t)});\n`;
  js += `tl.fromTo('#${id}-b',{opacity:0,scale:0.6},{opacity:1,scale:1.15,duration:1.2,ease:'power2.out'},${f2(t)});\n`;
  js += `tl.to('#${id}-s',{strokeDashoffset:0,duration:0.7,ease:'power2.inOut'},${f2(t + 0.9)});\n`;
  js += `tl.fromTo('#${id}-r',{opacity:0,y:20},{opacity:1,y:0,duration:0.6,ease:'power2.out'},${f2(t + 1.1)});\n`;
  return { html, js };
}

// ================================================================== LINHA DO TEMPO
function linha_do_tempo(c) {
  const d = c.cena.dados || {}, v = c.vertical, id = c.id;
  const evs = d.eventos || [];
  const n = evs.length;
  // horário de cada evento: a palavra-chave dita; os sem palavra ficam espalhados na fala
  const base = i => c.fala.ini + 0.2 + (Math.max(1, c.fala.fim - c.fala.ini - 1.2)) * i / Math.max(1, n - 1);
  const tempos = []; evs.forEach((e, i) => tempos.push(Math.max(i ? tempos[i - 1] + 0.5 : c.ini + 0.4, momento(c, e.quando, base(i)))));
  if (c.primeira && n) tempos[0] = c.ini;   // abertura do vídeo: o 1º evento já está na tela no quadro 0
  const S = c.area || AREA_SEGURA['9:16'];
  const ini = v ? S.y0 + 50 : 170, fim = v ? S.miolo - 50 : c.L - 170;   // trilho: vertical (de cima para baixo) ou horizontal
  const pos = i => n < 2 ? (ini + fim) / 2 : ini + (fim - ini) * i / (n - 1);
  const frac = i => n < 2 ? 1 : i / (n - 1);
  let html = fundo(c) + `<div class="tl-trilho ${v ? 'vert' : 'horiz'}" style="${v ? `left:200px;top:${ini}px;height:${fim - ini}px` : `top:${c.A * 0.5}px;left:${ini}px;width:${fim - ini}px`}"></div>
    <div class="tl-prog ${v ? 'vert' : 'horiz'}" id="${id}-p" style="${v ? `left:200px;top:${ini}px;height:${fim - ini}px` : `top:${c.A * 0.5}px;left:${ini}px;width:${fim - ini}px`}"></div>`;
  evs.forEach((e, i) => {
    const caixa = v ? `left:250px;top:${pos(i) - 40}px;text-align:left;width:${S.x1 - 250 - 10}px`
      : `left:${pos(i) - 210}px;width:420px;text-align:center;top:${c.A * 0.5 - (i % 2 ? -50 : 190)}px`;
    html += `<div class="tl-ponto" id="${id}-d${i}" style="${v ? `left:${200 - 17}px;top:${pos(i) - 17}px` : `left:${pos(i) - 17}px;top:${c.A * 0.5 - 17}px`}"></div>
      <div class="tl-ev" id="${id}-e${i}" style="${caixa}"><div class="tl-data" style="font-size:${v ? 56 : 50}px">${esc(e.data)}</div>
      <div class="tl-texto" style="font-size:${v ? 40 : 34}px">${esc(e.texto)}</div></div>`;
  });
  let js = entradaSaida(c);
  // a barra vermelha cresce de evento em evento: UMA animação com pausas (o render pula no tempo; várias se atropelam)
  const eixo = v ? 'scaleY' : 'scaleX';
  const passos = []; let agora = c.ini;
  evs.forEach((e, i) => {
    if (!i) return;
    const iniPasso = Math.max(agora, tempos[i] - 0.6);
    if (iniPasso > agora + 0.01) passos.push({ [eixo]: +frac(i - 1).toFixed(3), duration: +(iniPasso - agora).toFixed(3), ease: 'none' });
    passos.push({ [eixo]: +frac(i).toFixed(3), duration: +(tempos[i] - iniPasso).toFixed(3) || 0.3, ease: 'power2.inOut' });
    agora = iniPasso + (passos[passos.length - 1].duration);
  });
  js += `tl.set('#${id}-p',{${eixo}:0},${f2(c.ini)});\n`;
  if (passos.length) js += `tl.to('#${id}-p',{keyframes:${JSON.stringify(passos)}},${f2(c.ini)});\n`;
  evs.forEach((e, i) => {
    const t = tempos[i];
    if (c.primeira && !i) return;   // abertura do vídeo: o 1º evento já nasce na tela (capa), sem surgir do nada
    js += `tl.fromTo('#${id}-d${i}',{scale:0},{scale:1,duration:0.45,ease:'back.out(2.5)'},${f2(t)});\n`;
    js += `tl.fromTo('#${id}-e${i}',{opacity:0,${v ? 'x:30' : 'y:20'}},{opacity:1,${v ? 'x:0' : 'y:0'},duration:0.5,ease:'power2.out'},${f2(t)});\n`;
    if (i) js += `tl.to('#${id}-e${i - 1}',{opacity:0.45,duration:0.4},${f2(t)});\ntl.to('#${id}-d${i - 1}',{backgroundColor:'${c.est.pergaminho}',duration:0.4},${f2(t)});\n`;
  });
  return { html, js };
}

// Pintura inteira com moldura + nome ao lado (horizontal) ou embaixo (vertical)
function fotoInteira(c, d, src, w, h) {
  const v = c.vertical, id = c.id, S = c.area || AREA_SEGURA['9:16'];
  // no vertical, quadro + nome + cargo + crédito cabem entre o topo da área segura e a faixa da legenda
  const yQ = v ? S.y0 + 12 : 0;
  const altTexto = 50 + (d.legenda ? 95 : 0) + (d.subtitulo ? 65 : 0) + (d.credito ? 60 : 0);
  const altQ = v ? Math.min(c.A * 0.55, (S.x1 - S.x0) * 0.9 * h / w, S.miolo - yQ - altTexto) : c.A * 0.80;
  const largQ = altQ * w / h;
  const xQ = v ? S.x0 + (S.x1 - S.x0 - largQ) / 2 : c.L * 0.30 - largQ / 2;
  const yQh = v ? yQ : (c.A - altQ) / 2;
  const [fx, fy] = d.foco || [0.5, 0.3];
  const texto = v ? `left:${S.x0}px;right:${c.L - S.x1}px;top:${(yQ + altQ + 50).toFixed(0)}px;text-align:center`
    : `left:${(xQ + largQ + 110).toFixed(0)}px;right:110px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center`;
  const html = `<div class="foto-desfoque" id="${id}-bg" style="background-image:url('${src}')"></div>
    <div class="foto-palco"><div class="quadro" id="${id}-q" style="left:${xQ.toFixed(0)}px;top:${yQh.toFixed(0)}px;width:${largQ.toFixed(0)}px;height:${altQ.toFixed(0)}px;transform-origin:${(fx * 100).toFixed(0)}% ${(fy * 100).toFixed(0)}%">
      <div class="quadro-img" style="background-image:url('${src}')"></div></div></div>
    <div class="vinheta-foto"></div>
    <div class="retrato-txt" style="${texto}">
      ${d.legenda ? `<div class="retrato-nome" id="${id}-n" style="font-size:${v ? 72 : 84}px">${esc(d.legenda)}</div>` : ''}
      ${d.subtitulo ? `<div class="retrato-sub" id="${id}-s" style="font-size:${v ? 38 : 40}px">${esc(d.subtitulo)}</div>` : ''}
      ${d.credito ? `<div class="retrato-cred" id="${id}-c">${esc(d.credito)}</div>` : ''}
    </div>`;
  let js = entradaSaida(c);
  js += `tl.fromTo('#${id}-bg',{scale:1.15},{scale:1.3,duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  js += `tl.fromTo('#${id}-q',{scale:1,rotationY:${v ? 0 : 6},y:20},{scale:1.07,rotationY:${v ? 0 : -2},y:0,duration:${f2(c.dur)},ease:'sine.inOut'},${f2(c.ini)});\n`;
  ['n', 's', 'c'].forEach((k, i) => { if ((k === 'n' && d.legenda) || (k === 's' && d.subtitulo) || (k === 'c' && d.credito))
    js += `tl.fromTo('#${id}-${k}',{opacity:0,${v ? 'y:24' : 'x:-40'}},{opacity:${k === 'c' ? 0.7 : 1},${v ? 'y:0' : 'x:0'},duration:0.7,ease:'power3.out'},${f2(c.ini + 0.5 + i * 0.25)});\n`; });
  return { html, js };
}

// ================================================================== FOTO (pintura ou foto antiga com câmera e profundidade)
function foto(c) {
  const d = c.cena.dados || {}, v = c.vertical, id = c.id;
  const { src, w, h } = c.img;
  // Retrato em pé numa tela deitada: cobrir a tela cortaria o rosto. Então a pintura aparece INTEIRA, com moldura,
  // de um lado; do outro, o nome; no fundo, a própria pintura desfocada. (enquadramento: 'inteiro' | 'cobrir' força)
  const inteiro = d.enquadramento === 'inteiro' || (d.enquadramento !== 'cobrir' && (c.L / c.A) / (w / h) > 1.5);
  if (inteiro) return fotoInteira(c, d, src, w, h);
  const s = Math.max(c.L / w, c.A / h) * 1.12;              // cobre a tela com 12% de sobra para a câmera andar
  const W = w * s, H = h * s;
  const [fx, fy] = d.foco || [0.5, 0.5];
  const sobraX = (W - c.L) / 2;
  // no vertical, uma pintura deitada vira uma panorâmica: a câmera passeia por ela (no máximo 60% da sobra)
  let camera = d.camera || (v && W > c.L * 1.6 ? 'panoramica' : 'aproximar');
  const centroX = Math.max(-sobraX, Math.min(sobraX, (0.5 - fx) * W));
  const de = {}, para = {};
  if (camera === 'afastar') { de.scale = 1.14; para.scale = 1; }
  else if (camera === 'panoramica' || camera === 'direita' || camera === 'esquerda') {
    const passo = Math.min(sobraX, v ? sobraX * 0.6 : sobraX);
    const sentido = camera === 'esquerda' ? -1 : 1;
    de.x = centroX + sentido * passo * 0.5; para.x = centroX - sentido * passo * 0.5; de.scale = 1; para.scale = 1.04;
  } else { de.scale = 1; para.scale = 1.14; }
  const sobraY = (H - c.A) / 2;
  const centroY = Math.max(-sobraY, Math.min(sobraY, (0.5 - fy) * H * 0.8));
  de.y = centroY; para.y = centroY;                          // o ponto de interesse (rosto, cena) fica na tela
  de.rotationY = -3; para.rotationY = 3;
  const S = c.area || AREA_SEGURA['9:16'];
  // canal com plaquinha no alto do vertical: o crédito desce para junto da legenda (no alto ele cairia em cima do rosto)
  const juntos = v && S.y0 > AREA_SEGURA['9:16'].y0;
  const pe = `<div style="position:absolute;bottom:${c.A - S.miolo + 10}px;left:${S.x0}px;max-width:${S.x1 - S.x0}px;display:flex;flex-direction:column;align-items:flex-start;gap:10px">
      ${d.credito ? `<div class="credito" style="position:static;max-width:100%;text-align:left">${esc(d.credito)}</div>` : ''}
      ${d.legenda ? `<div class="foto-leg" id="${id}-lg" style="position:static;max-width:100%;font-size:44px">${esc(d.legenda)}</div>` : ''}</div>`;
  const html = `<div class="foto-palco"><div class="foto" id="${id}-f" style="width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;left:${((c.L - W) / 2).toFixed(0)}px;top:${((c.A - H) / 2).toFixed(0)}px;background-image:url('${src}');transform-origin:${(fx * 100).toFixed(0)}% ${(fy * 100).toFixed(0)}%"></div></div>
    <div class="vinheta-foto"></div>
    ${juntos ? pe : ''}${d.legenda && !juntos ? `<div class="foto-leg" id="${id}-lg" style="font-size:${v ? 44 : 40}px;${v ? `bottom:${c.A - S.miolo + 10}px;left:${S.x0}px;max-width:${S.x1 - S.x0}px` : 'top:90px'}">${esc(d.legenda)}</div>` : ''}
    ${d.credito && !juntos ? `<div class="credito" style="${v ? `top:${S.y0 + 8}px;right:${c.L - S.x1}px;max-width:${S.x1 - S.x0}px` : 'top:40px;right:50px'}">${esc(d.credito)}</div>` : ''}`;
  let js = entradaSaida(c);
  js += `tl.fromTo('#${id}-f',${JSON.stringify(de)},${JSON.stringify(Object.assign(para, { duration: +f2(c.dur), ease: 'sine.inOut' }))},${f2(c.ini)});\n`;
  if (d.legenda) js += `tl.fromTo('#${id}-lg',{opacity:0,x:-30},{opacity:1,x:0,duration:0.6,ease:'power2.out'},${f2(c.ini + 0.6)});\n`;
  return { html, js };
}

// ================================================================== MAPA (rota desenhada no tempo da fala)
function mapa(c) {
  const d = c.cena.dados || {}, v = c.vertical, id = c.id, e = c.est, S = c.area || AREA_SEGURA['9:16'];
  const m = desenharMapa({ L: c.L, A: c.A, pontos: d.pontos || [], rota: d.rota || [],
    area: v ? [[S.x0 + 60, S.y0 + 110], [S.x1 - 80, S.miolo - 60]] : [[200, 110], [c.L - 200, c.A - 170]] });
  const limiteDireito = S.x1 - 70;   // 9:16: nome que passaria daqui vai para o lado esquerdo do ponto (folga para o zoom)
  // cada cidade chega na rota quando a voz diz o nome dela (sem nome dito: espalhadas na fala)
  const cid = m.cidades.slice().sort((a, b) => a.fracao - b.fracao);
  const base = i => c.fala.ini + 0.3 + Math.max(1, c.fala.fim - c.fala.ini - 0.8) * i / Math.max(1, cid.length - 1);
  const tempos = []; cid.forEach((p, i) => tempos.push(Math.max(i ? tempos[i - 1] + 0.6 : c.ini + 0.5, momento(c, p.quando, base(i)))));
  const rotulo = (p, i) => {
    const largura = String(p.nome).length * (v ? 50 : 44) * 0.56;   // largura aproximada do nome escrito
    const esquerda = v ? p.x + 26 + largura > limiteDireito : p.x > c.L * 0.7;   // 16:9: regra de antes
    return `<g id="${id}-c${i}" opacity="0"><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="13" fill="${e.lacre}" stroke="${e.pergaminho}" stroke-width="4"/>
      <text x="${(p.x + (esquerda ? -26 : 26)).toFixed(1)}" y="${(p.y + 14).toFixed(1)}" text-anchor="${esquerda ? 'end' : 'start'}" class="mapa-nome" font-size="${v ? 50 : 44}">${esc(p.nome)}</text></g>`;
  };
  const [x0, y0] = m.amostras[0] || [c.L / 2, c.A / 2];
  const html = `<svg class="mapa" width="${c.L}" height="${c.A}" viewBox="0 0 ${c.L} ${c.A}"><g id="${id}-cam">
      <rect x="-50" y="-50" width="${c.L + 100}" height="${c.A + 100}" fill="${e.mar}"/>
      <path d="${m.gradeD}" fill="none" stroke="${e.pergaminho}" stroke-opacity="0.10" stroke-width="1.5"/>
      <path d="${m.terraD}" fill="${e.pergaminho}" fill-opacity="0.92" stroke="#8a7550" stroke-width="2"/>
      <path d="${m.rotaD}" fill="none" stroke="${e.lacre}" stroke-opacity="0.35" stroke-width="16" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" id="${id}-rb"/>
      <path d="${m.rotaD}" fill="none" stroke="${e.lacre}" stroke-width="6" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" id="${id}-r"/>
      ${cid.map(rotulo).join('')}
      <g id="${id}-barco" transform="translate(${x0.toFixed(1)},${y0.toFixed(1)})"><circle r="26" fill="${e.ouro}" opacity="0.28"/><circle r="11" fill="${e.ouro}"/></g>
    </g></svg>
    <div class="vinheta-foto"></div>
    ${d.rotulo ? `<div class="mapa-rotulo" style="${v ? `top:${S.y0 + 8}px;left:${S.x0}px;max-width:${S.x1 - S.x0}px` : 'bottom:150px;left:60px'}">${esc(d.rotulo)}</div>` : ''}`;
  let js = entradaSaida(c);
  js += `tl.fromTo('#${id}-cam',{scale:1},{scale:1.07,svgOrigin:'${c.L / 2} ${c.A / 2}',duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  // a rota avança de cidade em cidade e o barquinho anda junto. Cada um é UMA animação só (com pausas nas cidades):
  // o render pula para qualquer instante, e várias animações no mesmo traço se atropelavam (rota inteira com o barco parado).
  const idx = f => { let k = 0; while (k < m.fracoes.length - 1 && m.fracoes[k] < f) k++; return k; };
  const traco = [], barco = [];
  let agora = tempos[0] || c.ini;
  cid.forEach((p, i) => {
    js += `tl.to('#${id}-c${i}',{opacity:1,duration:0.4},${f2(tempos[i])});\n`;
    js += `tl.fromTo('#${id}-c${i} circle',{scale:0,transformOrigin:'50% 50%'},{scale:1,duration:0.5,ease:'back.out(3)'},${f2(tempos[i])});\n`;
    if (i === cid.length - 1) return;
    const t0 = tempos[i], t1 = tempos[i + 1], f0 = p.fracao, f1 = cid[i + 1].fracao;
    const dur = Math.max(0.4, t1 - t0 - 0.15);
    if (t0 > agora + 0.01) {   // pausa na cidade até a voz seguir
      traco.push({ strokeDashoffset: +(1 - f0).toFixed(4), duration: +(t0 - agora).toFixed(3), ease: 'none' });
      const [px, py] = m.amostras[idx(f0)];
      barco.push({ x: +px.toFixed(1), y: +py.toFixed(1), duration: +(t0 - agora).toFixed(3), ease: 'none' });
    }
    traco.push({ strokeDashoffset: +(1 - f1).toFixed(4), duration: +dur.toFixed(3), ease: 'none' });
    const a = idx(f0), b = idx(f1);
    for (let k = a + 1; k <= b; k++) barco.push({ x: +m.amostras[k][0].toFixed(1), y: +m.amostras[k][1].toFixed(1), duration: +(dur * (m.fracoes[k] - m.fracoes[k - 1]) / Math.max(1e-6, f1 - f0)).toFixed(3), ease: 'none' });
    agora = t0 + dur;
  });
  const f0 = cid.length ? cid[0].fracao : 0;
  js += `tl.set('#${id}-r, #${id}-rb',{strokeDashoffset:${(1 - f0).toFixed(4)}},${f2(c.ini)});\n`;
  js += `tl.set('#${id}-barco',{x:${x0.toFixed(1)},y:${y0.toFixed(1)}},${f2(c.ini)});\n`;
  if (traco.length) js += `tl.to('#${id}-r, #${id}-rb',{keyframes:${JSON.stringify(traco)}},${f2(tempos[0])});\n`;
  if (barco.length) js += `tl.to('#${id}-barco',{keyframes:${JSON.stringify(barco)}},${f2(tempos[0])});\n`;
  return { html, js };
}

const TIPOS = { titulo, texto, numero, linha_do_tempo, foto, mapa };
module.exports = { TIPOS, AREA_SEGURA, momento, horariosDoTexto, norm, esc, f2 };

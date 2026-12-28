// ✨ Novidades visuais do piloto (22/12/2026). Quatro peças que qualquer canal pode usar pela ficha:
//   1. marcas     palavra grifada, circulada ou sublinhada "à mão" na cena `texto`      → dados.marcas
//   2. luz        um clarão quente que atravessa a tela no corte entre duas cenas       → cena.transicao: "luz"
//   3. diagrama   caixas e setas que se desenham quando a voz fala delas                → tipo "diagrama"
//   4. icone      ícone animado em Lottie (JSON) ao lado de um texto grande             → tipo "icone"
// Regra de ouro: tudo é função do tempo da linha `tl`. O render pula para qualquer instante, então nada aqui pode
// usar relógio próprio, sorteio (Math.random) ou animação que "toca sozinha".
const base = () => require('./cenas');   // chamado só na hora de usar: cenas.js também carrega este arquivo

// Número "sorteado" sempre igual para o mesmo texto (0 a 1): o traço parece feito à mão, mas o render é repetível.
function sorte(texto, n) {
  let h = 2166136261 ^ n;
  for (const ch of String(texto)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ================================================================== 1. MARCAS (caneta sobre a palavra)
const ESTILOS_DE_MARCA = ['grifo', 'circulo', 'sublinhado'];

// { palavra normalizada → estilo }, a partir de dados.marcas: [{ palavra, estilo }]
function mapaDeMarcas(d) {
  const { norm } = base();
  return new Map((d.marcas || []).map(m => [norm(m.palavra), m.estilo || 'grifo']));
}

// O desenho fica dentro do <span> da palavra e estica com ela; por isso as medidas aqui são só proporções.
function desenhoDaMarca(id, palavra, estilo) {
  const W = Math.max(80, String(palavra).length * 30), H = 60;
  const j = (n, amp) => (sorte(palavra, n) - 0.5) * 2 * amp;   // tremidinha da mão
  let d;
  if (estilo === 'circulo') {
    // uma volta e um pouquinho, com o fim passando do começo (ninguém fecha o círculo certinho)
    d = `M${W * 0.16},${10 + j(1, 3)} C${W * 0.45},${-3 + j(2, 2)} ${W * 0.97},${0 + j(3, 3)} ${W * 0.985},${30 + j(4, 3)}`
      + ` C${W},${58 + j(5, 2)} ${W * 0.55},${61 + j(6, 2)} ${W * 0.3},${58 + j(7, 2)}`
      + ` C${W * 0.03},${54 + j(8, 2)} ${-W * 0.01},${30 + j(9, 4)} ${W * 0.07},${17 + j(10, 3)}`
      + ` C${W * 0.14},${5 + j(11, 2)} ${W * 0.34},${0 + j(12, 2)} ${W * 0.52},${3 + j(13, 2)}`;
  } else if (estilo === 'sublinhado') {
    d = `M${2 + j(1, 2)},${55 + j(2, 2)} C${W * 0.3},${50 + j(3, 3)} ${W * 0.7},${58 + j(4, 3)} ${W - 2},${52 + j(5, 2)}`;
  } else {
    // pontas retas e na mesma altura: duas palavras grifadas seguidas viram uma faixa só
    d = `M0,34 C${W * 0.35},34 ${W * 0.4},${34 + j(2, 4)} ${W * 0.5},${34 + j(2, 4)} S${W * 0.7},34 ${W},34`;
  }
  return `<svg class="marca ${estilo}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path id="${id}" d="${d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>`;
}

// A caneta passa logo depois que a palavra é dita. O círculo é mais demorado que o risco.
function animarMarca(id, estilo, t) {
  const { f2 } = base();
  return `tl.fromTo('#${id}',{strokeDashoffset:1},{strokeDashoffset:0,duration:${estilo === 'circulo' ? 0.65 : 0.4},ease:'power2.inOut'},${f2(t + 0.2)});\n`;
}

// ================================================================== 2. LUZ NO CORTE
const LUZ_ANTES = 0.5, LUZ_DEPOIS = 0.8;   // segundos antes e depois do corte
const TRANSICOES = ['luz'];
function luzNoCorte(id, corte, L, A) {
  const { f2 } = base();
  const t0 = Math.max(0, corte - LUZ_ANTES), dur = LUZ_ANTES + LUZ_DEPOIS, subida = corte - t0;
  const D = Math.max(L, A);
  // três manchas com velocidades diferentes: parece luz entrando na lente, não uma faixa passando
  const manchas = [['quente', 1.0, -0.75, 0.55, 0.05], ['ouro', 0.75, -0.95, 0.75, 0.35], ['branca', 0.45, -0.6, 0.95, 0.2]];
  const html = `<div class="luz" id="${id}">` + manchas.map(([cor, tam, , , y], i) =>
    `<div class="luz-mancha ${cor}" id="${id}-m${i}" style="width:${Math.round(D * tam)}px;height:${Math.round(D * tam)}px;top:${Math.round(A * y - D * tam * 0.25)}px"></div>`).join('') + '</div>';
  let js = `tl.fromTo('#${id}',{autoAlpha:0},{keyframes:[{autoAlpha:1,duration:${subida.toFixed(3)},ease:'power2.in'},{autoAlpha:0,duration:${LUZ_DEPOIS},ease:'power2.out'}]},${f2(t0)});\n`;
  manchas.forEach(([, tam, de, ate], i) => {
    js += `tl.fromTo('#${id}-m${i}',{x:${Math.round(L * de)}},{x:${Math.round(L * ate + (L - D * tam) / 2)},duration:${f2(dur)},ease:'sine.inOut'},${f2(t0)});\n`;
  });
  return { html, js };
}

// ================================================================== 3. DIAGRAMA
// dados.caixas: [{ texto, quando, destaque }] (2 a 5). No 16:9 elas vão da esquerda para a direita; no 9:16, de cima
// para baixo. Cada caixa se desenha quando a voz chega nela, e a seta sai da anterior um pouco antes.
const CAIXAS_MAX = 5;
function diagrama(c) {
  const { momento, esc, f2, AREA_SEGURA, entradaSaida, fundo } = base();
  const d = c.cena.dados || {}, v = c.vertical, id = c.id, S = AREA_SEGURA['9:16'];
  const cx = d.caixas || [], n = cx.length;
  const padrao = i => c.fala.ini + 0.2 + Math.max(1, c.fala.fim - c.fala.ini - 1.2) * i / Math.max(1, n - 1);
  const tempos = [];
  cx.forEach((b, i) => tempos.push(Math.max(i ? tempos[i - 1] + 0.7 : c.ini + 0.4, momento(c, b.quando, padrao(i)))));
  if (c.primeira && n) tempos[0] = c.ini;   // abertura do vídeo: a 1ª caixa já está pronta na capa

  // área útil e tamanho de cada caixa
  const topo = d.titulo ? (v ? 110 : 130) : 0;
  const a = v ? { x0: S.x0, x1: S.x1, y0: S.y0 + 10 + topo, y1: S.miolo - 10 } : { x0: 110, x1: c.L - 110, y0: 130 + topo, y1: c.A - 190 };
  const vao = v ? Math.min(80, 300 / n) : Math.min(130, 420 / n);
  const larg = v ? 640 : (a.x1 - a.x0 - vao * (n - 1)) / n;
  const alt = v ? Math.min(190, (a.y1 - a.y0 - vao * (n - 1)) / n) : 300;
  const desvio = v ? (a.x1 - a.x0 - larg) * 0.22 : 70;   // zigue-zague leve: as setas fazem curva e a tela respira
  const caixas = cx.map((b, i) => v
    ? { x: (a.x0 + a.x1 - larg) / 2 + (i % 2 ? desvio : -desvio), y: a.y0 + (a.y1 - a.y0 - (alt * n + vao * (n - 1))) / 2 + i * (alt + vao) }
    : { x: a.x0 + i * (larg + vao), y: (a.y0 + a.y1 - alt) / 2 + (i % 2 ? desvio : -desvio) });
  // letra que cabe: a palavra mais comprida manda, e o texto todo em no máximo 3 linhas
  const letra = b => {
    const maior = Math.max(...String(b.texto).split(/\s+/).map(w => w.length)), total = String(b.texto).length;
    const util = larg - 48;
    return Math.floor(Math.min(v ? 54 : 64, util / (maior * 0.6), util * (v ? 2 : 3) * 0.85 / (total * 0.55), alt / (v ? 2.6 : 3.8)));
  };
  let svg = '', divs = '', js = entradaSaida(c);
  cx.forEach((b, i) => {
    const p = caixas[i], t = tempos[i], pronta = c.primeira && !i, cls = b.destaque ? ' destaque' : '';
    // contorno começando no canto de cima à esquerda, como se fosse riscado
    const r = 14, X = p.x, Y = p.y, W = larg, H = alt;
    const contorno = `M${X + r},${Y} H${X + W - r} Q${X + W},${Y} ${X + W},${Y + r} V${Y + H - r} Q${X + W},${Y + H} ${X + W - r},${Y + H} H${X + r} Q${X},${Y + H} ${X},${Y + H - r} V${Y + r} Q${X},${Y} ${X + r},${Y} Z`;
    svg += `<path class="dg-fundo${cls}" id="${id}-f${i}" d="${contorno}"/><path class="dg-borda${cls}" id="${id}-b${i}" d="${contorno}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${pronta ? 0 : 1}"/>`;
    divs += `<div class="dg-texto${cls}" id="${id}-t${i}" style="left:${X.toFixed(0)}px;top:${Y.toFixed(0)}px;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;font-size:${letra(b)}px">${esc(b.texto)}</div>`;
    if (!pronta) {
      js += `tl.fromTo('#${id}-b${i}',{strokeDashoffset:1},{strokeDashoffset:0,duration:0.55,ease:'power2.inOut'},${f2(t)});\n`;
      js += `tl.fromTo('#${id}-f${i}',{opacity:0},{opacity:1,duration:0.4,ease:'power1.out'},${f2(t + 0.2)});\n`;
      js += `tl.fromTo('#${id}-t${i}',{opacity:0,y:14},{opacity:1,y:0,duration:0.4,ease:'power2.out'},${f2(t + 0.25)});\n`;
    }
    if (!i) return;
    // seta da caixa anterior até esta: sai de um lado, faz a curva e chega de frente
    const q = caixas[i - 1], folga = 12;
    const de = v ? [q.x + larg / 2, q.y + alt + folga] : [q.x + larg + folga, q.y + alt / 2];
    const ate = v ? [p.x + larg / 2, p.y - folga] : [p.x - folga, p.y + alt / 2];
    const meio = v ? (de[1] + ate[1]) / 2 : (de[0] + ate[0]) / 2;
    const curva = v ? `M${de} C${de[0]},${meio} ${ate[0]},${meio} ${ate}` : `M${de} C${meio},${de[1]} ${meio},${ate[1]} ${ate}`;
    const k = 18;
    const ponta = v ? `M${ate[0] - k},${ate[1] - k} L${ate} L${ate[0] + k},${ate[1] - k}` : `M${ate[0] - k},${ate[1] - k} L${ate} L${ate[0] - k},${ate[1] + k}`;
    svg += `<path class="dg-seta" id="${id}-s${i}" d="${curva}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/><path class="dg-seta" id="${id}-p${i}" d="${ponta}" opacity="0"/>`;
    const ts = Math.max(tempos[i - 1] + 0.3, t - 0.45);
    js += `tl.fromTo('#${id}-s${i}',{strokeDashoffset:1},{strokeDashoffset:0,duration:${f2(Math.max(0.3, t - ts))},ease:'power2.inOut'},${f2(ts)});\n`;
    js += `tl.fromTo('#${id}-p${i}',{opacity:0},{opacity:1,duration:0.12,ease:'none'},${f2(Math.max(ts + 0.25, t - 0.08))});\n`;
  });
  const titulo = d.titulo ? `<div class="dg-titulo" style="${v ? `left:${S.x0}px;right:${c.L - S.x1}px;top:${S.y0 + 14}px;font-size:58px` : 'left:0;right:0;top:90px;font-size:66px'}">${esc(d.titulo)}</div>` : '';
  const html = fundo(c) + `<div class="dg" id="${id}-g"><svg class="dg-svg" width="${c.L}" height="${c.A}" viewBox="0 0 ${c.L} ${c.A}">${svg}</svg>${titulo}${divs}</div>`;
  js += `tl.fromTo('#${id}-g',{scale:1},{scale:${v ? 1.0 : 1.03},duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  return { html, js };
}

// ================================================================== 4. ÍCONE ANIMADO (Lottie)
// dados: { lottie: caminho do .json (relativo à ficha), texto, rotulo, quando }. O arquivo é lido pelo producao.js
// (c.lottie). Quem manda no quadro do desenho é a linha do tempo, e não o tocador do Lottie: assim o render é exato.
function icone(c) {
  const { momento, esc, f2, AREA_SEGURA, entradaSaida, fundo } = base();
  const d = c.cena.dados || {}, v = c.vertical, id = c.id, S = AREA_SEGURA['9:16'], a = c.lottie;
  const t = momento(c, d.quando, c.fala.ini + 0.3);
  const lado = v ? 440 : 660;
  const letra = Math.min(v ? 150 : 190, Math.floor((v ? 760 : 880) / (String(d.texto || '').length * 0.52)));
  const html = fundo(c) + `<div class="ic" style="${v ? `flex-direction:column;top:${S.y0}px;bottom:${c.A - S.miolo}px;left:${S.x0}px;right:${c.L - S.x1}px` : 'inset:0 0 90px 0;gap:70px'}">
    <div class="ic-desenho" id="${id}-lt" style="width:${lado}px;height:${lado}px"></div>
    <div class="ic-textos" style="${v ? 'text-align:center' : 'text-align:left'}"><div class="ic-texto" id="${id}-t" style="font-size:${letra}px">${esc(d.texto || '')}</div>
    ${d.rotulo ? `<div class="rotulo" id="${id}-r" style="font-size:${v ? 40 : 42}px">${esc(d.rotulo)}</div>` : ''}</div></div>`;
  let js = entradaSaida(c);
  js += `tl.fromTo(quadroLottie('#${id}-lt',${JSON.stringify(a).replace(/</g, '\\u003c')}),{q:0},{q:${f2(c.dur * a.fr)},duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  if (!c.primeira) {
    js += `tl.fromTo('#${id}-lt',{opacity:0,scale:0.8},{opacity:1,scale:1,duration:0.7,ease:'back.out(1.6)'},${f2(c.ini + 0.15)});\n`;
    js += `tl.fromTo('#${id}-t',{opacity:0,scale:0.85},{opacity:1,scale:1,duration:0.5,ease:'back.out(2)'},${f2(t)});\n`;
    if (d.rotulo) js += `tl.fromTo('#${id}-r',{opacity:0,y:20},{opacity:1,y:0,duration:0.5,ease:'power2.out'},${f2(t + 0.45)});\n`;
  } else js += `tl.fromTo('#${id}-t',{scale:1},{keyframes:[{scale:1.06,duration:0.3,ease:'power2.out'},{scale:1,duration:0.4,ease:'back.out(2)'}]},${f2(t)});\n`;
  return { html, js, continuo: true };   // continuo: o desenho mexe o tempo todo, não precisa do reflexo dourado
}

// Vai no <script> do projeto quando há ícone. Devolve um objeto cujo campo `q` É o quadro do desenho: quando a linha
// do tempo muda q (para frente ou para trás), o desenho acompanha, voltando ao começo ao completar a volta.
// O nome global `lottie` some da página para o HyperFrames não tentar mandar no mesmo desenho.
const SCRIPT_LOTTIE = `const LOTTIE = window.lottie; delete window.lottie;
function quadroLottie(alvo, dados) {
  const a = LOTTIE.loadAnimation({ container: document.querySelector(alvo), renderer: 'svg', loop: false, autoplay: false, animationData: dados });
  const volta = dados.op - dados.ip; let q = 0;
  a.goToAndStop(0, true);
  return { get q() { return q; }, set q(v) { q = +v; a.goToAndStop(q % volta, true); } };
}`;

// ------------------------------------------------------------------ conferência da ficha (erros em português)
function problemasDaCena(cena) {
  const d = cena.dados || {}, erros = [], { norm } = base();
  if (cena.transicao && !TRANSICOES.includes(cena.transicao)) erros.push(`transicao "${cena.transicao}" não existe (há: ${TRANSICOES.join(', ')})`);
  if (cena.tipo === 'diagrama') {
    const n = (d.caixas || []).length;
    if (n < 2 || n > CAIXAS_MAX) erros.push(`diagrama precisa de 2 a ${CAIXAS_MAX} caixas (tem ${n})`);
    if ((d.caixas || []).some(b => !String(b.texto || '').trim())) erros.push('diagrama com caixa sem texto');
  }
  if (cena.tipo === 'icone' && !d.lottie) erros.push('icone sem dados.lottie');
  if (cena.tipo === 'texto') {
    const ws = new Set(String(d.texto || cena.fala || '').split(/\s+/).map(norm));
    (d.marcas || []).forEach(m => {
      if (!ws.has(norm(m.palavra))) erros.push(`marca em "${m.palavra}", que não está no texto (uma palavra por marca)`);
      if (m.estilo && !ESTILOS_DE_MARCA.includes(m.estilo)) erros.push(`estilo de marca "${m.estilo}" não existe (há: ${ESTILOS_DE_MARCA.join(', ')})`);
    });
  }
  return erros;
}

// ------------------------------------------------------------------ CSS (cores e fontes do canal)
function cssNovidades(est, vertical, rgba) {
  const tit = `'${est.fonte_titulo}', Georgia, serif`;
  void vertical;
  return `
.pal.marcada{position:relative;isolation:isolate}
.marca{position:absolute;overflow:visible;pointer-events:none;fill:none}
.marca path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.marca.grifo{left:-.12em;top:.16em;width:calc(100% + .24em);height:1.1em;z-index:-1}.marca.grifo path{stroke:${rgba(est.ouro, 0.5)};stroke-width:34;stroke-linecap:butt}
.marca.circulo{left:-.3em;top:-.12em;width:calc(100% + .6em);height:1.5em}.marca.circulo path{stroke:${est.lacre};stroke-width:4.5}
.marca.sublinhado{left:-.05em;top:.2em;width:calc(100% + .1em);height:1.1em}.marca.sublinhado path{stroke:${est.lacre};stroke-width:5}
.luz{position:absolute;inset:0;z-index:10;overflow:hidden;pointer-events:none;mix-blend-mode:screen;visibility:hidden;opacity:0}
.luz-mancha{position:absolute;left:0;border-radius:50%}
.luz-mancha.quente{background:radial-gradient(circle, rgba(255,110,40,.85), rgba(255,80,20,.35) 40%, transparent 68%)}
.luz-mancha.ouro{background:radial-gradient(circle, ${rgba(est.ouro, 0.9)}, ${rgba(est.ouro, 0.3)} 42%, transparent 68%)}
.luz-mancha.branca{background:radial-gradient(circle, rgba(255,244,214,.95), rgba(255,226,160,.4) 38%, transparent 66%)}
.dg,.dg-svg{position:absolute;inset:0}
.dg-fundo{fill:${est.pergaminho};fill-opacity:.07}.dg-fundo.destaque{fill:${est.lacre};fill-opacity:.92}
.dg-borda{fill:none;stroke:${est.ouro};stroke-width:4;stroke-linecap:round}.dg-borda.destaque{stroke:${est.pergaminho}}
.dg-seta{fill:none;stroke:${est.lacre};stroke-width:7;stroke-linecap:round;stroke-linejoin:round}
.dg-texto{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;padding:12px 24px;font-family:${tit};font-weight:700;line-height:1.15;color:${est.pergaminho}}
.dg-texto.destaque{color:#fff}
.dg-titulo{position:absolute;text-align:center;font-family:${tit};font-weight:900;color:${est.ouro}}
.ic{position:absolute;display:flex;align-items:center;justify-content:center}
.ic-desenho{flex-shrink:0;-webkit-mask-image:radial-gradient(ellipse 56% 56% at 50% 44%,#000 78%,transparent);mask-image:radial-gradient(ellipse 56% 56% at 50% 44%,#000 78%,transparent)}
.ic-texto{font-family:${tit};font-weight:900;color:${est.ouro};line-height:1.05;font-variant-numeric:lining-nums;white-space:nowrap}
.ic .rotulo{margin-top:18px}
`;
}

module.exports = { TIPOS: { diagrama, icone }, mapaDeMarcas, desenhoDaMarca, animarMarca, luzNoCorte, LUZ_ANTES, LUZ_DEPOIS, SCRIPT_LOTTIE, problemasDaCena, cssNovidades };

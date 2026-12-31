// 🎬 Cenas próprias do Arquivo Vivo (canal de História), 11/12/2026.
// É o kit visual aprovado pelo Igor (direção A "arquivo nobre" + logo 3 "etiqueta de acervo"):
//   - abertura:     a vinheta de 2,5 s dos vídeos longos (moldura se desenha, nome entra, lacre "AV" bate com um "toc")
//   - encerramento: "Segue o Arquivo Vivo" (no 16:9 deixa espaço para os quadros de fim de vídeo do YouTube)
//   - sobre:        a plaquinha "AV · DOCUMENTO Nº 001" no alto dos Shorts (9:16), durante o vídeo todo
// Cada vídeo é um "documento" numerado do acervo: o número vem do campo "documento" da ficha (ex.: 1 → Nº 001).
// Cada função recebe a cena com horário (c) e devolve { html, js }, como as cenas do motor.
const { esc, f2, AREA_SEGURA } = require('../../motor/cenas');
const S = AREA_SEGURA['9:16'];   // no vertical, todo texto fica aqui dentro (fora dela a rede cobre com botões)
const FAIXA_PLACA = 70;          // altura reservada no alto do Short para a plaquinha

const numero = ficha => String(Number((ficha || {}).documento) || 0).padStart(3, '0');
const temNumero = ficha => Number((ficha || {}).documento) > 0;

// ------------------------------------------------------------------ o logo (etiqueta de acervo)
// Desenhado no tamanho-base 440 × 210 e ampliado com "scale", para ficar idêntico em qualquer tamanho.
// rotuloTopo: a linha pequena de cima ("ACERVO · Nº 001").
function etiqueta(id, escala, rotuloTopo) {
  const letras = [...'ARQUIVO'].map((l, i) => `<span class="av-l" id="${id}-l${i}">${l}</span>`).join('');
  // a caixa reserva 30 px à direita para o lacre; a margem à esquerda compensa, para o logo ficar no centro
  return `<div class="av-etq-caixa" style="width:${(470 * escala).toFixed(0)}px;height:${(240 * escala).toFixed(0)}px;margin-left:${(30 * escala).toFixed(0)}px">
    <div class="av-etq" id="${id}-etq" style="transform:scale(${escala})">
      <svg class="av-moldura" width="440" height="210" viewBox="0 0 440 210">
        <rect id="${id}-r1" x="1.5" y="1.5" width="437" height="207" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0" stroke-width="3"/>
        <rect id="${id}-r2" x="9" y="9" width="422" height="192" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0" stroke-width="1"/>
      </svg>
      <div class="av-canto" id="${id}-k0" style="left:-7px;top:-7px"></div><div class="av-canto" id="${id}-k1" style="right:-7px;top:-7px"></div>
      <div class="av-canto" id="${id}-k2" style="left:-7px;bottom:-7px"></div><div class="av-canto" id="${id}-k3" style="right:-7px;bottom:-7px"></div>
      <div class="av-etq-in">
        <div class="av-topo" id="${id}-num">${esc(rotuloTopo)}</div>
        <div class="av-arq">${letras}</div>
        <div class="av-vivo" id="${id}-vivo">Vivo</div>
      </div>
      <div class="av-lacre" id="${id}-lacre">AV</div>
    </div>
  </div>`;
}

// animação de entrada do logo, a partir do instante t (a vinheta usa a versão inteira; o encerramento, a rápida)
// acesa: o vídeo começa por ela; a moldura e "ARQUIVO" já estão no quadro 0 (a capa nunca é preta) e o resto se anima
function animarEtiqueta(id, t, rapida, acesa) {
  const k = rapida ? 0.5 : 1;   // a versão rápida faz tudo na metade do tempo
  let js = '';
  if (!acesa) js += `tl.fromTo('#${id}-r1',{strokeDashoffset:1},{strokeDashoffset:0,duration:${f2(0.8 * k)},ease:'power2.inOut'},${f2(t + 0.05)});\n`;
  js += `tl.fromTo('#${id}-r2',{strokeDashoffset:1},{strokeDashoffset:0,duration:${f2(0.7 * k)},ease:'power2.inOut'},${f2(t + 0.25 * k)});\n`;
  for (let i = 0; i < 4; i++) js += `tl.fromTo('#${id}-k${i}',{scale:0},{scale:1,duration:0.25,ease:'back.out(3)'},${f2(t + (0.7 + i * 0.05) * k)});\n`;
  js += `tl.fromTo('#${id}-num',{opacity:0,letterSpacing:'12px'},{opacity:1,letterSpacing:'4px',duration:${f2(0.6 * k)},ease:'power2.out'},${f2(t + 0.3 * k)});\n`;
  if (!acesa) for (let i = 0; i < 7; i++) js += `tl.fromTo('#${id}-l${i}',{opacity:0,y:30},{opacity:1,y:0,duration:0.35,ease:'power3.out'},${f2(t + (0.8 + i * 0.07) * k)});\n`;
  // "Vivo" aparece da esquerda para a direita, como tinta se espalhando
  js += `tl.fromTo('#${id}-vivo',{clipPath:'inset(0% 100% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:${f2(0.6 * k)},ease:'power1.inOut'},${f2(t + 1.1 * k)});\n`;
  // o lacre cai e bate (com um tremor no logo inteiro, num tween só com keyframes)
  const bate = t + 1.65 * k;
  js += `tl.fromTo('#${id}-lacre',{opacity:0,scale:2.4,rotation:-28},{opacity:1,scale:1,rotation:-8,duration:0.22,ease:'power4.in'},${f2(bate)});\n`;
  js += `tl.fromTo('#${id}-etq',{x:0},{keyframes:[{x:-9,duration:0.05},{x:7,duration:0.05},{x:-4,duration:0.05},{x:0,duration:0.08}]},${f2(bate + 0.22)});\n`;
  return { js, bate: bate + 0.22 };
}

// sons feitos na hora pelo FFmpeg (sem direito autoral): papel deslizando e o "toc" seco do carimbo
const SOM_PAPEL = 'anoisesrc=d=0.8:c=pink:a=0.22,highpass=f=1500,lowpass=f=6000,afade=t=in:d=0.12,afade=t=out:st=0.35:d=0.45';
const SOM_TOC = 'aevalsrc=0.9*sin(2*PI*85*t)*exp(-30*t)+0.35*sin(2*PI*170*t)*exp(-45*t)+0.45*(2*random(0)-1)*exp(-90*t):s=44100:d=0.5';

// ================================================================== ABERTURA (vinheta de 2,5 s, só nos vídeos longos)
function abertura(c) {
  const id = c.id, v = c.vertical;
  const escala = v ? 1.6 : 2.1;
  const html = `<div class="av-fundo"></div><div class="av-centro">${etiqueta(id, escala, 'ACERVO · Nº ' + numero(c.ficha))}</div>`;
  let js = (c.primeira ? `tl.set('#${id}',{opacity:1},${f2(c.ini)});\n`
    : `tl.fromTo('#${id}',{opacity:0},{opacity:1,duration:0.2,ease:'none'},${f2(c.ini)});\n`)
    + `tl.to('#${id}',{opacity:0,duration:0.35,ease:'power1.in'},${f2(c.ini + c.dur - 0.35)});\n`;
  js += animarEtiqueta(id, c.ini, false, c.primeira).js;
  js += `tl.fromTo('#${id}-etq',{scale:${escala}},{scale:${(escala * 1.03).toFixed(3)},duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  return { html, js };
}
abertura.sons = () => [
  { em: 0.05, fonte: SOM_PAPEL, volume: 0.8 },
  { em: 1.87, fonte: SOM_TOC, volume: 1.4 },
];

// ================================================================== ENCERRAMENTO
// 16:9: textos à esquerda, duas molduras vazias onde o YouTube põe "próximo vídeo" e "inscrever-se", logo no canto.
// 9:16: tudo centralizado, com a chamada para o documento completo no canal.
function encerramento(c) {
  const d = c.cena.dados || {}, id = c.id, v = c.vertical, ini = c.ini;
  const n = numero(c.ficha);
  const topo = temNumero(c.ficha) ? `FIM DO DOCUMENTO Nº ${n}` : 'ARQUIVO VIVO';
  const chamada = d.chamada || (v ? 'O documento completo está no canal.' : 'Um documento da história do Brasil por dia.');
  let html, js;
  if (!v) {
    html = `<div class="av-fundo"></div>
      <div class="av-fim-txt" style="left:120px;top:110px">
        <div class="av-fim-topo" id="${id}-t0">${esc(topo)}</div>
        <div class="av-fim-tit" id="${id}-t1">Segue o Arquivo Vivo</div>
        <div class="av-fim-sub" id="${id}-t2">${esc(chamada)}</div>
      </div>
      <div class="av-slot" id="${id}-s1" style="left:120px;top:420px;width:720px;height:405px"></div>
      <div class="av-slot redondo" id="${id}-s2" style="left:920px;top:470px;width:300px;height:300px"></div>
      <div style="position:absolute;right:70px;bottom:90px">${etiqueta(id, 1.0, 'ACERVO · Nº ' + n)}</div>
      <div class="av-fim-cred" id="${id}-cr" style="left:120px;bottom:60px">Créditos das imagens e fontes: na descrição</div>`;
  } else {
    html = `<div class="av-fundo"></div>
      <div class="av-centro">
        <div class="av-fim-topo" id="${id}-t0" style="margin-bottom:50px">${esc(topo)}</div>
        ${etiqueta(id, 1.6, 'ACERVO · Nº ' + n)}
        <div class="av-fim-tit" id="${id}-t1" style="margin-top:60px">Segue o Arquivo Vivo</div>
        <div class="av-fim-sub" id="${id}-t2" style="max-width:760px">${esc(chamada)}</div>
      </div>`;
  }
  js = `tl.fromTo('#${id}',{opacity:0},{opacity:1,duration:0.45,ease:'power1.out'},${f2(ini)});\n`
    // no fim do vídeo não escurece: o último quadro não pode ser preto (e no 9:16 ele emenda na abertura)
    + (c.ultima ? '' : `tl.to('#${id}',{opacity:0,duration:0.6,ease:'power1.in'},${f2(ini + c.dur - 0.6)});\n`);
  ['t0', 't1', 't2'].forEach((k, i) => { js += `tl.fromTo('#${id}-${k}',{opacity:0,y:24},{opacity:1,y:0,duration:0.6,ease:'power3.out'},${f2(ini + 0.3 + i * 0.25)});\n`; });
  js += animarEtiqueta(id, ini + 0.4, true).js;
  if (!v) {
    js += `tl.fromTo('#${id}-s1, #${id}-s2',{opacity:0,scale:0.96},{opacity:1,scale:1,duration:0.6,ease:'power2.out',stagger:0.15},${f2(ini + 0.9)});\n`;
    js += `tl.fromTo('#${id}-cr',{opacity:0},{opacity:0.7,duration:0.6},${f2(ini + 1.4)});\n`;
  }
  return { html, js };
}
// o lacre do logo bate 0,4 + 1,65 × 0,5 + 0,22 ≈ 1,45 s depois do início
encerramento.sons = () => [{ em: 1.45, fonte: SOM_TOC, volume: 1.1 }];

// ================================================================== CAMADA "SOBRE" (só nos Shorts)
// Plaquinha "AV · DOCUMENTO Nº 001" no alto da área segura (as cenas começam abaixo dela: faixaTopo), do começo do conteúdo até o encerramento: liga o Short ao vídeo longo.
const faixaTopo = ficha => (temNumero(ficha) ? FAIXA_PLACA : 0);
function sobre(ctx) {
  if (!ctx.vertical || !temNumero(ctx.ficha)) return { html: '', js: '' };
  const cenas = ctx.linha.cenas;
  const primeira = cenas.find(lc => lc.cena.tipo !== 'abertura');
  const fim = cenas.find(lc => lc.cena.tipo === 'encerramento');
  if (!primeira) return { html: '', js: '' };
  const t0 = primeira.ini + 0.3, t1 = fim ? fim.ini : ctx.T;
  const html = `<div class="av-placa" id="av-placa">AV · DOCUMENTO Nº ${numero(ctx.ficha)}</div>`;
  const js = `tl.set('#av-placa',{autoAlpha:0},0);\n`
    + `tl.fromTo('#av-placa',{autoAlpha:0,y:-16},{autoAlpha:1,y:0,duration:0.5,ease:'power2.out'},${f2(t0)});\n`
    + `tl.to('#av-placa',{autoAlpha:0,duration:0.3},${f2(Math.max(t0 + 0.6, t1 - 0.3))});\n`;
  return { html, js };
}

// ------------------------------------------------------------------ CSS das cenas acima (cores e fontes do canal.yml)
function css(est, F, vertical) {
  const tit = `'${est.fonte_titulo}', Georgia, serif`, txt = `'${est.fonte_texto}', Arial, sans-serif`;
  return `
.av-fundo{position:absolute;inset:-10%;background:radial-gradient(ellipse at 50% 45%, rgba(212,175,55,.10), transparent 60%),${est.fundo}}
.av-centro{position:absolute;${vertical ? `top:${S.y0}px;bottom:${F.A - S.y1}px;left:${S.x0}px;right:${F.L - S.x1}px` : 'inset:0'};display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.av-etq-caixa{position:relative;flex-shrink:0}
.av-etq{position:absolute;left:0;top:0;width:440px;height:210px;transform-origin:0 0}
.av-moldura{position:absolute;left:0;top:0;overflow:visible}
.av-moldura rect{fill:none;stroke:${est.ouro}}
.av-canto{position:absolute;width:11px;height:11px;background:${est.ouro}}
.av-etq-in{position:absolute;inset:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.av-topo{font-family:${txt};font-size:11px;letter-spacing:4px;color:${est.pergaminho};opacity:.75}
.av-arq{font-family:${tit};font-size:40px;font-weight:700;letter-spacing:10px;color:${est.ouro};line-height:1.1;margin-right:-10px}
.av-l{display:inline-block}
.av-vivo{font-family:${tit};font-style:italic;font-size:64px;font-weight:500;color:#F3E9D2;line-height:1}
.av-lacre{position:absolute;right:-26px;bottom:-26px;width:64px;height:64px;border-radius:50%;background:${est.lacre};box-shadow:inset 0 0 0 5px #8E2C1D,0 6px 14px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;font-family:${tit};font-style:italic;font-weight:700;font-size:22px;color:#F3E9D2;transform:rotate(-8deg)}
.av-fim-txt{position:absolute;display:flex;flex-direction:column;gap:14px}
.av-fim-topo{font-family:${txt};font-size:${vertical ? 32 : 26}px;letter-spacing:${vertical ? 4 : 6}px;color:${est.pergaminho};opacity:.75}
.av-fim-tit{font-family:${tit};font-size:${vertical ? 72 : 78}px;font-weight:700;color:#F3E9D2;line-height:1.1}
.av-fim-sub{font-family:${txt};font-size:${vertical ? 44 : 34}px;color:${est.pergaminho};margin-top:${vertical ? 24 : 0}px;line-height:1.3}
.av-fim-cred{position:absolute;font-family:${txt};font-size:22px;color:${est.pergaminho};opacity:.7}
.av-slot{position:absolute;border:2px solid ${est.ouro};opacity:.5}
.av-slot.redondo{border-radius:50%}
.av-placa{position:absolute;left:${S.x0}px;top:${S.y0}px;z-index:25;font-family:${txt};font-weight:700;font-size:30px;letter-spacing:4px;color:${est.ouro};border:2px solid ${est.ouro};padding:8px 16px;background:rgba(18,15,11,.72);visibility:hidden}
`;
}

module.exports = { TIPOS: { abertura, encerramento }, css, sobre, faixaTopo };

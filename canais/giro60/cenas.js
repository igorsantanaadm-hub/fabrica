// 🎬 Cenas próprias do Giro 60 na fábrica (TESTE, 08/12/2026).
// O motor já tem as cenas "de documentário" (título, foto, mapa antigo…). O Giro é telejornal curto, então ganha
// cenas com cara de jornal: abertura com a marca, notícia sobre foto real, gráfico com dado oficial, mapa do IBGE
// que dá zoom até a cidade e encerramento. Cada função recebe a cena com horário (c) e devolve { html, js }.
//
// Truque usado em várias cenas: um "relógio". Uma única animação vai do início ao fim da cena e, a cada quadro,
// chama (por um "modificador" do GSAP, que roda até quando o vídeo pula de quadro) uma função que desenha tudo a partir do horário (câmera do mapa, linha do gráfico, contadores).
// Assim o vídeo sai igual mesmo quando o renderizador pula de um quadro para outro fora de ordem.
const fs = require('fs');
const path = require('path');
const { momento, horariosDoTexto, norm, esc, f2 } = require('../../motor/cenas');

const cor = (c, editoria) => ((c.est.editorias || {})[norm(editoria)]) || c.est.vermelho;

// funções de apoio que vão para dentro da página (uma vez só; as cenas usam G.relogio, G.suave…)
const APOIO = `if(!window.G){window.G={
  relogio(tl,ini,dur,fn){const o={t:ini};tl.fromTo(o,{t:ini},{t:ini+dur,duration:dur,ease:'none',modifiers:{t:v=>{fn(+v);return v;}}},ini);},
  p(a,b,t){return Math.min(1,Math.max(0,(t-a)/(b-a)));},
  suave(a,b,t){const p=G.p(a,b,t);return p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;},
  mix(a,b,p){return a+(b-a)*p;},
  br(v,n){return v.toFixed(n).replace('.',',');}
};}\n`;

// entrada (faixa vermelha que varre a tela) e saída rápida: corte de telejornal, não fade de documentário
// A 1ª cena do vídeo começa acesa: o quadro 0 é a capa e nunca pode ser preto.
function entradaSaida(c) {
  return (c.primeira ? `tl.set('#${c.id}',{opacity:1},${f2(c.ini)});\n`
    : `tl.fromTo('#${c.id}',{opacity:0},{opacity:1,duration:0.12,ease:'none'},${f2(c.ini)});\n`)
    + (c.ultima && c.emenda ? '' : `tl.to('#${c.id}',{opacity:0,duration:0.2,ease:'power1.in'},${f2(c.ini + c.dur - 0.2)});\n`)
    + `tl.fromTo('#${c.id}-wipe',{x:-1700},{x:1500,duration:0.55,ease:'power2.inOut'},${f2(c.ini)});\n`;
}
const fundo = c => `<div class="g-fundo"></div><div class="g-faixas" id="${c.id}-fx"></div>`;
const wipe = c => `<div class="g-wipe" id="${c.id}-wipe"></div>`;
const destacar = s => esc(s).replace(/\*([^*]+)\*/g, '<mark>$1</mark>');

// topo das notícias: barrinhas de progresso (estilo stories), marca, horário e editoria
function topo(c, d) {
  const total = d.total || 0, n = d.indice || 0;
  const segs = Array.from({ length: total }, (_, i) =>
    `<div class="g-seg"><div class="g-seg-in" ${i + 1 === n ? `id="${c.id}-seg"` : ''} style="transform:scaleX(${i + 1 < n ? 1 : 0})"></div></div>`).join('');
  const html = `<div class="g-topo">${total ? `<div class="g-segs">${segs}</div>` : ''}
    <div class="g-marca"><b>GIRO</b><span>60</span></div><div class="g-hora">${esc(d.edicao || '')}</div>
    ${d.editoria ? `<div class="g-ed" id="${c.id}-ed" style="background:${cor(c, d.editoria)}">${esc(d.editoria.toUpperCase())}</div>` : ''}</div>`;
  let js = '';
  if (total && n) js += `tl.fromTo('#${c.id}-seg',{scaleX:0},{scaleX:1,duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  if (d.editoria) js += `tl.fromTo('#${c.id}-ed',{x:120,autoAlpha:0},{x:0,autoAlpha:1,duration:0.4,ease:'back.out(2)'},${f2(c.ini + 0.25)});\n`;
  return { html, js };
}
const fonte = (c, d, topoPx) => d.fonte ? `<div class="g-fonte" id="${c.id}-fo" style="top:${topoPx}px">Fonte: ${esc(d.fonte)}</div>` : '';
const fonteJs = (c, d) => d.fonte ? `tl.fromTo('#${c.id}-fo',{autoAlpha:0,y:12},{autoAlpha:1,y:0,duration:0.4},${f2(c.ini + 0.9)});\n` : '';

// manchete que entra palavra por palavra
function manchete(c, texto, estilo) {
  const ws = String(texto || '').split(/\s+/).filter(Boolean);
  const html = `<div class="g-manchete" style="${estilo}">` + ws.map((w, i) => `<span class="g-mw" id="${c.id}-m${i}">${esc(w)}</span>`).join(' ') + '</div>';
  const js = ws.map((_, i) => `tl.fromTo('#${c.id}-m${i}',{y:50,autoAlpha:0},{y:0,autoAlpha:1,duration:0.35,ease:'power3.out'},${f2(c.ini + 0.35 + i * 0.06)});\n`).join('');
  return { html, js };
}

// ================================================================== ABERTURA (marca + gancho do dia)
function abertura(c) {
  const d = c.cena.dados || {}, id = c.id;
  const tGancho = momento(c, d.quando, c.fala.ini);
  const html = fundo(c) + `
    <div class="g-ab-logo" id="${id}-logo"><b id="${id}-giro">GIRO</b><span id="${id}-60">60</span></div>
    <div class="g-ab-serie" id="${id}-serie">${esc(d.serie || '')}</div>
    <div class="g-ab-card" id="${id}-card"><div class="g-ab-tag">${esc(d.etiqueta || 'HOJE')}</div>
      <div class="g-ab-txt">${destacar(d.manchete)}</div></div>` + wipe(c);
  let js = APOIO + entradaSaida(c);
  js += `tl.fromTo('#${id}-fx',{backgroundPosition:'0px 0px'},{backgroundPosition:'-480px 0px',duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  js += `tl.fromTo('#${id}-giro',{x:-700,skewX:-20},{x:0,skewX:0,duration:0.5,ease:'power4.out'},${f2(c.ini + 0.15)});\n`;
  js += `tl.fromTo('#${id}-60',{scale:3,rotation:-25,autoAlpha:0},{scale:1,rotation:0,autoAlpha:1,duration:0.55,ease:'back.out(2.2)'},${f2(c.ini + 0.35)});\n`;
  js += `tl.fromTo('#${id}-serie',{autoAlpha:0,letterSpacing:'0.5em'},{autoAlpha:1,letterSpacing:'0.18em',duration:0.7,ease:'power2.out'},${f2(c.ini + 0.6)});\n`;
  // a marca sobe para dar lugar ao gancho (um tween só para o "y" do logo)
  js += `tl.fromTo('#${id}-logo',{y:0,scale:1},{y:-330,scale:0.72,duration:0.6,ease:'power3.inOut'},${f2(tGancho)});\n`;
  js += `tl.fromTo('#${id}-serie',{y:0},{y:-395,duration:0.6,ease:'power3.inOut'},${f2(tGancho)});\n`;
  js += `tl.fromTo('#${id}-card',{y:160,autoAlpha:0,rotationX:-40},{y:0,autoAlpha:1,rotationX:0,duration:0.6,ease:'back.out(1.6)'},${f2(tGancho + 0.15)});\n`;
  js += `tl.fromTo('#${id}-card mark',{backgroundSize:'0% 100%'},{backgroundSize:'100% 100%',duration:0.5,ease:'power2.out'},${f2(momento(c, d.quando_destaque, tGancho + 0.9))});\n`;
  return { html, js };
}

// ================================================================== NOTÍCIA sobre foto real
// dados: arquivo, credito, manchete, editoria, destaque, rotulo_destaque, quando_destaque, nomes [{nome,cargo,quando}],
//        fonte, foco [x,y], indice, total, edicao
function noticia(c) {
  const d = c.cena.dados || {}, id = c.id, { src, w, h } = c.img;
  const caixaA = 1240;                                     // a foto ocupa a parte de cima; embaixo, texto
  const s = Math.max(c.L / w, caixaA / h) * 1.1, W = w * s, H = h * s;
  const [fx] = d.foco || [0.5, 0.5];
  const sobra = (W - c.L) / 2;
  const cx = Math.max(-sobra, Math.min(sobra, (0.5 - fx) * W));
  const passo = Math.min(sobra * 0.8, 260);
  const t = topo(c, d);
  const m = manchete(c, d.manchete, 'top:1005px');
  const tDest = momento(c, d.quando_destaque, c.fala.ini + 2.5);
  const nomes = (d.nomes || []).map((n, i) => `<div class="g-nome" id="${id}-n${i}" style="top:${300 + i * 128}px"><b>${esc(n.nome)}</b><span>${esc(n.cargo || '')}</span></div>`).join('');
  const html = `<div class="g-foto-caixa"><div class="g-foto" id="${id}-f" style="width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;left:${((c.L - W) / 2).toFixed(0)}px;top:${((caixaA - H) / 2).toFixed(0)}px;background-image:url('${src}')"></div>
      <div class="g-reflexo" id="${id}-rf"></div></div>
    <div class="g-foto-grad"></div>
    ${d.credito ? `<div class="g-credito">${esc(d.credito)}</div>` : ''}
    <div id="${id}-nomes">${nomes}</div>
    ${d.destaque ? `<div class="g-dest" id="${id}-d"><small>${esc(d.rotulo_destaque || '')}</small><b>${esc(d.destaque)}</b></div>` : ''}
    ${m.html}${fonte(c, d, 1300)}${t.html}${wipe(c)}`;
  let js = APOIO + entradaSaida(c) + t.js + m.js + fonteJs(c, d);
  js += `tl.fromTo('#${id}-f',{x:${(cx + passo / 2).toFixed(0)},scale:1.08},{x:${(cx - passo / 2).toFixed(0)},scale:1,duration:${f2(c.dur)},ease:'sine.inOut'},${f2(c.ini)});\n`;
  js += `tl.fromTo('#${id}-rf',{x:-900},{x:1400,duration:1.6,ease:'power1.inOut'},${f2(c.ini + 0.3)});\n`;
  (d.nomes || []).forEach((n, i) => {
    js += `tl.fromTo('#${id}-n${i}',{x:-500,autoAlpha:0},{x:0,autoAlpha:1,duration:0.4,ease:'power3.out'},${f2(momento(c, n.quando || n.nome, c.fala.ini + 1 + i))});\n`;
  });
  if (nomes) js += `tl.to('#${id}-nomes',{autoAlpha:0,x:-80,duration:0.3},${f2(tDest - 0.25)});\n`;
  if (d.destaque) js += `tl.fromTo('#${id}-d',{scale:0.3,autoAlpha:0,rotation:-6},{scale:1,autoAlpha:1,rotation:-2,duration:0.55,ease:'back.out(2.4)'},${f2(tDest)});\n`;
  return { html, js };
}

// ================================================================== GRÁFICO com dado oficial (série de cotações)
// dados: serie (arquivo json [{data, valor}]), ate (dd/mm/aaaa), rotulo, linha {valor, rotulo, quando},
//        motivos [{texto, quando}], fonte, editoria, indice, total, edicao, quando_fim
function grafico(c) {
  const d = c.cena.dados || {}, id = c.id, e = c.est;
  let serie = JSON.parse(fs.readFileSync(path.resolve(c.dirFicha, d.serie), 'utf8')).map(p => ({ data: p.data, v: Number(p.valor) }));
  if (d.ate) { const k = serie.findIndex(p => p.data === d.ate); if (k >= 0) serie = serie.slice(0, k + 1); }
  const vs = serie.map(p => p.v);
  const lo = Math.floor(Math.min(...vs) * 4) / 4, hi = Math.ceil(Math.max(...vs) * 4) / 4;
  const X0 = 150, X1 = 990, Y0 = 560, Y1 = 1140;
  const px = i => X0 + (X1 - X0) * i / (serie.length - 1), py = v => Y1 - (Y1 - Y0) * (v - lo) / (hi - lo);
  const pts = serie.map((p, i) => [+px(i).toFixed(1), +py(p.v).toFixed(1)]);
  const linha = 'M' + pts.map(p => p.join(',')).join('L');
  const area = linha + `L${X1},${Y1}L${X0},${Y1}Z`;
  let grade = '';
  for (let v = lo; v <= hi + 1e-9; v += 0.25) grade += `<line x1="${X0}" x2="${X1}" y1="${py(v).toFixed(1)}" y2="${py(v).toFixed(1)}" class="g-gr"/><text x="${X0 - 16}" y="${(py(v) + 10).toFixed(1)}" class="g-gr-t">${v.toFixed(2).replace('.', ',')}</text>`;
  const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  let mesAnt = '';
  serie.forEach((p, i) => { const m = p.data.slice(3, 5); if (m !== mesAnt) { mesAnt = m; grade += `<text x="${px(i).toFixed(1)}" y="${Y1 + 50}" class="g-gr-m">${meses[+m - 1]}</text><line x1="${px(i).toFixed(1)}" x2="${px(i).toFixed(1)}" y1="${Y0}" y2="${Y1}" class="g-gr v"/>`; } });
  const ref = d.linha ? `<g id="${id}-ref" opacity="0"><line x1="${X0}" x2="${X1}" y1="${py(d.linha.valor).toFixed(1)}" y2="${py(d.linha.valor).toFixed(1)}" class="g-ref"/>
      <text x="${X0 + 10}" y="${(py(d.linha.valor) + 44).toFixed(1)}" class="g-ref-t">${esc(d.linha.rotulo)}</text></g>` : '';
  const ult = serie[serie.length - 1], pri = serie[0];
  const varia = (ult.v / pri.v - 1) * 100;
  const t = topo(c, d);
  const motivos = (d.motivos || []).map((m, i) => `<div class="g-motivo" id="${id}-mo${i}" style="left:${60 + i * 500}px">${esc(m.texto)}</div>`).join('');
  const html = fundo(c) + `
    <div class="g-gf-rot">${esc(d.rotulo || '')}</div>
    <div class="g-gf-num"><small>R$</small><b id="${id}-v">${pri.v.toFixed(4).replace('.', ',')}</b></div>
    <div class="g-gf-data" id="${id}-dt">em ${pri.data.slice(0, 5)}</div>
    <div class="g-gf-var" id="${id}-var">${varia >= 0 ? '▲ +' : '▼ '}${varia.toFixed(1).replace('.', ',')}% desde ${pri.data.slice(0, 5)}</div>
    <svg class="g-gf" width="${c.L}" height="${c.A}" viewBox="0 0 ${c.L} ${c.A}">
      <defs><linearGradient id="${id}-ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor(c, d.editoria)}" stop-opacity=".55"/><stop offset="1" stop-color="${cor(c, d.editoria)}" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}-clip"><rect id="${id}-cr" x="${X0 - 10}" y="0" width="0" height="${c.A}"/></clipPath></defs>
      ${grade}
      <g clip-path="url(#${id}-clip)"><path d="${area}" fill="url(#${id}-ga)"/><path d="${linha}" class="g-linha" style="stroke:${e.amarelo}"/></g>
      ${ref}
      <circle id="${id}-pulso" r="18" fill="none" stroke="${e.amarelo}" stroke-width="4" opacity="0"/>
      <circle id="${id}-pt" r="13" fill="${e.amarelo}" stroke="${e.fundo}" stroke-width="5" cx="${pts[0][0]}" cy="${pts[0][1]}"/>
    </svg>
    ${motivos}${fonte(c, d, 1330)}${t.html}${wipe(c)}`;
  const tIni = c.fala.ini + 0.2;
  const tFim = Math.max(tIni + 2.5, momento(c, d.quando_fim, tIni + 4) + 0.4);
  let js = APOIO + entradaSaida(c) + t.js + fonteJs(c, d);
  js += `{ const P=${JSON.stringify(pts)}, V=${JSON.stringify(vs)}, D=${JSON.stringify(serie.map(p => p.data.slice(0, 5)))};
  const cr=document.getElementById('${id}-cr'), pt=document.getElementById('${id}-pt'), pu=document.getElementById('${id}-pulso'),
        vv=document.getElementById('${id}-v'), dt=document.getElementById('${id}-dt');
  G.relogio(tl, ${f2(c.ini)}, ${f2(c.dur)}, t => {
    const p = G.suave(${f2(tIni)}, ${f2(tFim)}, t), f = p * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), r = f - i;
    const x = G.mix(P[i][0], P[i + 1][0], r), y = G.mix(P[i][1], P[i + 1][1], r), k = Math.round(f);
    cr.setAttribute('width', (x - ${X0 - 10}).toFixed(1)); pt.setAttribute('cx', x.toFixed(1)); pt.setAttribute('cy', y.toFixed(1));
    vv.textContent = G.br(G.mix(V[i], V[i + 1], r), 4); dt.textContent = 'em ' + D[k];
    const q = (Math.max(0, t - ${f2(tFim)}) % 1.2) / 1.2;   // pulso no último ponto
    pu.setAttribute('cx', x.toFixed(1)); pu.setAttribute('cy', y.toFixed(1));
    pu.setAttribute('r', (16 + 40 * q).toFixed(1)); pu.setAttribute('opacity', t < ${f2(tFim)} ? 0 : (1 - q).toFixed(2));
  }); }\n`;
  js += `tl.fromTo('#${id}-var',{autoAlpha:0,x:60},{autoAlpha:1,x:0,duration:0.45,ease:'back.out(2)'},${f2(tFim + 0.2)});\n`;
  if (d.linha) js += `tl.fromTo('#${id}-ref',{opacity:0},{opacity:1,duration:0.4},${f2(momento(c, d.linha.quando, tFim - 1))});\n`;
  (d.motivos || []).forEach((m, i) => {
    js += `tl.fromTo('#${id}-mo${i}',{y:40,autoAlpha:0},{y:0,autoAlpha:1,duration:0.4,ease:'back.out(2)'},${f2(momento(c, m.quando, tFim + 1 + i * 1.5))});\n`;
  });
  return { html, js };
}

// ================================================================== MAPA do Brasil (IBGE) com zoom até a cidade
// dados: ufs (geojson dos estados), uf (código IBGE do estado), municipios (geojson dos municípios do estado),
//        cidade (geojson da cidade), nome_uf, nome_cidade, quando_uf, quando_cidade, quando_zoom_cidade,
//        cartoes [{valor, sufixo, rotulo, quando}], fonte, editoria, indice, total, edicao
function mapa_br(c) {
  const d = c.cena.dados || {}, id = c.id, e = c.est;
  const ler = a => JSON.parse(fs.readFileSync(path.resolve(c.dirFicha, a), 'utf8'));
  const ufs = ler(d.ufs), muns = d.municipios ? ler(d.municipios) : { features: [] }, cid = ler(d.cidade);
  const anel = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;   // lista de polígonos
  const k0 = Math.cos(15 * Math.PI / 180);                // achata a longitude como no Brasil de verdade (lat ~15°S)
  const bruto = ([lon, lat]) => [lon * k0, -lat];
  const caixa = fs_ => { let a = [1e9, 1e9, -1e9, -1e9]; fs_.forEach(f => anel(f.geometry).forEach(pol => pol.forEach(r => r.forEach(p => { const [x, y] = bruto(p); a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; })))); return a; };
  const B = [60, 290, 1020, 1180];                         // onde o Brasil inteiro cabe na tela
  const bb = caixa(ufs.features);
  const s = Math.min((B[2] - B[0]) / (bb[2] - bb[0]), (B[3] - B[1]) / (bb[3] - bb[1]));
  const ox = (B[0] + B[2]) / 2 - s * (bb[0] + bb[2]) / 2, oy = (B[1] + B[3]) / 2 - s * (bb[1] + bb[3]) / 2;
  const tela = p => { const [x, y] = bruto(p); return [ox + s * x, oy + s * y]; };
  const caminho = (g, casas, minDist) => anel(g).map(pol => pol.map(r => {
    let out = [], ant = null;
    r.forEach(p => { const q = tela(p); if (!ant || Math.hypot(q[0] - ant[0], q[1] - ant[1]) >= minDist) { out.push(q); ant = q; } });
    return 'M' + out.map(q => q[0].toFixed(casas) + ',' + q[1].toFixed(casas)).join('L') + 'Z';
  }).join('')).join('');
  const caixaTela = f => { const b = caixa([f]); return [ox + s * b[0], oy + s * b[1], ox + s * b[2], oy + s * b[3]]; };
  const uf = ufs.features.find(f => String(f.properties.codarea) === String(d.uf));
  // câmera: escala k e deslocamento para a caixa-alvo caber na área do mapa (com folga)
  const camera = (b, folga) => {
    const k = Math.min((B[2] - B[0]) / (b[2] - b[0]), (B[3] - B[1]) / (b[3] - b[1])) * folga;
    return { k, x: (B[0] + B[2]) / 2 - k * (b[0] + b[2]) / 2, y: (B[1] + B[3]) / 2 - k * (b[1] + b[3]) / 2 };
  };
  const cam0 = { k: 1, x: 0, y: 0 }, cam1 = camera(caixaTela(uf), 0.88);
  const bc = caixaTela(cid.features[0]);
  const cx = (bc[0] + bc[2]) / 2, cy = (bc[1] + bc[3]) / 2, raio = Math.max(bc[2] - bc[0], bc[3] - bc[1]);
  const cam2 = camera([cx - raio * 3.2, cy - raio * 3.2, cx + raio * 3.2, cy + raio * 3.2], 1);
  const naTela = (cam, x, y) => [cam.x + cam.k * x, cam.y + cam.k * y];
  const pUF = naTela(cam1, ...(() => { const b = caixaTela(uf); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; })());
  const pCid = naTela(cam2, cx, cy);
  const estados = ufs.features.map(f => `<path class="g-uf${f === uf ? ' alvo' : ''}" ${f === uf ? `id="${id}-uf"` : ''} d="${caminho(f.geometry, 1, 0.6)}"/>`).join('');
  const municipios = muns.features.map(f => `<path d="${caminho(f.geometry, 2, 0.08)}"/>`).join('');
  const cidade = `<path id="${id}-cid" class="g-cid" d="${caminho(cid.features[0].geometry, 2, 0.02)}"/>`;
  const tUF = momento(c, d.quando_uf, c.fala.ini + 0.3), tZoom2 = momento(c, d.quando_zoom_cidade, c.fala.fim - 2.2);
  const tCid = momento(c, d.quando_cidade, tZoom2 + 1);
  const t = topo(c, d);
  const cartoes = (d.cartoes || []).map((k, i) => `<div class="g-cartao" id="${id}-k${i}" style="left:${60 + i * 490}px"><b><span id="${id}-kv${i}">${esc(k.valor)}</span>${k.sufixo ? `<small>${esc(k.sufixo)}</small>` : ''}</b><span>${esc(k.rotulo)}</span></div>`).join('');
  const html = fundo(c) + `
    <svg class="g-mapa" width="${c.L}" height="${c.A}" viewBox="0 0 ${c.L} ${c.A}">
      <g id="${id}-cam">${estados}<g id="${id}-mun" class="g-mun" opacity="0">${municipios}</g>${cidade}</g>
    </svg>
    <div class="g-mapa-uf" id="${id}-luf" style="left:${pUF[0].toFixed(0)}px;top:${pUF[1].toFixed(0)}px">${esc(d.nome_uf || '')}</div>
    <svg class="g-alvo" id="${id}-alvo" width="${c.L}" height="${c.A}" viewBox="0 0 ${c.L} ${c.A}" opacity="0">
      <circle id="${id}-p1" cx="${pCid[0].toFixed(1)}" cy="${pCid[1].toFixed(1)}" r="30" fill="none" stroke="${e.vermelho}" stroke-width="6"/>
      <circle id="${id}-p2" cx="${pCid[0].toFixed(1)}" cy="${pCid[1].toFixed(1)}" r="30" fill="none" stroke="${e.vermelho}" stroke-width="4"/>
      <g id="${id}-tor" transform="translate(${pCid[0].toFixed(1)},${pCid[1].toFixed(1)})"><g id="${id}-gira">
        <path d="M-60,0 A60,60 0 0 1 0,-60" class="g-tor"/><path d="M60,0 A60,60 0 0 1 0,60" class="g-tor"/>
        <path d="M-36,0 A36,36 0 0 1 0,-36" class="g-tor f"/><path d="M36,0 A36,36 0 0 1 0,36" class="g-tor f"/></g></g>
    </svg>
    <div class="g-mapa-cid" id="${id}-lcid" style="left:${pCid[0].toFixed(0)}px;top:${(pCid[1] + 90).toFixed(0)}px">${esc(d.nome_cidade || '')}</div>
    ${cartoes}${fonte(c, d, 1420)}${t.html}${wipe(c)}`;
  let js = APOIO + entradaSaida(c) + t.js + fonteJs(c, d);
  js += `{ const cam=document.getElementById('${id}-cam'), mun=document.getElementById('${id}-mun'), uf=document.getElementById('${id}-uf'),
        cid=document.getElementById('${id}-cid'), luf=document.getElementById('${id}-luf'), alvo=document.getElementById('${id}-alvo'),
        lcid=document.getElementById('${id}-lcid'), gira=document.getElementById('${id}-gira'),
        p1=document.getElementById('${id}-p1'), p2=document.getElementById('${id}-p2');
  const C0=${JSON.stringify(cam0)}, C1=${JSON.stringify(cam1)}, C2=${JSON.stringify(cam2)};
  G.relogio(tl, ${f2(c.ini)}, ${f2(c.dur)}, t => {
    const z1=G.suave(${f2(tUF)}, ${f2(tUF + 1.3)}, t), z2=G.suave(${f2(tZoom2)}, ${f2(tZoom2 + 1.4)}, t);
    // zoom "em log" (a velocidade aparente fica constante) e o deslocamento acompanha a escala
    const A = z2>0 ? C1 : C0, Bc = z2>0 ? C2 : C1, p = z2>0 ? z2 : z1;
    const k = Math.exp(G.mix(Math.log(A.k), Math.log(Bc.k), p)), fa = (k - A.k) / (Bc.k - A.k);
    const C = { k, x: G.mix(A.x, Bc.x, fa), y: G.mix(A.y, Bc.y, fa) };
    cam.setAttribute('transform','translate('+C.x.toFixed(2)+','+C.y.toFixed(2)+') scale('+C.k.toFixed(4)+')');
    uf.style.fill = 'rgba(255,209,102,' + (0.08 + 0.32 * z1 - 0.25 * z2).toFixed(3) + ')';
    mun.setAttribute('opacity', (0.55 * z1).toFixed(2));
    luf.style.opacity = (G.p(${f2(tUF + 1.1)}, ${f2(tUF + 1.5)}, t) * (1 - G.p(${f2(tZoom2)}, ${f2(tZoom2 + 0.3)}, t))).toFixed(2);
    const a = G.p(${f2(tCid)}, ${f2(tCid + 0.4)}, t);
    cid.style.fill = 'rgba(230,57,70,' + (0.15 + 0.75 * G.p(${f2(tZoom2 + 0.6)}, ${f2(tZoom2 + 1.4)}, t)).toFixed(3) + ')';
    alvo.setAttribute('opacity', a.toFixed(2)); lcid.style.opacity = a.toFixed(2);
    lcid.style.transform = 'translate(-50%,0) scale(' + (0.6 + 0.4 * G.suave(${f2(tCid)}, ${f2(tCid + 0.4)}, t)).toFixed(3) + ')';
    gira.setAttribute('transform', 'rotate(' + ((t - ${f2(c.ini)}) * 300 % 360).toFixed(1) + ')');
    const dq = Math.max(0, t - ${f2(tCid)}), q1 = (dq / 1.1) % 1, q2 = ((dq + 0.55) / 1.1) % 1;
    p1.setAttribute('r', (30 + 90 * q1).toFixed(1)); p1.setAttribute('opacity', (1 - q1).toFixed(2));
    p2.setAttribute('r', (30 + 90 * q2).toFixed(1)); p2.setAttribute('opacity', (1 - q2).toFixed(2));
  }); }\n`;
  (d.cartoes || []).forEach((k, i) => {
    const tk = momento(c, k.quando, c.fala.ini + 2 + i * 2);
    js += `tl.fromTo('#${id}-k${i}',{y:60,autoAlpha:0,scale:0.8},{y:0,autoAlpha:1,scale:1,duration:0.45,ease:'back.out(2.2)'},${f2(tk)});\n`;
    const n = parseInt(String(k.valor), 10);
    if (String(n) === String(k.valor)) js += `tl.fromTo('#${id}-kv${i}',{textContent:0},{textContent:${n},duration:0.9,ease:'power2.out',snap:{textContent:1}},${f2(tk)});\n`;
  });
  return { html, js };
}

// ================================================================== ENCERRAMENTO (chamada para seguir)
function encerramento(c) {
  const d = c.cena.dados || {}, id = c.id;
  const tFrase = momento(c, d.quando, c.fala.ini + 1.5);
  const html = fundo(c) + `
    <div class="g-ab-logo fim" id="${id}-logo"><b>GIRO</b><span>60</span></div>
    <div class="g-fim-txt" id="${id}-txt">${destacar(d.texto)}</div>
    <div class="g-fim-bt" id="${id}-bt">${esc(d.botao || 'SEGUE O CANAL')}</div>` + wipe(c);
  let js = APOIO + entradaSaida(c);
  js += `tl.fromTo('#${id}-fx',{backgroundPosition:'0px 0px'},{backgroundPosition:'-480px 0px',duration:${f2(c.dur)},ease:'none'},${f2(c.ini)});\n`;
  js += `tl.fromTo('#${id}-logo',{scale:0.4,autoAlpha:0},{scale:0.8,autoAlpha:1,duration:0.5,ease:'back.out(2)'},${f2(c.ini + 0.1)});\n`;
  js += `tl.fromTo('#${id}-txt',{y:60,autoAlpha:0},{y:0,autoAlpha:1,duration:0.5,ease:'power3.out'},${f2(tFrase)});\n`;
  js += `tl.fromTo('#${id}-txt mark',{backgroundSize:'0% 100%'},{backgroundSize:'100% 100%',duration:0.5,ease:'power2.out'},${f2(momento(c, d.quando_destaque, tFrase + 0.8))});\n`;
  const tBt = momento(c, d.quando_botao, c.fala.fim - 1);
  js += `tl.to('#${id}-bt',{keyframes:[{autoAlpha:0,scale:0.5,duration:${f2(Math.max(0.01, tBt - c.ini))}},{autoAlpha:1,scale:1.08,duration:0.35,ease:'back.out(3)'},{scale:1,duration:0.3},{scale:1.06,duration:0.35},{scale:1,duration:0.35},{scale:1.06,duration:0.35},{scale:1,duration:0.35}]},${f2(c.ini)});\n`;
  return { html, js };
}

// ================================================================== estilo das cenas do Giro (vertical 1080×1920)
function css(e, F) {
  return `
.g-fundo{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 30%, ${e.noite2}, ${e.fundo} 70%)}
.g-faixas{position:absolute;inset:0;opacity:.07;background-image:repeating-linear-gradient(-55deg, ${e.branco} 0 2px, transparent 2px 60px)}
.g-wipe{position:absolute;top:-10%;left:0;width:1300px;height:120%;background:linear-gradient(90deg,transparent,${e.vermelho} 18%,${e.vermelho} 82%,transparent);transform:skewX(-14deg) translateX(-1700px);z-index:15}
.g-topo{position:absolute;left:0;right:0;top:0;height:200px;z-index:12}
.g-segs{position:absolute;left:60px;right:60px;top:52px;display:flex;gap:10px}
.g-seg{flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.25);overflow:hidden}
.g-seg-in{height:100%;background:${e.branco};transform-origin:0 50%}
.g-marca{position:absolute;left:60px;top:92px;display:flex;font-weight:900;font-size:40px;line-height:1;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.g-marca b{background:${e.branco};color:${e.fundo};padding:10px 14px}.g-marca span{background:${e.vermelho};color:${e.branco};padding:10px 14px}
.g-hora{position:absolute;left:290px;top:104px;font-size:30px;font-weight:700;color:${e.cinza};letter-spacing:.08em;text-shadow:0 2px 8px rgba(0,0,0,.6)}
.g-ed{position:absolute;right:60px;top:94px;font-size:32px;font-weight:900;letter-spacing:.1em;color:#fff;padding:10px 22px;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.g-ab-logo{position:absolute;left:0;right:0;top:620px;display:flex;justify-content:center;font-weight:900;font-size:230px;line-height:1;letter-spacing:-.02em}
.g-ab-logo b{background:${e.branco};color:${e.fundo};padding:10px 34px;display:inline-block}
.g-ab-logo span{background:${e.vermelho};color:${e.branco};padding:10px 34px;display:inline-block}
.g-ab-logo.fim{top:420px}
.g-ab-serie{position:absolute;left:0;right:0;top:920px;text-align:center;font-size:44px;font-weight:800;color:${e.amarelo};letter-spacing:.18em}
.g-ab-card{position:absolute;left:60px;right:60px;top:700px;background:${e.branco};color:${e.fundo};padding:40px 44px 46px;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.5);transform-origin:50% 0}
.g-ab-tag{display:inline-block;background:${e.vermelho};color:#fff;font-size:34px;font-weight:900;letter-spacing:.14em;padding:6px 16px;margin-bottom:22px}
.g-ab-txt{font-size:96px;font-weight:900;line-height:1.02;letter-spacing:-.01em}
mark{color:inherit;background:linear-gradient(${e.amarelo},${e.amarelo}) no-repeat 0 85%/0% 100%;padding:0 8px}
.g-foto-caixa{position:absolute;left:0;top:0;width:${F.L}px;height:1240px;overflow:hidden}
.g-foto{position:absolute;background-size:100% 100%;filter:saturate(1.08) contrast(1.05)}
.g-reflexo{position:absolute;top:-20%;width:300px;height:140%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent);transform:skewX(-20deg)}
.g-foto-grad{position:absolute;left:0;right:0;top:0;height:1300px;background:linear-gradient(180deg,rgba(11,31,58,.75) 0,rgba(11,31,58,0) 260px,rgba(11,31,58,0) 640px,${e.fundo} 1240px)}
.g-credito{position:absolute;right:40px;top:930px;font-size:22px;color:${e.cinza};background:rgba(11,31,58,.65);padding:6px 12px}
.g-manchete{position:absolute;left:60px;right:60px;font-size:84px;font-weight:900;line-height:1.02;color:${e.branco};letter-spacing:-.01em;text-shadow:0 6px 30px rgba(0,0,0,.5)}
.g-mw{display:inline-block}
.g-fonte{position:absolute;left:60px;font-size:32px;font-weight:800;color:${e.amarelo};letter-spacing:.02em}
.g-nome{position:absolute;left:60px;background:rgba(11,31,58,.88);border-left:10px solid ${e.amarelo};padding:16px 26px;box-shadow:0 14px 40px rgba(0,0,0,.45)}
.g-nome b{display:block;font-size:52px;font-weight:900;color:#fff;line-height:1}.g-nome span{display:block;font-size:28px;font-weight:600;color:${e.cinza};margin-top:6px}
.g-dest{position:absolute;left:60px;right:60px;top:440px;text-align:center;background:${e.amarelo};color:${e.fundo};padding:26px 20px 34px;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.55)}
.g-dest small{display:block;font-size:40px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.g-dest b{display:block;font-size:124px;white-space:nowrap;font-weight:900;line-height:1;letter-spacing:-.02em;font-variant-numeric:lining-nums tabular-nums}
.g-gf-rot{position:absolute;left:60px;top:230px;font-size:36px;font-weight:800;color:${e.cinza};letter-spacing:.12em;text-transform:uppercase}
.g-gf-num{position:absolute;left:60px;top:280px;color:${e.branco};font-weight:900;line-height:1;font-variant-numeric:tabular-nums lining-nums}
.g-gf-num small{font-size:70px;margin-right:16px;color:${e.amarelo}}.g-gf-num b{font-size:180px;letter-spacing:-.02em}
.g-gf-data{position:absolute;left:66px;top:478px;font-size:34px;font-weight:700;color:${e.cinza}}
.g-gf-var{position:absolute;right:60px;top:468px;font-size:40px;font-weight:900;color:#fff;background:${e.editorias.economia};padding:12px 20px;border-radius:8px}
.g-gf,.g-mapa,.g-alvo{position:absolute;left:0;top:0}
.g-gr{stroke:rgba(255,255,255,.12);stroke-width:2}.g-gr.v{stroke-dasharray:6 8}
.g-gr-t{fill:${e.cinza};font-size:28px;font-weight:700;text-anchor:end;font-family:Archivo}
.g-gr-m{fill:${e.cinza};font-size:28px;font-weight:800;text-anchor:start;font-family:Archivo;letter-spacing:.08em}
.g-linha{fill:none;stroke-width:8;stroke-linejoin:round;stroke-linecap:round;filter:drop-shadow(0 0 12px rgba(255,209,102,.5))}
.g-ref{stroke:${e.vermelho};stroke-width:4;stroke-dasharray:14 10}
.g-ref-t{fill:${e.vermelho};font-size:34px;font-weight:900;font-family:Archivo}
.g-motivo{position:absolute;top:1220px;width:460px;font-size:38px;font-weight:800;color:${e.fundo};background:${e.branco};padding:18px 24px;border-radius:10px;border-left:12px solid ${e.vermelho};box-shadow:0 14px 40px rgba(0,0,0,.4)}
.g-uf{fill:rgba(255,255,255,.06);stroke:rgba(255,255,255,.55);stroke-width:2;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.g-uf.alvo{stroke:${e.amarelo};stroke-width:4}
.g-mun path{fill:none;stroke:rgba(255,255,255,.5);stroke-width:1;vector-effect:non-scaling-stroke}
.g-cid{fill:rgba(230,57,70,.15);stroke:${e.vermelho};stroke-width:5;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.g-tor{fill:none;stroke:${e.branco};stroke-width:7;stroke-linecap:round}.g-tor.f{stroke:${e.amarelo};stroke-width:6}
.g-mapa-uf{position:absolute;transform:translate(-50%,-50%);font-size:64px;font-weight:900;letter-spacing:.14em;color:${e.amarelo};text-shadow:0 4px 20px rgba(0,0,0,.8);opacity:0}
.g-mapa-cid{position:absolute;font-size:60px;font-weight:900;color:#fff;background:${e.vermelho};padding:8px 22px;border-radius:8px;white-space:nowrap;transform-origin:50% 0;box-shadow:0 14px 40px rgba(0,0,0,.5);opacity:0}
.g-cartao{position:absolute;top:1220px;width:470px;background:rgba(19,49,92,.92);border:3px solid rgba(255,255,255,.18);border-radius:14px;padding:20px 26px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.g-cartao b{display:block;font-size:96px;font-weight:900;color:${e.amarelo};line-height:1;font-variant-numeric:lining-nums tabular-nums}
.g-cartao b small{font-size:44px;margin-left:8px}.g-cartao>span{display:block;font-size:30px;font-weight:700;color:#fff;margin-top:8px}
.g-fim-txt{position:absolute;left:60px;right:60px;top:760px;text-align:center;font-size:104px;font-weight:900;line-height:1.05;color:#fff}
.g-fim-txt mark{color:${e.fundo}}
.g-fim-bt{position:absolute;left:50%;top:1160px;margin-left:-330px;width:660px;text-align:center;font-size:56px;font-weight:900;letter-spacing:.06em;color:#fff;background:${e.vermelho};padding:26px 0;border-radius:80px;box-shadow:0 20px 60px rgba(230,57,70,.45)}
.leg.karaoke{top:1490px}`;
}

module.exports = { TIPOS: { abertura, noticia, grafico, mapa_br, encerramento }, css };

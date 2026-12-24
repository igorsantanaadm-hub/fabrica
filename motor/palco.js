// 🎭 Cena "palco": a cena é montada a partir de uma RECEITA (dados.receita) escrita pela IA (motor/diretor.js) ou à mão.
// Aqui ficam: o catálogo de peças, a conferência da receita (conserta o que dá, reprova o que não dá) e a ligação com o motor.
const fs = require('fs'), path = require('path');
const { momento, norm, esc, f2, AREA_SEGURA } = require('./cenas');

// ---------------------------------------------------------------- catálogo (o que a IA pode usar)
const CENARIOS = ['dia', 'por_do_sol', 'noite', 'espaco', 'fundo_mar', 'floresta', 'neve', 'deserto', 'montanhas', 'cidade', 'cozinha', 'laboratorio', 'sala', 'raios', 'quadro'];
const ENTRADAS = ['ja_esta', 'pula', 'cai', 'esquerda', 'direita', 'brota'];
const ACOES = ['flutua', 'treme', 'pula', 'anda', 'sobe', 'desce', 'cresce', 'encolhe', 'gira', 'balanca', 'tomba', 'some', 'foge'];
const EFEITOS = ['fumaca', 'cinzas', 'faiscas', 'lava', 'neve', 'chuva', 'bolhas', 'folhas', 'confete', 'brilhos', 'poeira', 'ondas', 'perigo', 'escurece', 'gela', 'esquenta'];
const ESPECIAIS = { calendario: 1.05, balao: .62, selo: .42, contador: .4, grafico: .8, termometro: 2.1, barras: .8, multidao: .8, lupa: 1.05 };
const DENTRO = ['poros', 'moleculas', 'celulas', 'graos', 'gelo', 'fibras', 'bacterias'];
const PASSAGENS = ['circulo', 'faixas', 'onda', 'tentaculos', 'bolhas'];
const CAMERAS = ['aproxima', 'afasta', 'treme', 'segue'];
const FORMAS = ['fila', 'nuvem', 'circulo'];

// Figuras: Fluent Emoji (Microsoft, licença MIT, uso comercial livre). Fora: bandeiras, símbolos religiosos e de signo,
// marcas, armas reais e o que não ajuda a contar história.
let cacheFig = null;
const TIRAR = /(light|medium|dark)(-|$)|^flag|flag$|keycap|button|clock|-thirty|zodiac|-arrow|sign$|symbol|input-|square|heart(?!h)|^(kaaba|mosque|menorah|synagogue|om|crossed-flags|latin-cross|orthodox-cross|star-of-david|star-and-crescent|hamsa|prayer-beads|place-of-worship|hindu-temple|shinto-shrine|wheel-of-dharma|hibiscus|gemini|leo|libra|aries|taurus|virgo|cancer|scorpio|sagittarius|capricorn|aquarius|pisces|ophiuchus|copyright|registered|trade-mark|middle-finger|bikini|briefs|thong-sandal|one-piece-swimsuit|cigarette|love-hotel|kiss-mark|bomb|water-pistol|coffin|funeral-urn|transgender.*|pregnant-.*|breast-feeding|biting-lip|statue-of-liberty|tokyo-tower|joker|dvd|zzz|calendar|spiral-calendar|tear-off-calendar|thermometer|chart-.*|bar-chart|skull.*|headstone|pile-of-poo|magnifying-glass-.*|plus|minus|multiply|divide|infinity)$/;
function figuras() {
  if (cacheFig) return cacheFig;
  const arq = path.join(path.dirname(require.resolve('@iconify-json/fluent-emoji/package.json')), 'icons.json');
  const ic = JSON.parse(fs.readFileSync(arq, 'utf8')).icons, out = {};
  for (const [k, v] of Object.entries(ic)) if (!TIRAR.test(k)) out[k] = v.body;
  return cacheFig = out;
}
const svgDaFigura = nome => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 32 32">${figuras()[nome]}</svg>`;
// nome quase certo ("sloth-animal", "eggs") → o mais parecido do catálogo; senão null
function acharFigura(nome) {
  const F = figuras(), n = String(nome || '').toLowerCase().trim().replace(/[\s_]+/g, '-');
  if (F[n]) return n;
  if (F[n.replace(/s$/, '')]) return n.replace(/s$/, '');
  const pal = n.split('-'); return pal.map(q => (F[q] ? q : null)).find(Boolean) || null;
}

// ---------------------------------------------------------------- conferência da receita de UMA cena
// Devolve { receita, problemas }. A receita volta sempre utilizável; `problemas` é o que vale a pena a IA refazer.
const num = (v, pad, a, b) => Math.min(b, Math.max(a, Number.isFinite(+v) && v !== '' && v != null ? +v : pad));
function conferirReceita(rec, fala, { primeira = false } = {}) {
  const prob = [], r = rec && typeof rec === 'object' ? rec : {}, ditas = String(fala || '').split(/\s+/).map(norm).filter(Boolean);
  const um = (v, lista, pad, oque) => { if (lista.includes(v)) return v; if (v) prob.push(`${oque} "${v}" não existe`); return pad; };
  // devolve a palavra como foi dita (aceita "preguiça" dentro de "bicho-preguiça")
  const quando = (v, oque) => { if (!v) return ''; const q = norm(String(v).split(/\s+/)[0]); const w = q && (ditas.find(x => x.startsWith(q)) || (q.length > 4 && ditas.find(x => x.includes(q)))); if (w) return w; prob.push(`${oque}: a palavra "${v}" não está na fala`); return ''; };
  const out = { ideia: String(r.ideia || '').slice(0, 200), cenario: um(r.cenario, CENARIOS, 'raios', 'cenário') };
  if (r.cenario_depois && r.cenario_depois.qual) { const q = um(r.cenario_depois.qual, CENARIOS, null, 'cenário'), w = quando(r.cenario_depois.quando, 'cenario_depois'); if (q && q !== out.cenario && w) out.cenario_depois = { qual: q, quando: w }; }
  const ids = new Set();
  out.elementos = (Array.isArray(r.elementos) ? r.elementos : []).slice(0, 7).map((e, i) => {
    const o = { id: String(e.id || 'e' + i).replace(/\W/g, '') || 'e' + i }; while (ids.has(o.id)) o.id += i; ids.add(o.id);
    if (!e.especial && ESPECIAIS[e.peca] && !figuras()[e.peca]) e = Object.assign({}, e, { especial: e.peca, peca: '' });   // a IA às vezes troca os dois campos
    if (e.peca === 'especial' && !e.especial) { prob.push(`${o.id}: use "especial": "nome da peça" e deixe "peca" vazio`); return null; }
    if (e.especial) {
      if (!ESPECIAIS[e.especial]) { prob.push(`peça especial "${e.especial}" não existe`); return null; }
      o.especial = e.especial;
      if (['calendario', 'balao', 'selo'].includes(o.especial)) { o.texto = String(e.texto || '').trim(); if (!o.texto) { prob.push(`${o.especial} sem texto`); return null; } if (o.texto.length > 14) { prob.push(`texto "${o.texto}" do ${o.especial} passa de 14 letras`); o.texto = o.texto.slice(0, 14); } }
      if (o.especial === 'selo') o.tom = e.tom === 'bom' ? 'bom' : 'ruim';
      if (['contador', 'termometro'].includes(o.especial)) { o.de = num(e.de, 0, -1e12, 1e12); o.ate = num(e.ate, 50, -1e12, 1e12); if (e.sufixo) o.sufixo = String(e.sufixo).slice(0, 6); }
      if (o.especial === 'grafico') o.sentido = e.sentido === 'sobe' ? 'sobe' : 'desce';
      if (o.especial === 'barras') { o.itens = (e.itens || []).slice(0, 4).map(x => ({ rotulo: String(x.rotulo || '').slice(0, 14), valor: num(x.valor, 1, 0, 1e12) })); if (o.itens.length < 2) { prob.push('barras precisa de 2 a 4 itens'); return null; } }
      if (o.especial === 'multidao') { o.peca = acharFigura(e.peca) || 'bust-in-silhouette'; o.destaque = Math.round(num(e.destaque, 5, 0, 10)); }
      if (o.especial === 'lupa') { o.dentro = um(e.dentro, DENTRO, 'moleculas', 'dentro da lupa'); o.pecas = (e.pecas || []).map(acharFigura).filter(Boolean).slice(0, 3); if (!o.pecas.length) delete o.pecas; }
    } else {
      o.peca = acharFigura(e.peca);
      if (!o.peca) { prob.push(`a figura "${e.peca}" não está no catálogo`); return null; }
      if (norm(o.peca) !== norm(e.peca)) prob.push(`a figura "${e.peca}" não existe; o parecido é "${o.peca}"`);
    }
    o.quantos = Math.round(num(e.quantos, 1, 1, 12)); o.forma = FORMAS.includes(e.forma) ? e.forma : 'fila';
    o.apoio = e.apoio === 'ar' ? 'ar' : 'chao'; o.altura = num(e.altura, 60, 0, 100);
    const prop = ESPECIAIS[o.especial] || 1;
    o.tam = num(e.tam, 28, o.quantos > 3 ? 7 : 12, 60);
    if (['balao', 'selo', 'contador', 'calendario'].includes(o.especial)) o.tam = Math.max(o.tam, o.especial === 'calendario' ? 26 : 34);
    if (o.especial === 'lupa' || o.especial === 'barras' || o.especial === 'multidao' || o.especial === 'grafico') o.tam = Math.max(o.tam, 38);
    // cabe na altura do palco (o título fica em cima e a legenda embaixo) e na largura
    o.tam = Math.min(o.tam, (o.apoio === 'ar' ? 480 : 550) / prop / 10.8); if (o.quantos > 1 && o.forma === 'fila') o.tam = Math.min(o.tam, 92 / o.quantos);
    const meia = o.tam / 2 * (o.quantos > 1 && o.forma === 'fila' ? o.quantos * .92 : 1), temTexto = o.especial && !['lupa', 'multidao', 'termometro'].includes(o.especial);
    o.x = num(e.x, 50, meia + (temTexto ? 6 : 1), (temTexto ? 82 : 99) - meia); if (meia * 2 > 76) o.x = temTexto ? 44 : 50;
    if (o.apoio === 'ar') { const h = o.tam * 10.8 * prop / 2, y = 1000 - 5.3 * o.altura; o.altura = (1000 - Math.min(985 - h, Math.max(445 + h, y))) / 5.3; }
    o.camada = num(e.camada, 0, -3, 3); if (e.vira) o.vira = true;
    o.quando = quando(e.quando, o.id); o.entra = um(e.entra, ENTRADAS, 'pula', 'entrada');
    if (primeira && !o.quando) o.entra = 'ja_esta';       // o quadro 0 é a capa: precisa ter o assunto na tela
    if (o.quando && o.entra === 'ja_esta') o.entra = 'pula';
    o.acoes = (Array.isArray(e.acoes) ? e.acoes : []).slice(0, 3).map(a => {
      if (!ACOES.includes(a.faz)) { prob.push(`ação "${a.faz}" não existe`); return null; }
      const x = { faz: a.faz, quando: quando(a.quando, o.id + '.' + a.faz) };
      if (['anda', 'foge'].includes(a.faz)) x.para_x = num(a.para_x, o.x < 50 ? 78 : 22, meia, 100 - meia);
      if (['sobe', 'desce'].includes(a.faz)) x.para_altura = num(a.para_altura, a.faz === 'sobe' ? 85 : 0, 0, 90);
      return x; }).filter(Boolean);
    return o;
  }).filter(Boolean);
  if (!out.elementos.length) prob.push('a cena ficou sem nenhum elemento válido');
  if (primeira && !out.elementos.some(e => e.entra === 'ja_esta')) { const e = out.elementos[0]; if (e) { e.entra = 'ja_esta'; e.quando = ''; } }
  // a cena não pode começar vazia: se tudo espera uma palavra do meio da fala, o primeiro objeto entra logo
  const cedo = e => !e.quando || ditas.indexOf(e.quando) >= 0 && ditas.indexOf(e.quando) <= 1;
  if (out.elementos.length && !out.elementos.some(cedo)) out.elementos.slice().sort((a, b) => ditas.indexOf(a.quando) - ditas.indexOf(b.quando))[0].quando = '';
  // objetos em cima um do outro: afasta (e avisa, se continuarem se tapando)
  const caixa = e => { const m = e.tam / 2 * (e.quantos > 1 && e.forma === 'fila' ? e.quantos * .92 : 1), h = e.tam * (ESPECIAIS[e.especial] || 1), y = e.apoio === 'ar' ? 530 / 10.8 * e.altura / 100 : h / 2; return [e.x - m, y - h / 2, e.x + m, y + h / 2]; };
  const tapa = (a, b) => { const p = caixa(a), q = caixa(b), w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]); return w > 0 && h > 0 ? w * h / Math.min((p[2] - p[0]) * (p[3] - p[1]), (q[2] - q[0]) * (q[3] - q[1])) : 0; };
  const movel = e => e.acoes.some(a => ['anda', 'foge', 'some', 'sobe', 'desce'].includes(a.faz));
  for (let v = 0; v < 24; v++) out.elementos.forEach((a, i) => out.elementos.slice(i + 1).forEach(b => {
    if (movel(a) || movel(b) || a.quantos > 1 && a.forma === 'nuvem' || b.quantos > 1 && b.forma === 'nuvem' || tapa(a, b) < .3) return;
    const s = a.x <= b.x ? 1 : -1, lx = (e, d) => { const m = (caixa(e)[2] - caixa(e)[0]) / 2, t = e.especial ? 6 : 1; e.x = Math.min((e.especial ? 88 : 99) - m, Math.max(m + t, e.x + d)); };
    lx(a, -2 * s); lx(b, 2 * s); if (v > 10) { a.tam *= .97; b.tam *= .97; } }));
  out.elementos.forEach((a, i) => out.elementos.slice(i + 1).forEach(b => { if (!movel(a) && !movel(b) && a.quantos + b.quantos === 2 && tapa(a, b) > .5) prob.push(`"${a.id}" e "${b.id}" estão um em cima do outro`); }));
  const alvo = v => (out.elementos.some(e => e.id === v) ? v : '');
  out.efeitos = (r.efeitos || []).slice(0, 3).map(f => { const t = um(f.tipo, EFEITOS, null, 'efeito'); return t && { tipo: t, em: alvo(f.em), quando: quando(f.quando, 'efeito ' + t) }; }).filter(Boolean);
  out.fluxos = (r.fluxos || []).slice(0, 2).map(f => (alvo(f.de) && alvo(f.para) && f.de !== f.para ? Object.assign({ de: f.de, para: f.para, quando: quando(f.quando, 'fluxo') }, acharFigura(f.peca) ? { peca: acharFigura(f.peca) } : {}, /^#[0-9a-f]{6}$/i.test(f.cor || '') ? { cor: f.cor } : {}, f.curva === 'baixo' ? { curva: 'baixo' } : {}) : null)).filter(Boolean);
  if (r.camera && r.camera.faz) { const f = um(r.camera.faz, CAMERAS, null, 'câmera'); if (f) out.camera = { faz: f, em: alvo(r.camera.em), quando: quando(r.camera.quando, 'câmera') }; }
  if (r.mascote && r.mascote.humor) out.mascote = { humor: String(r.mascote.humor), lugar: ['esquerda', 'centro', 'direita'].includes(r.mascote.lugar) ? r.mascote.lugar : 'centro', quando: quando(r.mascote.quando, 'mascote') };
  out.passagem = um(r.passagem, PASSAGENS, 'circulo', 'passagem');
  // quem não disse "quando" entra logo no começo, um depois do outro
  return { receita: out, problemas: prob };
}
// textos que a receita põe na tela (para o revisor de números conferir com a fala)
const textosDaReceita = r => r.elementos.flatMap(e => [e.texto, e.especial === 'contador' ? String(e.ate) + (e.sufixo || '') : null].concat((e.itens || []).map(i => i.rotulo))).filter(Boolean);

// ---------------------------------------------------------------- cena do motor
function palco(c) {
  if (!c.vertical) throw new Error(`cena ${c.cena.id}: o palco por enquanto só existe no 9:16`);
  const d = c.cena.dados, id = c.id, { receita: r } = conferirReceita(d.receita, c.cena.fala, { primeira: c.indice === 0 });
  const seg = (w, pad) => +(momento(c, w, c.ini + pad) - c.ini - (w ? .08 : 0)).toFixed(3);
  let solto = 0; const pecas = new Set();
  r.elementos.forEach(e => { e.em = e.quando ? seg(e.quando, .3) : e.entra === 'ja_esta' ? 0 : .22 + solto++ * .22; [e.peca].concat(e.pecas || []).filter(Boolean).forEach(p => pecas.add(p));
    e.acoes.forEach((a, k) => { a.em = Math.max(a.quando ? seg(a.quando, 1) : e.em + .7 + k * .9, e.entra === 'ja_esta' ? .1 : e.em + .35); }); });
  r.efeitos.forEach(f => { f.em_quem = f.em; f.em = f.quando ? seg(f.quando, .5) : .25; });
  r.fluxos.forEach(f => { f.em = f.quando ? seg(f.quando, .8) : 1; if (f.peca) pecas.add(f.peca); });
  if (r.camera) { r.camera.em_quem = r.camera.em; r.camera.em = r.camera.quando ? seg(r.camera.quando, 1) : c.dur * .45; }
  if (r.cenario_depois) r.cenario_depois.em = seg(r.cenario_depois.quando, c.dur / 2);
  // ritmo: se passam mais de 1,9 s sem nada acontecer, um objeto já em cena dá um pulinho (um de cada vez, revezando)
  const fatos = [0, c.dur - .3].concat(r.elementos.flatMap(e => [e.em].concat(e.acoes.map(a => a.em))), r.efeitos.map(f => f.em), r.fluxos.map(f => f.em), r.camera ? [r.camera.em] : [], r.cenario_depois ? [r.cenario_depois.em] : []).filter(t => t < c.dur).sort((a, b) => a - b);
  let vez = 0;
  fatos.forEach((t, i) => { const prox = fatos[i + 1]; if (prox == null) return; const n = Math.floor((prox - t) / 1.9);
    for (let k = 1; k <= n; k++) { const q = t + (prox - t) * k / (n + 1), la = r.elementos.filter(e => e.em + .8 < q && !e.acoes.some(a => ['some', 'foge', 'tomba'].includes(a.faz) && a.em < q)); if (la.length) la[vez++ % la.length].acoes.push({ faz: 'quique', em: q }); } });
  const masc = c.canal.mascote || {};
  // o mascote do canal está sempre em cena; se a receita não disse nada, fica curioso e troca de lado a cada cena
  if (!r.mascote && Object.keys(masc).length) r.mascote = { humor: masc.curioso ? 'curioso' : Object.keys(masc)[0], lugar: ['direita', 'esquerda', 'centro'][c.indice % 3], quando: '' };
  if (r.mascote) { const h = masc[r.mascote.humor] ? r.mascote.humor : Object.keys(masc)[0]; if (h) { r.mascote.humor = h; r.mascote.em = r.mascote.quando ? seg(r.mascote.quando, 1) : null; } else delete r.mascote; }
  Object.assign(r, { primeira: c.primeira, ultima: c.ultima, passagem_antes: d.passagem_antes });
  const img = (nome, tipo, b64) => `<img class="vz-peca" id="${id}-${nome.replace(/\W/g, '')}-img" data-peca="${nome}" src="data:${tipo};base64,${b64}" style="display:none">`;
  const figs = [...pecas].map(n => img(n, 'image/svg+xml', Buffer.from(svgDaFigura(n)).toString('base64'))).join('')
    + (r.mascote ? img('@' + r.mascote.humor, 'image/png', fs.readFileSync(path.join(c.dirCanal, masc[r.mascote.humor])).toString('base64')) : '');
  const t = String(d.titulo || ''), tam = t.length <= 14 ? 104 : t.length <= 24 ? 86 : 70;
  let aceso = false;
  const ws = t.split(/\s+/).filter(Boolean).map(w => { if (w.startsWith('*')) aceso = true; const o = [w.replace(/\*/g, ''), aceso]; if (w.lastIndexOf('*') > 0) aceso = false; return o; });
  const html = `<canvas class="vz-tela" id="${id}-tela" width="${c.L}" height="${c.A}"></canvas>${figs}<div class="pc-tit" id="${id}-tt" style="font-size:${tam}px">` + ws.map((w, i) => `<span id="${id}-t${i}"${w[1] ? ' class="dest"' : ''}>${esc(w[0])}</span>`).join(' ') + '</div>';
  const js1 = o => JSON.stringify(o).replace(/</g, '\\u003c');
  let js = (c.primeira ? `tl.set('#${id}',{opacity:1},${f2(c.ini)});\n` : `tl.fromTo('#${id}',{opacity:0},{opacity:1,duration:0.01,ease:'none'},${f2(c.ini)});\n`)
    + `tl.fromTo({t:0},{t:0},{t:${f2(c.dur)},duration:${f2(c.dur)},ease:'none',modifiers:{t:VZ.palco('${id}',${js1(c.est)},${js1(r)},${f2(c.dur)})}},${f2(c.ini)});\n`;
  ws.forEach((_, i) => { js += c.primeira ? `tl.fromTo('#${id}-t${i}',{y:0},{keyframes:[{y:-14,duration:0.15,ease:'power2.out'},{y:0,duration:0.28,ease:'power2.in'}]},${f2(c.ini + .15 + i * .07)});\n`
    : `tl.fromTo('#${id}-t${i}',{y:46,scale:0.6,opacity:0},{y:0,scale:1,opacity:1,duration:0.36,ease:'back.out(2)'},${f2(c.ini + .3 + i * .07)});\n`; });
  if (!c.ultima) js += `tl.to('#${id}-tt',{opacity:0,y:-30,duration:0.16,ease:'power1.in'},${f2(c.ini + c.dur - .26)});\n`;
  return { html, js, movimento: true };
}
const S = AREA_SEGURA['9:16'];
const css = est => `.pc-tit{position:absolute;top:${S.y0 + 24}px;left:${S.x0}px;width:${S.x1 - S.x0}px;text-align:center;text-wrap:balance;font-family:'${est.fonte_titulo}',sans-serif;font-weight:700;line-height:1;color:#fff;-webkit-text-stroke:16px ${est.escuro};paint-order:stroke fill;filter:drop-shadow(0 7px 0 rgba(11,6,48,.35))}
.leg.karaoke{-webkit-text-stroke:12px ${est.escuro};paint-order:stroke fill}
.pc-tit span{display:inline-block}.pc-tit .dest{color:${est.ouro}}`;

module.exports = { TIPOS: { palco }, css, conferirReceita, textosDaReceita, figuras, acharFigura, svgDaFigura,
  CATALOGO: { CENARIOS, ENTRADAS, ACOES, EFEITOS, ESPECIAIS: Object.keys(ESPECIAIS), DENTRO, PASSAGENS, CAMERAS, FORMAS } };

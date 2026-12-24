// 🎭 Cena "palco" na fábrica: liga a RECEITA (dados.receita, escrita pela IA em motor/diretor.js ou à mão) ao motor.
// O catálogo e a conferência da receita ficam em motor/palco-receita.js.
const fs = require('fs'), path = require('path');
const { momento, esc, f2, AREA_SEGURA } = require('./cenas');
const R = require('./palco-receita'), { conferirReceita, marcarTempos, svgDaFigura, HUMORES } = R;
const humoresDoCanal = canal => { const m = (canal && canal.mascote) || {}; return m.desenho ? HUMORES : Object.keys(m); };

// ---------------------------------------------------------------- cena do motor
function palco(c) {
  if (!c.vertical) throw new Error(`cena ${c.cena.id}: o palco por enquanto só existe no 9:16`);
  const d = c.cena.dados, id = c.id, { receita: r } = conferirReceita(d.receita, c.cena.fala, { primeira: c.indice === 0, humores: humoresDoCanal(c.canal) });
  const seg = (w, pad) => +(momento(c, w, c.ini + pad) - c.ini - (w ? .08 : 0)).toFixed(3);
  const pecas = marcarTempos(r, c.dur, seg, c.indice);
  r.falas = (c.palavras || []).map(q => [+(q.ini - c.ini).toFixed(2), +(q.fim - c.ini).toFixed(2)]);
  const masc = c.canal.mascote || {};
  // mascote desenhado em partes (mascote.desenho no canal.yml) ou figura parada por humor
  if (r.mascote) { if (masc.desenho) r.mascote.desenho = masc.desenho; else if (!masc[r.mascote.humor]) { const h = Object.keys(masc)[0]; if (h) r.mascote.humor = h; else delete r.mascote; } }
  Object.assign(r, { primeira: c.primeira, ultima: c.ultima, passagem_antes: d.passagem_antes });
  const img = (nome, tipo, b64) => `<img class="vz-peca" id="${id}-${nome.replace(/\W/g, '')}-img" data-peca="${nome}" src="data:${tipo};base64,${b64}" style="display:none">`;
  const figs = pecas.map(n => img(n, 'image/svg+xml', Buffer.from(svgDaFigura(n)).toString('base64'))).join('')
    + (r.mascote && !r.mascote.desenho ? img('@' + r.mascote.humor, 'image/png', fs.readFileSync(path.join(c.dirCanal, masc[r.mascote.humor])).toString('base64')) : '');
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

module.exports = Object.assign({}, R, { TIPOS: { palco }, css, humoresDoCanal });

// ⛵ Gera navio.json, um ícone animado no formato Lottie desenhado por nós (sem licença de terceiros).
// Uso: node canais/historia/icones/gerar-navio.js     → grava navio.json ao lado
// São 4 s em 30 quadros por segundo, e o último quadro emenda no primeiro (o desenho pode repetir sem tranco).
const fs = require('fs'), path = require('path');
const FIM = 120, LADO = 600;
const cor = h => [1, 3, 5].map(i => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).concat(1);
const OURO = cor('#D4AF37'), PERG = cor('#E6D8B8'), LACRE = cor('#B23A27'), CASCO = cor('#6B4423'), MAR = cor('#2F5563'), MAR2 = cor('#1F3B47');
const fixo = k => ({ a: 0, k });
// valor animado com ida e volta suave: [[quadro, valor]…]
const anim = passos => ({ a: 1, k: passos.map(([t, s], i) => i < passos.length - 1
  ? { t, s: [].concat(s), i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } } : { t, s: [].concat(s) }) });
const reto = (de, ate) => ({ a: 1, k: [{ t: 0, s: de, i: { x: [1], y: [1] }, o: { x: [0], y: [0] } }, { t: FIM, s: ate }] });
// forma: lista de pontos [x, y, entraX, entraY, saiX, saiY] (as alças da curva são opcionais)
const forma = (pts, fechada = true) => ({ ty: 'sh', ks: fixo({ c: fechada, v: pts.map(p => [p[0], p[1]]), i: pts.map(p => [p[2] || 0, p[3] || 0]), o: pts.map(p => [p[4] || 0, p[5] || 0]) }) });
const cheia = c => ({ ty: 'fl', c: fixo(c), o: fixo(100), r: 1 });
const traco = (c, w) => ({ ty: 'st', c: fixo(c), o: fixo(100), w: fixo(w), lc: 2, lj: 2 });
const grupo = (...it) => ({ ty: 'gr', it: [...it, { ty: 'tr', p: fixo([0, 0]), a: fixo([0, 0]), s: fixo([100, 100]), r: fixo(0), o: fixo(100) }] });
let ind = 0;
const camada = (nm, shapes, ks) => ({ ddd: 0, ind: ++ind, ty: 4, nm, sr: 1, ks: Object.assign({ o: fixo(100), r: fixo(0), p: fixo([0, 0, 0]), a: fixo([0, 0, 0]), s: fixo([100, 100, 100]) }, ks), ao: 0, shapes, ip: 0, op: FIM, st: 0, bm: 0 });

// onda: cristas a cada 200 px, com sobra dos dois lados; anda exatamente uma crista por volta
function onda(y, alt) {
  const pts = [];
  for (let k = -3; k <= 9; k++) pts.push([k * 100, y + (k % 2 ? alt : -alt), -50, 0, 50, 0]);
  pts[0][2] = 0; pts[pts.length - 1][4] = 0;
  return forma(pts.concat([[900, 620], [-300, 620]]));
}
const vela = (x, y, w, h) => forma([[x, y], [x + w, y, 0, 0, w * 0.28, h * 0.35], [x + w, y + h, w * 0.28, -h * 0.35], [x, y + h, 0, 0, w * 0.18, -h * 0.35], [x, y, w * 0.18, h * 0.35]]);
const navio = [
  // bandeira, velas (com a cruz vermelha na maior), mastros e casco; o que vem primeiro fica na frente
  grupo(forma([[302, 92], [352, 100, -18, -10, 0, 0], [302, 118, 18, 6]]), cheia(LACRE)),
  grupo(forma([[330, 178], [330, 288]], false), forma([[290, 230], [382, 230]], false), traco(LACRE, 14)),
  grupo(vela(262, 150, 100, 165), cheia(PERG)),
  grupo(vela(150, 200, 76, 118), cheia(PERG)),
  grupo(vela(396, 205, 70, 112), cheia(PERG)),
  grupo(forma([[302, 90], [302, 400]], false), forma([[184, 175], [184, 390]], false), forma([[424, 180], [424, 390]], false), traco(CASCO, 9)),
  grupo(forma([[118, 372], [482, 372]], false), traco(OURO, 9)),
  grupo(forma([[92, 340, 0, 0, 20, 34], [130, 372], [470, 372], [520, 326, -22, 34, -10, 70], [440, 470, 40, 0], [170, 470, 0, 0, -44, -10]]), cheia(CASCO))
];
const doc = { v: '5.7.0', nm: 'navio (Fábrica)', fr: 30, ip: 0, op: FIM, w: LADO, h: LADO, ddd: 0, assets: [], layers: [
  camada('onda da frente', [grupo(onda(452, 13), cheia(MAR))], { p: reto([0, 0, 0], [-200, 0, 0]) }),
  camada('navio', navio, { a: fixo([300, 430, 0]), p: { a: 1, k: [[0, 430], [30, 418], [60, 430], [90, 442], [120, 430]].map(([t, y], i, l) => i < l.length - 1
    ? { t, s: [300, y, 0], i: { x: 0.6, y: 1 }, o: { x: 0.4, y: 0 }, to: [0, 0, 0], ti: [0, 0, 0] } : { t, s: [300, y, 0] }) }, r: anim([[0, -4], [60, 4], [120, -4]]) }),
  camada('onda de trás', [grupo(onda(425, 15), cheia(MAR2))], { p: reto([-200, 0, 0], [0, 0, 0]) })
] };
fs.writeFileSync(path.join(__dirname, 'navio.json'), JSON.stringify(doc) + '\n');

// 🗺️ Mapa desenhado por código: contornos do Natural Earth (domínio público, pacote world-atlas) projetados
// para o tamanho da tela. Devolve os caminhos SVG prontos e a rota já amostrada (para o barquinho andar nela).
const { feature } = require('topojson-client');
const d3 = require('d3-geo');

let terra = null;
const contornos = () => terra || (terra = feature(require('world-atlas/land-50m.json'), require('world-atlas/land-50m.json').objects.land));

// Catmull-Rom: passa uma curva suave por todos os pontos da rota (em pixels). n = pontos por trecho.
function curva(pts, n = 24) {
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(e => 0.5 * ((2 * p1[e]) + (-p0[e] + p2[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t2 + (-p0[e] + 3 * p1[e] - 3 * p2[e] + p3[e]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// L×A = tamanho da tela; pontos [{nome, lon, lat}]; rota [[lon, lat]...]
// area = [[x0, y0], [x1, y1]]: parte da tela onde a rota deve caber (no vertical, acima da legenda)
function desenharMapa({ L, A, pontos, rota, area }) {
  // enquadra todos os pontos da rota e das cidades, com folga
  const todos = (rota || []).concat(pontos.map(p => [p.lon, p.lat]));
  const caixa = { type: 'MultiPoint', coordinates: todos };
  const ar = area || [[L * 0.12, A * 0.12], [L * 0.88, A * 0.88]];
  const meio = [(ar[0][0] + ar[1][0]) / 2, (ar[0][1] + ar[1][1]) / 2];
  const proj = d3.geoMercator().fitExtent(ar, caixa);
  // um pouco mais afastado do que o mínimo, para aparecer o contexto (África, Europa)
  const centro = proj.invert(meio);
  proj.scale(proj.scale() * 0.85);
  const p = proj(centro), t = proj.translate();
  proj.translate([t[0] + meio[0] - p[0], t[1] + meio[1] - p[1]]);   // o mesmo ponto continua no meio da área
  proj.clipExtent([[-20, -20], [L + 20, A + 20]]);
  const caminho = d3.geoPath(proj);
  const terraD = caminho(contornos()) || '';
  const gradeD = caminho(d3.geoGraticule().step([10, 10])()) || '';

  // rota amostrada com distância acumulada (fração de 0 a 1), para sincronizar cidades e barquinho
  const amostras = curva((rota || []).map(c => proj(c)));
  const acum = [0];
  for (let i = 1; i < amostras.length; i++) acum.push(acum[i - 1] + Math.hypot(amostras[i][0] - amostras[i - 1][0], amostras[i][1] - amostras[i - 1][1]));
  const total = acum[acum.length - 1] || 1;
  const fracoes = acum.map(d => d / total);
  const rotaD = amostras.length ? 'M' + amostras.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') : '';

  // em que fração da rota cada cidade fica (a amostra mais próxima)
  const cidades = pontos.map(p => {
    const xy = proj([p.lon, p.lat]);
    let melhor = 0, dist = Infinity;
    amostras.forEach((a, i) => { const d = Math.hypot(a[0] - xy[0], a[1] - xy[1]); if (d < dist) { dist = d; melhor = i; } });
    return Object.assign({}, p, { x: xy[0], y: xy[1], fracao: amostras.length ? fracoes[melhor] : 0 });
  });
  return { terraD, gradeD, rotaD, amostras, fracoes, cidades };
}

module.exports = { desenharMapa, curva };

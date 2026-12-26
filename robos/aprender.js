// 📈 Aprender com o que deu certo (25/12/2026): lê os números que o robô já guarda (dados/metricas.jsonl) e escreve, SEM IA,
// um resumo curto para a triagem e o roteiro. É conta simples, não previsão:
//   - cada post é comparado com o "normal" (mediana) da MESMA rede: 2,0 = o dobro do normal;
//   - rede com público muito pequeno (mediana abaixo de 10) fica de fora: ali 2 ou 20 visualizações é sorte;
//   - zero numa rede que tem público também fica de fora: quase sempre é número que não chegou;
//   - post com menos de 2 dias ainda não conta, nem com mais de 45.
// Com poucos vídeos não diz nada (texto vazio): o robô trabalha como antes.
const MIN_VIDEOS = 8, MIN_POSTS_REDE = 5, MIN_GRUPO = 3, MIN_NORMAL = 10, HORAS_MADURO = 48, DIAS = 45, DIFERENCA = 0.25;
const mediana = v => { const s = v.slice().sort((a, b) => a - b), m = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function visualizacoes(l) {
  const n = l.numeros || {}, v = [n.visualizacoes, l.views, l.fb_reels_total_plays, l.blue_reels_play_count, (l.bruto || {})['Video Views']].filter(x => x != null).map(Number).filter(Number.isFinite);
  return v.length ? Math.max(...v) : null;
}
// linhas do metricas.jsonl → um item por vídeo, com a nota em relação ao normal de cada rede
function notas(linhas, agora = Date.now()) {
  const posts = new Map();
  for (const l of linhas || []) {
    const id = l && (l.id || l.video_id), v = l && !l.erro ? visualizacoes(l) : null, h = l && (l.horas_no_ar != null ? l.horas_no_ar : l.idade_horas);
    if (!id || v == null || !Number.isFinite(h) || h < HORAS_MADURO) continue;
    if (agora - (Date.parse(l.data) - h * 3600000) > DIAS * 86400000) continue;
    const k = id + '|' + l.rede, velho = posts.get(k);
    if (!velho || v > velho.v) posts.set(k, { id, rede: l.rede, v, titulo: l.titulo || '', grupo: l.editoria || l.categoria || '' });
  }
  const lista = [...posts.values()], normal = {};
  for (const rede of new Set(lista.map(p => p.rede))) { const vs = lista.filter(p => p.rede === rede).map(p => p.v); if (vs.length >= MIN_POSTS_REDE && mediana(vs) >= MIN_NORMAL) normal[rede] = mediana(vs); }
  const videos = new Map();
  for (const p of lista) { if (!normal[p.rede] || !p.v) continue; const x = videos.get(p.id) || { id: p.id, titulo: p.titulo, grupo: p.grupo, razoes: [] }; x.razoes.push(p.v / normal[p.rede]); videos.set(p.id, x); }
  return [...videos.values()].map(x => ({ id: x.id, titulo: x.titulo, grupo: x.grupo, nota: x.razoes.reduce((s, r) => s + r, 0) / x.razoes.length })).sort((a, b) => b.nota - a.nota);
}
// grupos (editoria ou categoria) com pelo menos 3 vídeos, do melhor para o pior
function grupos(videos) {
  const g = {}; for (const v of videos) if (v.grupo) (g[v.grupo] = g[v.grupo] || []).push(v.nota);
  return Object.entries(g).filter(([, n]) => n.length >= MIN_GRUPO).map(([nome, n]) => ({ nome, nota: mediana(n), videos: n.length })).sort((a, b) => b.nota - a.nota);
}
const x = n => n.toFixed(1).replace('.', ',') + '×', curto = t => String(t || '').replace(/\s+/g, ' ').replace(/ \| [^|]{2,20}$/, '').trim().slice(0, 100);

// Texto para a IA. para: 'tema' (triagem, ideias) ou 'abertura' (roteiro). ganchos: { id: 'primeira frase falada' }
function licoes(linhas, para, { agora = Date.now(), ganchos = {} } = {}) {
  const vs = notas(linhas, agora); if (vs.length < MIN_VIDEOS) return '';
  const bons = vs.filter(v => v.nota >= 1 + DIFERENCA).slice(0, 4), fracos = vs.filter(v => v.nota <= 1 - DIFERENCA).slice(-4).reverse(); if (!bons.length) return '';
  const mostra = v => '- "' + (para === 'abertura' && ganchos[v.id] ? curto(ganchos[v.id]) : curto(v.titulo)) + '" (' + x(v.nota) + ' o normal)';
  const gs = para === 'tema' ? grupos(vs) : [], melhores = gs.filter(g => g.nota >= 1 + DIFERENCA), piores = gs.filter(g => g.nota <= 1 - DIFERENCA), nome = g => g.nome + ' (' + x(g.nota) + ', ' + g.videos + ' vídeos)';
  return '\n\nO QUE O PÚBLICO DESTE CANAL MAIS VIU (números reais dos últimos ' + DIAS + ' dias, só para orientar; não são notícias nem fatos):\n' +
    (para === 'abertura' ? 'Aberturas que renderam mais:\n' : 'Vídeos que renderam mais:\n') + bons.map(mostra).join('\n') +
    (fracos.length ? '\nQue renderam menos:\n' + fracos.map(mostra).join('\n') : '') +
    (melhores.length ? '\nAssuntos acima do normal: ' + melhores.map(nome).join(', ') : '') + (piores.length ? '\nAssuntos abaixo do normal: ' + piores.map(nome).join(', ') : '') +
    (para === 'abertura'
      ? '\nComo usar: aprenda o JEITO de abrir (o que vem primeiro, tamanho, concreto ou vago). Não copie frases, não traga assunto daqui e não prometa o que os fatos não sustentam. As outras regras continuam valendo.'
      : '\nComo usar: só desempata entre opções parecidas. Importância, checagem, variedade e as outras regras vêm antes; não descarte assunto importante por ter rendido pouco.');
}
// O robô chama esta: qualquer falha vira texto vazio (aprender nunca derruba a pauta)
function licoesDoRobo(c, para, { log = c.log, ativo = true } = {}) {
  if (!ativo) return '';
  try {
    const fs = require('fs'), path = require('path'), ganchos = {};
    if (para === 'abertura') for (const a of fs.existsSync(c.ARQ.pautas) ? fs.readdirSync(c.ARQ.pautas).filter(n => n.endsWith('.json')) : []) {
      const p = c.lerJson(path.join(c.ARQ.pautas, a), null); if (p && p.id && p.roteiro) ganchos[p.id] = p.roteiro.gancho_fala || ''; }
    const t = licoes(c.lerJsonl(path.join(c.RAIZ, 'dados', 'metricas.jsonl')), para, { ganchos });
    log('aprender (' + para + '): ' + (t ? 'mandei à IA o que rendeu mais e menos' : 'poucos números ainda; sem recado')); return t;
  } catch (e) { log('aprender: não consegui ler os números (' + String(e.message).slice(0, 120) + '); segue sem'); return ''; }
}
// assunto → quanto ele rende no canal (1 = normal). Usado para escolher os cortes do vídeo longo
function notaPorAssunto(c) {
  let g = []; try { g = grupos(notas(c.lerJsonl(require('path').join(c.RAIZ, 'dados', 'metricas.jsonl')))); } catch (e) { /* sem números: todos valem 1 */ }
  const m = new Map(g.map(k => [k.nome, k.nota])); return assunto => m.has(assunto) ? m.get(assunto) : 1;
}
module.exports = { licoes, licoesDoRobo, notaPorAssunto, notas, grupos, visualizacoes };

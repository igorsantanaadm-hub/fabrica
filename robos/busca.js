// 🔎 Buscas de reserva, grátis e sem cadastro (31/12/2026). A principal continua sendo a Tavily, no próprio robô.
//   1. Parallel (search.parallel.ai): traz trechos grandes das matérias. Uso leve; o limite não é publicado.
//   2. You.com (api.you.com/mcp/free): 100 buscas por dia; traz só o resumo.
//   3. Firecrawl: só se o robô tiver o segredo FIRECRAWL_API_KEY (conta grátis: 1.000 créditos por mês, ~500 buscas).
// Só entram quando a principal FALHA (cota do mês, fora do ar). Resultado vazio não é falha: pode não haver notícia mesmo.
// As respostas saem no mesmo formato da Tavily, para o robô filtrar e conferir as fontes como sempre fez.
module.exports = c => {

const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const DIA = 86400000;

// Parallel e You.com falam "MCP": um POST com o nome da ferramenta. A resposta vem em JSON ou em linhas "data:".
function lerMcp(texto) {
  const linhas = String(texto).split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5));
  const j = JSON.parse(linhas.length ? linhas[linhas.length - 1] : texto);
  if (j.error) throw new Error(String(j.error.message || 'erro').slice(0, 150));
  const r = j.result || {};
  const escrito = ((r.content || []).find(x => x.type === 'text') || {}).text || '';
  if (r.isError) throw new Error(escrito.slice(0, 150) || 'a ferramenta deu erro');
  return r.structuredContent || JSON.parse(escrito);
}
async function chamar(url, nome, args) {
  const r = await c.buscar(url, { method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: nome, arguments: args } }) }, 45000);
  const texto = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + texto.slice(0, 120));
  return lerMcp(texto);
}

async function parallel({ consulta, dias, dominios }) {
  const buscas = dominios && dominios.length ? dominios.slice(0, 5).map(d => consulta.slice(0, 120) + ' site:' + d) : [consulta.slice(0, 200)];
  const j = await chamar('https://search.parallel.ai/mcp', 'web_search', { search_queries: buscas,
    objective: consulta + (dias ? ' (notícia publicada nos últimos ' + dias + ' dias, em português do Brasil)' : '') });
  return (j.results || []).map(x => { const t = (x.excerpts || []).join('\n');
    return { title: x.title || '', url: x.url, content: t.slice(0, 1500), raw_content: t, published_date: x.publish_date || '' }; });
}

async function you({ consulta, dias, dominios }) {
  const lista = dominios && dominios.length ? ' (' + dominios.slice(0, 5).map(d => 'site:' + d).join(' OR ') + ')' : '';
  const j = await chamar('https://api.you.com/mcp/free', 'you-search', Object.assign({ query: consulta.slice(0, 250) + lista, count: 10 },
    dias ? { freshness: dias <= 1 ? 'day' : dias <= 7 ? 'week' : dias <= 31 ? 'month' : 'year' } : {}));
  const r = j.results || {};
  return [].concat(r.news || [], r.web || []).map(x => { const t = [x.description].concat(x.snippets || []).filter(Boolean).join('\n');
    return { title: x.title || '', url: x.url, content: t, raw_content: t, published_date: x.page_age || '' }; });
}

async function firecrawl({ consulta, dias, dominios }) {
  const lista = dominios && dominios.length ? ' (' + dominios.slice(0, 5).map(d => 'site:' + d).join(' OR ') + ')' : '';
  const r = await c.buscar('https://api.firecrawl.dev/v2/search', { method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + process.env.FIRECRAWL_API_KEY },
    body: JSON.stringify(Object.assign({ query: consulta.slice(0, 300) + lista, limit: 8, location: 'Brazil', sources: [dias ? 'news' : 'web'] },
      dias ? { tbs: dias <= 1 ? 'qdr:d' : dias <= 7 ? 'qdr:w' : 'qdr:m' } : {})) }, 45000);
  const texto = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + texto.slice(0, 120));
  const d = JSON.parse(texto).data || {};
  return [].concat(d.news || [], d.web || []).map(x => { const t = x.snippet || x.description || '';
    return { title: x.title || '', url: x.url, content: t, raw_content: t, published_date: x.date || '' }; });
}

const RESERVAS = [
  { nome: 'Parallel', buscar: parallel },
  { nome: 'You.com', buscar: you },
  { nome: 'Firecrawl', buscar: firecrawl, pronta: () => !!process.env.FIRECRAWL_API_KEY },
];

// Notícia velha não passa por nova: com "dias", só fica o que tem data legível dentro da janela (1 dia de folga pelo fuso).
function filtrar(lista, { dias, dominios }, agora = Date.now()) {
  return lista.filter(x => x && /^https?:/.test(x.url || ''))
    .filter(x => !dias || agora - Date.parse(x.published_date) <= (dias + 1) * DIA)
    .filter(x => !(dominios && dominios.length) || dominios.some(d => host(x.url) === d || host(x.url).endsWith('.' + d)));
}

// pedido = { consulta, dias (vazio = sem limite de data), dominios (só nesses sites) }
// principal = a busca de sempre; devolve { results }. Se tudo falhar, o erro que sobe é o dela, como antes.
async function comReserva(pedido, principal) {
  try { return await principal(); }
  catch (erro) {
    c.log('busca principal falhou: ' + erro.message);
    for (const r of RESERVAS) {
      if (r.pronta && !r.pronta()) continue;
      try {
        const results = filtrar(await r.buscar(pedido), pedido);
        if (!results.length) { c.log('busca reserva ' + r.nome + ': nada que sirva'); continue; }
        c.log('busca reserva ' + r.nome + ': ' + results.length + ' resultado(s)');
        return { results, reserva: r.nome };
      } catch (e) { c.log('busca reserva ' + r.nome + ' falhou: ' + e.message); }
    }
    throw erro;
  }
}

return { comReserva, filtrar, lerMcp, parallel, you, firecrawl };
};

// 🎬 Uso: node motor/dirigir.js <roteiro.json> <ficha-de-saida.json>
//   roteiro.json = { id, canal, titulo, cenas: [{ fala, tela }] } (a 1ª cena é o gancho e a última o fechamento)
// Pede as receitas ao diretor (motor/diretor.js) e grava a ficha pronta para motor/producao.js. Se a IA falhar, entram cenas simples.
const fs = require('fs'), path = require('path');
const { dirigir } = require('./diretor'), { textosDaReceita, humoresDoCanal } = require('./palco');
const MODELO = process.env.DIRETOR_MODELO || 'gemini-3.6-flash';
const URL_IA = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';   // endereço do Gemini que aceita a chave no cabeçalho Authorization

async function perguntar(sistema, texto, imagens = []) {
  const partes = [{ type: 'text', text: texto }].concat(imagens.map(i => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.base64}` } })));
  let ultimo = '';
  for (let v = 0; v < 3; v++) {
    const r = await fetch(URL_IA, { method: 'POST', signal: AbortSignal.timeout(150000), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.GEMINI_API_KEY || 'chave-pelo-proxy') },
      body: JSON.stringify({ model: MODELO, messages: [{ role: 'system', content: sistema }, { role: 'user', content: partes }], response_format: { type: 'json_object' } }) }).catch(e => ({ ok: false, status: 0, text: async () => e.message }));
    if (r.ok) { const t = (await r.json()).choices[0].message.content; return JSON.parse(t.replace(/^```(json)?|```$/g, '')); }
    ultimo = r.status + ' ' + (await r.text()).slice(0, 200);
    if (![0, 429, 500, 502, 503].includes(r.status)) break;
    await new Promise(k => setTimeout(k, 6000 * (v + 1)));
  }
  throw new Error('a IA não respondeu: ' + ultimo);
}
const montarFicha = (roteiro, receitas) => ({ versao: 1, id: roteiro.id, canal: roteiro.canal, titulo: roteiro.titulo, fontes: roteiro.fontes || [],
  cenas: roteiro.cenas.map((c, i) => ({ id: 'c' + (i + 1), tipo: 'palco', fala: c.fala, dados: Object.assign({ titulo: c.tela, textos: textosDaReceita(receitas[i]), receita: receitas[i] }, i ? { passagem_antes: receitas[i - 1].passagem } : {}) })) });
module.exports = { perguntar, montarFicha };
if (require.main === module) (async () => {
  const [ent, sai] = process.argv.slice(2), rot = JSON.parse(fs.readFileSync(ent, 'utf8'));
  const conf = require('js-yaml').load(fs.readFileSync(path.join(__dirname, '..', 'canais', rot.canal, 'canal.yml'), 'utf8'));
  const { receitas, relatorio } = await dirigir(rot, { perguntar, humores: humoresDoCanal(conf) });
  fs.writeFileSync(sai, JSON.stringify(montarFicha(rot, receitas), null, 1) + '\n'); console.log(rot.id, JSON.stringify(relatorio));
  receitas.forEach((r, i) => console.log(`  ${i + 1}. [${r.cenario}] ${r.ideia}`));
})().catch(e => { console.error('❌ ' + e.message); process.exit(1); });

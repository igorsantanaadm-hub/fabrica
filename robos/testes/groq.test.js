// reserva de texto (Groq) com internet de mentira
const test = require('node:test'), assert = require('node:assert'), fabricaGroq = require('../groq');
const schema = { type: 'OBJECT', properties: { nota: { type: 'INTEGER' }, itens: { type: 'ARRAY', items: { type: 'STRING' } } } };
const cfg = { groq_modelo: 'openai/gpt-oss-120b' };
function monta(respostas) {
  const pedidos = [], gasto = [];
  const c = { log() {}, dormir: async () => {}, segredo: n => process.env[n], buscar: async (u, o) => { pedidos.push(JSON.parse(o.body)); return respostas.shift()(); } };
  const cotas = { apelido: () => 'x', contar: s => gasto.push(s), esgotou: s => gasto.push('fim ' + s), ehCotaDiariaGroq: t => /per day/.test(t) };
  return { r: fabricaGroq(c, { cotas }), pedidos, gasto };
}
const ok = o => () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(o) } }] }), { status: 200 });
const erro = (s, t = '') => () => new Response(t, { status: s });
const p = { cfg, sistema: 'S', pedido: 'P', schema, rotulo: 'Teste' };
const caiu = async () => { throw new Error('Gemini 429'); };
test('Gemini respondeu: o Groq nem é chamado', async () => {
  process.env.GROQ_API_KEY = 'k'; const m = monta([]);
  assert.strictEqual(await m.r.comReserva(p, async () => 7), 7); assert.strictEqual(m.pedidos.length, 0);
});
test('Gemini caiu: mesma pergunta ao Groq, com o formato convertido', async () => {
  process.env.GROQ_API_KEY = 'k'; const m = monta([ok({ nota: 9, itens: [] })]);
  assert.deepStrictEqual(await m.r.comReserva(p, caiu), { nota: 9, itens: [] });
  const f = m.pedidos[0].response_format.json_schema.schema;
  assert.strictEqual(f.type, 'object'); assert.deepStrictEqual(f.required, ['nota', 'itens']); assert.strictEqual(f.properties.itens.items.type, 'string');
  assert.deepStrictEqual(m.gasto, ['groq']);
});
test('sem segredo, sem modelo, sem formato ou com imagem: o erro do Gemini segue como era', async () => {
  const m = monta([]); delete process.env.GROQ_API_KEY;
  await assert.rejects(m.r.comReserva(p, caiu), /^Error: Gemini 429$/); process.env.GROQ_API_KEY = 'k';
  for (const x of [{ cfg: {} }, { schema: undefined }, { anexos: [{}] }]) await assert.rejects(m.r.comReserva({ ...p, ...x }, caiu), /^Error: Gemini 429$/);
  assert.strictEqual(m.pedidos.length, 0);
});
test('limite por minuto espera e tenta de novo; cota do dia e pedido grande param na hora', async () => {
  process.env.GROQ_API_KEY = 'k'; let m = monta([erro(429, 'per minute'), ok({ nota: 1, itens: [] })]);
  assert.strictEqual((await m.r.comReserva(p, caiu)).nota, 1); assert.strictEqual(m.pedidos.length, 2);
  m = monta([erro(429, 'per day')]); await assert.rejects(m.r.comReserva(p, caiu), /Gemini 429 \| reserva Groq também falhou/); assert.deepStrictEqual(m.gasto, ['fim groq']);
  m = monta([erro(413, 'x')]); await assert.rejects(m.r.comReserva(p, caiu), /grande demais/);
});

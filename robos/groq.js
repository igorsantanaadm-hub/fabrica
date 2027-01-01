// 🛟 Groq: a IA de texto reserva (grátis, sem cartão). Entra só quando o Gemini falhou de vez.
// Veio do Giro 60 (robo/servicos.js, 01/12/2026) e virou peça em 01/01/2027, para o Sabia Não e o Jararaca.
// Precisa do segredo GROQ_API_KEY e de "groq_modelo" no config.yml. Sem um dos dois, nada muda: o erro do Gemini segue como era.
// Cota grátis: uns 30 pedidos por minuto, 1.000 por dia e 8.000 tokens por minuto em cada modelo. Pedido maior que isso é recusado (413).
// Não olha imagem nem vídeo: pedido com anexo não tem reserva aqui.
//
// Uso: const reserva = require('fabrica/robos/groq')(c, { cotas });
//      return reserva.comReserva({ cfg, sistema, pedido, schema, rotulo, anexos }, () => perguntarAoGemini(...));
// c = { buscar, dormir, log, segredo } do robô.

// O formato (schema) do Gemini usa tipos em maiúsculas ("OBJECT"); o Groq usa o JSON Schema comum ("object"). Puro, testável.
function paraJsonSchema(s) {
  if (!s || typeof s !== 'object') return s;
  const o = {};
  if (s.type) o.type = String(s.type).toLowerCase();
  if (s.description) o.description = s.description;
  if (s.enum) o.enum = s.enum;
  if (s.properties) {
    o.properties = {};
    for (const [k, v] of Object.entries(s.properties)) o.properties[k] = paraJsonSchema(v);
    o.required = s.required || Object.keys(s.properties);
  }
  if (s.items) o.items = paraJsonSchema(s.items);
  return o;
}

module.exports = (c, { cotas } = {}) => {
  const conta = () => cotas.apelido('groq', process.env.GROQ_API_KEY);
  const pronto = cfg => !!(process.env.GROQ_API_KEY && cfg && cfg.groq_modelo);

  async function groq({ cfg, sistema, pedido, schema, rotulo }) {
    const modelo = cfg.groq_modelo, formato = paraJsonSchema(schema);
    const body = { model: modelo,
      messages: [{ role: 'system', content: sistema + '\n\nResponda SOMENTE com um objeto JSON neste formato (JSON Schema):\n' + JSON.stringify(formato) },
        { role: 'user', content: pedido }],
      response_format: { type: 'json_schema', json_schema: { name: 'resposta', schema: formato } } };
    if (/gpt-oss/.test(modelo)) body.reasoning_effort = cfg.groq_raciocinio || 'medium';
    let ultimo = '';
    for (let t = 1; t <= 3; t++) {
      let r;
      try {
        r = await c.buscar('https://api.groq.com/openai/v1/chat/completions', { method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.segredo('GROQ_API_KEY') }, body: JSON.stringify(body) }, 180000);
      } catch (e) { ultimo = 'sem conexão ou tempo esgotado (' + e.message + ')'; if (t < 3) await c.dormir(15000 * t); continue; }
      if (r.ok) {
        if (cotas) cotas.contar('groq', 1, conta());
        const texto = ((((await r.json()).choices || [])[0] || {}).message || {}).content || '';
        try { return JSON.parse(texto); } catch (e) {
          const m = texto.match(/\{[\s\S]*\}/);
          if (m) { try { return JSON.parse(m[0]); } catch (e2) { /* cai no erro abaixo */ } }
          throw new Error(rotulo + ' (Groq): a resposta não veio em JSON');
        }
      }
      ultimo = 'HTTP ' + r.status + ' ' + (await r.text()).slice(0, 300);
      const acabouHoje = r.status === 429 && cotas && cotas.ehCotaDiariaGroq(ultimo);
      if (acabouHoje) { cotas.esgotou('groq', conta()); break; }   // esperar não adianta
      if (r.status === 401) ultimo += ' → confira o segredo GROQ_API_KEY';
      if (r.status === 404) ultimo += ' → o modelo "' + modelo + '" do config.yml não existe mais; troque por um atual';
      if (r.status === 413) ultimo = 'pedido grande demais para a cota grátis (' + ultimo + ')';
      if (![429, 500, 502, 503].includes(r.status) || t === 3) break;
      const espera = Math.min(65, Number(r.headers.get('retry-after')) || 20 * t);   // limite por minuto: espera o que o Groq pede
      c.log(rotulo + ' (Groq) tentativa ' + t + ' falhou (' + r.status + '), esperando ' + espera + ' s');
      await c.dormir(espera * 1000);
    }
    throw new Error(rotulo + ' (Groq): ' + ultimo);
  }

  // principal() = a pergunta ao Gemini. Falhou de vez e dá para usar a reserva? A mesma pergunta vai para o Groq.
  async function comReserva(p, principal) {
    try { return await principal(); } catch (e) {
      if (!pronto(p.cfg) || !p.schema || (p.anexos || []).length) throw e;
      c.log(p.rotulo + ': Gemini falhou (' + e.message.slice(0, 160) + '); tentando a reserva Groq');
      try { return await groq(p); } catch (e2) { throw new Error(e.message + ' | reserva Groq também falhou: ' + e2.message); }
    }
  }
  return { comReserva, groq, pronto };
};
module.exports.paraJsonSchema = paraJsonSchema;

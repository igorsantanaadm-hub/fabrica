// 🎬 Diretor de cena: lê o roteiro pronto (o mesmo que os robôs já fazem) e pede à IA a RECEITA de cada cena do palco.
// Uso: node motor/diretor.js <roteiro.json> <ficha-de-saida.json>
//   roteiro.json = { id, canal, titulo, cenas: [{ fala, tela }] } (a 1ª cena é o gancho e a última o fechamento)
// 1 pedido para o vídeo inteiro (mais 1 se a conferência achar erro). Se a IA falhar, cada cena cai numa receita simples
// já testada: o vídeo nunca deixa de sair por causa disso.
const fs = require('fs'), path = require('path');
const { conferirReceita, textosDaReceita, figuras, CATALOGO: K } = require('./palco');
const MODELO = process.env.DIRETOR_MODELO || 'gemini-3.6-flash';
const URL_IA = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';   // endereço do Gemini que aceita a chave no cabeçalho Authorization

const instrucao = humores => `Você é diretor de animação de Shorts de curiosidades. Recebe um roteiro em cenas e inventa, para CADA cena, uma
pequena história visual que EXPLICA o que a fala diz. Quem assiste sem som tem que entender a ideia. Responda só JSON:
{"cenas":[receita, receita, ...]} com uma receita por cena, na mesma ordem.

O PALCO: tela vertical. x vai de 0 (esquerda) a 100 (direita). "tam" é a largura do objeto em % da tela (de 12 a 60; o
principal de 34 a 55, os secundários de 14 a 28). apoio "chao" = em pé no chão; "ar" = no ar, com altura de 0 (chão) a 100 (topo).
O texto fica no topo e a legenda embaixo: não repita em objeto o que o título já diz.

RECEITA de uma cena:
{"ideia":"em uma frase, o que a pessoa VÊ acontecer",
 "cenario": um de ${K.CENARIOS.join('|')},
 "cenario_depois": {"qual": outro cenário, "quando": palavra} (só se a fala muda de lugar, época ou clima),
 "elementos":[{"id":"nome curto","peca": nome EXATO da lista de figuras, "x":0-100,"tam":12-60,"apoio":"chao|ar","altura":0-100,
   "entra": ${K.ENTRADAS.join('|')}, "quando": palavra da fala em que ele aparece (vazio = logo no começo),
   "quantos":1-12,"forma":"${K.FORMAS.join('|')}", "vira":true (espelha), "camada":-2 a 2 (na frente = maior),
   "acoes":[{"faz": ${K.ACOES.join('|')}, "quando": palavra, "para_x":0-100 (anda), "para_altura":0-90 (sobe/desce)}]}],
 "efeitos":[{"tipo": ${K.EFEITOS.join('|')}, "em": id do elemento de onde sai, "quando": palavra}],
 "fluxos":[{"de": id,"para": id,"peca": figura pequena que viaja (ou "cor":"#rrggbb"),"curva":"cima|baixo","quando": palavra}] (algo indo de um objeto ao outro),
 "camera":{"faz": ${K.CAMERAS.join('|')}, "em": id, "quando": palavra},
 "mascote":{"humor": ${humores.join('|')}, "lugar":"esquerda|centro|direita","quando": palavra em que ele pula de susto} (opcional; o narrador, embaixo),
 "passagem": ${K.PASSAGENS.join('|')} (como a tela troca para a próxima cena)}

PEÇAS ESPECIAIS (desenhadas; NÃO use "peca", use "especial" com o nome dela. Ex.: {"id":"cal","especial":"calendario","texto":"1932","x":30,"tam":34}):
- calendario {texto: ano ou data} · balao {texto: fala de um bicho} · selo {texto, tom:"bom|ruim"} (carimbo) — texto com no máximo 12 letras
- contador {de, ate, sufixo} (número correndo) · termometro {de, ate: 0 a 100} · grafico {sentido:"sobe|desce"}
- barras {itens:[{rotulo, valor}]} · multidao {peca, destaque: quantos de 10 acendem} (proporções)
- lupa {dentro: ${K.DENTRO.join('|')}, pecas:[até 3 figuras]} (mostra por dentro ou o muito pequeno)

REGRAS:
1. "quando" é UMA palavra copiada exatamente da fala daquela cena. Amarre cada aparição e ação à palavra certa.
2. Cada cena tem AÇÃO com causa e efeito (algo cai e outro treme; a nuvem tapa e o sol some), não só objetos parados. De 2 a 5 elementos.
3. Varie: não repita cenário em cenas seguidas, nem passagem, nem a mesma peça especial mais de uma vez no vídeo. Mude tamanho e posição.
4. Nada que a fala não sustente: sem número, data ou detalhe inventado. Todo número escrito na tela tem de estar na fala.
5. Não ponha objetos um em cima do outro, a não ser que a ação peça (nuvem na frente do sol: use camada maior e "anda").
6. Na primeira cena, o assunto do vídeo já está grande na tela desde o começo (sem "quando"). Ela é a capa.
7. Figuras só da lista. Se não houver o bicho ou objeto exato, use o mais honesto (ex.: bagre → fish) ou conte com outra coisa; nunca troque por um bicho diferente.
8. A cena começa JÁ com o objeto principal (sem "quando"); os outros entram nas palavras certas, e pelo menos uma ação acontece na segunda metade da fala.
9. Poses das figuras: sloth está pendurada num galho (use apoio "ar"); chicken, frog, bear, lion, panda, fox, wolf, cow, pig e parecidos são só a cabeça. Prefira rooster, turkey, leopard, elephant e outros de corpo inteiro quando servir. Pessoas: use as profissões (cook, scientist, astronaut, farmer) ou busts-in-silhouette.
10. Humor leve e carinhoso combina; nada de violento, nojento ou triste.`;

async function perguntar(mensagens) {
  let ultimo = '';
  for (let v = 0; v < 3; v++) {
    const r = await fetch(URL_IA, { method: 'POST', signal: AbortSignal.timeout(120000), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.GEMINI_API_KEY || 'chave-pelo-proxy') },
      body: JSON.stringify({ model: MODELO, messages: mensagens, temperature: 0.9, response_format: { type: 'json_object' } }) }).catch(e => ({ ok: false, status: 0, text: async () => e.message }));
    if (r.ok) { const j = await r.json(); const t = j.choices[0].message.content; return { texto: t, dados: JSON.parse(t.replace(/^```(json)?|```$/g, '')), uso: j.usage }; }
    ultimo = r.status + ' ' + (await r.text()).slice(0, 200);
    if (![0, 429, 500, 502, 503].includes(r.status)) break;
    await new Promise(k => setTimeout(k, 6000 * (v + 1)));
  }
  throw new Error('a IA não respondeu: ' + ultimo);
}

// receita de reserva: simples, sempre funciona
const RESERVA = ['raios', 'quadro', 'sala', 'dia', 'noite'];
const reserva = (i, humores) => ({ ideia: 'reserva', cenario: RESERVA[i % RESERVA.length], elementos: [{ id: 'p', peca: i ? 'light-bulb' : 'red-question-mark', x: 50, tam: 42, apoio: 'ar', altura: 50, entra: 'pula', acoes: [{ faz: 'balanca' }] }],
  efeitos: [{ tipo: 'brilhos', em: 'p' }], mascote: { humor: humores[i % humores.length], lugar: 'centro' }, passagem: K.PASSAGENS[i % 5] });

async function dirigir(roteiro, { humores = ['surpreso'], evitar = [] } = {}) {
  const lista = Object.keys(figuras()).join(' ');
  const pedido = `FIGURAS DISPONÍVEIS:\n${lista}\n\n${evitar.length ? 'EVITE como cenário da primeira cena (usados nos últimos vídeos): ' + evitar.join(', ') + '\n\n' : ''}ROTEIRO "${roteiro.titulo}":\n`
    + roteiro.cenas.map((c, i) => `CENA ${i + 1}: fala "${c.fala}" | título na tela "${c.tela}"`).join('\n');
  const msgs = [{ role: 'system', content: instrucao(humores) }, { role: 'user', content: pedido }], rel = { pedidos: 0, consertos: [], reserva: [] };
  const conferir = d => roteiro.cenas.map((c, i) => conferirReceita(d && d.cenas && d.cenas[i], c.fala, { primeira: i === 0 }));
  let cenas = null;
  try {
    let r = await perguntar(msgs); rel.pedidos++; rel.uso = r.uso; cenas = conferir(r.dados);
    const erros = cenas.flatMap((c, i) => c.problemas.map(p => `cena ${i + 1}: ${p}`)); rel.consertos = erros;
    if (erros.length) {   // uma segunda chance, com a lista do que saiu errado
      const r2 = await perguntar(msgs.concat({ role: 'assistant', content: r.texto }, { role: 'user', content: 'A conferência achou problemas:\n- ' + erros.join('\n- ') + '\nDevolva o JSON inteiro de novo, corrigindo só isso.' })); rel.pedidos++;
      const novas = conferir(r2.dados); cenas = cenas.map((c, i) => (novas[i].problemas.length <= c.problemas.length ? novas[i] : c));
      rel.sobraram = cenas.flatMap((c, i) => c.problemas.map(p => `cena ${i + 1}: ${p}`));
    }
  } catch (e) { rel.erro = e.message; }
  const receitas = roteiro.cenas.map((c, i) => { if (cenas && cenas[i].receita.elementos.length) return cenas[i].receita; rel.reserva.push(i + 1); return conferirReceita(reserva(i, humores), c.fala, { primeira: i === 0 }).receita; });
  const ficha = { versao: 1, id: roteiro.id, canal: roteiro.canal, titulo: roteiro.titulo, fontes: roteiro.fontes || [],
    cenas: roteiro.cenas.map((c, i) => ({ id: 'c' + (i + 1), tipo: 'palco', fala: c.fala, dados: Object.assign({ titulo: c.tela, textos: textosDaReceita(receitas[i]), receita: receitas[i] }, i ? { passagem_antes: receitas[i - 1].passagem } : {}) })) };
  return { ficha, relatorio: rel };
}
module.exports = { dirigir, instrucao };
if (require.main === module) (async () => {
  const [ent, sai] = process.argv.slice(2), rot = JSON.parse(fs.readFileSync(ent, 'utf8'));
  const conf = require('js-yaml').load(fs.readFileSync(path.join(__dirname, '..', 'canais', rot.canal, 'canal.yml'), 'utf8'));
  const { ficha, relatorio } = await dirigir(rot, { humores: Object.keys(conf.mascote || { surpreso: 1 }) });
  fs.writeFileSync(sai, JSON.stringify(ficha, null, 1) + '\n'); console.log(rot.id, JSON.stringify(relatorio));
  ficha.cenas.forEach((c, i) => console.log(`  ${i + 1}. [${c.dados.receita.cenario}] ${c.dados.receita.ideia}`));
})().catch(e => { console.error('❌ ' + e.message); process.exit(1); });

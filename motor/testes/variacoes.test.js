// Variações visuais: rodízio sem repetir, todo canal com lista válida, prévias completas e vídeo antigo sem peso extra.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), yaml = require('js-yaml');
const V = require('../variacoes'), RAIZ = path.join(__dirname, '..', '..');
const canais = fs.readdirSync(path.join(RAIZ, 'canais')), previas = require('../../ferramentas/previa-visuais.json');
test('rodízio: nunca repete a última e passa por todas', () => {
  const l = ['painel', 'domino', 'placar'], h = [];
  for (let i = 0; i < 9; i++) { const v = V.escolherVisual(l, h); assert.notEqual(v, h[h.length - 1]); h.push(v); }
  assert.deepEqual(h.slice(0, 3).sort(), [...l].sort()); assert.deepEqual(h.slice(0, 3), h.slice(3, 6));
});
test('todo canal tem pelo menos 3 variações que existem e têm prévia', () => {
  for (const c of canais) { const conf = yaml.load(fs.readFileSync(path.join(RAIZ, 'canais', c, 'canal.yml'), 'utf8'));
    assert.ok((conf.visuais || []).length >= 3, c); conf.visuais.forEach(v => assert.ok(V.NOMES.includes(v), c + ': ' + v));
    assert.deepEqual(previas[c].map(p => p.tipo), conf.visuais, c); }
});
test('painel: linhas cabem nas 9 letras', () => { for (const p of Object.values(previas).flat().filter(p => p.tipo === 'painel')) [...p.linhas, ...p.antes].forEach(l => assert.ok(l.length <= 9, l)); });
test('E Você?: a balança tem o mesmo peso dos dois lados', () => previas['e-voce'].filter(p => p.tipo === 'balanca').forEach(p => assert.ok(!Array.isArray(p.pesos) || p.pesos[0] === p.pesos[1])));
test('ficha sem variação não ganha Three.js na página', () => assert.deepEqual(V.preparar({ cenas: [{ tipo: 'titulo' }] }, {}, '/nao-existe'), { css: '', head: '', fim: '' }));
test('prévias seguem a regra da casa: nada de data de publicação nem "hoje" na tela', () => {
  const { datasNaTela } = require('../producao');
  for (const [c, l] of Object.entries(previas)) assert.deepEqual(datasNaTela({ cenas: l.map(dados => ({ id: dados.tipo, dados })) }).erros, [], c);
});

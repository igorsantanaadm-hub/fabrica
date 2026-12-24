// Palco: a receita da IA pode vir com qualquer erro; a conferência tem de devolver sempre algo que dá para filmar.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { conferirReceita, figuras, acharFigura, CATALOGO } = require('../palco');
const P = require('../producao');
const FALA = 'O bicho-preguiça desce da árvore toda semana.';
test('receita vazia ou quebrada não derruba nada', () => { for (const r of [null, {}, 'x', { elementos: 5 }, { elementos: [{ peca: 'nao-existe-mesmo' }] }]) assert.ok(conferirReceita(r, FALA).problemas.length); });
test('figura quase certa é trocada pela parecida; inventada é recusada', () => { assert.equal(acharFigura('Eggs'), 'egg'); assert.equal(acharFigura('sloth'), 'sloth'); assert.equal(acharFigura('blorg'), null); });
test('"quando" tem de estar na fala (e acha palavra dentro de outra)', () => {
  const r = conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'sloth', x: 50, tam: 40, quando: 'preguiça' }, { id: 'b', peca: 'egg', x: 10, tam: 20, quando: 'foguete' }] }, FALA);
  assert.equal(r.receita.elementos[0].quando, 'bichopreguica'); assert.ok(r.problemas.some(p => /foguete/.test(p)));
});
test('primeira cena já nasce com o assunto na tela (capa)', () => assert.equal(conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'sloth', x: 50, tam: 40, quando: 'desce' }] }, FALA, { primeira: true }).receita.elementos.some(e => e.entra === 'ja_esta'), true));
test('nenhuma cena começa vazia', () => assert.ok(conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'sloth', x: 50, tam: 40, quando: 'semana' }] }, FALA).receita.elementos.some(e => !e.quando)));
test('objeto gigante ou fora da tela volta para dentro', () => {
  for (const x of [-500, 0, 100, 900]) for (const especial of [undefined, 'barras', 'selo', 'lupa']) { const e = conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'sloth', especial, texto: 'OI', itens: [{ rotulo: 'a', valor: 1 }, { rotulo: 'b', valor: 2 }], x, tam: 400 }] }, FALA).receita.elementos[0]; assert.ok(e.x - e.tam / 2 >= -.01 && e.x + e.tam / 2 <= 100.01, `${especial} x=${x}`); }
});
test('objetos empilhados são afastados', () => { const [a, b] = conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'sloth', x: 50, tam: 34 }, { id: 'b', peca: 'egg', x: 50, tam: 34 }] }, FALA).receita.elementos; assert.ok(Math.abs(a.x - b.x) > 15); });
test('catálogo bate com o que o kit sabe desenhar', () => {
  const k = fs.readFileSync(path.join(__dirname, '..', 'palco-kit.js'), 'utf8');
  for (const [l, re] of [[CATALOGO.CENARIOS, n => new RegExp(`\\n  ${n}: \\{ ceu`)], [CATALOGO.ESPECIAIS, n => new RegExp(`\\n  ${n}: \\{ prop`)], [CATALOGO.ACOES.concat(CATALOGO.EFEITOS), n => new RegExp(`case '${n}'`)], [CATALOGO.PASSAGENS.concat(CATALOGO.DENTRO), n => new RegExp(`\\n  ${n}\\(g`)]]) l.forEach(n => assert.ok(re(n).test(k), n));
  assert.ok(Object.keys(figuras()).length > 1000);
});
test('os três pilotos do Sabia Não? passam na conferência da ficha', () => { const pac = P.carregarCanal('sabia-nao'); for (const n of ['vulcao', 'preguica', 'ovo']) P.validarFicha(require(`../../canais/sabia-nao/pilotos/palco-${n}.json`), pac.tipos, {}); });
test('fala séria: figura alegre, confete e mascote rindo não entram', () => {
  const r = conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'sloth', x: 30, tam: 30 }, { id: 'b', peca: 'ghost', x: 70, tam: 30 }], efeitos: [{ tipo: 'confete' }], mascote: { humor: 'rindo' } }, 'Grande parte da mortalidade delas acontece aqui.').receita;
  assert.deepEqual(r.elementos.map(e => e.peca), ['sloth']); assert.equal(r.efeitos.length, 0); assert.notEqual(r.mascote.humor, 'rindo');
});
test('número que ninguém falou não vai para a tela', () => {
  const R = require('../palco-receita');
  assert.deepEqual(R.numerosInventados(['1815', '17.000'], 'Em mil oitocentos e quinze foram dezessete mil.'), []);
  assert.deepEqual(R.numerosInventados(['1932'], 'Em mil oitocentos e quinze'), ['1932']);
});
test('a lista de nomes das figuras bate com o pacote instalado', () => {
  const fs = require('fs'), path = require('path');
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'palco-figuras.txt'), 'utf8').trim().split('\n').length, Object.keys(require('../palco-receita').figuras()).length);
});
test('mascote: humores mudam de uma cena para a outra', () => {
  const { variar } = require('../diretor'), f = 'O polvo tem três corações.', rs = [0, 1, 2, 3].map(() => conferirReceita({ cenario: 'dia', elementos: [{ id: 'a', peca: 'octopus', x: 50, tam: 40 }], mascote: { humor: 'curioso', depois: 'surpreso' } }, f).receita);
  variar(rs, rs.map(() => f)); for (let i = 1; i < 4; i++) assert.notEqual(rs[i].mascote.depois, rs[i - 1].mascote.depois);
});

// 🧪 Testes do revisor "número e data na tela batem com a fala". Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const { revisarNumeros, numerosDaFala, numerosDaTela } = require('../revisor');
const { validarFicha } = require('../producao');
const { TIPOS } = require('../cenas');

test('lê números por extenso em português', () => {
  const casos = [
    ['Em novembro de mil oitocentos e sete, uma rainha, um príncipe', [1807]],   // "uma rainha" é artigo
    ['Foram cinquenta e quatro dias no mar', [54]],
    ['em dois mil e vinte e cinco', [2025]],
    ['entre setenta bilhões e oitenta bilhões de reais', [70e9, 80e9]],
    ['dois milhões e trezentos mil habitantes', [2300000]],
    ['acima de cinco reais e sessenta centavos.', [5.6]],
    ['ventos de cento e vinte quilômetros por hora', [120]],
    ['foram 54 dias. Depois 3', [54, 3]]
  ];
  for (const [fala, esperado] of casos) assert.deepStrictEqual(numerosDaFala(fala), esperado, fala);
});

test('lê números da tela e ignora crédito, caminho e horário', () => {
  assert.deepStrictEqual(numerosDaTela({ sobretitulo: '1808', destaque: 'R$ 70 a 80 bi', credito: 'David, 1812', arquivo: '../a-1900.png', quando: '1999' }),
    [1808, 70, 80e9]);
});

test('pega o erro 1807/1808 nos dois pilotos', () => {
  for (const f of ['1808-teste', '1808-piloto']) {
    const r = revisarNumeros(require(`../../canais/historia/pilotos/${f}.json`));
    assert.strictEqual(r.erros.length, 1, f);
    assert.match(r.erros[0], /a fala diz 1807 e a tela mostra 1808/);
  }
});

const cena = (tipo, fala, dados, extra = {}) => ({ versao: 1, id: 't', canal: 'historia', cenas: [Object.assign({ id: 'c1', tipo, fala, dados }, extra)] });

test('fichas corretas passam', () => {
  const ok = [
    cena('titulo', 'Em março de mil oitocentos e oito, a corte chegou ao Rio.', { sobretitulo: '1808', titulo: 'A corte no Rio' }),
    cena('numero', 'Foram cinquenta e quatro dias no mar até Salvador.', { valor: 54, rotulo: 'dias de viagem' }),
    cena('linha_do_tempo', 'E em março de mil oitocentos e oito, a corte chegou ao Rio.', { eventos: [{ data: '7 mar 1808', texto: 'A corte no Rio' }] }),
    cena('texto', 'O pacote pode render entre setenta bilhões e oitenta bilhões de reais.', { texto: 'Até R$ 80 bi' })
  ];
  for (const f of ok) assert.deepStrictEqual(revisarNumeros(f).erros, [], JSON.stringify(f.cenas[0].dados));
});

test('número em destaque que a fala não diz é erro', () => {
  const r = revisarNumeros(cena('numero', 'Foram cinquenta dias no mar.', { valor: 54, rotulo: 'dias' }));
  assert.match(r.erros[0], /destaque 54 não aparece na fala/);
});

test('ano a mais na linha do tempo é só aviso', () => {
  const r = revisarNumeros(cena('linha_do_tempo', 'Em janeiro de mil oitocentos e oito os portos abriram.',
    { eventos: [{ data: '29 nov 1807', texto: 'Partida' }, { data: '28 jan 1808', texto: 'Portos abertos' }] }));
  assert.deepStrictEqual(r.erros, []);
  assert.strictEqual(r.avisos.length, 1);
});

test('"numero_ok" explica e libera a cena', () => {
  const f = cena('titulo', 'Em novembro de mil oitocentos e sete a corte embarcou.', { sobretitulo: '1808' }, { numero_ok: '1808 é o ano da chegada, tema do vídeo' });
  assert.deepStrictEqual(revisarNumeros(f).erros, []);
});

test('a validação da ficha para no erro; --revisor-aviso deixa passar', () => {
  const f = require('../../canais/historia/pilotos/1808-teste.json');
  assert.throws(() => validarFicha(f, TIPOS), /a fala diz 1807 e a tela mostra 1808/);
  assert.doesNotThrow(() => validarFicha(f, TIPOS, { revisorAviso: true }));
});

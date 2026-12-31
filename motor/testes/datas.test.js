// 🧪 Testes do item "nada de data de publicação ou edição na tela". Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const { datasNaTela, validarFicha } = require('../producao');
const { TIPOS } = require('../cenas');

const ANO = new Date().getFullYear();
const ficha = (dados, extra = {}) => ({ versao: 1, id: 't', canal: 'historia',
  cenas: [Object.assign({ id: 'c1', tipo: 'texto', fala: 'Uma frase qualquer', dados }, extra)] });

test('as fichas de História passam (datas históricas são liberadas)', () => {
  for (const f of ['1808-teste', '1808-piloto']) {
    const r = datasNaTela(require(`../../canais/historia/pilotos/${f}.json`));
    assert.deepStrictEqual(r.erros, [], f);
  }
  assert.deepStrictEqual(datasNaTela(ficha({ texto: '29 nov 1807: a frota deixa Lisboa', rotulo: 'Rota · 1807–1808' })).erros, []);
});

test('barra campo de edição, "hoje", dia/mês sem ano e ano recente', () => {
  const casos = [
    { edicao: 'MANHÃ · 03/12' },
    { texto: 'Edição de sábado' },
    { texto: 'HOJE NO GIRO' },
    { texto: 'Giro da manhã · 03 DEZ' },
    { texto: 'Resumo de 17/12' },
    { texto: `Balanço de ${ANO}` },
    { texto: `Atualizado em 3 de dezembro de ${ANO}` }
  ];
  for (const dados of casos) assert.ok(datasNaTela(ficha(dados)).erros.length, JSON.stringify(dados));
});

test('não confunde com o que não vai para a tela (arquivo, crédito, filtro de data)', () => {
  const r = datasNaTela(ficha({ arquivo: `../acervo/foto-${ANO}.jpg`, credito: `Foto: Agência Senado, ${ANO}`, ate: `03/12/${ANO}`, quando: 'hoje' }));
  assert.deepStrictEqual(r.erros, []);
});

test('"permite_data" libera a cena (data recente que é parte da história)', () => {
  assert.deepStrictEqual(datasNaTela(ficha({ texto: `Em ${ANO} o museu reabriu` }, { permite_data: true })).erros, []);
});

test('na fala é só aviso; sem legenda nem aviso', () => {
  const r = datasNaTela(ficha({ texto: 'O dólar subiu' }, { fala: 'O dólar sobe nesta quinta-feira' }));
  assert.deepStrictEqual(r.erros, []);
  assert.strictEqual(r.avisos.length, 1);
  assert.strictEqual(datasNaTela(ficha({ texto: 'x' }, { fala: 'hoje', legenda: false })).avisos.length, 0);
});

test('a ficha com edição na tela não passa na validação (o motor para antes de narrar)', () => {
  assert.throws(() => validarFicha(ficha({ texto: 'Edição 03/12' }), TIPOS), /envelhece o vídeo/);
});

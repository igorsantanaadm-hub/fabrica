// Peças dos robôs: carregam sozinhas, recebem o que é de cada canal e vão inteiras no pacote que o robô baixa.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const raiz = path.join(__dirname, '..');

test('cotas: cada robô grava no arquivo dele', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cotas-'));
  const lerJson = (a, p) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch (e) { return p; } };
  const q = require('../cotas')({ RAIZ: pasta, lerJson });
  q.contar('imagens', 58, 'cloudflare-abc123'); q.salvar();
  assert.strictEqual(lerJson(path.join(pasta, 'dados', 'cotas.json')).cotas[0].usado, 58);
});

test('youtube: a peça usa o canal que o robô informou', async () => {
  const y = require('../youtube')({}, () => ({ idCanalYoutube: async () => { throw new Error('canal do robô'); } }));
  assert.deepStrictEqual(y.numerosYoutube({ viewCount: '10' }), { visualizacoes: 10 });
  const antes = process.env.YOUTUBE_API_KEY; process.env.YOUTUBE_API_KEY = 'teste';
  try { await assert.rejects(y.numerosDoVideo({}, '2026-12-25T00:00:00Z'), /canal do robô/); }
  finally { if (antes == null) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = antes; }
});

test('aviso: manda o passo e o texto pelo Telegram do robô', () => {
  const antes = process.argv; let veio;
  process.argv = ['node', 'aviso.js', 'salvar', 'não gravou'];
  try { require('../aviso')({ avisarErro: async (...a) => { veio = a; } }); } finally { process.argv = antes; }
  assert.deepStrictEqual(veio, ['salvar', 'não gravou']);
});

test('estilos, conferência e cenas carregam, com os desenhos junto', () => {
  assert.ok(require('../estilos').CATALOGO.papel3d);
  assert.strictEqual(typeof require('../fabrica').avisos, 'function');
  assert.ok(require('../encena/diretor').svgDaFigura('dog').length > 200);
  for (const f of ['encena/bonecos.js', 'encena/palco.js', 'encena/pecas3d.js', 'estilos-desenho.js', 'papel3d/cena.js', 'papel3d/papercraft/lib/paperkit-3d.js', 'papel3d/papercraft/LICENSE', 'encena/LICENCA-FIGURAS.txt'])
    assert.ok(fs.existsSync(path.join(raiz, f)), f);
});

test('o robô baixa só as peças: nada do motor novo vira dependência dele', () => {
  const p = require('../../package.json');
  assert.deepStrictEqual(p.files, ['robos']);
  assert.ok(!p.dependencies, 'dependência nova da fábrica vai em devDependencies (senão os robôs passam a instalar também)');
  assert.ok(!['prepare', 'prepack', 'build', 'install', 'preinstall', 'postinstall'].some(s => p.scripts[s]), 'sem script de instalação: o robô instala direto, sem montar nada');
});

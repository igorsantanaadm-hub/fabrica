// Conserto do vídeo, aprender com os números e cortes do vídeo longo (FFmpeg de verdade nos dois que mexem em vídeo).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const C = require('../conserto'), A = require('../aprender'), K = require('../cortes'), F = require('../fabrica');
const temFF = spawnSync('ffmpeg', ['-version']).status === 0, mudo = () => {};
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'melhorias-'));
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); assert.strictEqual(r.status, 0, r.stderr); };

test('conserto: o plano só mexe no que está errado', () => {
  const claro = { medio: 90, max: 230 }, preto = { medio: 16, max: 16 };
  const bom = C.plano({ inicio: claro, fim: claro, parados: [], lufs: -14.4, pico: -2 });
  assert.deepStrictEqual(bom, { ganho: 0, inicio: false, fim: false, parados: [] });
  const ruim = C.plano({ inicio: preto, fim: claro, parados: [{ inicio: 4, duracao: 9 }], lufs: -16.2, pico: -3 });
  assert.deepStrictEqual(ruim, { ganho: 2.2, inicio: true, fim: false, parados: [{ de: 4, ate: 13 }] });
  assert.strictEqual(C.plano({ inicio: claro, fim: claro, lufs: -60 }).ganho, 0, 'quase mudo é defeito de som, não volume baixo');
  assert.deepStrictEqual(C.motivosParaRefazer({ refazer: ['começa com a tela preta'] }, 1), [], 'só refaz uma vez');
  assert.strictEqual(C.motivosParaRefazer({ refazer: ['começa com a tela preta'] }, 0).length, 1);
});

test('conserto: arquivo que não existe não derruba o robô', () => assert.deepStrictEqual(C.consertar('/nao/existe.mp4', mudo), { avisos: [], consertos: [], refazer: [] }));

test('conserto: vídeo escuro nas pontas, parado e baixo sai inteiro e sem defeito', { skip: !temFF }, () => {
  const mp4 = path.join(pasta, 'ruim.mp4');
  ff('-f', 'lavfi', '-i', 'testsrc=s=540x960:r=24:d=1,trim=end_frame=1,loop=loop=-1:size=1,setpts=N/24/TB,trim=duration=9,fade=t=in:st=0:d=0.25,fade=t=out:st=8.75:d=0.25', '-f', 'lavfi', '-i', 'sine=f=440:d=9', '-af', 'volume=-6dB', '-pix_fmt', 'yuv420p', '-shortest', mp4);
  const antes = F.frases(F.medir(mp4)); assert.ok(antes.length >= 4, antes.join(' · '));
  const r = C.consertar(mp4, mudo);
  assert.deepStrictEqual([r.avisos, r.refazer], [[], []]); assert.strictEqual(r.consertos.length, antes.length);
  const m = F.medir(mp4); assert.ok(Math.abs(m.duracao - 9) < 0.3); assert.deepStrictEqual(F.frases(m), []);
  assert.deepStrictEqual(fs.readdirSync(pasta), ['ruim.mp4'], 'não deixa arquivo temporário');
});

const agora = Date.parse('2026-12-25T12:00:00Z');
const linha = (id, rede, v, extra) => Object.assign({ data: '2026-12-24T12:00:00Z', id, rede, horas_no_ar: 72, editoria: 'mundo', titulo: 'Título ' + id + ' | Giro 60', numeros: { visualizacoes: v } }, extra);
test('aprender: compara com o normal da rede e cala com poucos dados', () => {
  assert.strictEqual(A.licoes([linha('a', 'youtube', 900)], 'tema', { agora }), '');
  const ls = [900, 800, 700, 100, 100, 100, 100, 20, 10, 5].map((v, i) => linha('v' + i, 'youtube', v, { editoria: i < 3 ? 'clima' : i > 6 ? 'política' : 'mundo' }))
    .concat(['v0', 'v1', 'v2', 'v3', 'v4', 'v5'].map(id => linha(id, 'facebook', 0)))
    .concat([linha('novo', 'youtube', 99999, { horas_no_ar: 5 }), linha('velho', 'youtube', 99999, { horas_no_ar: 60 * 24 }), linha('x', 'youtube', 0, { erro: 'sem números' })]);
  const n = A.notas(ls, agora); assert.strictEqual(n.length, 10); assert.strictEqual(n[0].nota, 9, 'rede toda zerada não puxa a nota para baixo');
  const t = A.licoes(ls, 'tema', { agora });
  assert.ok(/Título v0" \(9,0× o normal\)/.test(t) && /acima do normal: clima/.test(t) && /abaixo do normal: política/.test(t) && /só desempata/.test(t) && !/novo|velho/.test(t), t);
  assert.ok(A.licoes(ls, 'abertura', { agora, ganchos: { v0: 'Chove hoje no Sul.' } }).includes('"Chove hoje no Sul."'));
  assert.strictEqual(A.visualizacoes({ views: 5, video_id: 'S1' }), 5, 'formato do Sabia Não');
});
test('aprender: sem os números o robô segue', () => assert.strictEqual(A.licoesDoRobo({ RAIZ: '/nao', ARQ: { pautas: '/nao' }, lerJsonl: () => { throw new Error('x'); } }, 'tema', { log: mudo }), ''));

test('aprender: assunto sem números vale o normal', () => assert.strictEqual(A.notaPorAssunto({ RAIZ: '/nao', lerJsonl: () => [] })('mundo'), 1));

test('cortes: capítulo inteiro, no tamanho certo, os que rendem mais e na ordem do vídeo', () => {
  const painel = [['gancho', -1, 0, 5], ['cena', 0, 5, 30], ['cena', 1, 30, 40], ['cena', 2, 40, 70], ['cena', 3, 70, 90], ['cena', 4, 90, 115], ['fechamento', -1, 115, 120]].map(([tipo, cena, inicio, fim]) => ({ tipo, cena, inicio, fim }));
  const cenas = [{ noticia: 1, capitulo: 'A' }, { noticia: 2, capitulo: 'curto' }, { noticia: 3, capitulo: 'B' }, { noticia: 3, capitulo: 'B' }, { noticia: 4, capitulo: 'C' }];
  assert.deepStrictEqual(K.escolher(painel, cenas).map(x => [x.titulo, x.inicio, x.fim]), [['A', 5, 30], ['B', 40, 90]]);
  assert.deepStrictEqual(K.escolher(painel, cenas, {}, cn => cn.capitulo === 'C' ? 3 : cn.capitulo === 'B' ? 2 : 1).map(x => x.titulo), ['B', 'C']);
});
test('cortes: vídeo deitado vira em pé, com som e a duração do capítulo', { skip: !temFF }, () => {
  const longo = path.join(pasta, 'longo.mp4'); ff('-f', 'lavfi', '-i', 'testsrc=s=640x360:r=24:d=8', '-f', 'lavfi', '-i', 'sine=f=440:d=8', '-pix_fmt', 'yuv420p', longo);
  const r = K.fazer({ entrada: longo, painel: [{ tipo: 'cena', cena: 0, inicio: 2, fim: 6 }], cenas: [{ capitulo: 'Teste' }], pasta, nome: 'S1', opcoes: { min_seg: 2 }, log: mudo });
  assert.strictEqual(r.length, 1);
  const s = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,codec_type:format=duration', '-of', 'json', r[0].mp4], { encoding: 'utf8' }), j = JSON.parse(s.stdout);
  assert.deepStrictEqual([j.streams.length, j.streams[0].width, j.streams[0].height], [2, 1080, 1920]); assert.ok(Math.abs(Number(j.format.duration) - 4) < 0.2);
});

test('teto de tamanho: 70 s cabem no Telegram, vídeo longo fica livre', () => {
  const [, k, , b] = F.tetoDeTamanho(70); assert.ok((parseInt(k) + 160) * 1000 * 72 / 8 / 1048576 < 45 && parseInt(b) === 2 * parseInt(k));
  assert.deepStrictEqual(F.tetoDeTamanho(300), []); assert.deepStrictEqual(F.tetoDeTamanho(NaN), []);
});

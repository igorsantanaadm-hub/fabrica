// Efeitos sonoros: tocam no corte certo, calam em assunto sério e nunca derrubam o vídeo.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const ef = require('../efeitos');
const LIGADO = { efeitos_sonoros: { ativo: true } };
const cena = (inicio, grupo, texto = 'O dólar caiu hoje', mais = {}) => ({ inicio, grupo, texto, ...mais });

test('efeitos: desligado por padrão; ligado, o sopro chega ao pico no corte e o pop entra na chamada', () => {
  const cenas = [cena(0, 1), cena(5, 2), cena(12, 3, 'Seleção joga amanhã', { chamada: 18 })];
  assert.deepStrictEqual(ef.planejar(cenas, {}), []);
  assert.deepStrictEqual(ef.planejar(cenas, LIGADO), [{ som: 'sopro', em: 4.8 }, { som: 'sopro', em: 11.8 }, { som: 'pop', em: 18 }]);
});

test('efeitos: notícia séria fica em silêncio na entrada, na saída e na chamada, mesmo que só uma cena dela seja séria', () => {
  const cenas = [cena(0, 1), cena(5, 2, 'Três pessoas morreram no acidente'), cena(12, 2, 'A estrada foi liberada'), cena(20, 3), cena(28, 4)];
  assert.deepStrictEqual(ef.planejar(cenas, LIGADO).map(e => e.em), [27.8]);
  assert.deepStrictEqual(ef.planejar([cena(0, 1), cena(5, 2, 'Homem foi assassinado', { chamada: 9 })], LIGADO), []);
});

test('efeitos: cortes muito juntos ganham um som só', () => {
  assert.strictEqual(ef.planejar([cena(0, 1), cena(4, 2), cena(5, 3), cena(9, 4)], LIGADO).length, 2);
});

test('efeitos: falha no FFmpeg vira aviso, não erro', () => {
  let aviso = '';
  assert.strictEqual(ef.preparar([cena(0, 1), cena(5, 2)], LIGADO, 10, '/pasta/que/nao/existe/e.wav', x => { aviso = x; }), null);
  assert.match(aviso, /só com voz e trilha/);
});

const temFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
test('efeitos: a faixa tem o tamanho do vídeo, com som no corte e silêncio fora dele', { skip: !temFfmpeg && 'sem ffmpeg' }, () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'efeitos-')), wav = path.join(pasta, 'e.wav');
  assert.strictEqual(ef.preparar([cena(0, 1), cena(3, 2)], LIGADO, 6, wav, () => {}), wav);
  const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-ac', '1', '-ar', '44100', '-f', 's16le', '-'], { maxBuffer: 1e8 }).stdout;
  assert.ok(Math.abs(pcm.length / 2 / 44100 - 6) < 0.01);
  const pico = (de, ate) => { let m = 0; for (let i = Math.round(de * 44100); i < ate * 44100; i++) m = Math.max(m, Math.abs(pcm.readInt16LE(i * 2))); return m; };
  assert.ok(pico(2.9, 3.1) > 1000, 'som no corte');
  assert.ok(pico(0, 2.7) < 10 && pico(3.3, 6) < 10, 'silêncio fora do corte');
});

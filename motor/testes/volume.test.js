// 🧪 Testes do item "volume padronizado" (−14 LUFS, pico até −1 dBTP). Rodar: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');
const { normalizarVolume, alvoDeVolume, VOLUME_PADRAO } = require('../producao');
const { medirVolume } = require('../conferir');

test('áudio mudo não quebra a montagem (sai sem ajuste e a conferência reprova o volume)', { timeout: 30000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-vol-'));
  const mudo = path.join(dir, 'mudo.wav');
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '3', mudo]);
  const saida = path.join(dir, 'mudo.m4a');
  normalizarVolume(mudo, saida, VOLUME_PADRAO);
  assert.ok(fs.existsSync(saida));
  assert.ok(!(medirVolume(saida).lufs > -70));
});

test('alvo padrão −14 LUFS e −1 dBTP; o canal pode trocar', () => {
  assert.deepStrictEqual(VOLUME_PADRAO, { lufs: -14, pico: -1 });
  assert.deepStrictEqual(alvoDeVolume({ volume: { lufs: -16 } }), { lufs: -16, pico: -1 });
  assert.deepStrictEqual(alvoDeVolume({}), { lufs: -14, pico: -1 });
});

// "fala" de teste: ruído com ritmo, num volume escolhido; `picos` acrescenta estalos fortes
function audio(dir, nome, ganho, picos) {
  const arq = path.join(dir, nome);
  // semente fixa (seed): o ruído sai igual em toda execução, para o teste não depender de sorte
  const base = `anoisesrc=d=12:c=pink:a=${Math.min(ganho, 1)}:seed=42,volume='0.6+0.4*sin(2*PI*4*t)':eval=frame,volume=${ganho > 1 ? ganho : 1}`;
  const f = picos ? `${base}[r];aevalsrc='0.95*sin(2*PI*1000*t)*lt(mod(t\\,2)\\,0.02)':d=12[p];[r][p]amix=inputs=2:normalize=0` : base;
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-filter_complex', f, '-ac', '2', arq]);
  return arq;
}

for (const [nome, ganho, picos] of [['baixo', 0.02, false], ['alto-com-picos', 2.5, true]]) {
  test(`áudio ${nome} sai em −14 LUFS (±1) com pico até −1 dBTP`, { timeout: 60000 }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-vol-'));
    const entrada = audio(dir, nome + '.wav', ganho, picos);
    const antes = medirVolume(entrada);
    const saida = path.join(dir, nome + '.m4a');
    normalizarVolume(entrada, saida, VOLUME_PADRAO);
    const v = medirVolume(saida);
    assert.ok(Math.abs(antes.lufs + 14) > 3, `o teste começa longe do alvo (${antes.lufs})`);
    assert.ok(Math.abs(v.lufs + 14) <= 1, `volume ${v.lufs}`);
    assert.ok(v.pico <= -1 + 0.3, `pico ${v.pico}`);
  });
}

// Conferência do vídeo animado, com as mesmas medidas do motor da fábrica (quadro 0, volume) + a duração.
// Não confere o loop: estes formatos terminam numa piada final, não emendam no começo.
// Uso: node animacao/conferir.js <video.mp4> <segundos esperados>
const { quadroZero, volume } = require('../motor/conferir');
const { execFileSync } = require('child_process');
const FFPROBE = require('ffprobe-static').path;
const [mp4, esperado] = process.argv.slice(2);
const dur = Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], { encoding: 'utf8' }));
const r = [quadroZero(mp4), volume(mp4), { nome: 'duração', ok: Math.abs(dur - Number(esperado)) < 0.2, detalhe: dur.toFixed(2) + ' s (esperado ' + Number(esperado).toFixed(2) + ' s)' }];
r.forEach(x => console.log('  ' + (x.ok ? '✅' : '❌') + ' ' + x.nome + ' — ' + x.detalhe));
if (!r.every(x => x.ok)) process.exit(1);

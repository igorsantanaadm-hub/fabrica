// 🧪 Testes do item "quadro 0 nunca preto". Rodar: npm test
// Usa o testador que já vem no Node (node:test), sem dependência nova.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');
const { TIPOS } = require('../cenas');
const { quadroZero } = require('../conferir');

// Cena falsa com horário e palavras, do jeito que o producao.js entrega para as funções de cena.
function cenaFalsa(tipo, dados, primeira, vertical = false) {
  const fala = 'Em novembro de mil oitocentos e sete a corte partiu';
  const palavras = fala.split(' ').map((p, i) => ({ p, ini: 0.6 + i * 0.4, fim: 0.95 + i * 0.4 }));
  return { cena: { id: 'c1', tipo, fala, dados }, id: 'c1-c1', ini: 0, dur: 6, fala: { ini: 0.6, fim: 4.6 }, palavras,
    L: vertical ? 1080 : 1920, A: vertical ? 1920 : 1080, vertical, primeira,
    est: { fundo: '#120F0B', pergaminho: '#E6D8B8', ouro: '#D4AF37', lacre: '#B23A27', mar: '#1B262C', fonte_titulo: 'X', fonte_texto: 'Y' },
    img: { src: 'assets/x.jpg', w: 1600, h: 1000 } };
}

const EXEMPLOS = {
  titulo: { sobretitulo: '1808', titulo: 'A corte que fugiu para o Brasil' },
  texto: { texto: 'A corte partiu de Lisboa.', destaques: ['Lisboa'] },
  numero: { valor: 54, rotulo: 'dias', quando: 'mil' },
  linha_do_tempo: { eventos: [{ data: '1807', texto: 'partida' }, { data: '1808', texto: 'chegada', quando: 'corte' }] },
  foto: { arquivo: 'x.jpg', legenda: 'Lisboa' },
  mapa: { pontos: [{ nome: 'Lisboa', lon: -9.14, lat: 38.72 }, { nome: 'Rio', lon: -43.17, lat: -22.9 }], rota: [[-9.14, 38.72], [-43.17, -22.9]] }
};

// Tweens que começam em 0 com algo invisível (opacity 0) no quadro 0
const invisivelNoInicio = js => js.split('\n').filter(l => /\{[^}]*opacity:0[,}]/.test(l.split('},{')[0]) && /,0\.00\);$/.test(l));

for (const [tipo, dados] of Object.entries(EXEMPLOS)) {
  for (const vertical of [false, true]) {
    const fmt = vertical ? '9:16' : '16:9';
    test(`1ª cena "${tipo}" (${fmt}) começa acesa: nada invisível no quadro 0`, () => {
      const { js } = TIPOS[tipo](cenaFalsa(tipo, dados, true, vertical));
      assert.deepStrictEqual(invisivelNoInicio(js), []);
    });
  }
  test(`cena "${tipo}" do meio do vídeo continua subindo do preto`, () => {
    const { js } = TIPOS[tipo](cenaFalsa(tipo, dados, false));
    assert.match(js, /tl\.fromTo\('#c1-c1',\{opacity:0\}/);
  });
}

test('na abertura de título, ano e título não esperam para aparecer', () => {
  const { js } = TIPOS.titulo(cenaFalsa('titulo', EXEMPLOS.titulo, true));
  assert.doesNotMatch(js, /-l\d+',\{[^}]*opacity:0/);   // letras do ano
  assert.doesNotMatch(js, /-t',\{[^}]*opacity:0/);      // título
});

// Conferência no vídeo de verdade: um vídeo preto tem de reprovar e um com texto claro tem de passar.
function videoDeTeste(nome, filtro) {
  const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-')), nome);
  execFileSync(FFMPEG, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', filtro, '-t', '1', '-pix_fmt', 'yuv420p', arq]);
  return arq;
}

test('conferência reprova quadro 0 preto (o jeito antigo: cena subindo do preto)', () => {
  const r = quadroZero(videoDeTeste('preto.mp4', 'color=c=0x120F0B:s=320x180:r=30'));
  assert.strictEqual(r.ok, false, r.detalhe);
});

test('conferência aprova quadro 0 com título claro sobre fundo escuro', () => {
  const r = quadroZero(videoDeTeste('titulo.mp4', 'color=c=0x120F0B:s=320x180:r=30,drawbox=x=90:y=60:w=140:h=40:color=0xD4AF37:t=fill'));
  assert.strictEqual(r.ok, true, r.detalhe);
});

// 🎙️ Narração da fábrica. Duas vozes:
//   - gemini: Gemini TTS (Google AI Studio, chave GEMINI_API_KEY). É a voz de verdade (decisão do Igor, 11/12/2026).
//   - edge:   Edge (edge-tts). Só para teste interno: os termos não deixam claro o uso comercial.
// Sem a chave GEMINI_API_KEY, o motor avisa e usa o Edge (para dar para testar no PC sem gastar a cota).
//
// Como funciona o Gemini (o mesmo jeito do robô do Giro 60, que já roda assim):
//   1. As falas de várias cenas vão num pedido só (a cota grátis do Gemini é pequena; cada pedido conta).
//      Vídeo longo é dividido em poucos pedidos de até ~TEXTO_POR_PEDIDO letras.
//   2. O Gemini devolve um áudio só por pedido. Cortamos esse áudio nos silêncios entre as cenas.
//   3. O Gemini não diz em que segundo cada palavra foi dita: o alinhar.py (faster-whisper) escuta e descobre.
// O resultado tem o mesmo formato da voz do Edge: [{ arquivo, segundos, palavras: [{ p, ini, fim }] }] por cena.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const FFMPEG = require('ffmpeg-static');
const FFPROBE = require('ffprobe-static').path;

const TEXTO_POR_PEDIDO = 2500;   // ~2,5 min de fala por pedido (pedido muito longo o Gemini corta ou recusa)
const MODELO_PADRAO = 'gemini-3.1-flash-tts-preview';   // o mesmo modelo do Giro 60
const ESTILO_PADRAO = 'Narre em português do Brasil, como narrador de documentário: voz calma, firme e clara, '
  + 'ritmo pausado, sem dramatizar. Faça uma pausa clara entre os parágrafos.';

const duracao = arq => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arq], { encoding: 'utf8' }).trim());
const dormir = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ cortes nos silêncios (vindo do Giro 60)
// Para cada divisa esperada entre as cenas (pelo tamanho do texto), pega o silêncio mais perto.
function escolherCortes(silencios, total, pesos) {
  const soma = pesos.reduce((a, b) => a + b, 0) || 1;
  const cortes = [];
  let acumulado = 0, anterior = 0;
  for (let i = 0; i < pesos.length - 1; i++) {
    acumulado += pesos[i];
    const esperado = total * acumulado / soma;
    const folga = Math.max(1.5, total * 0.12);   // até onde aceitamos procurar um silêncio
    let melhor = null;
    for (const s of silencios) {
      const meio = (s.inicio + s.fim) / 2;
      if (meio <= anterior + 0.3 || Math.abs(meio - esperado) > folga) continue;
      // entre dois silêncios perto do esperado, prefere o mais longo (pausa de parágrafo, não de vírgula)
      const nota = Math.abs(meio - esperado) - 2 * (s.fim - s.inicio);
      if (!melhor || nota < melhor.nota) melhor = { meio, nota };
    }
    const corte = melhor ? melhor.meio : Math.max(esperado, anterior + 0.3);
    cortes.push(Number(corte.toFixed(3)));
    anterior = corte;
  }
  return cortes;
}
function lerSilencios(texto) {
  const lista = [];
  let inicio = null;
  for (const l of String(texto || '').split('\n')) {
    const a = l.match(/silence_start:\s*(-?[\d.]+)/); if (a) inicio = Math.max(0, Number(a[1]));
    const b = l.match(/silence_end:\s*([\d.]+)/); if (b && inicio != null) { lista.push({ inicio, fim: Number(b[1]) }); inicio = null; }
  }
  return lista;
}

// separa as falas em grupos de até TEXTO_POR_PEDIDO letras (cada grupo = um pedido ao Gemini)
function agrupar(falas) {
  const grupos = [];
  let atual = [], letras = 0;
  falas.forEach((f, i) => {
    if (atual.length && letras + f.length > TEXTO_POR_PEDIDO) { grupos.push(atual); atual = []; letras = 0; }
    atual.push(i); letras += f.length;
  });
  if (atual.length) grupos.push(atual);
  return grupos;
}

// ------------------------------------------------------------------ um pedido ao Gemini → WAV
async function pedirGemini(textos, voz, pasta, nome) {
  const chave = process.env.GEMINI_API_KEY;
  const modelo = voz.modelo || MODELO_PADRAO;
  const texto = (voz.estilo || ESTILO_PADRAO) + ' Leia exatamente o texto abaixo, sem acrescentar nem tirar palavras:\n\n' + textos.join('\n\n');
  const corpo = {
    contents: [{ parts: [{ text: texto }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz.nome || 'Charon' } } } },
  };
  let j, ultimo = '';
  for (let t = 1; t <= 2 && !j; t++) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': chave }, body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(300000),
    });
    if (r.ok) { j = await r.json(); break; }
    ultimo = 'HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200);
    if (r.status === 429) throw new Error('acabou a cota grátis de voz do Gemini (' + ultimo + ')');
    if (r.status === 404) throw new Error('o modelo de voz "' + modelo + '" não existe mais (' + ultimo + ')');
    if (t < 2 && r.status >= 500) await dormir(20000); else if (r.status < 500) break;
  }
  if (!j) throw new Error('Gemini (voz): ' + ultimo);
  const parte = ((((j.candidates || [])[0] || {}).content || {}).parts || []).find(p => p.inlineData && p.inlineData.data);
  if (!parte) throw new Error('Gemini (voz): resposta sem áudio');
  // vem PCM puro (24 kHz, mono, 16 bits) → WAV
  const taxa = Number((String(parte.inlineData.mimeType || '').match(/rate=(\d+)/) || [])[1]) || 24000;
  const pcm = path.join(pasta, nome + '.pcm'), wav = path.join(pasta, nome + '.wav');
  fs.writeFileSync(pcm, Buffer.from(parte.inlineData.data, 'base64'));
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 's16le', '-ar', String(taxa), '-ac', '1', '-i', pcm, wav]);
  fs.rmSync(pcm);
  return wav;
}

// corta o WAV de um pedido em um arquivo por cena, nos silêncios, e apara o silêncio das pontas
function cortar(wav, textos, destinos) {
  const total = duracao(wav);
  const det = spawnSync(FFMPEG, ['-v', 'info', '-i', wav, '-af', 'silencedetect=noise=-35dB:d=0.25', '-f', 'null', '-'], { encoding: 'utf8' });
  const cortes = escolherCortes(lerSilencios(det.stderr), total, textos.map(t => t.length));
  const limites = [0].concat(cortes, [total]);
  destinos.forEach((dest, i) => {
    const aparar = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,'
      + 'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.1,areverse';
    execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', wav, '-ss', limites[i].toFixed(3), '-to', limites[i + 1].toFixed(3), '-af', aparar, dest]);
  });
}

// ------------------------------------------------------------------ narração de uma ficha com o Gemini
// cenas: [{ fala }] (só as que têm fala) → [{ arquivo, segundos, palavras }] na mesma ordem
async function narrarGemini(cenas, voz, pasta, log = console.log) {
  fs.mkdirSync(pasta, { recursive: true });
  const falas = cenas.map(c => String(c.fala).trim());
  // cache: mesma voz + mesmo texto = mesmo áudio (não gasta a cota de novo)
  const chaveDe = textos => crypto.createHash('sha1').update(['gemini', voz.modelo, voz.nome, voz.estilo].concat(textos).join('|')).digest('hex').slice(0, 16);
  const destinos = new Array(falas.length);
  for (const grupo of agrupar(falas)) {
    const textos = grupo.map(i => falas[i]);
    const chave = chaveDe(textos);
    const arqs = grupo.map((_, k) => path.join(pasta, `${chave}-${k}.wav`));
    if (!arqs.every(a => fs.existsSync(a))) {
      log(`voz do Gemini: pedido com ${grupo.length} cena(s), ${textos.join(' ').length} letras`);
      const wav = await pedirGemini(textos, voz, pasta, chave);
      cortar(wav, textos, arqs);
    }
    grupo.forEach((i, k) => { destinos[i] = arqs[k]; });
  }
  // horário de cada palavra: o faster-whisper escuta cada cena
  const pedido = path.join(pasta, 'alinhar.json');
  fs.writeFileSync(pedido, JSON.stringify({ modelo: voz.alinhamento || 'small', itens: destinos.map((a, i) => ({ audio: a, texto: falas[i], saida: a + '.json' })) }));
  const py = process.platform === 'win32' ? 'python' : 'python3';
  execFileSync(py, [path.join(__dirname, 'alinhar.py'), pedido], { stdio: ['ignore', 'pipe', 'inherit'], timeout: 3600000 });
  return destinos.map(a => ({ arquivo: a, segundos: duracao(a), palavras: JSON.parse(fs.readFileSync(a + '.json', 'utf8')) }));
}

module.exports = { narrarGemini, escolherCortes, lerSilencios, agrupar };

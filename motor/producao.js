// 🏭 Motor da fábrica (protótipo, 08/12/2026): ficha de produção → vídeo, em quantos formatos o canal pedir.
//
// Uso:  node motor/producao.js canais/historia/pilotos/1808-teste.json [--formatos 16:9,9:16] [--rascunho] [--sem-render]
//   --rascunho   render rápido em qualidade baixa (para conferir o desenho)
//   --sem-render só monta os projetos HTML (abrir saida/<id>/<formato>/index.html no navegador para olhar)
//   --revisor-aviso  deixa montar mesmo com erro do revisor de números (só para teste; o erro aparece com ❗)
//
// Passos: 1) lê a ficha e o pacote do canal  2) narra cada cena (com horário de cada palavra)
//         3) calcula a linha do tempo  4) mistura voz + trilha  5) monta um projeto HyperFrames por formato
//         6) confere o projeto (área segura do 9:16, movimento mínimo)  7) renderiza cada formato em MP4 (saida/<id>/<id>-<formato>.mp4)
//         8) confere o vídeo pronto (motor/conferir.js)
// A mesma ficha gera o horizontal e o vertical: nada é refeito à mão, só o enquadramento muda.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const yaml = require('js-yaml');
const FFMPEG = require('ffmpeg-static');
const FFPROBE = require('ffprobe-static').path;
const { TIPOS: TIPOS_MOTOR, AREA_SEGURA, esc, f2, norm } = require('./cenas');
const { conferirVideo, conferirProjeto } = require('./conferir');
const { revisarNumeros } = require('./revisor');
const { garantirAcervo } = require('./acervo');
const { narrarGemini } = require('./voz');

const RAIZ = path.join(__dirname, '..');
const FORMATOS = { '16:9': { L: 1920, A: 1080, res: 'landscape' }, '9:16': { L: 1080, A: 1920, res: 'portrait' } };
const ENTRADA = 0.6;   // silêncio antes da fala em cada cena (a imagem entra primeiro)
const RESPIRO = 0.7;   // silêncio depois da fala
const GSAP = 'assets/gsap.min.js';   // cópia local (pacote gsap 3.15.0): o render não depende de CDN
const log = (...a) => console.log(new Date().toLocaleTimeString('pt-BR'), ...a);

// ------------------------------------------------------------------ 1. ficha
// Nada de data de publicação ou "edição" na tela: isso envelhece o vídeo (quem assiste meses depois vê "HOJE · 03/12").
// Lê os textos que vão para a tela (dados de cada cena) e a fala (que vira legenda).
//   - nos dados: é ERRO (a ficha não passa);  - na fala: é AVISO (a voz também envelhece, mas é decisão editorial).
// Datas históricas ("29 nov 1807", "1808") passam. Uma cena pode liberar data recente com "permite_data": true
// (ex.: "em 2025 o museu reabriu" num vídeo de História).
const CAMPOS_DATA = ['edicao', 'data_publicacao', 'publicado_em', 'atualizado_em'];   // campos proibidos
const FORA_DA_TELA = /^(arquivo|ate|de|foco|quando.*|indice|total|credito|fonte|camera|enquadramento|lon|lat|rota|valor)$/;
const MESES = 'jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez';
function datasNaTela(f, ano = new Date().getFullYear()) {
  const erros = [], avisos = [];
  const sem = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // devolve o motivo se o texto tiver data de publicação / palavra que envelhece; senão null
  const problema = (txt, soPalavras) => {
    const t = sem(txt);
    let m;
    if ((m = t.match(/\bedicao\b|\bed\.\s*\d|\bpublicad[oa] (em|hoje)|\batualizad[oa] (em|hoje|as)/))) return `"${m[0]}" (edição/publicação)`;
    if ((m = t.match(/\b(hoje|ontem|amanha|agora ha pouco|esta semana|neste (mes|ano|fim de semana)|nest[ae] (segunda|terca|quarta|quinta|sexta|sabado|domingo)(-feira)?)\b/))) return `"${m[0]}" (palavra que envelhece)`;
    if (soPalavras) return null;
    if ((m = t.match(/\b\d{1,2}\/\d{1,2}(?!\/?\d)/))) return `"${m[0]}" (dia/mês sem ano = data de publicação)`;
    if ((m = t.match(new RegExp(`\\b\\d{1,2}\\s*(de\\s+)?(${MESES})[a-z]*\\.?(?!\\s*(de\\s+)?\\d{3,4})\\b`)))) return `"${m[0]}" (dia e mês sem ano = data de publicação)`;
    for (const y of t.match(/\b(19|20)\d{2}\b/g) || []) if (Number(y) >= ano - 1) return `"${y}" (ano recente)`;
    return null;
  };
  // percorre só os textos dos dados que aparecem na tela
  const varrer = (obj, chave, achou) => {
    if (obj == null) return;
    if (typeof obj === 'string') {
      if (/^\.{0,2}\/|\.(json|geojson|png|jpe?g|webp|svg|mp3|mp4)$/i.test(obj)) return;   // caminho de arquivo
      const p = problema(obj, false); if (p) achou(chave, obj, p);
      return;
    }
    if (Array.isArray(obj)) return obj.forEach(x => varrer(x, chave, achou));
    if (typeof obj === 'object') for (const [k, v] of Object.entries(obj)) {
      if (CAMPOS_DATA.includes(k) && v) { achou(k, String(v), `campo "${k}" (edição/data de publicação não vai para a tela)`); continue; }
      if (!FORA_DA_TELA.test(k)) varrer(v, k, achou);
    }
  };
  (f.cenas || []).forEach((c, i) => {
    if (c.permite_data) return;
    const onde = 'cena ' + (c.id || i + 1);
    varrer(c.dados, 'dados', (k, txt, p) => erros.push(`${onde}: ${p} em ${k} = "${String(txt).slice(0, 60)}"`));
    const pf = problema(c.fala || '', true);
    if (pf && c.legenda !== false) avisos.push(`${onde}: a fala tem ${pf} e ela vira legenda na tela`);
  });
  return { erros, avisos };
}

// opcoes.revisorAviso: os erros do revisor de números viram aviso (só para testar fichas que ainda têm o erro,
// como os pilotos do 1808 enquanto o Igor não decide a correção). Uso: --revisor-aviso
function validarFicha(f, TIPOS = TIPOS_MOTOR, opcoes = {}) {
  const erros = [];
  if (f.versao !== 1) erros.push('versao deve ser 1');
  if (!f.id || !/^[\w-]+$/.test(f.id)) erros.push('id ausente ou com caracteres estranhos');
  if (!f.canal) erros.push('canal ausente');
  if (!Array.isArray(f.cenas) || !f.cenas.length) erros.push('sem cenas');
  const ids = new Set();
  (f.cenas || []).forEach((c, i) => {
    const onde = 'cena ' + (c.id || i + 1);
    if (!c.id) erros.push(onde + ': sem id'); else if (ids.has(c.id)) erros.push(onde + ': id repetido'); ids.add(c.id);
    if (!TIPOS[c.tipo]) erros.push(onde + ': tipo "' + c.tipo + '" não existe (há: ' + Object.keys(TIPOS).join(', ') + ')');
    // cena muda (vinheta, encerramento): pode não ter fala, desde que diga quanto tempo dura (min_segundos)
    if (!String(c.fala || '').trim() && !(Number(c.min_segundos) > 0)) erros.push(onde + ': sem fala (ou, se for muda, sem min_segundos)');
    if (c.tipo === 'foto' && !(c.dados && c.dados.arquivo)) erros.push(onde + ': foto sem dados.arquivo');
    if (c.tipo === 'mapa' && !(c.dados && (c.dados.pontos || []).length)) erros.push(onde + ': mapa sem pontos');
  });
  const datas = datasNaTela(f);
  datas.erros.forEach(e => erros.push(e + ' — data de publicação/edição envelhece o vídeo; tire, ou use "permite_data": true se for parte da história'));
  datas.avisos.forEach(a => log('⚠️  ' + a + ' (envelhece o vídeo; prefira "em dezembro de 2026" ou tire)'));
  // revisor: número e data na tela batem com a fala (motor/revisor.js)
  const rev = revisarNumeros(f);
  const explica = ' — número/data da tela tem de bater com a fala; corrija a fala ou a tela, ou explique com "numero_ok": "motivo"';
  if (opcoes.revisorAviso) rev.erros.forEach(e => log('❗ REVISOR (liberado por --revisor-aviso): ' + e + explica));
  else rev.erros.forEach(e => erros.push(e + explica));
  rev.avisos.forEach(a => log('⚠️  revisor: ' + a));
  if (erros.length) throw new Error('ficha com problema:\n- ' + erros.join('\n- '));
}

// Pacote do canal: canal.yml + (opcional) canais/<id>/cenas.js com cenas próprias do canal e o CSS delas.
// Assim cada canal pode ter formato próprio sem mexer no motor.
function carregarCanal(id) {
  const dir = path.join(RAIZ, 'canais', id);
  const conf = yaml.load(fs.readFileSync(path.join(dir, 'canal.yml'), 'utf8'));
  const arqCenas = path.join(dir, 'cenas.js');
  const proprio = fs.existsSync(arqCenas) ? require(arqCenas) : {};
  // sobre: camada opcional do canal por cima do vídeo inteiro (ex.: a plaquinha "Documento Nº 001" nos Shorts)
  return { conf, dir, tipos: Object.assign({}, TIPOS_MOTOR, proprio.TIPOS || {}), css: proprio.css || (() => ''), sobre: proprio.sobre || null, faixaTopo: proprio.faixaTopo || null };
}

// ------------------------------------------------------------------ 2. narração (com cache)
// voz.motor no canal.yml: "gemini" (a voz de verdade) ou "edge" (teste interno). Sem a chave GEMINI_API_KEY, usa o Edge.
async function narrar(ficha, canal, pasta) {
  const voz = canal.voz || {};
  if (voz.motor === 'gemini') {
    if (process.env.GEMINI_API_KEY) {
      const comFala = ficha.cenas.filter(c => String(c.fala || '').trim());
      const vozes = await narrarGemini(comFala, voz, pasta, log);
      let k = 0;
      return ficha.cenas.map(c => (String(c.fala || '').trim() ? vozes[k++] : null));
    }
    log('⚠️ sem GEMINI_API_KEY: narrando com a voz de teste (Edge), que NÃO pode ir para publicação');
  }
  return narrarEdge(ficha, voz, pasta);
}
function narrarEdge(ficha, voz, pasta) {
  voz = voz.motor === 'edge' ? voz : { nome: 'pt-BR-AntonioNeural', taxa: '-4%' };   // a voz do Gemini não serve ao Edge
  // cena muda (sem fala) não vai para a narração: fica null na lista
  const itens = ficha.cenas.map(c => {
    const texto = String(c.fala || '').trim();
    if (!texto) return null;
    const chave = crypto.createHash('sha1').update([voz.nome, voz.taxa, texto].join('|')).digest('hex').slice(0, 16);
    return { texto, saida: path.join(pasta, chave + '.mp3') };
  });
  const comFala = itens.filter(Boolean);
  if (comFala.length) {
    fs.mkdirSync(pasta, { recursive: true });
    const pedido = path.join(pasta, 'pedido.json');
    fs.writeFileSync(pedido, JSON.stringify({ voz: voz.nome || 'pt-BR-AntonioNeural', taxa: voz.taxa || '+0%', itens: comFala }));
    execFileSync(process.platform === 'win32' ? 'python' : 'python3', [path.join(__dirname, 'narrar.py'), pedido], { stdio: ['ignore', 'pipe', 'inherit'], timeout: 600000 });
  }
  return itens.map(it => it && ({ arquivo: it.saida, segundos: duracao(it.saida), palavras: JSON.parse(fs.readFileSync(it.saida + '.json', 'utf8')) }));
}
const duracao = arq => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arq], { encoding: 'utf8' }).trim());
const tamanhoImagem = arq => execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', arq], { encoding: 'utf8' }).trim().split(',').map(Number);

// ------------------------------------------------------------------ 3. linha do tempo
function linhaDoTempo(ficha, vozes) {
  let t = 0;
  const cenas = ficha.cenas.map((c, i) => {
    const v = vozes[i];
    if (!v) {   // cena muda: dura exatamente min_segundos
      const ini = t, dur = Number(c.min_segundos); t += dur;
      return { cena: c, ini, dur, fala: { ini, fim: ini }, palavras: [], voz: null };
    }
    const dur = Math.max(Number(c.min_segundos) || 0, ENTRADA + v.segundos + RESPIRO);
    const ini = t; t += dur;
    const falaIni = ini + ENTRADA;
    // palavras com horário no vídeo inteiro (o Edge mede a partir do começo do áudio da cena)
    const palavras = v.palavras.map(p => ({ p: p.p, ini: +(falaIni + p.ini).toFixed(3), fim: +(falaIni + p.fim).toFixed(3) }));
    const ultima = palavras.length ? palavras[palavras.length - 1].fim : falaIni + v.segundos;
    return { cena: c, ini, dur, fala: { ini: falaIni, fim: ultima }, palavras, voz: v };
  });
  return { cenas, total: t };
}

// ------------------------------------------------------------------ 4. áudio: vozes no lugar certo + trilha que abaixa sob a voz
// Volume padronizado (nos outros robôs uns vídeos saíam com −14 LUFS e outros com −21): alvo de −14 LUFS e pico real
// de no máximo −1 dBTP nos dois formatos. O YouTube não publica o número, mas as medições públicas mostram que ele
// abaixa o que passa de ~−14 e não aumenta o que fica abaixo; Reels/TikTok não têm número oficial e −14 é a prática.
// O canal pode trocar no canal.yml:  volume: { lufs: -14, pico: -1 }
const VOLUME_PADRAO = { lufs: -14, pico: -1 };
const alvoDeVolume = canal => Object.assign({}, VOLUME_PADRAO, (canal && canal.volume) || {});

// Ajuste em DUAS passadas (mais preciso que uma): 1) mede o volume da mistura; 2) aplica um ganho só, linear (sem
// "bombear" o som), com o limite de pico. Se o ganho linear estourasse o pico, o próprio FFmpeg usa o modo dinâmico.
function normalizarVolume(entrada, destino, alvo) {
  const base = `loudnorm=I=${alvo.lufs}:TP=${alvo.pico}:LRA=11`;
  const r = require('child_process').spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', entrada, '-af', base + ':print_format=json', '-f', 'null', '-'], { encoding: 'utf8', timeout: 300000 });
  const m = (r.stderr || '').match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) throw new Error('não consegui medir o volume da mistura (loudnorm)');
  const med = JSON.parse(m[0]);
  // áudio mudo (ou quase): não há o que ajustar; copia sem mexer e avisa (a conferência do MP4 vai reprovar o volume)
  if (!isFinite(Number(med.input_i)) || Number(med.input_i) < -70) {
    log('⚠️  volume: a mistura está muda (' + med.input_i + ' LUFS); confira a narração');
    execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', entrada, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', destino]);
    return { antes: Number(med.input_i) };
  }
  const filtro = `${base}:measured_I=${med.input_i}:measured_TP=${med.input_tp}:measured_LRA=${med.input_lra}:measured_thresh=${med.input_thresh}:offset=${med.target_offset}:linear=true`;
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', entrada, '-af', filtro, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', destino], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 300000 });
  return { antes: Number(med.input_i) };
}

function misturarAudio(linha, pacote, destino) {
  const canal = pacote.conf;
  const T = linha.total;
  const ent = [], filtros = [];
  let k = 0;   // número da próxima entrada do FFmpeg
  linha.cenas.forEach(c => {
    if (!c.voz) return;   // cena muda
    ent.push('-i', c.voz.arquivo);
    const ms = Math.round(c.fala.ini * 1000);
    filtros.push(`[${k}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[v${k}]`);
    k++;
  });
  if (!k) {   // vídeo todo mudo (ex.: teste da vinheta): uma "voz" de silêncio para o resto da mistura funcionar
    ent.push('-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo:d=${f2(T)}`);
    filtros.push(`[0:a]anull[v0]`);
    k = 1;
  }
  const n = k;
  // efeitos sonoros das cenas (ex.: o "toc" do lacre na vinheta). Cada tipo de cena pode ter .sons(cena) → [{ em, fonte, volume }]
  // em = segundos depois do início da cena · fonte = gerador do FFmpeg (som feito na hora, sem direito autoral de ninguém)
  const sons = [];
  linha.cenas.forEach(c => {
    const tipo = pacote.tipos[c.cena.tipo];
    if (tipo && typeof tipo.sons === 'function') tipo.sons(c.cena).forEach(s => sons.push({ ...s, t: c.ini + s.em }));
  });
  // trilha "ambiente": acorde de lá menor (lá, dó, mi) com respiração lenta, gerado pelo FFmpeg — sem direito autoral
  const acorde = '0.06*sin(2*PI*110*t)*(0.75+0.25*sin(2*PI*0.07*t))+0.045*sin(2*PI*130.81*t)*(0.7+0.3*sin(2*PI*0.05*t))'
    + '+0.04*sin(2*PI*164.81*t)*(0.7+0.3*sin(2*PI*0.09*t))+0.03*sin(2*PI*220*t)*(0.5+0.5*sin(2*PI*0.03*t))';
  ent.push('-f', 'lavfi', '-i', `aevalsrc=${acorde}:s=44100:d=${f2(T + 1)}`);
  sons.forEach(s => ent.push('-f', 'lavfi', '-i', s.fonte));
  const efeitos = sons.map((s, j) => {
    const ms = Math.round(s.t * 1000);
    return `[${n + 1 + j}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${s.volume || 1},adelay=${ms}|${ms}[s${j}]`;
  });
  const filtro = filtros.join(';') + ';'
    + Array.from({ length: n }, (_, i) => `[v${i}]`).join('') + `amix=inputs=${n}:normalize=0:duration=longest,apad=whole_dur=${f2(T)}[voz];[voz]asplit=2[vA][vB];`
    + `[${n}:a]aformat=channel_layouts=stereo,lowpass=f=1400,aecho=0.8:0.7:120|260:0.3|0.2,volume=0.9,afade=t=in:d=2,afade=t=out:st=${f2(Math.max(0, T - 2.5))}:d=2.5[mus];`
    + `[mus][vB]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=500[musd];`
    + (efeitos.length ? efeitos.join(';') + ';' : '')
    + `[vA][musd]${sons.map((_, j) => `[s${j}]`).join('')}amix=inputs=${2 + sons.length}:normalize=0:duration=first[a]`;
  // mistura sem ajuste num arquivo intermediário (WAV, sem perda) e depois o volume em duas passadas
  const bruto = destino.replace(/\.[^.]+$/, '') + '-mistura.wav';
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y'].concat(ent, ['-filter_complex', filtro, '-map', '[a]', '-t', f2(T), '-c:a', 'pcm_s16le', bruto]), { stdio: ['ignore', 'ignore', 'pipe'], timeout: 300000 });
  const alvo = alvoDeVolume(canal);
  const r = normalizarVolume(bruto, destino, alvo);
  fs.rmSync(bruto, { force: true });
  log(`volume: mistura em ${r.antes.toFixed(1)} LUFS → alvo ${alvo.lufs} LUFS, pico até ${alvo.pico} dBTP`);
}

// ------------------------------------------------------------------ 5. legenda
// horizontal: uma linha de documentário (até ~42 letras); vertical: 1 a 3 palavras grandes (estilo Shorts)
function trechosDeLegenda(palavras, modo) {
  const max = modo === 'karaoke' ? { pal: 3, letras: 18 } : { pal: 8, letras: 44 };
  const out = []; let atual = [];
  const fecha = () => { if (atual.length) out.push(atual); atual = []; };
  palavras.forEach((p, i) => {
    const letras = atual.map(x => x.p).join(' ').length + p.p.length;
    if (atual.length && (atual.length >= max.pal || letras > max.letras || p.ini - atual[atual.length - 1].fim > 0.5 || p.cena !== atual[0].cena)) fecha();
    atual.push(p);
    if (/[.!?;:,]$/.test(p.p) && (modo === 'karaoke' || atual.length >= 4)) fecha();
    void i;
  });
  fecha();
  return out;
}

// Edge devolve as palavras sem pontuação; a legenda usa as palavras escritas na fala (com acento e vírgula)
function palavrasEscritas(c) {
  const escritas = c.cena.fala.split(/\s+/).filter(Boolean);
  if (escritas.length === c.palavras.length) return c.palavras.map((p, i) => ({ ...p, p: escritas[i] }));
  // contagem diferente (número, sigla): casa pela ordem quando der; o resto fica com o texto do Edge
  let j = 0;
  return c.palavras.map(p => {
    const k = escritas.findIndex((w, i) => i >= j && norm(w) === norm(p.p));
    if (k >= 0) { j = k + 1; return { ...p, p: escritas[k] }; }
    return p;
  });
}

function htmlLegenda(trechos, modo, est, vertical) {
  const cor = est.cor_legenda || est.ouro;
  let html = '', js = '';
  trechos.forEach((tr, i) => {
    const ini = tr[0].ini, prox = trechos[i + 1];
    const fim = Math.min(prox ? prox[0].ini : Infinity, tr[tr.length - 1].fim + 0.5);
    html += `<div class="leg ${modo}" id="lg${i}">` + tr.map((p, j) => `<span id="lg${i}w${j}">${esc(p.p)}</span>`).join(' ') + '</div>';
    js += `tl.set('#lg${i}',{autoAlpha:1},${f2(ini)});\n`;
    if (modo === 'karaoke') js += `tl.fromTo('#lg${i}',{scale:0.85,y:20},{scale:1,y:0,duration:0.18,ease:'back.out(2.2)'},${f2(ini)});\n`;
    tr.forEach((p, j) => {
      js += `tl.to('#lg${i}w${j}',{color:'${cor}',duration:0.05},${f2(p.ini)});\n`;
      if (modo !== 'karaoke' || j < tr.length - 1) js += `tl.to('#lg${i}w${j}',{color:'#FFFFFF',duration:0.15},${f2(Math.min(fim, p.fim + 0.05))});\n`;
    });
    js += `tl.set('#lg${i}',{autoAlpha:0},${f2(fim)});\n`;
  });
  void vertical;
  return { html, js };
}

// ------------------------------------------------------------------ 5b. movimento mínimo (nenhum trecho parado)
// Nos outros robôs havia cartões parados por 20 s. Aqui o motor lê as animações de cada cena (o que entra, acende,
// conta ou se desenha) e acha os buracos sem nada novo. O zoom lento que dura a cena inteira não conta: em cena
// longa ele fica lento demais para ser percebido. Em cada buraco de BURACO_MAX segundos ou mais, entra uma "batida":
// um reflexo dourado suave que atravessa a tela (não mexe em texto nenhum, então a área segura continua valendo).
// A conferência (motor/conferir.js) mede o resultado de verdade e reprova trechos parados por 5 s ou mais.
const BURACO_MAX = 4;      // segundos sem nada novo antes de o motor pôr uma batida (folga sob o limite de 5 s)
const LONGA = 3;           // animação mais longa que isto é "câmera lenta" e não conta como novidade

// Instantes em que algo novo acontece na cena, lidos das linhas de animação (tl.to/fromTo/set..., posição no fim)
function momentosDeMudanca(js, ini, dur) {
  const t = [ini, ini + dur];
  for (const linha of js.split('\n')) {
    const m = linha.match(/^tl\.(?:to|from|fromTo|set)\(.*,\s*(-?[\d.]+)\);\s*$/);
    if (!m) continue;
    const p0 = Number(m[1]);
    const kf = linha.match(/keyframes:(\[.*?\])\}/);
    if (kf) {   // animação em etapas (rota do mapa, barra da linha do tempo): cada etapa é uma novidade
      let acc = p0; t.push(acc);
      for (const d of kf[1].matchAll(/"?duration"?\s*:\s*([\d.]+)/g)) { acc += Number(d[1]); t.push(+acc.toFixed(3)); }
      continue;
    }
    const d = linha.match(/duration:\s*([\d.]+)/);
    const duracao = d ? Number(d[1]) : 0;
    if (duracao >= LONGA) continue;          // câmera lenta da cena inteira
    t.push(p0, p0 + duracao);
  }
  return t.filter(x => x >= ini - 1e-6 && x <= ini + dur + 1e-6).sort((a, b) => a - b);
}

// Onde pôr as batidas: dentro de cada buraco ≥ BURACO_MAX, uma a cada ~3,5 s. `out.maiorBuraco` = o buraco maior (s).
function batidasDeMovimento(momentos) {
  const out = [];
  out.maiorBuraco = 0;
  for (let i = 1; i < momentos.length; i++) {
    const a = momentos[i - 1], b = momentos[i];
    out.maiorBuraco = Math.max(out.maiorBuraco, b - a);
    if (b - a < BURACO_MAX) continue;
    for (let t = a + 3.5; t < b - 1.2; t += 3.5) out.push(+t.toFixed(2));
  }
  return out;
}

const rgba = (hex, a) => { const h = String(hex || '#D4AF37').replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

// ------------------------------------------------------------------ 6. montar o projeto HyperFrames de um formato
function css(est, F, vertical, S = AREA_SEGURA['9:16']) {
  const tit = `'${est.fonte_titulo}', Georgia, serif`, txt = `'${est.fonte_texto}', Arial, sans-serif`;
  // No vertical, o miolo das cenas fica dentro da área segura (motor/cenas.js → AREA_SEGURA) e acaba em S.miolo,
  // deixando a faixa de baixo da área segura para a legenda palavra por palavra.
  return `*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${F.L}px;height:${F.A}px;overflow:hidden;background:#000}
#root{position:relative;width:${F.L}px;height:${F.A}px;overflow:hidden;background:${est.fundo};color:${est.pergaminho};font-family:${txt}}
.cena{position:absolute;inset:0;overflow:hidden;background:${est.fundo}}
.papel{position:absolute;inset:-10%;background:radial-gradient(ellipse at 50% 42%, rgba(212,175,55,.16), transparent 58%),radial-gradient(ellipse at 50% 120%, rgba(178,58,39,.10), transparent 60%),${est.fundo}}
.grade-fundo{position:absolute;inset:0;opacity:.07;background-image:linear-gradient(${est.pergaminho} 1px,transparent 1px),linear-gradient(90deg,${est.pergaminho} 1px,transparent 1px);background-size:120px 120px}
.centro{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;perspective:900px;${vertical
  ? `top:${S.y0}px;bottom:${F.A - S.miolo}px;left:${S.x0}px;right:${F.L - S.x1}px`
  : 'inset:0;padding:0 60px'}}
.ano{font-family:${tit};font-weight:900;color:${est.ouro};line-height:1;letter-spacing:.04em;text-shadow:0 10px 40px rgba(0,0,0,.6)}
.letra{display:inline-block}
.ano,.numero,.tl-data,.mapa-nome{font-variant-numeric:lining-nums}
.fio{height:4px;background:${est.lacre};margin:34px auto 30px;transform-origin:50% 50%}
.titulo{font-family:${tit};font-weight:700;line-height:1.12;color:${est.pergaminho}}
.frase{font-family:${tit};font-weight:700;line-height:1.22;margin:0 auto}
.pal{display:inline-block}
.pal.dest{color:${est.ouro};font-style:italic}
.autor{margin-top:30px;font-size:36px;opacity:0;font-style:italic}
.numero{font-family:${tit};font-weight:900;color:${est.ouro};line-height:1;text-shadow:0 12px 50px rgba(0,0,0,.55)}
.brilho{position:absolute;left:50%;top:${vertical ? '40%' : '48%'};width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;background:radial-gradient(circle, rgba(212,175,55,.22), transparent 65%)}
.sublinha{display:block;margin:10px auto 18px}.sublinha path{fill:none;stroke:${est.lacre};stroke-width:7;stroke-linecap:round}
.rotulo{font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:${est.pergaminho}}
.tl-trilho,.tl-prog{position:absolute;background:${est.pergaminho};opacity:.18}
.tl-trilho.horiz,.tl-prog.horiz{height:6px;margin-top:-3px}.tl-trilho.vert,.tl-prog.vert{width:6px;margin-left:-3px}
.tl-prog{opacity:1;background:${est.lacre}}.tl-prog.horiz{transform-origin:0 50%}.tl-prog.vert{transform-origin:50% 0}
.tl-ponto{position:absolute;width:34px;height:34px;border-radius:50%;background:${est.ouro};border:5px solid ${est.fundo};box-shadow:0 0 0 3px ${est.ouro}}
.tl-ev{position:absolute}.tl-data{font-family:${tit};font-weight:700;color:${est.ouro};line-height:1.1}
.tl-texto{font-weight:600;line-height:1.25;margin-top:8px;color:${est.pergaminho}}
.foto-palco{position:absolute;inset:0;perspective:1600px}
.foto{position:absolute;background-size:100% 100%;filter:sepia(.18) contrast(1.06) brightness(.92)}
.vinheta-foto{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%, transparent 52%, rgba(0,0,0,.62) 100%)}
.foto-leg{position:absolute;left:60px;max-width:80%;font-family:${tit};font-weight:700;color:${est.pergaminho};background:rgba(18,15,11,.72);padding:12px 24px;border-left:6px solid ${est.lacre}}
.foto-desfoque{position:absolute;inset:-5%;background-size:cover;background-position:center;filter:blur(38px) brightness(.32) saturate(.8)}
.quadro{position:absolute;padding:14px;background:linear-gradient(135deg,#6b5326,#c9a24a 45%,#5a441d);box-shadow:0 30px 80px rgba(0,0,0,.75)}
.quadro-img{width:100%;height:100%;background-size:100% 100%;filter:sepia(.12) contrast(1.05);box-shadow:inset 0 0 40px rgba(0,0,0,.5)}
.retrato-txt{position:absolute}
.retrato-nome{font-family:${tit};font-weight:900;color:${est.ouro};line-height:1.05}
.retrato-sub{margin-top:18px;font-weight:600;text-transform:uppercase;letter-spacing:.12em;color:${est.pergaminho}}
.retrato-cred{margin-top:34px;font-size:24px;color:${est.pergaminho};opacity:.7}
.credito{position:absolute;font-size:22px;opacity:.85;color:${est.pergaminho};background:rgba(18,15,11,.6);padding:6px 12px;max-width:60%;text-align:right}
.mapa{position:absolute;inset:0}
.mapa-nome{font-family:${tit};font-weight:700;fill:${est.pergaminho};stroke:${est.fundo};stroke-width:9px;paint-order:stroke;stroke-linejoin:round}
.mapa-rotulo{position:absolute;font-size:${vertical ? 30 : 26}px;letter-spacing:.08em;text-transform:uppercase;opacity:.8;background:rgba(18,15,11,.7);padding:8px 16px}
.leg{position:absolute;left:0;right:0;text-align:center;visibility:hidden;opacity:0;color:#fff;font-weight:700;z-index:20}
.leg.linha{bottom:58px;font-size:42px;text-shadow:0 2px 4px #000,0 0 18px rgba(0,0,0,.9)}
.leg.karaoke{bottom:${F.A - S.y1 + 18}px;left:${S.x0}px;right:${F.L - S.x1}px;font-size:76px;line-height:1.08;padding:0 10px;text-shadow:0 4px 0 #000,0 0 26px rgba(0,0,0,.95);-webkit-text-stroke:2px #000;paint-order:stroke fill}
.leg span{display:inline-block}
.grao{position:absolute;inset:-60px;z-index:30;pointer-events:none;opacity:.10;mix-blend-mode:overlay;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='240' height='240' filter='url(%23n)'/></svg>")}
.reflexo{position:absolute;top:-25%;bottom:-25%;left:0;width:45%;z-index:6;pointer-events:none;mix-blend-mode:screen;transform:translateX(-200%);background:linear-gradient(90deg,transparent,${rgba(est.ouro, 0.24)} 50%,transparent)}
.chamada{position:absolute;z-index:22;text-align:center;visibility:hidden;opacity:0}
.chamada span{display:inline-block;font-weight:700;font-size:${vertical ? 40 : 36}px;color:${est.fundo};background:${est.ouro};padding:12px 28px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.cena.loop{z-index:25;opacity:0}
.vinheta{position:absolute;inset:0;z-index:29;pointer-events:none;background:radial-gradient(ellipse at 50% 50%, transparent 60%, rgba(0,0,0,.45) 100%)}`;
}

// ------------------------------------------------------------------ 5c. fim do vídeo
// Formatos em loop (Reels/TikTok/Shorts recomeçam o vídeo sozinhos): o fim EMENDA no começo. A última cena não
// escurece; nos últimos EMENDA_S segundos entra por cima uma cópia CONGELADA do quadro 0 (a 1ª cena desenhada pelo
// mesmo código, parada no instante 0). Quando a rede reinicia o vídeo, o último quadro já é igual ao primeiro.
// Tela final: no máximo TELA_FINAL_MAX s depois da última palavra (a ficha que pedir mais recebe aviso).
const EMENDA_S = 0.8;
const TELA_FINAL_MAX = 1.5;
const FORMATOS_LOOP = ['9:16'];   // padrão; o canal pode trocar com `loop: [...]` no canal.yml

const avisados = new Set();   // cenas que já geraram aviso de movimento nesta execução
function montarProjeto(ficha, pacote, linha, formato, pasta, dirFicha) {
  const canal = pacote.conf, TIPOS = pacote.tipos;
  const F = FORMATOS[formato], vertical = F.A > F.L, est = canal.estilo || {};
  const efeitos = Object.assign({ grao: true, vinheta: true }, canal.efeitos || {});
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(path.join(pasta, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(path.dirname(pasta), 'audio.m4a'), path.join(pasta, 'assets', 'audio.m4a'));
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(pasta, 'assets', 'gsap.min.js'));
  let cenasHtml = '', js = '';
  const emenda = (canal.loop || FORMATOS_LOOP).includes(formato);
  // a camada do canal pode reservar uma faixa no alto do vertical (ex.: plaquinha dos Shorts): as cenas começam abaixo dela.
  // A conferência continua usando a área segura inteira.
  const S0 = AREA_SEGURA['9:16'];
  const area = Object.assign({}, S0, { y0: S0.y0 + (vertical && pacote.faixaTopo ? pacote.faixaTopo(ficha) : 0) });
  const contexto = (lc, i, id) => ({ cena: lc.cena, id, ini: lc.ini, dur: lc.dur, fala: lc.fala, palavras: lc.palavras, L: F.L, A: F.A, vertical, est,
    indice: i, total: linha.cenas.length, primeira: i === 0, ultima: i === linha.cenas.length - 1, emenda, dirFicha, dirCanal: pacote.dir, canal, ficha, area });
  const imagens = [];   // imagem de cada cena (a cópia do quadro 0 reaproveita a da 1ª cena)
  linha.cenas.forEach((lc, i) => {
    const id = 'c' + (i + 1) + '-' + lc.cena.id.replace(/[^\w]/g, '');
    const c = contexto(lc, i, id);
    // qualquer cena com imagem (dados.arquivo) leva a imagem para dentro do projeto
    if (lc.cena.dados && lc.cena.dados.arquivo) {
      const orig = path.resolve(dirFicha, lc.cena.dados.arquivo);
      const nome = 'assets/' + id + path.extname(orig).toLowerCase();
      fs.copyFileSync(orig, path.join(pasta, nome));
      const [w, h] = tamanhoImagem(orig);
      c.img = { src: nome, w, h };
    }
    imagens[i] = c.img;
    const r = TIPOS[lc.cena.tipo](c);
    // movimento mínimo: batidas nos buracos sem novidade (e aviso, porque a ficha pediu algo parado demais)
    const batidas = batidasDeMovimento(momentosDeMudanca(r.js, lc.ini, lc.dur));
    batidas.forEach((t, k) => {
      r.html += `<div class="reflexo" id="${id}-rf${k}"></div>`;
      r.js += `tl.fromTo('#${id}-rf${k}',{x:${-Math.round(F.L * 0.75)},skewX:-14},{x:${Math.round(F.L * 1.3)},duration:1.6,ease:'power1.inOut'},${f2(t)});\n`;
    });
    if (batidas.length && !avisados.has(lc.cena.id)) {   // avisa uma vez por cena (não uma por formato)
      avisados.add(lc.cena.id);
      log(`⚠️  cena ${lc.cena.id} (${lc.cena.tipo}): fica ${batidas.maiorBuraco.toFixed(1)} s sem nada novo na tela; o motor pôs ` +
        `${batidas.length} reflexo(s) dourado(s) para não ficar parada. Se for a ficha (min_segundos, fala longa), melhor dividir a cena ou acrescentar um elemento.`);
    }
    cenasHtml += `<div id="${id}" class="cena clip" data-start="${f2(lc.ini)}" data-duration="${f2(lc.dur)}">${r.html}</div>\n`;
    js += `// ${lc.cena.id} (${lc.cena.tipo})\n` + r.js;
  });
  // legenda: cenas de texto já mostram a frase inteira, então ficam sem legenda
  const modo = (canal.legenda || {})[formato] || 'linha';
  const palavras = [];
  linha.cenas.forEach((lc, i) => { if (String(lc.cena.fala || '').trim() && lc.cena.tipo !== 'texto' && lc.cena.legenda !== false) palavrasEscritas(lc).forEach(p => palavras.push({ ...p, cena: i })); });
  const leg = htmlLegenda(trechosDeLegenda(palavras, modo), modo, est, vertical);
  const T = linha.total;
  // camada do canal por cima do vídeo inteiro (opcional)
  const sobre = pacote.sobre ? pacote.sobre({ ficha, linha, canal, est, L: F.L, A: F.A, vertical, formato, T }) : { html: '', js: '' };
  // fim emendado no começo: cópia congelada da 1ª cena (linha do tempo própria, parada em 0, fora da principal)
  let loopHtml = '', loopJs = '';
  if (emenda) {
    const c0 = Object.assign(contexto(linha.cenas[0], 0, 'loop0'), { img: imagens[0], ultima: false, emenda: false });
    const r0 = TIPOS[linha.cenas[0].cena.tipo](c0);
    loopHtml = `<div id="loop" class="cena clip loop" data-start="${f2(T - EMENDA_S)}" data-duration="${f2(EMENDA_S)}"><div id="loop0" class="cena">${r0.html}</div></div>\n`;
    loopJs = `const tlLoop = gsap.timeline({ paused: true });\n` + r0.js.replace(/^tl\./gm, 'tlLoop.') + `tlLoop.seek(0);\n`
      + `tl.fromTo('#loop',{opacity:0},{opacity:1,duration:${f2(EMENDA_S - 0.1)},ease:'power1.inOut'},${f2(T - EMENDA_S)});\n`;
  }
  // tela final: quanto a última cena segura depois da última palavra
  const ult = linha.cenas[linha.cenas.length - 1];
  // (última cena muda: conta desde a última fala do vídeo. No 16:9, o encerramento mudo é de propósito: é onde o YouTube
  // põe os quadros de fim de vídeo, que pedem de 5 a 20 s; então só o formato em loop recebe o aviso)
  const muda = !String(ult.cena.fala || '').trim();
  const ultFala = linha.cenas.filter(lc => String(lc.cena.fala || '').trim()).pop();
  const telaFinal = !ultFala || (muda && !emenda) ? 0 : ult.ini + ult.dur - ultFala.fala.fim;
  if (telaFinal > TELA_FINAL_MAX + 1e-6 && !avisados.has('tela-final')) {
    avisados.add('tela-final');
    log(`⚠️  tela final de ${telaFinal.toFixed(1)} s depois da última palavra (máximo ${TELA_FINAL_MAX} s): o vídeo arrasta no fim e o loop do 9:16 demora. Reduza min_segundos da cena ${ult.cena.id}.`);
  }
  // chamada (opcional, desligada por padrão): frase curta dentro da última cena, nos últimos segundos
  const ch = canal.chamada && canal.chamada.texto && (!canal.chamada.formatos || canal.chamada.formatos.includes(formato)) ? canal.chamada : null;
  let chamadaHtml = '', chamadaJs = '';
  if (ch) {
    const S = area;
    const t0 = Math.max(ult.ini + 0.5, T - (Number(ch.segundos) || 3));
    chamadaHtml = `<div class="chamada" id="chamada" style="${vertical ? `top:${S.y0 + 16}px;left:${S.x0}px;right:${F.L - S.x1}px` : 'bottom:140px;left:0;right:0'}"><span>${esc(ch.texto)}</span></div>\n`;
    chamadaJs = `tl.fromTo('#chamada',{autoAlpha:0,y:16},{autoAlpha:1,y:0,duration:0.5,ease:'power2.out'},${f2(t0)});\n`;
  }
  const fontes = [...new Set([est.fonte_titulo, est.fonte_texto].filter(Boolean))].map(n => 'family=' + n.replace(/ /g, '+') + ':wght@500;600;700;800;900').join('&');
  // fontes_extra (opcional no canal.yml): pedidos prontos do Google Fonts, ex. "Playfair+Display:ital,wght@1,500" (itálico de verdade)
  const fontesPedido = [fontes].concat((est.fontes_extra || []).map(f => 'family=' + f)).join('&');
  const html = `<!doctype html>
<html lang="pt-BR" data-resolution="${F.res}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${F.L}, height=${F.A}" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fontesPedido}&display=swap">
<script src="${GSAP}"></script>
<style>${css(est, F, vertical, area)}
${pacote.css(est, F, vertical)}</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${f2(T)}" data-width="${F.L}" data-height="${F.A}">
<audio id="audio" src="assets/audio.m4a" data-start="0" data-duration="${f2(T)}" data-track-index="1"></audio>
${cenasHtml}${leg.html}${sobre.html}${chamadaHtml}${loopHtml}
${efeitos.vinheta ? '<div class="vinheta"></div>' : ''}${efeitos.grao ? '<div class="grao" id="grao"></div>' : ''}
</div>
<script>
const tl = gsap.timeline({ paused: true });
${js}
// legenda
${leg.js}
// camada do canal
${sobre.js}
// chamada e fim emendado no começo
${chamadaJs}${loopJs}
// granulação de filme: o ruído pula de lugar 12 vezes por segundo
${efeitos.grao ? '' : '// '}tl.fromTo('#grao',{x:0,y:0},{x:-48,y:36,duration:${f2(T)},ease:'steps(${Math.round(T * 12)})'},0);
tl.set({}, {}, ${f2(T)});
window.__timelines = window.__timelines || {};
window.__timelines['main'] = tl;
tl.seek(0);
</script>
</body>
</html>`;
  fs.writeFileSync(path.join(pasta, 'index.html'), html);
  fs.writeFileSync(path.join(pasta, 'hyperframes.json'), JSON.stringify({ paths: { assets: 'assets' }, media: { autoProxy: true } }, null, 2));
}

function renderizar(pasta, saida, rascunho) {
  // chama o HyperFrames pelo próprio Node (sem passar pelo shell do Windows, que quebra com espaço no caminho)
  const pkg = require('hyperframes/package.json');
  const bin = path.join(path.dirname(require.resolve('hyperframes/package.json')), typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.hyperframes);
  const args = [bin, 'render', '-o', saida, '--quiet'].concat(rascunho ? ['-q', 'draft'] : []);
  execFileSync(process.execPath, args, { cwd: pasta, stdio: 'inherit', timeout: 3 * 3600 * 1000,
    env: Object.assign({}, process.env, { HYPERFRAMES_FFMPEG_PATH: FFMPEG, HYPERFRAMES_FFPROBE_PATH: FFPROBE, HYPERFRAMES_SKIP_SKILLS: '1' }) });
}

// ------------------------------------------------------------------ principal
async function principal() {
  const args = process.argv.slice(2);
  const arqFicha = args.find(a => !a.startsWith('--'));
  if (!arqFicha) { console.log('uso: node motor/producao.js <ficha.json> [--formatos 16:9,9:16] [--rascunho] [--sem-render] [--revisor-aviso]'); process.exit(1); }
  const ficha = JSON.parse(fs.readFileSync(arqFicha, 'utf8'));
  const pacote = carregarCanal(ficha.canal), canal = pacote.conf;
  validarFicha(ficha, pacote.tipos, { revisorAviso: args.includes('--revisor-aviso') });
  const iF = args.indexOf('--formatos');
  const formatos = iF >= 0 ? args[iF + 1].split(',') : (canal.formatos || ['16:9']);
  formatos.forEach(f => { if (!FORMATOS[f]) throw new Error('formato desconhecido: ' + f); });
  const saidaDir = path.join(RAIZ, 'saida', ficha.id);
  let conferenciaOk = true;
  fs.mkdirSync(saidaDir, { recursive: true });
  // imagens não ficam no Git: o que faltar é baixado de novo pela origem anotada no acervo.json
  await garantirAcervo(ficha, path.dirname(path.resolve(arqFicha)), pacote.dir, log);

  log('narrando ' + ficha.cenas.filter(c => String(c.fala || '').trim()).length + ' cenas (' + ((canal.voz || {}).motor || 'edge') + ')');
  const vozes = await narrar(ficha, canal, path.join(RAIZ, 'cache', 'voz'));
  const linha = linhaDoTempo(ficha, vozes);
  log('duração total: ' + linha.total.toFixed(1) + ' s');
  misturarAudio(linha, pacote, path.join(saidaDir, 'audio.m4a'));
  for (const fmt of formatos) {
    const nome = fmt.replace(':', 'x');
    const pasta = path.join(saidaDir, nome);
    montarProjeto(ficha, pacote, linha, fmt, pasta, path.dirname(path.resolve(arqFicha)));
    // área segura (9:16) e movimento mínimo: confere o projeto antes do render (rápido; o render é que demora)
    if (!(await conferirProjeto(pasta, fmt)).every(r => r.ok)) conferenciaOk = false;
    if (args.includes('--sem-render')) { log('projeto ' + fmt + ' montado em ' + pasta); continue; }
    const mp4 = path.join(saidaDir, ficha.id + '-' + nome + '.mp4');
    log('renderizando ' + fmt + '…');
    const t0 = Date.now();
    renderizar(pasta, mp4, args.includes('--rascunho'));
    log(fmt + ' pronto em ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s: ' + mp4);
    if (!conferirVideo(mp4, { volume: alvoDeVolume(canal) })) conferenciaOk = false;
  }
  // o vídeo fica salvo mesmo com conferência falhando, mas o comando termina com erro para ninguém publicar sem ver
  if (!conferenciaOk) { console.error('❌ a conferência automática achou problema (veja as linhas ❌ acima)'); process.exitCode = 1; }
}

if (require.main === module) {
  principal().catch(e => { console.error('❌ ' + e.message); process.exit(1); });
}
module.exports = { normalizarVolume, alvoDeVolume, VOLUME_PADRAO, datasNaTela, EMENDA_S, TELA_FINAL_MAX, momentosDeMudanca, batidasDeMovimento, validarFicha, linhaDoTempo, trechosDeLegenda, palavrasEscritas, montarProjeto, carregarCanal, FORMATOS };

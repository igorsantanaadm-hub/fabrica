// 🖼️ Acervo: as imagens não ficam no Git (são pesadas). Decisão do Igor (11/12/2026, opção A):
// a cada render, a imagem que faltar é baixada de novo pela origem anotada no acervo.json do canal.
//
// Uso sozinho:  node motor/acervo.js canais/historia/pilotos/1808-piloto.json   (baixa o que faltar para essa ficha)
//               node motor/acervo.js --canal historia                           (baixa o acervo inteiro do canal)
// O motor (producao.js) chama garantirAcervo() antes de montar o vídeo.
//
// Hoje só sabe baixar do Wikimedia Commons (origem "https://commons.wikimedia.org/wiki/File:...").
// Para outra origem, este arquivo avisa qual imagem falta e de onde ela veio, e o vídeo não é feito.
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
// O Wikimedia pede que todo robô se identifique; com WIKIMEDIA_CONTATO (um e-mail ou site) ele confia mais no pedido
const AGENTE = 'FabricaDeConteudo/1.0 (robo que baixa imagens de dominio publico com credito'
  + (process.env.WIKIMEDIA_CONTATO ? '; ' + process.env.WIKIMEDIA_CONTATO : '') + ')';
// O Wikimedia recusa (erro 429) robô que baixa a imagem ORIGINAL ou numa largura fora do padrão: ele pede
// miniaturas nas larguras-padrão. Usamos a maior que não passe da largura da original.
const LARGURAS = [3840, 1920, 1280, 960, 500];
const dormir = ms => new Promise(r => setTimeout(r, ms));

// pede com calma: se o Wikimedia disser "muitos pedidos" (429), espera e tenta de novo (até 3 vezes)
async function pedir(url) {
  for (let t = 1; ; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': AGENTE } });
    if (r.status !== 429 || t >= 3) return r;
    const espera = Math.min(60, Number(r.headers.get('retry-after')) || 10 * t);
    await dormir(espera * 1000);
  }
}

function lerAcervo(dirCanal) {
  const arq = path.join(dirCanal, 'acervo', 'acervo.json');
  return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : [];
}

// "https://commons.wikimedia.org/wiki/File:Nome%20do%20arquivo.png" → "File:Nome do arquivo.png"
function tituloCommons(origem) {
  const m = /commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/.exec(origem || '');
  return m ? decodeURIComponent(m[1]).replace(/_/g, ' ') : null;
}

async function baixarDoCommons(item, destino) {
  const titulo = tituloCommons(item.origem);
  const consulta = largura => 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size'
    + (largura ? `&iiurlwidth=${largura}` : '') + '&titles=' + encodeURIComponent(titulo);
  // 1) qual é a largura da original?
  const r = await pedir(consulta(0));
  if (!r.ok) throw new Error(`Commons respondeu ${r.status} para ${titulo}`);
  const pagina = Object.values(((await r.json()).query || {}).pages || {})[0] || {};
  const info = (pagina.imageinfo || [])[0];
  if (!info) throw new Error(`Commons não achou ${titulo}`);
  // 2) a maior largura-padrão menor que a original (assim é sempre uma miniatura de verdade, nunca a original)
  const largura = LARGURAS.find(l => l < info.width) || LARGURAS[LARGURAS.length - 1];
  const r2 = await pedir(consulta(largura));
  if (!r2.ok) throw new Error(`Commons respondeu ${r2.status} para ${titulo}`);
  const info2 = ((Object.values(((await r2.json()).query || {}).pages || {})[0] || {}).imageinfo || [])[0] || {};
  const url = info2.thumburl;
  if (!url) throw new Error(`Commons não deu miniatura de ${titulo}`);
  const img = await pedir(url);
  if (!img.ok) throw new Error(`download falhou (${img.status}): ${url}`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, Buffer.from(await img.arrayBuffer()));
}

// Baixa um item do acervo, se o arquivo ainda não existir. Devolve true se baixou.
async function garantirItem(item, dirCanal) {
  const destino = path.join(dirCanal, 'acervo', item.arquivo);
  if (fs.existsSync(destino)) return false;
  if (!tituloCommons(item.origem)) throw new Error(`não sei baixar "${item.arquivo}" de ${item.origem || '(sem origem)'}: baixe à mão`);
  await baixarDoCommons(item, destino);
  return true;
}

// Para uma ficha: toda cena com dados.arquivo dentro do acervo do canal precisa existir antes do vídeo.
async function garantirAcervo(ficha, dirFicha, dirCanal, log = console.log) {
  const acervo = lerAcervo(dirCanal);
  const pastaAcervo = path.join(dirCanal, 'acervo');
  const faltas = [];
  for (const c of ficha.cenas) {
    const arq = c.dados && c.dados.arquivo;
    if (!arq) continue;
    const caminho = path.resolve(dirFicha, arq);
    if (fs.existsSync(caminho)) continue;
    const item = path.dirname(caminho) === pastaAcervo && acervo.find(a => a.arquivo === path.basename(caminho));
    if (!item) { faltas.push(`${arq} (cena ${c.id}) não está no acervo.json do canal`); continue; }
    try {
      if (await garantirItem(item, dirCanal)) { log('baixada do acervo: ' + item.arquivo); await dormir(2000); }
    } catch (e) { faltas.push(`${item.arquivo}: ${e.message}`); }
  }
  if (faltas.length) throw new Error('imagens que faltam:\n- ' + faltas.join('\n- '));
}

async function principal() {
  const args = process.argv.slice(2);
  const iC = args.indexOf('--canal');
  if (iC >= 0) {
    const dirCanal = path.join(RAIZ, 'canais', args[iC + 1]);
    let n = 0;
    for (const item of lerAcervo(dirCanal)) if (await garantirItem(item, dirCanal)) { n++; console.log('baixada: ' + item.arquivo); await dormir(2000); }
    console.log(n ? `${n} imagem(ns) baixada(s)` : 'nada a baixar: o acervo já está completo');
    return;
  }
  const arqFicha = args[0];
  if (!arqFicha) { console.log('uso: node motor/acervo.js <ficha.json>  |  node motor/acervo.js --canal <canal>'); process.exit(1); }
  const ficha = JSON.parse(fs.readFileSync(arqFicha, 'utf8'));
  await garantirAcervo(ficha, path.dirname(path.resolve(arqFicha)), path.join(RAIZ, 'canais', ficha.canal));
  console.log('acervo da ficha completo');
}

if (require.main === module) principal().catch(e => { console.error('❌ ' + e.message); process.exit(1); });
module.exports = { garantirAcervo, tituloCommons };

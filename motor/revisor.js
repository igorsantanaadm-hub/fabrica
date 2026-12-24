// 🔎 Revisor: "data ou número na tela tem de bater com a fala (ou vir explicado)".
// Decidido em docs/historia-estado.md. É a regra que teria pegado o 1807/1808 do piloto (a fala diz "novembro de mil
// oitocentos e sete" e a tela mostra "1808").
//
// Como funciona, cena por cena:
//   1. lê os números da FALA (vêm por extenso: "mil oitocentos e sete" → 1807, "cinco reais e sessenta centavos" → 5,60)
//   2. lê os números da TELA (os dados da cena que aparecem escritos: ano do título, número, datas, rótulos, frases)
//   3. ERRO quando:
//      a) conflito de ano: a fala diz um ano, a tela mostra outro, e o ano falado não aparece na tela;
//      b) número em destaque não falado: o ano grande do título (sobretitulo) ou o número da cena "numero" (valor)
//         não aparece na fala daquela cena.
//      AVISO quando um ano escrito na tela não foi falado (ex.: datas a mais numa linha do tempo).
//   "Ou vir explicado": a cena libera com  "numero_ok": "motivo"  (o motivo fica registrado na ficha).

const sem = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ------------------------------------------------------------------ números por extenso (pt-BR)
const UNIDADES = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18,
  dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
const MULTIPLOS = { mil: 1e3, milhao: 1e6, milhoes: 1e6, bilhao: 1e9, bilhoes: 1e9 };

// Lê um número escrito com algarismos no jeito brasileiro ("1.808", "5,60", "70") → Number
const lerAlgarismos = s => Number(String(s).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

// Todos os números de uma fala (por extenso ou com algarismos), na ordem
function numerosDaFala(fala) {
  const brutas = sem(fala).replace(/[^a-z0-9,.;:!?\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  const pal = brutas.map(p => p.replace(/[.,;:!?]+$/, ''));
  const pausa = brutas.map(p => /[,;:!?]$|[^\d]\.$/.test(p));   // vírgula/ponto depois da palavra fecha o número
  const out = [];
  let total = 0, atual = 0, tem = false, ultimoMult = Infinity;
  const fecha = () => { if (tem) out.push(total + atual); total = 0; atual = 0; tem = false; ultimoMult = Infinity; };
  for (let i = 0; i < pal.length; i++) {
    if (i && pausa[i - 1]) fecha();
    const p = pal[i];
    if (/^\d+([.,]\d+)*$/.test(p)) { fecha(); out.push(lerAlgarismos(p)); continue; }
    if (p in UNIDADES) {
      // "um/uma" sozinho é artigo ("uma rainha"), não número — só conta grudado em outro número ("vinte e um", "um mil")
      if ((p === 'um' || p === 'uma') && !tem && !(pal[i + 1] in MULTIPLOS)) continue;
      atual += UNIDADES[p]; tem = true; continue;
    }
    if (p in MULTIPLOS) {
      // "setenta bilhões e oitenta bilhões": o mesmo múltiplo (ou maior) de novo começa outro número
      if (MULTIPLOS[p] >= ultimoMult) { const resto = atual; atual = 0; fecha(); atual = resto; tem = true; }
      ultimoMult = MULTIPLOS[p];
      if (MULTIPLOS[p] === 1e3) { total += (atual || 1) * 1e3; atual = 0; }
      else { total = (total + (atual || 1)) * MULTIPLOS[p]; atual = 0; }
      tem = true; continue;
    }
    if (p === 'e' && tem && (pal[i + 1] in UNIDADES || pal[i + 1] in MULTIPLOS)) continue;   // "mil oitocentos E sete"
    // dinheiro: "cinco reais e sessenta centavos" → 5,60
    if ((p === 'reais' || p === 'real') && tem && pal[i + 1] === 'e') {
      const resto = numerosDaFala(pal.slice(i + 2, i + 6).join(' '));
      if (resto.length && /^centavos?$/.test(pal.slice(i + 2, i + 6).find(x => /^centavos?$/.test(x)) || '')) {
        out.push(total + atual + resto[0] / 100); total = 0; atual = 0; tem = false;
        while (i + 1 < pal.length && !/^centavos?$/.test(pal[i + 1])) i++;
        i++; continue;
      }
    }
    fecha();
  }
  fecha();
  return out;
}

// ------------------------------------------------------------------ números escritos na tela
// Campos que não aparecem escritos na tela (caminhos, horários, posições) e o crédito da imagem (o ano da pintura,
// "David, 1812", não é afirmação do roteiro)
const FORA_DA_TELA = /^(arquivo|ate|de|foco|quando.*|indice|total|credito|fonte|camera|enquadramento|lon|lat|rota|serie|ufs|uf|municipios|cidade|receita|passagem_antes)$/;

function numerosDoTexto(txt) {
  const out = [];
  const t = sem(txt);
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(\s*(bi|bilh\w*|mi\b|milh\w*|mil\b))?/g)) {
    let n = lerAlgarismos(m[1]);
    const esc = m[3] || '';
    if (/^bi/.test(esc)) n *= 1e9; else if (/^mi(\b|lh)/.test(esc) && esc !== 'mil') n *= 1e6; else if (esc === 'mil') n *= 1e3;
    out.push(n);
  }
  return out;
}

function numerosDaTela(dados) {
  const out = [];
  const varrer = (v, chave) => {
    if (v == null || FORA_DA_TELA.test(chave)) return;
    if (typeof v === 'number') return out.push(v);
    if (typeof v === 'string') { if (!/^\.{0,2}\/|\.(json|geojson|png|jpe?g|webp|svg)$/i.test(v)) out.push(...numerosDoTexto(v)); return; }
    if (Array.isArray(v)) return v.forEach(x => varrer(x, chave));
    if (typeof v === 'object') for (const [k, x] of Object.entries(v)) varrer(x, k);
  };
  varrer(dados || {}, 'dados');
  return out;
}

// ------------------------------------------------------------------ comparação
const ehAno = n => Number.isInteger(n) && n >= 1100 && n <= 2100;
// "bate": igual, ou o mesmo número em outra escala ("R$ 70 bi" na tela, "setenta bilhões" na fala)
const bate = (a, b) => [1, 1e3, 1e6, 1e9].some(k => Math.abs(a * k - b) < 0.005 || Math.abs(b * k - a) < 0.005);
const aparece = (n, lista) => lista.some(x => bate(n, x));
const fmt = n => ehAno(n) ? String(n) : String(+n.toFixed(2)).replace('.', ',');

// Números em destaque de cada tipo do motor (os que o espectador lê como "o número da cena")
function destaques(c) {
  const d = c.dados || {};
  if (c.tipo === 'titulo') return numerosDoTexto(d.sobretitulo || '');
  if (c.tipo === 'numero' && d.valor != null) return [Number(d.valor)];
  return [];
}

function revisarNumeros(ficha) {
  const erros = [], avisos = [];
  (ficha.cenas || []).forEach((c, i) => {
    if (c.numero_ok) return;   // explicado na ficha
    const onde = 'cena ' + (c.id || i + 1);
    const fala = numerosDaFala(c.fala), tela = numerosDaTela(c.dados);
    const anosFala = [...new Set(fala.filter(ehAno))], anosTela = [...new Set(tela.filter(ehAno))];
    const msgs = [];
    // a) conflito de ano
    const faladoSumiu = anosFala.filter(a => !anosTela.includes(a));
    const escritoNaoFalado = anosTela.filter(a => !anosFala.includes(a));
    if (faladoSumiu.length && escritoNaoFalado.length)
      msgs.push(`a fala diz ${faladoSumiu.join(', ')} e a tela mostra ${escritoNaoFalado.join(', ')}`);
    // b) número em destaque que a fala não diz
    for (const n of destaques(c)) if (!aparece(n, fala) && !msgs.some(m => m.includes(fmt(n))))
      msgs.push(`o número em destaque ${fmt(n)} não aparece na fala`);
    msgs.forEach(m => erros.push(`${onde}: ${m}`));
    // aviso: ano escrito que ninguém falou (sem conflito)
    if (!msgs.length && escritoNaoFalado.length)
      avisos.push(`${onde}: a tela mostra ${escritoNaoFalado.join(', ')} e a fala não diz esse ano`);
  });
  return { erros, avisos };
}

module.exports = { revisarNumeros, numerosDaFala, numerosDaTela, numerosDoTexto };

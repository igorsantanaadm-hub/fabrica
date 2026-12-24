// 🎨 Variações visuais: liga o kit 3D (motor/variacoes-kit.js) ao cardápio de cenas do motor.
// Cada tipo abaixo vale para QUALQUER canal; a cara vem das cores e fontes do canal.yml.
// Também escolhe a variação do dia (escolherVisual), para o canal não repetir a mesma abertura.
const fs = require('fs');
const path = require('path');
const { momento, esc, f2, AREA_SEGURA } = require('./cenas');

const NOMES = ['painel', 'domino', 'placar', 'balanca', 'mergulho', 'vitrine', 'astrolabio'];
const S = AREA_SEGURA['9:16'];

// título por cima da cena: palavra por palavra; *palavra* sai na cor de destaque. Na 1ª cena já nasce pronto (capa).
function titulo(c, d) {
  if (!d.titulo) return { html: '', js: '' };
  const n = String(d.titulo).length, tam = n <= 16 ? 108 : n <= 26 ? 92 : 76;
  // "*não chega*" destaca as duas palavras: marca cada palavra que está entre asteriscos
  let aceso = false; const ws = String(d.titulo).split(/\s+/).map(w => { const abre = w.startsWith('*'); if (abre) aceso = true; const o = { p: w.replace(/\*/g, ''), dest: aceso }; if (w.lastIndexOf('*') > 0) aceso = false; return o; });
  const html = `<div class="vz-tit" style="font-size:${tam}px">` + ws.map((w, i) => {
    return `<span id="${c.id}-t${i}"${w.dest ? ' class="dest"' : ''}>${esc(w.p)}</span>`; }).join(' ') + '</div>';
  const js = ws.map((_, i) => c.primeira
    ? `tl.fromTo('#${c.id}-t${i}',{y:0},{keyframes:[{y:-16,duration:0.16,ease:'power2.out'},{y:0,duration:0.3,ease:'power2.in'}]},${f2(c.ini + 0.15 + i * 0.07)});\n`
    : `tl.fromTo('#${c.id}-t${i}',{y:60,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.8)'},${f2(c.ini + 0.15 + i * 0.07)});\n`).join('');
  return { html, js };
}

// a imagem vai dentro da página (data:): textura 3D recusa imagem de "outra origem" quando a página abre como arquivo
const imagemEmbutida = c => { const a = path.resolve(c.dirFicha, c.cena.dados.arquivo), e = path.extname(a).slice(1).toLowerCase(); return `data:image/${e === 'jpg' ? 'jpeg' : e};base64,${fs.readFileSync(a).toString('base64')}`; };

function cena3d(tipo) {
  return c => {
    if (!c.vertical) throw new Error(`cena ${c.cena.id}: as variações visuais (${tipo}) por enquanto só existem no 9:16`);
    const d = Object.assign({}, c.cena.dados), id = c.id, t = titulo(c, d);
    // instantes amarrados à fala: a ficha diz a palavra, o motor acha o segundo
    if (tipo === 'vitrine') d.vira = momento(c, d.quando, c.ini + Math.min(1.9, c.dur * .45)) - c.ini;
    if (tipo === 'mergulho' || tipo === 'astrolabio') d.chega = Math.max(1.2, momento(c, d.quando, c.ini + Math.min(3, c.dur * .7)) - c.ini);
    if (c.img) d.imagem = id + '-img'; delete d.arquivo;
    const hud = tipo === 'mergulho' ? `<div class="vz-hud"><b id="${id}-n">0</b><i>${esc(d.unidade || 'm')}</i></div>` : '';
    const aviso = d.aviso ? `<div class="vz-aviso ${tipo}"><span>${esc(d.aviso)}</span></div>` : '';
    const html = `<canvas class="vz-tela" id="${id}-tela" width="${c.L}" height="${c.A}"></canvas>${c.img ? `<img id="${id}-img" src="${imagemEmbutida(c)}" style="display:none">` : ''}<div class="vz-som"></div>${t.html}${hud}${aviso}`;
    // "relógio": a cada quadro, o modificador do GSAP manda o kit desenhar o instante exato (vale também quando pula de quadro)
    const dados = JSON.stringify(d).replace(/</g, '\\u003c'), est = JSON.stringify(c.est).replace(/</g, '\\u003c');
    let js = c.primeira ? `tl.set('#${id}',{opacity:1},${f2(c.ini)});\n` : `tl.fromTo('#${id}',{opacity:0},{opacity:1,duration:0.15,ease:'none'},${f2(c.ini)});\n`;
    js += `tl.fromTo({t:0},{t:0},{t:${f2(c.dur)},duration:${f2(c.dur)},ease:'none',modifiers:{t:VZ.cena('${tipo}','${id}',${est},${dados},${f2(c.dur)}${hud ? `,${+d.numero || 100},${f2(d.chega)}` : ''})}},${f2(c.ini)});\n`;
    return { html, js: js + t.js, movimento: true };
  };
}
const TIPOS = Object.fromEntries(NOMES.map(n => [n, cena3d(n)]));

// Roda na página antes das cenas. Cria cada cena só quando fontes e imagens chegaram (as letras são desenhadas em
// textura: se a fonte atrasar, sairiam na letra errada) e redesenha o instante pedido.
const APOIO = `window.VZ={prontas:false,lista:[],cena(tipo,id,est,d,dur,ate,chega){
  const c={t:0,f:null}; const desenha=v=>{c.t=+v; if(!VZ.prontas)return v; const el=document.getElementById(id);
    if(!c.f)c.f=KIT3D.criar(tipo,document.getElementById(id+'-tela'),est,d,dur); c.f(c.t);
    if(ate){const x=Math.min(1,Math.max(0,(c.t-.45)/(chega-.45)));document.getElementById(id+'-n').textContent=Math.round(ate*x*x*(3-2*x)).toLocaleString('pt-BR');}
    return v;}; VZ.lista.push({c,desenha}); return desenha;},
  palco(id,est,r,dur){ const c={t:0,f:null}; const desenha=v=>{c.t=+v; if(!VZ.prontas)return v; const tela=document.getElementById(id+'-tela');
    if(!c.f)c.f=PALCO.criar(tela,est,r,dur,n=>document.querySelector('img[data-peca="'+n+'"]')); c.f(c.t); return v;}; VZ.lista.push({c,desenha}); return desenha;},
  async abrir(fontes){ await Promise.all(fontes.map(f=>document.fonts.load("800 90px '"+f+"'",'AÇ09').catch(()=>0)));
    await Promise.all([...document.querySelectorAll('img[id$="-img"]')].map(i=>i.decode().catch(()=>0)));
    VZ.prontas=true; VZ.lista.forEach(x=>x.desenha(x.c.t)); const T=window.__timelines.main, t=T.time(); T.seek(Math.max(0,t-.001)); T.seek(t); window.__vzPronto=true; }};`;

const css = est => `.vz-tela{position:absolute;inset:0;width:100%;height:100%}
.vz-som{position:absolute;inset:0;background:linear-gradient(180deg,${est.sombra_titulo || 'rgba(0,0,0,.5)'} 0,transparent 32%,transparent 62%,rgba(0,0,0,.42) 100%)}
.vz-tit{position:absolute;top:${S.y0 + 8}px;left:${S.x0}px;width:${S.x1 - S.x0}px;text-align:center;text-wrap:balance;font-family:'${est.fonte_titulo}',sans-serif;font-weight:800;line-height:1.02;color:${est.texto_claro || est.pergaminho};text-shadow:0 5px 0 rgba(0,0,0,.35),0 14px 40px rgba(0,0,0,.45);text-transform:${est.caixa_alta === false ? 'none' : 'uppercase'}}
.vz-tit span{display:inline-block}.vz-tit .dest{color:${est.destaque_titulo || est.ouro}}
.vz-hud{position:absolute;top:900px;left:${S.x0}px;font-family:'${est.fonte_titulo}',sans-serif;font-weight:800;color:#fff;text-shadow:0 6px 24px rgba(0,0,0,.6);font-variant-numeric:tabular-nums}
.vz-hud b{font-size:150px;line-height:1}.vz-hud i{font-style:normal;font-size:70px;margin-left:12px}
.vz-aviso{position:absolute;top:${S.y1 - 70}px;left:${S.x0}px;width:${S.x1 - S.x0}px;text-align:center;font-size:30px;font-weight:700;color:#fff}
.vz-aviso.domino{top:425px}
.vz-aviso span{display:inline-block;background:rgba(0,0,0,.62);border-radius:99px;padding:8px 24px}`;

// Three.js do npm (versão CommonJS) embrulhado para virar window.THREE num <script> comum (mesmo jeito do Reel 3D do Jararaca)
const three = () => '(function(){var exports={};var module={exports:exports};\n' + fs.readFileSync(require.resolve('three'), 'utf8') + '\nwindow.THREE=exports;})();\n';

// Fontes do pacote npm dentro da página: não dependem do Google Fonts responder a tempo. Fonte sem pacote = só Google.
function fontesLocais(nomes) {
  let out = '';
  for (const n of nomes) {
    const id = n.toLowerCase().replace(/ /g, '-');
    for (const w of [400, 500, 600, 700, 800, 900]) {
      let arq; try { arq = require.resolve(`@fontsource/${id}/files/${id}-latin-${w}-normal.woff2`); } catch (_) { continue; }
      out += `@font-face{font-family:'${n}';font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(arq).toString('base64')}) format('woff2')}\n`;
    }
  }
  return out;
}

// O que a página precisa ter quando a ficha usa alguma variação (vazio se não usa: vídeo antigo continua igual)
function preparar(ficha, est, pasta) {
  const tem3d = ficha.cenas.some(c => TIPOS[c.tipo]), temPalco = ficha.cenas.some(c => c.tipo === 'palco');
  if (!tem3d && !temPalco) return { css: '', head: '', fim: '' };
  const arqs = [];   // só entra na página o que a ficha usa (o Three.js é pesado e o palco 2D não precisa dele)
  if (tem3d) { fs.writeFileSync(path.join(pasta, 'assets', 'three.js'), three()); fs.copyFileSync(path.join(__dirname, 'variacoes-kit.js'), path.join(pasta, 'assets', 'variacoes-kit.js')); arqs.push('three.js', 'variacoes-kit.js'); }
  if (temPalco) for (const a of ['palco-polvo.js', 'palco-kit.js']) { fs.copyFileSync(path.join(__dirname, a), path.join(pasta, 'assets', a)); arqs.push(a); }
  const fontes = [...new Set([est.fonte_titulo, est.fonte_texto, est.fonte_painel].filter(Boolean))];
  return { css: fontesLocais(fontes) + css(est) + (temPalco ? require('./palco').css(est) : ''), head: arqs.map(a => `<script src="assets/${a}"></script>`).join('') + `<script>${APOIO}</script>`, fim: `VZ.abrir(${JSON.stringify(fontes)});` };
}

// Escolhe a próxima variação do canal: nunca a última usada; entre as outras, a que está há mais tempo sem aparecer.
// `visuais` = lista do canal.yml · `historico` = tipos já usados, do mais antigo para o mais novo.
function escolherVisual(visuais, historico = []) {
  if (!visuais || !visuais.length) throw new Error('o canal não tem lista de visuais (canal.yml → visuais)');
  return visuais.map((v, i) => ({ v, i, u: historico.lastIndexOf(v) })).sort((a, b) => a.u - b.u || a.i - b.i)[0].v;
}
module.exports = { TIPOS, NOMES, preparar, escolherVisual };

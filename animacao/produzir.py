#!/usr/bin/env python3
"""🎞️ Faz um vídeo animado (9:16) a partir de uma ficha: narra, encaixa a voz nas cenas, renderiza e confere.

Uso:  python3 animacao/produzir.py animacao/fichas/<ficha>.json [--provas | --rascunho] [--voz kokoro|gemini]
  (sem opção)   vídeo final 1080 x 1920 em saida/<id>/<id>-9x16.mp4
  --rascunho    o filme inteiro com metade do tamanho
  --provas      só uma folha com 1 quadro por cena (menos de 1 minuto); não grava voz

A ideia: cada frase tem um lugar fixo no filme (ini e fim, em quadros). A voz é que se ajusta ao filme, na velocidade
certa para caber; assim a piada cai sempre na mesma palavra e ninguém precisa mexer nas cenas.
"""
import argparse, base64, hashlib, json, os, re, shutil, subprocess, sys, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MOTOR = RAIZ / 'cache/historias-em-codigo/skills/historias-em-codigo'
FPS, SR = 30, 48000
ENTRADA, SAIDA = 3 / FPS, 5 / FPS          # respiro antes e depois de cada frase (segundos)
VEL_MIN, VEL_MAX = 0.92, 1.30              # fora disso a voz soa arrastada ou atropelada
KOKORO = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'


# ------------------------------------------------------------------ ficha
def erros_da_ficha(f):
    """Lista de problemas da ficha (vazia = pode produzir)."""
    e = []
    for campo in ('id', 'formato', 'quadros', 'frases', 'fontes'):
        if not f.get(campo):
            e.append('falta "%s"' % campo)
    if e:
        return e
    if not re.fullmatch(r'[a-z0-9-]+', f['id']) or not re.fullmatch(r'[a-z0-9-]+', f['formato']):
        e.append('"id" e "formato" só podem ter letras minúsculas, números e hífen')
    fim = 0
    for i, x in enumerate(f['frases'], 1):
        if x['ini'] != fim or x['fim'] <= x['ini']:
            e.append('frase %d: começa em %s, mas a anterior termina em %s' % (i, x['ini'], fim))
        fim = x['fim']
        if re.search(r'\d', x['fala']):
            e.append('frase %d: escreva os números por extenso na fala' % i)
    if fim != f['quadros']:
        e.append('a última frase termina em %s, mas o filme tem %s quadros' % (fim, f['quadros']))
    if f['formato'] == 'quanto-custa':
        d = f.get('dados', {})
        falta = [k for k in ('objeto', 'rotulo_objeto', 'valor', 'total', 'rotulo_total', 'linha_total', 'destaque',
                             'rotulo_destaque', 'linha_destaque', 'salario_minimo') if k not in d]
        if falta:
            return e + ['dados: falta ' + ', '.join(falta)]
        if d['objeto'] not in ('celular', 'conta'):
            e.append('dados: "objeto" é "celular" ou "conta"')
        if not 1 <= d['total'] <= 600:
            e.append('dados: "total" vai de 1 a 600 (cada unidade vira um desenho na parede)')
        if not 0 < d['destaque'] <= d['total']:
            e.append('dados: "destaque" tem de ser maior que 0 e no máximo igual ao "total"')
        if d['valor'] <= 0 or d['salario_minimo'] <= 0:
            e.append('dados: "valor" e "salario_minimo" têm de ser maiores que zero')
    return e


def milhar(n):
    return f'{int(n):,}'.replace(',', '.')


def dados_hpp(d):
    """Os números e textos da tela, em C++. A conta dos salários é feita aqui, para nunca sair errada."""
    txt = lambda s: json.dumps(str(s), ensure_ascii=False)
    L = ['// gerado por produzir.py: não edite', '#pragma once', 'namespace dados {']
    for k in ('objeto', 'rotulo_objeto', 'rotulo_total', 'linha_total', 'rotulo_destaque', 'linha_destaque'):
        L.append('inline const char* const %s = %s;' % (k.upper(), txt(d[k])))
    L += ['inline const double VALOR = %d;' % d['valor'], 'inline const int TOTAL = %d, DESTAQUE = %d;' % (d['total'], d['destaque']),
          'inline const char* const SALARIOS = %s;' % txt(milhar(d['valor'] // d['salario_minimo'])),
          'inline const char* const SALARIO_MINIMO = %s;' % txt(milhar(d['salario_minimo'])), '}']
    return '\n'.join(L) + '\n'


# ------------------------------------------------------------------ voz
def vaga(x):
    """Quantos segundos a fala pode ocupar dentro da frase."""
    return (x['fim'] - x['ini']) / FPS - ENTRADA - SAIDA


def apara(a, sr):
    """Tira o silêncio das pontas."""
    import numpy as np
    alto = np.flatnonzero(np.abs(a) > 0.012)
    if not len(alto):
        raise SystemExit('ERRO: a voz saiu em silêncio')
    return a[max(0, alto[0] - int(.01 * sr)): alto[-1] + int(.04 * sr)]


def muda_velocidade(a, sr, vel, pasta):
    """Acelera ou freia sem mudar o tom (filtro atempo do FFmpeg) e deixa em 48 kHz."""
    import soundfile as sf
    sf.write(pasta / 'a.wav', a, sr)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', pasta / 'a.wav', '-af', 'atempo=%.4f' % vel, '-ar', str(SR), '-ac', '1', pasta / 'b.wav'], check=True)
    return sf.read(pasta / 'b.wav')[0]


def velocidade(dur, lugar, onde):
    """Velocidade para a fala caber. Só acelera quando precisa; nunca estica além de VEL_MIN."""
    v = dur / lugar
    if v > VEL_MAX:
        raise SystemExit('ERRO: %s não cabe na cena (precisaria de %.0f%% da velocidade). Encurte a frase.' % (onde, v * 100))
    return max(v, VEL_MIN) if v > 1 else max(VEL_MIN, min(1, v * 1.12))


def voz_kokoro(f):
    """Kokoro-82M: roda aqui mesmo, grátis e sem cota. Grava frase por frase."""
    from kokoro_onnx import Kokoro
    pasta = Path(os.environ.get('KOKORO_DIR', RAIZ / 'cache/kokoro'))
    pasta.mkdir(parents=True, exist_ok=True)
    for nome in ('kokoro-v1.0.onnx', 'voices-v1.0.bin'):
        if not (pasta / nome).exists():
            print('baixando', nome, '(só na primeira vez)')
            urllib.request.urlretrieve(KOKORO + nome, pasta / (nome + '.parte'))
            (pasta / (nome + '.parte')).rename(pasta / nome)
    k = Kokoro(str(pasta / 'kokoro-v1.0.onnx'), str(pasta / 'voices-v1.0.bin'))
    return [k.create(x['fala'], voice=f['voz']['kokoro'], speed=1.0, lang='pt-br') for x in f['frases']]


def corta_nas_pausas(a, sr, pesos):
    """O Gemini devolve um áudio só: corta na pausa mais longa perto de cada divisa esperada."""
    import numpy as np
    passo = int(.02 * sr)
    alto = np.array([np.abs(a[i:i + passo]).max() > 0.012 for i in range(0, len(a) - passo, passo)])
    pausas, i = [], 0
    while i < len(alto):
        j = i
        while j < len(alto) and not alto[j]:
            j += 1
        if (j - i) * .02 >= .18 and i > 0 and j < len(alto):
            pausas.append(((i + j) / 2 * .02, (j - i) * .02))
        i = max(j, i + 1)
    total, soma, ac, cortes = len(a) / sr, sum(pesos), 0, [0.0]
    for p in pesos[:-1]:
        ac += p
        alvo = total * ac / soma
        perto = [q for q in pausas if q[0] > cortes[-1] + .3 and abs(q[0] - alvo) < max(1.2, total * .1)]
        if not perto:
            raise RuntimeError('não achei a pausa entre as frases no áudio do Gemini')
        cortes.append(max(perto, key=lambda q: q[1] - .15 * abs(q[0] - alvo))[0])
    cortes.append(total)
    return [a[int(x * sr):int(y * sr)] for x, y in zip(cortes, cortes[1:])]


def voz_gemini(f):
    """Gemini: mais natural, mesma chave dos outros canais. UM pedido por vídeo (a cota grátis é pequena)."""
    import numpy as np
    modelo = os.environ.get('VOZ_GEMINI_MODELO', 'gemini-3.1-flash-tts-preview')
    texto = f['voz']['estilo'] + ' Leia exatamente o texto abaixo, sem acrescentar nem tirar palavras:\n\n' + '\n\n'.join(x['fala'] for x in f['frases'])
    corpo = {'contents': [{'parts': [{'text': texto}]}], 'generationConfig': {'responseModalities': ['AUDIO'],
             'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': f['voz']['gemini']}}}}}
    pedido = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent' % modelo,
                                    json.dumps(corpo).encode(), {'content-type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
    r = json.load(urllib.request.urlopen(pedido, timeout=240))
    parte = next(p['inlineData'] for p in r['candidates'][0]['content']['parts'] if 'inlineData' in p)
    sr = int((re.search(r'rate=(\d+)', parte.get('mimeType', '')) or [0, 24000])[1])
    a = np.frombuffer(base64.b64decode(parte['data']), dtype='<i2').astype('float32') / 32768
    return [(p, sr) for p in corta_nas_pausas(a, sr, [len(x['fala']) for x in f['frases']])]


def legendas(f, trechos):
    """Cada pedaço da legenda ocupa um tempo proporcional ao tamanho dele dentro da fala."""
    L = []
    for i, (x, (a, b)) in enumerate(zip(f['frases'], trechos)):
        p = x['legenda'].split('|')
        # algarismo na tela é longo na fala (1698 = "mil seiscentos e noventa e oito")
        pesos = [sum(7 if c.isdigit() else 1 for c in t) + 2 for t in p]
        q = 0 if i == 0 else round(a * FPS)
        for k, t in enumerate(p):
            fim = round((a + (b - a) * sum(pesos[:k + 1]) / sum(pesos)) * FPS)
            if k == len(p) - 1:     # a última fica até a próxima frase começar
                fim = round(trechos[i + 1][0] * FPS) if i + 1 < len(trechos) else f['quadros']
            L.append((q, fim, t))
            q = fim
    return L


def narra(f, pasta, motor_voz):
    import numpy as np, soundfile as sf
    pasta.mkdir(parents=True, exist_ok=True)
    def encaixa(partes):
        faixa, trechos = np.zeros(int(f['quadros'] / FPS * SR) + SR // 10), []
        for i, (x, (a, sr)) in enumerate(zip(f['frases'], partes), 1):
            a = apara(np.asarray(a, dtype='float64'), sr)
            v = velocidade(len(a) / sr, vaga(x), 'a frase %d ("%s")' % (i, x['fala'][:40]))
            a = muda_velocidade(a, sr, v, pasta)
            a = a / (np.sqrt(np.mean(a ** 2)) + 1e-9) * .10              # toda frase no mesmo volume
            a = np.clip(a, -.95, .95)
            ini = x['ini'] / FPS + ENTRADA
            faixa[int(ini * SR):int(ini * SR) + len(a)] += a
            trechos.append((ini, ini + len(a) / SR))
            print('  frase %2d: %.2f s, velocidade %.0f%%' % (i, len(a) / SR, v * 100))
        return faixa[:int(f['quadros'] / FPS * SR)], trechos
    if motor_voz == 'auto':
        motor_voz = 'gemini' if os.environ.get('GEMINI_API_KEY') else 'kokoro'
    if motor_voz == 'gemini':
        try:
            faixa, trechos = encaixa(voz_gemini(f))
        except (Exception, SystemExit) as e:
            print('⚠️ voz do Gemini falhou (%s). Usando o Kokoro.' % str(e)[:200])
            motor_voz = 'kokoro'
    if motor_voz == 'kokoro':
        faixa, trechos = encaixa(voz_kokoro(f))
    print('voz:', motor_voz)
    sf.write(pasta / 'voz.wav', faixa, SR, subtype='PCM_16')
    por_quadro = SR // FPS
    vol = [float(np.sqrt(np.mean(faixa[i * por_quadro:(i + 1) * por_quadro] ** 2))) for i in range(f['quadros'])]
    ref = np.percentile([v for v in vol if v > .01], 90)
    boca = [round(min(1, v / ref), 3) for v in vol]
    falas = [[round(a, 3), round(b, 3), 'n', x['fala']] for x, (a, b) in zip(f['frases'], trechos)]
    (pasta / 'tempo.json').write_text(json.dumps({'falas': falas, 'palavras': [], 'boca': boca}, ensure_ascii=False))
    (pasta / 'legendas.tsv').write_text(''.join('%d\t%d\t%s\n' % l for l in legendas(f, trechos)))


# ------------------------------------------------------------------ obra
def monta(f):
    """Junta o formato + os dados da ficha numa pasta de trabalho. Se algo mudou, começa os quadros do zero."""
    origem, obra = RAIZ / 'animacao/formatos' / f['formato'], RAIZ / 'cache/animacao' / f['id']
    if not (origem / 'historia.cpp').exists():
        raise SystemExit('ERRO: não existe o formato "%s"' % f['formato'])
    arquivos = {p.name: p.read_bytes() for p in sorted(origem.glob('*.[ch]pp'))}
    if f['formato'] == 'quanto-custa':
        arquivos['dados.hpp'] = dados_hpp(f['dados']).encode()
    marca = hashlib.sha256(json.dumps(f, sort_keys=True).encode() + b''.join(arquivos.values())).hexdigest()
    if (obra / 'marca').exists() and (obra / 'marca').read_text() == marca:
        return obra, False
    shutil.rmtree(obra, ignore_errors=True)
    (obra / 'som').mkdir(parents=True)
    for nome, dados in arquivos.items():
        (obra / nome).write_bytes(dados)
    (obra / 'roteiro.tsv').write_text(''.join(x['fala'] + '\n' for x in f['frases']))
    (obra / 'marca').write_text(marca)
    return obra, True


def motor(*args):
    amb = dict(os.environ)
    if sys.platform.startswith('linux'):
        amb['CXX'] = str(RAIZ / 'animacao/cxx.sh')
    subprocess.run(['sh', str(MOTOR / 'historia.sh'), *map(str, args)], check=True, env=amb)


def cenas(obra):
    """nome, primeiro e último quadro de cada cena, lidos do plano."""
    t = (obra / 'plano.hpp').read_text()
    return [(n, int(a), int(b)) for n, a, b in re.findall(r'\.nome = "(\w+)", \.q0 = (\d+), \.q1 = (\d+)', t)]


def main():
    p = argparse.ArgumentParser(description='Faz um vídeo animado a partir de uma ficha')
    p.add_argument('ficha')
    p.add_argument('--provas', action='store_true')
    p.add_argument('--rascunho', action='store_true')
    p.add_argument('--voz', choices=['auto', 'gemini', 'kokoro'], default='auto')
    a = p.parse_args()
    f = json.loads(Path(a.ficha).read_text())
    e = erros_da_ficha(f)
    if e:
        raise SystemExit('A ficha tem problemas:\n- ' + '\n- '.join(e))
    if not MOTOR.exists():
        raise SystemExit('Falta o motor. Rode antes: sh animacao/instalar.sh')
    obra, nova = monta(f)
    saida = RAIZ / 'saida' / f['id']
    saida.mkdir(parents=True, exist_ok=True)
    if a.provas:
        motor('prova', obra, *['%s:%d' % (n, q0 + (q1 - q0) * 4 // 5) for n, q0, q1 in cenas(obra)])
        shutil.copy(obra / 'prova.jpg', saida / 'provas.jpg')
        print('provas:', saida / 'provas.jpg')
        return
    if nova or not (obra / 'som/voz.wav').exists():
        narra(f, obra / 'som', a.voz)
    motor('medir', obra)
    motor('som', obra)
    destino = saida / (f['id'] + ('-rascunho' if a.rascunho else '') + '-9x16.mp4')
    motor('rascunho' if a.rascunho else 'final', obra, '--saida', destino)
    subprocess.run(['node', str(RAIZ / 'animacao/conferir.js'), str(destino), str(f['quadros'] / FPS)], check=True)
    for c in f.get('conferir_antes_de_publicar', []):
        print('👁 antes de publicar:', c)
    print('pronto:', destino)


if __name__ == '__main__':
    main()

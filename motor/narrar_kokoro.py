#!/usr/bin/env python3
# 🎙️ Narração com Kokoro-82M (Apache 2.0): roda na CPU, sem conta e sem internet depois de baixar o modelo.
# O Kokoro não diz a hora de cada palavra, então o horário é ESTIMADO: divide o tempo falado pelo tamanho das palavras
# e dá uma pausa na pontuação. Erra poucos décimos; serve para a cena e a legenda acompanharem a fala.
import json
import os
import re
import sys
import urllib.request

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

URL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'


def horarios(texto, audio, sr):
    # começo e fim do som de verdade (tira o silêncio das pontas)
    forte = np.where(np.abs(audio) > 0.012)[0]
    a, b = (forte[0] / sr, forte[-1] / sr) if len(forte) else (0, len(audio) / sr)
    pal = texto.split()
    peso = [len(re.findall(r'[aeiouáàâãéêíóôõúü]', p.lower())) + 0.35 * len(p) ** 0.5 for p in pal]
    pausa = [2.2 if re.search(r'[.!?…:]$', p) else 1.1 if re.search(r'[,;]$', p) else 0 for p in pal]
    pausa[-1] = 0
    u = (b - a) / (sum(peso) + sum(pausa))
    t, saida = a, []
    for p, w, z in zip(pal, peso, pausa):
        saida.append({'p': p, 'ini': round(t, 3), 'fim': round(t + w * u, 3)})
        t += (w + z) * u
    return saida


def main(arq):
    with open(arq, encoding='utf-8') as f:
        d = json.load(f)
    os.makedirs(d['pasta'], exist_ok=True)
    for nome in ('kokoro-v1.0.onnx', 'voices-v1.0.bin'):
        if not os.path.exists(os.path.join(d['pasta'], nome)):
            urllib.request.urlretrieve(URL + nome, os.path.join(d['pasta'], nome))
    k = Kokoro(os.path.join(d['pasta'], 'kokoro-v1.0.onnx'), os.path.join(d['pasta'], 'voices-v1.0.bin'))
    for it in d['itens']:
        audio, sr = k.create(it['texto'], voice=d['voz'], speed=float(d['velocidade']), lang='pt-br')
        sf.write(it['saida'], audio, sr)
        with open(it['saida'] + '.json', 'w', encoding='utf-8') as f:
            json.dump(horarios(it['texto'], audio, sr), f, ensure_ascii=False)


if __name__ == '__main__':
    main(sys.argv[1])

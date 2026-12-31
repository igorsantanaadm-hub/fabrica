"""⏱️ Alinhamento: descobre em que segundo cada palavra da fala é dita, escutando o áudio (faster-whisper).

Por que existe: o Gemini TTS devolve só o áudio, sem o horário das palavras (o Edge devolvia). O motor precisa desses
horários para a legenda e para o "quando" (a cidade acende no mapa quando o narrador fala o nome dela).
O faster-whisper (licença MIT, grátis, roda no processador) transcreve o áudio com o horário de cada palavra; depois
casamos o que ele ouviu com o texto escrito da fala (que é o que manda: a legenda sai com a grafia da ficha).

Uso:  python motor/alinhar.py pedido.json
pedido.json: {"modelo": "small", "itens": [{"audio": "c1.wav", "texto": "...", "saida": "c1.wav.json"}]}
Para cada item grava <saida> com [{"p": palavra escrita, "ini": s, "fim": s}]. Item com saída pronta é pulado (cache).
Imprime no fim uma linha JSON: {"ok": true, "ouvidas": [...]}   (ouvidas = o texto que o whisper entendeu em cada item,
para o revisor conferir a pronúncia: etapa 5 da revisão)

Na primeira vez, baixa o modelo (~460 MB, "small") do Hugging Face e guarda em cache.
"""
import difflib, json, os, re, sys, unicodedata


def norm(s):
    s = unicodedata.normalize('NFD', str(s).lower())
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', s)


def casar(escritas, ouvidas):
    """Dá a cada palavra escrita o horário da palavra ouvida que casa com ela. As que não casam (o whisper ouviu
    diferente, juntou ou separou palavras) ficam com um horário repartido entre as vizinhas que casaram."""
    a, b = [norm(w) for w in escritas], [norm(o['p']) for o in ouvidas]
    tempos = [None] * len(escritas)
    for bloco in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(bloco.size):
            o = ouvidas[bloco.b + k]
            tempos[bloco.a + k] = (o['ini'], o['fim'])
    # preenche os buracos: reparte o intervalo entre a última casada antes e a primeira depois
    inicio = ouvidas[0]['ini'] if ouvidas else 0.0
    fim = ouvidas[-1]['fim'] if ouvidas else 0.5 * len(escritas)
    i = 0
    while i < len(tempos):
        if tempos[i] is not None:
            i += 1
            continue
        j = i
        while j < len(tempos) and tempos[j] is None:
            j += 1
        t0 = tempos[i - 1][1] if i > 0 else inicio
        t1 = tempos[j][0] if j < len(tempos) else fim
        passo = max(0.0, t1 - t0) / (j - i)
        for k in range(i, j):
            tempos[k] = (t0 + passo * (k - i), t0 + passo * (k - i + 1))
        i = j
    return [{'p': w, 'ini': round(t[0], 3), 'fim': round(t[1], 3)} for w, t in zip(escritas, tempos)]


def ler_audio(arquivo):
    """Lê o áudio pelo FFmpeg (16 kHz, mono), como o whisper quer. Não depende da biblioteca de áudio do Python,
    que muda de versão de máquina para máquina."""
    import subprocess
    import numpy as np
    bruto = subprocess.run(['ffmpeg', '-v', 'error', '-i', arquivo, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                           capture_output=True, check=True).stdout
    return np.frombuffer(bruto, dtype=np.float32)


def principal(pedido):
    pendentes = [it for it in pedido['itens'] if not os.path.exists(it['saida'])]
    ouvidas_txt = {}
    if pendentes:
        from faster_whisper import WhisperModel   # só carrega o modelo (pesado) se houver trabalho
        modelo = WhisperModel(pedido.get('modelo', 'small'), device='cpu', compute_type='int8')
        for it in pendentes:
            # o texto da fala vai como "dica": o whisper acerta mais nomes próprios e números por extenso
            segs, _ = modelo.transcribe(ler_audio(it['audio']), language='pt', word_timestamps=True,
                                        initial_prompt=it['texto'][:400], vad_filter=False, beam_size=5)
            ouvidas = [{'p': w.word.strip(), 'ini': w.start, 'fim': w.end} for s in segs for w in (s.words or [])]
            escritas = it['texto'].split()
            with open(it['saida'], 'w', encoding='utf-8') as f:
                json.dump(casar(escritas, ouvidas), f, ensure_ascii=False)
            ouvidas_txt[it['saida']] = ' '.join(o['p'] for o in ouvidas)
    return ouvidas_txt


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8') as f:
        resultado = principal(json.load(f))
    print(json.dumps({'ok': True, 'ouvidas': resultado}, ensure_ascii=False))

"""🎙️ Narração do protótipo pelo Edge (edge-tts), com o horário exato de cada palavra.

Uso:  python motor/narrar.py pedido.json
pedido.json: {"voz": "pt-BR-AntonioNeural", "taxa": "-4%", "itens": [{"texto": "...", "saida": "c1.mp3"}]}
Para cada item grava o MP3 e, ao lado, <saida>.json com [{"p": palavra, "ini": s, "fim": s}].
Item que já tem os dois arquivos não é narrado de novo (cache).
Imprime no fim uma linha JSON: {"ok": true}

⚠️ Só para teste interno: os termos do Edge não deixam claro o uso comercial.
"""
import asyncio, json, os, sys

import edge_tts


async def narrar(item, voz, taxa):
    com = edge_tts.Communicate(item["texto"], voz, rate=taxa, boundary="WordBoundary")
    palavras = []
    with open(item["saida"], "wb") as f:
        async for pedaco in com.stream():
            if pedaco["type"] == "audio":
                f.write(pedaco["data"])
            elif pedaco["type"] == "WordBoundary":
                # offset e duration vêm em unidades de 100 nanossegundos
                ini = pedaco["offset"] / 1e7
                palavras.append({"p": pedaco["text"], "ini": round(ini, 3), "fim": round(ini + pedaco["duration"] / 1e7, 3)})
    with open(item["saida"] + ".json", "w", encoding="utf-8") as f:
        json.dump(palavras, f, ensure_ascii=False)


async def principal(pedido):
    for item in pedido["itens"]:
        if os.path.exists(item["saida"]) and os.path.exists(item["saida"] + ".json"):
            continue
        await narrar(item, pedido["voz"], pedido.get("taxa", "+0%"))


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        asyncio.run(principal(json.load(f)))
    print(json.dumps({"ok": True}))

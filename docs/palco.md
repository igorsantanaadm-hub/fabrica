# Palco: cenas criadas sob demanda pela IA
A IA lê o roteiro pronto e escreve uma **receita** para cada cena. O motor desenha a receita. Ela não escreve código,
só escolhe peças e diz o que acontece em cada palavra da fala. Por isso sai diferente em todo roteiro, e não quebra.

## Caminho
1. **Roteiro** (o que os robôs já fazem): `{ id, canal, titulo, cenas: [{ fala, tela }] }`.
2. **Diretor** (`motor/diretor.js`): 1 pedido à IA para o vídeo inteiro, e mais 1 se a conferência achar erro.
3. **Conferência** (`motor/palco.js` → `conferirReceita`): palavra que não está na fala, figura que não existe, objeto fora da
   tela ou em cima de outro, cena vazia. Conserta o que dá. O que não dá volta para a IA; se falhar de novo, entra uma cena de reserva.
4. **Motor** (`motor/producao.js`): voz, legenda, desenho (`motor/palco-kit.js`) e render, com as conferências de sempre.

```
node motor/diretor.js canais/sabia-nao/roteiros/ovo.json canais/sabia-nao/pilotos/palco-ovo.json
node motor/producao.js canais/sabia-nao/pilotos/palco-ovo.json --formatos 9:16
```

## Peças
- mais de 1.300 figuras (Fluent Emoji, da Microsoft, licença MIT: uso comercial livre);
- 15 cenários, 13 ações, 16 efeitos, 4 movimentos de câmera, 5 passagens entre cenas;
- peças desenhadas: calendário, balão, carimbo, contador, gráfico, termômetro, barras, multidão e lupa.

Peça nova = uma função em `palco-kit.js` + o nome no catálogo de `palco.js` (um teste confere se os dois batem).

## Por canal (`canal.yml`)
Cores e fontes em `estilo` e o `mascote` (`surpreso`, `curioso`, `rindo`). O mascote fica embaixo, reagindo.

## O que precisa
- `GEMINI_API_KEY` (só como segredo, nunca em arquivo). Em rede com proxy: `NODE_USE_ENV_PROXY=1`.
- Voz de teste: Kokoro (Python com `kokoro-onnx`; use `PYTHON` para apontar outro Python). Ele não informa a hora de cada
  palavra: o motor estima, e pode errar alguns décimos.

## Limites conhecidos
- Só 9:16. Bicho sem figura própria (bagre, emu) usa a mais próxima ou outra ideia.
- A conferência não sabe dizer se a cena ficou bonita ou se a metáfora é boa: isso ainda pede olho de gente.

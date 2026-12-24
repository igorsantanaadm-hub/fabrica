# Palco: cenas criadas sob demanda pela IA
A IA lê o roteiro pronto e escreve uma **receita** para cada cena. O motor desenha a receita. Ela não escreve código,
só escolhe peças e diz o que acontece em cada palavra da fala. Por isso sai diferente em todo roteiro, e não quebra.

## Caminho
1. **Roteiro** (o que os robôs já fazem): `{ id, canal, titulo, cenas: [{ fala, tela }] }`.
2. **Diretor** (`motor/diretor.js`): 1 pedido à IA para o vídeo inteiro, e mais 1 se a conferência achar erro.
3. **Conferência** (`motor/palco-receita.js`): palavra que não está na fala, figura que não existe, número que ninguém falou,
   objeto fora da tela ou em cima de outro, figura alegre em fala séria. Conserta o que dá; o resto volta para a IA ou vira cena de reserva.
4. **Olhada do editor** (no robô): a IA vê fotos das cenas prontas, dá nota e refaz só as que tiraram menos de 7 (mais 1 pedido).
5. **Desenho**: `motor/palco-kit.js` (cena) e `motor/palco-polvo.js` (mascote em partes, com 9 humores, boca que acompanha a voz).

```
node motor/dirigir.js canais/sabia-nao/roteiros/ovo.json canais/sabia-nao/pilotos/palco-ovo.json
node motor/producao.js canais/sabia-nao/pilotos/palco-ovo.json --formatos 9:16
```

## No robô do canal
O robô usa **cópias iguais** de `palco-kit.js`, `palco-polvo.js`, `palco-receita.js`, `palco-figuras.txt` e `diretor.js` na pasta `robo/`.
Mudou aqui, copie para lá. O que é só do robô (página, legenda, sincronia, MP4) fica em `robo/palco.js` e `robo/sincronia.js`.

## Peças
- mais de 1.300 figuras (Fluent Emoji, da Microsoft, licença MIT: uso comercial livre);
- 15 cenários, 13 ações, 16 efeitos, 4 movimentos de câmera, 5 passagens entre cenas;
- peças desenhadas: calendário, balão, carimbo, contador, gráfico, termômetro, barras, multidão, lupa e gás (a fórmula só aparece se a fala disser o nome).

Peça nova = uma função em `palco-kit.js` + o nome no catálogo de `palco-receita.js` (um teste confere se os dois batem).

## Por canal (`canal.yml`)
Cores e fontes em `estilo` e o `mascote`: `desenho: polvo` (em partes, 9 humores) ou
uma imagem por humor (`surpreso: arquivo.png`). Ele fica embaixo e muda de cara na palavra certa.

## O que precisa
- `GEMINI_API_KEY` (só como segredo, nunca em arquivo). Em rede com proxy: `NODE_USE_ENV_PROXY=1`.
- Voz de teste: Kokoro (Python com `kokoro-onnx`; use `PYTHON` para apontar outro Python). Ele não informa a hora de cada
  palavra: o motor estima, e pode errar alguns décimos.

## Limites conhecidos
- Só 9:16. Bicho sem figura própria (bagre, emu) usa a mais próxima ou outra ideia.
- A olhada do editor pega muita escolha ruim, mas não todas: vale o seu olho antes de publicar.

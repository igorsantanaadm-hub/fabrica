# Vídeos animados (bonecos 2D em cenário 3D)

Segundo jeito de fazer vídeo na fábrica, ao lado do HyperFrames. Sai em 9:16 (Shorts, Reels, TikTok), com narração
automática, legenda, música e efeitos. Custo: R$ 0. Ninguém grava voz.

## Os dois formatos
| Formato | O que é | Para um vídeo novo |
|---|---|---|
| `quanto-custa` | Um gasto público em ~19 s: pergunta, valor, quantidade, salários mínimos, "quem paga?" | **Só uma ficha nova.** Números e textos da tela saem dela |
| `imposto-da-barba` | História absurda e real, ~37 s (molde da série) | Ficha **e** cenas novas em `formatos/`: cada história tem personagens e cenários próprios |

## Como fazer um vídeo
**No GitHub (sem instalar nada):** Actions → "Vídeo animado" → Run workflow → nome da ficha. O MP4 fica no fim da página
da execução, por 14 dias. (O botão só aparece depois que este código estiver na `main`.)

**No computador (Linux ou Mac):**
```
npm ci && pip install -r animacao/requisitos.txt && sh animacao/instalar.sh
python3 animacao/produzir.py animacao/fichas/quanto-custa-celular-senado.json --provas     # 1 quadro por cena
python3 animacao/produzir.py animacao/fichas/quanto-custa-celular-senado.json --rascunho   # filme todo, metade do tamanho
python3 animacao/produzir.py animacao/fichas/quanto-custa-celular-senado.json              # final
```

## Ficha nova de "Quanto custa?"
Copie `fichas/quanto-custa-celular-senado.json` e troque:
- `id` (igual ao nome do arquivo) e `titulo`;
- `dados`: `valor` em reais, `total` (1 a 600 unidades, uma por desenho na parede), `destaque` (quantas viram douradas), os rótulos,
  `salario_minimo` do ano e `objeto` (`celular` ou `conta`). A divisão pelo salário mínimo é feita pelo programa;
- `frases`: `fala` é o que a voz diz (números por extenso); `legenda` é o que aparece, cortada com `|`.
  **Não mude `ini` e `fim`**: são os tempos das cenas. A voz acelera até 30% para caber; se não couber, o programa diz qual frase encurtar;
- `fontes` (obrigatório) e `conferir_antes_de_publicar` (o programa repete a lista no fim).

## Voz
Com o segredo `GEMINI_API_KEY`, usa o Gemini (1 pedido por vídeo, da cota grátis). Sem ele, ou se falhar, usa o Kokoro,
que roda na própria máquina (licença Apache, uso comercial liberado).

## O que é conferido sozinho
Ficha válida, quadro 0 não preto, volume −14 LUFS, pico até −1 dBTP e duração. **Ouvir a voz e conferir os números nas fontes
continua sendo tarefa de gente** (`docs/checklist-publicacao.md`). A área segura da fábrica **não** é conferida
aqui: a legenda do motor fica a ~72% da altura (a regra é até 65%) e os títulos passam da margem direita. O loop do 9:16 não se aplica: estes vídeos terminam numa piada.

## Créditos e licença
Motor: **Histórias em código**, de LABS (github.com/paullabs/historias-em-codigo), numa versão fixa que `instalar.sh` baixa para
`cache/`. Permite vídeos monetizados e modificar com crédito; **não permite vender** o material (curso, modelo, skill, plugin).
Os arquivos de `formatos/` são adaptados desse material e seguem a mesma licença: `LICENCA-MOTOR.txt`.

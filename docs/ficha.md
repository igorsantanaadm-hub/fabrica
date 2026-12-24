# A ficha de produção (versão 1)

A ficha é o roteiro em formato que a máquina entende. Todo vídeo da fábrica nasce de uma ficha, de qualquer canal.
Quem escreve a ficha (a IA roteirista ou uma pessoa) diz **o que** aparece em cada cena; o motor decide **como** desenhar.
A mesma ficha gera o vídeo deitado (16:9, YouTube) e o em pé (9:16, Shorts/Reels/TikTok).

Exemplo completo: `canais/historia/pilotos/1808-teste.json`.

## Campos gerais

| Campo | O que é |
|---|---|
| `versao` | sempre `1` por enquanto |
| `id` | nome do vídeo, sem espaço (ex.: `H-1808-teste`) |
| `canal` | pasta do canal em `canais/` (ex.: `historia`): de lá vêm voz, cores, fontes e formatos |
| `titulo` | título de trabalho |
| `fontes` | de onde vêm os fatos (`texto`, `url`) |
| `cenas` | a lista de cenas, na ordem |

## Cada cena

| Campo | O que é |
|---|---|
| `id` | nome curto da cena (`c1`, `abertura`…) |
| `tipo` | qual cena do cardápio (lista abaixo) |
| `fala` | o que a voz diz. Números por extenso. **A duração da cena sai da fala** |
| `dados` | o que a cena mostra (muda conforme o tipo) |
| `min_segundos` | opcional: segura a cena por mais tempo que a fala. Se a cena ficar 4 s ou mais sem nada novo na tela, o motor avisa e põe um reflexo dourado (nenhum trecho pode ficar parado por 5 s) |
| `legenda` | opcional: `false` tira a legenda desta cena |
| `numero_ok` | opcional: explica por que um número ou data da tela não bate com a fala (ex.: `"1808 é o ano da chegada, tema do vídeo"`). Sem isso, o revisor barra: ano falado diferente do ano escrito, ou o número em destaque (ano do título, valor da cena `numero`) que a fala não diz |
| `permite_data` | opcional: `true` libera data recente nesta cena (só quando a data é parte da história). Sem isso, data de publicação, "edição", "hoje", dia/mês sem ano e ano recente na tela barram a ficha; na fala, dão aviso |

Palavra-chave `quando`: em vários tipos, um elemento aparece **no instante em que a voz diz aquela palavra**
(ex.: a cidade acende no mapa quando o narrador fala "Salvador").

**Fim do vídeo:** não existe tela final separada. A última cena segura no máximo ~1,5 s depois da última palavra
(mais que isso, a montagem avisa). No 9:16 o fim emenda no quadro de abertura, para o loop do Reels/TikTok/Shorts
recomeçar sem corte seco. Uma chamada curta (ex.: "Siga para a parte 2") pode aparecer dentro da última cena se o
canal configurar `chamada` no `canal.yml` (desligada por padrão).

## O cardápio de cenas (versão 1)

| Tipo | Mostra | `dados` |
|---|---|---|
| `titulo` | número/ano grande que entra letra a letra + título | `sobretitulo`, `titulo` |
| `texto` | uma frase na tela; cada palavra acende quando é dita | `texto`, `destaques` (palavras em dourado), `autor` (opcional) |
| `numero` | número que conta até o valor, com sublinhado desenhado | `valor`, `rotulo`, `prefixo`, `sufixo`, `quando` |
| `linha_do_tempo` | datas que aparecem em sequência numa linha | `eventos`: [{ `data`, `texto`, `quando` }] |
| `mapa` | mapa antigo, rota que se desenha e um barco que anda nela | `pontos`: [{ `nome`, `lon`, `lat`, `quando` }], `rota`: [[lon, lat]…], `rotulo` |
| `foto` | pintura ou foto com movimento de câmera e leve profundidade | `arquivo`, `credito`, `legenda`, `subtitulo`, `camera` (aproximar, afastar, esquerda, direita, panoramica), `foco` [x, y], `enquadramento` (cobrir, inteiro) |

- `foco` é o ponto de interesse da imagem (0 a 1 da esquerda para a direita e de cima para baixo): a câmera o mantém na tela.
- No vertical, uma pintura deitada vira panorâmica sozinha (a câmera passeia por ela).
- No horizontal, um retrato em pé aparece **inteiro, com moldura**, o nome (`legenda`) e o cargo (`subtitulo`) ao lado
  e a própria pintura desfocada ao fundo — para não cortar o rosto. `enquadramento` força um dos dois jeitos.
- Toda imagem do acervo do canal fica registrada em `canais/<canal>/acervo/acervo.json` (autor, data, licença, origem).

## Variações visuais em 3D (só no 9:16)
Sete cenas de abertura que servem para **qualquer canal**: a cara muda pelas cores e fontes do `canal.yml`.
Todas aceitam `titulo` (palavras entre `*asteriscos*` saem na cor de destaque) e `aviso` (letra pequena).

| Tipo | Mostra | `dados` |
|---|---|---|
| `painel` | painel de aeroporto que vira as letras | `antes` e `linhas` (3 linhas de até 9 letras), `destaque` (qual linha, começando do 0) |
| `domino` | fila de dominós que cai até a peça final | `etiquetas` (3 palavras), `fim` |
| `placar` | placar de LED do estádio, com bola | `linha1`, `casa`, `fora`, `gols`: [[segundo, casa, fora]…], `linha3` |
| `balanca` | balança que recebe blocos dos dois lados | `lado_a`, `lado_b`, `pesos` (`3` = equilibrada; `[1, 4]` = pende). **No E Você? é sempre equilibrada** |
| `mergulho` | descida da superfície ao fundo do mar, com contador | `numero`, `unidade`, `arquivo` (mascote), `quando` |
| `vitrine` | produto girando com etiqueta de preço | `preco_de`, `preco_por`, `arquivo` (foto sem fundo), `aviso`, `quando` (palavra em que o preço vira) |
| `astrolabio` | anéis de ouro e tambores que giram até o ano | `de`, `ano`, `quando` |

- Cada canal tem a sua lista em `canal.yml` → `visuais`. `escolherVisual` (em `motor/variacoes.js`) escolhe a próxima sem repetir a última.
- Ver sem voz e sem publicar: `node ferramentas/previa-visual.js todos` (fotos) ou com `--mp4` (vídeo). Sai em `saida/visuais/`.
- O 3D usa o Three.js (grátis, licença MIT) e só entra na página quando a ficha usa uma dessas cenas.

## Próximos tipos previstos
desenho à mão (Rough.js), personagem 2D falando, cena 3D simples, vídeo de banco, captura de tela, cena gerada por IA.

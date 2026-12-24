# Unir os motores: o plano (22/12/2026)

**Situação: proposta.** Nada aqui mexe nos robôs que estão no ar. Cada fase só começa com o "pode" do Igor.

## O problema, medido
O "motor" (voz, montagem, conferência, publicação) está copiado em cada robô, e cada cópia seguiu um caminho.
Uma correção feita em um não chega aos outros. Exemplo de 21 e 22/12, pelos avisos que os próprios robôs anotam na pauta
(`video.avisos_fabrica`):

| Robô | Vídeos recentes |
|---|---|
| Giro 60 (já recebeu a correção) | sem avisos |
| Varzeiro (ainda não recebeu) | os seis conferidos começam e terminam com a tela preta e têm imagem parada por 5,8 a 10,5 s |
| Sabia Não (ainda não recebeu) | os dois conferidos começam e terminam com a tela preta |
| E Você? (ainda não recebeu) | o vídeo comum começa e termina com a tela preta; a história desenhada saiu sem avisos |

Comparação linha a linha dos arquivos de Sabia Não, Giro 60, Varzeiro e E Você? (pasta `robo/`):

| Grupo | Arquivos | Semelhança entre as cópias |
|---|---|---|
| Iguais nos quatro | `fabrica`, `cotas`, `aviso`, `youtube` | 100% |
| Quase iguais | `seguidores`, `amostra_voz`, `comum`, `buffer`, `youtube_envio` | 90% a 100% |
| Mesma base, com diferenças | `video`, `voz`, `meta` | 80% a 100% |
| Próprios de cada canal | `visual`, `pautas`, `prompts`, `encomenda` | 2% a 68% |

Os três primeiros grupos podem virar um só. O último **deve continuar separado**: é a cara e o assunto de cada canal.

## O desenho
- **A `fabrica` é a casa do motor.** O robô continua dono de pautas, checagem, roteiro, Telegram e agenda.
- **O robô entrega uma ficha e recebe um MP4** já conferido. Ficha: `docs/ficha.md`.
- **Cada robô usa uma versão fixa do motor** (ex.: `motor-v1`), baixada pelo workflow. Uma mudança na fábrica não muda
  vídeo nenhum até o robô trocar o número. Para voltar atrás, é só pôr o número antigo.
- **O motor antigo fica de reserva** no robô: se o novo falhar, o vídeo sai pelo antigo e chega um aviso no Telegram.

## As fases
| Fase | O que muda | Risco | Pronto quando |
|---|---|---|---|
| 0. Arrumar a casa | Juntar na `main` o ramo `arquivo-vivo-kit` (kit visual, voz Gemini, acervo). Ele saiu da `main` antes das proteções de 18/12 e precisa ser conciliado com elas | nenhum para os robôs | testes dos dois lados passam juntos |
| 1. Peças iguais | `fabrica`, `cotas`, `aviso` e `youtube` passam a vir da fábrica | baixo: o código é o mesmo | um robô roda 3 dias sem diferença; depois os outros |
| 2. Som e montagem | `voz` e `video` viram um só, com as diferenças no `config.yml` | médio | o mesmo roteiro sai igual ou melhor nos dois motores |
| 3. Visual pela ficha | O Giro 60 manda a ficha e a fábrica desenha (o pacote `canais/giro60` já existe). Primeiro **em sombra**: o vídeo novo só vai para o Telegram | médio | Igor aprova uma semana de vídeos em sombra |
| 4. Os outros | Varzeiro, Sabia Não, E Você? e, por último, Jararaca | médio | um de cada vez, com a fase 3 repetida |

**Ficam de fora por enquanto:** as histórias desenhadas do E Você? (Python) e o 3D do Jararaca. Funcionam e são únicos.

## O que não deve esperar a união
A tela preta do Varzeiro, do Sabia Não e do E Você?, e os trechos parados do Varzeiro. A correção da tela preta é pequena
e já foi feita no Giro 60 (`robo/video.js`, `filtroImagem`).

## Decisões do Igor
1. **Fábrica privada (recomendado, igual à decisão de 11/12).** Público deixa à vista como os vídeos são feitos. A fábrica
   ainda não usa o GitHub Actions, então fechá-la não gasta minutos. Quando os robôs passarem a baixar o motor, cada um
   precisa de uma chave só de leitura, guardada no GitHub Secrets.
   Os robôs também estão públicos (em 22/12), com as instruções dadas à IA. Fechá-los **só depois** do render na Oracle:
   privado, o GitHub dá 2.000 minutos por mês para a conta toda, e só o Giro 60 usa cerca de 900 a 1.200.
2. **Qual robô testa a fase 1?** Sugestão: Giro 60.

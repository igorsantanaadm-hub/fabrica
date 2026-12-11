# Passagem: Content Factory (para continuar em outra conta)

Escrito em 08/12/2026. A outra conta **não vê** esta conversa nem a memória do Claude desta conta.
Tudo o que ela precisa saber está aqui e nos arquivos da pasta `fabrica`.

## Como usar
1. Abra o Claude Code na **mesma pasta** (`Documents\GitHub`), se for no mesmo PC: os arquivos já estão lá.
   Se for em outro PC: `git clone https://github.com/igorsantanaadm-hub/fabrica` (repositório público desde 08/12) e `npm install`.
   As imagens do acervo não vão para o Git: baixe de novo pelas origens em `acervo.json`.
2. Cole a mensagem do fim deste documento ("Mensagem para colar").

## 1. A ideia (o pedido original, "EXPANSÃO DO PROJETO — CONTENT FACTORY")
- Transformar os robôs que já existem numa **fábrica de conteúdo**: um **motor audiovisual central** e cada canal
  como um **pacote de configuração** em cima dele.
- Canais que já existem: Sabia Não, Giro 60, Varzeiro, E Você?, Jararaca e Fafito.
- Canais novos previstos: fofoca, música relaxante, coisas fofas, IA/tecnologia, brainrot, história, crimes e psicologia.
- Ordem pedida: diagnóstico → motor → testes audiovisuais → modelos de canal → distribuição.

## 2. O diagnóstico (08/12)
- O "motor" está copiado em 5 repositórios, cada cópia diferente. O repositório `motor` planejado nunca saiu.
- Os minutos grátis do GitHub Actions (2.000 por mês, somando os robôs) e o Buffer grátis (3 canais) não aguentam muitos canais novos.
- Audiência do Sabia Não: mediana de cerca de 38 visualizações no Instagram; YouTube e TikTok zerados na coleta.

## 3. Decisões do Igor
1. **Estratégia:** criar **UM canal novo** com as melhorias. Depois de validado, levar o que servir aos canais antigos
   e criar os próximos por etapas. Criar um canal tem de ficar **rápido**.
2. **Formatos:** cada canal pode ter visual e formato próprios.
3. **Obrigatório:** variedade real, contribuição criativa e formatos próprios. É a política do YouTube contra conteúdo em massa.
4. **Dinheiro:** **teto R$ 0** por enquanto. O cartão pode ser cadastrado só para plano grátis que exija.
5. **Máquinas:** o PC não tem placa de vídeo. A Oracle do Fafito nunca foi usada.
6. **Canais atuais:** continuam rodando durante a obra.
7. **Primeiro canal novo:** **História**.
8. **Vídeo feito por código:** HyperFrames + GSAP + FFmpeg. Vídeo gerado por IA, só quando houver dinheiro.
9. **Imagens:** só domínio público ou licença comercial, sempre com crédito. **Nunca um rosto de pessoa real feito por IA.**
10. **Formato do piloto "1808" aprovado** ("gostei do formato e da maneira que foi montado").
11. **Regra nova do revisor:** data ou número na tela tem de bater com a fala.
12. **Decisões de 11/12** (detalhes em `docs/historia-estado.md`): nome **Arquivo Vivo**; kit visual direção A + logo
    "etiqueta de acervo"; voz **Gemini TTS**; render na **Oracle** com repositório privado; imagens baixadas de novo pela
    origem a cada render; ritmo **1 Short por dia + 1 longo por semana**; trilha de época em domínio público + Kevin MacLeod;
    publicação no esquema do Sabia Não (Meta direto, YouTube e TikTok por um Buffer próprio); roteiro e revisão em 7 etapas.

## 4. O que já foi construído (pasta `fabrica`, no GitHub: igorsantanaadm-hub/fabrica, público)
- **Motor:** `motor/producao.js`, `motor/cenas.js`, `motor/mapa.js` e `motor/narrar.py`.
  - Recebe uma **ficha de produção** (`docs/ficha.md`) e devolve o MP4 em 16:9 e em 9:16.
  - A duração de cada cena sai da fala, e cada elemento aparece na palavra dita (campo `quando`).
- **Cenas prontas:** título, texto, número, linha do tempo, mapa com rota e foto/pintura com câmera.
  - Retrato em pé aparece inteiro, com moldura.
  - Pintura deitada vira panorâmica no vertical.
- **Pacote do canal:** `canais/<canal>/canal.yml` define voz, cores, fontes, formatos e legenda.
  - O canal também pode ter **cenas próprias** em `canais/<canal>/cenas.js`, sem mexer no motor.
- **Canal História:** tudo está em `docs/historia-estado.md` (decisões, próximo passo).
  - Piloto `canais/historia/pilotos/1808-piloto.json`: 92 s, 10 cenas, 5 pinturas de domínio público.
  - Os vídeos estão em `saida/H-1808-piloto/`.
- **Teste do Giro 60:** o giro de 03/12 foi refeito na fábrica (`canais/giro60/`).
  - As cenas novas são: abertura com a marca, notícia sobre foto real com licença, gráfico do dólar com dado do Banco Central,
    mapa do IBGE com zoom até a cidade, e encerramento.
  - O vídeo está em `saida/G261203-2-teste/`.
- **Como rodar:** `node motor/producao.js <ficha.json>`.
  - `--sem-render` só monta a página para olhar no navegador.
  - O render leva de 9 a 21 min no PC.
- **Lições técnicas:**
  - Nunca vários `fromTo` do GSAP na mesma propriedade: use um tween só, com keyframes.
  - O `seek` do GSAP não chama `onUpdate`: para cena "por relógio", use `modifiers`.
  - Com espaço no caminho do Windows, chame o HyperFrames pelo `node`, não pelo `.cmd`.

## 5. Em andamento (08/12)
- **Levar as cenas novas ao robô de verdade do Giro 60:** gráfico do Banco Central (dólar, Selic, IPCA), mapa do IBGE,
  faixa vermelha de transição, logo animado e botão "segue o canal".
  - O trabalho está na pasta `giro60-visual`, branch `visual-fabrica`. Ela é separada do `giro60`, que tem uma
    alteração não salva de outra sessão em `robo/metricas.js`.
  - **Feito e testado (08/12):** 94 testes passando, vídeo mudo filmado pelo próprio robô.
  - **Juntado na `main` em 08/12** (commit `a3556f1`), com autorização do Igor. Conferir o 1º giro que sair com gráfico ou mapa.

## 6. Próximos passos e decisões pendentes
- **Arquivo Vivo (canal de História):** a lista atualizada está em `docs/historia-estado.md` ("Falta").
  - Feito em 11/12: cenas do kit (vinheta, encerramento, plaquinha dos Shorts), cena muda, efeitos sonoros e o
    download automático do acervo (`motor/acervo.js`).
  - Feito em 11/12 (2ª parte): voz do Gemini no motor (`motor/voz.js`) + horário das palavras pelo faster-whisper
    (`motor/alinhar.py`); download do acervo testado de verdade (o Wikimedia só aceita miniaturas em tamanho-padrão).
  - **Decisão do Igor:** a voz do Gemini do canal, depois de ouvir amostras (precisa da chave GEMINI_API_KEY).
  - O Igor ainda vai criar as contas do canal.
- **Fábrica:**
  - Já está no GitHub (público: Actions sem limite de minutos). Falta montar o render na nuvem.
  - Onde guardar mídia.
  - Quais os próximos canais e em que ordem.
- **Giro 60:** terminar e testar a branch `visual-fabrica` e abrir o pull request.

## 7. Regras de trabalho com o Igor
- Pouca experiência com programação; constrói com IA. Explique em português simples antes de fazer.
- O código leva comentários em português.
- Pergunte antes de qualquer serviço, conta ou dependência nova, dizendo o custo e o limite grátis.
- Segredos só no GitHub Secrets; nunca em arquivo nem em log.
- Publicar só pelas APIs oficiais.
- Não mexa nos robôs antigos sem pedido.
- "Sabia Não" se escreve sem acento.

## Mensagem para colar
> Estou continuando um projeto começado em outra conta. Leia, nesta ordem: `fabrica/docs/passagem.md`,
> `fabrica/CLAUDE.md`, `fabrica/docs/ficha.md` e `fabrica/docs/historia-estado.md`. Depois me diga em poucas linhas
> onde paramos e qual é a próxima decisão minha. Não mude nada antes disso.

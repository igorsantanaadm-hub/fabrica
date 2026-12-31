# Arquivo Vivo (canal de História): o que já foi decidido e o que falta (atualizado em 11/12/2026)

Para continuar em outro chat: abra a pasta `fabrica` e peça "leia docs/historia-estado.md".
A pasta do canal continua `canais/historia/` (para não quebrar caminhos); o nome do canal é **Arquivo Vivo**.

## Decidido
1. História é o **primeiro canal novo** da fábrica. Os canais antigos continuam rodando sem mudança.
2. **Teto de gasto R$ 0** (cartão só para plano grátis que exija).
3. **Vídeo feito por código**: HyperFrames + GSAP + FFmpeg (sem vídeo de IA por enquanto). O PC não tem placa de vídeo.
4. Um vídeo nasce de uma **ficha de produção** (`docs/ficha.md`). A mesma ficha gera o **16:9 (YouTube)** e o **9:16 (Shorts/Reels/TikTok)**.
5. Imagens: **só domínio público ou licença comercial**, com crédito na tela e registro em `canais/historia/acervo/acervo.json`.
   Nunca rosto de pessoa real gerado por IA. Reconstituição por IA, se um dia houver, vem marcada na tela.
6. Retrato em pé no 16:9 aparece inteiro, com moldura e nome ao lado; pintura deitada no 9:16 vira panorâmica.
7. Formato do piloto **"1808" aprovado pelo Igor** ("gostei do formato e da maneira que foi montado").
8. Regra do revisor: **data ou número na tela tem de bater com a fala** (ou vir explicado).
   Já está no motor (`motor/revisor.js`, 18/12/2026): barra a ficha antes de narrar e pega o 1807/1808 dos dois pilotos.
   Para montar os pilotos até a correção: `--revisor-aviso`.
9. **Nome: Arquivo Vivo** (11/12). Frase: "Um documento da história do Brasil por dia."
10. **Kit visual (11/12):** direção A "arquivo nobre" (fundo escuro, pergaminho, dourado, vermelho-lacre, Playfair Display +
    Inter) com o **logo 3 "etiqueta de acervo"** (moldura dupla dourada, "ACERVO · Nº 001", "ARQUIVO" / "Vivo", lacre "AV").
    Cada vídeo é um **documento numerado** (Nº 001, 002…: campo `documento` da ficha). As peças:
    - vinheta de 2,5 s (só nos longos): moldura se desenha, nome entra, lacre bate com um **"toc" de carimbo** (som da marca).
      Quando ela é a 1ª cena, a moldura de fora e "ARQUIVO" já estão no quadro 0 (31/12: a capa não pode ser preta);
    - encerramento: "Segue o Arquivo Vivo" (no 16:9 com espaço para os quadros de fim de vídeo do YouTube);
    - Shorts: plaquinha "AV · DOCUMENTO Nº 001" no alto e legenda karaokê. Desde 31/12 ela fica dentro da área segura e as
      cenas começam 70 px abaixo dela;
    - miniatura: ano grande em dourado + frase de até 6 palavras + rosto ou documento à direita + placa "AV · nº";
    - foto de perfil: a placa "AV" em miniatura; banner com anos ao fundo e o logo na área segura.
    Desenhos de referência: página "Arquivo Vivo — três direções de kit visual" (artifact privado do Igor no claude.ai).
11. **Voz: Gemini TTS** (11/12), ligada no motor (`motor/voz.js`). Igual ao Giro 60: poucos pedidos por vídeo (até ~2.500
    letras cada, porque a cota grátis é pequena), áudio cortado nos silêncios entre as cenas. O horário de cada palavra
    vem do **faster-whisper** (`motor/alinhar.py`, licença MIT, grátis, roda no processador; decisão do Igor 11/12).
12. **Render: na Oracle** (11/12), com o repositório **privado** e um "runner" do GitHub instalado na máquina da Oracle
    (não gasta os 2.000 minutos grátis do Actions). Plano B: repositório público + Actions grátis.
    ⚠️ **Rever (31/12):** desde 25/12 os robôs baixam `robos/` daqui; fechar o repositório sem dar a eles uma chave de
    leitura faz todos pararem. → **decisão do Igor**
13. **Imagens do acervo: opção A** (11/12). Não vão para o Git; o motor baixa de novo o que faltar pela origem do
    `acervo.json` (`motor/acervo.js`, hoje só Wikimedia Commons).
14. **Ritmo (ideia inicial, 11/12): 1 Short por dia + 1 vídeo longo por semana**, um alimentando o outro: o longo da semana
    é o "documento" (8 a 12 min); os 7 Shorts são capítulos dele, **refeitos para o vertical** (não recortes), cada um com
    abertura própria e "documento completo no canal"; o Short que for melhor indica o próximo longo.
15. **Trilha (11/12):** música de época em domínio público (gravação CC0: Musopen, Wikimedia Commons; ex.: José Maurício
    Nunes Garcia no 1808), registrada no acervo como as imagens; Kevin MacLeod (CC BY, crédito na descrição) para tensão.
    Sem Pixabay (reclamações de direito autoral no YouTube) e sem música de IA dos planos grátis.
16. **Publicação no esquema do Sabia Não (11/12):** aprovação no Telegram; Instagram e Facebook direto pela API da Meta
    (token da Meta); YouTube e TikTok por uma **conta Buffer própria** do canal (grátis).
17. **Roteiro e revisão em etapas (11/12):** (1) pesquisa → lista de fatos numerados com fonte; (2) roteirista escreve só
    com a lista, cada frase aponta o fato; (3) checagem por código (data/número da tela na fala, licença de toda imagem,
    duração, números por extenso, variedade de cenas); (4) revisor IA separado confere frase a frase contra a fonte;
    (5) rascunho transcrito para conferir a pronúncia; (6) aprovação do Igor no Telegram (depois, o revisor pode aprovar
    sozinho, como no Sabia Não); (7) cada erro achado vira regra nova da checagem.

## Já existe
- Motor (`motor/`) com 6 cenas: título, texto, número, linha do tempo, mapa com rota, foto/pintura.
- Cenas do canal (`canais/historia/cenas.js`, 11/12): `abertura` (vinheta) e `encerramento`, mais a plaquinha dos Shorts.
  Teste sem voz: `node motor/producao.js canais/historia/pilotos/kit-teste.json --sem-render`.
- O motor agora aceita **cena muda** (sem fala, com `min_segundos`) e **efeitos sonoros** feitos na hora pelo FFmpeg.
- Piloto `canais/historia/pilotos/1808-piloto.json` (92 s, 10 cenas), renderizado nos dois formatos em `saida/H-1808-piloto/`
  (feito antes do kit: ainda sem vinheta, encerramento e número de documento).
- 5 pinturas de domínio público registradas no acervo.
- **31/12/2026:** este ramo foi conciliado com as proteções de 18/12 (quadro 0, fim, movimento, área segura, volume, revisor).
  Testes em `motor/testes/arquivo-vivo.test.js`. O piloto 1808 com o kit foi montado com a voz de teste e passou na
  conferência do projeto; o render completo dele, com a voz do Gemini, ainda não foi feito.
- No Short, o encerramento mudo deixa o fim longo (o motor avisa): usar 1,5 s ou menos, ou nenhum. Os 8 s são para o 16:9.

## Falta (próximos passos, em ordem)
1. **Testar o Gemini de verdade** (precisa da chave GEMINI_API_KEY, que não fica no código) e **escolher a voz**:
   hoje está "Charon" provisória, a mesma do Giro 60. → **decisão do Igor depois de ouvir amostras**.
   Testado em 11/12 só com áudio simulado (espeak): corte por cena e horário das palavras funcionaram.
2. **Corrigir o erro 1807/1808** no piloto (a fala diz "novembro de 1807", a tela mostra "1808") e pôr o kit no piloto.
3. **Contas do canal** (o Igor cria): e-mail próprio → YouTube → página do Facebook + Instagram profissional (ligados) →
   TikTok → Buffer novo → chave do Gemini em projeto separado do Giro → robô do Telegram. Mesmo @ em todas
   (@arquivovivo; reservas @arquivovivo.br ou @arquivovivohistoria).
4. **Oracle:** criar a máquina grátis ARM (4 núcleos, 24 GB), instalar Node, Python (`requirements.txt`), FFmpeg, Chromium e o runner do GitHub;
   testar se o HyperFrames roda em ARM. Depois deixar o repositório privado.
5. **Fontes exatas** do piloto (trocar as páginas gerais do Arquivo Nacional e da Biblioteca Nacional).
6. **Trilha de verdade** no motor (hoje é o acorde do FFmpeg): baixar as gravações CC0 e registrar no acervo.
7. Roteirista, revisor e publicação, nas etapas do item 17.

## A próxima decisão
A voz do Gemini do canal (item 1 de "Falta"), depois de ouvir amostras.

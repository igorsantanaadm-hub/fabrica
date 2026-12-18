# Canal de História: o que já foi decidido e o que falta (08/12/2026)

Para continuar em outro chat: abra a pasta `fabrica` e peça "leia docs/historia-estado.md".

## Decidido
1. História é o **primeiro canal novo** da fábrica. Os canais antigos continuam rodando sem mudança.
2. **Teto de gasto R$ 0** (cartão só para plano grátis que exija).
3. **Vídeo feito por código**: HyperFrames + GSAP + FFmpeg (sem vídeo de IA por enquanto). O PC não tem placa de vídeo.
4. Um vídeo nasce de uma **ficha de produção** (`docs/ficha.md`). A mesma ficha gera o **16:9 (YouTube)** e o **9:16 (Shorts/Reels/TikTok)**.
5. Visual: fundo escuro, pergaminho, dourado e vermelho-lacre, fontes Playfair Display + Inter (`canais/historia/canal.yml`).
   Legenda em linha no 16:9 e karaokê no 9:16.
6. Imagens: **só domínio público ou licença comercial**, com crédito na tela e registro em `canais/historia/acervo/acervo.json`.
   Nunca rosto de pessoa real gerado por IA. Reconstituição por IA, se um dia houver, vem marcada na tela.
7. Retrato em pé no 16:9 aparece inteiro, com moldura e nome ao lado; pintura deitada no 9:16 vira panorâmica.
8. Formato do piloto **"1808" aprovado pelo Igor** ("gostei do formato e da maneira que foi montado").
9. Regra nova do revisor: **data ou número na tela tem de bater com a fala** (ou vir explicado).
   Já está no motor (`motor/revisor.js`, 18/12/2026): barra a ficha antes de narrar e pega o 1807/1808 dos dois pilotos.
   Para montar os pilotos até a correção: `--revisor-aviso`.

## Já existe
- Motor (`motor/`) com 6 cenas: título, texto, número, linha do tempo, mapa com rota, foto/pintura.
- Piloto `canais/historia/pilotos/1808-piloto.json` (92 s, 10 cenas), renderizado nos dois formatos em `saida/H-1808-piloto/`.
- 5 pinturas de domínio público baixadas, com licença registrada.

## Falta antes de publicar (próximos passos, em ordem)
1. **Corrigir o erro 1807/1808** no piloto: a fala diz "novembro de 1807" e a tela mostra "1808".
   Proposta: tela "1807–1808" ou abrir a fala com o ano mostrado. (Igor pediu para não recriar ainda.)
2. **Decidir a voz**: a Edge é só para teste (termos não liberam uso comercial). Opções grátis: Kokoro (local, licença
   Apache) ou Gemini TTS (o mesmo do Giro). → **decisão do Igor**
3. **Nome do canal** (hoje "História (nome provisório)"). → **decisão do Igor**
4. **Fontes exatas**: trocar as páginas gerais do Arquivo Nacional e da Biblioteca Nacional pelas páginas da matéria.
5. **Trilha de verdade** (hoje é um acorde gerado pelo FFmpeg): banco grátis com licença comercial.
6. **Render na nuvem**: repo público no GitHub (minutos ilimitados, como o Jararaca). No PC leva 12 a 21 min por vídeo.
7. Depois: roteirista automático (pautas de história), revisor com a regra de datas, publicação.

## A próxima decisão
Voz e nome do canal (itens 2 e 3). Com eles, dá para corrigir o 1808 e fazer o primeiro vídeo publicável.

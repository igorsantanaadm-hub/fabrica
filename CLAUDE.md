# CLAUDE.md — Fábrica de conteúdo (protótipo)

## O que é
O motor audiovisual compartilhado: recebe uma **ficha de produção** (`docs/ficha.md`) e devolve o vídeo pronto,
em 16:9 e 9:16, sem refazer nada à mão. Cada canal é um **pacote** em `canais/<id>/` (voz, cores, fontes, formatos,
regras); o motor (`motor/`) não conhece nenhum canal. Começou em 08/12/2026 com o canal de História.
Os robôs antigos (Sabia Não, Giro60, Varzeiro, E Você?, Jararaca) continuam nos repos deles; o que der certo aqui
é levado para lá depois, se valer a pena.

## Quem é o dono
Igor: pouca experiência com programação, constrói com IA. Explique em português simples antes de fazer, código
comentado em português, e pergunte antes de qualquer serviço, conta ou dependência nova (dizendo custo e limite grátis).

## Regras
1. **Teto de gasto: R$ 0** por enquanto (cartão pode ser cadastrado só para plano grátis que exija).
2. **Vídeo por código** (HyperFrames + GSAP + FFmpeg). Vídeo gerado por IA só quando houver crédito ou orçamento.
3. **MP4 e mídia pesada nunca no Git** (`saida/` e `cache/` estão no .gitignore).
4. Todo recurso de terceiros com origem e licença anotadas na ficha (`credito`); imagem histórica só em domínio
   público ou licença que permita uso comercial.
5. Variedade real, contribuição criativa e formatos próprios são pauta de todo canal (política do YouTube contra
   conteúdo produzido em massa).
6. Segredos só no GitHub Secrets, nunca em arquivo.

## Como rodar
`node motor/producao.js canais/historia/pilotos/1808-teste.json` → `saida/<id>/<id>-16x9.mp4` e `-9x16.mp4`.
`--sem-render` só monta o HTML (para olhar no navegador); `--rascunho` renderiza rápido em qualidade baixa.
Imagens do acervo não ficam no Git: antes de montar, o motor baixa o que faltar pela origem do `acervo.json`
(`motor/acervo.js`; sozinho: `node motor/acervo.js --canal historia`).
Kit visual do Arquivo Vivo sem voz: `node motor/producao.js canais/historia/pilotos/kit-teste.json --sem-render`.
Precisa de Node 22+, FFmpeg e Python com `pip install -r requirements.txt` (faster-whisper e edge-tts).
Voz: com a chave `GEMINI_API_KEY` no ambiente, narra com o Gemini TTS (`motor/voz.js`) e descobre o horário de cada
palavra com o faster-whisper (`motor/alinhar.py`; o modelo de ~460 MB é baixado na primeira vez). Sem a chave, usa
a voz de teste do Edge, que não pode ir para publicação.

# CLAUDE.md — Fábrica de conteúdo (protótipo)

## O que é
O motor audiovisual compartilhado: recebe uma **ficha de produção** (`docs/ficha.md`) e devolve o vídeo pronto,
em 16:9 e 9:16, sem refazer nada à mão. Cada canal é um **pacote** em `canais/<id>/` (voz, cores, fontes, formatos,
regras); o motor (`motor/`) não conhece nenhum canal. Começou em 08/12/2026 com o canal de História.
Os robôs antigos (Sabia Não, Giro60, Varzeiro, E Você?, Jararaca) continuam nos repos deles; o que der certo aqui
é levado para lá depois, se valer a pena.

**Peças dos robôs (`robos/`, 25/12/2026):** código igual que saiu de Giro 60, VARzeiro, E Você? e Sabia Não. Cada robô baixa
esta pasta pelo npm, presa a um commit. Leia `robos/README.md` antes de mexer, e não feche o repositório: os robôs param.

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
Antes de narrar, o revisor (`motor/revisor.js`) confere se número e data da tela batem com a fala; `--revisor-aviso`
deixa montar mesmo com erro dele (só para teste, ex.: os pilotos do 1808 enquanto o 1807/1808 não é corrigido).
A conferência automática (`motor/conferir.js`) checa o projeto antes do render (nenhum texto fora da área segura do 9:16,
definida em `motor/cenas.js` → `AREA_SEGURA`; nenhum trecho parado por 5 s ou mais) e o vídeo pronto (quadro 0 e último
quadro não são pretos; no 9:16 o último quadro é igual ao primeiro, para o loop não ter corte seco; volume em −14 LUFS ±1 e pico até
−1 dBTP, medidos com `ebur128`), e salva a capa
em `saida/<id>/<id>-<formato>-quadro0.png`. Testes: `npm test`. Antes de publicar: `docs/checklist-publicacao.md`.
Imagens do acervo não ficam no Git: antes de montar, o motor baixa o que faltar pela origem do `acervo.json`
(`motor/acervo.js`; sozinho: `node motor/acervo.js --canal historia`).
Kit visual do Arquivo Vivo sem voz: `node motor/producao.js canais/historia/pilotos/kit-teste.json --sem-render`.
Precisa de Node 22+, FFmpeg e Python com `pip install -r requirements.txt` (faster-whisper e edge-tts).
Voz: com a chave `GEMINI_API_KEY` no ambiente, narra com o Gemini TTS (`motor/voz.js`) e descobre o horário de cada
palavra com o faster-whisper (`motor/alinhar.py`; o modelo de ~460 MB é baixado na primeira vez). Sem a chave, usa
a voz de teste do Edge, que não pode ir para publicação.

## Vídeos animados (`animacao/`, 24/12/2026)
Bonecos 2D em cenário 3D, por código (motor "Histórias em código", C++), com narração automática (Gemini ou Kokoro). Leia `animacao/README.md`.
`python3 animacao/produzir.py animacao/fichas/<ficha>.json` (`--provas`, `--rascunho`) ou, no GitHub, Actions → "Vídeo animado".
Formatos: `quanto-custa` (vídeo novo = só ficha nova) e `imposto-da-barba` (cada história tem cenas próprias).
Testes: `python3 -m unittest discover animacao/testes`. O motor não pode ser vendido nem perder o crédito (`animacao/LICENCA-MOTOR.txt`).

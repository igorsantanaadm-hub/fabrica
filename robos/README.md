# Peças dos robôs

Código que era copiado em cada robô (Giro 60, VARzeiro, E Você? e Sabia Não) e agora mora **só aqui**.
É a fase 1 da união dos motores ("peças iguais"), de 25/12/2026.

| Peça | O que faz |
|---|---|
| `fabrica.js` | mede o MP4 pronto: tela preta, imagem parada, volume |
| `conserto.js` | arruma o MP4 (tela preta, imagem parada, volume) e diz o que ainda pede para refazer |
| `aprender.js` | resume, sem IA, o que rendeu mais e menos no canal, para a triagem e o roteiro |
| `cortes.js` | tira do vídeo longo os capítulos que viram vídeo curto em pé |
| `cotas.js` | anota o uso das cotas grátis em `dados/cotas.json` do robô |
| `aviso.js` | avisa no Telegram quando um passo do workflow falha |
| `youtube.js` | lê os números dos vídeos direto do YouTube |
| `efeitos.js` | som suave nas trocas de cena, feito por fórmula; cala em assunto sério (nasce desligado: `config.yml → efeitos_sonoros`) |
| `estilos.js`, `estilos-desenho.js` | rodízio dos estilos visuais e o desenho |
| `encena/`, `papel3d/` | cenas criadas da fala (bonecos, palco, peças 3D) e o mundo de papel |

## Como o robô usa
- No `package.json` do robô: `"fabrica": "github:igorsantanaadm-hub/fabrica#<commit>"`. O `npm ci` de todo workflow já baixa.
- `robo/cotas.js`, `robo/estilos.js` etc. continuam existindo no robô, mas só com uma ligação para cá.
- O que é de cada canal (`comum.js`, `seguidores.js`, `config.yml`) fica no robô, que entrega à peça quando precisa.

## Como mudar uma peça
1. Mude aqui, rode `npm test` e junte na `main`. **Nenhum robô muda ainda**: cada um está preso a um commit.
2. Num robô: `npm install github:igorsantanaadm-hub/fabrica#<commit novo>`, `npm test`, e PR.
3. Deu certo? Repita nos outros. **Para voltar atrás**, é o mesmo comando com o commit antigo.

## Cuidados
- **Não feche este repositório (privado) sem antes dar uma chave de leitura aos robôs:** o `npm ci` falha e eles param.
- Dependência nova da fábrica vai em `devDependencies`, senão todos os robôs passam a instalar também.
- Não apague commit que algum robô usa (não force push na `main`).
- O Jararaca ainda usa as cópias dele. O vídeo longo (`robo/longo/`) também continua nos robôs.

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
| `voz.js` | narra com o Gemini (outros modelos do Gemini e, por fim, o Kokoro de reserva) e corta o áudio nas pausas |
| `busca.js` | buscas grátis de reserva (Parallel, You.com e Firecrawl) para quando a Tavily falha |
| `groq.js` | IA de texto reserva (Groq, grátis) para quando o Gemini falha de vez; só entra com o segredo `GROQ_API_KEY` e `groq_modelo` no config |
| `video.js` | monta o MP4: telas, narração, trilha e volume |
| `meta.js` | publica no Instagram e no Facebook |
| `buffer.js` | agenda no TikTok (e no YouTube, de reserva) e guarda o vídeo num link público |
| `youtube_envio.js` | sobe o vídeo direto no YouTube, com a trava do canal certo |
| `estilos.js`, `estilos-desenho.js` | rodízio dos estilos visuais e o desenho |
| `encena/`, `papel3d/` | cenas criadas da fala (bonecos, palco, peças 3D) e o mundo de papel |

## Como o robô usa
- No `package.json` do robô: `"fabrica": "github:igorsantanaadm-hub/fabrica#<commit>"`. O `npm ci` de todo workflow já baixa.
- `robo/cotas.js`, `robo/estilos.js` etc. continuam existindo no robô, mas só com uma ligação para cá.
- O que é de cada canal (`comum.js`, `seguidores.js`, `config.yml`) fica no robô, que entrega à peça quando precisa.

## Fase 2: voz, montagem e publicação (31/12/2026)
As cinco últimas peças saíram do Giro 60, sem mudar a lógica. **Só o Giro 60 usa por enquanto** (teste de 3 dias: 31/12 a 02/01).
O que é do canal (nome, segredos, categoria, estilo da voz, legenda) vem na ligação do robô: veja `robo/{voz,video,meta,buffer,youtube_envio}.js` dele.
Já têm também o que só um canal usa. Quem não pede, não muda:
- **E Você?:** duas vozes no debate, voz acelerada, corte de silêncio e o formato dos modelos novos do Gemini (`voz`); `duracao_folga_seg` (`video`); nome da conta com ou sem @ (`buffer`).
- **Sabia Não:** `quadros` contados, `montarDeQuadros` e `agenda_min_seg` (`video`); `planoB: 'facebook'` (`meta`); `youtubeExtra` e `tituloPadrao` (`buffer`).
**Ordem para ligar:** Giro 60 (feito), VARzeiro, E Você?, Sabia Não. Um por vez, 3 dias de teste em cada um.

## Como mudar uma peça
1. Mude aqui, rode `npm test` e junte na `main`. **Nenhum robô muda ainda**: cada um está preso a um commit.
2. Num robô: `npm install github:igorsantanaadm-hub/fabrica#<commit novo>`, `npm test`, e PR.
3. Deu certo? Repita nos outros. **Para voltar atrás**, é o mesmo comando com o commit antigo.

## Cuidados
- **Não feche este repositório (privado) sem antes dar uma chave de leitura aos robôs:** o `npm ci` falha e eles param.
- Dependência nova da fábrica vai em `devDependencies`, senão todos os robôs passam a instalar também.
- Não apague commit que algum robô usa (não force push na `main`).
- O Jararaca ainda usa as cópias dele. O vídeo longo (`robo/longo/`) também continua nos robôs.

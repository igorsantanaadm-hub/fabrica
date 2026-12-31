# Checklist de publicação (todo vídeo, todo canal)

Conferir antes de publicar. O que tem ✅ **automático** o motor confere sozinho: se falhar, o comando termina com
erro e a linha aparece com ❌ na saída. O que tem 👁 **olho** ainda depende de você.

Origem: auditoria de 12/12/2026 (31 vídeos do Giro 60, E Você? e VARzeiro assistidos quadro a quadro).

## 1. A saída do motor
- [ ] ✅ O comando `node motor/producao.js <ficha>` terminou **sem nenhum ❌** e sem `--revisor-aviso`.
- [ ] 👁 Li os ⚠️ (avisos) da montagem e decidi cada um (cena parada, ano não falado, "hoje" na fala, tela final longa).

## 2. Quadro 0 (a capa antes do play)
- [ ] ✅ Não é preto, nos dois formatos.
- [ ] 👁 Abri `saida/<id>/<id>-16x9-quadro0.png` e `-9x16-quadro0.png`: mostra o título ou o gancho e dá vontade de clicar.

## 3. Área segura do 9:16
- [ ] ✅ Nenhum texto (legenda, crédito, número, data) fora da área segura (15% a 65% da altura, fora da coluna de
      botões da direita).
- [ ] 👁 Em cenas próprias de canal (ex.: Giro 60), olhei o 9:16 no celular uma vez.

## 4. Movimento
- [ ] ✅ Nenhum trecho de 5 s ou mais sem mudança visível.
- [ ] 👁 Se o motor pôs reflexo dourado (aviso na montagem), vi se a cena não ficaria melhor dividida.

## 5. Fim do vídeo
- [ ] ✅ Último quadro não é preto; no 9:16 é igual ao primeiro (loop sem corte seco).
- [ ] ✅/👁 Tela final de no máximo ~1,5 s depois da última palavra (a montagem avisa se passar).

## 6. Volume
- [ ] ✅ −14 LUFS (±1) e pico até −1 dBTP nos dois formatos, medidos no MP4 pronto.
- [ ] 👁 Ouvi o começo e o fim com fone: a trilha não cobre a voz.

## 7. Datas e números
- [ ] ✅ Nenhuma data de publicação, "edição", "hoje" ou ano recente escrito na tela.
- [ ] ✅ Número e data da tela batem com a fala (revisor); cada `numero_ok` da ficha tem um motivo de verdade.
- [ ] 👁 Cada número e data confere com a fonte da ficha (`fontes`, página exata, não a página geral do site).

## 8. Imagens: licença e crédito
- [ ] 👁 Cada imagem usada está em `canais/<canal>/acervo/acervo.json` com autor, data, **licença** e **origem**.
- [ ] 👁 Licença é domínio público ou permite uso comercial (nada de "uso não comercial", "editorial" ou sem licença).
- [ ] 👁 O `credito` da ficha aparece na tela e bate com o acervo (autor e licença).
- [ ] 👁 Nenhum rosto de pessoa real feito por IA; reconstituição por IA, se houver, marcada na tela.

## 9. Voz e trilha
- [ ] 👁 A voz tem licença para uso comercial (a voz Edge do protótipo **não** serve para publicar).
- [ ] 👁 A trilha tem origem e licença anotadas.

## 10. Política do YouTube (conteúdo em massa)
- [ ] 👁 O vídeo tem contribuição própria (roteiro, recorte, formato), não é só texto lido sobre imagens.

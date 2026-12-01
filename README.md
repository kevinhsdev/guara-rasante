<div align="center">

# Guará Rasante

**O esportivo elétrico desenhado pela luz.**

Site de apresentação de um carro que não existe, de uma marca que não existe,<br>
feito pela Apolo Studio para testar até onde vai um site com 3D ao vivo no navegador.

[**Ver ao vivo →**](https://kevinhsdev.github.io/guara-rasante/)

![three.js](https://img.shields.io/badge/three.js-0.187-0a1416?style=flat-square&logo=threedotjs&logoColor=ede6da)
![Vite](https://img.shields.io/badge/Vite-8-0a1416?style=flat-square&logo=vite&logoColor=ede6da)
![Lenis](https://img.shields.io/badge/Lenis-1.3-0a1416?style=flat-square)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-ff6a3d?style=flat-square)

</div>

> [!NOTE]
> A **Guará**, o **Rasante**, os preços, as medidas e os números de desempenho são inventados. O site avisa isso no hero, no formulário e no rodapé, e está marcado como `noindex`.

---

## A ideia em uma frase

O carro fica num estúdio escuro e **só aparece onde passa uma lâmina de luz**. No hero, o cursor segura a lâmina. Rolando a página, ela percorre o carro de ponta a ponta, repinta a lataria quando você troca de cor e, num capítulo, vira um plano de corte que abre o carro em raio-x.

Não há vídeo nem foto de cena. Tudo o que se move é geometria e shader rodando ao vivo.

## O percurso

O palco é um bloco preso à tela, com 10,8 telas de rolagem. Cada capítulo tem um enquadramento de câmera próprio:

| | Capítulo | O que acontece |
|---|---|---|
| 00 | **Hero** | Carro em 3/4 de frente. A lâmina segue o cursor (no celular, varre sozinha). |
| 01 | **Linha** | Perfil puro. Rolar é passar a luz da ponta à cauda, e as cotas de comprimento, altura e entre-eixos saem projetadas do próprio 3D. |
| 02 | **Vento** | Túnel com grade no chão e filetes de ar que contornam o teto do modelo. As rodas giram. |
| 03 | **Força** | Câmera baixa na traseira, lanterna acesa com bloom e os números contando. |
| 04 | **Por dentro** | A lâmina vira plano de corte: a lataria vira fantasma e aparecem a bateria no assoalho, os dois motores com bobinas de cobre e os cabos laranja de alta tensão. Pinos numerados ficam presos às peças enquanto a câmera se move. |
| 05 | **Cor** | Quatro cores. A tinta nova entra exatamente onde a lâmina passa, como uma frente de onda. |
| 06 | **Reserva** | Uma placa de chassi de alumínio escovado que se grava letra a letra enquanto você digita o nome e a cidade. No envio, a luz varre a placa e ela leva o carimbo "Reservado". |
| | **Rodapé** | O nome GUARÁ em contorno, aceso por uma lâmina que segue o cursor. |

## Como foi feito

<details open>
<summary><b>O carro</b></summary>

<br>

- **Modelo gerado na Tripo** (via Higgsfield, texto para 3D com textura, 5 créditos). O bruto tinha 1,4 milhão de triângulos e 41,6 MB; o `gltf-transform` reduziu para **227 mil triângulos em 1,6 MB** (meshopt e textura WebP de 2048 px). O celular recebe uma versão de 126 mil triângulos (1,06 MB).
- **A textura vira máscara.** Ela veio prata e preta, com luz já "pintada". O shader usa só a separação claro e escuro: o claro vira pintura de cor uniforme, com flocos metálicos sob verniz; o escuro vira vidro acima da linha das janelas e plástico abaixo. Nas rodas, o claro é aro de metal escovado e o escuro é pneu fosco.
- **Rodas que giram.** O modelo veio com as rodas grudadas na carroceria. No carregamento, os triângulos dentro do raio de cada roda viram quatro peças com o eixo na origem.
- **Faróis e lanterna** são tubos assentados na superfície real do modelo, achados por varredura dos vértices.
- **Reserva em código.** Enquanto o modelo baixa, ou se ele falhar, fica um carro paramétrico desenhado em matemática pura (`src/gl/forma.js`).

</details>

<details open>
<summary><b>A luz</b></summary>

<br>

- **Lâmina:** duas `RectAreaLight` (uma deitada por cima, outra em pé do lado da câmera) que andam juntas no eixo do carro.
- **Estúdio de reflexos:** uma cena de softboxes compridas no escuro, convertida em mapa de ambiente (PMREM). É o que desenha as linhas de luz que correm pela lataria.
- **Chão encerado:** uma cópia do carro de cabeça para baixo, com material barato, sob o chão translúcido. Um espelho de verdade (`Reflector`) custava 1 segundo por quadro numa placa de vídeo integrada; este custa um desenho a mais.
- **Bloom** só no que passa de 1: faróis, lanterna, barramentos da bateria e a linha do corte.
- **Qualidade adaptativa:** se os quadros passam de 24 ms por uns 3 segundos, o site baixa a resolução; se continuar pesado, desliga o reflexo do chão e depois o bloom.

</details>

<details>
<summary><b>O movimento</b></summary>

<br>

- **Roteiro de câmera como função pura.** `pose(p)` (`src/roteiro.js`) recebe o progresso da rolagem, de 0 a 1, e devolve câmera, alvo, enquadramento, posição da lâmina, plano de corte, vento e lanterna. Rolar rápido, voltar ou pular por âncora sempre dá o quadro certo. Está coberta por testes.
- **Texto por marco, câmera pela rolagem.** Os títulos entram por máscara quando o capítulo começa, nunca arrastados pelo scroll.
- **Três curvas para o site inteiro:** entrada `cubic-bezier(.16,1,.3,1)`, troca `(.65,0,.35,1)`, saída `(.7,0,.84,0)`.
- **Rolagem suave com Lenis**, com freio na roda do mouse.

</details>

<details>
<summary><b>Direção de arte</b></summary>

<br>

| Papel | Cor |
|---|---|
| Noite de mangue (fundo) | `#0a1416` |
| Tinta (texto) | `#ede6da` |
| Areia | `#e9e2d6` |
| Coral do guará, **só como luz** (CTA, foco, filetes, linha do corte) | `#ff6a3d` |

- **Tipografia:** Archivo Variable no eixo de largura (títulos em peso 270, largura 110 a 116%) com IBM Plex Mono nos rótulos e números.
- **Contra a cópia:** os sites de carro de referência usam carro sujo que fica limpo, íris no farol, HUD em halftone e giro com palavra gigante. Este não usa nenhum desses. A assinatura é a luz de estúdio, a paleta é verde-petróleo e areia (nada de preto, branco e vermelho) e a tipografia é larga e leve.

</details>

<details>
<summary><b>Acessibilidade e celular</b></summary>

<br>

- Com **movimento reduzido** ou **sem WebGL**, a página vira um fluxo normal: um quadro parado do carro ao fundo e todo o texto visível. O three vai num pedaço separado do código; se não carregar, o site segue no modo parado.
- No celular entram o modelo leve, sem reflexo de chão e sem bloom, com a câmera recuada para o carro caber em tela em pé.
- Navegação por teclado com foco visível, seletor de cor como `radiogroup` com setas, menu do celular que fecha com Esc e formulário com mensagens de erro anunciadas.

</details>

## Rodar localmente

Precisa de Node 18 ou mais novo.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # forma do carro e roteiro da câmera
npm run build    # gera dist/, estático, roda em subpasta
npm run preview  # serve o dist/ localmente
```

O site no ar é o `dist/` publicado no branch `gh-pages` (GitHub Pages servindo o branch). Para atualizar: `npm run build` e enviar o `dist/` para esse branch.

## Estrutura

```
index.html              página e textos
src/main.js             carregamento, laço do palco, capítulos, pinos, cor, placa, nav
src/roteiro.js          pose(p) e capitulo(p): o roteiro da câmera
src/estilo.css          tokens, layout, estados e versão parada
src/gl/cena.js          renderer, lâmina, estúdio de reflexos, chão, vento, bloom
src/gl/carro.js         materiais do modelo, rodas, faróis, raio-x e mecânica interna
src/gl/forma.js         o carro paramétrico de reserva (matemática pura, sem three)
src/motion/rolagem.js   Lenis com freio na roda do mouse
public/rasante*.glb     o modelo, completo e leve
tests/                  node:test
```

## Peso

| Arquivo | Tamanho |
|---|---|
| HTML, CSS e JS do texto | ~60 kB |
| three.js e a cena (carregados à parte) | 945 kB (cerca de 290 kB com gzip) |
| Modelo completo / leve | 1,6 MB / 1,06 MB |

## Pendências conhecidas

- As rodas foram separadas por geometria, então um pedaço do para-lama rente ao pneu pode girar junto.
- O capô tem uma área escura que veio da textura gerada e ficou como entrada de ar.
- Numa placa de vídeo integrada, a qualidade cheia roda perto de 17 quadros por segundo antes de a qualidade adaptativa descer.

## Créditos

Direção, design e código: **Apolo Studio**. Modelo 3D gerado na Tripo. Fontes Archivo e IBM Plex Mono (OFL). Código sob licença [MIT](LICENSE).

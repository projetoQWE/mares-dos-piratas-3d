# Mares dos Piratas 3D — Etapa 1

Jogo 3D de aventura naval que roda no navegador (Edge, Chrome, Firefox, Safari recentes), no computador e no celular.
Você comanda o **Navio Fantasma** a partir do **Porto Bruma**, ao pôr do sol.

## Instalar como app (celular e computador)

Veja `docs/PUBLICAR.md`: publicar no GitHub Pages e instalar no Android pelo Chrome. Depois de instalado, funciona sem internet.

## Como jogar

**Jeito mais fácil:** abra o link do jogo no Edge. Não precisa instalar nada.

**Pela pasta do projeto (zip):** o navegador não deixa um jogo 3D carregar texturas e sons direto do disco
(`file://`). É preciso servir a pasta por um servidor local. Duas opções:

- Com Python instalado: abra um terminal dentro da pasta e rode `python -m http.server 8000`; depois abra `http://localhost:8000` no Edge.
- Com o VS Code: instale a extensão "Live Server", abra a pasta e clique em "Go Live".

Requisito: navegador com **WebGL2** e aceleração de hardware ligada (no Edge: Configurações › Sistema › "Usar aceleração de hardware").

## Controles

| Ação | Teclado e mouse | Toque |
|---|---|---|
| Soltar mais velas | W ou ↑ | botão de velas ▲, ou empurrar o joystick para cima |
| Recolher velas | S ou ↓ | botão de velas ▼, ou empurrar o joystick para baixo |
| Leme | A / D ou ← / → | joystick no lado esquerdo da tela |
| Girar a câmera | arrastar com o mouse, ou Q / E | arrastar no lado direito |
| Zoom | roda do mouse | pinça com dois dedos |
| Atracar / zarpar | F ou Enter | botão Atracar / Zarpar |
| Mapa | M | tocar no minimapa |
| Pausa | Esc ou P | botão ☰ |

**Navegação:** o navio anda com o vento. Com vento de popa ou de través ele corre; contra o vento quase para —
navegue em zigue-zague. A seta verde no medidor redondo mostra de onde vem o vento.

## Missões da Etapa 1

1. Zarpar do Porto Bruma.
2. Encontrar a Ilha das Palmeiras (sudoeste).
3. Encontrar o Rochedo do Corvo (leste).
4. Voltar ao Porto Bruma e atracar no píer.

O jogo salva sozinho ao descobrir lugares, ao atracar e a cada 45 segundos no mar. Também dá para salvar
pela pausa ou pelo painel do porto. "Continuar", no menu, retoma de onde parou.

## Qualidade gráfica

Em Configurações: **Baixa** (sem sombras, água mais simples), **Média**, **Alta** (sombras mais finas, mais detalhe
na água) e **Auto** (começa na Média e muda sozinha conforme o desempenho). Ligue "Mostrar quadros por segundo"
para ver o desempenho.

## Estrutura do projeto

```
index.html            página do jogo (interface e ordem dos scripts)
manifest.json         dados do app instalável (nome, ícones, tela deitada)
sw.js                 service worker: guarda os arquivos para funcionar offline (gerado por tools/build_sw.py)
assets/icons/         ícones do app
css/ui.css            estilo da interface
js/core/              motor 3D próprio em WebGL2: matemática, geometria, shaders, renderizador, assets, áudio, entrada
js/world/             ambiente (luz e céu), terreno das ilhas, oceano, porto
js/ships/             construtor de navios a partir do modelo JSON e controle do navio
js/fx/                partículas e esteira
js/game/              câmera, interface, salvamento e o laço principal do jogo
data/world.json       mapa feito à mão: ilhas, regiões, porto, cais, prédios, lampiões
data/ships.json       atributos de navegação
assets/models/        modelos 3D descritos à mão (Navio Fantasma, bote)
assets/textures/      texturas PNG
assets/audio/         sons WAV
tools/                scripts que geram texturas e sons, e testes automáticos
docs/                 este guia, inventário de assets e estado do projeto
```

## Por que navegador e não Godot

O documento mestre pede Godot 4. Como o Godot não pôde ser instalado no computador do Léo e o jogo precisa abrir
no Edge, a Etapa 1 foi feita com um motor 3D próprio em WebGL2 (3D de verdade na placa de vídeo, com luz, sombras
e água em movimento). Não é desenho em Canvas 2D nem imagens paradas, e o projeto é dividido em vários arquivos.

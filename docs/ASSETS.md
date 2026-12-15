# Inventário de assets — Etapa 1

Todos os assets foram criados do zero para este projeto, por código escrito para ele. Não há modelos, texturas
ou sons de terceiros. Licença: do projeto Mares dos Piratas 3D.

## Modelos 3D

| Arquivo | O que é | Como foi feito |
|---|---|---|
| `assets/models/navio_fantasma.json` | Navio Fantasma: casco, 3 conveses, anteparas, cintas verdes, espelho de popa com janelas e galeria, 8 portinholas com canhões e reparos, 3 mastros, 5 vergas com velas redondas, vela de carangueja, 2 bujarronas, gurupés, cordame, leme, timão, lanternas, carranca de caveira, âncoras, bandeira | Descrito à mão em seções do casco e posições de cada peça; montado por `js/ships/builder.js` |
| `assets/models/bote.json` | Bote a remo (porto e destroço na ilha) | Mesmo construtor |
| `data/world.json` → ilhas | Porto Bruma (terra), Ilha das Palmeiras, Rochedo do Corvo | Morros posicionados à mão; malha por `js/world/terrain.js` |
| `data/world.json` → porto | Cais de pedra, 2 píeres, 4 armazéns/sobrado, 6 casas, guindaste, 4 bandeiras, 11 lampiões, caixotes, barris, farol com feixe de luz, 3 botes | Posicionados à mão; montados por `js/world/port.js` |
| Palmeiras, rochas, cabana | Adereços da ilha | Formas por código, posições à mão |

## Texturas (`assets/textures/`, geradas por `tools/gen_textures.py`)

hull_ghost, deck_ghost, wood_warm, crate (tábuas com veios, juntas e pregos) · iron (ferro com ferrugem) ·
sail_ghost (pano verde com costuras, remendos e rasgos posicionados à mão) · sail_canvas · flag_ghost (caveira) ·
flag_port (brasão do Porto Bruma) · sand, grass, rock · roof_tiles · stone_wall · plaster · palm_bark · palm_frond ·
particle_soft, smoke · ocean_noise (relevo e espuma do mar).

## Sons (`assets/audio/`, gerados por `tools/gen_audio.py`)

mar_loop, vento_loop, fantasma_loop (zumbido do Navio Fantasma), porto_loop, rangido_1–3 (madeira), velas, sino,
descoberta, ui_clique, ui_abrir, ancora. Todos sintetizados (ruído filtrado e osciladores).

## Fontes

Pirata One e Alegreya Sans, do Google Fonts (licença SIL Open Font License). Carregadas pela internet; sem internet
o navegador usa fontes parecidas do sistema.

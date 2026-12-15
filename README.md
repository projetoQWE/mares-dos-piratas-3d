# Cavaleiro da Terra Média — Etapa 1: Vila em Ruínas

Jogo de ação e aventura 2D em plataforma lateral, com fantasia medieval original, feito em **Godot 4 (GDScript, 2D nativo)**.
Você é o último cavaleiro da Ordem do Sol Partido e atravessa o reino de Valdora, tomado pela corrupção.

Esta é a **Etapa 1** do plano em etapas: o projeto completo (sistemas, arte e áudio) mais a primeira região jogável de ponta a ponta, com chefe e tela de fim de etapa.

## Como abrir e jogar

1. Instale o **Godot 4.2 ou mais novo** (versão padrão, não a .NET): https://godotengine.org/download
2. Abra o Godot → **Importar** → escolha o arquivo `project.godot` desta pasta.
3. Na primeira abertura, o Godot importa as imagens e os sons. Isso leva alguns segundos.
4. Aperte **F5** (Executar projeto).

Se o Godot avisar que o projeto é de outra versão, aceite a conversão.

### Exportar (executável para Windows/Linux ou versão web)
Menu **Projeto → Exportar…** → **Adicionar…** → escolha a plataforma. Na primeira vez, o Godot pede para baixar os **modelos de exportação** (botão "Gerenciar modelos de exportação"). Depois é só **Exportar projeto**.
Para o GitHub Pages, use a predefinição **Web** e envie o `index.html` e os arquivos gerados. Se o navegador reclamar de *SharedArrayBuffer*, marque **Thread Support: desligado** na predefinição Web.

## Controles (todos remapeáveis em Configurações → Controles)

| Ação | Teclado / mouse | Controle |
|---|---|---|
| Mover | A/D ou setas | Analógico esquerdo / D-pad |
| Pular (segure para ir mais alto) | Espaço | A |
| Descer de plataforma de madeira | ↓ + Espaço | ↓ + A |
| Esquivar (invulnerável por um instante) | Shift | B |
| Atacar | J / clique esquerdo | X |
| Ação secundária / defesa | K / clique direito | Y |
| Habilidade 1 | Q | RB |
| Habilidade 2 (desbloqueia no nível 2 da arma) | R | RT |
| Interagir (estandartes, baús, portões) | E | D-pad ↑ |
| Usar poção | F | LT |
| Trocar arma | 1, 2, 3, 4 ou Tab | LB |
| Pausar | Esc | Start |

## As quatro categorias de arma (independentes)

Cada uma tem os próprios golpes, quadros de animação, áreas de acerto, efeitos, sons, duas habilidades e três níveis de melhoria. Nenhuma depende de outra.

- **Espadão**: combo pesado de 2 golpes, mergulho aéreo, carga (segure K) para golpe ascendente ou golpe carregado. *Impacto Sísmico* e *Corte Devastador*. Lento para se recuperar.
- **Orbe**: dardos arcanos (gastam energia), esfera explosiva carregada (segure K). *Pulso Arcano* (empurra e desfaz projéteis) e *Chuva de Runas* (teleguiadas). Exige gerenciar energia.
- **Adaga**: combo de 4 golpes rápidos, golpes aéreos, estocada. **Golpe Oportuno** logo após a esquiva (crítico). *Investida Precisa* (invulnerável) e *Tempestade de Lâminas*. Alcance curto.
- **Escudo**: empurrões, queda esmagadora, **bloqueio** com medidor de guarda e **aparo** (aperte K bem na hora do golpe). O aparo atordoa o inimigo, devolve flechas e libera o contra-ataque. *Investida de Escudo* e *Onda de Choque*. Pouco dano direto.

Melhorias: descanse num **estandarte** → **Forja**. Nível 2 = 60 moedas; nível 3 = 150 moedas.

## Estrutura do projeto

```
project.godot
scenes/            main_menu.tscn, game.tscn (cenas raiz; o resto é montado por script)
scripts/
  autoload/        game.gd (progresso, configurações, controles), audio.gd
  player/          player.gd (movimento, esquiva, dano, itens, troca de arma)
  weapons/         weapon_base.gd + espadao.gd, orbe.gd, adaga.gd, escudo.gd, projectile.gd
  enemies/         enemy_base.gd + soldier.gd, archer.gd, jumper.gd
  bosses/          guardian.gd
  world/           level.gd (monta a região), game_world.gd, checkpoint, baú, portão, placas, espinhos...
  ui/              hud.gd, menus (principal, pausa, configurações, descanso/forja, derrota/vitória)
  combat/          hitbox.gd, hurtbox.gd
  data/            anim_data.gd (quadros/velocidade/quadros de golpe), weapons.gd, level_vila.gd (mapa)
  util/            anims.gd (monta SpriteFrames a partir das tiras de quadros)
assets/            characters/ enemies/ bosses/ tilesets/ effects/ items/ ui/ audio/
tools/             scripts Python que geram TODA a arte, o mapa e o áudio (fonte dos assets)
```

### Mapa da região
O mapa da Vila em Ruínas é desenhado à mão, com coordenadas explícitas, em `tools/level_vila.py`. O script gera a imagem do cenário e o arquivo `scripts/data/level_vila.gd`. Não há geração procedural do layout. O único uso de "aleatório" é cosmético (variação de textura de pedras e grama, posição inicial de moedas que caem).

### Regenerar os assets
Precisa de Python 3 com `numpy`, `scipy` e `Pillow`. Na pasta `tools/`:
```
python3 knight.py && python3 enemies.py && python3 effects.py && python3 level_vila.py && python3 audio.py && python3 export_meta.py
```

### Tamanhos de quadro (documentação dos spritesheets)
Tiras horizontais, um PNG por animação. Velocidade e quadros de acerto ficam em `scripts/data/anim_data.gd`.
- Cavaleiro: 96×80 px por quadro, pés em (48, 74). 79 animações (cerca de 20 por categoria de arma), 448 quadros.
- Soldado e Arqueiro: 72×60, pés em (34, 56). Carniçal Saltador: 56×40.
- Guardião: 184×168, pés em (92, 162).
- Efeitos: de 4×4 a 112×112, ver `anim_data.gd`.

Salvamento: `user://progresso.json` e `user://configuracoes.json`. Um arquivo corrompido é renomeado para `.corrompido`, e o jogo recomeça sem travar.

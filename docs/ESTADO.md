# Estado do projeto — Etapa 1

## O que está pronto e funcionando

- **Motor 3D próprio (WebGL2):** luz de fim de tarde, céu com nuvens e sol, névoa, sombras (Média e Alta), luzes de lanternas, descarte do que está fora da câmera, lotes por material para gastar poucas chamadas de desenho.
- **Navio Fantasma:** casco esculpido por seções, 3 conveses, cintas verdes, janelas de popa acesas, 8 canhões com reparos, 3 mastros, 8 velas rasgadas que sobem e descem, cordame, leme e timão que giram com o comando, bandeira que tremula com o vento, carranca de caveira, lanternas verdes e energia espectral subindo do navio.
- **Mar:** ondas de Gerstner, reflexo do céu, brilho do sol, espuma nas cristas, águas rasas turquesa perto das ilhas, espuma batendo na costa, esteira atrás do navio e borrifos na proa. O navio balança e inclina com as ondas.
- **Navegação:** 3 níveis de vela, vento que muda devagar, velocidade conforme o ângulo do vento (contra o vento quase para), aceleração e desaceleração com inércia, curva mais lenta quando o navio está devagar, adernamento com o vento de través, colisão com a terra e o cais.
- **Mundo feito à mão:** Porto Bruma (cais de pedra, 2 píeres, armazéns, sobrado com chaminé, casas na encosta, guindaste, bandeiras, lampiões, farol com feixe girando, botes), Ilha das Palmeiras (praia, enseada, 24 palmeiras, rochas, cabana, bote naufragado) e Rochedo do Corvo.
- **Câmera:** segue o navio, gira e dá zoom com limites; volta sozinha para trás do navio.
- **Interface:** menu inicial, pausa, configurações, controles, créditos, painel do porto, bússola, velocímetro em nós, níveis de vela, medidor de vento, minimapa, mapa de navegação com névoa no que não foi descoberto, avisos de descoberta.
- **Missões da Etapa 1:** zarpar, descobrir a Ilha das Palmeiras, descobrir o Rochedo do Corvo, voltar e atracar.
- **Salvamento:** automático e manual; "Continuar" retoma; save danificado é guardado como cópia e não é apagado.
- **Som:** mar, vento, zumbido fantasma, porto, rangidos, velas, sino, âncora, descoberta e cliques, com volume geral, de efeitos e de ambiente.
- **Qualidade:** Baixa, Média, Alta e Auto.

## Testes feitos

O jogo foi aberto e jogado por roteiro automático num Chromium sem tela, com WebGL por software: carregamento,
menu, novo jogo, zarpar, navegar, descobrir as duas regiões, mapa, voltar e atracar, e o layout de celular em
retrato. Não apareceram erros de execução nem de WebGL. **Não foi testado numa placa de vídeo de verdade nem num
celular de verdade** — isso precisa ser conferido no Edge do Léo.

## Limitações reais

- **Motor:** feito para navegador em vez de Godot 4, porque o Godot não pôde ser instalado (veja o LEIAME).
- **Assets:** criados por código, sem um artista 3D. São originais e feitos sob medida, mas não têm o nível de detalhe de modelos esculpidos à mão num programa de 3D.
- **Arquivo local:** abrir o `index.html` direto do disco não funciona; é preciso o link ou um servidor local.
- **Fontes:** vêm do Google Fonts; sem internet, o navegador usa fontes parecidas.

## Próximas etapas

| Etapa | Conteúdo |
|---|---|
| 2 | Combate: 5 tipos de canhão, projéteis visíveis, dano por partes, fogo, fumaça, afundamento, 2 tipos de navio inimigo com IA |
| 3 | Estaleiro, arsenal e mercado; melhorias que mudam o navio; economia e inventário |
| 4 | Ilha vulcânica, ruínas e região assombrada; 6 missões; serpente, Kraken e guardião abissal; música |

## Critérios de aceitação (seção 16 do documento mestre)

| Critério | Etapa 1 |
|---|---|
| Abre sem erros críticos | Sim (testado em Chromium por software) |
| Iniciar partida | Sim |
| Navio Fantasma com modelo, materiais e velas verdes | Sim |
| Navega com aceleração, giro, inércia e animação | Sim |
| Água, espuma e esteira | Sim |
| Porto funcional e regiões exploráveis | Sim (porto para atracar e zarpar; 3 regiões) |
| Melhorias que mudam o navio | Etapa 3 |
| Canhões que disparam e causam dano | Etapa 2 (os canhões já estão no modelo) |
| Inimigo com IA | Etapa 2 |
| Monstro marinho | Etapa 4 |
| Missões com objetivo e recompensa | Parcial: 4 objetivos de exploração; recompensas chegam com a economia na Etapa 3 |
| Salvar e carregar | Sim |
| Interface funcionando nos menus implementados | Sim |
| Assets incluídos e organizados | Sim |
| Sem botões sem função | Sim |
| Instruções e lista de assets | Sim (`docs/LEIAME.md`, `docs/ASSETS.md`) |

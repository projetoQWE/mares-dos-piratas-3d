# Relatório de testes — Etapa 1

## Limitação principal
O ambiente em que este projeto foi produzido **não tem o Godot instalado e não tem acesso à internet** para instalá-lo.
Por isso, **o jogo ainda não foi executado no motor**. Nada abaixo deve ser lido como "testado jogando".
O primeiro teste real é abrir o projeto no Godot 4.2+ e apertar F5. Qualquer erro do depurador deve ser enviado para correção.

## O que foi verificado (sem o motor)
- [x] Toda a arte foi gerada e conferida visualmente por pré-visualizações: cavaleiro (79 animações, 448 quadros), 3 inimigos, chefe, efeitos, itens, ícones, interface e cenário.
- [x] Os quadros de golpe ("hits") de cada animação de ataque foram calculados junto com a arte e exportados para `anim_data.gd`. As áreas de dano ligam exatamente nesses quadros.
- [x] Todas as animações, efeitos e sons referenciados no código existem nos arquivos (verificação cruzada automática).
- [x] Todas as funções chamadas em `Game`, `Audio` e no jogador existem (verificação cruzada automática).
- [x] Estrutura dos scripts: indentação só com tabulação, parênteses e chaves balanceados, blocos após `:` (checador próprio, `0 erros`).
- [x] Alturas de pulo vs. plataformas do mapa conferidas por conta: o pulo alcança cerca de 72 px e o maior degrau do mapa tem 64 px.
- [x] Rota da região: início → torre (com segredo) → fosso de espinhos → subida aos telhados (chave) → portão trancado → refúgio → arena do Guardião.

## Lista de teste para fazer no Godot (a preencher)
| Sistema | O que testar | Resultado |
|---|---|---|
| Inicialização | Projeto abre sem erros; menu aparece com música | ☐ |
| Movimento | Andar, pulo curto/longo, coyote time, descer de plataforma (↓+Espaço), colisões nas quinas | ☐ |
| Esquiva | Invulnerável no mergulho; recarga | ☐ |
| Espadão | Combo 2 golpes, carga (K) curta/cheia, mergulho aéreo, Impacto Sísmico, Corte Devastador (nível 2) | ☐ |
| Orbe | Dardo gasta energia, esfera carregada explode, Pulso desfaz flechas, Chuva de Runas persegue | ☐ |
| Adaga | Combo 4 golpes, golpe aéreo repetido, estocada, Golpe Oportuno após esquiva, Investida, Tempestade | ☐ |
| Escudo | Bloqueio frontal gasta guarda, quebra de guarda, aparo atordoa e devolve flecha, contra-ataque, Investida, Onda de Choque | ☐ |
| Troca de armas | 1–4/Tab; nenhuma arma depende de outra | ☐ |
| Inimigos | Soldado (aviso "!" + golpe), Arqueiro (recua e atira), Saltador (agacha e dá bote) | ☐ |
| Chefe | Martelada, Investida (atordoa na parede), fase 2 com Salto Esmagador e ondas | ☐ |
| Estandartes | Cura, repõe poções, salva, abre Forja; melhorias aplicadas | ☐ |
| Baús/segredo | Moedas, frasco extra, relíquia atrás da parede rachada da torre | ☐ |
| Chave/portão | Chave nos telhados abre o portão | ☐ |
| Derrota | Tela "Você caiu", perde metade das moedas, renasce no estandarte | ☐ |
| Vitória | Fragmento da coroa → tela de fim da etapa | ☐ |
| Salvamento | Continuar após fechar o jogo; arquivo corrompido não trava | ☐ |
| Configurações | Volumes, tela cheia, escala, tremor, clarões, texto grande, remapear teclado e controle | ☐ |

## Comparação com os critérios de aceitação do documento
| Critério | Situação |
|---|---|
| Jogo inicia e pode ser concluído | Etapa 1 concluível (chefe + tela final); **não verificado no motor** |
| Todas as 6 regiões jogáveis | **Pendente**: só a Vila em Ruínas existe. Faltam Floresta dos Antigos, Minas Profundas, Fortaleza Caída, Terras Cinzentas e Santuário Final |
| Protagonista com animações | Feito: idle, correr, início/parada, pulo, queda, aterrissagem, esquiva, dano, morte, interagir, usar item e ataques por categoria |
| 4 categorias independentes | Feito: cada uma com golpes, 2 habilidades, animações, efeitos, sons e 3 níveis |
| Inimigos e chefes com comportamento próprio | Parcial: 3 de 7 inimigos e 1 de 3 chefes |
| Feedback visual e sonoro | Feito: rastros, impactos, faíscas, números de dano, congelamento de impacto, tremor e sons por arma |
| Assets finais, sem placeholders | Feito para o que existe (arte gerada por código, não feita à mão por artista) |
| Menus, HUD e salvamento | Feito; **não verificado no motor** |
| Controles e colisões testados | **Pendente**: depende do teste no Godot |
| Abre no Godot 4.x sem erros críticos | **Não verificado** |
| Instruções incluídas | Feito (README.md) |

## Itens pendentes para as próximas etapas
- Regiões 2 a 6, cada uma com tileset, fundo, paleta, trilha e encontros próprios.
- Inimigos restantes: criatura voadora, bruto pesado, guardião blindado e criatura subterrânea.
- Chefes: Fera das Raízes Antigas e Cavaleiro Corrompido (final). O Guardião vai para a Fortaleza Caída quando ela existir.
- Equipamento de armadura com troca visual no cavaleiro.
- Variações visuais por nível das armas.
- Passos diferentes por superfície (hoje há pedra e madeira).
- Música de combate separada da exploração.
- Predefinições de exportação e build executável (requer os modelos de exportação do Godot).

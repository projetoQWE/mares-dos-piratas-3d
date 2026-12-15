# Como publicar e instalar o app (PWA)

O jogo vira um app instalável quando fica num endereço com **HTTPS**. Aqui está o passo a passo com o
**GitHub Pages** (grátis), e uma alternativa com o Netlify.

## 1. Criar a conta no GitHub

1. Entre em **github.com** e toque em **Sign up**.
2. Use seu e-mail, crie a senha e um nome de usuário (ex.: `leo-games`). Esse nome aparece no endereço do jogo.
3. Confirme o código que chega no e-mail.

## 2. Criar o repositório (a "pasta" do jogo no GitHub)

1. Toque no **+** (canto de cima) › **New repository**.
2. Nome: `mares-dos-piratas-3d`. Marque **Public** (o GitHub Pages grátis exige público).
3. Toque em **Create repository**.

## 3. Colocar os arquivos do jogo

**Jeito A — o Claude envia para você (mais fácil, dá para fazer pelo celular):**
conecte o GitHub ao Claude (nas configurações de conectores do claude.ai) e avise no chat. Eu envio todos os arquivos
para o repositório `mares-dos-piratas-3d`.

**Jeito B — pelo computador:**
1. Extraia o .zip do jogo.
2. No repositório, toque em **Add file › Upload files**.
3. Arraste **o conteúdo** da pasta `Mares_dos_Piratas_3D` (o `index.html` precisa ficar na raiz, não dentro de outra pasta).
4. Toque em **Commit changes**.

## 4. Ligar o GitHub Pages

1. No repositório: **Settings › Pages**.
2. Em **Source**, escolha **Deploy from a branch**; em **Branch**, escolha **main** e a pasta **/ (root)**. Salve.
3. Espere 1 a 2 minutos. O endereço aparece no topo da página, assim:
   `https://SEU-USUARIO.github.io/mares-dos-piratas-3d/`

## 5. Instalar no Android

1. Abra o endereço no **Chrome**.
2. Toque em **Instalar app** no menu inicial do jogo, ou em **⋮ › Instalar app** (em alguns aparelhos: **Adicionar à tela inicial**).
3. O ícone do Navio Fantasma aparece na tela. O jogo abre em tela cheia, deitado.
4. Abra uma vez com internet: depois disso ele funciona **sem internet**.

## 6. Instalar no computador (depois)

No **Edge**, abra o mesmo endereço e clique no ícone **Instalar** na barra de endereço (ou **⋯ › Aplicativos ›
Instalar este site como aplicativo**). Ele vai para o Menu Iniciar e abre em janela própria.

## Atualizar o jogo

Sempre que algum arquivo do jogo mudar, rode `python3 tools/build_sw.py` (ou peça ao Claude) para gerar um `sw.js`
novo e envie os arquivos de novo. O app instalado baixa a versão nova na próxima vez que abrir com internet.

## Alternativa: Netlify Drop

1. Entre em **app.netlify.com/drop**.
2. Envie o .zip do jogo (ou a pasta extraída).
3. Sem conta, o link fica com senha temporária; crie a conta grátis para ele ficar no ar de vez.
4. Instale no Android pelo link, igual ao passo 5.

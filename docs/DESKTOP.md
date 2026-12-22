# Distribuição local para Windows x64

Extraia a pasta completa, abra Particle Accelerator Lab.exe e mantenha a janela de controle aberta. A janela usa o Microsoft Edge WebView2 com WebGL 2. A versão 1.1.0 registra as tarefas em SQLite. Na próxima inicialização retoma as pendentes. Antes de sair, confira no histórico se as execuções desejadas terminaram. O controlador inicia o serviço em 127.0.0.1, mostra a porta, abre a janela do laboratório, permite rever preferências e encerra o serviço. A janela pode ser minimizada. Ao fechar apenas a janela do laboratório, o serviço continua disponível. Se a porta estiver ocupada, escolha outra no controlador, salve e reinicie.

A alternativa de [processo auxiliar no Tauri](https://v2.tauri.app/develop/sidecar/) também exigiria empacotar o serviço Python. Escolhemos a [distribuição em pasta do PyInstaller](https://pyinstaller.org/en/stable/operating-mode.html) com controlador Tk. O mesmo processo contém API e arquivos da interface. A instalação dispensa Node, Python e compiladores. A documentação interativa padrão do FastAPI em /docs pode depender de rede. A especificação /openapi.json e o núcleo são locais.

## Arquivos e atualização

Use Salvar montagem e a pasta na barra da bancada para trocar JSON. Os estudos têm histórico por ambiente e exportações CSV, HDF5 e Markdown. A pasta de dados contém runs.sqlite3, settings.json e ark.log com rotação. O padrão é %LOCALAPPDATA%\ARK Research Studio. Os dados de desenvolvimento em experiments não são importados automaticamente. O rascunho e o layout são específicos do perfil WebView2 e da porta. Faça cópias explícitas dos projetos.

Para atualizar, salve, encerre, copie a pasta de dados e confira o SHA-256 do novo ZIP. Extraia em outra pasta. Abra e confira os históricos antes de descartar a versão anterior. Para reverter, feche o aplicativo e restaure a cópia de dados compatível com a versão anterior. Sem atualizações automáticas ou assinatura digital. O checksum só verifica integridade contra uma referência confiável.

## Reconstrução e teste

No PowerShell 7, na raiz de uma cópia limpa, com Node 24, npm 11 e uv, execute:

```powershell
./apps/desktop/build.ps1
npx.cmd playwright install chromium
./apps/desktop/smoke.ps1
```

O script usa npm ci, uv.lock com CPython 3.11.14 x64 e o grupo release em .venv-release. Produz dist/ARK, ZIP e SHA-256. A opção -ReuseWeb exige build web atualizado. Para repetir apenas a montagem do ZIP com os mesmos binários, execute .venv-release/Scripts/python.exe apps/desktop/package_zip.py. A ordenação e as datas das entradas ZIP são fixas. Não se garante igualdade binária entre compilações em ambientes diferentes.

O teste confere a soma, extrai o ZIP em .release, usa perfil descartável e porta própria e desativa a abertura automática. Inicia o executável com controlador, verifica a bancada e os seis estudos, incluindo o plasma periódico 3D no Chromium, restringe os pedidos da página ao servidor local, lê relatórios, verifica rejeição de origem externa e solicita encerramento. Os diretórios de teste ficam fora de dist.


Na 1.2.0 o controlador acrescenta Participar de grade compartilhada. O usuário seleciona um plano validado na pasta de trabalho confiável. Os resultados ficam em uma subpasta identificada pelo plano e pela versão. Importe global.json em Grades de parâmetros. Veja ADR/003-shared.md. A verificação do pacote passou a incluir oito estudos.

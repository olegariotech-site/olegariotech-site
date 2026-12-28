# OT Private Showroom V3.0 | Manual de operação

**NO-GO para merge, publicação e mudança de visibilidade.** O piloto permanece em homologação. Os originais e os endereços atuais continuam públicos. Consulte a [auditoria e os bloqueios](auditoria-v3.md).

## Alexandre · Uma sequência no Acer

1. Mantenha o pacote atual e o clone original intactos. Em uma pasta de trabalho separada, obtenha a branch da PR com Git. Use Node 22 ou 24 e um terminal pessoal sem transcrição, gravação ou compartilhamento de tela.

   ```powershell
   cd "$env:USERPROFILE\OT-PRIVATE-SHOWROOM"
   git clone --branch feat/ot-private-showroom-ribeiro-v20 --single-branch https://github.com/olegariotech-site/olegariotech-site.git ot-v3
   cd ot-v3\scripts\private-showroom
   npm ci --ignore-scripts --no-audit --no-fund
   node manager.mjs import ribeiro-construcoes "$env:USERPROFILE\OT-PRIVATE-SHOWROOM\ot-showroom-ribeiro\preview\ribeiro-construcoes\project.otenc" --apply
   node manager.mjs serve ribeiro-construcoes
   ```

2. Na confirmação, digite `import ribeiro-construcoes`. Informe a senha atual apenas no prompt local sem eco. O gerenciador autentica o arquivo, verifica marcadores do piloto, testa senha errada e adulteração, preserva os bytes e cria uma versão isolada. A assinatura GCM comprova integridade com a senha. O OTPS1 antigo não contém o SHA do Git, então preserve o registro da geração no Acer. Não execute `pack` ou `rotate` para importar.
3. Se a porta 4187 estiver ocupada, encerre apenas a sua sessão anterior de homologação. Abra o endereço impresso em Edge atualizado. Teste sem emulação e a 400 × 850 e 523 × 850, primeiro com zoom de página em 100%, depois com o zoom usado quando ocorreu a falha. Verifique a chamada comercial sem enviar mensagem, erro de senha, abertura, fotos, busca, montagem de orçamento sem envio, estratégia, encerramento e nova exigência de senha. Depois repita em Android e iPhone físicos em um ambiente HTTPS de homologação aprovado.
4. Se a área preta aparecer, registre apenas a janela já aberta, versão do navegador, escala do Windows, zoom do DevTools, tamanho e a linha **OT dimensões** do console. Não capture senha, formulário preenchido, HTML ou aba Network. O diagnóstico só funciona em localhost com `?medidas=1`. A lista do conteúdo traz largura e altura internas, largura rolável, largura, altura e escala do VisualViewport, DPR, media query até 600 px e número de imagens. Nenhuma telemetria é enviada.
5. Encerre com Ctrl+C. Use o menu `abrir.cmd` para operações posteriores. Ele instala dependências locais se necessário. Não adicione o pacote ao Git nesta fase. Aguarde a resolução dos bloqueios e nova decisão executiva.

## Administração local

Em `scripts/private-showroom`, duplo clique em `abrir.cmd` ou rode `node manager.mjs`. Cada abertura executa uma operação. Selecione a ação e o número exibido. No modo de linha de comando, alterações são simuladas sem `--apply`. Com a opção, ainda é preciso confirmar no terminal. Ao gerar ou trocar senha, abra o endereço temporário de 127.0.0.1 indicado pelo terminal. Digite no terminal o código mostrado nessa aba em até dois minutos. A senha aparece apenas na aba local durante 90 segundos. Guarde-a no cofre, feche a aba e confirme o sucesso da geração no terminal. Não grave a sessão. Se perder a senha, gere uma nova versão com rotate. O código de pareamento deixa de valer ao fechar o servidor de uso único. A entrega usa HTTP exclusivamente na interface de loopback. Use somente máquina e navegador de confiança, sem extensões que capturem a tela ou o conteúdo. A importação do piloto não exige essa etapa. As operações não têm comandos para alterar GitHub, DNS ou produção.

| Comando após `node manager.mjs` | Efeito |
|---|---|
| `list` e `plan all` | Cadastro e plano dos cinco, com origem, revisão, destinos e passos. O estado inicial indica preparação local e não atesta contrato. |
| `inventory SLUG CAMINHO_DO_CLONE` | Confere a origem do Git e lê os objetos do SHA fixado, inclusive se a pasta aberta estiver em outra branch. Lista tamanhos, hashes Git, grafo usado, integrações e bloqueios. |
| `prepare all --apply` | Prepara os cinco kits locais de capa e roteamento. Preserva pacotes existentes. Não migra ou publica. |
| `register --apply` | Cadastra um projeto em repositório privado previamente criado e confirmado pelo responsável. Informe slug, nome comercial, artigo da/do/de, origem olegariotech-site/nome, SHA completo e endereço antigo ou vazio. |
| `pack SLUG CLONE --apply` | Cria senha individual e pacote verificado. `rotate` repete o processo com nova senha e preserva a versão anterior. |
| `fonts SLUG --apply` | Permite Google Fonts apenas após aprovação de privacidade, antes do pacote. Revise a seleção e prepare de novo. Não libera mapas. |
| `serve SLUG` | Serve a versão local verificada, somente em 127.0.0.1, sem listar arquivos. |
| `state SLUG 4 --apply` | Altera o estado local. Índices 0 a 8, na ordem Em desenvolvimento, Reservado, Acesso autorizado, Negociação, Homologação, Contratado, Publicado, Suspenso, Arquivado. A mudança de estado não revoga acesso. |
| `check all` e `report all` | Consulta HTTP sem login, sem seguir redirects, ou relatório local de versão e hashes verificados. A saída pode ser salva em pasta privada. Verifique também em rede sem autenticação. Um erro de rede nunca comprova sigilo. |
| `rollback SLUG --apply` | Alterna a versão local com a anterior após conferir os hashes. Para desfazer um estado, reaplique o anterior. |

Os arquivos ficam em `%USERPROFILE%\OT-PRIVATE-SHOWROOM\manager-v3` ou em pasta privada indicada por `OT_PRIVATE_HOME`. Use disco cifrado e ACL pessoal. Não sincronize essa árvore com o site. `local.json` registra o estado, `operations.jsonl` registra alterações sem dados de entrada e `SLUG/HASH` contém o manifesto, o recorte de teste em `site` e o router separado. O site institucional já tem o logotipo. Nunca substitua a raiz institucional pela pasta de teste.

O lock impede escritores concorrentes. Se uma interrupção deixar `local.lock`, confira o PID e só mova o lock para quarentena após confirmar que nenhuma operação continua. Confira o diário, guarde o cadastro e execute a preparação novamente. O lote salva cada projeto concluído separadamente, reaproveita saídas idênticas e recusa divergências. Uma rotação interrompida antes de salvar a senha exige nova geração. Para desfazer o primeiro cadastro, restaure a cópia privada anterior do cadastro. Não há exclusão automática.

## Novos projetos e projetos contratados

Comece com repositório privado, sem Pages. Selecione a revisão aprovada com `git rev-parse HEAD`, registre, inventarie, gere, teste e obtenha autorização para distribuir. Não declare privado sem verificar a configuração do repositório. Novas revisões exigem atualizar o SHA controlado no cadastro local após backup e repetir inventário, geração e testes. Não altere a revisão do piloto durante a importação.

Após contratação, crie uma branch privada a partir do SHA aprovado. Refine e homologue segurança, SEO, acessibilidade, Analytics, consentimento e integrações contratadas. Prepare artefatos separados do Git. Só publique e configure domínio com autorização específica. Marque o estado e planeje encerrar o showroom ou redirecioná-lo ao endereço aprovado. O contrato não altera a visibilidade do código. Integração futura com CRM pode importar slug, versão e estado mediante autorização. Nenhum segredo deve sair do cofre.

## Migração de projeto antigo e rollback

1. Confira o SHA publicado, tags, branches, forks, permissões, regras, Actions, Pages, deployments, releases, anexos, artefatos, LFS, submódulos e caches. Atualize o backup imediatamente antes da troca. Em diretório local privado, use o nome do repositório autorizado.

   ```powershell
   git clone --mirror https://github.com/olegariotech-site/SLUG.git SLUG.git
   git -C SLUG.git fsck --full
   git -C SLUG.git bundle create ../SLUG.bundle --all
   git -C SLUG.git bundle verify ../SLUG.bundle
   Get-FileHash SLUG.bundle -Algorithm SHA256
   git clone --mirror SLUG.bundle prova.git
   git -C prova.git fsck --full
   ```

   Compare refs e SHA. Exporte separadamente configurações e metadados que não constam do Git. Arquive no cofre offline.
2. Aprove a política de hospedagem, a prova do router e o piloto real. Verifique hash SHA-256, tamanho publicado e tráfego esperado. Uma liberação futura deve incluir apenas os arquivos revistos do motor, capa e pacote cifrado, com revisão explícita da exceção ao ignore de preview. Proíba o upload do diretório do gerenciador e de históricos para o router.
3. Somente após autorização por projeto, coordene em janela controlada o destino homologado, o router escolhido e a retirada da publicação antiga. Verifique o redirecionamento em sessão anônima, depois o encerramento da publicação em claro e a privacidade do original. Verifique novamente URLs históricas, imagens antigas por URL direta, raw por SHA, downloads, Pages, artefatos e caches. Compare também os demais sites com a linha de base. Não avance ao próximo cliente enquanto houver divergência.
4. Se falhar antes do corte, aborte sem tocar nos links. Após o corte, restaure a última capa segura e o router mínimo da mesma rota. Se houver suspeita de vazamento, retire o pacote comprometido e peça nova geração. Restaure o código somente em repositório privado a partir do backup conferido. Qualquer reversão de nome ou publicação exige autorização. Nunca reabra o projeto em claro como rollback.

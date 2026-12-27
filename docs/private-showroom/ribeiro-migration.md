# OT Private Showroom V2.0 — Ribeiro: migração controlada

**BLOQUEIO DE MERGE/PUBLICAÇÃO:** este PR prepara a interface, não contém o pacote criptografado. Não publicar nem tornar privado o repositório de origem até homologar a migração e o endereço antigo.

- Fonte preservada: `olegariotech-site/ribeiro-construcoes`, main `6db0c64a703d5ee6780adbed9ff3b2cec9c0283f`, Pages com último deploy bem-sucedido nesse commit.
- Endereço legado identificado no histórico: https://olegariotech-site.github.io/ribeiro-construcoes/
- Novo endereço: https://olegariotech.com.br/preview/ribeiro-construcoes/
- Referência de proteção: `preview/clayton-bertonha/index.html` e `project.otenc` (OTPS1).
- Página de transição pronta: `docs/private-showroom/ribeiro-legacy-index.html`. Deve ser o único HTML de apresentação no novo stub público do endereço antigo; jamais publicar os originais nele.

## Critérios obrigatórios antes de publicar
1. Clonar e preservar integralmente o commit de origem em repositório privado. Gerar cópia/backup verificável. Não transferir senha ou conteúdo descriptografado ao repositório público. Confirmar autorização de imagens e dados.
2. Empacotar o HTML e seus CSS, JS, imagens (incluindo srcset, picture e links de ampliação) de forma autocontida, sem referências ao projeto público original. Adaptar o comportamento de navegação, galerias, busca, orçamento e painel estratégico ao iframe sandbox do Clayton. Não reduzir o escopo aprovado.
3. Gerar `project.otenc` com gzip + AES-256-GCM, PBKDF2-SHA256 600000 iterações, salt aleatório 16 bytes e IV aleatório 12 bytes, header/AAD de 33 bytes: ASCII OTPS1 + salt + IV; tag 128 bits após o ciphertext. Usar senha exclusiva de alta entropia, fora de commits, logs, issues e artefatos públicos. Formato compatível com o loader de Clayton. Sem fallback para HTML público. A posse do pacote permite tentativa de senha offline; encerrar acesso limpa o viewer mas não revoga cópias já obtidas. Revogação exige nova chave/pacote; não prometer expiração automática.
4. Homologar desktop Edge/Chrome e Android/iPhone, senha correta e incorreta, encerramento, acesso direto ao pacote apenas cifrado, sem assets ou HTML em claro, WhatsApp com identificação Ribeiro, noindex, ausência de alterações no site institucional e no Clayton.
5. Preservar o endereço legado: confirmar URL real e funcionamento em produção. Renomear o repositório original e torná-lo privado, desligar sua publicação em claro; criar stub público sob o nome original, contendo somente a página de encaminhamento, sem histórico do projeto. Alternativamente usar roteamento comprovado que preserve exatamente a URL antiga. A alteração de visibilidade e criação/renomeação do repo dependem da administração GitHub. Não manter histórico público antigo como substituto de proteção. Verificar que forks/caches/links já copiados não podem ser garantidamente revogados.
6. Validar o novo endereço e o endereço antigo em janela anônima, incluindo redirecionamentos, ausência de acesso aos arquivos antigos e clique no CTA. Remover referências públicas ao projeto completo se existirem. Não alterar DNS, não contratar infraestrutura, não modificar clientes fechados.
7. Somente após esses testes, concluir merge/publicação coordenados; registrar evidências e rollback sem reexpor o projeto.

## Estado
Interface e loader prontos para integrar o pacote; payload, testes reais, migração administrativa e publicação ainda pendentes. Nenhuma senha foi gerada ou publicada neste PR.


## Gerador local (implementado na PR)
Pré-requisitos: Git e Node.js 18+; usar terminal interativo local, nunca CI. O gerador lê o commit fixado diretamente pelo Git, sem depender do estado da árvore de trabalho. Incorpora 63 imagens/variantes, 1 CSS e 2 JS (66 recursos). Bloqueia caminhos inesperados e recursos não resolvidos, gera senha aleatória de 192 bits, grava apenas o pacote cifrado e verifica descriptografia com WebCrypto, senha errada e adulteração. O autoteste usa dados sintéticos e não prova funcionamento do site real.

Em uma pasta nova no notebook (PowerShell):

```powershell
git clone https://github.com/olegariotech-site/ribeiro-construcoes.git ribeiro-source
git clone --branch feat/ot-private-showroom-ribeiro-v20 --single-branch https://github.com/olegariotech-site/olegariotech-site.git ot-showroom-ribeiro
node .\ot-showroom-ribeiro\scripts\build-ribeiro-private.mjs --self-test
node .\ot-showroom-ribeiro\scripts\build-ribeiro-private.mjs .\ribeiro-source .\ot-showroom-ribeiro\preview\ribeiro-construcoes\project.otenc
```

Guardar a senha exibida exclusivamente no gerenciador de senhas; não colar em chats, commits, logs, PRs ou artefatos. Conferir que apenas o arquivo cifrado foi criado e que a verificação passou. Testar localmente o showroom antes de adicionar o pacote à branch; não publicar nem alterar a visibilidade antes do roteiro de homologação. Não executar comandos de push automático ou merge.

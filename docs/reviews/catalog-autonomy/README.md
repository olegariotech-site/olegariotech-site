# OT Institutional — catálogo dinâmico e autonomia da vitrine

## Recuperação do estado real

- Repositório: `olegariotech-site/olegariotech-site`.
- Base confirmada: `660037e53e8a87dcc91a3167d6390d34b5bc3883`.
- A branch `feat/ot-showroom-catalog-autonomy` existia, mas apontava para a mesma base da `main`: não havia migração de catálogo persistida nela. A implementação partiu do motor já existente, sem recriar o site.
- `main` foi reportada pelo GitHub com `protected: true`. Nenhuma configuração de proteção foi alterada. O conector não permite ler o detalhe administrativo da proteção.
- PRs de dependências #83, #102, #140 e #142 permaneceram intocadas. As demais PRs anteriores também foram preservadas.

## Entrega

Os seis projetos e os quatro produtos existentes foram migrados para `data/catalog.json`, preservando seus textos, links e depoimentos. Esta PR não inventa clientes, avaliações ou resultados e não publica novos trabalhos comerciais sem seu cadastro real.

A equipe pode adicionar itens, reorganizar `rank`, trocar imagens, editar categorias/textos, definir destaques e ocultar itens. O gerador produz a marcação inicial e a fixture para QA. O motor resolve as interações; o site mantém sua estrutura e identidade visual.

O cadastro operacional é por JSON e comandos locais, sem painel administrativo online. Procedimento completo: [guia do catálogo](../../../data/README.md).

### Arquitetura final

| Responsabilidade | Fonte |
|---|---|
| Conteúdo, categorias, ordem e visibilidade | `data/catalog.json` |
| Fotografias/capturas | Arquivos em `assets/img/`; descritores e dimensões no catálogo |
| Estrutura e identidade | HTML fora dos trechos gerados e CSS existente |
| Apresentação e interação | `ot-project-showroom.mjs`; faixa de provas em `ot-v2.js` |
| Geração determinística | `catalog-lib.mjs`, `build-showroom.mjs` |
| Operação local | `manage-catalog.mjs` |
| Garantias | Validação de dados, testes de mutação, navegador e regressões existentes |

O navegador reaproveita o registro embutido no HTML; não faz uma requisição adicional ao JSON ou à fixture de QA. Destaques, case inicial e produtos funcionam sem JavaScript. Os grupos, contagens e a ordem são derivados dos dados, sem limite artificial de seis projetos. Conceitos e soluções próprias recebem identificação adequada.

### Evolução dos testes históricos

As antigas comparações de catálogo fechado foram substituídas por comparação com os dados atuais e cenários de inclusão/remoção/ordenação. Hashes de arquivos de QA, receitas de workflow e documentação deixaram de ser tratados como requisitos do produto. Três workflows de investigação do incidente #137 (comparação no mesmo runner, ablações e carga de gravação) passam a execução manual: eram diagnósticos históricos, não qualificação de catálogo. Seus arquivos e evidências permanecem; os workflows de privacidade, segurança e regressão continuam automáticos.

`catalog-contract.mjs` valida a saída gerada e as regiões não editoriais. Para asserções históricas de versões anteriores, normaliza somente os pontos editoriais e componentes envolvidos nesta migração para sua base conhecida. Os servidores das suítes continuam servindo **o candidato real**. Não há cópia histórica substituindo o produto executado pelo navegador.

Os controles existentes sobre Analytics, atribuição, consentimento, SDK e demais arquivos públicos permanecem ativos. Os testes negativos de privacidade continuam rejeitando mutações. Não foram criados novos manifestos de hashes por cliente ou por atualização do catálogo.

### Preservações

- Proteção da `main`, histórico, domínio, configuração do Pages e PRs existentes.
- Hero, navegação, configurador, SEO, metadados e dados estruturados fora da região editorial.
- Código de consentimento, Analytics, atribuição e destinos de contato.
- Fotografias existentes e depoimentos literais.

### Testes e evidências

- `node scripts/verify-catalog.mjs`: oito grupos de comportamento, incluindo 14 catálogos inválidos rejeitados, inclusão de cliente/conceito/solução própria/produto, destaque, categoria, ordem, visibilidade, fallback inicial, escaping e falha antes de alterar saídas públicas.
- `node scripts/build-showroom.mjs --check`: saída gerada atualizada.
- Gate B local focado: estados responsivos, corridas com imagens atrasadas e fallback sem JavaScript aprovados em Chromium (`OT_QA_PARTS=nojs,responsive`, com proxy de fontes).
- `node scripts/verify-issue-138-scope.mjs`: nove controles negativos existentes.
- `node scripts/verify-issue-138.mjs`: runtime offline de QA, limpeza de payload e política de origem/revogação.
- `node scripts/verify-consent-timeline-137.mjs`: cronologia e controles negativos aprovados.
- `node scripts/verify-ads-whatsapp-origin.mjs`: atribuição offline e negativos aprovados.
- `OT_QA_STATIC_ONLY=1 node scripts/verify-premium-v3.mjs`: contratos comerciais, SEO, navegação, medição e 86 mutações semânticas das cinco páginas comerciais aprovados.
- Suíte do catálogo em navegador: dados correntes e catálogo ampliado temporário, 360/390/768/1440 px, teclado, controles de mídia, breakpoint 600/601, corridas de seleção, axe, imagens, produtos, ausência de coleta após recusa e HTML sem JavaScript. Relatório consolidado em `catalog-browser-report.json` após execução.

Os cenários ampliados usam arquivos temporários; não acrescentam clientes fictícios ao catálogo real. Todos os destinos externos são interceptados nessas verificações.

Limitações locais: WebKit requer bibliotecas de sistema ausentes neste executor; a matriz de CI inclui WebKit em Ubuntu. A suíte histórica completa de showroom encontrou falha de rede externa (`ERR_EMPTY_RESPONSE`) nesta máquina; isso não é apresentado como teste aprovado. O controle temporal que baixa o SDK real também não foi certificado localmente devido à indisponibilidade desse download. Os testes de privacidade offline e a suíte de catálogo não dependem desses downloads.

### Publicação

Esta entrega fica em PR na branch recuperada. Nenhum merge, deploy ou mudança de configuração foi executado. A produção continua na base `660037e`. O CI da PR deve ser avaliado antes de integração; esta documentação não declara aprovação de checks ainda em execução.

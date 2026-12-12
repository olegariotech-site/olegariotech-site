# Contrato da página inicial

A referência estrutural continua em `660037e` (#139). A função `approvedHome` reconstrói o resultado esperado a partir dela. Cada entrada indica uma linha inicial e a quantidade de linhas retiradas da base, seguidas da origem imutável e do intervalo aprovado, inclusivo. Uma entrada sem origem registra uma remoção. A aplicação em ordem inversa mantém os endereços originais. Os intervalos são da página **normalizada**, com as áreas editoriais delimitadas pelo contrato. Todo o restante continua em comparação exata.

## Revisões da main que alteraram index.html

| PR · commit | Mudança reconhecida |
|---|---|
| #143 · 6c17cae | Catálogo gerado, adaptação do configurador e sincronização do cabeçalho por quadro. O adaptador estático de uma linha é conferido por SHA-256 com LF, e o cabeçalho seguro permanece obrigatório. |
| #144 · 7be7fdf e #145 · 817d9f3 | Inclusão de projetos e restauração das resoluções das capturas nos dados gerados. |
| #146 · 9ce1685 | Textos e chamadas editoriais da abertura, entregas, método, contato e FAQ. Permanecem valendo as restrições de texto, destino e atributos de editorial-contract.mjs. |
| #151 · f54a8c1 | Rodrigo Zani no inventário gerado. |
| #152 · 9288ec9 | Separação dos dados estruturados WebSite e LocalBusiness antes unidos por uma quebra de linha literal. |
| #153 · 266f6d4 | Meta de verificação do perfil comercial. |
| #154 · 3bea7f8 | Horários de atendimento no LocalBusiness e rodapé, incorporados na revisão V4. |
| #155 · 70ca321 | Descrição e metadados sociais, LocalBusiness, FAQ visível e JSON-LD, versões dos scripts de medição e contexto, estilos e Terra, painéis de soluções e sua seleção, remoção do renderizador antigo e rodapé V4. Somente os intervalos listados no contrato vêm dessa revisão. |

Use o histórico Git completo para executar `node scripts/verify-catalog.mjs`. A verificação combina a regeneração em modo de conferência com a comparação estrutural. O HTML candidato nunca é gravado como referência. O teste de comportamento isolado do CI usa `--behavior`. Para auditar os intervalos, consulte `git log --first-parent --reverse -p 660037e..70ca321 -- index.html` e compare as saídas de `homeStructure(projectEditorial('index.html', html))` das revisões indicadas. Alterações futuras em partes protegidas requerem revisão específica. A simples inclusão de projetos não requer atualizar os intervalos.

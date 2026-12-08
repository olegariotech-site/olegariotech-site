# OT Smart QA — liberdade de manutenção

A PR #147 substitui o bloqueio automático por contratos históricos por uma validação proporcional ao risco. Os 14 workflows anteriores continuam no repositório para auditorias manuais no ref compatível. CodeQL permanece automático; nenhuma regra administrativa de proteção da main é alterada.

- Cada PR: integridade do catálogo gerado, sintaxe JS e navegação real em Chromium, Firefox e WebKit, com coleta externa bloqueada.
- Catálogo e fotos de projetos: dados, imagens, controles e renderização.
- Alterações estruturais da home ou motor visual: rotação do globo, partículas, scroll, preferências de movimento e, quando necessário, desempenho.
- Diagnóstico, cookies, mensuração e links: testes funcionais, SDK real interceptado e proteção contra coleta não consentida.
- Páginas comerciais: SEO e navegação.
- Mudança desconhecida, de testes ou de workflows: qualificação completa. Auditoria completa semanal. O gate final falha se um grupo exigido não for aprovado.

Nenhuma página, mídia, CSS ou JS público é alterado nesta revisão. Não há garantia de tempo até validar a nova CI. A regra de branch existente exige PR; o conector não tem autorização administrativa para configurar o novo status check como obrigatório. Após validação, recomendar OT release gate e CodeQL como checks exigidos na interface do GitHub. As auditorias históricas permanecem disponíveis, mas não determinam a liberdade de editar textos e CTAs. Alterar o número de perguntas ou a semântica dos eventos ainda exige atualização coordenada dos testes de mensuração. Não há coleta, clique real de WhatsApp ou publicação automática nesta PR.

# OT Architecture Freedom — etapa 1

Base e rollback: 817d9f3aff09edded1b622340d76d77b3e00dafe (PR #145). PR #146 permanece independente.

## Autonomia comercial
Edite diretamente no HTML os campos identificados em scripts/editorial-contract.mjs: assinatura e descrição do hero, textos e destinos dos dois CTAs do hero/contato, introdução, benefícios e botões do diagnóstico. O contrato aceita novos valores válidos, não exige novo hash ou aprovação de uma frase. CTA permite apenas diagnóstico interno, projetos ou WhatsApp institucional com mensagem, sem atributos executáveis. Mantém diagnóstico acessível e contato direto no rodapé comercial. Limites de tamanho, texto simples e checks negativos.

## Proteções
O HTML, JS, CSS, consentimento, catálogo e todos os arquivos públicos desta PR permanecem byte a byte iguais à produção. A projeção de testes é restrita aos slots declarados, nunca usada pelo navegador; a estrutura não editorial continua sob os contratos anteriores. O QA visual passa a avaliar reflow comercial autorizado com limites reais, em vez de exigir geometria anterior idêntica nessas páginas; demais páginas mantêm comparação histórica. Navegação e acesso sem consentimento continuam testados. Não removemos workflows nem proteção da main.

## Operação e limites
Primeira etapa, não migração completa: perguntas e lógica do diagnóstico, H1, SEO/FAQ schema, vídeo, layout estrutural e runtime ainda exigem revisão funcional própria. A PR #146 precisa ser portada e seus deltas funcionais validados separadamente. Os workflows antigos continuam ativos nesta etapa; não alegar redução de tempo de CI até demonstrá-la. Próxima etapa: classificação de risco dos jobs, matriz de checks requerida e testes de comportamento para os componentes restantes.

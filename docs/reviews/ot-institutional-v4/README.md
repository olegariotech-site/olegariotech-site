# OT Institutional V4

Base de comparação `3bea7f812861cedb837924394d983f526e2ed4c1`.

## Evidências visuais

| Área | Comparação |
| --- | --- |
| Abertura em 1366 × 768 | [Antes e V4](hero-1366.webp) |
| Rodapé em 1366 × 768 | [Antes e V4](rodape-1366.webp) |
| Abertura em 390 × 844 | [Antes e V4](hero-390.webp) |

A abertura antiga posicionava o centro da Terra em 305,9 px. Com diâmetro de 537,9 px e cabeçalho fixo de 60 px, cerca de 23 px da esfera podiam ficar atrás do cabeçalho. A V4 usa a altura do cabeçalho e o raio da atmosfera para posicionar o centro inicial em 368,1 px. O diâmetro de 537,9 px e o motor gráfico são compartilhados com a versão anterior.

| Navegador em 1366 × 768 | Rodapé anterior | Rodapé V4 | Redução |
| --- | ---: | ---: | ---: |
| Chromium | 389,91 px | 256,91 px | 34,1% |
| Firefox | 389,62 px | 256,93 px | 34,1% |
| WebKit | 389,45 px | 256,88 px | 34,0% |

O pareamento desktop usa uma grade com altura de 52 px desde a primeira pintura. O eixo vertical dos CTAs se mantém estável quando a fonte institucional termina de carregar.

## HTML, SEO e testes

- As três soluções saem no HTML inicial. O teste de fumaça abre a página com JavaScript desativado e verifica os três títulos, as listas, os CTAs, os contatos do rodapé e a equivalência das sete perguntas com o FAQPage.
- O carregamento inicial em desktop evitou 318.210 bytes de imagens das rotas de oferta e presença digital integrada. A V4 mantém o texto no HTML e carrega as imagens do painel na seleção. Com JavaScript desativado, as imagens continuam disponíveis nos painéis estáticos.
- O catálogo fornece os projetos, links e imagens das soluções e de Vinhedo. Execute `node scripts/build-showroom.mjs` ao editar o catálogo, as soluções ou o FAQ. A opção `--check` verifica se a saída está atualizada.
- A página de Vinhedo aproveita a cobertura já declarada pela OT. Os projetos exibidos ilustram entregas para serviços especializados. Sumaré fica pendente de confirmação da cobertura comercial específica antes da criação do endereço e da inclusão no sitemap.
- [Medições brutas](medicoes.json) incluem Chromium, Firefox e WebKit em 1366 × 768, 1440 × 900, 768 × 1024 e 390 × 844. A captura local usou consentimento negado e requisições externas bloqueadas, incluindo fontes. LCP e CLS desse arquivo são leituras exploratórias do navegador em contexto local. As medições de homologação da versão final ficam no workflow OT Smart QA.

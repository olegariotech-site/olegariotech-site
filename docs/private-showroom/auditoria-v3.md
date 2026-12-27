# Private Showroom V3.0 | Auditoria e homologação parcial

**NO-GO para produção.** A base de desenvolvimento da PR 163 era `5a53991141915eed8d7cec5f77075549cadc51ed`, sobre `dad3a38e32d310bed9932ec795ff93a727e9e1fb`. Ver [manual de operação](ribeiro-migration.md). A PR continua sem pacote real e sem alterações administrativas.

## Fontes

A API de Pages indicou cinco sites públicos com status built, publicação na raiz e sem CNAME próprio. As revisões conferem com o último deployment consultado e o HTML obtido por GET nos cinco endereços foi idêntico ao respectivo index.html do Git. Embora a branch padrão seja main, em três casos ela só contém README. O [cadastro](../../scripts/private-showroom/projects.json) guarda os SHAs completos. Eles identificam o material auditado e não constituem autorização de publicação.

| Projeto | Origem Pages e SHA | Arquivos e bytes Git | Maior arquivo em bytes | Binários únicos usados | Estimativa V3 em MB | Resultado |
|---|---|---:|---:|---:|---:|---|
| Henderson | main · 2e68f32 | 65 · 9.852.074 | 2.460.669 | 42 | 4,05 | Duas páginas, 4 CSS, 2 JS, fontes WOFF2, galeria e Empório. Testar navegação real. |
| Ribeiro | main · 6db0c64 | 82 · 13.460.193 | 862.692 | 63 | 11,81 | 1 CSS, 2 JS, AVIF, WebP, picture, galeria e orçamento. Usar o OTPS1 existente no Acer. |
| Padrão | desenvolvimento-v1 · 2b12941 | 61 · 11.367.618 | 4.383.299 | 41 | 9,99 | 3 MP4, 20 picture, fachada dinâmica, Google Fonts e Google Maps. Mapa bloqueia o pacote. |
| All In | preview-v1 · 800f6c5 | 49 · 31.330.568 | 2.760.916 | 25 | 6,18 | 2 vídeos, menu com data-image e data-srcset, Google Fonts pendente. |
| Atacadão | gh-pages · 965962b | 42 · 71.611.284 | 12.666.164 | 17 | 53,29 | Busca, 5 elementos de vídeo, 4 MP4 no Git. Fontes e orçamento mobile bloqueiam geração. |

Os tamanhos são do grafo alcançável serializado e comprimido em memória mais 49 bytes do envelope, sem gerar pacotes reais. O pacote legado contém outra representação. Não transcodificamos arquivos. Não há suposição de que todos os arquivos do Git devam ir ao cliente.

Nos cinco projetos, a consulta de metadados não indicou forks, releases nem artefatos de Actions listados. Há histórico de deployments e branches adicionais. Não há garantia sobre caches, cópias ou ativos expirados. No ambiente temporário foram verificados os objetos Git, criados bundles completos com branches remotas e tags e restaurados os cinco em espelhos isolados com fsck. Esses dados ficaram fora da PR. Não substituem custódia privada permanente. Repetir no corte e preservar também configurações não versionadas.

## Core, empacotamento e segurança

A capa da PR foi extraída em template, CSS e JS comuns. O logo institucional permanece na origem. O CTA abre wa.me com o texto específico mediante ação do visitante. Não há envio automático, integração de Ads, SDK ou evento institucional novo. Qualquer medição futura precisa de aprovação, consentimento adequado e exclusão de senha, mensagem, nome de cliente e URL completa. Validar passagem para os apps WhatsApp e Business e Web em dispositivos de teste, sem contato real.

O gerenciador local usa Node e Git, com parse5 para HTML. O código administrativo não é carregado pelas capas. Em um repositório servido na raiz, scripts e documentação podem ser baixados. Não colocar credenciais, estados comerciais reais ou dados privados nesses arquivos. Só a pasta privada do operador armazena estados, manifests e diário. O servidor de teste se limita aos arquivos do manifesto.

O gerador lê blobs do commit, resolve HTML, CSS url(), srcset, picture, navegação local, ativos de galerias e atributos dinâmicos revisados. Gera OT-SITE-1 dentro de OTPS1, com identificação de cliente, revisão, páginas e tabela por SHA-256. O sandbox cria Blob URLs locais. O formato anterior de HTML direto continua aceito no piloto. O gerador V2 compartilha as primitivas criptográficas. Não há alteração do Clayton. O sandbox preserva scripts e popups da referência sem allow-same-origin, navegação superior ou submissão nativa de formulários. Links externos e popups continuam exigindo revisão. Formulários com JavaScript local precisam ser testados individualmente.

Este compilador cobre um subconjunto estático. Bloqueia dependências ausentes, módulos, imports CSS, endpoints de formulário e padrões dinâmicos reconhecidos. Não interpreta todo JavaScript, CSS ou SVG. Exige fonte confiável revisada, homologação de cada ação e conferência do tráfego de rede. Não pressupõe licença para fontes, mapas, vídeo ou marca. O iframe do Maps requer decisão específica. Não retirar o sandbox para contorná-la.

AES-256-GCM com AAD de 33 bytes, prefixo OTPS1, salt aleatório de 16 bytes, IV de 12 bytes e tag de 128 bits. PBKDF2-SHA256 com 600.000 iterações. Senha nova de 192 bits por execução. O navegador não transmite a senha ao servidor. Troca exige outro pacote. A posse do arquivo permite tentativas offline. Uma pessoa autorizada pode copiar recursos. Fechar remove o iframe e as referências ativas, sem garantia de apagar memória, cópias, downloads ou cache. Não há expiração, autenticação central ou revogação remota. Proteja a distribuição do loader e do segredo em canais separados.

### Capacidade e hospedagem

Os arquivos versionados da base somam cerca de 109 MB. O conjunto V3 simulado adicionaria cerca de 85 MB por download de todos os projetos, sem cache e sem incluir o tráfego institucional. Compare o artefato real já construído e as transferências mensais antes de liberar. O GitHub bloqueia arquivos acima de 100 MiB. O Pages recomenda até 1 GB no repositório, limita o site publicado a 1 GB e informa limites flexíveis de 100 GB de tráfego mensal e 10 builds por hora, com exceção de workflows personalizados para builds.

Para triagem, a ferramenta bloqueia mais de 48 MiB transferidos ou estimativa acima de 256 MiB de memória, calculada por 2 × pacote + 4 × conteúdo expandido. É uma heurística de engenharia, sem medir GPU, codecs, pixels decodificados ou hardware. Atacadão chega a cerca de 391 MB estimados. Avaliar sob demanda segmentos separados de vídeo com IV único por chave, manifesto autenticado, identificação de versão, ordem e hash de cada segmento, limites de memória e testes de troca, ausência e adulteração. A segmentação ainda não foi implementada.

O GitHub restringe uso do Pages como hospedagem gratuita para negócios on-line e sites principalmente voltados a facilitar transações comerciais ou SaaS. Também desaconselha transações sensíveis como envio de senhas. A descriptografia local evita esse envio, mas não resolve a finalidade comercial. A estratégia de conversão pede confirmação de enquadramento antes de qualquer implantação. Sem validação, manter demonstração local assistida ou distribuir o kit cifrado em canal privado já disponível e autorizado, com servidor local. Essas alternativas não preservam links públicos por si. Não houve contratação ou alteração de plano.

- [Limites e usos do Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [Limites de arquivos Git](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)

## Continuidade das URLs

Na listagem pública foram encontrados 20 repositórios com Pages. Os cinco históricos retornaram 200. Dos outros 15, oito retornaram 301 para domínio próprio, incluindo o institucional, e sete responderam 200. A raiz do usuário e a consulta do repositório olegariotech-site.github.io retornaram 404. Esse resultado não comprova disponibilidade administrativa do nome.

A [documentação dos tipos de site](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) define a raiz do usuário e os caminhos de projeto. [Domínios personalizados](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages) podem ser herdados pelos projetos, salvo substituição individual. Não configurar domínio no router. As fontes consultadas não garantem precedência em colisões nem a retomada do caminho depois de desativar um site de projeto. A raiz ausente impede medir a colisão na conta atual sem criar infraestrutura.

**Prova isolada realizada.** O teste de navegador intercepta apenas requisições HTTP no contexto de teste e serve os cinco arquivos gerados nos caminhos históricos, com destino fixo na OT. Confere destino, nome e remoção de parâmetros não permitidos. Somente UTMs simples e fragmentos de identificador passam. A navegação usa replace e oferece link explícito sem JS. O teste comprova o encaminhamento no navegador, não o roteamento dos servidores do GitHub.

**Prova hospedada ainda necessária.** Em conta de ensaio autorizada sem clientes, crie um site de usuário sem CNAME com os cinco caminhos de teste e marcadores próprios. Em seguida ative sites de projeto homônimos com marcadores diferentes. Registre por GET o corpo, status, cadeia, cabeçalhos e horário dos cinco antes, durante e após despublicar apenas os projetos sintéticos. Teste barra final, index.html, parâmetros e fragmentos em navegador, repita após expirar o cache e compare uma rota de controle. Só aceite o central se o marcador do projeto prevalecer quando ativo e o do usuário reaparecer após a retirada, sem interferência. Repita a validação dos endereços reais em janela autorizada antes de avançar no lote.

**Alternativa mínima.** Cada kit contém `router/SLUG/index.html`. No central, junte apenas essas pastas e .nojekyll. Caso a prova central falhe, sob autorização específica preserve o original com todas as refs em privado, libere o nome de forma coordenada e use repositório novo de histórico vazio com apenas o index gerado na raiz e .nojekyll. Nunca derive o stub do histórico anterior. A troca pode interromper o link até propagar. Se continuidade sem interrupção for indispensável e não houver prova, não faça a troca.

## Evidências e alcance

No HEAD inicial reproduzimos o HTML e os recursos da Ribeiro em memória com o transformador legado, sem cifrar o material real. No teste de layout, o harness local fornece o HTML no ponto em que a descriptografia termina. Chromium, Firefox e WebKit mediram 400 × 790 e 523 × 790 abaixo da barra de 60 px, sem excesso horizontal. Em Chromium, uma variação de DPR entre pai e filho apareceu mesmo com pintura integral. Os controles de escala em documento sintético não reproduziram a área preta. Não há causa raiz demonstrada para o sintoma no Edge.

No WebKit em 390 × 844, 100dvh resultou em 783,984375 px para o iframe. Com altura percentual explícita sobre a caixa fixa, o valor passou a 784 px. A diferença subpixel não explica o defeito grave. A versão V3 inclui diagnóstico local e preserva a grade. A cópia em memória da Ribeiro passou em busca, inclusão no orçamento, abertura e decodificação de foto, painel e encerramento em Chromium e WebKit, nas larguras 400, 523 e 1366. Não houve envio.

A matriz sintética passou nas três engines em 320 × 568, 360 × 800, 390 × 844, 400 × 850, 412 × 915, 523 × 850, 768 × 1024, 1366 × 768 e 1920 × 1080. Firefox usa redimensionamento, Chromium e WebKit usam emulação móvel nas larguras menores. Foram conferidos dimensões exatas, ausência de overflow horizontal, origem opaca, navegação, imagem, diálogo e saída. A 400 px foram testados os cinco links simulados, pacote ausente, senha errada, adulteração, cliente divergente, OTPS1 legado sintético e reabertura. Nenhum aparelho físico ou pacote real foi homologado.

No terminal local foram exercitados cadastro sintético, estado, pacote, rotação, rollback, lote repetido e importação sintética sem eco. O autoteste legado, cinco testes Node, catálogo e smoke institucional nas três engines passaram. O status de integração da PR deve ser verificado no SHA final. Não modificar ORBIT ou assertions caso um teste falhe.

Para repetir, em `scripts/private-showroom` execute `npm ci --ignore-scripts`, `npm test`, `npx playwright install chromium firefox webkit` e `npm run browsers`. Defina OT_EVIDENCE para uma pasta privada se quiser PNGs e JSON. Na raiz rode `node scripts/build-ribeiro-private.mjs --self-test`. Nunca use senha de produção para testes automatizados.

# Catálogo da OLEGARIO TECH

A vitrine e a página de produtos usam `data/catalog.json`. Para cadastrar um trabalho, trocar imagens ou reorganizar os itens, edite os dados e gere a saída. Não é preciso alterar o HTML estrutural, o motor nem os testes para cada novo cliente.

## Atualizar um item

1. Abra `catalog.json` e encontre o ID em `projects` ou `products`.
2. Edite os campos desejados. Mantenha o ID para preservar referências.
3. Coloque as imagens em `assets/img/projetos/<id>/` (ou outra pasta dentro de `assets/img/`). Use nomes versionados, por exemplo `desktop-v2.webp`, para evitar cache antigo.
4. Execute:

```bash
node scripts/manage-catalog.mjs validate
node scripts/build-showroom.mjs
node scripts/verify-catalog.mjs
```

5. Confira a prévia local e envie os dados, as mídias e os arquivos gerados na mesma PR. O CI confere o catálogo, a experiência e as proteções existentes. A publicação continua pelo GitHub Pages após integração normal na `main` protegida.

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# http://127.0.0.1:4173/#projetos
# http://127.0.0.1:4173/produtos/
```

## Cadastrar um projeto ou produto

Crie uma cópia oculta de um item semelhante:

```bash
node scripts/manage-catalog.mjs clone projects novo-cliente kl
node scripts/manage-catalog.mjs clone products novo-produto lucidez
```

Depois edite a cópia no JSON: nome, descrição, categoria, endereço, entregas, imagens e dimensões. Revise os campos herdados antes de definir `enabled: true`. A cópia não herda depoimento ou destaque. Para listar os IDs atuais:

```bash
node scripts/manage-catalog.mjs list
```

O cadastro é por arquivo/comandos locais; esta versão não inclui painel administrativo online.

## Campos dos projetos

| Campo | Função |
|---|---|
| ID (chave do objeto) | Identificador estável em letras minúsculas, números e hífen; comece com uma letra |
| `title`, `text` | Nome e descrição comercial |
| `category` | Categoria exibida; `segment` é compatibilidade histórica e é gerado a partir de `category` |
| `type` | `client` para cliente real, `concept` para demonstração, `solution` para solução própria da OT |
| `enabled` | Exibe ou oculta o item dos seletores e da faixa de provas |
| `rank` | Ordem crescente dentro do grupo; empate usa o ID |
| `label`, `challenge`, `strategy`, `points` | Contexto, desafio, estratégia e entregas |
| `link`, `cta` | Endereço HTTPS e texto do botão |
| `media.desktop`, `media.mobile` | Capturas do site ou apresentação da solução |
| `media.width`, `media.height`, `media.mobileWidth`, `media.mobileHeight` | Dimensões em pixels das duas capturas |
| `media.brand` | Imagens de identidade desktop/mobile com as mesmas quatro dimensões |
| `media.thumbnail` | Miniatura do seletor: `src`, `width`, `height` |
| `thumbnail`, `width`, `height` | Miniatura e dimensões usadas pela faixa de provas |
| `featuredRank`, `featuredImage` | Destaque opcional: ordem e imagem `{src,width,height}`; remova os dois para sair dos destaques |
| `featuredDescription` | Descrição factual opcional do destaque, exibida como texto editorial, sem formato de depoimento |
| `testimonial` | Depoimento opcional de cliente: `quote`, `author`, `source`; use somente avaliação real verificável |

Um conceito usa `media.brand` e não se apresenta como cliente. Uma solução própria recebe o rótulo “Solução OT”. Não há exigência de seis itens ou de uma lista fechada de clientes.

`initialProject` define a abertura. Se estiver oculto, o primeiro item visível abre automaticamente. Pelo menos um projeto deve ficar visível.

A Solução 03 do configurador continua referenciando explicitamente `ripamonti`. Esse registro conserva `solutionPreview` e `testimonial`; ocultá-lo na vitrine não apaga sua referência no configurador. Alterar a referência do configurador é uma mudança de conteúdo/estrutura fora do simples cadastro de um novo item.

## Campos dos produtos

`title`, `text`, `category`, `link`, `cta`, `enabled`, `rank`, `trackingName` e `image: {src,alt,width,height}`. O endereço pode ser checkout HTTPS ou página da solução. O nome de medição é separado do título para preservar a continuidade dos relatórios existentes.

## Regras simples

- Não edite manualmente o trecho gerado da vitrine, o bloco `const projects`, os cards de produtos ou `assets/js/ot-catalog-data.mjs`.
- O gerador valida todos os dados antes de escrever os arquivos públicos. `--check` detecta saída desatualizada sem alterá-la.
- Imagens são arquivos locais raster, com dimensões positivas e limite de 8 MiB por arquivo. Otimize fotos/capturas para a web e informe as dimensões reais.
- URLs precisam usar HTTPS e não podem conter credenciais. HTML nos textos é exibido como texto, sem execução.
- `enabled: false` é controle de exibição, não sigilo: o repositório é público. Não insira credenciais, dados pessoais privados ou materiais internos.
- `main`, dependências, hospedagem e medição seguem seus fluxos existentes. Atualizações de catálogo não exigem novos hashes de aprovação ou exceções por cliente.

## Arquitetura

`catalog.json` → validação e geração → HTML inicial + fixture de QA → motor da vitrine.

| Camada | Arquivos |
|---|---|
| Dados editáveis | `data/catalog.json` |
| Imagens e fotografias | `assets/img/` |
| Identidade e estrutura | HTML fora dos trechos gerados e CSS existente |
| Motor de apresentação | `assets/js/ot-project-showroom.mjs` e faixa de provas em `ot-v2.js` |
| Geração e comandos | `scripts/catalog-lib.mjs`, `build-showroom.mjs`, `manage-catalog.mjs` |
| Validação | `verify-catalog.mjs`, `verify-catalog-browser.mjs` e regressões existentes |

O navegador reutiliza os dados embutidos na página: não precisa buscar o JSON ou a fixture de QA para abrir a vitrine. Sem JavaScript, os destaques, o case inicial e os produtos continuam disponíveis.

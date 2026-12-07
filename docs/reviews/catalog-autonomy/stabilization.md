# Estabilização — PR #143

Base da investigação: 5d6d30573f81d7a6403204d38ac86ced89bcd1ab. Nenhum dado de catálogo ou arquivo público foi alterado nesta etapa.

## Rotação WebKit

Artefato original: run 47718864019, artifact 16017000225. O carregamento WebGL passou, a recuperação de textura para Canvas2D passou; a falha ocorreu depois na continuação WebGL entre seções: três quadros em 1,116 s. O erro não era uma prova de falha do fallback Canvas2D.

Controle no mesmo runner, run 47853624619, job 146748587485: a qualificação com vídeo falhou novamente; sem vídeo, os perfis intermediate-4gb e canvas-4gb passaram as asserções originais (10,827 e 10,363 fps). O custo da captura afeta a medição.

Correção de instrumentação: desabilitar codificação opcional de vídeo na qualificação; manter screenshots e todas as asserções de quadros, ângulo, pixels, geometria, consentimento e desempenho. A amostra longa de 10,5 s dos dois perfis é preservada independentemente do vídeo. Não há redução de limite ou supressão de erro.

## CTA V3

Artefato original: run 47718864089, artifact 16016937601. O href estava correto (/diagnostico-digital/?origem=home), o hit test inicial passou, mas não ocorreu navegação após o clique WebKit/after/360. Não há registro de pedido de navegação nessa tentativa. Ainda não é possível distinguir entrega incorreta do clique e comportamento da aplicação.

Instrumentação adicionada sem alterar o clique: alvo, coordenadas e defaultPrevented dos eventos pointerdown/pointerup/click, além de hit target e retângulo imediatamente antes da ação. As asserções de navegação e os timeouts permanecem intactos.

## Preservação e liberação

Catálogo, seis projetos, quatro produtos, identidade, Analytics, consentimento, SEO, main e PRs independentes preservados. Sem merge ou publicação. GO depende dos resultados do HEAD final e da resolução do CTA; controles diagnósticos nunca substituem gates obrigatórios.

Plano editorial em editorial-next.md; nenhum novo item cadastrado.

## Causa comprovada do CTA

Artefato 16076356231, run 47854772779: WebKit/after/390, pointerdown no CTA do diagnóstico e pointerup no botão Ver projetos reais, ambos em (195,481). O click resultante não pertencia ao link; não houve cancelamento pelo Analytics/atribuição. A sequência de foco/Escape e fechamento do painel deixou rolagem em curso durante a ação.

Correção no teste: cancelar a rolagem gerada pela preparação, posicionar o CTA com scroll instantâneo e exigir quatro frames consecutivos de geometria/scroll estáveis antes do clique físico normal. Sem force, dispatchEvent, navegação programática ou troca do destino; a mesma asserção de navegação e timeout de 30 s permanecem.

## Refinamento após nova qualificação

Run 47857131806 repetiu a falha sem gravação: logo, vídeo não é causa suficiente. A falha aparece no perfil após o cenário high com perda forçada de contexto; o controle em navegador novo passa WebGL, Canvas2D e recuperação da textura. A qualificação passa a isolar cada perfil em um navegador novo, conservando integralmente cenários, asserções, duração e screenshots. É uma correção de isolamento do teste, a confirmar no novo HEAD, sem alteração no renderer público.

Run 47857131865/Firefox: hit test detectou a opção da etapa 4 em y=48 sob o cabeçalho fixo; o scroll nearest de preparação não respeitou a obstrução. A preparação usa scroll instantâneo centralizado antes do hit test e do clique físico. Os seletores, a verificação de alvo desobstruído e os critérios de resposta permanecem. A seleção de tabs V3 também cancela a rolagem da preparação e centraliza o alvo antes do clique nativo; nenhuma asserção é removida.

Decisão final da qualificação: `OT_EARTH_VIDEO='0'`. A gravação WebM fica fora do gate de desempenho porque o encoder interfere na amostragem. Nos runs 47853624619 e 47864475409, a execução WebKit com gravação falhou em `Continuous surface frames`; os controles sem encoder passaram os perfis `intermediate-4gb` e `canvas-4gb`. Portanto, vídeo não é requisito de aprovação e não é produzido pelo gate final. Permanecem obrigatórios a amostra de 10,5 s, as capturas PNG e todas as asserções de quadros, ângulo/pixels, geometria, CLS, desempenho e recuperação de textura. Nenhum limite foi reduzido e nenhum erro foi suprimido. A execução final 47868913636 passou os oito jobs do Gate B com encoder desativado; no WebKit, registrou 12,753 fps em WebGL e 12,084 fps em Canvas2D. `OT_EARTH_VIDEO='0'` é uma decisão intencional de qualificação e não deve ser revertida sem separar a gravação da janela de medição.

## V3 — crash nativo remanescente

Run 47860953646, artifact 16080160607: CTA final aprovado nos três motores, larguras 360/390/430. A suíte principal aprovou sete larguras Chromium, sete Firefox e quatro WebKit, mas registrou page-crash em WebKit/1366 no estágio sweep, antes de cleanup. Não é timeout do destino do CTA, nem aprovação da suíte principal.

A qualificação V3 passa a usar navegador frio por largura, mantendo os mesmos motores, dimensões, conteúdo, interações e asserções. Corrige o compartilhamento de processo nativo/GPU entre perfis mobile fechados e desktop. Qualificação obrigatória precisa confirmar o resultado no HEAD final; nenhum crash é ignorado ou convertido em aprovação.

## Controle combinado de isolamento e gravação

Run 47864475409: a instância isolada com gravação ainda falhou em Continuous surface frames; no mesmo runner, instâncias isoladas sem gravação passaram intermediate-4gb (10,756 fps), canvas-4gb (10,748 fps) e recuperação da textura. Os controles anteriores mostram que retirar vídeo sem isolamento também não basta. A qualificação final usa isolamento por navegador e remove apenas a carga do encoder, conservando a amostra longa de 10,5 s, todas as asserções numéricas e screenshots. Vídeos diagnósticos anteriores continuam nos artefatos; não qualificam a aplicação nem substituem qualquer critério.

## Controle do motor nativo da V3

Run 47866260743 repetiu o page-crash no sweep, apesar do navegador frio por largura. Logo, o isolamento não comprova resolução do crash e não há GO V3. O timeout do CTA permaneceu corrigido nos três motores. Foi acrescentado controle pós-falha restrito a WebKit/1366, executando a mesma suíte e os mesmos limites com Playwright 1.62.1, versão já usada no Gate B. A qualificação original 1.56.1 permanece obrigatória e sua falha não é suprimida; esse controle serve apenas para distinguir o motor do comportamento da aplicação.

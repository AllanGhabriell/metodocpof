# Academia CFOP 5.12 — acabamento e correções de CSS

## Diagnóstico
A regra de tamanho genérico de botão em cfop-consistency.css tinha especificidade maior que a regra do interruptor e da engrenagem. O avatar mantinha largura legada de 76px enquanto a coluna tinha 64px. Os botões de destinos administrativos herdavam flex-direction:column, align-items:flex-start, text-align:left e alturas distintas para links e botões. O menu de treinamento estava dentro de main (contexto z-index:1 definido por cursor-glow.css), abaixo da topbar (5000), portanto o z-index:5200 do filho não resolvia o conflito.

## Correções
Regras gerais excluem controles especiais; interruptor dimensionado por variáveis e posição do círculo relativa à área interna, sem padding de botão textual; engrenagem centralizada com SVG simétrico. Foto e coluna usam a mesma variável, com margem para moldura, nome alinhado no centro, espaçamento responsivo. Destinos administrativos compartilham dimensões, alinhamento e quebra de texto. Menu deslocado para filho direto do body nos três treinadores, mantendo a ordem das camadas e os mesmos controles, eventos e atalhos. Limites de viewport e rolagem internos preservados. CSS e scripts modificados têm URLs novas; cache atualizado. Sem alteração de dados, XP, algoritmos, regras de treinamento, Timer ou CROSS.

## Validação
Testes automatizados de regressão verificam os contratos CSS, hierarquia DOM, estados acessíveis e URLs. Não substituem validação visual autenticada em dispositivos reais.

A suíte inclui verificação geométrica em Chromium/Chrome quando instalado, usando folhas de estilo na ordem real e casos de teste sem autenticação: perfis e menus em larguras de 320–1280 px. Não consulta nem altera dados reais.

Primeira execução em Chromium identificou que o painel desktop podia extrapolar a viewport. A altura máxima foi recalculada com o deslocamento superior real; a suíte é executada novamente antes da integração.

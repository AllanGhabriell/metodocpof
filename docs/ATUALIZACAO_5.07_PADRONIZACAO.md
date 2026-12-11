# Academia CFOP — 5.07

## Escopo
Padronização das telas gerais com base na identidade da página inicial; preservação dos modos, regras, banco de dados, gamificação e telas F2L, OLL, PLL e CROSS. Timer: somente visualização do cubo e remoção do atalho redundante de perfil; cronômetro, histórico e evolução interna preservados.

## Navegação
Página inicial como ponto de entrada: perfil, menu de ferramentas, evolução e Timer. Desafios permanecem no menu; no perfil ficam os recursos da conta, incluindo administração para usuários autorizados. Rotas existentes continuam disponíveis; as ferramentas administrativas mantêm retorno ao perfil. Indicador de sequência deixa de duplicar o acesso à evolução.

## Interface
CSS compartilhado e escopado ao Studio, altura mínima de controles 44 px, espaçamento e tipografia compactos. Agrupamentos relacionados usam details/summary; conquistas têm rolagem interna; compartilhamento agrupado. Indicadores de velocidade, metas e treino continuam disponíveis. Estado aberto dos grupos e posição de rolagem da coleção preservados durante renderizações da mesma tela.

## Timer
Toque ou clique no cubo alterna tamanho; arrastar gira o cubo ampliado; Enter alterna tamanho com foco na visualização. O relógio mantém seu controle próprio. Preferência de tamanho preservada localmente. O texto e o botão de expansão foram removidos.

## Validação
Verificações automatizadas na CI. Os testes que exigiam atalhos duplicados, navegação anterior ou botão de ampliar foram ajustados para a nova especificação, mantendo as verificações de autorização, rotação, acesso e operação do Timer. O restante da suíte não foi alterado para esconder falhas. Inspeção visual em dispositivos reais continua necessária. Sem migração de banco ou alteração de pontuação.

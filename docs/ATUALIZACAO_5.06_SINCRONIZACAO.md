# Academia CFOP 5.06 — desempenho

Escopo: sem alteração de CSS, gamificação, algoritmos ou banco de dados. Consultas independentes em paralelo, identidade e XP em cache por conta, patente de criador em cache somente para apresentação, atualização silenciosa, deduplicação de consultas de identidade e extras, redução de debounce de 1200 para 300 ms. Imagens estáticas públicas podem usar cache e revalidar em segundo plano. Bibliotecas continuam respeitando RLS e publicação.

O cache não concede privilégios; permissões continuam verificadas no servidor. A primeira visita e o primeiro login dependem da rede. O salvamento remoto continua sujeito à confirmação do Supabase e à resolução de conflitos existente. Não há promessa de latência zero. Medir em navegador real com cache frio/quente, troca de conta, login, treino, perda de rede e salvamento antes de declarar ganhos quantitativos.

Validação inicial: 165/185 testes passaram (20 falhas idênticas à 5.05, que tinha 162/182). Os três novos testes estruturais passaram. A autenticação libera a interface após confirmação da sessão; consultas complementares continuam assíncronas. A sincronização verifica a identidade da conta antes de aplicar respostas.

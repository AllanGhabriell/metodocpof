# V 5.14 — Inicialização estável dos treinos

- F2L, OLL e PLL: eventos de cache, rede e permissões não escolhem nem exibem casos antes da conclusão da inicialização.
- A barreira de prontidão inclui a leitura complementar da base do fundador; a ponte e a biblioteca compartilham a mesma instância de autenticação.
- Atualizações preservam um caso válido e evitam redesenhar conteúdo idêntico. Casos removidos são substituídos por casos não excluídos, respeitando a ocultação competitiva. Sessões concluídas não são reabertas.
- Sorteio, modos, pré-carregamento, histórico e dados armazenados mantidos. Cross tem inicialização independente, não alterada.
- Versão central e cache atualizados. Sem migração de banco.

Teste: `node --test v2/tests/trainer-startup-stability.test.mjs`. A suíte completa é executada pelo workflow CFOP Checks após publicação.

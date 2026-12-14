# V 5.15 — Carregamento rápido e visível dos treinos

- F2L, OLL e PLL exibem um indicador de carregamento já no HTML, antes da sincronização ou carregamento dos scripts. O indicador permanece até a imagem atual estar pronta, ou até a apresentação da tela de conclusão, máscara competitiva ou indisponibilidade de casos.
- A inicialização consulta apenas os casos da etapa aberta. O catálogo e os padrões públicos continuam sendo consultados e as permissões necessárias para a base privada continuam sendo aguardadas. Não se consulta a lista de rascunhos nem se repete a sincronização na abertura do treinador. O Studio mantém a sincronização completa.
- A leitura da rede começa em paralelo com a leitura local. A persistência do cache não bloqueia a apresentação. O caso não é escolhido enquanto a base ainda está sendo determinada.
- A fila de imagens reserva capacidade para a solicitação prioritária, promove imagens já enfileiradas e limita o pré-carregamento especulativo. Promessas de tarefas descartadas são encerradas.
- O bloqueio contra o sorteio duplo da V 5.14 permanece. Banco, histórico, modos, layout e Cross não foram modificados funcionalmente.
- Versão central e cache atualizados.

Validação: seis testes específicos executados em ambiente JavaScript simulado, mais verificações de sintaxe. A suíte completa é executada pelo workflow após publicação. A latência real depende da conexão, tamanho das imagens e servidor; não foi medida no navegador.

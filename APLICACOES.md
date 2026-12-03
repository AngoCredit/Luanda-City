# Aplicações do Luanda Link

O Luanda City carrega as aplicações a partir de `docs/index.html`. Cada aplicação tem um ficheiro próprio e é registada com `registarAplicacao({id, nome, icone, abrir})`. A função `abrir(secao, sinal)` recebe a secção do telemóvel e um `AbortSignal`. Usa o sinal para interromper animações e ignorar respostas pendentes ao fechar o telemóvel ou mudar de aplicação.

## Serviços comuns

- `catalogo` é um `Map` indexado por identificador OSM, como `way/36963342`. Cada local tem `osm`, `name`, `x` e `z`. Os dados vêm dos ficheiros `locais.json` e `estabelecimentos.json`.
- `posicao()` devolve a posição atual do jogador. `marcar(ponto)` abre o GPS e traça o caminho para o local.
- `progresso.ler(grupo)` devolve um `Map` de chaves para pontos. `progresso.gravar(grupo, item, pontos)` mantém o melhor valor e devolve-o. O progresso fica no Supabase para uma personagem online e no navegador para um visitante ou uma personagem local.
- A tabela `luanda_progresso_apps` guarda registos pessoais. Mecânicas com créditos, bens partilhados ou prémios usam as regras de validação do servidor, como a Rotina urbana.

- `abrirAplicacao(id)` permite mudar de aplicação sem fechar o telemóvel. A aplicação anterior recebe o sinal de encerramento.

## Aplicações ligadas

- `roteiros.js` usa o catálogo e o GPS para registar visitas a pontos reais de Luanda.
- `penaltis.js` permite jogar nos campos mapeados e guardar um recorde pessoal por campo.
- `agenda.js` apresenta a programação do jogo na hora de Luanda e liga às aplicações relacionadas.
- `biscates.js` usa o GPS para recolhas e entregas. A função `luanda_biscate` valida as etapas e atualiza os créditos da personagem na mesma operação.
- `rotina.js` usa o registo de aplicações e o GPS comum. As ações económicas passam pela função `luanda_rotina`.
- As viagens em `servicos.js` usam a mesma abertura do GPS para marcar o embarque.

Os módulos que dependam de multijogador, bens, administração ou pagamentos precisam de contratos próprios no servidor. Para adicionar um tipo de progresso pessoal, inclui o grupo, as chaves e os limites esperados numa migração.

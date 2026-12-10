# Luanda City

## Jogar

Abre a cena principal com o Godot 4.7.2 ou serve a pasta docs com um servidor HTTP estático. Para o GitHub Pages, usa docs como pasta de publicação. Para testar no computador, executa python -m http.server 8765 --bind 127.0.0.1 --directory docs na raiz do repositório.

No jogo web, J ativa o voo, WASD ou as setas controlam a direção, Espaço sobe e Q desce. Em dispositivos táteis, usa Voar, Subir e Descer com o joystick. A câmara acompanha a direção durante o voo. Durante o voo, U ou o botão Vista da cidade inicia uma subida rápida até 20 000 m e enquadra toda a área jogável. I ou Subir a 80 000 m inicia a subida adicional. Seguir jogador volta à câmara próxima. J ou Pousar inicia a descida automática, que espera se o chão estiver ocupado. Ao tocar no chão, o jetpack é retirado automaticamente. F entra na viatura disponível junto à chegada, E abre a porta de uma residência do catálogo e R recolhe o dinheiro de um NPC derrotado. Os botões no ecrã oferecem as mesmas ações.

O seletor de locais permite explorar a cidade. Em Vida em Luanda, escolhe o modo local ou entra com uma conta por email. WASD e as setas deslocam a personagem, a roda do rato altera o zoom, Enter abre a fala e Esc fecha o painel. O turno de trabalho dura 30 segundos. A decoração é guardada no inventário da casa. As amizades e relações entre jogadores requerem aceitação do destinatário. Os gestos e a conversa são transmitidos por consulta periódica.

Para falar por voz no jogo web, abre o telemóvel, entra em Amigos e escolhe Convidar para voz junto de um amigo online. A chamada começa após a aceitação e os controlos de silêncio e encerramento ficam no ecrã do jogo. A migração de voz disponibiliza a sinalização. O áudio segue diretamente entre navegadores via WebRTC. Redes que impeçam a ligação direta exigem um serviço TURN.

## Dados e serviços

A simulação local é guardada no navegador ou em user:// no Godot. O multijogador usa Supabase Auth e a função luanda_vida_action no projeto Luanda City. O cliente contém apenas a chave publicável. O ficheiro supabase/luanda_vida.sql regista o esquema já aplicado. As tabelas da simulação ficam num esquema privado e as regras de saldo e de convites são verificadas no servidor. A autenticação usa confirmação de email conforme a configuração do projeto. Aplica a migração de vida urbana no ambiente de testes antes de ativar o voo online, a recolha de dinheiro de NPCs e as interações presenciais com residências.

No Godot, a variável GOOGLE_MAPS_STATIC_KEY permite usar o minimapa Google com a Maps Static API ativa.

O jetpack usa um modelo editável em `blender/jetpack-luanda.blend`. Para regenerar o modelo e a malha do jogo, executa `blender --background --python tools/gerar-jetpack.py` a partir da raiz.

## Cartografia

Dados © colaboradores do OpenStreetMap, disponíveis sob ODbL 1.0. O recorte cartográfico dos setores e do modelo deriva do extrato de Angola da Geofabrik. As alturas estimadas, a vegetação ilustrativa e as fases dos semáforos são aproximações para o jogo.

Carrega em **M** ou toca no minimapa para abrir o mapa de Luanda. **Vista geral** enquadra toda a área jogável. Aproxima para ver os edifícios e locais. O fundo cartográfico usa a geometria dos setores 3D e o GPS mantém a rede rodoviária do jogo. Depois de alterar os setores, regenera o fundo e as imagens de detalhe com `python tools/gerar-mapa-luanda.py`.

[OpenStreetMap e atribuição](https://www.openstreetmap.org/copyright) · [Extrato de Angola](https://download.geofabrik.de/africa/angola.html) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

O pavimento da missão usa [Asphalt 04, da Poly Haven](https://polyhaven.com/a/asphalt_04), disponibilizado sob [CC0](https://polyhaven.com/license).

O painel em /admin.html usa Supabase Auth. Os convites ficam no esquema privado luanda_gestao e só se convertem em acesso após confirmação do email. As definições são versionadas e o jogo lê a versão publicada no arranque. Ao acrescentar uma opção de gestão, implementar a validação na base de dados, o campo em docs/admin.js e o comportamento no módulo do jogo, mantendo os valores atuais como predefinições.

## Percurso pela Marginal e Baixa

Em **Telemóvel → Roteiros → Marginal e Baixa**, escolhe **Iniciar percurso**. O GPS indica as aproximações rodoviárias à Fortaleza de São Miguel, aos Coqueiros, à Mutamba, ao Museu da Moeda e ao Palácio de Ferro. O próximo destino aparece ao chegar. As paragens do jogo usam pontos OpenStreetMap, com aproximações rodoviárias junto aos locais.

### Palácio de Ferro e Fortaleza de São Miguel

Os dois exteriores substituem os volumes genéricos do mapa WebGL. Em **Telemóvel → Jogo → Ir para**, escolhe **Palácio de Ferro** ou **Fortaleza de São Miguel de Luanda** para chegar pela rua. Também podes seguir o percurso pela Marginal e Baixa.

A implantação segue os contornos OpenStreetMap [408043157](https://www.openstreetmap.org/way/408043157) e [1124468591](https://www.openstreetmap.org/way/1124468591), sob ODbL. Os pormenores das malhas foram modelados a partir de referências públicas do [Palácio](https://welcometoangola.co.ao/directorio/palacio-de-ferro/) e da [Fortaleza](https://www.museuexea.org/fortificacoes/fortaleza-de-sao-miguel). As alturas, volumes secundários e acabamentos são aproximações. A visita é exterior.

## Mostruário urbano V2.1

Abre [o laboratório jogável](docs/laboratorio-v42/index.html) e escolhe um modelo no seletor **Modelo**. Os 13 GLB foram exportados em metros a partir do script original. Gera-os novamente com Blender 5.3 a partir da raiz do projeto:

```sh
blender --background --python-exit-code 1 --python tools/luanda_urban_assets_v2_1.py -- --output <pasta-de-exportacao>
```

No jogo WebGL principal, abre o telemóvel e vai às opções de navegação. Seleciona **Moradia Talatona 1** ou **Moradia Talatona 2** em **Ir para**. Entra a pé pelo portão pedonal e carrega em **E** junto à porta para visitar o interior comum. A visita está disponível também para visitantes do jogo.

Os dois lotes de 22 × 22 m foram verificados contra a geometria existente do setor `-3_6`, incluindo o terreno, as vias, os edifícios e as demais superfícies. São pontos de visita do mapa. O catálogo de imóveis, os preços e as permissões de compra ou arrendamento conservam o comportamento atual.

Os efeitos gravados de trânsito, margem, vento, motor e passos têm as fontes e licenças no [ficheiro de créditos do áudio](docs/assets/audio-cidade/CREDITOS.md).

## Instalar a Luanda City

No ecrã de acesso, escolhe **Instalar jogo**. No Safari para iPhone e iPad, usa **Partilhar → Adicionar ao ecrã principal**. No PC e no Android, o navegador pode mostrar a opção de instalação na barra de endereço ou no menu.

O mapa carrega por ordem de proximidade, com até três pedidos de sectores em simultâneo em ecrãs tácteis e cinco nos restantes. O navegador pode reutilizar sectores e modelos versionados em arranques seguintes. As contas e o multiplayer continuam a usar a ligação online.

O lançador portátil para Windows abre luandacity.online numa janela do Edge. Quando o Edge está indisponível, abre o navegador predefinido. Para compilar o lançador com o C# do .NET Framework, executa `tools/instalacao/windows/compilar.ps1 -Saida Luanda-City-Windows.exe` em PowerShell.

## Rifle de pulso

O rifle inicial está disponível quando o jogador está a pé. Usa **X** para alternar a mira, **Q** para alternar entre **1×, 2×, 3× e 8×**, e **Z** para disparar. A roda do rato ajusta o zoom enquanto miras. Em ecrãs tácteis, usa **Mira**, **Zoom** e **Disparar**. A mira destaca a silhueta dos condutores do trânsito simulado.

A câmara fica sobre o ombro do jogador em **1×**, **2×** e **3×**. Em **8×**, passa para a vista telescópica.

O disparo produz som sintetizado, clarão e faíscas no primeiro impacto. A bala pode atingir peões, viaturas e superfícies com colisão no mapa. Os danos de NPCs e do trânsito são locais à sessão. Os sons do disparo, da manipulação e do zoom seguem o volume de efeitos do jogo.

No trânsito simulado, a viatura começa a deitar fumo ao segundo impacto. Ao quarto fica imobilizada e arde durante 18 segundos. Depois de o fogo se apagar, o destroço escurecido continua a bloquear a passagem durante 30 minutos na sessão.

Em **Telemóvel → Registo RP**, cada NPC abatido vale 1 RP, com mais 1 RP por acerto na cabeça. O registo é guardado neste navegador por perfil.

O modelo [Sci-fi Weapon (Gameready Gun / Rifle)](https://sketchfab.com/3d-models/sci-fi-weapon-gameready-gun-rifle-eca46c628f49410081eb73391c62b4ca), de [gbarzu](https://sketchfab.com/gbarzu), tem licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Esta adaptação reduz a geometria, converte as texturas em cores por vértice e redimensiona a arma para o jogo.

## Paragens de candongueiro

Em **Telemóvel → Jogo → Ir para**, o grupo **Paragens de candongueiro** leva à Mutamba, Maianga, IMEL, Jumbo, Catetão, Cassequel, Triângulo e Rocha Pinto. As placas de jogo e os peões à espera são colocados junto aos pontos cartográficos publicados no OpenStreetMap. Para embarcar, usa **Telemóvel → Serviços → Candongueiro**. O serviço de candongueiro usa o Hiace azul e branco. Os pedidos de viatura privada usam carros ligeiros.

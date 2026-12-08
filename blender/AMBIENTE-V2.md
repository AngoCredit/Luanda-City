# Ambiente V2 — produção Blender

## Gerar os 29 modelos
Abrir uma cópia local da branch `talatona-villas-v2`. Executar a partir da raiz do repositório, com Blender 5.3 ou versão compatível:
```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python-exit-code 1 --python "blender/gerar_ambiente_v2.py"
```
O script limpa apenas a cena de trabalho do Blender iniciado em modo background. Não correr sobre uma cena pessoal aberta. Produz .blend em blender/ambiente-v2/ e GLB, BIN estático e manifest.json em docs/assets/ambiente-v2/.

## Formatos
- GLB: geometria, materiais e animação (mar, cachorro).
- BIN: triângulos não indexados, posição XYZ + RGB em seis float32 little endian; stride 24 bytes. Sem animação nem cabeçalho. Eixos compatíveis com o renderer WebGL próprio. Não usar o leitor de personagens rigged de docs/blender.js para estes BIN.
- Manifesto: lista de assets, contagem de triângulos, orientação, estratégia de colocação e colisão. Os campos placement/collision são metadados, não uma implementação de física.

## Implantação real e publicação
1. Validar cada export e orçamento de triângulos. Os modelos são protótipos modulares, não mapas de altitude reais.
2. Criar camada de implantação por setor de 2 km, usando a geometria geográfica existente; nunca substituir estradas, GPS ou piso com coordenadas arbitrárias.
3. Ajustar elevação e declives com dados de altitude e superfície validados; atualizar malha visual, colisões, navegação e condução em conjunto. Manter a origem dos lotes existentes e confirmar folga de 11,4 x 13,7 m em Talatona.
4. Usar geometria de estrada existente para curvas e interseções. Respeitar largura, prioridade, sentidos, cruzamentos, passeios e transições urbano/rural. Validar sinais antes de colocar; não acrescentar STOP indiscriminadamente.
5. Posicionar árvores e postes fora das faixas de rodagem, portas e edifícios; aplicar instancing/LOD e limites de visibilidade. Luzes nocturnas exigem lógica do motor; materiais por si só não iluminam a cidade. Semáforos exigem ciclos e regras de trânsito.
6. Classificar a costa por evidência geográfica (praia, rocha, infraestrutura); validar terra/mar com docs/piso.js e docs/costa.js. A animação GLB é apenas amostra; adaptar o shader de mar existente para superfície contínua e espuma opcional.
7. Cachorros: integrar animações e comportamentos no sistema existente, validar trajetos, evitar água, estradas movimentadas e edifícios. O modelo exporta um ciclo demonstrativo de andar, sem IA.
8. Testar desktop/mobile, FPS, memória, colisões, voo, GPS, veículos, missões e sistema imobiliário. Só depois ativar em produção.

## Estado
Gerador Python versionado; não executado neste ambiente. Exportações, implantação, testes e publicação ainda pendentes. Não confundir o protótipo WebGL anterior das moradias com a geração Blender.

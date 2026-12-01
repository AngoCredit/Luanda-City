# Ativos 3D de Luanda City

Os modelos leves selecionados da pasta `Downloads/3d para o jogo` ficam em `ativos/` e são carregados pelo `ativos-3d.js`. O carregador entende GLB com múltiplas malhas, materiais, transformações de nó e índices de 8, 16 ou 32 bits.

## O que já entra na cena

- `tree_low_poly_lowpoly.glb`: vegetação da marginal;
- `bridge_road_lowpoly_2.glb`: ponte/ligação rodoviária;
- `slum_area_village_lowpoly.glb`: bairro de baixa densidade;
- `free_pack_-_boxes.glb`: caixas das missões;
- `land_rover_defender_milicija.glb`, `2005_toyota_hiace.glb` e `2006_chevrolet_impala.glb`: tráfego e serviços;
- `md_500.glb` e `dc-9-15_template.glb`: helicóptero e avião no céu;
- `Weyni.glb`: reservado para substituir o protagonista depois de converter as animações.

As posições são ancoradas à rota existente, por isso o mapa e os locais reais não são substituídos. O catálogo completo e a lista dos modelos que precisam de conversão estão em `catalogo-3d.json`.

## Antes de publicar modelos grandes

Modelos acima de aproximadamente 15 MB devem passar pelo Blender: remover câmaras e luzes, aplicar escala, reduzir materiais/texturas, criar LOD e exportar GLB. Os ficheiros de cenário de 30–80 MB permanecem como fonte até essa optimização; publicar todos de uma vez faria o carregamento inicial e o telemóvel ficarem lentos.

Para cada modelo optimizado:

1. Abrir no Blender e aplicar `Ctrl+A > Scale`.
2. Limitar texturas a 1K/2K e usar materiais PBR simples.
3. Criar uma versão LOD1 para distância e exportar `glTF 2.0 (.glb)`.
4. Copiar o GLB para `docs/modelos/ativos/` e adicionar o papel no catálogo.

O carregamento é assíncrono e só desenha o ativo quando a câmara está a menos de 145 unidades, mantendo a jogabilidade responsiva.

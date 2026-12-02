# Protagonista no Godot

`jogador.tscn` usa `Protagonista_Luanda.glb`, gerado a partir do FBX de 65
ossos Mixamo. A raiz é `mixamorig:Hips`. As rotações dos clips anteriores
foram adaptadas à pose de repouso do novo esqueleto no Blender. O fluxo
`blender/preparar_protagonista.py` gera o GLB e um Blend editável com
texturas empacotadas. O script `blender/exportar_protagonista_web.py`
gera o pacote WebGL a partir desse Blend.


## Auditoria histórica do `Weyni.glb`

- 78 ossos;
- osso raiz: `BoneRoot`;
- cadeia central: `BoneRoot → Hip → Pelvis → Waist → Spine01 → Spine02 → NeckTwist01 → NeckTwist02 → Head`;
- braços, mãos, dedos, pernas, pés e dedos dos pés estão presentes nos dois lados;
- o ficheiro original não contém animações embutidas.

O Blender retargeta as ações do protagonista atual para este esqueleto e gera `Weyni_animado.glb`, com 30 clips, incluindo `Idle`, `Walk`, `Run`, `Jump`, `CrouchWalk`, `Wave` e `SwimIdle`. A tabela de nomes real está em `weyni-bones.json`.

`jogador.tscn` usa `CharacterBody3D`, colisão cápsula e `AnimationTree` para repouso, caminhada, corrida e salto. A aceleração, desaceleração, gravidade e rotação são controladas por `jogador.gd`.

Referências oficiais:

- [AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html)
- [Retargeting de esqueletos 3D](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/retargeting_3d_skeletons.html)
- [CharacterBody3D](https://docs.godotengine.org/en/stable/tutorials/physics/using_character_body_3d.html)

## Movimentos FBX do Weyni

`Weyni_fbx_animado.glb` era o modelo usado por `jogador.tscn`. Os clips foram
retargetados no Blender para o esqueleto real do Weyni. `RunFBX` substitui a
corrida anterior; `JumpDown`, `FallRoll` e `KneelingDown` ficam disponíveis no
`AnimationPlayer` para os estados de salto, queda/rolamento e ajoelhar.

`Running (1).fbx` não é importado porque duplica `Running.fbx`. O inventário
completo, incluindo os nomes dos ossos e dos clips, está em
`fbx-movimentos.json`.

## Táxi Toyota Hiace

O `taxi_hiace_luanda.glb` é a versão azul/branca do Toyota Hiace 2005. Para o
renderer WebGL, a mesma malha otimizada está em `docs/modelos/taxi-hiace.bin`;
os táxis de transporte e os táxis que circulam na rua usam esse asset quando
ele está disponível, com fallback procedural azul/branco.

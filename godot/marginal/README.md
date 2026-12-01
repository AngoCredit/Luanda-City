# Protagonista Weyni no Godot

## Auditoria do `Weyni.glb`

- 78 ossos;
- osso raiz: `BoneRoot`;
- cadeia central: `BoneRoot → Hip → Pelvis → Waist → Spine01 → Spine02 → NeckTwist01 → NeckTwist02 → Head`;
- braços, mãos, dedos, pernas, pés e dedos dos pés estão presentes nos dois lados;
- o ficheiro original não contém animações embutidas.

O Blender retargeta as ações do protagonista atual para este esqueleto e gera `Weyni_animado.glb`, com 30 clips, incluindo `Idle`, `Walk`, `Run`, `Jump`, `CrouchWalk`, `Wave` e `SwimIdle`. A tabela de nomes real está em `weyni-bones.json`.

`jogador.tscn` usa `CharacterBody3D`, colisão cápsula e `AnimationTree` com blend 1D Idle/Walk/Run. A aceleração, desaceleração, gravidade e rotação são controladas por `jogador.gd`.

Referências oficiais:

- [AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html)
- [Retargeting de esqueletos 3D](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/retargeting_3d_skeletons.html)
- [CharacterBody3D](https://docs.godotengine.org/en/stable/tutorials/physics/using_character_body_3d.html)

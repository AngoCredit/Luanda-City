class_name JogadorLuanda
extends CharacterBody3D

@export var velocidade_andar := 2.15
@export var velocidade_corrida := 6.2
@export var aceleracao := 20.0
@export var desaceleracao := 26.0
@export var gravidade := 18.0
@export var salto := 5.2

@onready var modelo: Node3D = $Weyni
var animation_player: AnimationPlayer
var animation_tree: AnimationTree
var blend_position := 0.0

func _ready() -> void:
	_configurar_animacao()

func _configurar_animacao() -> void:
	animation_player = modelo.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if animation_player == null:
		push_warning("Weyni: AnimationPlayer não encontrado")
		return
	var blend := AnimationNodeBlendSpace1D.new()
	# A corrida FBX retargetada substitui a corrida antiga; os restantes
	# movimentos do pacote base (Idle/Walk) continuam a ser reutilizados.
	var corrida := "RunFBX" if animation_player.has_animation("RunFBX") else "Run"
	var nomes := {"Idle": -1.0, "Walk": 0.35, corrida: 1.0}
	for nome in nomes:
		if not animation_player.has_animation(nome):
			continue
		var anim := AnimationNodeAnimation.new()
		anim.animation = StringName(nome)
		blend.add_blend_point(anim, nomes[nome])
	animation_tree = AnimationTree.new()
	add_child(animation_tree)
	animation_tree.anim_player = animation_tree.get_path_to(animation_player)
	animation_tree.tree_root = blend
	animation_tree.active = true

func _physics_process(delta: float) -> void:
	var vida := get_parent().get_node_or_null("Vida")
	if vida and vida.pagina != "":
		velocity = Vector3.ZERO
		_atualizar_animacao(0.0)
		return
	var entrada := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	var direcao := Vector3(entrada.x, 0.0, entrada.y)
	var correndo := Input.is_key_pressed(KEY_SHIFT)
	var limite := velocidade_corrida if correndo else velocidade_andar
	if direcao.length_squared() > 0.001:
		direcao = direcao.normalized()
		var alvo_rotacao := atan2(direcao.x, direcao.z)
		modelo.rotation.y = lerp_angle(modelo.rotation.y, alvo_rotacao, minf(1.0, delta * 12.0))
	var alvo_velocidade := direcao * limite
	var taxa := aceleracao if alvo_velocidade.length() > velocity.length() else desaceleracao
	velocity.x = move_toward(velocity.x, alvo_velocidade.x, taxa * delta)
	velocity.z = move_toward(velocity.z, alvo_velocidade.z, taxa * delta)
	if not is_on_floor():
		velocity.y -= gravidade * delta
	elif Input.is_action_just_pressed("ui_accept"):
		velocity.y = salto
	else:
		velocity.y = -0.15
	move_and_slide()
	_atualizar_animacao(Vector2(velocity.x, velocity.z).length())

func _atualizar_animacao(velocidade: float) -> void:
	if animation_tree == null:
		return
	var alvo := clampf(velocidade / velocidade_corrida, 0.0, 1.0)
	blend_position = lerpf(blend_position, alvo, 0.14)
	animation_tree.set("parameters/blend_position", blend_position)

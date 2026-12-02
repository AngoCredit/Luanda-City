class_name JogadorLuanda
extends CharacterBody3D

@export var velocidade_andar := 2.15
@export var velocidade_corrida := 6.2
@export var aceleracao := 20.0
@export var desaceleracao := 26.0
@export var gravidade := 18.0
@export var salto := 5.2

@onready var modelo: Node3D = $Modelo
var animation_player: AnimationPlayer
var animation_tree: AnimationTree
var blend_position := 0.0
var tem_salto_animado := false

func _ready() -> void:
	_configurar_animacao()

func _configurar_animacao() -> void:
	animation_player = modelo.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if animation_player == null:
		push_warning("Protagonista: AnimationPlayer não encontrado")
		return
	var blend := AnimationNodeBlendSpace1D.new()
	# A corrida FBX retargetada substitui a corrida antiga; os restantes
	# movimentos do pacote base (Idle/Walk) continuam a ser reutilizados.
	var corrida := "RunFBX" if animation_player.has_animation("RunFBX") else "Run"
	blend.min_space = 0.0
	var nomes := {"Idle": 0.0, "Walk": velocidade_andar / velocidade_corrida, corrida: 1.0}
	for nome in nomes:
		if not animation_player.has_animation(nome):
			continue
		var anim := AnimationNodeAnimation.new()
		anim.animation = StringName(nome)
		animation_player.get_animation(nome).loop_mode = Animation.LOOP_LINEAR
		blend.add_blend_point(anim, nomes[nome])
	var arvore := AnimationNodeBlendTree.new()
	arvore.add_node("Locomocao", blend, Vector2(0, 0))
	tem_salto_animado = animation_player.has_animation("Jump")
	if tem_salto_animado:
		var clip := AnimationNodeAnimation.new()
		clip.animation = &"Jump"
		var evento := AnimationNodeOneShot.new()
		evento.fadein_time = 0.09
		evento.fadeout_time = 0.15
		arvore.add_node("Salto", clip, Vector2(0, 160))
		arvore.add_node("Acao", evento, Vector2(240, 0))
		arvore.connect_node("Acao", 0, "Locomocao")
		arvore.connect_node("Acao", 1, "Salto")
		arvore.connect_node("output", 0, "Acao")
	else:
		arvore.connect_node("output", 0, "Locomocao")
	animation_tree = AnimationTree.new()
	add_child(animation_tree)
	animation_tree.anim_player = animation_tree.get_path_to(animation_player)
	animation_tree.tree_root = arvore
	animation_tree.active = true

func _physics_process(delta: float) -> void:
	var vida := get_parent().get_node_or_null("Vida")
	visible = vida == null or vida.em_jogo
	if not visible:
		velocity = Vector3.ZERO
		return
	if vida and vida.pagina != "":
		velocity = Vector3.ZERO
		_atualizar_animacao(0.0)
		return
	var setas := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	var wasd := Vector2(
		int(Input.is_physical_key_pressed(KEY_D)) - int(Input.is_physical_key_pressed(KEY_A)),
		int(Input.is_physical_key_pressed(KEY_S)) - int(Input.is_physical_key_pressed(KEY_W))
	)
	var entrada := (setas + wasd).limit_length()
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
		if tem_salto_animado:
			animation_tree.set("parameters/Acao/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)
	else:
		velocity.y = -0.15
	move_and_slide()
	_atualizar_animacao(Vector2(velocity.x, velocity.z).length())

func _atualizar_animacao(velocidade: float) -> void:
	if animation_tree == null:
		return
	var alvo := clampf(velocidade / velocidade_corrida, 0.0, 1.0)
	blend_position = lerpf(blend_position, alvo, 0.14)
	animation_tree.set("parameters/Locomocao/blend_position", blend_position)

class_name JogadorLuanda
extends CharacterBody3D

@export var velocidade_andar := 2.15
@export var velocidade_corrida := 6.2
@export var velocidade_agachado := 1.35
@export var aceleracao := 20.0
@export var desaceleracao := 26.0
@export var gravidade := 18.0
@export var salto := 5.2

@onready var modelo: Node3D = $Modelo
var animation_player: AnimationPlayer
var animation_tree: AnimationTree
var blend_position := 0.0
var blend_agachar := 0.0
var agachado := false
var tem_agachamento := false
var tem_capoeira := false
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
		blend.add_blend_point(anim, nomes[nome], -1, StringName(nome))
	var arvore := AnimationNodeBlendTree.new()
	arvore.add_node("Locomocao", blend, Vector2(0, 0))
	var saida := "Locomocao"
	tem_agachamento = animation_player.has_animation("CrouchStealthIdle") and animation_player.has_animation("CrouchStealthWalk")
	if tem_agachamento:
		var agachar := AnimationNodeBlendSpace1D.new()
		agachar.min_space = 0.0
		for i in range(2):
			var nome := "CrouchStealthIdle" if i == 0 else "CrouchStealthWalk"
			var anim := AnimationNodeAnimation.new()
			anim.animation = StringName(nome)
			animation_player.get_animation(nome).loop_mode = Animation.LOOP_LINEAR
			agachar.add_blend_point(anim, float(i), -1, StringName(nome))
		arvore.add_node("Agachado", agachar, Vector2(0, 160))
		arvore.add_node("Postura", AnimationNodeBlend2.new(), Vector2(240, 0))
		arvore.connect_node("Postura", 0, saida)
		arvore.connect_node("Postura", 1, "Agachado")
		saida = "Postura"
	tem_salto_animado = animation_player.has_animation("Jump")
	if tem_salto_animado:
		var clip := AnimationNodeAnimation.new()
		clip.animation = &"Jump"
		var evento := AnimationNodeOneShot.new()
		evento.fadein_time = 0.09
		evento.fadeout_time = 0.15
		arvore.add_node("Salto", clip, Vector2(240, 160))
		arvore.add_node("Acao", evento, Vector2(480, 0))
		arvore.connect_node("Acao", 0, saida)
		arvore.connect_node("Acao", 1, "Salto")
		saida = "Acao"
	tem_capoeira = animation_player.has_animation("Capoeira")
	if tem_capoeira:
		var clip := AnimationNodeAnimation.new()
		clip.animation = &"Capoeira"
		animation_player.get_animation("Capoeira").loop_mode = Animation.LOOP_NONE
		var evento := AnimationNodeOneShot.new()
		evento.fadein_time = 0.18
		evento.fadeout_time = 0.20
		arvore.add_node("GestoCapoeira", clip, Vector2(480, 160))
		arvore.add_node("TocarCapoeira", evento, Vector2(720, 0))
		arvore.connect_node("TocarCapoeira", 0, saida)
		arvore.connect_node("TocarCapoeira", 1, "GestoCapoeira")
		saida = "TocarCapoeira"
	arvore.connect_node("output", 0, saida)
	animation_tree = AnimationTree.new()
	add_child(animation_tree)
	animation_tree.anim_player = animation_tree.get_path_to(animation_player)
	animation_tree.tree_root = arvore
	animation_tree.active = true

func _unhandled_input(event: InputEvent) -> void:
	var tecla := event as InputEventKey
	if not visible or not is_on_floor() or tecla == null or not tecla.pressed or tecla.echo:
		return
	var vida := get_parent().get_node_or_null("Vida")
	if vida and vida.pagina != "":
		return
	if tecla.physical_keycode == KEY_C and tem_agachamento:
		_cancelar_capoeira()
		agachado = not agachado
		get_viewport().set_input_as_handled()
	elif tecla.physical_keycode == KEY_H and tem_capoeira and Vector2(velocity.x, velocity.z).length() < 0.2:
		agachado = false
		animation_tree.set("parameters/TocarCapoeira/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)
		get_viewport().set_input_as_handled()

func _cancelar_capoeira() -> void:
	if tem_capoeira and animation_tree.get("parameters/TocarCapoeira/active"):
		animation_tree.set("parameters/TocarCapoeira/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FADE_OUT)

func _physics_process(delta: float) -> void:
	var vida := get_parent().get_node_or_null("Vida")
	visible = vida == null or vida.em_jogo
	if not visible:
		velocity = Vector3.ZERO
		_cancelar_capoeira()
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
	var limite := velocidade_agachado if agachado else (velocidade_corrida if correndo else velocidade_andar)
	if direcao.length_squared() > 0.001:
		_cancelar_capoeira()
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
		_cancelar_capoeira()
		agachado = false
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
	if tem_agachamento:
		blend_agachar = move_toward(blend_agachar, 1.0 if agachado else 0.0, 0.085)
		animation_tree.set("parameters/Postura/blend_amount", blend_agachar)
		animation_tree.set("parameters/Agachado/blend_position", clampf(velocidade / velocidade_agachado, 0.0, 1.0))

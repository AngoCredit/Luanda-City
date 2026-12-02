extends Node3D

const DIR := "res://marginal/regiao/"
var dados: Dictionary
var disponiveis := {}
var ativos := {}
var materiais := {}
var ultima := Vector2i(99999,99999)
var fila: Array[String] = []
var seletor := OptionButton.new()

func _ready() -> void:
	dados = JSON.parse_string(FileAccess.get_file_as_string(DIR + "regiao.json"))
	for chave in dados.tiles:
		disponiveis[chave] = true
	var ui = get_parent().get_node("Interface")
	ui.add_child(seletor)
	seletor.position = Vector2(16,16)
	for nome in dados.places:
		seletor.add_item(nome)
	seletor.item_selected.connect(_escolher)
	var mar := MeshInstance3D.new()
	var plano := PlaneMesh.new()
	plano.size = Vector2(50000,50000)
	mar.mesh = plano
	mar.position = Vector3(8000,-3,10000)
	mar.material_override = _material(Color("#3b929b"))
	add_child(mar)

func _escolher(indice: int) -> void:
	var ponto: Array = dados.places[seletor.get_item_text(indice)]
	get_parent().posicionar_jogador(Vector2(ponto[0],ponto[1]))
	if not get_parent().get_node("Vida").em_jogo:
		get_parent().distancia = dados.get("detail_views", {}).get(seletor.get_item_text(indice),650.0)
	seletor.release_focus()

func _material(cor: Color) -> StandardMaterial3D:
	if not materiais.has(cor):
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mat.albedo_color = cor
		materiais[cor] = mat
	return materiais[cor]

const LUZES := [Color("#53886b"), Color("#b9984b"), Color("#e45f49")]
var fase_anterior := -1

func _process(_delta: float) -> void:
	var segundo := (Time.get_ticks_msec() / 1000.0)
	var tempo := fmod(segundo, 20.0)
	var fase := 0 if tempo < 9.0 else (1 if tempo < 11.0 else 2)
	if fase != fase_anterior:
		fase_anterior = fase
		for i in LUZES.size():
			_material(LUZES[i]).albedo_color = LUZES[i] if i == fase else LUZES[i].darkened(0.60)
	var centro: Vector2 = get_parent().centro
	var celula := Vector2i((centro / float(dados["size"])).floor())
	if celula != ultima:
		ultima = celula
		var proximos := {}
		fila.clear()
		for raio in 3:
			for x in range(-raio,raio+1):
				for z in range(-raio,raio+1):
					if maxi(absi(x),absi(z)) != raio:
						continue
					var chave := "%d_%d" % [celula.x+x,celula.y+z]
					if disponiveis.has(chave):
						proximos[chave] = true
						if not ativos.has(chave):
							fila.append(chave)
		for chave in ativos.keys():
			if not proximos.has(chave):
				ativos[chave].queue_free()
				ativos.erase(chave)
	if not fila.is_empty():
		_carregar(fila.pop_front())

func _carregar(chave: String) -> void:
	var ficheiro := FileAccess.open(DIR + chave + ".bin",FileAccess.READ)
	if ficheiro == null:
		push_error("Setor indisponível: " + chave)
		return
	var malha := ArrayMesh.new()
	for i in ficheiro.get_32():
		var rgba := ficheiro.get_buffer(4)
		var quantidade := ficheiro.get_32()
		var vertices := ficheiro.get_buffer(quantidade * 12).to_vector3_array()
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = vertices
		malha.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		malha.surface_set_material(i,_material(Color8(rgba[0],rgba[1],rgba[2],255)))
	var objeto := MeshInstance3D.new()
	objeto.mesh = malha
	add_child(objeto)
	ativos[chave] = objeto

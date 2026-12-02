extends Node3D

const ORIGEM := Vector2(-8.8085, 13.2305)
var centro := Vector2.ZERO
var ultimo := Vector2(INF, INF)
var espera := 0.0
var chave := OS.get_environment("GOOGLE_MAPS_STATIC_KEY")
var pedido_ativo := false

var distancia := 650.0

func _ready() -> void:
	$Pedido.request_completed.connect(receber_mapa)
	if chave.is_empty():
		$Interface/Estado.text = "Minimapa Google · configura GOOGLE_MAPS_STATIC_KEY"
	mover_camara()

func pos3(p:Vector2, altura:float) -> Vector3:
	return Vector3(p.x,altura,p.y)

func mover_camara() -> void:
	$Camara.near = clampf(distancia / 120.0,0.12,6.0)
	if $Vida.em_jogo:
		var olhar := pos3(centro, $Jogador.position.y + 1.05)
		$Camara.position = olhar + Vector3(0, distancia * 0.52, distancia * 0.9)
		$Camara.look_at(olhar)
		return
	$Camara.position = pos3(centro,distancia) + Vector3(0,0,distancia*0.66)
	$Camara.look_at(pos3(centro,0))

func posicionar_jogador(ponto: Vector2) -> void:
	centro = ponto
	if $Vida.em_jogo:
		$Jogador.position = pos3(ponto, 0.33)
		$Jogador.velocity = Vector3.ZERO
		distancia = 8.0

func _process(delta:float) -> void:
	if $Vida.pagina == "":
		if has_node("Jogador") and $Vida.em_jogo:
			centro = Vector2($Jogador.position.x,$Jogador.position.z)
		else:
			var direcao := Input.get_vector("ui_left","ui_right","ui_up","ui_down")
			var wasd := Vector2(int(Input.is_physical_key_pressed(KEY_D))-int(Input.is_physical_key_pressed(KEY_A)),int(Input.is_physical_key_pressed(KEY_S))-int(Input.is_physical_key_pressed(KEY_W)))
			var velocidade := minf(220.0,distancia*0.65)
			centro += (direcao+wasd).limit_length() * delta * velocidade
	centro = centro.clamp(Vector2(-14000,-10000),Vector2(29999,29999))
	mover_camara()
	espera -= delta
	if not chave.is_empty() and not pedido_ativo and espera <= 0 and centro.distance_to(ultimo)>200:
		var lat := ORIGEM.x-centro.y/111320.0
		var lon := ORIGEM.y+centro.x/(111320.0*cos(deg_to_rad(ORIGEM.x)))
		var ponto := "%.6f,%.6f" % [lat,lon]
		var url := "https://maps.googleapis.com/maps/api/staticmap?center=%s&markers=%s&zoom=15&size=320x240&format=png32&language=pt&key=%s" % [ponto,ponto,chave.uri_encode()]
		espera = 20
		if $Pedido.request(url)==OK:
			pedido_ativo = true
			ultimo = centro
		else:
			$Interface/Estado.text = "Google Maps · ligação indisponível"

func receber_mapa(resultado:int, codigo:int, _headers:PackedStringArray, corpo:PackedByteArray) -> void:
	pedido_ativo = false
	var imagem := Image.new()
	if resultado==HTTPRequest.RESULT_SUCCESS and codigo==200 and imagem.load_png_from_buffer(corpo)==OK:
		$Interface/Mapa.texture = ImageTexture.create_from_image(imagem)
		$Interface/Estado.text = ""
	else:
		$Interface/Mapa.texture = null
		$Interface/Estado.text = "Google Maps indisponível (HTTP %d)" % codigo
		ultimo = Vector2(INF,INF)
		espera = 120

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP:
			distancia = maxf(5.0 if $Vida.em_jogo else 12.0, distancia / 1.25)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			distancia = minf(1400.0, distancia * 1.25)

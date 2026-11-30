extends Node3D

const SAVE := "user://vida_local.json"
const AUTH := "user://vida_sessao.json"
const JOBS := {"Jardinagem":65,"Manutenção urbana":80,"Entregas":70}
const PRICES := {"Planta":20,"Cadeira":35,"Mesa":55}
var me := {}
var sessao := {}
var online := false
var peers := []
var links := []
var mensagens := []
var pagina := ""
var painel := PanelContainer.new()
var box := VBoxContainer.new()
var aviso := Label.new()
var modelos := {}
var relogio := 0.0
var ocupado := false
var em_jogo := false
var cloud: Dictionary
var nome := LineEdit.new()
var email := LineEdit.new()
var senha := LineEdit.new()
var adulto := CheckBox.new()
var mensagem := LineEdit.new()
var local_home := Vector2.ZERO

func ler(path: String) -> Dictionary:
	if FileAccess.file_exists(path):
		var data = JSON.parse_string(FileAccess.get_file_as_string(path))
		if data is Dictionary: return data
	return {}

func guardar(path: String, data: Dictionary) -> void:
	var f := FileAccess.open(path,FileAccess.WRITE)
	if f: f.store_string(JSON.stringify(data))

func _ready() -> void:
	cloud = ler("res://marginal/cloud.json")
	sessao = ler(AUTH)
	var ui = get_parent().get_node("Interface")
	ui.add_child(painel)
	painel.position = Vector2(16,90)
	painel.add_child(box)
	painel.hide()
	var abrir := Button.new()
	abrir.text = "Vida em Luanda"
	abrir.position = Vector2(16,52)
	abrir.pressed.connect(func(): mostrar("vida"))
	ui.add_child(abrir)
	ui.add_child(aviso)
	aviso.position = Vector2(180,52)

func botao(texto: String, acao: Callable) -> void:
	var b := Button.new()
	b.text = texto
	b.pressed.connect(acao)
	box.add_child(b)

func linha(texto: String) -> void:
	var l := Label.new()
	l.text = texto
	box.add_child(l)

func mostrar(p: String) -> void:
	pagina = p
	for child in box.get_children():
		box.remove_child(child)
		if child not in [nome,email,senha,adulto,mensagem]: child.queue_free()
	painel.visible = p != ""
	if p == "": return
	botao("Fechar ×",func(): mostrar(""))
	if p == "vida" and not em_jogo:
		nome.placeholder_text = "Nome da personagem"
		email.placeholder_text = "Email para multijogador"
		senha.placeholder_text = "Senha para multijogador"
		senha.secret = true
		adulto.text = "Tenho 18 anos ou mais"
		for c in [nome,email,senha,adulto]: box.add_child(c)
		botao("Jogar localmente",entrar.bind("local"))
		botao("Entrar no multijogador",entrar.bind("online"))
		botao("Criar conta",entrar.bind("criar"))
	elif p == "vida":
		linha("%s · %s créditos" % [me.name,me.balance])
		for dest in ["Trabalho","Casa","Pessoas","Falar"]: botao(dest,mostrar.bind(dest))
		botao("Acenar",acao.bind("gesto",""))
		botao("Voltar à exploração",sair.bind(false))
		if online: botao("Terminar sessão",sair.bind(true))
	elif p == "Trabalho":
		if me.shift == null:
			for job in JOBS: botao("%s · 30 s · %s créditos" % [job,JOBS[job]],acao.bind("trabalhar",job))
		else:
			linha("%s · %d s restantes" % [me.shift.job,maxi(0,int(me.shift.until)-int(Time.get_unix_time_from_system()))])
			botao("Receber pagamento",acao.bind("receber",""))
	elif p == "Casa":
		linha("Casa · %s créditos" % me.balance)
		linha("Decoração: "+", ".join(me.items))
		for item in PRICES: botao("%s · %s créditos" % [item,PRICES[item]],acao.bind("comprar",item))
		botao("Ir para casa",acao.bind("casa",""))
	elif p == "Falar":
		for m in mensagens.slice(-5): linha(m.name+": "+m.text)
		box.add_child(mensagem)
		mensagem.placeholder_text = "Mensagem"
		mensagem.max_length = 160
		mensagem.grab_focus()
		if not mensagem.text_submitted.is_connected(enviar): mensagem.text_submitted.connect(enviar)
		botao("Enviar",func(): enviar(mensagem.text))
	elif p == "Pessoas":
		if peers.is_empty(): linha("Ainda não há outros jogadores nesta sessão.")
		for player in peers:
			linha(player.name)
			var link := {}
			for r in links:
				if player.id in [r.a,r.b]: link=r
			botao("Visitar",visitar.bind(player.pos))
			if link.get("offer"):
				if link.sender != me.id:
					botao("Aceitar "+link.offer,acao.bind("aceitar",player.id))
					botao("Recusar",acao.bind("recusar",player.id))
				else: linha("Convite enviado")
			elif link.get("stage","")!="casados":
				botao({"":"Pedir amizade","amigos":"Propor namoro","namorados":"Propor casamento"}.get(link.get("stage",""),"Convidar"),acao.bind("convidar",player.id))

func enviar(texto: String) -> void:
	if not texto.strip_edges().is_empty(): acao("falar",texto.strip_edges())

func visitar(pos: Array) -> void:
	get_parent().centro = Vector2(pos[0],pos[1])
	get_parent().distancia = 32
	mostrar("")

func sair(logout: bool) -> void:
	if ocupado: return
	if not online: guardar(SAVE,me)
	if logout:
		sessao.clear()
		guardar(AUTH,{})
	em_jogo=false
	online=false
	peers.clear()
	for obj in modelos.values(): obj.queue_free()
	modelos.clear()
	get_parent().distancia=650
	mostrar("")

func pedido(path: String, dados: Dictionary, jwt:String="") -> Dictionary:
	var req := HTTPRequest.new()
	add_child(req)
	req.timeout=12
	var headers := PackedStringArray(["Content-Type: application/json","apikey: "+str(cloud.key)])
	if jwt!="": headers.append("Authorization: Bearer "+jwt)
	if req.request(cloud.url+path,headers,HTTPClient.METHOD_POST,JSON.stringify(dados))!=OK:
		req.queue_free()
		return {"error":"Ligação indisponível"}
	var result=await req.request_completed
	req.queue_free()
	var data=JSON.parse_string(result[3].get_string_from_utf8())
	if not data is Dictionary: return {"error":"Resposta indisponível"}
	if result[1]<200 or result[1]>=300: return {"error":data.get("message",data.get("msg","Pedido recusado"))}
	return data

func acao_remota(action:String,dados:Dictionary) -> Dictionary:
	if sessao.get("expires_at",0)<Time.get_unix_time_from_system()+60:
		var nova=await pedido("/auth/v1/token?grant_type=refresh_token",{"refresh_token":sessao.get("refresh_token","")})
		if nova.has("error"): return nova
		sessao=nova
		guardar(AUTH,sessao)
	return await pedido("/rest/v1/rpc/luanda_vida_action",{"action":action,"data":dados},sessao.access_token)

func sincronizar(data:Dictionary) -> void:
	me=data["self"]
	peers=data.peers
	links=data.links
	mensagens=data.chat

func entrar(modo:String) -> void:
	if ocupado: return
	ocupado=true
	var name_value=nome.text.strip_edges().left(24)
	if name_value=="": name_value="Morador"
	if modo=="local":
		me=ler(SAVE)
		if me.is_empty():
			var casa = get_parent().get_node("GrandeLuanda").dados.places[["Maianga","Cazenga","Talatona","Kilamba"].pick_random()]
			me={"id":"local","name":name_value,"balance":100,"pos":casa,"home":casa,"items":[],"shift":null,"gestureUntil":0}
		online=false
		mensagens.clear()
	else:
		if sessao.is_empty() or modo=="criar":
			var path="/auth/v1/signup" if modo=="criar" else "/auth/v1/token?grant_type=password"
			var result=await pedido(path,{"email":email.text.strip_edges(),"password":senha.text})
			senha.clear()
			if not result.has("access_token"):
				aviso.text=result.get("error","Confirma o email e entra na conta.")
				ocupado=false
				return
			sessao=result
			guardar(AUTH,sessao)
		var data=await acao_remota("entrar",{"name":name_value,"adult":adulto.button_pressed})
		if data.has("error"):
			aviso.text=data.error
			ocupado=false
			return
		sincronizar(data)
		online=true
	em_jogo=true
	visitar(me.pos)
	aviso.text=me.name
	ocupado=false

func acao(action:String,value:String) -> void:
	if ocupado or not em_jogo: return
	ocupado=true
	var t=int(Time.get_unix_time_from_system())
	var pos:Vector2=get_parent().centro
	if online:
		var result=await acao_remota(action,{"pos":[pos.x,pos.y],"job":value,"item":value,"other":value,"text":value})
		if result.has("error"):
			aviso.text=result.error
			ocupado=false
			return
		sincronizar(result)
	else:
		match action:
			"trabalhar":
				if me.shift==null: me.shift={"job":value,"until":t+30}
			"receber":
				if me.shift!=null and t>=me.shift.until:
					me.balance+=JOBS[me.shift.job]
					me.shift=null
				else: aviso.text="O turno ainda não terminou."
			"comprar":
				if me.balance>=PRICES[value] and me.items.size()<16:
					me.balance-=PRICES[value]
					me.items.append(value)
				else: aviso.text="Compra indisponível."
			"gesto": me.gestureUntil=t+4
			"falar":
				mensagens.append({"name":me.name,"text":value})
				mensagens=mensagens.slice(-8)
		guardar(SAVE,me)
	if action=="casa": visitar(me.home)
	elif action=="falar":
		aviso.text=me.name+": "+value
		mensagem.clear()
		mostrar("")
	else: mostrar(pagina)
	ocupado=false

func avatar(id:String, pos:Vector2, proprio:bool, gesto:bool) -> void:
	if not modelos.has(id):
		var corpo:=MeshInstance3D.new()
		var forma:=CapsuleMesh.new()
		forma.radius=.36
		forma.height=1.8
		corpo.mesh=forma
		var mat:=StandardMaterial3D.new()
		mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color=Color("#ec795a") if proprio else Color("#5ac3c2")
		corpo.material_override=mat
		add_child(corpo)
		modelos[id]=corpo
	modelos[id].position=Vector3(pos.x,1.15,pos.y)
	modelos[id].rotation.z=.22*sin(Time.get_ticks_msec()*.01) if gesto else 0.0

func _process(delta:float) -> void:
	if not em_jogo: return
	var pos:Vector2=get_parent().centro
	var t=Time.get_unix_time_from_system()
	avatar(me.id,pos,true,me.get("gestureUntil",0)>t)
	var presentes=[me.id]
	for p in peers:
		avatar(p.id,Vector2(p.pos[0],p.pos[1]),false,p.gestureUntil>t)
		presentes.append(p.id)
	for id in modelos.keys():
		if not id in presentes:
			modelos[id].queue_free()
			modelos.erase(id)
	relogio+=delta
	if relogio<1.0 or ocupado:return
	relogio=0
	if online:
		ocupado=true
		var data=await acao_remota("estado",{"pos":[pos.x,pos.y]})
		if data.has("error"): aviso.text=data.error
		else:
			sincronizar(data)
			if not mensagens.is_empty() and pagina=="": aviso.text=mensagens[-1].name+": "+mensagens[-1].text
		ocupado=false
	else:
		me.pos=[pos.x,pos.y]
		guardar(SAVE,me)
	if pagina in ["Pessoas","Trabalho"]: mostrar(pagina)

func _input(event:InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode==KEY_ESCAPE and pagina!="":
			mostrar("")
			get_viewport().set_input_as_handled()
		elif event.keycode==KEY_ENTER and em_jogo and pagina=="":
			mostrar("Falar")
			get_viewport().set_input_as_handled()

func _exit_tree() -> void:
	if em_jogo and not online:
		var pos:Vector2=get_parent().centro
		me.pos=[pos.x,pos.y]
		guardar(SAVE,me)
	for control in [nome,email,senha,adulto,mensagem]:
		if is_instance_valid(control) and not control.get_parent():
			control.free()
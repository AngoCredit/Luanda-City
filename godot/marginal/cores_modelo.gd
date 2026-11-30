@tool
extends EditorScenePostImport

func _post_import(scene: Node) -> Object:
	for instancia in scene.find_children("*", "MeshInstance3D", true, false):
		var mesh: Mesh = instancia.mesh
		for surface in mesh.get_surface_count():
			var material := mesh.surface_get_material(surface) as BaseMaterial3D
			if material and mesh.surface_get_format(surface) & Mesh.ARRAY_FORMAT_COLOR:
				material.vertex_color_use_as_albedo = true
	return scene
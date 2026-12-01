"""
Chuẩn hóa file Bao 3D từ TRELLIS (.glb) hoặc Mixamo (.fbx) thành khuôn chuẩn Pop Mart cho Yubao:
- Chuẩn hóa chiều cao đúng 1.04m, chân đứng chạm Z = 0, tâm X/Y = 0
- Bật Smooth Shading + vật liệu nhựa mịn lì Pop Mart (Roughness = 0.56, không hạt nhiễu)
- Tạo sẵn 8 ổ cắm `socket_*` gắn thẳng vào xương Mixamo (hoặc khung chuẩn nếu chưa gắn xương)
- Lưu khuôn `tools/blender/Bao_Master_Rigged.blend` (để làm quần áo SkinnedMesh) và xuất `public/models/bao-master.glb`.

Cách chạy (Blender 4.x LTS miễn phí):
  blender --background --python tools/blender/setup_bao_from_glb.py -- tools/blender/bao-mixamo.fbx
  (hoặc dùng file .glb trực tiếp từ Microsoft TRELLIS:
   blender --background --python tools/blender/setup_bao_from_glb.py -- tools/blender/bao-trellis.glb)
"""
import os
import sys
import bpy
from mathutils import Vector

TARGET_HEIGHT = 1.04


def parse_input_path() -> str:
    if "--" in sys.argv:
        idx = sys.argv.index("--")
        if idx + 1 < len(sys.argv):
            return os.path.abspath(sys.argv[idx + 1])
    raise SystemExit("Vui lòng truyền đường dẫn file .fbx (Mixamo) hoặc .glb (TRELLIS) sau dấu `--`.")


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(filepath: str):
    ext = os.path.splitext(filepath)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=filepath)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=filepath, automatic_bone_orientation=True)
    else:
        raise SystemExit(f"Định dạng chưa hỗ trợ: {ext} (hãy dùng .fbx hoặc .glb)")


def get_mesh_bounds(meshes):
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in meshes:
        for corner in obj.bound_box:
            w = obj.matrix_world @ Vector(corner)
            min_v.x = min(min_v.x, w.x)
            min_v.y = min(min_v.y, w.y)
            min_v.z = min(min_v.z, w.z)
            max_v.x = max(max_v.x, w.x)
            max_v.y = max(max_v.y, w.y)
            max_v.z = max(max_v.z, w.z)
    return min_v, max_v


def canonical_bone(name: str) -> str:
    n = name.lower()
    for prefix in ("mixamorig:", "mixamorig_", "mixamorig", "def-", "org-"):
        if n.startswith(prefix):
            n = n[len(prefix):]
    return "".join(ch for ch in n if ch.isalnum())


def find_bone(armature, candidates):
    if not armature or armature.type != "ARMATURE":
        return None
    bone_map = {canonical_bone(b.name): b for b in armature.data.bones}
    for c in candidates:
        key = canonical_bone(c)
        if key in bone_map:
            return bone_map[key]
    return None


def polish_vinyl_materials(meshes):
    for obj in meshes:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.shade_smooth()
        obj.select_set(False)
        for slot in obj.material_slots:
            mat = slot.material
            if not mat or not mat.use_nodes:
                continue
            is_eye = any(k in (mat.name + " " + obj.name).lower() for k in ("eye", "pupil", "gloss"))
            for node in mat.node_tree.nodes:
                if node.type == "BSDF_PRINCIPLED":
                    if is_eye:
                        node.inputs["Roughness"].default_value = 0.08
                        if "Coat Weight" in node.inputs:
                            node.inputs["Coat Weight"].default_value = 1.0
                    else:
                        node.inputs["Roughness"].default_value = 0.56
                        node.inputs["Metallic"].default_value = 0.0


def add_socket(name: str, world_pos: Vector, parent_obj, bone_name: str | None = None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "ARROWS"
    empty.empty_display_size = 0.06
    bpy.context.scene.collection.objects.link(empty)
    empty.location = world_pos
    if parent_obj is not None:
        empty.parent = parent_obj
        if bone_name and parent_obj.type == "ARMATURE":
            empty.parent_type = "BONE"
            empty.parent_bone = bone_name
            empty.matrix_parent_inverse = (
                parent_obj.matrix_world @ parent_obj.pose.bones[bone_name].matrix
            ).inverted()
        else:
            empty.matrix_parent_inverse = parent_obj.matrix_world.inverted()
    return empty


def main():
    in_path = parse_input_path()
    clear_scene()
    import_model(in_path)

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    armatures = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    armature = armatures[0] if armatures else None
    if not meshes:
        raise SystemExit("Không tìm thấy mesh nào trong file đầu vào.")

    bpy.context.view_layer.update()
    min_v, max_v = get_mesh_bounds(meshes)
    height = max(max_v.z - min_v.z, 1e-4)
    scale_factor = TARGET_HEIGHT / height

    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    for r in roots:
        r.scale *= scale_factor
    bpy.context.view_layer.update()

    min_v, max_v = get_mesh_bounds(meshes)
    cx = (min_v.x + max_v.x) * 0.5
    cy = (min_v.y + max_v.y) * 0.5
    for r in roots:
        r.location.x -= cx
        r.location.y -= cy
        r.location.z -= min_v.z
    bpy.context.view_layer.update()

    polish_vinyl_materials(meshes)

    min_v, max_v = get_mesh_bounds(meshes)
    w = max_v.x - min_v.x
    d = max_v.y - min_v.y
    h = max_v.z - min_v.z

    parent = armature if armature else roots[0]
    bone_head = find_bone(armature, ["Head"])
    bone_hand_r = find_bone(armature, ["RightHand", "Hand_R"])
    bone_hand_l = find_bone(armature, ["LeftHand", "Hand_L"])
    bone_spine = find_bone(armature, ["Spine2", "Chest", "Spine1", "Spine"])
    bone_foot_l = find_bone(armature, ["LeftFoot", "Foot_L"])
    bone_foot_r = find_bone(armature, ["RightFoot", "Foot_R"])

    # Lưu ý trong Blender: trục Z hướng lên, -Y là mặt trước (khi xuất glTF tự đổi sang +Z)
    add_socket("socket_hat", Vector((0.0, 0.0, h * 0.93)), parent, bone_head.name if bone_head else None)
    add_socket("socket_glasses", Vector((0.0, -d * 0.45, h * 0.69)), parent, bone_head.name if bone_head else None)
    add_socket("socket_hand_R", Vector((w * 0.40, -d * 0.14, h * 0.38)), parent, bone_hand_r.name if bone_hand_r else None)
    add_socket("socket_hand_L", Vector((-w * 0.40, -d * 0.14, h * 0.38)), parent, bone_hand_l.name if bone_hand_l else None)
    add_socket("socket_back", Vector((0.0, d * 0.38, h * 0.42)), parent, bone_spine.name if bone_spine else None)
    add_socket("socket_foot_L", Vector((-w * 0.17, -0.02, 0.04)), parent, bone_foot_l.name if bone_foot_l else None)
    add_socket("socket_foot_R", Vector((w * 0.17, -0.02, 0.04)), parent, bone_foot_r.name if bone_foot_r else None)
    add_socket("socket_seat", Vector((0.0, 0.0, 0.24)), parent, None)

    out_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(out_dir, "..", ".."))
    blend_out = os.path.join(out_dir, "Bao_Master_Rigged.blend")
    glb_out = os.path.join(repo_root, "public", "models", "bao-master.glb")
    os.makedirs(os.path.dirname(glb_out), exist_ok=True)

    bpy.ops.wm.save_as_mainfile(filepath=blend_out)
    bpy.ops.export_scene.gltf(
        filepath=glb_out,
        export_format="GLB",
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"OK! Đã lưu khuôn Blender tại: {blend_out}")
    print(f"OK! Đã xuất Bao 3D chính thức tại: {glb_out}")


if __name__ == "__main__":
    main()

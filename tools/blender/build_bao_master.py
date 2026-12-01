"""
Tao file khuon Bao_Master.blend chuan 1.0m voi dung 8 o cam (sockets)
khop 100% toa do cua src/services/bao3d/baoRig.ts.

Chay mien phi voi Blender 4.x LTS:
  blender --background --python tools/blender/build_bao_master.py
"""
import os
import bpy

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_clay_mat(name, rgba, roughness=0.78):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = 0.02
    return mat

def add_sphere(name, loc, radius, scale=(1, 1, 1), mat=None, parent=None):
    # Luu y: Blender Z-up, Three.js Y-up -> chuyen (x, y_three, z_three) => (x, -z_three, y_three)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=20, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.shade_smooth()
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_socket(name, loc_three, parent=None):
    # Chuyen toa do Three.js (x, y, z) sang Blender (x, -z, y)
    loc_bl = (loc_three[0], -loc_three[2], loc_three[1])
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'ARROWS'
    empty.empty_display_size = 0.08
    empty.location = loc_bl
    bpy.context.collection.objects.link(empty)
    if parent:
        empty.parent = parent
    return empty

def main():
    clear_scene()
    cream = make_clay_mat("Clay_Cream", (1.0, 0.973, 0.933, 1.0))
    dark = make_clay_mat("Clay_Dark", (0.149, 0.137, 0.169, 1.0))
    blush = make_clay_mat("Clay_Blush", (1.0, 0.561, 0.671, 1.0))

    root = bpy.data.objects.new("Bao_Master_Root", None)
    bpy.context.collection.objects.link(root)

    # Than & Dau (quy doi Y-up -> Z-up)
    add_sphere("Bao_Torso", (0.0, 0.0, 0.34), 0.245, (1.04, 0.95, 1.06), cream, root)
    add_sphere("Bao_Head", (0.0, -0.01, 0.72), 0.285, (1.09, 1.0, 0.96), cream, root)
    add_sphere("Bao_Ear_L", (-0.22, 0.0, 0.93), 0.092, (1.0, 0.72, 0.95), dark, root)
    add_sphere("Bao_Ear_R", (0.22, 0.0, 0.93), 0.092, (1.0, 0.72, 0.95), dark, root)
    add_sphere("Bao_Blush_L", (-0.18, -0.23, 0.675), 0.044, (1.25, 0.38, 0.72), blush, root)
    add_sphere("Bao_Blush_R", (0.18, -0.23, 0.675), 0.044, (1.25, 0.38, 0.72), blush, root)
    add_sphere("Bao_Arm_L", (-0.25, -0.03, 0.36), 0.08, (0.9, 0.9, 1.5), dark, root)
    add_sphere("Bao_Arm_R", (0.25, -0.03, 0.36), 0.08, (0.9, 0.9, 1.5), dark, root)
    add_sphere("Bao_Leg_L", (-0.115, -0.02, 0.105), 0.085, (0.95, 1.0, 1.25), dark, root)
    add_sphere("Bao_Leg_R", (0.115, -0.02, 0.105), 0.085, (0.95, 1.0, 1.25), dark, root)

    # 8 Sockets chuan khop 100% baoRig.ts
    sockets_three = {
        "socket_hat": (0.0, 0.975, 0.015),
        "socket_glasses": (0.0, 0.75, 0.278),
        "socket_hand_R": (0.27, 0.28, 0.10),
        "socket_hand_L": (-0.27, 0.28, 0.10),
        "socket_back": (0.0, 0.38, -0.22),
        "socket_foot_L": (-0.115, 0.075, 0.03),
        "socket_foot_R": (0.115, 0.075, 0.03),
        "socket_seat": (0.0, 0.0, 0.0),
    }
    for sname, coords in sockets_three.items():
        add_socket(sname, coords, root)

    out_dir = os.path.dirname(os.path.abspath(__file__))
    out_path = os.path.join(out_dir, "Bao_Master.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    print(f"Saved Yubao master template -> {out_path}")

if __name__ == "__main__":
    main()

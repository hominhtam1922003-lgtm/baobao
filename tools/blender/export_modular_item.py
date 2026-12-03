"""
Xuất tự động 1 món phụ kiện/trang phục 3D từ file .blend (đã ướm trên Bao_Master_Rigged.blend)
ra `public/models/<id>.glb`:
- MẶC ĐỊNH KHÔNG decimate — giữ nguyên chi tiết nguồn. Chỉ khi truyền `--max-tris <trần nhóm>`
  và lưới vượt trần thì mới decimate, và chỉ khi ratio cần thiết >= 0.7 (cấm hạ sâu phá chi tiết);
  nếu ratio < 0.7 thì GIỮ NGUYÊN lưới và cảnh báo (món phải qua QC riêng).
- Đưa Origin của phụ kiện về đúng vị trí `socket_*` đã chỉ định rồi đưa về gốc (0, 0, 0)
- MẶC ĐỊNH GIỮ NGUYÊN vật liệu nguồn. Chỉ khi truyền `--normalize-material` mới ép vật liệu
  nhựa mịn Pop Mart (Roughness = 0.56, Metallic = 0; `--metallic` giữ ánh kim khi ép).
- Smooth Shading + xuất `.glb` nén Draco khóa UV 16-bit (không bị rạn chấm viền UV).

Cách chạy (Blender 4.x LTS miễn phí):
  blender tools/blender/Bao_Master_Rigged.blend --background --python tools/blender/export_modular_item.py -- --object CrownMesh --id crown --socket socket_hat
"""
import argparse
import os
import sys
import bpy


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser(description="Xuất món đồ 3D Modular cho Yubao")
    p.add_argument("--object", required=True, help="Tên object món đồ trong scene Blender")
    p.add_argument("--id", required=True, help="ID món trong SHOP_CATALOG (vd: crown, boba-tea)")
    p.add_argument("--socket", default="", help="Tên Empty socket_* để căn gốc tọa độ (bỏ trống nếu là SkinnedMesh outfit)")
    p.add_argument("--max-tris", type=int, default=0, help="Trần tam giác theo nhóm (0 = KHÔNG decimate, giữ nguyên chi tiết nguồn)")
    p.add_argument("--normalize-material", action="store_true", help="Ép vật liệu nhựa mịn Pop Mart (Roughness=0.56/Metallic=0). Mặc định GIỮ NGUYÊN vật liệu nguồn")
    p.add_argument("--metallic", action="store_true", help="Khi dùng --normalize-material: giữ nguyên chất liệu ánh kim (vương miện, rồng vàng)")
    return p.parse_args(argv)


def count_triangles(obj) -> int:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    mesh.calc_loop_triangles()
    tris = len(mesh.loop_triangles)
    eval_obj.to_mesh_clear()
    return tris


def main():
    args = parse_args()
    item = bpy.data.objects.get(args.object)
    if not item or item.type != "MESH":
        raise SystemExit(f"Không tìm thấy MESH có tên '{args.object}'.")

    # 1. Ngân sách tam giác: MẶC ĐỊNH không decimate. Chỉ decimate khi có trần nhóm
    #    tường minh (--max-tris > 0), lưới vượt trần VÀ ratio cần thiết >= 0.7.
    #    Ratio < 0.7 = phải phá sâu chi tiết -> giữ nguyên lưới, cảnh báo để QC xử lý riêng.
    tris = count_triangles(item)
    if args.max_tris > 0 and tris > args.max_tris:
        ratio = args.max_tris / float(tris)
        if ratio >= 0.7:
            mod = item.modifiers.new(name="YubaoDecimate", type="DECIMATE")
            mod.ratio = ratio
            bpy.context.view_layer.objects.active = item
            bpy.ops.object.modifier_apply(modifier=mod.name)
            print(f"[Budget] Đã decimate nhẹ '{item.name}': {tris} -> {count_triangles(item)} tam giác (ratio {ratio:.2f})")
        else:
            print(f"[Budget] CẢNH BÁO: '{item.name}' {tris} tam giác vượt trần {args.max_tris} nhưng ratio {ratio:.2f} < 0.7 — GIỮ NGUYÊN lưới, không phá chi tiết. Món cần QC riêng.")
    else:
        print(f"[Budget] '{item.name}': {tris} tam giác (không decimate)")

    # 2. Smooth shading; vật liệu GIỮ NGUYÊN nguồn trừ khi có cờ --normalize-material
    bpy.ops.object.select_all(action="DESELECT")
    item.select_set(True)
    bpy.context.view_layer.objects.active = item
    bpy.ops.object.shade_smooth()
    if args.normalize_material and not args.metallic:
        for slot in item.material_slots:
            mat = slot.material
            if not mat or not mat.use_nodes:
                continue
            for node in mat.node_tree.nodes:
                if node.type == "BSDF_PRINCIPLED":
                    node.inputs["Roughness"].default_value = 0.56
                    node.inputs["Metallic"].default_value = 0.0

    # 3. Căn Origin vào socket_* (nếu là phụ kiện cứng)
    armature = None
    for mod in item.modifiers:
        if mod.type == "ARMATURE" and mod.object:
            armature = mod.object
            break

    if args.socket and not armature:
        sock = bpy.data.objects.get(args.socket)
        if not sock:
            raise SystemExit(f"Không tìm thấy socket '{args.socket}' trong file .blend.")
        bpy.context.scene.cursor.location = sock.matrix_world.translation.copy()
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        item.location = (0.0, 0.0, 0.0)
        print(f"[Socket] Đã căn gốc tọa độ theo '{args.socket}' và đưa về (0, 0, 0)")

    # 4. Chọn object (+ Armature nếu là SkinnedMesh) và xuất .glb
    bpy.ops.object.select_all(action="DESELECT")
    item.select_set(True)
    if armature:
        armature.select_set(True)

    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, "..", ".."))
    out_path = os.path.join(repo_root, "public", "models", f"{args.id}.glb")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=bool(armature),
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_texcoord_quantization=16,
    )
    print(f"OK! Đã xuất món '{args.id}' tại: {out_path}")


if __name__ == "__main__":
    main()

"""GLB for the web. Node name = part.zone, COLOR_0 = baked ambient occlusion."""
import sys
from scene import *
shoe, q, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
s = reset()
s.cycles.samples = 24
w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = 1.1
root, objs = make(shoe, q)
m = bpy.data.materials.new('m')
for (part, z), o in objs.items():
    o.data.materials.append(m)
    if z == 'stitch': continue
    o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
    o.data.color_attributes.active_color_index = 0
s.render.bake.target = 'VERTEX_COLORS'
s.render.threads_mode = 'FIXED'; s.render.threads = 2
for (part, z), o in objs.items():
    if z == 'stitch': continue
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO')
    a = o.data.color_attributes[0]; n = len(a.data); c = np.empty(n * 4, 'f'); a.data.foreach_get('color', c)
    print(part, z, 'ao mean', round(float(c.reshape(-1, 4)[:, 0].mean()), 3))
for m_ in list(bpy.data.materials):
    pass
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_materials='NONE', export_vertex_color='ACTIVE',
                          export_active_vertex_color_when_no_material=True, export_yup=True, export_animations=False)

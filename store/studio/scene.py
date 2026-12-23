"""Blender (bpy) side: meshes, materials, lights, product photography."""
import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(__file__))
from shoe import Shoe, VARIANTS

TEX = os.environ.get('NEITHER_TEX', '/tmp/claude-0/s/536101752435/scratchpad/tex')
HERE = os.path.dirname(os.path.abspath(__file__))
# zone -> (scan, tiles per 100 mm, normal strength, roughness, sheen, coat, metallic)
FAB = {
    'knit': ('waffle_pique_cotton', .62, .95, .80, .25, 0, 0), 'suede': ('scuba_suede', .9, .9, .93, .55, 0, 0),
    'leather': ('leather_white', .8, .75, .42, 0, .12, 0), 'jersey': ('cotton_jersey', 1.2, 1.0, .88, .35, 0, 0),
    'terry': ('terry_cloth', 1.3, 1.0, .95, .5, 0, 0), 'web': ('ribbed_corduroy', 1.6, 1.1, .78, .2, 0, 0),
    'foam': ('caban', 1.0, .16, .55, 0, 0, 0), 'rubber': ('caban', 1.6, .22, .48, 0, 0, 0), 'tpu': (None, 1, 0, .24, 0, .5, 0),
    'plain': (None, 1, 0, .55, 0, 0, 0), 'metal': (None, 1, 0, .28, 0, 0, 1), 'carbon': (None, 1, 0, .22, 0, .8, .35),
}
SURF = {
    'interval': dict(upper='knit', overlay='suede', eyestay='suede', counter='tpu', mark='leather'),
    'idle': dict(upper='leather', overlay='leather', eyestay='leather', counter='leather', mark='suede'),
    'apogee': dict(upper='leather', overlay='suede', eyestay='leather', counter='suede', mark='leather', strap='leather'),
    'scree': dict(upper='knit', overlay='tpu', eyestay='tpu', counter='tpu', mark='tpu'),
}
COMMON = dict(outsole='rubber', midsole='foam', midsole2='foam', plate='carbon', lining='jersey', insole='terry', tongue='jersey', laces='web',
              stitch='plain', eyelet='metal', aglet='tpu', pull='web', perf='plain', label='jersey')


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.glossy_bounces = 6, 3, 3
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    return s


def material(zone, fab, hexc):
    scan, tile, ns, rough, sheen, coat, metal = FAB[fab]
    m = bpy.data.materials.new(zone)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(hexc), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Sheen Roughness'].default_value = .45
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .18
    if fab in ('foam', 'rubber'):
        b.inputs['Subsurface Weight'].default_value = .0
    if zone == 'label':
        im = N.new('ShaderNodeTexImage')
        im.image = bpy.data.images.load(os.path.join(HERE, 'label.png'), check_existing=True)
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        L.new(im.outputs['Color'], mx.inputs['Factor'])
        lum = sum(srgb(hexc))
        mx.inputs['A'].default_value = (*srgb(hexc), 1)
        mx.inputs['B'].default_value = (.9, .9, .88, 1) if lum < 1.1 else (.01, .01, .012, 1)
        L.new(mx.outputs['Result'], b.inputs['Base Color'])
    elif scan:
        uv = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (tile,) * 3
        L.new(uv.outputs['UV'], mp.inputs['Vector'])
        im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{TEX}/{scan}_nor_gl.jpg', check_existing=True)
        im.image.colorspace_settings.name = 'Non-Color'
        nm = N.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = ns
        L.new(mp.outputs[0], im.inputs[0]); L.new(im.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
        df = N.new('ShaderNodeTexImage'); df.image = bpy.data.images.load(f'{TEX}/{scan}_Diffuse.jpg', check_existing=True)
        bw = N.new('ShaderNodeRGBToBW'); L.new(mp.outputs[0], df.inputs[0]); L.new(df.outputs[0], bw.inputs[0])
        px = np.array(df.image.pixels[:4 * 1024 * 64]).reshape(-1, 4)[:, :3] @ [.2126, .7152, .0722]
        mr = N.new('ShaderNodeMapRange'); avg = float(px.mean()); avg = ((avg + .055) / 1.055) ** 2.4 if avg > .04 else avg
        mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = avg * .5, avg * 1.5
        mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = .62, 1.38
        L.new(bw.outputs[0], mr.inputs['Value'])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .75
        mx.inputs['A'].default_value = (*srgb(hexc), 1); L.new(mr.outputs[0], mx.inputs['B']); L.new(mx.outputs['Result'], b.inputs['Base Color'])
    if fab == 'carbon':
        w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 14; w.bands_direction = 'DIAGONAL'
        tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], w.inputs[0])
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08; L.new(w.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def make(shoe, q=1.0, name=None):
    """one object per part/zone, welded + smooth shaded"""
    parts = Shoe(shoe, q).build()
    root = bpy.data.objects.new(name or shoe, None)
    bpy.context.collection.objects.link(root)
    objs = {}
    for part, chunks in parts.items():
        zones = {}
        for V, F, uv, z in chunks:
            zones.setdefault(z, []).append((V, F, uv))
        for z, cs in zones.items():
            o, VV, FF, UU = 0, [], [], []
            for V, F, uv in cs:
                VV.append(V); FF.append(F + o); UU.append(uv); o += len(V)
            V, F, uv = np.vstack(VV), np.vstack(FF), np.vstack(UU)
            me = bpy.data.meshes.new(f'{part}.{z}')
            me.from_pydata(V.tolist(), [], F.tolist())
            ul = me.uv_layers.new(name='UVMap')
            li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
            ul.data.foreach_set('uv', uv[li].astype('f').ravel())
            bm = bmesh.new(); bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
            bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
            for f in bm.faces: f.smooth = True
            bm.to_mesh(me); bm.free()
            ob = bpy.data.objects.new(f'{part}.{z}', me)
            ob.parent = root
            bpy.context.collection.objects.link(ob)
            objs[(part, z)] = ob
    return root, objs


def paint(shoe, objs, pal):
    mats = {}
    for (part, z), ob in objs.items():
        if z not in mats:
            mats[z] = material(z, {**COMMON, **SURF[shoe]}[z], pal[z])
        ob.data.materials.clear(); ob.data.materials.append(mats[z])


def fill_palette(p):
    """short palette -> every zone"""
    d = dict(p)
    for z, src in dict(overlay='upper', eyestay='overlay', counter='overlay', mark='midsole', strap='eyestay', midsole2='midsole', outsole='midsole2', plate='outsole',
                       tongue='upper', lining='tongue', insole='lining', laces='upper', stitch='overlay', eyelet='laces', aglet='plate', pull='plate', label='pull').items():
        d.setdefault(z, d[src])
    d.setdefault('perf', '#0c0c0e')
    return d


def area(name, loc, target, size, power, color=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = color
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = bpy.data.objects.new(name, l); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    return o


def studio(world='#ffffff', strength=.35):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    bg = N['Background']
    env = N.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(f'{TEX}/studio_small_09.hdr')
    L.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    c = (1.45, 0, .5)
    area('key', (2.6, 3.4, 4.6), c, 2.4, 200, (1, .97, .93))
    area('rim', (-2.6, -2.6, 2.6), c, 1.6, 190, (.90, .95, 1))
    area('strip', (4.4, .8, 1.2), c, .6, 80, (1, 1, 1), 3.0)
    area('fill', (.2, 4.6, .6), c, 3.2, 40)


def camera(loc, target=(1.45, 0, .55), lens=85):
    s = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.lens = lens
    o = bpy.data.objects.new('cam', cam); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o); s.camera = o
    return o


def shot(path, w, h, samples, transparent=False, threads=0):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.cycles.samples = samples
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    if threads: s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

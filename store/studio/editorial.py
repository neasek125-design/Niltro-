"""Campaign pictures. usage: editorial.py OUT name threads"""
import sys
from scene import *
from shoe import grid
out, name, th = sys.argv[1], sys.argv[2], int(sys.argv[3])
D = json.load(open(os.path.join(HERE, '../src/data/colorways.json')))['colorways']


def shoe(p, loc=(0, 0, 0), rot=(0, 0, 0), mirror=False, q=1.3):
    r, o = make(D[p]['shoe'], q, p + str(mirror)); paint(D[p]['shoe'], o, fill_palette(D[p]['pal']))
    r.location = loc; r.rotation_euler = [math.radians(a) for a in rot]
    if mirror: r.scale = (1, -1, 1)
    return r


def flat_world(hexc, k=1.0):
    w = bpy.data.worlds.new('fw'); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*srgb(hexc), 1); w.node_tree.nodes['Background'].inputs[1].default_value = k


def sweep(hexc, z=0, rough=.6, r=40):
    me = bpy.data.meshes.new('floor'); me.from_pydata([(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new('floor', me); m = bpy.data.materials.new('floor'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(hexc), 1); b.inputs['Roughness'].default_value = rough
    me.materials.append(m); bpy.context.collection.objects.link(ob); return ob


def sun(rot, power, angle=1.5, color=(1, .95, .88)):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.angle = math.radians(angle); l.color = color
    o = bpy.data.objects.new('sun', l); o.rotation_euler = [math.radians(a) for a in rot]; bpy.context.collection.objects.link(o)


def dof(target, f):
    c = bpy.context.scene.camera.data; c.dof.use_dof = True; c.dof.aperture_fstop = f
    c.dof.focus_distance = (Vector(target) - bpy.context.scene.camera.location).length


reset()
if name == 'ed-sand':
    # a height field with the real tread pressed into it, twice, and the shoe already gone up
    s = Shoe('interval'); p = s.p
    n = 1100; xs = np.linspace(-5, 8, n); ys = np.linspace(-5.0, 6.0, int(n * 11 / 13))
    X, Y = np.meshgrid(xs, ys, indexing='ij'); rng = np.random.default_rng(5)
    Z = sum(np.sin(X * a + Y * b + c) * d for a, b, c, d in zip(rng.normal(0, .9, 6), rng.normal(0, .9, 6), rng.uniform(0, 6, 6), rng.uniform(.02, .06, 6)))
    Z += .022 * np.sin((Y * 5.2 + .9 * np.sin(X * .9) + X * .8)) * (.6 + .4 * np.sin(X * .7 + Y * .4))
    from scipy.ndimage import gaussian_filter
    noise = rng.normal(0, 1, X.shape); Z += gaussian_filter(noise, 1.0) * .010 + gaussian_filter(noise, 4) * .06
    u = np.linspace(0, 1, 400); ol = s.Bxy(u) + s.outB(u) * .03
    from matplotlib.path import Path as MP  # noqa
    def press(cx, cy, ang, flip):
        global Z
        a = math.radians(ang); dx, dy = X - cx, Y - cy
        lx = dx * math.cos(a) + dy * math.sin(a) + 1.4; ly = (-dx * math.sin(a) + dy * math.cos(a)) * flip
        ins = MP(ol).contains_points(np.c_[lx.ravel(), ly.ravel()]).reshape(X.shape).astype(float)
        soft = gaussian_filter(ins, 2.0); rim = gaussian_filter(ins, 9) * (1 - soft)
        D_ = s.print_field(lx, ly) / p['lug_period'] / 1.12
        ridge = np.clip((np.abs((D_ % 1) - .5) * 2 - .3) * 2.2, 0, 1)
        flat = gaussian_filter(Z, 30)
        Z = Z * (1 - soft) + (flat - .085 - ridge * .075 + gaussian_filter(noise, .8) * .006) * soft + rim * .10
    press(.4, .55, 12, 1); press(3.9, -.75, 16, -1)
    idx = np.arange(X.size).reshape(X.shape)
    F = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('sand'); me.from_pydata(np.c_[X.ravel(), Y.ravel(), Z.ravel()].tolist(), [], F.tolist())
    for f in me.polygons: f.use_smooth = True
    ob = bpy.data.objects.new('sand', me); m = bpy.data.materials.new('sand'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .95; nt = N.new('ShaderNodeTexNoise'); nt.inputs['Scale'].default_value = 160; nt.inputs['Detail'].default_value = 3
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*srgb('#c08a45'), 1); r.color_ramp.elements[1].color = (*srgb('#ecc98d'), 1)
    tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], nt.inputs[0]); L.new(nt.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .02; L.new(nt.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    me.materials.append(m); bpy.context.collection.objects.link(ob)
    shoe('scree-khamsin', loc=(3.2, 1.6, 1.5), rot=(-8, 22, 196), q=1)
    flat_world('#f3d9ae', .55); sun((62, 0, 118), 4.2, .8)
    camera((2.1, 7.6, 7.4), (1.95, .15, .1), 48); shot(f'{out}/{name}.png', 1600, 1200, 72, threads=th)
elif name == 'ed-gap':
    shoe('interval-flare'); sweep('#a9c0ce', 0, .35); studio(strength=.5); flat_world('#a9c0ce', .55)
    area('k2', (-2.5, 4, 3), (.4, 0, .5), 1.5, 150); area('b', (-4, -3, 1.0), (.3, 0, .4), 2.5, 90)
    camera((-3.1, 4.6, .78), (.52, .12, .42), 100); dof((.25, .45, .45), 5.6); shot(f'{out}/{name}.png', 1500, 1100, 72, threads=th)
elif name == 'ed-lace':
    shoe('interval-flare'); studio(strength=.5); flat_world('#c23a1f', .5)
    camera((3.9, 2.5, 3.0), (1.55, .06, .95), 92); dof((1.55, .16, 1.0), 7); shot(f'{out}/{name}.png', 1100, 1400, 72, threads=th)
elif name == 'ed-tar':
    shoe('interval-tar', loc=(-.2, -.5, 1.55), rot=(6, -52, -24)); sweep('#6b1522', -.25, .3); flat_world('#6b1522', .38)
    area('k', (1.5, 4.5, 6), (1, 0, 1.4), 2.2, 420, (1, .93, .9)); area('r', (-3.5, -2.5, 3.5), (.8, 0, 1.5), 1.6, 480, (1, .75, .72)); area('s', (5, 2, 1), (1, 0, 1.4), .5, 120, size_y=4)
    camera((3.2, 10.5, 2.5), (.72, 0, 2.05), 74); shot(f'{out}/{name}.png', 1100, 1400, 72, threads=th)
elif name == 'ed-pair':
    shoe('apogee-cobalt', loc=(.2, .55, .95), rot=(4, -14, -8)); shoe('apogee-cobalt', loc=(-.5, -.9, 0), rot=(0, 0, 14), mirror=True); sweep('#2a49cf', 0, .32); flat_world('#2a49cf', .6)
    area('k', (2, 5, 7), (1.4, 0, 1), 2.6, 620, (1, .97, .94)); area('r', (-4, -3, 4), (1.2, 0, 1), 2, 380, (.9, .94, 1))
    camera((5.8, 11.5, 3.0), (1.25, 0, 1.18), 66); shot(f'{out}/{name}.png', 1600, 1200, 72, threads=th)
print('DONE')

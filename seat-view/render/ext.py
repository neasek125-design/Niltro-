import sys,time; from cabin3d import *
# exterior renders: hero=<out>, wing=<row z>, sky
a=dict(x.split('=') for x in sys.argv[1:]); t=time.time(); what=a['what']; mood=a.get('mood','day')
HD={'day':'qwantani_late_afternoon_puresky','sunset':'belfast_sunset_puresky','night':'qwantani_night_puresky'}[mood]
rot=json.load(open(D+'/sun.json'))[HD][0]-(math.pi-.42)+float(a.get('rot',0))
if what in('hero','wing'):
    bpy.ops.import_scene.gltf(filepath=D+'/plane.glb')
    for m_ in bpy.data.materials:
        if m_.name.startswith('Material_') and m_.use_nodes and 'Principled BSDF' in m_.node_tree.nodes:
            c_=m_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
            if c_[0]>.3 and c_[2]<.6*c_[0]: c_[0]=c_[1]=c_[2]=.62
    for m_ in bpy.data.materials:   # neutral white aircraft: no invented livery
        if m_.name in('Material_0','Material_2','Material_4') :
            b_=m_.node_tree.nodes['Principled BSDF']
            for l_ in list(b_.inputs['Base Color'].links): 
                if m_.name!='Material_2': m_.node_tree.links.remove(l_)
            if m_.name!='Material_2': b_.inputs['Base Color'].default_value=(.62,.64,.66,1)
    for o in bpy.data.objects:
        if o.type=='MESH' and a.get('cut') and o.name.startswith('roof'): o.hide_render=True
    for m in bpy.data.materials:
        if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:
            b=m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value=max(b.inputs['Coat Weight'].default_value,.25)
def clouds(dens,scale=1,drop=0):
    """scattered volumetric deck; scale converts deck units (100 m) to scene units"""
    m=bpy.data.materials.new('cl'); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; N.remove(N['Principled BSDF']); v=N.new('ShaderNodeVolumeScatter'); v.inputs['Anisotropy'].default_value=.5; v.inputs['Color'].default_value=(.995,.995,1,1); K.new(v.outputs[0],N['Material Output'].inputs['Volume'])
    co=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/scale,)*3; mp.inputs['Location'].default_value=(0,0,-drop/scale); K.new(co.outputs['Object'],mp.inputs[0])
    def noise(sc,det,ro): n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=ro; K.new(mp.outputs[0],n.inputs['Vector']); return n.outputs[0]
    def Q(op,x,y):
        q=N.new('ShaderNodeMath'); q.operation=op
        for i,k in enumerate((x,y)):
            if isinstance(k,(int,float)): q.inputs[i].default_value=k
            else: K.new(k,q.inputs[i])
        return q.outputs[0]
    sp=N.new('ShaderNodeSeparateXYZ'); K.new(mp.outputs[0],sp.inputs[0]); h=Q('DIVIDE',Q('ADD',sp.outputs[2],58),20)
    d=Q('SUBTRACT',Q('ADD',Q('MULTIPLY',noise(.009,2,.5),float(a.get('big',.85))),Q('MULTIPLY',noise(.04,12,.64),1.0)),Q('ADD',float(a.get('th',.80)),Q('MULTIPLY',h,float(a.get('lift',.36)))))
    K.new(Q('MULTIPLY',Q('MAXIMUM',d,0),dens/scale),v.inputs['Density'])
    R0=1600*scale; V=[(x*R0,y*scale+drop,z*R0) for x in(-1,1) for y in(-58,-38) for z in(-1,1)]; mesh('deck',V,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,None,None,False)
    q=9000*scale; mesh('sea',[(-q,-112*scale+drop,-q),(q,-112*scale+drop,-q),(q,-112*scale+drop,q),(-q,-112*scale+drop,q)],[(0,1,2,3)],mat('sea','#0c2c47',.4),None,None,False)
    c=S.cycles; c.volume_bounces=5; c.max_bounces=12; c.volume_step_rate=2.5; c.volume_max_steps=160
world(HD,{'day':1,'sunset':1.6,'night':1}[mood],rot); w,h=map(int,a.get('size','640x360').split('x')); setup(w,h,int(a.get('spp',12)),float(a.get('exp',0)))
if what=='sky':
    clouds(float(a.get('dens',14))); camera((0,0,0),0,0,pano=True); S.camera.data.clip_end=30000; S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x=0 if a.get('all') else .02; S.render.border_max_x=.5; S.render.border_min_y=.25; S.render.border_max_y=.68
def aim(p,q,fov):
    c=camera(tuple(p),0,0,fov); S.camera.data.clip_end=60000; w=c.matrix_world.translation; d=Vector((q[0],-q[2],q[1]))-w; c.matrix_world=Matrix.Translation(w)@d.to_track_quat('-Z','Y').to_matrix().to_4x4()
P=list(map(float,a.get('p','-52,13,-14').split(','))); Q_=list(map(float,a.get('t','2,-3,33').split(',')))
if what=='hero': S.render.film_transparent=True; aim(P,Q_,float(a.get('fov',34)))
if what=='herosky': clouds(float(a.get('dens',14))); aim((0,0,0),[Q_[i]-P[i] for i in range(3)],float(a.get('fov',34)))
if what=='wing':
    S.render.film_transparent=True; camera((-2.35,1.2,float(a['z'])),0,0,pano=True); S.camera.data.clip_end=20000; S.camera.data.clip_start=.6
    for o in bpy.data.objects:
        if o.type=='MESH' and o.name.split('_')[0] in('roof','lower'): o.hide_render=True
    S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x=.02; S.render.border_max_x=.5; S.render.border_min_y=.25; S.render.border_max_y=.68
S.render.image_settings.file_format=a.get('fmt','PNG'); 
if a.get('fmt')=='OPEN_EXR': S.render.image_settings.color_depth='16'
S.render.filepath=D+'/out/'+a.get('o',what); bpy.ops.render.render(write_still=True); print('done',round(time.time()-t))

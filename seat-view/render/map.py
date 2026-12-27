import sys,time; from cabin3d import *; import biz3d
a=dict(x.split('=') for x in sys.argv[1:]); PL=set(); import biz3d; biz3d.PLAIN|=PL; M=materials('day'); shellcabin(M,None); byid={q['id']:q for q in L['seats']}
M['carpet']=None or M['carpet']
eco=coach(M,.44,.485,False,'eco'); prem=coach(M,.49,.56,True,'prem'); ecoP=coach(M,.44,.485,False,'ecoP',parts='pillow',seed=4); premP=coach(M,.49,.56,True,'premP',parts='pillow',seed=6); biz3d.build(M,dict(byid['4A'],cls=''),0)
for q in L['seats']:
    if q['cls']!='biz': place((eco if q['cls']=='eco' else prem) if q['id'] in PL or (q['row']*5+ord(q['letter'])*3)%7<3 else (ecoP if q['cls']=='eco' else premP),q['x'],0,q['z'])
hide=('bin','lt','lt2','cbin','uw','psurail','aisle2','arch','covl','covl2','wash','skin')
for o in S.collection.objects:
    if o.name.split('.')[0] in hide or (o.instance_collection and o.instance_collection.name=='psu'): o.hide_render=True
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
    if o.type=='MESH' and o.name.startswith('roof') and not a.get('top'): o.hide_render=True
z0,z1,hh=(-6.,72.,66.) if a.get('top') else (3.0,54.0,9.2); w=int(a.get('w',1600)); setup(w,round(w*hh/(z1-z0)),int(a.get('spp',12)),0)
w_=bpy.data.worlds.new('w'); S.world=w_; w_.use_nodes=True; w_.node_tree.nodes['Background'].inputs[0].default_value=(1,.98,.95,1); w_.node_tree.nodes['Background'].inputs[1].default_value=1.5
ld=bpy.data.lights.new('sun','SUN'); ld.energy=4.5; ld.angle=.03; ld.color=(1,.93,.82); lo=bpy.data.objects.new('sun',ld); S.collection.objects.link(lo); lo.rotation_euler=(.35,-.55,0)
S.render.film_transparent=True
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o; c.type='ORTHO'; c.ortho_scale=z1-z0; c.clip_end=200
# looking straight down, nose to the left, seat K at the top
o.matrix_world=Matrix.Translation((0,-(z0+z1)/2,60))@Matrix(((0,1,0,0),(-1,0,0,0),(0,0,1,0),(0,0,0,1)))
S.render.filepath=D+'/out/'+a.get('o','map')+'.png'; t=time.time(); bpy.ops.render.render(write_still=True); print('done',round(time.time()-t))

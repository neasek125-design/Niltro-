import sys,time; from cabin3d import *; import biz3d
# usage: pano.py width spp mode view view ...   view = 24A or 4A:bed ; mode = full | world:<hdr>
W=int(sys.argv[1]); spp=int(sys.argv[2]); mode=sys.argv[3]; views=sys.argv[4:]
PL={v.split(':')[0] for v in views}; PL|={str(int(p[:-1])-1)+p[-1] for p in PL}; import biz3d; biz3d.PLAIN|=PL; M=materials('day'); shellcabin(M,None); byid={q['id']:q for q in L['seats']}
eco=coach(M,.44,.485,False,'eco'); prem=coach(M,.49,.56,True,'prem'); ecoP=coach(M,.44,.485,False,'ecoP',parts='pillow',seed=4); premP=coach(M,.49,.56,True,'premP',parts='pillow',seed=6); inst={}
biz3d.build(M,dict(byid['4A'],cls=''),0)
for q in L['seats']:
    if q['cls']!='biz': place((eco if q['cls']=='eco' else prem) if q['id'] in PL or (q['row']*5+ord(q['letter'])*3)%7<3 else (ecoP if q['cls']=='eco' else premP),q['x'],0,q['z'])
up=[o for o in S.collection.objects if o.instance_collection and o.instance_collection.name.startswith('biz0.00')]; orig={o.name:o.instance_collection for o in up}
bed=biz3d.seat(M,1) if any(':bed' in v for v in views) else None
hd={'full':'qwantani_late_afternoon_puresky'}.get(mode) or mode.split(':')[1]; ROT=json.load(open(D+'/sun.json'))[hd][0]-(math.pi-.42)
world(hd,1.0,ROT); setup(W,W//2,spp)
vl=S.view_layers[0]
for g in('world','led','spot'): vl.lightgroups.add(name=g)
S.world.lightgroup='world'
for o in bpy.data.objects:
    if o.type in('MESH','CURVE') and o.data.materials and o.data.materials[0]:
        n=o.data.materials[0].name
        o.lightgroup='led' if n=='led' else 'spot' if n in('lamp','scr','sign','icon') else ''
if mode!='full':
    for n in('led','lamp','scr','sign','icon'): bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
vl.cycles.denoising_store_passes=True; S.cycles.use_denoising=False; S.render.film_transparent=True
S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x=.5-130/360; S.render.border_max_x=.5+130/360; S.render.border_min_y=15/180; S.render.border_max_y=150/180
im=S.render.image_settings; im.media_type='MULTI_LAYER_IMAGE'; im.file_format='OPEN_EXR_MULTILAYER'; im.color_depth='16'; im.exr_codec='ZIP'
for v in views:
    t=time.time(); out=f'{D}/exr/{v.replace(":","_")}_{mode.split(":")[0]}.exr'
    if os.path.exists(out): continue
    s=byid[v.split(':')[0]]; isbed=v.endswith(':bed')
    for o in up:
        o.instance_collection=bed.c if isbed and abs(o.matrix_world.translation.x-s['x'])<.01 and abs(-o.matrix_world.translation.y-s['z'])<.01 else orig[o.name]
    e=(s['x'],.88,s['z']+.16) if isbed else (s['x'],1.19 if s['cls']=='biz' else 1.2,s['z']+.05)
    camera(e,0,0,pano=True); S.render.filepath=out; bpy.ops.render.render(write_still=True); print(v,round(time.time()-t),flush=True)

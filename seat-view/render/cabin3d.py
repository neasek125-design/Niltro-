from lib3d import *
def materials(mood):
    M={}
    STITCH['m']=mat('thread','#74777c',.75)
    M['fab']=mat('fab','#a3a9b2',.95,tex='poly_wool_herringbone',scale=3.7,bump=.62,bright=2.3,sheen=.12,soft=.1,dots=(.019,.27,.55))
    M['fab2']=mat('fab2','#7e8fab',.95,tex='poly_wool_herringbone',scale=3.7,bump=.62,bright=2.3,sheen=.12,soft=.1,dots=(.019,.27,.6))
    M['lea']=mat('lea','#84878c',.42,tex='brown_leather',scale=2.6,bump=.42,bright=7.5,rgh=.85,soft=.06)
    M['nav']=mat('nav','#2c3a4c',.45,tex='brown_leather',scale=2.6,bump=.5,bright=7.5,rgh=.9,soft=.1)
    M['pipe']=mat('pipe','#3a3b3e',.5)
    M['shell']=mat('shell','#d3d3d0',.42,noise=.25); M['tray']=mat('tray','#c6c6c2',.38,noise=.3); M['blk']=mat('blk','#15171a',.5,noise=.3)
    M['taupe']=mat('taupe','#75675b',.36,noise=.2,coat=.15); M['mesh']=mat('mesh','#23272c',.9,tex='terlenka',scale=3.7,bump=.6,bright=1.6)
    M['alu']=mat('alu','#c5c7c9',.3,1,noise=.15); M['steel']=mat('steel','#d2d2d0',.16,1)
    M['wall']=mat('wall','#e6e4de',.5,noise=.35); M['bin']=mat('bin','#efece6',.42,noise=.3); M['lam']=mat('lam','#cbc4b9',.6,tex='rough_linen',scale=2.2,bump=.15,bright=1.5)
    M['carpet']=mat('carpet','#6f7f9c',1,tex='dirty_carpet',scale=1.67,bump=1,bright=8); M['wood']=mat('wood','#6b4a33',.35,tex='american_walnut_veneer',scale=1,tint=.35,bright=2,rgh=.6,coat=.35)
    M['glass']=mat('glass','#050608',.06,coat=1); M['paper']=mat('paper','#e9e6df',.6); M['card']=mat('card','#2c4a86',.4); M['cloth']=mat('cloth','#f1f0ec',.95,tex='stretch_poplin',scale=5,bump=.35,bright=1.9,sheen=.15); M['blan']=mat('blan','#31425f',1,tex='wool_boucle',scale=4,bump=.8,bright=2.2,sheen=.4); M['wrap']=mat('wrap','#7a7e85',.95,tex='poly_wool_herringbone',scale=3.7,bump=.6,bright=2.3)
    M['linen']=mat('linen','#efece6',.95,tex='stretch_poplin',scale=3.5,bump=.4,bright=1.8,sheen=.2); M['belt']=mat('belt','#23292f',.7,tex='terlenka',scale=6,bump=.7,bright=1.6)
    M['china']=mat('china','#f2f0ec',.12,coat=.6)
    led={'day':('#fff6ec',46),'sunset':('#ffd6ae',15),'night':('#4f74ff',2.2)}[mood]; M['led']=emit('led',*led)
    M['lamp']=emit('lamp','#ffe2b8',4 if mood!='night' else 14); M['sign']=emit('sign','#ff9b32',2.2); M['icon']=emit('icon','#dfe8f0',1.2)
    # screen: quiet satellite-map look, no text so views can be mirrored
    m=bpy.data.materials.new('scr'); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(.004,.005,.007,1); b.inputs['Roughness'].default_value=.09; b.inputs['Coat Weight'].default_value=.6
    im=N.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(D+'/screen.png'); K.new(im.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.9 if mood!='night' else .4; M['scr']=m
    return M
def screen(name,w,h,M,col,X,on=True):
    o=mesh(name,[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],M['scr' if on else 'glass'],col,X,False); uv=o.data.uv_layers.new()
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): uv.data[i].uv=c
    return o
def belt(M,col,w,y,z):
    for s in(-1,1):
        P=[]; n=26
        for i in range(n):
            t=i/(n-1); x=s*(w/2+.005-t*(w/2-.03)); yy=y+.012+.018*math.sin(t*5)*(1-t)+(.0 if t>.08 else -.05*(1-t/.08)); zz=z+.09*(1-t)**2-.03*math.sin(t*3.1)
            P+= [(x,yy,zz-.023),(x,yy+.002,zz+.023)]
        mesh('belt',P,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n-1)],M['belt'],col,None,True,[('SOLIDIFY',dict(thickness=.0016)),('SUBSURF',dict(levels=1,render_levels=1))])
    box('buckle',.062,.016,.05,M['steel'],col,T(0,y+.02,z,0,.12),.005); box('buckle2',.04,.006,.034,M['alu'],col,T(.004,y+.03,z,.08,.12),.003)
def coach(M,w,sp,big,name,rec=0,parts='all',seed=1):
    c=Bin(name); fab=M['fab2'] if big else M['fab']; pv=(.43,.17); B=T(0,pv[0],pv[1],.2+rec); b=lambda x,y,z,rx=0,ry=0,rz=0: B@T(x,y,z,rx,ry,rz)
    def cb(P):
        u=P[:,0]/(w/2); P=P.copy(); P[:,2]-=.022*np.abs(u)**4; return P
    # seat pan: pad lying flat, front of pad faces up
    pad('pan',w,.5,.075,fab,c,T(0,.43,-.07,math.pi/2+.07),p=7,sx=(-w*.36,w*.36),sy=(-.2,),bend=cb,seed=seed,wr=.0022,back=.6)
    box('panbase',w-.03,.05,.42,M['blk'],c,T(0,.365,-.04,.05),.015)
    def bb(P):
        u=P[:,0]/(w/2); q=P[:,1]; P=P.copy(); P[:,2]-=.026*np.abs(u)**4+.016*np.cos((q+.1)*7); return P
    pad('back',w,.80,.055,fab,c,b(0,.405,-.005),p=6,sx=(-w*.37,w*.37),sy=(-.17,.10),bend=bb,seed=seed+1,wr=.002,round_=.10,groove=.007,puff=.005)
    hw=.40 if big else .365
    def hb(P): u=P[:,0]/(hw/2); P=P.copy(); P[:,2]-=(.075 if big else .055)*np.abs(u)**3; return P
    HD=b(0,.705,-.055); pad('head',hw,.205,.038,M['lea'],c,HD,p=4.2,sx=(-hw*.30,hw*.30),bend=hb,seed=seed+2,wr=.0014,back=.9,groove=.005,puff=.004,round_=.08); cover(M['cloth'],c,HD,hw,.205,.038,.9,4.2,.075 if big else .055,seed=seed)
    # charcoal upholstery wraps round the edge, white shell set into it
    pad('wrapb',w+.004,.80,.03,M['wrap'],c,b(0,.402,.028),p=9,wr=0,round_=.10,n=60,back=1)
    pad('rear',w-.035,.75,.036,M['shell'],c,b(0,.375,.056,0,math.pi),p=9,n=64,wr=0,round_=.10)
    if parts=='pillow':
        pad('pillow',.40,.30,.062,M['cloth'],c,T(0,.60,.0,.42,0,.06)@T(0,0,0),p=2.4,n=60,seed=12,wr=.006,back=.8,round_=-.04)
        for k in range(3): pad('blan',.34-.004*k,.25-.004*k,.012,M['blan'],c,T(.01,.49+.021*k,-.13,math.pi/2,0,0),p=9,n=34,seed=20+k,wr=.002,back=.8,round_=.02)
    mw=w-.12; mh=mw*.6
    box('bez',mw+.022,mh+.03,.014,M['glass'],c,b(0,.607,.092),.007); screen('scr',mw,mh-.004,M,c,b(0,.612,.0993),parts!='pillow')
    box('usb',.016,.007,.004,M['blk'],c,b(mw/2-.03,.478,.0935),.001); box('usbl',.05,.018,.005,M['taupe'],c,b(mw/2-.03,.478,.092),.004)
    box('tray',w-.05,.215,.016,M['tray'],c,b(0,.35,.103),.012,5); box('trayin',w-.09,.165,.002,M['shell'],c,b(0,.345,.1115),.001)
    box('latchp',.06,.03,.006,M['shell'],c,b(0,.466,.099),.003); box('latch',.018,.05,.012,M['alu'],c,b(0,.452,.112),.005)
    def pk(P): P=P.copy(); P[:,2]+=.016*np.clip((P[:,1]+.02)/.1,0,1)*(1-(P[:,0]/(w/2))**2); return P
    box('mag',.2,.24,.005,M['paper'],c,b(-.04,.15,.108,.03,0,.02),.001); box('card',.15,.23,.002,M['card'],c,b(.07,.16,.113,.04,0,-.03),.0005)
    pad('pocket',w-.03,.2,.012,M['mesh'],c,b(0,.1,.112,0,math.pi),p=14,n=40,wr=.002,bend=pk,seed=5); tube('lip',[(x,.198,.124+.014*(1-(x/(w/2))**2)) for x in np.linspace(-(w/2-.022),w/2-.022,20)],.0035,M['blk'],c,B)
    for s in(-1,1):
        x=s*sp/2
        box('arm',.046,.034,.4,M['blk'],c,T(x,.64,-.04,-.02),.014,5); box('armb',.03,.05,.33,M['shell'],c,T(x,.605,-.02),.01); box('armc',.047,.036,.012,M['alu'],c,T(x,.6385,-.243),.005)
        box('side',.022,.24,.3,M['shell'],c,T(x,.5,.03),.01); lathe('btn',[(0,.002),(.009,.002),(.0095,0)],M['alu'],c,T(x-s*.0245,.638,-.17,0,0,s*math.pi/2),16)
    for x in(-.15,.15):
        tube('leg',[(x,.35,-.13),(x,.2,-.17),(x,.03,-.2)],.013,M['alu'],c); tube('leg',[(x,.35,.1),(x,.18,.2),(x,.03,.25)],.013,M['alu'],c); tube('leg',[(x,.33,.06),(x,.06,-.17)],.009,M['alu'],c); box('trk',.045,.014,.54,M['alu'],c,T(x,.01,.02),.003)
    tube('bar',[(-sp/2,.33,-.13),(sp/2,.33,-.13)],.019,M['alu'],c); tube('bar',[(-sp/2,.33,.1),(sp/2,.33,.1)],.019,M['alu'],c); box('ife',.13,.07,.24,M['blk'],c,T(.09,.27,0),.012)
    tube('bag',[(-sp/2,.13,-.24),(sp/2,.13,-.24)],.006,M['alu'],c)
    if big: pad('legr',w-.05,.3,.05,fab,c,T(0,.25,-.29,.12),p=6,sy=(0,),seed=9)
    belt(M,c,w,.505,-.1); return c
wx=lambda y: np.sqrt(np.maximum(0,R*R-(y-CY)**2))
def shellcabin(M,near,blanks=()):
    """near = (z0, z1) span built in full detail."""
    n=int((Z1-Z0)/STEP); wn,bl={},{}
    noW={(np.sign(s['x']),round((s['z']-Z0)/STEP-.5)) for s in L['seats'] if s['wall'] and not s['window']}
    ang=np.sort(np.r_[np.linspace(0,2*np.pi,128,endpoint=False),[math.atan2(b,a)%(2*np.pi) for a in(STEP/2-.0008,-STEP/2+.0008) for b in(TOP-WY,-WY)]]); ang=np.r_[ang,ang[0]+2*np.pi]
    def oval(a,W=.142,H=.235,e=3): return (np.abs(np.cos(a)/W)**e+np.abs(np.sin(a)/H)**e)**(-1/e)
    r0=oval(ang); rings=[(.80,.165),(.81,.12),(.84,.075),(.89,.035),(.94,.013),(.985,.003),(1.0,.0008),(1.012,.0022),(1.03,.001),(1.05,-.003),(1.09,-.0065),(1.15,-.006),(1.22,-.002),(1.3,0)]
    def winmesh(side,col):
        V=[]; hx=STEP/2-.0008
        for k,d in rings: 
            x=np.cos(ang)*r0*k; y=np.sin(ang)*r0*k; V.append(np.c_[side*(wx(y+WY)+d),y+WY,x])
        kx=np.where(np.abs(np.cos(ang))<1e-9,1e9,hx/np.maximum(1e-9,np.abs(np.cos(ang)))); ky=np.where(np.sin(ang)>0,TOP-WY,WY)/np.maximum(1e-9,np.abs(np.sin(ang))); k=np.minimum(kx,ky)
        for t in np.linspace(0,1,9)[1:]:
            rr=r0*1.3+(k-r0*1.3)*t; x=np.cos(ang)*rr; y=np.sin(ang)*rr; V.append(np.c_[side*wx(y+WY),y+WY,x])
        m=len(ang); mesh('win',np.concatenate(V),grid(m,len(V)),M['wall'],col)
        a=ang; rim=[(side*(wx(np.sin(t)*q*.985+WY)+.0035),np.sin(t)*q*.985+WY,np.cos(t)*q*.985) for t,q in zip(a[:-1],r0[:-1])]; tube('gask',rim,.0009,M['taupe'],col,None,True,1)
        box('dimp',.004,.02,.05,M['taupe'],col,T(side*(wx(np.array(.845))-.002),.845,0),.002); box('diml',.002,.003,.02,M['icon'],col,T(side*(wx(np.array(.845))-.0045),.845,0),.0005)
    for side in(-1,1):
        cw=Bin(f'w{side}'); winmesh(side,cw); cb=Bin(f'b{side}'); surf('bl',lambda u,v:(side*wx(v*TOP),v*TOP,(u-.5)*(STEP-.0016)),4,24,M['wall'],cb)
        for i in range(n):
            z=Z0+(i+.5)*STEP; bad=any(abs(d-z)<.75 for d in L['DOORS']) or (side,i) in noW
            place(cb if bad else cw,0,0,z)
            surf('seal',lambda u,v:(side*(wx(v*TOP)+.004),v*TOP,z+STEP/2+(u-.5)*.03),2,16,M['shell'])
        surf('outer',lambda u,v:(side*(wx(v*TOP)+.2),v*TOP,Z0+(Z1-Z0)*u),2,12,M['wall']) if False else None
        surf('dado',lambda u,v:(side*(2.6+.035*v),.02+.17*v,Z0+(Z1-Z0)*u),2,4,M['taupe'],None,None,.01)
        for d in L['DOORS']:
            surf('door',lambda u,v:(side*(wx(.03+v*1.66)-.1*np.clip(np.minimum(np.minimum(u,1-u)*1.08,np.minimum(v,1-v)*1.66)*11,0,1)**.5),.03+v*1.66,d+(u-.5)*1.08),60,60,M['wall'])
            box('bustle',.24,.34,.84,M['wall'],None,T(side*2.48,.42,d),.09,8); tube('hand',[(side*2.55,1.0,d+.28),(side*2.48,1.0,d+.24),(side*2.48,1.0,d-.1),(side*2.55,1.0,d-.14)],.014,M['alu'])
    # floor
    mesh('floor',[(-2.7,0,Z0),(2.7,0,Z0),(2.7,0,Z1),(-2.7,0,Z1)],[(0,1,2,3)],M['carpet'],None,None,False)
    # opaque skin above the bins
    P=[(-2.76,1.69),(-2.72,2.2),(-1.9,2.75),(0,2.9),(1.9,2.75),(2.72,2.2),(2.76,1.69)]; mesh('skin',[(x,y,z) for z in(Z0-.1,Z1+.1) for x,y in P],grid(7,2),M['blk'],None,None,False)
    def spl(pts,n=40):
        p=np.array(pts,float); t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T)**.5)]; q=np.linspace(0,t[-1],n); out=[]
        for k in(0,1):   # catmull via hermite
            m=np.gradient(p[:,k],t); i=np.clip(np.searchsorted(t,q)-1,0,len(t)-2); h=t[i+1]-t[i]; s=(q-t[i])/h; out.append((2*s**3-3*s**2+1)*p[i,k]+(s**3-2*s**2+s)*h*m[i]+(-2*s**3+3*s**2)*p[i+1,k]+(s**3-s**2)*h*m[i+1])
        return np.array(out).T
    def ext(name,pts,z0,z1,m,sd=1,th=0,bev=0): 
        p=np.array(pts); return mesh(name,[(sd*x,y,z) for z in(z0,z1) for x,y in p],grid(len(p),2),m,None,None,True,([('SOLIDIFY',dict(thickness=th,offset=0)),('BEVEL',dict(width=bev,segments=3,limit_method='ANGLE',angle_limit=.8))] if th else ()))
    side=spl([(1.98,1.765),(1.75,1.775),(1.6,1.86),(1.545,2.0),(1.56,2.14),(1.63,2.235)]); cen=spl([(.93,2.235),(.9,2.08),(.83,1.95),(.66,1.885),(.36,1.87),(.02,1.868)])
    z=Z0+.4
    while z<Z1-.6:
        e=z+1.12
        for s in(-1,1):
            ext('bin',side,z+.0025,e-.0025,M['bin'],s,.012,.003)
            box('lt',.02,.03,.12,M['bin'],None,T(s*1.665,1.812,(z+e)/2,0,0,s*.75),.008); box('lt2',.006,.012,.08,M['alu'],None,T(s*1.652,1.806,(z+e)/2,0,0,s*.75),.002)
            if z>20.3: ext('cbin',cen,z+.0025,e-.0025,M['bin'],s,.012,.003)
        z=e
    zc=20.3
    for s in(-1,1):
        ext('uw',spl([(2.585,1.70),(2.56,1.745),(2.48,1.765),(2.36,1.768)],14),Z0,Z1,M['bin'],s)
        ext('psurail',[(2.36,1.768),(2.36,1.776),(1.98,1.776),(1.98,1.768)],Z0,Z1,M['shell'],s)
        ext('aisle2',spl([(1.7,2.27),(1.5,2.37),(1.25,2.40),(1.02,2.37),(.9,2.27)],24),zc,Z1,M['bin'],s); ext('arch',spl([(1.7,2.27),(1.45,2.39),(1.0,2.47),(.5,2.51),(0,2.52)],30),Z0,zc,M['bin'],s)
        ext('covl',[(1.705,2.245),(1.68,2.27)],Z0,Z1,M['led'],s); ext('covl2',[(.9,2.245),(.92,2.268)],zc,Z1,M['led'],s); ext('wash',[(2.56,1.728),(2.52,1.745)],Z0,Z1,M['led'],s)
    # passenger service units
    pu=Bin('psu'); box('pp',.36,.012,.3,M['shell'],pu,None,.006)
    for q in(-1,0,1):
        lathe('gs',[(.021,-.004),(.021,-.012),(.017,-.017),(.012,-.016),(.010,-.01),(0,-.01)],M['blk'],pu,T(q*.075,0,-.08),28); lathe('gr',[(.024,-.005),(.0245,-.008),(.021,-.009)],M['alu'],pu,T(q*.075,0,-.08),28)
        lathe('rl',[(.015,-.0065),(0,-.0065)],M['lamp'],pu,T(q*.075,0,.0),22); lathe('rr',[(.0175,-.005),(.0175,-.0085),(.0145,-.0085)],M['blk'],pu,T(q*.075,0,.0),22)
    box('sg',.12,.004,.035,M['glass'],pu,T(0,-.007,.09),.002); box('sg1',.02,.001,.02,M['sign'],pu,T(-.025,-.0095,.09),0); box('sg2',.02,.001,.02,M['icon'],pu,T(.025,-.0095,.09),0)
    rows={}
    for s in L['seats']: rows.setdefault((s['row'],-1 if s['x']<-.8 else 1 if s['x']>.8 else 0),s)
    for (r,k),s in rows.items():
        if k==0 and s['cls']=='biz': continue
        place(pu,k*2.17,1.77 if k else 1.862,s['z']-.12)
    # monuments and partitions, up to the ceiling
    bx=lambda a,b,c,d,m,h=2.55: box('mon',b-a,h,d-c,m,None,T((a+b)/2,h/2,(c+d)/2),.012)
    for a,b,c,d in L['LAVS']+L['GALLEYS']: bx(max(a,-2.55),min(b,2.55),c,d,M['lam'])
    for a,b,z in L['WALLS']: bx(max(a,-2.55),min(b,2.55),z-.02,z+.02,M['lam'])
    bx(-2.7,2.7,Z0-.04,Z0+.04,M['lam'],2.7); bx(-2.7,2.7,Z1-.04,Z1+.04,M['lam'],2.7)
    scr=Bin('bscr'); box('bb',.36,.235,.03,M['glass'],scr,T(0,0,.015),.008); screen('bs',.33,.195,M,scr,T(0,.004,.0308))
    for s in L['seats']:
        if s['row'] in(10,21) or (s['row']==37 and s['letter'] in 'DFG'): place(scr,s['x'],1.12,{10:20.42,21:26.07,37:37.35}[s['row']])
def world(hdr,strength,rot=0,sun=None):
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; N=w.node_tree.nodes; K=w.node_tree.links; e=N.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(f'{D}/tex/{hdr}.hdr'); t=N.new('ShaderNodeTexCoord'); m=N.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value[2]=rot; K.new(t.outputs['Generated'],m.inputs[0]); K.new(m.outputs[0],e.inputs[0]); K.new(e.outputs[0],N['Background'].inputs[0]); N['Background'].inputs[1].default_value=strength
def setup(w,h,spp,exp=0):
    S.render.engine='CYCLES'; c=S.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.max_bounces=9; c.diffuse_bounces=6; c.glossy_bounces=4; c.sample_clamp_indirect=8; c.caustics_reflective=False; c.caustics_refractive=False
    S.render.resolution_x=w; S.render.resolution_y=h; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=exp; S.render.threads_mode='AUTO'; S.render.use_persistent_data=True
def camera(p,yaw,pitch,fov=66,pano=False,fstop=None,focus=1):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o; c.clip_start=.02
    if pano: c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'
    else: c.sensor_fit='VERTICAL'; c.angle_y=math.radians(fov)
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=focus
    # yaw>0 looks left, as in the web viewer; zero looks to the nose
    o.matrix_world=Matrix.Translation((p[0],-p[2],p[1]))@Euler((math.pi/2+pitch,0,yaw)).to_matrix().to_4x4(); return o

from cabin3d import *
PLAIN=set()
def seat(M,rec=0,dress=0):
    c=Bin('biz%.2f'%rec+('d' if dress else '')); w=.53; pv=(.44,.2); B=T(0,pv[0]-.02*rec,pv[1]-.5*rec,.2+rec*(math.pi/2-.22)); b=lambda x,y,z,rx=0,ry=0,rz=0:B@T(x,y,z,rx,ry,rz); dz=-.48*rec
    fab=M['bfab']
    def cb(P): u=P[:,0]/(w/2); P=P.copy(); P[:,2]-=.012*np.abs(u)**4; return P
    pad('pan',w,.6,.085,fab,c,T(0,.425,-.09+dz,math.pi/2+.05*(1-rec)),p=8,sx=(-.19,.19),sy=(0.0,),bend=cb,seed=3,wr=.003,back=.7,piping=(M['nav'],.0025))
    box('pb',w-.02,.07,.5,M['blk'],c,T(0,.36,-.05+dz),.02)
    def bb(P): u=P[:,0]/(w/2); P=P.copy(); P[:,2]-=.04*np.abs(u)**4*(1-rec)+.014*np.cos((P[:,1]+.12)*7)*(1-.6*rec); return P
    pad('back',w,.74,.06,fab,c,b(0,.36,0),p=8,sx=(-.19,.19),sy=(-.2,-.02,.14),bend=bb,seed=4,wr=.003,back=.9,piping=(M['nav'],.0025))
    def hb(P): u=P[:,0]/.2; P=P.copy(); P[:,2]-=.05*np.abs(u)**3; return P
    pad('head',.4,.2,.045,M['lea'],c,b(0,.66,-.055),p=5,sy=(0,),bend=hb,seed=6,wr=.002,back=.9,groove=.005); cover(M['cloth'],c,b(0,.66,-.055),.4,.2,.045,.9,5,.05,w=.26,seed=3)
    # cocoon: a curved shell that sweeps from one side round the back to the other
    def path(q):       # q in 0..1 -> x,z of a rounded U
        a,bk,fw,r=.302,.5,-.32,.15; seg=[bk-r-fw,math.pi/2*r,2*(a-r),math.pi/2*r,bk-r-fw]; Lh=sum(seg); d=q*Lh; x=np.zeros_like(q); z=np.zeros_like(q); s=0
        for k,l in enumerate(seg):
            m=(d>=s-1e-9)&(d<=s+l+1e-9); t=d[m]-s
            if k==0: x[m]=-a; z[m]=fw+t
            if k==1: x[m]=-a+r-r*np.cos(t/r); z[m]=bk-r+r*np.sin(t/r)
            if k==2: x[m]=-a+r+t; z[m]=bk
            if k==3: x[m]=a-r+r*np.sin(t/r); z[m]=bk-r+r*np.cos(t/r)
            if k==4: x[m]=a; z[m]=bk-r-t
            s+=l
        return x,z
    def top(z): return .66+.54*(1/(1+np.exp(-(z-.1)*26)))
    def sh(off,y0,y1=None):
        def f(u,v):
            x,z=path(u); n=np.hypot(x,z-.1); return (x*(1+off/.3),y0+(top(z)-y0+(y1 or 0))*v,z+off*(z>.3))
        return f
    surf('cocoon',sh(0,.03),90,30,M['taupe'],c,None,.022,.008)
    surf('lining',sh(-.018,.62,-.03),90,16,M['lin2'],c,None,.012,.004)
    # metal edge that follows the shell
    q=np.linspace(0,1,120); x,z=path(q); tube('edge',list(zip(x,top(z)+.004,z)),.0038,M['bronze'],c)
    P2=[(xx*1.045,.615,(zv-.1)*1.03+.1) for xx,zv in zip(x,z)]; tube('strip',P2,.0045,M['silver'],c); tube('roll',list(zip(x,top(z)-.004,z)),.0135,M['nav'],c)
    P3=[(xx*1.042,.60,(zv-.1)*1.028+.1) for xx,zv in zip(x,z)]; tube('gapl',P3,.004,M['blk'],c)
    for s in(-1,1):
        box('lat',.006,.075,.04,M['silver'],c,T(s*.316,1.05,.30),.004); box('lat2',.008,.045,.022,M['blk'],c,T(s*.3165,1.052,.30),.003)
    for s in(-1,1):
        pad('arm',.06,.46,.03,M['nav'],c,T(s*.262,.625,-.1,math.pi/2),p=9,n=36,seed=8,back=.6,wr=.001); box('ab',.05,.24,.46,M['taupe'],c,T(s*.262,.49,-.1),.012)
    lathe('lampb',[(0,-.03),(.013,-.03),(.013,.03),(0,.03)],M['bronze'],c,T(-.262,1.03,.16),20); lathe('lampl',[(.0135,-.022),(.0135,.012)],M['lamp'],c,T(-.262,1.03,.16),20)
    belt(M,c,w,.515,-.12+dz)
    if dress:
        pad('pillow',.46,.34,.075,M['cloth'],c,T(0,.68,.02,.36,0,.05),p=2.4,n=60,seed=12,wr=.007,back=.8,round_=-.04)
        for k in range(4): pad('blan',.40-.004*k,.28-.004*k,.013,M['blan'],c,T(.0,.525+.023*k,-.2,math.pi/2),p=9,n=34,seed=30+k,wr=.002,back=.8,round_=.02)
    if rec>.6:
        n=90; u,v=np.meshgrid(np.linspace(-1,1,n),np.linspace(0,1,n)); rs=np.random.RandomState(2); X=u*.33*(1-.12*np.abs(u)**6); Z=-1.6+v*1.3; Y=.535+.075*np.exp(-(u/.42)**2)*(.55+.45*np.exp(-((v-.75)/.4)**2))-.13*np.clip(np.abs(u)-.68,0,1)**1.3/.32**1.3
        for k in range(26): a=rs.normal(1.57,.6); f=rs.uniform(9,34); Y+=rs.uniform(.4,1)*.12/f*np.sin((np.cos(a)*Z+np.sin(a)*X)*f+rs.uniform(0,6)+1.5*np.sin(Z*5+k))
        Y+=.018*np.exp(-((v-.97)/.05)**2)-.03*np.clip((v-.97)/.03,0,1)
        mesh('duvet',np.stack([X,Y,Z],-1).reshape(-1,3),grid(n,n),M['linen'],c,None,True,[('SOLIDIFY',dict(thickness=.018)),('SUBSURF',dict(levels=1,render_levels=1))])
        pad('pillow',.46,.32,.07,M['linen'],c,T(0,.54,.2,math.pi/2),p=2.6,n=60,seed=12,wr=.006,back=.6,round_=-.03)
    return c
def console(M,w,scr,name):
    c=Bin(name); z0,z1=-1.72,-.74; ln=z1-z0; zc=(z0+z1)/2
    for s in(-1,1): box('cs',.028,.64,ln,M['taupe'],c,T(s*(w/2-.014),.33,zc),.01)
    box('cb',w-.04,.62,.02,M['blk'],c,T(0,.32,z0+.02),.002); box('ct',w,.026,ln+.004,M['wood'],c,T(0,.672,zc),.011,5); box('cin',w-.05,.004,ln-.06,M['lam2'],c,T(0,.6865,zc),.002); box('cte',w+.002,.005,ln+.006,M['bronze'],c,T(0,.656,zc),.002)
    pad('ott',w-.075,.56,.05,M['bfab'],c,T(0,.40,-1.13,math.pi/2),p=7,n=44,sy=(0,),seed=14,back=.6); box('otb',w-.08,.24,.5,M['taupe'],c,T(0,.24,-1.14),.012); box('fl',w-.12,.004,.012,M['lamp'],c,T(0,.65,z1-.05),.001)
    if scr:
        zp=-1.235; sw=min(.465,w-.045); sh=sw*.6
        box('sp',w,.58,.04,M['taupe'],c,T(0,.96,zp),.016,5); box('se',w+.004,.006,.044,M['bronze'],c,T(0,1.252,zp),.002)
        box('sg',w-.02,sh+.075,.012,M['glass'],c,T(0,1.055,zp+.024),.005); screen('ss',sw,sh,M,c,T(0,1.057,zp+.0305))
        box('ledge',w-.012,.034,.03,M['silver'],c,T(0,.862,zp+.03),.006,4); box('dr',w-.05,.085,.008,M['taupe'],c,T(0,.77,zp+.022),.004); box('drg',w-.046,.004,.009,M['blk'],c,T(0,.817,zp+.022),.001); box('hk',.03,.045,.012,M['silver'],c,T(w*.33,.775,zp+.03),.004); box('hk2',.014,.026,.014,M['blk'],c,T(w*.33,.775,zp+.031),.003); box('us',.07,.028,.004,M['blk'],c,T(-w*.28,.775,zp+.027),.003); box('us2',.012,.006,.005,M['lamp'],c,T(-w*.28+.018,.775,zp+.028),.001)
    return c
def glassware(M,x,y,z):
    g=bpy.data.materials.new('g'); g.use_nodes=True; b=g.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=0; b.inputs['IOR'].default_value=1.45; X=T(x,y,z)
    lathe('tum',[(0,0),(.029,0),(.031,.004),(.035,.09),(.034,.0905),(.033,.089),(.0292,.008),(0,.007)],g,None,X,56)
    wa=bpy.data.materials.new('wa'); wa.use_nodes=True; b=wa.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=0; b.inputs['IOR'].default_value=1.33; lathe('wat',[(0,.0072),(.0291,.0082),(.0317,.055),(0,.055)],wa,None,X,56)
def lattice(M,x0,x1,y0,y1,z):
    """quilted diamond partition, facing aft"""
    nx,ny=int((x1-x0)/.006),int((y1-y0)/.006); X,Y=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(y0,y1,ny)); u=X/.105+Y/.19; v=X/.105-Y/.19
    d=np.minimum(np.abs(u-np.round(u)),np.abs(v-np.round(v))); Z=z+.012*(1-np.exp(-d*9)); mesh('quilt',np.stack([X,Y,Z],-1).reshape(-1,3),grid(nx,ny),M['quilt'],None,None,True)
    box('qt',x1-x0+.03,.02,.05,M['silver'],None,T((x0+x1)/2,y1+.01,z-.01),.004)
def build(M,s,rec=0):
    M['bfab']=mat('bfab','#a9adb4',.95,tex='poly_wool_herringbone',scale=3.7,bump=.65,bright=2.4,sheen=.12,soft=.1,dots=(.016,.24,.62)); M['taupe']=mat('taupe2','#5b5c60',.55,tex='scuba_suede',scale=5,bump=.4,bright=1.6,rgh=.9); M['silver']=mat('silver','#c9cacb',.3,1,noise=.1); M['quilt']=mat('quilt','#e6e0d6',.6,tex='brown_leather',scale=4,bump=.3,bright=5,rgh=.9); M['lam2']=mat('lam2','#b9b5ae',.45,noise=.25); M['wood']=mat('wood2','#c4c1bb',.42,noise=.35); M['lin2']=mat('lin2','#c3c5c8',.95,tex='rough_linen',scale=3,bump=.4,bright=1.5); M['bronze']=mat('bronze','#b9b8b5',.28,1,noise=.1)
    A=seat(M,0); DR=seat(M,0,1); Z=seat(M,rec) if rec else A; cw=console(M,.54,1,'cw'); cs=console(M,.36,1,'cs'); cw0=console(M,.54,0,'cw0'); cs0=console(M,.36,0,'cs0')
    for q in L['seats']:
        if q['cls']!='biz': continue
        g=1 if q['x']>0 else -1; place(Z if q['id']==s['id'] else (A if q['id'] in PLAIN or q['row']*7%3+ord(q['letter'])%2==0 else DR),q['x'],0,q['z']); place(cw if q['wall'] else cs,g*((2.345 if q['even'] else 1.72) if q['wall'] else (.815 if q['even'] else .19)),0,q['z'])
    for g in(-1,1): place(cw0,g*1.72,0,10.2+8*1.08); place(cs0,g*.19,0,10.2+8*1.08)
    lattice(M,-.86,.86,.05,1.75,8.5)
    if s['cls']=='biz': glassware(M,(2.345-.43 if s['even'] else 1.72+.52)*(1 if s['x']>0 else -1) if s['wall'] else s['x'],.686,s['z']-.93 if s['wall'] else s['z']-.95)

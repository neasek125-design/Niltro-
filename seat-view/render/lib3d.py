import bpy, math, json, os, sys, random
import numpy as np
from mathutils import Matrix, Vector, Euler
D=os.path.dirname(os.path.abspath(__file__)); L=json.load(open(D+'/layout.json'))
R,CY,TOP,Z0,Z1,STEP,WY=2.745,.75,1.72,6.2,51.1,.61,1.14
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
# authoring space: x right, y up, z towards the tail  ->  blender x, -z, y
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def T(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1): return Matrix.Translation((x,y,z))@Euler((rx,ry,rz)).to_matrix().to_4x4()@Matrix.Scale(s,4)
class Bin:                      # a collection that is later instanced
    def __init__(s,n): s.c=bpy.data.collections.new(n)
def link(o,col): (col.c if isinstance(col,Bin) else S.collection).objects.link(o)
def mesh(name,V,F,mat,col=None,M=None,smooth=True,mods=()):
    V=np.asarray(V,float); 
    if M is not None: V=(np.c_[V,np.ones(len(V))]@np.array(M).T)[:,:3]
    V=np.c_[V[:,0],-V[:,2],V[:,1]]
    m=bpy.data.meshes.new(name); m.from_pydata(V.tolist(),[],[list(map(int,f)) for f in F]); m.validate(); m.materials.append(mat)
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(name,m); link(o,col)
    for k,kw in mods:
        q=o.modifiers.new(k,k)
        for a,b in kw.items(): setattr(q,a,b)
    return o
def grid(nu,nv,wrap=False):
    F=[]
    for j in range(nv-1):
        for i in range(nu-1): a=j*nu+i; F.append((a,a+1,a+nu+1,a+nu))
    return F
def surf(name,fn,nu,nv,mat,col=None,M=None,thick=0,bev=0,smooth=True):
    u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)); P=np.stack([np.broadcast_to(a,u.shape) for a in fn(u,v)],-1).reshape(-1,3); mods=[]
    if thick: mods.append(('SOLIDIFY',dict(thickness=thick,offset=0)))
    if bev: mods.append(('BEVEL',dict(width=bev,segments=3,limit_method='ANGLE',angle_limit=.7)))
    return mesh(name,P,grid(nu,nv),mat,col,M,smooth,mods)
def box(name,w,h,d,mat,col=None,M=None,b=.006,seg=3):
    V=[(x*w/2,y*h/2,z*d/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)]
    F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    return mesh(name,V,F,mat,col,M,True,[('BEVEL',dict(width=min(b,w*.49,h*.49,d*.49),segments=seg,harden_normals=True))] if b else ())
def pad(name,w,h,t,mat,col=None,M=None,p=6,sx=(),sy=(),n=70,groove=.010,puff=.006,wr=.0012,back=.35,round_=.05,bend=None,seed=0,piping=None):
    """Upholstered pad in the xy plane, front towards -z, with sewn, stitched seams at sx / sy (metres from centre)."""
    n=int(n*1.5) if wr else n; c=np.cos(np.linspace(0,np.pi,n)); c=-np.sign(c)*(np.abs(c)**.8); d=np.array([-.013,-.009,-.006,-.004,-.002,0,.002,.004,.006,.009,.013])
    def ax(lines,L_): return np.unique(np.round(np.clip(np.r_[c,np.concatenate([(l+d)/(L_/2) for l in lines]) if len(lines) else []],-1,1),6))
    cu,cv=ax(sx,w),ax(sy,h); nu,nv=len(cu),len(cv); u,v=np.meshgrid(cu,cv)
    x=u*w/2*(1-round_*np.abs(v)**8); y=v*h/2*(1-round_*w/h*np.abs(u)**8)
    e=np.clip(1-np.abs(u)**p,0,1)**(1/2.2)*np.clip(1-np.abs(v)**p,0,1)**(1/2.2)
    f=t*e; rs=np.random.RandomState(seed)
    if wr: f-=e*.011*np.exp(-(u/.5)**2-(v/.55)**2)          # years of sitting: a shallow hollow
    near=np.zeros_like(x)
    for lines,a in((sx,x),(sy,y)):
        for l in lines: f-=e*(groove*np.exp(-((a-l)/.0045)**2)+puff*np.exp(-((a-l)/.03)**2)); near+=np.exp(-((a-l)/.035)**2)
    for k in range(16):
        a=rs.uniform(0,6.28); q=rs.uniform(20,70); f+=e*wr*rs.uniform(-.5,.5)*np.sin((np.cos(a)*x+np.sin(a)*y)*q+rs.uniform(0,6))
    if wr:      # short pull creases that start at the seams and edges
        ed=np.clip(near+np.abs(u)**5+np.abs(v)**5,0,1)
        for k in range(34):
            x0,y0=rs.uniform(-w/2,w/2),rs.uniform(-h/2,h/2); a=rs.uniform(0,3.14); X=(x-x0)*np.cos(a)+(y-y0)*np.sin(a); Y=-(x-x0)*np.sin(a)+(y-y0)*np.cos(a)+.12*X*X/.1
            f-=e*(.25+ed)*wr*rs.uniform(.4,1.5)*np.exp(-(X/rs.uniform(.02,.06))**2-(Y/rs.uniform(.0035,.008))**2)
    A=np.stack([x,y,-f],-1).reshape(-1,3); B=np.stack([x,y,t*back*e],-1).reshape(-1,3); P=np.r_[A,B]
    if bend is not None: P=bend(P)
    PUV=np.r_[np.stack([x,y,0*x],-1).reshape(-1,3),np.stack([x,y,0*x],-1).reshape(-1,3)]
    G=grid(nu,nv); F=[q[::-1] for q in G]+[tuple(i+nu*nv for i in q) for q in G]
    o=mesh(name,P,F,mat,col,M,True,[('WELD',dict(merge_threshold=.00005))])
    at=o.data.attributes.new('puv','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',PUV.astype(np.float32).ravel())
    if wr and STITCH.get('m') is not None and (len(sx) or len(sy)):
        g=P[:nu*nv].reshape(nv,nu,3); V=[];Q=[]
        def run(pts):
            q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
            for a in np.arange(.02,q[-1]-.02,.0062):
                E=[np.array([np.interp(b,q,pts[:,k]) for k in range(3)]) for b in(a,a+.0021,a+.0042)]; tg=E[2]-E[0]; tg/=np.linalg.norm(tg)+1e-9; sd=np.cross(tg,[0,0,1.]); sd/=np.linalg.norm(sd)+1e-9; b0=len(V)
                for E_,r,hh in zip(E,(.0003,.00065,.0003),(-.0002,.0007,-.0002)):
                    for sg,up_ in((-1,0),(-.6,.8),(.6,.8),(1,0)): V.append(E_+sd*sg*r+np.array([0,0,-1])*(hh+up_*.0005))
                for k in(0,4):
                    for m_ in range(3): Q.append((b0+k+m_,b0+k+m_+1,b0+k+m_+5,b0+k+m_+4))
        for l in sx:
            for off in(-.006,.006): i=int(np.argmin(np.abs(cu-(l+off)/(w/2)))); run(g[2:-2,i])
        for l in sy:
            for off in(-.006,.006): i=int(np.argmin(np.abs(cv-(l+off)/(h/2)))); run(g[i,2:-2])
        if V: mesh(name+'st',V,Q,STITCH['m'],col,M,True)
    if piping:
        mat2,r=piping; ring=[(i,0) for i in range(nu)]+[(nu-1,j) for j in range(1,nv)]+[(i,nv-1) for i in range(nu-2,-1,-1)]+[(0,j) for j in range(nv-2,0,-1)]
        tube(name+'p',[P[j*nu+i]*[1,1,1] for i,j in ring[::3]],r,mat2,col,M,True)
    return o
STITCH={}
def tube(name,pts,r,mat,col=None,M=None,cyc=False,res=3):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; sp=c.splines.new('POLY'); sp.points.add(len(pts)-1); sp.use_cyclic_u=cyc; sp.use_smooth=True
    for i,p in enumerate(pts):
        q=Vector(p); 
        if M is not None: q=M@q
        sp.points[i].co=(q.x,-q.z,q.y,1)
    c.materials.append(mat); o=bpy.data.objects.new(name,c); link(o,col); return o
def lathe(name,prof,mat,col=None,M=None,n=40):
    a=np.linspace(0,2*np.pi,n+1); V=[(r*math.cos(t),y,r*math.sin(t)) for r,y in prof for t in a]; return mesh(name,V,grid(n+1,len(prof)),mat,col,M,True,[('WELD',dict(merge_threshold=.00002))])
def place(col,x,y,z,ry=0,mirror=False):
    o=bpy.data.objects.new('i',None); o.instance_type='COLLECTION'; o.instance_collection=col.c; o.matrix_world=C@T(x,y,z,0,ry)@C.inverted()
    if mirror: o.scale.x=-1
    S.collection.objects.link(o); return o
# ---- materials ----
def lin(h): h=h.lstrip('#'); return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/3294 for i in(0,2,4)]+[1]
def mat(name,color,rough=.5,metal=0,tex=None,scale=1,bump=0,tint=1,sheen=0,coat=0,bright=1,noise=0,spec=.5,rgh=None,sub=0,soft=0,dots=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; b=N.get('Principled BSDF')
    b.inputs['Base Color'].default_value=lin(color); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['Specular IOR Level'].default_value=spec
    co=N.new('ShaderNodeTexCoord')
    if tex:
        mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; K.new(co.outputs['Object'],mp.inputs['Vector'])
        def im(s,cs):
            t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{D}/tex/{tex}_{s}.jpg',check_existing=True); t.image.colorspace_settings.name=cs; t.projection='BOX'; t.projection_blend=.25; K.new(mp.outputs[0],t.inputs[0]); return t
        d=im('d','sRGB'); bw=N.new('ShaderNodeRGBToBW'); K.new(d.outputs[0],bw.inputs[0])
        nm=N.new('ShaderNodeMath'); nm.operation='MULTIPLY'; nm.inputs[1].default_value=bright; K.new(bw.outputs[0],nm.inputs[0])
        cm=N.new('ShaderNodeMix'); cm.data_type='RGBA'; cm.blend_type='MULTIPLY'; cm.inputs['Factor'].default_value=1; K.new(nm.outputs[0],cm.inputs[6]); cm.inputs[7].default_value=lin(color)
        mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs['Factor'].default_value=tint; K.new(d.outputs[0],mx.inputs[6]); K.new(cm.outputs[2],mx.inputs[7]); K.new(mx.outputs[2],b.inputs['Base Color'])
        if rgh is not None:
            r=im('r','Non-Color'); a=N.new('ShaderNodeMath'); a.operation='MULTIPLY'; a.inputs[1].default_value=rgh; K.new(r.outputs[0],a.inputs[0]); K.new(a.outputs[0],b.inputs['Roughness'])
        def noise_(sc,det,dist=0,rg=.5):
            q=N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Distortion'].default_value=dist; q.inputs['Roughness'].default_value=rg; K.new(co.outputs['Object'],q.inputs['Vector']); return q.outputs[0]
        def rng(o,a,b,c_,d_):
            q=N.new('ShaderNodeMapRange'); [setattr(q.inputs[x_],'default_value',y_) for x_,y_ in zip(('From Min','From Max','To Min','To Max'),(a,b,c_,d_))]; K.new(o,q.inputs['Value']); return q.outputs[0]
        # colour drifts a little with handling, and single threads catch the light
        w1=rng(noise_(6,5),.3,.7,.86,1.1); vm=N.new('ShaderNodeVectorMath'); vm.operation='SCALE'; K.new(mx.outputs[2],vm.inputs[0]); K.new(w1,vm.inputs['Scale']); K.new(vm.outputs[0],b.inputs['Base Color'])
        if dots:     # woven-in dot pattern: (pitch m, radius 0..1, brightness)
            at=N.new('ShaderNodeAttribute'); at.attribute_name='puv'; m2=N.new('ShaderNodeMapping'); m2.inputs['Rotation'].default_value=(0,0,.7854); m2.inputs['Scale'].default_value=(1/dots[0],)*3; K.new(at.outputs['Vector'],m2.inputs[0]); vo=N.new('ShaderNodeTexVoronoi'); vo.voronoi_dimensions='2D'; vo.inputs['Randomness'].default_value=0; K.new(m2.outputs[0],vo.inputs['Vector'])
            v2=N.new('ShaderNodeVectorMath'); v2.operation='SCALE'; K.new(vm.outputs[0],v2.inputs[0]); K.new(rng(vo.outputs['Distance'],dots[1]-.06,dots[1]+.06,dots[2],1),v2.inputs['Scale']); K.new(v2.outputs[0],b.inputs['Base Color'])
        if bump:
            bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=min(1,bump*1.5); bp.inputs['Distance'].default_value=.0014; K.new(bw.outputs[0],bp.inputs['Height'])
            if soft:
                cr=N.new('ShaderNodeBump'); cr.inputs['Strength'].default_value=.55; cr.inputs['Distance'].default_value=.006*soft; r1=noise_(13,3,1.6); rd=N.new('ShaderNodeMath'); rd.operation='SUBTRACT'; rd.inputs[1].default_value=.5; K.new(r1,rd.inputs[0]); ab=N.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; K.new(rd.outputs[0],ab.inputs[0]); K.new(rng(ab.outputs[0],0,.09,0,1),cr.inputs['Height']); K.new(cr.outputs[0],bp.inputs['Normal'])
            K.new(bp.outputs[0],b.inputs['Normal'])
    elif noise:   # moulded plastic grain and faint smudges
        n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=900; n.inputs['Detail'].default_value=2; K.new(co.outputs['Object'],n.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=noise; bp.inputs['Distance'].default_value=.0003; K.new(n.outputs[0],bp.inputs['Height']); K.new(bp.outputs[0],b.inputs['Normal'])
        n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=9; n2.inputs['Detail'].default_value=6; K.new(co.outputs['Object'],n2.inputs['Vector']); mr=N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=rough*.82; mr.inputs['To Max'].default_value=min(1,rough*1.2); K.new(n2.outputs[0],mr.inputs['Value']); K.new(mr.outputs[0],b.inputs['Roughness'])
        if not metal:   # hand grime: slightly darker, warmer patches
            n3=N.new('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value=5; n3.inputs['Detail'].default_value=8; n3.inputs['Roughness'].default_value=.65; K.new(co.outputs['Object'],n3.inputs['Vector']); m3=N.new('ShaderNodeMapRange'); m3.inputs['From Min'].default_value=.35; m3.inputs['From Max'].default_value=.68; K.new(n3.outputs[0],m3.inputs['Value']); c3=N.new('ShaderNodeMix'); c3.data_type='RGBA'; L_=lin(color); c3.inputs[6].default_value=L_; g_=.3 if name in('wall','bin','lam') else 1; c3.inputs[7].default_value=[L_[0]*(1-.1*g_),L_[1]*(1-.125*g_),L_[2]*(1-.16*g_),1]; K.new(m3.outputs[0],c3.inputs['Factor']); K.new(c3.outputs[2],b.inputs['Base Color'])
    return m
def emit(name,color,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=lin(color); b.inputs['Emission Strength'].default_value=s; return m

def cover(mat,col,M,hw,h,t,back,p,bk,w=.23,drop=.125,seed=1):
    """white headrest cloth draped over the top of a headrest pad (same frame as that pad)"""
    e=lambda y: np.clip(1-np.abs(y/(h/2))**p,0,1)**(1/2.2); n=46; yy=np.linspace(h/2-drop,h/2-.0004,n); front=np.stack([yy,-t*e(yy)-.0028],-1); yb=np.linspace(h/2-.0004,h/2-.06,18); bkp=np.stack([yb,t*back*e(yb)+.0028],-1)
    top=np.array([[h/2+.0035,-.004],[h/2+.0045,0],[h/2+.0035,.004]]); L_=np.r_[front,top,bkp]; m=len(L_); u=np.linspace(-1,1,40); rs=np.random.RandomState(seed); V=[]
    for j,(y,z) in enumerate(L_):
        for a in u:
            x=a*w/2; q=z-bk*abs(x/(hw/2))**3; loose=np.clip(1-j/n,0,1); V.append((x+rs.normal(0,.0002),y-.004*loose*abs(a)**3,q-.004*loose*(.5+.5*math.sin(a*5+seed))*loose-.0012*math.sin(a*13+seed+j*.05)*loose))
    mesh('cover',V,grid(40,m),mat,col,M,True,[('SOLIDIFY',dict(thickness=.0016,offset=-1)),('SUBSURF',dict(levels=1,render_levels=1))])

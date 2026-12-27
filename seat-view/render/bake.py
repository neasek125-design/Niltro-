import sys; from comp import *
# EXR -> encoded JPEG layers for the viewer. enc(x) = (k x / (1 + k x)) ^ (1/2.2)
K={'world':1.,'led':1.,'spot':4.}
def enc(x,k): x=np.maximum(x,0)*k; return (np.clip((x/(1+x))**(1/2.2),0,1)*255+.5).astype(np.uint8)
def layers(p,groups):
    d=load(p); al=np.clip(rgb(d,'Denoising Albedo'),0,1); no=rgb(d,'Denoising Normal','XYZ'); return {g:den(rgb(d,'Combined_'+g),al,no) for g in groups},d['ViewLayer.Combined.A']
def agx(c):
    A=np.array([[.8566,.0951,.0483],[.1373,.7612,.1014],[.1119,.0768,.8113]]); c=np.maximum(c@A.T,1e-10); c=np.clip((np.log2(c)+12.47393)/16.5,0,1)
    c=15.5*c**6-40.14*c**5+31.96*c**4-6.868*c**3+.4298*c**2+.1191*c-.00232; I=np.linalg.inv(A); c=np.clip(c,0,1)**1.12; c=np.clip(c@I.T,0,1); return (c*255).astype(np.uint8)
if __name__=='__main__':
    os.makedirs('web',exist_ok=True)
    for v in sys.argv[1:]:
        l,a=layers(f'exr/{v}_full.exr',('world','led','spot'))
        for g in l: Image.fromarray(enc(l[g],K[g])).save(f'web/{v}_{g[0]}.jpg',quality=87,subsampling=0 if g=='world' else 2)
        Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(f'web/{v}_a.jpg',quality=90)
        print(v,{g:(round(float(x.mean()),3),round(float(np.percentile(x,99)),2)) for g,x in l.items()})
        day=l['world']*1.6+l['led']*.9+l['spot']; ni=l['world']*[.01,.014,.03]+l['led']*[.02,.035,.11]+l['spot']*[.8,.7,.6]
        s=[agx(x*2+(1-a[...,None])*b) for x,b in((day,np.array([.5,.9,1.7])),(ni,np.array([.004,.006,.015])))]
        Image.fromarray(np.vstack(s)).save(f'out/p_{v}.jpg',quality=92)

import numpy as np,sys; from PIL import Image,ImageFilter
# photo -> exterior panorama, lon -172.8..0, lat -45..32.4; the photo is mirror-tiled sideways
def build(src,out,hor,span,sat,hi,x0=0,roll=0,cen=None,vs=75):
    a=Image.open(src).convert('RGB')
    if roll: a=a.rotate(roll,Image.BICUBIC); w,h=a.size; m=int(w*.02); a=a.crop((m,m,w-m,h-m))
    p=(np.asarray(a,np.float32)/255); h,w=p.shape[:2]; W,H=4096,1840
    # even out lens falloff in the sky so mirrored edges do not show
    lon=np.linspace(0,172.8,W)+x0; lat=np.linspace(32.4,-45,H); u=(lon/span)%2; u=np.where(u>1,2-u,u)*(w-1)
    ppd=h/vs; y=np.where(lat>0,hor*h-lat*min(ppd,(hor-.015)*h/32.4),hor*h-lat*ppd); top=.012*h; bot=h*.985; y=np.where(y<top,top,y); lo=(H*32.4/77.4); 
    if y[-1]>bot: k=lat<0; y[k]=hor*h+(-lat[k])/45*(bot-hor*h)
    yi=np.clip(y,0,h-1.001); xi=np.clip(u,0,w-1.001); y0=yi.astype(int); x_=xi.astype(int); fy=(yi-y0)[:,None,None]; fx=(xi-x_)[None,:,None]
    g=lambda a,b:p[np.ix_(a,b)]
    o=(g(y0,x_)*(1-fx)+g(y0,x_+1)*fx)*(1-fy)+(g(y0+1,x_)*(1-fx)+g(y0+1,x_+1)*fx)*fy
    l=((o+.055)/1.055)**2.4; m=l.mean(-1,keepdims=True); l=np.clip(m+(l-m)*sat,0,None); x=hi*l/(1.13-np.minimum(l,1))
    e=(np.clip((x*.5/(1+x*.5))**(1/2.2),0,1)*255+.5).astype(np.uint8); Image.fromarray(e).save(out,quality=88,subsampling=0)
    return x
if __name__=='__main__':
    P='/home/user/Niltro-/seat-view/pano/'
    build('sky/S028.jpg',P+'sky_day.jpg',.485,138,1.05,1.0,0,vs=88); build('sky/S044.jpg',P+'sky_sunset.jpg',.40,138,1.15,1.5,0,vs=88)

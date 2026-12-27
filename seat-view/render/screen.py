from PIL import Image,ImageDraw,ImageFilter
import numpy as np
W,H=1024,600; rs=np.random.RandomState(3)
n=sum(np.asarray(Image.fromarray((rs.rand(6*2**k,10*2**k)*255).astype('uint8')).resize((W,H),3),float)/255/2**k for k in range(5)); n=(n-n.min())/(n.max()-n.min())
land=np.clip((n-.55)*22,0,1)[...,None]; sea=np.array([8,22,38])+n[...,None]*[5,12,18]; ld=np.array([30,46,58])+(n[...,None]-.5)*[26,26,24]
im=Image.fromarray(np.clip(sea*(1-land)+ld*land,0,255).astype('uint8')); g=Image.new('RGBA',(W*2,H*2)); d=ImageDraw.Draw(g); p=[]
for i in range(101):
    t=i/100; p.append((2*((1-t)**2*880+2*t*(1-t)*520+t*t*140),2*((1-t)**2*330+2*t*(1-t)*20+t*t*300)))
d.line(p,fill=(255,255,255,90),width=6); d.line(p[:46],fill=(255,190,120,255),width=9,joint='curve')
for q in(p[0],p[-1]): d.ellipse([q[0]-13,q[1]-13,q[0]+13,q[1]+13],fill=(255,255,255,255))
q=p[45]; d.ellipse([q[0]-20,q[1]-20,q[0]+20,q[1]+20],fill=(255,190,120,255)); im.paste(g.resize((W,H),1),(0,0),g.resize((W,H),1)); im.save('screen.png')

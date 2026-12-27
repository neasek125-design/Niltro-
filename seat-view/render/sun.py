import bpy,numpy as np,math,sys,json
r={}
for n in('kloofendal_48d_partly_cloudy_puresky','qwantani_late_afternoon_puresky','belfast_sunset_puresky','qwantani_night_puresky'):
    i=bpy.data.images.load(f'tex/{n}.hdr'); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); a=a.reshape(h,w,4)[...,:3].sum(-1); y,x=np.unravel_index(a.argmax(),a.shape); r[n]=[-(x/w-.5)*2*math.pi,(y/h-.5)*180,float(a.max()),float(a[h//2:].mean())]; print(n,[round(v,2) for v in r[n]])
json.dump(r,open('sun.json','w'))

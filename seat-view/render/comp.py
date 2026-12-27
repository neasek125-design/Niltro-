import OpenEXR,ctypes as C,numpy as np,sys,glob,os
from PIL import Image
lib=C.CDLL(glob.glob('v/lib/python3.13/site-packages/bpy/lib/libOpenImageDenoise.so.2*')[0]); P=C.c_void_p
for n in('oidnNewDevice','oidnNewFilter'): getattr(lib,n).restype=P
dev=P(lib.oidnNewDevice(0)); lib.oidnCommitDevice(dev)
def den(c,al,no):
    h,w=c.shape[:2]; f=P(lib.oidnNewFilter(dev,b'RT')); out=np.zeros_like(c); keep=[np.ascontiguousarray(a,np.float32) for a in(c,al,no)]
    for n,a in zip((b'color',b'albedo',b'normal'),keep): lib.oidnSetSharedFilterImage(f,n,a.ctypes.data_as(P),3,C.c_size_t(w),C.c_size_t(h),C.c_size_t(0),C.c_size_t(0),C.c_size_t(0))
    o=np.ascontiguousarray(out,np.float32); lib.oidnSetSharedFilterImage(f,b'output',o.ctypes.data_as(P),3,C.c_size_t(w),C.c_size_t(h),C.c_size_t(0),C.c_size_t(0),C.c_size_t(0)); lib.oidnSetFilterBool(f,b'hdr',True); lib.oidnCommitFilter(f); lib.oidnExecuteFilter(f)
    m=P(); lib.oidnGetDeviceError(dev,C.byref(m)); return o
def load(p):
    d={}
    f=OpenEXR.File(p,separate_channels=True)
    for q in f.parts:
        for k,v in q.channels.items(): d[k if '.' in k and k.count('.')>1 else (q.name()+'.'+k.split('.')[-1])]=v.pixels.astype(np.float32)
    return d
def rgb(d,n,ch='RGB'):
    for k in d:
        if n in k and k.endswith('.'+ch[0]): return np.stack([d[k[:-1]+c] for c in ch],-1)
    raise KeyError(n+str(list(d)))
if __name__=='__main__':
    d=load(sys.argv[1]); print(sorted(d))

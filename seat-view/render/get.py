import json,urllib.request,concurrent.futures as cf,os
H={'User-Agent':'asset-fetch/1.0'}
def o(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=50)
def tex(n):
    f=json.load(o('https://api.polyhaven.com/files/'+n)); out=[]
    for k,s in (('Diffuse','d'),('nor_gl','n'),('Rough','r')):
        if k in f:
            p=f'tex/{n}_{s}.jpg'
            if not os.path.exists(p): open(p,'wb').write(o(f[k]['2k']['jpg']['url']).read())
            out.append(s)
    return n,out
def hdr(n):
    f=json.load(o('https://api.polyhaven.com/files/'+n)); p=f'tex/{n}.hdr'
    if not os.path.exists(p): open(p,'wb').write(o(f['hdri']['4k']['hdr']['url']).read())
    return n,'hdr'
T=['terlenka','poly_wool_herringbone','jersey_melange','brown_leather','leather_white','fabric_leather_02','american_walnut_veneer','dirty_carpet','rough_linen','stretch_poplin','wool_boucle','scuba_suede']
HD=['kloofendal_48d_partly_cloudy_puresky','belfast_sunset_puresky','qwantani_night_puresky','qwantani_late_afternoon_puresky']
with cf.ThreadPoolExecutor(8) as e:
    for r in [e.submit(tex,t) for t in T]+[e.submit(hdr,t) for t in HD]:
        try: print(r.result())
        except Exception as x: print('fail',x)

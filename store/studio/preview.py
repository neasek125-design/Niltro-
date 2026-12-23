import sys
from scene import *
shoe, out, view, pal = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
P = {'flare': dict(upper='#d8391f', overlay='#c22c17', eyestay='#e8e4da', counter='#e9e6df', mark='#f1eee6', midsole='#f0ede5', midsole2='#e4dfd4', outsole='#1d1d20', plate='#d8391f', tongue='#c93520', lining='#26262a', laces='#f3f0ea', stitch='#f0b9a8', eyelet='#c9c9c9', pull='#1d1d20'),
     'white': dict(upper='#e9e7e1', overlay='#dcd9d0', midsole='#efede8', outsole='#c7a27a', plate='#23345c', mark='#23345c', tongue='#e4e2db', lining='#23345c', laces='#f2f0eb', eyelet='#d0d0d0')}[pal]
reset(); studio(); r, o = make(shoe, 1); paint(shoe, o, fill_palette(P))
V = {'hero': ((4.6, 5.6, 2.5), 70), 'side': ((1.45, 9, .75), 85), 'top': ((1.45, .02, 9), 85), 'under': ((2.6, 3.2, -7), 80), 'back': ((-5.6, 4.6, 2.2), 80), 'front': ((7.5, 1.8, 2.6), 90), 'macro': ((2.9, 2.2, 2.3), 85), 'medial': ((1.45, -9, .75), 85)}[view]
camera(V[0], (1.45, 0, .55) if view != 'macro' else (1.4, .1, .95), V[1]); shot(out, 760, 560, 24, threads=2)

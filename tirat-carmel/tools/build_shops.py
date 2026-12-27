"""data/shops.json: the real businesses on the open map, each tied to the building it stands in.
usage: python3 tools/build_shops.py <dir with Overture place.parquet> <game dir>
Only names, places and kinds are used: no logos, no brand artwork, no phone numbers."""
import sys, json, gzip, base64, re
import numpy as np, pandas as pd, shapely
from shapely.geometry import Polygon, Point
from shapely import STRtree

SRC, OUT = sys.argv[1:3]
raw = gzip.decompress(base64.b64decode(json.load(open(f'{OUT}/data/city.json'))['b64'])); n = int.from_bytes(raw[:4], 'little'); C = json.loads(raw[4:4 + n])
o, cnt, ty = C['arrays']['bpts']; P = np.frombuffer(raw, ty, cnt, 4 + n + o).reshape(-1, 2) / 10
STY = ['house', 'shikun', 'tower', 'apart', 'industrial', 'office', 'public', 'mall', 'shed']; bl, k = [], 0
for si, fl, ring, _ in C['buildings']:
    r = ring if isinstance(ring, list) else [ring]; bl.append((STY[si], fl, Polygon(P[k:k + r[0]]).buffer(0))); k += sum(r)
T = STRtree([b[2] for b in bl])

# kind: 0 grill & restaurant 1 cafe, bakery, ice cream 2 grocery 3 fruit & vegetables 4 hair & beauty 5 phones, pharmacy, repairs 6 fashion, gifts, toys 7 flowers 8 hardware & household 9 garage 10 office, bank, studio
DROP = r'ליבריה|פידמונט|עמותת|פריבל|Vagabond|V Group|גילסר|Uzeb|מגדל האקדמאים|מגדלי view|אלגרונט|קרוואן|^(שני גיבלי|קארן לוי|עליזה מריומה|שני בן עשור|בר אמסלם|Elinor b.r|הילה סימן טוב)$|פומין|Chuberkis'  # not a shopfront, or only a private person's name
RULES = [(9, r'ווש'), (0, r'פלאפל|בורקס'), (8, r'חומרי בני|קרטר'), (6, r'בנות'), (3, r'פירות|ירקות'), (7, r'פרחי|פרחים|משתלת'), (1, r'גלידה|גלידריה|גולדה|מאפ|קפה|cafe|coffee|cake|מתוק|פסטור|בייקרי|אדלה|cakes'), (2, r'סופר|מרקט|מרכולית|מכולת|מזון|קצביה|מעדני|market|super|v-goza|יין|תבליני|פיצוחי|ויקטורי'),
         (4, r'מספרת|מספרה|שיער|barber|ברבר|hair|יופי|nail|ביוטי|beauty|קוסמטיק|brow|lash|גבות|הברבר'), (9, r'מוסך|רכב|motors|חלפים|קומפיוטסט|ווש'), (6, r'boutique|בוטיק|fashion|הפתעות|toy|kids|מותגים|נרגילות|smoke|מתנות|jewel'), (8, r'רהיט|קרמיקה|כסאות|ברזל|בניין|לבניה|שטיחי|בורג|סטוק|stock|pet |חיות|animals|כלי גינון|ציוד')]
CAT = {'restaurant': 0, 'fast_food_restaurant': 0, 'food_truck_stand': 0, 'casual_eatery': 0, 'bar': 0, 'cafe': 1, 'coffee_shop': 1, 'food_and_beverage_store': 2, 'personal_or_beauty_service': 4, 'personal_care_and_beauty_store': 4, 'wellness_service': 4, 'pharmacy_and_drug_store': 5,
       'bank_or_credit_union': 10, 'real_estate_service': 10, 'electronics_store': 5, 'technical_service': 5, 'gym': 10, 'fitness_studio': 10, 'sport_or_fitness_facility': 10, 'travel_service': 10, 'printing_service': 10, 'flowers_and_gifts_store': 7, 'fashion_and_apparel_store': 6, 'toys_and_games_store': 6,
       'shopping': 6, 'sporting_goods_store': 6, 'animal_and_pet_store': 8, 'hardware_home_and_garden_store': 8, 'discount_store': 8, 'automotive_service': 9, 'auto_dealer': 9, 'vehicle_parts_store': 9}
WORD = [r'טירת הכרמל', r'טירת כרמל', r'סניף', r'tirat (ha)?carmel', r'הדף הרשמי', r'בע["״\']?מ']
def tidy(s):  # what would be painted on the sign: the short name, one script
    if not re.search('[א-ת]', s.split('(')[0]) and (h := re.search(r'\(([^)]*[א-ת][^)]*)\)', s)): s = h[1]
    s = re.sub(r'\(.*?\)|‏|‎', '', s); s = re.split(r'\s[-–|,]\s|\s?[|–]\s?|\s-|,|- ', s)[0]
    for w in WORD: s = re.sub(r'[\s\-,|]*\b(?:' + w + r')\b[\s\-,|]*', ' ', s, flags=re.I)
    s = re.sub(r'\s+', ' ', s).strip(' -|,.'); he = re.sub(r'[A-Za-z&\'’.]+', ' ', s); he = re.sub(r'\s+', ' ', he).strip()
    if re.search('[א-ת]', s) and re.search('[A-Za-z]', s) and len(s) > 16 and len(he) > 3: s = he
    return s
D = pd.read_parquet(f'{SRC}/place.parquet').sort_values('confidence', ascending=False); out, seen, per = [], set(), {}
for r in D.itertuples():
    c = r.basic_category if isinstance(r.basic_category, str) else ''; raw_n = (r.names or {}).get('primary', '')
    if c not in CAT or r.confidence < .45: continue
    name = tidy(raw_n); 
    name = name.strip('_ ')
    if re.search(DROP, name): continue
    if len(name) < 2 or len(name) > 24 or re.fullmatch(r'[\d\W]+', name) or name in ('טירת', 'סופר', 'מרכז הרכב') or name.lower() in seen: continue
    kind = next((k for k, rx in RULES if re.search(rx, raw_n, re.I)), CAT[c]); g = shapely.from_wkb(r.geometry); x, z = (g.x - 34.9695) * 93600, -(g.y - 32.7605) * 110900
    if abs(x) > 1400 or abs(z) > 1700: continue
    p = Point(x, z); best = None
    for i in T.query(p.buffer(32)):
        st, fl, q = bl[i]; d = q.distance(p)
        if st in ('public', 'shed') or q.area < 45 or (st == 'house' and (d > 6 or kind in (4, 5, 10))): continue
        room = max(1, q.length / 13); s = d + 9 * per.get(i, 0) / room + (8 if st == 'house' else 0)
        if per.get(i, 0) < room and (best is None or s < best[0]): best = (s, int(i))
    if best is None: continue
    i = best[1]; per[i] = per.get(i, 0) + 1; seen.add(name.lower()); out.append([i, kind, name, round(x), round(z)])
json.dump({'source': 'Overture Maps places', 'shops': out}, open(f'{OUT}/data/shops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'shops in', len(per), 'buildings', np.bincount([o[1] for o in out]).tolist())
if __name__ == '__main__': print('\n'.join(f'{o[1]} {o[2]} [{bl[o[0]][0]}]' for o in out))

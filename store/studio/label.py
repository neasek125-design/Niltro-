from PIL import Image, ImageDraw, ImageFont
import sys, os
f = ImageFont.truetype(sys.argv[1], 100); f.set_variation_by_axes([900, 100]) if len(sys.argv) > 2 else None
im = Image.new('L', (768, 192), 0); d = ImageDraw.Draw(im)
size = 100
bb = d.textbbox((0, 0), 'NEITHER', font=f); s = 640 / (bb[2] - bb[0])
f = f.font_variant(size=int(100 * s)); 
bb = d.textbbox((0, 0), 'NEITHER', font=f)
d.text(((768 - bb[2] - bb[0]) / 2, (192 - bb[3] - bb[1]) / 2), 'NEITHER', font=f, fill=255)
im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'label.png'))

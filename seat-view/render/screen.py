from PIL import Image,ImageDraw,ImageEnhance
# seat screen: a real cloud photo (CC0, Harry Knight, Wikimedia Commons) with a thin progress bar; no text, so views can be mirrored
a=Image.open('scr.jpg').convert('RGB'); w,h=a.size; H=int(w*.586); a=a.crop((int(w*.34),int(h*.05),w,int(h*.05)+int(w*.66*.586))).resize((1024,600),1); a=ImageEnhance.Color(a).enhance(1.15)
o=Image.new('RGBA',a.size); d=ImageDraw.Draw(o)
for y in range(200): d.line([(0,400+y),(1024,400+y)],fill=(6,16,40,int(y*.85)))
d.rounded_rectangle([64,540,960,546],3,fill=(255,255,255,90)); d.rounded_rectangle([64,540,470,546],3,fill=(255,255,255,235)); d.ellipse([460,533,480,553],fill=(255,255,255,255))
a.paste(o,(0,0),o); a.save('screen.png')

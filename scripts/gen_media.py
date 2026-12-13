from PIL import Image, ImageDraw, ImageFont
import os, math

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "media")
os.makedirs(OUT, exist_ok=True)

W, H = 480, 360
BG = (245, 246, 248)

def font(sz):
    for p in [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    ]:
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

def base(bg=BG):
    im = Image.new("RGB", (W, H), bg)
    return im, ImageDraw.Draw(im)

def label(d, text, color=(40, 44, 52)):
    f = font(22)
    tw = d.textlength(text, font=f)
    d.rectangle([20, H - 46, W - 20, H - 12], fill=(255, 255, 255))
    d.text(((W - tw) / 2, H - 44), text, fill=color, font=f)

def tshirt(i, col):
    im, d = base((232, 240, 255))
    cx, cy = W//2, 160
    d.polygon([(cx-90, cy-40), (cx-40, cy-70), (cx+40, cy-70), (cx+90, cy-40),
               (cx+70, cy+10), (cx+50, cy), (cx+50, cy+120),
               (cx-50, cy+120), (cx-50, cy), (cx-70, cy+10)], fill=col)
    label(d, f"T-Shirt {i}")
    im.save(os.path.join(OUT, f"clothing-{i}.png"))

def headphones(i, col):
    im, d = base((236, 246, 240))
    cx, cy = W//2, 170
    d.arc([cx-110, cy-110, cx+110, cy+90], start=180, end=360, fill=col, width=22)
    d.rounded_rectangle([cx-120, cy-30, cx-70, cy+80], 18, fill=col)
    d.rounded_rectangle([cx+70, cy-30, cx+120, cy+80], 18, fill=col)
    label(d, f"Headphones {i}")
    im.save(os.path.join(OUT, f"electronics-{i}.png"))

def bottle(i, col):
    im, d = base((255, 240, 246))
    cx, cy = W//2, 190
    d.rounded_rectangle([cx-55, cy-90, cx+55, cy+90], 22, fill=col)
    d.rectangle([cx-22, cy-130, cx+22, cy-90], fill=(60, 60, 70))
    d.rectangle([cx-40, cy-30, cx+40, cy+10], fill=(255, 255, 255))
    label(d, f"Cosmetic {i}")
    im.save(os.path.join(OUT, f"cosmetics-{i}.png"))

cl = [(30,80,180),(180,60,60),(40,120,90),(120,70,160),(200,120,30),(60,60,64)]
for i,c in enumerate(cl,1):
    tshirt(i,c); headphones(i,c); bottle(i,c)

print("wrote", len(os.listdir(OUT)), "png files to", OUT)
"""Draws images/pinout.jpg and images/wiring.jpg on top of the NxSlave photo.
Run: uv run --no-project --with pillow python tools/draw_wiring.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

IMG = Path(__file__).parents[1] / "images"


def F(size, bold=True):
    for p in (f"/System/Library/Fonts/Supplemental/Arial{' Bold' if bold else ''}.ttf",
              f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default(size)


BLACK, RED, BLUE, GREY, AMBER = "#111111", "#e53935", "#1e88e5", "#8a8a8a", "#ff9800"
PIN = {1: GREY, 2: BLUE, 3: RED, 4: BLACK, 5: GREY, 6: AMBER, 7: AMBER}
XS = {1: 637, 2: 604, 3: 571, 4: 540, 5: 507, 6: 473, 7: 443}  # pin legs in the 1512 px wide photo
BOX, S = (330, 750, 770, 1230), 3
photo = Image.open(IMG / "nxslave.jpg").convert("RGB")
k = photo.width / 1512
crop = photo.crop([int(v * k) for v in BOX]).resize(((BOX[2] - BOX[0]) * S, (BOX[3] - BOX[1]) * S), Image.LANCZOS)


def orange_label(d, dx, dy):
    d.line([(1040 + dx, 1350 + dy), (895 + dx, 1350 + dy)], fill="white", width=20)
    d.line([(1040 + dx, 1350 + dy), (895 + dx, 1350 + dy)], fill="#ff5a1f", width=10)
    d.polygon([(860 + dx, 1350 + dy), (905 + dx, 1322 + dy), (905 + dx, 1378 + dy)], fill="#ff5a1f", outline="white")
    d.rounded_rectangle([1010 + dx, 1295 + dy, 1300 + dx, 1405 + dy], 14, fill="white", outline="#ff5a1f", width=6)
    d.text((1155 + dx, 1330 + dy), "orange wire", font=F(34), fill="#e65100", anchor="mm")
    d.text((1155 + dx, 1373 + dy), "= pin 1 side", font=F(30), fill="black", anchor="mm")


def pinout():
    W, H = crop.size
    o = Image.new("RGB", (W, H + 250), "white"); o.paste(crop, (0, 250)); d = ImageDraw.Draw(o)
    d.text((30, 20), "Spare 7-pin connector on the NxSlave board", font=F(46), fill="black")
    d.text((30, 82), "Orange wire on the RIGHT, count the pins from the right.", font=F(32, False), fill="black")
    for n, x in XS.items():
        X, Y, c, use = (x - BOX[0]) * S, (912 - BOX[1]) * S + 250, PIN[n], n in (2, 3, 4)
        d.line([(X, 205), (X, Y)], fill="white", width=13); d.line([(X, 205), (X, Y)], fill=c, width=7)
        d.ellipse([X - 15, Y - 15, X + 15, Y + 15], fill="white", outline=c, width=6)
        r = 39 if use else 30
        d.ellipse([X - r, 175 - r, X + r, 175 + r], fill=c)
        d.text((X, 175), str(n), font=F(44 if use else 32), fill="white", anchor="mm")
    orange_label(d, 0, 250)
    o.save(IMG / "pinout.jpg", quality=88)


def wiring():
    W, H = 1500, 2830
    o = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(o)
    d.text((40, 20), "Wiring: S2 mini → spare connector", font=F(52), fill="black")
    d.text((40, 88), "S2 mini seen from the back (labelled side), USB down. Not to scale.", font=F(32, False), fill="black")
    L, T, R, B = 480, 140, 1020, 940
    d.rounded_rectangle([L, T, R, B], 28, fill="#5b2a86")
    d.rectangle([L + 130, T + 18, R - 130, T + 90], outline="#d8b8f0", width=4)
    d.text(((L + R) / 2, T + 54), "antenna: keep clear", font=F(24), fill="white", anchor="mm")
    d.rounded_rectangle([665, B - 55, 835, B + 25], 12, fill="#bbb"); d.text((750, B - 15), "USB-C", font=F(26), fill="black", anchor="mm")
    ys = [T + 130 + i * 82 for i in range(8)]
    left = ["39 | 40", "37 | 38", "35 | 36", "33 | 34", "18 | 21", "16 | 17", "GND", "VBUS | 15"]
    right = ["1 | EN", "2 | 3", "4 | 5", "6 | 7", "8 | 9", "10 | 11", "13 | 12", "14 | 3V3"]

    def hole(x, y, c=None):
        if c: d.ellipse([x - 24, y - 24, x + 24, y + 24], fill=c)
        d.ellipse([x - 15, y - 15, x + 15, y + 15], fill="#e6c200"); d.ellipse([x - 7, y - 7, x + 7, y + 7], fill="white")

    XL, XR = L + 30, R - 30
    for i, y in enumerate(ys):
        for x in (XL, XL + 48, XR, XR - 48): hole(x, y)
        d.text((XL + 82, y), left[i], font=F(24), fill="white", anchor="lm"); d.text((XR - 82, y), right[i], font=F(24), fill="white", anchor="rm")
    PX, PY = 90, 1290
    o.paste(crop, (PX, PY))
    px = {n: PX + (x - BOX[0]) * S for n, x in XS.items()}; py = PY + (912 - BOX[1]) * S

    def wire(p, c):
        for col, w in (("white", 21), (c, 13)):
            d.line(p, fill=col, width=w, joint="curve")
        for x, y in p: d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=c)

    g, v, p5 = ys[6], ys[7], ys[2]
    wire([(XL, g), (330, g), (330, 1130), (px[4], 1130), (px[4], py)], BLACK)
    wire([(XL, v), (410, v), (410, 1060), (px[3], 1060), (px[3], py)], RED)
    wire([(XR, p5), (1140, p5), (1140, 1095), (px[2], 1095), (px[2], py)], BLUE)
    for x, y, c in ((XL, g, BLACK), (XL, v, RED), (XR, p5, BLUE)): hole(x, y, c)
    d.rounded_rectangle([1105, 520, 1175, 760], 26, fill="#e8d3a2", outline="#8d6e3f", width=4)
    for y, c in ((560, "#1565c0"), (600, "#777"), (640, "#d32f2f"), (705, "#c9a227")): d.rectangle([1109, y, 1171, y + 18], fill=c)
    d.text((1200, 590), "6.8 kΩ resistor", font=F(36), fill="#1565c0")
    d.text((1165, p5 - 50), "5 = outer hole", font=F(30), fill="#1565c0")
    d.text((40, g - 20), "GND = outer hole", font=F(30), fill=BLACK); d.text((40, v - 20), "VBUS = outer hole", font=F(30), fill=RED)
    for n, X in px.items():
        use, c = n in (2, 3, 4), PIN[n]; r = 38 if use else 28; Y = 1235
        if not use:
            d.line([(X, Y), (X, py)], fill="white", width=9); d.line([(X, Y), (X, py)], fill=c, width=4)
        d.ellipse([X - 15, py - 15, X + 15, py + 15], fill="white", outline=c, width=6)
        d.ellipse([X - r, Y - r, X + r, Y + r], fill=c); d.text((X, Y), str(n), font=F(42 if use else 30), fill="white", anchor="mm")
    d.text((1050, 1215), "count from the right", font=F(30, False), fill="black")
    orange_label(d, PX, PY)
    d.text((40, 2755), "6 and 7 = up to 12 V, DO NOT TOUCH", font=F(34), fill="#e65100")
    d.text((800, 2755), "leave 1 and 5 unconnected", font=F(34, False), fill="#555")
    o.save(IMG / "wiring.jpg", quality=88)


pinout(); wiring()

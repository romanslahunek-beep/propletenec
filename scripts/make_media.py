"""Vyrobí ikony, tichou nahrávku a tiché video (záloha proti zhasnutí displeje).

Použití: python make_media.py <složka public>
Potřebuje: pip install pillow imageio-ffmpeg
"""
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw

out = Path(sys.argv[1])
S = 1024
RED, BLUE, YELLOW, GREEN = "#e5262b", "#1457e6", "#ffc900", "#00873c"

img = Image.new("RGB", (S, S), "#1b1435")
d = ImageDraw.Draw(img)


def arm(a, b, color):
    """Kulatý pruh s tmavým okrajem, aby bylo vidět, co vede přes co."""
    for w, c in ((176, "#1b1435"), (132, color)):
        d.line([a, b], fill=c, width=w)
        for x, y in (a, b):
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=c)


p, q, lo, hi = 372, 652, 220, 804
arm((p, lo), (p, hi), RED)
arm((lo, p), (hi, p), BLUE)
arm((q, lo), (q, hi), YELLOW)
arm((lo, q), (hi, q), GREEN)
# Propletení: na dvou křížení vrátíme svislý pruh navrch.
for x, y, c in ((q, q, YELLOW), (p, p, RED)):
    d.rectangle([x - 88, y - 100, x + 88, y + 100], fill="#1b1435")
    d.rectangle([x - 66, y - 102, x + 66, y + 102], fill=c)

for name, size in (("icon-512", 512), ("icon-192", 192), ("apple-touch-icon", 180)):
    img.resize((size, size), Image.LANCZOS).save(out / f"{name}.png")

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
run = lambda *a: subprocess.run([ffmpeg, "-y", "-loglevel", "error", *a], check=True)
run("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "0.3", "-b:a", "64k",
    str(out / "media/silence.mp3"))
run("-f", "lavfi", "-i", "color=black:s=64x64:r=5", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono",
    "-t", "30", "-c:v", "libx264", "-profile:v", "baseline", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "32k", "-movflags", "+faststart", str(out / "media/awake.mp4"))

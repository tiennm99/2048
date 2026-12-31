"""Rebuilds the pictures of the app.

    uvx --with pillow --with fonttools python art/render.py [--no-render] [name or prefix ...]

Without names it makes everything. Needs `blender` on the PATH (5.3 or newer). Raw renders are kept in
.tmp/android/art/raw, so --no-render repeats only the last step.
"""
import pathlib
import subprocess
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageFilter

import finish

HERE = pathlib.Path(__file__).resolve().parent
RES = HERE.parent / "app/src/main/res"
OUT = RES / "drawable-nodpi"
WORK = HERE.parents[1] / ".tmp/android/art"
RAW = WORK / "raw"

TILES = {f"tile_{shape}_{step:02d}": size for shape, size in (("sq", (256, 256)), ("hex", (256, 296))) for step in range(1, 18)}
SOCKETS = {"cell_sq": (256, 256), "cell_hex": (256, 296)}
CARDS = {f"mode_{mode}": (720, 540) for mode in (
    "classic", "small", "medium", "large", "huge", "rush", "hex", "hex_large", "cube", "shooter")}
CUTOUTS = {"logo": (1000, 420), "trophy": (512, 512), "game_over": (512, 512), "splash_icon": (512, 512),
           "ic_launcher_foreground": (432, 432), "ic_launcher_monochrome": (432, 432)}
OPAQUE = {**CARDS, "bg_home": (1080, 2400), "ic_launcher_background": (432, 432)}
SIZES = {**TILES, **SOCKETS, **CUTOUTS, **OPAQUE}


def font():
    """Blender shows the thinnest weight of a variable font, so it gets a copy fixed at the boldest one."""
    path = WORK / "digits-800.ttf"
    if not path.exists():
        source = instancer.instantiateVariableFont(TTFont(RES / "font/baloo2.ttf"), {"wght": 800})
        for table in ("GPOS", "GSUB", "GDEF"):
            if table in source:
                del source[table]
        source.save(path)
    return path


def convert(name):
    size = SIZES[name]
    if name == "ic_launcher_monochrome":
        return finish.save(finish.monochrome(size, font()), OUT / f"{name}.webp", 95)
    image = Image.open(RAW / f"{name}.png")
    if name == "bg_home":
        image = finish.home(image, size)
    if name == "ic_launcher_background":
        image = image.filter(ImageFilter.GaussianBlur(9))
    if name in OPAQUE:
        image = image.convert("RGB")
        if image.size != size:
            image = image.resize(size, Image.LANCZOS)
        return finish.save(image, OUT / f"{name}.webp", 90)
    if name in TILES or name in SOCKETS:
        image = finish.fit_tile(image, size, keep_shape="hex" in name)
        return finish.save(image, OUT / f"{name}.webp", 94)
    image = finish.resize(image, size)
    return finish.save(image, OUT / f"{name}.webp", 92)


def paint(names, batch=6):
    """Renders in short Blender runs; a GPU driver that fails under load gets one more try."""
    for i in range(0, len(names), batch):
        command = ["blender", "-b", "--factory-startup", "--python-exit-code", "1", "--python", HERE / "scenes.py",
                   "--", RAW, font(), *names[i:i + batch]]
        if subprocess.run(command, check=False).returncode:
            print("render failed, trying once more", flush=True)
            subprocess.run(command, check=True)


def main():
    words = sys.argv[1:]
    prefixes = [w for w in words if not w.startswith("--")]
    names = [n for n in SIZES if not prefixes or any(n.startswith(p) for p in prefixes)]
    RAW.mkdir(parents=True, exist_ok=True)
    if "--no-render" not in words:
        paint([n for n in names if n != "ic_launcher_monochrome"])
    for name in names:
        print(f"{name}: {convert(name) / 1024:.0f} KB")


if __name__ == "__main__":
    main()

"""Checks the finished pictures and draws contact sheets and board mock-ups into .tmp/android/art.

    uvx --with pillow python art/check.py
"""
import math

from PIL import Image, ImageDraw, ImageFont

import palette
from render import CARDS, CUTOUTS, OPAQUE, OUT, RES, SIZES, SOCKETS, TILES, WORK

# Centre of the top face above the centre of the picture, as a fraction of its height; see README.md.
FACE = {"sq": .067, "hex": .067}


def load(name):
    return Image.open(OUT / f"{name}.webp").convert("RGBA")


def typeface(size):
    font = ImageFont.truetype(str(RES / "font/baloo2.ttf"), size)
    font.set_variation_by_axes([800])
    return font


def numbered(shape, step, width):
    name = f"tile_{shape}_{step:02d}"
    w, h = TILES[name]
    tile = load(name).resize((width, round(width * h / w)), Image.LANCZOS)
    text = str(2 ** step)
    size = width * {1: .56, 2: .50, 3: .40, 4: .32, 5: .26}.get(len(text), .215)
    draw = ImageDraw.Draw(tile)
    font = typeface(round(size))
    x0, y0, x1, y1 = draw.textbbox((0, 0), text, font=font)
    x, y = tile.width / 2 - (x0 + x1) / 2, tile.height * (.5 - FACE[shape]) - (y0 + y1) / 2
    draw.text((x, y), text, font=font, fill=palette.INK[palette.STEPS[step - 1][1]])
    return tile


def board(columns, cells, width=1080):
    """cells: steps row by row, 0 for an empty socket."""
    pad, gap = 24, max(6, 40 // columns)
    size = (width - 2 * pad - 2 * 24 - (columns - 1) * gap) // columns
    side = 2 * pad + columns * size + (columns - 1) * gap
    image = phone(width, side + 48)
    ImageDraw.Draw(image).rounded_rectangle((24, 24, 24 + side, 24 + side), 48, fill=palette.BOARD)
    for i, step in enumerate(cells):
        at = (24 + pad + i % columns * (size + gap), 24 + pad + i // columns * (size + gap))
        image.alpha_composite(load("cell_sq").resize((size, size), Image.LANCZOS), at)
        if step:
            image.alpha_composite(numbered("sq", step, size), at)
    return image


def hexagons(steps, width=1080):
    size, image = 200, phone(width, 1000)
    rows, index = (3, 4, 5, 4, 3), 0
    for r, count in enumerate(rows):
        for c in range(count):
            at = (round(width / 2 + (c - count / 2) * size), round(30 + r * size * math.sqrt(3) / 2))
            tall = round(size * 296 / 256)
            image.alpha_composite(load("cell_hex").resize((size, tall), Image.LANCZOS), at)
            if steps[index]:
                image.alpha_composite(numbered("hex", steps[index], size), at)
            index += 1
    return image


def phone(width, height):
    background = load("bg_home").resize((width, width * 2400 // 1080))
    return background.crop((0, 600, width, 600 + height))


def sheet(names, columns, width, path):
    height = max(round(width * SIZES[n][1] / SIZES[n][0]) for n in names)
    image = Image.new("RGBA", (columns * (width + 16), -(-len(names) // columns) * (height + 16)), palette.BOARD)
    for i, name in enumerate(names):
        w, h = SIZES[name]
        image.alpha_composite(load(name).resize((width, round(width * h / w)), Image.LANCZOS),
                              (i % columns * (width + 16) + 8, i // columns * (height + 16) + 8))
    image.convert("RGB").save(path, quality=88)


def simulate(image, matrix):
    return image.convert("RGB").convert("RGB", matrix)


def validate():
    problems, total = [], 0
    files = {p.stem: p for p in OUT.iterdir()}
    for name in sorted(set(files) ^ set(SIZES)):
        problems.append(f"{name}: not in the list" if name in files else f"{name}: missing")
    for name in sorted(set(files) & set(SIZES)):
        image, size = Image.open(files[name]), files[name].stat().st_size
        total += size
        if image.size != SIZES[name]:
            problems.append(f"{name}: {image.size} instead of {SIZES[name]}")
        if size > 300 * 1024:
            problems.append(f"{name}: {size} bytes")
        alpha = image.convert("RGBA").getchannel("A")
        w, h = image.size
        corners = [alpha.getpixel(p) for p in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1))]
        if name in OPAQUE and alpha.getextrema() != (255, 255):
            problems.append(f"{name}: not opaque")
        if name not in OPAQUE and (max(corners) > 0 or alpha.getextrema()[1] < 250):
            problems.append(f"{name}: corners {corners}, alpha {alpha.getextrema()}")
        if (name in TILES or name in SOCKETS) and alpha.getpixel((w // 2, h // 2)) < 255:
            problems.append(f"{name}: the middle is not opaque")
        if name.startswith(("ic_launcher_f", "ic_launcher_m")) or name == "splash_icon":
            # Launchers and the splash screen cut a circle out of the picture.
            solid = alpha.point(lambda a: 255 if a > 127 else 0)
            reach = max(math.hypot(x + .5 - w / 2, y + .5 - h / 2)
                        for y in range(0, h, 2) for x in range(0, w, 2) if solid.getpixel((x, y)))
            allowed = 171 if name == "splash_icon" else 132
            if reach > allowed:
                problems.append(f"{name}: reaches {reach:.0f} px from the middle, {allowed} allowed")
        if name == "ic_launcher_monochrome":
            colours = {c[:3] for _, c in image.convert("RGBA").getcolors(1 << 20) if c[3] > 8}
            if any(min(c) < 250 for c in colours):
                problems.append(f"{name}: not white")
    if total > 4 * 1024 * 1024:
        problems.append(f"{total} bytes in all")
    print(f"{len(files)} files, {total / 1024:.0f} KB in all")
    print("\n".join(problems) or "all names, sizes and transparency are right")
    return not problems


def main():
    sheet(list(TILES) + list(SOCKETS), 9, 200, WORK / "sheet-tiles.jpg")
    sheet(list(CARDS), 3, 480, WORK / "sheet-cards.jpg")
    sheet(list(CUTOUTS), 3, 480, WORK / "sheet-cutouts.jpg")
    classic = board(4, [1, 2, 3, 4, 8, 7, 6, 5, 9, 10, 11, 0, 1, 0, 2, 0])
    classic.convert("RGB").save(WORK / "mock-4.jpg", quality=88)
    board(6, [1, 2, 3, 4, 5, 6, 12, 11, 10, 9, 8, 7, 13, 14, 15, 16, 17, 0, 1, 0, 2, 3, 1, 0, 4, 1, 0, 0, 2, 1, 0, 6, 7, 5, 11, 0]).convert("RGB").save(WORK / "mock-6.jpg", quality=88)
    hexagons([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 0, 0]).convert("RGB").save(WORK / "mock-hex.jpg", quality=88)
    # Red-green and green-blind views of the board.
    simulate(classic, (.567, .433, 0, 0, .558, .442, 0, 0, 0, .242, .758, 0)).convert("RGB").save(WORK / "mock-4-protan.jpg", quality=88)
    simulate(classic, (.625, .375, 0, 0, .7, .3, 0, 0, 0, .3, .7, 0)).convert("RGB").save(WORK / "mock-4-deutan.jpg", quality=88)
    raise SystemExit(0 if validate() else 1)


if __name__ == "__main__":
    main()

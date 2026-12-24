"""Renders pictures to PNG. Run by render.py: blender -b --factory-startup --python scenes.py -- OUT FONT NAME..."""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import kit  # noqa: E402
import palette  # noqa: E402

TILT = math.radians(26)   # camera lean of the tiles: shows the front edge
EDGE = .115               # part of the picture's height taken by the front edge


# ----------------------------------------------------------- tiles and sockets

def tile_light():
    kit.world(top="#D9D6EE", side="#A79FCB", low="#191226", strength=.55)
    kit.softbox((-.6, 5.0, 3.4), (0, 0, 0), 4.2, 500, "#FFFFFF", size_y=1.5)
    kit.softbox((-5.0, .6, 3.6), (0, 0, 0), 1.1, 130, "#FFFFFF", size_y=2.6)
    kit.softbox((-2.0, .5, 6.5), (0, 0, 0), 2.5, 142, "#FFF6E8", gloss=False)
    kit.softbox((.5, -6.0, 1.6), (0, 0, 0), 5.0, 95, "#FFF0F4", gloss=False)


def tile(step, hexagonal):
    tall = 2 / math.sqrt(3) if hexagonal else 1
    kit.reset(768, 888 if hexagonal else 768, 96, True)
    tile_light()
    distance = 10
    height = EDGE * tall / math.sin(TILT)
    # The round shoulder and foot hide a little of the outline; these make up for it.
    top, bottom = tall / 2 - EDGE * tall / 2 + .032, tall / 2 - EDGE * tall / 2 + .017
    if hexagonal:
        side = tall / 4
        base = [(0, -bottom), (.5, side - bottom), (.5, top - side), (0, top), (-.5, top - side), (-.5, side - bottom)]
        radius = .15
    else:
        base = [(-.5, -bottom), (.5, -bottom), (.5, top), (-.5, top)]
        radius = .2
    stretch = 1 / math.cos(TILT)
    kit.solid("tile", base, radius, kit.block_profile(height, bevel=.095, lip=.014), stretch, kit.step_material(step))
    if palette.STEPS[step - 1][2] == "gold":
        kit.ring(base, radius, .101, height - .003, .010, stretch, kit.gleam_material())
    if palette.STEPS[step - 1][2] == "jewel":
        kit.ring(base, radius, .101, height - .001, .013, stretch)
    middle = (0, 0, height / 2)
    kit.camera((0, -distance * math.sin(TILT), height / 2 + distance * math.cos(TILT)), middle, ortho=tall * 1.04)


def socket(hexagonal):
    tall = 2 / math.sqrt(3) if hexagonal else 1
    kit.reset(768, 888 if hexagonal else 768, 96, True)
    kit.world(top="#CFC9F0", side="#8C84B8", low="#1A1538", strength=.55)
    kit.softbox((-2.4, 12.8, 13.6), (0, 0, 0), 4.5, 4200, "#E9E4FF", gloss=False)
    base = kit.hexagon() if hexagonal else kit.SQUARE
    rim = [(.0, .10), (.012, .115), (.03, .12), (.045, .112), (.055, .09), (.062, .05), (.075, .02), (.10, .004), (.13, 0), (.134, 0)]
    kit.solid("socket", base, .15 if hexagonal else .2, rim, 1, kit.candy(palette.SOCKET, coat=.35, roughness=.5))
    kit.camera((0, 0, 10), (0, 0, 0), ortho=tall * 1.04)


def main():
    out, font, *names = sys.argv[sys.argv.index("--") + 1:]
    kit.use_font(font)
    for name in names:
        kind, _, rest = name.rpartition("_")
        if kind in ("tile_sq", "tile_hex"):
            tile(int(rest), kind == "tile_hex")
        elif kind == "cell":
            socket(rest == "hex")
        else:
            import pictures
            pictures.build(name)
        kit.render(os.path.join(out, name + ".png"))


main()

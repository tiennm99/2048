"""The pictures that are not tiles: mode cards, logo, icon, result pictures and the blurred background."""
import math
import random

import bpy
import kit
import palette
from kit import SQUARE, block, digits, group, principled, softbox, solid


# ----------------------------------------------------------------- mode cards

def stage(accent, width=6.0, look=(0, 0, .2), drop=0.0, lean=50):
    """The shared set of all cards: night floor, one key light, one coloured glow, one camera."""
    kit.reset(1440, 1080, 160)
    kit.world(top="#CFC9F4", side="#7C70BE", low="#191226", strength=.42)
    floor = principled("floor", "#2D2458", Roughness=.6, Specular_IOR_Level=.12)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
    bpy.context.object.data.materials.append(floor)
    softbox((-4.5, 3.0, 8.5), (0, 0, 0), 3.0, 1050, "#FFF3E2", gloss=False)
    softbox((-1.0, 9.0, 6.5), (0, .5, 0), 8.0, 620, "#FFFFFF", size_y=2.2)
    softbox((-9.0, 0, 4.0), (0, 0, .5), 2.0, 260, "#FFFFFF", size_y=5)
    softbox((6.0, 4.5, 3.5), (0, 1, 0), 3.0, 620, accent, gloss=False)
    softbox((0, -9, 4.0), (0, 0, 0), 6.0, 170, "#FFE6F2", gloss=False)
    lean, far = math.radians(lean), 5.2 * width / 3
    at = (look[0], look[1] - far * math.cos(lean), look[2] + far * math.sin(lean))
    kit.camera(at, look, lens=62, shift_y=-drop)


def tray(columns, rows, parent, cells=None, gap=0):
    """A slab with one socket for each cell, its top at z = 0."""
    w, h = columns / 2 + .16, rows / 2 + .16
    slab = solid("tray", [(-w, -h), (w, -h), (w, h), (-w, h)], .34, kit.block_profile(.34, bevel=.09, foot=.06, lip=.0),
                 material=kit.once("tray", lambda: kit.candy("#5544AE", roughness=.4)))
    slab.parent, slab.location.z = parent, -.34
    for x, y in cells or grid(columns, rows):
        hole(SQUARE, .2, x, y, parent)


def hole(corners, radius, x, y, parent):
    rim = [(.045, .0), (.05, .014), (.06, .018), (.07, .014), (.085, .003), (.10, .001)]
    socket = solid("hole", corners, radius, rim, material=kit.once("hole", lambda: kit.candy("#1A1440", coat=.4, roughness=.5)))
    socket.parent, socket.location = parent, (x, y, 0)


def grid(columns, rows):
    return [(c - (columns - 1) / 2, (rows - 1) / 2 - r) for r in range(rows) for c in range(columns)]


def fill(cells, steps, parent, **options):
    for (x, y), step in zip(cells, steps):
        if step:
            block(step, (x, y, options.get("z", .01)), height=options.get("height", .46)).parent = parent


def mode_classic():
    stage("#FF8A3D", 8.0, drop=.035)
    board = group((0, 0, .34), (0, 0, 16))
    tray(4, 4, board)
    fill(grid(4, 4), [1, 3, 5, 0, 2, 7, 10, 8, 0, 4, 0, 6, 1, 2, 3, 1], board)
    block(11, (.5, -.5, .42), (7, -4, -4), scale=1.12).parent = board


def mode_small():
    stage("#7DFF9A", 6.7, drop=.035)
    board = group((0, 0, .34), (0, 0, 15))
    tray(3, 3, board)
    fill(grid(3, 3), [2, 7, 5, 1, 0, 4, 3, 0, 1], board)
    block(8, (0, 0, .42), (7, -4, -5), scale=1.12).parent = board


def mode_medium():
    stage("#FFC24A", 9.6, drop=.03)
    board = group((0, 0, .34), (0, 0, 12))
    tray(5, 5, board)
    fill(grid(5, 5), [12, 10, 8, 5, 2,
                      9, 7, 4, 3, 1,
                      6, 0, 2, 0, 3,
                      3, 1, 0, 1, 0,
                      2, 0, 4, 0, 1], board)


def mode_large():
    stage("#38C9FF", 11.3, drop=.025)
    board = group((0, 0, .34), (0, 0, -14))
    tray(6, 6, board)
    fill(grid(6, 6), [1, 2, 4, 6, 9, 11,
                      0, 3, 5, 7, 8, 10,
                      2, 0, 1, 4, 13, 7,
                      1, 3, 0, 2, 5, 6,
                      0, 1, 2, 0, 3, 4,
                      2, 0, 1, 3, 0, 1], board)


def mode_huge():
    stage("#7C8CFF", 14.6, drop=.02)
    board = group((0, 0, .34), (0, 0, -11))
    tray(8, 8, board)
    fill(grid(8, 8), [14, 12, 10, 8, 6, 5, 3, 1,
                      13, 11, 9, 7, 5, 3, 2, 0,
                      10, 8, 6, 4, 3, 1, 0, 2,
                      7, 5, 0, 2, 1, 0, 3, 1,
                      4, 3, 1, 0, 2, 4, 0, 0,
                      2, 0, 3, 1, 0, 1, 2, 0,
                      1, 2, 0, 0, 1, 0, 0, 1,
                      0, 1, 0, 2, 0, 3, 1, 0], board)


def mode_hex():
    stage("#FF5FA8", 8.7, drop=.03)
    honeycomb(3, 8, [7, 1, 3, 2, 10, 5, 1, 4, 8, 0, 6, 2, 1, 3, 11, 9, 2, 0, 4])


def mode_hex_large():
    stage("#3DFFD0", 11.9, drop=.025)
    honeycomb(4, -9, [1, 3, 0, 2,
                      2, 5, 1, 4, 1,
                      0, 7, 8, 3, 0, 2,
                      3, 6, 13, 10, 5, 1, 3,
                      1, 9, 11, 2, 4, 0,
                      2, 4, 1, 7, 2,
                      0, 1, 3, 1])


def honeycomb(side, turn, steps):
    """A hexagon with `side` cells along each edge, filled row by row."""
    board = group((0, 0, .30), (0, 0, turn))
    size = math.sqrt(3) / 2
    counts = [2 * side - 1 - abs(r - side + 1) for r in range(2 * side - 1)]
    cells = [(c - (n - 1) / 2, (side - 1 - r) * size) for r, n in enumerate(counts) for c in range(n)]
    six = kit.hexagon()
    # The tray is a large hexagon with a flat side on top.
    reach = side - .14
    outer = [(reach * math.cos(math.radians(a)), reach * math.sin(math.radians(a))) for a in range(0, 360, 60)]
    slab = solid("tray", outer, .5, kit.block_profile(.30, bevel=.09, foot=.06, lip=0),
                 material=kit.candy("#5544AE", roughness=.4))
    slab.parent, slab.location.z = board, -.30
    for (x, y), step in zip(cells, steps):
        hole(six, .13, x, y, board)
        if step:
            block(step, (x, y, .01), height=.40, corners=six, radius=.14, gap=.04).parent = board


def dice(step, location, parent, size=.95):
    """A cube with its number on the three sides that can be seen."""
    holder = group(location)
    holder.parent = parent
    half, r = size / 2, .13
    profile = [(r * (1 - math.sin(a)), r * (1 - math.cos(a))) for a in kit.quarter(10)]
    profile += [(r * (1 - math.cos(a)), size - r + r * math.sin(a)) for a in kit.quarter(10)]
    solid("dice", [(-half, -half), (half, -half), (half, half), (-half, half)], r + .02, profile,
          material=kit.step_material(step)).parent = holder
    text, colour = str(2 ** step), palette.INK[palette.STEPS[step - 1][1]]
    tall = {1: .44, 2: .37, 3: .28}.get(len(text), .21)
    for place, turn in (((0, 0, size), (0, 0, 0)), ((0, -half, half), (90, 0, 0)), ((half, 0, half), (90, 0, 90))):
        side = group(place, turn)
        side.parent = holder
        digits(text, tall, colour, (0, 0, .002), side, depth=.02, width=.56)


def mode_cube():
    stage("#7DFFB4", 10.3, look=(0, .1, 1.95), drop=.012, lean=33)
    cube = group((0, 0, .02), (0, 0, -34))
    layers = [[1, 4, 2, 3, 1, 6, 8, 2, 5], [2, 9, 1, 5, 3, 2, 1, 10, 4], [3, 1, 7, 10, 2, 4, 6, 11, 1]]
    for steps, z, turn in zip(layers, (0, 1.42, 2.98), (0, 0, 10)):
        layer = group((0, 0, z), (0, 0, turn))
        layer.parent = cube
        for (x, y), step in zip(grid(3, 3), steps):
            dice(step, (x, y, 0), layer)


def mode_rush():
    stage("#FFC24A", 7.4, look=(0, .3, .75), drop=-.035)
    watch((-.05, .55, 1.27), (56, 0, 7), 1.42)
    block(9, (-1.95, .35, 0), (0, 0, 24), scale=1.12, height=.8)
    block(5, (1.95, .6, 0), (0, 0, -20), scale=1.15, height=.8)
    block(3, (1.45, -.75, 0), (0, 0, 14), scale=.95, height=.7)
    block(7, (-1.35, -.85, 0), (0, 0, -12), scale=.92, height=.7)
    block(10, (2.05, .55, .93), (0, 0, 8), scale=.86, height=.7)


def watch(location, rotation, radius):
    """A stopwatch: gold case, ivory dial, red hand."""
    body = group(location, rotation, radius)
    gold = kit.step_material(11)
    parts = [
        lathe([(0, -.16), (.80, -.16), (.93, -.12), (1.0, -.02), (1.0, .08), (.96, .17), (.89, .19), (.845, .16), (.83, .09), (.82, .06)], gold),
        lathe([(0, .07), (.83, .07)], kit.once("dial", lambda: principled("dial", "#FFF3DA", Roughness=.5, Emission_Color=(1, .9, .75, 1), Emission_Strength=.22))),
        lathe([(0, .16), (.05, .16), (.075, .14), (.08, .07)], gold),
    ]
    dark = kit.once("hand", lambda: kit.candy("#3A1D2E"))
    for i in range(12):
        long = i % 3 == 0
        size = (.032, .085) if long else (.018, .05)
        tick = bar(size, .012, dark)
        a = math.radians(30 * i)
        tick.location, tick.rotation_euler.z = (.70 * math.sin(a), .70 * math.cos(a), .075), -a
        parts.append(tick)
    # The time already gone is a red slice of the dial.
    slice_points = [(0, 0)] + [(.55 * math.sin(math.radians(a)), .55 * math.cos(math.radians(a))) for a in range(0, 121, 4)]
    parts.append(plate(slice_points, .078, kit.candy("#FF6A4D")))
    hand = bar((.035, .33), .03, dark)
    a = math.radians(120)
    hand.location, hand.rotation_euler.z = (.27 * math.sin(a), .27 * math.cos(a), .10), -a
    second = bar((.035, .27), .03, dark)
    second.location = (0, .24, .10)
    parts += [hand, second]
    for angle, reach, r in ((0, 1.0, .15), (38, 1.0, .10)):
        a = math.radians(angle)
        for start, wide, tall, mat in ((reach - .03, r * .55, .17, gold), (reach + .11, r, .13, kit.once("knob", lambda: kit.candy("#E22B45")))):
            knob = lathe([(0, 0), (wide * .85, 0), (wide, .025), (wide, tall - .035), (wide * .8, tall), (0, tall)], mat)
            knob.rotation_euler = (math.radians(-90), 0, -a)
            knob.location = (start * math.sin(a), start * math.cos(a), .02)
            parts.append(knob)
    for part in parts:
        part.parent = body
    return body


def bar(size, depth, material):
    x, y = size
    r = min(x, y) * .98
    item = solid("bar", [(-x, -y), (x, -y), (x, y), (-x, y)], r, [(0, 0), (0, depth * .6), (r * .15, depth * .9), (r * .4, depth)], material=material)
    return item


def plate(points, z, material):
    mesh = bpy.data.meshes.new("plate")
    mesh.from_pydata([(x, y, z) for x, y in reversed(points)], [], [tuple(range(len(points)))])
    mesh.materials.append(material)
    return kit.link(bpy.data.objects.new("plate", mesh))


def lathe(profile, material, sides=128):
    """Turns (radius, z) points around the z axis."""
    vertices, faces, n = [], [], len(profile)
    for i in range(sides):
        a = 2 * math.pi * i / sides
        vertices += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    mesh = bpy.data.meshes.new("lathe")
    mesh.from_pydata(vertices, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(material)
    obj = kit.link(bpy.data.objects.new("lathe", mesh))
    weld = obj.modifiers.new("weld", "WELD")
    weld.merge_threshold = 1e-5
    bevel = obj.modifiers.new("bevel", "BEVEL")
    bevel.width, bevel.segments, bevel.angle_limit = .012, 3, math.radians(30)
    return obj


def mode_shooter():
    stage("#B26BFF", 9.6, drop=.01)
    board = group((0, 0, .34), (0, 0, -12))
    tray(5, 5, board, cells=[(9, 9)])
    lane = kit.candy("#1A1440", coat=.4, roughness=.5)
    for c in range(5):
        x = c - 2
        slot = solid("lane", [(x - .5, -2.5), (x + .5, -2.5), (x + .5, 2.5), (x - .5, 2.5)], .2,
                     [(.045, 0), (.05, .014), (.06, .018), (.07, .014), (.085, .003), (.10, .001)], material=lane)
        slot.parent = board
    stacks = [[3, 1], [6, 4, 2], [8], [10, 5], [7, 2, 1]]
    for c, steps in enumerate(stacks):
        for r, step in enumerate(steps):
            block(step, (c - 2, 2 - r, .01)).parent = board
    block(8, (0, -.55, .50), (12, 0, 0), scale=1.08).parent = board
    for x, start, long, wide in ((-.30, -1.15, 1.1, .05), (0, -1.15, 1.75, .075), (.30, -1.15, 1.3, .05)):
        trail(x, start, long, wide, .52, board)


def trail(x, start, long, wide, z, parent):
    """A streak of light that fades out behind a flying block."""
    mat = bpy.data.materials.new("trail")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out, mix, clear, glow = (nodes.new(n) for n in ("ShaderNodeOutputMaterial", "ShaderNodeMixShader", "ShaderNodeBsdfTransparent", "ShaderNodeEmission"))
    coord, split, power = (nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeMath"))
    glow.inputs[0].default_value, glow.inputs[1].default_value = (*palette.linear("#E6B8FF"), 1), 2.2
    power.operation, power.inputs[1].default_value = "POWER", 1.6
    links.new(coord.outputs["Generated"], split.inputs[0])
    links.new(split.outputs["Y"], power.inputs[0])
    links.new(power.outputs[0], mix.inputs[0])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(glow.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs[0])
    streak = solid("trail", [(-wide, -long), (wide, -long), (wide, 0), (-wide, 0)], wide * .98,
                   [(wide * .3, -wide * .7), (0, 0), (wide * .3, wide * .7)], material=mat)
    streak.parent, streak.location = parent, (x, start, z)


# ------------------------------------------------------- pictures without a set

def cutout(width, height, samples=160):
    kit.reset(width, height, samples, True)
    kit.world(top="#E2DEF4", side="#A79FCB", low="#191226", strength=.5)
    softbox((-1.0, 7.0, 5.0), (0, 0, 0), 7.0, 900, "#FFFFFF", size_y=2.0)
    softbox((-7.0, .8, 5.0), (0, 0, 0), 1.6, 330, "#FFFFFF", size_y=4)
    softbox((-3.0, .5, 9.0), (0, 0, 0), 3.0, 440, "#FFF6E8", gloss=False)
    softbox((1.0, -9.0, 2.6), (0, 0, 0), 6.0, 260, "#FFF0F4", gloss=False)


def leaning_camera(ortho, target=(0, 0, .2), lean=26, turn=0):
    a, t = math.radians(lean), math.radians(turn)
    at = (target[0] + 12 * math.sin(a) * math.sin(t), target[1] - 12 * math.sin(a) * math.cos(t), target[2] + 12 * math.cos(a))
    kit.camera(at, target, ortho=ortho)


def logo():
    cutout(2000, 840)
    # Every colour keeps 3 to 1 against the night behind it, and every sign 4 to 1 against its block.
    looks = (("2", "#E8112D", "#FFFFFF", -1.56, -.03, 6), ("^", "#FFD000", "#3A0C28", -.52, .07, -5),
             ("1", "#0B9A41", "#FFFFFF", .52, -.05, 4), ("1", "#0A66F0", "#FFFFFF", 1.56, .05, -6))
    for text, colour, ink, x, y, turn in looks:
        holder = block(1, (x, y, 0), (0, 0, turn), scale=1.0, height=.44, radius=.23, label="", material=kit.candy(colour))
        digits(text, .36 if text == "^" else .64, ink, (0, -.02, .47), holder, depth=.09)
    leaning_camera(4.36, (0, -.02, .2), lean=27)


HERO_TURN = 8


def hero(scale=1.0):
    """The block of the launcher icon: 2 to the power of 11 on bright yellow."""
    holder = block(11, (0, 0, 0), (0, 0, HERO_TURN), scale=scale, height=.42, radius=.25, label="",
                   material=kit.candy("#FFD400", roughness=.28))
    kit.ring([(x * .97, y * .97) for x, y in SQUARE], .25, .125, .419, .012, material=kit.candy("#FFF3B0")).parent = holder
    for text, tall, x, y in (("2", .44, -.13, -.085), ("11", .27, .165, .12)):
        digits(text, tall, "#2B0620", (x, y, .435), holder, depth=.07)


def ic_launcher_foreground():
    cutout(864, 864)
    hero()
    leaning_camera(1 / (205 / 432), (0, 0, .2), lean=24)


def splash_icon():
    cutout(1024, 1024)
    hero()
    leaning_camera(1 / (262 / 512), (0, 0, .2), lean=24)


def ic_launcher_background():
    """A field of violet blocks for the yellow one to lie on."""
    kit.reset(864, 864, 128)
    kit.world(top="#FFFFFF", side="#B9A8FF", low="#1E1450", strength=.5)
    softbox((-3.0, 6.0, 6.0), (0, 0, 0), 5.0, 480, "#FFFFFF", size_y=2.0)
    softbox((-1.0, 1.5, 4.5), (0, 0, 0), 1.6, 130, "#FFFFFF", gloss=False)
    violet = kit.candy("#6A1BE0", roughness=.4)
    for x in range(-3, 4):
        for y in range(-3, 4):
            block(1, (x, y, 0), height=.4, label="", material=violet, gap=.05)
    bpy.ops.mesh.primitive_plane_add(size=50, location=(0, 0, .02))
    bpy.context.object.data.materials.append(principled("ground", "#3A0A96", Roughness=.8))
    leaning_camera(3.4, (0, 0, .3), lean=24, turn=0)


def star(radius, depth, material, inner=.52):
    curve = bpy.data.curves.new("star", "CURVE")
    curve.dimensions, curve.fill_mode = "2D", "BOTH"
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = depth, radius * .10, 4
    spline = curve.splines.new("POLY")
    spline.points.add(9)
    for i, p in enumerate(spline.points):
        r, a = radius * (1 if i % 2 == 0 else inner), math.pi * i / 5
        p.co = (r * math.sin(a), r * math.cos(a), 0, 1)
    spline.use_cyclic_u = True
    curve.materials.append(material)
    return kit.link(bpy.data.objects.new("star", curve))


def tube(points, thickness, material):
    curve = bpy.data.curves.new("tube", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = "3D", thickness, 10, 24
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for p, co in zip(spline.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    curve.materials.append(material)
    return kit.link(bpy.data.objects.new("tube", curve))


def front_light():
    """For things that stand upright and face the viewer."""
    kit.world(top="#E2DEF4", side="#A79FCB", low="#2A1D3C", strength=.55)
    softbox((-3.2, -5.0, 5.5), (0, 0, 1), 2.6, 430, "#FFF6E8")
    softbox((-6.0, -1.0, 2.5), (0, 0, 1), 1.0, 220, "#FFFFFF", size_y=5)
    softbox((5.0, -3.0, 2.0), (0, 0, 1), 1.2, 120, "#FFC9E8", size_y=5)
    softbox((0, 5.0, 5.0), (0, 0, 1), 5.0, 420, "#FFFFFF", size_y=2)
    softbox((1.0, -9.0, 1.0), (0, 0, 1), 5.0, 170, "#FFF0F4", gloss=False)


def trophy():
    kit.reset(1024, 1024, 192, True)
    front_light()
    gold = principled("cup", "#FFC42A", Metallic=.6, Roughness=.2, Coat_Weight=1, Coat_Roughness=.05)
    cup = [(0, .86), (.10, .86), (.13, .90), (.13, .98), (.17, 1.05), (.34, 1.14), (.52, 1.32), (.62, 1.58), (.66, 1.90),
           (.665, 2.04), (.70, 2.07), (.70, 2.13), (.665, 2.16), (.60, 2.15), (.575, 2.05), (.56, 1.8), (.45, 1.45), (0, 1.28)]
    lathe(cup, gold)
    lathe([(0, .58), (.36, .58), (.38, .61), (.36, .66), (.20, .72), (.12, .80), (.10, .88), (0, .88)], gold)
    for s in (-1, 1):
        tube([(s * .60, 0, 1.93), (s * .90, 0, 1.98), (s * 1.02, 0, 1.76), (s * .86, 0, 1.46), (s * .50, 0, 1.32)], .062, gold)
    badge = star(.30, .035, kit.candy("#FFF6DC", roughness=.25))
    badge.location, badge.rotation_euler = (0, -.655, 1.72), (math.radians(82), 0, 0)
    block(15, (0, 0, 0), (0, 0, 0), scale=1.12, height=.52, radius=.2, label="", material=kit.candy("#6A1B9A"))
    block(4, (-.98, -.18, 0), (0, 0, 16), scale=.62, height=.8, label="")
    block(10, (.98, -.12, 0), (0, 0, -18), scale=.68, height=.8, label="")
    block(7, (.90, -.10, .55), (0, 0, 14), scale=.42, height=.8, label="")
    for x, z, size, turn, colour in ((-1.06, 2.25, .15, 14, "#FFD95A"), (1.12, 2.36, .19, -12, "#FF7FB6"), (-1.16, 1.12, .10, -10, "#5FD0FF"), (.62, 2.62, .10, 18, "#5FD0FF")):
        spark = star(size, .02, kit.candy(colour))
        spark.location, spark.rotation_euler = (x, -.1, z), (math.radians(84), math.radians(turn), 0)
    kit.camera((0, -11, 3.9), (0, 0, 1.29), ortho=2.95)


def game_over():
    kit.reset(1024, 1024, 192, True)
    front_light()
    body = group((0, 0, 1.14), (84, -13, 4), 1.9)
    grey = kit.candy("#8F8AA8", roughness=.38)
    face = solid("face", SQUARE, .24, kit.block_profile(.62, bevel=.13, foot=.12), material=grey)
    face.parent, face.location.z = body, -.40
    ink = kit.candy("#2E2440")
    z = .225
    for x in (-.19, .19):
        # Closed, drooping eyes with a brow above.
        eye = tube([(x - .085, .055, z), (x, .015, z), (x + .085, .055, z)], .021, ink)
        s = 1 if x > 0 else -1
        brow = tube([(x - s * .06, .20, z), (x + s * .02, .185, z), (x + s * .085, .145, z)], .014, ink)
        cheek = lathe([(0, .012), (.05, .010), (.062, 0)], kit.once("cheek", lambda: kit.candy("#E58CA8", coat=.3)))
        cheek.location, cheek.scale = (x * 1.42, -.055, z - .008), (1.15, .8, 1)
        for part in (eye, brow, cheek):
            part.parent = body
    mouth = tube([(-.075, -.135, z), (-.03, -.105, z), (.03, -.105, z), (.075, -.135, z)], .019, ink)
    mouth.parent = body
    # A plaster on the corner.
    for turn in (38, -52):
        strip = solid("plaster", [(-.13, -.042), (.13, -.042), (.13, .042), (-.13, .042)], .04,
                      [(0, 0), (0, .012), (.004, .018), (.012, .021)], material=kit.once("plaster", lambda: kit.candy("#FFD9B0", coat=.2, roughness=.5)))
        strip.parent, strip.location, strip.rotation_euler.z = body, (.275, .32, z - .012 + (.012 if turn > 0 else 0)), math.radians(turn)
    block(2, (-1.02, -.45, .0), (0, 0, 22), scale=.55, height=.8, label="")
    block(9, (1.02, -.35, .27), (90, 0, 28), scale=.50, height=.8, label="")
    for x, size, turn, z, colour in ((-.62, .13, -16, 2.40, "#FFD95A"), (-.18, .17, 8, 2.62, "#FFD95A"), (.34, .12, 22, 2.60, "#FFD95A")):
        spark = star(size, .02, kit.candy(colour))
        spark.location, spark.rotation_euler = (x, -.2, z), (math.radians(84), math.radians(turn), 0)
    kit.camera((0, -11, 3.2), (0, 0, 1.34), ortho=3.0)


def bg_home():
    """Blocks around the edges only; finish.py blurs them into the night."""
    cutout(540, 1200, 64)
    rnd = random.Random(2048)
    places = [(-2.0, 4.3, 1.5, 4), (1.9, 4.9, 1.2, 8), (2.35, 2.5, 1.3, 10), (-2.5, 1.7, .9, 7), (2.6, -.4, .8, 3),
              (-2.55, -1.4, 1.2, 9), (2.3, -3.2, 1.5, 5), (-2.0, -4.6, 1.4, 11), (.6, -5.4, 1.0, 8), (.1, 5.6, .9, 13)]
    for x, y, size, step in places:
        block(step, (x, y, 0), (rnd.uniform(-20, 20), rnd.uniform(-20, 20), rnd.uniform(-35, 35)), scale=size, label="")
    kit.camera((0, 0, 20), (0, 0, 0), ortho=11.4)


def build(name):
    globals()[name]()

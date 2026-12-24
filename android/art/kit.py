"""Building blocks for every picture: render setup, light, materials, block shapes, digits. Runs inside Blender."""
import math

import bpy
from mathutils import Vector

import palette
from palette import linear

SQUARE = [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]


# ---------------------------------------------------------------- render setup

def reset(width, height, samples=96, transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = pick_gpu()
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.sample_clamp_indirect = 4
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.use_persistent_data = True
    return scene


def pick_gpu():
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = backend
        except TypeError:
            continue
        prefs.refresh_devices()
        gpus = [d for d in prefs.devices if d.type == backend]
        if gpus:
            for device in prefs.devices:
                device.use = device.type == backend
            print("cycles device:", backend, gpus[0].name)
            return "GPU"
    print("cycles device: CPU")
    return "CPU"


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def camera(location, target, lens=50, ortho=None, shift_y=0):
    data = bpy.data.cameras.new("camera")
    if ortho:
        data.type, data.ortho_scale = "ORTHO", ortho
    else:
        data.lens = lens
    data.shift_y = shift_y
    obj = link(bpy.data.objects.new("camera", data))
    aim(obj, location, target)
    bpy.context.scene.camera = obj
    return obj


# ----------------------------------------------------------------------- light

def world(top="#C9C2FF", side="#6C5FC0", low="#1A1538", strength=1.0):
    """A soft vertical gradient that lights everything and shows in the gloss."""
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    nodes, links = w.node_tree.nodes, w.node_tree.links
    coord, split, ramp = (nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeValToRGB"))
    half = nodes.new("ShaderNodeMath")
    half.operation, half.inputs[1].default_value, half.inputs[2].default_value = "MULTIPLY_ADD", .5, .5
    ramp.color_ramp.elements[0].color = (*linear(low), 1)
    ramp.color_ramp.elements[1].color = (*linear(top), 1)
    ramp.color_ramp.elements.new(.52).color = (*linear(side), 1)
    links.new(coord.outputs["Generated"], split.inputs[0])
    links.new(split.outputs["Z"], half.inputs[0])
    links.new(half.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], nodes["Background"].inputs[0])
    nodes["Background"].inputs[1].default_value = strength


def softbox(location, target, size, power, colour="#FFFFFF", size_y=None, gloss=True):
    data = bpy.data.lights.new("softbox", "AREA")
    data.energy, data.color = power, linear(colour)
    data.shape, data.size, data.size_y = "RECTANGLE", size, size_y or size
    obj = link(bpy.data.objects.new("softbox", data))
    obj.visible_camera, obj.visible_glossy = False, gloss
    aim(obj, location, target)
    return obj


# ------------------------------------------------------------------- materials

def principled(name, colour, **values):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*(linear(colour) if isinstance(colour, str) else colour), 1)
    for key, value in values.items():
        shader.inputs[key.replace("_", " ")].default_value = value
    return mat


_materials = {}


def once(key, make):
    """Materials are shared inside one scene."""
    mat = _materials.get(key)
    try:
        mat.name
    except (AttributeError, ReferenceError):
        mat = _materials[key] = make()
    return mat


def step_material(step):
    colour, _, finish = palette.STEPS[step - 1]
    if finish == "gold":
        return once("gold", lambda: principled("gold", colour, Metallic=.35, Roughness=.26, Coat_Weight=1, Coat_Roughness=.04))
    return once(colour, lambda: candy(colour, coat=1))


def candy(colour, coat=1.0, roughness=.32):
    return principled("candy " + str(colour), colour, Roughness=roughness, Specular_IOR_Level=.15, Coat_Weight=coat, Coat_Roughness=.04)


def trim_material():
    return once("trim", lambda: principled("trim", palette.TRIM, Metallic=1, Roughness=.18))


def gleam_material():
    return once("gleam", lambda: principled("gleam", "#FFF0B0", Metallic=.3, Roughness=.2, Coat_Weight=1))


# ---------------------------------------------------------------------- shapes

def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def aim(obj, location, target):
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()


def outline(corners, radius, inset, arc=12):
    """Points of a convex polygon (counter-clockwise) with round corners, moved inwards by inset (up to radius)."""
    n, points = len(corners), []
    lines = []
    for i in range(n):
        a, b = Vector(corners[i]), Vector(corners[(i + 1) % n])
        d = (b - a).normalized()
        normal = Vector((d.y, -d.x))  # outwards
        lines.append((normal, normal.dot(a) - radius))
    for i in range(n):
        (n0, c0), (n1, c1) = lines[i - 1], lines[i]
        det = n0.x * n1.y - n0.y * n1.x
        centre = Vector(((c0 * n1.y - c1 * n0.y) / det, (n0.x * c1 - n1.x * c0) / det))
        start = math.atan2(n0.y, n0.x)
        sweep = (math.atan2(n1.y, n1.x) - start) % (2 * math.pi)
        for k in range(arc + 1):
            angle = start + sweep * k / arc
            points.append(centre + (radius - inset) * Vector((math.cos(angle), math.sin(angle))))
    return points


def solid(name, corners, radius, profile, stretch=1.0, material=None, cap_bottom=True):
    """Stacks outlines: profile is a list of (inset, z), from the bottom to the top."""
    vertices, faces = [], []
    rings = [outline(corners, radius, inset) for inset, _ in profile]
    assert max(inset for inset, _ in profile) < radius, "the shoulder is wider than the corner"
    count = len(rings[0])
    for ring, (_, z) in zip(rings, profile):
        vertices += [(p.x, p.y * stretch, z) for p in ring]
    for r in range(len(rings) - 1):
        for i in range(count):
            j = (i + 1) % count
            faces.append((r * count + i, r * count + j, (r + 1) * count + j, (r + 1) * count + i))
    top = (len(rings) - 1) * count
    faces.append(tuple(range(top, top + count)))
    if cap_bottom:
        faces.append(tuple(reversed(range(count))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.shade_smooth()
    if material:
        mesh.materials.append(material)
    return link(bpy.data.objects.new(name, mesh))


def quarter(steps=10):
    return [i / steps * math.pi / 2 for i in range(steps + 1)]


def block_profile(height, bevel=.12, foot=.05, lip=.014):
    """Round foot, straight side, wide soft shoulder, then a barely sunken flat face."""
    p = [(foot * (1 - math.sin(a)), foot * (1 - math.cos(a))) for a in quarter(6)]
    p += [(bevel * (1 - math.cos(a)), height - bevel + bevel * math.sin(a)) for a in quarter(14)]
    p += [(bevel + .012 + .022 * t, height - lip * (3 * t * t - 2 * t ** 3)) for t in [i / 8 for i in range(9)]]
    p.append((bevel + .040, height - lip))
    return p


def face_height(height, lip=.014):
    return height - lip


def ring(corners, radius, inset, z, thickness, stretch=1.0, material=None):
    """A wire laid along an outline."""
    curve = bpy.data.curves.new("ring", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", thickness, 6
    points = outline(corners, radius, inset, 16)
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for target, p in zip(spline.points, points):
        target.co = (p.x, p.y * stretch, z, 1)
    spline.use_cyclic_u = True
    curve.materials.append(material or trim_material())
    return link(bpy.data.objects.new("ring", curve))


_font = {}


def digits(text, height, colour, location=(0, 0, 0), parent=None, depth=.03, width=None, material=None):
    """3D digits lying on the xy plane, centred, `height` tall, and no wider than `width`."""
    curve = bpy.data.curves.new("digits", "FONT")
    path = _font["path"]
    curve.font = bpy.data.fonts.load(path, check_existing=True)
    curve.body, curve.size = text, 1
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = depth / 2, .012, 3
    curve.materials.append(material or once("ink" + colour, lambda: principled("ink", colour, Roughness=.45, Specular_IOR_Level=.25)))
    obj = link(bpy.data.objects.new("digits", curve))
    bpy.context.view_layer.update()
    box = [Vector(c) for c in obj.bound_box]
    lo = Vector((min(c.x for c in box), min(c.y for c in box)))
    hi = Vector((max(c.x for c in box), max(c.y for c in box)))
    scale = height / (hi.y - lo.y)
    if width:
        scale = min(scale, width / (hi.x - lo.x))
    centre = (lo + hi) / 2 * scale
    obj.scale = (scale, scale, 1)
    obj.location = (location[0] - centre.x, location[1] - centre.y, location[2])
    obj.parent = parent
    return obj


def use_font(path):
    _font["path"] = path


def group(location=(0, 0, 0), rotation=(0, 0, 0), scale=1):
    obj = link(bpy.data.objects.new("group", None))
    obj.location, obj.scale = location, (scale,) * 3
    obj.rotation_euler = [math.radians(a) for a in rotation]
    return obj


def block(step, location=(0, 0, 0), rotation=(0, 0, 0), scale=1, height=.46, corners=SQUARE, radius=.2,
          label=None, material=None, ink=None, label_height=None, gap=.03):
    """A finished block with its number; returns the empty that carries it. The origin is the middle of its foot."""
    holder = group(location, rotation, scale)
    size, bevel = 1 - gap, min(.12, radius - .045)
    shape = [(x * size, y * size) for x, y in corners]
    body = solid("block", shape, radius, block_profile(height, bevel), material=material or step_material(step))
    body.parent = holder
    if material is None and palette.STEPS[step - 1][2] == "jewel":
        ring(shape, radius, bevel + .005, height - .002, .014).parent = holder
    text = str(2 ** step) if label is None else label
    if text:
        colour = ink or palette.INK[palette.STEPS[step - 1][1]]
        tall = label_height or {1: .50, 2: .46, 3: .36, 4: .29}.get(len(text), .23)
        digits(text, tall, colour, (0, 0, face_height(height) + .006), holder, width=.70)
    return holder


def hexagon(width=1.0):
    r = width / math.sqrt(3)
    return [(r * math.sin(math.radians(a)), r * math.cos(math.radians(a))) for a in (0, -60, -120, -180, -240, -300)]

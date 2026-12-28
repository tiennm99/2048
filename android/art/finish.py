"""Turns raw renders into the WebP files of the app: fits, trims and compresses them."""
import io


from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFilter, ImageFont

LIMIT = 300 * 1024


def bounds(image):
    """The box of what is really visible, without the faint fringe of the anti-aliasing."""
    return image.getchannel("A").point(lambda a: 255 if a > 100 else 0).getbbox()


def resize(image, size, box=None):
    """Scales with premultiplied alpha, so that no dark or light fringe appears."""
    return image.convert("RGBa").resize(size, Image.LANCZOS, box=box).convert("RGBA")


def fit_tile(image, size, margin=2, keep_shape=False):
    """Fills the picture up to a margin. keep_shape scales by the width only and centres what is left."""
    width, height = size
    x0, y0, x1, y1 = bounds(image)
    inner = width - 2 * margin
    tall = round(inner * (y1 - y0) / (x1 - x0)) if keep_shape else height - 2 * margin
    # Take a few pixels around the box along, so that the soft edge survives.
    px, py = (x1 - x0) / inner, (y1 - y0) / tall
    top = (height - tall) / 2
    box = (x0 - margin * px, y0 - top * py, x1 + margin * px, y1 + (height - tall - top) * py)
    pad = 200
    wide = Image.new("RGBA", (image.width + 2 * pad, image.height + 2 * pad))
    wide.paste(image, (pad, pad))
    return resize(wide, size, tuple(v + pad for v in box))


def save(image, path, quality=92):
    """Writes the best quality that stays under the limit."""
    while True:
        data = io.BytesIO()
        image.save(data, "WEBP", quality=quality, alpha_quality=100, method=6, exact=False)
        if data.tell() < LIMIT:
            break
        quality -= 4
    with open(path, "wb") as file:
        file.write(data.getvalue())
    return data.tell()


def monochrome(size, font):
    """The launcher block as a flat white shape with its digits cut out."""
    zoom, side = 4, 188
    big = size[0] * zoom
    mask = Image.new("L", (big, big), 0)
    draw = ImageDraw.Draw(mask)
    half, middle = side * zoom / 2, big / 2
    draw.rounded_rectangle((middle - half, middle - half, middle + half, middle + half), 46 * zoom, fill=255)
    for text, tall, x, y in (("2", 147, -24, 16), ("11", 90, 31, -23)):
        face = ImageFont.truetype(str(font), tall * zoom)
        x0, y0, x1, y1 = draw.textbbox((0, 0), text, font=face)
        draw.text((middle + x * zoom - (x0 + x1) / 2, middle + y * zoom - (y0 + y1) / 2), text, font=face, fill=0)
    white = Image.new("RGBA", mask.size, "#FFFFFF")
    white.putalpha(mask.rotate(8, Image.BICUBIC))
    return white.resize(size, Image.LANCZOS)


def home(blocks, size):
    """Night gradient with the blocks as faint, blurred shapes near the edges."""
    ramp = Image.new("RGB", (3, 4))
    for y, row in enumerate((("#2B2260", "#352A74", "#2A2160"), ("#1F194A", "#251D55", "#1E1846"),
                             ("#181338", "#1C163F", "#171235"), ("#130F2A", "#151130", "#120E28"))):
        for x, colour in enumerate(row):
            ramp.putpixel((x, y), ImageColor.getrgb(colour))
    image = ramp.resize(size, Image.BICUBIC).convert("RGBA")
    soft = blocks.convert("RGBa").resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(size[0] / 42)).convert("RGBA")
    soft.putalpha(soft.getchannel("A").point(lambda a: int(a * .27)))
    image.alpha_composite(soft)
    # A little grain keeps the slow gradient free of bands.
    grain = Image.effect_noise(size, 2).convert("RGB")
    return ImageChops.add(image.convert("RGB"), grain, 1, -128)

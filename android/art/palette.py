"""Colours shared by the Blender scenes and the image tools."""

# One entry per step, 2^1 first: colour of the block, ink that reads on it, finish.
#   candy: glossy enamel. gold: polished metal. jewel: deep enamel with a gold inlay.
STEPS = [
    ("#FFEFCB", "dark", "candy"),   # 2 ivory
    ("#FFC46E", "dark", "candy"),   # 4 apricot
    ("#FF8C1C", "dark", "candy"),   # 8 orange
    ("#BA2706", "light", "candy"),  # 16 vermilion
    ("#B81A38", "light", "candy"),  # 32 cherry
    ("#7E1246", "light", "candy"),  # 64 plum
    ("#F770AE", "dark", "candy"),   # 128 pink
    ("#8D36CE", "light", "candy"),  # 256 violet
    ("#4A35B8", "light", "candy"),  # 512 indigo
    ("#39A9F5", "dark", "candy"),   # 1024 sky
    ("#FFC928", "dark", "gold"),    # 2048 gold
    ("#056B42", "light", "jewel"),  # 4096 emerald
    ("#4FE0CC", "dark", "jewel"),   # 8192 aquamarine
    ("#0E2F76", "light", "jewel"),  # 16384 sapphire
    ("#D3C4F7", "dark", "jewel"),   # 32768 opal
    ("#8E0F2C", "light", "jewel"),  # 65536 ruby
    ("#1B1A26", "light", "jewel"),  # 131072 onyx
]
INK = {"dark": "#3A1D2E", "light": "#FFFFFF"}
NIGHT = "#17132E"       # background
NIGHT_GLOW = "#2E2560"  # where the light falls on it
SOCKET = "#37314C"
BOARD = "#2B2452"       # tray the sockets sit in
TRIM = "#FFC54A"


def linear(hex_colour):
    """sRGB hex to linear RGB."""
    parts = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)

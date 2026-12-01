"""Paint snow caps aligned to the iris artwork using Pillow.

The output is a transparent WebP with the bud and foliage in two 384 px tiles.
"""

from math import sin
from pathlib import Path
from random import Random

from PIL import Image, ImageChops, ImageDraw, ImageFilter


ASSETS = Path(__file__).resolve().parents[1] / 'dist' / 'assets'
IRIS_SIZE = 456
SCALE = 2
TILE_SIZE = 384

# Closed contours mark deposits on exposed shoulders and flatter parts of the leaves.
BUD_CAPS = (
    ((213, 167), (216, 157), (222, 150), (229, 148), (235, 152), (238, 160),
     (243, 168), (241, 172), (235, 171), (231, 167), (225, 169), (220, 167), (216, 170)),
    ((208, 220), (214, 214), (222, 211), (228, 212), (234, 217), (243, 220),
     (245, 225), (240, 228), (232, 225), (226, 226), (219, 222), (214, 225)),
)
LEAF_CAPS = (
    ((60, 327), (67, 322), (76, 319), (84, 320), (90, 319), (98, 321),
     (105, 325), (111, 330), (116, 334), (112, 337), (101, 334), (94, 335),
     (85, 331), (77, 332), (70, 329), (64, 330)),
    ((109, 230), (116, 227), (121, 230), (125, 235), (132, 237), (136, 242),
     (132, 247), (127, 245), (121, 244), (117, 239), (112, 237)),
    ((356, 278), (359, 271), (366, 266), (371, 259), (379, 256), (385, 258),
     (385, 263), (377, 267), (374, 273), (366, 278), (361, 280)),
    ((376, 347), (384, 341), (392, 338), (400, 334), (407, 334), (415, 335),
     (416, 338), (408, 342), (401, 342), (394, 346), (387, 346), (380, 350)),
    ((275, 342), (281, 335), (287, 332), (294, 331), (298, 334),
     (293, 339), (287, 339), (282, 344)),
)


def curve(points):
    """Interpolate a closed Catmull–Rom curve through the painted contour."""
    for i, start in enumerate(points):
        previous = points[i - 1]
        end = points[(i + 1) % len(points)]
        following = points[(i + 2) % len(points)]
        for step in range(8):
            t = step / 8
            yield tuple(
                .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t**2
                      + (-a + 3 * b - 3 * c + d) * t**3)
                for a, b, c, d in zip(previous, start, end, following)
            )


def cap_mask(points):
    outline = [(round(x * SCALE), round(y * SCALE)) for x, y in curve(points)]
    left = min(x for x, _ in outline) - 6 * SCALE
    top = min(y for _, y in outline) - 6 * SCALE
    right = max(x for x, _ in outline) + 6 * SCALE
    bottom = max(y for _, y in outline) + 6 * SCALE
    mask = Image.new('L', (right - left, bottom - top))
    ImageDraw.Draw(mask).polygon([(x - left, y - top) for x, y in outline], fill=255)
    return mask.filter(ImageFilter.GaussianBlur(.75 * SCALE)), (left, top)


def shade_cap(mask, rng):
    lit = (208, 222, 234)
    underside = (139, 161, 189)
    image = Image.new('RGBA', mask.size)
    for x in range(mask.width):
        alpha = [mask.getpixel((x, y)) for y in range(mask.height)]
        surface = [y for y, value in enumerate(alpha) if value > 20]
        if not surface:
            continue
        top, bottom = surface[0], surface[-1]
        for y, value in enumerate(alpha):
            if value < 2:
                continue
            depth = (y - top) / max(bottom - top, 1)
            shade = min(1, max(0, (depth - .42) / .60))
            shade = shade * shade * (3 - 2 * shade)
            grain = rng.uniform(-2, 2) + 2 * sin(x * .12 + y * .23)
            rgb = tuple(round(a + (b - a) * shade + grain) for a, b in zip(lit, underside))
            image.putpixel((x, y), (*rgb, value))
    return image


def contact_mattes():
    with Image.open(ASSETS / 'iris-bud.webp') as image:
        bud = image.getchannel('A')
    with Image.open(ASSETS / 'iris-leaves.webp') as image:
        foliage = image.getchannel('A').resize((420, 280), Image.Resampling.LANCZOS)
    leaves = Image.new('L', (IRIS_SIZE, IRIS_SIZE))
    # Match the 92% width and -4% bottom position of .iris-leaves.
    leaves.paste(foliage, (18, 195))
    return bud, leaves


def paint_snow(contours, contact, rng):
    surface_size = (IRIS_SIZE * SCALE,) * 2
    snow = Image.new('RGBA', surface_size)
    shadow = Image.new('RGBA', surface_size)
    for contour in contours:
        mask, offset = cap_mask(contour)
        snow.alpha_composite(shade_cap(mask, rng), offset)
        soft_edge = mask.filter(ImageFilter.GaussianBlur(1.45 * SCALE)).point(lambda value: value * .48)
        cast_shadow = Image.new('RGBA', mask.size, (29, 40, 72))
        cast_shadow.putalpha(soft_edge)
        shadow.alpha_composite(cast_shadow, (offset[0] + SCALE, offset[1] + 2 * SCALE))
    matte = contact.resize(surface_size, Image.Resampling.LANCZOS)
    shadow.putalpha(ImageChops.multiply(shadow.getchannel('A'), matte))
    return Image.alpha_composite(shadow, snow).resize((TILE_SIZE,) * 2, Image.Resampling.LANCZOS)


def main():
    rng = Random(17)
    bud, leaves = contact_mattes()
    atlas = Image.new('RGBA', (TILE_SIZE * 2, TILE_SIZE))
    atlas.paste(paint_snow(BUD_CAPS, bud, rng), (0, 0))
    atlas.paste(paint_snow(LEAF_CAPS, leaves, rng), (TILE_SIZE, 0))
    path = ASSETS / 'iris-weather.webp'
    atlas.save(path, format='WEBP', quality=86, alpha_quality=90, method=6)
    print(f'{path.name}: {path.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()

"""Draw aligned rain and snow overlays for the existing iris artwork.

Run with Python and Pillow. The four 384 px tiles form one transparent WebP.
"""

from math import ceil, hypot
from pathlib import Path
from random import Random

from PIL import Image, ImageChops, ImageDraw, ImageFilter


ASSETS = Path(__file__).resolve().parents[1] / 'dist' / 'assets'
IRIS_SIZE = 456
SCALE = 2
TILE_SIZE = 384

# Points trace the upward-facing ridges of the bud and the outer leaves.
BUD_SNOW = (
    (3.5, [(207, 191), (215, 176), (222, 162), (227, 154), (231, 160), (236, 171)]),
    (2.1, [(243, 181), (249, 188), (254, 195), (259, 199)]),
    (1.8, [(216, 219), (223, 221), (230, 224), (238, 227), (246, 232)]),
)
LEAF_SNOW = (
    (3.8, [(91, 203), (101, 210), (114, 223), (127, 236), (134, 242)]),
    (3.6, [(137, 240), (144, 250), (156, 264), (165, 276)]),
    (2.8, [(163, 283), (170, 297), (182, 308), (188, 320)]),
    (3.2, [(62, 326), (78, 325), (90, 327), (103, 332), (110, 337)]),
    (2.3, [(115, 339), (124, 343), (138, 352)]),
    (3.8, [(406, 233), (395, 237), (384, 244), (374, 251), (368, 258)]),
    (3.4, [(363, 264), (355, 273), (344, 284), (339, 294)]),
    (2.8, [(325, 310), (319, 318), (310, 327)]),
    (2.6, [(412, 339), (400, 341), (385, 344), (372, 350)]),
    (2.3, [(360, 354), (348, 358), (337, 365)]),
    (1.9, [(237, 387), (239, 397), (240, 406)]),
)
BUD_RAIN = [
    (217, 173), (228, 191), (204, 218), (245, 210), (253, 227),
    (219, 244), (190, 251), (257, 253), (275, 269), (233, 272),
    (203, 285), (266, 301), (221, 318), (242, 330), (209, 340),
    (232, 352), (225, 365),
]
LEAF_RAIN = [
    (99, 215), (107, 223), (124, 242), (139, 257), (147, 274),
    (165, 303), (187, 331), (206, 361), (58, 329), (81, 334),
    (105, 341), (133, 358), (172, 382), (389, 244), (379, 260),
    (360, 273), (349, 291), (328, 323), (308, 349), (284, 369),
    (399, 344), (382, 351), (351, 369), (327, 382), (241, 401),
]


def blank():
    return Image.new('RGBA', (IRIS_SIZE * SCALE,) * 2)


def ellipse(draw, x, y, rx, ry, color):
    draw.ellipse(tuple(round(v * SCALE) for v in (x - rx, y - ry, x + rx, y + ry)), fill=color)


def ridge_points(points):
    for (x, y), (end_x, end_y) in zip(points, points[1:]):
        steps = max(1, ceil(hypot(end_x - x, end_y - y) / 2.4))
        for step in range(steps):
            yield x + (end_x - x) * step / steps, y + (end_y - y) * step / steps


def paint_snow(ridges, rng):
    shadow, snow, crystals = blank(), blank(), blank()
    shadow_pen, snow_pen, crystal_pen = map(ImageDraw.Draw, (shadow, snow, crystals))
    for width, points in ridges:
        for x, y in ridge_points(points):
            x += rng.uniform(-.9, .9)
            y += rng.uniform(-1.25, 1.25)
            size = width * rng.uniform(.55, 1.25)
            ellipse(shadow_pen, x + .6, y + 2, size * 1.12, size, (49, 77, 119, 128))
            ellipse(snow_pen, x, y, size, size * rng.uniform(.56, 1.01), (221, 237, 252, rng.randint(168, 232)))
            for _ in range(2):
                crystal = rng.uniform(.45, 1.65)
                ellipse(crystal_pen, x + rng.uniform(-1.45, 1.45) * width,
                        y + rng.uniform(-1.15, 1.45) * width, crystal, crystal * .7,
                        (245, 251, 255, rng.randint(95, 240)))
    result = Image.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(1.7 * SCALE)), snow)
    return Image.alpha_composite(result, crystals)


def paint_rain(points, rng):
    water = blank()
    pen = ImageDraw.Draw(water)
    for index, (x, y) in enumerate(points):
        radius = rng.uniform(1.2, 2.5) if index % 6 else rng.uniform(2.6, 3.9)
        length = radius * rng.uniform(1.05, 1.65)
        ellipse(pen, x + .5, y + 1, radius + .5, length + .6, (15, 43, 65, 130))
        ellipse(pen, x, y, radius, length, (124, 178, 206, 101))
        ellipse(pen, x + .25, y + .12, radius * .72, length * .7, (40, 68, 89, 69))
        ellipse(pen, x + .3, y + length * .48, radius * .48, radius * .28, (181, 215, 229, 148))
        ellipse(pen, x - radius * .36, y - length * .39, radius * .51, radius * .34, (237, 250, 255, 212))
    return water


def mattes():
    with Image.open(ASSETS / 'iris-bud.webp') as image:
        bud = image.getchannel('A')
    with Image.open(ASSETS / 'iris-leaves.webp') as image:
        foliage = image.getchannel('A').resize((420, 280), Image.Resampling.LANCZOS)
    leaves = Image.new('L', (IRIS_SIZE, IRIS_SIZE))
    leaves.paste(foliage, (18, 195))
    return bud, leaves


def tile(layer, matte, snow=False):
    if snow:
        matte = matte.filter(ImageFilter.MaxFilter(7))
    matte = matte.resize(layer.size, Image.Resampling.LANCZOS)
    layer.putalpha(ImageChops.multiply(layer.getchannel('A'), matte))
    return layer.resize((TILE_SIZE, TILE_SIZE), Image.Resampling.LANCZOS)


def main():
    rng = Random(17)
    bud, leaves = mattes()
    tiles = (
        tile(paint_rain(BUD_RAIN, rng), bud),
        tile(paint_rain(LEAF_RAIN, rng), leaves),
        tile(paint_snow(BUD_SNOW, rng), bud, snow=True),
        tile(paint_snow(LEAF_SNOW, rng), leaves, snow=True),
    )
    atlas = Image.new('RGBA', (TILE_SIZE * 2, TILE_SIZE * 2))
    for index, surface in enumerate(tiles):
        atlas.paste(surface, (index % 2 * TILE_SIZE, index // 2 * TILE_SIZE))
    path = ASSETS / 'iris-weather.webp'
    atlas.save(path, format='WEBP', quality=82, alpha_quality=86, method=6)
    print(f'{path.name}: {path.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()

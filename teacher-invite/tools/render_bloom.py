"""Render transparent iris sprite sheets from three registered source poses.

Run with Python, Pillow, NumPy and SciPy. The browser only loads the finished WebP.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import distance_transform_edt, map_coordinates


ASSETS = Path(__file__).resolve().parents[1] / 'dist' / 'assets'
SOURCE_SIZE = 456
COLUMNS = 6
FRAME_COUNT = 36

# Corresponding tips, edges and throats of the petals, followed by the flower base.
# Coordinates are in the original 456 px square for bud, half-open and full bloom.
LANDMARKS = np.array([
    [(227, 154), (234, 105), (204, 36)],
    [(207, 174), (205, 126), (153, 54)],
    [(191, 202), (164, 159), (107, 111)],
    [(181, 231), (147, 214), (137, 191)],
    [(242, 175), (257, 124), (286, 52)],
    [(256, 199), (289, 162), (340, 103)],
    [(274, 229), (304, 220), (308, 192)],
    [(174, 252), (118, 246), (84, 197)],
    [(170, 279), (87, 295), (29, 268)],
    [(177, 308), (73, 343), (38, 347)],
    [(193, 330), (99, 356), (74, 402)],
    [(211, 347), (157, 347), (154, 414)],
    [(280, 252), (337, 246), (365, 207)],
    [(287, 280), (369, 304), (412, 253)],
    [(280, 313), (382, 360), (421, 314)],
    [(264, 337), (364, 369), (376, 396)],
    [(244, 353), (304, 357), (314, 415)],
    [(224, 212), (233, 195), (228, 181)],
    [(200, 299), (166, 300), (165, 293)],
    [(255, 299), (297, 304), (291, 294)],
    [(205, 249), (198, 232), (187, 211)],
    [(244, 250), (263, 236), (274, 225)],
    [(228, 278), (230, 269), (228, 254)],
    [(229, 321), (230, 320), (229, 301)],
    [(228, 371), (231, 371), (224, 340)],
], dtype=float).transpose(1, 0, 2) / (SOURCE_SIZE - 1)

# Keep the edges of the transparent square fixed while the petals change shape.
BOUNDARY = np.array([(x, y) for x in (0, .5, 1) for y in (0, .5, 1) if (x, y) != (.5, .5)])


def load_pose(name):
    with Image.open(ASSETS / f'iris-{name}.webp') as source:
        rgba = np.array(source.convert('RGBA'), dtype=np.float32) / 255
    alpha = rgba[:, :, 3:]
    rgba[:, :, :3] *= alpha
    return rgba


def sample_pose(pose, points, shape, target_grid, grid_shape):
    anchors = np.vstack((shape, BOUNDARY))
    offsets = np.vstack((points - shape, np.zeros_like(BOUNDARY)))
    deform = RBFInterpolator(anchors, offsets, kernel='thin_plate_spline', smoothing=.0001)
    field = deform(target_grid).reshape(*grid_shape, 2)

    # Applying a smooth, coarse displacement field avoids solving a warp per pixel.
    yy, xx = np.indices(pose.shape[:2], dtype=float)
    scale = (grid_shape[0] - 1) / (SOURCE_SIZE - 1)
    dx = map_coordinates(field[:, :, 0], [yy * scale, xx * scale], order=1)
    dy = map_coordinates(field[:, :, 1], [yy * scale, xx * scale], order=1)
    coords = [yy + dy * (SOURCE_SIZE - 1), xx + dx * (SOURCE_SIZE - 1)]
    return np.stack([map_coordinates(channel, coords, order=1) for channel in pose.transpose(2, 0, 1)], axis=-1)


def distance_from_edge(pose):
    alpha = pose[:, :, 3]
    inside = alpha >= .5
    return distance_transform_edt(inside) - distance_transform_edt(~inside) + alpha - .5


def to_image(premultiplied, coverage):
    alpha = premultiplied[:, :, 3:]
    rgb = np.divide(premultiplied[:, :, :3], alpha, out=np.zeros_like(premultiplied[:, :, :3]), where=alpha > .001)
    rgba = np.concatenate((rgb, coverage[:, :, None]), axis=-1)
    return Image.fromarray(np.uint8(np.rint(np.clip(rgba, 0, 1) * 255)))


def render_frames():
    poses = [load_pose(name) for name in ('bud', 'opening', 'bloom')]
    grid_shape = (57, 57)
    axis = np.linspace(0, 1, grid_shape[0])
    grid_x, grid_y = np.meshgrid(axis, axis)
    target_grid = np.column_stack((grid_x.ravel(), grid_y.ravel()))
    for frame in range(FRAME_COUNT):
        elapsed = frame / (FRAME_COUNT - 1)
        progress = elapsed * elapsed * (3 - 2 * elapsed)
        segment = int(progress >= .46)
        amount = progress / .46 if segment == 0 else (progress - .46) / .54
        first, second = LANDMARKS[segment:segment + 2]
        shape = first + (second - first) * amount
        a = sample_pose(poses[segment], first, shape, target_grid, grid_shape)
        b = sample_pose(poses[segment + 1], second, shape, target_grid, grid_shape)
        blend = amount * amount * (3 - 2 * amount)
        # Interpolate the edge itself so overlapping poses cannot leave translucent petals.
        edge_a, edge_b = distance_from_edge(a), distance_from_edge(b)
        coverage = np.clip(.5 + .75 * (edge_a + (edge_b - edge_a) * amount), 0, 1)
        yield to_image(a + (b - a) * blend, coverage)


def main():
    frames = list(render_frames())
    rows = (FRAME_COUNT + COLUMNS - 1) // COLUMNS
    for suffix, size, quality, alpha_quality in (('', 328, 78, 80), ('-mobile', 176, 68, 65)):
        sheet = Image.new('RGBA', (COLUMNS * size, rows * size))
        for index, frame in enumerate(frames):
            resized = frame.resize((size, size), Image.Resampling.LANCZOS)
            sheet.paste(resized, ((index % COLUMNS) * size, (index // COLUMNS) * size))
        path = ASSETS / f'iris-bloom-frames{suffix}.webp'
        sheet.save(path, format='WEBP', quality=quality, alpha_quality=alpha_quality, method=6)
        print(f'{path.name}: {len(frames)} frames, {path.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()

"""Generate smaller browser variants from the invitation's existing artwork."""

from pathlib import Path

from PIL import Image


ASSETS = Path(__file__).resolve().parents[1] / 'dist' / 'assets'

for source in sorted(ASSETS.glob('season-*.webp')):
    with Image.open(source) as plate:
        output = source.with_suffix('.avif')
        plate.convert('RGB').save(output, quality=47, speed=6)
        print(f'{output.name}: {output.stat().st_size:,} bytes')

with Image.open(ASSETS / 'handbook-brush-complete.webp') as picture:
    brush = picture.convert('RGBA')
    brush.thumbnail((360, 360), Image.Resampling.LANCZOS)
    output = ASSETS / 'handbook-brush-mobile.webp'
    brush.save(output, quality=74, alpha_quality=87, method=6)
    print(f'{output.name}: {output.stat().st_size:,} bytes')

with Image.open(ASSETS / 'paper-grain.png') as grain:
    output = ASSETS / 'paper-grain.avif'
    grain.convert('RGBA').save(output, quality=55, speed=6)
    print(f'{output.name}: {output.stat().st_size:,} bytes')

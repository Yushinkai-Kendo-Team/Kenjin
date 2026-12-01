"""Draw and interpolate two ink kendoka for the invitation footer."""

from dataclasses import dataclass, replace
from math import cos, radians, sin
from pathlib import Path


ASSETS = Path(__file__).resolve().parents[1] / 'preview' / 'assets'
WIDTH, HEIGHT = 600, 252
GROUND = 207
ACT_DURATION = 2.65
TIMING = (0, .15, .29, .43, .53, .68, .84, 1)
EASING = ('0.35 0 0.65 1', '0.4 0 0.7 1', '0.33 0.15 0.72 0.95',
          '0.2 0.56 0.43 1', '0.25 0 0.45 1', '0.31 0 0.5 1', '0.35 0 0.65 1')


@dataclass(frozen=True)
class Pose:
    x: float = 158
    hip: float = 131
    tilt: float = 1
    front: float = 24
    back: float = -31
    hand: float = 38
    lift: float = 7
    arc: float = -24
    front_rise: float = 0
    rear_rise: float = 0


# Each row is a distinct silhouette, with rounded in-betweens supplied by the SVG.
REST = Pose()
PARTNER = replace(REST, arc=-20, back=-28, hand=36)
ACTS = (
    ('Chisai Men', (
        (REST, PARTNER),
        (replace(REST, x=161, hip=133, tilt=3, arc=-33), replace(PARTNER, hip=130, tilt=-2)),
        (Pose(172, 129, 6, 28, -39, 41, -20, -61, front_rise=6), Pose(163, 132, 1, 25, -33, 40, -8, -34)),
        (Pose(202, 125, 10, 34, -46, 55, -40, -16, rear_rise=3), Pose(155, 130, -4, 24, -35, 41, -12, -61)),
        (Pose(206, 130, 11, 37, -43, 55, -33, 5), Pose(148, 132, -7, 23, -40, 37, -10, -48)),
        (Pose(192, 133, 5, 29, -33, 43, -4, -14, rear_rise=4), Pose(151, 132, -4, 22, -30, 36, 1, -24)),
        (replace(REST, x=164, hip=132), replace(PARTNER, x=156, tilt=-1)),
    ), 'M255 55Q293 29 341 60 M274 54Q307 40 340 61'),
    ('Chisai Kote', (
        (REST, PARTNER),
        (replace(REST, x=160, hip=134, hand=40, arc=-29), replace(PARTNER, hip=130, lift=1)),
        (Pose(170, 133, 5, 30, -38, 45, -4, -47, front_rise=4), Pose(167, 132, 3, 26, -37, 43, 2, -12)),
        (Pose(197, 134, 10, 36, -43, 58, 6, -10, rear_rise=3), Pose(162, 129, -2, 23, -36, 33, 3, -55)),
        (Pose(201, 137, 9, 37, -39, 55, 11, 9), Pose(155, 130, -5, 23, -38, 30, 0, -42)),
        (Pose(185, 134, 3, 30, -33, 44, 7, -16), Pose(154, 133, -3, 22, -32, 35, 5, -24)),
        (replace(REST, x=163, hip=132), replace(PARTNER, x=156, hip=132)),
    ), 'M273 112Q311 107 343 144 M288 122Q314 122 338 144'),
    ('Kaeshi Dō', (
        (REST, PARTNER),
        (replace(REST, hip=134, arc=-42), replace(PARTNER, x=170, hip=129, arc=-37)),
        (Pose(167, 128, 1, 26, -33, 31, -37, -64), Pose(190, 125, 9, 36, -40, 45, -36, -19)),
        (Pose(188, 127, 5, 32, -42, 41, -23, -30, front_rise=5), Pose(180, 130, 0, 29, -43, 43, -15, -59, rear_rise=4)),
        (Pose(207, 133, 10, 38, -44, 46, -1, 19, rear_rise=3), Pose(162, 132, -7, 26, -44, 37, -3, -50)),
        (Pose(185, 135, 4, 33, -32, 43, 12, 17), Pose(153, 134, -4, 23, -32, 35, 9, -30)),
        (replace(REST, x=161, hip=132), replace(PARTNER, x=155, hip=132)),
    ), 'M244 80Q300 88 332 149Q347 173 363 171 M254 93Q300 105 327 151'),
    ('Tsuki', (
        (REST, PARTNER),
        (replace(REST, x=161, hip=134, hand=33, lift=0, arc=-19), replace(PARTNER, hip=130, tilt=-2)),
        (Pose(172, 129, 6, 30, -38, 43, -10, -14, front_rise=5), Pose(159, 130, -4, 25, -37, 35, 2, -40)),
        (Pose(193, 127, 10, 36, -43, 58, -11, -5, rear_rise=3), Pose(150, 131, -8, 25, -42, 37, 3, -51)),
        (Pose(195, 130, 9, 37, -38, 56, -10, -4), Pose(147, 132, -7, 22, -41, 36, 5, -38)),
        (Pose(180, 133, 5, 29, -33, 42, 3, -20), Pose(152, 132, -3, 24, -35, 36, 6, -28)),
        (replace(REST, x=161, hip=132), replace(PARTNER, x=156, hip=132)),
    ), 'M257 100Q301 96 352 99 M276 108Q312 104 345 105'),
)

RIGHT_LEADS = (1, 3)
FRAMES = tuple(pair[::-1] if index in RIGHT_LEADS else pair
               for index, (_, pairs, _) in enumerate(ACTS) for pair in pairs) + ((REST, PARTNER),)
KEY_TIMES = tuple((index + time) / len(ACTS) for index in range(len(ACTS)) for time in TIMING[:-1]) + (1,)
DURATION = f'{len(ACTS) * ACT_DURATION:g}s'


def n(value):
    return f'{value:.2f}'.rstrip('0').rstrip('.')


def point(x, y):
    return f'{n(x)} {n(y)}'


def animate(attribute, values, enabled, transform_type=''):
    if not enabled:
        return ''
    times = ';'.join(map(n, KEY_TIMES))
    splines = ';'.join(EASING * len(ACTS))
    element = 'animateTransform' if transform_type else 'animate'
    transform = f' type="{transform_type}"' if transform_type else ''
    return (f'<{element} attributeName="{attribute}"{transform} dur="{DURATION}" repeatCount="indefinite" '
            f'values="{";".join(values)}" keyTimes="{times}" calcMode="spline" keySplines="{splines}"/>')


def ink_paths(poses, animated, shape, style=''):
    values = [shape(pose) for pose in poses]
    return f'<path class="{style}" d="{values[0]}">{animate("d", values, animated)}</path>'


def brush_paths(poses, animated, paths):
    return '\n'.join(ink_paths(poses, animated, shape, style) for style, shape in paths)


def helmet(poses, animated):
    places = [point(pose.x + pose.tilt + 3, pose.hip - 65) for pose in poses]
    movement = animate('transform', places, animated, 'translate')
    return f'''<g transform="translate({places[0]})">
{movement}
<path class="shade" d="M-10-15Q-21-7-21 13L-18 31Q-11 30-5 20L2 11Z"/>
<path class="cloth" d="M-20-9Q-23-23-12-32Q1-41 16-30Q26-24 24-10L20 1Q17 8 9 12Q4 18 8 23L-5 24Q-9 12-14 7Q-20 3-20-9Z"/>
<path class="shade" d="M-22-11Q-18-6-13-9Q-15 12-20 27L-26 24Q-20 8-22-11Z"/>
<path class="line" d="M-19-20Q-12-24-9-35M-19-15Q-12-18-9-21M-19 5Q-18 15-23 23M-8 8Q-7 15-3 19"/>
<path class="visage" d="M-7-24Q2-36 15-29Q24-24 22-12Q21 1 12 5Q3 5-6-4Q-12-9-7-24Z"/>
<path class="grid" d="M-7-23Q8-20 19-25M-8-19Q8-17 22-20M-8-15Q8-13 22-16M-8-11Q6-9 21-12M-6-7Q7-5 20-8M-2-3Q8-1 17-3M9-31Q12-15 9 3"/>
<path class="plate" d="M3 5Q10 8 16 4L13 16Q9 19 4 16Z"/>
<path class="line" d="M5 10q4 2 8-1M-15-26l3-2m-5 7 2-1m-3 8 2-1"/>
</g>'''


def actor(poses, animated, mirrored):
    def X(pose, offset=0):
        return pose.x + offset

    def H(pose, offset=0):
        return point(pose.x, pose.hip + offset)

    def torso(pose, dx, dy):
        return point(pose.x + pose.tilt + dx, pose.hip + dy)

    def hip(pose, dx, dy):
        return point(pose.x + dx, pose.hip + dy)

    def foot(pose, offset, rise=0, rear=False):
        stride = pose.back if rear else pose.front
        step = pose.rear_rise if rear else pose.front_rise
        return point(pose.x + stride + offset, GROUND - rise - step)

    def grip(pose, offset=0, edge=0):
        angle = radians(pose.arc)
        x = X(pose, pose.hand) + offset * cos(angle) - edge * sin(angle)
        y = pose.hip + pose.lift + offset * sin(angle) + edge * cos(angle)
        return point(x, y)

    lower = (
        ('shade', lambda p: f'M{foot(p,-5,8,True)}Q{foot(p,-7,3,True)} {foot(p,-4,0,True)}Q{foot(p,2,-1,True)} {foot(p,12,1,True)}L{foot(p,13,4,True)}L{foot(p,4,8,True)}Z'),
        ('cloth', lambda p: f'M{foot(p,-4,8)}Q{foot(p,-7,1)} {foot(p,-2,0)}Q{foot(p,7,-1)} {foot(p,15,1)}Q{foot(p,17,3)} {foot(p,13,5)}L{foot(p,4,9)}Z'),
        ('cloth', lambda p: f'M{hip(p,-19,-8)}Q{H(p,-12)} {hip(p,17,-7)}C{hip(p,18,22)} {foot(p,6,21)} {foot(p,12,3)}Q{foot(p,3,0)} {foot(p,-5,4)}Q{hip(p,8,65)} {hip(p,1,65)}Q{hip(p,-6,70)} {foot(p,10,3,True)}Q{foot(p,-4,-1,True)} {foot(p,-11,6,True)}C{foot(p,0,25,True)} {hip(p,-20,25)} {hip(p,-19,-8)}Z'),
        ('wash', lambda p: f'M{hip(p,-14,5)}Q{hip(p,-9,44)} {foot(p,0,7,True)}Q{foot(p,12,3,True)} {hip(p,1,65)}Q{hip(p,-4,32)} {hip(p,-3,3)}Z'),
        ('wash', lambda p: f'M{hip(p,10,7)}Q{hip(p,15,29)} {foot(p,1,7)}L{foot(p,9,5)}Q{foot(p,0,30)} {hip(p,14,4)}Z'),
        ('line', lambda p: f'M{hip(p,-12,9)}Q{hip(p,-14,39)} {foot(p,-4,8,True)}M{hip(p,-4,13)}Q{hip(p,-5,44)} {hip(p,-8,64)}M{hip(p,5,14)}Q{hip(p,9,44)} {foot(p,-3,7)}M{hip(p,13,10)}Q{hip(p,16,39)} {foot(p,5,7)}'),
        ('dry', lambda p: f'M{foot(p,-8,8,True)}Q{foot(p,-1,2,True)} {foot(p,5,4,True)}M{foot(p,1,5)}L{foot(p,8,4)}M{hip(p,-16,26)}L{hip(p,-17,34)}M{hip(p,14,28)}L{hip(p,17,36)}'),
    )
    body = (
        ('cloth', lambda p: f'M{torso(p,-12,-57)}Q{torso(p,-22,-53)} {torso(p,-24,-44)}Q{torso(p,-19,-23)} {hip(p,-21,-6)}Q{H(p,0)} {hip(p,19,-7)}Q{torso(p,22,-32)} {torso(p,16,-47)}Q{torso(p,9,-59)} {torso(p,-12,-57)}Z'),
        ('wash', lambda p: f'M{torso(p,-21,-43)}Q{torso(p,-18,-27)} {hip(p,-17,-8)}L{hip(p,-9,-5)}Q{torso(p,-10,-26)} {torso(p,-13,-45)}Z'),
        ('line', lambda p: f'M{torso(p,-10,-55)}L{torso(p,4,-39)}L{torso(p,13,-53)}M{torso(p,-15,-46)}l6 14m-13 1 4 10m16-32 6 8'),
        ('plate', lambda p: f'M{torso(p,-11,-36)}Q{torso(p,2,-31)} {torso(p,15,-40)}Q{torso(p,20,-27)} {hip(p,17,-10)}Q{H(p,-3)} {hip(p,-16,-9)}Q{torso(p,-17,-24)} {torso(p,-11,-36)}Z'),
        ('line', lambda p: f'M{torso(p,-13,-28)}Q{torso(p,0,-23)} {torso(p,16,-31)}M{hip(p,-15,-12)}Q{H(p,-7)} {hip(p,16,-13)}'),
        ('shade', lambda p: f'M{hip(p,-20,-9)}Q{H(p,-4)} {hip(p,19,-9)}L{hip(p,18,4)}Q{H(p,9)} {hip(p,-19,4)}Z'),
        ('cloth', lambda p: f'M{hip(p,-16,3)}Q{hip(p,-8,6)} {hip(p,-4,6)}L{hip(p,-7,26)}Q{hip(p,-14,29)} {hip(p,-23,25)}ZM{hip(p,4,7)}L{hip(p,16,3)}Q{hip(p,20,15)} {hip(p,23,24)}Q{hip(p,14,29)} {hip(p,8,27)}Z'),
        ('plate', lambda p: f'M{hip(p,-6,7)}Q{H(p,10)} {hip(p,6,6)}L{hip(p,8,30)}Q{H(p,34)} {hip(p,-8,30)}Z'),
        ('line', lambda p: f'M{hip(p,-3,15)}l6-1m-5 5 4-1m-3 5 3-1M{hip(p,-17,19)}l-2 3m35-4 2 3'),
    )
    far_arm = (
        ('shade', lambda p: f'M{torso(p,12,-51)}Q{torso(p,23,-48)} {torso(p,28,-35)}Q{grip(p,-12,-5)} {grip(p,-10,-4)}L{grip(p,-9,6)}Q{torso(p,27,-15)} {torso(p,18,-19)}Q{torso(p,12,-29)} {torso(p,9,-41)}Z'),
    )
    shinai = (
        ('bamboo', lambda p: f'M{grip(p,-23)}L{grip(p,94)}'),
        ('slat', lambda p: f'M{grip(p,12,-.65)}L{grip(p,91,-.65)}'),
        ('binding', lambda p: f'M{grip(p,-23)}L{grip(p,5)}M{grip(p,89)}L{grip(p,94)}'),
        ('line', lambda p: f'M{grip(p,13,-2)}L{grip(p,13,2)}M{grip(p,69,-1.8)}L{grip(p,69,1.8)}'),
    )
    near_arm = (
        ('cloth', lambda p: f'M{torso(p,-8,-50)}Q{torso(p,5,-48)} {torso(p,10,-38)}Q{grip(p,0,-11)} {grip(p,1,-6)}L{grip(p,0,4)}Q{torso(p,19,-3)} {torso(p,5,-13)}Q{torso(p,-7,-27)} {torso(p,-10,-35)}Z'),
        ('line', lambda p: f'M{torso(p,-4,-36)}Q{torso(p,5,-31)} {torso(p,5,-23)}M{torso(p,7,-22)}Q{grip(p,-10,4)} {grip(p,-3,4)}'),
        ('plate', lambda p: f'M{grip(p,-19,-2)}Q{grip(p,-17,-8)} {grip(p,-11,-7)}L{grip(p,-7,-3)}L{grip(p,-8,5)}Q{grip(p,-14,8)} {grip(p,-19,4)}Z'),
        ('plate', lambda p: f'M{grip(p,-6,-3)}Q{grip(p,-3,-10)} {grip(p,4,-8)}Q{grip(p,8,-5)} {grip(p,8,2)}Q{grip(p,5,7)} {grip(p,0,6)}L{grip(p,-5,4)}Z'),
        ('line', lambda p: f'M{grip(p,2,-6)}L{grip(p,3,-2)}M{grip(p,-14,-5)}L{grip(p,-13,-1)}'),
        ('guard', lambda p: f'M{grip(p,11,-5.6)}Q{grip(p,13,0)} {grip(p,11,5.6)}'),
    )
    style = 'partner' if mirrored else 'kendoka'
    transform = f' transform="translate({WIDTH} 0) scale(-1 1)"' if mirrored else ''
    sections = (brush_paths(poses, animated, lower), brush_paths(poses, animated, body),
                brush_paths(poses, animated, far_arm), helmet(poses, animated),
                brush_paths(poses, animated, shinai), brush_paths(poses, animated, near_arm))
    return f'<g class="{style}"{transform}>\n' + '\n'.join(sections) + '\n</g>'


def motion_marks(index, path):
    starts_at = index * ACT_DURATION
    mirror = f' transform="translate({WIDTH} 0) scale(-1 1)"' if index in RIGHT_LEADS else ''
    return (f'<path class="motion" opacity="0" d="{path}"{mirror}><animate attributeName="opacity" '
            f'values="0;0;.77;.35;0;0" keyTimes="0;{(starts_at+.73)/(len(ACTS)*ACT_DURATION):.4f};'
            f'{(starts_at+1.17)/(len(ACTS)*ACT_DURATION):.4f};{(starts_at+1.38)/(len(ACTS)*ACT_DURATION):.4f};'
            f'{(starts_at+1.65)/(len(ACTS)*ACT_DURATION):.4f};1" dur="{DURATION}" repeatCount="indefinite"/></path>')


STYLES = '''
  .kendoka { --ink:#805094; --soft:#bea1c7; --wash:#ab7cb850; --shade:#d3b6d8; --paper:#f8eff5; }
  .partner { --ink:#70609a; --soft:#b2a8ce; --wash:#9e8bbb53; --shade:#c7bedb; --paper:#f2edf5; }
  path { stroke-linecap:round; stroke-linejoin:round; }
  .cloth, .shade, .plate, .visage { stroke:var(--ink); stroke-width:1.6; }
  .cloth, .visage { fill:var(--paper); }
  .shade { fill:var(--shade); }
  .plate { fill:var(--soft); }
  .visage { fill:#f6edf2; stroke-width:1.8; }
  .wash { fill:var(--wash); }
  .line, .dry, .grid, .bamboo, .slat, .binding, .guard, .motion { fill:none; stroke:var(--ink); }
  .line { stroke-width:.95; opacity:.83; }
  .dry { stroke-width:.64; opacity:.66; }
  .grid { stroke-width:1.14; }
  .bamboo { stroke:#996e9d; stroke-width:3.1; }
  .slat { stroke:#f9e7cb; stroke-width:.76; opacity:.88; }
  .binding { stroke-width:3.55; }
  .guard { stroke-width:2; }
  .motion { stroke:#b181b2; stroke-width:2; }
  text { fill:#623d70; font:600 20px Georgia,serif; letter-spacing:1px; }
'''


PAPER_MARKS = '''
<g fill="none" stroke="#a581b2" stroke-linecap="round">
  <path d="M69 213C155 206 394 213 528 210M93 216q75-2 139-1m133 3q80-3 128-2" opacity=".26"/>
  <path d="M110 205q35-3 99-2m185 3q40-2 90-1" opacity=".23" stroke-width="2"/>
  <path d="M38 154q9-13 19-10-6 9-19 10m478-65q-5-11-15-10 2 8 15 10m-24 71q5-14 18-13-6 10-18 13" opacity=".36"/>
</g>
<g fill="#be94c3" opacity=".41">
  <path d="M38 154q13-11 19-10-2 6-19 10m478-65q-5-8-15-10 3 6 15 10m-24 71q6-12 18-13-3 7-18 13"/>
</g>
<g fill="#895791" opacity=".36"><circle cx="69" cy="172" r="1.3"/><circle cx="532" cy="110" r="1"/><circle cx="480" cy="54" r=".9"/></g>
'''


def captions(animated):
    acts = ACTS if animated else ACTS[:1]
    labels = []
    for index, (name, _, _) in enumerate(acts):
        opacity = int(index == 0)
        values = ';'.join(str(int(current == index)) for current in (0, 1, 2, 3, 0))
        change = (f'<animate attributeName="opacity" calcMode="discrete" values="{values}" '
                  f'keyTimes="0;.25;.5;.75;1" dur="{DURATION}" repeatCount="indefinite"/>') if animated else ''
        labels.append(f'<text x="300" y="240" text-anchor="middle" opacity="{opacity}">{change}{name}</text>')
    return '\n'.join(labels)


def draw(animated):
    frames = FRAMES if animated else ((REST, PARTNER),)
    artwork = '\n'.join(actor(tuple(pair[index] for pair in frames), animated, index == 1) for index in (0, 1))
    accents = '\n'.join(motion_marks(index, stroke) for index, (_, _, stroke) in enumerate(ACTS)) if animated else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}">\n'
            f'<style>{STYLES}</style>\n{PAPER_MARKS}\n{accents}\n{artwork}\n{captions(animated)}\n</svg>\n')


if __name__ == '__main__':
    ASSETS.mkdir(parents=True, exist_ok=True)
    for filename, animated in (('kendo-sketch-loop.svg', True), ('kendo-sketch-still.svg', False)):
        output = ASSETS / filename
        output.write_text(draw(animated), encoding='utf-8', newline='\n')
        print(f'{filename}: {output.stat().st_size:,} bytes')

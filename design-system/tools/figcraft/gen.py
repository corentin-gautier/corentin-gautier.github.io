"""Builds a FigCraft script from the page extractions: a design system page, then the portfolio at 1440 and 390.

Run through build.sh, which extracts the pages first. Usage: gen.py <work folder>."""
import json
import math
import sys
from pathlib import Path

import numpy as np
from svgpathtools import parse_path

HERE = Path(__file__).parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE
REPO = Path('/Users/corentin/Projects/corentin-gautier.github.io')

TOKENS = {  # colour variables, as in ds.css
    'bg': '#111110', 'band': '#1a1a18', 'fg': '#f0efe9', 'muted': '#96958d',
    'line': '#2a2a27', 'line-strong': '#3d3d38', 'accent': '#c8f031', 'on-accent': '#111110',
}
BY_HEX = {}
for name, hexa in TOKENS.items():
    BY_HEX.setdefault(hexa, name)

TEXT_STYLES = {  # name: (family, weight, italic, size, line height px, letter spacing px, upper)
    'Display': ('SF Pro', 700, False, 112, 104.16, -6.16, False),
    'Title': ('SF Pro', 650, False, 40, 42, -1.6, False),
    'Section title': ('Iowan Old Style', 400, True, 40, 44, -0.4, False),
    'Card title': ('SF Pro', 650, False, 28, 32.2, -0.98, False),
    'Subtitle': ('Iowan Old Style', 400, True, 28, 33.6, 0, False),
    'Body': ('SF Pro', 400, False, 17, 26.35, 0, False),
    'Small': ('SF Pro', 400, False, 15, 23.25, 0, False),
    'Tag': ('Menlo', 400, False, 12, 18, 0.24, False),
    'Chip': ('Menlo', 500, False, 11, 11, 0.88, True),
    'Button': ('SF Pro', 650, False, 15, 15, 0, False),
    'Mark': ('SF Pro', 300, False, 112, 104.16, -6.16, False),
}
ROLE_STYLE = {'display': 'Display', 'title': 'Title', 'section-title': 'Section title', 'card': 'Card title', 'subtitle': 'Subtitle', 'tag': 'Tag', 'chip': 'Chip'}


class Script:
    def __init__(self):
        self.steps, self.next_id, self.bind = [], 2, {}

    def add(self, command, params, creates=True):
        self.steps.append({'command': command, 'params': params})
        if creates:
            self.next_id += 1
            return self.next_id - 1
        return None

    def color(self, node, hexa, field='fill'):
        name = BY_HEX.get(hexa.lower())
        if name:
            self.bind.setdefault((name, field), []).append(node)


def family(css):
    first = css.lower().split(',')[0].strip().strip('"')
    if 'iowan' in first:
        return 'Iowan Old Style'
    if 'mono' in first or 'menlo' in first:
        return 'Menlo'
    return 'SF Pro'


def font_props(st):
    fam = family(st['family'])
    p = {'fontFamily': fam, 'fontSize': round(st['size'], 2), 'lineHeight': round(st['lh'], 2), 'letterSpacing': round(st['ls'], 3)}
    if fam == 'SF Pro':
        p['fontVariations'] = {'wght': st['weight']}
    elif fam == 'Iowan Old Style':
        p['fontStyle'] = 'Italic' if st['italic'] else 'Roman'
    else:
        p['fontStyle'] = 'Bold' if st['weight'] >= 600 else 'Regular'
    return p


def hexcol(c):
    if not c:
        return None
    return c['hex'] if c['a'] >= 0.999 else c['hex'] + format(round(c['a'] * 255), '02x')


def same(a, b):
    keys = ('family', 'weight', 'italic', 'size', 'ls', 'underline')
    return all(a[k] == b[k] for k in keys) and a['color'] == b['color']


def transformed(d, m, dx, dy):
    """The path in parent coordinates: the element's screen matrix, then the parent's offset."""
    a, b, c, dd, e, f = m
    path = parse_path(d)
    mat = np.array([[a, c, e - dx], [b, dd, f - dy], [0, 0, 1]])
    from svgpathtools.path import transform
    out = transform(path, mat)
    return out.d()


def draw_svg(s, item, parent, dx, dy, name=None):
    """An svg as a frame of vectors, placed at its box; dx, dy: the parent's page position."""
    fx, fy = item['x'] - dx, item['y'] - dy
    frame = s.add('frame.create', {'x': round(fx, 2), 'y': round(fy, 2), 'width': max(1, round(item['w'], 2)), 'height': max(1, round(item['h'], 2)),
                                   'parent': parent, 'name': name or item['name'], 'props': {'fills': [], 'clip': False}})
    for i, p in enumerate(item['paths']):
        try:
            d = transformed(p['d'], p['m'], item['x'], item['y'])
        except Exception:
            continue
        props = {}
        if p['stroke']:
            props.update({'stroke': hexcol(p['stroke']), 'strokeWeight': p['sw'], 'strokeJoin': 'round', 'strokeCap': 'round'})
        else:
            props['stroke'] = None
        props['fill'] = hexcol(p['fill']) if p['fill'] else None
        op = (p['so'] if p['stroke'] else p['fo']) or 1
        if op < 1:
            props['opacity'] = round(op, 3)
        v = s.add('node.create', {'type': 'vector', 'path': d, 'parent': frame, 'name': 'accent' if p['hi'] else f'line {i + 1}', 'props': props})
        if p['stroke']:
            s.color(v, p['stroke']['hex'], 'stroke')
        if p['fill']:
            s.color(v, p['fill']['hex'])
    return frame


def draw_text(s, item, parent, dx, dy, styles):
    base = item['base']
    props = font_props(base)
    props['fills'] = [hexcol(base['color'])]
    props['textAlign'] = {'center': 'center', 'right': 'right', 'end': 'right'}.get(item['align'], 'left')
    single = item['lines'] <= 1 and props['textAlign'] == 'left'
    params = {'text': item['text'], 'x': round((item['textLeft'] if single else item['x']) - dx, 2), 'y': round(item['y'] - dy, 2), 'parent': parent, 'name': item['text'][:40].replace('\n', ' ')}
    if not single:
        params['width'] = round(item['w'] + 2, 2)
    params['props'] = props
    t = s.add('text.create', params)
    uniform = True
    for r in item['runs']:
        st = r['st']
        if same(st, base):
            continue
        uniform = False
        rp = {'id': t, 'start': r['s'], 'end': r['e']}
        fp = font_props(st)
        rp.update({k: v for k, v in fp.items() if k != 'lineHeight'})
        rp['textFills'] = [hexcol(st['color'])]
        if st['underline']:
            rp['textDecoration'] = 'underline'
        s.add('text.style', rp, creates=False)
    if base['underline'] and uniform:
        s.add('text.style', {'id': t, 'start': 0, 'end': len(item['text']), 'textDecoration': 'underline'}, creates=False)
    if uniform:
        s.color(t, base['color']['hex'])
        if styles and item.get('role') in ROLE_STYLE:
            s.add('style.apply', {'ids': [t], 'style': ROLE_STYLE[item['role']]}, creates=False)
    return t


def draw_rect(s, item, parent, dx, dy):
    props = {'fill': hexcol(item['fill']) if item['fill'] else None}
    if not item['fill']:
        props['fills'] = []
    if item.get('stroke'):
        props.update({'stroke': hexcol(item['stroke']), 'strokeWeight': item['stroke']['w'], 'strokeAlign': 'inside'})
    if item['radius']:
        props['cornerRadius'] = round(item['radius'], 2)
    r = s.add('node.create', {'type': 'rectangle', 'x': round(item['x'] - dx, 2), 'y': round(item['y'] - dy, 2), 'width': max(0.5, round(item['w'], 2)), 'height': max(0.5, round(item['h'], 2)),
                              'parent': parent, 'name': item['name'], 'props': props})
    if item['fill']:
        s.color(r, item['fill']['hex'])
    if item.get('stroke'):
        s.color(r, item['stroke']['hex'], 'stroke')
    return r


def draw_page(s, data, x0, name, styles):
    top = data['regions'][0]['y']
    page = s.add('frame.create', {'x': x0, 'y': 0, 'width': data['width'], 'height': round(data['height'] - top), 'name': name,
                                  'props': {'fill': hexcol(data['bg']), 'clip': True}})
    s.color(page, data['bg']['hex'])
    for region in data['regions']:
        rx, ry = region['x'], region['y'] - top
        rf = s.add('frame.create', {'x': round(rx, 2), 'y': round(ry, 2), 'width': round(region['w'], 2), 'height': max(1, round(region['h'], 2)),
                                    'parent': page, 'name': region['name'].replace('-', ' ').capitalize(), 'props': {'fills': [], 'clip': False}})
        for item in region['items']:
            if item['t'] == 'rect':
                draw_rect(s, item, rf, region['x'], region['y'])
            elif item['t'] == 'img':
                src = REPO / item['src'].lstrip('/')
                if src.suffix == '.avif':
                    src = src.with_suffix('.jpg')
                s.add('image.place', {'path': str(src), 'x': round(item['x'] - region['x'], 2), 'y': round(item['y'] - region['y'], 2), 'width': round(item['w'], 2), 'height': round(item['h'], 2),
                                      'parent': rf, 'name': item['name'], 'mode': 'fill'})
            elif item['t'] == 'svg':
                draw_svg(s, item, rf, region['x'], region['y'])
            else:
                draw_text(s, item, rf, region['x'], region['y'], styles)
    return page


def label(s, text, x, y, parent, style='Tag', fill='#96958d', width=None):
    st = TEXT_STYLES[style]
    p = {'text': text, 'x': x, 'y': y, 'parent': parent, 'props': {**font_props({'family': st[0], 'weight': st[1], 'italic': st[2], 'size': st[3], 'lh': st[4], 'ls': st[5]}), 'fills': [fill]}}
    if width:
        p['width'] = width
    t = s.add('text.create', p)
    s.color(t, fill)
    s.add('style.apply', {'ids': [t], 'style': style}, creates=False)
    return t


def design_system(s, ds_data, heroes):
    s.add('page.rename', {'name': 'Design system'}, creates=False)
    s.add('variable.createCollection', {'name': 'Tokens'}, creates=False)
    for name, hexa in TOKENS.items():
        s.add('variable.create', {'collection': 'Tokens', 'name': f'color/{name}', 'type': 'color', 'value': hexa}, creates=False)
    for name, val in {'page': 1344, 'gap': 31.68, 'gutter': 50, 'section': 112, 't-display': 112, 't-title': 40, 't-card': 28, 't-body': 17, 't-small': 15, 't-tag': 12}.items():
        s.add('variable.create', {'collection': 'Tokens', 'name': f'size/{name}', 'type': 'number', 'value': val}, creates=False)
    for name, (fam, w, it, size, lh, ls, up) in TEXT_STYLES.items():
        v = {'fontFamily': fam, 'fontSize': size, 'lineHeight': lh, 'letterSpacing': ls}
        if fam == 'SF Pro':
            v['fontStyle'] = {700: 'Bold', 650: 'Semibold', 600: 'Semibold', 500: 'Medium', 400: 'Regular', 300: 'Light', 250: 'Light'}[w]
        else:
            v['fontStyle'] = ('Italic' if it else 'Roman') if fam == 'Iowan Old Style' else ('Bold' if w >= 600 else 'Regular')
        if up:
            v['textCase'] = 'upper'
        s.add('style.create', {'type': 'text', 'name': name, 'value': v}, creates=False)

    board = s.add('frame.create', {'x': 0, 'y': 0, 'width': 1440, 'height': 2460, 'name': 'Design system', 'props': {'fill': TOKENS['bg'], 'clip': True}})
    s.color(board, TOKENS['bg'])
    label(s, 'Design system — corentingautier.dev', 48, 48, board, 'Tag')
    t = label(s, 'One system, every site,\na light load.', 48, 80, board, 'Display', TOKENS['fg'], 1340)
    label(s, 'Dark only. One lime accent. System fonts (SF Pro, Iowan Old Style; Menlo stands in for SF Mono, not available here). Source: design-system/ds.css and lines.js.', 48, 330, board, 'Small', TOKENS['muted'], 760)

    # Colours, bound to the variables
    label(s, 'Colours', 48, 420, board, 'Section title', TOKENS['fg'])
    for i, (name, hexa) in enumerate(TOKENS.items()):
        x = 48 + i * 168
        sw = s.add('node.create', {'type': 'rectangle', 'x': x, 'y': 490, 'width': 152, 'height': 100, 'parent': board, 'name': f'color/{name}', 'props': {'fill': hexa, 'stroke': TOKENS['line-strong'], 'strokeWeight': 1, 'strokeAlign': 'inside'}})
        s.bind.setdefault((name, 'fill'), []).append(sw)
        label(s, f'--{name}\n{hexa}', x, 600, board, 'Tag')

    # Type
    label(s, 'Type', 48, 700, board, 'Section title', TOKENS['fg'])
    y = 770
    for name, (fam, w, it, size, lh, ls, up) in TEXT_STYLES.items():
        label(s, f'{name} · {fam} {w}{" italic" if it else ""} · {size}/{round(lh)}', 48, y + (lh - 18) / 2 if lh > 18 else y, board, 'Tag')
        sample = {'Display': 'Web designer', 'Title': 'Sites WordPress sur mesure', 'Section title': 'Ce que je fais pour vous', 'Card title': 'EasyNode', 'Subtitle': 'Et pour le plaisir',
                  'Body': 'Un seul interlocuteur de la maquette au code.', 'Small': 'Des interfaces pensées pour vos contenus.', 'Tag': 'Basé à Bordeaux · depuis 2012', 'Chip': 'DESIGN SYSTEM', 'Button': 'Parler de votre projet →', 'Mark': 'léger'}[name]
        label(s, sample, 520, y, board, name, TOKENS['fg'] if name not in ('Small', 'Tag') else TOKENS['muted'])
        y += lh + 28

    # Line drawings, as frames of vectors (lines.js)
    label(s, 'Signs', 48, 1600, board, 'Section title', TOKENS['fg'])
    signs = [i for r in ds_data['regions'] for i in r['items'] if i['t'] == 'svg' and i['name'] in ('design', 'wordpress', 'hexagon', 'phone', 'leaf', 'sun', 'ripple', 'triangle', 'diamond')]
    seen, sign_frames = set(), []
    for item in signs:
        if item['name'] in seen:
            continue
        seen.add(item['name'])
        k = len(sign_frames)
        it = dict(item)
        f = draw_svg(s, it, board, item['x'] - (48 + k * 120), item['y'] - 1670, f'Sign/{item["name"]}')
        label(s, item['name'], 48 + k * 120, 1750, board, 'Tag')
        sign_frames.append(f)
    label(s, 'Hero drawings', 48, 1830, board, 'Section title', TOKENS['fg'])
    hero_frames = []
    for k, item in enumerate([i for r in heroes['regions'] for i in r['items'] if i['t'] == 'svg']):
        w = 252
        sc = w / item['w']
        it = dict(item, paths=[dict(p, m=[p['m'][0] * sc, p['m'][1] * sc, p['m'][2] * sc, p['m'][3] * sc, item['x'] + (p['m'][4] - item['x']) * sc, item['y'] + (p['m'][5] - item['y']) * sc]) for p in item['paths']],
                  w=w, h=item['h'] * sc)
        f = draw_svg(s, it, board, item['x'] - (48 + k * 268), item['y'] - 1900, f'Hero/{item["name"]}')
        label(s, {'waves': 'portfolio', 'noise': 'Restyle for Twitch', 'cookie': 'No Thanks', 'blocks': 'Core Blocks Enhancer', 'snap': 'Snap Carousel'}[item['name']], 48 + k * 268, 2090, board, 'Tag')
        hero_frames.append(f)
    return board, sign_frames, hero_frames


def components(s, board):
    """Chip, accent chip, buttons and the marked word: auto layout frames made components."""
    s.add('page.select', {'id': 1}, creates=False)
    label(s, 'Components', 48, 2160, board, 'Section title', TOKENS['fg'])

    def comp(name, x, text, style, fill, text_fill, stroke, pad, radius=3, gap=0):
        f = s.add('frame.create', {'x': x, 'y': 2230, 'width': 10, 'height': 10, 'parent': board, 'name': name,
                                   'props': {'fills': [fill] if fill else [], 'stroke': stroke, 'strokeWeight': 1 if stroke else 0, 'strokeAlign': 'inside', 'cornerRadius': radius,
                                             'layout': 'horizontal', 'paddingTop': pad[0], 'paddingRight': pad[1], 'paddingBottom': pad[2], 'paddingLeft': pad[3], 'sizingH': 'hug', 'sizingV': 'hug', 'crossAlign': 'center', 'gap': gap}})
        if fill:
            s.color(f, fill)
        if stroke:
            s.color(f, stroke, 'stroke')
        label(s, text, 0, 0, f, style, text_fill)
        s.add('component.create', {'ids': [f]}, creates=False)
        return f

    comp('Chip', 48, 'KEYWORD', 'Chip', None, TOKENS['fg'], TOKENS['line-strong'], (5, 7, 4, 7))
    comp('Chip/Accent', 168, 'AUTOMATIC', 'Chip', None, TOKENS['accent'], TOKENS['accent'], (5, 7, 4, 7))
    comp('Button/Primary', 300, 'Support me on Ko-fi →', 'Button', TOKENS['accent'], TOKENS['on-accent'], TOKENS['accent'], (11, 18, 11, 18))
    comp('Button/Ghost', 520, 'View on GitHub', 'Button', None, TOKENS['fg'], TOKENS['line-strong'], (11, 18, 11, 18))
    comp('Mark', 700, 'léger', 'Mark', None, TOKENS['accent'], TOKENS['accent'], (4, 11, 11, 11), radius=0)


def main():
    ds_data = json.load(open(OUT / 'ds-1440.json'))
    heroes = json.load(open(OUT / 'heroes.json'))
    d1440 = json.load(open(OUT / 'pf-1440.json'))
    d390 = json.load(open(OUT / 'pf-390.json'))
    s = Script()
    board, signs, hero_frames = design_system(s, ds_data, heroes)
    for f in signs + hero_frames:
        s.add('component.create', {'ids': [f]}, creates=False)
    s.add('page.add', {'name': 'Portfolio'})
    draw_page(s, d1440, 0, 'Portfolio — desktop 1440', styles=True)
    draw_page(s, d390, 1540, 'Portfolio — mobile 390', styles=False)
    components(s, board)
    for (name, field), ids in s.bind.items():
        s.add('variable.bind', {'ids': ids, 'field': field, 'variable': f'color/{name}'}, creates=False)
    json.dump(s.steps, open(OUT / 'build.json', 'w'))
    print(len(s.steps), 'steps, last id', s.next_id - 1)


main()

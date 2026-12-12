"""렛츠캠핑 디자인시스템 이행 변환 (2026-12-12).

저장소 루트에서 실행하면 쌍둥이 두 트리(design/renewal +
camping-atlas/public)의 index.html·style.css·shell.css·taste.css를
같은 규칙으로 변환한다. style/shell/taste는 변환 전후 모두 두 사본이
바이트 동일해야 하며(아래 assert), index.html은 원래 달랐던 부분
(lets-auth 스크립트·캐시 해시·아이콘 경로)을 그대로 둔다.
순서: 진입 HTML 토큰 링크·허브 링크 제거 → 루트 매핑 → 리터럴 치환.
각 치환은 횟수를 세고 핵심 항목은 허용오차 ±5로 assert한다.
"""
import collections
import pathlib
import re

E = pathlib.Path('.')
counts = collections.Counter()
TREES = ['design/renewal', 'camping-atlas/public']
TWINS = ['style.css', 'shell.css', 'taste.css']

TOKENS_LINK = '<link rel="stylesheet" href="https://pyw31337.github.io/lets/sdk/lds-tokens.css?v=1.0.0" />'
BASE_LINK = '<link rel="stylesheet" href="https://pyw31337.github.io/lets/sdk/lds-base.css?v=1.0.0" />'
HUB_NAV = ('        <nav class="site-footer-nav" aria-label="렛츠 허브">'
           '<a href="https://pyw31337.github.io/lets/">렛츠 허브로 돌아가기</a></nav>\n')

for name in TWINS:
    a = (E / TREES[0] / name).read_bytes()
    b = (E / TREES[1] / name).read_bytes()
    assert a == b, f'twin mismatch before: {name}'


def exact(path, pairs, label):
    s = path.read_text()
    for old, new, want in pairs:
        got = s.count(old)
        assert abs(got - want) <= 5 and got > 0, f'{path}: {old!r} count {got} != {want}'
        s = s.replace(old, new)
        counts[label] += got
    path.write_text(s)


for tree in TREES:
    p = E / tree / 'index.html'
    s = p.read_text()
    anchor = '<link rel="stylesheet" href="./shell.css'
    assert s.count(anchor) == 1, f'{p}: shell anchor'
    s = s.replace(anchor, TOKENS_LINK + '\n    ' + BASE_LINK + '\n    ' + anchor)
    counts['index token links'] += 1
    assert s.count(HUB_NAV) == 1, f'{p}: hub nav'
    s = s.replace(HUB_NAV, '')
    counts['hub link removal'] += 1
    p.write_text(s)

FS_REM = {}
for v in ['.66', '.68', '.72', '.74', '.75', '.76', '.78', '.8', '0.8',
          '.82', '0.82', '.84']:
    FS_REM[v] = 'fs-sm, 13'
FS_REM['.75'] = 'fs-caption, 12'
for v in ['.85', '.86']:
    FS_REM[v] = 'fs-sm, 13'
for v in ['.88', '0.88', '.9', '.92', '0.92', '.94', '.95']:
    FS_REM[v] = 'fs-body, 15'
for v in ['1', '1.02', '1.04', '1.05', '1.08', '1.1', '1.12', '1.15']:
    FS_REM[v] = 'fs-lg, 17'
for v in ['1.2', '1.25', '1.3']:
    FS_REM[v] = 'fs-h3, 20'
FS_REM['1.5'] = 'fs-h2, 24'
FS_PX = {'12': 'fs-caption, 12', '13': 'fs-sm, 13', '13.5': 'fs-sm, 13',
         '14': 'fs-body, 15', '15': 'fs-body, 15', '15.5': 'fs-body, 15',
         '16': 'fs-lg, 17', '16.5': 'fs-lg, 17', '17': 'fs-lg, 17',
         '18': 'fs-lg, 17', '20': 'fs-h3, 20', '22': 'fs-h2, 24',
         '24': 'fs-h2, 24', '28': 'fs-h1, 32', '32': 'fs-h1, 32'}
SP = {'4': 'sp-1, 4', '5': 'sp-1, 4',
      '6': 'sp-2, 8', '7': 'sp-2, 8', '8': 'sp-2, 8', '9': 'sp-2, 8',
      '10': 'sp-3, 12', '11': 'sp-3, 12', '12': 'sp-3, 12', '13': 'sp-3, 12',
      '14': 'sp-4, 16', '15': 'sp-4, 16', '16': 'sp-4, 16', '17': 'sp-4, 16',
      '18': 'sp-5, 20', '19': 'sp-5, 20', '20': 'sp-5, 20', '21': 'sp-5, 20',
      '22': 'sp-6, 24', '23': 'sp-6, 24', '24': 'sp-6, 24', '25': 'sp-6, 24',
      '26': 'sp-6, 24', '28': 'sp-6, 24',
      '29': 'sp-8, 32', '30': 'sp-8, 32', '32': 'sp-8, 32', '34': 'sp-8, 32',
      '36': 'sp-8, 32', '38': 'sp-10, 40', '40': 'sp-10, 40', '42': 'sp-10, 40',
      '44': 'sp-12, 48', '46': 'sp-12, 48', '48': 'sp-12, 48',
      '50': 'sp-12, 48', '52': 'sp-12, 48',
      '56': 'sp-16, 64', '60': 'sp-16, 64', '64': 'sp-16, 64',
      '68': 'sp-16, 64', '72': 'sp-16, 64', '76': 'sp-16, 64',
      '80': 'sp-16, 64'}
RADIUS = {'3': 'r-sm, 6', '4': 'r-sm, 6', '5': 'r-sm, 6', '6': 'r-sm, 6',
          '7': 'r-md, 10', '8': 'r-md, 10', '9': 'r-md, 10', '10': 'r-md, 10',
          '11': 'r-lg, 16', '12': 'r-lg, 16', '13': 'r-lg, 16',
          '14': 'r-lg, 16', '15': 'r-lg, 16', '16': 'r-lg, 16',
          '17': 'r-lg, 16', '18': 'r-lg, 16',
          '20': 'r-xl, 24', '21': 'r-xl, 24', '22': 'r-xl, 24',
          '24': 'r-xl, 24', '26': 'r-xl, 24', '28': 'r-xl, 24',
          '99': 'r-full, 999', '999': 'r-full, 999'}
FW = {'450': '500', '550': '600', '650': '600', '750': '800',
      '850': '800', '900': '800'}


def tok(spec):
    name, val = spec.split(', ')
    return f'var(--lds-{name}, {val}px)'


def decl_sub(s, props, mapping, label, unit='px'):
    def repl(m):
        if 'clamp(' in m.group(2) or 'var(' in m.group(2) or 'calc(' in m.group(2) \
                or 'max(' in m.group(2) or 'min(' in m.group(2):
            return m.group(0)

        def one(mm):
            v = mm.group(1)
            if v in mapping:
                counts[f'{label} {v}{unit}'] += 1
                return tok(mapping[v])
            return mm.group(0)
        return m.group(1) + re.sub(
            r'(?<![0-9.\-])([0-9]*\.[0-9]+|[0-9]+)' + unit + r'\b', one, m.group(2))
    return re.sub(r'((?:' + props + r')\s*:\s*)([^;}]+)', repl, s)


def literal_rules(s):
    s, n = re.subn(r'font-size:\s*max\(12px,\s*[0-9.]+rem\)',
                   'font-size: var(--lds-fs-caption, 12px)', s)
    counts['fs max-floor->caption'] += n
    s = decl_sub(s, r'font-size', FS_REM, 'font-size', unit='rem')
    s = decl_sub(s, r'font-size', FS_PX, 'font-size')
    s = decl_sub(s, r'(?:margin|padding)(?:-[a-z]+)?|gap|row-gap|column-gap',
                 SP, 'spacing')
    s = decl_sub(s, r'border-radius', RADIUS, 'radius')

    def fw(m):
        if m.group(2) in FW:
            counts[f'font-weight {m.group(2)}'] += 1
            return m.group(1) + FW[m.group(2)]
        return m.group(0)
    s = re.sub(r'(font-weight\s*:\s*)([0-9]+)\b', fw, s)
    s, n = re.subn(r'(min-height\s*:\s*)44px\b', r'\g<1>var(--lds-hit, 44px)', s)
    counts['min-height 44'] += n
    return s


CLAMPS = [
    ('font-size: clamp(.82rem, .76rem + .18vw, 1rem)',
     'font-size: clamp(13px, .76rem + .18vw, 17px)', 1),
    ('font-size: clamp(1.12rem, 1rem + .45vw, 1.34rem)',
     'font-size: clamp(17px, 1rem + .45vw, 20px)', 1),
    ('font-size: clamp(1.15rem, 1rem + .5vw, 1.4rem)',
     'font-size: clamp(17px, 1rem + .5vw, 24px)', 1),
    ('font-size: clamp(1.25rem, 1.05rem + .8vw, 1.6rem)',
     'font-size: clamp(20px, 1.05rem + .8vw, 24px)', 1),
    ('font-size: clamp(1.3rem, 1.1rem + .8vw, 1.75rem)',
     'font-size: clamp(20px, 1.1rem + .8vw, 32px)', 1),
    ('font-size: clamp(30px, 4.6vw, 48px)',
     'font-size: var(--lds-fs-display, clamp(32px, 5vw, 48px))', 1),
    ('font-size: clamp(22px, 3vw, 32px)', 'font-size: clamp(20px, 3vw, 32px)', 1),
    ('font-size: clamp(21px, 2.8vw, 28px)', 'font-size: clamp(20px, 2.8vw, 32px)', 1),
    ('font-size: clamp(19px, 2.4vw, 24px)', 'font-size: clamp(20px, 2.4vw, 24px)', 1),
]


def apply_clamps(s, where):
    for old, new, want in CLAMPS:
        if old in s:
            assert abs(s.count(old) - want) <= 5, (where, old)
            counts['clamp bounds'] += s.count(old)
            s = s.replace(old, new)
    return s


def transform_css(tree):
    p = E / tree / 'shell.css'
    exact(p, [
        ('  --content: 1320px;',
         '  --content: var(--lds-page-max, 1320px);', 1),
        ('  --gut: clamp(16px, 3.2vw, 56px);',
         '  --gut: var(--lds-gutter, clamp(16px, 4vw, 32px));', 1),
        ('  --page-pad-bottom: clamp(48px, 5.5vw, 72px);',
         '  --page-pad-bottom: var(--lds-sec-gap, clamp(40px, 6vw, 72px));', 1),
        ('  --sec-gap-inner: clamp(28px, 3.2vw, 40px);',
         '  --sec-gap-inner: clamp(24px, 3.2vw, 40px);', 1),
        ('.site-footer-nav a { display: inline-flex; align-items: center; gap: 6px; font-size: .92rem; font-weight: 800; color: var(--accent, #00875a); }\n',
         '', 1),
    ], 'shell root mapping')
    p.write_text(literal_rules(p.read_text()))

    p = E / tree / 'style.css'
    exact(p, [
        ('  --font: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif;',
         '  --font: var(--lds-font-sans, "Pretendard Variable", Pretendard, sans-serif);\n'
         '  /* 디자인시스템 이행: 액센트 배리에이션만 토큰으로 덮어쓴다.\n'
         '     테마(A/B/C) 색·종이색·잉크는 밝은 바탕 전용이라 리터럴로\n'
         '     유지한다(다크에서 뒤집히는 토큰에 매핑하면 충돌). */\n'
         '  --lds-accent: var(--accent); --lds-accent-deep: var(--accent);\n'
         '  --lds-accent-soft: var(--accent-tint); --lds-focus: var(--accent);', 1),
        ('  --fs-min: .75rem;', '  --fs-min: var(--lds-fs-caption, 12px);', 1),
        ('  --tap: 44px;', '  --tap: var(--lds-hit, 44px);', 1),
        ('  --space-2xs: 4px;', '  --space-2xs: var(--lds-sp-1, 4px);', 1),
        ('--space-xs: 8px;', '--space-xs: var(--lds-sp-2, 8px);', 1),
        ('--space-sm: 12px;', '--space-sm: var(--lds-sp-3, 12px);', 1),
        ('--space-md: 16px;', '--space-md: var(--lds-sp-4, 16px);', 1),
        ('--space-lg: 20px;', '--space-lg: var(--lds-sp-5, 20px);', 1),
        ('--space-xl: 24px;', '--space-xl: var(--lds-sp-6, 24px);', 1),
        ('--space-2xl: 32px;', '--space-2xl: var(--lds-sp-8, 32px);', 1),
        ('  --sec-gap: clamp(36px, 4.2vw, 54px);',
         '  --sec-gap: var(--lds-sec-gap, clamp(40px, 6vw, 72px));', 1),
        ('  --sec-head-mb: 14px;', '  --sec-head-mb: var(--lds-sp-4, 16px);', 1),
        ('--r: 18px; --r-s: 12px;',
         '--r: var(--lds-r-lg, 16px); --r-s: var(--lds-r-md, 10px);', 1),
        ('--r: 6px; --r-s: 6px;',
         '--r: var(--lds-r-sm, 6px); --r-s: var(--lds-r-sm, 6px);', 1),
        ('--r: 12px; --r-s: 10px;',
         '--r: var(--lds-r-lg, 16px); --r-s: var(--lds-r-md, 10px);', 1),
        ('--title-w1: 900;', '--title-w1: 800;', 2),
    ], 'style root mapping')
    s = p.read_text()
    for sel, old in [('.finder-field input', '.95rem'),
                     ('.search input', '1.05rem'),
                     ('.c-cmt-nick-input', '.84rem'),
                     ('.cond-near input', '.88rem')]:
        pat = re.compile(re.escape(sel) + r'([^{}]*\{[^{}]*?)font-size:\s*'
                         + re.escape(old))
        s, n = pat.subn(r'\g<1>font-size: var(--lds-input-fs, 16px)', s)
        assert n >= 1, f'input {sel}'
        counts['input 16px'] += n
    p.write_text(literal_rules(apply_clamps(s, 'style.css')))

    p = E / tree / 'taste.css'
    exact(p, [
        ('.ct-wrap { max-width: 1080px;',
         '.ct-wrap { max-width: var(--lds-page-max, 1320px);', 1),
    ], 'taste container')
    p.write_text(literal_rules(apply_clamps(p.read_text(), 'taste.css')))


for tree in TREES:
    transform_css(tree)

for name in TWINS:
    a = (E / TREES[0] / name).read_bytes()
    b = (E / TREES[1] / name).read_bytes()
    assert a == b, f'twin mismatch after: {name}'
    counts['twin identical'] += 1

for k in sorted(counts):
    print(k, counts[k])
print('total', sum(counts.values()))

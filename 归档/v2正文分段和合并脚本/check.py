import json, pathlib, re, sys, inspect, textwrap
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1]
sys.path.insert(0, str(OUT / '参考实现'))
import protocol, jsonschema
t = (OUT / '全屋智能照明Agent设计-v2.md').read_text(encoding='utf-8')
lines = t.split('\n')

# 1. fenced blocks
blocks = re.findall(r'^```(\w*)\n(.*?)^```$', t, flags=re.S | re.M)
from collections import Counter
print('blocks', Counter(b[0] for b in blocks))
schema = json.loads((OUT / '参考实现/schemas/proposal.schema.json').read_text(encoding='utf-8'))
val = jsonschema.Draft202012Validator(schema)
for lang, body in blocks:
    if lang == 'json':
        try:
            d = json.loads(body)
        except Exception as e:
            print('BAD JSON:', e, body[:120].replace('\n', ' '))
            continue
        if isinstance(d, dict) and 'steps' in d:
            errs = list(val.iter_errors(d))
            print('proposal-like block keys', list(d)[:8], 'schema errors:', [e.message[:100] for e in errs])
    if lang == 'python':
        for m in ('on_command', '_blocking_lease'):
            src = textwrap.dedent(inspect.getsource(getattr(protocol.Gateway, m))).rstrip('\n')
            print('code', m, 'embedded verbatim:', src in body)
    if lang == 'yaml':
        try:
            import yaml; yaml.safe_load(body); 
        except ImportError:
            print('no yaml module')
        except Exception as e:
            print('BAD YAML', e)

# 2. headings and cross refs
heads = [l for l in lines if l.startswith('#')]
secs = set(); chaps = set()
for h in heads:
    m = re.match(r'#+ (\d+)\.(\d+) ', h)
    if m: secs.add(f'{m.group(1)}.{m.group(2)}')
    m = re.match(r'## (\d+)\. ', h)
    if m: chaps.add(m.group(1))
infence = False
for i, l in enumerate(lines, 1):
    if l.startswith('```'): infence = not infence
    if infence: continue
    for m in re.finditer(r'(?<![\d.])(\d{1,2}\.\d{1,2}) 节', l):
        if m.group(1) not in secs: print('BAD SEC REF', i, m.group(0), l[:80])
    for m in re.finditer(r'第 (\d+) 章', l):
        if m.group(1) not in chaps: print('BAD CHAP REF', i, m.group(0))
    for m in re.finditer(r'见 (\d{1,2}\.\d{1,2})(?! 节)', l):
        print('REF w/o 节', i, m.group(0), m.group(1) in secs)
    for m in re.finditer(r'图 (\d+)', l):
        if not 1 <= int(m.group(1)) <= 8: print('BAD FIG', i, l[:80])
        if m.group(1) == '4' and 'v1' not in l: print('FIG4 ref', i, l[:100])
print('sections', len(secs), 'chapters', sorted(chaps, key=int))
allrefs = Counter(m.group(1) for l in lines for m in re.finditer(r'(?<![\d.])(\d{1,2}\.\d{1,2}) 节', l))
print('refs', dict(sorted(allrefs.items(), key=lambda kv: [int(x) for x in kv[0].split('.')])))

# 3. markdown structure lint for python-markdown
infence = False
for i, l in enumerate(lines):
    if l.startswith('```'): infence = not infence; continue
    if infence: continue
    prev = lines[i - 1] if i else ''
    islist = re.match(r'\s*([-*]|\d+\.) ', l)
    if islist and prev.strip() and not re.match(r'\s*([-*]|\d+\.) ', prev) and not prev.startswith('   '):
        print('LIST w/o blank line', i + 1, l[:60])
    if re.match(r' {1,3}([-*]|\d+\.) ', l): print('SHALLOW INDENT LIST', i + 1, l[:60])
    if l.startswith('|') and prev.strip() and not prev.startswith('|'): print('TABLE w/o blank', i + 1)
    if l.startswith('|') and l.count('|') != (lines[i-1].count('|') if prev.startswith('|') else l.count('|')):
        # pipes inside code spans would change counts
        print('TABLE col mismatch?', i + 1, l[:80])
print('unclosed fence', infence)
print('em-dash', t.count('——'), 'single —', t.count('—'))
emo = re.findall(r'[\U0001F300-\U0001FAFF\u2600-\u27BF]', t)
print('emoji-like', Counter(emo))

# 4. 13.1 length
m = re.search(r'### 13\.1[^\n]*\n(.*?)\n### 13\.2', t, flags=re.S)
body = m.group(1)
han = len(re.findall(r'[\u4e00-\u9fff]', body))
print('13.1 hanzi', han, 'all non-space chars', len(re.sub(r'\s', '', body)))

# 5. images exist
for m in re.finditer(r'!\[([^\]]*)\]\(([^)]+)\)', t):
    p = OUT / m.group(2)
    print('img', m.group(2), p.exists(), p.with_suffix('.svg').exists())
# 6. links
for m in re.finditer(r'(?<!!)\[([^\]]+)\]\(([^)]+)\)', t):
    print('link', m.group(2), (OUT / m.group(2)).exists() if not m.group(2).startswith(('http', '#')) else '')

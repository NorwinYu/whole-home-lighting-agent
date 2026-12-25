import pathlib, re
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1]
t = (OUT / '全屋智能照明Agent设计-v2.md').read_text(encoding='utf-8')
lines = t.split('\n')
title = {}
for l in lines:
    m = re.match(r'#+ (\d+\.\d+) (.*)', l)
    if m: title[m.group(1)] = m.group(2)
cur = ''
for i, l in enumerate(lines, 1):
    m = re.match(r'#+ ([\d.]+|附录 \w)', l)
    if m: cur = m.group(1)
    for m in re.finditer(r'(?<![\d.])(\d{1,2}\.\d{1,2}) 节', l):
        s = max(0, m.start() - 70)
        print(f'[{cur} L{i}] …{l[s:m.end()+10]}…  => {m.group(1)} {title[m.group(1)]}')
print('---- other ref styles')
for i, l in enumerate(lines, 1):
    for m in re.finditer(r'(第 \d+ 章|附录 [A-Z]|S\d+\b)', l):
        if l.startswith('#'): continue
        s = max(0, m.start() - 40)
        print(f'L{i} …{l[s:m.end()+25]}')

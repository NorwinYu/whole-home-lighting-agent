"""一次性合并：把四个分段拼成 v2 文档，并用参考实现的实际输出替换占位符。"""
import inspect, pathlib, re, subprocess, sys, textwrap

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE
OUT = HERE.parents[1]
REF = OUT / '参考实现'
sys.path.insert(0, str(REF))
import protocol, simulate

res = simulate.run_many(200)
v = subprocess.run([sys.executable, 'verify.py', '200'], cwd=REF, capture_output=True, text=True)
assert v.returncode == 0, v.stdout[-2000:] + v.stderr[-2000:]
n_checks = int(re.search(r'全部通过：(\d+) 项', v.stdout).group(1))

text = '\n\n'.join((SRC / f'part{i}.md').read_text(encoding='utf-8').strip('\n') for i in (1, 2, 3, 4)) + '\n'

def code(m):
    return textwrap.dedent(inspect.getsource(getattr(protocol.Gateway, m.group(1)))).rstrip('\n')

def num(m):
    ver, key = m.group(1), m.group(2)
    if key == 'legit':
        return f"{res[ver]['conflict_recovered'] + res[ver]['wrongly_blocked']:,}"
    assert key in simulate.KEYS or key.startswith('final_'), key
    return f"{res[ver][key]:,}"

def pct(m):
    ver, key = m.group(1), m.group(2)
    return f"{100 * res[ver][key] / res[ver]['commands']:.2f}%"

text = re.sub(r'\{\{CODE:(\w+)\}\}', code, text)
text = re.sub(r'\{\{pct:(v[12])\.(\w+)\}\}', pct, text)
text = re.sub(r'\{\{(v[12])\.(\w+)\}\}', num, text)
text = text.replace('{{n_checks}}', str(n_checks))
left = re.findall(r'\{\{[^}]*\}\}', text)
assert not left, left
(OUT / '全屋智能照明Agent设计-v2.md').write_text(text, encoding='utf-8')
print('lines', text.count('\n'), 'chars', len(text), 'checks', n_checks)
for k in ('commands', 'manual_overridden', 'misreported_final', 'unknown_at_reply', 'wrongly_blocked', 'conflict_recovered', 'late_apply'):
    print(k, res['v1'][k], res['v2'][k])

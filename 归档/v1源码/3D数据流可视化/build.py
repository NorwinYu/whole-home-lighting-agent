import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
d = HERE
tpl = (d / 'index.tpl.html').read_text(encoding='utf-8')
three = (d / 'three.min.js').read_text(encoding='utf-8')
# The classic build starts with `console.warn('...deprecated...'),` chained by a comma operator; keep the expression valid.
cut = three.find("'),\n/**")
if three.startswith('console.warn(') and 0 < cut < 400:
    three = 'void 0,' + three[cut + 3:]
app = (d / 'app.js').read_text(encoding='utf-8')
for name, src in (('three', three), ('app', app)):
    if '</script' in src.lower():
        sys.exit(name + ' contains a closing script tag')
out = tpl.replace('/*__THREE__*/', three, 1).replace('/*__APP__*/', app, 1)
target = HERE.parents[2] / '3D数据流可视化.html'
target.write_text(out, encoding='utf-8')
print('written', target, len(out.encode('utf-8')), 'bytes')

#!/usr/bin/env python3
import os
import re
import sys

import markdown
from markdown.extensions.toc import slugify_unicode

src, figdir, out = sys.argv[1:4]
text = open(src, encoding="utf-8").read()
md = markdown.Markdown(
    extensions=["tables", "fenced_code", "toc", "sane_lists"],
    extension_configs={"toc": {"slugify": slugify_unicode, "toc_depth": "2-3"}},
)
body = md.convert(text)
count = 0


def inline(m):
    global count
    name = m.group(2)
    svg = open(os.path.join(figdir, name + ".svg"), encoding="utf-8").read().strip()
    svg = re.sub(r'(<svg[^>]*?) width="\d+" height="\d+"', r"\1", svg, count=1)
    prefix = "f" + name[:2]
    svg = svg.replace('id="ah', f'id="{prefix}ah').replace("url(#ah", f"url(#{prefix}ah")
    svg = svg.replace("<svg ", f'<svg role="img" aria-label="{m.group(1)}" ', 1)
    count += 1
    return f"<figure>{svg}<figcaption>点击图片可放大，再点一次或按 Esc 还原。原图在“架构图”文件夹。</figcaption></figure>"


body = re.sub(r'<p><img alt="([^"]*)" src="架构图/([^"]+)\.png" ?/></p>', inline, body)
if count != 4:
    sys.exit(f"expected 4 figures, inlined {count}")
body = body.replace("<table>", '<div class="tw"><table>').replace("</table>", "</table></div>")

CSS = """
:root{--ink:#1f2937;--muted:#475569;--line:#e2e8f0;--accent:#2563eb;--bg:#f8fafc}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif;
  color:var(--ink);line-height:1.75;font-size:15.5px;background:#fff}
nav{position:fixed;top:0;left:0;bottom:0;width:270px;overflow:auto;padding:22px 16px 40px;
  border-right:1px solid var(--line);background:var(--bg);font-size:13.5px}
nav .t{font-weight:700;font-size:15px;margin:0 0 12px 8px}
nav ul{list-style:none;margin:0;padding:0}
nav ul ul{padding-left:14px}
nav ul ul li a{color:var(--muted);font-size:12.5px;padding:2px 8px}
nav a{display:block;padding:4px 8px;border-radius:6px;color:var(--ink);text-decoration:none}
nav a:hover{background:#e8eefc;color:var(--accent)}
main{margin-left:270px;padding:36px 56px 96px;max-width:1220px}
h1{font-size:30px;line-height:1.3;margin:0 0 18px}
h2{font-size:23px;margin:56px 0 16px;padding-bottom:8px;border-bottom:2px solid var(--line)}
h3{font-size:17.5px;margin:32px 0 10px}
p{margin:10px 0}
a{color:var(--accent)}
blockquote{margin:16px 0;padding:10px 18px;border-left:4px solid #93b4f5;background:#f1f5fe;border-radius:0 8px 8px 0}
blockquote p{margin:6px 0}
.tw{overflow-x:auto;margin:14px 0}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{border:1px solid var(--line);padding:8px 11px;text-align:left;vertical-align:top}
th{background:#f1f5f9;font-weight:600;white-space:nowrap}
tr:nth-child(even) td{background:#fbfcfe}
code{font-family:"SF Mono",Menlo,Consolas,monospace;font-size:13px;background:#f1f5f9;padding:1px 5px;border-radius:4px}
pre{background:#f6f8fa;border:1px solid var(--line);border-radius:8px;padding:14px 16px;overflow:auto;line-height:1.55}
pre code{background:none;padding:0;font-size:12.8px}
figure{margin:22px 0;padding:10px;border:1px solid var(--line);border-radius:10px;background:#fff}
figure{cursor:zoom-in}
figure svg{display:block;width:100%;height:auto}
figcaption{font-size:12.5px;color:var(--muted);text-align:center;margin-top:8px}
figure.zoom{position:fixed;inset:0;z-index:10;margin:0;border:0;border-radius:0;overflow:auto;cursor:zoom-out;padding:16px}
figure.zoom svg{width:max(100%,1600px)}
figure.zoom figcaption{display:none}
body.noscroll{overflow:hidden}
li{margin:4px 0}
@media (max-width:1000px){nav{position:static;width:auto;border-right:0;border-bottom:1px solid var(--line)}
  main{margin-left:0;padding:24px 20px 64px}}
@media print{nav{display:none}main{margin:0;padding:0;max-width:none}h2{break-after:avoid}
  figure,pre,table{break-inside:avoid}}
"""

page = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>全屋智能照明 Agent 设计方案</title>
<style>{CSS}</style>
</head>
<body>
<nav><p class="t">目录</p>{md.toc}</nav>
<main>
{body}
</main>
<script>
(function () {{
  var figs = document.querySelectorAll('figure');
  function closeAll() {{
    figs.forEach(function (f) {{ f.classList.remove('zoom'); }});
    document.body.classList.remove('noscroll');
  }}
  figs.forEach(function (f) {{
    f.addEventListener('click', function () {{
      var open = !f.classList.contains('zoom');
      closeAll();
      if (open) {{ f.classList.add('zoom'); document.body.classList.add('noscroll'); }}
    }});
  }});
  document.addEventListener('keydown', function (e) {{ if (e.key === 'Escape') closeAll(); }});
}})();
</script>
</body>
</html>
"""
with open(out, "w", encoding="utf-8") as f:
    f.write(page)
print("figures inlined:", count, "| html bytes:", len(page.encode("utf-8")))

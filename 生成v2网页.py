"""把 全屋智能照明Agent设计-v2.md 转成单文件 HTML。用法：python3 生成v2网页.py
样式沿用 v1 的 HTML；图片换成内联 SVG，离线可看。
正文里的 <!-- viz:名字 --> 标记换成交互图表，图表代码在“可视化源码”文件夹。
需要 Python 包 markdown。"""
import pathlib
import re
from urllib.parse import quote

import markdown
from markdown.extensions.toc import slugify_unicode

HERE = pathlib.Path(__file__).parent
SRC = HERE / "全屋智能照明Agent设计-v2.md"
DST = HERE / "全屋智能照明Agent设计-v2.html"
V1 = HERE / "全屋智能照明Agent设计.html"
VIZ = HERE / "可视化源码"
PAGE_3D = "3D数据流可视化-v2.html"

SCRIPT = """<script>
(function () {
  var figs = document.querySelectorAll('figure');
  function closeAll() {
    figs.forEach(function (f) { f.classList.remove('zoom'); });
    document.body.classList.remove('noscroll');
  }
  figs.forEach(function (f) {
    f.addEventListener('click', function () {
      var open = !f.classList.contains('zoom');
      closeAll();
      if (open) { f.classList.add('zoom'); document.body.classList.add('noscroll'); }
    });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
})();
</script>"""


def inline_svg(path: pathlib.Path, label: str, prefix: str) -> str:
    svg = path.read_text(encoding="utf-8")
    svg = svg[svg.index("<svg"):]
    # 多张图内联到同一个页面后 id 会互相冲突，逐张加前缀
    for old in set(re.findall(r'\bid="([^"]+)"', svg)):
        new = f"{prefix}{old}"
        svg = svg.replace(f'id="{old}"', f'id="{new}"').replace(f"url(#{old})", f"url(#{new})")
        svg = svg.replace(f'href="#{old}"', f'href="#{new}"')
    head_end = svg.index(">")
    head = re.sub(r'\s(width|height|role|aria-label)="[^"]*"', "", svg[:head_end])
    return f'{head} role="img" aria-label="{label}"{svg[head_end:]}'


def main():
    text = SRC.read_text(encoding="utf-8")
    md = markdown.Markdown(extensions=["tables", "fenced_code", "toc"],
                           extension_configs={"toc": {"slugify": slugify_unicode, "toc_depth": "2-3"}})
    body = md.convert(text)
    body = body.replace("<table>", '<div class="tw"><table>').replace("</table>", "</table></div>")

    count = 0

    def figure(m):
        nonlocal count
        count += 1
        svg = (HERE / m.group("src")).with_suffix(".svg")
        return (f'<figure>{inline_svg(svg, m.group("alt"), f"v2f{count}-")}'
                "<figcaption>点击图片可放大，再点一次或按 Esc 还原。原图在“架构图”文件夹。</figcaption></figure>")

    body = re.sub(r'<p><img alt="(?P<alt>[^"]*)" src="(?P<src>[^"]*)"\s*/?></p>', figure, body)
    assert "<img" not in body, "有图片没有被替换成内联 SVG"

    js = (VIZ / "图表.js").read_text(encoding="utf-8")
    wanted, found = set(re.findall(r"^W\.(\w+) =", js, flags=re.M)), re.findall(r"<!-- viz:(\w+) -->", body)
    assert sorted(found) == sorted(wanted), f"图表标记和图表代码对不上：{found} / {wanted}"
    body = re.sub(r"<!-- viz:(\w+) -->", r'<div class="viz" data-viz="\1"></div>', body)

    v1 = V1.read_text(encoding="utf-8")
    style = v1[v1.index("<style>"):v1.index("</style>") + len("</style>")]
    style = style.replace("</style>", (VIZ / "图表.css").read_text(encoding="utf-8") + "</style>")
    charts = f"<script>{(VIZ / '算法.js').read_text(encoding='utf-8')}</script>\n<script>{js}</script>"
    title = re.search(r"^# (.+)$", text, flags=re.M).group(1)
    html = (f'<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>{title}</title>\n{style}\n</head>\n'
            f'<body>\n<nav><p class="t">目录</p><button id="navbtn" type="button" aria-expanded="false">目录</button>'
            f'<div class="tools"><a href="{quote(PAGE_3D)}">打开 3D 数据流演示</a></div>{md.toc}</nav>\n<main>\n{body}\n</main>\n{SCRIPT}\n{charts}\n</body>\n</html>\n')
    DST.write_text(html, encoding="utf-8")
    print(f"{DST.name}: {len(html) / 1024:.0f} KB，{count} 张图，{len(found)} 个交互图表")


if __name__ == "__main__":
    main()

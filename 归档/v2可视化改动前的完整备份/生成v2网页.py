"""把 全屋智能照明Agent设计-v2.md 转成单文件 HTML。用法：python3 生成v2网页.py
样式沿用 v1 的 HTML；图片换成内联 SVG，离线可看。需要 Python 包 markdown。"""
import pathlib
import re

import markdown
from markdown.extensions.toc import slugify_unicode

HERE = pathlib.Path(__file__).parent
SRC = HERE / "全屋智能照明Agent设计-v2.md"
DST = HERE / "全屋智能照明Agent设计-v2.html"
V1 = HERE / "全屋智能照明Agent设计.html"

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

    v1 = V1.read_text(encoding="utf-8")
    style = v1[v1.index("<style>"):v1.index("</style>") + len("</style>")]
    title = re.search(r"^# (.+)$", text, flags=re.M).group(1)
    html = (f'<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>{title}</title>\n{style}\n</head>\n'
            f'<body>\n<nav><p class="t">目录</p>{md.toc}</nav>\n<main>\n{body}\n</main>\n{SCRIPT}\n</body>\n</html>\n')
    DST.write_text(html, encoding="utf-8")
    print(f"{DST.name}: {len(html) / 1024:.0f} KB，{count} 张图")


if __name__ == "__main__":
    main()

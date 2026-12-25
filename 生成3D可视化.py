"""把 可视化源码/ 里的模板、引擎、场景脚本和 Three.js 合成单文件 3D数据流可视化-v2.html。
用法：python3 生成3D可视化.py。只依赖标准库，生成的网页离线可用。"""
import pathlib
import re

HERE = pathlib.Path(__file__).parent
SRC = HERE / "可视化源码"
DST = HERE / "3D数据流可视化-v2.html"
DOC = HERE / "全屋智能照明Agent设计-v2.html"


def main():
    read = lambda name: (SRC / name).read_text(encoding="utf-8")
    scenes = read("3d-场景.js")
    engine = read("3d-引擎.js").replace("/*SCENARIOS*/", scenes)
    html = read("3d.html").replace("{{THREE}}", read("three.min.js")).replace("{{ENGINE}}", engine)
    DST.write_text(html, encoding="utf-8")

    anchors = re.findall(r"'[\d.]+':'([^']+)'", re.search(r"const SEC=\{(.+?)\};", scenes).group(1))
    if DOC.exists():
        doc = DOC.read_text(encoding="utf-8")
        missing = [a for a in anchors if f'id="{a}"' not in doc]
        assert not missing, f"v2 网页里找不到这些章节锚点：{missing}"
    print(f"{DST.name}: {len(html.encode()) / 1024:.0f} KB，{len(anchors)} 个章节锚点")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Smoke-test the assembled GitHub Pages site in ``_site/``.

Checks internal links and anchors, external-resource usage, required pages,
interactive chart counts, video references and MP4 faststart layout.

Usage:  python3 scripts/build_site.py && python3 scripts/check_site.py
"""
from __future__ import annotations

import re
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "_site"

REQUIRED_PAGES = [
    "index.html",
    "videos.html",
    "diagrams.html",
    "全屋智能照明Agent设计-v2.html",
    "全屋智能照明Agent设计.html",
    "3D数据流可视化-v2.html",
    "3D数据流可视化.html",
]

errors: list[str] = []
notes: list[str] = []


def fail(message: str) -> None:
    errors.append(message)


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: set[str] = set()
        self.tags: list[tuple[str, dict[str, str]]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        data = {k: (v or "") for k, v in attrs}
        self.tags.append((tag, data))
        if data.get("id"):
            self.ids.add(data["id"])

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


def mp4_atoms(path: Path) -> list[str]:
    order: list[str] = []
    with path.open("rb") as fh:
        while True:
            head = fh.read(8)
            if len(head) < 8:
                break
            size, kind = struct.unpack(">I4s", head)
            name = kind.decode("latin1", "replace")
            if size == 1:
                size = struct.unpack(">Q", fh.read(8))[0]
            if size == 0:
                order.append(name)
                break
            if size < 8:
                raise ValueError(f"bad MP4 atom size in {path.name}")
            order.append(name)
            fh.seek(size - 8, 1)
    return order


def main() -> int:
    if not SITE.is_dir():
        print("_site/ does not exist; run scripts/build_site.py first", file=sys.stderr)
        return 2

    for page in REQUIRED_PAGES:
        if not (SITE / page).is_file():
            fail(f"missing required page: {page}")

    html_files = sorted(SITE.rglob("*.html"))
    parsers: dict[Path, PageParser] = {}
    for path in html_files:
        parser = PageParser()
        parser.feed(path.read_text(encoding="utf-8"))
        parser.close()
        parsers[path] = parser

    local_refs = 0
    external_links = 0
    for path, parser in parsers.items():
        for tag, attrs in parser.tags:
            for attr in ("href", "src", "poster"):
                value = attrs.get(attr)
                if not value:
                    continue
                value = value.strip()
                if value.startswith(("#", "mailto:", "tel:", "data:", "javascript:")):
                    if value.startswith("#") and value[1:] not in parser.ids:
                        fail(f"{path.relative_to(SITE)}: missing same-page anchor {value}")
                    continue
                if value.startswith(("http://", "https://", "//")):
                    rel = attrs.get("rel", "")
                    if attr in ("src", "poster") or (tag == "link" and rel != "canonical"):
                        fail(f"{path.relative_to(SITE)}: external resource not allowed: {value}")
                    else:
                        external_links += 1
                    continue

                local_refs += 1
                parts = urlsplit(value)
                raw_path = unquote(parts.path)
                if raw_path.startswith("/"):
                    target = (SITE / raw_path.lstrip("/")).resolve()
                else:
                    target = (path.parent / raw_path).resolve()
                try:
                    target.relative_to(SITE.resolve())
                except ValueError:
                    fail(f"{path.relative_to(SITE)}: link escapes site: {value}")
                    continue
                if not target.exists():
                    fail(f"{path.relative_to(SITE)}: broken local reference: {value}")
                    continue
                if parts.fragment and target.suffix == ".html":
                    target_parser = parsers.get(target)
                    if target_parser is None:
                        target_parser = PageParser()
                        target_parser.feed(target.read_text(encoding="utf-8"))
                    frag = unquote(parts.fragment)
                    if frag not in target_parser.ids:
                        fail(f"{path.relative_to(SITE)}: missing anchor {value}")

    # The generated HTML pages and their assets are expected to be there.
    for page in ("index.html",):
        text = (SITE / page).read_text(encoding="utf-8")
        for href in (
            "全屋智能照明Agent设计-v2.html",
            "3D数据流可视化-v2.html",
            "videos.html",
            "diagrams.html",
        ):
            if href not in text:
                fail(f"{page}: expected link to {href}")

    v2 = SITE / "全屋智能照明Agent设计-v2.html"
    v2_text = v2.read_text(encoding="utf-8")
    v2_ids = parsers[v2].ids
    if len(re.findall(r'class="viz" data-viz="', v2_text)) != 6:
        fail("v2 page should contain exactly 6 interactive charts")
    if len(re.findall(r"<figure>", v2_text)) != 7:
        fail("v2 page should contain exactly 7 inline diagrams")
    if len(re.findall(r"<h2\b", v2_text)) < 14:
        fail("v2 page is missing chapters")

    # Every section referenced by the 3D scene script must exist in the v2 HTML.
    scene = (ROOT / "可视化源码" / "3d-场景.js").read_text(encoding="utf-8")
    sec = re.search(r"const SEC=\{(.+?)\};", scene)
    if not sec:
        fail("cannot find SEC anchor map in 可视化源码/3d-场景.js")
    else:
        anchors = re.findall(r"'[\d.]+':'([^']+)'", sec.group(1))
        for anchor in anchors:
            if anchor not in v2_ids:
                fail(f"3D scene anchor missing from v2 HTML: {anchor}")
        notes.append(f"3D → v2 anchors: {len(anchors)}")

    three_d = (SITE / "3D数据流可视化-v2.html").read_text(encoding="utf-8")
    if "const DOC='全屋智能照明Agent设计-v2.html'" not in three_d:
        fail("3D v2 page does not point back to 全屋智能照明Agent设计-v2.html")

    # Videos: five <video> elements, five unique MP4 sources, faststart layout.
    video_text = (SITE / "videos.html").read_text(encoding="utf-8")
    if len(re.findall(r"<video\b", video_text)) != 5:
        fail("videos.html should contain exactly 5 <video> elements")
    sources = re.findall(r'<source\s+src="([^"]+)"', video_text)
    if len(sources) != 5 or len(set(sources)) != 5:
        fail(f"videos.html should reference 5 unique MP4 sources, found {len(sources)}")
    for src in sources:
        target = SITE / unquote(src)
        if not target.is_file():
            fail(f"missing video: {src}")
            continue
        size = target.stat().st_size
        if size < 100_000:
            fail(f"video looks too small: {src} ({size} bytes)")
        try:
            atoms = mp4_atoms(target)
        except ValueError as exc:
            fail(str(exc))
            continue
        if "ftyp" not in atoms or "moov" not in atoms or "mdat" not in atoms:
            fail(f"not a normal MP4: {src} ({atoms[:6]})")
        elif atoms.index("moov") > atoms.index("mdat"):
            fail(f"MP4 is not faststart (moov after mdat): {src}")

    videos = list((SITE / "演示视频").glob("*.mp4"))
    if len(videos) != 5:
        fail(f"expected 5 MP4 files under _site/演示视频, found {len(videos)}")

    diagrams = list((SITE / "架构图").glob("*.svg"))
    if len(diagrams) != 7:
        fail(f"expected 7 v2 SVG diagrams, found {len(diagrams)}")

    # Sanity: no absolute local paths or macOS metadata leaked into the site.
    for path in SITE.rglob("*"):
        if path.name == ".DS_Store":
            fail(f"macOS metadata file present: {path.relative_to(SITE)}")
        if path.suffix.lower() in {".html", ".css", ".js", ".svg", ".txt"}:
            text = path.read_text(encoding="utf-8", errors="ignore")
            if "/Users/" in text or "file://" in text:
                fail(f"absolute local path leaked in {path.relative_to(SITE)}")

    if not (SITE / ".nojekyll").is_file():
        fail("_site/.nojekyll is missing")

    total_bytes = sum(p.stat().st_size for p in SITE.rglob("*") if p.is_file())
    print(
        f"site check: {len(html_files)} HTML pages, {local_refs} local references, "
        f"{external_links} external links, {len(videos)} faststart MP4 videos, "
        f"{len(diagrams)} SVG diagrams, {total_bytes / 1024 / 1024:.1f} MiB"
    )
    for note in notes:
        print(f"  {note}")
    if errors:
        print(f"\nFAILED with {len(errors)} problem(s):")
        for error in errors[:100]:
            print(f"  - {error}")
        if len(errors) > 100:
            print(f"  ... and {len(errors) - 100} more")
        return 1
    print("OK: all links, anchors, diagrams, charts and videos look good.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

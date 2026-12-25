#!/usr/bin/env python3
"""Assemble the GitHub Pages static site into ``_site/``.

The generated HTML pages in the repository root are the source of truth.  This
script copies only the files the website needs and never modifies the source
documents, videos or diagrams.

Usage:  python3 scripts/build_site.py
"""
from __future__ import annotations

import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_site"

# Hand-written landing pages and the two versions of the generated docs.
PAGE_FILES = [
    "index.html",
    "videos.html",
    "diagrams.html",
    "全屋智能照明Agent设计-v2.html",
    "全屋智能照明Agent设计.html",
    "3D数据流可视化-v2.html",
    "3D数据流可视化.html",
]

# v2 figures: 01-03 carry the -v2 suffix; 05-08 were redrawn for v2 in place.
DIAGRAM_FILES = [
    "01-总体架构-v2.svg",
    "01-总体架构-v2.png",
    "02-请求时序-v2.svg",
    "02-请求时序-v2.png",
    "03-安全控制管线-v2.svg",
    "03-安全控制管线-v2.png",
    "05-对象与信任链.svg",
    "05-对象与信任链.png",
    "06-指令状态机与网关判定.svg",
    "06-指令状态机与网关判定.png",
    "07-两级指令与回读确认.svg",
    "07-两级指令与回读确认.png",
    "08-唤醒可靠性时间线.svg",
    "08-唤醒可靠性时间线.png",
]

ASSET_DIRS = ["assets"]
VIDEO_SOURCE_DIR = "演示视频"


def main() -> None:
    if OUT == ROOT or ROOT not in OUT.parents:
        raise SystemExit(f"refusing to build outside the repository: {OUT}")
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)

    for name in PAGE_FILES:
        shutil.copy2(ROOT / name, OUT / name)

    for name in DIAGRAM_FILES:
        target = OUT / "架构图" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "架构图" / name, target)

    for name in ASSET_DIRS:
        shutil.copytree(ROOT / name, OUT / name)

    video_dir = OUT / VIDEO_SOURCE_DIR
    video_dir.mkdir(parents=True, exist_ok=True)
    videos = sorted((ROOT / VIDEO_SOURCE_DIR).glob("*.mp4"))
    if not videos:
        raise SystemExit("no MP4 files found in 演示视频/")
    for video in videos:
        shutil.copy2(video, video_dir / video.name)

    # The Actions deployment does not run Jekyll, but keep this for safety if
    # someone later switches the Pages source to a branch.
    (OUT / ".nojekyll").write_text("", encoding="utf-8")

    total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(
        f"built {OUT.relative_to(ROOT)}/: {len(PAGE_FILES)} pages, "
        f"{len(DIAGRAM_FILES) // 2} v2 diagrams, {len(videos)} videos, "
        f"{total / 1024 / 1024:.1f} MiB"
    )


if __name__ == "__main__":
    main()

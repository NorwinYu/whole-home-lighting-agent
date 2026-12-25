# 开源前检查（Open-source checklist）

- **检查日期**：2026-12-25
- **目标仓库**：`NorwinYu/whole-home-lighting-agent`（public）
- **发布地址**：<https://norwinyu.github.io/whole-home-lighting-agent/>
- **许可**：MIT（正文、代码、图表、视频）；第三方 Three.js r160 同为 MIT

## 1. 敏感信息与隐私

- [x] 用正则扫描凭据模式（API key / secret / token / password / 私钥 / `ghp_` / `sk-` / `AKIA` 等）：
      **没有真实凭据**。匹配到的只有 `token` 这个词本身，以及 Three.js 压缩代码里的 11 位数字常量。
- [x] 扫描邮箱、手机号、IP：未发现真实个人联系方式或内网地址。
- [x] 扫描本机绝对路径：4 个归档脚本与 `归档/说明.md` 里出现过 `/Users/...`、`/tmp/...`，
      已全部改成基于 `__file__` 的相对路径；正文和产物中没有残留。
- [x] 检查 `.DS_Store` / `__pycache__` / `node_modules` / 编辑器目录：删除了根目录 `.DS_Store`；
      `.gitignore` 拦住 `_site/`、`__pycache__/`、`*.pyc`、`.venv/`、`.idea/`、`.vscode/` 等。
- [x] 全文扫描公司名、简历、面试官等外部上下文：未发现；正文只讨论公开的设计问题。
- [x] 作者身份（GitHub 账号、LICENSE 中的版权人）是主动公开的，不视为泄漏。
- [x] 视频与截图均来自本项目自己的页面/生成物，没有真实用户数据；示例中的姓名“小明”、
      `home_8842`、`user_1001` 等均为合成示例。

## 2. 许可与第三方

- [x] 已添加根目录 `LICENSE`（MIT，Copyright 2026 Norwin Yu）。
- [x] 第三方依赖只有 **Three.js r160**（`可视化源码/three.min.js` 及其内联副本）。
      原文件保留 `@license` 头：`Copyright 2010-2023 Three.js Authors`、`SPDX-License-Identifier: MIT`。
- [x] `THIRD_PARTY_NOTICES.md` 记录了 Three.js 的版本、文件位置、版权与链接。
- [x] 其余正文、图表、代码、参考实现、视频均为本项目原创。
- [x] GitHub Actions 里用到的 `actions/*` 属于 GitHub 官方 Action，不在本仓库再分发。

## 3. 规模、大文件与可搬运性

- [x] 全仓库（不含 `.git` / `_site`）约 **103 MiB**，**242 个文件**。
- [x] 最大文件是 `演示视频/v1-3D主流程演示-高清.mp4`（12.6 MB），低于 GitHub 的 100 MB 单文件限制，
      **不需要 Git LFS**。
- [x] 5 个 MP4 共 27.7 MB：`v1-3D主流程演示-高清.mp4`、`v1-3D主流程演示.mp4`、`v2-3D倍速播放演示.mp4`、
      `v2-3D数据流演示.mp4`、`v2-网页图表演示.mp4`。
- [x] 3 个 MP4 原先 `moov` 原子在文件尾部（影响边下边播和拖动进度条）。已用
      `ffmpeg -i in -map 0 -c copy -map_metadata 0 -movflags +faststart out` **无损重封装**；
      现在 5 个文件全部是 `ftyp … moov … mdat`。时长、分辨率、编码、帧数与重封装前一致。
- [x] 视频均为 H.264（Constrained Baseline / High，Level 4.0），无音轨；Chrome 159 实测 5 段都可播放。
- [x] 归档目录（v1 源码、改版前备份、分段初稿、过程截图）是有意保留的，不计入站点产物。

## 4. 网站与 GitHub Pages

- [x] 新增根首页 `index.html`、视频播放页 `videos.html`、架构图鉴 `diagrams.html`、`assets/`
      （样式 / favicon / 5 张视频封面）。
- [x] 五个视频用原生 `<video controls playsinline preload="metadata">` + MP4 `<source>` 呈现，
      带 `poster`、时长、分辨率、大小和 MP4 下载链接。
- [x] 静态站点由 `scripts/build_site.py` 复制到 `_site/`（7 个页面、7 张 v2 架构图、5 个视频，
      约 32.6 MiB）；`scripts/check_site.py` 校验内部链接、锚点、图表数、视频数和 faststart。
- [x] 所有页面资源都用相对路径；没有外链字体 / 脚本 / 图片请求，可离线打开，也可部署在
      `https://<user>.github.io/<repo>/` 子路径下。
- [x] 39 步 3D 演示引用的 27 个章节锚点全部存在于 v2 网页；v2 网页的 6 个交互图表和 7 张内联图都在。
- [x] `.github/workflows/pages.yml`：push 到 `main` 后先跑 43 项参考实现验证 + 图表算法核对，
      再构建并检查 `_site/`，最后用 `actions/deploy-pages` 发布。
- [x] 相对路径与 GitHub Pages 子路径已在本地 `http://127.0.0.1/` 与部署后的 URL 验证。

## 5. 发布前的功能验证

| 检查 | 结果 |
| --- | --- |
| `python3 参考实现/verify.py` | **43 项全部通过** |
| `node 可视化源码/核对算法.js` | **一致**（20000 组网关判定 + 2000 组照明/时间用例 + 8 行唤醒故障表） |
| 重新运行生成脚本到临时目录再比对 | v2 网页、3D 页面与仓库内文件**逐字节一致** |
| `python3 scripts/build_site.py && python3 scripts/check_site.py` | 101 个本地引用、27 个 3D 锚点、5 个 faststart MP4 全部通过 |
| Chrome 无头实播 5 个视频 | 5/5 `readyState=4`，`videoWidth/videoHeight` 正确，播放正常 |
| 移动端宽度 390px | 首页 / 视频页 / 架构图页 `scrollWidth == innerWidth`，无横向溢出 |

## 6. 仍需注意

- 这是**系统设计 + 设计验证**作品，不是生产固件；仿真数据为合成负载，不能当作线上指标。
  正文附录 C 已列出仍需用真实数据校准的参数（租约时长、存在阈值、延迟预算等）。
- 若后续修改正文 / 架构图 / 3D 源码，记得重新运行生成脚本，并跑一遍上面的验证与 `check_site.py`。
- 若要改许可证或公开范围，请先确认所有原创内容的归属；本次按用户“做开源前检查、把所有东西上传”的
  要求，采用 MIT 许可并创建 **public** 仓库。

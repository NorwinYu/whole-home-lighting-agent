# 全屋智能照明 Agent 设计方案

> **题目**：用户说“我要睡觉了，把家里的灯调好，明早七点叫醒我”。请设计一套 AI Agent，接入百万级照明设备。

![v2 3D 数据流演示截图](assets/posters/dataflow-v2.jpg)

**在线浏览：<https://norwinyu.github.io/whole-home-lighting-agent/>**

[![Deploy GitHub Pages](https://github.com/NorwinYu/whole-home-lighting-agent/actions/workflows/pages.yml/badge.svg)](https://github.com/NorwinYu/whole-home-lighting-agent/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

这是一套完整的系统设计作品：**v2 详细设计 + 可运行的参考实现 + 交互网页 + 3D 数据流演示 + 架构图 + 演示视频**。

核心主张是：**模型只听懂和规划，不执行。** 系统把身份、家庭、时间和执行位置封存在模型看不到的“信封”里，模型只能写提案；安全控制层把提案编译成可验证、可撤销、可审计的指令。

## 在线入口

| 页面 | 内容 |
| --- | --- |
| [首页](https://norwinyu.github.io/whole-home-lighting-agent/) | 作品集入口与全站导航 |
| [v2 详细设计](https://norwinyu.github.io/whole-home-lighting-agent/全屋智能照明Agent设计-v2.html) | 14 章 + 4 个附录，内联 7 张架构图和 6 个交互图表 |
| [3D 数据流演示 v2](https://norwinyu.github.io/whole-home-lighting-agent/3D数据流可视化-v2.html) | 5 个场景、39 步；每一步都能跳回正文的对应小节 |
| [演示视频](https://norwinyu.github.io/whole-home-lighting-agent/videos.html) | 5 段 H.264 MP4，浏览器内直接播放 |
| [架构图](https://norwinyu.github.io/whole-home-lighting-agent/diagrams.html) | v2 的 7 张图，SVG 可无损放大 |

网页和图表都是**单文件、离线可打开**；站点资源全部使用相对路径，可以直接部署在 GitHub Pages 的项目子路径下。

## v2 收紧的五个机制

| 机制 | 解决的问题 | 位置 |
| --- | --- | --- |
| 信封与提案分离 | 提示注入改写身份或家庭；指令被伪造 | §2.3、§6.1 |
| 优先级 + 租约的统一仲裁 | 迟到的指令覆盖手动结果；自动化把刚调好的灯改回去 | §6.6、§7.4 |
| 双序号 `cloud_seq` / `local_seq` | 离线和手动写入让单一版本号分叉 | §7.3 |
| 两级指令：家庭级指令 + 网关本地扇出 | 组播没有逐台确认；“14 条指令”和“一条场景指令”的矛盾 | §7.1、§7.7 |
| 唤醒可靠性模型 | 网关掉电、时钟不可信、错过触发 | §7.9 |

方案按七段链路展开：**感知与上下文 → 理解与规划 → 安全控制 → 指令可靠执行 → 端边云协同 → 照明领域模型 → 评测**。每一章都写到了协议、状态机和故障场景的粒度，并明确区分了“已验证的结论”和“仍是假设的参数”（见附录 C）。

## 仓库结构

```text
.
├── index.html                       # GitHub Pages 入口（新写的静态首页）
├── videos.html / diagrams.html      # 视频播放页 / 架构图鉴
├── assets/                          # 首页样式、favicon、视频封面图
├── 全屋智能照明Agent设计-v2.md       # 正文源文件（1,784 行）
├── 全屋智能照明Agent设计-v2.html     # 网页版：7 张内联 SVG + 6 个交互图表
├── 3D数据流可视化-v2.html            # 3D 数据流演示（单文件 WebGL）
├── 全屋智能照明Agent设计.md/.html     # v1 正文（保留对照）
├── 3D数据流可视化.html               # v1 的 3D 演示
├── 参考实现/                         # 协议、仿真、照明计算、Schema、43 项验证
├── 可视化源码/                       # 图表算法、3D 场景与引擎源码
├── 架构图/                           # v1/v2 架构图的 SVG + PNG + 生成脚本
├── 演示视频/                         # 5 段 MP4 录屏（已做 faststart 重封装）
├── 归档/                             # v1 源码、改版前备份、分段初稿、过程截图
├── scripts/                          # build_site.py / check_site.py
├── .github/workflows/pages.yml      # GitHub Actions：检查 → 构建 → 部署 Pages
├── OPEN_SOURCE_CHECKLIST.md          # 开源前检查记录
├── THIRD_PARTY_NOTICES.md            # 第三方许可（Three.js r160）
├── LICENSE                           # MIT
└── requirements.txt                  # 仅 jsonschema + markdown
```

## 本地运行

### 看网页

```bash
# 方式 A：直接构建并预览 GitHub Pages 产物
python3 scripts/build_site.py
python3 scripts/check_site.py
python3 -m http.server 8000 --directory _site
# 打开 http://localhost:8000/

# 方式 B：在仓库根目录预览
python3 -m http.server 8000
```

`_site/` 只包含网站真正需要的页面、v2 架构图和视频（约 33 MiB），不影响根目录的源文件。

### 跑验证

```bash
python3 -m pip install -r requirements.txt

cd 参考实现 && python3 verify.py     # 43 项检查，默认 200 个仿真种子
cd .. && node 可视化源码/核对算法.js   # 交互图表算法 ↔ Python 参考实现逐条比对
```

`verify.py` 覆盖：协议判定与网关仲裁、200 组随机故障仿真（对比 v1 / v2 规则）、调光曲线与日出渐亮、
时间解析与夏令时、提案 Schema 的正例与拒绝例。仿真结果是设计验证，不是线上指标。

### 重新生成产物

正文、图表和架构图都从源码生成；改完后在仓库根目录依次执行：

```bash
python3 架构图/生成v2图.py     # 架构图 SVG（装了 rsvg-convert 时同时生成 PNG）
python3 生成v2网页.py          # v2 网页版（依赖 markdown 包）
python3 生成3D可视化.py        # 3D 页面，同时检查 39 步的章节锚点是否存在
node 可视化源码/核对算法.js     # 图表算法核对
```

仓库里现有的 `全屋智能照明Agent设计-v2.html` 和 `3D数据流可视化-v2.html` 与生成脚本的重新输出**逐字节一致**。
`归档/` 里的旧脚本也已把写死的本机路径改成相对路径，方便复现。

## GitHub Pages 部署

推送到 `main` 会触发 [`.github/workflows/pages.yml`](.github/workflows/pages.yml)：

1. 安装 `requirements.txt`，运行 `参考实现/verify.py`（43 项）；
2. 运行 `可视化源码/核对算法.js`；
3. 运行 `scripts/build_site.py` 生成 `_site/`；
4. 运行 `scripts/check_site.py`：内部链接与锚点、6 个交互图表、7 张 SVG、5 个 MP4 的
   `moov-before-mdat`（faststart）都会检查；
5. 上传 Pages artifact 并用 `actions/deploy-pages` 发布。

如果 fork 到自己的账号：**Settings → Pages → Source 选 GitHub Actions**，然后 push 到 `main` 即可。
页面没有用到 Jekyll 或任何绝对路径（`assets/site.css` 只有内联样式体系，没有外链字体/脚本）。

## 开源前检查

发布前已做过一遍扫描与清理，详见 [`OPEN_SOURCE_CHECKLIST.md`](OPEN_SOURCE_CHECKLIST.md)：

- 没有凭据、token、私钥、邮箱或手机号；仅有三方 minified JS 的误报数字；
- 删除了 `.DS_Store`，用 `.gitignore` 拦住 `_site/`、`__pycache__/`、编辑器垃圾；
- 归档脚本里 4 处写死的本机绝对路径（用户目录 / `/tmp`）已改成基于 `__file__` 的相对路径；
- Three.js r160 的 MIT 许可头部保留，并写入 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)；
- 5 个 MP4 最大的 12.6 MB，未超过 GitHub 100 MB 单文件限制，不需要 LFS；已全部做无损 faststart 重封装，
  支持网页上边下边播 / 拖动进度条；
- 站内资源全部本地化，无外部请求；所有 HTML 页面可在 `file://` 或 GitHub Pages 子路径下打开。

## 边界与声明

- 这是一个**系统设计 + 设计验证**作品，不是可直接上线的固件或云服务；`参考实现/` 是协议的参考模型。
- 仿真的负载是合成的，碰撞频率有意高于真实家庭；它用来检查“有没有违反不变量”，不能用来估计线上比例。
- 规模、延迟、租约时长、存在感知阈值等仍是假设，落地前需要真实数据校准；正文附录 C 列出了全部待校准项。
- 参考实现没有建模组播、回读、签名与能力凭证（正文相关章节有设计，代码里是简化）。
- 许可：**MIT**。第三方组件见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。

---

如果这套设计对你有帮助，欢迎在 GitHub 上 star、开 issue 讨论，或者直接提 PR 把“待校准项”用真实数据补上。

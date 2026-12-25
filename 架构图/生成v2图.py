"""生成 v2 的七张架构图（图 1 至图 3 的 v2 版，和图 5 至图 8；图 4 已被图 6 取代）。用法：python3 生成v2图.py
输出 SVG；如果装了 rsvg-convert，同时输出 3200 像素宽的 PNG。"""
import pathlib
import shutil
import subprocess
from xml.sax.saxutils import escape

HERE = pathlib.Path(__file__).parent
FONT = "'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans CJK SC',Arial,sans-serif"
STY = {
    "blue": ("#EEF3FD", "#4A7BD0"), "green": ("#EAF5E5", "#5A9E3C"), "amber": ("#FFF5DF", "#C98A12"),
    "red": ("#FDECEA", "#D9534F"), "gray": ("#F1F2F4", "#6B7280"), "purple": ("#F3EEFC", "#7B5CC4"),
    "white": ("#FFFFFF", "#94A3B8"),
}
INK, MUTED, LINE = "#1F2937", "#475569", "#475569"


def width(s, size):
    return sum(size if ord(c) > 0x2E7F else size * 0.56 for c in s)


class Svg:
    def __init__(self, w, h, title, subtitle):
        self.w, self.h, self.p = w, h, []
        self.text(40, 51.4, title, 26, "700", "start", "#0F172A")
        self.text(40, 81, subtitle, 14, "normal", "start", MUTED)

    def text(self, x, y, s, size=13, weight="normal", anchor="middle", fill=INK):
        self.p.append(f'<text font-family="{FONT}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" '
                      f'font-weight="{weight}" x="{x:.1f}" y="{y:.1f}">{escape(s)}</text>')

    def panel(self, x, y, w, h, title, fill="#FAFBFC", stroke="#CBD5E1"):
        self.p.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="1.4"/>')
        if title:
            self.text(x + 20, y + 31.4, title, 15, "700", "start", "#0F172A")

    def box(self, x, y, w, h, lines, style="blue", size=13, bold_first=True, dashed=False, fill=None):
        f, s = STY[style]
        dash = ' stroke-dasharray="5 4"' if dashed else ""
        self.p.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill or f}" stroke="{s}" stroke-width="1.6"{dash}/>')
        lh = size + 5.8
        y0 = y + h / 2 - (len(lines) - 1) * lh / 2 + size * 0.36
        for i, ln in enumerate(lines):
            self.text(x + w / 2, y0 + i * lh, ln, size, "600" if (i == 0 and bold_first) else "normal")

    def arrow(self, pts, label=None, dashed=False, color=LINE, lx=None, ly=None, anchor="middle", lsize=12):
        d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
        dash = ' stroke-dasharray="6 5"' if dashed else ""
        self.p.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.5"{dash} marker-end="url(#ah)"/>')
        if label:
            if lx is None:
                (x1, y1), (x2, y2) = pts[len(pts) // 2 - 1], pts[len(pts) // 2]
                lx, ly = (x1 + x2) / 2, (y1 + y2) / 2 - 7
            self.label(lx, ly, label, anchor, lsize)

    def label(self, x, y, s, anchor="middle", size=12, fill=MUTED):
        w = width(s, size) + 8
        x0 = x - w / 2 if anchor == "middle" else (x - 4 if anchor == "start" else x - w + 4)
        self.p.append(f'<rect x="{x0:.1f}" y="{y - size:.1f}" width="{w:.1f}" height="{size + 5}" fill="#FFFFFF" opacity="0.92"/>')
        self.text(x, y, s, size, "normal", anchor, fill)

    def vline(self, x, y1, y2, color="#94A3B8"):
        self.p.append(f'<line x1="{x}" y1="{y1}" x2="{x}" y2="{y2}" stroke="{color}" stroke-width="1.2" stroke-dasharray="5 5"/>')

    def save(self, name):
        head = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}">'
                f'<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">'
                f'<path d="M0,0 L10,5 L0,10 z" fill="{LINE}"/></marker>'
                f'<linearGradient id="sun" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5B4A3A"/>'
                f'<stop offset="0.5" stop-color="#E9A54B"/><stop offset="1" stop-color="#FFF1C9"/></linearGradient></defs>'
                f'<rect x="0" y="0" width="{self.w}" height="{self.h}" fill="#FFFFFF"/>')
        svg = HERE / f"{name}.svg"
        svg.write_text(head + "".join(self.p) + "</svg>", encoding="utf-8")
        if shutil.which("rsvg-convert"):
            subprocess.run(["rsvg-convert", "-w", "3200", str(svg), "-o", str(HERE / f"{name}.png")], check=True)


TEAL, SLATE = ("#E3F4F1", "#2A9D8F"), ("#EEF0F4", "#5B6B82")
STY.update(teal=TEAL, slate=SLATE)


def fig1():
    g = Svg(1600, 1130, "图 1　全屋智能照明 Agent 总体架构（v2）", "模型只写提案；确定性控制层封存信封、校验并签名；网关是每台设备写入顺序的唯一裁决者。带 v2 角标的是新增或改变的组件")
    rows = [
        ("接入层", "统一入口", "blue", [("语音", "音箱端侧识别和声纹比对"), ("App · 小程序", "手动点按 · 升级验证"), ("文本 · IM", "和语音走同一条链路"), ("第三方生态", "来源标为“外部”，仲裁视同手动"), ("接入网关 *", "鉴权 · 限流", "按 request_id 去重")]),
        ("感知与上下文", "谁 · 在哪 · 何时 · 状态", "teal", [("身份与鉴权 *", "识别强度和鉴权强度分开"), ("家庭拓扑", "房间 · 设备 · 能力"), ("用户偏好 · 会话记忆", "模糊需求的缺省值"), ("设备影子 *", "带新鲜度和 local_seq 的缓存"), ("RAG 知识库", "只答知识，不答状态"), ("上下文组装 *", "系统视图 / 模型视图")]),
        ("理解与规划", "三级路由，只写提案", "purple", [("意图路由 *", "校准后的置信度"), ("L0 规则", "开关 · 调光 · 场景"), ("L1 小模型", "意图和槽位"), ("L2 大模型", "复杂 · 模糊 · 多步"), ("时间解析器 *", "确定性代码，算绝对时间"), ("澄清追问", "一次只问一个")]),
        ("安全控制层", "确定性代码，持有密钥", "red", [("0 封存信封 *", "身份 · 家庭 · 签名"), ("1 至 2 Schema", "严格模式 · 工具白名单"), ("3 至 4 目标和权限", "拓扑展开 · 五个维度"), ("5 至 6 规则和风险", "守卫 · 两段式关灯 · 分级"), ("7 计划编译", "绝对值 · 前置序号 · 快照"), ("能力凭证 *", "指令摘要 · 一次有效")]),
        ("指令执行层", "下发 · 确认 · 对账", "amber", [("指令服务 *", "核对摘要 · cloud_seq", "签名后发布"), ("到期查询 *", "问网关，不猜", "没见过就立墓碑"), ("定时服务 *", "触发前自检", "备份触发"), ("影子服务", "desired · reported", "settle_by"), ("对账服务 *", "按 local_seq 判断", "过期的期望作废"), ("MQTT Broker", "按家庭隔离", "扣除排队时长")]),
        ("家庭网关", "断网也能独立运行", "green", [("判定与仲裁 *", "去重 → 有效期 → 序号", "→ 前置条件 → 租约"), ("去重表 *", "兼作结果日志", "先落盘再应答"), ("本地定时 · 规则", "唤醒 · 家庭模式", "感应夜灯"), ("边缘小模型", "断网时识别", "常见意图"), ("策略包 *", "签名 · 离线校验", "和云端同一份"), ("扇出与回读 *", "组播 · 单播", "聚合成一条上报")]),
        ("端侧设备", "执行和上报", "slate", [("灯具 · 驱动器", "最低稳定亮度 · 调光曲线"), ("墙壁开关 · 面板", "手动控制永远有效"), ("存在 · 照度传感器", "给出概率，不是事实"), ("音箱 *", "本地兜底闹铃"), ("上电默认状态", "断连时保持当前状态")]),
    ]
    heads = {"blue": "#4A7BD0", "teal": "#2A9D8F", "purple": "#7B5CC4", "red": "#D9534F", "amber": "#C98A12", "green": "#5A9E3C", "slate": "#5B6B82"}

    def tag(right, top):
        g.p.append(f'<rect x="{right - 25:.1f}" y="{top - 5:.1f}" width="28" height="16" rx="8" fill="#1F2937"/>')
        g.text(right - 11, top + 7, "v2", 10.5, "700", fill="#FFFFFF")

    y, ys = 104, []
    for name, sub, sty, items in rows:
        h = 104 if any(len(i) > 2 for i in items) else 84
        ys.append((y, h))
        fill, stroke = STY[sty]
        g.p.append(f'<rect x="40" y="{y}" width="1240" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="1.4"/>')
        g.p.append(f'<rect x="40" y="{y}" width="150" height="{h}" rx="10" fill="{heads[sty]}"/><rect x="178" y="{y}" width="12" height="{h}" fill="{heads[sty]}"/>')
        g.text(115, y + h / 2 - 3, name, 16, "700", fill="#FFFFFF")
        g.text(115, y + h / 2 + 18, sub, 11.5, fill="#FFFFFF")
        w = (1078 - 12 * (len(items) - 1)) / len(items)
        for i, it in enumerate(items):
            new = it[0].endswith(" *")
            lines = [it[0].removesuffix(" *"), *it[1:]]
            size = 12.5
            while max(width(t, size) for t in lines) > w - 10:
                size -= 0.5
            x = 196 + i * (w + 12)
            g.box(round(x, 1), y + 10, round(w, 1), h - 20, lines, sty, size, fill="#FFFFFF")
            if new:
                tag(x + w, y + 10)
        y += h + 48

    def gap(i):
        return ys[i][0] + ys[i][1], ys[i + 1][0]

    def down(i, x, label, up=False, anchor="start"):
        a, b = gap(i)
        g.arrow([(x, b), (x, a)] if up else [(x, a), (x, b)], label, lx=x + (10 if anchor == "start" else -10), ly=(a + b) / 2 + 4, anchor=anchor, dashed=up)

    down(0, 620, "请求：文本 · 候选 · 身份结果 · request_id")
    down(1, 620, "模型视图：别名和摘要，没有设备 ID 和凭证")
    a, b = gap(2)
    mid = (a + b) / 2
    g.p.append(f'<line x1="40" y1="{mid}" x2="1280" y2="{mid}" stroke="#D9534F" stroke-width="1.6" stroke-dasharray="7 5"/>')
    g.label(330, mid + 4, "隔离边界：模型侧没有 MQTT 凭证，网络也不通", size=12.5, fill="#B4332E")
    down(2, 620, "提案：不可信输入，逐字段校验")
    down(3, 620, "编译结果 + 能力凭证")
    a, b = gap(4)
    mid = (a + b) / 2
    g.p.append(f'<line x1="40" y1="{mid}" x2="1280" y2="{mid}" stroke="#64748B" stroke-width="1.6" stroke-dasharray="7 5"/>')
    g.label(130, mid + 4, "弱网边界：可能断连", size=12.5)
    down(4, 560, "家庭级指令：幂等键 · cloud_seq · 剩余有效期 · 签名", anchor="end")
    down(4, 600, "逐设备结果 · local_seq · 离线日志", up=True)
    down(5, 560, "本地协议：组播加单播", anchor="end")
    down(5, 600, "状态回读 · 手动操作 · 传感事件", up=True)

    # 信封绕开模型：接入层直达控制层
    y0, y3 = ys[0][0] + ys[0][1] / 2, ys[3][0] + ys[3][1] / 2
    g.arrow([(1280, y0), (1306, y0), (1306, y3), (1280, y3)], color="#C2408A")
    g.p.append(f'<text font-family="{FONT}" font-size="12.5" fill="#A12F70" text-anchor="middle" font-weight="600" transform="translate(1321 {(y0 + y3) / 2}) rotate(90)">信封：身份 · 家庭 · 鉴权强度，绕开模型</text>')

    bottom = ys[-1][0] + ys[-1][1]
    g.panel(1344, 104, 216, bottom - 104, None)
    g.text(1452, 134, "横切能力", 16, "700", fill="#0F172A")
    cross = [("审计 *", "事实和内容分层", "假名化 · 可删除"), ("可观测", "trace 一直带到网关", "指标 · 日志 · 告警"), ("评测平台", "黄金集 · 仿真家庭", "红队 · 故障注入"), ("灰度与回滚 *", "按家庭分桶", "序贯检验触发回滚"),
             ("模型网关", "限流 · 降级", "成本核算"), ("策略中心 *", "声明式策略", "编译成签名策略包"), ("事后复核器 *", "独立实现", "重放每条已执行指令")]
    ch = (bottom - 104 - 60) / len(cross)
    for i, it in enumerate(cross):
        yy = 152 + i * ch
        g.box(1358, round(yy, 1), 188, round(ch - 12, 1), [it[0].removesuffix(" *"), *it[1:]], "white", 12.5)
        if it[0].endswith(" *"):
            tag(1546, yy)
    g.h = bottom + 40
    g.save("01-总体架构-v2")


def fig2():
    g = Svg(1600, 1290, "图 2　示例请求时序：睡眠场景加明早七点唤醒（v2）", "左侧是相对说话结束的时间，属于示例预算。一句话拆成一条家庭级指令和一个本地定时任务")
    keys = [("u", "用户", "gray"), ("s", "音箱", "blue"), ("a", "接入网关", "blue"), ("c", "上下文组装", "teal"), ("m", "路由 · 小模型", "purple"), ("k", "安全控制层", "red"), ("e", "指令 · 定时服务", "amber"), ("g", "家庭网关", "green"), ("l", "灯具", "slate")]
    X = {k: 150 + i * 168 for i, (k, _, _) in enumerate(keys)}
    H = 1262
    for k, name, sty in keys:
        g.box(X[k] - 70, 104, 140, 42, [name], sty, 13.5)
        g.vline(X[k], 146, H)

    def t(y, s):
        g.label(26, y + 4, s, "start", 12, "#1D4ED8")

    def msg(y, a, b, s, dashed=False, color=LINE):
        x1, x2 = X[a], X[b]
        pad = 5 if x2 > x1 else -5
        g.arrow([(x1 + pad, y), (x2 - pad, y)], s, dashed=dashed, lx=(x1 + x2) / 2, ly=y - 8, lsize=12.5, color=color)

    def note(y, h, x, w, lines, sty="amber"):
        g.box(x - w / 2, y, w, h, lines, sty, 12.5, bold_first=False)

    msg(182, "u", "s", "1 说出需求")
    t(214, "100 毫秒")
    note(196, 44, X["s"] + 20, 190, ["2 端侧识别 · 声纹比对", "小明 0.93，模板不上云"], "blue")
    t(266, "150 毫秒")
    msg(266, "s", "a", "3 文本和身份结果")
    note(280, 44, X["a"] + 10, 180, ["4 按 request_id 去重", "封存信封的身份部分"], "blue")
    msg(350, "a", "c", "5 组装请求")
    t(384, "210 毫秒")
    note(364, 44, X["c"], 230, ["6 并行读拓扑 · 偏好 · 影子", "每台设备带 local_seq 快照"], "teal")
    msg(434, "c", "m", "7 模型视图")
    t(468, "335 毫秒")
    note(448, 44, X["m"], 250, ["8 睡眠 + 唤醒，置信度 0.91", "时间由解析器算成 12-22 07:00"], "purple")
    msg(518, "m", "k", "9 提案（不可信）")
    msg(552, "a", "k", "10 信封：身份 · 家庭 · 鉴权强度，绕开模型", color="#C2408A")
    t(596, "350 毫秒")
    note(568, 60, X["k"], 330, ["11 七步校验，然后编译", "16 盏灯，排除次卧剩 14 盏；7 盏两段式关灯", "保存快照，签发能力凭证"], "red")
    msg(656, "k", "e", "12 编译结果 + 凭证")
    note(670, 44, X["e"], 220, ["13 核对摘要 · 分配 cloud_seq", "签名后发布"], "amber")
    t(742, "400 毫秒")
    msg(742, "e", "g", "14 家庭级指令 ×1")
    note(756, 44, X["g"], 250, ["15 验签 · 去重 · 有效期 · 序号 · 租约", "判定先落盘，再应答"], "green")
    t(826, "520 毫秒")
    msg(826, "g", "l", "16 组播 12 + 单播 2")
    t(864, "约 1 秒")
    msg(864, "g", "e", "17 定时任务已落盘", dashed=True)
    msg(898, "g", "s", "18 登记兜底闹铃 07:00（局域网）")
    t(934, "约 1.2 秒")
    msg(934, "e", "s", "19 汇总结果：已受理 14 台，定时任务三处就位", dashed=True)
    msg(968, "s", "u", "20 语音回复")
    g.label(X["s"] + 16, 988, "“公共区域的灯在关了，主卧留了夜灯。明天 12 月 22 日早上 7 点，我会用灯光叫醒你。”", "start", 12)
    t(1016, "3.5 秒起")
    msg(1016, "l", "g", "21 渐变后回读", dashed=True)
    msg(1050, "g", "e", "22 14 台 APPLIED", dashed=True)
    g.p.append(f'<line x1="40" y1="1082" x2="1560" y2="1082" stroke="#94A3B8" stroke-width="1.4" stroke-dasharray="8 6"/>')
    g.label(800, 1087, "次日清晨：由网关本地触发，不依赖云端", size=13.5, fill="#0F172A")
    t(1122, "06:10")
    msg(1122, "e", "g", "23 触发前自检")
    t(1158, "06:40")
    msg(1158, "g", "l", "24 日出渐亮 20 分钟")
    t(1194, "07:00")
    msg(1194, "g", "s", "25 “渐亮已完成”，音箱不响铃")
    msg(1230, "g", "e", "26 触发和完成事件，不补发", dashed=True)
    g.save("02-请求时序-v2")


def fig3():
    g = Svg(1600, 850, "图 3　安全控制管线：从提案到签名指令（v2）", "每一步都是确定性代码，任何一步不通过都不会产生指令。离线时，网关用签名策略包执行第 2 至第 6 步的同一份规则")
    g.box(40, 104, 560, 62, ["信封来源：已鉴权的会话", "身份 · 家庭 · 鉴权强度由接入层和控制层填写，模型看不到也改不了"], "blue", 13)
    g.box(640, 104, 920, 62, ["提案来源：规则 · 小模型 · 大模型（不可信输入）", "只有步骤、选择器、时间槽位、假设。模型侧没有 MQTT 凭证，也访问不到设备网段"], "red", 13, dashed=True)
    cols = [("0", "封存信封", ["身份 · 家庭 · 鉴权强度", "上下文摘要 · 策略版本", "控制层签名"], ["拦截：提案里", "出现 role"], "#4A7BD0", "blue"),
            ("1", "Schema 校验", ["严格模式，只验提案", "未知字段直接拒绝", "类型 · 枚举 · 范围"], ["拦截：", "亮度写成 150"], "#D9534F", "red"),
            ("2", "工具白名单", ["只开放照明工具", "按角色裁剪可见工具", "读写工具分开"], ["拦截：mqtt.publish", "固件升级"], "#D9534F", "red"),
            ("3", "目标解析", ["选择器展开成设备", "以家庭拓扑为准", "应急照明不可控"], ["拦截：家里没有的", "“阳台灯”"], "#D9534F", "red"),
            ("4", "权限校验", ["用户 · 家庭 · 房间", "动作 · 鉴权强度", "认不出来按访客"], ["拦截：访客关", "主卧的灯"], "#D9534F", "red"),
            ("5", "规则引擎", ["能力范围 · 频率 · 时段", "守卫求值", "不确定无人：两段式"], ["拦截：", "每秒闪烁 10 次"], "#D9534F", "red"),
            ("6", "风险分级", ["低：执行", "中：执行并播报", "高：需要 step_up"], ["例：删除全部自动化", "需要升级验证"], "#C98A12", "amber"),
            ("7", "计划编译", ["档位转绝对值", "序号 · 优先级 · 租约", "快照 · 能力凭证"], ["例：“亮一点”", "40% 编译成 60%"], "#5A9E3C", "green")]
    w, gapx, y = 178, 13.7, 214
    for i, (n, name, items, ex, head, sty) in enumerate(cols):
        x = 40 + i * (w + gapx)
        g.p.append(f'<rect x="{x:.1f}" y="{y}" width="{w}" height="238" rx="10" fill="#FFFFFF" stroke="{head}" stroke-width="1.6"/>')
        g.p.append(f'<path d="M{x:.1f},{y + 42} v-32 a10,10 0 0 1 10,-10 h{w - 20} a10,10 0 0 1 10,10 v32 z" fill="{head}"/>')
        g.text(x + w / 2, y + 27, f"{n}　{name}", 14.5, "700", fill="#FFFFFF")
        for j, it in enumerate(items):
            g.text(x + 12, y + 72 + j * 26, "· " + it, 12.5, anchor="start")
        g.box(round(x + 9, 1), y + 170, w - 18, 56, ex, sty, 12.5, bold_first=False)
        if i:
            g.arrow([(x - gapx, y + 119), (x, y + 119)])
    g.arrow([(129, 166), (129, y)])
    g.arrow([(1100, 166), (1100, 190), (321, 190), (321, y)], "提案只能从第 1 步进入", lx=640, ly=186)

    g.text(40, 494, "三种结论", 15, "700", "start", "#0F172A")
    g.box(40, 510, 480, 92, ["通过", "能力凭证绑定指令摘要，交给指令服务核对、签名、发布", "低风险直接执行，中风险执行后播报"], "green")
    g.box(560, 510, 480, 92, ["需要升级验证（高风险）", "先编译、不发布，把具体内容推到 App，用生物识别或 PIN 确认", "确认绑定编译结果的摘要，60 秒内有效，只能用一次"], "amber")
    g.box(1080, 510, 480, 92, ["拒绝", "不产生指令，告诉用户原因和能做什么", "拒绝同样写入审计"], "red")
    g.box(560, 640, 480, 54, ["通过后重新编译一次，比对摘要", "状态或策略变了就重新展示"], "amber", 12.5)
    g.arrow([(800, 602), (800, 640)])
    g.arrow([(560, 667), (280, 667), (280, 602)], "一致", lx=420, ly=660)
    g.box(40, 730, 1000, 78, ["审计（只追加）", "操作事实：主体假名 · 提案和指令摘要 · 策略版本 · 每一步的结论 · 结果，长期保留", "内容：原话等，短期保留，用家庭密钥加密，可删除"], "gray")
    g.box(1080, 730, 480, 78, ["事后复核器", "另一套独立实现，重放每条已执行指令的判断", "两边结论不一致就告警"], "purple")
    g.arrow([(140, 602), (140, 730)], dashed=True)
    g.arrow([(1300, 602), (1300, 712), (1010, 712), (1010, 730)], dashed=True)
    g.arrow([(1040, 769), (1080, 769)])
    g.save("03-安全控制管线-v2")


def fig5():
    g = Svg(1600, 790, "图 5　对象与信任链", "模型只能写提案；身份、家庭和签名都在控制层；网关验签后才判定")
    g.panel(40, 100, 1520, 190, "信任边界之外：内容不可信", "#FFF8F7", "#E8B4B0")
    g.box(70, 160, 210, 70, ["请求", "文本和候选 · 端侧声纹结果", "request_id"], "red", 12.5)
    g.box(330, 160, 220, 70, ["模型视图上下文", "别名和摘要", "没有设备 ID 和凭证"], "red", 12.5)
    g.box(640, 160, 240, 70, ["规则 · 小模型 · 大模型", "L0 / L1 / L2"], "red")
    g.box(980, 160, 260, 70, ["提案", "步骤 · 选择器 · 时间槽位 · 假设"], "red")
    g.box(1300, 160, 230, 70, ["同在这一侧", "设备名 · 房间名 · 场景名", "知识库文档 · 第三方请求"], "white", 12.5, dashed=True)
    g.arrow([(550, 195), (640, 195)])
    g.arrow([(880, 195), (980, 195)])

    g.panel(40, 310, 1520, 230, "控制层：确定性代码，持有签名密钥", "#F7FAFF", "#B7CBEE")
    y = 380
    g.box(70, y, 210, 80, ["接入层", "鉴权 · 限流", "按 request_id 去重"], "blue", 12.5)
    g.box(320, y, 210, 80, ["封存信封", "家庭 · 主体 · 鉴权强度", "上下文摘要 · 签名"], "blue", 12.5)
    g.box(570, y, 230, 80, ["七步校验", "Schema · 白名单 · 目标解析", "权限 · 规则 · 风险分级"], "blue", 12.5)
    g.box(840, y, 210, 80, ["计划编译器", "绝对值 · 前置序号", "优先级和租约 · 快照"], "blue", 12.5)
    g.box(1090, y, 200, 80, ["能力凭证", "指令内容的摘要", "短期 · 一次有效"], "purple", 12.5)
    g.box(1330, y, 200, 80, ["指令服务", "分配 cloud_seq", "签名 · 发布"], "blue", 12.5)
    for x1, x2 in ((280, 320), (530, 570), (800, 840), (1050, 1090), (1290, 1330)):
        g.arrow([(x1, y + 40), (x2, y + 40)])
    g.arrow([(175, 230), (175, y)], "已鉴权的会话", lx=185, ly=266, anchor="start")
    g.arrow([(440, y), (440, 230)], "裁剪后的上下文", lx=450, ly=365, anchor="start")
    g.arrow([(1110, 230), (1110, 300), (685, 300), (685, y)], "不可信：逐字段校验，出现身份字段即拒绝", lx=900, ly=294)

    g.panel(40, 560, 1520, 200, "家庭侧：网关是每台设备写入顺序的唯一裁决者", "#F7FBF5", "#BFDDB2")
    g.box(70, 605, 210, 56, ["墙壁开关 · App 点按", "手动写入，优先级 4"], "green", 12.5)
    g.box(70, 680, 210, 56, ["本地定时 · 自动化", "优先级 2 和 1"], "green", 12.5)
    g.box(330, 610, 430, 120, ["家庭网关的判定", "验签 → 去重 → 剩余有效期 → cloud_seq", "→ 前置条件 → 租约仲裁", "每次写入推进 local_seq"], "green")
    g.box(810, 630, 220, 80, ["设备动作", "组播加单播", "回读确认"], "green", 12.5)
    g.box(1080, 630, 170, 80, ["灯具", "执行 · 上报"], "green")
    g.box(1310, 630, 220, 80, ["状态上报和应答", "local_seq · 来源 · 租约", "逐设备的结果"], "green", 12.5)
    g.arrow([(280, 633), (330, 640)])
    g.arrow([(280, 708), (330, 700)])
    g.arrow([(760, 670), (810, 670)])
    g.arrow([(1030, 670), (1080, 670)])
    g.arrow([(1250, 670), (1310, 670)])
    g.arrow([(1390, 460), (1390, 550), (545, 550), (545, 610)],
            "家庭级指令：签名 · command_id · cloud_seq · 剩余有效期（MQTT 主题按家庭隔离）", lx=960, ly=544)
    g.arrow([(1470, 630), (1470, 460)], "上行", dashed=True, lx=1480, ly=590, anchor="start")
    g.save("05-对象与信任链")


def fig6():
    g = Svg(1600, 830, "图 6　指令状态机与网关判定", "云端不猜结果：超时就去问网关。网关先去重，再判有效期、序号和租约")
    g.panel(40, 100, 770, 690, "云端：每条指令的状态")
    g.text(330, 172, "超时重发，command_id 不变", 11.5, fill=MUTED)
    g.box(70, 185, 150, 56, ["CREATED", "已编译"], "blue")
    g.box(255, 185, 150, 56, ["SENT", "已发布"], "blue")
    g.box(440, 185, 150, 56, ["ACCEPTED", "网关已受理"], "blue")
    g.box(625, 185, 150, 56, ["APPLIED", "回读一致"], "green")
    for x in (220, 405, 590):
        g.arrow([(x, 213), (x + 35, 213)])
    g.box(70, 335, 150, 56, ["UNKNOWN", "过了截止时间无应答"], "amber", 12.5)
    g.box(255, 335, 150, 56, ["STALE", "已有更新的指令"], "gray")
    g.box(440, 335, 150, 56, ["CONFLICT", "前置条件或租约"], "amber")
    g.box(625, 335, 150, 56, ["UNREACHABLE", "回读不一致"], "red")
    for x in (330, 515, 700):
        g.arrow([(515, 241), (x, 335)])
    g.label(515, 296, "逐设备的最终结果")
    g.arrow([(290, 241), (290, 285), (145, 285), (145, 335)])
    g.box(70, 450, 150, 56, ["到期查询", "cmd/query"], "amber")
    g.arrow([(145, 391), (145, 450)])
    g.box(270, 425, 510, 44, ["网关见过这条指令：返回当时的结果，进入对应终态"], "green", bold_first=False)
    g.box(270, 487, 510, 44, ["没见过：立墓碑并返回 EXPIRED，之后即使到达也不执行"], "gray", bold_first=False)
    g.arrow([(220, 472), (270, 447)])
    g.arrow([(220, 484), (270, 509)])
    g.text(70, 580, "CONFLICT 之后", 14, "700", "start", "#0F172A")
    g.box(70, 600, 210, 60, ["CONFLICT（租约）", "应答带 holder_seq 和 age"], "amber", 12.5)
    g.box(320, 600, 230, 60, ["请求开始 ≥ 收到应答 − age ？", "只比时长，不比绝对时间"], "blue", 12.5)
    g.box(590, 600, 190, 60, ["是：重新签发一次", "新 command_id 和 based_on"], "green", 12.5)
    g.box(70, 690, 210, 60, ["CONFLICT（前置条件）", "相对调节的起点变了"], "amber", 12.5)
    g.box(320, 690, 230, 60, ["重新读状态，重新编译", "最多一次"], "blue", 12.5)
    g.box(590, 690, 190, 60, ["否：不重试", "如实告诉用户"], "gray", 12.5)
    g.arrow([(280, 630), (320, 630)])
    g.arrow([(550, 630), (590, 630)])
    g.arrow([(550, 650), (590, 705)])
    g.arrow([(280, 720), (320, 720)])

    g.panel(840, 100, 720, 690, "网关：收到指令后的判定顺序")
    rows = [
        (["① command_id 见过？", "去重表兼作结果日志"], ["返回上次的结果", "不再执行"], "green"),
        (["② 剩余有效期 ≤ 0？", "Broker 已扣掉排队时长；子设备不比较时间"], ["EXPIRED", "不执行"], "red"),
        (["③ cloud_seq ≤ 这台设备的上一条？", "云端指令之间的乱序"], ["STALE", "不执行"], "gray"),
        (["④ 前置条件是 exact，且 local_seq 变了？", "相对调节的起点已经不是编译时看到的"], ["CONFLICT", "前置条件"], "amber"),
        (["⑤ 有更高优先级的有效租约？", "并且这条指令不是“知情的交互指令”"], ["CONFLICT", "租约"], "amber"),
    ]
    for i, (dec, out, sty) in enumerate(rows):
        y = 150 + i * 86
        g.box(870, y, 380, 54, dec, "blue", 12.5)
        g.box(1310, y, 220, 54, out, sty, 12.5)
        g.arrow([(1250, y + 27), (1310, y + 27)], "是", lx=1280, ly=y + 20)
        g.arrow([(1060, y + 54), (1060, y + 86)], "否", lx=1072, ly=y + 75, anchor="start")
    g.box(870, 580, 660, 62, ["执行", "写入绝对目标值 · local_seq 加一 · 持有租约 · 记录这台设备的 cloud_seq"], "green")
    g.arrow([(1200, 642), (1200, 672)])
    g.box(870, 672, 660, 46, ["判定结果先落盘，再应答。重启后纪元加一，去重表保留"], "white", bold_first=False)
    g.text(870, 752, "v1 的顺序是 ② → ① → ③：应答丢失后，迟到的重发会被报成 EXPIRED，", 12.5, anchor="start", fill="#B4332E")
    g.text(870, 772, "尽管这条指令早已生效。", 12.5, anchor="start", fill="#B4332E")
    g.save("06-指令状态机与网关判定")


def fig7():
    g = Svg(1600, 680, "图 7　两级指令与回读确认", "云端只发一条家庭级指令；网关本地扇出，用回读代替逐台应答")
    xs = {"c": 220, "g": 760, "d": 1340}
    for key, name, sty in (("c", "指令服务（云端）", "blue"), ("g", "家庭网关", "green"), ("d", "灯具（Zigbee · 蓝牙 Mesh）", "green")):
        g.box(xs[key] - 130, 105, 260, 46, [name], sty, 14)
        g.vline(xs[key], 151, 650)

    def msg(y, a, b, s, dashed=False):
        x1, x2 = xs[a], xs[b]
        pad = 6 if x2 > x1 else -6
        g.arrow([(x1 + pad, y), (x2 - pad, y)], s, dashed=dashed, lx=(x1 + x2) / 2, ly=y - 8, lsize=12.5)

    def note(y, h, w, lines):
        g.box(xs["g"] - w / 2, y, w, h, lines, "white", 12.5, bold_first=False)

    msg(200, "c", "g", "① 家庭级指令 ×1：14 台设备的目标值、cloud_seq、有效期、签名")
    note(215, 48, 280, ["② 验签 · 去重 · 判有效期", "逐设备判序号和租约"])
    msg(292, "g", "c", "③ 判定应答：受理 14 台", dashed=True)
    msg(332, "g", "d", "④ 组播：公共区域 12 盏同时渐暗")
    msg(372, "g", "d", "⑤ 单播：主卧主灯、床头灯带（个性化目标）")
    note(388, 36, 280, ["⑥ 等渐变结束（settle_by）"])
    msg(456, "g", "d", "⑦ 回读每台设备的状态")
    msg(492, "d", "g", "状态", dashed=True)
    msg(532, "g", "d", "⑧ 不一致的设备单播补发，最多两次")
    msg(578, "g", "c", "⑨ 聚合结果：13 台 APPLIED，1 台 UNREACHABLE，附 local_seq", dashed=True)
    note(600, 40, 560, ["⑩ 后续动作由网关本地计时：两段式关灯在 10 秒后，夜灯在 15 分钟后"])
    g.save("07-两级指令与回读确认")


def fig8():
    g = Svg(1600, 700, "图 8　唤醒可靠性时间线", "灯光渐亮由网关本地触发；云端提前自检；音箱和手机兜底。目标：到点时至少有一种方式生效")
    T = {"23:05 创建": 300, "06:10 自检": 640, "06:40 渐亮开始": 900, "07:00 目标时间": 1180, "07:15 宽限期结束": 1400}
    lanes = [("家庭网关", 165, 130, "#F7FBF5", "#BFDDB2"), ("云端", 305, 110, "#F7FAFF", "#B7CBEE"),
             ("主卧音箱", 425, 90, "#FFFBF2", "#EBD3A0"), ("手机", 525, 90, "#FAFBFC", "#CBD5E1")]
    for name, y, h, fill, stroke in lanes:
        g.panel(40, y, 1520, h, None, fill, stroke)
        g.text(115, y + h / 2 + 5, name, 14, "700")
    for label, x in T.items():
        g.vline(x, 158, 615)
        g.label(x, 150, label, size=12.5, fill="#0F172A")
    g.text(470, 150, "⋯ 夜间 ⋯", 12, fill=MUTED)

    g.box(210, 180, 180, 50, ["落盘任务定义", "回复带摘要的确认"], "blue", 12.5)
    g.p.append('<rect x="900" y="180" width="280" height="50" rx="8" fill="url(#sun)" stroke="#C98A12" stroke-width="1.6"/>')
    g.label(1040, 210, "本地触发：日出渐亮 20 分钟", size=12.5, fill=INK)
    g.box(1190, 180, 200, 50, ["完成", "退出睡眠模式，撤销夜灯规则"], "green", 12.5)
    g.text(890, 268, "错过触发后重启：", 12, anchor="end", fill=MUTED)
    g.box(900, 245, 275, 38, ["在此区间：追赶到应有进度"], "white", 12.5, bold_first=False)
    g.box(1185, 245, 210, 38, ["60 秒内到位并通知"], "white", 12.5, bold_first=False)
    g.box(1405, 245, 145, 38, ["放弃并通知"], "white", 12.5, bold_first=False)

    g.box(210, 320, 180, 50, ["登记备份触发", "和触发前自检"], "blue", 12.5)
    g.box(530, 320, 220, 50, ["触发前自检", "心跳 · 摘要 · 时钟 · 灯在线"], "amber", 12.5)
    g.label(640, 393, "不通过则重试到 06:35，再启用第二通道", size=11.5)
    g.box(905, 320, 270, 50, ["网关在线却没上报触发", "补发：同一去重键，加抖动"], "blue", 12.5)
    g.box(1190, 320, 200, 50, ["网关不可达", "07:00 发手机提醒"], "red", 12.5)

    g.box(210, 445, 180, 50, ["登记兜底闹铃", "保存在音箱本地"], "blue", 12.5)
    g.box(1190, 445, 330, 50, ["到 07:00 没收到“渐亮已完成”", "在本地响铃"], "red", 12.5)

    g.box(1190, 545, 200, 50, ["时效性通知", "由云端推送"], "red", 12.5)
    g.arrow([(1390, 345), (1540, 345), (1540, 570), (1390, 570)])

    g.text(40, 648, "三层共用同一个去重键 sch_42@2026-12-22T07:00:00+08:00，同一次触发只执行一次。", 13, anchor="start")
    g.text(40, 672, "剩余风险：全屋停电并且手机关机。", 13, anchor="start", fill="#B4332E")
    g.save("08-唤醒可靠性时间线")


if __name__ == "__main__":
    for f in (fig1, fig2, fig3, fig5, fig6, fig7, fig8):
        f()
    print("done")

#!/usr/bin/env python3
"""Generate the four SVG diagrams for the lighting agent design doc."""
import html
import os
import sys

FONT = "'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans CJK SC',Arial,sans-serif"
INK = "#1F2937"
MUTED = "#475569"


def tw(s, size):
    return sum(size if ord(c) > 0x2E7F else size * 0.58 for c in s)


class SVG:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.body = []
        self.markers = {}

    def marker(self, color):
        if color not in self.markers:
            self.markers[color] = f"ah{len(self.markers)}"
        return self.markers[color]

    def rect(self, x, y, w, h, fill="#fff", stroke="#64748B", rx=8, sw=1.3, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.body.append(
            f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" '
            f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'
        )

    def text(self, x, y, s, size=13, color=INK, anchor="middle", weight="normal",
             lh=1.45, bold_first=False, rotate=None):
        lines = s.split("\n")
        L = size * lh
        y0 = y - (len(lines) - 1) * L / 2 + size * 0.36
        tr = f' transform="rotate({rotate} {x:.1f} {y:.1f})"' if rotate is not None else ""
        out = [
            f'<text font-family="{FONT}" font-size="{size}" fill="{color}" '
            f'text-anchor="{anchor}" font-weight="{weight}"{tr}>'
        ]
        for i, ln in enumerate(lines):
            fw = ' font-weight="600"' if (bold_first and i == 0) else ""
            out.append(f'<tspan x="{x:.1f}" y="{y0 + i * L:.1f}"{fw}>{html.escape(ln)}</tspan>')
        out.append("</text>")
        self.body.append("".join(out))

    def box(self, x, y, w, h, s, fill="#fff", stroke="#64748B", size=13, color=INK,
            rx=8, sw=1.3, bold_first=True, dash=None):
        self.rect(x, y, w, h, fill, stroke, rx, sw, dash)
        self.text(x + w / 2, y + h / 2, s, size, color, bold_first=bold_first)

    def label(self, x, y, s, size=12, color=MUTED, anchor="middle", bg="#FFFFFF", pad=4,
              weight="normal"):
        lines = s.split("\n")
        w = max(tw(l, size) for l in lines) * (1.07 if weight != "normal" else 1.0) + pad * 2
        h = size * 1.45 * len(lines) + pad
        if anchor == "middle":
            rx0 = x - w / 2
        elif anchor == "start":
            rx0 = x - pad
        else:
            rx0 = x - w + pad
        self.body.append(
            f'<rect x="{rx0:.1f}" y="{y - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="3" fill="{bg}"/>'
        )
        self.text(x, y, s, size, color, anchor, weight)

    def arrow(self, pts, color=MUTED, sw=1.6, dash=None):
        m = self.marker(color)
        d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
        da = f' stroke-dasharray="{dash}"' if dash else ""
        self.body.append(
            f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}"{da} marker-end="url(#{m})"/>'
        )

    def line(self, x1, y1, x2, y2, color=MUTED, sw=1.2, dash=None):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        self.body.append(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{sw}"{da}/>'
        )

    def render(self):
        defs = "".join(
            f'<marker id="{mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" '
            f'markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>'
            for c, mid in self.markers.items()
        )
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" '
            f'width="{self.w}" height="{self.h}">'
            f'<defs>{defs}</defs>'
            f'<rect x="0" y="0" width="{self.w}" height="{self.h}" fill="#FFFFFF"/>'
            + "".join(self.body) + "</svg>\n"
        )


def header(s, title, sub):
    s.text(40, 42, title, 26, "#0F172A", "start", "700")
    s.text(40, 76, sub, 14, MUTED, "start")


# ---------------------------------------------------------------- Figure 1
def fig_arch():
    W, H = 1600, 1170
    s = SVG(W, H)
    header(s, "图 1　全屋智能照明 Agent 总体架构",
           "模型只产出 Action Plan；确定性控制层校验通过后才生成设备指令；实时状态只认设备影子；断网时由家庭网关保底")
    LX, LW, LBL = 40, 1200, 150
    LH, GAP = 104, 46
    layers = [
        ("接入层", "多通道输入", "#EEF3FD", "#4A7BD0", [
            "语音\n音箱 / 智能面板", "App / 小程序\n手动控制入口", "文本 / IM",
            "传感器事件\n存在 · 照度 · 门磁", "第三方生态\nMatter / HomeKit",
            "接入网关\n鉴权 · 限流 · 会话\ntrace_id"]),
        ("感知与上下文", "身份 · 状态 · 知识", "#E6F5F2", "#2E9C8A", [
            "ASR / 声纹\n身份与房间识别", "上下文组装器\nContext Builder",
            "家庭拓扑服务\n家庭-房间-设备-能力", "用户画像 / 偏好\n会话记忆",
            "设备影子（只读）\n实时状态唯一来源", "RAG 知识库\n产品说明 · 场景知识\n历史文档（不含状态）"]),
        ("理解与规划", "分级路由", "#F1EBFB", "#7B55C7", [
            "意图路由\n按置信度与复杂度", "L0 规则 / 模板\n开关 · 调光 · 常用场景",
            "L1 小模型\n意图分类 + 槽位抽取", "L2 大模型 Planner\n复杂 · 模糊 · 多步",
            "澄清 / 追问\n信息不足时不猜", "输出：Action Plan\n结构化 JSON\n不含设备协议指令"]),
        ("安全控制层", "确定性代码", "#FDECEA", "#D9534F", [
            "Schema 校验\n工具白名单", "目标解析\nselector → device_id\n以家庭拓扑为准",
            "权限校验\n用户 · 家庭 · 房间", "规则引擎\n范围 · 频率 · 禁区设备",
            "风险分级\n高风险 / 模糊需确认", "计划编译器\nPlan → 设备指令\n快照 · 一键恢复"]),
        ("指令执行层", "可靠下发", "#FFF5DF", "#C98A12", [
            "指令服务\ncommand_id · version\nTTL（expire_at）", "ACK · 超时\n有限重试",
            "定时调度\n任务下沉网关\n云端备份触发", "设备影子服务\ndesired / reported",
            "对账服务\n事件 + 周期 + 上线", "MQTT Broker 集群\n按 home_id 分区保序"]),
        ("边缘层", "家庭网关", "#EAF5E5", "#5A9E3C", [
            "本地规则引擎\n本地场景", "本地定时器\n断网也能 07:00 唤醒",
            "边缘小模型\n常见意图 · 语音前处理", "本地影子缓存\n离线日志（恢复后上传）",
            "幂等 / 版本 / TTL\n在网关侧兜底判定", "协议适配\nZigbee · BLE Mesh\nThread · Matter · DALI"]),
        ("端侧设备", "灯具 · 开关 · 传感器", "#F1F2F4", "#6B7280", [
            "灯具 / 驱动器\n筒灯 · 灯带 · 吊灯", "墙壁开关 / 场景面板\n手动控制永远优先",
            "存在 / 照度传感器\n为场景提供事实依据", "上电默认状态\n断连时保持当前状态"]),
    ]
    y = 104
    tops = []
    for idx, (title, sub, fill, stroke, boxes) in enumerate(layers):
        sw = 2.6 if idx == 3 else 1.5
        s.rect(LX, y, LW, LH, fill, stroke, rx=10, sw=sw)
        s.rect(LX, y, LBL, LH, stroke, stroke, rx=10, sw=sw)
        s.text(LX + LBL / 2, y + LH / 2 - 11, title, 17, "#FFFFFF", weight="700")
        s.text(LX + LBL / 2, y + LH / 2 + 15, sub, 12, "#FFFFFF")
        cx0 = LX + LBL + 14
        cw = LW - LBL - 28
        n = len(boxes)
        g = 12
        bw = (cw - g * (n - 1)) / n
        for i, b in enumerate(boxes):
            s.box(cx0 + i * (bw + g), y + 13, bw, LH - 26, b, "#FFFFFF", stroke, 12.5)
        tops.append(y)
        y += LH + GAP
    bottom = tops[-1] + LH
    ax = LX + LBL + (LW - LBL) / 2

    def gap_mid(i):
        return tops[i] + LH + GAP / 2

    def down(i, x=None):
        x = ax if x is None else x
        s.arrow([(x, tops[i] + LH + 4), (x, tops[i + 1] - 4)])

    def up(i, x):
        s.arrow([(x, tops[i + 1] - 4), (x, tops[i] + LH + 4)])

    # 0-1, 1-2
    down(0); s.label(ax + 14, gap_mid(0), "请求 + 身份线索 + trace_id", anchor="start")
    down(1); s.label(ax + 14, gap_mid(1), "Context Pack（只含相关房间、设备能力和当前状态）", anchor="start")
    # 2-3 isolation boundary
    s.line(LX, gap_mid(2), LX + LW, gap_mid(2), "#D9534F", 1.6, "7 5")
    down(2)
    s.label(ax + 14, gap_mid(2), "Action Plan（结构化 JSON）", anchor="start")
    s.label(LX + LBL + 18, gap_mid(2), "隔离边界：模型侧没有 MQTT 凭证，也访问不到设备网段",
            12.5, "#B93A36", "start", weight="600")
    # 3-4
    down(3); s.label(ax + 14, gap_mid(3), "通过校验的设备指令（绝对目标值）", anchor="start")
    # 4-5 network boundary
    s.line(LX, gap_mid(4), LX + LW, gap_mid(4), "#64748B", 1.4, "7 5")
    down(4, ax - 12); up(4, ax + 12)
    s.label(ax - 26, gap_mid(4), "下行：指令 · 场景 · 定时任务（MQTT over TLS）", anchor="end")
    s.label(ax + 26, gap_mid(4), "上行：ACK · 状态上报 · 离线日志", anchor="start")
    s.label(LX + 8, gap_mid(4), "云端 / 家庭网络边界：弱网，可能断连", 12, "#334155", "start", weight="600")
    # 5-6
    down(5, ax - 12); up(5, ax + 12)
    s.label(ax - 26, gap_mid(5), "本地协议指令（组播 / 单播）", anchor="end")
    s.label(ax + 26, gap_mid(5), "状态与传感事件", anchor="start")

    # shadow read-back on right gutter
    gx = LX + LW + 24
    y_from = tops[4] + LH / 2
    y_to = tops[1] + LH / 2
    s.arrow([(LX + LW, y_from), (gx, y_from), (gx, y_to), (LX + LW + 3, y_to)], "#2E9C8A", 1.8)
    s.label(gx + 14, (y_from + y_to) / 2, "实时状态回读", 12, "#1F7A6B", weight="600")
    s.body[-1] = s.body[-1].replace("<text ", f'<text transform="rotate(-90 {gx + 14:.1f} {(y_from + y_to) / 2:.1f})" ', 1)
    s.body[-2] = ""  # drop the unrotated background

    # sidebar
    SX, SW = LX + LW + 56, W - 40 - (LX + LW + 56)
    top0 = tops[0]
    s.rect(SX, top0, SW, bottom - top0, "#F8F8FB", "#8A8FA3", rx=10, sw=1.5)
    s.text(SX + SW / 2, top0 + 24, "横切能力", 17, "#3B3F52", weight="700")
    items = [
        "全链路审计\n谁 · 为什么\n哪台设备 · 做了什么",
        "可观测\nTrace · 指标 · 日志 · 告警",
        "评测平台\n黄金集 · 仿真家庭\n红队 · 故障注入",
        "灰度发布与回滚\n模型 · Prompt · 工具\n策略 · 场景模板 · 固件",
        "模型网关\n路由 · 限流 · 降级\n成本核算",
        "配置 / 策略中心\n规则 · 权限策略\n场景模板",
    ]
    iy = top0 + 46
    ig = 12
    ih = (bottom - iy - 14 - ig * (len(items) - 1)) / len(items)
    for i, it in enumerate(items):
        s.box(SX + 14, iy + i * (ih + ig), SW - 28, ih, it, "#FFFFFF", "#8A8FA3", 13)

    s.text(LX, bottom + 34,
           "图例：实线箭头为主链路；红色虚线是模型与设备之间的隔离边界；灰色虚线是云端与家庭之间的网络边界；绿色折线表示实时状态从影子回读。",
           12.5, MUTED, "start")
    return s.render()


# ---------------------------------------------------------------- Figure 2
def fig_seq():
    W = 1600
    names = ["用户", "音箱 / 接入网关", "上下文组装", "意图路由 / Planner",
             "安全控制层", "指令服务 / 影子", "家庭网关", "灯具"]
    xs = [110 + i * 197 for i in range(8)]
    rows = [
        ("msg", 0, 1, "“我要睡觉了，把家里的灯调好，明早七点叫醒我”"),
        ("msg", 1, 2, "文本 + 声纹 + 来源设备（主卧音箱）"),
        ("note", 2, "读取身份与角色、家庭拓扑、个人偏好、\n设备影子状态、存在传感器（客厅无人）", "n"),
        ("msg", 2, 3, "Context Pack"),
        ("note", 3, "复合意图 = 睡眠场景 + 07:00 唤醒\n小模型置信度 0.91，不必调用大模型", "n"),
        ("msg", 3, 4, "Action Plan：scene.activate + schedule.create"),
        ("note", 4, "Schema → 白名单 → 目标解析 → 权限 → 规则 → 风险分级\n展开为 14 台设备，跳过次卧，保存快照 snap_77", "s"),
        ("msg", 4, 5, "设备指令批次（command_id · version · expire_at）"),
        ("msg", 5, 6, "MQTT 下发：场景指令 + 本地定时任务"),
        ("msg", 6, 7, "组播执行，3 秒渐暗"),
        ("msg", 7, 6, "ACK + 状态上报"),
        ("msg", 6, 5, "ACK / reported，影子收敛"),
        ("msg", 5, 1, "执行结果汇总：成功 14，失败 0，定时任务已落到网关"),
        ("msg", 1, 0, "“公共区域 12 盏灯已关，主卧留了 5% 夜灯；明早 7 点用灯光叫你。”"),
        ("div", "次日 06:40，本地触发，不依赖云端"),
        ("note", 6, "本地定时器触发\n按 schedule_id + 触发时间去重", "n"),
        ("msg", 6, 7, "日出渐亮 20 分钟，07:00 到目标亮度"),
        ("msg", 6, 5, "执行事件 + 审计日志上报"),
        ("note", 5, "云端备份触发器看到已执行，\n不再重复下发", "n"),
    ]
    step, y0 = 60, 190
    H = y0 + len(rows) * step + 30
    s = SVG(W, H)
    header(s, "图 2　示例请求时序：睡眠场景 + 明早七点唤醒",
           "一句话拆成“即时场景”和“定时任务”两条指令流；定时任务落到家庭网关本地执行")
    for x, nm in zip(xs, names):
        hot = nm == "安全控制层"
        s.line(x, 148, x, H - 24, "#94A3B8", 1.2, "5 5")
        s.box(x - 86, 104, 172, 44, nm, "#FDECEA" if hot else "#EEF3FD",
              "#D9534F" if hot else "#4A7BD0", 14, bold_first=True)
    y = y0
    n = 0
    for r in rows:
        if r[0] == "msg":
            n += 1
            _, a, b, t = r
            t = f"{n}. {t}"
            x1, x2 = xs[a], xs[b]
            d = 3 if x2 > x1 else -3
            s.arrow([(x1 + d, y), (x2 - d, y)], "#334155", 1.6)
            width = tw(t, 12.5)
            lo, hi = min(x1, x2), max(x1, x2)
            if width <= hi - lo - 16:
                s.label((lo + hi) / 2, y - 13, t, 12.5, INK)
            elif lo + 8 + width > W - 16:
                s.label(W - 20, y - 13, t, 12.5, INK, "end")
            else:
                s.label(lo + 8, y - 13, t, 12.5, INK, "start")
        elif r[0] == "note":
            n += 1
            _, a, t, kind = r
            t = f"{n}. {t}"
            lines = t.split("\n")
            w = max(tw(l, 12.5) for l in lines) + 28
            h = 12.5 * 1.45 * len(lines) + 14
            x = min(max(xs[a] - w / 2, 16), W - 16 - w)
            fill, stroke = ("#FDECEA", "#D9534F") if kind == "s" else ("#FFF8E1", "#D9A93A")
            s.rect(x, y - 10 - h / 2, w, h, fill, stroke, rx=6)
            s.text(x + w / 2, y - 10, t, 12.5, INK)
        else:
            s.line(30, y - 8, W - 30, y - 8, "#64748B", 1.3, "9 6")
            s.label(W / 2, y - 8, r[1], 13.5, "#0F172A", weight="700", pad=10)
        y += step
    return s.render()


# ---------------------------------------------------------------- Figure 3
def fig_safety():
    W, H = 1600, 800
    s = SVG(W, H)
    header(s, "图 3　安全控制管线：从 Action Plan 到设备指令",
           "每一步都是确定性代码，任何一步不通过都不会产生设备指令")
    s.rect(50, 100, 1500, 58, "#FDECEA", "#D9534F", rx=10, sw=1.8, dash="8 5")
    s.text(800, 129,
           "隔离边界：规则、小模型、大模型都只能返回 Action Plan（JSON）。模型侧没有 MQTT 凭证，也访问不到设备网段。",
           14.5, "#9F2F2B", weight="600")
    cards = [
        ("Schema 校验", ["JSON Schema 严格模式", "未知字段直接拒绝", "类型 · 枚举 · 数值范围"],
         "拦截：brightness = 150"),
        ("工具白名单", ["只开放照明相关工具", "按角色裁剪可见工具", "只读与写入工具分开"],
         "拦截：mqtt.publish、\n固件升级"),
        ("目标解析", ["selector → device_id", "以家庭拓扑为准", "模型不直接写设备 ID"],
         "拦截：家里不存在的\n“阳台灯”"),
        ("权限校验", ["按用户、房间、动作授权", "身份置信度低降为访客", "他人卧室默认不改"],
         "拦截：访客关主卧的灯"),
        ("规则引擎", ["取值在设备能力范围内", "开关频率限制，防频闪", "应急 / 安防灯是禁区", "单次设备数量上限"],
         "拦截：每秒闪烁 10 次"),
        ("风险分级", ["低：直接执行", "中：执行并播报摘要", "高：先确认再执行", "禁止：拒绝并说明"],
         "例：删除全部自动化\n需要确认"),
        ("计划编译", ["相对值编译成绝对值", "生成 command_id", "写入 version / expire_at", "执行前保存快照"],
         "例：“调亮一点”\n40% 编译为 60%"),
    ]
    n = len(cards)
    g = 22
    cw = (1500 - g * (n - 1)) / n
    cy, ch = 200, 262
    for i, (title, lines, bad) in enumerate(cards):
        x = 50 + i * (cw + g)
        ok_kind = i >= 5
        s.rect(x, cy, cw, ch, "#FFFFFF", "#D9534F", rx=10, sw=1.5)
        s.rect(x, cy, cw, 42, "#D9534F", "#D9534F", rx=10, sw=1.5)
        s.text(x + cw / 2, cy + 21, f"{i + 1}　{title}", 15, "#FFFFFF", weight="700")
        for j, ln in enumerate(lines):
            s.text(x + 14, cy + 68 + j * 25, "· " + ln, 12.5, INK, "start")
        s.rect(x + 10, cy + ch - 62, cw - 20, 50,
               "#EEF3FD" if ok_kind else "#FDECEA", "#4A7BD0" if ok_kind else "#E9A19E", rx=6, sw=1)
        s.text(x + cw / 2, cy + ch - 37, bad, 12, "#1E3A8A" if ok_kind else "#9F2F2B")
        if i < n - 1:
            s.arrow([(x + cw + 3, cy + ch / 2), (x + cw + g - 3, cy + ch / 2)], "#D9534F", 2)
    s.arrow([(800, 158), (800, 176), (50 + cw / 2, 176), (50 + cw / 2, cy - 3)], "#D9534F", 1.8)
    s.label(480, 176, "不可信输入", 12, "#9F2F2B", weight="600")

    # outcomes
    oy = 516
    s.text(50, oy, "三种结论", 15, "#0F172A", "start", "700")
    outs = [
        ("通过", "交给指令服务下发\n低风险直接执行，中风险执行后播报摘要", "#EAF5E5", "#5A9E3C"),
        ("需要确认", "复述计划摘要，等用户确认\n确认 token 绑定 plan_hash，60 秒内有效", "#FFF5DF", "#C98A12"),
        ("拒绝", "不执行，告诉用户原因和可行的替代做法\n同样写入审计", "#FDECEA", "#D9534F"),
    ]
    ow = (1500 - 2 * 24) / 3
    for i, (t, d, fill, stroke) in enumerate(outs):
        s.box(50 + i * (ow + 24), oy + 22, ow, 92, t + "\n" + d, fill, stroke, 13.5)
    # audit band
    ay = 680
    s.rect(50, ay, 1500, 78, "#F8F8FB", "#8A8FA3", rx=10, sw=1.5)
    s.text(800, ay + 26, "全链路审计（追加写，不可改）", 15, "#3B3F52", weight="700")
    s.text(800, ay + 54,
           "trace_id · 用户与身份置信度 · 原话 · Action Plan · 模型 / Prompt / 规则版本 · 每一步的结论 · 设备指令 · ACK 结果",
           13, MUTED)
    for x in (300, 800, 1300):
        s.arrow([(x, oy + 116), (x, ay - 3)], "#8A8FA3", 1.4, "4 4")
    return s.render()


# ---------------------------------------------------------------- Figure 4
def fig_state():
    W, H = 1600, 890
    s = SVG(W, H)
    header(s, "图 4　指令状态机与设备影子",
           "同一条指令用同一个 command_id 重发；设备侧按“过期、重复、乱序”三道判定后才执行")
    # state machine region
    s.rect(40, 100, 950, 500, "#FAFBFC", "#CBD5E1", rx=12, sw=1.4)
    s.text(60, 126, "云端指令状态机（每条指令一条记录）", 15, "#0F172A", "start", "700")
    BW, BH = 160, 56
    c = [60, 300, 540, 780]
    r1, r2, r3 = 164, 328, 492
    pal = {
        "n": ("#EEF3FD", "#4A7BD0"), "ok": ("#EAF5E5", "#5A9E3C"),
        "bad": ("#FDECEA", "#D9534F"), "wait": ("#FFF5DF", "#C98A12"),
        "end": ("#F1F2F4", "#6B7280"),
    }

    def st(x, y, name, sub, kind):
        fill, stroke = pal[kind]
        s.box(x, y, BW, BH, name + "\n" + sub, fill, stroke, 13, sw=1.6)

    st(c[0], r1, "CREATED", "已创建", "n")
    st(c[1], r1, "SENT", "已发布", "n")
    st(c[2], r1, "ACKED", "设备已确认", "n")
    st(c[3], r1, "APPLIED", "状态已收敛", "ok")
    st(c[1], r2, "RETRYING", "等待重发", "wait")
    st(c[2], r2, "FAILED", "失败", "bad")
    st(c[3], r2, "RECONCILING", "对账中", "wait")
    st(c[1], r3, "EXPIRED", "超过 expire_at", "end")
    st(c[2], r3, "SUPERSEDED", "出现更高 version", "end")

    ym = r1 + BH / 2
    for i, lab in enumerate(["发布 QoS 1", "设备 ACK", "状态一致"]):
        s.arrow([(c[i] + BW + 3, ym), (c[i + 1] - 3, ym)])
        s.label((c[i] + BW + c[i + 1]) / 2, ym - 14, lab, 12, INK, bg="#FAFBFC")
    mid12 = (r1 + BH + r2) / 2
    s.arrow([(c[1] + 50, r1 + BH + 3), (c[1] + 50, r2 - 3)])
    s.label(c[1] + 42, mid12, "ACK 超时", 12, INK, "end", bg="#FAFBFC")
    s.arrow([(c[1] + 110, r2 - 3), (c[1] + 110, r1 + BH + 3)])
    s.label(c[1] + 118, mid12, "同一 command_id\n重发 ≤ 2 次", 12, INK, "start", bg="#FAFBFC")
    s.arrow([(c[1] + BW + 3, r2 + BH / 2), (c[2] - 3, r2 + BH / 2)])
    s.label((c[1] + BW + c[2]) / 2, r2 + BH / 2 - 14, "重试耗尽", 12, INK, bg="#FAFBFC")
    s.arrow([(c[2] + 50, r1 + BH + 3), (c[2] + 50, r2 - 3)])
    s.label(c[2] + 42, mid12 - 22, "设备报错", 12, INK, "end", bg="#FAFBFC")
    s.arrow([(c[2] + BW - 12, r1 + BH + 3), (c[3] + 30, r2 - 3)])
    s.label(c[2] + BW + 62, mid12 - 14, "超时未收敛", 12, INK, "start", bg="#FAFBFC")
    s.arrow([(c[3] + 110, r2 - 3), (c[3] + 110, r1 + BH + 3)])
    s.label(c[3] + 118, mid12, "补发成功 /\n以手动为准", 12, INK, "start", bg="#FAFBFC")

    s.rect(c[1] - 14, r3 - 14, c[2] + BW - c[1] + 28, BH + 28, "none", "#6B7280", rx=10, sw=1.2, dash="6 4")
    s.text(c[0] + 100, r3 + BH / 2, "任意未完成状态\n都可能进入这两个终态", 12.5, INK)
    s.arrow([(c[0] + 190, r3 + BH / 2), (c[1] - 18, r3 + BH / 2)], "#6B7280", 1.4, "5 4")
    s.text(c[3] + 80, r3 + BH / 2, "所有终态都写审计，\n并回传给 Agent 汇总播报", 12.5, MUTED)

    # device side checks
    px, pw = 1020, 540
    s.rect(px, 100, pw, 500, "#FAFBFC", "#CBD5E1", rx=12, sw=1.4)
    s.text(px + 20, 126, "设备 / 网关收到指令后的判定顺序", 15, "#0F172A", "start", "700")
    steps = [
        ("① 过期了吗？ now > expire_at", "是：丢弃，回报 EXPIRED", "bad"),
        ("② 重复了吗？ command_id 已处理过", "是：不再执行，直接返回上次结果", "wait"),
        ("③ 乱序了吗？ version ≤ 本地已应用版本", "是：丢弃，回报 STALE", "bad"),
        ("④ 执行，记录 command_id 与 version", "上报 reported 状态并回 ACK", "ok"),
    ]
    sy, sh, sg = 150, 70, 28
    for i, (q, a, kind) in enumerate(steps):
        fill, stroke = pal[kind]
        yy = sy + i * (sh + sg)
        s.box(px + 20, yy, pw - 40, sh, q + "\n" + a, fill, stroke, 13.5, sw=1.5)
        if i < len(steps) - 1:
            s.arrow([(px + pw / 2, yy + sh + 2), (px + pw / 2, yy + sh + sg - 2)])
            s.label(px + pw / 2 + 12, yy + sh + sg / 2, "否", 12, INK, "start", bg="#FAFBFC")
    s.text(px + pw / 2, 566,
           "QoS 1 会重复投递；QoS 2 也管不到应用层重发、会话丢失\n和网关到子设备这一跳，所以这三道判定必须在业务层做。",
           12.5, "#9F2F2B")

    # shadow panel
    by = 624
    s.rect(40, by, 1520, 236, "#FAFBFC", "#CBD5E1", rx=12, sw=1.4)
    s.text(60, by + 26, "设备影子与对账", 15, "#0F172A", "start", "700")
    s.box(60, by + 50, 330, 84, "desired（期望状态）\n由指令服务写入，带 version", "#EEF3FD", "#4A7BD0", 13.5)
    s.box(430, by + 50, 400, 84, "reported（上报状态）\n设备上报，带时间和来源（Agent / 手动 / 本地规则）",
          "#EAF5E5", "#5A9E3C", 13.5)
    s.box(870, by + 50, 290, 84, "delta = desired 与 reported 的差\n持续 N 秒不为空就触发对账", "#FFF5DF", "#C98A12", 13.5)
    s.arrow([(393, by + 92), (427, by + 92)])
    s.arrow([(833, by + 92), (867, by + 92)])
    s.text(60, by + 172,
           "影子也是 Agent 读取实时状态的唯一来源。reported 超过时效会标记为 stale，Agent 不把它当事实，",
           13, MUTED, "start")
    s.text(60, by + 196, "而是先主动查询设备，查不到就按离线处理并如实告诉用户。", 13, MUTED, "start")
    s.rect(1190, by + 40, 350, 180, "#FFFFFF", "#8A8FA3", rx=8, sw=1.3)
    s.text(1206, by + 62, "对账规则", 14, "#0F172A", "start", "700")
    rules = [
        ("① 手动操作晚于 desired", "以 reported 为准，回写 desired"),
        ("② desired 仍在有效期", "用新的 command_id 补发"),
        ("③ desired 已过期", "放弃并对齐，记录告警"),
    ]
    for i, (t, d) in enumerate(rules):
        s.text(1206, by + 92 + i * 44, t, 12.5, INK, "start", "600")
        s.text(1226, by + 111 + i * 44, d, 12.5, MUTED, "start")
    return s.render()


FIGS = {
    "01-总体架构": fig_arch,
    "02-请求时序": fig_seq,
    "03-安全控制管线": fig_safety,
    "04-指令状态机与设备影子": fig_state,
}

if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name, fn in FIGS.items():
        with open(os.path.join(out, name + ".svg"), "w", encoding="utf-8") as f:
            f.write(fn())
        print("wrote", name)

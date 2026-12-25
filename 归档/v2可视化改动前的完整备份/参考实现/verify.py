"""一键核对：协议场景、故障注入仿真、照明与时间计算、提案 Schema。任何一项不符即退出码非零。
用法：python3 verify.py [仿真种子数，默认 200]
"""
from __future__ import annotations

import json
import pathlib
import sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import lighting as L
from protocol import (APPLIED, CONFLICT, EXPIRED, STALE, AccessLayer, Command, Gateway, Prio,
                      compile_adjust)
from simulate import KEYS, V1Gateway, run_many

HERE = pathlib.Path(__file__).parent
passed = []


def check(name, cond, detail=""):
    if not cond:
        print(f"FAIL  {name}  {detail}")
        sys.exit(1)
    passed.append(name)
    print(f"PASS  {name}  {detail}")


def cmd(cid, seq, desired, based_on, prio=Prio.INTERACTIVE, interactive=True, pre="lease", dev="lamp"):
    return Command(cid, dev, seq, desired, prio, interactive, based_on, pre)


OFF, ON60 = {"on": False}, {"on": True, "brightness": 60}

# ---- 1. 协议场景 ----------------------------------------------------------
# S1 ACK 丢失，重发的报文在过期之后才到
g = Gateway(["lamp"])
c = cmd("c1", 1, OFF, (1, 0))
a1 = g.on_command(c, remaining_ttl_s=8.0, now=0.0)
a2 = g.on_command(c, remaining_ttl_s=-4.0, now=12.0)
check("S1 v2 重发迟到仍返回 APPLIED，且只执行一次",
      (a1.result, a2.result, a2.duplicate, len(g.applied)) == (APPLIED, APPLIED, True, 1))
v1 = V1Gateway(["lamp"], skew=0.0)
r1 = v1.on_command(c, expire_at=10.0, now=0.0)
r2 = v1.on_command(c, expire_at=10.0, now=12.0)
check("S1 v1 同样的输入把已生效的指令报成 EXPIRED", (r1, r2) == (APPLIED, EXPIRED))

# S2 手动开灯之后，一条更早编译、仍在有效期内的关灯指令到达
g = Gateway(["lamp"])
g.write_local("lamp", ON60, Prio.MANUAL, now=10.0, source="manual")
a = g.on_command(cmd("c2", 1, OFF, (1, 0)), 5.0, now=11.0)
check("S2 迟到的指令不覆盖手动结果", (a.result, a.reason, g.state["lamp"]["on"]) == (CONFLICT, "lease", True),
      f"holder_seq={a.holder_seq} holder_age_s={a.holder_age_s}")

# S3 用户看到手动结果之后再说“关灯”
a = g.on_command(cmd("c3", 2, OFF, (1, 1)), 5.0, now=20.0)
check("S3 知情的交互指令可以覆盖手动", (a.result, g.state["lamp"]["on"]) == (APPLIED, False))

# S4 自动化即使知情也不能覆盖手动租约；本地自动化同理
g = Gateway(["lamp"])
g.write_local("lamp", ON60, Prio.MANUAL, 0.0, "manual")
a = g.on_command(cmd("c4", 1, OFF, (1, 1), Prio.AUTOMATION, False), 5.0, now=5.0)
ok_local = g.write_local("lamp", OFF, Prio.AUTOMATION, 6.0, "automation")
check("S4 自动化在手动租约内被挡住", (a.result, ok_local, g.state["lamp"]["on"]) == (CONFLICT, False, True))
a = g.on_command(cmd("c4b", 2, OFF, (1, 1), Prio.AUTOMATION, False), 5.0, now=1801.0)
check("S4 租约到期后自动化恢复生效", a.result == APPLIED)

# S5 云端指令乱序：seq 6 先到，seq 5 后到
g = Gateway(["lamp"])
g.on_command(cmd("c6", 6, ON60, (1, 0)), 5.0, 0.0)
a = g.on_command(cmd("c5", 5, OFF, (1, 0)), 5.0, 0.1)
check("S5 乱序到达的旧指令返回 STALE", (a.result, g.state["lamp"]["on"]) == (STALE, True))

# S6 两个人几乎同时说“亮一点”，都基于 40 编译
g = Gateway(["lamp"])
g.write_local("lamp", {"on": True, "brightness": 40}, Prio.INTERACTIVE, 0.0, "seed", lease_s=0)
base = g.local_seq["lamp"]
t1 = compile_adjust(40, 20)
g.on_command(cmd("a1", 1, {"brightness": t1}, base, pre="exact"), 5.0, 1.0)
a = g.on_command(cmd("a2", 2, {"brightness": compile_adjust(40, 20)}, base, pre="exact"), 5.0, 1.1)
check("S6 第二条相对调节因起点变化返回 CONFLICT", (a.result, a.reason) == (CONFLICT, "precondition"))
t2 = compile_adjust(g.state["lamp"]["brightness"], 20)
a = g.on_command(cmd("a3", 3, {"brightness": t2}, g.local_seq["lamp"], pre="exact"), 5.0, 1.3)
check("S6 重新读状态再编译一次后得到 80", (a.result, g.state["lamp"]["brightness"]) == (APPLIED, 80))

# S7 请求级幂等：同一句“亮一点”被接入层重传
level = {"v": 40}
def brighter():
    level["v"] = compile_adjust(level["v"], 20)
    return level["v"]
brighter(); brighter()
check("S7 没有 request_id 时重传会亮两档", level["v"] == 80)
level["v"], access = 40, AccessLayer()
access.handle("req_5f1a", brighter); access.handle("req_5f1a", brighter)
check("S7 按 request_id 去重后只亮一档", level["v"] == 60)

# S8 网关重启：纪元加一，去重表保留
g = Gateway(["lamp"])
c = cmd("c8", 1, ON60, (1, 0))
g.on_command(c, 5.0, 0.0)
before = g.local_seq["lamp"]
g2 = g.restart()
a = g2.on_command(c, 3.0, 2.0)
g2.write_local("lamp", OFF, Prio.MANUAL, 3.0, "manual")
check("S8 重启后重复指令不再执行，序号不回退",
      (a.result, a.duplicate, len(g2.applied), g2.local_seq["lamp"] > before) == (APPLIED, True, 2, True),
      f"{before} -> {g2.local_seq['lamp']}")

# S9 到期查询与墓碑
g = Gateway(["lamp"])
check("S9 没见过的指令被查询后立下墓碑", g.query(["c9"]) == {"c9": EXPIRED})
a = g.on_command(cmd("c9", 1, ON60, (1, 0)), 5.0, 1.0)
check("S9 立碑之后指令即使到达也不执行", (a.result, g.state["lamp"]["on"], len(g.applied)) == (EXPIRED, False, 0))

# S10 安全租约
g = Gateway(["lamp"])
g.write_local("lamp", {"on": True, "brightness": 100}, Prio.SAFETY, 0.0, "smoke_alarm")
a = g.on_command(cmd("c10", 1, OFF, g.local_seq["lamp"]), 5.0, 60.0)
m = g.write_local("lamp", OFF, Prio.MANUAL, 61.0, "manual")
check("S10 安全联动期间语音不能关灯，墙壁开关仍然有效", (a.result, m) == (CONFLICT, True))

# ---- 2. 故障注入仿真 --------------------------------------------------------
n = int(sys.argv[1]) if len(sys.argv) > 1 else 200
res = run_many(n)
print(f"\n仿真：{n} 个种子\n{'指标':<24}{'v1':>10}{'v2':>10}")
for k in KEYS:
    print(f"{k:<24}{res['v1'][k]:>10}{res['v2'][k]:>10}")
print()
v2 = res["v2"]
for k in ("double_apply", "late_apply", "manual_overridden", "misreported_at_reply",
          "misreported_final", "applied_after_reply", "shadow_diverged"):
    check(f"仿真 v2 {k} == 0", v2[k] == 0, f"v1={res['v1'][k]}")
check("仿真 v1 确实出现了手动被覆盖", res["v1"]["manual_overridden"] > 0)

# ---- 3. 照明与时间 ----------------------------------------------------------
check("调光曲线往返一致", all(abs(L.output_to_perceived(L.perceived_to_output(p / 100)) - p / 100) < 1e-9
                         for p in range(0, 101)))
check("感知 50% 约等于 18.4% 光输出", abs(L.perceived_to_output(0.5) - 0.1842) < 1e-3)
check("DALI 等级 1 和 254", abs(L.dali_level_to_output(1) - 0.001) < 1e-9 and abs(L.dali_level_to_output(254) - 1) < 1e-9)
check("日出渐亮起止色温", (L.sunrise(0)[1], L.sunrise(1)[1]) == (2200, 4000))
T = 7 * 3600
check("唤醒补偿四种情况", [L.wake_decision(t, T)[0] for t in (T - 1300, T - 600, T + 300, T + 901)]
      == ["WAIT", "CATCH_UP", "COMPRESS", "SKIP"])
check("06:50 重启时应有进度为 50%", L.wake_decision(T - 600, T) == ("CATCH_UP", 0.5))
sh = ZoneInfo("Asia/Shanghai")
t, note = L.resolve_wake_time(datetime(2026, 12, 21, 23, 5, tzinfo=sh), "tomorrow_morning", 7)
check("23:05 说明早七点", t.isoformat() == "2026-12-22T07:00:00+08:00" and note is None)
t, note = L.resolve_wake_time(datetime(2026, 12, 22, 0, 30, tzinfo=sh), "tomorrow_morning", 7)
check("00:30 说明早七点解析为当天", t.isoformat() == "2026-12-22T07:00:00+08:00" and note is not None, note)
t, note = L.resolve_wake_time(datetime(2026, 12, 21, 23, 5, tzinfo=sh), "today", 7)
check("已过去的时间不猜，交给追问", t is None)
la = "America/Los_Angeles"
f = L.next_fire(2, 30, la, datetime(2027, 3, 13, 12, 0, tzinfo=timezone.utc))
check("夏令时跳过的 02:30 顺延", f.isoformat() == "2027-03-14T03:30:00-07:00", f.isoformat())
f1 = L.next_fire(1, 30, la, datetime(2027, 11, 7, 7, 0, tzinfo=timezone.utc))
f2 = L.next_fire(1, 30, la, f1)
check("重复出现的 01:30 只触发一次", (f1.isoformat(), f2.date().isoformat()) == ("2027-11-07T01:30:00-07:00", "2027-11-08"))

# ---- 4. 提案 Schema ---------------------------------------------------------
import jsonschema

schema = json.loads((HERE / "schemas" / "proposal.schema.json").read_text(encoding="utf-8"))
jsonschema.Draft202012Validator.check_schema(schema)
validator = jsonschema.Draft202012Validator(schema)
good = json.loads((HERE / "schemas" / "proposal.example.json").read_text(encoding="utf-8"))
check("示例提案通过 Schema", not list(validator.iter_errors(good)))


def bad(name, mutate):
    doc = json.loads(json.dumps(good))
    mutate(doc)
    check(f"Schema 拒绝：{name}", bool(list(validator.iter_errors(doc))))


bad("提案里出现身份字段", lambda d: d.update(requested_by={"role": "owner"}))
bad("提案里出现 home_id", lambda d: d.update(home_id="home_0001"))
bad("步骤里出现 run_on", lambda d: d["steps"][1]["args"].update(run_on="cloud"))
bad("选择器里写 device_id", lambda d: d["steps"][0]["args"].update(scope={"type": "home", "device_id": "lamp_1"}))
bad("白名单以外的工具", lambda d: d["steps"][0].update(tool="firmware.update"))
bad("亮度 150", lambda d: d["steps"].append(
    {"step_id": "s3", "tool": "light.set", "args": {"target": {"type": "here"}, "brightness": 150}}))
bad("模型自己写解析后的时间", lambda d: d["steps"][1]["args"]["time"].update(resolved="2026-12-22T07:00:00+08:00"))
bad("既追问又给步骤", lambda d: d.update(clarification={"question": "要关哪个房间的灯？"}))

print(f"\n全部通过：{len(passed)} 项")

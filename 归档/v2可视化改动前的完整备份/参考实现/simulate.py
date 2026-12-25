"""确定性仿真加故障注入：在同一组随机故障下对比 v1（原稿规则）和 v2（本稿规则）。

故障：下行丢包、重复、在 Broker 里排队后迟到、ACK 丢失、状态上报丢失、网关时钟偏差。
负载：语音指令、自动化指令、墙壁开关手动操作，随机落在 6 盏灯上。
用法：python3 simulate.py [种子数]
"""
from __future__ import annotations

import heapq
import random
import sys
from collections import Counter
from dataclasses import replace

from protocol import APPLIED, CONFLICT, EXPIRED, STALE, Command, Gateway, Prio

CFG = dict(
    devices=6, horizon=900.0, mean_gap=2.0, ttl=10.0,
    p_loss=0.10, p_dup=0.05, p_queue=0.10, queue_max=25.0, transit_cap=0.5,
    p_up_loss=0.10, heartbeat=30.0, manual_lease=120.0, skew_max=3.0,
    mix=(0.55, 0.20, 0.25),          # 语音、自动化、手动
)
LEASES = {Prio.MANUAL: CFG["manual_lease"], Prio.INTERACTIVE: 60, Prio.AUTOMATION: 20}


class V1Gateway:
    """原稿 7.2 节的判定顺序：先判过期（比较绝对时间），再去重，再比版本。手动不推进版本。"""

    def __init__(self, devices, skew):
        self.state = {d: {"on": False, "brightness": 0} for d in devices}
        self.applied_version = {d: 0 for d in devices}
        self.seen = {}
        self.skew = skew
        self.applied = []

    def on_command(self, cmd, expire_at, now):
        if now + self.skew > expire_at:
            return EXPIRED
        if cmd.command_id in self.seen:
            return self.seen[cmd.command_id]
        if cmd.cloud_seq <= self.applied_version[cmd.device]:
            return STALE
        self.state[cmd.device] = {**self.state[cmd.device], **cmd.desired}
        self.applied_version[cmd.device] = cmd.cloud_seq
        self.seen[cmd.command_id] = APPLIED
        self.applied.append((now, cmd.device, "agent", cmd.command_id))
        return APPLIED

    def manual(self, device, desired):
        self.state[device] = {**self.state[device], **desired}


def rand_desired(rng):
    return {"on": rng.random() < 0.7, "brightness": rng.choice((5, 20, 40, 60, 80, 100))}


class Rec:
    def __init__(self, cmd, requested_at, deadline):
        self.cmd, self.requested_at, self.deadline = cmd, requested_at, deadline
        self.final = None          # 云端记录的最终状态
        self.reply = None          # 回复用户时的状态
        self.applied_at = []       # 真实执行时刻（上帝视角）
        self.parent = self.child = None   # 冲突后的一次重新签发
        self.legit_blocked = False


class Sim:
    def __init__(self, seed, variant):
        self.rng = random.Random(seed * 7919 + 1)   # 网络故障用的随机流
        workload = random.Random(seed)               # 负载用的随机流：两个版本拿到完全相同的事件
        self.v2 = variant == "v2"
        self.t, self.q, self.n = 0.0, [], 0
        self.devs = [f"lamp_{i}" for i in range(CFG["devices"])]
        skew = self.rng.uniform(-CFG["skew_max"], CFG["skew_max"])
        self.gw = Gateway(self.devs, LEASES) if self.v2 else V1Gateway(self.devs, skew)
        self.shadow = {d: dict(state={"on": False, "brightness": 0}, seq=(1, 0), ver=0,
                               source=None, t_write=-1e9, emit=-1.0) for d in self.devs}
        self.last_write = {d: (None, -1e9) for d in self.devs}
        self.gt_manual = {d: None for d in self.devs}   # 尚未被合法覆盖的最近一次手动操作
        self.cloud_seq, self.recs, self.m = 0, [], Counter()
        t = 1.0
        while t < CFG["horizon"]:
            kind = workload.choices(("voice", "auto", "manual"), CFG["mix"])[0]
            args = (kind, workload.choice(self.devs), rand_desired(workload), workload.uniform(0.1, 1.5))
            self.at(t, self.ev_manual if kind == "manual" else self.ev_request, *args)
            t += workload.expovariate(1 / CFG["mean_gap"])
        self.at(CFG["heartbeat"], self.ev_heartbeat)

    # ---- 调度 -----------------------------------------------------------
    def at(self, t, fn, *args):
        self.n += 1
        heapq.heappush(self.q, (t, self.n, fn, args))

    def run(self):
        end = CFG["horizon"] + 300
        while self.q and self.q[0][0] <= end:
            self.t, _, fn, args = heapq.heappop(self.q)
            fn(*args)
        return self.finish()

    def up_delay(self):
        return min(self.rng.expovariate(1 / 0.1), 2.0)

    # ---- 状态上报与影子 --------------------------------------------------
    def snap(self, d):
        src, tw = self.last_write[d]
        return dict(d=d, state=dict(self.gw.state[d]), source=src, t_write=tw, emit=self.t,
                    seq=self.gw.local_seq[d] if self.v2 else None,
                    ver=None if self.v2 else self.gw.applied_version[d])

    def report(self, d):
        if self.rng.random() >= CFG["p_up_loss"]:
            self.at(self.t + self.up_delay(), self.shadow_update, [self.snap(d)])

    def ev_heartbeat(self):
        if self.rng.random() >= CFG["p_up_loss"]:
            self.at(self.t + self.up_delay(), self.shadow_update, [self.snap(d) for d in self.devs])
        self.at(self.t + CFG["heartbeat"], self.ev_heartbeat)

    def shadow_update(self, snaps):
        for s in snaps:
            sh = self.shadow[s["d"]]
            if s["emit"] <= sh["emit"]:
                continue
            sh.update(state=s["state"], source=s["source"], t_write=s["t_write"], emit=s["emit"])
            if self.v2:
                sh["seq"] = s["seq"]
            else:
                sh["ver"] = s["ver"]
                for r in self.recs:      # 原稿：上报的 applied_version 等于指令版本才算 APPLIED
                    if r.cmd.device == s["d"] and r.cmd.cloud_seq == s["ver"]:
                        r.final = APPLIED

    # ---- 负载 -----------------------------------------------------------
    def ev_manual(self, _kind, d, desired, _delay):
        if self.v2:
            self.gw.write_local(d, desired, Prio.MANUAL, self.t, "manual")
        else:
            self.gw.manual(d, desired)
        self.last_write[d] = ("manual", self.t)
        self.gt_manual[d] = self.t
        self.m["manual_writes"] += 1
        self.report(d)

    def ev_request(self, kind, d, desired, delay):
        sh = self.shadow[d]
        if kind == "auto" and sh["source"] == "manual" and self.t - sh["t_write"] < CFG["manual_lease"]:
            self.m["auto_skipped_by_cloud_rule"] += 1    # 云端规则引擎的手动保护期，两版都有
            return
        self.m["requests"] += 1
        self.at(self.t + delay, self.ev_compile, kind, d, desired, self.t, sh["seq"])

    def ev_compile(self, kind, d, desired, requested_at, based_on):
        self.cloud_seq += 1
        inter = kind == "voice"
        cmd = Command(f"cmd_{self.cloud_seq}", d, self.cloud_seq, desired,
                      Prio.INTERACTIVE if inter else Prio.AUTOMATION, inter, based_on)
        self.issue(Rec(cmd, requested_at, self.t + CFG["ttl"]))

    def issue(self, rec):
        self.recs.append(rec)
        self.send(rec)
        self.at(self.t + 2, self.retry, rec)
        self.at(self.t + 4 + self.rng.random(), self.retry, rec)
        self.at(rec.deadline + 3, self.ev_reply, rec)
        if self.v2:
            self.at(rec.deadline + 0.5, self.ev_query, rec)
        else:
            self.at(rec.deadline, self.v1_timeout, rec)

    def retry(self, rec):
        if rec.final is None and self.t < rec.deadline:
            self.send(rec)

    def send(self, rec):
        if self.rng.random() < CFG["p_loss"]:
            return
        for _ in range(2 if self.rng.random() < CFG["p_dup"] else 1):
            queued = self.rng.uniform(1, CFG["queue_max"]) if self.rng.random() < CFG["p_queue"] else 0.0
            transit = min(self.rng.expovariate(1 / 0.08), CFG["transit_cap"])
            remaining = (rec.deadline - self.t) - queued     # Broker 按排队时长扣减剩余有效期
            self.at(self.t + queued + transit, self.ev_deliver, rec, remaining)

    def ev_deliver(self, rec, remaining):
        cmd, before = rec.cmd, len(self.gw.applied)
        ack = None
        if self.v2:
            ack = self.gw.on_command(cmd, remaining, self.t)
            result = ack.result
        else:
            result = self.gw.on_command(cmd, rec.deadline, self.t)
        if len(self.gw.applied) > before:
            self.on_applied(rec)
            self.report(cmd.device)
        elif ack and result == CONFLICT and ack.reason == "lease" and cmd.interactive and not ack.duplicate:
            tm = self.gt_manual[cmd.device]
            rec.legit_blocked = tm is not None and rec.requested_at >= tm
        if self.rng.random() >= CFG["p_up_loss"]:
            self.at(self.t + self.up_delay(), self.on_ack, rec, result, ack)

    def on_applied(self, rec):
        d = rec.cmd.device
        rec.applied_at.append(self.t)
        self.last_write[d] = ("agent", self.t)
        if len(rec.applied_at) > 1:
            self.m["double_apply"] += 1
        if self.t > rec.deadline + CFG["transit_cap"] + 1e-9:
            self.m["late_apply"] += 1
        tm = self.gt_manual[d]
        if tm is not None and self.t < tm + CFG["manual_lease"]:
            if rec.cmd.interactive and rec.requested_at >= tm:
                self.gt_manual[d] = None       # 用户在手动操作之后明确下的指令，覆盖是合法的
            else:
                self.m["manual_overridden"] += 1

    # ---- 云端的状态归并 --------------------------------------------------
    def on_ack(self, rec, result, ack=None):
        if not self.v2:
            if result == APPLIED or rec.final is None:
                rec.final = result
            return
        if rec.final is None:
            rec.final = result
        # 被租约挡住的交互指令：如果用户的请求晚于那次写入，带着它的序号重新签发一次。
        # 写入时刻 <= 收到 ACK 的时刻 - holder_age_s，两边只比较时长，不比较绝对时间。
        if (ack and result == CONFLICT and ack.reason == "lease" and rec.cmd.interactive
                and rec.parent is None and rec.child is None
                and rec.requested_at >= self.t - ack.holder_age_s):
            self.cloud_seq += 1
            cmd = replace(rec.cmd, command_id=f"cmd_{self.cloud_seq}", cloud_seq=self.cloud_seq,
                          based_on_seq=ack.holder_seq)
            rec.child = Rec(cmd, rec.requested_at, self.t + 5.0)
            rec.child.parent = rec
            self.m["reissued"] += 1
            self.issue(rec.child)
            self.at(rec.child.deadline + 0.5, self.ev_query, rec.child)

    def v1_timeout(self, rec):
        if rec.final is None:
            rec.final = "FAILED"

    def ev_query(self, rec):
        if rec.final is not None:
            return
        if self.rng.random() < CFG["p_loss"]:
            return self.at(self.t + 5, self.ev_query, rec)
        self.at(self.t + self.up_delay(), self.gw_query, rec)

    def gw_query(self, rec):
        result = self.gw.query([rec.cmd.command_id])[rec.cmd.command_id]
        if self.rng.random() < CFG["p_up_loss"]:
            return self.at(self.t + 5, self.ev_query, rec)
        self.at(self.t + self.up_delay(), self.on_ack, rec, result, None)

    def ev_reply(self, rec):
        rec.reply = rec.final or "UNKNOWN"

    # ---- 核对 -----------------------------------------------------------
    def finish(self):
        m = self.m
        for r in self.recs:
            m["commands"] += 1
            applied = bool(r.applied_at)
            m["applied"] += applied
            reply_t = r.deadline + 3
            if r.reply == "UNKNOWN":
                m["unknown_at_reply"] += 1
            elif (r.reply == APPLIED) != any(t <= reply_t for t in r.applied_at):
                m["misreported_at_reply"] += 1
            if any(t > reply_t for t in r.applied_at):
                m["applied_after_reply"] += 1
            if (r.final == APPLIED) != applied:
                m["misreported_final"] += 1
            m[f"final_{r.final}"] += 1
            if r.final == CONFLICT:
                m["conflict_interactive" if r.cmd.interactive else "conflict_automation"] += 1
            if r.legit_blocked and r.parent is None:
                if r.child and r.child.applied_at:
                    m["conflict_recovered"] += 1
                else:
                    m["wrongly_blocked"] += 1
                    m["blocked_reissue_failed" if r.child else "blocked_not_reissued"] += 1
        m["shadow_diverged"] += sum(self.shadow[d]["state"] != self.gw.state[d] for d in self.devs)
        return m


KEYS = ["requests", "commands", "reissued", "applied", "manual_writes", "double_apply", "late_apply", "manual_overridden",
        "misreported_at_reply", "misreported_final", "applied_after_reply", "unknown_at_reply",
        "conflict_recovered", "wrongly_blocked", "blocked_not_reissued", "blocked_reissue_failed",
        "conflict_automation", "conflict_interactive", "auto_skipped_by_cloud_rule", "shadow_diverged",
        "final_APPLIED", "final_CONFLICT", "final_STALE", "final_EXPIRED", "final_FAILED"]


def run_many(n_seeds):
    out = {}
    for variant in ("v1", "v2"):
        total = Counter()
        for seed in range(1, n_seeds + 1):
            total.update(Sim(seed, variant).run())
        out[variant] = total
    return out


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 200
    res = run_many(n)
    print(f"seeds={n}  每个种子模拟 {CFG['horizon']:.0f} 秒")
    print(f"{'指标':<24}{'v1':>10}{'v2':>10}")
    for k in KEYS:
        print(f"{k:<24}{res['v1'][k]:>10}{res['v2'][k]:>10}")

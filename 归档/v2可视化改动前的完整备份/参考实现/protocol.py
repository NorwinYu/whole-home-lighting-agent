"""全屋智能照明 Agent v2 · 指令协议参考模型。

网关是每台设备写入顺序的唯一裁决者：云端指令、手动操作、本地定时、自动化
都经过同一套判定。本文件只依赖标准库，时间由调用方传入（单调时钟，单位秒）。
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from enum import IntEnum


class Prio(IntEnum):
    ENERGY = 0        # 节能优化
    AUTOMATION = 1    # 条件自动化
    SCHEDULE = 2      # 定时任务
    INTERACTIVE = 3   # 用户当场发起的语音或 App 对话指令
    MANUAL = 4        # 墙壁开关、App 手动点按、外部控制器
    SAFETY = 5        # 人身安全（应急、安防联动）


# 写入成功后持有的租约时长（示例值）。租约期内，更低优先级的写入不能覆盖。
DEFAULT_LEASE_S = {
    Prio.ENERGY: 0,
    Prio.AUTOMATION: 60,
    Prio.SCHEDULE: 300,
    Prio.INTERACTIVE: 900,
    Prio.MANUAL: 1800,
    Prio.SAFETY: math.inf,
}

APPLIED, EXPIRED, STALE, CONFLICT = "APPLIED", "EXPIRED", "STALE", "CONFLICT"


@dataclass(frozen=True)
class Command:
    command_id: str            # 幂等键，重发时不变
    device: str
    cloud_seq: int             # 指令服务按家庭分配，单调递增
    desired: dict              # 绝对目标值
    prio: Prio
    interactive: bool          # 是否由用户当场发起
    based_on_seq: tuple        # 做决策时看到的该设备 local_seq
    precondition: str = "lease"   # "lease"：只受租约约束；"exact"：其间不能有任何写入
    lease_s: float | None = None  # 不填则按优先级取默认值


@dataclass
class Lease:
    prio: Prio
    until: float
    seq: tuple                 # 持有租约的那次写入的 local_seq
    at: float                  # 那次写入发生的时刻（网关单调时钟）


@dataclass
class Ack:
    command_id: str
    device: str
    result: str
    reason: str
    local_seq: tuple
    duplicate: bool = False
    holder_seq: tuple | None = None      # 仅 CONFLICT/lease：挡住它的那次写入
    holder_age_s: float | None = None    # 那次写入距离现在多久（时长，不是绝对时间）


class Gateway:
    """家庭网关的判定逻辑。seen、last_cloud_seq、epoch 需要落盘。"""

    def __init__(self, devices, lease_s=None, epoch=1):
        self.epoch = epoch
        self.lease_s = {**DEFAULT_LEASE_S, **(lease_s or {})}
        self.state = {d: {"on": False, "brightness": 0} for d in devices}
        self.local_seq = {d: (epoch, 0) for d in devices}
        self.last_cloud_seq = {d: 0 for d in devices}
        self.lease = {d: None for d in devices}
        self.seen = {}        # command_id -> (result, reason, 挡住它的租约)，兼作结果日志
        self.applied = []     # (now, device, source, command_id)，仅供仿真核对

    # ---- 云端指令 -------------------------------------------------------
    def on_command(self, cmd: Command, remaining_ttl_s: float, now: float) -> Ack:
        if cmd.command_id in self.seen:                        # 1. 先去重
            return self._ack(cmd, now, duplicate=True)
        if remaining_ttl_s <= 0:                               # 2. 再判过期：剩余时长
            return self._done(cmd, EXPIRED, "ttl", now)
        d = cmd.device
        if cmd.cloud_seq <= self.last_cloud_seq[d]:            # 3. 云端指令之间的乱序
            return self._done(cmd, STALE, "cloud_seq", now)
        if cmd.precondition == "exact" and self.local_seq[d] != cmd.based_on_seq:
            return self._done(cmd, CONFLICT, "precondition", now)   # 4a. 起点已经变了
        holder = self._blocking_lease(cmd.prio, cmd.interactive, cmd.based_on_seq, d, now)
        if holder is not None:                                 # 4b. 租约仲裁
            return self._done(cmd, CONFLICT, "lease", now, holder)
        self._write(d, cmd.desired, cmd.prio, now, cmd.lease_s, "agent", cmd.command_id)
        self.last_cloud_seq[d] = cmd.cloud_seq
        return self._done(cmd, APPLIED, "", now)

    def _blocking_lease(self, prio, interactive, based_on_seq, device, now):
        lease = self.lease[device]
        if lease is None or now >= lease.until or lease.prio <= prio:
            return None
        informed = based_on_seq >= lease.seq    # 发起方做决策时已经看到了这次写入
        if interactive and informed and lease.prio != Prio.SAFETY:
            return None                         # 用户看到手动结果之后再下的指令可以覆盖
        return lease

    def _done(self, cmd, result, reason, now, holder=None) -> Ack:
        self.seen[cmd.command_id] = (result, reason, holder)
        return self._ack(cmd, now)

    def _ack(self, cmd, now, duplicate=False) -> Ack:
        result, reason, holder = self.seen[cmd.command_id]
        return Ack(cmd.command_id, cmd.device, result, reason, self.local_seq[cmd.device], duplicate,
                   holder.seq if holder else None, now - holder.at if holder else None)

    # ---- 本地写入：手动、定时、自动化 ------------------------------------
    def write_local(self, device, desired, prio, now, source, lease_s=None) -> bool:
        if prio < Prio.MANUAL and self._blocking_lease(prio, False, self.local_seq[device], device, now):
            return False
        self._write(device, desired, prio, now, lease_s, source, None)
        return True

    def _write(self, device, desired, prio, now, lease_s, source, command_id):
        self.state[device] = {**self.state[device], **desired}
        epoch, n = self.local_seq[device]
        self.local_seq[device] = (self.epoch, n + 1 if epoch == self.epoch else 1)
        hold = self.lease_s[prio] if lease_s is None else lease_s
        self.lease[device] = Lease(prio, now + hold, self.local_seq[device], now)
        self.applied.append((now, device, source, command_id))

    # ---- 到期查询：云端对过了截止时间仍没有结论的指令发起 ----------------
    def query(self, command_ids):
        out = {}
        for cid in command_ids:
            if cid not in self.seen:
                self.seen[cid] = (EXPIRED, "tombstone", None)   # 墓碑：之后即使到达也不会执行
            out[cid] = self.seen[cid][0]
        return out

    # ---- 重启：纪元加一，落盘的数据保留 ---------------------------------
    def restart(self) -> "Gateway":
        g = Gateway(self.state.keys(), self.lease_s, self.epoch + 1)
        g.state = {d: dict(s) for d, s in self.state.items()}
        g.local_seq = {d: (g.epoch, 0) for d in self.state}
        g.last_cloud_seq = dict(self.last_cloud_seq)
        g.seen = dict(self.seen)
        g.lease = dict(self.lease)   # 模型里时间连续；实现上按剩余时长恢复，时钟不可信时重新计满
        g.applied = self.applied
        return g


class AccessLayer:
    """请求级幂等：同一个 request_id 只处理一次，重复请求返回第一次的结果。"""

    def __init__(self):
        self._results = {}

    def handle(self, request_id, fn):
        if request_id not in self._results:
            self._results[request_id] = fn()
        return self._results[request_id]


def compile_adjust(current_brightness: int, step: int, lo: int = 1, hi: int = 100) -> int:
    """相对调节在云端换算成绝对值。"""
    return max(lo, min(hi, current_brightness + step))

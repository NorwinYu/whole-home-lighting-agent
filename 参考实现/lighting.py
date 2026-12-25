"""照明与时间相关的确定性计算：调光曲线、日出渐亮、错过触发的补偿、时间解析。"""
from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo


# ---- 调光曲线 -----------------------------------------------------------
_KAPPA = 24389 / 27   # CIE 标准里的常数，约 903.3

def perceived_to_output(p: float) -> float:
    """感知亮度（0 到 1）换算成相对光输出（0 到 1），按 CIE 1976 明度 L* 的反函数。"""
    L = 100.0 * p
    return ((L + 16) / 116) ** 3 if L > 8 else L / _KAPPA


def output_to_perceived(y: float) -> float:
    return (116 * y ** (1 / 3) - 16) / 100 if y > 8 / _KAPPA else _KAPPA * y / 100


def dali_level_to_output(level: int) -> float:
    """DALI 对数调光曲线（IEC 62386-102）：等级 1 到 254 对应 0.1% 到 100%。"""
    return 10 ** ((level - 1) / (253 / 3) - 3)


def output_to_dali_level(y: float) -> int:
    return max(1, min(254, round(1 + (253 / 3) * (math.log10(y) + 3))))


def sunrise(x: float, b_end=0.70, cct_start=2200, cct_end=4000, b_min=0.01):
    """日出渐亮在进度 x（0 到 1）处的感知亮度和色温。亮度在感知空间线性，色温在 mired 空间线性。"""
    perceived = max(b_min, b_end * x)
    mired = 1e6 / cct_start + (1e6 / cct_end - 1e6 / cct_start) * x
    return perceived, round(1e6 / mired)


# ---- 唤醒任务：错过触发时怎么办 -------------------------------------------
def wake_decision(now_s: float, target_s: float, ramp_s: float = 1200, grace_s: float = 900):
    """返回 (动作, 参数)。时间是同一个时钟下的秒数。"""
    start = target_s - ramp_s
    if now_s < start:
        return "WAIT", start - now_s                       # 还没到，继续等
    if now_s < target_s:
        return "CATCH_UP", (now_s - start) / ramp_s        # 30 秒内追到应有进度，再接着渐亮
    if now_s < target_s + grace_s:
        return "COMPRESS", 60.0                            # 已过目标时间：60 秒内到位，并通知
    return "SKIP", None                                    # 超过宽限期：放弃，并通知


# ---- 时间解析：槽位到绝对时间 ---------------------------------------------
def resolve_wake_time(now: datetime, day_ref: str | None, hour: int, minute: int = 0):
    """day_ref：'tomorrow_morning'（明早）、'tomorrow'、'today' 或 None。返回 (时间, 说明)。"""
    note = None
    if day_ref in ("tomorrow_morning", "tomorrow"):
        if day_ref == "tomorrow_morning" and now.hour < 5:
            day, note = now.date(), "凌晨说的“明早”按今天早上处理"
        else:
            day = now.date() + timedelta(days=1)
    else:
        day = now.date()
    t = datetime(day.year, day.month, day.day, hour, minute, tzinfo=now.tzinfo)
    if day_ref is None and t <= now:
        t += timedelta(days=1)
        note = "今天这个时间已过，按明天处理"
    if t <= now:
        return None, "时间已过，需要追问"
    return t, note


def next_fire(hour: int, minute: int, tz: str, after: datetime) -> datetime:
    """重复任务的下一次触发。存的是“本地墙钟时间加时区名”，每次重新换算。
    夏令时跳过的时间顺延到跳变之后；重复出现的时间只取第一次。"""
    zone = ZoneInfo(tz)
    local = after.astimezone(zone)
    for add in range(0, 3):
        day = local.date() + timedelta(days=add)
        cand = datetime(day.year, day.month, day.day, hour, minute, tzinfo=zone)   # fold=0：取第一次
        cand = cand.astimezone(timezone.utc).astimezone(zone)                      # 不存在的时间被顺延
        if cand > after:
            return cand
    raise RuntimeError("unreachable")

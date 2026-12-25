"""文档里引用的估算数字。全部基于设计假设，不是实测值。"""
import math

DEVICES, HOMES = 2_000_000, 100_000
REQ_PER_DAY, FANOUT = 2_000_000, 8


def capacity():
    cmds = REQ_PER_DAY * FANOUT
    return {
        "平均请求 QPS": REQ_PER_DAY / 86400,
        "设备指令/天": cmds,
        "每户每天指令数": cmds / HOMES,
        "审计存储 GB/天（1 KB/条）": cmds * 1000 / 1e9,
        "审计存储 TB/年": cmds * 1000 * 365 / 1e12,
        "逐设备心跳 条/秒": DEVICES / 300,
        "网关聚合心跳 条/秒": HOMES / 300,
        "影子 GB（1 KB/台）": DEVICES * 1000 / 1e9,
        "两级指令：高峰家庭级指令 条/秒": 230.0,
        "渐亮逐秒上报 总条数（2 万户 × 2 灯 × 1200 秒）": 20_000 * 2 * 1200,
        "渐亮逐秒上报 条/秒": 20_000 * 2,
        "渐亮只报开始和结束 总条数": 20_000 * 2,
        "日落自动化 3 万户 × 8 台 60 秒内 条/秒": 30_000 * 8 / 60,
        "日落 网关聚合加 ±120 秒抖动 条/秒": 30_000 / 240,
        "20 ppm 晶振一天的漂移 秒": 20e-6 * 86400,
    }


def rule_of_three(n):
    """抽检 n 条全部正确时，错误率的 95% 置信上界。"""
    return 1 - 0.05 ** (1 / n)


def sprt(p0=0.05, p1=0.07, alpha=0.05, beta=0.10):
    """序贯概率比检验：手动纠正率从 p0 恶化到 p1 时，平均需要多少条样本才能做出判断。"""
    upper, lower = math.log((1 - beta) / alpha), math.log(beta / (1 - alpha))
    hit, miss = math.log(p1 / p0), math.log((1 - p1) / (1 - p0))
    e1 = p1 * hit + (1 - p1) * miss
    e0 = p0 * hit + (1 - p0) * miss
    n1 = ((1 - beta) * upper + beta * lower) / e1
    n0 = (alpha * upper + (1 - alpha) * lower) / e0
    fixed = ((1.645 * math.sqrt(p0 * (1 - p0)) + 1.2816 * math.sqrt(p1 * (1 - p1))) / (p1 - p0)) ** 2
    return dict(upper=upper, lower=lower, hit=hit, miss=miss, n_if_degraded=n1, n_if_ok=n0, n_fixed=fixed)


if __name__ == "__main__":
    for k, v in capacity().items():
        print(f"{k}: {v:,.2f}")
    for n in (300, 3000, 30000):
        print(f"抽检 {n} 条全对，95% 上界 = {rule_of_three(n):.5%}（3/n = {3 / n:.5%}）")
    for k, v in sprt().items():
        print(f"SPRT {k}: {v:.4f}")

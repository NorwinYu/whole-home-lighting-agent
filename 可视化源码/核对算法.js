// 用法：node 核对算法.js。随机用例同时交给 算法.js 和 参考实现 的 Python 代码，结果必须完全一致。
const { execFileSync } = require('child_process');
const path = require('path');
const A = require('./算法.js');
let s = 20261221;
const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[int(0, a.length - 1)];

const cases = Array.from({ length: 20000 }, () => {
  const n = int(3, 9), epoch = int(1, 2);
  return { seen: pick([null, null, null, 'APPLIED', 'EXPIRED', 'STALE', 'CONFLICT']), ttl: int(-3, 8), last: int(5, 9), cseq: int(4, 11),
    prio: int(0, 5), inter: rnd() < 0.5, pre: pick(['lease', 'exact']), epoch, n, based: [int(1, 2), int(n - 2, n)],
    lease: rnd() < 0.7 ? { prio: int(0, 5), until: int(-5, 20), seq: [epoch, int(n - 1, n)] } : null };
});
const waves = Array.from({ length: 2000 }, (_, i) => ({ p: (i + 1) / 2000, now: int(20000, 28000) }));
const py = `
import json, sys
sys.path.insert(0, sys.argv[1])
from protocol import *
import lighting as L
d = json.load(sys.stdin)
out = []
for c in d["cases"]:
    g = Gateway(["x"]); g.local_seq["x"] = (c["epoch"], c["n"]); g.last_cloud_seq["x"] = c["last"]
    if c["seen"]: g.seen["c"] = (c["seen"], "r", None)
    if c["lease"]: g.lease["x"] = Lease(Prio(c["lease"]["prio"]), c["lease"]["until"], tuple(c["lease"]["seq"]), 0)
    a = g.on_command(Command("c", "x", c["cseq"], {}, Prio(c["prio"]), c["inter"], tuple(c["based"]), c["pre"]), c["ttl"], 0)
    out.append([a.result, a.reason, a.duplicate])
w = []
for q in d["waves"]:
    y = L.perceived_to_output(q["p"]); k = L.wake_decision(q["now"], 25200)
    w.append([y, L.output_to_perceived(y), L.output_to_dali_level(y), *L.sunrise(q["p"]), k[0], k[1]])
json.dump({"cases": out, "waves": w}, sys.stdout)
`;
const ref = JSON.parse(execFileSync('python3', ['-c', py, path.join(__dirname, '../参考实现')],
  { input: JSON.stringify({ cases, waves }), maxBuffer: 1 << 28, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }));

let bad = 0; const tally = {};
cases.forEach((c, i) => {
  const dev = { seen: c.seen ? { c: [c.seen, 'r'] } : {}, lastCloudSeq: c.last, localSeq: [c.epoch, c.n], lease: c.lease };
  const r = A.judge(dev, { id: 'c', cloudSeq: c.cseq, prio: c.prio, interactive: c.inter, precondition: c.pre, basedOn: c.based }, c.ttl, 0);
  const [res, why, dup] = ref.cases[i], key = res + (why && !dup ? '/' + why : '') + (dup ? '（重复）' : '');
  tally[key] = (tally[key] || 0) + 1;
  if (r.result !== res || r.reason !== why || !!r.duplicate !== dup) { if (bad++ < 5) console.error('不一致', c, r, ref.cases[i]); }
});
waves.forEach((q, i) => {
  const y = A.perceivedToOutput(q.p), k = A.wakeDecision(q.now, 25200);
  const mine = [y, A.outputToPerceived(y), A.outputToDali(y), ...A.sunrise(q.p), k[0], k[1]];
  if (!mine.every((v, j) => typeof v === 'number' ? Math.abs(v - ref.waves[i][j]) < 1e-9 : v === ref.waves[i][j])) { if (bad++ < 5) console.error('不一致', q, mine, ref.waves[i]); }
});

// 7.9 节“各种故障下谁来叫醒用户”那张表
const table = [
  [{}, 'light'], [{ net: 1 }, 'light phone'], [{ cloud: 1 }, 'light'], [{ gateway: 1 }, 'speaker phone'], [{ lamp: 1 }, 'speaker'],
  [{ net: 1, gateway: 1 }, 'speaker phone'], [{ power: 1 }, 'phone'], [{ power: 1, phone: 1 }, '']];
table.forEach(([f, want]) => { const w = A.whoWakes(f), got = ['light', 'speaker', 'phone'].filter(k => w[k]).join(' '); if (got !== want) { bad++; console.error('不一致', f, got, want); } });

console.log(`网关判定 ${cases.length} 组：`, tally);
console.log(`调光、日出、错过触发 ${waves.length} 组；唤醒故障表 ${table.length} 行`);
console.log(bad ? `有 ${bad} 处不一致` : '全部一致');
process.exit(bad ? 1 : 0);

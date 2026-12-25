// 参考实现（protocol.py、lighting.py）的 JavaScript 移植，供 v2 网页里的交互图表使用。
// 改动后运行 node 核对算法.js，它会用随机用例和 Python 版本逐条比对。
(function (root) {
  'use strict';
  const PRIO = { ENERGY: 0, AUTOMATION: 1, SCHEDULE: 2, INTERACTIVE: 3, MANUAL: 4, SAFETY: 5 };
  const KAPPA = 24389 / 27;

  const perceivedToOutput = p => { const L = 100 * p; return L > 8 ? Math.pow((L + 16) / 116, 3) : L / KAPPA; };
  const outputToPerceived = y => (y > 8 / KAPPA ? (116 * Math.cbrt(y) - 16) / 100 : KAPPA * y / 100);
  const roundEven = v => { const f = Math.floor(v), d = v - f; return d === 0.5 ? f + (f % 2) : Math.round(v); };
  const outputToDali = y => Math.max(1, Math.min(254, roundEven(1 + (253 / 3) * (Math.log10(y) + 3))));
  function sunrise(x, bEnd = 0.7, k0 = 2200, k1 = 4000, bMin = 0.01) {
    const mired = 1e6 / k0 + (1e6 / k1 - 1e6 / k0) * x;
    return [Math.max(bMin, bEnd * x), roundEven(1e6 / mired)];
  }
  function wakeDecision(now, target, ramp = 1200, grace = 900) {
    const start = target - ramp;
    if (now < start) return ['WAIT', start - now];
    if (now < target) return ['CATCH_UP', (now - start) / ramp];
    if (now < target + grace) return ['COMPRESS', 60];
    return ['SKIP', null];
  }

  const seqCmp = (a, b) => a[0] - b[0] || a[1] - b[1];
  // 只判定，不写入。trace 记录每一步的结论：p 通过，x 在这一步得出结果，n 没有走到。
  function judge(dev, cmd, ttl, now) {
    const trace = ['n', 'n', 'n', 'n', 'n'];
    const stop = (i, result, reason) => { trace[i] = 'x'; return { result, reason, trace, stop: i }; };
    const seen = dev.seen[cmd.id];
    if (seen) return Object.assign(stop(0, seen[0], seen[1]), { duplicate: true });
    trace[0] = 'p';
    if (ttl <= 0) return stop(1, 'EXPIRED', 'ttl');
    trace[1] = 'p';
    if (cmd.cloudSeq <= dev.lastCloudSeq) return stop(2, 'STALE', 'cloud_seq');
    trace[2] = 'p';
    if (cmd.precondition === 'exact' && seqCmp(dev.localSeq, cmd.basedOn) !== 0) return stop(3, 'CONFLICT', 'precondition');
    trace[3] = 'p';
    const l = dev.lease;
    const active = !!l && now < l.until && l.prio > cmd.prio;
    const informed = !!l && seqCmp(cmd.basedOn, l.seq) >= 0;
    if (active && !(cmd.interactive && informed && l.prio !== PRIO.SAFETY)) return stop(4, 'CONFLICT', 'lease');
    trace[4] = 'p';
    return { result: 'APPLIED', reason: '', trace, stop: -1, overrode: active };
  }

  // 7.9 节的规则：哪几种方式会在 07:00 之前或当时生效
  function whoWakes(f) {
    const power = !f.power, gateway = power && !f.gateway, lamp = power && !f.lamp;
    const light = gateway && lamp;
    const reachable = gateway && !f.net;
    return { light, speaker: !light && power, phone: !reachable && !f.cloud && !f.phone, reachable };
  }

  const api = { PRIO, perceivedToOutput, outputToPerceived, outputToDali, sunrise, wakeDecision, judge, whoWakes };
  if (typeof module !== 'undefined') module.exports = api; else root.LightAlgo = api;
})(this);

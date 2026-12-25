(function () {
'use strict';
const A = window.LightAlgo, D3 = '3D数据流可视化-v2.html';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = n => n.toLocaleString('en-US');
const pct = y => { const v = y * 100; return (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v)) + '%'; };
const clock = s => String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0');
const head = (box, title, sub, hash, linkText) => box.append(el('div', 'vh', '<b>' + title + '</b><span>' + sub + '</span>' + (hash ? '<a href="' + encodeURI(D3) + '#' + hash + '" target="_blank" rel="noopener">' + (linkText || '在 3D 里看这一步') + '</a>' : '')));
const buttons = (items, on) => { const w = el('div', 'btns'); items.forEach((t, i) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => on(i); w.append(b); }); w.set = i => [...w.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); return w; };
// 色温加感知亮度，换算成屏幕颜色。屏幕和人眼都按感知编码，先在线性光里相乘再编码回来
function lampColor(p, k) {
  const hot = [1, .42, .1], mid = [1, .72, .42], t = Math.max(0, Math.min(1, (k - 2200) / 1800)), y = A.perceivedToOutput(p);
  const enc = v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055));
  return 'rgb(' + hot.map((h, i) => enc((h + (mid[i] - h) * t) * y)).join(',') + ')';
}
const W = {};
// 窄屏用更小的画布宽度重画，否则整张图等比缩小后字会看不清
const narrow = matchMedia('(max-width:760px)'), vw = () => narrow.matches ? 420 : 930;

W.sim = box => {
  head(box, '两版规则对比', '参考实现仿真 200 个种子，两个版本拿到同一批事件和故障。条形用同一把线性刻度');
  const rows = [['手动结果被迟到的指令或自动化覆盖', 2061, 0], ['回复用户时的状态和事实不符', 43, 0], ['最终记录的状态和事实不符', 35, 0], ['过了有效期才被执行', 8, 0]];
  const bar = (v, cls, name) => '<div class="bar ' + (v ? cls : 'z') + '"><i style="width:' + (v / 2061 * 76) + '%"></i><em class="' + (cls === 'a' ? 'v1c' : 'v2c') + '">' + name + '　' + fmt(v) + '</em></div>';
  rows.forEach(r => box.append(el('div', 'sim-row', '<span>' + r[0] + '</span><div>' + bar(r[1], 'a', 'v1') + bar(r[2], 'b', 'v2') + '</div>')));
  box.append(el('p', 'sub', 'v2 付出的代价：有些时候如实说不知道，或者保守地不执行'));
  [['回复时说“未确认”', 168, '占指令的 0.27%'], ['手动操作之后的请求被误挡', 84, '占指令的 0.13%']].forEach(r => box.append(el('div', 'sim-row', '<span>' + r[0] + '</span><div class="bar b"><i style="width:' + r[1] / 2061 * 76 + '%"></i><em class="v2c">v2　' + r[1] + '，' + r[2] + '</em></div>')));
  box.append(el('p', 'sub', '每条指令最后落在哪个结果'));
  const C = { APPLIED: '#3f9a5a', CONFLICT: '#d98a1c', STALE: '#8391a7', EXPIRED: '#b0584e', FAILED: '#7a2f2a' };
  const fin = { v1: { APPLIED: 61167, STALE: 1226, EXPIRED: 9, FAILED: 354 }, v2: { APPLIED: 48156, CONFLICT: 13847, STALE: 1064, EXPIRED: 273 } };
  Object.keys(fin).forEach(k => { const tot = Object.values(fin[k]).reduce((a, b) => a + b, 0);
    box.append(el('div', 'sim-row', '<span class="' + k + 'c">' + k + '，共 ' + fmt(tot) + ' 条</span><div class="stack">' + Object.entries(fin[k]).map(([n, v]) => '<i style="width:' + v / tot * 100 + '%;background:' + C[n] + '" title="' + n + ' ' + fmt(v) + '">' + (v / tot > (narrow.matches ? .4 : .12) ? n + ' ' + fmt(v) : '') + '</i>').join('') + '</div>')); });
  box.append(el('div', 'leg', Object.keys(C).map(n => '<span><i style="background:' + C[n] + '"></i>' + n + '　v1 ' + fmt(fin.v1[n] || 0) + '，v2 ' + fmt(fin.v2[n] || 0) + '</span>').join('')));
  box.append(el('p', 'cap', 'v2 的 CONFLICT 里有 11,533 条是自动化想覆盖更高优先级的结果，被租约挡住。它们不算故障，正是这套机制要拦的东西。仿真故意让写入高频碰撞，比例不能当成线上比例。'));
};

W.arbiter = box => {
  head(box, '网关判定演示', '选一个情景，或者自己改条件，看指令在哪一步得出结果', 'reliab/4');
  const base = { seen: '', ttl: 8, cseq: 48192, who: 3, pre: 'lease', based: 872, holder: '', left: 25 };
  const P = [
    ['正常执行', {}], ['已执行，重发在过期后才到', { seen: 'APPLIED', ttl: -4, cseq: 48191 }], ['旧指令后到', { cseq: 48189, based: 870 }],
    ['迟到的“关灯”遇到手动开灯', { holder: '4', based: 871, ttl: 6 }], ['看到灯亮后再说“关灯”', { holder: '4', based: 872 }], ['自动化想改回手动结果', { holder: '4', who: 1, based: 872 }],
    ['两人同时说“亮一点”', { pre: 'exact', based: 871, holder: '3', left: 14 }], ['烟感联动时有人说“关灯”', { holder: '5', based: 872 }], ['查询立碑之后才到', { seen: 'EXPIRED', ttl: 2 }], ['在路上耽搁，已过期', { ttl: 0 }]];
  const WHO = { 5: '安全联动', 4: '手动', 3: '交互', 2: '定时', 1: '自动化', 0: '节能' };
  let s = Object.assign({}, base);
  const bt = buttons(P.map(p => p[0]), i => { s = Object.assign({}, base, P[i][1]); bt.set(i); sync(); draw(); });
  box.append(bt);
  const wrap = el('div', 'arb'), form = el('div', 'in'), out = el('div'); out.setAttribute('aria-live', 'polite'); wrap.append(form, out); box.append(wrap);
  const F = {};
  const sel = (k, label, opts) => { const l = el('label', '', label), e = el('select'); opts.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; e.append(o); }); e.onchange = () => { s[k] = typeof base[k] === 'number' ? +e.value : e.value; bt.set(-1); draw(); }; l.append(e); form.append(l); F[k] = [e]; };
  const rng = (k, label, a, b, show) => { const l = el('label'), t = el('span'), e = el('input'); e.type = 'range'; e.min = a; e.max = b; e.oninput = () => { s[k] = +e.value; bt.set(-1); draw(); }; l.append(t, e); form.append(l); F[k] = [e, () => { t.innerHTML = label + '：<b>' + show(s[k]) + '</b>'; }]; };
  sel('seen', '去重表里有没有这个 command_id', [['', '没见过'], ['APPLIED', '见过，当时是 APPLIED'], ['EXPIRED', '有墓碑，EXPIRED']]);
  rng('ttl', '剩余有效期', -5, 30, v => v + ' 秒');
  rng('cseq', 'cloud_seq（这台灯上一条是 48191）', 48188, 48195, v => v);
  sel('who', '指令来源', [[3, '交互，优先级 3'], [2, '定时，优先级 2'], [1, '自动化，优先级 1'], [0, '节能，优先级 0']]);
  sel('pre', '前置条件', [['lease', 'lease：只受租约约束'], ['exact', 'exact：起点不能变（相对调节）']]);
  rng('based', '编译时看到的 local_seq（现在是 872）', 869, 872, v => v);
  sel('holder', '第 872 次写入持有的租约', [['', '没有租约'], ['5', '安全联动，不到期'], ['4', '手动，30 分钟'], ['3', '交互，15 分钟'], ['1', '自动化，1 分钟']]);
  function sync() { for (const k in F) F[k][0].value = s[k]; }
  function draw() {
    for (const k in F) if (F[k][1]) F[k][1]();
    const lease = s.holder ? { prio: +s.holder, until: 1, seq: [3, 872] } : null;
    const r = A.judge({ seen: s.seen ? { c: [s.seen, ''] } : {}, lastCloudSeq: 48191, localSeq: [3, 872], lease },
      { id: 'c', cloudSeq: s.cseq, prio: s.who, interactive: s.who === 3, precondition: s.pre, basedOn: [3, s.based] }, s.ttl, 0);
    const informed = s.based >= 872, h = s.holder && WHO[s.holder];
    const why = [s.seen ? '见过，返回第一次的结果 ' + s.seen : '没见过这条指令', s.ttl > 0 ? '还剩 ' + s.ttl + ' 秒' : '已经没有剩余时间', s.cseq + (s.cseq > 48191 ? ' > ' : ' ≤ ') + '48191',
      s.pre === 'lease' ? '租约模式，不检查起点' : informed ? '起点仍是 872' : '编译时是 ' + s.based + '，现在是 872',
      !h ? '没有租约' : +s.holder <= s.who ? h + '租约，优先级不比它高' : r.overrode ? '有' + h + '租约，但这条指令知情，可以覆盖' : s.who !== 3 ? h + '租约优先级更高，' + WHO[s.who] + '即使知情也不能覆盖' : s.holder === '5' ? '安全租约不接受语音覆盖' : h + '租约，而指令只看到 ' + s.based + '，不知情'];
    const end = r.duplicate ? '灯不再动一次，云端拿到的仍是当时的事实。' : { ttl: '不重试。期望状态还有意义时，由对账重新签发。', cloud_seq: '正常的乱序，不重试。', precondition: '云端重新读状态，重新编译并签发一次。', lease: s.who === 3 && s.holder !== '5' ? '如果用户开口晚于那次写入，云端重新签发一次；否则告诉用户灯保持原样。' : '灯保持原样，不重试。', '': '写入目标值，local_seq 推进到 873，按优先级持有新的租约。' }[r.reason];
    out.innerHTML = '<div class="steps">' + ['去重', '剩余有效期', 'cloud_seq', '前置条件', '租约'].map((n, i) => '<div class="' + r.trace[i] + '"><i>' + { p: '✓', x: '■', n: '·' }[r.trace[i]] + '</i><b>' + (i + 1) + ' ' + n + '</b><span>' + (r.trace[i] === 'n' ? '不再判断' : why[i]) + '</span></div>').join('') +
      '</div><div class="verdict' + (r.result === 'APPLIED' ? ' ok' : '') + '"><b>' + r.result + (r.duplicate ? '（重复）' : '') + '</b>' + end + '</div>';
  }
  bt.children[3].click();
  box.append(el('p', 'cap', '判定函数是 protocol.py 的移植，已用 2 万组随机用例和 Python 版本逐条比对。'));
};

W.dimming = box => {
  head(box, '感知亮度和光输出', '拖动滑块，看接口里的亮度对应多少光输出');
  const X = v => 46 + v * 4.3, Y = v => 236 - v * 2.1;
  let d = ''; for (let i = 0; i <= 100; i++) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(A.perceivedToOutput(i / 100) * 100).toFixed(1);
  const grid = [0, 25, 50, 75, 100].map(v => '<line x1="46" x2="476" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#e2e8f0"/><text x="40" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '%</text><text x="' + X(v) + '" y="254" text-anchor="middle">' + v + '</text>').join('');
  const two = el('div', 'two'), left = el('div', '', '<svg viewBox="0 0 490 276" role="img" aria-label="感知亮度到光输出的曲线">' + grid + '<line x1="46" y1="236" x2="476" y2="26" stroke="#94a3b8" stroke-dasharray="5 5"/><rect class="dead" x="46" y="26" height="210" fill="#e08a1e" opacity=".13"/><path d="' + d + '" fill="none" stroke="#2f6be0" stroke-width="2.6"/><path class="g" fill="none" stroke="#2f6be0" stroke-dasharray="3 3"/><circle class="dot" r="6" fill="#fff" stroke="#2f6be0" stroke-width="3"/><text x="261" y="272" text-anchor="middle">感知亮度（接口里的数字）</text><text x="52" y="18">光输出</text><text x="300" y="98" text-anchor="end">虚线：两者相等</text></svg>');
  const right = el('div'); two.append(left, right); box.append(two);
  let p = 30, min = .001;
  const lab = el('label'), t = el('span'), r = el('input'); r.type = 'range'; r.min = 1; r.max = 100; r.value = p; lab.append(t, r); right.append(lab);
  const l2 = el('label', '', '灯具最低能稳定到多少光输出'), sl = el('select', '', '<option value="0.001">0.1%，深度调光驱动</option><option value="0.01">1%，常见驱动</option><option value="0.05">5%，低端驱动</option>'); l2.append(sl); right.append(l2);
  const facts = el('div', 'facts'), note = el('p', 'cap'); note.setAttribute('aria-live', 'polite'); right.append(facts, note);
  const presets = buttons(['夜灯 5%', '40%', '“亮一点”到 60%', '100%'], i => { p = [5, 40, 60, 100][i]; r.value = p; draw(); }); right.append(presets);
  function draw() {
    const floor = A.outputToPerceived(min) * 100, eff = Math.max(p, floor), y = A.perceivedToOutput(eff / 100);
    t.innerHTML = '感知亮度：<b>' + p + '%</b>'; presets.set([5, 40, 60, 100].indexOf(p));
    left.querySelector('.dead').setAttribute('width', Math.max(0, X(floor) - 46)); const px = X(eff), py = Y(y * 100);
    left.querySelector('.dot').setAttribute('cx', px); left.querySelector('.dot').setAttribute('cy', py); left.querySelector('.g').setAttribute('d', 'M46,' + py + 'H' + px + 'V236');
    facts.innerHTML = '<div>实际光输出<b>' + pct(y) + '</b></div><div>DALI 等级<b>' + A.outputToDali(y) + '</b></div><div>这盏灯的下限<b>' + (floor < 10 ? floor.toFixed(1) : Math.round(floor)) + '%</b></div>';
    note.textContent = p < floor ? '要求 ' + p + '%，但这盏灯最低只能到感知 ' + floor.toFixed(1) + '%。编译器取最低稳定值，并告诉用户。' : '如果把 ' + p + '% 直接当成光输出，看起来会有 ' + (A.outputToPerceived(p / 100) * 100).toFixed(1) + '% 亮。';
  }
  r.oninput = () => { p = +r.value; draw(); }; sl.onchange = () => { min = +sl.value; draw(); }; draw();
};

W.sunrise = box => {
  head(box, '日出渐亮：两种上升方式对比', '同样在 07:00 到达 70%，区别在头几分钟', 'main/14');
  const R = vw() - 24, X = v => 46 + v * (R - 46) / 100, Y = v => 172 - v * 2, yEnd = A.perceivedToOutput(.7), lin = x => A.outputToPerceived(yEnd * x);
  const path = f => { let d = ''; for (let i = 0; i <= 100; i++) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(f(i / 100) * 100).toFixed(1); return d; };
  const svg = el('div', '', '<svg viewBox="0 0 ' + vw() + ' 200" role="img" aria-label="感知亮度随时间变化的两条曲线">' + [0, 20, 40, 60].map(v => '<line x1="46" x2="' + R + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#e2e8f0"/><text x="40" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '%</text>').join('') + [0, 25, 50, 75, 100].map(v => '<text x="' + X(v) + '" y="192" text-anchor="middle">' + clock(24000 + v * 12) + '</text>').join('') +
    '<path d="' + path(lin) + '" fill="none" stroke="#e08a1e" stroke-width="2.4" stroke-dasharray="6 5"/><path d="' + path(x => A.sunrise(x)[0]) + '" fill="none" stroke="#2f6be0" stroke-width="2.6"/><line class="cur" y1="24" y2="172" stroke="#64748b"/><circle class="a" r="5.5" fill="#fff" stroke="#e08a1e" stroke-width="3"/><circle class="b" r="5.5" fill="#fff" stroke="#2f6be0" stroke-width="3"/><text x="' + X(narrow.matches ? 38 : 21.4) + '" y="66" text-anchor="end" style="fill:#b45309">光输出线性上升</text><text x="' + X(59.8) + '" y="112" style="fill:#1d4ed8">感知亮度线性上升（v2）</text></svg>');
  const row = el('div', 'sunrow'), play = el('button', '', '播放'), r = el('input'), tm = el('b', 'num'); play.type = 'button'; r.type = 'range'; r.min = 0; r.max = 1200; r.value = 60; r.setAttribute('aria-label', '时间'); row.append(play, r, tm);
  const two = el('div', 'two'), la = el('div', 'lamp'), lb = el('div', 'lamp'); two.style.marginTop = '12px'; two.append(lb, la); box.append(svg, row, two);
  box.append(el('p', 'cap', '色块按感知亮度和色温换算成屏幕颜色，只用来比较两种方式，不代表房间里的真实照度。'));
  let id = 0;
  function draw() { const x = +r.value / 1200, s = A.sunrise(x), q = Math.max(.01, lin(x)), g = c => svg.querySelector(c);
    tm.textContent = clock(24000 + +r.value); g('.cur').setAttribute('x1', X(x * 100)); g('.cur').setAttribute('x2', X(x * 100));
    [['.a', q], ['.b', s[0]]].forEach(([c, v]) => { g(c).setAttribute('cx', X(x * 100)); g(c).setAttribute('cy', Y(v * 100)); });
    [[lb, s[0], '感知亮度线性（v2）'], [la, q, '光输出线性']].forEach(([e, v, n]) => { e.style.background = lampColor(v, s[1]); e.innerHTML = '<span>' + n + '</span><span class="num">看起来 ' + (v * 100).toFixed(1) + '%，光输出 ' + pct(A.perceivedToOutput(v)) + '，' + s[1] + 'K</span>'; }); }
  const stop = () => { cancelAnimationFrame(id); id = 0; play.textContent = '播放'; };
  play.onclick = () => { if (id) return stop(); play.textContent = '暂停'; if (+r.value >= 1200) r.value = 0; let last = performance.now(), v = +r.value;
    const f = n => { v = Math.min(1200, v + (n - last) * .12); last = n; r.value = v; draw(); if (v >= 1200) stop(); else id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); };
  r.oninput = () => { if (id) stop(); draw(); }; draw();
};

W.wake = box => {
  head(box, '谁来叫醒用户', '点故障开关，可以同时选几个', 'wake/1', '在 3D 里看这个场景');
  const K = [['net', '家里断网'], ['cloud', '云端故障'], ['gateway', '网关死机'], ['lamp', '目标灯离线'], ['power', '全屋停电'], ['phone', '手机关机']], f = {};
  const bt = el('div', 'btns'); K.forEach(([k, n]) => { const b = el('button', '', n); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { f[k] = !f[k]; b.setAttribute('aria-pressed', String(f[k])); draw(); }; bt.append(b); });
  const who = el('div', 'who'), sum = el('div', 'verdict'); sum.setAttribute('aria-live', 'polite'); box.append(bt, who, sum);
  function draw() { const w = A.whoWakes(f);
    const L = w.light ? '06:40 由网关本地触发，不依赖网络' : f.power ? '灯没有电' : f.gateway ? '网关不在，不会触发' : '灯不在线';
    const S = w.speaker ? (f.gateway ? '07:00 没收到“渐亮已完成”，本地响铃' : '网关通知音箱响铃') : f.power ? '音箱也没有电' : '收到“渐亮已完成”，不响';
    const M = w.phone ? '云端看到网关不可达，07:00 推送提醒' : f.phone ? '手机收不到' : f.cloud ? '云端故障，推送发不出' : '网关可达，不需要';
    who.innerHTML = [['灯光渐亮', w.light, L, !w.light], ['音箱响铃', w.speaker, S, f.power], ['手机提醒', w.phone, M, f.phone || (f.cloud && !w.reachable)]].map(([n, on, t, bad]) => '<div class="' + (on ? 'on' : bad ? 'off' : '') + '"><b>' + n + '：' + (on ? '生效' : bad ? '失效' : '待命') + '</b>' + t + '</div>').join('');
    const any = w.light || w.speaker || w.phone; sum.className = 'verdict' + (any ? ' ok' : '');
    sum.innerHTML = any ? '<b>叫得醒</b>' + (w.light ? '灯光正常渐亮。' + (w.phone ? '云端分不清断网和网关故障，所以手机会多收到一条提醒。' : '') : '灯光失败，由' + [w.speaker && '音箱', w.phone && '手机'].filter(Boolean).join('和') + '兜底。') : '<b>叫不醒</b>' + (f.power && f.phone && !f.cloud ? '全屋停电并且手机关机，这是方案写明的剩余风险。' : '全屋停电时只剩手机这一条路，而这条路也断了。'); }
  draw();
  box.append(el('p', 'sub', '网关在夜里重启，错过触发怎么办'));
  const lab = el('label'), t = el('span'), r = el('input'), res = el('div', 'verdict'); r.type = 'range'; r.min = 22800; r.max = 27000; r.step = 60; r.value = 24600; lab.append(t, r); res.setAttribute('aria-live', 'polite');
  const strip = el('div', '', '<svg viewBox="0 0 ' + vw() + ' 46" role="img" aria-label="重启时刻对应的四种动作">' + [['WAIT', 22800, 24000, '#dbe7fb', '正常等待'], ['CATCH_UP', 24000, 25200, '#fbe3b5', '追赶进度'], ['COMPRESS', 25200, 26100, '#f8cfa6', '60 秒内到位'], ['SKIP', 26100, 27000, '#e3e7ee', '放弃并通知']].map(([k, a, b, c, n]) => { const x = v => 8 + (v - 22800) / 4200 * (vw() - 16); return '<rect data-k="' + k + '" x="' + x(a) + '" y="2" width="' + (x(b) - x(a) - 2) + '" height="24" rx="4" fill="' + c + '" stroke="#475569" stroke-width="0"/><text x="' + (x(a) + x(b)) / 2 + '" y="18" text-anchor="middle" style="fill:#1f2937">' + n + '</text><text x="' + x(a) + '" y="41">' + clock(a) + '</text>'; }).join('') + '</svg>');
  box.append(lab, strip, res);
  r.oninput = () => { const v = +r.value, d = A.wakeDecision(v, 25200); t.innerHTML = '网关重启时刻：<b>' + clock(v) + '</b>'; strip.querySelectorAll('rect').forEach(q => q.setAttribute('stroke-width', q.dataset.k === d[0] ? 2 : 0));
    const s = d[0] === 'CATCH_UP' && A.sunrise(d[1]);
    res.className = 'verdict' + (d[0] === 'SKIP' ? '' : ' ok'); res.innerHTML = { WAIT: '<b>正常等待</b>还有 ' + Math.round(d[1] / 60) + ' 分钟才到 06:40，任务定义已经落盘，不受重启影响。', CATCH_UP: s && '<b>追赶</b>此刻应有的进度是 ' + Math.round(d[1] * 100) + '%，用 30 秒追到感知亮度 ' + (s[0] * 100).toFixed(0) + '%、' + s[1] + 'K，再接着渐亮到 07:00。', COMPRESS: '<b>压缩</b>已经过了 07:00，60 秒内到位，并通知用户渐亮被缩短了。', SKIP: '<b>放弃</b>超过 15 分钟宽限期，不再突然开灯，通知用户。' }[d[0]]; }; r.oninput();
};

W.latency = box => {
  head(box, '延迟瀑布', '换一条识别路径，看总时间怎么变。都是预算，不是实测', 'main/1');
  const seg = m => [['文本和声纹', 100], ['上行网络', 50], ['组装上下文', 60]].concat(m.rb ? [['向网关回读', 150]] : [], [[['L0 规则', 50], ['路由和小模型', 120], ['大模型规划', 1000, 2000]][m.r]], [['校验和编译', 20], ['下行网络', 50], ['网关判定和无线', 120]]);
  const m = { r: 1, rb: false }, bt = buttons(['L0 规则', 'L1 小模型', 'L2 大模型'], i => { m.r = i; bt.set(i); draw(); }), rb = el('button', '', '先回读当前状态'); rb.type = 'button'; rb.setAttribute('aria-pressed', 'false'); rb.onclick = () => { m.rb = !m.rb; rb.setAttribute('aria-pressed', String(m.rb)); draw(); }; bt.set(1);
  const row = el('div', 'btns'); row.append(...bt.children, rb); bt.set = i => [...row.children].slice(0, 3).forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  const g = el('div'), out = el('div', 'verdict ok'); out.setAttribute('aria-live', 'polite'); box.append(row, g, out);
  function draw() { const S = seg(m), lo = S.reduce((a, s) => a + s[1], 0), hi = S.reduce((a, s) => a + (s[2] || s[1]), 0), top = hi > 800 ? 2600 : 800, x0 = narrow.matches ? 100 : 150, span = narrow.matches ? 260 : 740, X = v => x0 + v / top * span; let t = 0;
    const n = S.length, H = n * 25 + 34, ticks = hi > 800 ? [0, 500, 1000, 1500, 2000, 2500] : [0, 200, 400, 600, 800];
    g.innerHTML = '<svg viewBox="0 0 ' + vw() + ' ' + H + '" role="img" aria-label="各环节耗时">' + ticks.map(v => '<line x1="' + X(v) + '" x2="' + X(v) + '" y1="4" y2="' + (H - 24) + '" stroke="#e2e8f0"/><text x="' + X(v) + '" y="' + (H - 7) + '" text-anchor="middle">' + v + (v === ticks[ticks.length - 1] ? ' 毫秒' : '') + '</text>').join('') + S.map((s, i) => { const w = s[2] || s[1], big = w === Math.max(...S.map(q => q[2] || q[1])), y = i * 25 + 6, a = X(t); t += w;
      return '<text x="' + (x0 - 10) + '" y="' + (y + 14) + '" text-anchor="end" style="fill:#1f2937">' + s[0] + '</text><rect x="' + a + '" y="' + y + '" height="18" rx="3" width="' + (X(t) - a) + '" fill="' + (big ? '#e08a1e' : '#2f6be0') + '"' + (s[2] ? ' opacity=".45"' : '') + '/>' + (s[2] ? '<rect x="' + a + '" y="' + y + '" height="18" rx="3" width="' + s[1] / top * span + '" fill="#e08a1e"/>' : '') + '<text x="' + (X(t) + 6) + '" y="' + (y + 14) + '">' + s[1] + (s[2] ? ' 至 ' + s[2] : '') + '</text>'; }).join('') + '</svg>';
    out.innerHTML = '<b>' + (lo === hi ? lo : fmt(lo) + ' 至 ' + fmt(hi)) + ' 毫秒</b>' + ['规则按 50 毫秒上限计算。同样的规则网关上也有一份。', m.rb ? '相对调节这类依赖当前值的指令才需要回读，最多加 150 毫秒。' : '和上表合计一致。瓶颈是小模型和无线这两段。', '规划占了大部分时间，所以要先播提示音，并先执行已经确定的步骤。'][m.r]; }
  draw();
};

document.querySelectorAll('[data-viz]').forEach(b => W[b.dataset.viz](b));
narrow.addEventListener('change', () => ['sim', 'sunrise', 'wake', 'latency'].forEach(k => document.querySelectorAll('[data-viz=' + k + ']').forEach(b => { b.textContent = ''; W[k](b); })));

// 目录：高亮当前章节；窄屏时折叠
const nav = document.querySelector('nav'), links = [...nav.querySelectorAll('.toc a')], heads = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
let cur = -1, pend = false;
function spy() { pend = false; let i = -1; for (let j = 0; j < heads.length; j++) if (heads[j] && heads[j].getBoundingClientRect().top < 120) i = j; if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) i = heads.length - 1;
  if (i === cur) return; if (links[cur]) { links[cur].classList.remove('on'); links[cur].removeAttribute('aria-current'); } cur = i; const a = links[i]; if (!a) return; a.classList.add('on'); a.setAttribute('aria-current', 'location');
  const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect(); if (innerWidth > 1000 && (r.top < n.top + 60 || r.bottom > n.bottom - 60)) nav.scrollTop += r.top - n.top - n.height / 2; }
addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(spy); } }, { passive: true }); spy();
const btn = document.getElementById('navbtn'), open = v => { nav.classList.toggle('open', v); btn.setAttribute('aria-expanded', String(v)); };
btn.onclick = () => open(!nav.classList.contains('open')); nav.addEventListener('click', e => { if (e.target.closest('.toc a')) open(false); });
})();

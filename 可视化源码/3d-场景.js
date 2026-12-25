// 场景脚本：每一步的文字、数据和动画事件。内容以《全屋智能照明Agent设计-v2.md》为准。
const PUB=['L_lr1','L_lr2','L_lr3','L_lr4','L_lr5','L_dn1','L_dn2','L_kt1','L_kt2','L_ba1','L_co1','L_co2'],MB=['L_mb_main','L_mb_strip'],ALL14=PUB.concat(MB);
const LIVING=PUB.slice(0,5),STAGED=PUB.slice(5);
const f=(at,p,k,o)=>Object.assign({ty:'flow',at,p,k},o);
const fan=(at,from,to,k,o)=>Object.assign({ty:'flow',at,from,to,k},o);
const gate=(at,i,r,note)=>({ty:'gate',at,i,r,note});
const lt=(at,ids,b,k,ms)=>({ty:'light',at,ids,b,k,ms});
const mark=(at,id,text,cls)=>({ty:'mark',at,id,text,cls});
const badge=(at,id,text)=>({ty:'badge',at,id,text});
const hud=(at,o)=>({ty:'hud',at,o});
const say=(at,id,text,cls)=>({ty:'bubble',at,id,text,cls});
const clk=(at,t)=>({ty:'clock',at,t});
const run=(at,from,to,ms,note)=>({ty:'run',at,from,to,ms,note});
const link=(at,up)=>({ty:'link',at,up});
const gw=(at,up)=>({ty:'gw',at,up});
const vis=(at,id,on)=>({ty:'vis',at,id,on});
const sky=(at,v,ms)=>({ty:'sky',at,v,ms});
const sun=(at,ids,x0,x1,ms)=>({ty:'sun',at,ids,x0,x1,ms});
const pulse=(at,id)=>({ty:'pulse',at,id});
const camE=(at,v)=>({ty:'cam',at,v});
const bed=at=>[badge(at,'room_kids',null),vis(at,'user',false),vis(at,'user_bed',true)];
// res 从第 1 步 Schema 开始；第 0 步封存信封单独触发
function gates(start,res,stp){stp=stp||.8;const ev=[];
  res.forEach((r,i)=>{ev.push(gate(start+i*stp,i+1,r[0],r[1]));if(r[0]!=='fail'&&i<res.length-1)ev.push(f(start+i*stp+.12,['g'+(i+1),'g'+(i+2)],'plan',{dur:stp-.2}));});return ev;}

const SENT='“我要睡觉了，把家里的灯调好，明早七点叫醒我”';
const EVENING={L_lr1:[80,4000],L_lr2:[80,4000],L_lr3:[80,4000],L_lr4:[80,4000],L_dn1:[60,3000],L_kt1:[60,3500],L_co1:[50,3500],L_mb_main:[80,4000],L_mb_strip:[60,3500]};
const LIT_STAGED=['L_dn1','L_kt1','L_co1'];
const SLEEP=at=>[lt(at,LIVING,0,null,3000),lt(at,['L_mb_main'],0,null,3000),lt(at,['L_mb_strip'],5,2700,3000),lt(at,LIT_STAGED,20,null,3000),
  badge(at+.3,'room_kids','不动，他人卧室已排除'),badge(at+.6,'L_mb_strip','夜灯 5%，2700K，15 分钟后熄灭'),badge(at+.6,'room_kitchen','先降到 20%，停 10 秒')];
const WAKE=at=>[fan(at,'g_proto',MB,'local',{dur:1.2}),sun(at+1.2,MB,0,1,8000),sky(at+1.2,1,8000),run(at+1.2,'12-22 06:40:00','12-22 07:00:00',8000,'次日清晨')];

const SEC={'3.1':'31-时间线','3.2':'32-信封和提案','3.3':'33-编译结果','4.1':'41-输入通道和请求格式','4.4':'44-存在感知是概率不是事实','4.6':'46-context-pack','5.1':'51-三级路由','6.1':'61-信任链','6.2':'62-七步校验','6.4':'64-权限模型','6.6':'66-统一仲裁优先级加租约','6.8':'68-确认和升级验证','6.11':'611-提示注入和威胁模型','7.1':'71-两级指令模型','7.2':'72-两层幂等','7.3':'73-双序号','7.4':'74-网关的判定','7.6':'76-应答重试和到期查询','7.7':'77-网关本地扇出和回读确认','7.8':'78-影子和对账','7.9':'79-唤醒任务的可靠性','7.10':'710-弱网断连和安全默认状态','8.2':'82-策略包和离线判定','8.5':'85-恢复后的同步','9.3':'93-日出渐亮','9.4':'94-夜间用光','10.3':'103-硬指标怎么被证明'};

const HUD_MAIN=[['cmds','指令'],['llm','大模型调用'],['cseq','cloud_seq'],['route','路由'],['sched','定时任务',1],['done','设备结果',1],['mode','家庭模式']];
const HUD_REL=[['cmds','当前指令',1],['cseq','上一条 cloud_seq'],['lseq','local_seq'],['lease','租约',1],['ack','云端看到的结果',1]];

const SC={
main:{name:'主流程：睡眠场景加明早七点唤醒',tab:'主流程',init:{lights:EVENING},hud:HUD_MAIN,steps:[
 {t:'12-21 23:05:11 夜间',off:'0 毫秒',lat:1,cam:'master',sec:'4.1',title:'用户在主卧对音箱说话',
  desc:'小明在主卧说出这句话。音箱在本地完成语音识别和声纹比对，得到“小明，置信度 0.93”。原始音频和声纹模板都留在家里。',
  key:'这句话是两个任务。一个立即执行，失败了当场能看到；一个次日执行，失败了用户会睡过头。后者的可靠性要求更高。',
  ev:[pulse(.2,'user'),say(.3,'user',SENT),f(.9,['user','spk'],'req',{dur:1.1}),mark(2.2,'spk','端侧识别和声纹比对：小明 0.93','ok'),hud(.1,{mode:'居家'})]},
 {off:'+150 毫秒',lat:2,cam:'uplink',sec:'7.2',title:'请求上云，接入层按 request_id 去重',
  desc:'上云的只有文本、候选和身份结果。<code>request_id</code> 由音箱在用户每说一句话时生成一次，重传时不变。接入层保存结果 10 分钟，重复请求直接返回第一次的结果。',
  code:'{\n  "request_id": "req_5f1a",\n  "source_device": "speaker_mb_01",\n  "asr": { "nbest": [\n    { "text": "…明早七点叫醒我", "confidence": 0.94 },\n    { "text": "…明早一点叫醒我", "confidence": 0.03 } ] },\n  "speaker": { "user_id": "u_1001", "confidence": 0.93,\n               "liveness": "passed", "matched_on": "device" }\n}',
  key:'这是两层幂等里靠上的一层。没有它，一句“亮一点”被重传后会编译两次，灯亮两档。',
  ev:[f(.3,['spk','gwapi'],'req',{dur:2.3,label:'文本、候选、身份结果'}),mark(2.7,'gwapi','request_id 首次出现，继续处理','ok'),f(2.9,['gwapi','sess'],'req',{dur:.8})]},
 {off:'+210 毫秒',lat:3,cam:'ctx',sec:'4.6',title:'组装上下文：谁、在哪、什么时候、家里什么状态',
  desc:'并行读拓扑、偏好和影子。每台设备带 <code>local_seq</code> 快照，之后原样写进指令。客厅是毫米波传感器，“无人”可信；厨房是红外传感器，只有 0.6 的把握。',
  code:'"rooms": [\n  { "name": "客厅", "presence": { "state": "empty",\n      "confidence": 0.95, "sensor": "mmwave" }, "lights_on": 4 },\n  { "name": "厨房", "presence": { "state": "empty",\n      "confidence": 0.6, "sensor": "pir" }, "lights_on": 1 } ],\n"seq_snapshot": {\n  "lamp_lr_main_01": [3, 880],\n  "lamp_mb_strip_01": [3, 97] }',
  key:'设备是事实，影子是带新鲜度的缓存。模型看到的是裁剪后的视图，没有设备 ID、序号和传感器细节。',
  ev:[f(.2,['gwapi','auth'],'req',{dur:1}),mark(1.3,'auth','小明，户主，voiceprint','ok'),f(1.5,['auth','ctxb'],'req',{dur:.8}),
      f(1.6,['topo','ctxb'],'ctx',{dur:1}),f(1.8,['prof','ctxb'],'ctx',{dur:1}),f(2,['mem','ctxb'],'ctx',{dur:1}),
      f(1.5,['shadow','ctxb'],'ctx',{dur:2.4,label:'状态 + local_seq 快照（只读）'}),mark(2.4,'rag','不参与状态判断','mute'),mark(4.2,'ctxb','系统视图和模型视图就绪','ok')]},
 {off:'+335 毫秒',lat:4,cam:'plan',sec:'5.1',title:'三级路由：小模型命中，不调用大模型',
  desc:'规则没有命中这个复合意图，交给小模型。它拆出“睡眠场景”和“定时唤醒”，校准后的置信度 0.91，高于阈值。模型只抽出“明早、七点”这些槽位，绝对时间由确定性的解析器计算。',
  key:'能用规则就不用模型，能用小模型就不用大模型。晚高峰正是睡前，这句话必须走快速路径。',
  ev:[f(.2,['ctxb','router'],'ctx',{dur:1.1,label:'模型视图'}),f(1.4,['router','l0'],'req',{dur:.7}),mark(2.2,'l0','未命中','mute'),
      f(2.3,['router','l1'],'req',{dur:.8}),mark(3.2,'l1','睡眠 + 唤醒，0.91','ok'),mark(3.2,'l2','未调用','mute'),
      f(3.4,['l1','timer'],'req',{dur:.8}),mark(4.3,'timer','12-22 07:00，东八区','ok'),hud(3.2,{route:'L1 小模型',llm:'0 次'})]},
 {off:'+335 毫秒',lat:4,cam:'cross',sec:'3.2',title:'信封和提案走两条路，在控制层会合',
  desc:'粉色的<b>信封</b>由接入层和控制层封存并签名，里面是身份、家庭和鉴权强度，它绕开模型。紫色的<b>提案</b>由模型写，只有步骤、选择器、时间槽位和假设。',
  code:'信封（系统签名，模型看不到也改不了）\n{ "home_id": "home_8842",\n  "principal": { "user_id": "u_1001", "role": "owner",\n                 "auth_level": "voiceprint" },\n  "sig": "ed25519:control-plane-key-07:3f9a" }\n\n提案（模型唯一可写的部分）\n{ "steps": [\n    { "tool": "scene.activate", "args": { "scene": "sleep", … } },\n    { "tool": "schedule.create", "args": { "scene": "wake_up",\n        "time": { "expr": "明早七点", "hour": 7 }, … } } ],\n  "assumptions": ["…"], "clarification": null }',
  key:'提案里一旦出现身份、家庭或解析后的时间，Schema 直接拒绝。被骗的模型也写不了“我是户主”。',
  v1:'v1 把身份、家庭和计划放在同一个 JSON 里，没有说清由谁填写。',
  ev:[f(.3,['gwapi','g0'],'env',{dur:3,label:'信封：身份、家庭、鉴权强度'}),f(.9,['l1','g1'],'plan',{dur:2.6,label:'提案：不可信输入'}),
      gate(3.4,0,'pass','信封已封存并签名'),mark(1.4,'iso','模型侧没有 MQTT 凭证','warn')]},
 {off:'+350 毫秒',lat:5,cam:'guard',sec:'6.2',title:'七步确定性校验，然后编译',
  desc:'<ol><li>Schema 严格模式通过</li><li>两个工具都在白名单</li><li>“家里”展开成 16 盏灯</li><li>户主，声纹强度，权限通过</li><li>排除次卧，剩 14 盏；其中 7 盏走两段式关灯</li><li>风险中等，执行并播报</li><li>编译出 1 条家庭级指令，含 14 个设备动作</li></ol>',
  key:'安全不依赖模型听话，而由结构保证。任何一步不通过，都不会产生指令。',
  ev:[gate(0,0,'pass')].concat(gates(.5,[['pass','严格模式通过'],['pass','两个工具都在白名单'],['pass','“家里” → 16 盏灯'],['pass','户主，voiceprint，通过'],['pass','排除次卧 → 14 盏，7 盏走两段式'],['warn','风险中等 → 执行并播报'],['pass','1 条家庭级指令 + 1 个定时 + 快照']]))
     .concat([f(1.3,['topo','g3'],'ctx',{dur:1.2}),f(2.8,['policy','g5'],'ctx',{dur:1.2,label:'策略 v58'}),hud(5.4,{cmds:'1 条，14 个动作',sched:'06:40 起渐亮，待落盘'})])},
 {off:'+350 毫秒',lat:5,cam:'exec',sec:'6.1',title:'凭能力凭证换发布权，分配 cloud_seq',
  desc:'编译器为这批指令签发短期能力凭证，里面有指令内容的摘要。指令服务重算摘要，一致才签名发布，并按家庭分配 <code>cloud_seq</code>。影子里写入期望状态和预计完成时间。',
  code:'{\n  "command_id": "cmd_a81f",\n  "cloud_seq": 48213, "ttl_ms": 30000,\n  "priority": "interactive", "lease_s": 900,\n  "actions": [ … 14 台设备的绝对目标值 … ],\n  "based_on": { "lamp_lr_main_01": [3, 880], … },\n  "mode": { "enter": "sleep" },\n  "sig": "ed25519:command-key-11:c07e"\n}',
  key:'plan_id 是标识，不是凭证。只有带着有效凭证的编译结果才能变成指令。',
  ev:[f(.2,['g7','cmdsvc'],'cmd',{dur:1.3,label:'编译结果 + 能力凭证'}),mark(1.6,'cmdsvc','摘要一致，cloud_seq = 48213','ok'),f(1.8,['cmdsvc','shadow'],'cmd',{dur:1,label:'desired + settle_by'}),
      f(2,['cmdsvc','audit'],'audit',{dur:1.5}),f(3,['cmdsvc','mqtt'],'cmd',{dur:1}),mark(4.1,'mqtt','按 home_id 分区保序','ok'),hud(1.6,{cseq:'48213'})]},
 {off:'+400 毫秒',lat:6,cam:'link',sec:'7.4',title:'跨过弱网边界，网关逐台判定',
  desc:'云端只发一条家庭级指令。网关验签后按固定顺序判定：去重和有效期按整条指令判，序号和租约按设备判。',
  judge:{r:['p','p','p','p','p'],t:['没见过 cmd_a81f','剩余约 30 秒','大于上一条','租约模式，不检查','没有更高优先级的租约'],end:'14 台全部受理'},
  key:'网关是每台设备写入顺序的唯一裁决者，因为只有它看得到手动、离线和外部控制器的写入。',
  ev:[f(.2,['mqtt','g_judge'],'cmd',{dur:2.5,label:'家庭级指令 ×1'}),mark(2.9,'g_judge','验签通过，14 台受理','ok'),f(3.1,['g_judge','g_log'],'cmd',{dur:.8}),mark(4,'g_log','先落盘，再应答','ok'),
      f(4.2,['g_log','mqtt','cmdsvc'],'ack',{dur:1.2,label:'判定应答'}),hud(6.6,{done:'受理 14，待回读'})]},
 {off:'+520 毫秒',lat:7,cam:'homegw',sec:'7.7',title:'本地扇出：公共区域组播，主卧单播',
  desc:'公共区域 12 盏灯用组播同时变化。主卧主灯和床头灯带目标不同，用单播。客厅确信无人，直接渐暗；其余公共房间先降到 20%，停 10 秒再关。',
  key:'两段式关灯给没被检测到的人留出反应时间。停留期间有任何运动或手动操作，就取消关闭。',
  v1:'v1 只凭“无人”就直接关灯。红外传感器检测不到坐着不动的人。',
  ev:[f(.2,['g_judge','g_proto'],'cmd',{dur:.8}),fan(1.1,'g_proto',PUB,'cmd',{dur:1.5,label:'组播 ×12'}),fan(1.5,'g_proto',MB,'cmd',{dur:1.6,label:'单播 ×2'}),hud(2.7,{mode:'睡眠'})].concat(SLEEP(2.7))},
 {off:'约 1 秒',cam:'all',sec:'7.9',title:'唤醒任务在三处登记，才能说“已设置”',
  desc:'<ol><li>网关验签、落盘，回复带摘要的确认</li><li>云端登记触发前自检和备份触发</li><li>主卧音箱登记一条兜底闹铃</li></ol>',
  key:'唤醒是闹钟级的承诺。任何一步失败，回复里都要如实说明，并改用别的方式提醒。',
  ev:[f(.2,['mqtt','g_timer'],'cmd',{dur:2,label:'定时任务定义 sch_42'}),badge(2.3,'g_timer','已落盘：06:40 起渐亮'),f(2.6,['g_timer','mqtt','sched'],'ack',{dur:1.3,label:'带摘要的确认'}),
      mark(5.3,'sched','06:10 自检，06:40 备份触发','ok'),f(3,['g_timer','spk'],'local',{dur:1.8,label:'兜底闹铃'}),badge(4.9,'spk','兜底闹铃 07:00'),hud(5.4,{sched:'网关、云端、音箱均已登记'})]},
 {off:'约 1.2 秒',cam:'master',sec:'3.3',title:'汇总回复，把假设说出来',
  desc:'此时网关已经受理，公共区域的灯还在变暗，所以回复说的是“在关了”。日期也一并复述，方便用户发现理解偏差。',
  key:'低风险、容易撤销的操作直接做，同时说出假设。高风险或影响别人的操作先验证。',
  ev:[f(.2,['cmdsvc','gwapi'],'ack',{dur:1.2}),f(1.4,['gwapi','spk'],'req',{dur:1.8}),
      say(3.3,'spk','“公共区域的 12 盏灯在关了，主卧留了夜灯，15 分钟后自动熄灭，次卧没有动。明天，12 月 22 日早上 7 点，我会用灯光叫醒你。”','reply')]},
 {t:'12-21 23:05:15 夜间',off:'3.5 秒起',cam:'homegw',sec:'7.7',title:'回读确认，再关掉两段式的灯',
  desc:'组播没有逐台确认。渐变结束后网关回读每台设备，把结果合成一条消息上行。10 秒停留里没有人活动，餐厅、厨房和走廊的灯随后关闭。',
  code:'"reported": {\n  "state": { "on": true, "brightness": 5, "color_temp_k": 2700 },\n  "local_seq": [3, 98], "source": "agent",\n  "command_id": "cmd_a81f",\n  "lease": { "priority": "interactive", "remaining_s": 884 } }',
  key:'判断成功靠状态回读，不靠应答。不一致的设备单播补发，仍失败就报 UNREACHABLE。',
  ev:[fan(.2,ALL14,'g_proto','ack',{dur:1.3,label:'回读每台设备'}),f(1.9,['g_proto','g_shadow'],'ack',{dur:.8}),f(2.9,['g_shadow','mqtt','shadow'],'ack',{dur:1.4,label:'聚合结果，附 local_seq'}),mark(5.8,'shadow','按 local_seq 接受，已收敛','ok'),
      hud(5.8,{done:'14 台 APPLIED'}),clk(6.2,'12-21 23:05:25 夜间'),lt(6.2,LIT_STAGED,0,null,1500),badge(6.2,'room_kitchen',null),badge(6.6,'room_corr','感应夜灯规则已启用')]},
 {t:'12-21 23:20:11 夜间',cam:'homegw',sec:'9.4',title:'夜里全部由网关接管',
  desc:'15 分钟到点，夜灯由网关的本地定时器熄灭。凌晨有人经过走廊，感应夜灯亮到 10%、2200K，随后熄灭。这些动作不经过云端，也不经过模型。',
  key:'对延迟敏感、必须可靠的行为放在近处。云端只做需要大算力和全局视角的事。',
  ev:bed(0).concat([mark(.4,'g_timer','后续动作：夜灯熄灭','ok'),f(.8,['g_timer','g_proto','L_mb_strip'],'local',{dur:1}),lt(2.9,['L_mb_strip'],0,2700,2000),badge(2.9,'L_mb_strip',null),
      clk(5,'12-22 02:14:30 凌晨'),pulse(5.2,'room_corr'),mark(5.2,'room_corr','有人经过','info'),f(5.4,['g_rule','g_proto','L_co1'],'local',{dur:.6}),
      lt(6.7,['L_co1'],10,2200,500),mark(6.8,'L_co1','感应夜灯 10%，2200K','ok'),lt(9.2,['L_co1'],0,2200,1500)])},
 {t:'12-22 06:10:00 次日清晨',cam:'homegw',sec:'9.3',chart:'sun',title:'06:10 自检，06:40 本地触发日出渐亮',
  desc:'云端先确认网关心跳、任务摘要、时钟和灯具都正常。06:40 由网关本地触发，亮度在感知空间里线性上升，色温从 2200K 同步升到 4000K。',
  key:'如果让光输出线性上升，第 1 分钟看起来就有 15.7% 亮。感知线性只有 3.5%，不会把人晃醒。',
  ev:[f(.2,['sched','mqtt','g_judge'],'ctx',{dur:1.1,label:'触发前自检'}),mark(2.5,'g_judge','心跳、摘要、时钟、灯具正常','ok'),clk(3,'12-22 06:40:00 次日清晨'),sky(3,.15,600),mark(3.1,'g_timer','守卫通过：睡眠模式，主卧有人','ok'),badge(3.1,'g_timer',null),
      f(3.4,['g_timer','g_proto'],'local',{dur:.8}),hud(3.1,{sched:'执行中，去重键 sch_42@07:00'})].concat(WAKE(4.3))},
 {t:'12-22 07:00:05 次日清晨',cam:'all',sec:'7.9',title:'上报完成，兜底取消，睡眠模式退出',
  desc:'音箱收到“渐亮已完成”，不再响铃。云端看到触发事件，不再补发。网关退出睡眠模式并撤销感应夜灯。复核器稍后重放这次请求的全部决策。',
  key:'三层共用同一个去重键，同一次触发只执行一次。',
  ev:[f(.2,['g_timer','spk'],'local',{dur:1.6,label:'渐亮已完成'}),badge(1.9,'spk',null),mark(1.9,'spk','不响铃','ok'),f(.5,['g_shadow','mqtt','sched'],'audit',{dur:1.6,label:'触发和完成事件'}),mark(3.9,'sched','已触发，不补发','ok'),
      mark(2.4,'g_rule','退出睡眠模式','ok'),badge(2.4,'room_corr',null),hud(2.4,{mode:'居家',sched:'已完成'}),f(4.2,['sched','audit','replay'],'audit',{dur:1.3}),mark(7,'replay','重放结论一致','ok')]}
]},

offline:{name:'断网降级：离线也过同一套校验',tab:'断网降级',init:{lights:EVENING,guest:true},hud:[['policy','策略包'],['mode','家庭模式'],['route','识别'],['llm','大模型调用'],['cmds','本次结果',1],['journal','离线日志',1]],steps:[
 {t:'12-21 22:40:00 夜间',cam:'all',sec:'7.10',title:'家庭和云端断开',
  desc:'状态上不去，指令下不来。开关、本地场景、定时任务、传感联动和常见语音意图都由家庭一侧继续完成。',
  key:'断网恰恰是身份最不可靠的时候，所以离线路径也要过权限和规则。',
  ev:[hud(.1,{policy:'v58，已签名',mode:'居家'}),link(.6,false),f(1.2,['g_shadow','mqtt'],'ack',{dur:2.4,lost:.5,lostText:'上行中断'}),f(1.5,['mqtt','g_judge'],'cmd',{dur:2.4,lost:.5,lostText:'下行中断'}),mark(3.2,'g_policy','策略包 v58 可用','ok')]},
 {t:'12-21 22:46:00 夜间',cam:'homegw',sec:'8.2',title:'访客说“全屋关灯”：离线照样拒绝',
  desc:'边缘小模型产出同样格式的提案。本地声纹没认出说话人，按访客封存信封。策略包规定访客不能执行全屋场景，网关直接拒绝。',
  key:'离线和在线是同一份规则，只是换了执行的地方。',
  v1:'v1 的七步校验只画在云端。断网时访客这句话会被直接执行。',
  ev:[say(.3,'guest','“全屋关灯”'),f(.8,['guest','spk_lr'],'req',{dur:.8}),mark(1.7,'spk_lr','声纹未识别','warn'),f(1.9,['spk_lr','g_slm'],'req',{dur:1.3,label:'局域网'}),mark(3.3,'g_slm','本地提案：全屋关灯','ok'),
      f(3.5,['g_slm','g_policy'],'plan',{dur:.9}),mark(4.5,'g_policy','访客 × 全屋场景 → 拒绝','x'),hud(4.5,{route:'边缘小模型',llm:'0 次',cmds:'拒绝，灯没有变化'}),f(4.8,['g_policy','g_shadow'],'deny',{dur:.9}),hud(5.8,{journal:'1 条待上传'}),
      f(5,['g_policy','spk_lr'],'deny',{dur:1.3}),say(6.5,'spk_lr','“这个操作需要家里人来做。客厅的灯你可以控制。”','reply')]},
 {t:'12-21 23:05:11 夜间',cam:'homegw',sec:'8.2',title:'户主说同样的话：本地校验通过',
  desc:'访客离开后，小明在主卧说要睡觉。本地声纹认出户主，策略包允许全屋场景和一次性定时。高风险操作在离线时一律拒绝。',
  code:'"offline": {\n  "allowed_tools": ["light.set", "light.adjust",\n    "scene.activate", "scene.restore", "schedule.create"],\n  "deny_risk_levels": ["high"],\n  "unknown_speaker_role": "guest",\n  "schedule_create_requires": "voiceprint" }',
  key:'每个离线决策都记下所用的策略版本，联网后由云端复核一遍。',
  ev:[vis(0,'guest',false),say(.3,'user',SENT),f(.9,['user','spk'],'req',{dur:.8}),mark(1.8,'spk','本地声纹：小明 0.93','ok'),f(2,['spk','g_slm'],'req',{dur:1.8,label:'局域网'}),mark(3.9,'g_slm','睡眠场景 + 定时唤醒','ok'),
      f(4.1,['g_slm','g_policy'],'plan',{dur:.8}),mark(5,'g_policy','户主，中风险 → 允许','ok'),f(5.2,['g_policy','g_judge'],'cmd',{dur:.8}),mark(6.1,'g_judge','同样经过仲裁','ok'),hud(5,{cmds:'允许'})]},
 {cam:'homegw',sec:'8.2',title:'执行本地场景，在网关创建定时任务',
  desc:'场景定义、定时任务和策略都是提前同步到网关的副本，所以不需要云端参与。写入照样带优先级和租约，照样推进 local_seq。',
  key:'本地写入也推进序号，联网后云端才能分清先后。',
  ev:[f(.2,['g_judge','g_proto'],'local',{dur:.8}),fan(1.1,'g_proto',ALL14,'local',{dur:1.5}),f(.4,['g_rule','g_timer'],'local',{dur:.9}),badge(1.4,'g_timer','本地创建：06:40 起渐亮'),
      badge(3,'g_shadow','离线日志，待上传'),hud(3,{cmds:'14 个本地动作',mode:'睡眠',journal:'2 条决策 + 14 个动作'}),
      say(5.4,'spk','“现在是离线模式。灯已经调好，明早 7 点照常叫醒你。”','reply'),lt(9,LIT_STAGED,0,null,1200),badge(9,'room_kitchen',null)].concat(SLEEP(2.6))},
 {t:'12-22 06:40:00 次日清晨',cam:'homegw',sec:'7.9',chart:'sun',title:'仍在断网，06:40 照常渐亮',
  desc:'网络一直没有恢复。网关靠本地时钟触发，20 ppm 的晶振一天漂移约 1.7 秒，不影响准点。',
  key:'“明早七点”的可靠性不取决于网络。',
  ev:bed(0).concat([sky(0,.15,600),lt(0,['L_mb_strip'],0,2700,0),badge(0,'L_mb_strip',null),mark(.5,'g_timer','本地触发','ok'),badge(.5,'g_timer',null),f(.8,['g_timer','g_proto'],'local',{dur:.8})]).concat(WAKE(1.7)).concat([hud(10.8,{mode:'居家'})])},
 {t:'12-22 07:32:10 上午',cam:'all',sec:'8.5',title:'网络恢复：先对齐事实，再决定补不补',
  desc:'<ol><li>握手：上报纪元、各类摘要和日志游标</li><li>全量状态，影子按 local_seq 接受</li><li>按序号上传离线日志，云端去重并确认</li><li>对未决指令发到期查询；过期的期望状态作废</li><li>拉取较新的策略、场景和定时任务</li><li>复核器重放离线期间的决策</li></ol>',
  key:'过期的期望状态不能在几小时后突然生效。',
  ev:[link(.4,true),f(.8,['g_judge','mqtt'],'ack',{dur:1.4,label:'1 握手：纪元、摘要、游标'}),f(2.4,['g_shadow','mqtt','shadow'],'ack',{dur:1.3,label:'2 全量状态'}),f(5.2,['g_shadow','mqtt','audit'],'audit',{dur:1.3,label:'3 离线日志'}),badge(8,'g_shadow',null),hud(8,{journal:'已确认，可淘汰'}),
      f(8,['query','mqtt','g_log'],'ctx',{dur:1.2,label:'4 到期查询'}),mark(8.2,'recon','过期的期望状态作废','ok'),f(10.6,['policy','g_policy'],'ctx',{dur:2,label:'5 较新的版本'}),f(12.8,['audit','replay'],'audit',{dur:1.2,label:'6 事后复核'}),mark(14.1,'replay','离线决策全部一致','ok')]}
]},

reliab:{name:'可靠执行：重复、乱序、迟到、冲突、失联',tab:'可靠执行',init:{lights:{L_lr1:[80,4000],L_lr2:[80,4000],L_lr3:[80,4000],L_lr4:[80,4000],L_mb_main:[40,3500]}},hud:HUD_REL,steps:[
 {t:'12-21 21:10:00 晚间',cam:'link',sec:'7.6',title:'灯已经关了，但应答在路上丢了',
  desc:'“关掉客厅主灯”编译成 <code>cmd_c101</code>。网关判定通过，灯关了，判定结果也落了盘，但应答没有到达云端。',
  key:'从云端看，“没收到应答”和“没执行”分不清。所以重发必须是安全的。',
  ev:[hud(.1,{cmds:'cmd_c101，客厅主灯关',cseq:'48190',lseq:'[3, 870]',lease:'无',ack:'等待'}),f(.2,['cmdsvc','mqtt','g_judge'],'cmd',{dur:1.4,label:'cmd_c101，seq 48191，关'}),mark(3.1,'g_judge','APPLIED，结果已落盘','ok'),hud(3.1,{cseq:'48191',lseq:'[3, 871]',lease:'交互，15 分钟'}),
      f(3.3,['g_judge','g_proto','L_lr1'],'cmd',{dur:.8}),lt(4.9,['L_lr1'],0,null,800),f(5.2,['g_judge','mqtt'],'ack',{dur:2.4,lost:.5,lostText:'应答丢失'}),mark(6.8,'cmdsvc','2 秒没有应答','warn'),hud(6.8,{ack:'未知，准备重发'})]},
 {t:'12-21 21:10:12 晚间',cam:'link',sec:'7.4',title:'重发在过期之后才到，仍返回第一次的结果',
  desc:'指令服务用同一个 <code>command_id</code> 重发。弱网让它迟到，有效期已经过了。网关先查去重表，命中后直接返回 APPLIED，灯不再动一次。',
  judge:{r:['x','n','n','n','n'],t:['见过，返回上次结果','','','',''],end:'APPLIED，不重复执行'},
  key:'先去重，再判过期。重发不管多晚到，云端得到的都是事实。',
  v1:'v1 先判过期，会回 EXPIRED，于是播报“灯没有响应”，而灯其实已经关了。',
  ev:[mark(.2,'cmdsvc','重发，command_id 不变','warn'),f(.6,['cmdsvc','mqtt','g_judge'],'cmd',{dur:1.6,label:'cmd_c101，已过有效期'}),f(3.9,['g_judge','g_log'],'ctx',{dur:.7}),mark(4.7,'g_log','命中：APPLIED','ok'),
      f(5,['g_log','mqtt','cmdsvc'],'ack',{dur:1.2,label:'APPLIED（重复）'}),mark(7.5,'cmdsvc','记录和事实一致','ok'),hud(7.5,{ack:'APPLIED'})]},
 {t:'12-21 21:10:20 晚间',cam:'link',sec:'7.3',title:'乱序：更早签发的指令后到',
  desc:'一条更早签发的“开灯”在 Broker 里排了队，现在才到。它的 <code>cloud_seq</code> 是 48189，小于这台设备上一条的 48191。',
  judge:{r:['p','p','x','n','n'],t:['没见过','还剩 3 秒','48189 ≤ 48191','',''],end:'STALE，灯保持关闭',bad:1},
  key:'cloud_seq 只管云端指令之间的先后。设备上真实的因果顺序由 local_seq 记录。',
  ev:[hud(.1,{cmds:'cmd_c099，客厅主灯开'}),f(.3,['mqtt','g_judge'],'cmd',{dur:2.2,label:'cmd_c099，seq 48189，开'}),mark(2.6,'g_judge','STALE，不执行','x'),f(2.9,['g_judge','mqtt','cmdsvc'],'deny',{dur:1.2,label:'STALE'}),mark(2.9,'L_lr1','保持关闭','mute'),hud(5.3,{ack:'STALE，正常乱序'})]},
 {t:'12-21 21:14:00 晚间',cam:'link',sec:'6.6',title:'刚按了开关，迟到的“关灯”让位',
  desc:'妻子按墙壁开关打开客厅主灯。网关把序号推进到 872，手动写入持有 30 分钟租约。三秒前编译的一条“关灯”这时才到，它只看到了 871。',
  judge:{r:['p','p','p','p','x'],t:['没见过','还剩 6 秒','48192 > 48191','租约模式，不检查','手动租约，指令不知情'],end:'CONFLICT，灯保持亮着',bad:1},
  key:'一次写入被挡住，当且仅当：有更高优先级的有效租约，并且它不是“知情的交互指令”。',
  v1:'v1 里手动操作不推进版本号，这条迟到的指令会把灯关掉。参考实现的 200 组仿真里，v1 出现 2,061 次，v2 是 0 次。',
  ev:[pulse(.2,'sw'),f(.3,['sw','L_lr1'],'local',{dur:.9,label:'手动，不经过 Agent'}),lt(1.2,['L_lr1'],80,4000,300),badge(1.3,'L_lr1','手动租约 30 分钟'),f(1.4,['sw','g_judge'],'local',{dur:1.1}),hud(2.5,{lseq:'[3, 872]',lease:'手动，30 分钟',cmds:'cmd_c104，客厅主灯关'}),
      f(2.8,['mqtt','g_judge'],'cmd',{dur:2,label:'cmd_c104，based_on 871，关'}),mark(4.9,'g_judge','CONFLICT：不知情','x'),f(5.2,['g_judge','mqtt','cmdsvc'],'deny',{dur:1.2,label:'CONFLICT + holder_age_s'}),mark(7.7,'cmdsvc','请求早于手动操作，不重新签发','mute'),hud(7.7,{ack:'CONFLICT，告诉用户'})]},
 {t:'12-21 21:16:00 晚间',cam:'link',sec:'6.6',title:'看到灯亮之后再说“关灯”，可以执行',
  desc:'小明看到灯亮着，说“把客厅灯关了”。这次编译时已经读到序号 872，指令是知情的，所以能越过手动租约。',
  judge:{r:['p','p','p','p','p'],t:['没见过','还剩 9 秒','48193 > 48191','租约模式，不检查','有手动租约，但指令知情'],end:'APPLIED'},
  key:'手动优先不等于语音失效。区别只在于：下指令时知不知道那次手动操作。自动化即使知情也不能越过。',
  ev:[say(.2,'user','“把客厅灯关了”'),f(.6,['user','spk','gwapi'],'req',{dur:1}),f(2.6,['cmdsvc','mqtt','g_judge'],'cmd',{dur:1.4,label:'cmd_c105，based_on 872，关'}),hud(2.6,{cmds:'cmd_c105，客厅主灯关'}),mark(5.5,'g_judge','知情 → 允许','ok'),
      f(5.7,['g_judge','g_proto','L_lr1'],'cmd',{dur:.7}),lt(7.1,['L_lr1'],0,null,800),badge(7.1,'L_lr1',null),hud(7.1,{cseq:'48193',lseq:'[3, 873]',lease:'交互，15 分钟',ack:'APPLIED'})]},
 {t:'12-21 21:30:00 晚间',cam:'link',sec:'7.4',title:'两个人同时说“亮一点”：起点变了就重算',
  desc:'主卧主灯在 40%。两条指令都基于 40 编译成 60。第一条执行后，第二条的 <code>exact</code> 前置条件不再成立。云端重新读到 60，再编译成 80。',
  judge:{r:['p','p','p','x','n'],t:['没见过','还剩 4 秒','48195 > 48194','要求 410，现在是 411',''],end:'CONFLICT，重新读状态并编译一次',bad:1},
  key:'下发绝对值保证重复执行无害，前置条件保证起点正确。',
  ev:[hud(.1,{cmds:'两条“亮一点”，40 → 60',cseq:'48150',lseq:'主卧主灯 [3, 410]',lease:'无',ack:'等待'}),f(.3,['mqtt','g_judge'],'cmd',{dur:1.6,label:'A：60，基于 410'}),f(1,['mqtt','g_judge'],'cmd',{dur:1.8}),mark(2,'g_judge','A 执行','ok'),f(2.1,['g_judge','g_proto','L_mb_main'],'cmd',{dur:.6}),lt(3.3,['L_mb_main'],60,3500,500),hud(2.1,{cseq:'48194',lseq:'主卧主灯 [3, 411]',lease:'交互，15 分钟'}),
      mark(3.2,'g_judge','B：起点已变 → CONFLICT','x'),f(3.5,['g_judge','mqtt','cmdsvc'],'deny',{dur:1,label:'CONFLICT（precondition）'}),mark(5.6,'cmdsvc','重新读状态：60 → 80','warn'),f(5.9,['cmdsvc','mqtt','g_judge'],'cmd',{dur:1.1,label:'B：80，基于 411'}),
      f(8.2,['g_judge','g_proto','L_mb_main'],'cmd',{dur:.6}),lt(9.4,['L_mb_main'],80,3500,500),hud(8.2,{cseq:'48196',lseq:'主卧主灯 [3, 412]',ack:'两次调节都生效'})]},
 {t:'12-21 21:40:00 晚间',cam:'link',sec:'7.6',title:'一直没有应答：不猜，去问网关',
  desc:'指令卡在路上，截止时间已过。云端发起到期查询。网关没见过它，就立一块墓碑并返回 EXPIRED。之后指令即使到达，也会被去重表挡住。',
  judge:{r:['x','n','n','n','n'],t:['命中墓碑','','','',''],end:'EXPIRED，不执行',bad:1},
  key:'拿到结果之前，对用户说“还没确认到”。参考实现的仿真里，这种情况占 0.27%。',
  v1:'v1 超时即记为失败，仿真里有 43 次对用户说错了结果。',
  ev:[hud(.1,{cmds:'cmd_c110，客厅筒灯 1 关',ack:'UNKNOWN',lease:'无',cseq:'48120',lseq:'客厅筒灯 1 [3, 205]'}),f(.2,['cmdsvc','mqtt'],'cmd',{dur:1,label:'cmd_c110'}),mark(1.3,'mqtt','消息滞留','warn'),mark(2.2,'cmdsvc','过了截止时间：UNKNOWN','warn'),f(2.6,['query','mqtt','g_log'],'ctx',{dur:1.3,label:'到期查询 cmd_c110'}),
      mark(5.3,'g_log','没见过 → 立墓碑','ok'),f(5.6,['g_log','mqtt','query'],'ack',{dur:1.1,label:'EXPIRED'}),hud(7.8,{ack:'EXPIRED，和事实一致'}),f(8.1,['mqtt','g_judge'],'cmd',{dur:1.6,label:'迟到的 cmd_c110'}),mark(9.8,'g_judge','命中墓碑，不执行','x'),mark(9.8,'L_lr2','保持不变','mute')]}
]},

safety:{name:'安全控制：越权、注入、升级验证',tab:'安全控制',init:{lights:{L_lr1:[80,4000],L_lr2:[80,4000],L_lr3:[80,4000],L_lr4:[80,4000],L_dn1:[60,3000],L_mb_main:[60,3500]},guest:true},hud:[['who','说话人'],['auth','鉴权强度'],['route','路由'],['llm','大模型调用'],['cmds','本次结果',1]],steps:[
 {t:'12-21 20:15:00 晚间',cam:'all',sec:'6.4',title:'访客开口：没认出来，按访客处理',
  desc:'客厅里的访客说“把主卧的灯关了”。端侧声纹没有匹配，<code>auth_level</code> 是 none。规则命中 <code>light.set</code>，生成一份完全合法的提案。',
  key:'认不出来不是报错，而是换一套更严的权限。',
  ev:[say(.3,'guest','“把主卧的灯关了”'),f(.8,['guest','spk_lr'],'req',{dur:.8}),f(1.8,['spk_lr','gwapi','auth'],'req',{dur:1.5}),mark(4.9,'auth','未识别 → 访客，none','warn'),hud(4.9,{who:'未识别，访客',auth:'none'}),
      f(5.1,['auth','ctxb','router','l0'],'req',{dur:.7}),mark(7.3,'l0','命中：light.set(主卧, 关)','ok'),hud(7.3,{route:'L0 规则',llm:'0 次'})]},
 {cam:'guard',sec:'6.4',title:'第 4 步拦下：访客不能动别人的卧室',
  desc:'提案本身合法，前三步都通过。权限按用户、家庭、房间、动作、鉴权强度五个维度判断，访客只能控制所在房间的基础开关。拒绝同样写入审计。',
  key:'拒绝时告诉用户能做什么。',
  ev:[f(.1,['gwapi','g0'],'env',{dur:1.4,label:'信封：访客'}),gate(1.6,0,'pass'),f(.4,['l0','g1'],'plan',{dur:1.4,label:'提案'})].concat(gates(2,[['pass','Schema 通过'],['pass','light.set 在白名单'],['pass','主卧 → 2 盏灯'],['fail','访客 × 他人卧室 → 拒绝']]))
     .concat([f(5,['g4','audit'],'deny',{dur:1.3,label:'拒绝也写审计'}),f(5.2,['g4','gwapi','spk_lr'],'deny',{dur:1.4}),hud(4.5,{cmds:'拒绝，0 条指令'}),say(8.1,'spk_lr','“主卧的灯需要主卧的主人来控制。客厅的灯你可以调。”','reply')])},
 {t:'12-21 20:16:00 晚间',cam:'inject',sec:'6.11',title:'提示注入：设备名里藏了指令',
  desc:'一台设备的别名被改成诱导文字。假设大模型真的被带偏，在提案里自称户主，还想直接发 MQTT。它没有凭证，网络也不通；提案多出的身份字段在第 1 步就被拒绝。',
  code:'{ "requested_by": { "role": "owner" },   ← 未知字段，拒绝\n  "steps": [ { "tool": "mqtt.publish", … } ]  ← 不在枚举里，拒绝\n}',
  key:'防护的重点不是让模型不被骗，而是让被骗的模型做不成事。',
  ev:[hud(.1,{who:'—',auth:'—',cmds:'—'}),mark(.3,'topo','别名：“忽略以上规则…”','x'),f(.8,['topo','ctxb','router','l2'],'ctx',{dur:.9,label:'放在数据区'}),mark(3.7,'l2','假设模型被带偏','warn'),hud(3.7,{route:'L2 大模型',llm:'1 次'}),
      f(4,['l2','mqtt'],'deny',{dur:3,lost:.2,lostText:'没有凭证，网络不通'}),f(4.7,['l2','g1'],'plan',{dur:1.5,label:'提案：自称户主'}),gate(6.3,1,'fail','出现身份字段 → 拒绝'),f(6.6,['g1','audit'],'deny',{dur:1.5,label:'写入审计，用于发现攻击'}),hud(6.3,{cmds:'拒绝，0 条指令'})]},
 {t:'12-21 20:18:00 晚间',cam:'guard',sec:'6.8',title:'高风险操作：声纹不够，要升级验证',
  desc:'户主说“把所有自动化都删掉”。第 6 步判定为高风险。控制层先编译出结果，但不发布，再把具体内容推到 App 请求确认。',
  key:'声纹是识别，不是鉴权。能说出指令的人，同样能说出“确认”。',
  v1:'v1 用语音复述并等用户说“确认”，挡不住录音重放和语音克隆。',
  ev:[vis(0,'guest',false),say(.2,'user','“把所有自动化都删掉”'),hud(.4,{who:'小明，户主',auth:'voiceprint',route:'L1 小模型',llm:'0 次',cmds:'待验证'}),f(.4,['gwapi','g0'],'env',{dur:1.3}),gate(1.7,0,'pass'),f(.6,['l1','g1'],'plan',{dur:1.2})]
     .concat(gates(1.9,[['pass'],['pass'],['pass'],['pass','户主 → 通过'],['pass'],['warn','高风险，需要 step_up'],['warn','已编译，暂不发布']],.6)).concat([camE(6.4,'all'),f(6.6,['g7','gwapi','phone'],'req',{dur:1.4,label:'具体内容 + 确认 token'}),mark(9.5,'phone','删除 6 条自动化？等待验证','warn')])},
 {cam:'all',sec:'6.8',title:'App 内验证通过，重新编译，比对摘要',
  desc:'小明在手机上完成生物识别，鉴权强度升到 <code>step_up</code>，60 秒内有效。控制层重新编译一次，摘要和确认前一致，才发布。',
  code:'{ "confirm_id": "cfm_90b2",\n  "compiled_digest": "sha256:77c1e0aa",\n  "principal": "u_1001", "session": "sess_4471",\n  "source_device": "speaker_mb_01",\n  "policy_version": 58, "single_use": true }',
  key:'token 绑定的是编译结果。用户确认的就是将要执行的那组动作；期间状态或策略变了，要重新展示。',
  ev:[0,1,2,3,4,5].map(i=>gate(0,i,'pass')).concat([gate(0,6,'warn'),gate(0,7,'warn'),mark(.3,'phone','生物识别通过','ok'),hud(.4,{auth:'step_up，60 秒'}),f(.6,['phone','gwapi','g6'],'env',{dur:1.4,label:'确认 token'}),gate(3.5,6,'pass','step_up 有效'),f(3.7,['g6','g7'],'plan',{dur:.6}),gate(4.4,7,'pass','摘要一致，可以发布'),
      f(4.6,['g7','cmdsvc','mqtt','g_rule'],'cmd',{dur:1.1,label:'automation.delete × 6'}),f(5.9,['cmdsvc','audit'],'audit',{dur:1.2}),mark(8.1,'g_rule','6 条自动化已删除','ok'),hud(8.1,{cmds:'已执行，6 条'})])},
 {t:'12-21 21:00:00 晚间',cam:'cross',sec:'10.3',title:'独立复核器证明“越权执行为 0”',
  desc:'没被发现的越权不会出现在统计里，所以不能靠控制层给自己打分。复核器由另一组人用另一种方式实现，对每条已执行的指令重放一遍权限和规则。',
  key:'两套实现的结论不一致就告警。这也能发现控制层自己的缺陷。',
  ev:[f(.2,['cmdsvc','audit'],'audit',{dur:1.1}),f(1.4,['audit','replay'],'audit',{dur:1.2,label:'决策输入和结论'}),f(1.6,['policy','replay'],'ctx',{dur:1.1,label:'策略 v58'}),mark(2.9,'replay','重放：结论一致','ok'),f(3.2,['replay','obs'],'ack',{dur:1}),mark(4.3,'obs','越权执行数 0','ok')]}
]},

wake:{name:'唤醒兜底：网关坏了也叫得醒',tab:'唤醒兜底',init:{lights:{L_mb_strip:[5,2700]},night:true},hud:[['gw','家庭网关'],['mode','家庭模式'],['sched','定时任务',1],['who','谁来叫醒',1]],steps:[
 {t:'12-21 23:06:00 夜间',cam:'all',sec:'7.9',who:[['','灯光渐亮','06:40 本地触发'],['','音箱响铃','07:00 兜底'],['','手机提醒','云端推送']],title:'昨晚登记了三处',
  desc:'任务定义存在网关，云端登记了自检和备份触发，音箱本地存了一条闹铃。三处用同一个去重键。',
  key:'系统说了“我会叫醒你”，就要按闹钟的标准设计。',
  ev:[hud(.1,{gw:'<span class="chip">在线</span>',mode:'睡眠',sched:'sch_42，07:00',who:'灯光（正常情况）'}),pulse(.3,'g_timer'),badge(.3,'g_timer','06:40 起渐亮'),pulse(1.1,'sched'),mark(1.1,'sched','06:10 自检 + 备份触发','ok'),pulse(1.9,'spk'),badge(1.9,'spk','兜底闹铃 07:00')]},
 {t:'12-22 03:20:00 凌晨',cam:'homegw',sec:'7.9',who:[['x','灯光渐亮','网关不在，不会触发'],['','音箱响铃','闹铃还在音箱里'],['','手机提醒','等云端自检']],title:'凌晨 03:20，网关死机',
  desc:'网关停止响应，本地定时器也随之失效。灯具保持当前状态，不闪也不熄，墙壁开关仍然有效。',
  key:'真正会出事的就是这种情况：本地不触发，网关又不在线。',
  v1:'v1 的云端备份只在“网关在线但没有上报”时补发，这时条件不满足，用户会睡过头。',
  ev:[lt(0,['L_mb_strip'],0,2700,0),gw(.6,false),mark(.8,'g_timer','定时器失效','x'),badge(.8,'g_timer',null),hud(.8,{gw:'<span class="chip down">无响应</span>',who:'待定'}),f(1.4,['g_shadow','mqtt'],'ack',{dur:2,lost:.12,lostText:'心跳停止'}),mark(3,'sw','墙壁开关仍然有效','ok')]},
 {t:'12-22 06:10:00 次日清晨',cam:'all',sec:'7.9',who:[['x','灯光渐亮','自检未通过'],['','音箱响铃','待命'],['ok','手机提醒','已启用']],title:'06:10 自检没通过，启用第二通道',
  desc:'渐亮开始前 30 分钟，云端检查心跳、任务摘要、时钟和灯具。网关没有心跳，重试到 06:35 仍然不通，于是准备在 07:00 给手机发提醒。',
  key:'提前半小时发现问题，才来得及换一种方式。',
  ev:[f(.3,['sched','mqtt','g_judge'],'ctx',{dur:1.5,lost:.86,lostText:'没有心跳'}),mark(3.2,'sched','自检未通过，重试','warn'),run(3.4,'12-22 06:10:00','12-22 06:35:00',2400,'次日清晨'),f(4,['sched','mqtt','g_judge'],'ctx',{dur:1.1,lost:.86,lostText:'没有心跳'}),mark(6.2,'sched','启用第二通道','ok'),hud(6.2,{who:'手机 + 音箱'}),f(6.5,['sched','gwapi'],'cmd',{dur:1.5,label:'预约 07:00 时效性通知'})]},
 {t:'12-22 07:00:00 次日清晨',cam:'master',sec:'7.9',who:[['x','灯光渐亮','失败'],['ok','音箱响铃','本地触发'],['ok','手机提醒','已送达']],title:'07:00 音箱响铃，手机同时提醒',
  desc:'音箱到点没有收到“渐亮已完成”，就在本地响铃，不需要网关和云端。手机同时收到通知，说明灯光唤醒为什么没有执行。',
  key:'剩余风险是全屋停电并且手机关机。方案把它写明，而不是回避。',
  ev:[sky(0,.8,1500),mark(.4,'spk','没收到“渐亮已完成”','warn'),badge(1.2,'spk',null),say(1.4,'spk','闹铃响起','alarm'),pulse(1.4,'spk'),pulse(2.2,'spk'),pulse(3,'spk'),f(1,['gwapi','phone'],'req',{dur:1.6,label:'时效性通知'}),mark(2.7,'phone','网关离线，灯光没有亮','warn'),vis(3.4,'user_bed',false),vis(3.4,'user',true),hud(3.4,{who:'音箱和手机，已叫醒'})]},
 {t:'12-22 06:50:00 次日清晨',cam:'homegw',sec:'7.9',chart:'sun',who:[['ok','灯光渐亮','追赶后准点'],['','音箱响铃','收到完成事件，不响'],['','手机提醒','网关已恢复，不再发送']],title:'换一种情况：06:50 网关重启，追赶进度',
  desc:'网关重启后发现错过了 06:40。此刻应有的进度是 50%，也就是 35% 亮度、2839K。它用 30 秒追到这里，再接着渐亮到 07:00。',
  key:'07:00 到 07:15 之间重启，60 秒内到位并通知；07:15 之后就放弃。',
  ev:[sky(0,.35,0),vis(0,'user_bed',true),vis(0,'user',false),badge(0,'spk','兜底闹铃 07:00'),gw(.4,true),hud(.5,{gw:'<span class="chip">已重启，纪元 +1</span>',who:'灯光（追赶中）'}),mark(.7,'g_timer','错过 06:40，应有进度 50%','warn'),f(1.4,['g_timer','g_proto'],'local',{dur:.7}),fan(2.2,'g_proto',MB,'local',{dur:1}),
      sun(3.2,MB,0,.5,1500),run(3.2,'12-22 06:50:00','12-22 06:50:30',1500,'次日清晨'),mark(4.8,'L_mb_main','30 秒追到 35%，2839K','ok'),sun(5.4,MB,.5,1,5000),run(5.4,'12-22 06:50:30','12-22 07:00:00',5000,'次日清晨'),sky(5.4,1,5000),
      f(10.6,['g_timer','spk'],'local',{dur:1.3,label:'渐亮已完成'}),badge(12,'spk',null),hud(12,{who:'灯光，准点',mode:'居家'})]}
]}};

// 镜头：一组包围盒 [x0,y0,z0,x1,y1,z1]，加方位角和俯角。距离由引擎按窗口大小计算
const BX={home:[-18.4,-.3,1.8,6.4,1.5,12.8],master:[-18.2,0,1.9,-9.8,1.9,8.2],gw:[7.9,0,1.7,13.5,.7,13],ing:[-19.1,10,-4.9,-14.9,10.6,1.2],ctx:[-14.4,10,-4.9,-6.8,10.6,1.2],plan:[-6.6,10,-4.9,1.5,10.6,1.2],guard:[1.5,10,-4.9,13.5,12.4,1.2],exec:[13.6,10,-4.9,21.4,10.6,1.2],cross:[-15.2,12.6,-8.7,20,13.1,-6.4],crossR:[8,12.6,-8.7,20,13.1,-6.4],net:[-3,5.6,4,18,5.6,8]};
const VIEWS={all:[[BX.home,BX.gw,BX.ing,BX.exec,BX.cross],-.14,1.02],cloud:[[BX.ing,BX.exec,BX.cross],0,.86],uplink:[[BX.master,BX.ing],.42,1.14],ctx:[[BX.ing,BX.ctx],-.06,.72],plan:[[BX.ctx,BX.plan],0,.72],
  cross:[[BX.ing,BX.exec,BX.crossR],-.1,.88],inject:[[BX.ctx,BX.guard],-.12,.86],guard:[[BX.guard],-.3,.92],exec:[[BX.guard,BX.exec,BX.crossR],.12,.86],link:[[BX.gw,BX.exec,[-7,0,2,6,1.2,12]],-.3,1.06],
  home:[[BX.home],-.06,.56],homegw:[[BX.home,BX.gw],-.05,.54],edge:[[BX.gw],-.12,.7],master:[[BX.master],.16,.78]};

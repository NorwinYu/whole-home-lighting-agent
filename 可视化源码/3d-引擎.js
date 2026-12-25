(function(){
'use strict';
const T=THREE,$=s=>document.querySelector(s);
const stage=$('#stage'),cv=$('#c'),labelLayer=$('#labels');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=u=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
const v3=(x,y,z)=>new T.Vector3(x,y,z);
const hex=c=>'#'+new T.Color(c).getHexString();
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/*SCENARIOS*/

// ---------- renderer / scene
let renderer;
try{renderer=new T.WebGLRenderer({canvas:cv,antialias:true});}
catch(e){$('#nogl').style.display='grid';renderer={setPixelRatio(){},setSize(){},render(){},capabilities:{getMaxAnisotropy:()=>1}};}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new T.Scene();
const BG0=new T.Color(0x080c17),BG1=new T.Color(0x44587c);
scene.background=BG0.clone();
scene.fog=new T.Fog(0x080c17,90,230);
const cam=new T.PerspectiveCamera(34,1,.5,600);
const hemi=new T.HemisphereLight(0xbfd2ff,0x1a2032,1.5);scene.add(hemi);
const key=new T.DirectionalLight(0xe9f0ff,1.5);key.position.set(-18,40,30);scene.add(key);
const dawn=new T.DirectionalLight(0xffc58a,0);dawn.position.set(-60,16,4);scene.add(dawn);
const grid=new T.GridHelper(240,80,0x18233a,0x101828);grid.position.y=-.5;grid.material.transparent=true;scene.add(grid);

function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
const glowTex=canvasTex(128,128,g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.2,'rgba(255,255,255,.5)');r.addColorStop(.5,'rgba(255,255,255,.12)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);});

function roundGeo(w,h,d,r){const x=w/2-r,z=d/2-r,s=new T.Shape();s.moveTo(-x,-d/2);s.lineTo(x,-d/2);s.absarc(x,-z,r,-Math.PI/2,0);s.lineTo(w/2,z);s.absarc(x,z,r,0,Math.PI/2);s.lineTo(-x,d/2);s.absarc(-x,z,r,Math.PI/2,Math.PI);s.lineTo(-w/2,-z);s.absarc(-x,-z,r,Math.PI,Math.PI*1.5);
  const b=Math.min(.04,h/4),g=new T.ExtrudeGeometry(s,{depth:h-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:2,curveSegments:5});g.rotateX(-Math.PI/2);g.translate(0,b,0);return g;}
function outline(w,d,r,y,color,op){const x=w/2-r,z=d/2-r,p=[];[[x,-z,-Math.PI/2],[x,z,0],[-x,z,Math.PI/2],[-x,-z,Math.PI]].forEach(([cx,cz,a])=>{for(let i=0;i<=6;i++){const t=a+i/6*Math.PI/2;p.push(v3(cx+Math.cos(t)*r,y,cz+Math.sin(t)*r));}});
  return new T.LineLoop(new T.BufferGeometry().setFromPoints(p),new T.LineBasicMaterial({color,transparent:true,opacity:op}));}

// ---------- labels (DOM overlay projected from 3D anchors, greedy collision avoidance)
const PRIO={bubble:9,note:8,lost:8,glyph:8,mark:7,pkt:6,badge:5,zone:4,room:2,comp:1};
const labels=[];let labelMode='auto';
function addLabel(html,pos,cls,o={}){const el=document.createElement('div');el.className='lb '+cls;el.innerHTML='<span>'+html+'</span>';
  if(o.color!==undefined)el.style.setProperty('--c',typeof o.color==='number'?hex(o.color):o.color);
  labelLayer.appendChild(el);const L=Object.assign({el,pos,cls,vis:false,kind:cls.split(' ')[0],dx:0,dy:0,box:null},o);L.pr=PRIO[L.kind]||0;labels.push(L);return L;}
function rmLabel(L){if(!L)return;L.el.remove();const i=labels.indexOf(L);if(i>=0)labels.splice(i,1);}
function setLabelText(L,html){if(L.el.firstChild.innerHTML!==html){L.el.firstChild.innerHTML=html;L.box=null;}}
let reserved=[],SW=1,SH=1;
function measureReserved(){const s=stage.getBoundingClientRect();reserved=['#topbar>div:first-child','#clock','#legend','#views'].map(q=>{const r=$(q).getBoundingClientRect();return r.width?[r.left-s.left-4,r.top-s.top-4,r.right-s.left+4,r.bottom-s.top+4]:null;}).filter(Boolean);}
const _v=new T.Vector3();
const hits=(a,list)=>{for(const b of list)if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])return true;return false;};
function updateLabels(dt){const placed=reserved.slice(),cand=[];
  for(const L of labels){_v.copy(L.pos).project(cam);
    let show=_v.z<1&&Math.abs(_v.x)<1.02&&Math.abs(_v.y)<1.02&&!L.hidden;
    if(show&&L.kind==='comp'){const n=L.node,forced=n.touch||n.hover,dist=cam.position.distanceTo(L.pos);
      show=labelMode==='all'||(labelMode==='auto'&&(n.hover||(forced&&(!n.face||n.w*SH*1.635/dist<62))||(!n.face&&dist<(L.maxDist||30))));L.pr=n.hover?9.5:forced?4.5:1;}
    L.px=(_v.x*.5+.5)*SW;L.py=(-_v.y*.5+.5)*SH;L.want=show;if(show)cand.push(L);else setVis(L,false);}
  cand.sort((a,b)=>b.pr-a.pr);
  for(const L of cand){
    if(!L.box){const e=L.el.getBoundingClientRect(),r=L.el.firstChild.getBoundingClientRect();L.box=[r.left-e.left,r.top-e.top,r.right-e.left,r.bottom-e.top];}
    if(L.kind==='glyph'){setVis(L,true);place(L,0,0,dt);continue;}
    const b=L.box,h=b[3]-b[1]+4;let tx=clamp(0,8-(L.px+b[0]),SW-8-(L.px+b[2])),ok=false,ty=0;
    const step=L.kind==='bubble'?[0]:L.pr>=5?[0,-h,h,-2*h,2*h,-3*h,3*h]:L.kind==='zone'?[0,h,-h]:[0];
    for(const s of step){const r=[L.px+b[0]+tx,L.py+b[1]+s,L.px+b[2]+tx,L.py+b[3]+s];if(!hits(r,placed)){ok=true;ty=s;break;}}
    if(L.kind==='bubble'){const top=L.py+b[1];ty=top<94?94-top:0;ok=true;}
    if(!ok&&L.pr<5){setVis(L,false);continue;}
    placed.push([L.px+b[0]+tx,L.py+b[1]+ty,L.px+b[2]+tx,L.py+b[3]+ty]);setVis(L,true,tx,ty);place(L,tx,ty,dt);}}
function setVis(L,v,tx,ty){if(v!==L.vis){L.vis=v;L.el.classList.toggle('on',v);if(v){L.dx=tx||0;L.dy=ty||0;}}}
function place(L,tx,ty,dt){const k=Math.min(1,dt*12);L.dx+=(tx-L.dx)*k;L.dy+=(ty-L.dy)*k;L.el.style.transform='translate3d('+(L.px+L.dx).toFixed(1)+'px,'+(L.py+L.dy).toFixed(1)+'px,0)';}

// ---------- node registry
const N={},pick=[];
const ZC={ingress:0x3b82f6,ctx:0x10b981,plan:0x8b5cf6,guard:0xef4444,exec:0xf59e0b,edge:0x84cc16,cross:0x7c8aa5,home:0x94a3b8};
const ZN={ingress:'接入层',ctx:'感知与上下文',plan:'理解与规划',guard:'安全控制层',exec:'指令执行层',edge:'家庭网关',cross:'横切能力',home:'端侧设备'};
function reg(id,name,sub,desc,zone,pos,o={}){const n=Object.assign({id,name,sub,desc,zone,color:ZC[zone],pos,flash:0,touch:false,hover:false},o);N[id]=n;
  if(n.mesh){n.mesh.userData.node=n;pick.push(n.mesh);}return n;}
function fitText(g,s,size,min,max,weight){let z=size;do{g.font=weight+' '+z+'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';if(g.measureText(s).width<=max)break;z-=2;}while(z>min);return z;}
function addNode(id,name,sub,desc,x,y,z,zone,w,d){const color=ZC[zone],h=.46;
  const m=new T.Mesh(roundGeo(w,h,d,.14),new T.MeshStandardMaterial({color:mix(0x101a30,color,.34),roughness:.6,metalness:.05,emissive:color,emissiveIntensity:.1}));
  m.position.set(x,y,z);m.add(outline(w,d,.14,h+.005,color,.85));scene.add(m);
  const W=640,H=Math.round(W*d/w),tex=canvasTex(W,H,g=>{g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';fitText(g,name,104,40,W-60,'600');g.fillText(name,W/2,sub?H*.38:H/2);
    if(sub){g.fillStyle='rgba(226,234,247,.86)';fitText(g,sub,62,36,W-56,'400');g.fillText(sub,W/2,H*.7);}});
  const face=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}));
  face.rotation.x=-Math.PI/2;face.position.y=h+.012;m.add(face);
  const n=reg(id,name,sub,desc,zone,v3(x,y+h+.1,z),{mesh:m,mat:m.material,baseEi:.1,face,w});
  n.label=addLabel(name,v3(x,y+h+.2,z),'comp',{node:n,color});return n;}
function slab(cx,y,cz,w,d,color,title,sub){const m=new T.Mesh(roundGeo(w,.2,d,.22),new T.MeshStandardMaterial({color:mix(0x0b1222,color,.13),roughness:.8,transparent:true,opacity:.9}));m.position.set(cx,y-.21,cz);scene.add(m);m.add(outline(w,d,.22,.205,color,.6));
  if(title)m.userData.label=addLabel('<b>'+title+'</b>'+(sub?'<em>'+sub+'</em>':''),v3(cx,y,cz+d/2+.1),'zone',{color});return m;}
function station(title,sub,cx,w,zone,cols,defs,y,cz,d){const s=slab(cx,y,cz,w,d,ZC[zone],title,sub),rows=Math.ceil(defs.length/cols),cw=(w-.3)/cols,rd=(d-.3)/rows;
  defs.forEach((df,i)=>{const c=i%cols,r=Math.floor(i/cols);addNode(df[0],df[1],df[2],df[3],cx-w/2+.15+(c+.5)*cw,y,cz-d/2+.15+(r+.5)*rd,zone,cw-.3,Math.min(1.5,rd-.34));});return s;}

// ---------- cloud
const Y=10,CZ=-2,D=5.6;
station('接入层','统一入口',-17,4,'ingress',1,[
  ['eco','第三方生态','外部控制器','其他平台的控制器。来源标为“外部”，仲裁时视同手动，不能调用 Agent 的工具。'],
  ['sess','会话管理','多轮对话','保存会话标识和最近几轮对话，支持“再亮一点”“还是刚才那样”。'],
  ['gwapi','接入网关','request_id 去重','鉴权、限流，按 request_id 去重，并封存信封的身份部分。']],Y,CZ,D);
station('感知与上下文','谁、在哪、何时、什么状态',-10.6,7.4,'ctx',3,[
  ['topo','家庭拓扑','房间 · 设备 · 能力','目标解析的唯一依据。每台灯在这里声明最低稳定亮度、色温范围和调光曲线。'],
  ['prof','用户偏好','天级更新','填充模糊需求的缺省值，例如夜灯 5%、2700K、15 分钟后熄灭。儿童账号不建画像。'],
  ['mem','会话记忆','分钟级','最近几轮对话和上一次操作的对象，用于指代消解。'],
  ['auth','身份与鉴权','auth_level','端侧声纹只回答“像是谁”。鉴权强度单独记录，高风险操作要升级到 step_up。'],
  ['rag','RAG 知识库','只答知识','回答产品说明和场景知识，不参与实时状态判断。'],
  ['ctxb','上下文组装','系统 / 模型视图','系统视图带序号快照和传感器细节，给控制层用；模型视图是裁剪版，只有别名和摘要。']],Y,CZ,D);
station('理解与规划','三级路由，只写提案',-2.75,7.4,'plan',3,[
  ['l0','L0 规则','60% 至 70%','精确模板和同义词表。小于 50 毫秒，网关和云端都有。'],
  ['l1','L1 小模型','20% 至 30%','意图分类和槽位抽取，置信度先校准再设阈值。小于 200 毫秒。'],
  ['l2','L2 大模型','5% 至 10%','处理复杂、模糊、多步的需求。输出同样只是提案。小于 3 秒。'],
  ['router','意图路由','按置信度升级','规则未命中或置信度不足时才升级；大模型超时就降级并请用户确认。'],
  ['timer','时间解析器','确定性代码','把“明早七点”的槽位算成绝对时间。模型只抽槽位，不给结果。'],
  ['ask','澄清追问','一次一个','信息不足时输出一个带选项的问题，而不是猜。']],Y,CZ,D);
slab(7.75,Y,CZ,11.3,D,ZC.guard,'安全控制层','封存信封，再过七步确定性校验');
station('指令执行层','下发、确认、对账',17.55,7.6,'exec',3,[
  ['shadow','设备影子','带新鲜度的缓存','设备是事实，影子是缓存。按 local_seq 接受上报，期望状态带预计完成时间。'],
  ['recon','对账服务','按序号判断','比较 local_seq 而不是两边的时钟。被手动改过就以上报为准，过期的期望状态作废。'],
  ['sched','定时服务','自检 · 备份触发','06:10 做触发前自检；只对在线却没有上报触发的网关补发，并加随机抖动。'],
  ['cmdsvc','指令服务','cloud_seq · 签名','唯一能发布指令的服务。核对能力凭证里的摘要，一致才签名发布。'],
  ['query','到期查询','问网关，不猜','过了截止时间没有结论就去问网关。网关没见过这条指令，就立墓碑并返回 EXPIRED。'],
  ['mqtt','MQTT Broker','按家庭隔离','QoS 1。转发时扣掉排队时长，所以网关拿到的是剩余有效期。']],Y,CZ,D);
station(null,null,2.4,35,'cross',7,[
  ['eval','评测平台','黄金集 · 仿真 · 红队','离线回归、仿真家庭、红队集和协议仿真，是发布门禁。'],
  ['rollout','灰度与回滚','按家庭分桶','模型、Prompt、工具、策略、模板、固件都分批放量。序贯检验触发自动回滚。'],
  ['mgw','模型网关','限流 · 降级','统一的模型调用入口：限流、熔断、降级和成本核算。'],
  ['policy','策略中心','签名策略包','权限、规则、风险分级写成声明式策略，云端和网关运行同一份。'],
  ['obs','可观测','追踪 · 告警','trace 放在 MQTT 5 的用户属性里，一直带到网关。'],
  ['audit','审计','事实 / 内容分层','操作事实长期保留并假名化；原话等内容短期保留，用家庭密钥加密，可删除。'],
  ['replay','事后复核器','独立实现','用另一套实现重放每条已执行指令的策略判断，结论不一致就告警。']],12.6,-7.6,2.1);
addLabel('<b>横切能力</b><em>追溯、度量、回滚</em>',v3(-13.4,12.6,-6.5),'zone',{color:ZC.cross});

// gates 0..7
const GATES=[];
const GN=[['封存信封','从已鉴权的会话生成身份、家庭、鉴权强度并签名。模型看不到也改不了。'],['Schema 校验','只校验提案。严格模式，未知字段拒绝，出现身份字段直接拒绝。'],['工具白名单','工具必须在白名单里，并且对当前角色可见。'],['目标解析','把选择器展开成具体设备，以家庭拓扑为准；应急照明不在可控集合里。'],['权限校验','用户、家庭、房间、动作、鉴权强度五个维度。'],['规则引擎','能力范围、频率、时段、数量上限；守卫求值；不确定的“无人”改写成两段式关灯。'],['风险分级','查表加上调，不由模型决定。高风险需要 step_up。'],['计划编译','档位转绝对值；生成前置序号、优先级、租约、有效期；保存快照；签发能力凭证。']];
const GC={idle:0x64748b,pass:0x22c55e,warn:0xf59e0b,fail:0xef4444},GG={pass:'✓',warn:'!',fail:'✕'};
const GS=['信封','Schema','白名单','目标','权限','规则','风险','编译'];
GN.forEach((g,i)=>{const x=2.95+i*1.37,grp=new T.Group();
  const mat=new T.MeshStandardMaterial({color:0x26334d,emissive:GC.idle,emissiveIntensity:.25,roughness:.5});
  [-1.2,1.2].forEach(z=>{const p=new T.Mesh(new T.BoxGeometry(.15,1.7,.15),mat);p.position.set(0,.85,z);grp.add(p);});
  const top=new T.Mesh(new T.BoxGeometry(.15,.15,2.55),mat);top.position.set(0,1.7,0);grp.add(top);
  const pane=new T.Mesh(new T.PlaneGeometry(2.24,1.62),new T.MeshBasicMaterial({color:GC.idle,transparent:true,opacity:.06,side:T.DoubleSide,depthWrite:false}));
  pane.rotation.y=Math.PI/2;pane.position.y=.81;grp.add(pane);grp.position.set(x,Y,CZ);scene.add(grp);
  const ft=canvasTex(256,256,c=>{c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fecaca';c.font='700 120px "PingFang SC",sans-serif';c.fillText(i,128,92);c.fillStyle='#fff';fitText(c,GS[i],76,40,246,'600');c.fillText(GS[i],128,196);});
  const fl=new T.Mesh(new T.PlaneGeometry(1.05,1.05),new T.MeshBasicMaterial({map:ft,transparent:true,depthWrite:false,toneMapped:false}));fl.rotation.x=-Math.PI/2;fl.position.set(x,Y+.012,CZ+2.05);scene.add(fl);
  const n=reg('g'+i,i+' '+g[0],'安全控制，第 '+i+' 步',g[1],'guard',v3(x,Y+.85,CZ),{mesh:pane,mat,baseEi:.25});
  GATES.push({n,mat,pane,glyph:addLabel('',v3(x,Y+2.02,CZ+1.2),'glyph',{hidden:true})});});
let gateNote=null;
function setGate(i,r,note){const g=GATES[i],c=GC[r];g.mat.emissive.setHex(c);g.n.baseEi=r==='idle'?.25:.95;g.pane.material.color.setHex(c);g.pane.material.opacity=r==='idle'?.06:.2;
  g.glyph.hidden=r==='idle';if(r!=='idle'){g.glyph.el.firstChild.textContent=GG[r];g.glyph.el.style.setProperty('--c',hex(c));g.n.touch=true;g.n.flash=1;}
  if(note){rmLabel(gateNote);gateNote=addLabel(note,v3(g.n.pos.x,Y+1.95,CZ),'note',{color:hex(c)});}}

// isolation boundary
(function(){const m=new T.Mesh(new T.PlaneGeometry(D+1,3.6),new T.MeshBasicMaterial({color:0xef4444,transparent:true,opacity:.09,side:T.DoubleSide,depthWrite:false}));
  m.rotation.y=Math.PI/2;m.position.set(1.52,Y+1.7,CZ);scene.add(m);
  const e=new T.LineSegments(new T.EdgesGeometry(m.geometry),new T.LineDashedMaterial({color:0xf87171,dashSize:.35,gapSize:.2}));e.computeLineDistances();m.add(e);
  reg('iso','隔离边界','模型 | 确定性代码','','guard',v3(1.52,Y+2.7,CZ-2));
  addLabel('<b>隔离边界</b><em>模型侧没有 MQTT 凭证</em>',v3(1.52,Y+3.6,CZ-2.6),'zone above',{color:0xef4444});})();

// cloud <-> home network boundary
const netMat=new T.LineDashedMaterial({color:0x94a3b8,dashSize:.8,gapSize:.5,transparent:true,opacity:.7});
const netFill=new T.Mesh(new T.PlaneGeometry(43,13),new T.MeshBasicMaterial({color:0x94a3b8,transparent:true,opacity:.025,side:T.DoubleSide,depthWrite:false}));
(function(){netFill.rotation.x=-Math.PI/2;netFill.position.set(.9,5.6,1.4);scene.add(netFill);
  const e=new T.LineSegments(new T.EdgesGeometry(netFill.geometry),netMat);e.computeLineDistances();netFill.add(e);})();
const netLabel=addLabel('',v3(1.5,5.6,7.9),'zone',{color:0x94a3b8});
function setLink(up){netMat.color.setHex(up?0x94a3b8:0xf87171);netFill.material.color.setHex(up?0x94a3b8:0xef4444);netFill.material.opacity=up?.025:.1;
  netLabel.el.style.setProperty('--c',up?'#94a3b8':'#f87171');
  setLabelText(netLabel,up?'<b>弱网边界</b><em>指令带幂等键、cloud_seq、剩余有效期、签名</em>':'<b>已断网</b><em>家庭一侧独立运行</em>');S.link=up;drawClock();}

// ---------- home: every room lights its own surfaces, so light never leaks through walls
const MAXL=6,RM={},LT={},uAmb={value:.4};
function litMat(room,o){const m=new T.MeshStandardMaterial(Object.assign({roughness:.82,metalness:0},o));
  m.onBeforeCompile=s=>{s.uniforms.uLp=room.uLp;s.uniforms.uLc=room.uLc;s.uniforms.uAmb=uAmb;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform float uAmb;uniform vec3 uLp['+MAXL+'];uniform vec3 uLc['+MAXL+'];')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{vec3 nW=inverseTransformDirection(normal,viewMatrix),acc=vec3(0.);for(int i=0;i<'+MAXL+';i++){vec3 d=uLp[i]-vWp;float q=dot(d,d);acc+=uLc[i]*(.12+.88*max(dot(nW,d)/sqrt(q),0.))/(1.+.42*q);}totalEmissiveRadiance+=diffuseColor.rgb*acc;}')
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=uAmb;reflectedLight.indirectDiffuse*=uAmb;');};
  m.customProgramCacheKey=()=>'room-lit';return m;}
const homeBase=new T.Mesh(roundGeo(25.2,.34,11.2,.3),new T.MeshStandardMaterial({color:0x1a2436,roughness:.9}));homeBase.position.set(-6,-.36,7);scene.add(homeBase);
addLabel('<b>家庭</b><em>手动控制永远有效</em>',v3(-6,0,12.7),'zone',{color:ZC.home});
const wood=(a,b)=>canvasTex(512,512,(g,w,h)=>{for(let r=0;r<8;r++){let x=-((r*173)%200);while(x<w){const l=150+((r*67+x*3)%90+90)%90,k=((r*31+x*7)%13+13)%13/13;g.fillStyle='#'+mix(a,b,k).getHexString();g.fillRect(x,r*64,l,64);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x,r*64,2,64);x+=l;}g.fillStyle='rgba(0,0,0,.32)';g.fillRect(0,r*64,w,2);}});
const tile=canvasTex(256,256,(g,w)=>{g.fillStyle='#8a94a3';g.fillRect(0,0,w,w);for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=(i*3+j*5)%4?'#a9b2bf':'#b4bcc8';g.fillRect(i*64+2,j*64+2,60,60);}});
const W1=wood(0x9a7350,0xb98d63),W2=wood(0x7d6350,0x997a62);
const ROOMS=[['master','主卧',-18,-10,2,8,W2,'他人不可改，户主的房间'],['kids','次卧',-18,-10,8,12,W2,'孩子的房间，全屋场景里自动排除'],['corr','走廊',-10,-7,2,12,W1,'睡眠模式下启用感应夜灯'],['bath','卫生间',-7,-3,2,5.5,tile,'睡眠模式下启用感应夜灯'],['kitchen','厨房',-3,1.5,2,5.5,tile,'红外传感器，“无人”不够确定'],['dining','餐厅',1.5,6,2,5.5,W1,'红外传感器，“无人”不够确定'],['living','客厅',-7,6,5.5,12,W1,'毫米波传感器，能检测静止的人']];
const WH=.95,WT=.09;
ROOMS.forEach(([id,name,x0,x1,z0,z1,tex,desc])=>{const w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;
  const room=RM[id]={id,name,x0,x1,z0,z1,lights:[],uLp:{value:Array.from({length:MAXL},()=>v3(0,-50,0))},uLc:{value:Array.from({length:MAXL},()=>new T.Color(0))}};
  const t=tex.clone();t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/4,d/4);t.needsUpdate=true;
  const fl=new T.Mesh(new T.PlaneGeometry(w,d),litMat(room,{map:t}));fl.rotation.x=-Math.PI/2;fl.position.set(cx,.01,cz);scene.add(fl);
  const wm=litMat(room,{color:0xb9c3d3});
  [[w,WT,cx,z0+WT/2],[w,WT,cx,z1-WT/2],[WT,d,x0+WT/2,cz],[WT,d,x1-WT/2,cz]].forEach(([a,b,px,pz])=>{const m=new T.Mesh(new T.BoxGeometry(a,WH,b),wm);m.position.set(px,WH/2,pz);scene.add(m);});
  reg('room_'+id,name,'房间',desc,'home',v3(cx,.1,cz),{mesh:fl});
  addLabel(name,v3(x0+1,.05,z1-.5),'room');});
(function(){const p=[];ROOMS.forEach(([,,x0,x1,z0,z1])=>{const a=[v3(x0,WH,z0),v3(x1,WH,z0),v3(x1,WH,z1),v3(x0,WH,z1)];for(let i=0;i<4;i++)p.push(a[i],a[(i+1)%4]);});
  scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(p),new T.LineBasicMaterial({color:0x7f93b5,transparent:true,opacity:.55})));})();

const cWarm=new T.Color(0xff8a2b),cNeu=new T.Color(0xffd6a3),cCool=new T.Color(0xdfeaff),cOff=new T.Color(0x5a6780);
function cct(k,out){if(k<=4000)return out.copy(cWarm).lerp(cNeu,(clamp(k,2200,4000)-2200)/1800);return out.copy(cNeu).lerp(cCool,Math.min(1,(k-4000)/2500));}
function addLight(id,name,room,x,z,strip){const r=RM[room],y=strip?.8:1.35;
  const bulb=new T.Mesh(strip?new T.BoxGeometry(.08,.08,2.7):new T.SphereGeometry(.15,20,14),new T.MeshBasicMaterial({toneMapped:false}));bulb.position.set(x,y,z);scene.add(bulb);
  if(!strip){const cap=new T.Mesh(new T.CylinderGeometry(.13,.26,.16,24,1,true),new T.MeshStandardMaterial({color:0x8894a8,roughness:.5,side:T.DoubleSide}));cap.position.set(x,y+.13,z);scene.add(cap);}
  const glow=new T.Sprite(new T.SpriteMaterial({map:glowTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false}));glow.position.set(x,y,z);scene.add(glow);
  const hit=new T.Mesh(new T.SphereGeometry(.42,8,6),new T.MeshBasicMaterial({visible:false}));hit.position.set(x,y,z);scene.add(hit);
  const L={id,bulb,glow,strip,b:0,k:3000,tw:null,room:r,slot:r.lights.length};r.lights.push(L);r.uLp.value[L.slot].set(strip?x+.12:x,y-.1,z);LT[id]=L;
  reg(id,name,r.name+'，灯具','','home',v3(x,y+.05,z),{mesh:hit,light:L});}
[['L_lr1','客厅主灯','living',-.5,8.7],['L_lr2','客厅筒灯 1','living',-4.6,7.2],['L_lr3','客厅筒灯 2','living',3.6,7.2],['L_lr4','客厅筒灯 3','living',-4.6,10.5],['L_lr5','客厅落地灯','living',4.9,10.3],
 ['L_dn1','餐厅吊灯 1','dining',2.9,3.75],['L_dn2','餐厅吊灯 2','dining',4.7,3.75],['L_kt1','厨房灯 1','kitchen',-1.9,3.9],['L_kt2','厨房灯 2','kitchen',.4,3.9],
 ['L_ba1','卫生间灯','bath',-5,3.75],['L_co1','走廊灯 1','corr',-8.5,4.5],['L_co2','走廊灯 2','corr',-8.5,9.6],
 ['L_mb_main','主卧主灯','master',-13.4,5],['L_kb1','次卧灯 1','kids',-15.4,10],['L_kb2','次卧灯 2','kids',-12,10]].forEach(a=>addLight(...a));
addLight('L_mb_strip','主卧床头灯带','master',-17.82,4.7,true);
const _c=new T.Color();
// b 是感知亮度。屏幕本身也按感知编码，所以换算成线性光时用 CIE 明度的反函数。
const toLin=p=>{const L=p;return L>8?Math.pow((L+16)/116,3):L/903.3;};
function drawLight(L){const p=L.b/100,lin=toLin(L.b);cct(L.k,_c);L.bulb.material.color.copy(cOff).lerp(_c,p>0?Math.min(1,.45+p):0);
  L.glow.material.color.copy(_c);L.glow.material.opacity=p>0?.25+.4*p:0;const s=(L.strip?1.6:.8)+1.1*p;L.glow.scale.set(s,s,1);
  L.room.uLc.value[L.slot].copy(_c).multiplyScalar((L.strip?2.2:3.1)*Math.pow(lin,.8));}
function setLight(L,b,k,ms){if(k==null)k=L.tw?L.tw.tk:L.k;if(!ms){L.b=b;L.k=k;L.tw=null;drawLight(L);}else L.tw={fb:L.b,fk:L.k,tb:b,tk:k,t:0,d:ms/1000};}
const sunrise=x=>[Math.max(1,70*x),1e6/(1e6/2200+(1e6/4000-1e6/2200)*x)];
function tickLights(dt){for(const id in LT){const L=LT[id];if(!L.tw)continue;L.tw.t+=dt;const u=Math.min(1,L.tw.t/L.tw.d);
  if(L.tw.sun){const s=sunrise(L.tw.x0+(L.tw.x1-L.tw.x0)*u);L.b=s[0];L.k=s[1];}else{L.b=L.tw.fb+(L.tw.tb-L.tw.fb)*u;L.k=L.tw.fk+(L.tw.tk-L.tw.fk)*u;}
  if(u>=1)L.tw=null;drawLight(L);}}

// furniture, people, devices
function prop(room,w,h,d,x,y,z,c,r){const m=new T.Mesh(roundGeo(w,h,d,Math.min(r||.08,w/2.2,d/2.2)),litMat(RM[room],{color:c}));m.position.set(x,y,z);scene.add(m);return m;}
function rug(room,w,d,x,z,c){prop(room,w,.03,d,x,.015,z,c,.2);}
function bedAt(room,x,z,w,l,c){prop(room,l,.26,w,x,.02,z,0x5d4a3c);prop(room,l-.1,.2,w-.1,x,.28,z,0xe5e7eb,.12);prop(room,l*.64,.1,w,x+l*.17,.44,z,c,.12);[-1,1].forEach(s=>prop(room,.5,.13,w*.36,x-l*.36,.47,z+s*w*.23,0xf8fafc,.12));}
function chair(room,x,z,a){const g=[prop(room,.42,.32,.42,x,.02,z,0x6b5440),prop(room,Math.abs(Math.cos(a))>.5?.42:.08,.42,Math.abs(Math.cos(a))>.5?.08:.42,x+Math.sin(a)*.19,.32,z+Math.cos(a)*.19,0x6b5440)];return g;}
function plant(room,x,z){prop(room,.42,.36,.42,x,.02,z,0xc9b8a2,.18);const m=new T.Mesh(new T.IcosahedronGeometry(.36,1),litMat(RM[room],{color:0x4c8a5b,flatShading:true}));m.position.set(x,.72,z);scene.add(m);}
prop('master',.12,.85,2.8,-17.84,.02,4.7,0x6d5a4c);bedAt('master',-16.35,4.7,2.4,2.8,0x5b7fb5);prop('master',.6,.45,.6,-17.5,.02,6.6,0x7a6250);prop('master',.6,.45,.6,-17.5,.02,2.85,0x7a6250);rug('master',2.4,2.6,-13.6,5,0x66738c);prop('master',.6,.9,3,-10.5,.02,4,0x8a715c);
bedAt('kids',-16.4,10.2,1.7,2.5,0xd58ba6);prop('kids',.7,.6,1.6,-10.6,.02,10.6,0x9a8168);rug('kids',2.2,1.9,-12.9,10.1,0x7f9c8d);
rug('living',5.2,2.7,-.6,9.2,0x7b8494);prop('living',4,.34,1,-.6,.02,10.9,0x6e7f9b,.16);prop('living',4,.42,.26,-.6,.34,11.32,0x6e7f9b,.1);[-2.45,1.25].forEach(x=>prop('living',.3,.3,1,x,.34,10.9,0x6e7f9b,.1));prop('living',1.7,.3,.8,-.6,.02,9.1,0x8b6d52);prop('living',3.4,.32,.4,-.6,.02,5.95,0x5e4d41);prop('living',2.6,.55,.06,-.6,.38,5.85,0x11151d,.02);plant('living',-6.3,11.3);prop('living',.55,.5,.55,5.45,.02,11.4,0x7a6250);
prop('dining',2.3,.44,1,3.8,.02,3.75,0x9b7857,.12);[3.1,4.5].forEach(x=>{chair('dining',x,2.95,Math.PI);chair('dining',x,4.55,0);});
prop('kitchen',4.1,.55,.62,-.75,.02,2.45,0xcfd5dd,.04);prop('kitchen',.62,.88,.62,1.05,.02,3.3,0xb4bcc8,.05);
prop('bath',1.9,.36,.9,-5.7,.02,2.65,0xeef2f6,.24);prop('bath',.55,.42,.5,-3.6,.02,2.6,0xeef2f6,.18);prop('corr',.32,.42,1.6,-7.35,.02,6.6,0x8b715b);

function person(id,name,sub,room,x,y,z,color,lying){const g=new T.Group(),mat=litMat(RM[room],{color,emissive:color,emissiveIntensity:.22});
  const b=new T.Mesh(new T.CapsuleGeometry(.23,.62,6,16),mat),h=new T.Mesh(new T.SphereGeometry(.2,18,14),mat);b.position.y=.56;h.position.y=1.27;g.add(b,h);
  if(lying){g.rotation.z=Math.PI/2;g.position.set(x+.6,y,z);g.scale.setScalar(.8);}else g.position.set(x,0,z);scene.add(g);
  const hit=new T.Mesh(new T.SphereGeometry(.55,8,6),new T.MeshBasicMaterial({visible:false}));hit.position.set(x,lying?y:.8,z);scene.add(hit);
  return reg(id,name,sub,'','home',v3(x,lying?y+.4:1.6,z),{mesh:hit,obj:g,color});}
person('user','小明','户主','master',-13.1,0,6.5,0x60a5fa);
person('user_bed','小明','户主，睡着了','master',-16.6,.62,4.7,0x60a5fa,true);
person('kid','孩子','在次卧睡着','kids',-16.6,.6,10.2,0xf9a8d4,true);
person('guest','访客','声纹未登记','living',2.2,0,8.9,0xfbbf24);
function device(id,name,sub,desc,x,y,z,geo,color){const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:mix(0x1a2436,color,.6),emissive:color,emissiveIntensity:.3,roughness:.4}));m.position.set(x,y,z);scene.add(m);
  const n=reg(id,name,sub,desc,'home',v3(x,y+.3,z),{mesh:m,mat:m.material,baseEi:.3});n.color=color;n.label=addLabel(name,v3(x,y+.36,z),'comp',{node:n,color,maxDist:33});return n;}
const spkGeo=()=>new T.CylinderGeometry(.17,.2,.4,24);
device('spk','主卧音箱','端侧识别 · 兜底闹铃','完成语音识别和声纹比对，原始音频和声纹模板不出家门。本地还存着一条兜底闹铃。',-17.5,.67,6.6,spkGeo(),0x60a5fa);
device('phone','小明的手机','升级验证 · 提醒','高风险操作在 App 里做生物识别。网关不可达时，云端在 07:00 推送提醒。',-17.5,.52,2.85,new T.BoxGeometry(.2,.05,.38),0xc4b5fd);
device('spk_lr','客厅音箱','端侧识别','客厅的语音入口。',5.45,.72,11.4,spkGeo(),0x60a5fa);
device('sw','墙壁开关','手动，优先级 4','不经过 Agent，任何时候都有效。写入后持有 30 分钟租约。',-6.8,.72,8.6,new T.BoxGeometry(.1,.34,.34),0xe2e8f0);
device('pres','毫米波传感器','客厅','能检测静止的人，“无人”的可信度高，可以直接作为关灯依据。',5.8,.86,6.6,new T.BoxGeometry(.12,.2,.3),0x2dd4bf);
device('pir','红外传感器','厨房','只能检测运动，坐着不动的人检测不到。“无人”只触发两段式关灯。',-2.8,.86,5.1,new T.BoxGeometry(.12,.2,.3),0x99f6e4);

const gwSlab=station('家庭网关','每台设备写入顺序的唯一裁决者',10.7,5.3,'edge',2,[
  ['g_judge','判定与仲裁','验签 · 五步判定','依次判断：去重、剩余有效期、cloud_seq、前置条件、租约。每次写入推进 local_seq。'],
  ['g_log','去重表','兼作结果日志','判定结果先落盘再应答。重复指令返回第一次的结果；没见过的被查询后立墓碑。'],
  ['g_timer','本地定时器','断网也触发','定时任务持久化在网关。两段式关灯和夜灯熄灭这类后续动作也由它执行。'],
  ['g_rule','本地规则','家庭模式','感应夜灯、传感联动，以及居家、睡眠、离家模式的进入和退出。'],
  ['g_proto','扇出与回读','组播 · 单播','公共部分组播，个性化部分单播。渐变结束后回读每台设备，不一致的单播补发。'],
  ['g_shadow','本地状态','离线日志','每台设备的状态、local_seq 和租约。离线期间的决策按序号记录，联网后上传。'],
  ['g_slm','边缘小模型','常见意图','断网时产出和云端同样格式的提案，只覆盖高频意图。'],
  ['g_policy','策略包','离线校验','带版本和签名。离线时网关用它执行同一套校验；超过 30 天没更新就进入保守模式。']],.15,7,10.4);
const GWN=['g_judge','g_log','g_timer','g_rule','g_proto','g_shadow','g_slm','g_policy'];
function setGw(up){S.gw=up;GWN.forEach(id=>{const n=N[id];n.mat.color.copy(up?mix(0x101a30,ZC.edge,.34):new T.Color(0x20242e));n.baseEi=up?.1:0;n.dead=!up;n.face.material.opacity=up?1:.35;});gwSlab.material.color.copy(up?mix(0x0b1222,ZC.edge,.13):new T.Color(0x2a1418));
  gwSlab.userData.label.el.style.setProperty('--c',up?hex(ZC.edge):'#f87171');setLabelText(gwSlab.userData.label,up?'<b>家庭网关</b><em>每台设备写入顺序的唯一裁决者</em>':'<b>家庭网关无响应</b>');}

// static pipes
function mkCurve(a,b){const dy=b.y-a.y;
  if(Math.abs(dy)>3){const c1=a.clone(),c2=b.clone();c1.y+=dy*.6;c2.y-=dy*.6;return new T.CubicBezierCurve3(a,c1,c2,b);}
  const m=a.clone().add(b).multiplyScalar(.5);m.y+=clamp(a.distanceTo(b)*.2,.6,3.4);return new T.QuadraticBezierCurve3(a,m,b);}
[['spk','gwapi'],['gwapi','auth'],['auth','ctxb'],['topo','ctxb'],['prof','ctxb'],['mem','ctxb'],['shadow','ctxb'],['ctxb','router'],['router','l0'],['router','l1'],['router','l2'],['l1','g1'],['gwapi','g0'],
 ['g7','cmdsvc'],['cmdsvc','shadow'],['cmdsvc','mqtt'],['query','mqtt'],['mqtt','g_judge'],['g_shadow','mqtt'],['g_judge','g_log'],['g_judge','g_proto'],['g_timer','g_proto'],['g_timer','spk'],['cmdsvc','audit'],['audit','replay'],['policy','g5'],['policy','g_policy']]
.forEach(([a,b])=>{scene.add(new T.Line(new T.BufferGeometry().setFromPoints(mkCurve(N[a].pos,N[b].pos).getPoints(30)),new T.LineBasicMaterial({color:0x6b8cc4,transparent:true,opacity:.17})));});

// ---------- packets, pulses
const K={req:'#7ab0ff',ctx:'#2dd4bf',env:'#f9a8d4',plan:'#c084fc',cmd:'#fbbf24',ack:'#4ade80',audit:'#b4bfd1',deny:'#f87171',local:'#bef264'};
const KN={req:'请求和回复',env:'信封（可信）',plan:'提案（不可信）',ctx:'上下文和查询',cmd:'已校验的指令',ack:'应答和上报',local:'本地触发',audit:'审计',deny:'拒绝或丢弃'};
const fx=new T.Group();scene.add(fx);
let packets=[],rings=[],trans=[];
const TUBE=new T.SphereGeometry(.11,12,10),TRAIL=18;
function touch(id){const n=N[id];if(!n||n.dead)return;n.touch=true;n.flash=1;
  const r=new T.Mesh(new T.RingGeometry(.36,.42,40),new T.MeshBasicMaterial({color:n.color,transparent:true,opacity:.9,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  r.rotation.x=-Math.PI/2;r.position.copy(n.pos);fx.add(r);rings.push({m:r,t:0});}
function spawn(e){const col=K[e.k],chains=[];
  if(Array.isArray(e.to))e.to.forEach((t,i)=>chains.push({ids:[e.from,t],off:i*.03}));
  else if(Array.isArray(e.from))e.from.forEach((s,i)=>chains.push({ids:[s,e.to],off:i*.03}));
  else chains.push({ids:e.p,off:0});
  chains.forEach((c,ci)=>{const curves=[];for(let i=0;i<c.ids.length-1;i++)curves.push(mkCurve(N[c.ids[i]].pos,N[c.ids[i+1]].pos));
    const pk={curves,ids:c.ids,t0:st+c.off,seg:e.dur||1,lost:e.lost,lostText:e.lostText,si:-1,pos:new T.Vector3()};
    pk.sprite=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:col,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,toneMapped:false}));
    pk.core=new T.Mesh(TUBE,new T.MeshBasicMaterial({color:mix(0xffffff,col,.25),depthTest:false,toneMapped:false}));
    const tg=new T.BufferGeometry();tg.setAttribute('position',new T.BufferAttribute(new Float32Array(TRAIL*3),3));
    const cc=new Float32Array(TRAIL*3),cb=new T.Color(col);for(let j=0;j<TRAIL;j++){const q=1-j/(TRAIL-1);cc[j*3]=cb.r*q;cc[j*3+1]=cb.g*q;cc[j*3+2]=cb.b*q;}
    tg.setAttribute('color',new T.BufferAttribute(cc,3));
    pk.trail=new T.Line(tg,new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthTest:false,toneMapped:false}));pk.trail.frustumCulled=false;
    const gp=[];curves.forEach(cu=>gp.push(...cu.getPoints(26)));
    pk.guide=new T.Line(new T.BufferGeometry().setFromPoints(gp),new T.LineBasicMaterial({color:col,transparent:true,opacity:.5,toneMapped:false}));
    pk.sprite.visible=pk.core.visible=pk.trail.visible=pk.guide.visible=false;
    fx.add(pk.guide,pk.trail,pk.sprite,pk.core);
    if(e.label&&ci===0)pk.label=addLabel(e.label,pk.pos,'pkt',{color:col,hidden:true});
    packets.push(pk);});}
const _p=new T.Vector3();
function pkPoint(pk,tt,out){const n=pk.curves.length;tt=clamp(tt,0,n-1e-4);const si=Math.floor(tt);return pk.curves[si].getPoint(ease(tt-si),out);}
function killPacket(pk){[pk.sprite,pk.core,pk.trail,pk.guide].forEach(o=>{fx.remove(o);if(o===pk.trail||o===pk.guide)o.geometry.dispose();o.material.dispose();});rmLabel(pk.label);}
function tickPackets(){const keep=[];
  for(const pk of packets){const tt=(st-pk.t0)/pk.seg,n=pk.curves.length;
    if(tt<0){keep.push(pk);continue;}
    if(pk.si<0){pk.si=0;touch(pk.ids[0]);pk.sprite.visible=pk.core.visible=pk.trail.visible=pk.guide.visible=true;if(pk.label)pk.label.hidden=false;}
    if(pk.lost!==undefined&&tt/n>=pk.lost){pkPoint(pk,tt,_p);trans.push(addLabel('✕ '+(pk.lostText||'丢失'),_p.clone(),'lost'));killPacket(pk);continue;}
    if(tt>=n){touch(pk.ids[n]);killPacket(pk);continue;}
    const si=Math.floor(tt);if(si!==pk.si){pk.si=si;touch(pk.ids[si]);}
    pkPoint(pk,tt,pk.pos);pk.sprite.position.copy(pk.pos);pk.core.position.copy(pk.pos);
    const s=clamp(cam.position.distanceTo(pk.pos)*.026,.5,1.8);pk.sprite.scale.set(s,s,1);pk.core.scale.setScalar(s*.75);
    const a=pk.trail.geometry.attributes.position;for(let j=0;j<TRAIL;j++){pkPoint(pk,tt-j*.02,_p);a.setXYZ(j,_p.x,_p.y,_p.z);}a.needsUpdate=true;
    keep.push(pk);}
  packets=keep;}
function tickRings(dt){rings=rings.filter(r=>{r.t+=dt;const u=r.t/.75;if(u>=1){fx.remove(r.m);r.m.geometry.dispose();r.m.material.dispose();return false;}
  const s=1+u*2.8;r.m.scale.set(s,s,s);r.m.material.opacity=.8*(1-u);return true;});}

// ---------- state: badges, marks, bubbles, hud, sky, clock
const S={link:true,gw:true,sky:0,clock:''};
const badges={},marks={},bubbles={};
function setBadge(id,text){rmLabel(badges[id]);delete badges[id];if(text)badges[id]=addLabel(text,N[id].pos,'badge');}
function addMark(e){rmLabel(marks[e.id]);marks[e.id]=addLabel(e.text,N[e.id].pos,'mark '+(e.cls||'info'));N[e.id].touch=true;N[e.id].flash=Math.max(N[e.id].flash,.6);}
function addBubble(e){rmLabel(bubbles[e.id]);bubbles[e.id]=addLabel(e.text,N[e.id].pos,'bubble '+(e.cls||''));}
let hudVals={};
function buildHud(){$('#hudrows').innerHTML=SC[scn].hud.map(k=>'<div class="'+(k[2]?'wide':'')+'"><span>'+k[1]+'</span><b id="h-'+k[0]+'">—</b></div>').join('');}
function hudSet(k,v){if(hudVals[k]===v)return;hudVals[k]=v;const el=$('#h-'+k);if(el){el.innerHTML=v;el.title=el.textContent;}}
function setClock(t){S.clock=t;drawClock();}
function drawClock(){const a=S.clock.split(' ');if(!a[1])return;$('#clock').innerHTML=a[1]+'<small>2026-'+a[0]+(a[2]?'，'+a[2]:'')+' <span class="chip'+(S.link?'':' down')+'">'+(S.link?'云端在线':'已断网')+'</span></small>';}
let clockRun=null;
const toSec=t=>{const a=t.split(' ')[1].split(':');return a[0]*3600+a[1]*60+ +a[2];},pad=n=>String(Math.floor(n)).padStart(2,'0');
function tickClock(dt){if(!clockRun)return;const c=clockRun;c.u=Math.min(1,c.u+dt/c.d);const s=c.a+(c.b-c.a)*c.u;setClock(c.day+' '+pad(s/3600)+':'+pad(s%3600/60)+':'+pad(s%60+1e-6)+(c.note?' '+c.note:''));if(c.u>=1)clockRun=null;}
let skyTw=null;
function drawSky(){const s=S.sky;scene.background.copy(BG0).lerp(BG1,s);scene.fog.color.copy(scene.background);hemi.intensity=1.5+s*1.1;key.intensity=1.5+s*.6;dawn.intensity=s*1.7;uAmb.value=.27+s*.7;grid.material.opacity=1-.82*s;}
function setSky(v,ms){if(!ms){S.sky=v;skyTw=null;drawSky();}else skyTw={f:S.sky,t:v,u:0,d:ms/1000};}

// ---------- validate scripts, compute step durations, inherit clock
const SCK=Object.keys(SC);
const STATE={light:1,badge:1,hud:1,link:1,sky:1,gw:1,vis:1,sun:1};
const errors=[];
SCK.forEach(k=>{let t='';SC[k].steps.forEach((s,si)=>{if(s.t)t=s.t;else s.t=t;let end=0;
  if(s.sec&&!SEC[s.sec])errors.push(k+'#'+(si+1)+': unknown section '+s.sec);
  s.ev.forEach(e=>{let ids=[];if(e.ty==='flow')ids=e.p||[].concat(e.from,e.to);else if(e.ids)ids=e.ids;else if(e.id)ids=[e.id];
    ids.forEach(id=>{if(!N[id])errors.push(k+'#'+(si+1)+': unknown id '+id);});
    if(e.ty==='cam'&&!VIEWS[e.v])errors.push(k+'#'+(si+1)+': unknown view '+e.v);
    if(e.ty==='hud')Object.keys(e.o).forEach(h=>{if(!SC[k].hud.some(r=>r[0]===h))errors.push(k+'#'+(si+1)+': unknown hud '+h);});
    let d=.4;if(e.ty==='flow')d=(e.dur||1)*(e.p?e.p.length-1:1)+(e.p?0:.5);else if(e.ms)d=e.ms/1000;else if(e.ty==='bubble')d=2.2;else if(e.ty==='mark')d=1;
    end=Math.max(end,e.at+d);if(e.ty==='clock')s.tEnd=e.t;if(e.ty==='run')s.tEnd=e.to+(e.note?' '+e.note:'');});
  // 留够阅读时间：约每秒 11 个字
  s.dur=end+.4;s.hold=Math.max(1.6,((s.desc+(s.key||'')).replace(/<[^>]+>/g,'').length)/11-s.dur);if(!VIEWS[s.cam])errors.push(k+'#'+(si+1)+': unknown view '+s.cam);if(s.tEnd)t=s.tEnd;});});
if(errors.length)console.error(errors.join('\n'));

// ---------- camera: every view is a set of boxes fitted into the free area of the stage
const view={t:v3(2,5,2),az:-.2,pol:1.03,r:57};
let camTw=null,follow=true,manual=false;
function dirOf(az,pol){const s=Math.sin(pol);return v3(s*Math.sin(az),Math.cos(pol),s*Math.cos(az));}
const probe=new T.PerspectiveCamera(34,1,.5,600);
function fitView(name){const [boxes,az,pol]=VIEWS[name],pts=[];boxes.forEach(b=>{for(let i=0;i<8;i++)pts.push(v3(b[i&1?3:0],b[i&2?4:1],b[i&4?5:2]));});
  const W=stage.clientWidth,H=stage.clientHeight,small=innerWidth<=900,top=small?80:92,bot=small?14:64,side=small?10:26;
  const L=side/W*2-1,R=1-side/W*2,B=bot/H*2-1,U=1-top/H*2,dir=dirOf(az,pol);
  const t=new T.Vector3();pts.forEach(p=>t.add(p));t.divideScalar(pts.length);let r=40;probe.aspect=W/H;probe.updateProjectionMatrix();
  const right=v3(Math.cos(az),0,-Math.sin(az)),up=new T.Vector3().crossVectors(dir,right);
  for(let k=0;k<30;k++){probe.position.copy(t).addScaledVector(dir,r);probe.lookAt(t);probe.updateMatrixWorld();let x0=9,x1=-9,y0=9,y1=-9;
    pts.forEach(p=>{_v.copy(p).project(probe);x0=Math.min(x0,_v.x);x1=Math.max(x1,_v.x);y0=Math.min(y0,_v.y);y1=Math.max(y1,_v.y);});
    const hh=Math.tan(17*Math.PI/180)*r;t.addScaledVector(right,((x0+x1)/2-(L+R)/2)*hh*probe.aspect).addScaledVector(up,((y0+y1)/2-(B+U)/2)*hh);
    r*=clamp(Math.max((x1-x0)/(R-L),(y1-y0)/(U-B)),.6,1.6);}
  return {t,az,pol,r};}
function applyView(){cam.position.copy(view.t).addScaledVector(dirOf(view.az,view.pol),view.r);cam.lookAt(view.t);cam.updateMatrixWorld();}
let curView='all';
const LOW=['home','homegw','edge','master'];
function goCam(name,fast){if(!VIEWS[name])return;curView=name;manual=false;const low=LOW.includes(name);netLabel.hidden=low;netFill.visible=!low;if(name==='link')netLabel.pos.set(1.5,5.6,7.9);else netLabel.pos.set(-13,5.6,2);labels.forEach(L=>{if(L.kind==='zone'&&L.pos.y>9)L.hidden=low;});const b=fitView(name);if(fast||calm){view.t.copy(b.t);view.az=b.az;view.pol=b.pol;view.r=b.r;camTw=null;applyView();return;}
  camTw={a:{t:view.t.clone(),az:view.az,pol:view.pol,r:view.r},b,u:0,d:1.4/Math.max(1,Math.sqrt(speed))};}
function tickCam(dt){if(camTw){camTw.u=Math.min(1,camTw.u+dt/camTw.d);const e=ease(camTw.u),a=camTw.a,b=camTw.b;
  view.t.lerpVectors(a.t,b.t,e);view.az=a.az+(b.az-a.az)*e;view.pol=a.pol+(b.pol-a.pol)*e;view.r=a.r+(b.r-a.r)*e;if(camTw.u>=1)camTw=null;}applyView();}
function setFollow(v){follow=v;$('#follow').classList.toggle('on',v);$('#follow').textContent=v?'镜头跟随':'自由视角';}
const ptr=new Map();let pinch=0;
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey});pinch=0;cv.setPointerCapture(e.pointerId);cv.classList.add('drag');});
const drop=e=>{ptr.delete(e.pointerId);pinch=0;if(!ptr.size)cv.classList.remove('drag');};
cv.addEventListener('pointerup',drop);cv.addEventListener('pointercancel',drop);
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p){hover(e);return;}const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(!dx&&!dy)return;
  camTw=null;manual=true;if(follow)setFollow(false);const two=ptr.size>1;
  if(two){const q=[...ptr.values()],d=Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y);if(pinch)view.r=clamp(view.r*pinch/d,7,140);pinch=d;}
  if(p.pan||two){const k=view.r*.0011*(two?.5:1);view.t.x-=dx*k*Math.cos(view.az);view.t.z+=dx*k*Math.sin(view.az);view.t.y+=dy*k;}
  else{view.az-=dx*.005;view.pol=clamp(view.pol-dy*.005,.12,1.5);}});
cv.addEventListener('wheel',e=>{e.preventDefault();camTw=null;manual=true;if(follow)setFollow(false);view.r=clamp(view.r*Math.exp(e.deltaY*.0012),7,140);},{passive:false});
cv.addEventListener('pointerleave',()=>setHover(null));
const ray=new T.Raycaster(),mouse=new T.Vector2(),tipEl=$('#tip');let hoverN=null;
function setHover(n){if(hoverN===n)return;if(hoverN)hoverN.hover=false;hoverN=n;tipEl.style.display=n?'block':'none';if(n)n.hover=true;}
function tipHtml(n){const L=n.light;return '<b>'+n.name+'</b><em>'+ZN[n.zone]+(n.sub?'，'+n.sub:'')+'</em>'+(L?'<p>'+(L.b<.5?'关闭':'感知亮度 '+Math.round(L.b)+'%，约 '+(toLin(L.b)*100).toFixed(L.b<30?1:0)+'% 光输出，'+Math.round(L.k)+'K')+'</p>':n.desc?'<p>'+n.desc+'</p>':'');}
function hover(e){const r=cv.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,cam);
  const h=ray.intersectObjects(pick,false).find(q=>{const o=q.object.userData.node.obj;return !o||o.visible;});setHover(h?h.object.userData.node:null);
  if(hoverN){tipEl.innerHTML=tipHtml(hoverN);const x=e.clientX-r.left,y=e.clientY-r.top;tipEl.style.left=Math.min(x+14,r.width-300)+'px';tipEl.style.top=Math.min(y+14,r.height-110)+'px';}}

// ---------- engine
let scn='main',idx=0,st=0,playing=true,speed=1,queue=[];
function clearTransients(){packets.forEach(killPacket);packets=[];trans.forEach(rmLabel);trans=[];clockRun=null;
  for(const k in marks){rmLabel(marks[k]);delete marks[k];}for(const k in bubbles){rmLabel(bubbles[k]);delete bubbles[k];}
  rmLabel(gateNote);gateNote=null;GATES.forEach((g,i)=>setGate(i,'idle'));for(const id in N){N[id].touch=false;N[id].flash=0;}}
function setObj(id,on){N[id].obj.visible=on;}
function resetState(){const init=SC[scn].init;for(const id in LT){const a=init.lights[id]||[0,3000];setLight(LT[id],a[0],a[1],0);}
  for(const id in badges)setBadge(id,null);SC[scn].hud.forEach(k=>hudSet(k[0],'—'));setLink(true);setGw(true);setSky(0,0);setObj('guest',!!init.guest);setObj('user',!init.night);setObj('user_bed',!!init.night);}
function fire(e,instant){switch(e.ty){
  case 'light':e.ids.forEach(id=>setLight(LT[id],e.b,e.k,instant?0:e.ms||0));break;
  case 'sun':e.ids.forEach(id=>{const L=LT[id];if(instant){const s=sunrise(e.x1);setLight(L,s[0],s[1],0);}else L.tw={sun:1,x0:e.x0,x1:e.x1,t:0,d:e.ms/1000,tk:sunrise(e.x1)[1]};});break;
  case 'badge':setBadge(e.id,e.text);break;
  case 'hud':for(const k in e.o)hudSet(k,e.o[k]);break;
  case 'link':setLink(e.up);break;
  case 'gw':setGw(e.up);break;
  case 'vis':setObj(e.id,e.on);break;
  case 'sky':setSky(e.v,instant?0:e.ms||0);break;
  case 'flow':if(!instant)spawn(e);break;
  case 'gate':if(!instant)setGate(e.i,e.r,e.note);break;
  case 'mark':if(!instant)addMark(e);break;
  case 'bubble':if(!instant)addBubble(e);break;
  case 'pulse':if(!instant)touch(e.id);break;
  case 'clock':if(!instant){clockRun=null;setClock(e.t);}break;
  case 'run':if(!instant)clockRun={a:toSec(e.from),b:toSec(e.to),day:e.to.split(' ')[0],note:e.note,u:0,d:e.ms/1000};break;
  case 'cam':if(!instant&&follow)goCam(e.v);break;}}
function goto(i,opt){const steps=SC[scn].steps;idx=clamp(i,0,steps.length-1);clearTransients();resetState();
  for(let j=0;j<idx;j++)steps[j].ev.slice().sort((a,b)=>a.at-b.at).forEach(e=>{if(STATE[e.ty])fire(e,true);});
  const s=steps[idx];st=0;queue=s.ev.slice().sort((a,b)=>a.at-b.at);setClock(s.t);
  if(follow&&s.cam)goCam(s.cam,opt&&opt.fast);renderPanel();
  try{history.replaceState(null,'','#'+scn+'/'+(idx+1));}catch(e){}}
function setScenario(k,opt){scn=k;document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.k===k);b.setAttribute('aria-pressed',b.dataset.k===k);});hudVals={};buildHud();buildList();goto(opt&&opt.step||0,opt);setPlaying(true);}
const atEnd=()=>{const s=SC[scn].steps;return idx===s.length-1&&st>=s[idx].dur+s[idx].hold;};
function setPlaying(v){playing=v;$('#play').textContent=v?'暂停':(atEnd()?'重播':'播放');}
function tickEngine(dt){const s=SC[scn].steps[idx];if(playing){st+=dt*speed;
    while(queue.length&&queue[0].at<=st)fire(queue.shift(),false);
    if(st>=s.dur+s.hold){if(idx<SC[scn].steps.length-1){goto(idx+1);return;}setPlaying(false);}}
  segEls.forEach((el,i)=>{el.classList.toggle('done',i<idx);el.firstChild.firstChild.style.width=i===idx?clamp(st/(s.dur+s.hold),0,1)*100+'%':'';});tickPanel();}

// ---------- panel
const DOC='全屋智能照明Agent设计-v2.html';
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;');}
const JN=['去重','剩余有效期','cloud_seq','前置条件','租约'];
function judgeHtml(j){return '<h4>网关的五步判定</h4><div class="judge">'+j.r.map((r,i)=>'<div class="'+r+'"><i>'+(r==='p'?'✓':r==='x'?'■':'·')+'</i><span>'+(i+1)+' '+JN[i]+'</span><em>'+(j.t[i]||(r==='n'?'不再判断':''))+'</em></div>').join('')+'<p class="'+(j.bad?'bad':'')+'">结果：'+j.end+'</p></div>';}
const LAT=[['得到文本和声纹结果',100],['上行网络',50],['组装上下文',60],['路由和小模型',120],['校验和编译',20],['下行网络',50],['网关判定和无线多跳',120]];
function latHtml(n){const sum=LAT.slice(0,n).reduce((a,b)=>a+b[1],0);return '<div class="lat"><div class="b">'+LAT.map((l,i)=>'<i class="'+(i<n-1?'d':i===n-1?'c':'')+'" style="flex:'+l[1]+'" title="'+l[0]+' '+l[1]+' 毫秒"></i>').join('')+'</div><div class="l"><span><b>'+LAT[n-1][0]+'</b>，'+LAT[n-1][1]+' 毫秒</span><span>预算累计 '+sum+' / 520</span></div></div>';}
const X=p=>8+p*3.24,YY=b=>92-b*1.12;
function sunHtml(){let a='',b='';const bEnd=toLin(70),inv=y=>y>8/903.3?116*Math.cbrt(y)-16:903.3*y;for(let i=0;i<=50;i++){const x=i/50;a+=(i?'L':'M')+X(x*100).toFixed(1)+','+YY(Math.max(1,70*x)).toFixed(1);b+=(i?'L':'M')+X(x*100).toFixed(1)+','+YY(inv(bEnd*x)).toFixed(1);}
  return '<h4>主卧主灯的感知亮度，06:40 到 07:00</h4><div class="sunc"><svg viewBox="0 0 340 112" role="img" aria-label="感知亮度随时间线性上升"><line x1="8" x2="332" y1="92" y2="92" stroke="#2a3a57"/><path d="'+b+'" fill="none" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4 4"/><path d="'+a+'" fill="none" stroke="#fbbf24" stroke-width="2"/><circle id="sunDot" r="5" cx="8" cy="92" fill="#fff" stroke="#fbbf24" stroke-width="2"/><text x="8" y="107" fill="#93a4bd" font-size="10">06:40</text><text x="332" y="107" fill="#93a4bd" font-size="10" text-anchor="end">07:00</text><text x="70" y="22" fill="#93a4bd" font-size="10">虚线：光输出线性上升</text></svg><div class="n"><span id="sunB"></span><span id="sunY"></span><span id="sunK"></span></div></div>';}
function tickPanel(){const d=$('#sunDot');if(!d)return;const L=LT.L_mb_main,x=clamp(L.b/70,0,1);d.setAttribute('cx',X(x*100));d.setAttribute('cy',YY(L.b));$('#sunB').textContent='感知亮度 '+L.b.toFixed(L.b<10?1:0)+'%';$('#sunY').textContent='光输出 '+(toLin(L.b)*100).toFixed(1)+'%';$('#sunK').textContent=L.b>0?Math.round(L.k)+'K':'关闭';}
function renderPanel(){const sc=SC[scn],s=sc.steps[idx];$('#p-scn').textContent=sc.name;$('#p-idx').textContent=(idx+1)+' / '+sc.steps.length;
  $('#p-title').textContent=s.title;$('#p-desc').innerHTML=s.desc;
  const a=$('#p-sec');a.href=DOC+'#'+encodeURIComponent(SEC[s.sec]);a.textContent='详细设计 '+s.sec+' 节';
  $('#p-extra').innerHTML=(s.lat?latHtml(s.lat):'')+(s.who?'<div class="who">'+s.who.map(w=>'<div class="'+w[0]+'"><b>'+w[1]+'</b>'+w[2]+'</div>').join('')+'</div>':'')+(s.judge?judgeHtml(s.judge):'')+(s.chart?sunHtml():'')+(s.key?'<div class="call key"><b>设计要点</b>'+s.key+'</div>':'')+(s.v1?'<div class="call v1"><b>和 v1 的区别</b>'+s.v1+'</div>':'')+(s.code?'<h4>这一步的数据</h4><pre>'+esc(s.code)+'</pre>':'');
  document.querySelectorAll('#p-list li').forEach((li,i)=>{li.className=i<idx?'done':i===idx?'cur':'';});
  $('#p-body').scrollTop=0;tickPanel();}
let segEls=[];
function onKeyClick(el,fn){el.addEventListener('click',fn);el.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopPropagation();fn();}});}
function buildList(){const steps=SC[scn].steps;$('#p-list').innerHTML=steps.map(s=>'<li tabindex="0"><span>'+s.title+'</span>'+(s.off?'<em>'+s.off+'</em>':'')+'</li>').join('');
  document.querySelectorAll('#p-list li').forEach((li,i)=>onKeyClick(li,()=>{goto(i);setPlaying(true);}));
  $('#segs').innerHTML=steps.map((s,i)=>'<button class="seg" tabindex="-1" title="'+(i+1)+' '+s.title+'"><u><i></i></u></button>').join('');
  segEls=[...document.querySelectorAll('#segs .seg')];segEls.forEach((el,i)=>el.addEventListener('click',()=>{goto(i);setPlaying(true);el.blur();}));}
$('#tabs').innerHTML=SCK.map((k,i)=>'<button data-k="'+k+'"><b>'+(i+1)+'</b>'+SC[k].tab+'</button>').join('');
document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',()=>{setScenario(b.dataset.k);b.blur();}));
$('#legend').innerHTML=Object.keys(KN).map(k=>'<span><i style="color:'+K[k]+'"></i>'+KN[k]+'</span>').join('');
$('#views').innerHTML=[['all','全景'],['cloud','云端'],['guard','安全控制'],['exec','指令执行'],['link','云到家'],['edge','网关'],['home','家庭']].map(v=>'<button data-v="'+v[0]+'">'+v[1]+'</button>').join('');
document.querySelectorAll('#views button').forEach(b=>b.addEventListener('click',()=>{setFollow(false);goCam(b.dataset.v);b.blur();}));
function togglePlay(){if(!playing&&atEnd())goto(0),setPlaying(true);else setPlaying(!playing);}
function step(d){const n=idx+d;if(n<0||n>=SC[scn].steps.length)return;goto(n);setPlaying(true);}
$('#play').addEventListener('click',togglePlay);$('#prev').addEventListener('click',()=>step(-1));$('#next').addEventListener('click',()=>step(1));
const SPEEDS=[.5,1,2,4,8];function setSpeed(i){speed=SPEEDS[i];$('#speed').textContent=speed+'×';$('#speed').classList.toggle('on',speed!==1);}
$('#speed').addEventListener('click',()=>setSpeed((SPEEDS.indexOf(speed)+1)%SPEEDS.length));
$('#follow').addEventListener('click',()=>{setFollow(!follow);if(follow)goCam(SC[scn].steps[idx].cam);});
const LM=['auto','all','off'],LMN={auto:'自动',all:'全部',off:'关闭'};
$('#lbl').addEventListener('click',()=>{labelMode=LM[(LM.indexOf(labelMode)+1)%3];$('#lbl').textContent='标签：'+LMN[labelMode];});
window.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePlay();}else if(e.code==='ArrowRight')step(1);else if(e.code==='ArrowLeft')step(-1);
  else if(e.key==='+'||e.key==='=')setSpeed(Math.min(SPEEDS.length-1,SPEEDS.indexOf(speed)+1));else if(e.key==='-')setSpeed(Math.max(0,SPEEDS.indexOf(speed)-1));
  else if(/^Digit[1-9]$/.test(e.code)&&SCK[+e.code.slice(5)-1])setScenario(SCK[+e.code.slice(5)-1]);});

// ---------- loop
function resize(){SW=stage.clientWidth;SH=stage.clientHeight;renderer.setSize(SW,SH,false);cam.aspect=SW/SH;cam.updateProjectionMatrix();measureReserved();if(!manual)goCam(curView,true);}
window.addEventListener('resize',resize);
let last=performance.now();
function advance(dt,real){tickEngine(dt);const sd=playing?dt*speed:0;tickLights(sd);tickClock(sd);
  if(skyTw){skyTw.u=Math.min(1,skyTw.u+sd/skyTw.d);S.sky=skyTw.f+(skyTw.t-skyTw.f)*skyTw.u;if(skyTw.u>=1)skyTw=null;drawSky();}
  tickPackets();tickRings(dt);tickCam(dt);
  for(const id in N){const n=N[id];if(n.flash>0)n.flash=Math.max(0,n.flash-dt*1.6);if(n.mat)n.mat.emissiveIntensity=n.baseEi+(n.touch&&!n.dead?.22:0)+n.flash*.8+(n.hover?.3:0);}
  updateLabels(real||dt);}
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;advance(dt);renderer.render(scene,cam);requestAnimationFrame(frame);}
function fromHash(){const m=/^#(\w+)(?:\/(\d+))?$/.exec(location.hash);return m&&SC[m[1]]?{k:m[1],step:(+m[2]||1)-1}:null;}
const h0=fromHash();setScenario(h0?h0.k:'main',{fast:true,step:h0?h0.step:0});resize();
window.addEventListener('hashchange',()=>{const h=fromHash();if(h&&(h.k!==scn||h.step!==idx))setScenario(h.k,{step:h.step});});
window.__viz={errors,goto,setScenario,setPlaying,SC,LT,cam:n=>goCam(n,true),get state(){return {speed,scn,idx,st,playing,packets:packets.length,labels:labels.length,clock:S.clock,hud:Object.assign({},hudVals)};},
  // 供自动检查使用：把当前步骤推进 t 秒后停住
  seek(t){const p=playing;playing=true;const end=st+t;while(st<end-1e-6&&idx>=0){const i=idx;advance(Math.min(.05,end-st));if(i!==idx)break;if(!playing)break;}playing=p&&playing;for(let i=0;i<20;i++)updateLabels(.1);renderer.render(scene,cam);}};
requestAnimationFrame(frame);
})();

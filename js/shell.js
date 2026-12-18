(function(){
/* 匣中 · 终端外壳交互层（外观设置 / 音效特效 / 头像框 / 音乐） */
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>[...(r||document).querySelectorAll(s)];
function toast(msg,tone){ if(window.__uiToast) window.__uiToast(msg,tone); }
/* ── 交反馈：合成音效 + 点击特效（离线可用） ── */
const FX_STYLES=[['shard','棱片爆散','SHARD BURST'],['slash','交叉斩痕','CROSS SLASH'],
 ['pixel','像素跳格','PIXEL STEP'],['glyph','符文上浮','GLYPH DRIFT'],
 ['gold','星金涟漪','GOLD RIPPLE'],['ice','冰晶星环','ICE HALO'],
 ['rainbow','虹彩流光','RAINBOW'],['thunder','雷纹脉冲','THUNDER']];
const FX_CIRCLE=['gold','ice','rainbow','thunder'];
const SND_PACKS=[['crystal','水晶清脆','CRYSTAL'],['soft','柔和轻响','SOFT'],
 ['pulse','电子脉冲','PULSE'],['bell','金属铃音','BELL']];
const SND_CFG={crystal:{mult:1,dur:1,type:'sine'},soft:{mult:.62,dur:1.5,type:'sine'},
 pulse:{mult:1.12,dur:.78,type:'triangle'},bell:{mult:1,dur:1.5,type:'sine'}};
const SND={on:true,vol:.5,pack:'crystal'}, TAPFX={tap:true,style:'shard',scale:1};
try{Object.assign(SND,JSON.parse(localStorage.getItem('miao_snd')||'{}'));}catch(e){}
try{Object.assign(TAPFX,JSON.parse(localStorage.getItem('miao_fx')||'{}'));}catch(e){}
if(!SND_CFG[SND.pack])SND.pack='crystal';
if(!FX_STYLES.some(x=>x[0]===TAPFX.style))TAPFX.style='shard';
const saveSnd=()=>{try{localStorage.setItem('miao_snd',JSON.stringify(SND));}catch(e){}};
const saveFx=()=>{try{localStorage.setItem('miao_fx',JSON.stringify(TAPFX));}catch(e){}};
const REDUCE=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return null;}}
 if(AC.state==='suspended')AC.resume();return AC;}
function tone(f1,f2,dur,type,vol,delay){
 const c=ac();if(!c)return;
 const C=SND_CFG[SND.pack]||SND_CFG.crystal;
 f1*=C.mult;f2*=C.mult;dur*=C.dur;type=C.type;
 const t=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();
 o.type=type;o.frequency.setValueAtTime(Math.max(40,f1),t);
 if(f2&&f2!==f1)o.frequency.exponentialRampToValueAtTime(Math.max(40,f2),t+dur);
 g.gain.setValueAtTime(.0001,t);
 g.gain.linearRampToValueAtTime(Math.max(.0001,(vol||.4)*SND.vol*.2),t+.008);
 g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+dur+.03);
 if(SND.pack==='bell'){const o2=c.createOscillator(),g2=c.createGain();
  o2.type='sine';o2.frequency.setValueAtTime(Math.max(40,f1*2.02),t);
  g2.gain.setValueAtTime(.0001,t);
  g2.gain.linearRampToValueAtTime(Math.max(.0001,(vol||.4)*SND.vol*.07),t+.006);
  g2.gain.exponentialRampToValueAtTime(.0001,t+dur*1.2);
  o2.connect(g2);g2.connect(c.destination);o2.start(t);o2.stop(t+dur*1.2+.03);}}
function sfx(k){if(!SND.on)return;
 switch(k){
  case 'tap':tone(1180,1560,.055,'sine',.3);break;
  case 'confirm':tone(740,740,.09,'sine',.4);tone(1110,1110,.13,'sine',.32,.07);break;
  case 'switch':tone(520,880,.12,'triangle',.3);break;
  case 'open':tone(660,660,.1,'sine',.28);tone(990,990,.16,'sine',.24,.06);break;
  case 'close':tone(880,520,.12,'sine',.26);break;
  case 'rank':tone(880,1320,.11,'triangle',.3);tone(1320,1760,.12,'sine',.2,.07);break;
  case 'error':tone(240,180,.16,'sine',.28);break;
 }}
function tapFx(x,y){
 if(!TAPFX.tap||REDUCE)return;
 const d=document.createElement('div');d.className='tapfx'+(FX_CIRCLE.includes(TAPFX.style)?' circle':'');
 d.dataset.s=TAPFX.style;
 d.style.left=x+'px';d.style.top=y+'px';d.style.setProperty('--fxScale',TAPFX.scale);
 let h='<i class="core"></i>';
 const S=TAPFX.style,R=(a,b)=>a+Math.random()*(b-a);
 if(FX_CIRCLE.includes(S)){
  h+='<i class="hh"></i><i class="rr"></i><i class="rr2"></i><i class="cc"></i>';
  for(let i=0;i<6;i++){const a=Math.PI*2*i/6+R(-.25,.25),r=R(22,40);
   h+=`<i class="spk" style="--dx:${(Math.cos(a)*r).toFixed(1)}px;--dy:${(Math.sin(a)*r).toFixed(1)}px;animation-delay:${R(0,.07).toFixed(2)}s"></i>`;}
 }else if(S==='shard'){
  for(let i=0;i<11;i++){const a=R(0,Math.PI*2),r=R(28,76);
   h+=`<i class="shard" style="--rot:${(a*180/Math.PI+90).toFixed(0)}deg;--dx:${(Math.cos(a)*r).toFixed(1)}px;--dy:${(Math.sin(a)*r).toFixed(1)}px;animation-delay:${R(0,.07).toFixed(2)}s"></i>`;}
 }else if(S==='slash'){
  [-48,24,96].forEach((deg,i)=>{h+=`<i class="slash" style="--rot:${deg}deg;animation-delay:${(i*.045).toFixed(2)}s"></i>`;});
  for(let i=0;i<8;i++){const a=Math.PI*2*i/8+R(-.2,.2),r=R(20,46);
   h+=`<i class="chip" style="--dx:${(Math.cos(a)*r).toFixed(1)}px;--dy:${(Math.sin(a)*r).toFixed(1)}px;animation-delay:${R(.06,.16).toFixed(2)}s"></i>`;}
 }else if(S==='pixel'){
  for(let i=0;i<16;i++){const a=R(0,Math.PI*2),r=R(24,72);
   const dx=Math.round(Math.cos(a)*r/6)*6,dy=Math.round(Math.sin(a)*r/6)*6;
   h+=`<i class="px" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${R(0,.1).toFixed(2)}s"></i>`;}
 }else{
  const gl=['✦','✧','◆','⌁','❖','⋆'];
  for(let i=0;i<7;i++){const a=-Math.PI/2+R(-1.15,1.15),r=R(34,72);
   h+=`<b class="gl" style="--dx:${(Math.cos(a)*r).toFixed(1)}px;--dy:${(Math.sin(a)*r-14).toFixed(1)}px;animation-delay:${R(0,.14).toFixed(2)}s">${gl[i%gl.length]}</b>`;}
 }
 d.innerHTML=h;document.body.appendChild(d);setTimeout(()=>d.remove(),1000);}
let lastTap=0;
document.addEventListener('pointerdown',e=>{
 tapFx(e.clientX,e.clientY);
 const n=Date.now();if(n-lastTap>80){sfx('tap');lastTap=n;}
},true);

/* ── 动态壁纸 / 随机 API 壁纸 / 外观设置 ── */
const API={auto:'https://t.alcy.cc/ysz',pc:'https://t.alcy.cc/ys',mob:'https://t.alcy.cc/ysmp',
  anime:'https://t.alcy.cc/ycy',moe:'https://t.alcy.cc/moez'};
/* 星铁源按官方文档参数调用：like.Firefly 只认 type=image|url|json 与 limit=all|safe|normal|r16|r17
   综合随机图库，不区分角色；要求「不带 referer 或 referer=https://qq.com」，故 img 设 no-referrer */
const FF='https://img.likefirefly.com/like.Firefly';
const FF_BAK='https://img.流萤.love/like.Firefly';
const SR_EPS=[{id:'all',nm:'综合随机',url:FF+'?type=image&limit=safe'}];
const ENDPOINTS=[{id:'auto',nm:'原神自适应'},{id:'pc',nm:'原神横图'},{id:'mob',nm:'原神竖图'},
  {id:'anime',nm:'二次元'},{id:'moe',nm:'萌系'}];
const SOURCES={
 randGs:{nm:'原神随机壁纸',host:'栗次元 API',link:'https://t.alcy.cc/',eps:ENDPOINTS},
 randSr:{nm:'星铁随机壁纸',host:'like.Firefly 综合图库',link:'https://img.likefirefly.com/api.html',eps:SR_EPS}
};
const FX=[
 {id:'aurora',nm:'星海极光',pv:'pv-aurora'},
 {id:'stars',nm:'星尘流转',pv:'pv-stars'},
 {id:'sakura',nm:'雷樱吹雪',pv:'pv-sakura'},
 {id:'rings',nm:'星轨脉冲',pv:'pv-rings'},
 {id:'waves',nm:'元素波纹',pv:'pv-waves'},
 {id:'crystal',nm:'元素晶蝶',pv:'pv-crystal'}
];
const WALL={
 aurora:'radial-gradient(80% 70% at 18% 12%,rgba(96,84,200,.42),transparent 65%),radial-gradient(70% 60% at 88% 74%,rgba(64,168,190,.28),transparent 68%),linear-gradient(160deg,#0d1030,#181238 55%,#0b1626)',
 stars:'radial-gradient(70% 60% at 72% 18%,rgba(120,110,220,.3),transparent 68%),linear-gradient(170deg,#080b1c,#141a38 60%,#0a0d20)',
 sakura:'radial-gradient(75% 65% at 22% 78%,rgba(214,102,166,.3),transparent 66%),linear-gradient(155deg,#160d24,#2a1636 55%,#100b1c)',
 rings:'radial-gradient(60% 60% at 50% 48%,rgba(126,108,220,.26),transparent 70%),linear-gradient(165deg,#0a0c20,#10152e 60%,#090a18)',
 waves:'radial-gradient(70% 60% at 76% 62%,rgba(86,170,220,.28),transparent 68%),linear-gradient(160deg,#08131f,#0d2033 55%,#0a101e)',
 crystal:'radial-gradient(70% 65% at 24% 24%,rgba(168,132,232,.3),transparent 66%),linear-gradient(155deg,#100c26,#1d1740 55%,#0a1224)'
};
const LS='miao_appearance_v3';
let AP={theme:'randGs',endpoint:'auto',rot:0,fxOn:true,veil:62,blur:0};
try{
 const old=JSON.parse(localStorage.getItem('miao_appearance_v2')||'null');
 Object.assign(AP,JSON.parse(localStorage.getItem(LS)||'{}'));
 if(old&&!localStorage.getItem(LS)){AP=Object.assign(AP,old,{theme:old.theme==='random'?'randGs':old.theme});}
}catch(e){}
if(AP.theme!=='randGs'&&AP.theme!=='randSr'&&!FX.some(f=>f.id===AP.theme))AP.theme='randGs';
const saveAP=()=>{try{localStorage.setItem(LS,JSON.stringify(AP));}catch(e){}};
const isRandom=()=>AP.theme==='randGs'||AP.theme==='randSr';
const src=()=>SOURCES[AP.theme]||SOURCES.randGs;
const isMobile=()=>window.innerWidth<760;
const bgArt=()=>$('#bgArt');
let apiVer=Date.now(),lastM=isMobile(),loadToken=0,imgIdx=0,rotTimer=null,rotCount={randGs:0,randSr:0};
function setStatus(html){$('#setStatus').innerHTML=html;}
function clearImgs(){bgArt().classList.remove('has-img');
 document.querySelectorAll('.bg-img').forEach(i=>i.classList.remove('show'));}
/* 固定动态壁纸 */
function paintFx(kind){
 const fx=$('#fxLayer');fx.className='fx';fx.innerHTML='';
 const wall=$('#bgWall');
 bgArt().classList.toggle('wall-on',!!kind);
 wall.style.background=WALL[kind]||'';
 if(!kind)return;
 fx.classList.add('fx-'+kind);
 if(kind==='aurora')fx.innerHTML='<i class="ab ab1"></i><i class="ab ab2"></i><i class="ab ab3"></i>';
 if(kind==='rings')fx.innerHTML='<i class="rr"></i><i class="rr"></i><i class="rr"></i>';
 if(kind==='waves')fx.innerHTML=Array.from({length:5},(_,i)=>`<i class="wv" style="animation-delay:${i*1.4}s"></i>`).join('');
 const rnd=(a,b)=>a+Math.random()*(b-a);
 const seed=(cls,n,fn)=>{for(let i=0;i<n;i++){const e=document.createElement('i');e.className=cls;
  e.style.cssText=fn(rnd);fx.appendChild(e);}};
 if(kind==='stars')seed('fx-star',52,r=>{const sz=r(1.4,3.4).toFixed(1);
  return `left:${r(0,100).toFixed(1)}%;top:${r(0,100).toFixed(1)}%;width:${sz}px;height:${sz}px;animation-duration:${r(4,10).toFixed(1)}s;animation-delay:${r(0,9).toFixed(1)}s`;});
 if(kind==='sakura')seed('fx-petal',26,r=>`left:${r(-8,92).toFixed(1)}%;top:${r(-30,10).toFixed(1)}%;width:${r(6,11).toFixed(1)}px;height:${r(6,11).toFixed(1)}px;animation-duration:${r(7,14).toFixed(1)}s;animation-delay:${r(0,12).toFixed(1)}s`);
 if(kind==='crystal')seed('cr',18,r=>`left:${r(2,94).toFixed(1)}%;top:${r(12,92).toFixed(1)}%;width:${r(6,11).toFixed(1)}px;height:${r(6,11).toFixed(1)}px;animation-duration:${r(9,17).toFixed(1)}s;animation-delay:${r(0,15).toFixed(1)}s`);
}
function fallbackFx(){
 clearImgs();paintFx('stars');
 setStatus('图片源暂时不可用（文档要求不携带 referer），已临时回退到「星尘流转」动态壁纸。'+(AP.rot?AP.rot+' 秒后自动重试。':'点「换一张」可重试。'));
}
function updateApiTag(){
 document.querySelectorAll('.api-tag').forEach(el=>{
  const k=el.dataset.tag;
  el.textContent=AP.rot?`每 ${AP.rot} 秒换一张 · 已换 ${rotCount[k]||0} 张`:'自动轮换已关闭';});
}
/* 源地址：原神按端点，星铁单端点 */
/* 源地址：按端点构造，缓存破坏参数失败时自动退回纯净 URL */
function sourceUrls(){
 const s=src(), ep=s.eps.find(e=>e.id===AP.endpoint)||s.eps[0];
 const base=ep.url||API[ep.id];
 const q=base.includes('?')?'&':'?';
 const bust=q+'_t='+apiVer+'&_r='+Math.random().toString(36).slice(2,8);
 const list=[base+bust,base];
 if(AP.theme==='randSr')list.push(FF_BAK+'?type=image&limit=safe'+bust);
 return [...new Set(list)];
}
/* 随机 API 壁纸 */
function loadApi(bump){
 if(bump)apiVer=Date.now();
 const token=++loadToken, s=src(), list=sourceUrls();
 const ep=s.eps.find(e=>e.id===AP.endpoint)||s.eps[0];
 const label=' · '+ep.nm;
 setStatus('图片源：<a href="'+s.link+'" target="_blank" rel="noopener">'+s.host+'</a>'+label+' · 载入中…');
 (function attempt(i){
  if(token!==loadToken)return;
  if(i>=list.length){fallbackFx();scheduleRotate();return;}
  const pre=new Image();pre.referrerPolicy='no-referrer';
  pre.onload=()=>{if(token!==loadToken)return;
   const u=list[i], imgs=document.querySelectorAll('.bg-img'), nx=imgs[1-imgIdx], cur=imgs[imgIdx];
   nx.src=u;nx.classList.add('show');cur.classList.remove('show');imgIdx=1-imgIdx;
   bgArt().classList.add('has-img');paintFx(null);
   rotCount[AP.theme]=(rotCount[AP.theme]||0)+1;updateApiTag();
   setStatus('图片源：<a href="'+s.link+'" target="_blank" rel="noopener">'+s.host+'</a>'+label+
    ' · 第 '+rotCount[AP.theme]+' 张 · '+(AP.rot?AP.rot+' 秒后自动更换':'自动轮换已关闭')+'。');
   scheduleRotate();};
  pre.onerror=()=>attempt(i+1);
  pre.src=list[i];
 })(0);
}
function stopRotate(){clearTimeout(rotTimer);rotTimer=null;}
function scheduleRotate(){stopRotate();
 if(!isRandom()||!AP.rot)return;
 rotTimer=setTimeout(()=>{if(isRandom()&&AP.rot)loadApi(true);},AP.rot*1000);}
/* 选择 UI */
function renderSw(){
 $('#fxGrid').innerHTML=FX.map(t=>`<div class="sw ${t.id===AP.theme?'on':''}" data-th="${t.id}">
   <div class="pv ${t.pv}"></div><span class="nm">${t.nm}</span></div>`).join('');
 document.querySelectorAll('#fxGrid .sw').forEach(el=>el.onclick=()=>applyTheme(el.dataset.th,true));
 document.querySelectorAll('.api-card').forEach(el=>{
  el.classList.toggle('on',el.dataset.src===AP.theme);
  el.onclick=()=>applyTheme(el.dataset.src,true);});
 const s=src();
 if(AP.theme==='randSr'){
  if(AP.endpoint!=='all'){AP.endpoint='all';saveAP();}
  $('#epRow').innerHTML='<span class="ep-note">综合随机图库 · 无需选择角色 · 4 万+ 张 · 备用域名自动兜底</span>';
 }else{
  if(!s.eps.some(e=>e.id===AP.endpoint)){AP.endpoint='auto';saveAP();}
  $('#epRow').innerHTML=s.eps.map(e=>`<button class="ep ${e.id===AP.endpoint?'on':''}" data-ep="${e.id}">${e.nm}</button>`).join('');
 }
 document.querySelectorAll('.ep').forEach(el=>el.onclick=()=>{
  AP.endpoint=el.dataset.ep;saveAP();renderSw();
  if(isRandom()){loadApi(true);toast('> 已切换图源');}});
 $('#rotBtns').innerHTML=[0,15,30,60].map(v=>`<button class="${AP.rot===v?'on':''}" data-r="${v}">${v?v+'s':'关'}</button>`).join('');
 document.querySelectorAll('#rotBtns button').forEach(el=>el.onclick=()=>{
  AP.rot=+el.dataset.r;saveAP();renderSw();scheduleRotate();
  toast(AP.rot?`> 每 ${AP.rot} 秒自动换`:'> 自动轮换已关闭');});
 updateApiTag();
}
function applyTheme(id,bump){
 AP.theme=id;saveAP();
 if(SOURCES[id]&&!SOURCES[id].eps.some(e=>e.id===AP.endpoint))
  AP.endpoint=SOURCES[id].eps[0].id;
 saveAP();renderSw();stopRotate();
 const f=FX.find(x=>x.id===id);
 bgArt().classList.toggle('fx-off',!AP.fxOn);
 if(f){
  clearImgs();paintFx(f.id);
  setStatus('固定动态壁纸 · '+f.nm+' · 内置特效，不依赖网络，画面固定不随机。');
 }else{paintFx(null);loadApi(bump);}
}
function applyDisplay(){
 bgArt().style.setProperty('--veil',(AP.veil/100).toFixed(2));
 bgArt().style.setProperty('--bgblur',AP.blur+'px');
 bgArt().classList.toggle('fx-off',!AP.fxOn);
 $('#veilRange').value=AP.veil;$('#blurRange').value=AP.blur;
 $('#veilV').textContent=AP.veil+'%';$('#blurV').textContent=AP.blur+'px';
 $('#fxTgl').classList.toggle('on',AP.fxOn);
 saveAP();
}
/* ── 头像
/* ── 框特效 ── */
const FRAMES=[['arc','雷弧流光','ARC GLOW'],['dial','星轨刻度','STAR DIAL'],
 ['crystal','晶蝶棱片','CRYSTAL'],['pulse','雷纹脉冲','PULSE WAVE'],
 ['aurora','极光纱幕','AURORA VEIL'],['plain','素框静默','PLAIN']];
let FRAME='arc';
try{FRAME=localStorage.getItem('miao_frame')||'arc';}catch(e){}
if(!FRAMES.some(x=>x[0]===FRAME))FRAME='arc';
function paintFrame(){
 const wrap=$('#avWrap'),fx=$('#avFx');
 wrap.dataset.frame=FRAME;let h='';
 if(FRAME==='dial'){
  h='<div class="fx-dial"></div><div class="fx-ring"></div><div class="fx-orbit slow">';
  for(let i=0;i<4;i++)h+=`<i class="fx-gem" style="--a:${i*90}deg;--r:82px;animation-delay:${(i*.4).toFixed(1)}s"></i>`;
  h+='</div>';
 }else if(FRAME==='crystal'){
  h='<div class="fx-ring"></div><div class="fx-orbit">';
  for(let i=0;i<12;i++)h+=`<i class="fx-sh" style="--a:${i*30}deg;--r:${(78+(i%3)*4)}px;animation-delay:${(i*.19).toFixed(2)}s"></i>`;
  h+='</div>';
 }else if(FRAME==='pulse'){
  h='<div class="fx-ring"></div><i class="fx-pu"></i><i class="fx-pu"></i><i class="fx-pu"></i>';
  for(let i=0;i<6;i++)h+=`<i class="fx-bolt" style="--a:${i*60}deg;--r:88px;transform:rotate(${i*60}deg) translateY(-88px);animation-delay:${(i*.22).toFixed(2)}s"></i>`;
 }else if(FRAME==='aurora'){
  h='<i class="fx-au"></i><i class="fx-au rev"></i><div class="fx-au-ring"></div>';
 }
 fx.innerHTML=h;
 try{localStorage.setItem('miao_frame',FRAME);}catch(e){}}
function syncFrame(){
 $('#frameBtns').innerHTML=FRAMES.map(([k,n,e])=>
  `<button data-k="${k}" class="${k===FRAME?'on':''}">${n}<small>${e}</small></button>`).join('');
 document.querySelectorAll('#frameBtns button').forEach(b=>b.onclick=()=>{
  FRAME=b.dataset.k;paintFrame();syncFrame();sfx('switch');
  toast('> 头像框 · '+FRAMES.find(x=>x[0]===FRAME)[1]);});}
paintFrame();
/* 设置面板 */
function syncFeedback(){
 $('#tapTgl').classList.toggle('on',TAPFX.tap);$('#sndTgl').classList.toggle('on',SND.on);
 $('#sndRange').value=Math.round(SND.vol*100);$('#sndV').textContent=Math.round(SND.vol*100)+'%';
 $('#fxScaleRange').value=Math.round(TAPFX.scale*100);$('#fxScaleV').textContent=Math.round(TAPFX.scale*100)+'%';
 $('#sndPackBtns').innerHTML=SND_PACKS.map(([k,n,e])=>
  `<button data-k="${k}" class="${k===SND.pack?'on':''}">${n}<small>${e}</small></button>`).join('');
 $('#fxStyleBtns').innerHTML=FX_STYLES.map(([k,n,e])=>
  `<button data-k="${k}" class="${k===TAPFX.style?'on':''}">${n}<small>${e}</small></button>`).join('');
 document.querySelectorAll('#sndPackBtns button').forEach(b=>b.onclick=()=>{
  SND.pack=b.dataset.k;saveSnd();syncFeedback();sfx('confirm');toast('> 音效方案 · '+SND_PACKS.find(x=>x[0]===SND.pack)[1]);});
 document.querySelectorAll('#fxStyleBtns button').forEach(b=>b.onclick=()=>{
  TAPFX.style=b.dataset.k;saveFx();syncFeedback();sfx('switch');
  toast('> 特效样式 · '+FX_STYLES.find(x=>x[0]===TAPFX.style)[1]);
  const r=$('#setPanel').getBoundingClientRect();tapFx(r.left+r.width/2,r.top+150);});}
$('#fxScaleRange').oninput=e=>{TAPFX.scale=+e.target.value/100;$('#fxScaleV').textContent=e.target.value+'%';saveFx();};
$('#fxScaleRange').onchange=()=>{sfx('tap');const r=$('#setPanel').getBoundingClientRect();tapFx(r.left+r.width/2,r.top+150);};
$('#previewFx').onclick=()=>{
 sfx('open');setTimeout(()=>sfx('confirm'),180);setTimeout(()=>sfx('rank'),360);
 const r=$('#setPanel').getBoundingClientRect();
 tapFx(r.left+r.width*.35,r.top+170);
 setTimeout(()=>tapFx(r.left+r.width*.65,r.top+210),220);};
$('#tapTgl').onclick=()=>{TAPFX.tap=!TAPFX.tap;saveFx();syncFeedback();sfx('switch');
 toast(TAPFX.tap?'点击特效已开启':'点击特效已关闭');};
$('#sndTgl').onclick=()=>{SND.on=!SND.on;saveSnd();syncFeedback();if(SND.on)sfx('open');
 toast(SND.on?'音效已开启':'音效已关闭');};
$('#sndRange').oninput=e=>{SND.vol=+e.target.value/100;$('#sndV').textContent=e.target.value+'%';saveSnd();};
$('#sndRange').onchange=()=>sfx('confirm');
syncFeedback();syncFrame();
function openSet(on){sfx(on?'open':'close');$('#setPanel').classList.toggle('on',on);$('#setMask').classList.toggle('on',on);
 $('#setBtn').classList.toggle('on',on);
 const md=$('#muDock'),mw=$('#muWin');
 if(on){mw.classList.remove('on');md.style.opacity='0';md.style.pointerEvents='none';}
 else{md.style.opacity=MU.open?'0':'1';md.style.pointerEvents=MU.open?'none':'auto';
  if(MU.open)mw.classList.add('on');}}
$('#setBtn').onclick=()=>openSet(!$('#setPanel').classList.contains('on'));
$('#setClose').onclick=()=>openSet(false);
$('#setMask').onclick=()=>openSet(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape')openSet(false);});
$('#fxTgl').onclick=()=>{AP.fxOn=!AP.fxOn;applyDisplay();toast(AP.fxOn?'动态效果已开启':'动态效果已关闭');};
$('#veilRange').oninput=e=>{AP.veil=+e.target.value;applyDisplay();};
$('#blurRange').oninput=e=>{AP.blur=+e.target.value;applyDisplay();};
$('#refreshBg').onclick=()=>{
 if(isRandom()){loadApi(true);toast('> 正在换一张');}
 else{applyTheme(AP.theme,true);toast('> 壁纸已重置');}};
$('#resetSet').onclick=()=>{
 AP={theme:'randGs',endpoint:'auto',rot:0,fxOn:true,veil:62,blur:0};
 rotCount={randGs:0,randSr:0};
 applyDisplay();applyTheme('randGs',true);toast('> 已恢复默认');};
let rz;
window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{
 const m=isMobile();if(m!==lastM){lastM=m;
  if(AP.theme==='randGs'&&AP.endpoint==='auto')loadApi(true);}
},280);}, {passive:true});
renderSw();applyDisplay();applyTheme(AP.theme,false);

/* ── 悬浮
/* ── 音乐封面 / 网易云接入 ── */
const MU_DEF={id:'',type:2,title:'',playing:false,t:0,dur:210,
 x:null,y:null,wx:null,wy:null,open:false,listOpen:false};
let MU={...MU_DEF};
try{Object.assign(MU,JSON.parse(localStorage.getItem('miao_music')||'{}'));}catch(e){}
const saveMu=()=>{try{localStorage.setItem('miao_music',JSON.stringify(MU));}catch(e){}};
/* 演示目录：单曲 ID 与歌单 ID，点击即重载对应外链组件 */
const MU_TRACKS=[
 {id:'110761',type:2,n:'曲目 01',d:'3:30'},
 {id:'5099470',type:2,n:'曲目 02',d:'4:12'},
 {id:'8266350649',type:2,n:'曲目 03',d:'3:48'},
 {id:'473007041',type:0,n:'网易云歌单',d:'—'}];
const dock=$('#muDock'),win=$('#muWin');
const fmtT=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
function muTracks(){
 const cur=MU.id?{id:MU.id,type:MU.type,n:MU.title||('曲目 '+MU.id),d:fmtT(MU.dur),cur:true}:null;
 return [...(cur?[cur]:[]),...MU_TRACKS.filter(t=>!cur||t.id!==cur.id)];}
function placeDock(){
 const w=dock.offsetWidth,h=dock.offsetHeight;
 if(MU.x==null)MU.x=innerWidth-w-16;
 if(MU.y==null)MU.y=innerHeight-h-26;
 MU.x=Math.max(0,Math.min(innerWidth-w,MU.x));
 MU.y=Math.max(0,Math.min(innerHeight-h,MU.y));
 dock.style.left=MU.x+'px';dock.style.top=MU.y+'px';
 dock.style.right='auto';dock.style.bottom='auto';}
function dragInit(el,handle,onTap,onPos){
 let sx=0,sy=0,ox=0,oy=0,drag=false,moved=false;
 handle.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,input'))return;
  drag=true;moved=false;sx=e.clientX;sy=e.clientY;
  const r=el.getBoundingClientRect();ox=r.left;oy=r.top;
  try{handle.setPointerCapture(e.pointerId);}catch(err){}
  el.classList.add('drag');});
 handle.addEventListener('pointermove',e=>{
  if(!drag)return;
  const dx=e.clientX-sx,dy=e.clientY-sy;
  if(Math.abs(dx)+Math.abs(dy)>5)moved=true;
  const w=el.offsetWidth,h=el.offsetHeight;
  el.style.left=Math.max(0,Math.min(innerWidth-w,ox+dx))+'px';
  el.style.top=Math.max(0,Math.min(innerHeight-h,oy+dy))+'px';
  el.style.right='auto';el.style.bottom='auto';});
 const end=()=>{if(!drag)return;drag=false;el.classList.remove('drag');
  const r=el.getBoundingClientRect();if(onPos)onPos(r.left,r.top);
  if(!moved&&onTap)onTap();};
 handle.addEventListener('pointerup',end);
 handle.addEventListener('pointercancel',end);}
function renderMuList(){
 const list=muTracks();
 $('#muListCount').textContent=list.length+' 首';
 $('#muRows').innerHTML=list.map((t,i)=>`<div class="mu-row ${t.id===MU.id?'on':''}" data-mu="${t.id}" data-tp="${t.type}">
   <span class="no">${String(i+1).padStart(2,'0')}</span>
   <span class="tx"><b>${t.n}</b><small>${t.type===0?'歌单':'单曲'} ID ${t.id} · music.163.com</small></span>
   <span class="dr">${t.d}</span></div>`).join('');
 document.querySelectorAll('.mu-row').forEach(el=>el.onclick=()=>{
  const t=list.find(x=>x.id===el.dataset.mu);if(!t)return;
  MU.id=t.id;MU.type=t.type;MU.t=0;MU.playing=true;MU.dur=210;
  MU.title=(t.type===0?'网易云歌单 · ':'网易云单曲 · ')+t.id;
  paintMu();loadFrame();if(MU.open)clampWin();saveMu();sfx('switch');toast('> 已切换 '+t.n);});}
function paintMu(){
 $('#muTitle').textContent=MU.title||'未接入曲目';
 $('#muArtist').textContent=MU.id?(MU.type===0?'歌单 ID '+MU.id:'单曲 ID '+MU.id+' · music.163.com'):'粘贴网易云链接开始';
 $('#muTag').textContent=MU.id?(MU.type===0?'歌单模式':'单曲模式'):'未接入';
 $('#muPlay').textContent=MU.playing?'❚❚':'▶';
 win.classList.toggle('playing',MU.playing);dock.classList.toggle('playing',MU.playing);
 $('#muFill').style.width=(MU.dur?MU.t/MU.dur*100:0).toFixed(1)+'%';
 $('#muCur').textContent=fmtT(MU.t);$('#muDur').textContent=fmtT(MU.dur);
 $('#muList').classList.toggle('on',!!MU.listOpen);
 $('#muListBtn').classList.toggle('on',!!MU.listOpen);
 renderMuList();}
function loadFrame(){
 const f=$('#muFrame');
 if(!MU.id){f.classList.remove('on');f.innerHTML='';return;}
 const h=MU.type===0?340:66;
 const src='https://music.163.com/outchain/player?type='+MU.type+'&id='+MU.id+'&auto=1&height='+h;
 f.innerHTML=`<iframe src="${src}" height="${h}" allow="autoplay" frameborder="no" title="网易云外链播放器"></iframe>`;
 f.classList.add('on');
 $('#muTip').textContent=MU.type===0
  ?'已接入网易云歌单组件 · 点「☰」可打开目录，空白时点「↗」'
  :'已接入网易云单曲组件 · 点「☰」可打开目录，进度为本地演示';}
function clampWin(){
 const w=win.offsetWidth,h=win.offsetHeight;
 MU.wx=Math.max(8,Math.min(innerWidth-w-8,MU.wx==null?8:MU.wx));
 MU.wy=Math.max(8,Math.min(innerHeight-h-8,MU.wy==null?8:MU.wy));
 win.style.left=MU.wx+'px';win.style.top=MU.wy+'px';
 win.style.right='auto';win.style.bottom='auto';}
function toggleWin(force,quiet){
 MU.open=force===undefined?!MU.open:force;
 if(MU.open){
  const w=win.offsetWidth,h=win.offsetHeight;
  let x=MU.wx,y=MU.wy;
  if(x==null){x=MU.x-w-14;if(x<8)x=MU.x+dock.offsetWidth+14;
   if(x+w>innerWidth-8)x=Math.max(8,innerWidth-w-8);}
  if(y==null)y=MU.y;
  x=Math.max(8,Math.min(innerWidth-w-8,x));
  y=Math.max(8,Math.min(innerHeight-h-8,y));
  MU.wx=x;MU.wy=y;
  win.style.left=x+'px';win.style.top=y+'px';win.style.right='auto';win.style.bottom='auto';
  if(!quiet)sfx('open');
  if(MU.id)loadFrame();
  clampWin();
 }else if(!quiet)sfx('close');
 win.classList.toggle('on',MU.open);
 dock.style.opacity=MU.open?'0':'1';dock.style.pointerEvents=MU.open?'none':'auto';
 saveMu();}
function parseMu(v){
 v=String(v||'').trim();
 const isList=/\/playlist|\/album|type=0|歌单/.test(v);
 let m=v.match(/[?&#/]id[=/](\d+)/)||v.match(/[?&]id=(\d+)/);
 const id=m?m[1]:(/^\d+$/.test(v)?v:'');
 return {id,type:isList?0:2};}
function stepMu(d){
 const list=muTracks(),i=Math.max(0,list.findIndex(t=>t.id===MU.id));
 const t=list[(i+d+list.length)%list.length];
 MU.id=t.id;MU.type=t.type;MU.t=0;MU.playing=true;MU.dur=210;
 MU.title=(t.type===0?'网易云歌单 · ':'网易云单曲 · ')+t.id;
 paintMu();loadFrame();if(MU.open)clampWin();saveMu();sfx('switch');toast('> 已切至 '+t.n);}
function toggleMuList(){
 MU.listOpen=!MU.listOpen;
 $('#muList').classList.toggle('on',MU.listOpen);
 $('#muListBtn').classList.toggle('on',MU.listOpen);
 if(MU.open)clampWin();saveMu();sfx(MU.listOpen?'open':'close');
 toast(MU.listOpen?'> 目录已展开':'> 目录已收起');}
dragInit(dock,dock,()=>toggleWin(),(x,y)=>{MU.x=x;MU.y=y;saveMu();});
dragInit(win,$('#muHead'),null,(x,y)=>{MU.wx=x;MU.wy=y;saveMu();});
$('#muClose').onclick=()=>toggleWin(false);
$('#muListBtn').onclick=toggleMuList;
$('#muListExt').onclick=()=>{
 const u=MU.id&&MU.type===0?'https://music.163.com/#/playlist?id='+MU.id
  :'https://music.163.com/#/discover/playlist';
 window.open(u,'_blank','noopener');sfx('open');};
$('#muBind').onclick=()=>{
 const r=parseMu($('#muId').value);
 if(!r.id){sfx('error');toast('> 未识别到网易云 ID');return;}
 MU.id=r.id;MU.type=r.type;MU.t=0;MU.playing=true;MU.dur=210;
 MU.title=(r.type===0?'网易云歌单 · ':'网易云单曲 · ')+r.id;
 $('#muId').value='';paintMu();loadFrame();if(MU.open)clampWin();saveMu();sfx('confirm');toast('> 已接入网易云 · '+r.id);};
$('#muId').addEventListener('keydown',e=>{if(e.key==='Enter')$('#muBind').click();});
$('#muPlay').onclick=()=>{
 if(!MU.id){sfx('error');toast('> 先接入一个网易云链接');return;}
 MU.playing=!MU.playing;paintMu();saveMu();sfx(MU.playing?'confirm':'close');};
$('#muPrev').onclick=()=>stepMu(-1);
$('#muNext').onclick=()=>stepMu(1);
$('#muOpen').onclick=()=>{
 const u=MU.id?(MU.type===0?'https://music.163.com/#/playlist?id='+MU.id
   :'https://music.163.com/#/song?id='+MU.id):'https://music.163.com/';
 window.open(u,'_blank','noopener');sfx('open');};
$('#muTrack').onclick=e=>{
 const r=e.currentTarget.getBoundingClientRect();
 MU.t=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*MU.dur;
 $('#muFill').style.width=(MU.t/MU.dur*100).toFixed(1)+'%';
 $('#muCur').textContent=fmtT(MU.t);sfx('tap');};
setInterval(()=>{
 if(!MU.playing||!MU.id)return;
 MU.t+=.25;if(MU.t>MU.dur)MU.t=0;
 $('#muFill').style.width=(MU.t/MU.dur*100).toFixed(1)+'%';
 $('#muCur').textContent=fmtT(MU.t);},250);
window.addEventListener('resize',()=>{placeDock();
 if(MU.open&&win.classList.contains('on'))clampWin();}, {passive:true});
placeDock();paintMu();if(MU.id)loadFrame();
if(MU.open)toggleWin(true,true);



/* ── 匣中：设置面板初始化 ── */
(function initSetPane(){
 const grid=$('#fxGrid');
 if(grid){
  grid.innerHTML=FX.map(f=>'<div class="sw'+(AP.theme===f.id?' on':'')+'" data-fx="'+f.id+'"><div class="pv '+f.pv+'"></div><span>'+f.nm+'</span></div>').join('');
  $$('.sw',grid).forEach(el=>{el.onclick=()=>{
   $$('.sw',grid).forEach(x=>x.classList.remove('on'));
   el.classList.add('on');applyTheme(el.dataset.fx,true);toast('> 壁纸：'+el.textContent.trim());
  };});
 }
 const ep=$('#epRow'); if(ep){ep.innerHTML='';ep.style.display='none';}
 $$('.api-card').forEach(c=>{
  const b=$('.api-meta b',c),sm=$('.api-meta small',c),tg=$('.api-tag',c);
  if(b)b.textContent=c.dataset.src==='randSr'?'随机立绘 · 星铁':'随机立绘 · 原神';
  if(sm)sm.textContent='本地素材库 · 按角色立绘轮换';
  if(tg)tg.textContent='每 30 秒换一张';
 });
})();

/* ── 匣中：角色立绘背景（与设置里的壁纸互不干扰） ── */
window.__bgSet = function (url) {
  if (!url) return;
  const art = $('#bgArt'); if (!art) return;
  const imgs = $$('#bgArt .bg-img');
  const cur = imgs.find(i => i.classList.contains('show')) || imgs[0];
  const nxt = imgs.find(i => i !== cur) || imgs[0];
  const pre = new Image();
  pre.onload = () => {
    if (nxt) { nxt.src = url; imgs.forEach(i => i.classList.remove('show')); nxt.classList.add('show'); }
    art.classList.add('has-img');
    art.classList.remove('wall-on');
    art.classList.remove('fx-off');
  };
  pre.onerror = () => { if (cur) cur.classList.remove('show'); };
  pre.src = url;
};
(function () {
  const v = $('#ver'); if (v) v.textContent = 'v1.1';
})();

})();

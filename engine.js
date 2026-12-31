/* 롤링페이퍼 엔진: 폰트 불러오기, 글 채우기, 배치, 그리기
   전역 S(상태)는 app.js 에서 채운다. 오래 걸리는 계산은 br()(breather)로 잘게 끊어 화면이 멈추지 않게 한다. */
let S;
const $=i=>document.getElementById(i);

/* ---------- 난수, 색 ---------- */
const rnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const TONES={
 bright:{c:['#f0483e','#ff9a1f','#f7c600','#3fae49','#2b8fe0','#8a56d8','#f0569b'],p:['#1c1c28','#1d3fa8','#6a2aa0','#b01c5a','#1a6b3a','#8a3a10']},
 pastel:{c:['#ff9eb0','#ffbf8f','#f5d565','#9ed8a2','#93c9f2','#c3a8ee','#f6a5d0'],p:['#3a3550','#3a5699','#7a4a94','#a0476a','#3b7055','#8a5a3a']},
 calm:{c:['#c26a5a','#c99a55','#b7a458','#7d9a70','#5f8aa6','#8179a3','#b3788f'],p:['#23262e','#2b4468','#4d3d66','#6e3347','#2f5243','#5a4030']}};
const FONTS=[['Nanum Pen Script',1.2],['Gaegu',1,700],['Hi Melody',1.05],['Gamja Flower',1.02],['Poor Story',.94],['Single Day',1],['Cute Font',1.32]];
const fstr=(f,px)=>`${f[2]||400} ${px}px "rp ${f[0]}","Malgun Gothic",cursive`;

/* ---------- 손글씨 폰트: 쓰는 글자가 든 조각만 조금씩 받고, 실패하면 다시 받는다 ---------- */
let subs=null;
const got=new Map();        // 조각 → 받는 중이거나 받은 Promise<성공여부>
const okChars=new Set();    // 이미 준비된 글자(다시 검사하지 않음)
async function subsets(){
 if(subs)return subs;
 const l=$('gf');for(let i=0;i<40&&!l.sheet;i++)await new Promise(r=>setTimeout(r,150));
 const a=[];
 for(const c of l.sheet.cssRules){const s=c.style;if(!s)continue;const fam=s.getPropertyValue('font-family').replace(/["']/g,''),src=s.getPropertyValue('src'),ur=s.getPropertyValue('unicode-range');
  if(!FONTS.some(f=>f[0]===fam))continue;
  a.push({fam,src,ur,w:s.getPropertyValue('font-weight')||'400',rs:ur.split(',').map(x=>{const[p,q]=x.trim().replace(/^U\+/i,'').split('-');return[parseInt(p,16),parseInt(q||p,16)]})})}
 return subs=a}
async function fetchSubset(u){
 for(let t=0;t<4;t++)try{const ff=new FontFace('rp '+u.fam,u.src,{weight:u.w,unicodeRange:u.ur});await ff.load();document.fonts.add(ff);return true}catch{await new Promise(r=>setTimeout(r,250*(t+1)))}
 got.delete(u);return false}
async function loadFonts(text,note){
 const fresh=[...new Set(text+' ')].filter(c=>!okChars.has(c));
 if(!fresh.length)return 0;
 const cps=new Set(fresh.map(c=>c.codePointAt(0)));
 const need=(await subsets()).filter(u=>u.rs.some(([a,b])=>{for(let v=a;v<=b;v++)if(cps.has(v))return true;return false}));
 const total=need.length;let bad=0,done=0;
 await Promise.all(Array.from({length:10},async()=>{for(let u;u=need.shift();){
  if(!got.has(u))got.set(u,fetchSubset(u));
  if(!await got.get(u))bad++;
  note?.(++done,total)}}));
 if(!bad)fresh.forEach(c=>okChars.add(c));
 return bad}

/* ---------- 글자 폭(단어 단위까지 기억) ---------- */
const mc=document.createElement('canvas').getContext('2d');
let wc=new Map(),twc=new Map();
const seg=self.Intl?.Segmenter?new Intl.Segmenter('ko'):null;
const chars=s=>seg?[...seg.segment(s)].map(x=>x.segment):[...s];
function cw(f,ch){const k=f[0]+ch;let v=wc.get(k);if(v==null){mc.font=fstr(f,100);v=mc.measureText(ch).width/100;wc.set(k,v)}return v}
function tw(f,s){const k=f[0]+'|'+s;let v=twc.get(k);if(v==null){if(twc.size>6e4)twc.clear();v=chars(s).reduce((a,c)=>a+cw(f,c),0);twc.set(k,v)}return v}
function resetMeasure(){wc=new Map();twc=new Map();pageCache.clear()}

/* ---------- 칸 모양: -1..1 좌표의 다각형 ---------- */
const TAU=Math.PI*2;
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/n*TAU));
const sup=(t,e)=>[Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**e,Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**e];
const P={
 rr:()=>ring(96,t=>sup(t,.22)),
 rect:()=>ring(96,t=>sup(t,.08)),
 oval:()=>ring(72,t=>sup(t,.92)),
 cloud:(w,h)=>{const k=Math.max(4,Math.round((w+h)/75));return ring(k*16,t=>{const[x,y]=sup(t,.55),b=.9+.1*Math.abs(Math.sin(t*k));return[x*b,y*b]})},
 stamp:(w,h)=>{const k=Math.round((w+h)/28);return ring(k*8,t=>{const[x,y]=sup(t,.16),b=.955+.045*Math.abs(Math.sin(t*k));return[x*b,y*b]})},
 heart:()=>ring(90,t=>[Math.sin(t)**3,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)+2.5)/14.5]),
 bubble:(w,h)=>{const d=Math.min(.24,44/h);const p=ring(96,t=>{const[x,y]=sup(t,.3);return[x,(y+1)*(1-d)-1]});const i=p.findIndex((q,j)=>j>24&&q[0]<-.45);p.splice(i,0,[-.42,1-2*d],[-.7,1]);return p},
 note:(w,h)=>{const a=Math.min(.35,60/w),b=Math.min(.35,60/h);return[[-1,-1],[1-a,-1],[1,-1+b],[1,1],[-1,1]]},
 cup:()=>[[-1,-.92],[-.1,-1],[.78,-.92],[.72,.2],[.6,.86],[.4,1],[-.62,1],[-.82,.86],[-.94,.2]]};
const KINDS=[['rr','crayon'],['cloud','hatch'],['oval','rings'],['rect','film'],['rect','mark'],['heart','soft'],['bubble','crayon'],['stamp','soft'],['rect','plain'],['rr','hearts'],['note','hatch'],['cup','crayon'],['rr','dash'],['rect','double']];
const CENTER={oval:1,heart:1,cloud:1};
function allowed(k,w,h,len){const a=w/h;
 if(k==='heart')return a>.8&&a<1.35&&len<130&&Math.min(w,h)>170;
 if(k==='oval')return a>.72&&a<1.6&&Math.min(w,h)>140;
 if(k==='cloud')return a>.6&&a<2.2&&Math.min(w,h)>120;
 if(k==='cup')return a>.9&&a<1.8&&w>190;
 if(k==='bubble')return h>110;
 return true}

/* ---------- 모양 안에 글 채우기 ---------- */
const STEP=3;
function scan(poly,w,h,pad){ // 가로줄마다 중심을 포함하는 안쪽 구간
 const n=Math.floor(h/STEP),L=new Float32Array(n).fill(1e4),R=new Float32Array(n).fill(-1e4);
 const mid=w*(poly.cx||0)/2;
 for(let r=0;r<n;r++){const y=-h/2+(r+.5)*STEP,xs=[];
  if(y<-h/2+pad||y>h/2-pad)continue;
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]))}
  xs.sort((a,b)=>a-b);
  for(let i=0;i+1<xs.length;i+=2)if(xs[i]<=mid&&xs[i+1]>=mid){L[r]=xs[i]+pad;R[r]=xs[i+1]-pad}}
 let mx=0,end=h;for(let r=0;r<n;r++)if(R[r]>L[r]){mx=Math.max(mx,R[r]-L[r]);end=(r+1)*STEP}
 return{L,R,n,h,mx,end}}
function flow(sc,m,fs,off,loose){
 const f=m.f,px=fs*f[1],lh=fs*1.24,lines=[];let y=off,ok=true;
 const next=(need=fs*3.2)=>{if(!m.free)need=Math.max(need,sc.mx*.93);while(y+lh<=sc.h){let l=-1e4,r=1e4;const a=Math.floor(y/STEP),b=Math.min(sc.n-1,Math.floor((y+lh)/STEP));
   for(let i=a;i<=b;i++){l=Math.max(l,sc.L[i]);r=Math.min(r,sc.R[i])}
   if(m.round){const q=Math.min(-l,r);l=-q;r=q}
   const y0=y;if(r-l>=need){y+=lh;return{x:l,w:r-l,y:y0-sc.h/2+lh*.78}}y+=Math.min(lh,STEP*2)}return null};
 const sp=cw(f,' ')*px;
 for(const ws of m.paras){
  if(!ws.length){y+=lh*.5;continue}
  let s=next(),cur='',c=0;if(!s)return{ok:false,lines,y};
  const put=()=>{lines.push({...s,t:cur,tw:c});cur='';c=0;s=next();return!!s};
  for(const w of ws){let q=tw(f,w)*px;
   if(cur&&c+sp+q<=s.w){cur+=' '+w;c+=sp+q;continue}
   if(cur&&!put())return{ok:false,lines,y};
   if(q<=s.w){cur=w;c=q;continue}
   if(!loose&&w.length<9)return{ok:false,lines,y};
   for(const ch of chars(w)){const z=cw(f,ch)*px;if(cur&&c+z>s.w&&!put())return{ok:false,lines,y};cur+=ch;c+=z}}
  if(cur){lines.push({...s,t:cur,tw:c});y=s.y+sc.h/2+lh*.22}}
 if(m.sign){const z=tw(f,m.sign)*px*1.12,s=next(z+2);if(!s)ok=false;else lines.push({...s,t:m.sign,tw:z,sign:1})}
 return{ok,lines,y}}
function fit(sc,m,max){
 let lo=5,hi=max,best=null;
 for(let i=0;i<9;i++){const q=(lo+hi)/2,r=flow(sc,m,q,0);if(r.ok){best={...r,fs:q};lo=q}else hi=q}
 if(!best){const r=flow(sc,m,5,0,1);return{...r,fs:5,over:!r.ok}}
 let o=(sc.end-best.y)/2; // 남는 공간은 위아래로 나눔
 for(let i=0;i<4&&o>2;i++,o*=.6){const r=flow(sc,m,best.fs,o);if(r.ok&&r.lines.length<=best.lines.length+1){best={...r,fs:best.fs};break}}
 return best}

/* ---------- 배치 ---------- */
function split(it,r,rg,out){
 if(it.length===1){out.push({m:it[0],...r});return}
 const tot=it.reduce((a,m)=>a+m.w,0);let s=0,bi=1,bd=1e9,bs=0;const goal=tot*(.42+rg()*.16);
 for(let i=1;i<it.length;i++){s+=it[i-1].w;const d=Math.abs(s-goal);if(d<bd){bd=d;bi=i;bs=s}}
 const q=bs/tot,A=it.slice(0,bi),B=it.slice(bi);
 if(r.w>r.h*1.12){split(A,{...r,w:r.w*q},rg,out);split(B,{...r,x:r.x+r.w*q,w:r.w*(1-q)},rg,out)}
 else{split(A,{...r,h:r.h*q},rg,out);split(B,{...r,y:r.y+r.h*q,h:r.h*(1-q)},rg,out)}}
function shapeCell(c,i,seed){
 const m=c.m,rg=rnd(seed+i*97+m.row.id*13),ang=(rg()-.5)*(c.w>c.h*2.2?.03:.065);
 const g=9,w=Math.max(40,c.w-g*2-Math.abs(ang)*c.h),h=Math.max(36,c.h-g*2-Math.abs(ang)*c.w);
 let k=(i*3+seed%KINDS.length+(m.row.sh||0))%KINDS.length,t=0;
 while(!allowed(KINDS[k][0],w,h,m.text.length)&&t++<KINDS.length)k=(k+1)%KINDS.length;
 const[pn,st]=KINDS[k],raw=P[pn](w,h);
 const ph=rg()*9,wob=pn==='rect'||pn==='rr'||pn==='oval'?2.2:1;
 const poly=raw.map(([x,y],j)=>{const u=j/raw.length*TAU;return[x*(w/2-3)+Math.sin(u*5+ph)*wob,y*(h/2-3)+Math.cos(u*4+ph)*wob]});
 if(pn==='cup')poly.cx=-.12;
 const pad=st==='film'?21:st==='hearts'?17:st==='rings'?17:st==='plain'||st==='mark'?5:12;
 const T=TONES[S.tone];
 Object.assign(c,{cx:c.x+c.w/2,cy:c.y+c.h/2,sw:w,sh:h,ang,pn,st,poly,pad,seed:seed+i*31,
  col:T.c[(i*2+seed+(m.row.co||0))%T.c.length],col2:T.c[(i*2+3+seed+(m.row.co||0))%T.c.length],pen:T.p[(i+(seed>>3)+(m.row.co||0))%T.p.length]});
 m.round=!!CENTER[pn];m.free=m.round||pn==='cup';
 m.f=FONTS[(i*2+seed+(m.row.ft||0))%FONTS.length];
 return c}
async function layPage(rows,area,seed,br,vary=0){ // vary: 칸 나누는 방식만 바꿔 다시 시도할 때
 const it=rows.map((row,i)=>({row,text:row.text.trim()||' ',paras:row.text.split('\n').map(p=>p.trim().split(/\s+/).filter(Boolean)),sign:row.name.trim()?(i%3===1?'From. ':'- ')+row.name.trim():'',w:45+row.text.length}));
 let cells;
 for(let k=0;k<6;k++){
  cells=[];split(it,area,rnd(seed+5+vary*1009),cells);
  for(let i=0;i<cells.length;i++){const c=cells[i];shapeCell(c,i,seed);c.t=fit(scan(c.poly,c.sw,c.sh,c.pad),c.m,42);const w=br();if(w)await w}
  if(k===5)break;
  const lg=cells.reduce((a,c)=>a+Math.log(c.t.fs),0)/cells.length;
  cells.forEach(c=>c.m.w*=Math.exp((lg-Math.log(c.t.fs))*1.15));
  const av=it.reduce((a,m)=>a+m.w,0)/it.length;it.forEach(m=>m.w=Math.max(m.w,av*.3))}
 return cells}

/* 장 단위 기억: 내용이 그대로인 장은 다시 계산하지 않는다 */
const pageCache=new Map();
const rowKey=r=>[r.id,r.name,r.text,r.sh||0,r.co||0,r.ft||0].join('\u0001');
async function pageOf(rows,area,seed,br){
 const key=[seed,area.y,area.w,area.h,S.tone,...rows.map(rowKey)].join('\u0002');
 let c=pageCache.get(key);
 if(c)pageCache.delete(key);
 else{ // 글씨가 너무 작아진 칸이 있으면 칸을 다르게 나눠 보고 가장 나은 것을 쓴다
  const goal=minFs(),lowest=v=>v.min=Math.min(...v.map(q=>q.t.over?0:q.t.fs));
  c=await layPage(rows,area,seed,br);lowest(c);
  if(c.min<goal&&(c.min>goal*.5||rows.length<40))for(let v=1;v<6&&c.min<goal;v++){const d=await layPage(rows,area,seed,br,v);if(lowest(d)>c.min)c=d}
  c.key=key}
 pageCache.set(key,c);if(pageCache.size>300)pageCache.delete(pageCache.keys().next().value);
 c.forEach((q,i)=>q.m.row=rows[i]); // 되돌리기 뒤에는 행 객체가 새것이다
 return c}

const dims=()=>S.paper[2]==='l'?[1414,1000]:[1000,1414];
const minFs=()=>S.paper[1]==='3'?11.5:15.5;
const pageSeed=g=>S.seed%9973+g*17;
const MAXP=80;
function headH(){return(S.title.trim()?S.paper[2]==='l'?128:150:18)+(S.sub.trim()?44:0)}
const used=r=>!!r.text.trim();
async function layout(br,note){
 const rows=S.rows.filter(used).sort((a,b)=>a.k-b.k),[W,H]=dims(),hh=headH();
 const area={x:30,y:hh+16,w:W-60,h:H-hh-46},n=rows.length;
 if(!n)return[Object.assign([],{key:'empty',min:99})];
 const run=async(gs,limit)=>{const o=[];
  for(let g=0;g<gs.length;g++){note?.(g+1,gs.length);const c=await pageOf(gs[g],area,pageSeed(g),br);if(c.min<limit)return null;o.push(c)}
  S.sizes={sig,n:gs.map(G=>G.length)};return o};
 const sig=[n,S.paper,S.count,hh].join();
 // 자리 바꾸기·꾸미기·글 수정은 장마다 들어간 개수를 그대로 두고 바뀐 장만 다시 계산한다
 if(S.sizes?.sig===sig){let i=0;const v=await run(S.sizes.n.map(c=>rows.slice(i,i+=c)),+S.count?0:5.01);if(v)return v} // 글이 넘칠 때만 전체를 다시 나눈다
 const make=p=>{const tot=rows.reduce((a,r)=>a+45+r.text.length,0),gs=[];let i=0,s=0;
  for(let g=0;g<p;g++){const G=[];while(i<n&&(n-i)>(p-g-1)&&(!G.length||g===p-1||s+(45+rows[i].text.length)/2<tot*(g+1)/p)){G.push(rows[i]);s+=45+rows[i].text.length;i++}gs.push(G)}
  return gs};
 if(+S.count)return run(make(Math.min(+S.count,n)),0);
 let p=Math.max(1,Math.floor(rows.reduce((a,r)=>a+30+r.text.length,0)*minFs()**2/(area.w*area.h)));
 for(;;p++){const last=p>=n||p>=MAXP,v=await run(make(Math.min(p,n,MAXP)),last?0:minFs());if(v)return v}}

/* ---------- 그리기 ---------- */
function trace(x,p,j=0,rg){x.beginPath();p.forEach(([a,b],i)=>{const q=j?[a+(rg()-.5)*j,b+(rg()-.5)*j]:[a,b];i?x.lineTo(...q):x.moveTo(...q)});x.closePath()}
const grow=(p,w,h,d)=>p.map(([a,b])=>[a*(1+2*d/w),b*(1+2*d/h)]);
function crayon(x,p,col,lw,rg){x.strokeStyle=col;x.lineJoin='round';
 x.globalAlpha=.55;x.lineWidth=lw;trace(x,p,1,rg);x.stroke();
 x.globalAlpha=.5;x.lineWidth=lw*.45;for(let i=0;i<3;i++){const o=(i-1)*lw*.4;x.save();x.translate(o,-o*.6);trace(x,p,2,rg);x.stroke();x.restore()}x.globalAlpha=1}
function hatch(x,p,w,h,col,rg,a=.3){x.save();trace(x,p);x.clip();x.fillStyle=col;x.globalAlpha=a*.55;x.fill();x.strokeStyle=col;x.globalAlpha=a*.7;x.lineWidth=5;
 for(let i=-w/2-h;i<w/2;i+=8){x.beginPath();x.moveTo(i+rg()*5,h/2);x.quadraticCurveTo(i+h/2+rg()*7,rg()*10,i+h+rg()*5,-h/2);x.stroke()}x.restore()}
function heart(x,cx,cy,s,col,fill=1){x.save();x.translate(cx,cy);x.beginPath();x.moveTo(0,s*.9);x.bezierCurveTo(-s*1.5,-s*.1,-s*.8,-s*1.1,0,-s*.35);x.bezierCurveTo(s*.8,-s*1.1,s*1.5,-s*.1,0,s*.9);x.lineJoin='round';x.lineWidth=Math.max(1.6,s*.16);x.strokeStyle=x.fillStyle=col;if(fill){x.globalAlpha=.75;x.fill();x.globalAlpha=1}x.stroke();x.restore()}
function star(x,cx,cy,s,col){x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?s*.48:s;x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r)}x.closePath();x.lineJoin='round';x.fillStyle=x.strokeStyle=col;x.lineWidth=2.4;x.globalAlpha=.35;x.fill();x.globalAlpha=1;x.stroke()}
function flower(x,cx,cy,s,col,mid){x.fillStyle=col;x.globalAlpha=.7;for(let i=0;i<5;i++){const a=i*TAU/5;x.beginPath();x.arc(cx+Math.cos(a)*s*.55,cy+Math.sin(a)*s*.55,s*.42,0,TAU);x.fill()}x.globalAlpha=1;x.fillStyle=mid;x.beginPath();x.arc(cx,cy,s*.32,0,TAU);x.fill()}
function smile(x,cx,cy,s,col){x.strokeStyle=x.fillStyle=col;x.lineWidth=2.4;x.lineCap='round';x.beginPath();x.arc(cx,cy,s,0,TAU);x.stroke();x.beginPath();x.arc(cx,cy+s*.05,s*.55,.25,Math.PI-.25);x.stroke();for(const d of[-1,1]){x.beginPath();x.arc(cx+d*s*.35,cy-s*.25,s*.1,0,TAU);x.fill()}}
function doodle(x,cx,cy,s,rg,T){const c=T.c[rg()*T.c.length|0],k=rg()*4|0;k===0?heart(x,cx,cy,s*.8,c):k===1?star(x,cx,cy,s,c):k===2?flower(x,cx,cy,s,c,'#fff3b0'):smile(x,cx,cy,s*.85,T.p[rg()*T.p.length|0])}
function walk(p,d,fn){let rest=d/2,i=0;for(;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let t=rest;while(t<l){fn(a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l);t+=d}rest=t-l}}
function drawCell(x,c,T){
 const rg=rnd(c.seed),{poly:p,sw:w,sh:h,col,col2,pen,st,pn,t,m}=c;
 x.save();x.translate(c.cx,c.cy);x.rotate(c.ang);
 if(pn==='oval'||pn==='heart'){const s=Math.min(15,Math.min(w,h)*.07);for(const[a,b]of pn==='heart'?[[-1,1],[1,1]]:[[-1,-1],[1,-1],[1,1],[-1,1]])if(rg()<.8)doodle(x,a*(w/2-s),b*(h/2-s),s,rg,T)}
 if(st==='crayon'){if(pn==='cup'){const hd=ring(30,q=>[w*.4+Math.cos(q)*w*.085,-h*.12+Math.sin(q)*h*.24]);crayon(x,hd,col,8,rg)}x.fillStyle='#fff';trace(x,p);x.fill();if(c.seed%2)hatch(x,p,w,h,col,rg,.12);crayon(x,p,col,8,rg)}
 if(st==='hatch'){hatch(x,p,w,h,col,rg);crayon(x,p,col,4,rg)}
 if(st==='rings'){crayon(x,p,col,6,rg);crayon(x,grow(p,w,h,-8),col2,3.5,rg)}
 if(st==='soft'){hatch(x,p,w,h,col,rg,.26);crayon(x,p,col,pn==='heart'?8:3.5,rg)}
 if(st==='double'){x.strokeStyle=col;x.lineWidth=2.4;for(let i=0;i<3;i++){trace(x,grow(p,w,h,-i*2.5),4,rnd(c.seed+i));x.stroke()}}
 if(st==='dash'){x.strokeStyle=col;x.lineWidth=4.5;x.lineCap='round';x.setLineDash([13,10]);trace(x,p);x.stroke();x.setLineDash([])}
 if(st==='hearts'){x.strokeStyle=col;x.globalAlpha=.4;x.lineWidth=2;const q=grow(p,w,h,-5);trace(x,q);x.stroke();x.globalAlpha=1;let i=0;walk(q,27,(a,b)=>heart(x,a,b,7,i++%2?col:col2))}
 if(st==='film'){x.fillStyle='#25252d';trace(x,p);x.fill();x.fillStyle='#fff';trace(x,grow(p,w,h,-14));x.fill();walk(grow(p,w,h,-6),17,(a,b)=>x.fillRect(a-3.5,b-3.5,7,7))}
 if(st==='mark'){x.fillStyle=col;x.globalAlpha=.3;for(const l of t.lines)if(!l.sign){const o=rg()*3;x.fillRect(l.x-3+o,l.y-t.fs*.72,l.tw+7,t.fs*.92)}x.globalAlpha=1}
 if(st==='plain'){x.strokeStyle=col;x.lineWidth=1.4;x.globalAlpha=.7;for(const l of t.lines){x.beginPath();x.moveTo(l.x,l.y+t.fs*.27);x.lineTo(l.x+l.w,l.y+t.fs*.27+rg()*1.5);x.stroke()}x.globalAlpha=1}
 x.fillStyle=pen;x.textBaseline='alphabetic';x.textAlign='left';
 for(const l of t.lines){const px=t.fs*m.f[1]*(l.sign?1.12:1);x.font=fstr(m.f,px);const free=l.w-l.tw;
  const px0=l.x+(CENTER[pn]?free/2:l.sign?free:Math.min(free,rg()*3));
  if(l.sign){x.strokeStyle=pen;x.lineWidth=t.fs*.035;x.strokeText(l.t,px0,l.y)}
  x.fillText(l.t,px0,l.y)}
 x.restore()}
const TF=['Gamja Flower',1];
function drawHead(x,W,T,rg){
 let y=22;const title=S.title.trim(),sub=S.sub.trim(),bh=S.paper[2]==='l'?112:132;
 if(title){
  const one=tw(TF,title);let ls=[title],size=Math.min(bh*.86,(W-250)/one);
  if(size<58){let b=null;[...title].forEach((c,i)=>{if(c===' '){const v=Math.max(tw(TF,title.slice(0,i)),tw(TF,title.slice(i+1)));if(!b||v<b.v)b={i,v}}});
   if(b){const z=Math.min(bh*.47,(W-250)/b.v);if(z>size){ls=[title.slice(0,b.i),title.slice(b.i+1)];size=z}}}
  let wide=0;
  const lh=size*1.02,y0=y+bh/2-(ls.length-1)*lh/2+size*.33;
  const G=[];ls.forEach((l,li)=>{const lw=tw(TF,l)*size;wide=Math.max(wide,lw);let cx=W/2-lw/2;for(const ch of chars(l)){const q=cw(TF,ch)*size;G.push([ch,cx+q/2,y0+li*lh+(rg()-.5)*size*.08,(rg()-.5)*.13]);cx+=q}});
  x.font=fstr(TF,size);x.textAlign='center';x.lineJoin='round';
  const pass=fn=>G.forEach(([ch,a,b,r],i)=>{x.save();x.translate(a,b);x.rotate(r);fn(ch,i);x.restore()});
  pass(ch=>{x.strokeStyle=T.c[2];x.lineWidth=size*.4;x.strokeText(ch,0,0)});
  pass(ch=>{x.strokeStyle='#fff';x.lineWidth=size*.25;x.strokeText(ch,0,0)});
  pass((ch,i)=>{x.strokeStyle='#23232f';x.lineWidth=size*.12;x.strokeText(ch,0,0);x.fillStyle=T.c[i%T.c.length];x.fillText(ch,0,0)});
  const e=wide/2+size*.35,my=y+bh/2;
  if(W/2-e>70)for(const d of[-1,1]){const mx=W/2+d*(e+(W/2-e-30)/2);heart(x,mx,my-14,19,T.c[d<0?0:6]);const far=Math.min(44,(W/2-e-40)/2);star(x,mx+d*far,my+26,13,T.c[4]);if(far>30)flower(x,mx-d*far*.6,my+34,14,T.c[1],'#fff3b0')}
  y+=bh}
 if(sub){const f=FONTS[1],s=Math.min(32,(W-130)/tw(f,sub)),q=tw(f,sub)*s,yy=y+30;
  x.fillStyle=T.c[6];x.globalAlpha=.28;x.fillRect(W/2-q/2-10,yy-s*.42,q+20,s*.55);x.globalAlpha=1;
  x.font=fstr(f,s);x.textAlign='center';x.fillStyle='#23232f';x.fillText(sub,W/2,yy)}}
function drawPage(cv,cells,i,scale){
 const[W,H]=dims();cv.width=Math.round(W*scale);cv.height=Math.round(H*scale);
 const x=cv.getContext('2d'),T=TONES[S.tone],rg=rnd(S.seed+i*7);
 x.fillStyle='#fffefb';x.fillRect(0,0,cv.width,cv.height);x.scale(cv.width/W,cv.height/H);
 const b=ring(140,t=>{const[a,c]=sup(t,.07);return[W/2+a*(W/2-15)+Math.sin(t*9)*2.5,H/2+c*(H/2-15)+Math.cos(t*11)*2.5]});
 crayon(x,b,T.c[(i*3+2)%T.c.length],9,rg);
 drawHead(x,W,T,rg);cells.forEach(c=>drawCell(x,c,T))}

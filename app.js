/* 화면: 상태 보관, 미리보기, 꾸미기, 저장 */
const KEY='rolling-paper-v1';
const SAMPLE={title:'지은 선배, 고마웠어요!',sub:'함께한 3년, 우리 모두의 마음을 담아',rows:[
['민수','선배님 덕분에 첫 출근 날부터 하나도 안 무서웠어요. 모르는 거 백 번 물어봐도 백 번 다 웃으면서 알려주신 거 평생 못 잊을 것 같아요. 어디 가시든 꼭 건강하시고, 저희 잊으시면 안 돼요!'],
['서연','점심 메뉴 고르기 장인이 떠나시다니... 이제 우리 점심은 누가 책임지나요 ㅠㅠ 새로운 곳에서도 맛있는 것만 드세요!'],
['도윤','늘 감사했습니다. 선배님처럼 일하는 사람이 되고 싶어요.'],
['하은','야근하던 날 말없이 책상에 올려두고 가신 따뜻한 커피 한 잔, 그날 일기에도 썼어요. 그 마음 저도 후배들에게 꼭 이어갈게요. 정말정말 감사해요.'],
['준호','선배! 축구 약속은 유효한 겁니다. 토요일에 봐요~'],
['유진','처음 발표하던 날 뒤에서 엄지 척 해주신 거 기억하세요? 그거 보고 안 떨고 끝까지 했어요. 선배님은 모르셨겠지만 저한테는 진짜 큰 힘이었어요. 앞으로 선배님 앞날에도 누군가 늘 엄지 척 해주길 바랄게요!'],
['지호','꽃길만 걸으세요!'],
['수빈','같이 웃고 같이 고생한 3년, 제 회사 생활에서 제일 반짝이던 시간이었어요. 자주 연락할게요. 답장 늦으시면 찾아갑니다.'],
['현우','선배님이 만들어주신 정리 문서, 아직도 매일 열어봅니다. 저희 팀 보물 1호예요. 감사합니다!'],
['예린','선배 웃음소리 안 들리면 사무실이 너무 조용할 것 같아요. 벌써 보고 싶어요!'],
['태민','항상 먼저 인사해 주셔서 감사했습니다. 덕분에 아침마다 기분 좋게 하루를 시작했어요. 새로운 시작을 온 마음으로 응원합니다.'],
['소희','언니라고 한 번만 불러볼게요. 언니! 진짜 많이 좋아해요. 우리 여행 가기로 한 거 꼭 지켜요.'],
['건우','커피는 제가 살게요. 언제든 놀러 오세요.'],
['나연','실수해서 울고 있을 때 "괜찮아, 나는 더 크게도 해봤어" 하고 웃어주셨잖아요. 그 말 덕분에 여기까지 왔어요. 선배님은 저의 첫 번째 어른이에요. 늘 행복하세요.']
]};
let view=[],sel=null,swap=null,undo=[],dl=null;

/* ---------- 나눠서 처리하기: 10ms 일하면 브라우저에 차례를 넘긴다 ---------- */
const mch=new MessageChannel(),waits=[];mch.port1.onmessage=()=>waits.shift()?.();
const tick=()=>new Promise(r=>{waits.push(r);mch.port2.postMessage(0)});
const STOP=Symbol('stop');
const breather=me=>{let t=performance.now();return()=>performance.now()-t<10?null:tick().then(()=>{if(me!==job)throw STOP;t=performance.now()})};
let busyT=0;
function busy(text,rate){clearTimeout(busyT);const p=$('prog');
 if(text==null){p.classList.remove('show');$('fontmsg').textContent='';return}
 const go=()=>{p.classList.add('show');p.firstElementChild.style.width=Math.round(rate*100)+'%';$('fontmsg').textContent=text};
 p.classList.contains('show')?go():busyT=setTimeout(go,150)}

/* ---------- 배치 계산 ---------- */
let job=0,hadBad=0;
async function render(){ // 새 요청이 들어오면 이전 계산은 버리고 false 를 돌려준다
 const me=++job;let bad=0;
 try{bad=await loadFonts(S.title+S.sub+'From. -'+S.rows.map(r=>r.name+r.text).join(''),(a,b)=>{if(me===job)busy(`손글씨 불러오는 중 ${a}/${b}`,a/b)})}catch{bad=1}
 if(me!==job)return false;
 if(bad||hadBad)resetMeasure();hadBad=bad;
 try{const v=await layout(breather(me),(g,n)=>busy(`배치 계산 중 ${g}/${n}장`,g/n));if(me!==job)return false;view=v}
 catch(e){if(e===STOP)return false;busy(null);$('warn').textContent='배치하지 못했습니다. '+(e?.message||e);throw e}
 busy(null);save();
 if(bad)$('fontmsg').textContent='일부 손글씨를 불러오지 못해 기본 글꼴로 보입니다. 새로고침해 주세요.';
 pageNo=new Map(view.flatMap((p,i)=>p.map(c=>[c.m.row.id,i+1])));drawRows(true);
 frames();mark();paint();
 const flat=view.flat(),over=flat.filter(c=>c.t.over),small=flat.filter(c=>!c.t.over&&c.t.fs<minFs()*.8),nm=a=>a.slice(0,3).map(c=>c.m.row.name||'이름 없음').join(', ')+(a.length>3?` 외 ${a.length-3}명`:'');
 $('warn').textContent=over.length?`글이 다 들어가지 못했습니다: ${nm(over)}. 장수를 늘려 주세요.`:small.length?`글씨가 작습니다: ${nm(small)}. 장수를 늘리거나 A3로 바꿔 주세요.`:'';
 return true}

/* ---------- 미리보기: 화면 근처의 장만, 바뀐 것만 그린다 ---------- */
const pages=$('pages');
function frames(){const[W,H]=dims();
 while(pages.children.length>view.length)pages.lastChild.remove();
 while(pages.children.length<view.length){const i=pages.children.length,cv=mk('canvas',{});cv.setAttribute('role','img');cv.onclick=e=>hit(e,i);
  pages.append(mk('div',{className:'pg'},cv,mk('div',{className:'selbox',hidden:true}),mk('span',{className:'pgno badge'})))}
 view.forEach((c,i)=>{const d=pages.children[i];d.style.aspectRatio=W+'/'+H;d.children[0].setAttribute('aria-label',`롤링페이퍼 ${i+1}장, 메시지 ${c.length}개`);d.children[2].textContent=`${i+1} / ${view.length}`});
 $('pageInfo').textContent=`총 ${view.length}장`}
let painting=false,again=false;
async function paint(){if(painting){again=true;return}painting=true;
 try{do{again=false;
  for(;;){let best=-1,bd=1e9,bk='',bs=1;const vh=innerHeight;
   for(let i=0;i<view.length;i++){const d=pages.children[i];if(!d)break;const b=d.getBoundingClientRect(),cv=d.firstChild,far=Math.max(0,-b.bottom,b.top-vh);
    if(far>vh*3){if(cv.width>1){cv.width=cv.height=1;cv._k=''}continue} // 멀어진 장은 메모리를 돌려준다
    if(far>vh*.6)continue;
    const s=Math.min(1.7,Math.max(.4,Math.ceil(b.width*Math.min(2,devicePixelRatio||1)/dims()[0]*5)/5)),k=[view[i].key,S.title,S.sub,S.paper,S.tone,S.seed,s,hadBad].join('\u0003');
    if(cv._k!==k&&far<bd){best=i;bd=far;bk=k;bs=s}}
   if(best<0)break;
   const cv=pages.children[best].firstChild;drawPage(cv,view[best],best,bs);cv._k=bk;await tick()}
 }while(again)}finally{painting=false}}
let pq=0;const nudge=()=>{if(!pq)pq=requestAnimationFrame(()=>{pq=0;paint()})};
document.addEventListener('scroll',nudge,{capture:true,passive:true});addEventListener('resize',nudge);new ResizeObserver(nudge).observe(pages);

/* 선택 표시는 캔버스 위에 얹은 테두리라 다시 그릴 필요가 없다 */
const where=id=>{for(let i=0;i<view.length;i++){const j=view[i].findIndex(c=>c.m.row.id===id);if(j>=0)return{i,j,c:view[i][j]}}return null};
function mark(){const p=where(sel),[W,H]=dims();
 [...pages.children].forEach((d,i)=>{const m=d.children[1],on=p&&p.i===i;m.hidden=!on;if(!on)return;const c=p.c;
  Object.assign(m.style,{left:(c.cx-c.sw/2-4)/W*100+'%',top:(c.cy-c.sh/2-4)/H*100+'%',width:(c.sw+8)/W*100+'%',height:(c.sh+8)/H*100+'%',transform:`rotate(${c.ang}rad)`})});
 pages.classList.toggle('swapping',swap!=null)}
function hit(e,i){const b=e.currentTarget.getBoundingClientRect(),[W,H]=dims(),x=(e.clientX-b.left)/b.width*W,y=(e.clientY-b.top)/b.height*H;
 const c=view[i]?.find(c=>x>=c.x&&x<c.x+c.w&&y>=c.y&&y<c.y+c.h),id=c?c.m.row.id:null;
 if(swap!=null&&id!=null&&id!==swap){swapWith(id);return}
 pick(id,'row')}
function swapWith(id){const a=S.rows.find(r=>r.id===swap),b=S.rows.find(r=>r.id===id);swap=null;if(!a||!b)return;
 keep();[a.k,b.k]=[b.k,a.k];pick(a.id);changed()}
function pick(id,go){sel=id;swap=null;const r=S.rows.find(r=>r.id===id);$('pick').hidden=!r;
 if(r)$('pickName').textContent=r.name||'이름 없음';
 if(go==='row'&&r){cell={id,j:S.ct};reveal(id)}else drawRows(true);
 mark();
 if(go==='page'&&r){const p=where(id);if(p){const m=pages.children[p.i]?.children[1],q=m?.getBoundingClientRect(),v=$('scroller').getBoundingClientRect(),top=Math.max(v.top,0)+8,bot=Math.min(v.bottom,innerHeight)-70;
  if(q&&matchMedia('(min-width:992px)').matches&&(q.top<top||q.bottom>bot))m.scrollIntoView({block:'center'})}}}

/* ---------- 상태 ---------- */
let tm;const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
function changed(slow){clearTimeout(tm);tm=setTimeout(render,slow?350:0)}
addEventListener('pagehide',()=>{if(S)save()});
function keep(){undo.push(JSON.stringify(S));if(undo.length>30)undo.shift();$('undo').disabled=false}
function fields(){for(const k of['title','sub','paper','count','tone'])$(k).value=S[k]}
let uid=1;const newRow=(c,no)=>sync({id:uid++,no:no??S.rows.reduce((m,r)=>Math.max(m,r.no||0),S.hno||0)+1,c,k:Math.random()});

/* ---------- 저장 ---------- */
const local=location.protocol==='file:';
async function out(name,blob){
 if(dl){await dl.save({filename:name,data:blob});return}
 const a=mk('a',{href:URL.createObjectURL(blob),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
const fname=()=>(S.title.trim()||'롤링페이퍼').replace(/[\\/:*?"<>|.!]/g,'').trim().slice(0,40)||'롤링페이퍼';
const blobOf=(cv,t,q)=>new Promise((r,j)=>cv.toBlob(b=>b?r(b):j(Error('이미지를 만들지 못했습니다.')),t,q));
async function saving(fn){const bs=[$('png'),$('pdf')];bs.forEach(b=>b.disabled=true);$('msg').textContent='저장 파일을 만드는 중입니다.';
 const cv=document.createElement('canvas'); // 큰 캔버스는 하나만 만들어 돌려쓴다
 try{clearTimeout(tm);while(!await render());
  const v=view;
  await fn(v,async(i,t,q)=>{busy(`저장 파일 만드는 중 ${i+1}/${v.length}장`,(i+1)/v.length);await tick();drawPage(cv,v[i],i,3.25);return blobOf(cv,t,q)});
  $('msg').textContent='저장 파일을 만들었습니다.'}
 catch(e){$('msg').textContent=/declin|cancel|denied/i.test((e.code||'')+e.message)?'저장을 취소했습니다.':'저장하지 못했습니다. '+(e.message||'')}
 cv.width=cv.height=1;busy(null);bs.forEach(b=>b.disabled=false)}
$('png').onclick=()=>saving(async(v,img)=>{for(let i=0;i<v.length;i++){await out(fname()+(v.length>1?`_${i+1}`:'')+'.png',await img(i,'image/png'));if(v.length>1)await new Promise(r=>setTimeout(r,200))}});
$('pdf').onclick=()=>saving(async(v,img)=>{
 await lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',()=>self.jspdf);
 const o={unit:'mm',format:S.paper.slice(0,2).toLowerCase(),orientation:S.paper[2]},d=new jspdf.jsPDF(o);
 for(let i=0;i<v.length;i++){if(i)d.addPage(o.format,o.orientation);const b=new Uint8Array(await(await img(i,'image/jpeg',.93)).arrayBuffer());d.addImage(b,'JPEG',0,0,d.internal.pageSize.getWidth(),d.internal.pageSize.getHeight())}
 await out(fname()+'.pdf',d.output('blob'))});

/* ---------- 이벤트 ---------- */
$('count').append(...[1,2,3,4,5,6,7,8,9,10,12,15,18,20,25,30,40,50].map(n=>new Option(n+'장',n)));
for(const k of['title','sub'])$(k).oninput=e=>{S[k]=e.target.value;changed(1)};
for(const k of['paper','count','tone'])$(k).onchange=e=>{keep();S[k]=e.target.value;changed()};
$('file').onchange=e=>{readFile(e.target.files[0]);e.target.value=''};
for(const t of['dragover','dragleave','drop'])$('drop').addEventListener(t,e=>{e.preventDefault();$('drop').classList.toggle('over',t==='dragover');if(t==='drop')readFile(e.dataTransfer.files[0])});
$('paste').oninput=e=>{const v=e.target.value;if(!v.trim())return;if(e.inputType&&e.inputType!=='insertFromPaste')return;book=null;useGrid(dsv(v,'\t'));e.target.value=''};
$('shuffle').onclick=()=>{keep();S.seed=Math.random()*1e6|0;S.rows.forEach(r=>r.k=Math.random());S.sizes=null;changed()};
$('undo').onclick=()=>{endEdit(false);const u=undo.pop();if(u){S=JSON.parse(u);$('undo').disabled=!undo.length;$('msg').textContent='';fields();pick(null);table();changed()}};
$('clear').onclick=()=>{endEdit(false);keep();S.rows=[];S.sample=false;pick(null);table();report();changed()};
$('add').onclick=()=>{endEdit(true);keep();const r=newRow(Array(ncol()).fill(''));S.rows.push(r);S.sample=false;$('find').value='';table();pick(r.id);edit(r.id,S.cn>=0?S.cn:S.ct)};
const bump=k=>()=>{const p=where(sel),r=S.rows.find(r=>r.id===sel);if(!r)return;keep();
 if(k==='sh'&&p){ // 그 칸에서 실제로 다른 모양이 나올 때까지 넘긴다(전체 재계산 없이)
  const q={x:p.c.x,y:p.c.y,w:p.c.w,h:p.c.h,m:{...p.c.m,row:{...r}}};let n=0;
  do{q.m.row.sh=(q.m.row.sh||0)+1;shapeCell(q,p.j,pageSeed(p.i))}while(q.pn+q.st===p.c.pn+p.c.st&&++n<KINDS.length);r.sh=q.m.row.sh}
 else r[k]=(r[k]||0)+1;
 changed()};
$('pShape').onclick=bump('sh');$('pColor').onclick=bump('co');$('pFont').onclick=bump('ft');
$('pSwap').onclick=()=>{swap=sel;$('pickName').textContent='바꿀 자리를 누르세요';mark()};
$('pEdit').onclick=()=>edit(sel,S.ct);
$('pClose').onclick=()=>pick(null);
addEventListener('keydown',e=>{if(e.key==='Escape')pick(null)});
document.querySelectorAll('[data-cols]').forEach(b=>b.onclick=()=>{setCols(b.dataset.cols);try{localStorage.setItem('rp-cols',b.dataset.cols)}catch{}});
function setCols(n){pages.style.setProperty('--n',n);document.querySelectorAll('[data-cols]').forEach(b=>{b.classList.toggle('active',b.dataset.cols===n);b.setAttribute('aria-pressed',b.dataset.cols===n)});nudge()}

/* 하단 표 높이 조절, 접기 */
const root=document.documentElement;
const setH=h=>{h=Math.round(Math.max(150,Math.min(innerHeight*.75,h)));root.style.setProperty('--sheet-h',h+'px');return h};
function openSheet(on=true){document.body.classList.toggle('sheet-off',!on);$('fold').textContent=on?'접기':'펼치기';$('fold').setAttribute('aria-expanded',on)}
$('fold').onclick=()=>openSheet(document.body.classList.contains('sheet-off'));
$('grip').onpointerdown=e=>{e.preventDefault();openSheet();const g=$('grip');g.setPointerCapture(e.pointerId);const y=e.clientY,h=$('sheet').offsetHeight;
 g.onpointermove=m=>setH(h+y-m.clientY);g.onpointerup=g.onpointercancel=()=>{g.onpointermove=null;try{localStorage.setItem('rp-h',$('sheet').offsetHeight)}catch{}}};
$('grip').onkeydown=e=>{const d={ArrowUp:40,ArrowDown:-40}[e.key];if(d){e.preventDefault();setH($('sheet').offsetHeight+d)}};

function start(d){
 let v=d&&d.rows?d:null,cols='2';if(!v)try{v=JSON.parse(localStorage.getItem(KEY))}catch{}
 try{cols=localStorage.getItem('rp-cols')||'2';const h=+localStorage.getItem('rp-h');if(h)setH(h)}catch{}
 const r=rnd(11);
 S=v&&Array.isArray(v.rows)?v:{title:SAMPLE.title,sub:SAMPLE.sub,paper:'A4p',count:'0',tone:'bright',seed:4,sample:true,rows:SAMPLE.rows.map(([n,t],i)=>({id:i+1,name:n,text:t,k:r()}))};
 if(S.ct==null)Object.assign(S,{head:['이름','내용'],hno:1,cn:0,ct:1,c0:0,ncol:2}); // 이전 버전에서 저장한 내용
 S.rows.forEach((q,i)=>{q.c??=[q.name||'',q.text||''];q.no??=i+2;sync(q)});
 uid=Math.max(0,...S.rows.map(r=>r.id))+1;setCols(cols);fields();table();showRoles();render()}
const hot=self.claude?.hot;hot?.snapshot?.(()=>S);
hot?.ready?hot.ready(start):start(hot?.data);
self.claude?.use?.('downloads').then(d=>{dl=d;if(!d&&!local){$('png').disabled=$('pdf').disabled=true;$('msg').textContent='이 화면에서는 파일 저장을 쓸 수 없습니다. claude.ai에 로그인해 열어 주세요.'}});

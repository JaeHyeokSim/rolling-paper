/* 엑셀 모양 데이터 표: 파일 읽기, 이름·내용 열 지정, 칸 편집
   보이는 줄만 DOM 으로 만들어 수천 줄이어도 가볍다. */
const RH=34;                       // 줄 높이(px). style.css 의 --rh 와 같아야 한다
let book=null,cell=null,ed=null,shown=[],pageNo=new Map(),range='';
const box=$('gridbox'),tbody=$('tb');
const mk=(t,p,...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const letter=i=>{let s='';for(i++;i;i=(i-1)/26|0)s=String.fromCharCode(65+(i-1)%26)+s;return s};
const ncol=()=>Math.max(2,S.head?.length||0,S.ncol||0);
const sync=r=>{r.name=S.cn<0?'':r.c[S.cn]||'';r.text=r.c[S.ct]||'';return r};

/* ---------- 표 그리기 ---------- */
function drawHeadRow(){
 const n=ncol(),w=[];
 for(let j=0;j<n;j++){let m=(S.head?.[j]||'').length;for(let i=0;i<S.rows.length&&i<300;i++)m=Math.max(m,(S.rows[i].c[j]||'').length);
  w.push(j===S.ct?Math.max(380,Math.min(760,m*9)):Math.max(124,Math.min(260,m*13+24)))}
 $('cols').replaceChildren(mk('col',{style:'width:56px'}),...w.map(v=>mk('col',{style:`width:${v}px`})),mk('col',{style:'width:104px'}));
 $('grid').style.minWidth=w.reduce((a,b)=>a+b,160)+'px';
 $('hr').replaceChildren(mk('th',{className:'no',textContent:'#',scope:'col'}),...w.map((_,j)=>{
  const L=letter(j+(S.c0||0)),nm=S.head?.[j]||'';
  const b=(k,t,on)=>{const e=mk('button',{type:'button',className:`btn btn-sm role-${k}`+(on?' active':''),textContent:t,title:`${L}열을 ${t} 열로 사용`});e.setAttribute('aria-pressed',on);e.onclick=()=>setRole(j,k);return e};
  return mk('th',{scope:'col',className:j===S.cn?'is-n':j===S.ct?'is-t':''},
   mk('div',{className:'cap',title:nm},mk('b',{textContent:L}),mk('span',{textContent:nm})),
   mk('div',{className:'btn-group btn-group-sm'},b('n','이름',j===S.cn),b('t','내용',j===S.ct)))}),
  mk('th',{className:'act',scope:'col',textContent:'위치'}));
 $('headOn').checked=!!S.head}
function drawRows(force){
 if(!S)return; // 상태를 불러오기 전에 크기 감지가 먼저 올 수 있다
 const n=shown.length,a=Math.max(0,Math.floor(box.scrollTop/RH)-8),b=Math.min(n,a+Math.ceil(box.clientHeight/RH)+18),k=a+'-'+b;
 if(!force&&k===range)return;range=k;
 const nc=ncol(),gap=h=>{const t=mk('tr',{className:'gap'},mk('td',{colSpan:nc+2}));t.firstChild.style.height=h+'px';return t};
 const f=[];if(a)f.push(gap(a*RH));
 for(let i=a;i<b;i++){const r=shown[i],tr=mk('tr',{className:(r.id===sel?'on ':'')+(used(r)?'':'off')});tr.dataset.id=r.id;
  tr.append(mk('th',{className:'no',scope:'row',textContent:r.no}));
  for(let j=0;j<nc;j++){const v=r.c[j]||'',td=mk('td',{textContent:v.replace(/\n/g,' ⏎ '),title:v.length>14?v:''});td.dataset.j=j;
   td.className=(j===S.cn?'is-n':j===S.ct?'is-t':'')+(cell&&cell.id===r.id&&cell.j===j?' cur':'');tr.append(td)}
  const p=pageNo.get(r.id),d=mk('button',{type:'button',className:'btn btn-sm del',textContent:'✕',title:'이 줄 삭제'});d.setAttribute('aria-label',`${r.no}번 줄 삭제`);
  tr.append(mk('td',{className:'act'},mk('span',{textContent:!used(r)?'제외':p?p+'장':'',title:used(r)?'':'내용이 비어 있어 롤링페이퍼에 넣지 않습니다'}),d));f.push(tr)}
 if(b<n)f.push(gap((n-b)*RH));
 if(!n)f.push(mk('tr',{},mk('td',{colSpan:nc+2,className:'empty',textContent:S.rows.length?'찾는 내용이 없습니다.':'데이터가 없습니다. 엑셀 파일을 올리거나 행을 추가하세요.'})));
 tbody.replaceChildren(...f)}
function filterRows(){const q=$('find').value.trim().toLowerCase();shown=q?S.rows.filter(r=>r.c.some(v=>v&&v.toLowerCase().includes(q))):S.rows}
function drawTabs(){const t=book&&book.SheetNames.length>1?book.SheetNames:[];
 $('tabs').hidden=!t.length;
 $('tabs').replaceChildren(...t.map(n=>{const b=mk('button',{type:'button',className:'nav-link'+(n===book.cur?' active':''),textContent:n});b.onclick=()=>{endEdit(true);book.cur=n;useSheet()};return mk('li',{className:'nav-item'},b)}))}
function table(){endEdit(false);filterRows();drawHeadRow();drawTabs();drawRows(true);
 const off=S.rows.filter(r=>!used(r)).length;$('n').textContent=`${S.rows.length-off}개`+(off?` · 제외 ${off}줄`:'');$('sampleNote').hidden=!S.sample}
// 표가 화면보다 넓으면 이름·내용 열이 먼저 보이게 옆으로 민다
function showRoles(){const j=S.cn<0?S.ct:Math.min(S.cn,S.ct),th=$('hr').children[j+1];if(th)box.scrollLeft=th.offsetLeft-56}
let rq=0;box.addEventListener('scroll',()=>{if(!rq)rq=requestAnimationFrame(()=>{rq=0;drawRows()})});
new ResizeObserver(()=>drawRows()).observe(box);

/* ---------- 열 지정, 제목 줄 ---------- */
function setRole(j,k){endEdit(true);keep();
 if(k==='n'){if(j===S.cn)S.cn=-1;else{if(j===S.ct)S.ct=S.cn>=0?S.cn:j?0:1;S.cn=j}}
 else if(j!==S.ct){if(j===S.cn)S.cn=S.ct;S.ct=j}
 S.rows.forEach(sync);S.sizes=null;S.sample=false;table();report();changed()}
$('headOn').onchange=()=>{endEdit(true);keep();
 if(S.head){S.rows.unshift(newRow([...S.head],S.hno||1));S.ncol=ncol();S.head=null}
 else if(S.rows.length){const r=S.rows.shift();S.ncol=ncol();S.head=r.c;S.hno=r.no}
 table();report();changed()};
function report(){const n=S.rows.filter(used).length;
 $('msg').textContent=n?`메시지 ${n}개를 배치합니다.`+(n<S.rows.length?` 내용이 빈 ${S.rows.length-n}줄은 뺐습니다.`:''):S.rows.length?'선택한 내용 열이 비어 있습니다. 표에서 다른 열을 골라 주세요.':''}

/* ---------- 칸 선택, 편집 ---------- */
function reveal(id,j){let i=shown.findIndex(r=>r.id===id);
 if(i<0){$('find').value='';filterRows();i=shown.findIndex(r=>r.id===id);if(i<0)return}
 const hh=$('hr').offsetHeight,y=i*RH,v=box.clientHeight-hh;
 if(y<box.scrollTop)box.scrollTop=y;else if(y+RH>box.scrollTop+v)box.scrollTop=y-v+RH*2;
 drawRows(true);
 if(j!=null){const td=tbody.querySelector(`tr[data-id="${id}"] td[data-j="${j}"]`);if(td){const l=td.offsetLeft-56,r=td.offsetLeft+td.offsetWidth+104;if(l<box.scrollLeft)box.scrollLeft=l;else if(r>box.scrollLeft+box.clientWidth)box.scrollLeft=Math.min(l,r-box.clientWidth)}}}
function edit(id,j){endEdit(true);openSheet();cell={id,j};reveal(id,j);
 const td=tbody.querySelector(`tr[data-id="${id}"] td[data-j="${j}"]`),r=S.rows.find(r=>r.id===id);if(!td||!r)return;
 const t=mk('textarea',{className:'cellin',value:r.c[j]||'',ariaLabel:`${letter(j+(S.c0||0))}열 ${r.no}줄 내용`});
 // 편집칸은 표 위에 띄워 스크롤해도 사라지지 않게 한다
 Object.assign(t.style,{left:td.offsetLeft+'px',top:td.offsetTop+'px',width:Math.max(td.offsetWidth,200)+'px'});
 const grow=()=>{t.style.height=RH+'px';t.style.height=Math.min(200,t.scrollHeight+3)+'px'};
 ed={t,id,j};box.append(t);grow();t.oninput=grow;t.onblur=()=>endEdit(true);
 t.onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'){e.stopPropagation();endEdit(false);box.focus()}
  else if(e.key==='Enter'){e.preventDefault();if(e.altKey||e.shiftKey){t.setRangeText('\n',t.selectionStart,t.selectionEnd,'end');grow()}else{endEdit(true);box.focus();move(1,0)}}
  else if(e.key==='Tab'){e.preventDefault();endEdit(true);box.focus();move(0,e.shiftKey?-1:1)}};
 t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length);
 if(t.offsetTop+t.offsetHeight>box.scrollTop+box.clientHeight)box.scrollTop=t.offsetTop+t.offsetHeight-box.clientHeight+8}
function endEdit(ok){if(!ed)return;const{t,id,j}=ed,v=t.value;ed=null;t.onblur=null;t.remove();
 const r=S.rows.find(r=>r.id===id);if(!ok||!r||(r.c[j]||'')===v)return;
 keep();while(r.c.length<j)r.c.push('');r.c[j]=v;sync(r);S.sample=false;table();changed()}
function move(dy,dx){if(!shown.length)return;const i=cell?shown.findIndex(r=>r.id===cell.id):-1;
 const q=shown[Math.max(0,Math.min(shown.length-1,i+dy))],j=Math.max(0,Math.min(ncol()-1,(cell?cell.j:0)+dx));
 cell={id:q.id,j};reveal(q.id,j);pick(q.id,'page')}
tbody.onclick=e=>{const tr=e.target.closest('tr[data-id]');if(!tr)return;const id=+tr.dataset.id,r=S.rows.find(r=>r.id===id);
 if(e.target.closest('.del')){keep();S.rows=S.rows.filter(q=>q!==r);if(sel===id)pick(null);table();report();changed();return}
 if(swap!=null&&swap!==id&&used(r)){swapWith(id);return}
 const td=e.target.closest('td[data-j]'),j=td?+td.dataset.j:cell?.j??S.ct;
 if(td&&cell&&cell.id===id&&cell.j===j&&sel===id){edit(id,j);return}
 cell={id,j};box.focus({preventScroll:true});pick(id,'page')};
box.onkeydown=e=>{if(e.target!==box)return;const m={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
 if(m){e.preventDefault();move(...m)}else if((e.key==='Enter'||e.key==='F2')&&cell){e.preventDefault();edit(cell.id,cell.j)}};
$('find').oninput=()=>{endEdit(true);filterRows();box.scrollTop=0;drawRows(true)};

/* ---------- 엑셀 읽기 ---------- */
const libs={};
const lib=(u,ok)=>ok()?Promise.resolve():libs[u]??=new Promise((r,j)=>{const s=document.createElement('script');s.src=u;s.onload=r;s.onerror=()=>{delete libs[u];j(Error('필요한 프로그램을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'))};document.head.append(s)});
function dsv(t,d){const R=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const h=t[i];if(q){if(h==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=h}else if(h==='"'&&!c)q=true;else if(h===d){r.push(c);c=''}else if(h==='\n'){r.push(c);R.push(r);r=[];c=''}else if(h!=='\r')c+=h}if(c||r.length){r.push(c);R.push(r)}return R}
const NAME=/이름|성명|성함|닉네임|멤버|보내는|보낸|작성자|직원|name|from/i,TEXT=/내용|메시지|메세지|편지|한마디|하고\s*싶은|글|문구|message|text/i;
function useGrid(raw,r0=0,c0=0){ // r0,c0: 엑셀에서 데이터가 시작하는 위치(실제 행 번호·열 문자 표시용)
 let g=raw.map((r,i)=>({no:r0+i+1,c:Array.from(r,c=>String(c??'').trim())})).filter(r=>r.c.some(Boolean));
 if(!g.length){$('msg').textContent='읽을 내용이 없습니다.';return}
 const n=g.reduce((m,r)=>{let k=r.c.length;while(k&&!r.c[k-1])k--;return Math.max(m,k)},0);g.forEach(r=>r.c.length=Math.min(r.c.length,n));
 let hr=-1,a=-1,b=-1;
 for(let i=0;i<Math.min(10,g.length)&&hr<0;i++){const s=g[i].c.map(c=>c.length<=20?c:'');const p=s.findIndex(c=>NAME.test(c)),q=s.findIndex((c,j)=>j!==p&&TEXT.test(c));if(p>=0&&q>=0){hr=i;a=p;b=q}}
 if(hr<0){const js=[...Array(n).keys()],sum=js.map(j=>g.reduce((s,r)=>s+(r.c[j]||'').length,0)),dig=j=>g.filter(r=>/^\d*$/.test(r.c[j]||'')).length>g.length*.6;
  b=js.reduce((m,j)=>sum[j]>sum[m]?j:m,0);a=js.find(j=>j!==b&&!dig(j)&&sum[j]>0)??-1}
 endEdit(false);keep();
 Object.assign(S,{head:hr<0?null:g[hr].c,hno:hr<0?0:g[hr].no,ncol:n,c0,cn:a,ct:b,sizes:null,sample:false});
 S.rows=g.slice(hr+1).map(r=>newRow(r.c,r.no));
 cell=null;$('find').value='';pick(null);box.scrollTop=0;openSheet();table();showRoles();report();changed()}
function useSheet(){const ws=book.Sheets[book.cur],ref=ws['!ref'],o=ref?XLSX.utils.decode_range(ref).s:{r:0,c:0};
 useGrid(XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:'',blankrows:true}),o.r,o.c);drawTabs()}
async function readFile(f){if(!f)return;$('msg').textContent='파일을 읽는 중입니다.';
 try{const buf=await f.arrayBuffer();
  if(/\.(csv|tsv|txt)$/i.test(f.name)){let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{t=new TextDecoder('euc-kr').decode(buf)}
   t=t.replace(/^\ufeff/,'');book=null;useGrid(dsv(t,t.split('\n')[0].includes('\t')?'\t':','));return}
  await lib('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',()=>self.XLSX);
  const b=XLSX.read(buf,{type:'array'});b.cur=b.SheetNames.find(n=>b.Sheets[n]['!ref'])||b.SheetNames[0];
  book=b;useSheet()
 }catch(e){$('msg').textContent='파일을 읽지 못했습니다. '+(e.message||'')}}

import * as duckdb from 'https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm';
const $=s=>document.querySelector(s), fmt=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}),num=v=>v==null?'—':fmt.format(v);
function won(v){if(v==null)return'—';let n=Math.floor(Math.abs(v)),a=[];const jo=Math.floor(n/1e12);if(jo){a.push(num(jo)+'조');n%=1e12;}const eok=Math.floor(n/1e8);if(eok){a.push(num(eok)+'억');n%=1e8;}const man=Math.floor(n/1e4);if(man)a.push(num(man)+'만원');return a.length?a.join(' '):num(Math.round(v))+'원';}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const years=Array.from({length:8},(_,i)=>2019+i),colors=document.documentElement.dataset.theme==='dark'?['#459d8d','#b8874e','#7999ad','#93a768','#bb806e','#91aea1','#8c83ac','#bdc5b3']:['#176f63','#a76f3d','#527a96','#788d4c','#a5614c','#78978a','#6a628a','#8798a6'];
const options=(all=true)=> (all?'<option value="all">전체 연도</option>':'')+years.map(y=>'<option value="'+y+'">'+y+'년'+(y===2026?' (11월까지)':'')+'</option>').join('');
const charts=new Map(), widths=new Map();
function graph(el,fig){
 if(!fig)return;let c=charts.get(el);if(!c){c=echarts.init(el);charts.set(el,c);}
 const base={color:colors,textStyle:{fontFamily:'Noto Sans KR, sans-serif',fontSize:11},tooltip:{backgroundColor:'#14211f',borderWidth:0,textStyle:{color:'#fff'},showDelay:0,hideDelay:0,transitionDuration:0,extraCssText:'opacity:1 !important;box-shadow:0 6px 18px rgba(0,0,0,.38);z-index:9999'},legend:{top:0},grid:{left:62,right:22,top:34,bottom:35}};
 let opt={...base};
 if(fig.kind==='sankey'){
  opt.legend={show:false};opt.tooltip={...base.tooltip,trigger:'item',formatter:p=>p.dataType==='edge'?esc(p.data.source)+' → '+esc(p.data.target)+'<br>'+won(p.data.value):esc(p.name)+'<br>'+won(p.value)};
  opt.series=[{type:'sankey',data:fig.nodes,links:fig.links,top:18,bottom:18,left:12,right:110,nodeWidth:14,nodeGap:10,emphasis:{focus:'adjacency'},lineStyle:{color:'gradient',opacity:.45},label:{fontSize:12,color:document.documentElement.dataset.theme==='dark'?'#e8eeec':'#26322f',textBorderColor:document.documentElement.dataset.theme==='dark'?'#14211f':'#f4f6f2',textBorderWidth:2}}];
 }else if(fig.kind==='pie'||fig.kind==='evidence'){
  opt.legend=fig.kind==='evidence'?{show:false}:{bottom:0,type:'scroll',textStyle:{fontSize:10}};opt.tooltip={...base.tooltip,trigger:'item',formatter:p=>esc(p.name)+'<br><b>'+(fig.kind==='evidence'?num(p.value)+'건':won(p.value))+'</b><br>'+num(p.percent)+'%'};
  opt.series=fig.series.map(s=>({...s,radius:['38%','67%'],center:['50%','42%'],label:{show:false},emphasis:{label:{show:true,formatter:'{b}',fontSize:10}}}));
 }else if(fig.kind==='rank'){
  opt.grid={left:120,right:20,top:8,bottom:32};opt.legend={show:false};opt.xAxis={type:'value',axisLabel:{formatter:v=>v>=1e8?num(v/1e8)+'억':num(v/1e4)+'만'}};opt.yAxis={type:'category',data:[...fig.labels].reverse(),axisLabel:{width:110,overflow:'truncate',fontSize:10}};opt.series=fig.series.map(s=>({...s,data:[...s.data].reverse(),barMaxWidth:15}));opt.tooltip={...base.tooltip,trigger:'item',formatter:p=>esc(p.name)+'<br><b>'+won(p.value)+'</b>'};
 }else{
  opt.xAxis={type:'category',data:fig.labels,axisTick:{show:false}};opt.yAxis={type:'value',axisLabel:{formatter:v=>fig.kind==='percent'?num(v)+'%':fig.kind==='count'?num(v)+'개':num(v/1e8)+'억'},splitLine:{lineStyle:{color:'#e6ece6'}}};opt.series=fig.series.map(s=>({...s,name:s.name==='광고료'?'광고비':s.name,symbolSize:7,barMaxWidth:30}));
  if(fig.kind==='count'){opt.legend={show:false};opt.yAxis={type:'value',axisLabel:{formatter:v=>num(v)+'개'},splitLine:{lineStyle:{color:'#e6ece6'}}};opt.series=fig.series.map(s=>({...s,symbolSize:8,lineStyle:{width:3}}));}
  if(fig.kind==='annual'){opt.grid={left:63,right:63,top:34,bottom:32};opt.yAxis=[opt.yAxis,{type:'value',axisLabel:{formatter:v=>num(v)+'건'},splitLine:{show:false}}];opt.series[1].yAxisIndex=1;opt.series[1].itemStyle={color:colors[2]};}
  opt.tooltip={...base.tooltip,trigger:'axis',formatter:p=>esc(p[0]?.axisValue)+'년<br>'+p.map(x=>esc(x.seriesName)+' : <b>'+(fig.kind==='percent'?num(x.value)+'%':fig.kind==='count'?num(x.value)+'개':x.seriesName==='집행 건수'?num(x.value)+'건':won(x.value))+'</b>').join('<br>')};
 }c.setOption(opt,true);window.dispatchEvent(new Event('charts-ready'));
}
function metrics(el,m){el.innerHTML=[['광고비(수수료 제외)',won(m.amount)],['집행 건수',num(m.count)+'건'],['집행 기관',num(m.agencies)+'개'],['원자료 총계(VAT 포함)',won(m.total)]].map(([k,v])=>'<article><span>'+k+'</span><strong>'+v+'</strong></article>').join('');}
const headings=['연도','원본 행','기관분류','기관명','매체구분','매체명','광고명','광고비','수수료','총계(VAT포함)','광고시작일','광고종료일'];
const defaultWidths=[65,82,110,145,95,150,270,120,105,140,112,112,140,170];
function drawTable(t,cols,rows,sort,dir,onSort){
 const key=t.id||'details';t.className='detail-table';t.style.tableLayout='fixed';
 const w=cols.map((_,i)=>widths.get(key+':'+i)||defaultWidths[i]||130);t.style.width=w.reduce((a,b)=>a+b,0)+'px';
 t.innerHTML='<colgroup>'+w.map(v=>'<col style="width:'+v+'px">').join('')+'</colgroup><thead><tr>'+cols.map((c,i)=>'<th aria-sort="'+(sort===i?(dir===1?'ascending':'descending'):'none')+'"><button class="sort-header" data-sort="'+i+'">'+esc(c)+' '+(sort===i?(dir===1?'▲':'▼'):'↕')+'</button><span class="resize-handle"></span></th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>{const val=i>=7&&i<=9?num(v):String(v??'');return'<td class="'+(i>=7&&i<=9?'num':'')+'" title="'+esc(val)+'">'+esc(val)+'</td>';}).join('')+'</tr>').join('')+'</tbody>';
 if(!rows.length)t.querySelector('tbody').innerHTML='<tr><td colspan="'+cols.length+'">조건에 맞는 자료가 없습니다.</td></tr>';
 t.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>onSort(Number(b.dataset.sort)));
 t.querySelectorAll('.resize-handle').forEach((h,i)=>{h.onpointerdown=e=>{e.preventDefault();h.setPointerCapture(e.pointerId);const start=e.clientX,col=t.querySelectorAll('col')[i],initial=col.getBoundingClientRect().width;const move=ev=>{const v=Math.max(50,initial+ev.clientX-start);widths.set(key+':'+i,v);col.style.width=v+'px';t.style.width=Array.from(t.querySelectorAll('col')).reduce((a,c)=>a+parseFloat(c.style.width),0)+'px';};h.onpointermove=move;h.onpointerup=h.onpointercancel=()=>h.onpointermove=null;};h.ondblclick=()=>{widths.delete(key+':'+i);t.querySelectorAll('col')[i].style.width=(defaultWidths[i]||130)+'px';t.style.width=Array.from(t.querySelectorAll('col')).reduce((a,c)=>a+parseFloat(c.style.width),0)+'px';};});
}
function setupCase(section,caseData){
 const root=$(section);if(!root)return;const year=root.querySelector('.case-year'), search=root.querySelector('.case-search');year.innerHTML=options();search.innerHTML='<h3>개별 집행 내역</h3><div class="paper-controls"><label>기관·매체·광고명 검색<input placeholder="검색어"></label><button class="secondary reset">전체 검색</button></div><p class="paper-note result-count"></p><div class="paper-table-wrap"><table id="'+root.id+'-table"></table></div><div class="paper-pagination"><button class="secondary prev">이전</button><span class="page"></span><button class="secondary next">다음</button></div>';
 const input=search.querySelector('input'),table=search.querySelector('table'),prev=search.querySelector('.prev'),next=search.querySelector('.next');
 let results=[],offset=0,sort=0,dir=-1;
 graph(root.querySelector('.annual'),caseData.annual_figure);
 function refreshView(){const view=caseData.views[year.value];metrics(root.querySelector('.case-metrics'),view.metrics);graph(root.querySelector('.agencies'),view.agencies);graph(root.querySelector('.media'),view.media);filter();}
 function filter(){const q=input.value.trim().toLowerCase();results=caseData.rows.filter(r=>(year.value==='all'||r[0]===Number(year.value))&&(!q||[r[3],r[5],r[6]].some(v=>String(v).toLowerCase().includes(q))));results.sort((a,b)=>{const x=a[sort],y=b[sort];return dir*(typeof x==='number'?x-y:String(x).localeCompare(String(y),'ko'))||a[0]-b[0]||a[1]-b[1];});offset=0;render();}
 function render(){drawTable(table,headings,results.slice(offset,offset+100),sort,dir,i=>{dir=sort===i?-dir:1;sort=i;filter();});search.querySelector('.result-count').textContent=num(results.length)+'건 · '+won(results.reduce((a,r)=>a+r[7],0))+' · 표 열 제목 클릭 정렬, 경계 드래그 너비 조절';search.querySelector('.page').textContent=results.length?num(offset+1)+'–'+num(Math.min(offset+100,results.length))+' / '+num(results.length)+'건':'0건';prev.disabled=offset===0;next.disabled=offset+100>=results.length;}
 year.onchange=refreshView;input.oninput=filter;search.querySelector('.reset').onclick=()=>{year.value='all';input.value='';refreshView();};prev.onclick=()=>{if(offset>0){offset-=100;render();}};next.onclick=()=>{if(offset+100<results.length){offset+=100;render();}};refreshView();
}
let ann,db,connection,annOffset=0,annTotal=0,annBusy=false,annSort=1,annDir=1,annConditions=null;
const membershipCache=new Map();let annResultKey='',annResultsReady=false;
const columnSql=['data_year','source_row','"기관분류"','"기관명"','"매체구분"','"매체명"','"광고명"','"광고료"','"수수료"','"총계(VAT포함)"','"광고시작일"','"광고종료일"','evidence_type','evidence_image'];
const annHead=[...headings,'분류 근거','시안 파일'];
function quote(v){return "'"+String(v).replaceAll("'","''")+"'";}
async function connect(){if(connection)return;const bundle=await duckdb.selectBundle(duckdb.getJsDelivrBundles());const worker=new Worker(URL.createObjectURL(new Blob(['importScripts("'+bundle.mainWorker+'");'],{type:'text/javascript'})));db=new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(),worker);await db.instantiate(bundle.mainModule,bundle.pthreadWorker);connection=await db.connect();}
async function getMembers(y){if(!membershipCache.has(y)){const r=await fetch('data/anniversary-'+y+'.json');if(!r.ok)throw Error('창간광고 판정 목록 다운로드 실패');membershipCache.set(y,await r.json());}return membershipCache.get(y);}
const evidenceLabels={'광고명 기반':'광고 제목에 창간 표시','동일 집행 추정':'같은 시기 집행 내용 비교','시안 대조 추정':'확보한 광고 지면 비교','시안 대조 A 승인':'지면 대조 후 사용자 확인'};
function annView(){
 const y=$('#ann-year').value,v=ann.views[y];metrics($('#ann-metrics'),v.metrics);for(const key of ['agencies','outlets','media','flow'])graph($('#ann-'+key),v[key]);
 const years=ann.annual,labels=years.map(x=>x.year),dark=document.documentElement.dataset.theme==='dark',accent=dark?'#efd28d':'#b17a27',surface=dark?'#17231f':'#fff';
 const highlight=(x,key)=>String(x.year)===y?{value:x[key],symbolSize:15,itemStyle:{color:accent,borderColor:surface,borderWidth:3}}:x[key];
 const annualData=years.map(x=>String(x.year)===y?{value:x.amount,itemStyle:{color:accent,borderColor:surface,borderWidth:2}}:x.amount);
 const countData=years.map(x=>String(x.year)===y?{value:x.count,symbolSize:13,itemStyle:{color:accent,borderColor:surface,borderWidth:3}}:x.count);
 graph($('#ann-annual'),{kind:'annual',labels,series:[{name:'광고비',type:'bar',data:annualData},{name:'집행 건수',type:'line',symbolSize:7,data:countData}]});
 graph($('#ann-share'),{kind:'percent',labels,series:[{name:'광고비 비중',type:'line',data:years.map(x=>highlight(x,'share_amount'))},{name:'건수 비중',type:'line',data:years.map(x=>highlight(x,'share_count'))}]});
 graph($('#ann-outlet-count'),{kind:'count',labels,series:[{name:'집행 매체 수',type:'line',data:years.map(x=>highlight(x,'outlets'))}]});
 $('#ann-annual').closest('.paper-card').querySelector('h3').textContent='연도별 창간광고 광고비·건수';
 $('#ann-share').closest('.paper-card').querySelector('h3').textContent=y==='all'?'전체 정부광고 대비 비중':y+'년 전체 정부광고 대비 비중';
 $('#ann-outlet-count').closest('.paper-card').querySelector('h3').textContent=y==='all'?'창간광고를 받은 매체 수':y+'년 창간광고 매체 수';
}
async function annSearch(reset=true){
 if(!ann||annBusy)return;annBusy=true;$('#ann-search-btn').disabled=true;$('#ann-prev').disabled=true;$('#ann-next').disabled=true;$('#ann-status').textContent='선택한 조건으로 원자료를 검색하고 있습니다…';
 try{
 if(reset){annOffset=0;annConditions={year:Number($('#ann-raw-year').value),q:$('#ann-query').value.trim(),type:$('#ann-type').value};}
 const {year,q,type}=annConditions, members=await getMembers(year), selected=type===''?members:members.filter(r=>r[1]===Number(type)), key=[year,q,type].join('|');
 if(!selected.length){annTotal=0;drawTable($('#ann-table'),annHead,[],annSort,annDir,()=>{});$('#ann-status').textContent='조건에 해당하는 자료가 없습니다.';$('#ann-page').textContent='0건';return;}
 await connect();if(!annResultsReady||annResultKey!==key){const url=new URL('data/ads-'+year+'.parquet',location.href).href;const values=selected.map(([row,t,i])=>'('+row+','+quote(ann.types[t])+','+quote(i>=0?ann.images[i]:'')+')').join(',');const filter=q?' WHERE ("기관명" ILIKE '+quote('%'+q+'%')+' OR "매체명" ILIKE '+quote('%'+q+'%')+' OR "광고명" ILIKE '+quote('%'+q+'%')+')':'';await connection.query('CREATE OR REPLACE TEMP TABLE ann_filtered AS SELECT a.*,m.evidence_type,m.evidence_image FROM read_parquet('+quote(url)+') a JOIN (VALUES '+values+') m(source_row,evidence_type,evidence_image) USING(source_row)'+filter);annResultKey=key;annResultsReady=true;}
 const stats=(await connection.query('SELECT COUNT(*) AS n,COALESCE(SUM("광고료"),0) AS amount FROM ann_filtered')).toArray()[0];annTotal=Number(stats.n);
 const rows=(await connection.query('SELECT '+columnSql.map((c,i)=>c+' AS c'+i).join(',')+' FROM ann_filtered ORDER BY '+columnSql[annSort]+(annDir===1?' ASC':' DESC')+' NULLS LAST,source_row LIMIT 100 OFFSET '+annOffset)).toArray().map(r=>columnSql.map((_,i)=>{let v=r['c'+i];if(i===12)v=evidenceLabels[v]||v;return typeof v==='bigint'?Number(v):v;}));
 drawTable($('#ann-table'),annHead,rows,annSort,annDir,i=>{if(annBusy)return;annDir=annSort===i?-annDir:1;annSort=i;annOffset=0;annSearch(false);});$('#ann-status').textContent=year+'년 · '+num(annTotal)+'건 · 광고비 '+won(Number(stats.amount))+' · 열 제목 클릭 정렬, 경계 드래그 너비 조절';$('#ann-page').textContent=annTotal?num(annOffset+1)+'–'+num(annOffset+rows.length)+' / '+num(annTotal)+'건':'0건';
 }catch(e){$('#ann-status').textContent='조회 오류: '+e.message;annTotal=0;}finally{annBusy=false;$('#ann-search-btn').disabled=false;$('#ann-prev').disabled=annOffset===0;$('#ann-next').disabled=annOffset+100>=annTotal;}
}
function setupAnn(d){ann=d;$('#ann-year').innerHTML=options();$('#ann-raw-year').innerHTML=options(false);$('#ann-raw-year').value='2025';$('#ann-type').innerHTML+=[...ann.types].map((t,i)=>'<option value="'+i+'">'+esc(evidenceLabels[t]||t)+'</option>').join('');graph($('#ann-annual'),d.annual_figure);graph($('#ann-share'),d.share_figure);annView();
 $('#ann-year').onchange=()=>{annView();if($('#ann-year').value!=='all')$('#ann-raw-year').value=$('#ann-year').value;};
 $('#ann-search-btn').onclick=()=>annSearch();$('#ann-query').onkeydown=e=>{if(e.key==='Enter')annSearch();};$('#ann-prev').onclick=()=>{if(!annBusy&&annOffset>0){annOffset-=100;annSearch(false);}};$('#ann-next').onclick=()=>{if(!annBusy&&annOffset+100<annTotal){annOffset+=100;annSearch(false);}};
}
window.addEventListener('resize',()=>charts.forEach(c=>c.resize()));
fetch('./data/cases.json?v=20261230-rev8').then(r=>r.json()).then(d=>{setupCase('#sky',d.sky);setupCase('#law',d.law);}).catch(e=>document.querySelectorAll('.case-metrics').forEach(el=>el.textContent='자료 로딩 오류: '+e.message));
if($('#ann-metrics'))fetch('./data/anniversary.json').then(r=>r.json()).then(setupAnn).catch(e=>{if($('#ann-metrics'))$('#ann-metrics').textContent='자료 로딩 오류: '+e.message;});
function pairMeetings(items){const out=[];for(let i=0;i<items.length;i++){const a=items[i],b=items[i+1],asks=/(질의|문제 제기|지적|질문)/.test(a.topic||'');if(asks&&b&&a.district===b.district&&a.date===b.date&&Number(b.source_row)===Number(a.source_row)+1&&/(답변|설명|검토|보고)/.test(b.topic||'')){out.push({pair:[a,b]});i++;}else out.push({pair:[a]});}return out;}
function meetingSpeaker(m){return (m.speaker||'')+(m.committee?' ('+m.committee+')':'');}
function meetingMarkup(group){const pair=group.pair;if(pair.length===1){const m=pair[0];return '<details class="meeting-item"><summary><span>'+esc(m.district)+' · '+esc(m.date)+' · '+esc(meetingSpeaker(m))+'</span><b>'+esc(m.topic)+'</b></summary><blockquote>'+esc(m.quote)+'</blockquote><a href="'+esc(m.url)+'" target="_blank" rel="noopener">회의록 원문에서 발언 보기 ↗</a></details>';}
return '<details class="meeting-item meeting-pair-item"><summary><span>'+esc(pair[0].district)+' · '+esc(pair[0].date)+' · 질의와 답변</span><b>'+esc(pair[0].topic.replace(/에 대한 질의|에 대한 문제 제기|에 대한 지적/g,''))+'</b></summary><div class="meeting-pair">'+pair.map((m,i)=>'<section><small>'+(i===0?'질의':'답변')+' · '+esc(meetingSpeaker(m))+'</small><blockquote>'+esc(m.quote)+'</blockquote><a href="'+esc(m.url)+'" target="_blank" rel="noopener">'+(i===0?'질의':'답변')+' 원문 ↗</a></section>').join('')+'</div></details>';}
function setExpand(button,list,step){if(!button||!list)return;button.onclick=()=>{const collapsed=list.dataset.collapsed==='true';list.dataset.collapsed=collapsed?'false':'true';button.textContent=collapsed?'접기':'더 보기';button.setAttribute('aria-expanded',String(collapsed));};}
function renderPage(items,container,top,bottom,renderItem){const per=6;let page=0;function paint(){const total=Math.max(1,Math.ceil(items.length/per)),start=page*per;container.innerHTML=items.slice(start,start+per).map(renderItem).join('');[top,bottom].forEach((el,idx)=>{el.innerHTML='<button class="secondary" '+(page===0?'disabled':'')+' data-step="-1">이전</button><span>'+num(page+1)+' / '+num(total)+'쪽 · '+num(items.length)+'개</span><button class="secondary" '+(page+1>=total?'disabled':'')+' data-step="1">다음</button>';el.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{page=Math.max(0,Math.min(total-1,page+Number(b.dataset.step)));paint();container.scrollIntoView({block:'nearest'});});});}paint();}
if($('#ann-meetings-list'))fetch('./data/public-records.json?v=20261228-etoday-pathfix').then(r=>r.json()).then(d=>{const box=$('#ann-meetings-list'),meetings=pairMeetings(d.meetings),gallery=$('#ad-gallery');renderPage(meetings,box,$('#meeting-pager-top'),$('#meeting-pager-bottom'),meetingMarkup);renderPage(d.media,gallery,$('#gallery-pager-top'),$('#gallery-pager-bottom'),m=>'<figure><button type="button" class="zoom-button" aria-label="'+esc(m.title)+' 크게 보기"><img loading="eager" src="./media/'+encodeURIComponent(m.file)+'?v=20261230-raster-v3" alt="'+esc(m.title)+'"></button><figcaption>'+esc(m.title)+'</figcaption></figure>');});
fetch('./data/evidence.json').then(r=>r.json()).then(d=>document.querySelectorAll('[data-evidence]').forEach(img=>{const src=d[img.dataset.evidence];if(src){img.src=src;img.onclick=()=>{const w=window.open();if(w){const p=w.document.createElement('img');p.src=src;p.style.maxWidth='100%';w.document.body.append(p);}}}})).catch(()=>{});


const galleryZoom=document.createElement('dialog');galleryZoom.className='gallery-zoom';galleryZoom.innerHTML='<button type="button" class="zoom-close" aria-label="닫기">닫기 ×</button><img alt="">';document.body.append(galleryZoom);galleryZoom.addEventListener('click',e=>{if(e.target===galleryZoom||e.target.closest('.zoom-close'))galleryZoom.close()});document.addEventListener('click',e=>{const b=e.target.closest('.zoom-button');if(!b)return;const img=b.querySelector('img');galleryZoom.querySelector('img').src=img.currentSrc||img.src;galleryZoom.querySelector('img').alt=img.alt;galleryZoom.showModal()});

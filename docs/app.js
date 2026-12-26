let duckdb;

const $ = (s) => document.querySelector(s);
const fmt = new Intl.NumberFormat('ko-KR');
const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
let summary, db, conn, pageOffset = 0, currentSql = '', results = [], totalRows = 0, sqlMode = false, sortColumn = '', sortDir = 'ASC', busy = false;
const widths = new Map();
let fastData=null,currentView=null,pendingSearch=false;
const exactWon = v => fmt.format(Number(v ?? 0)) + '원';
function koreanWon(value) {
  let n=Math.round(Math.abs(Number(value||0))), out=[];
  for(const [unit,base] of [['조',1e12],['억',1e8],['만',1e4]]) {
    const part=Math.floor(n/base);if(part){out.push(fmt.format(part)+unit);n%=base;}
  }
  if(n)out.push(fmt.format(n));
  return (Number(value)<0?'−':'')+(out.length?out.join(' '):'0')+'원';
}
const chartFor = el => echarts.getInstanceByDom(el) || echarts.init(el);
const lightColors=['#0a695d','#c5df72','#e88852','#537c99','#8ca79b','#d7b5a2','#273b38','#b7c6d2','#abbf50','#795e87'];
const darkColors=['#62cdb5','#b9db68','#eda06e','#8fbade','#9dbeb0','#e2bead','#91b4a5','#c2d5e2','#bcd35f','#bd98cf'];
const isDark=()=>document.documentElement.dataset.theme==='dark';
let color=isDark()?darkColors:lightColors;
const chartTone=()=>isDark()?'#d1ded8':'#43554e';
const chartLine=()=>isDark()?'#40534a':'#dce5df';
function setChart(el,o){
 const tone=chartTone(),lineColor=chartLine();
 const axis=a=>({...a,axisLabel:{...a.axisLabel,color:tone,fontSize:Math.max(10,a.axisLabel?.fontSize??10)},axisLine:{...a.axisLine,lineStyle:{...a.axisLine?.lineStyle,color:lineColor}},splitLine:{...a.splitLine,lineStyle:{...a.splitLine?.lineStyle,color:lineColor}}});
 for(const k of ['xAxis','yAxis'])if(o[k])o[k]=Array.isArray(o[k])?o[k].map(axis):axis(o[k]);
 o.textStyle={...o.textStyle,color:tone};if(o.legend)o.legend={...o.legend,textStyle:{...o.legend.textStyle,color:tone,fontSize:10},pageTextStyle:{color:tone},pageIconColor:isDark()?'#b9d9cf':'#44645a',pageIconInactiveColor:isDark()?'#63796f':'#9baca4'};
 chartFor(el).setOption(o,true);
}

function shortWon(value) {
  const v = Number(value || 0);
  if (Math.abs(v) >= 1e12) return (v / 1e12).toFixed(2) + '조';
  if (Math.abs(v) >= 1e8) return (v / 1e8).toFixed(0) + '억';
  return fmt.format(Math.round(v));
}
function setMetric(view = summary) {
  $('#metric-rows').textContent = fmt.format(view.rows) + '건';
  const amount=view.years.reduce((a,d)=>a+d.amount,0); $('#metric-amount').textContent = koreanWon(amount); $('#metric-amount').title=exactWon(amount);
  $('#cutoff').textContent = `자료 기준 ${summary.source_cutoff}`;
  $('#build-date').textContent = `데이터 변환 ${summary.built_at.slice(0,10)}`;
}
function optionBase() { return {animationDuration:180,animationDurationUpdate:130,textStyle:{fontFamily:"'Noto Sans KR', sans-serif",color:chartTone()}, tooltip:{trigger:'item',backgroundColor:isDark()?'#24362f':'#fff',borderColor:isDark()?'#547367':'#dce3dd',borderWidth:1,textStyle:{color:isDark()?'#f0f6f3':'#14211f',fontSize:12},formatter:p=>`${escapeHtml(p.name)}<br><b>${koreanWon(p.value)}</b>${p.percent!=null?` · ${p.percent}%`:''}`}}; }
function line(el, labels, values, unit='조 원') { setChart(el,{...optionBase(),grid:{left:52,right:16,top:18,bottom:27},xAxis:{type:'category',data:labels,axisLine:{lineStyle:{color:'#cbd5ce'}},axisTick:{show:false},axisLabel:{fontSize:10}},yAxis:{type:'value',axisLabel:{fontSize:9,formatter:v=>+(v/1e12).toFixed(2)+unit},splitLine:{lineStyle:{color:'#edf1ed'}}},series:[{type:'line',data:values,smooth:.32,symbolSize:7,lineStyle:{width:3,color:color[0]},itemStyle:{color:color[0]},areaStyle:{color:'rgba(10,105,93,.08)'}}]}); }
function bar(el, data, horizontal=true, type='bar') { const d=[...data].reverse(); const isScatter=type==='scatter'; const series={type,data:isScatter?d.map((x,i)=>[i+1,x.amount,x.name]):d.map(x=>x.amount),itemStyle:{color:p=>isScatter?color[0]:color[p.dataIndex%color.length],borderRadius:horizontal?[0,3,3,0]:0},barMaxWidth:15};if(isScatter)series.symbolSize=9; setChart(el,{...optionBase(),grid:{left:horizontal?90:32,right:15,top:12,bottom:horizontal?28:36},xAxis:horizontal?{type:'value',axisLabel:{fontSize:10,hideOverlap:true,formatter:v=>shortWon(v)},splitLine:{lineStyle:{color:'#edf1ed'}}}:{type:'category',data:d.map(x=>x.name),axisLabel:{fontSize:9,rotate:25},axisTick:{show:false},axisLine:{lineStyle:{color:'#cbd5ce'}}},yAxis:horizontal?{type:'category',data:d.map(x=>x.name),axisLabel:{fontSize:10,overflow:'truncate',width:83},axisTick:{show:false},axisLine:{show:false}}:{type:'value',axisLabel:{fontSize:10,hideOverlap:true,formatter:v=>shortWon(v)},splitLine:{lineStyle:{color:'#edf1ed'}}},series:[series]}); }
function pie(el, data, radius=['42%','68%'], type='pie') { setChart(el,{...optionBase(),legend:{bottom:0,type:'scroll',selectedMode:false,textStyle:{fontSize:9},itemWidth:8,itemHeight:8},series:[{type,data:data.map((d,i)=>({...d,itemStyle:{color:color[i%color.length]}})),radius,center:['50%','44%'],label:{show:false},emphasis:{label:{show:true,fontSize:11,fontWeight:600}}}]}); }
function charts(view = summary) {
  currentView=view;color=isDark()?darkColors:lightColors;const ys=view.years;
  document.querySelectorAll('.chart').forEach(el=>chartFor(el).clear());
  line($('#year-chart'),ys.map(x=>x.year),ys.map(x=>x.amount));
  setChart($('#type-chart'),{...optionBase(),legend:{bottom:0,type:'scroll',selectedMode:false,textStyle:{fontSize:9},itemWidth:8,itemHeight:8},series:[{type:'pie',radius:['45%','72%'],center:['50%','44%'],data:view.by_agency_type.map((d,i)=>({...d,name:d.name,value:d.amount,itemStyle:{color:color[i%color.length]}})),label:{show:false}}]});
  setChart($('#media-chart'),{...optionBase(),series:[{type:'treemap',nodeClick:false,roam:false,left:8,right:8,top:8,bottom:8,data:view.by_media_type.map((d,i)=>({...d,value:d.amount,itemStyle:{color:color[i%color.length]},label:{color:isDark()||[1,2,4,5,7,8].includes(i%color.length)?'#152721':'#fff'}})),breadcrumb:{show:false},label:{show:true,fontSize:12,fontWeight:'bold',textBorderWidth:0,formatter:'{b}'},upperLabel:{show:false},itemStyle:{borderColor:isDark()?'#253730':'#fff',borderWidth:2,gapWidth:2}}]});
  bar($('#agency-chart'),view.top_agencies.slice(0,10));
  bar($('#outlet-chart'),view.top_outlets.slice(0,10));
  const growth=(view.presentation?.growth_pct ?? ys.map((x,i)=>i && ys[i-1].amount && x.year-ys[i-1].year===1?+((x.amount/ys[i-1].amount-1)*100).toFixed(1):null)).map((v,i)=>ys[i].year===2026?null:v);
  setChart($('#growth-chart'),{...optionBase(),tooltip:{...optionBase().tooltip,formatter:p=>escapeHtml(p.name)+'<br><b>'+p.value+'%</b>'+(Number(p.name)===2026?'<br>2026년 11월 30일 기준':'')},grid:{left:38,right:14,top:18,bottom:27},xAxis:{type:'category',data:ys.slice(1).map(x=>x.year),axisLabel:{fontSize:9},axisTick:{show:false}},yAxis:{type:'value',axisLabel:{fontSize:9,formatter:v=>v+'%'},splitLine:{lineStyle:{color:'#edf1ed'}}},series:[{type:'bar',data:growth.slice(1),barWidth:18,itemStyle:{color:p=>p.value>=0?color[0]:color[2],borderRadius:[3,3,0,0]},label:{show:true,position:'top',fontSize:11,color:chartTone(),textBorderWidth:0,textBorderColor:'transparent',formatter:'{c}%'}}]});
  const scatter=view.top_agencies.slice(0,10);setChart($('#scatter-chart'),{...optionBase(),grid:{left:43,right:14,top:15,bottom:28},xAxis:{type:'value',name:'순위',min:1,max:Math.max(2,scatter.length),axisLabel:{fontSize:9},splitLine:{show:false}},yAxis:{type:'value',axisLabel:{fontSize:10,hideOverlap:true,formatter:v=>shortWon(v)},splitLine:{lineStyle:{color:'#edf1ed'}}},tooltip:{...optionBase().tooltip,formatter:p=>`${escapeHtml(scatter[p.dataIndex]?.name||'')}<br><b>${koreanWon(p.value[1])}</b>`},series:[{type:'scatter',symbolSize:11,data:view.presentation?.agency_scatter ?? scatter.map((x,i)=>[i+1,x.amount]),itemStyle:{color:color[0]}}]});
  const top=view.by_agency_type.slice(0,7); pie($('#share-chart'),top.map(x=>({name:x.name,value:x.amount})),['18%','67%']);
  const yearChart=chartFor($('#year-chart'));yearChart.off('click');
  yearChart.on('click',p=>{const y=String(p.name);if(!summary.years.some(d=>String(d.year)===y))return;$('#year-filter').value=$('#year-filter').value===y?'':y;runSearch();});
  for (const [id, filter] of [['#media-chart','#media-filter'],['#type-chart','#type-filter'],['#share-chart','#type-filter']]) {
    const chart=chartFor($(id));chart.off('click');chart.on('click',p=>{if(!p.name || !Array.from($(filter).options).some(o=>o.value===p.name))return;$(filter).value=$(filter).value===p.name?'':p.name;runSearch();});
  }
}
function populateFilters() {
  for (const y of summary.years) $('#year-filter').insertAdjacentHTML('beforeend',`<option value="${y.year}">${y.year}년</option>`);
  for (const [sel, data] of [['#type-filter',summary.by_agency_type],['#media-filter',summary.by_media_type]]) for (const d of data) if (d.name) $(sel).insertAdjacentHTML('beforeend',`<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`);
  const words=[...new Set([...summary.top_agencies,...summary.top_outlets].map(x=>x.name).filter(Boolean))].slice(0,100);
  $('#suggestions').innerHTML=words.map(x=>`<option value="${escapeHtml(x)}">`).join('');
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
async function openDb() {
  if (conn) return;
  $('#result-status').textContent='브라우저에서 분석 엔진을 준비하고 있습니다…';
  duckdb??=await import('https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm');
  const bundles=duckdb.getJsDelivrBundles(); const bundle=await duckdb.selectBundle(bundles);
  const workerUrl=URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`],{type:'text/javascript'}));
  const worker=new Worker(workerUrl); db=new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(),worker);
  await db.instantiate(bundle.mainModule,bundle.pthreadWorker); conn=await db.connect();
  const files=summary.years.map(x=>`'${new URL(`data/${x.file}`,location.href).href.replaceAll("'","''")}'`).join(',');
  await conn.query(`CREATE VIEW ads AS SELECT * FROM read_parquet([${files}]);`);
}
function quote(s) { return `'${String(s).replaceAll("'","''")}'`; }
function filtersNow(){return {y:$('#year-filter').value,t:$('#type-filter').value,m:$('#media-filter').value,q:$('#search-text').value.trim()};}
function whereFromFilters(f=filtersNow()){
 const {y,t,m,q}=f,clauses=[];
 if(y)clauses.push(`data_year=${Number(y)}`);if(t)clauses.push(`"기관분류"=${quote(t)}`);if(m)clauses.push(`"매체구분"=${quote(m)}`);
 if(q){const z=quote('%'+q+'%');clauses.push(`("기관명" ILIKE ${z} OR "매체명" ILIKE ${z} OR "광고명" ILIKE ${z})`);}
 return clauses.length?' WHERE '+clauses.join(' AND '):'';
}
const filterKey=f=>JSON.stringify([String(f.y),String(f.t),String(f.m)]);
const filterLabel=f=>[f.y&&f.y+'년',f.t,f.m,f.q].filter(Boolean).join(' · ')||'전체 데이터';
function validFast(d){return d&&summary&&d.rows===summary.rows&&d.source_cutoff===summary.source_cutoff&&summary.years.every((y,i)=>d.sha256[i]===y.sha256);}
function fastView(f){
 if(f.q||!validFast(fastData))return null;
 const d=fastData.views[filterKey(f)]||[0,[],[],[],[],[]],parts=(i)=>d[i].map(([name,rows,amount])=>({name,rows,amount})).sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name,'ko'));
 return {...summary,presentation:null,rows:d[0],years:summary.years.filter(y=>!f.y||String(y.year)===f.y).map(y=>{const hit=d[1].find(x=>Number(x[0])===y.year);return {...y,amount:hit?.[2]??0,rows:hit?.[1]??0};}),by_agency_type:parts(2),by_media_type:parts(3),top_agencies:parts(4),top_outlets:parts(5)};
}
function fastPreview(f){
 if(f.q||!validFast(fastData))return null;const keys=fastData.preview[filterKey(f)];
 if(!keys)return null;const columns=fastData.columns;
 return {columns,rows:keys.map(i=>Object.fromEntries(columns.map((c,j)=>[c,fastData.rowpool[i][j]])))};
}
function applyView(view,f){
 totalRows=view.rows;setMetric(view);charts(view);
 $('#overview-title').textContent=whereFromFilters(f)?'선택 조건의 집행 규모':'전체 집행 규모';
 $('#metric-scope').textContent=whereFromFilters(f)?'선택 조건에 해당하는 기록':'2019–2026년 파일 합계';
 $('#overview-filter-status').textContent=filterLabel(f);
}
function setBusy(value) {
 busy=value;
 for(const id of ['#search-button','#run-sql','#more-results','#prev-results']) $(id).disabled=value;
 $('#results').setAttribute('aria-busy',String(value));
 if(!value){$('#overview-loading').hidden=true;if(pendingSearch){pendingSearch=false;queueMicrotask(runSearch);}}
}
async function filteredSummary(where,f=filtersNow()) {
  if(!where)return summary;
  const result=await conn.query(`
    SELECT CASE WHEN GROUPING(data_year)=0 THEN 'year'
      WHEN GROUPING("기관분류")=0 THEN 'type'
      WHEN GROUPING("매체구분")=0 THEN 'media'
      WHEN GROUPING("기관명")=0 THEN 'agency'
      WHEN GROUPING("매체명")=0 THEN 'outlet' ELSE 'total' END AS kind,
      COALESCE(CAST(data_year AS VARCHAR),"기관분류","매체구분","기관명","매체명",'미기재') AS name,
      COUNT(*) AS rows, COALESCE(SUM("총계(VAT포함)"),0) AS amount
    FROM ads${where}
    GROUP BY GROUPING SETS ((data_year),("기관분류"),("매체구분"),("기관명"),("매체명"),())
  `);
  const groups={year:[],type:[],media:[],agency:[],outlet:[],total:[]};
  for(const row of result.toArray()){
    const r=row.toJSON();groups[r.kind].push({name:r.name,rows:Number(r.rows),amount:Number(r.amount)});
  }
  const ranked=k=>groups[k].sort((a,b)=>b.amount-a.amount || a.name.localeCompare(b.name,'ko'));
  const yearFilter=f.y;
  const years=summary.years.filter(y=>!yearFilter||String(y.year)===yearFilter).map(y=>{
    const match=groups.year.find(r=>Number(r.name)===y.year);return {...y,amount:match?.amount??0,rows:match?.rows??0};
  });
  return {...summary,presentation:null,rows:groups.total[0]?.rows??0,years,by_agency_type:ranked('type'),by_media_type:ranked('media'),top_agencies:ranked('agency').slice(0,10),top_outlets:ranked('outlet').slice(0,10)};
}
async function runSearch() {
 if(!summary)return;
 const f=filtersNow(),where=whereFromFilters(f);
 $('#overview-filter-status').textContent=filterLabel(f);
 $('#overview-loading').hidden=false;
 $('#result-count').textContent='조회 중…';$('#results').querySelector('tbody').innerHTML='';
 $('#more-results').classList.toggle('hidden',true);$('#prev-results').classList.toggle('hidden',true);
 if(busy){pendingSearch=true;$('#result-status').textContent='선택한 조건으로 갱신하고 있습니다…';return;}
 setBusy(true);
 $('#result-status').textContent='선택한 조건으로 집계 그래프와 원자료를 갱신하고 있습니다…';
 try {
  pageOffset=0;sortColumn='';sortDir='ASC';sqlMode=false;
  currentSql='SELECT data_year AS "연도", source_row AS "원본 행", "기관분류", "기관명", "매체구분", "매체명", "광고명", "광고료" AS "광고비", "수수료", "총계(VAT포함)", "광고시작일", "광고종료일" FROM ads'+where;
  // Non-text categorical filters use precomputed exact summaries and first-page rows.
  // The heavy Parquet/SQL engine is loaded only for arbitrary text, multi-filter raw rows, sorting or pagination.
  let view=fastView(f);
  if(!view&&!f.q){await fastReady;if(pendingSearch)return;view=fastView(f);}
  if(view){
   applyView(view,f);const preview=fastPreview(f);
   if(preview){renderRows(preview.columns,preview.rows);return;}
   $('#result-status').textContent='집계 완료 · 상세 집행 내역 조회 중…';
  }
  await openDb();if(pendingSearch)return;
  if(!view){view=await filteredSummary(where,f);if(pendingSearch)return;applyView(view,f);}
  await showRows();
 }catch(e){if(!pendingSearch)$('#result-status').textContent='자료 검색 오류: '+e.message;}
 finally{setBusy(false);}
}
async function runSql() {
  if(busy||!summary)return;
  const sql=$('#sql-input').value.trim(); if(!/^select\b/i.test(sql)||/;\s*\S/.test(sql)||/\b(insert|update|delete|drop|alter|copy|attach|install|load|create|export|import)\b/i.test(sql)){ $('#result-status').textContent='SELECT 문 하나만 실행할 수 있습니다.';return; }
  setBusy(true);$('#result-status').textContent='전체 자료를 브라우저에서 조회하고 있습니다…';
  try {await openDb();currentSql='SELECT * FROM ('+sql.replace(/;\s*$/,'')+') AS query_result LIMIT 500';pageOffset=0;sortColumn='';sortDir='ASC';sqlMode=true;await showRows();}
  catch(e){$('#result-status').textContent='쿼리 오류: '+e.message}
  finally{setBusy(false)}
}
function ident(s){return '"'+String(s).replaceAll('"','""')+'"';}
function defaultWidth(c){return ({'연도':65,'원본 행':85,'기관분류':115,'기관명':140,'매체구분':100,'매체명':150,'광고명':250,'광고비':120,'광고료':120,'수수료':110,'총계(VAT포함)':145,'광고시작일':115,'광고종료일':115})[c]||135;}
async function changePage(offset){
  if(busy || !currentSql)return;setBusy(true);
  try{await openDb();pageOffset=Math.max(0,offset);await showRows();}
  catch(e){$('#result-status').textContent='결과 조회 오류: '+e.message;}
  finally{setBusy(false);}
}
function addResize(handle,col,c,table){
  handle.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();handle.setPointerCapture(e.pointerId);
    const start=e.clientX,initial=col.getBoundingClientRect().width;
    const move=ev=>{const w=Math.max(55,Math.round(initial+ev.clientX-start));widths.set(c,w);col.style.width=w+'px';table.style.width=Array.from(table.querySelectorAll('col')).reduce((a,x)=>a+parseFloat(x.style.width),0)+'px';};
    const stop=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',stop);handle.removeEventListener('pointercancel',stop);};
    handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);
  });
  handle.addEventListener('dblclick',e=>{e.stopPropagation();widths.delete(c);col.style.width=defaultWidth(c)+'px';table.style.width=Array.from(table.querySelectorAll('col')).reduce((a,x)=>a+parseFloat(x.style.width),0)+'px';});
}
async function showRows() {
  const order=sortColumn?' ORDER BY '+ident(sortColumn)+' '+sortDir+' NULLS LAST'+(sqlMode?'':',"연도","원본 행"'):sqlMode?'':' ORDER BY "연도","원본 행"';
  const query=sqlMode?'SELECT * FROM ('+currentSql+') AS displayed'+order:currentSql+order+' LIMIT 100 OFFSET '+pageOffset;
  const result=await conn.query(query);if(pendingSearch)return;renderRows(result.schema.fields.map(f=>f.name),result.toArray().map(r=>r.toJSON()));
}
function renderRows(columns,rows){
  results=rows;const table=$('#results'),head=table.querySelector('thead'),body=table.querySelector('tbody'),cols=table.querySelector('colgroup');
  cols.innerHTML=columns.map(c=>'<col style="width:'+(widths.get(c)||defaultWidth(c))+'px">').join('');
  table.style.width=columns.reduce((a,c)=>a+(widths.get(c)||defaultWidth(c)),0)+'px';
  head.innerHTML='<tr>'+columns.map(c=>'<th aria-sort="'+(sortColumn===c?(sortDir==='ASC'?'ascending':'descending'):'none')+'"><button type="button" class="sort-header" title="클릭하여 정렬">'+escapeHtml(c==='광고료'?'광고비':c)+' <span>'+(sortColumn===c?(sortDir==='ASC'?'▲':'▼'):'↕')+'</span></button><span class="resize-handle" title="드래그하여 너비 조절"></span></th>').join('')+'</tr>';
  Array.from(head.querySelectorAll('th')).forEach((th,i)=>{
    const c=columns[i];th.querySelector('button').addEventListener('click',()=>{if(busy)return;sortDir=sortColumn===c&&sortDir==='ASC'?'DESC':'ASC';sortColumn=c;changePage(0);});
    addResize(th.querySelector('.resize-handle'),cols.children[i],c,table);
  });
  body.innerHTML=results.length?results.map(row=>'<tr>'+columns.map(c=>{const v=row[c];const numeric=(typeof v==='number'||typeof v==='bigint')&&/금액|광고비|광고료|수수료|총계|집행액|건수/.test(c);const shown=numeric?fmt.format(v):String(v??'');return '<td title="'+escapeHtml(shown)+'" class="'+(numeric?'num':'')+'">'+escapeHtml(shown)+'</td>'}).join('')+'</tr>').join(''):'<tr><td colspan="'+columns.length+'">조건에 맞는 자료가 없습니다.</td></tr>';
  $('#result-status').textContent=sqlMode?'SQL 완료 · 최대 500건 내에서 정렬합니다.':'검색 완료 · 전체 검색 결과를 기준으로 정렬합니다.';
  if(sqlMode)totalRows=results.length;
  $('#result-count').textContent=totalRows?fmt.format(pageOffset+1)+'–'+fmt.format(pageOffset+results.length)+' / '+fmt.format(totalRows)+'건':'0건';
  $('#more-results').classList.toggle('hidden',sqlMode||pageOffset+results.length>=totalRows);
  $('#prev-results').classList.toggle('hidden',sqlMode||pageOffset===0);
}
$('#search-button').addEventListener('click',runSearch); $('#search-text').addEventListener('keydown',e=>{if(e.key==='Enter')runSearch()});
$('#sql-toggle').addEventListener('click',()=>{const panel=$('#sql-panel');panel.classList.toggle('hidden');$('#sql-toggle').textContent=panel.classList.contains('hidden')?'SQL 열기':'SQL 닫기'});
$('#run-sql').addEventListener('click',runSql); $('#more-results').addEventListener('click',()=>changePage(pageOffset+100)); $('#prev-results').addEventListener('click',()=>changePage(pageOffset-100));
$('#reset-filters').addEventListener('click',()=>{for(const id of ['#year-filter','#type-filter','#media-filter','#search-text'])$(id).value='';runSearch();});
document.querySelectorAll('.chips button').forEach(b=>b.addEventListener('click',()=>$('#sql-input').value=b.dataset.query));
let lastDark=isDark();window.addEventListener('resize',()=>{if(isDark()!==lastDark){lastDark=isDark();if(currentView)charts(currentView);}document.querySelectorAll('.chart').forEach(el=>echarts.getInstanceByDom(el)?.resize());});
const fastReady=fetch('./data/overview-fast.json?v=9').then(r=>{if(!r.ok)throw Error('fast overview');return r.json();}).then(d=>{fastData=d;}).catch(()=>{});
fetch('./data/summary.json').then(r=>{if(!r.ok)throw new Error('summary.json');return r.json()}).then(d=>{summary=d;setMetric();populateFilters();charts()}).catch(()=>{ $('#metric-rows').textContent='자료 준비 중';$('#metric-amount').textContent='자료 준비 중';$('#result-status').textContent='요약 자료를 불러오지 못했습니다.' });

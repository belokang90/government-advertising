let duckdb;

const $ = (s) => document.querySelector(s);
const fmt = new Intl.NumberFormat('ko-KR');
const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
let summary, baseSummary, db, conn, dbOpening, pageOffset = 0, currentSql = '', results = [], sortColumn = null, sortDirection = 'ASC', quickCache = null;const resultPages=new Map();
const selectedAccent = document.documentElement.dataset.theme === 'dark' ? '#c4d46a' : '#b17a27';
const color = document.documentElement.dataset.theme === 'dark' ? ['#459d8d','#b8874e','#7999ad','#93a768','#bb806e','#91aea1','#8c83ac','#bdc5b3','#bccb66','#9e7aa3'] : ['#176f63','#a76f3d','#527a96','#788d4c','#a5614c','#78978a','#6a628a','#8798a6','#9ca845','#795e87'];

function shortWon(value) {
  const v = Number(value || 0);
  if (Math.abs(v) >= 1e12) return (v / 1e12).toFixed(2) + '조';
  if (Math.abs(v) >= 1e8) return (v / 1e8).toFixed(0) + '억';
  return fmt.format(Math.round(v));
}
function koreanWon(value) {
  let n=Math.floor(Math.abs(Number(value||0))), out=[];
  const jo=Math.floor(n/1e12); if(jo){out.push(fmt.format(jo)+'조');n%=1e12;}
  const eok=Math.floor(n/1e8); if(eok){out.push(fmt.format(eok)+'억');n%=1e8;}
  const man=Math.floor(n/1e4); if(man)out.push(fmt.format(man)+'만원');
  if(!out.length)out.push(fmt.format(Math.round(Number(value||0)))+'원');
  else if(!out[out.length-1].endsWith('만원')&&n%1e8<1e4&&out.length===1)out.push('0원');
  return out.join(' ');
}
function setMetric() {
  $('#metric-rows').textContent = fmt.format(summary.rows) + '건';
  $('#metric-amount').textContent = koreanWon(summary.years.reduce((a, d) => a + d.amount, 0));
  $('#cutoff').textContent = `자료 기준 ${summary.source_cutoff}`;
}
function optionBase() { const dark=document.documentElement.dataset.theme==='dark'; return {animationDuration:240,animationDurationUpdate:180, textStyle:{fontFamily:"'Noto Sans KR', sans-serif",color:dark?'#e5eee9':'#52615d'}, tooltip:{trigger:'item',backgroundColor:'#14211f',borderWidth:0,textStyle:{color:'#fff',fontSize:11},formatter:p=>`${p.name}<br><b>${koreanWon(p.value)}</b>${p.percent!=null?` · ${p.percent}%`:''}`}}; }
function line(el, labels, values, unit='조 원') { const c=echarts.init(el); c.setOption({...optionBase(),grid:{left:42,right:16,top:18,bottom:27},xAxis:{type:'category',data:labels,axisLine:{lineStyle:{color:'#cbd5ce'}},axisTick:{show:false},axisLabel:{fontSize:10}},yAxis:{type:'value',axisLabel:{fontSize:9,formatter:v=>v+unit},splitLine:{lineStyle:{color:'#edf1ed'}}},tooltip:{...optionBase().tooltip,formatter:p=>`${p.name}년<br><b>${koreanWon(Math.round(Number(p.value)*1e12))}</b>`},series:[{type:'line',data:values.map((v,i)=>Number($('#year-filter')?.value)===Number(labels[i])?{value:v,symbolSize:13,itemStyle:{color:selectedAccent,borderColor:'#fff',borderWidth:2}}:v),smooth:.32,symbolSize:7,lineStyle:{width:3,color:color[0]},itemStyle:{color:color[0]},areaStyle:{color:'rgba(10,105,93,.08)'}}]}); c.off('click');c.on('click',p=>{const year=Number(p.name||p.axisValue||labels[p.dataIndex]);if(!year)return;$('#year-filter').value=String(year);runSearch().then(()=>{location.hash='explore';$('#result-status').scrollIntoView({behavior:'smooth',block:'center'});});}); }
function bar(el, data, horizontal=true, type='bar') {
  const d=[...data].reverse(),isScatter=type==='scatter',dark=document.documentElement.dataset.theme==='dark',maxAmount=Math.max(0,...d.map(x=>Number(x.amount)||0));
  const labelStyle={show:true,position:'right',color:dark?'#f3f8f5':'#14211f',fontSize:10,fontWeight:700,textBorderColor:dark?'#17231f':'#fff',textBorderWidth:3,formatter:p=>fmt.format(Math.round(Number(p.value)/1e8)),distance:5,clip:false};
  const series={type,data:isScatter?d.map((x,i)=>[i+1,x.amount,x.name]):d.map((x,i)=>({value:Number(x.amount)||0,itemStyle:{color:x.name===$('#search-text')?.value.trim()?selectedAccent:color[i%color.length],borderRadius:horizontal?[0,3,3,0]:0},label:horizontal?labelStyle:undefined})),barMaxWidth:15,barWidth:horizontal?12:undefined,barMinHeight:horizontal?3:undefined,showBackground:horizontal,backgroundStyle:{color:dark?'#24332d':'#eef2ee'}};
  if(isScatter)series.symbolSize=9;
  const chart=echarts.init(el);chart.clear();chart.setOption({...optionBase(),grid:{left:horizontal?92:32,right:horizontal?36:15,top:12,bottom:horizontal?24:36,containLabel:!horizontal},xAxis:horizontal?{type:'value',max:maxAmount?maxAmount*1.25:undefined,splitNumber:3,axisLabel:{fontSize:9,formatter:v=>fmt.format(Math.round(Number(v)/1e8)),color:dark?'#f0f5f2':'#35413c'},splitLine:{lineStyle:{color:dark?'#43564d':'#d9e1db'}}}:{type:'category',data:d.map(x=>x.name),axisLabel:{fontSize:9,rotate:25},axisTick:{show:false},axisLine:{lineStyle:{color:'#cbd5ce'}}},yAxis:horizontal?{type:'category',data:d.map(x=>x.name),axisLabel:{fontSize:9,overflow:'truncate',width:76,color:dark?'#e5eee9':'#35413c'},axisTick:{show:false},axisLine:{show:false}}:{type:'value',axisLabel:{fontSize:9,formatter:v=>shortWon(v)},splitLine:{lineStyle:{color:dark?'#43564d':'#d9e1db'}}},series:[series]},true);
}
function freshChart(el) { const previous=echarts.getInstanceByDom(el); if(previous)echarts.dispose(el); return echarts.init(el); }
function pie(el, data, radius=['42%','68%'], type='pie') { freshChart(el).setOption({...optionBase(),grid:{show:false,borderWidth:0},xAxis:{show:false,axisLine:{show:false},axisTick:{show:false},axisLabel:{show:false},splitLine:{show:false}},yAxis:{show:false,axisLine:{show:false},axisTick:{show:false},axisLabel:{show:false},splitLine:{show:false}},legend:{bottom:0,type:'scroll',textStyle:{fontSize:9},itemWidth:8,itemHeight:8},series:[{type,data:data.map((d,i)=>({...d,itemStyle:{color:color[i%color.length]}})),radius,center:['50%','44%'],label:{show:false},emphasis:{label:{show:true,fontSize:11,fontWeight:600}}}]},true); }
function charts() {
  const ys=summary.years;
  line($('#year-chart'),ys.map(x=>x.year),ys.map(x=>x.amount/1e12));
  freshChart($('#type-chart')).setOption({...optionBase(),grid:{show:false,borderWidth:0},xAxis:{show:false,axisLine:{show:false},axisTick:{show:false},axisLabel:{show:false},splitLine:{show:false}},yAxis:{show:false,axisLine:{show:false},axisTick:{show:false},axisLabel:{show:false},splitLine:{show:false}},legend:{bottom:0,type:'scroll',textStyle:{fontSize:9},itemWidth:8,itemHeight:8},series:[{type:'pie',radius:['45%','72%'],center:['50%','44%'],data:summary.by_agency_type.map((d,i)=>({...d,name:d.name,value:d.amount,selected:d.name===$('#type-filter')?.value,itemStyle:{color:d.name===$('#type-filter')?.value?selectedAccent:color[i%color.length]}})),selectedMode:'single',select:{itemStyle:{borderColor:document.documentElement.dataset.theme==='dark'?'#eff4ee':'#14211f',borderWidth:3}},label:{show:false}}]},true);
  const typeChart=echarts.getInstanceByDom($('#type-chart'));typeChart.off('click');typeChart.on('click',p=>{const s=$('#type-filter');s.value=s.value===p.name?'':p.name;runSearch()});
  echarts.init($('#media-chart')).setOption({...optionBase(),series:[{type:'treemap',data:summary.by_media_type.map((d,i)=>({...d,value:d.amount,selected:d.name===$('#media-filter')?.value,itemStyle:{color:d.name===$('#media-filter')?.value?selectedAccent:color[i%color.length]}})),selectedMode:'single',select:{itemStyle:{borderColor:document.documentElement.dataset.theme==='dark'?'#eff4ee':'#14211f',borderWidth:4}},breadcrumb:{show:false},label:{show:true,fontSize:10,formatter:'{b}'},upperLabel:{show:false},itemStyle:{borderColor:'#fff',borderWidth:2,gapWidth:2}}]});
  const mediaChart=echarts.getInstanceByDom($('#media-chart'));mediaChart.off('click');mediaChart.on('click',p=>{const s=$('#media-filter'),next=s.value===p.name?'':p.name;s.value=next;const items=summary.by_media_type.map((d,i)=>({...d,value:d.amount,selected:d.name===next,itemStyle:{color:d.name===next?selectedAccent:color[i%color.length]}}));mediaChart.setOption({series:[{data:items,animationDurationUpdate:90}]});if(next)mediaChart.dispatchAction({type:'select',seriesIndex:0,dataIndex:p.dataIndex});runSearch()});
  bar($('#agency-chart'),summary.top_agencies.slice(0,10));
  const agencyChart=echarts.getInstanceByDom($('#agency-chart'));agencyChart.off('click');agencyChart.on('click',p=>{$('#search-text').value=p.name;runSearch()});
  bar($('#outlet-chart'),summary.top_outlets.slice(0,10));
  const outletChart=echarts.getInstanceByDom($('#outlet-chart'));outletChart.off('click');outletChart.on('click',p=>{ $('#search-text').value=p.name;runSearch()});
  const growth=ys.map((x,i)=>i?+((x.amount/ys[i-1].amount-1)*100).toFixed(1):null);
  (()=>{const dark=document.documentElement.dataset.theme==='dark',ch=echarts.init($('#growth-chart'));ch.clear();ch.setOption({...optionBase(),grid:{left:38,right:14,top:22,bottom:27},xAxis:{type:'category',data:ys.slice(1).map(x=>x.year),axisLabel:{fontSize:9,color:dark?'#e5eee9':'#35413c'},axisTick:{show:false}},yAxis:{type:'value',axisLabel:{fontSize:9,color:dark?'#e5eee9':'#35413c',formatter:v=>v+'%'},splitLine:{lineStyle:{color:dark?'#43564d':'#d9e1db'}}},series:[{type:'bar',data:growth.slice(1),barWidth:18,itemStyle:{color:p=>p.value>=0?color[0]:color[2],borderRadius:[3,3,0,0]},label:{show:true,position:'top',fontSize:9,fontWeight:700,color:dark?'#f4f8f6':'#14211f',textBorderColor:dark?'#17231f':'#fff',textBorderWidth:3,formatter:'{c}%'}}]},true)})();
  const scatter=summary.top_agencies.slice(0,10);echarts.init($('#scatter-chart')).setOption({...optionBase(),grid:{left:43,right:14,top:15,bottom:28},xAxis:{type:'value',name:'순위',min:1,max:scatter.length,axisLabel:{fontSize:9},splitLine:{show:false}},yAxis:{type:'value',axisLabel:{fontSize:9,formatter:v=>shortWon(v)},splitLine:{lineStyle:{color:'#edf1ed'}}},tooltip:{...optionBase().tooltip,formatter:p=>`${escapeHtml(scatter[p.dataIndex]?.name||'')}<br><b>${koreanWon(p.value[1])}</b>`},series:[{type:'scatter',symbolSize:11,data:scatter.map((x,i)=>[i+1,x.amount]),itemStyle:{color:color[0]}}]});
  const top=summary.by_agency_type.slice(0,7); pie($('#share-chart'),top.map(x=>({name:x.name,value:x.amount})),['18%','67%']);
}
function populateFilters() {
  for (const y of summary.years) $('#year-filter').insertAdjacentHTML('beforeend',`<option value="${y.year}">${y.year}년</option>`);
  for (const [sel, data] of [['#type-filter',summary.by_agency_type],['#media-filter',summary.by_media_type]]) for (const d of data) if (d.name) $(sel).insertAdjacentHTML('beforeend',`<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`);
  const words=[...new Set([...summary.top_agencies,...summary.top_outlets].map(x=>x.name).filter(Boolean))].slice(0,100);
  $('#suggestions').innerHTML=words.map(x=>`<option value="${escapeHtml(x)}">`).join('');
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function quickFilterEntry(){if(!quickCache||$('#search-text').value.trim())return null;const selected=[[$('#year-filter').value,'year'],[$('#type-filter').value,'type'],[$('#media-filter').value,'media']].filter(x=>x[0]);return selected.length===1?quickCache.filters[selected[0][1]+':'+selected[0][0]]||null:null;}
async function openDb({silent=false}={}) {
  if (conn) return;
  if (dbOpening) return dbOpening;
  dbOpening=(async()=>{
    if (!duckdb) duckdb = await import('https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm');
    if(!silent)$('#result-status').textContent='브라우저에서 분석 엔진을 준비하고 있습니다…';
    const bundles=duckdb.getJsDelivrBundles(); const bundle=await duckdb.selectBundle(bundles);
    const workerUrl=URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`],{type:'text/javascript'}));
    const worker=new Worker(workerUrl); db=new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(),worker);
    await db.instantiate(bundle.mainModule,bundle.pthreadWorker); conn=await db.connect();
    const files=summary.years.map(x=>`'${new URL(`data/${x.file}`,location.href).href.replaceAll("'","''")}'`).join(',');
    await conn.query(`CREATE VIEW ads AS SELECT * FROM read_parquet([${files}]);`);
  })();
  try { await dbOpening; } finally { dbOpening=null; }
}
function quote(s) { return `'${String(s).replaceAll("'","''")}'`; }
function whereFromFilters() {
  const clauses=[]; const y=$('#year-filter').value, t=$('#type-filter').value, m=$('#media-filter').value, q=$('#search-text').value.trim();
  if(y)clauses.push(`data_year=${Number(y)}`); if(t)clauses.push(`"기관분류"=${quote(t)}`); if(m)clauses.push(`"매체구분"=${quote(m)}`);
  if(q){const z=quote('%'+q+'%');clauses.push(`("기관명" ILIKE ${z} OR "매체명" ILIKE ${z} OR "광고명" ILIKE ${z})`)}
  return clauses.length?' WHERE '+clauses.join(' AND '):'';
}
async function refreshOverviewCharts() {
  const y=$('#year-filter').value,t=$('#type-filter').value,m=$('#media-filter').value,q=$('#search-text').value.trim();
  if(!y&&!t&&!m&&!q){summary=baseSummary;charts();$('#overview-filter-status').textContent='전체 데이터';$('#overview-loading').hidden=true;return;}
  const quick=quickFilterEntry();if(quick){$('#overview-loading').hidden=false;summary={...baseSummary,...quick.summary};charts();$('#overview-filter-status').textContent=[y?y+'년':'',t,m].filter(Boolean).join(' · ');$('#overview-loading').hidden=true;return;}
  const filters=[];if(y)filters.push(`data_year=${Number(y)}`);if(t)filters.push(`"기관분류"=${quote(t)}`);if(m)filters.push(`"매체구분"=${quote(m)}`);
  if(q){const z=quote('%'+q+'%');filters.push(`("기관명" ILIKE ${z} OR "매체명" ILIKE ${z} OR "광고명" ILIKE ${z})`)}
  const where=filters.length?' WHERE '+filters.join(' AND '):'';
  const sql=`WITH grouped AS (
SELECT data_year,"기관분류","매체구분","기관명","매체명",SUM("총계(VAT포함)") AS amount,
GROUPING(data_year) gy,GROUPING("기관분류") gt,GROUPING("매체구분") gm,GROUPING("기관명") ga,GROUPING("매체명") go
FROM ads${where} GROUP BY GROUPING SETS ((data_year),("기관분류"),("매체구분"),("기관명"),("매체명")))
SELECT CASE WHEN gy=0 THEN 'year' WHEN gt=0 THEN 'type' WHEN gm=0 THEN 'media' WHEN ga=0 THEN 'agency' ELSE 'outlet' END AS kind,
CASE WHEN gy=0 THEN CAST(data_year AS VARCHAR) WHEN gt=0 THEN "기관분류" WHEN gm=0 THEN "매체구분" WHEN ga=0 THEN "기관명" ELSE "매체명" END AS name, amount FROM grouped`;
  $('#overview-loading').hidden=false;$('#overview-filter-status').textContent='선택 조건 적용 중';
  try{
    const rows=(await conn.query(sql)).toArray().map(r=>r.toJSON()), group=k=>rows.filter(r=>r.kind===k&&r.name).map(r=>({name:r.name,amount:Number(r.amount)})).sort((a,b)=>b.amount-a.amount);
    const years=group('year').sort((a,b)=>Number(a.name)-Number(b.name)).map(r=>({year:Number(r.name),amount:r.amount}));
    summary={...baseSummary,years,by_agency_type:group('type'),by_media_type:group('media'),top_agencies:group('agency').slice(0,10),top_outlets:group('outlet').slice(0,10)};charts();
    $('#overview-filter-status').textContent=[y?y+'년':'',t,m,q].filter(Boolean).join(' · ')||'전체 데이터';
  }catch(e){$('#overview-filter-status').textContent='그래프 갱신 오류: '+e.message}
  finally{$('#overview-loading').hidden=true}
}
$('#reset-filters').addEventListener('click',()=>{
  $('#year-filter').value='';$('#type-filter').value='';$('#media-filter').value='';$('#search-text').value='';pageOffset=0;resultPages.clear();
  summary=baseSummary;charts();$('#overview-filter-status').textContent='전체 데이터';$('#overview-loading').hidden=true;
  runSearch();
});
for(const id of ['year-filter','type-filter','media-filter'])$('#'+id).addEventListener('change',runSearch);
async function runSearch() {
  $('#search-button').disabled=true; $('#result-status').textContent='선택한 조건으로 원자료를 검색하고 있습니다…';
  try { pageOffset=0;resultPages.clear();sortColumn=null;sortDirection='ASC';currentSql='SELECT data_year AS "연도", source_row AS "원본 행", "기관분류", "기관명", "매체구분", "매체명", "광고명", "광고료", "수수료", "총계(VAT포함)", "광고시작일", "광고종료일" FROM ads'+whereFromFilters();if(!quickFilterEntry())await openDb();await showRows();await refreshOverviewCharts(); }
  catch(e){$('#result-status').textContent='자료 검색을 시작하지 못했습니다: '+e.message+' · SQL 직접 조회에서 오류를 확인할 수 있습니다.'}
  finally{$('#search-button').disabled=false}
}
async function runSql() {
  const sql=$('#sql-input').value.trim(); if(!/^select\b/i.test(sql)||/;\s*\S/.test(sql)||/\b(insert|update|delete|drop|alter|copy|attach|install|load|create|export|import)\b/i.test(sql)){ $('#result-status').textContent='SELECT 문 하나만 실행할 수 있습니다.';return; }
  resultPages.clear();sortColumn=null;sortDirection='ASC';$('#run-sql').disabled=true; $('#result-status').textContent='전체 자료를 브라우저에서 조회하고 있습니다…';
  try { await openDb(); currentSql='SELECT * FROM ('+sql.replace(/;\s*$/,'')+') AS query_result LIMIT 500'; pageOffset=0; await showRows(true); }
  catch(e){$('#result-status').textContent='쿼리 오류: '+e.message}
  finally{$('#run-sql').disabled=false}
}
async function showRows(sqlMode=false) {
  const sortSql=sortColumn?' ORDER BY "'+String(sortColumn).replaceAll('"','""')+'" '+sortDirection+' NULLS LAST':'';
  const key=(sqlMode?'sql|':'search|')+currentSql+'|'+pageOffset+'|'+sortColumn+'|'+sortDirection;
  let page=resultPages.get(key);
  if(!page){
    const quick=!sqlMode&&pageOffset===0&&!sortColumn?quickFilterEntry():null;
    if(quick)page={columns:quick.columns,rows:quick.rows.map(r=>Object.fromEntries(quick.columns.map((c,i)=>[c,r[i]])))};
    else {
      if(!conn)await openDb();
      const query=sqlMode?(sortColumn?'SELECT * FROM ('+currentSql+') AS sorted_result'+sortSql:currentSql):currentSql+sortSql+' LIMIT 100 OFFSET '+pageOffset;
      const result=await conn.query(query);
      page={columns:result.schema.fields.map(f=>f.name),rows:result.toArray().map(r=>r.toJSON())};
    }
    resultPages.set(key,page);
  }
  $('#search-results').hidden=false;
  results=page.rows;
  const columns=page.columns,head=$('#results thead'),body=$('#results tbody');
  if(!results.length){head.innerHTML='';body.innerHTML='<tr><td>조건에 맞는 자료가 없습니다.</td></tr>';$('#result-status').textContent='검색이 끝났습니다.';$('#result-count').textContent='0건';return;}
  head.innerHTML='<tr>'+columns.map(c=>'<th aria-sort="'+(sortColumn===c?(sortDirection==='ASC'?'ascending':'descending'):'none')+'"><button type="button" class="sort-header" data-sort="'+escapeHtml(c)+'">'+escapeHtml(c)+' '+(sortColumn===c?(sortDirection==='ASC'?'▲':'▼'):'↕')+'</button></th>').join('')+'</tr>';
  body.innerHTML=results.map(row=>'<tr>'+columns.map(c=>{const v=row[c];const amount=typeof v==='number'&&/광고료|수수료|총계|집행액/.test(c);const numeric=typeof v==='number'&&/금액|광고료|수수료|총계|집행액|건수/.test(c);return '<td class="'+(numeric?'num':'')+'">'+(amount?koreanWon(v):numeric?fmt.format(v):escapeHtml(v??''))+'</td>'}).join('')+'</tr>').join('');
  head.querySelectorAll('[data-sort]').forEach(button=>button.addEventListener('click',()=>{const c=button.dataset.sort;sortDirection=sortColumn===c&&sortDirection==='ASC'?'DESC':'ASC';sortColumn=c;pageOffset=0;resultPages.clear();showRows(sqlMode)}));
  $('#result-status').textContent=(sqlMode?'SQL':'검색')+' 완료 · 브라우저에서 원자료를 조회했습니다.';
  $('#result-count').textContent='표시 '+fmt.format(results.length)+'건';
  $('#more-results').classList.toggle('hidden',sqlMode||results.length<100);
}
$('#search-button').addEventListener('click',runSearch); $('#search-text').addEventListener('keydown',e=>{if(e.key==='Enter')runSearch()});
$('#sql-toggle').addEventListener('click',()=>{const panel=$('#sql-panel');panel.classList.toggle('hidden');$('#sql-toggle').textContent=panel.classList.contains('hidden')?'SQL 열기':'SQL 닫기'});
$('#run-sql').addEventListener('click',runSql); $('#more-results').addEventListener('click',()=>{pageOffset+=100;showRows()});
document.querySelectorAll('.chips button').forEach(b=>b.addEventListener('click',()=>$('#sql-input').value=b.dataset.query));
window.addEventListener('resize',()=>echarts.getInstanceByDom&&document.querySelectorAll('.chart').forEach(el=>echarts.getInstanceByDom(el)?.resize()));
function ensureEcharts(){if(window.echarts)return Promise.resolve(window.echarts);return new Promise((resolve,reject)=>{const sources=['https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js','https://unpkg.com/echarts@5.6.0/dist/echarts.min.js'];let i=0;const next=()=>{if(window.echarts)return resolve(window.echarts);if(i>=sources.length)return reject(new Error('차트 라이브러리를 불러오지 못했습니다'));const script=document.createElement('script');script.src=sources[i++];script.onload=()=>window.echarts?resolve(window.echarts):next();script.onerror=next;document.head.appendChild(script)};next()})}
async function loadQuickCache(){try{const r=await fetch('./data/overview-filter-cache.json.gz.b64?v=20261228-filter-cache-1');if(!r.ok)return null;const encoded=(await r.text()).trim(),raw=atob(encoded),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);if(!('DecompressionStream'in window))return null;const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));return await new Response(stream).json()}catch(e){console.warn('빠른 검색 자료를 불러오지 못했습니다',e);return null}}
fetch('./data/summary.json?v=20261230-fix2').then(r=>{if(!r.ok)throw new Error('요약 자료 HTTP '+r.status);return r.json()}).then(async d=>{summary=d;baseSummary=d;setMetric();populateFilters();openDb({silent:true}).catch(e=>console.warn('원자료 검색 준비 지연',e));const ready=await Promise.all([ensureEcharts(),loadQuickCache()]);quickCache=ready[1];charts();window.dispatchEvent(new Event('charts-ready'));}).catch(e=>{console.error('홈 요약/차트 초기화 실패',e);$('#metric-rows').textContent='자료 확인 필요';$('#metric-amount').textContent='자료 확인 필요';$('#result-status').textContent='홈 그래프 오류: '+(e?.message||'원인을 확인하지 못했습니다')});
import * as duckdb from 'https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm';
const $=s=>document.querySelector(s), fmt=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}), num=v=>v==null?'—':fmt.format(v), pct=v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+'%';
function money(v){if(v==null)return'—';let n=Math.round(Math.abs(Number(v))),a=[];for(const [unit,base] of [['조',1e12],['억',1e8],['만',1e4]]){const part=Math.floor(n/base);if(part){a.push(num(part)+unit);n%=base;}}if(n)a.push(num(n));return (v<0?'−':'')+(a.length?a.join(' '):'0')+'원';}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#0a695d','#c18a43','#50748c','#a46555','#7c8f4b'];
let data,selected=null,listing=[],page=0,sortKey='delta',sortDir=-1,db,conn,rawOffset=0,rawBusy=false,rawSort='원본 행',rawDir='ASC',rawTotal=0;
const instances=new Map();
const chart=(id,option)=>{const el=$(id);let c=instances.get(id);if(!c){c=echarts.init(el);instances.set(id,c);}c.setOption(option,true);};
const common={color:colors,textStyle:{fontFamily:'Noto Sans KR, sans-serif',fontSize:11},grid:{left:62,right:28,top:35,bottom:37},legend:{top:0},tooltip:{trigger:'axis',backgroundColor:'#14211f',textStyle:{color:'#fff'},borderWidth:0},xAxis:{type:'category',axisTick:{show:false}},yAxis:{type:'value',splitLine:{lineStyle:{color:'#e3e8e3'}}}};
const ratio=(n,d)=>d?n/d:null;
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const sum=a=>a.reduce((s,v)=>s+v,0);
function metrics(r){const [name,a,n]=r;return {name,a,n,...data.presentation[name]};}
const wonAxis={type:'value',axisLabel:{formatter:v=>num(v/1e8)+'억'},splitLine:{lineStyle:{color:'#e3e8e3'}}};
const period=['2019~20 평균','2021','2022~25 평균'];
const moneyTip=p=>p.map(x=>esc(x.seriesName)+': <b>'+money(x.value)+'</b>').join('<br>');
function annual(id,r){
 const m=metrics(r);
 chart(id,{...common,grid:{left:66,right:64,top:38,bottom:30},legend:{top:0},xAxis:{...common.xAxis,data:data.years},yAxis:[wonAxis,{type:'value',axisLabel:{formatter:v=>num(v)+'건'},splitLine:{show:false}}],tooltip:{...common.tooltip,formatter:p=>esc(p[0]?.axisValue)+'년<br>'+p.map(x=>esc(x.seriesName)+': <b>'+(x.seriesName==='광고비'?money(x.value):num(x.value)+'건')+'</b>').join('<br>')},series:[{name:'광고비',type:'bar',data:m.a,barMaxWidth:36,itemStyle:{color:p=>p.dataIndex===2?'#c18a43':colors[0]}},{name:'집행 건수',type:'line',yAxisIndex:1,symbolSize:7,data:m.n,lineStyle:{width:2},itemStyle:{color:colors[2]}}]});
}
function indexChart(id,rows){
 chart(id,{...common,grid:{left:44,right:18,top:69,bottom:44},legend:{top:0,type:'scroll'},xAxis:{...common.xAxis,data:period,axisLabel:{fontSize:10,interval:0}},yAxis:{...common.yAxis,axisLabel:{formatter:v=>num(v)}},tooltip:{...common.tooltip,formatter:p=>esc(p[0]?.axisValue)+'<br>'+p.map(x=>esc(x.seriesName)+': <b>'+num(x.value)+'</b>').join('<br>')},series:rows.map((r,i)=>({name:r[0],type:'line',data:metrics(r).index,symbolSize:8,connectNulls:false,lineStyle:{width:2},itemStyle:{color:colors[i%colors.length]},markLine:i===0?{silent:true,data:[{yAxis:100}],label:{show:false},lineStyle:{color:'#a4aaa6'}}:undefined}))});
}
function periodCompare(id,rows){const ms=rows.map(metrics);chart(id,{...common,grid:{left:52,right:24,top:38,bottom:54},legend:{top:0},xAxis:{type:'category',data:ms.map(x=>x.name),axisLabel:{interval:0,rotate:18,fontSize:9}},yAxis:{type:'value',axisLabel:{formatter:v=>num(v/1e8)+'억'}},tooltip:{...common.tooltip,trigger:'axis',formatter:p=>p[0].axisValue+'<br>'+p.map(x=>esc(x.seriesName)+': <b>'+money(x.value)+'</b>').join('<br>')},series:[{name:'2019~2020 연평균',type:'bar',data:ms.map(x=>x.b[0]),barMaxWidth:22},{name:'2022~2025 연평균',type:'bar',data:ms.map(x=>x.b[2]),barMaxWidth:22}]});}
function table(el,heads,rows){el.innerHTML='<thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td title="'+esc(v)+'">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody>';}
function renderOverview(){
 const r=data.groups[0],m=metrics(r);
 $('#p2019').textContent=money(m.a[0]);$('#p2025').textContent=money(m.a[6]);$('#pchange').textContent=pct(m.change);$('#prows').textContent=num(sum(m.n))+'건';
 annual('#annual-chart',r);
 chart('#readership-chart',{...common,grid:{left:52,right:20,top:22,bottom:34},legend:{show:false},xAxis:{type:'category',data:['2019','2020','2021','2022','2023','2024','2025']},yAxis:{type:'value',min:7,max:13,axisLabel:{formatter:v=>num(v)+'%'},splitLine:{lineStyle:{color:'#e3e8e3'}}},tooltip:{trigger:'item',formatter:p=>p.name+'년 · 종이신문 열독률 <b>'+num(Array.isArray(p.value)?p.value[1]:p.value)+'%</b>'},series:[{name:'같은 조사 방식',type:'line',connectNulls:false,symbolSize:8,lineStyle:{width:3},data:[12.3,10.2,8.9,null,10.2,9.6,8.4]},{name:'조사 방식 변경',type:'scatter',symbolSize:13,itemStyle:{color:'#c18a43'},data:[null,null,null,9.7,null,null,null]}]});
 chart('#average-chart',{...common,legend:{show:false},xAxis:{...common.xAxis,data:data.years},yAxis:{...common.yAxis,axisLabel:{formatter:v=>num(v/1e4)+'만'}},tooltip:{...common.tooltip,formatter:moneyTip},series:[{name:'건당 광고비',type:'line',areaStyle:{opacity:.12},data:m.per_year}]});
 const major=data.groups[1],other=data.groups[2];
 chart('#share-chart',{...common,grid:{left:45,right:15,top:35,bottom:30},xAxis:{...common.xAxis,data:data.years},yAxis:{...common.yAxis,max:100,axisLabel:{formatter:v=>v+'%'}},tooltip:{...common.tooltip,formatter:p=>esc(p[0]?.axisValue)+'년<br>'+p.map(x=>esc(x.seriesName)+': '+num(x.value)+'%<br>'+ money((x.seriesIndex===0?major:other)[1][x.dataIndex])).join('<br>')},series:[major,other].map(row=>({name:row[0],type:'bar',stack:'share',data:data.shares[row===major?0:1]}))});
 periodCompare('#index-chart',data.groups);
 const extra=data.extra_figures;
 chart('#heat-chart',{...common,grid:{left:110,right:18,top:18,bottom:65},legend:{show:false},xAxis:{type:'category',data:data.years},yAxis:{type:'category',data:extra.heat_labels,axisLabel:{fontSize:10}},visualMap:{min:70,max:135,calculable:true,orient:'horizontal',left:'center',bottom:0,inRange:{color:['#c87362','#f2f2db','#0a695d']}},tooltip:{trigger:'item',formatter:p=>esc(extra.heat_labels[p.value[1]])+' · '+data.years[p.value[0]]+'년: '+num(p.value[2])},series:[{type:'heatmap',data:extra.heat,label:{show:true,fontSize:10,formatter:p=>num(p.value[2])}}]});
 chart('#distribution-chart',{...common,grid:{left:75,right:18,top:38,bottom:46},legend:{top:0,type:'scroll'},xAxis:{type:'category',data:data.years,axisLabel:{formatter:v=>v+'년'}},yAxis:{type:'value',name:'신문 수',axisLabel:{formatter:v=>num(v)+'개'}},tooltip:{trigger:'axis',axisPointer:{type:'shadow'},formatter:p=>p[0].axisValue+'년<br>'+p.map(x=>esc(x.seriesName)+': <b>'+num(x.value)+'개</b>').join('<br>')},series:extra.distribution_labels.map((label,i)=>({name:label,type:'bar',stack:'count',data:extra.distribution.map(r=>r[i]),barMaxWidth:38}))});
 const sy=2025, si=data.years.indexOf(sy), majorNames=new Set(data.major.slice(0,12));
 const branches=[{name:'주요신문 12개',major:true},{name:'그 외 신문',major:false}].map(g=>{
  const rows=data.outlets.filter(r=>majorNames.has(r[0])===g.major&&r[1][si]>0).sort((a,b)=>b[1][si]-a[1][si]);
  const children=rows.slice(0,5).map(r=>({name:r[0],value:r[1][si]}));
  const remainder=rows.slice(5).reduce((a,r)=>a+r[1][si],0);
  if(remainder>0)children.push({name:'나머지 신문',value:remainder});
  return {name:g.name,children,value:children.reduce((a,c)=>a+c.value,0)};
 });
 chart('#paper-sunburst',{color:[colors[0],colors[1]],tooltip:{trigger:'item',formatter:p=>esc(p.name)+'<br><b>'+money(p.value)+'</b>'},series:[{type:'sunburst',data:branches,radius:[0,'90%'],center:['50%','50%'],nodeClick:false,sort:null,label:{color:'#fff',minAngle:12,rotate:'radial'},levels:[{}, {r0:0,r:'36%',label:{rotate:0,fontSize:12}}, {r0:'36%',r:'86%',label:{minAngle:10,fontSize:10}}],itemStyle:{borderWidth:2,borderColor:'#fff'}}]});
 const groupMetrics=data.groups.map(metrics).reverse();
 chart('#change-chart',{...common,grid:{left:117,right:24,top:15,bottom:30},legend:{show:false},xAxis:{type:'value',axisLabel:{formatter:v=>v+'%'}},yAxis:{type:'category',data:groupMetrics.map(x=>x.name),axisLabel:{fontSize:10}},tooltip:{trigger:'item',formatter:p=>esc(p.name)+'<br>'+pct(p.value)+'<br>'+money(groupMetrics[p.dataIndex].delta)},series:[{type:'bar',data:groupMetrics.map(x=>x.change),barMaxWidth:20,itemStyle:{color:p=>p.value>=0?colors[0]:colors[3]}}]});
 table($('#group-table'),['집단','이전 연평균','2021','이후 연평균','2021 증감액','2021 증감률','이후 증감액','이후 증감률','이후 지수'],data.groups.map(row=>{const x=metrics(row);return[x.name,...x.b.map(money),money(x.transition),pct(x.transitionChange),money(x.delta),pct(x.change),num(x.index[2])];}));
}
const sortFields=[['name','신문명'],['before','이전 연평균'],['transition','2021'],['after','이후 연평균'],['delta','증감액'],['change','증감률'],['count','이후 연평균 건수'],['avg','이후 건당 광고비']];
function getListing(){
 const q=$('#outlet-search').value.trim().toLowerCase(),scope=$('#outlet-scope').value,major=data.major.slice(0,12),econ=data.major.slice(12),abc=data.comparison_members;
 const matches=r=>(!q||r[0].toLowerCase().includes(q)||Object.entries(data.aliases).some(([alias,dest])=>dest===r[0]&&alias.toLowerCase().includes(q)))&&(scope==='all'||(scope==='major'&&major.includes(r[0]))||(scope==='econ'&&econ.includes(r[0]))||(scope==='abc'&&abc.includes(r[0]))||(scope==='other'&&!major.includes(r[0])));
 listing=data.outlets.filter(matches).map(r=>{const m=metrics(r);return{r,name:r[0],before:m.b[0],transition:m.b[1],after:m.b[2],delta:m.delta,change:m.change,count:m.c[2],avg:m.per[2]};});
 listing.sort((a,b)=>{const x=a[sortKey],y=b[sortKey];if(x==null)return y==null?0:1;if(y==null)return -1;return sortDir*(typeof x==='string'?x.localeCompare(y,'ko'):x-y)||a.name.localeCompare(b.name,'ko');});
 page=0;renderList();
}
function renderList(){
 const slice=listing.slice(page*50,page*50+50),t=$('#outlet-table');
 t.innerHTML='<thead><tr>'+sortFields.map(([key,label])=>'<th><button data-key="'+key+'">'+label+' '+(sortKey===key?(sortDir===1?'▲':'▼'):'↕')+'</button></th>').join('')+'</tr></thead><tbody>'+slice.map(x=>'<tr><td><button class="outlet-link" data-name="'+esc(x.name)+'">'+esc(x.name)+'</button></td>'+[money(x.before),money(x.transition),money(x.after),money(x.delta),pct(x.change),num(x.count),money(x.avg)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody>';
 t.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{const k=b.dataset.key;sortDir=sortKey===k?-sortDir:k==='name'?1:-1;sortKey=k;getListing();});
 t.querySelectorAll('[data-name]').forEach(b=>b.onclick=()=>selectOutlet(b.dataset.name,true));
 $('#outlet-count').textContent=num(listing.length)+'개 매체 · 제목을 클릭해 정렬';
 $('#outlet-page').textContent=listing.length?(page+1)+' / '+Math.ceil(listing.length/50):'0 / 0';$('#outlet-prev').disabled=page===0;$('#outlet-next').disabled=(page+1)*50>=listing.length;
}
function selectOutlet(name,scroll=false){
 if(rawBusy)return;
 selected=data.outlets.find(r=>r[0]===name);if(!selected)return;const m=metrics(selected);
 $('#selected-name').textContent=name;$('#selected-note').textContent='이후 연평균 광고비: '+money(m.b[2])+' · 이전 대비 '+pct(m.change);
 annual('#outlet-chart',selected);indexChart('#outlet-index',[selected]);
 table($('#selected-table'),['연도','광고비','건수','건당 광고비'],data.years.map((y,i)=>[y,money(m.a[i]),num(m.n[i]),money(m.per_year[i])]));
 resetRaw();if(scroll)$('#outlet-profile').scrollIntoView({behavior:'smooth',block:'start'});
}
function resetRaw(){rawOffset=0;rawTotal=0;rawSort='원본 행';rawDir='ASC';$('#raw-table').innerHTML='';$('#raw-page').textContent='';$('#raw-status').textContent='선택한 연도의 원자료를 조회할 수 있습니다.';$('#raw-prev').disabled=true;$('#raw-next').disabled=true;}
function quote(v){return "'"+String(v).replaceAll("'","''")+"'";}
async function connect(){
 if(conn)return;
 const bundle=await duckdb.selectBundle(duckdb.getJsDelivrBundles());
 const worker=new Worker(URL.createObjectURL(new Blob(['importScripts("'+bundle.mainWorker+'");'],{type:'text/javascript'})));
 db=new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(),worker);await db.instantiate(bundle.mainModule,bundle.pthreadWorker);conn=await db.connect();
}
const rawColumns=['원본 행','기관분류','기관명','원본 매체명','통합 매체명','광고명','광고비','수수료','총계(VAT포함)','광고시작일','광고종료일'];
async function loadRaw(){
 if(!selected||rawBusy)return;rawBusy=true;$('#raw-load').disabled=true;$('#raw-year').disabled=true;$('#raw-prev').disabled=true;$('#raw-next').disabled=true;$('#raw-status').textContent='원자료 조회 중…';
 const year=Number($('#raw-year').value),name=selected[0],aliases=Object.entries(data.aliases).filter(([,dest])=>dest===name).map(([raw])=>quote(raw)),override=data.overrides[String(year)]||{},excluded=Object.keys(override).map(Number),included=Object.entries(override).filter(([,dest])=>dest===name).map(([row])=>Number(row));
 const base=aliases.length?'("매체명" IN ('+aliases.join(',')+')'+(excluded.length?' AND source_row NOT IN ('+excluded.join(',')+')':'')+')':'FALSE';
 const condition='("매체구분"=\'인쇄\' AND ('+base+(included.length?' OR source_row IN ('+included.join(',')+')':'')+'))';
 try{
  await connect();const url=new URL('data/ads-'+year+'.parquet',location.href).href;
  const query='SELECT source_row AS "원본 행","기관분류","기관명","매체명" AS "원본 매체명",'+quote(name)+' AS "통합 매체명","광고명","광고료" AS "광고비","수수료","총계(VAT포함)","광고시작일","광고종료일" FROM read_parquet('+quote(url)+') WHERE '+condition+' ORDER BY "'+rawSort+'" '+rawDir+' NULLS LAST,"원본 행" LIMIT 100 OFFSET '+rawOffset;
  const result=await conn.query(query),rows=result.toArray().map(r=>r.toJSON());rawTotal=selected[2][data.years.indexOf(year)];
  const t=$('#raw-table');
  t.innerHTML='<thead><tr>'+rawColumns.map(c=>'<th><button data-sort="'+esc(c)+'">'+esc(c)+' '+(rawSort===c?(rawDir==='ASC'?'▲':'▼'):'↕')+'</button></th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+rawColumns.map(c=>{const v=row[c],s=/광고비|수수료|총계/.test(c)?num(v):String(v??'');return'<td title="'+esc(s)+'">'+esc(s)+'</td>';}).join('')+'</tr>').join('')+'</tbody>';
  t.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{if(rawBusy)return;const k=b.dataset.sort;rawDir=rawSort===k&&rawDir==='ASC'?'DESC':'ASC';rawSort=k;rawOffset=0;loadRaw();});
  $('#raw-status').textContent=name+' · '+year+'년 · '+num(rawTotal)+'건 · 광고비 '+money(selected[1][data.years.indexOf(year)])+' (정제 분류 기준)';
  $('#raw-page').textContent=rawTotal?num(rawOffset+1)+'–'+num(rawOffset+rows.length)+' / '+num(rawTotal):'0건';
 }catch(e){$('#raw-status').textContent='원자료 조회 오류: '+e.message;rawTotal=0;}
 finally{rawBusy=false;$('#raw-load').disabled=false;$('#raw-year').disabled=false;$('#raw-prev').disabled=rawOffset===0;$('#raw-next').disabled=rawOffset+100>=rawTotal;}
}
$('#outlet-search').oninput=()=>data&&getListing();$('#outlet-scope').onchange=()=>data&&getListing();
$('#clear-outlet').onclick=()=>{$('#outlet-search').value='';$('#outlet-scope').value='all';getListing();};
$('#outlet-prev').onclick=()=>{if(page>0){page--;renderList();}};$('#outlet-next').onclick=()=>{if((page+1)*50<listing.length){page++;renderList();}};
$('#raw-load').onclick=()=>{rawOffset=0;loadRaw();};$('#raw-year').onchange=resetRaw;$('#raw-prev').onclick=()=>{if(!rawBusy&&rawOffset>0){rawOffset-=100;loadRaw();}};$('#raw-next').onclick=()=>{if(!rawBusy&&rawOffset+100<rawTotal){rawOffset+=100;loadRaw();}};
window.addEventListener('resize',()=>instances.forEach(c=>c.resize()));
fetch('./data/newspaper.json?v=20261226-dot').then(r=>{if(!r.ok)throw Error('집계 파일을 읽지 못했습니다.');return r.json();}).then(d=>{data=d;$('#paper-status').textContent='원본 대조 완료 · 1,249개 매체';$('#raw-year').innerHTML=data.years.map(y=>'<option '+(y===2025?'selected ':'')+'value="'+y+'">'+y+'년</option>').join('');$('#validation-note').textContent='2019~2025년 1,249개 신문, 508,301건을 원자료와 대조했습니다.';renderOverview();getListing();}).catch(e=>$('#paper-status').textContent='자료 로딩 오류: '+e.message);


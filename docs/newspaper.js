import * as duckdb from 'https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm';
const $=s=>document.querySelector(s), fmt=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}), num=v=>v==null?'—':fmt.format(v), pct=v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+'%';
function money(v){if(v==null)return'—';let n=Math.round(Math.abs(Number(v))),a=[];for(const [unit,base] of [['조',1e12],['억',1e8],['만',1e4]]){const part=Math.floor(n/base);if(part){a.push(num(part)+unit);n%=base;}}if(n)a.push(num(n));return (v<0?'−':'')+(a.length?a.join(' '):'0')+'원';}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#0a695d','#c18a43','#50748c','#a46555','#7c8f4b'];
const compareColors=['#168678','#c16e58','#568db3','#c68b39','#91a852','#9b73b2'];
let compared=[],outletMetric='fee';
let data,selected=null,listing=[],page=0,sortKey='delta',sortDir=-1,db,conn,rawOffset=0,rawBusy=false,rawSort='원본 행',rawDir='ASC',rawTotal=0;
const instances=new Map();
const chartOptions=new Map();
const isDark=()=>document.documentElement.dataset.theme==='dark';
const darkColors={'#0a695d':'#62cdb5','#c18a43':'#edae57','#50748c':'#89b9dd','#a46555':'#ef9a87','#7c8f4b':'#bbd580','#538d7d':'#80d5c0','#b47d2d':'#ffc478','#568db3':'#a7d3f2','#b88840':'#f7c57d','#a0aca6':'#aabbb4','#a4aaa6':'#afc1b9','#168678':'#65d4be','#c16e58':'#f29a88','#568db3':'#9dc9ee','#c68b39':'#ffbf65','#91a852':'#bfd988','#9b73b2':'#d6a8ed'};
const colorFor=c=>isDark()?(darkColors[c]??c):c;
function cloneOption(x){if(Array.isArray(x))return x.map(cloneOption);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,cloneOption(v)]));return x;}
function recolor(x,skip=false){if(Array.isArray(x))return x.map(v=>recolor(v,skip));if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,recolor(v,skip)]));return typeof x==='string'&&!skip?colorFor(x):x;}
function setChart(id,source){
 const el=$(id);let c=instances.get(id);if(!c){c=echarts.init(el);instances.set(id,c);}
 const dark=isDark(),tone=dark?'#cbd8d2':'#52615d',line=dark?'#354840':'#e3e8e3',isBubble=id==='#distribution-chart',option=recolor(cloneOption(source),isBubble);
 const axis=a=>({...a,axisLabel:{...a.axisLabel,color:tone},axisLine:{...a.axisLine,lineStyle:{...a.axisLine?.lineStyle,color:line}},splitLine:{...a.splitLine,lineStyle:{...a.splitLine?.lineStyle,color:line}}});
 for(const k of ['xAxis','yAxis'])if(option[k])option[k]=Array.isArray(option[k])?option[k].map(axis):axis(option[k]);
 option.textStyle={...option.textStyle,color:tone};option.legend={...option.legend,textStyle:{...option.legend?.textStyle,color:tone}};
 option.tooltip={...option.tooltip,backgroundColor:dark?'#24362f':'#fff',borderColor:dark?'#58736a':'#dce3dd',borderWidth:1,textStyle:{color:dark?'#f0f6f3':'#14211f',fontSize:12}};
 for(const ser of option.series||[]){
  if(ser.label?.show)ser.label={color:isBubble?'#fff':id==='#heat-chart'?'#14211f':tone,...ser.label,textBorderWidth:0,textBorderColor:'transparent'};
  if(Array.isArray(ser.data))ser.data=ser.data.map(d=>d&&typeof d==='object'&&!Array.isArray(d)&&d.label?{...d,label:{color:tone,...d.label,textBorderWidth:0,textBorderColor:'transparent'}}:d);
 }
 c.setOption(option,true);
}
const chart=(id,option)=>{chartOptions.set(id,option);setChart(id,option);};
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
function periodCompare(id,rows){
 const ms=rows.map(metrics).reverse(), before='#50748c', after='#c18a43';
 const values=ms.map((m,i)=>[m.b[0],m.b[2],i]);
 // Dumbbell: each pair of points is one group and the connector is the change.
 chart(id,{...common,grid:{left:128,right:43,top:41,bottom:29},legend:{data:['변경 전 연평균','변경 후 연평균'],top:0},
 xAxis:{...wonAxis,min:0},yAxis:{type:'category',data:ms.map(m=>m.name),axisLabel:{fontSize:10}},
 tooltip:{trigger:'item',formatter:p=>{const m=ms[p.value[1]];return esc(m.name)+'<br>'+esc(p.seriesName)+': <b>'+money(p.value[0])+'</b>';}},
 series:[{type:'custom',silent:true,tooltip:{show:false},renderItem:(params,api)=>{const a=api.coord([api.value(0),api.value(2)]),b=api.coord([api.value(1),api.value(2)]);return{type:'line',shape:{x1:a[0],y1:a[1],x2:b[0],y2:b[1]},style:{stroke:'#a0aca6',lineWidth:3,lineCap:'round'}};},encode:{x:[0,1],y:2},data:values},
 {name:'변경 전 연평균',type:'scatter',symbol:'circle',symbolSize:11,data:ms.map((m,i)=>[m.b[0],i]),itemStyle:{color:before},label:{show:true,position:'top',formatter:p=>num(Math.round(p.value[0]/1e8))+'억',fontSize:10,color:'#568db3'},z:5},
 {name:'변경 후 연평균',type:'scatter',symbol:'diamond',symbolSize:13,data:ms.map((m,i)=>[m.b[2],i]),itemStyle:{color:after},label:{show:true,position:'bottom',formatter:p=>num(Math.round(p.value[0]/1e8))+'억',fontSize:10,color:'#b88840'},z:6}]});
}
function composition(){
 const idx=data.years.indexOf(2025),total=data.groups[0][1][idx],maj=new Set(data.major.slice(0,12));
 const groups=[{name:'주요신문 12개',color:colors[0],major:true},{name:'그 외 신문',color:colors[1],major:false}].map(g=>{
 const rows=data.outlets.filter(r=>maj.has(r[0])===g.major&&r[1][idx]>0).sort((a,b)=>b[1][idx]-a[1][idx]);
 const amount=sum(rows.map(r=>r[1][idx])),top=rows.slice(0,5),rest=sum(rows.slice(5).map(r=>r[1][idx]));
 return {...g,rows,amount,top,rest,share:100*amount/total};
 });
 $('#paper-composition').innerHTML='<div class="paper-composition-head"><span>2025년 전체 종이신문 광고비</span><strong>'+money(total)+'</strong></div><div class="composition-split" aria-label="전체 광고비 비중">'+groups.map(g=>'<div style="width:'+g.share+'%;background:'+g.color+'" title="'+esc(g.name)+' '+num(g.share)+'%">'+num(g.share)+'%</div>').join('')+'</div><div class="composition-panes">'+groups.map(g=>'<section class="composition-pane" style="--group:'+g.color+'"><h4><span>'+g.name+'</span><b>'+num(g.share)+'%</b></h4><p class="composition-total">'+money(g.amount)+' · 해당 집단에서 2025년 집행된 '+num(g.rows.length)+'개 신문</p><ol>'+g.top.map((r,i)=>'<li><span>'+ (i+1)+'. '+esc(r[0])+'</span><b>'+num(r[1][idx]/1e8)+'억 원</b></li>').join('')+'<li><span>나머지 '+num(g.rows.length-g.top.length)+'개 신문</span><b>'+num(g.rest/1e8)+'억 원</b></li></ol></section>').join('')+'</div>';
}
function table(el,heads,rows){el.innerHTML='<thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td title="'+esc(v)+'">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody>';}
function renderOverview(){
 const r=data.groups[0],m=metrics(r);
 $('#p2019').textContent=money(m.a[0]);$('#p2025').textContent=money(m.a[6]);$('#pchange').textContent=pct(m.change);$('#prows').textContent=num(sum(m.n))+'건';
 annual('#annual-chart',r);
 chart('#readership-chart',{...common,grid:{left:50,right:27,top:38,bottom:35},legend:{show:false},xAxis:{type:'category',data:data.years.map(String),axisLabel:{formatter:v=>v==='2022'?'{special|2022*}':v,rich:{special:{color:'#b47d2d',fontWeight:'bold'}}}},yAxis:{type:'value',min:7,max:13,axisLabel:{formatter:v=>num(v)+'%'},splitLine:{lineStyle:{color:'#e3e8e3'}}},
 tooltip:{trigger:'item',formatter:p=>p.name+'년 · 열독률 <b>'+num(p.value)+'%</b>'+(p.name==='2022'?'<br>조사 방식 변경':'')},
 series:[{name:'열독률',type:'line',data:[12.3,10.2,8.9,null,10.2,9.6,8.4],symbolSize:9,lineStyle:{width:3},label:{show:true,position:'top',formatter:p=>num(p.value)+'%',color:'#538d7d',fontWeight:'bold'}},
 {name:'2022년 조사 변경 구간',type:'line',data:[null,null,8.9,9.7,10.2,null,null],symbol:'none',silent:true,lineStyle:{color:'#c18a43',width:2,type:'dashed'}},
 {name:'2022년 조사 방식 변경',type:'scatter',data:[null,null,null,9.7,null,null,null],symbolSize:13,itemStyle:{color:'#c18a43'},label:{show:true,position:'top',formatter:'9.7%*\n조사 방식 변경',fontSize:11,color:'#b47d2d',fontWeight:'bold'}}]});
 chart('#average-chart',{...common,legend:{show:false},xAxis:{...common.xAxis,data:data.years},yAxis:{...common.yAxis,axisLabel:{formatter:v=>num(v/1e4)+'만'}},tooltip:{...common.tooltip,formatter:moneyTip},series:[{name:'건당 광고비',type:'line',areaStyle:{opacity:.12},data:m.per_year}]});
 const major=data.groups[1],other=data.groups[2];
 chart('#share-chart',{...common,grid:{left:48,right:42,top:42,bottom:30},legend:{top:0},xAxis:{...common.xAxis,data:data.years},yAxis:{...common.yAxis,min:0,max:100,axisLabel:{formatter:v=>v+'%'}},
 tooltip:{trigger:'item',formatter:p=>esc(p.name)+'년 · '+esc(p.seriesName)+'<br><b>'+num(p.value)+'%</b><br>'+money((p.seriesIndex===0?major:other)[1][p.dataIndex])},
 series:[major,other].map((row,i)=>({name:row[0],type:'line',data:data.shares[i],symbolSize:9,lineStyle:{width:3},itemStyle:{color:colors[i]},label:{show:true,position:i===0?'bottom':'top',fontSize:10,formatter:p=>p.dataIndex===0||p.dataIndex===6?num(p.value)+'%':''}}))});
 periodCompare('#index-chart',data.groups);
 const extra=data.extra_figures;
 chart('#heat-chart',{...common,grid:{left:110,right:18,top:18,bottom:65},legend:{show:false},xAxis:{type:'category',data:data.years},yAxis:{type:'category',data:extra.heat_labels,axisLabel:{fontSize:10}},visualMap:{min:70,max:135,calculable:true,orient:'horizontal',left:'center',bottom:0,inRange:{color:['#c87362','#f2f2db','#0a695d']}},tooltip:{trigger:'item',formatter:p=>esc(extra.heat_labels[p.value[1]])+' · '+data.years[p.value[0]]+'년: '+num(p.value[2])},series:[{type:'heatmap',data:extra.heat,label:{show:true,fontSize:10,formatter:p=>num(p.value[2])}}]});
 const labels=extra.distribution_labels, maximum=Math.max(...extra.distribution.flat());
 chart('#distribution-chart',{...common,grid:{left:120,right:24,top:14,bottom:35},legend:{show:false},xAxis:{type:'category',data:data.years.map(String),axisLabel:{formatter:v=>v+'년'},boundaryGap:true},yAxis:{type:'category',data:labels,inverse:true,axisLabel:{fontSize:11},splitLine:{show:true,lineStyle:{type:'dashed',color:'#dce3dd'}}},
 tooltip:{trigger:'item',formatter:p=>data.years[p.value[0]]+'년 · '+esc(labels[p.value[1]])+'<br><b>'+num(p.value[2])+'개 신문</b>'},
 series:labels.map((label,i)=>({name:label,type:'scatter',data:extra.distribution.map((r,y)=>[y,i,r[i]]),symbolSize:v=>Math.max(23,Math.sqrt(v[2]/maximum)*48),itemStyle:{color:colors[i],opacity:.88},label:{show:true,formatter:p=>num(p.value[2]),color:'#fff',fontSize:10,fontWeight:'bold'},encode:{x:0,y:1}}))});
 const bubble=instances.get('#distribution-chart');bubble.off('click');bubble.on('click',p=>{if(p.componentType==='series'&&Array.isArray(p.value))openBand(p.value[0],p.value[1],true);});
 composition();
 const groupMetrics=data.groups.map(metrics).reverse();
 chart('#change-chart',{...common,grid:{left:128,right:46,top:18,bottom:30},legend:{show:false},xAxis:{type:'value',min:-4,max:12,interval:4,axisLabel:{formatter:v=>v+'%'},splitLine:{lineStyle:{color:'#e3e8e3'}}},yAxis:{type:'category',data:groupMetrics.map(x=>x.name),axisLabel:{fontSize:10}},
 tooltip:{trigger:'item',formatter:p=>{const m=groupMetrics[p.value[1]];return esc(m.name)+'<br><b>'+pct(m.change)+'</b><br>'+money(m.delta);}},
 series:[{type:'custom',silent:true,tooltip:{show:false},renderItem:(params,api)=>{const a=api.coord([0,api.value(1)]),b=api.coord([api.value(0),api.value(1)]);return{type:'line',shape:{x1:a[0],y1:a[1],x2:b[0],y2:b[1]},style:{stroke:colorFor(api.value(0)>=0?colors[0]:colors[3]),lineWidth:2}};},data:groupMetrics.map((x,i)=>[x.change,i]),encode:{x:0,y:1}},
 {name:'증감률',type:'scatter',symbolSize:10,data:groupMetrics.map((x,i)=>({value:[x.change,i],label:{position:x.change>=0?'right':'left'},itemStyle:{color:x.change>=0?colors[0]:colors[3]}})),label:{show:true,formatter:p=>pct(p.value[0]),fontWeight:'bold',fontSize:11},markLine:{symbol:'none',silent:true,label:{show:false},data:[{xAxis:0}],lineStyle:{color:'#a0aca6'}},encode:{x:0,y:1}}]});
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
 t.innerHTML='<thead><tr><th>비교</th>'+sortFields.map(([key,label])=>'<th><button data-key="'+key+'">'+label+' '+(sortKey===key?(sortDir===1?'▲':'▼'):'↕')+'</button></th>').join('')+'</tr></thead><tbody>'+slice.map(x=>'<tr data-chosen="'+compared.includes(x.name)+'"><td><input class="compare-check" type="checkbox" aria-label="'+esc(x.name)+' 비교" data-compare="'+esc(x.name)+'" '+(compared.includes(x.name)?'checked':'')+'></td><td><button class="outlet-link" data-name="'+esc(x.name)+'">'+esc(x.name)+'</button></td>'+[money(x.before),money(x.transition),money(x.after),money(x.delta),pct(x.change),num(x.count),money(x.avg)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody>';
 t.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{const k=b.dataset.key;sortDir=sortKey===k?-sortDir:k==='name'?1:-1;sortKey=k;getListing();});
 t.querySelectorAll('[data-name]').forEach(b=>b.onclick=()=>addOutlet(b.dataset.name,true));
 t.querySelectorAll('[data-compare]').forEach(b=>b.onchange=()=>b.checked?addOutlet(b.dataset.compare,false):removeOutlet(b.dataset.compare));
 $('#outlet-count').textContent=num(listing.length)+'개 매체 · 비교 체크박스로 여러 신문 선택 · 열 제목으로 정렬';
 $('#outlet-page').textContent=listing.length?(page+1)+' / '+Math.ceil(listing.length/50):'0 / 0';$('#outlet-prev').disabled=page===0;$('#outlet-next').disabled=(page+1)*50>=listing.length;
}
function addOutlet(name,scroll){
 if(rawBusy){renderList();return;}
 if(!compared.includes(name)){
  if(compared.length>=6){$('#compare-chips').setAttribute('title','최대 6개까지 비교할 수 있습니다.');renderList();$('#outlet-count').textContent='최대 6개까지 비교할 수 있습니다. 기존 선택을 하나 해제하세요.';return;}
  compared.push(name);
 }
 renderCompared(name);
 if(scroll)$('#outlet-profile').scrollIntoView({behavior:'smooth',block:'start'});
}
function removeOutlet(name){if(rawBusy){renderList();return;}compared=compared.filter(n=>n!==name);renderCompared();}
function renderCompared(preferred){
 const rows=compared.map(n=>data.outlets.find(r=>r[0]===n)).filter(Boolean),ms=rows.map(metrics);
 $('#compare-chips').innerHTML=rows.length?rows.map((r,i)=>'<button class="compare-chip" type="button" style="--chip:'+compareColors[i]+'" data-remove="'+esc(r[0])+'" aria-label="'+esc(r[0])+' 선택 해제">'+esc(r[0])+' ×</button>').join(''):'신문을 선택하세요';
 $('#compare-chips').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>removeOutlet(b.dataset.remove));
 $('#compare-clear').disabled=!rows.length;$('#compare-go').disabled=!rows.length;
 $('#selected-name').textContent=rows.length===1?rows[0][0]:rows.length?rows.length+'개 신문 비교':'신문을 선택하세요';
 $('#selected-note').textContent=rows.length===1?'이후 연평균 광고비: '+money(ms[0].b[2])+' · 이전 대비 '+pct(ms[0].change):rows.length?rows.map(r=>r[0]).join(' · '):'';
 const current=preferred||selected?.[0];
 selected=data.outlets.find(r=>r[0]===current)||rows[0]||null;
 $('#raw-outlet').innerHTML='<option value="">신문 선택</option>'+[...data.outlets].sort((a,b)=>a[0].localeCompare(b[0],'ko')).map(r=>'<option value="'+esc(r[0])+'" '+(selected===r?'selected':'')+'>'+esc(r[0])+'</option>').join('');
 $('#raw-outlet').value=selected?.[0]||'';$('#raw-load').disabled=!selected;
 if(rows.length){
  renderAnnualCompare(rows);renderIndexCompare(rows);
  table($('#selected-table'),['신문명','연도','광고비','건수','건당 광고비'],rows.flatMap((r,i)=>data.years.map((y,j)=>[r[0],y,money(ms[i].a[j]),num(ms[i].n[j]),money(ms[i].per_year[j])])));
 }else{
  for(const id of ['#outlet-chart','#outlet-index']){instances.get(id)?.clear();chartOptions.delete(id);}
  $('#selected-table').innerHTML='';
 }
 resetRaw();renderList();
}
function renderAnnualCompare(rows){
 const fee=outletMetric==='fee';
 chart('#outlet-chart',{...common,color:compareColors,grid:{left:58,right:32,top:50,bottom:34},legend:{top:0,type:'scroll'},xAxis:{...common.xAxis,data:data.years,axisLabel:{formatter:v=>v==='2021'||v===2021?'2021 전환기':v,fontSize:10}},yAxis:fee?wonAxis:{...common.yAxis,axisLabel:{formatter:v=>num(v)+'건'}},
 tooltip:{trigger:'item',formatter:p=>p.name+'년 · '+esc(p.seriesName)+'<br><b>'+(fee?money(p.value):num(p.value)+'건')+'</b>'},
 series:rows.map((r,i)=>({name:r[0],type:'line',data:fee?r[1]:r[2],symbolSize:8,lineStyle:{width:2.5},markLine:i===0?{symbol:'none',silent:true,label:{show:false},data:[{xAxis:2}],lineStyle:{type:'dashed',color:'#c18a43'}}:undefined}))});
}
function renderIndexCompare(rows){
 const values=rows.flatMap(r=>metrics(r).index).filter(v=>v!=null),lo=Math.max(0,Math.floor(Math.min(100,...values)/10)*10-10),hi=Math.ceil(Math.max(100,...values)/10)*10+10;
 chart('#outlet-index',{...common,color:compareColors,grid:{left:51,right:24,top:53,bottom:45},legend:{top:0,type:'scroll'},xAxis:{...common.xAxis,data:period,axisLabel:{fontSize:10,interval:0}},yAxis:{...common.yAxis,min:lo,max:hi,axisLabel:{formatter:v=>num(v)}},
 tooltip:{trigger:'item',formatter:p=>esc(p.seriesName)+' · '+esc(p.name)+'<br><b>'+num(p.value)+'</b> (기준 100)'},
 series:rows.map((r,i)=>({name:r[0],type:'line',data:metrics(r).index,symbolSize:9,connectNulls:false,lineStyle:{width:2.5},label:{show:rows.length===1,position:'top',formatter:p=>num(p.value)},markLine:i===0?{symbol:'none',silent:true,data:[{yAxis:100}],label:{show:false},lineStyle:{color:'#a4aaa6',type:'dashed'}}:undefined}))});
}
function resetRaw(){rawOffset=0;rawTotal=0;rawSort='원본 행';rawDir='ASC';$('#raw-table').innerHTML='';$('#raw-page').textContent='';$('#raw-status').textContent=selected?'선택한 신문과 연도의 원자료를 조회할 수 있습니다.':'신문을 선택한 뒤 조회할 수 있습니다.';$('#raw-prev').disabled=true;$('#raw-next').disabled=true;}
function quote(v){return "'"+String(v).replaceAll("'","''")+"'";}
async function connect(){
 if(conn)return;
 const bundle=await duckdb.selectBundle(duckdb.getJsDelivrBundles());
 const worker=new Worker(URL.createObjectURL(new Blob(['importScripts("'+bundle.mainWorker+'");'],{type:'text/javascript'})));
 db=new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(),worker);await db.instantiate(bundle.mainModule,bundle.pthreadWorker);conn=await db.connect();
}
const rawColumns=['원본 행','기관분류','기관명','원본 매체명','통합 매체명','광고명','광고비','수수료','총계(VAT포함)','광고시작일','광고종료일'];
async function loadRaw(){
 if(!selected||rawBusy)return;rawBusy=true;$('#raw-load').disabled=true;$('#raw-year').disabled=true;$('#raw-outlet').disabled=true;$('#raw-prev').disabled=true;$('#raw-next').disabled=true;$('#raw-status').textContent='원자료 조회 중…';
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
 finally{rawBusy=false;$('#raw-load').disabled=false;$('#raw-year').disabled=false;$('#raw-outlet').disabled=false;$('#raw-prev').disabled=rawOffset===0;$('#raw-next').disabled=rawOffset+100>=rawTotal;}
}
// Each distribution bubble uses the same positive-ad-fee bands as the Python aggregate.
const bands=[[0,1e7],[1e7,5e7],[5e7,1e8],[1e8,5e8],[5e8,Infinity]];
let bandRows=[],bandShown=[],bandPage=0,bandSort='fee',bandDir=-1;
function setupBand(){
 $('#band-year').innerHTML=data.years.map((y,i)=>'<option value="'+i+'" '+(y===2025?'selected':'')+'>'+y+'년</option>').join('');
 $('#band-range').innerHTML=data.extra_figures.distribution_labels.map((n,i)=>'<option value="'+i+'" '+(i===4?'selected':'')+'>'+esc(n)+'</option>').join('');
}
function openBand(y,b,scroll=false){
 if(!data||!Number.isInteger(y)||!Number.isInteger(b)||!bands[b]||data.years[y]==null)return;
 const [lo,hi]=bands[b],year=data.years[y],label=data.extra_figures.distribution_labels[b];
 $('#band-year').value=String(y);$('#band-range').value=String(b);
 bandRows=data.outlets.filter(r=>r[1][y]>0&&r[1][y]>=lo&&r[1][y]<hi).map(r=>({name:r[0],fee:r[1][y],count:r[2][y]})).sort((a,b)=>b.fee-a.fee||a.name.localeCompare(b.name,'ko')).map((r,i)=>({...r,rank:i+1}));
 $('#band-results').hidden=false;$('#band-search').value='';$('#band-title').textContent=year+'년 · '+label+' · '+num(bandRows.length)+'개 신문';
 $('#band-summary').textContent='광고비 합계 '+money(sum(bandRows.map(r=>r.fee)))+' · 집행 '+num(sum(bandRows.map(r=>r.count)))+'건 · 광고비 높은 순';
 $('#band-download').disabled=bandRows.length===0;bandPage=0;renderBand();
 if(scroll){$('#band-results').scrollIntoView({behavior:'smooth',block:'start'});$('#band-title').focus({preventScroll:true});}
}
function renderBand(){
 const q=$('#band-search').value.trim().toLowerCase();
 bandShown=bandRows.filter(r=>r.name.toLowerCase().includes(q)).sort((a,b)=>bandDir*(typeof a[bandSort]==='string'?a[bandSort].localeCompare(b[bandSort],'ko'):a[bandSort]-b[bandSort]));const last=Math.max(0,Math.ceil(bandShown.length/25)-1);bandPage=Math.max(0,Math.min(last,bandPage));
 table($('#band-table'),['순위','신문명','광고비','집행 건수'],bandShown.slice(bandPage*25,bandPage*25+25).map(r=>[r.rank,r.name,money(r.fee),num(r.count)]));
 $('#band-table').querySelectorAll('th').forEach((th,i)=>{const k=['rank','name','fee','count'][i],b=document.createElement('button');b.type='button';b.className='sort-header';b.textContent=th.textContent+' '+(bandSort===k?(bandDir===1?'▲':'▼'):'↕');th.replaceChildren(b);b.onclick=()=>{bandDir=bandSort===k?-bandDir:1;bandSort=k;bandPage=0;renderBand()}});
 $('#band-count').textContent=num(bandShown.length)+'개 신문'+(q?' (전체 '+num(bandRows.length)+'개 중)':'');
 $('#band-page').textContent=bandShown.length?num(bandPage*25+1)+'–'+num(Math.min(bandShown.length,(bandPage+1)*25))+' / '+num(bandShown.length):'0개';
 $('#band-prev').disabled=bandPage===0;$('#band-next').disabled=bandPage>=last;
}
function downloadBand(){
 if(!bandRows.length)return;const yr=data.years[Number($('#band-year').value)],label=data.extra_figures.distribution_labels[Number($('#band-range').value)];
 const csvCell=v=>{let x=String(v??'');if(/^[=+@-]/.test(x)&&typeof v!=='number')x="'"+x;return '"'+x.replaceAll('"','""')+'"';};
 const body=[['연도','광고비 구간','순위','신문명','광고비(원)','집행 건수'],...bandRows.map(r=>[yr,label,r.rank,r.name,r.fee,r.count])].map(r=>r.map(csvCell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',body],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='종이신문_'+yr+'_'+label+'_'+bandRows.length+'개.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('#band-open').onclick=()=>openBand(Number($('#band-year').value),Number($('#band-range').value),true);
$('#band-year').onchange=$('#band-range').onchange=()=>{if(!$('#band-results').hidden)openBand(Number($('#band-year').value),Number($('#band-range').value));};
$('#band-close').onclick=()=>{$('#band-results').hidden=true;$('#band-open').focus();};
$('#band-search').oninput=()=>{bandPage=0;renderBand();};
$('#band-prev').onclick=()=>{bandPage--;renderBand();};$('#band-next').onclick=()=>{bandPage++;renderBand();};$('#band-download').onclick=downloadBand;
$('#outlet-search').oninput=()=>data&&getListing();$('#outlet-scope').onchange=()=>data&&getListing();
$('#clear-outlet').onclick=()=>{$('#outlet-search').value='';$('#outlet-scope').value='all';getListing();};
$('#outlet-prev').onclick=()=>{if(page>0){page--;renderList();}};$('#outlet-next').onclick=()=>{if((page+1)*50<listing.length){page++;renderList();}};
$('#compare-clear').onclick=()=>{if(rawBusy)return;compared=[];renderCompared();};$('#compare-go').onclick=()=>$('#outlet-profile').scrollIntoView({behavior:'smooth',block:'start'});document.querySelectorAll('[data-outlet-metric]').forEach(b=>b.onclick=()=>{outletMetric=b.dataset.outletMetric;document.querySelectorAll('[data-outlet-metric]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(compared.length)renderAnnualCompare(compared.map(n=>data.outlets.find(r=>r[0]===n)));});
$('#raw-load').onclick=()=>{rawOffset=0;loadRaw();};$('#raw-year').onchange=resetRaw;$('#raw-outlet').onchange=()=>{if(rawBusy)return;selected=data.outlets.find(r=>r[0]===$('#raw-outlet').value)||null;$('#raw-load').disabled=!selected;resetRaw();};$('#raw-prev').onclick=()=>{if(!rawBusy&&rawOffset>0){rawOffset-=100;loadRaw();}};$('#raw-next').onclick=()=>{if(!rawBusy&&rawOffset+100<rawTotal){rawOffset+=100;loadRaw();}};
let lastDark=isDark();window.addEventListener('resize',()=>{if(lastDark!==isDark()){lastDark=isDark();chartOptions.forEach((option,id)=>setChart(id,option));}instances.forEach(c=>c.resize());});
fetch('./data/newspaper.json?v=20261226-dot').then(r=>{if(!r.ok)throw Error('집계 파일을 읽지 못했습니다.');return r.json();}).then(d=>{data=d;$('#paper-status').textContent='원본 대조 완료 · 1,249개 매체';$('#raw-year').innerHTML=data.years.map(y=>'<option '+(y===2025?'selected ':'')+'value="'+y+'">'+y+'년</option>').join('');$('#validation-note').textContent='2019~2025년 1,249개 신문, 508,301건을 원자료와 대조했습니다.';setupBand();renderOverview();getListing();renderCompared();}).catch(e=>$('#paper-status').textContent='자료 로딩 오류: '+e.message);


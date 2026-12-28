const root=document.documentElement,button=document.querySelector('[data-theme-toggle]');
const saved=localStorage.getItem('government-ad-theme-v2')||'light';root.dataset.theme=saved;
if(button){const sync=()=>button.textContent=root.dataset.theme==='dark'?'라이트 모드':'다크 모드';sync();button.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';localStorage.setItem('government-ad-theme-v2',root.dataset.theme);sync();window.dispatchEvent(new Event('resize'));});}
function repaintCharts(){if(!window.echarts)return;const dark=root.dataset.theme==='dark',color=dark?'#c7d2cd':'#52615d',line=dark?'#34413d':'#e3e8e3';document.querySelectorAll('.chart,.paper-chart').forEach(el=>{const c=echarts.getInstanceByDom(el);if(!c)return;const x={axisLabel:{color},axisLine:{lineStyle:{color:line}},splitLine:{lineStyle:{color:line}}};c.setOption({textStyle:{color},legend:{textStyle:{color}},xAxis:x,yAxis:x});});}
repaintCharts();window.addEventListener('load',repaintCharts);window.addEventListener('resize',repaintCharts);


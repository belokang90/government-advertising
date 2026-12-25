"""Build case and anniversary web data and ECharts series using Python.
Usage: python scripts/build_investigation.py "stage-source/3차 - 정부광고"
"""
import csv, hashlib, json, pathlib, re, sys, unicodedata
from collections import Counter
import pandas as pd
import pyarrow.parquet as pq
from pptx import Presentation

SRC=pathlib.Path(sys.argv[1]);OUT=pathlib.Path("docs/data")
YEARS=list(range(2019,2027))
COLS=['data_year','source_row','기관분류','기관명','매체구분','매체명','광고명','광고료','수수료','총계(VAT포함)','광고시작일','광고종료일']
def norm(s):return re.sub(r'[^\w]|_','',unicodedata.normalize('NFKC',str(s))).lower()
def textnorm(s):return str(s).replace('\r\n','\n').strip()
def read(name):return pd.read_csv(SRC/name,encoding='utf-8-sig',low_memory=False)
def save(name,obj):(OUT/name).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8')
def intsum(s):return int(round(s.sum()))
def series(name,typ,values):return {'name':name,'type':typ,'data':values}
def annual_fig(rows,amount='amount'):
    return {'kind':'annual','labels':[x['year'] for x in rows],'series':[series('광고료','bar',[x[amount] for x in rows]),series('집행 건수','line',[x['count'] for x in rows])]}
def ranking_fig(rows,field,limit=12):
    g=rows.groupby(field,dropna=False)['광고료'].sum().sort_values(ascending=False).head(limit)
    return {'kind':'rank','labels':[str(x) for x in g.index],'series':[series('광고료','bar',[int(x) for x in g.values])]}
def composition_fig(rows,field):
    g=rows.groupby(field,dropna=False)['광고료'].sum().sort_values(ascending=False)
    return {'kind':'pie','series':[series('광고료','pie',[{'name':str(n),'value':int(v)} for n,v in g.items() if v>0])]}
def flow_fig(rows):
    g=rows.groupby(['기관분류','매체구분'],dropna=False)['광고료'].sum()
    links=[{'source':'기관 · '+str(a),'target':'매체 · '+str(m),'value':int(v)} for (a,m),v in g.items() if v>0]
    names=sorted({edge[k] for edge in links for k in ('source','target')})
    return {'kind':'sankey','nodes':[{'name':n} for n in names],'links':links}
def totals(rows):
    return {'count':len(rows),'amount':intsum(rows['광고료']),'total':intsum(rows['총계(VAT포함)']),'fee':intsum(rows['수수료']),'agencies':int(rows['기관명'].nunique()),'outlets':int(rows['매체명'].nunique())}
def years_summary(d):return [{'year':y,**totals(d[d.data_year==y])} for y in YEARS]
def detail(d):
    return [[int(r[0]),int(r[1]),*[str(v) if pd.notna(v) else '' for v in r[2:7]],*[int(v) for v in r[7:10]],*[str(v) if pd.notna(v) else '' for v in r[10:]]] for r in d[COLS].itertuples(index=False,name=None)]
def case_data(d):
    ys=years_summary(d)
    views={str(y):{'metrics':totals(g),'agencies':ranking_fig(g,'기관명'),'media':composition_fig(g,'매체구분')} for y,g in [('all',d)]+[(y,d[d.data_year==y]) for y in YEARS]}
    return {'annual':ys,'annual_figure':annual_fig(ys),'views':views,'rows':detail(d)}
frames=[]
for y in YEARS:
    t=pq.read_table(OUT/f'ads-{y}.parquet').to_pandas(); frames.append(t)
raw=pd.concat(frames,ignore_index=True)
normalized=raw['매체명'].map(norm)
sky=raw[normalized.str.contains('스카이데일리|skydaily',regex=True)].copy()
law=raw[normalized.str.contains('법치와자유',regex=False)].copy()
old=read('스카이데일리_연도별.csv')
for y in YEARS:
    s=totals(sky[sky.data_year==y]);v=old[old['자료연도']==y].iloc[0]
    assert (s['count'],s['amount'],s['total'])==(int(v['건수']),int(v['광고료']),int(v['총집행액'])),y
old_rows=read('스카이데일리_전체집행내역.csv')
assert set(zip(sky.data_year,sky.source_row))==set(zip(old_rows['자료연도'],old_rows['원본 행']))
save('cases.json',{'columns':COLS,'sky':case_data(sky),'law':case_data(law),'law_ppt_previous':{'count':12,'amount':31600000,'cutoff':'2026-09-30'},'source_cutoff':'2026-11-30'})
# Approved anniversary classification remains the authority; cross-check against row-level Parquet.
filename='창간광고_최종_집행내역_동아105반영.csv'
a=read(filename);assert not a.duplicated(['자료연도','원본 행']).any()
d=a.rename(columns={'자료연도':'data_year','원본 행':'source_row','광고명 원문':'광고명','광고료(원)':'광고료','수수료(원)':'수수료','총계(VAT포함, 원)':'총계(VAT포함)'})
joined=d.merge(raw[COLS],on=['data_year','source_row'],how='left',suffixes=('_approved','_raw'),validate='one_to_one')
for c in ['기관분류','기관명','매체구분','매체명','광고명','광고시작일','광고종료일']:
    assert all(joined[c+'_approved'].map(textnorm)==joined[c+'_raw'].map(textnorm)),c
for c in ['광고료','수수료','총계(VAT포함)']:
    assert all(joined[c+'_approved']==joined[c+'_raw']),c
ys=years_summary(d)
old=read('창간광고_동아105반영_연도별.csv')
for s in ys:
    v=old[old['자료연도']==s['year']].iloc[0]
    assert (s['count'],s['amount'],s['fee'],s['total'])==(int(v['건수']),int(v['광고료(원)']),int(v['수수료(원)']),int(v['총계(VAT포함, 원)'])),s
for s in ys:
    g=raw[raw.data_year==s['year']]
    s['share_amount']=100*s['amount']/intsum(g['광고료'])
    s['share_count']=100*s['count']/len(g)
views={}
for y,g in [('all',d)]+[(y,d[d.data_year==y]) for y in YEARS]:
    ev=g.groupby('집계유형').size().sort_values(ascending=False)
    views[str(y)]={'metrics':totals(g),'agencies':ranking_fig(g,'기관명'),'outlets':ranking_fig(g,'매체명'),'media':composition_fig(g,'매체구분'),'flow':flow_fig(g),'evidence':{'kind':'evidence','series':[series('건수','pie',[{'name':str(n),'value':int(v)} for n,v in ev.items()])]}}
types=list(d['집계유형'].unique());images=sorted(d['시안파일'].dropna().unique().tolist())
for y,g in d.groupby('data_year'):
    m=[[int(r),types.index(t),images.index(i) if pd.notna(i) else -1] for r,t,i in g[['source_row','집계유형','시안파일']].itertuples(index=False,name=None)]
    save(f'anniversary-{y}.json',m)
meet=read('창간광고_회의록_핵심참고.csv')
meetings=[{'date':str(r['회의일']),'district':r['자치구'],'meeting':r['회의명'],'speaker':r['발언자'],'subject':r['질의·안건 위치'],'context':r['맥락·주의사항'],'url':r['원문 주소']} for r in meet.to_dict('records')]
save('anniversary.json',{'annual':ys,'annual_figure':annual_fig(ys),'share_figure':{'kind':'percent','labels':YEARS,'series':[series('광고료 비중','line',[s['share_amount'] for s in ys]),series('건수 비중','line',[s['share_count'] for s in ys])]},'views':views,'types':types,'images':images,'meetings':meetings,'validated_rows':len(d),'source_sha256':hashlib.sha256((SRC/filename).read_bytes()).hexdigest()})
print(json.dumps({'sky':totals(sky),'law':totals(law),'anniversary':totals(d),'anniversary_types':d['집계유형'].value_counts().to_dict(),'all_annual_checks':'matched','all_source_rows':'matched'},ensure_ascii=False))

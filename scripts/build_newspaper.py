"""Rebuild the published paper-newspaper aggregate and mapping from approved inputs.
Usage: python scripts/build_newspaper.py 'paper-source/3차 - 정부광고'
"""
import csv, json, pathlib, sys, collections, hashlib
import pyarrow.parquet as pq
import numpy as np

src=pathlib.Path(sys.argv[1])
def read(name, dicts=True):
    with (src/name).open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f) if dicts else csv.reader(f))
full='정부광고_1.4_전체매체_증감보강.csv'
group='정부광고_1.4_집단및주요매체_증감보강.csv'
cross='정부광고_매체명통합_제주반영_대조표.csv'
agency='대행매체_최종처리.csv'
names={r[0]:r for r in read(full,False)[1:]}
groups=read(group,False)[1:]
aliases={r['원본 매체명']:r['통합 매체명'] for r in read(cross) if r['분류']=='신문'}
corrections={(int(r['연도']),int(r['원본행'])):r for r in read(agency)}
years=list(range(2019,2026))
def record(r): return [r[0],[int(x) for x in r[1:8]],[int(x) for x in r[8:15]]]
outlets=[record(r) for r in names.values()]
outlets.sort(key=lambda r:r[0])
checks=[]
overrides={}
for year in years:
    p=pathlib.Path('docs/data')/f'ads-{year}.parquet'
    table=pq.read_table(p,columns=['source_row','매체구분','매체명','광고료','광고명']).to_pydict()
    sums=collections.defaultdict(float); counts=collections.Counter()
    fixed={}
    expected={n:r for n,r in names.items()}
    for row,typ,raw,value,title in zip(*table.values()):
        dest=None
        correction=corrections.get((year,row))
        if correction:
            assert (raw or '').strip()==correction['매체명'].strip() and float(value)==float(correction['광고료']) and (title or '').strip()==correction['광고명'].strip(), (year,row)
            if typ=='인쇄' and correction['최종분류']=='신문':
                dest=aliases.get(correction['최종귀속매체'],correction['최종귀속매체'])
            fixed[str(row)]=dest
        elif typ=='인쇄':
            dest=aliases.get(raw)
        if dest:
            sums[dest]+=value or 0; counts[dest]+=1
    assert not (sums.keys()-expected.keys()),year
    assert len(fixed)==sum(y==year for y,_ in corrections),year
    assert all(round(sums[n])==int(r[year-2018]) and counts[n]==int(r[year-2011]) for n,r in expected.items()),year
    amount=round(sum(sums.values()));count=sum(counts.values())
    assert amount==int(groups[0][year-2018]) and count==int(groups[0][year-2011]),year
    checks.append({'year':year,'amount':amount,'rows':count,'matched_outlets':len(names),'overrides':len(fixed)})
    overrides[str(year)]=fixed
def sum_records(label,rows):
    return [label,[sum(r[1][i] for r in rows) for i in range(7)],[sum(r[2][i] for r in rows) for i in range(7)]]
major=[record(r) for r in groups[5:17]]
econ=[record(r) for r in groups[17:20]]
abc=[record(names[n]) for n in ('조선일보','동아일보','한겨레')]
assert sum_records(groups[1][0],major)==record(groups[1])
assert sum_records(groups[3][0],econ)==record(groups[3])
abc_verified=sum_records('ABC 관련 3개',abc)
assert abc_verified==record(groups[4])
abc_verified[0]='조선·동아·한겨레 합계'
data={'years':years,'groups':[record(r) for r in groups[:4]]+[abc_verified],
      'major': [r[0] for r in major+econ], 'outlets':outlets,
      'aliases':aliases,'overrides':overrides,'validation':checks,
      'comparison_members':[r[0] for r in abc],
      'source_sha256':{n:hashlib.sha256((src/n).read_bytes()).hexdigest() for n in (full,group,cross,agency)}}
# Precompute every chart input and period statistic in Python.
def mean(a): return sum(a)/len(a)
def divide(a,b):return a/b if b else None
def presentation(r):
    name,a,n=r
    b=[mean(a[:2]),a[2],mean(a[3:])]
    c=[mean(n[:2]),n[2],mean(n[3:])]
    return {'b':b,'c':c,'per':[divide(v,z) for v,z in zip(b,c)],
            'per_year':[divide(v,z) for v,z in zip(a,n)],'index':[divide(100*v,b[0]) for v in b],
            'delta':b[2]-b[0],'change':divide(100*(b[2]-b[0]),b[0]),'transition':b[1]-b[0],
            'transitionChange':divide(100*(b[1]-b[0]),b[0])}
data['presentation']={r[0]:presentation(r) for r in data['groups']+data['outlets']}
data['shares']=[[100*v/data['groups'][0][1][i] for i,v in enumerate(g[1])] for g in data['groups'][1:3]]
heat=[[i,j,round(100*r[1][i]/mean(r[1][:2]),2)] for j,r in enumerate(data['groups']) for i in range(7)]
bands=[('1천만원 미만',0,10_000_000),('1천만~5천만원',10_000_000,50_000_000),('5천만~1억원',50_000_000,100_000_000),('1억~5억원',100_000_000,500_000_000),('5억원 이상',500_000_000,float('inf'))]
distribution=[]
for i,year in enumerate(years):
    values=[r[1][i] for r in outlets if r[1][i]>0]
    distribution.append([sum(lo<=v<hi for v in values) for _,lo,hi in bands])
data['extra_figures']={'heat_labels':[r[0] for r in data['groups']],'heat':heat,
                       'distribution_labels':[b[0] for b in bands],
                       'distribution':distribution}
out=pathlib.Path('docs/data/newspaper.json')
out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(json.dumps({'outlets':len(outlets),'checks':checks,'comparison_members':data['comparison_members'],'bytes':out.stat().st_size},ensure_ascii=False))


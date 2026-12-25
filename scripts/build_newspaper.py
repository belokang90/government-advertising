"""Rebuild the published paper-newspaper aggregate and mapping from approved inputs.
Usage: python scripts/build_newspaper.py 'paper-source/3차 - 정부광고'
"""
import csv, json, pathlib, sys, collections, hashlib
import pyarrow.parquet as pq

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
abc=major[:3]
assert sum_records(groups[1][0],major)==record(groups[1])
assert sum_records(groups[3][0],econ)==record(groups[3])
abc_verified=sum_records('조선·중앙·동아 합계',abc)
abc_old=record(groups[4])
data={'years':years,'groups':[record(r) for r in groups[:4]]+[abc_verified],
      'major': [r[0] for r in major+econ], 'outlets':outlets,
      'aliases':aliases,'overrides':overrides,'validation':checks,
      'abc_original':abc_old,'abc_difference':[a-b for a,b in zip(abc_old[1],abc_verified[1])],
      'source_sha256':{n:hashlib.sha256((src/n).read_bytes()).hexdigest() for n in (full,group,cross,agency)}}
out=pathlib.Path('docs/data/newspaper.json')
out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(json.dumps({'outlets':len(outlets),'checks':checks,'abc_difference':data['abc_difference'],'bytes':out.stat().st_size},ensure_ascii=False))

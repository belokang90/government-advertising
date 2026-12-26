"""Reconstruct an auditable detail table for existing decisions; no classification changes."""
from pathlib import Path
import hashlib,json,collections
import pyarrow.parquet as pq
root=Path(__file__).resolve().parents[1]
# Repo normal layout: docs/data/. Optional path overrides for local development.
import sys
data=Path(sys.argv[1]) if len(sys.argv)>1 else root/'docs/data'
parquet=Path(sys.argv[2]) if len(sys.argv)>2 else root/'docs/data'
d=json.loads((data/'newspaper.json').read_text())
s=json.loads((parquet/'summary.json').read_text())
explicit={
 (2019,21622):'대학내일 대행 매체: 기존 분류에서 종이신문 집계 제외',
 (2019,28956):'광고명에 조선비즈 명시: 종이신문 집계 제외',
 (2019,30962):'광고명에 포브스 사회공헌대상 수상 명시: 기존 집계 제외',
 (2019,90192):'광고명에 중앙일보플러스 명시: 종이신문 집계 제외',
 (2019,158950):'원본 매체명에 뉴스월드 명시: 기존 분류에서 제외',
 (2020,34354):'광고명에 포브스 명시: 종이신문 집계 제외',
 (2020,165600):'원본 매체명에 뉴스월드 명시: 기존 분류에서 제외',
 (2021,78614):'광고명에 경제주간지 지면광고 명시: 기존 집계 제외',
 (2021,132816):'광고명에 매거진 홍보 명시: 기존 집계 제외',
 (2021,163772):'일렉트릭파워(EP) 대행 매체: 기존 분류에서 종이신문 집계 제외',
 (2024,12742):'광고명에 헬스경향 명시: 경향신문 집계 제외',
}
out=[];counts=collections.Counter();excluded=collections.Counter()
for year,overrides in sorted(d['overrides'].items()):
 year=int(year); meta=next(r for r in s['years'] if r['year']==year)
 p=parquet/meta['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==meta['sha256']
 rows=pq.read_table(p,columns=['source_row','매체명','매체구분','광고명','광고료']).to_pylist()
 lookup={r['source_row']:r for r in rows if str(r['source_row']) in overrides};assert len(lookup)==len(overrides)
 for k,dest in sorted(overrides.items(),key=lambda kv:int(kv[0])):
  no=int(k);r=lookup[no];typ=r['매체구분'];raw=r['매체명'];title=r['광고명'] or ''
  if dest:
   status='포함';reason=f'기존 대행 분류에 따라 {dest}에 귀속해 합산'
  else:
   status='제외';excluded[typ]+=1
   if typ!='인쇄':reason=f'원자료 매체구분이 {typ}: 종이신문 집계 범위 외'
   else:reason=explicit[(year,no)]
  counts[status]+=1
  out.append([year,no,raw,typ,dest if dest else '집계 제외',status,reason,title,r['광고료']])
assert counts=={'포함':574,'제외':121},counts
assert excluded=={'인터넷':93,'해외':17,'인쇄':11},excluded
assert len(out)==695 and all(x[2] and x[3] and x[4] and x[6] for x in out)
(root/'adjustment_rows.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf-8')
print(counts,excluded,'examples',out[:4])

"""Build exact static filtered summaries and first-page previews from verified Parquet files."""
from pathlib import Path
from itertools import combinations
import pandas as pd
import pyarrow.parquet as pq
import json,hashlib,sys
ROOT=Path(__file__).resolve().parents[1]; DATA=ROOT/'docs/data'
summary=json.loads((DATA/'summary.json').read_text())
dims=['data_year','기관분류','매체구분']; agency='기관명'; outlet='매체명'; amt='총계(VAT포함)'
original=['data_year','source_row','기관분류','기관명','매체구분','매체명','광고명','광고료','수수료',amt,'광고시작일','광고종료일']
columns=['연도','원본 행','기관분류','기관명','매체구분','매체명','광고명','광고비','수수료',amt,'광고시작일','광고종료일']
tables=[]; preview={}
for v in summary['years']:
 path=DATA/v['file'];assert hashlib.sha256(path.read_bytes()).hexdigest()==v['sha256'],path
 t=pq.read_table(path,columns=original);assert t.num_rows==v['rows'];tables.append(t)
import pyarrow as pa
full=pa.concat_tables(tables)
frame=full.select(dims+[agency,outlet,amt]).to_pandas()
for c in dims[1:]+[agency,outlet]:frame[c]=frame[c].fillna('미기재').astype('category')
frame[amt]=frame[amt].fillna(0)
def aggregate(df,keys):
 return df.groupby(keys,observed=True,dropna=False,sort=False)[amt].agg(rows='count',amount='sum').reset_index() if keys else pd.DataFrame({'rows':[len(df)],'amount':[df[amt].sum()]})
# Atomic aggregates make roll-up inexpensive; all counts and money use source rows.
atomic=aggregate(frame,dims)
agency_atomic=aggregate(frame,dims+[agency]);outlet_atomic=aggregate(frame,dims+[outlet])
def roll(df,keys):
 if not keys:return pd.DataFrame({'rows':[df.rows.sum()],'amount':[df.amount.sum()]})
 return df.groupby(keys,observed=True,dropna=False,sort=False)[['rows','amount']].sum().reset_index()
def key(row,subset):
 return json.dumps([str(row[c]) if c in subset else '' for c in dims],ensure_ascii=False,separators=(',',':'))
def value(row,c):
 return [str(row[c]),int(row['rows']),int(round(row['amount']))]
views={}
for n in range(4):
 for sub in combinations(dims,n):
  sub=list(sub)
  for r in roll(atomic,sub).to_dict('records'):views[key(r,sub)]=[int(r['rows']),[],[],[],[],[]]
  for j,c in enumerate(dims,1):
   for r in roll(atomic,sub+[c] if c not in sub else sub).to_dict('records'):views[key(r,sub)][j].append(value(r,c))
  for idx,df,name in [(4,agency_atomic,agency),(5,outlet_atomic,outlet)]:
   ranked=roll(df,sub+[name]).sort_values(['amount',name],ascending=[False,True])
   if sub:ranked=ranked.groupby(sub,observed=True,sort=False).head(10)
   else:ranked=ranked.head(10)
   for r in ranked.to_dict('records'):views[key(r,sub)][idx].append(value(r,name))
# Validate against existing published aggregate; no changes to raw source or amounts.
allkey='["","",""]';assert views[allkey][0]==summary['rows']==1686555
for y in summary['years']:
 k=json.dumps([str(y['year']),'',''],separators=(',',':'))
 assert views[k][0]==y['rows'] and views[k][1][0][2]==y['amount']
for i,check in [(2,'by_agency_type'),(3,'by_media_type')]:
 actual={r[0]:r[2] for r in views[allkey][i]}
 assert actual=={r['name']:r['amount'] for r in summary[check]},(i,actual)
assert views['["","","인터넷"]'][0]==741710
# Row-level first page for unfiltered and every single category selection, with deduplicated row arrays.
# Raw export mirrors the existing SQL ordering (data_year, source_row).
raw=full.to_pandas()
raw.sort_values(['data_year','source_row'],inplace=True,kind='stable')
rowpool=[];index={}
for k in views:
 vals=json.loads(k)
 if sum(bool(x) for x in vals)>1:continue
 mask=pd.Series(True,index=raw.index)
 for c,v in zip(dims,vals):
  if v:mask &= raw[c].eq(int(v) if c=='data_year' else v)
 part=raw.loc[mask,original].head(100)
 ids=[]
 for row in part.itertuples(index=False,name=None):
  token=(int(row[0]),int(row[1]))
  if token not in index:
   index[token]=len(rowpool)
   clean=[None if pd.isna(v) else (int(v) if isinstance(v,float) and v.is_integer() else v) for v in row]
   rowpool.append(clean)
  ids.append(index[token])
 preview[k]=ids
 assert len(ids)==min(100,views[k][0])
data={'rows':summary['rows'],'source_cutoff':summary['source_cutoff'],'sha256':[x['sha256'] for x in summary['years']],'views':views,'columns':columns,'preview':preview,'rowpool':rowpool}
out=DATA/'overview-fast.json';out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8')
print('views',len(views),'previews',len(preview),'preview rows',len(rowpool),'bytes',out.stat().st_size)
print('internet rows',views['["","","인터넷"]'][0],sum(r[2] for r in views['["","","인터넷"]'][1]))

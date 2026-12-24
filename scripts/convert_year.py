"""연도별 원본 XLSX를 Parquet 및 검증 JSON으로 변환한다."""
import argparse, hashlib, json
from pathlib import Path
from decimal import Decimal
import openpyxl
import pyarrow as pa
import pyarrow.parquet as pq

HEAD = ["기관분류","기관명","매체구분","매체명","광고명","광고료","수수료","총계(VAT포함)","광고시작일","광고종료일"]
SCHEMA = pa.schema([("year",pa.int16()),("source_row",pa.int32())]+[(k,pa.decimal128(20,2) if 5<=i<=7 else pa.string()) for i,k in enumerate(HEAD)])
def convert(path, year, out):
    out.mkdir(parents=True,exist_ok=True)
    target=out/f"{year}.parquet"
    temp=out/f"{year}.tmp"
    wb=openpyxl.load_workbook(path,read_only=True,data_only=True)
    rows=iter(wb.active.values)
    count=0
    sums=[Decimal(0)]*3
    batch=[]
    try:
        if list(next(rows))!=HEAD: raise ValueError("원본 열 불일치")
        with pq.ParquetWriter(temp,SCHEMA,compression="zstd") as writer:
            for i,row in enumerate(rows,2):
                if all(v is None for v in row): continue
                if len(row)!=10: raise ValueError(f"열 수 오류: {i}")
                record={"year":year,"source_row":i}
                for j,(k,v) in enumerate(zip(HEAD,row)):
                    if 5<=j<=7:
                        n=Decimal(str(v))
                        if not n.is_finite() or n!=n.quantize(Decimal("0.01")): raise ValueError(f"금액 오류: {i}")
                        record[k]=n
                        sums[j-5]+=n
                    else: record[k]=None if v is None else str(v)
                batch.append(record)
                count+=1
                if len(batch)>=10000:
                    writer.write_table(pa.Table.from_pylist(batch,schema=SCHEMA))
                    batch.clear()
            if batch: writer.write_table(pa.Table.from_pylist(batch,schema=SCHEMA))
        pf=pq.ParquetFile(temp)
        actual=[Decimal(0)]*3
        for b in pf.iter_batches(columns=HEAD[5:8]):
            for j in range(3): actual[j]+=sum(b.column(j).to_pylist(),Decimal(0))
        if pf.metadata.num_rows!=count or actual!=sums: raise ValueError("변환 검증 실패")
        temp.replace(target)
        with path.open("rb") as f: sha=hashlib.file_digest(f,"sha256").hexdigest()
        report={"year":year,"source":path.name,"sha256":sha,"rows":count,"amounts":[str(x) for x in sums],"bytes":target.stat().st_size}
        (out/f"{year}.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        print(report)
    finally:
        wb.close()
        temp.unlink(missing_ok=True)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("year",type=int,choices=range(2019,2027))
    p.add_argument("source",type=Path)
    p.add_argument("--out",type=Path,default=Path("data"))
    a=p.parse_args()
    convert(a.source,a.year,a.out)

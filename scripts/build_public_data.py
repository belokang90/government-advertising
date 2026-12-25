#!/usr/bin/env python3
"""Build privacy-reviewed, browser-queryable Parquet and chart summaries.

Input files stay local. This script writes only the transformed public files to
docs/data; it never changes the source workbook rows or date fields.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from pathlib import Path

import openpyxl
import pyarrow as pa
import pyarrow.parquet as pq

HEADERS = ["기관분류", "기관명", "매체구분", "매체명", "광고명", "광고료", "수수료", "총계(VAT포함)", "광고시작일", "광고종료일"]
NUMERIC = {"광고료", "수수료", "총계(VAT포함)"}


def clean_cell(value):
    if value is None:
        return ""
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return str(value).strip()


def as_number(value, filename, row_no, column):
    if value is None or value == "":
        return 0.0
    try:
        return float(Decimal(str(value).replace(",", "").strip()))
    except (InvalidOperation, ValueError):
        raise ValueError(f"{filename}:{row_no} {column}: 숫자 변환 실패 {value!r}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source-dir", default="source-data")
    ap.add_argument("--output-dir", default="docs/data")
    ap.add_argument("--years", nargs="*", type=int, default=list(range(2019, 2027)))
    args = ap.parse_args()
    source_dir, output_dir = Path(args.source_dir), Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    yearly, by_type, by_media, by_agency, by_outlet = [], Counter(), Counter(), Counter(), Counter()
    all_rows = 0
    for year in args.years:
        candidates = list(source_dir.glob(f"{year}*정부광고집행내역*261130*"))
        if len(candidates) != 1:
            raise FileNotFoundError(f"{year}: 원본 파일 1개를 찾지 못했습니다 ({len(candidates)}개)")
        source = candidates[0]
        wb = openpyxl.load_workbook(source, read_only=True, data_only=True)
        ws = wb[wb.sheetnames[0]]
        headers = [clean_cell(v) for v in next(ws.iter_rows(min_row=1, max_row=1, values_only=True))]
        if headers != HEADERS:
            raise ValueError(f"{source.name}: 열 구조 불일치: {headers}")
        out = output_dir / f"ads-{year}.parquet"
        schema = pa.schema([("data_year", pa.int16()), ("source_row", pa.int32())] + [(h, pa.float64() if h in NUMERIC else pa.string()) for h in HEADERS])
        writer = None
        batch, totals = [], [Decimal(0), Decimal(0), Decimal(0)]
        count = 0
        for row_no, values in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            cells = [clean_cell(v) for v in values[:10]]
            if not any(cells):
                continue
            record = {"data_year": year, "source_row": row_no}
            for i, header in enumerate(HEADERS):
                value = values[i] if i < len(values) else None
                record[header] = as_number(value, source.name, row_no, header) if header in NUMERIC else clean_cell(value)
            batch.append(record)
            for i, header in enumerate(["광고료", "수수료", "총계(VAT포함)"]):
                totals[i] += Decimal(str(record[header]))
            by_type[record["기관분류"]] += record["총계(VAT포함)"]
            by_media[record["매체구분"]] += record["총계(VAT포함)"]
            by_agency[record["기관명"]] += record["총계(VAT포함)"]
            by_outlet[record["매체명"]] += record["총계(VAT포함)"]
            count += 1
            if len(batch) >= 20000:
                table = pa.Table.from_pylist(batch, schema=schema)
                if writer is None:
                    writer = pq.ParquetWriter(out, schema, compression="zstd", use_dictionary=True)
                writer.write_table(table, row_group_size=20000)
                batch.clear()
        if batch:
            table = pa.Table.from_pylist(batch, schema=schema)
            if writer is None:
                writer = pq.ParquetWriter(out, schema, compression="zstd", use_dictionary=True)
            writer.write_table(table, row_group_size=20000)
        if writer:
            writer.close()
        wb.close()
        yearly.append({"year": year, "rows": count, "amount": float(totals[2]), "source": source.name, "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(), "source_amounts": [str(v) for v in totals], "file": out.name, "bytes": out.stat().st_size, "sha256": hashlib.sha256(out.read_bytes()).hexdigest()})
        all_rows += count
        print(f"{year}: {count:,} rows -> {out} ({out.stat().st_size:,} bytes)")
    def top(counter, n=30):
        return [{"name": k or "(미기재)", "amount": round(v, 2)} for k, v in counter.most_common(n)]
    summary = {"source_cutoff": "2026-11-30", "built_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(), "rows": all_rows, "years": yearly, "by_agency_type": top(by_type, 100), "by_media_type": top(by_media, 100), "top_agencies": top(by_agency), "top_outlets": top(by_outlet)}
    summary["presentation"] = {
        "growth_pct": [round((r["amount"] / yearly[i-1]["amount"] - 1) * 100, 1) if i and yearly[i-1]["amount"] and r["year"] - yearly[i-1]["year"] == 1 else None for i, r in enumerate(yearly)],
        "agency_scatter": [[i+1, r["amount"]] for i, r in enumerate(summary["top_agencies"][:10])],
    }
    (output_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Total: {all_rows:,} rows; summary.json written")


if __name__ == "__main__":
    main()

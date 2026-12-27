#!/usr/bin/env python3
"""Build the verified, lightweight data used by regime.html.

Input: docs/data/ads-2019.parquet ... ads-2026.parquet
Output: docs/data/regime-summary.json

The periods, advertiser scopes, and broadcaster aliases mirror the approved
filters in docs/regime-detail.js. The monthly mean is period total / inclusive
calendar days * 365.2425 / 12. The factor standardizes unequal period lengths
as a 365.2425-day Gregorian calendar year divided into 12 months. The value
365.2425 is 146,097 days divided by 400 years. It does not change the
period's underlying total.
"""
from __future__ import annotations
import json
import re
from datetime import date
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs" / "data"
MEDIA = ["KBS", "MBC", "SBS", "TV조선", "채널A", "MBN", "JTBC"]
PERIODS = [
    [
        ("문재인 정부", "2019-01-01", "2022-05-09"),
        ("윤석열 정부", "2022-05-10", "2024-12-14"),
        ("권한대행 시기", "2024-12-15", "2025-06-03"),
        ("이재명 정부", "2025-06-04", "2026-11-30"),
    ],
    [
        ("문재인 정부", "2019-01-01", "2022-05-09"),
        ("윤석열 정부 본예산", "2023-01-01", "2024-12-31"),
        ("2025년 야권 주도 감액 예산", "2025-01-01", "2025-12-31"),
        ("이재명 정부 본예산", "2026-01-01", "2026-11-30"),
    ],
]
REG = re.compile(r"^(MBC|KBS|SBS)(\([^)]*\))?-?[12]?(TV|R|FM|AM|RA)(\([^)]*\))?$")
LOCAL = re.compile(r"^(KNN|TBC|TJB|UBC|CJB|JTV|KBC|G1|JIBS)(\([^)]*\))?-?(TV|R|FM|AM)(\([^)]*\))?$")
BANK = re.compile(r"^한국은행($|[ (]|.*본부)")

def network(name: str) -> str | None:
    if name in {"TV조선", "채널A", "JTBC", "MBN"}:
        return name
    m = REG.fullmatch(name)
    if m:
        return m.group(1)
    if LOCAL.fullmatch(name):
        return "SBS"
    return None

def main() -> None:
    files = [DATA / f"ads-{year}.parquet" for year in range(2019, 2027)]
    missing = [str(p) for p in files if not p.exists()]
    if missing:
        raise FileNotFoundError("Missing source parquet: " + ", ".join(missing))
    frame = pd.concat([pd.read_parquet(p) for p in files], ignore_index=True)
    frame["date_key"] = frame["광고시작일"].fillna("").astype(str).str[:10].str.replace("-", "", regex=False)
    frame["network"] = frame["매체명"].fillna("").map(network)
    frame = frame[(frame["매체구분"] == "방송") & frame["network"].notna()]
    frame = frame[frame["data_year"].astype(str) == frame["date_key"].str[:4]]
    frame["is_bank"] = frame["기관명"].fillna("").map(lambda x: bool(BANK.match(x)))
    frame["in_all"] = frame["기관분류"].isin(["국가행정기관", "공공기관"]) | frame["is_bank"]
    frame = frame[frame["in_all"]]
    rows = {}
    for scope_id, scope_name in [(0, "전체 합산"), (1, "국가행정기관"), (2, "공공기관")]:
        scoped = frame if scope_id == 0 else frame[frame["기관분류"] == ("국가행정기관" if scope_id == 1 else "공공기관")]
        bases = []
        for periods in PERIODS:
            result = []
            for label, start, end in periods:
                lo, hi = start.replace("-", ""), end.replace("-", "")
                part = scoped[(scoped["date_key"] >= lo) & (scoped["date_key"] <= hi)]
                days = (date.fromisoformat(end) - date.fromisoformat(start)).days + 1
                totals = part.groupby("network")["총계(VAT포함)"].sum()
                monthly = [float(totals.get(media, 0)) / days * 365.2425 / 12 for media in MEDIA]
                result.append({"label": label, "start": start, "end": end,
                               "days": days, "monthly_won": monthly,
                               "monthly_100m": [v / 100_000_000 for v in monthly]})
            base = result[0]["monthly_won"]
            for item in result:
                item["change_pct"] = [None if not base[i] else (item["monthly_won"][i] / base[i] - 1) * 100 for i in range(len(MEDIA))]
            bases.append(result)
        rows[str(scope_id)] = {"name": scope_name, "basis": bases}
    output = {
        "generated_by": "scripts/build_regime_summary.py",
        "source": "docs/data/ads-2019.parquet through ads-2026.parquet",
        "source_cutoff": "2026-11-30",
        "media": MEDIA,
        "basis_names": ["정부별 집권 기간 기준", "정부별 본예산 편성 기준"],
        "scopes": rows,
        "method": "기간 누적 집행액 ÷ 해당 기간 일수 × 365.2425 ÷ 12",
        "formula_note": "365.2425일은 그레고리력의 400년 평균 연 길이(146,097일 ÷ 400년)입니다. 이를 12로 나눠 월 기준으로 표준화합니다.",
    }
    target = DATA / "regime-summary.json"
    target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {target} ({target.stat().st_size:,} bytes); rows={len(frame):,}")
    for scope in ("0", "1", "2"):
        print("scope", scope)
        for basis, periods in enumerate(rows[scope]["basis"]):
            print(" basis", basis, "changes", [[round(v, 1) if v is not None else None for v in p["change_pct"]] for p in periods])

if __name__ == "__main__":
    main()

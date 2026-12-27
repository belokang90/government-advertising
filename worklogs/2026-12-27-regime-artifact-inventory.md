# 정부별 광고비 웹 작업 자료 목록

작성일: 2026-12-27
웹: https://belokang90.github.io/government-advertising/regime.html
저장소: https://github.com/belokang90/government-advertising

## 이번 수정에서 쓴 자료

| 구분 | 위치 | 내용 |
|---|---|---|
| 원본 데이터 | `docs/data/ads-2019.parquet` ~ `ads-2026.parquet` | 한국언론진흥재단 정부광고 집행 원자료를 웹에서 쓰던 형태로 보관한 8개 연도 파일 |
| Python 계산 코드 | `scripts/build_regime_summary.py` | 기관 범위와 방송사 묶음을 적용하고 기간별 월평균 및 증감률 계산 |
| 웹 첫 화면 집계 | `docs/data/regime-summary.json` | Python 계산 결과. 첫 화면에서 원자료 8개를 다시 내려받지 않게 함 |
| 정부별 광고비 화면 | `docs/regime.html` | 기간·기관 범위 선택, 그래프와 표, 광고주 순위·기록 조회 |
| 조회 기능 | `docs/regime-detail.js` | 광고주 검색과 상세 기록 조회. 조회를 실행할 때 원자료 사용 |
| 자료 설명 | `docs/methodology.html` | 계산식, 기간, 기관·방송사 분류 설명 |
| PPT 대조 결과 | `worklogs/2026-12-27-regime-ppt-comparison.csv` | 발표자료 15차의 방송사 증감률 42개와 Python 결과 비교 |
| 기술 작업기록 | `worklogs/2026-12-27-regime-update.md` | 계산 방법, 기간 차이, 페이지 수정, 로딩 측정, 한계 |
| 사용자용 수정기록 | Google Drive `P3 작업기록물 / 04_작업기록 / 웹 수정기록` | 이번 요청과 수정 내용을 쉬운 말로 정리한 문서 |

## 원본과 이전 작업의 위치

- 원본 Excel 2019~2026년은 Google Drive `P3 작업기록물 / 01_원본자료`에 있습니다. 2026년 9월 30일 기준본과 11월 30일 기준본을 포함합니다.
- 이전 분석 코드와 중간 결과는 Google Drive의 `정권별 정부광고 추가분석_20261227` 폴더에 있습니다. `merge.py`, `analyze_year.py`, `analyze.py`, `recheck.py`, CSV 및 압축 파일이 보존돼 있습니다.
- 기존 정리본은 `P3 작업기록물 / 02_분석코드`, `03_분석자료`, `05_웹개발`에도 있습니다.
- 이번에 새로 만든 Python 코드, JSON, 검증 CSV, 작업기록은 GitHub에 저장했습니다. Google Drive에 동일 파일을 다시 복사하지 않아 중복을 만들지 않았습니다.

## 계산 기준과 재현

- Python 3, pandas 2.2.3, pyarrow 25.0.1 환경에서 실행했습니다.
- 저장소 루트에서 `python scripts/build_regime_summary.py`를 실행하면 `docs/data/regime-summary.json`을 다시 생성합니다.
- 기간과 기관 범위, 방송사 통합 방식은 계산 코드와 기술 작업기록에 적었습니다.
- 발표자료 15차의 방송사 증감률 42개는 Python 결과를 소수점 첫째 자리로 반올림했을 때 모두 일치했습니다.
- 과거 `merge.py`의 두 번째 기간 묶음은 최종 예산 비교 기준과 다릅니다. 세부 차이와 숫자는 `worklogs/2026-12-27-regime-update.md`와 PPT 대조 CSV를 확인하면 됩니다.

# 정부광고라는 이름의 언론 지원금

**깜깜이 정부광고 | 2019–2026 집행 기록 검색·분석**

정부광고 집행 내역을 행 단위로 검색하고 종이신문 광고비와 ABC협회, 정부별 방송광고, 개별 집행 사례와 제도 변화를 살펴볼 수 있는 공개 분석 웹사이트입니다. 각 분석에는 자료 출처와 집계 기준 그리고 제도 개선방향까지 짚어봅니다.

- [사이트 열기](https://belokang90.github.io/government-advertising/)
- [GitHub 저장소](https://github.com/belokang90/government-advertising)
- [자료 출처와 선별 기준](https://belokang90.github.io/government-advertising/methodology.html)

## 자료 현황

| 항목 | 내용 |
| --- | --- |
| 전체 집행 내역 | 2019~2026년 |
| 원자료 기준일 | 2026년 11월 30일 |
| 전체 기록 | 1,686,555건 |
| 2026년 자료 | 11월 30일까지 공개된 기록 |
| 주요 원자료 | 한국언론진흥재단 정부광고 집행 내역 |

## 사이트에서 확인할 수 있는 내용

| 페이지 | 확인할 내용 |
| --- | --- |
| [전체 광고](https://belokang90.github.io/government-advertising/) | 연도·기관 유형·매체 유형별 현황, 기관·매체·광고명 검색, 순위와 검색 결과, 브라우저 SQL 조회 |
| [종이신문 광고비](https://belokang90.github.io/government-advertising/newspaper.html) | 2019~2025년 종이신문 광고비, 2021년 전환기 전후의 변화, 신문별 검색과 비교 |
| [ABC협회](https://belokang90.github.io/government-advertising/abc.html) | ABC협회의 역할, 발행부수·유료부수·유가율과 부수공사 절차 |
| [ABC협회 부수 조작 사건](https://belokang90.github.io/government-advertising/abc-case.html) | 문체부 조사와 개선 권고, 이행 점검 및 관련 보도·공식 자료 |
| [집행 사례](https://belokang90.github.io/government-advertising/investigation.html) | 스카이데일리, 법치와 자유, 창간광고 사례 |
| [정부별 광고비](https://belokang90.github.io/government-advertising/regime.html) | 방송사별 집행액을 정부별 집권 기간 또는 본예산 편성 기준으로 비교 |
| [제도와 기준](https://belokang90.github.io/government-advertising/policy.html) | 정부광고 제도와 기준의 변화 |
| [자료 출처](https://belokang90.github.io/government-advertising/methodology.html) | 사용한 원자료, 분류·집계 방법, 비교 기준과 확인 범위 |

정부별 방송광고 비교는 국가행정기관과 공공기관 집행을 따로 보거나 합산합니다. 전체 합산에는 한국은행 집행도 포함합니다. 각 페이지의 분석 범위와 분류 기준은 자료 출처 페이지에서 확인할 수 있습니다.

## 자료 범위와 해석 기준

전체 광고 검색에는 연도별 원본 파일의 비어 있지 않은 행을 사용합니다. 연도와 원본 행 번호를 함께 보존하고, 금액은 원자료의 ‘총계(VAT포함)’ 열을 기준으로 합니다. 원본 XLSX 파일 자체는 공개 저장소에 포함하지 않습니다.

연도별 공개 기록은 각 파일 기준으로 유지합니다. 장기 집행 등으로 여러 연도 파일에 같은 광고가 나타나더라도 임의로 연도 간 중복 제거를 하지 않습니다. 종이신문·창간광고·정부별 방송광고 페이지는 각 분석에 사용한 별도 분류와 집계 자료를 적용하며, 세부 기준은 해당 페이지에서 설명합니다.

## 구현과 배포

사이트는 별도 서버나 상시 실행 데이터베이스 없이 GitHub Pages에서 제공하는 정적 웹입니다. 첫 화면은 미리 계산한 JSON 요약 자료를 사용합니다. 전체 광고의 상세 검색과 SQL 조회는 브라우저에서 DuckDB-Wasm으로 처리하고 연도별 Parquet 파일을 읽습니다.

차트에는 Apache ECharts를 사용합니다. 사이트 파일은 **docs/**에 있으며 GitHub Actions가 **main**의 웹 파일 변경을 Pages에 배포합니다.

## 저장소 구성

- **docs/** — 웹 화면, 스타일, 스크립트
- **docs/data/ads-YYYY.parquet** — 연도별 행 단위 조회 자료
- **docs/data/summary.json** — 전체 요약과 연도별 집계
- **docs/data/overview-fast.json** — 첫 화면과 필터 검색용 사전 계산 자료
- **docs/data/*.json** — 종이신문·창간광고·사례·정부별 비교 등 페이지별 자료
- **docs/methodology.html** — 자료 출처와 선별 기준
- **docs/deployment-plan.md** — 배포 구조와 데이터 갱신 방법
- **scripts/** — 원자료 변환과 요약 자료 생성 코드
- **worklogs/** — 작업 및 검증 기록
- **.github/workflows/deploy-pages.yml** — GitHub Pages 배포 절차

## 로컬에서 웹 보기

저장소를 내려받은 뒤 저장소 폴더에서 아래 명령을 실행하고 **http://localhost:8000**을 엽니다.

    python -m http.server 8000 --directory docs

브라우저에서 직접 HTML 파일을 여는 대신 로컬 웹 서버로 실행해야 데이터 파일을 불러올 수 있습니다.

## 데이터 갱신

연도별 원본 XLSX는 공개 저장소 밖의 로컬 **source-data/**에 둡니다. 기본 변환기는 현재 2026년 11월 30일 기준 파일명 규칙과 열 구조를 확인한 뒤 Parquet와 전체 요약을 만듭니다.

    python scripts/build_public_data.py --source-dir source-data --output-dir docs/data

기본 변환 뒤 전체 광고 첫 화면의 사전 계산 자료는 별도로 다시 생성합니다.

    python scripts/build_fast_overview.py

정부별 방송광고 비교 자료도 연도별 Parquet 갱신 후 별도로 다시 생성합니다.

    python scripts/build_regime_summary.py

종이신문 분석 자료는 승인된 분류 CSV를 입력으로 사용합니다. 전체 광고의 원본 변환 명령 하나가 모든 페이지 자료를 다시 만드는 것은 아니므로, 각 페이지의 입력 자료와 **scripts/**의 해당 생성 코드를 함께 확인해야 합니다. 더 늦은 기준일의 원자료를 사용할 때는 변환 코드의 파일 선택 조건과 기준일도 함께 검토합니다.

## 참고 링크

- [한국언론진흥재단 정부광고 집행 내역](https://www.goad.or.kr/hp/info/adverDataOpen.do)
- [GitHub Pages 배포 기록](https://github.com/belokang90/government-advertising/actions/workflows/deploy-pages.yml)

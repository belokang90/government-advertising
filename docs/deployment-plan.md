# 정부광고 데이터룸 배포 구조와 운영 현황

확인 기준: 2026년 12월 29일

## 운영 방식

- 공개 사이트: https://belokang90.github.io/government-advertising/
- 웹 파일은 저장소의 **docs/**를 GitHub Pages로 배포합니다.
- **main**에서 **docs/** 또는 배포 워크플로가 바뀌면 GitHub Actions가 배포합니다. 수동 실행도 가능합니다.
- 첫 화면은 **docs/data/summary.json**과 **docs/data/overview-fast.json**의 사전 계산 자료를 읽습니다.
- 전체 광고의 상세 검색과 SQL 조회는 브라우저의 DuckDB-Wasm이 연도별 **docs/data/ads-YYYY.parquet**를 읽어 처리합니다.
- 페이지별 분석은 각 페이지에 연결된 JSON 등의 공개 자료를 사용합니다.
- 별도 유료 서버, 상시 실행 데이터베이스, 개인 PC의 공개 서비스는 사용하지 않습니다.

## 자료 현황과 보존 기준

- 전체 광고 자료 범위는 2019~2026년이며 원자료 기준일은 2026년 11월 30일입니다.
- 연도별 기록 1,686,555건을 공개 조회용 Parquet로 변환했습니다.
- 연도 파일의 비어 있지 않은 행을 보존하고 원본 행 번호를 함께 기록합니다.
- 광고료·수수료·총액과 날짜 문자열은 원자료 열을 기준으로 변환합니다. 전체 집행액은 ‘총계(VAT포함)’ 열을 사용합니다.
- 장기 집행 등으로 연도 파일 사이에 같은 광고가 나타나도 임의로 연도 간 중복 제거를 하지 않습니다.
- 연도별 원본 XLSX는 공개 저장소에 올리지 않습니다. Parquet, 요약 JSON과 분석용 산출물만 사이트에서 사용합니다.

## 자료 생성

기본 연도별 Parquet와 전체 요약은 아래 코드가 생성합니다. 입력 XLSX는 저장소 밖의 로컬 **source-data/**에 둡니다.

    python scripts/build_public_data.py --source-dir source-data --output-dir docs/data

기본 데이터가 바뀌면 전체 검색 화면의 사전 계산 자료도 별도로 갱신합니다.

    python scripts/build_fast_overview.py

정부별 방송광고 비교 자료는 갱신된 연도별 Parquet를 사용합니다.

    python scripts/build_regime_summary.py

종이신문 자료는 승인된 별도 분류 CSV를 입력받아 검증·집계합니다.

    python scripts/build_newspaper.py 'paper-source/3차 - 정부광고'

기본 변환기는 현재 2026년 11월 30일 기준 파일명과 원본 열 구조에 맞춰져 있습니다. 새 기준일의 원자료를 적용할 때는 파일 선택 조건과 요약 자료의 기준일을 확인하고, 필요한 페이지별 생성 코드를 이어서 실행해야 합니다. 한 개 변환 명령만으로 전체 페이지 자료가 모두 갱신되지는 않습니다.

## 배포 확인

GitHub Pages 배포 워크플로는 **.github/workflows/deploy-pages.yml**에 있습니다. 저장소의 GitHub Actions에서 최신 실행 결과를 확인할 수 있습니다.

- [배포 워크플로 실행 기록](https://github.com/belokang90/government-advertising/actions/workflows/deploy-pages.yml)
- [자료 출처와 분석 기준](https://belokang90.github.io/government-advertising/methodology.html)
- [변환 코드](https://github.com/belokang90/government-advertising/tree/main/scripts)

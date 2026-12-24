# 정부광고 데이터룸

2019~2026년 정부광고 집행 내역을 행 단위로 검색하고 비교하는 공개 웹입니다.

- 웹 주소: https://belokang90.github.io/government-advertising/
- 자료 범위: 2019~2026년, 2026년 11월 30일 기준
- 기록 수: 1,686,555건
- 무료 정적 호스팅: GitHub Pages
- 상세 검색: DuckDB-Wasm을 이용한 브라우저 내 SQL
- 빠른 첫 화면: 미리 계산한 연도·기관·매체 요약 JSON

## 자료 원칙

연도는 각 원본 파일 기준으로 분류했습니다. 여러 해에 걸쳐 이어지는 광고 행도 다른 해와 중복 제거하지 않았습니다. 원본의 기관·매체·광고명·금액·광고 시작일·종료일과 원본 행 번호를 보존합니다. 빈 행만 제외했습니다. 총 집행액은 `총계(VAT포함)` 열 기준입니다.

원본 XLSX 파일은 공개 저장소에 넣지 않습니다. `docs/data/ads-YYYY.parquet`에는 브라우저 조회용 변환 자료만 공개합니다.

## 갱신 방법

1. 새로 받은 연도별 XLSX를 로컬 `source-data/`에 둡니다.
2. `python scripts/build_public_data.py --source-dir source-data --output-dir docs/data`를 실행합니다.
3. 변경된 `docs/data/` 파일을 검증한 뒤 저장소에 반영합니다.
4. `main`에 반영되면 GitHub Actions가 페이지를 배포합니다.

변환기는 열 이름을 확인하고 행 수·금액 합계·Parquet SHA-256을 요약 파일에 기록합니다. 원본 파일을 저장소에 올리지 않습니다.

## 폴더

- `docs/` 정적 웹과 배포 데이터
- `docs/data/` 연도별 Parquet와 첫 화면 요약
- `scripts/build_public_data.py` 변환기
- `docs/deployment-plan.md` 배포 구조와 현재 상태

# 정부광고 데이터룸 배포 구조

## 운영 방식

- 정적 화면은 `docs/`를 GitHub Pages Actions로 배포합니다.
- 첫 화면 차트는 `docs/data/summary.json`에서 읽습니다.
- 상세 검색과 SQL은 사용자의 브라우저에서 DuckDB-Wasm으로 처리합니다.
- 연도별 원자료 행은 `docs/data/ads-YYYY.parquet`에서 조회합니다.
- 별도 유료 서버와 개인 PC의 상시 실행 DB는 필요하지 않습니다.

## 자료 관리

- 2019~2026 원본 XLSX는 저장소에 넣지 않습니다.
- Parquet 변환 때 파일 연도와 원본 행 번호를 덧붙입니다.
- 원본 열 값과 날짜 문자열을 보존하며 빈 행만 건너뜁니다.
- 파일별 행 수·총계·SHA-256을 `summary.json`에 기록합니다.
- 기존 MySQL 실습 코드는 보관용으로 유지하고 공개 페이지의 검색 서버로 사용하지 않습니다.

## 진행 상태

- 2019~2026 원본 8개를 변환했습니다.
- 총 1,686,555행을 Parquet로 만들었습니다.
- 변환 행 수는 기존 검증 집계와 일치했습니다.
- 공개 화면·차트·검색·SQL·Pages 배포 워크플로를 준비했습니다.
- GitHub Pages 실제 배포와 브라우저 검색은 저장소 반영 후 확인합니다.

## 다음 갱신

새 XLSX를 로컬 `source-data/`에 둔 뒤 `python scripts/build_public_data.py --source-dir source-data --output-dir docs/data`를 실행합니다. 생성된 데이터 결과를 확인하고 `docs/` 변경을 `main`에 반영하면 Actions가 사이트를 갱신합니다.

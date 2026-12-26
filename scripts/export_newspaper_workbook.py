"""Publish an Excel-readable copy of the already validated newspaper aggregates."""
from pathlib import Path
import json
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
ROOT=Path(__file__).resolve().parents[1]
data=json.loads((ROOT/'docs/data/newspaper.json').read_text(encoding='utf-8'))
years=data['years']; groups=data['groups']; outlets=data['outlets']
for i,y in enumerate(years):
 assert sum(r[1][i] for r in outlets)==groups[0][1][i]==data['validation'][i]['amount']
 assert sum(r[2][i] for r in outlets)==groups[0][2][i]==data['validation'][i]['rows']
 assert groups[1][1][i]+groups[2][1][i]==groups[0][1][i]
 assert groups[1][2][i]+groups[2][2][i]==groups[0][2][i]
assert len(outlets)==1249 and sum(groups[0][2])==508301
wb=Workbook();info=wb.active;info.title='자료 안내'
for row in [
 ('항목','설명'),
 ('자료 출처','한국언론진흥재단 정부광고 집행 내역 · 2026년 11월 30일 기준'),
 ('기간','2019~2025년'),
 ('분류','인쇄 매체에서 종이신문을 선별하고, 매체명 표기와 대행 집행의 귀속을 정리한 집계'),
 ('광고비 기준','원자료 광고료(F열) 합계(원). 수수료 및 총계(VAT 포함)는 원자료의 별도 항목'),
 ('전체','1,249개 매체 · 508,301건'),
 ('비교 집단','주요신문 12개와 그 외 신문은 전체를 구성함. 경제신문 3개 및 조선·동아·한겨레는 별도 비교 집단(중복 합산 금지)'),
 ('신문별 집계','매체별로 연도별 광고비와 집행 건수를 확인할 수 있음'),
 ('매체명 통합 목록','포함된 원본 매체명과 통합 매체명 대응표'),
 ('행별 조정','연도와 원본 행 번호로 대행 등 귀속 판정을 조정한 목록. 귀속 매체가 비어 있으면 종이신문 집계 제외'),
 ('집계 자료 범위','이 파일은 웹의 집계·신문 분류 자료를 표로 변환한 것. 개별 광고의 원자료는 웹의 원자료 검색 메뉴에서 조회')
]: info.append(row)
s=wb.create_sheet('연도별 집계');s.append(['연도','광고비(원)','집행 건수'])
for y,a,n in zip(years,groups[0][1],groups[0][2]):s.append([y,a,n])
s=wb.create_sheet('비교 집단');s.append(['비교 집단','연도','광고비(원)','집행 건수'])
for name,a,n in groups:
 for y,v,c in zip(years,a,n):s.append([name,y,v,c])
s=wb.create_sheet('신문별 집계');s.append(['통합 매체명',*[f'{y}년 광고비(원)' for y in years],*[f'{y}년 집행 건수' for y in years]])
for name,a,n in sorted(outlets,key=lambda r:r[0]):s.append([name,*a,*n])
s=wb.create_sheet('매체명 통합 목록');s.append(['원본 매체명','통합 매체명'])
for a,b in sorted(data['aliases'].items()):s.append([a,b])
s=wb.create_sheet('행별 조정');s.append(['연도','원본 행','최종 귀속 매체','집계 처리'])
for year,overrides in sorted(data['overrides'].items()):
 for row,dest in sorted(overrides.items(),key=lambda x:int(x[0])):s.append([int(year),int(row),dest,'포함' if dest else '제외'])
s=wb.create_sheet('집단별 신문 명단');s.append(['집단','신문명'])
for label,names in [('주요신문 12개',data['major'][:12]),('경제신문 3개',data['major'][12:]),('조선·동아·한겨레',data['comparison_members'])]:
 for name in names:s.append([label,name])
for sheet in wb:
 sheet.freeze_panes='A2';sheet.auto_filter.ref=sheet.dimensions
 for cell in sheet[1]:cell.fill=PatternFill('solid',fgColor='12685B');cell.font=Font(color='FFFFFF',bold=True);cell.alignment=Alignment(wrap_text=True,vertical='center')
 sheet.row_dimensions[1].height=30
 for col in sheet.columns:
  letter=col[0].column_letter
  width=max(11,min(42,max(len(str(c.value or '')) for c in col)*1.3+3))
  if sheet.title=='자료 안내' and letter=='B':width=100
  sheet.column_dimensions[letter].width=width
  if sheet.title!='자료 안내' and ('광고비' in str(col[0].value) or '건수' in str(col[0].value)):
   for c in col[1:]:c.number_format='#,##0'
 if sheet.title=='자료 안내':
  for r in range(2,sheet.max_row+1):sheet.cell(r,2).alignment=Alignment(wrap_text=True,vertical='center');sheet.row_dimensions[r].height=32
p=ROOT/'docs/data/newspaper-summary.xlsx';wb.save(p)
back=load_workbook(p,read_only=True,data_only=True);assert back['신문별 집계'].max_row==1250 and sum(r[2] for r in list(back['연도별 집계'].values)[1:])==508301
print('xlsx validated',p.stat().st_size,'bytes',back.sheetnames)

"""Generate source-linked meeting quotations and newspaper-ad evidence for the site."""
import csv
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'recovered-source/3차 - 정부광고/창간광고_회의록_기존180행_추가통합.csv'
with SOURCE.open(encoding='utf-8-sig', newline='') as f:
    rows = list(csv.DictReader(f))

# Selected source rows and plain-language topics. These include the earlier picks
# plus relevant records found in the full 194-row review.
selected = {
  1:'광고를 거절하기 어려운 이유', 3:'창간·신년 광고 집행 규모', 4:'창간·연합광고와 정책광고 예산',
  6:'기사와 광고비를 연결한 발언', 9:'다른 자치구와 보조를 맞춘다는 설명',
  14:'언론사와의 관계를 고려한 예산 요구', 17:'우호적인 언론사와 집행한다는 설명',
  19:'자치구 연합광고', 21:'창간축하 광고에 대한 문제 제기',
  23:'보도 관계와 광고 집행을 연결한 발언', 24:'언론 관계를 위해 광고비를 늘린다는 설명',
  27:'형평성을 이유로 든 집행 설명', 29:'2026년 광고 예산과 창간광고 비중',
  36:'매체별 집행액 차이에 대한 질의', 43:'특정 매체에 광고비가 집중됐다는 답변',
  44:'보도 실적과 매체 영향력을 고려한다는 설명', 45:'포털 노출을 고려한다는 설명',
  48:'광고 대상 선정 방식에 대한 질의', 49:'선정 자료를 따로 보고하겠다는 답변',
  56:'관행에 따른 집행에 대한 문제 제기', 59:'광고 요청과 관행을 설명한 답변',
  62:'광고 효과를 확인해야 한다는 문제 제기', 68:'창간 연도 표기를 둘러싼 문제 제기',
  72:'광고 협조 기준을 공개 논의하자는 제안', 74:'의례적 창간광고를 줄이자는 지적',
  119:'연합광고의 작은 크기에 대한 답변', 122:'창간축하 광고의 효용성에 대한 문제 제기',
  125:'광고 효과와 보도 실적에 대한 질의', 127:'광고 후 보도 여부를 따져야 한다는 발언',
  130:'광고를 거절할 때 부정 보도를 걱정한다는 답변', 138:'전국지 창간광고의 효용성에 대한 지적',
  139:'지적된 광고를 거절하지 못했다는 답변', 141:'재검토하겠다는 답변',
  147:'창간광고에 구정 내용이 거의 없다는 답변', 148:'광고 사업명과 집행 목적에 대한 문제 제기',
  163:'광고 만족도 조사 여부', 169:'광고가 주민에게 주는 이익에 대한 질의',
  170:'구 브랜드 홍보 목적이라는 답변', 173:'광고의 법적 근거에 대한 질의',
  174:'별도 법적 근거가 없다는 답변', 183:'광고 효과와 보도자료 게재 관계에 대한 답변',
  185:'기준 없이 집행했다는 문제 제기', 193:'광고 선정 기준이 없다는 답변',
}
meetings=[]
for row_number, topic in selected.items():
    r = rows[row_number - 1]
    url = r.get('하이라이트 주소') or r.get('원문 주소')
    quote = (r.get('실제 발언 발췌') or '').strip()
    if not quote or not url:
        raise RuntimeError(f'missing quote/link at source row {row_number}')
    meetings.append({
        'district': r.get('자치구',''), 'date': r.get('회의일',''),
        'speaker': r.get('발언자',''), 'topic': topic, 'quote': quote,
        'url': url, 'source_row': row_number
    })

media=[]
for p in sorted((ROOT/'docs/media').glob('*.jpg')):
    bits=p.stem.split('-')
    year=bits[-1].removesuffix('th')
    outlet=' '.join(bits[:-1])
    outlet={'경향':'경향신문','아시아 경제':'아시아경제'}.get(outlet,outlet)
    media.append({'file':p.name,'title':f'{outlet} {year}주년 창간광고'})

out=ROOT/'docs/data/public-records.json'
out.write_text(json.dumps({'meetings':meetings,'media':media,'meeting_source_rows_reviewed':len(rows)},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(json.dumps({'meeting_rows_reviewed':len(rows),'selected_transcripts':len(meetings),'ad_pages':len(media),'size_bytes':out.stat().st_size},ensure_ascii=False))

"""Extract existing user-supplied PPT evidence images; resize for web delivery."""
import sys, pathlib, json, base64, io
from pptx import Presentation
from PIL import Image
src=pathlib.Path(sys.argv[1])
p=Presentation(src/'정부광고_발표자료_9차수정본.pptx')
items={'world36':(13,6),'donga105':(13,7),'sky1':(18,10),'sky2':(18,11),'law':(19,10),'readership':(10,8)}
out={}
for key,(slide,index) in items.items():
    blob=p.slides[slide-1].shapes[index].image.blob
    im=Image.open(io.BytesIO(blob)).convert('RGB')
    im.thumbnail((1300,1300))
    f=io.BytesIO();im.save(f,format='JPEG',quality=68,optimize=True)
    out[key]='data:image/jpeg;base64,'+base64.b64encode(f.getvalue()).decode()
pathlib.Path('docs/data/evidence.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf-8')
print({k:len(v) for k,v in out.items()})

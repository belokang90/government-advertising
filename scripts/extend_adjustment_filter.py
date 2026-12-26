"""Extend the existing plain Excel AutoFilter to the expanded data table.
The artifact-tool exporter preserves the original four-column AutoFilter, so update only its range.
"""
from zipfile import ZipFile
from pathlib import Path
import sys
p=Path(sys.argv[1]); tmp=p.with_suffix('.tmp.xlsx')
with ZipFile(p) as a, ZipFile(tmp,'w') as b:
 for info in a.infolist():
  raw=a.read(info.filename)
  if info.filename=='xl/worksheets/sheet6.xml':
   old=b'<x:autoFilter ref="A1:D696" />'
   new=b'<x:autoFilter ref="A1:I696" />'
   assert raw.count(old)==1
   raw=raw.replace(old,new)
  b.writestr(info,raw)
tmp.replace(p)

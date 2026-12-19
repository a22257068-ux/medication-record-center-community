"""Build original synthetic fixtures, no clinical or employer template source."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import csv, xml.etree.ElementTree as E
root=Path(__file__).resolve().parents[1]/'examples'
root.mkdir(exist_ok=True)
rows=[
 ['紀錄代碼','來源','開始日期','截止日','核對日期','文件代碼'],
 ['DEMO-101','示範分組 A','2026-12-18','2027-01-14','2027-01-12','REF-A'],
 ['DEMO-102','示範分組 B','2026-11-20','2026-12-18','','REF-B'],
 ['DEMO-103','示範分組 C','2026-12-20','民國116/1/16','','REF-C'],
 ['DEMO-104','示範分組 C','2026-12-22','1/6','','REF-D'],
]
with (root/'synthetic-review.csv').open('w',encoding='utf-8-sig', newline='') as f: csv.writer(f).writerows(rows)
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
E.register_namespace('w',W)
def tag(n):return '{'+W+'}'+n
def n(parent,name,attrs=None):return E.SubElement(parent,tag(name),attrs or {})
def para(parent,txt):n(n(n(parent,'p'),'r'),'t').text=txt
doc=E.Element(tag('document'));body=n(doc,'body')
para(body,'Synthetic record-index sample / 虛構文件索引測試')
para(body,'For software testing only; not a medication administration record.')
table=n(body,'tbl');grid=n(table,'tblGrid')
for _ in rows[0]:n(grid,'gridCol',{tag('w'):'1500'})
for row in rows:
 tr=n(table,'tr')
 for value in row:
  tc=n(tr,'tc');n(n(tc,'tcPr'),'tcW',{tag('w'):'1500',tag('type'):'dxa'});para(tc,value)
n(body,'sectPr')
types='''<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'''
rels='''<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'''
# No metadata, patient details, medication administration layout or signed clinical form.
with ZipFile(root/'synthetic-review.docx','w',ZIP_DEFLATED) as z:
 z.writestr('[Content_Types].xml',types);z.writestr('_rels/.rels',rels)
 z.writestr('word/document.xml',E.tostring(doc,encoding='utf-8',xml_declaration=True))
print('Created synthetic CSV and DOCX with original six-column document-index table.')

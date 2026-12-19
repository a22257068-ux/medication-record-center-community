// Verification adapter only: uses Python's stdlib XML parser to provide a DOM-like
// interface in Node. This is not a browser DOM or a browser interaction test.
const test=require('node:test'); const assert=require('node:assert/strict'); const {spawnSync}=require('node:child_process');
const fs=require('node:fs'); const path=require('node:path'); const C=require('../src/core.js');
const python=process.env.PYTHON|| (process.platform==='win32'?'python':'python3');
const parser={parseFromString(xml){
  const res=spawnSync(python,['-c', 'import sys,json,xml.etree.ElementTree as E\ndef p(e):\n t=e.tag; ns, name=t[1:].split("}",1) if t.startswith("{") else ("",t)\n return {"namespaceURI":ns,"localName":name,"textContent":"".join(e.itertext()),"children":[p(x) for x in e]}\nprint(json.dumps(p(E.fromstring(sys.stdin.read()))))'],{input:xml,encoding:'utf8'});
  if(res.status!==0)throw Error('Test XML parse failed: '+res.stderr);
  function hydrate(e){
    e.children=e.children.map(hydrate);
    e.getElementsByTagNameNS=(ns,n)=>e.children.flatMap(c=>[...(c.namespaceURI===ns&&c.localName===n?[c]:[]),...c.getElementsByTagNameNS(ns,n)]);
    return e;
  }
  return {documentElement:hydrate(JSON.parse(res.stdout)),getElementsByTagName:()=>[]};
}};
test('independently authored DOCX table extraction, mapping, cross-year and unknown date',async()=>{
  const xml=await C.readDocxXML(fs.readFileSync(path.join(__dirname,'../examples/synthetic-review.docx')));
  const tables=C.extractWordTables(xml,parser);assert.equal(tables.length,1);
  const t=C.prepareTable(tables[0],0);assert.equal(t.data.length,4);
  const rows=C.mapRows(t,C.suggestMapping(t.headers),'synthetic');
  assert.equal(rows[0].end,'2027-01-14');assert.equal(rows[2].end,'2027-01-16');assert.ok(rows[3].issues.length);
  // Reject the entire file instead of silently retaining only supported tables.
  const merged=xml.replace('<w:tcPr>','<w:tcPr><w:gridSpan w:val="2" />');
  assert.throws(()=>C.extractWordTables(merged,parser),/不支援/);
  const tracked=xml.replace('<w:body>','<w:body><w:ins />');assert.throws(()=>C.extractWordTables(tracked,parser),/不支援/);
  const nested=xml.replace('<w:tc>','<w:tc><w:tbl />');assert.throws(()=>C.extractWordTables(nested,parser),/不支援/);
});

const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const C=require('../src/core.js');const sample=path.resolve(__dirname,'../examples');
const profileHeaders=['紀錄代碼','來源','開始日期','截止日','核對日期','文件代碼'];
const row=(id,source,start,end,review='',ref='')=>[id,source,start,end,review,ref];
const mapped=rows=>{const t=C.prepareTable([profileHeaders,...rows],0);return C.mapRows(t,C.suggestMapping(t.headers),'test');};
test('strict date: cross year, leap, explicit ROC, missing year, impossible day',()=>{
 for(const [text,expected] of [['2026-12-31','2026-12-31'],['2027/1/2','2027-01-02'],['民國116/1/3','2027-01-03'],['民國 116年1月3日','2027-01-03'],['2028-02-29','2028-02-29'],['2027-02-29',null],['1/3',null],['116/1/3',null],['3071-01-01',null],['2026-04-31',null],['','']])assert.equal(C.parseDate(text),expected,text);
 assert.equal(C.addDays('2026-12-22',27),'2027-01-18');assert.equal(C.addDays('2028-02-28',1),'2028-02-29');
 assert.throws(()=>C.addDays('2027-02-29',1));assert.throws(()=>C.addDays('2026-12-22',Infinity));
});
test('CSV quoted commas, newlines, escaped quotes, BOM and TSV',()=>{
 assert.deepEqual(C.parseDelimited('\uFEFFid,source\r\na,"x, y"\r\nb,"he said ""hi"""\r\nc,"line1\nline2"'),[['id','source'],['a','x, y'],['b','he said "hi"'],['c','line1\nline2']]);
 assert.deepEqual(C.parseDelimited('a\tb\n1\t2','\t'),[['a','b'],['1','2']]);
 assert.throws(()=>C.parseDelimited('a,"unclosed'));assert.throws(()=>C.parseDelimited('a,"x"z'));assert.throws(()=>C.parseDelimited('a,b"c'));
 assert.throws(()=>C.parseDelimited('x'.repeat(2001)));
});
test('template selection rejects nonrectangular data and empty header index',()=>{
 assert.throws(()=>C.prepareTable([['a','b'],['c']],0));assert.throws(()=>C.prepareTable([['a']],0));
 assert.deepEqual(C.prepareTable([['intro'],['name','date'],['x','2026-01-01']],1).headers,['name','date']);
});
test('map supports reordered and custom headers; required fields and duplicate mapping blocked',()=>{
 const m=C.suggestMapping(profileHeaders);assert.deepEqual(m,{id:0,source:1,start:2,end:3,review:4,reference:5});
 const p=C.createProfile(profileHeaders,m);const reordered=['文件代碼','截止日','紀錄代碼','來源','開始日期','核對日期'];
 assert.deepEqual(C.applyProfile(p,reordered),{id:2,source:3,start:4,end:1,review:5,reference:0});
 assert.throws(()=>C.applyProfile(p,['截止日','紀錄代碼','來源']));assert.throws(()=>C.validateMapping({...m,end:2},profileHeaders));
 assert.equal(C.suggestMapping(['編號','編號','來源','截止日','開始日']).id,-1);
 const custom=C.prepareTable([['A','B','C','D'],['X','Dept','2026-12-20','2027-01-16']],0);
 assert.equal(C.mapRows(custom,{id:0,source:1,start:2,end:3},'fixture')[0].end,'2027-01-16');
});
test('cutoff: overdue, inclusive deadline, day-only, next day excluded, cross-year retained',()=>{
 const r=mapped([row('a','g','2026-12-01','2026-12-16'),row('b','g','2026-12-01','2026-12-22'),row('c','g','2026-12-01','2026-12-23'),row('d','g','2026-12-22','2027-01-18')]);
 const a=C.analyze(r,'2026-12-17','2026-12-22');
 assert.deepEqual(a.map(x=>x.due),[true,true,false,false]);
 assert.equal(a[0].status,'已過期限');assert.equal(a[3].status,'後續');
 assert.deepEqual(C.analyze(r,'2026-12-17','2026-12-22',true).map(x=>x.due),[false,true,false,false]);
 assert.throws(()=>C.analyze(r,'2026-12-17','2026-12-16'));
});
test('uncertain records are not due, invalid review date is flagged, reverse dates flagged',()=>{
 const a=C.analyze(mapped([row('a','g','2026-12-01','1/5'),row('','g','2026-12-01','2026-12-22'),row('c','g','2026-12-22','2026-12-01'),row('d','g','2026-12-01','2026-12-22','12/20')]),'2026-12-17','2027-01-15');
 assert.ok(a.every(x=>x.status==='待核對'&&!x.due&&x.attention));
});
test('overlap, possible duplicates, adjacent intervals, different sources, review dates',()=>{
 const a=C.analyze(mapped([row('A','g','2026-12-01','2026-12-16','','r1'),row('A','g','2026-12-15','2026-12-25','','r2'),row('B','g','2026-12-01','2026-12-16','','r3'),row('B','g','2026-12-01','2026-12-16','','r3'),row('A','other','2026-12-01','2026-12-31','2026-12-19','r4'),row('C','g','2026-12-01','2026-12-16'),row('C','g','2026-12-17','2026-12-29')]),'2026-12-17','2026-12-22');
 assert.deepEqual(a.map(x=>x.conflict),[true,true,false,false,false,false,false]);
 assert.deepEqual(a.map(x=>x.duplicate),[false,false,true,true,false,false,false]);
 assert.equal(a[4].reviewDue,true);
});
test('CSV export escapes spreadsheet formulas and quotations',()=>{
 const a=C.analyze(mapped([row('=1+1','@unsafe','2026-12-01','2026-12-16','','"quote"')]),'2026-12-17','2026-12-22');
 const csv=C.exportQueue(a);assert.ok(csv.includes('"\'=1+1"'));assert.ok(csv.includes('"\'@unsafe"'));assert.ok(csv.includes('"""quote"""'));
});
test('original synthetic DOCX: extract bounded document.xml and verify synthetic content',async()=>{
 const b=fs.readFileSync(path.join(sample,'synthetic-review.docx'));
 const xml=await C.readDocxXML(b);
 assert.match(xml,/Synthetic record-index sample/);assert.match(xml,/DEMO-101/);assert.match(xml,/民國116\/1\/16/);assert.equal((xml.match(/<w:tr>/g)||[]).length,5);
 await assert.rejects(C.readDocxXML(new Uint8Array([1,2,3])));
 const corrupted=Buffer.from(b);const first=corrupted.indexOf(Buffer.from('word/document.xml'));if(first>=0){corrupted[first]=0x78;await assert.rejects(C.readDocxXML(corrupted));}
});
test('CSV fixture matches actual independent data',()=>{
 const t=C.prepareTable(C.parseDelimited(fs.readFileSync(path.join(sample,'synthetic-review.csv'),'utf8')),0);
 const a=C.analyze(C.mapRows(t,C.suggestMapping(t.headers),'fixture'),'2026-12-19','2026-12-22');
 assert.equal(a.length,4);assert.equal(a[0].end,'2027-01-14');assert.equal(a[1].status,'已過期限');assert.equal(a[2].end,'2027-01-16');assert.equal(a[3].status,'待核對');
});

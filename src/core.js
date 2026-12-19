/* Medication Record Center Community Edition — independently authored workflow logic. */
(function(root, factory) {
  const api = factory();
  if(typeof module === 'object' && module.exports) module.exports = api;
  else root.MRC = Object.freeze(api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const MAX_FILE=8*1024*1024, MAX_XML=5*1024*1024, MAX_ROWS=2500, MAX_COLS=80, MAX_CELL=2000;
  const FIELDS=['id','source','start','end','review','reference'];
  const REQUIRED=['id','source','start','end'];
  const text=v=>String(v??'').normalize('NFKC').trim();
  const key=v=>text(v).toLowerCase();
  const fail=m=>{throw Error(m)};
  const cleanCell=v=>{const t=String(v??''); if(t.length>MAX_CELL)fail('儲存格過長');return t;};
  function validISO(v) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
    const [y,m,d]=v.split('-').map(Number);
    if(y<1900||y>2199||m<1||m>12||d<1||d>31)return false;
    const dt=new Date(Date.UTC(y,m-1,d));
    return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d;
  }
  function parseDate(value){
    const v=text(value);if(!v)return '';
    let m=v.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/);
    let y,mo,d;
    if(m){[,y,mo,d]=m.map(Number);}
    else if((m=v.match(/^民國\s*(\d{1,3})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/))){y=Number(m[1])+1911;mo=Number(m[2]);d=Number(m[3]);}
    else return null;
    const s=String(y).padStart(4,'0')+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    return validISO(s)?s:null;
  }
  function addDays(date,n){
    if(!validISO(date)||!Number.isInteger(n)||Math.abs(n)>3660)fail('日期或天數無效');
    const v=new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
    if(!validISO(v))fail('超出支援日期範圍');return v;
  }
  function parseDelimited(input,delimiter=','){
    if(![',','\t'].includes(delimiter))fail('不支援分隔符號');
    const s=String(input).replace(/^\uFEFF/,'');
    if(s.length>MAX_FILE)fail('檔案過大');
    const table=[];let row=[],field='',state='start';
    function cell(){row.push(cleanCell(field));field='';state='start';if(row.length>MAX_COLS)fail('欄位數過多');}
    function newline(){cell();if(row.some(v=>v!==''))table.push(row);row=[];if(table.length>MAX_ROWS)fail('資料列過多');}
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(state==='quoted'){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else state='closed';}else field+=c;}
      else if(c===delimiter){cell();}
      else if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;newline();}
      else if(state==='closed'){fail('引號結束後有非分隔字元');}
      else if(c==='"'){if(state!=='start')fail('欄位內引號格式不正確');state='quoted';}
      else{field+=c;state='bare';}
      if(field.length>MAX_CELL)fail('儲存格過長');
    }
    if(state==='quoted')fail('引號未閉合');
    if(row.length||field||state==='closed')newline();
    if(!table.length)fail('沒有可讀資料');
    return table;
  }
  function prepareTable(rows,headerIndex){
    if(!Array.isArray(rows)||!Number.isInteger(headerIndex)||headerIndex<0||headerIndex>=rows.length-1||rows.length>MAX_ROWS)fail('請選擇有效標題列及至少一列資料');
    const head=rows[headerIndex];
    if(!Array.isArray(head)||!head.length||head.length>MAX_COLS)fail('標題列無效');
    const headers=head.map((x,i)=>text(cleanCell(x))||'(空白欄 '+(i+1)+')');
    const data=rows.slice(headerIndex+1).filter(r=>Array.isArray(r)&&r.some(c=>text(c)));
    if(!data.length)fail('標題列之後沒有資料');
    if(data.some(r=>r.length!==headers.length))fail('資料列與標題列欄數不同；請整理來源表格');
    return {headers,data};
  }
  const aliases={
    id:['record id','record code','resident id','紀錄代碼','紀錄識別碼','識別碼','住民代碼','編號'],
    source:['source','group','category','來源','類別','分組','科別'],
    start:['start','start date','period start','起始日','開始日期','開始日'],
    end:['end','end date','period end','截止日','結束日期','到期日','停止日'],
    review:['review','review date','follow-up','核對日期','回診日','複核日期'],
    reference:['reference','document reference','文件代碼','文件識別碼','文件參考']
  };
  function suggestMapping(headers){
    const mapping={};for(const f of FIELDS){
      const candidates=headers.map((h,i)=>aliases[f].includes(key(h))?i:-1).filter(i=>i>=0);
      mapping[f]=candidates.length===1?candidates[0]:-1;
    }return mapping;
  }
  function validateMapping(mapping,headers){
    const used=new Set();
    for(const f of FIELDS){
      const i=mapping[f]??-1;
      if(i===-1){if(REQUIRED.includes(f))fail('必要欄位尚未指定：'+f);continue;}
      if(!Number.isInteger(i)||i<0||i>=headers.length||used.has(i))fail('欄位對應無效或重複');
      used.add(i);
    }
  }
  function createProfile(headers,mapping){
    validateMapping(mapping,headers);
    return {version:1,fields:Object.fromEntries(FIELDS.map(f=>[f,mapping[f]>=0?{header:headers[mapping[f]],index:mapping[f]}:null]))};
  }
  function applyProfile(profile,headers){
    if(!profile||profile.version!==1||typeof profile.fields!=='object'||Array.isArray(profile.fields)||!profile.fields)fail('不支援的映射設定');
    const mapping={};
    for(const f of FIELDS){
      const v=profile.fields[f];
      if(v==null){mapping[f]=-1;continue;}
      if(typeof v.header!=='string'||!Number.isInteger(v.index))fail('映射設定無效');
      const opts=headers.map((h,i)=>h===v.header?i:-1).filter(i=>i>=0);
      if(opts.length===1)mapping[f]=opts[0];
      else if(opts.length>1&&opts.includes(v.index))mapping[f]=v.index;
      else mapping[f]=-1;
    }
    validateMapping(mapping,headers);return mapping;
  }
  function mapRows(table,mapping,fileLabel){
    validateMapping(mapping,table.headers);
    return table.data.map((row,i)=>{
      const take=f=>mapping[f]>=0?text(cleanCell(row[mapping[f]])):'';
      const id=take('id'),source=take('source'),reference=take('reference');
      const original={start:take('start'),end:take('end'),review:take('review')};
      const start=parseDate(original.start),end=parseDate(original.end),review=parseDate(original.review);
      const issues=[];
      if(!id||id.length>120)issues.push('紀錄代碼缺漏或過長');
      if(!source||source.length>120)issues.push('來源缺漏或過長');
      if(!start)issues.push('起始日期待核對');
      if(!end)issues.push('截止日期待核對');
      if(start&&end&&start>end)issues.push('起始日晚於截止日');
      if(review===null)issues.push('核對日期無法判讀');
      if(reference.length>120)issues.push('文件參考過長');
      return {id,source,start:start||'',end:end||'',review:review||'',reference:reference.slice(0,120),original,origin:String(fileLabel).slice(0,120),row:i+1,issues};
    });
  }
  function analyze(records,asOf,cutoff,exact=false){
    if(!validISO(asOf)||!validISO(cutoff)||cutoff<asOf)fail('截止日期須為有效日期且不早於基準日');
    if(records.length>MAX_ROWS*2)fail('累計資料列過多');
    const flagged=records.map((r,i)=>({...r,idx:i,flags:[...r.issues],duplicate:false,conflict:false}));
    const groups=new Map();
    for(const r of flagged){
      if(r.issues.length)continue;
      const k=JSON.stringify([key(r.id),key(r.source)]);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(r);
    }
    for(const group of groups.values()){
      group.sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)||a.idx-b.idx);
      for(let i=0;i<group.length;i++){
        const a=group[i];
        for(let j=i+1;j<group.length&&group[j].start<=a.end;j++){
          const b=group[j];
          if(a.start===b.start&&a.end===b.end&&a.review===b.review&&key(a.reference)===key(b.reference)){
            a.duplicate=b.duplicate=true;
          }else{
            a.conflict=b.conflict=true;
          }
        }
      }
    }
    return flagged.map(r=>{
      if(r.duplicate)r.flags.push('相同映射資料；未比較原始醫囑，可能重複');
      if(r.conflict)r.flags.push('同紀錄與來源的日期重疊，需人工核對');
      const bad=r.issues.length>0;
      const dueDate=!bad&&((exact&&r.end===cutoff)||(!exact&&r.end<=cutoff));
      const reviewDue=!!(!bad&&r.review&&((exact&&r.review===cutoff)||(!exact&&r.review<=cutoff)));
      const status=bad?'待核對':r.conflict?'日期衝突':r.duplicate?'可能重複':r.end<asOf?'已過期限':r.end===asOf?'今日截止':r.end<=cutoff?'指定期限內':'後續';
      return {...r,status,due:dueDate,reviewDue,attention:bad||r.conflict||r.duplicate||dueDate||reviewDue};
    });
  }
  // Spreadsheet formula injection guard; do not alter displayed source records.
  function csvCell(v){let s=String(v??'');if(/^[\s\uFEFF]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
  function exportQueue(records){
    return '\uFEFF'+[['紀錄代碼','來源','起始日','截止日','核對日','文件參考','狀態','問題'],...records.map(r=>[r.id,r.source,r.start,r.end,r.review,r.reference,r.status,r.flags.join('；')])].map(row=>row.map(csvCell).join(',')).join('\r\n');
  }
  // ZIP reader permits only a bounded, single-disk, unencrypted DOCX member.
  const utf8=new TextDecoder('utf-8',{fatal:true});
  function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
  async function readDocxXML(buffer){
    const a=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
    if(a.length>MAX_FILE||a.length<22)fail('Word 檔大小不支援');
    const d=new DataView(a.buffer,a.byteOffset,a.byteLength);
    const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);
    let e=-1;for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===a.length){e=i;break;}
    if(e<0)fail('找不到 ZIP 目錄');
    const count=u16(e+10),size=u32(e+12),off=u32(e+16);
    if(u16(e+4)||u16(e+6)||u16(e+8)!==count||!count||count>250||off+size!==e)fail('不支援的 ZIP 結構');
    let p=off,target=null;const names=new Set();
    for(let i=0;i<count;i++){
      if(p+46>e||u32(p)!==0x02014b50)fail('ZIP 目錄損毀');
      const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),comp=u32(p+20),raw=u32(p+24),n=u16(p+28),extra=u16(p+30),comment=u16(p+32),local=u32(p+42);
      if(p+46+n+extra+comment>e||flags&1||u16(p+34)!==0)fail('ZIP 加密或目錄無效');
      const name=utf8.decode(a.subarray(p+46,p+46+n));
      if(names.has(name)||/[\\\x00]/.test(name)||name.split('/').includes('..')||name.startsWith('/'))fail('ZIP 項目不安全');
      names.add(name);
      if(/(?:vbaProject\.bin|activeX\/|embeddings\/)/i.test(name))fail('不支援巨集或嵌入物件');
      if(name==='word/document.xml')target={flags,method,crc,comp,raw,local,name};
      p+=46+n+extra+comment;
    }
    if(p!==e||!target||!names.has('[Content_Types].xml'))fail('不是標準 Word 文件');
    const t=target,i=t.local;
    if(t.raw>MAX_XML||t.comp>MAX_FILE||t.comp===0||t.raw===0||![0,8].includes(t.method)||i+30>off||u32(i)!==0x04034b50||u16(i+6)!==t.flags||u16(i+8)!==t.method)fail('Word 內容不支援');
    const nn=u16(i+26),ne=u16(i+28),start=i+30+nn+ne;
    if(start+t.comp>off||utf8.decode(a.subarray(i+30,i+30+nn))!==t.name)fail('ZIP 項目索引不一致');
    const comp=a.subarray(start,start+t.comp);
    let raw;
    if(t.method===0)raw=comp;
    else{
      if(typeof DecompressionStream==='undefined')fail('此瀏覽器不支援 Word 解壓縮');
      const reader=new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      let total=0;const pieces=[];
      try{while(true){const part=await reader.read();if(part.done)break;total+=part.value.length;if(total>MAX_XML||total>t.raw){await reader.cancel();fail('Word XML 解壓後過大');}pieces.push(part.value);}}finally{reader.releaseLock();}
      raw=new Uint8Array(total);let pos=0;for(const part of pieces){raw.set(part,pos);pos+=part.length;}
    }
    if(raw.length!==t.raw||crc32(raw)!==t.crc)fail('Word XML 校驗失敗');
    const xml=utf8.decode(raw);if(/<!DOCTYPE|<!ENTITY/i.test(xml))fail('不支援外部實體');
    return xml;
  }
  function extractWordTables(xml,parser){
    const P=parser||(typeof DOMParser!=='undefined'?new DOMParser():null);if(!P)fail('目前環境缺少 XML 解析器');
    const doc=P.parseFromString(xml,'application/xml');
    const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    if(doc.getElementsByTagName('parsererror').length||doc.documentElement?.namespaceURI!==W||doc.documentElement?.localName!=='document')fail('Word XML 無法解析');
    const direct=(e,n)=>Array.from(e.children||[]).filter(x=>x.namespaceURI===W&&x.localName===n);
    const body=direct(doc.documentElement,'body')[0];if(!body)fail('Word 無主內容');
    const directTables=direct(body,'tbl');
    if(!directTables.length||directTables.length!==body.getElementsByTagNameNS(W,'tbl').length||['ins','del','moveFrom','moveTo','object','drawing','altChunk','sdt'].some(n=>body.getElementsByTagNameNS(W,n).length))fail('Word 含內嵌表格、修訂、物件或不支援的內容，不匯入');
    const tables=[];
    for(const tbl of directTables){
      const rows=[];let invalid=false;
      for(const tr of direct(tbl,'tr')){
        const row=[];
        for(const tc of direct(tr,'tc')){
          if(tc.getElementsByTagNameNS(W,'tbl').length||tc.getElementsByTagNameNS(W,'vMerge').length||tc.getElementsByTagNameNS(W,'hMerge').length||tc.getElementsByTagNameNS(W,'gridSpan').length||
          ['ins','del','object','drawing','altChunk','sdt'].some(n=>tc.getElementsByTagNameNS(W,n).length)){invalid=true;break;}
          const val=direct(tc,'p').map(p=>Array.from(p.getElementsByTagNameNS(W,'t')).map(t=>t.textContent).join('')).join('\n');
          row.push(cleanCell(val));if(row.length>MAX_COLS)fail('Word 欄位過多');
        }
        if(invalid)break;
        if(row.length)rows.push(row);if(rows.length>MAX_ROWS)fail('Word 資料列過多');
      }
      if(invalid||rows.length<2)fail('Word 存在不支援的表格；不做部分匯入，避免漏列');
      tables.push(rows);
      if(tables.length>40)fail('Word 表格過多');
    }
    if(!tables.length)fail('沒有可讀取的矩形表格；合併欄位、內嵌表格及追蹤修訂不支援');
    return tables;
  }
  return {MAX_FILE,MAX_ROWS,FIELDS,REQUIRED,validISO,parseDate,addDays,parseDelimited,prepareTable,suggestMapping,validateMapping,createProfile,applyProfile,mapRows,analyze,exportQueue,readDocxXML,extractWordTables,crc32};
});

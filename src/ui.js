(function(){
'use strict';
const C=MRC,$=id=>document.getElementById(id);
const fieldLabels={id:'紀錄代碼（必填）',source:'來源／分組（必填）',start:'起始日（必填）',end:'截止日（必填）',review:'核對／回診日期（選填）',reference:'文件參考（選填）'};
const demoRows=[
['紀錄代碼','來源','開始日期','截止日','核對日期','文件代碼'],
['DEMO-001','示範組 A','2026-12-01','2026-12-18','','DOC-A'],
['DEMO-002','示範組 A','2026-12-06','2026-12-22','2026-12-21','DOC-B'],
['DEMO-003','示範組 B','2026-12-20','2027-01-16','','DOC-C'],
['DEMO-004','示範組 B','2026-12-10','2026-12-28','','DOC-D'],
['DEMO-004','示範組 B','2026-12-20','2027-01-10','','DOC-E'],
['DEMO-005','示範組 C','2026-12-01','1/5','','DOC-F'],
['DEMO-006','示範組 C','2026-12-01','2026-12-21','','DOC-G'],
['DEMO-006','示範組 C','2026-12-01','2026-12-21','','DOC-G']
];
let datasets=[],records=[],shown=[],uid=0,reading=false;
const now=new Date();const yyyy=now.getFullYear(),mm=String(now.getMonth()+1).padStart(2,'0'),dd=String(now.getDate()).padStart(2,'0');
$('asOf').value=yyyy+'-'+mm+'-'+dd;$('cutoff').value=C.addDays($('asOf').value,5);
function element(tag,content,klass){const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(klass)e.className=klass;return e;}
function setStatus(msg,type=''){$('importStatus').textContent=msg;$('importStatus').className='status '+type;}
function opt(v,txt){const o=element('option',txt);o.value=String(v);return o;}
function current(){return datasets.find(d=>String(d.uid)===$('dataset').value);}
function table(){const d=current();if(!d)throw Error('未選擇表格');return C.prepareTable(d.rows,Number($('header').value));}
function getMapping(){const m={};for(const f of C.FIELDS)m[f]=Number($('map-'+f).value);return m;}
function ready(){
  let valid=false;try{C.validateMapping(getMapping(),table().headers);valid=!!current()&&!current().imported;}catch{}
  $('append').disabled=!valid||!$('confirmMapping').checked;
  $('appendAll').disabled=$('append').disabled;
}
function preview(){
  const d=current(); $('preview').replaceChildren();$('mapFields').replaceChildren();$('confirmMapping').checked=false;
  $('previewContainer').hidden=true;
  if(!d){ready();return;}
  try{
    const t=table(),head=element('thead'),tr=element('tr');for(const h of t.headers)tr.append(element('th',h));head.append(tr);
    const body=element('tbody');for(const row of t.data.slice(0,3)){const r=element('tr');for(const cell of row)r.append(element('td',cell));body.append(r);}
    $('preview').append(head,body);$('previewContainer').hidden=false;
    const mapping=C.suggestMapping(t.headers);
    for(const f of C.FIELDS){
      const label=element('label',fieldLabels[f]);const sel=element('select');sel.id='map-'+f;sel.append(opt(-1,'未指定'));
      t.headers.forEach((h,i)=>sel.append(opt(i,(i+1)+'. '+h)));sel.value=String(mapping[f]);sel.addEventListener('change',()=>{$('confirmMapping').checked=false;ready();});label.append(sel);$('mapFields').append(label);
    }
    setStatus(d.imported?'這張表已匯入；可切換其他表格。':t.data.length+' 筆資料列；請核對欄位名稱與前三筆預覽。');
  }catch(e){setStatus(e.message,'error');}
  ready();
}
function selectDataset(){
  const d=current();$('header').replaceChildren();
  if(!d)return;
  for(let i=0;i<Math.min(d.rows.length-1,25);i++)$('header').append(opt(i,'第 '+(i+1)+' 列'));
  $('header').value='0';preview();
}
function refreshDatasets(selected){
  $('mappingPanel').hidden=!datasets.length;$('dataset').replaceChildren();
  for(const d of datasets)$('dataset').append(opt(d.uid,(d.imported?'✓ ':'')+d.name));
  if(selected!=null)$('dataset').value=String(selected);
  $('filecount').textContent=datasets.length?datasets.filter(d=>d.imported).length+'/'+datasets.length+' 張已匯入':'尚未匯入';
  if(datasets.length)selectDataset();
}
function createDataset(name,rows){return {uid:++uid,name,rows,imported:false};}
async function importFiles(files){
  if(reading)return;
  if(files.length>30){setStatus('單次最多選 30 個檔案','error');return;}
  reading=true;$('files').disabled=true;$('clear').disabled=true;$('demo').disabled=true;setStatus('正在讀取檔案…');
  const adds=[],errors=[];
  for(const f of files){
    try{
      if(f.size>C.MAX_FILE)throw Error('超過 8 MB');
      let tables;
      if(/\.docx$/i.test(f.name))tables=C.extractWordTables(await C.readDocxXML(await f.arrayBuffer()));
      else if(/\.(csv|tsv)$/i.test(f.name)){
        const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        tables=[C.parseDelimited(raw,/\.tsv$/i.test(f.name)?'\t':',')];
      }else throw Error('不支援的檔案類型');
      if(datasets.length+adds.length+tables.length>60)throw Error('同次工作最多 60 張表格');
      tables.forEach((rows,i)=>adds.push(createDataset(f.name+(tables.length>1?' · 表格 '+(i+1):''),rows)));
    }catch(e){errors.push(f.name+': '+(e.message||'讀取失敗'));}
  }
  datasets.push(...adds);refreshDatasets(adds[0]?.uid);setStatus('讀取 '+adds.length+' 張表格'+(errors.length?'；'+errors.length+' 個檔案未匯入：\n'+errors.join('\n'):'，請依序核對欄位。'),errors.length?'error':'success');
  reading=false;$('files').disabled=false;$('demo').disabled=false;$('files').value='';render();
}
$('files').addEventListener('change',e=>importFiles(Array.from(e.target.files)));
$('demo').addEventListener('click',()=>{
  if(datasets.length>=60){setStatus('表格數已達上限','error');return;}
  const d=createDataset('虛構示範資料',demoRows);datasets.push(d);
  if(!records.length){$('asOf').value='2026-12-19';$('cutoff').value='2026-12-22';}
  refreshDatasets(d.uid);setStatus('已載入 8 筆虛構資料，核對欄位後按匯入。','success');render();
});
$('dataset').addEventListener('change',selectDataset);$('header').addEventListener('change',preview);$('confirmMapping').addEventListener('change',ready);
function append(batch){
  try{
    if(!$('confirmMapping').checked)throw Error('請先核對欄位');
    const d=current(),idx=Number($('header').value),t=table(),m=getMapping();
    C.validateMapping(m,t.headers);
    if(!d||d.imported)throw Error('表格已匯入');
    const selection=[{d,t}];
    if(batch)for(const other of datasets){
      if(other===d||other.imported)continue;
      try{const ot=C.prepareTable(other.rows,idx);if(JSON.stringify(ot.headers)===JSON.stringify(t.headers))selection.push({d:other,t:ot});}catch{}
    }
    if(batch&&selection.length>1&&!confirm('將使用相同標題列與欄位對應匯入 '+selection.length+' 張表格。已核對所有相符表格的語意？'))return;
    const mapped=selection.flatMap(a=>C.mapRows(a.t,m,a.d.name));
    if(records.length+mapped.length>C.MAX_ROWS*2)throw Error('累計資料上限 5000 筆');
    records.push(...mapped);selection.forEach(a=>a.d.imported=true);refreshDatasets(d.uid);setStatus('已加入 '+mapped.length+' 筆；共 '+records.length+' 筆。','success');render();
  }catch(e){setStatus(e.message,'error');}
}
$('append').onclick=()=>append(false);$('appendAll').onclick=()=>append(true);
function download(name,contents,mime){
  const blob=new Blob([contents],{type:mime});const url=URL.createObjectURL(blob);const a=element('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('saveProfile').onclick=()=>{
  try{if(!confirm('欄位映射會保留來源表頭文字。確認表頭不含任何識別資料？'))return;download('column-mapping.json',JSON.stringify(C.createProfile(table().headers,getMapping()),null,2),'application/json');}catch(e){setStatus(e.message,'error');}
};
$('profileFile').onchange=async e=>{
  const f=e.target.files[0];try{if(!f)return;if(f.size>50000)throw Error('映射檔過大');
    const m=C.applyProfile(JSON.parse(await f.text()),table().headers);
    for(const k of C.FIELDS)$('map-'+k).value=String(m[k]);
    $('confirmMapping').checked=false;ready();setStatus('映射已載入，仍須核對來源欄位。','success');
  }catch(x){setStatus(x.message,'error');}finally{e.target.value='';}
};
function render(){
  $('total').textContent=records.length;$('clear').disabled=reading||(!records.length&&!datasets.length);
  let analyzed;
  try{analyzed=C.analyze(records,$('asOf').value,$('cutoff').value,$('exact').checked);}
  catch(e){shown=[];$('resultSummary').textContent=e.message;$('displayCount').textContent='0 筆';$('tableContainer').hidden=true;$('empty').hidden=true;$('download').disabled=true;for(const id of ['urgent','due','issues'])$(id).textContent='—';return;}
  const uniqueIssue=r=>r.flags.length>0,urgent=r=>r.status!=='待核對'&&r.end&&r.end<=$('asOf').value;
  $('urgent').textContent=analyzed.filter(urgent).length;$('due').textContent=analyzed.filter(r=>r.due||r.reviewDue).length;$('issues').textContent=analyzed.filter(uniqueIssue).length;
  const f=$('filter').value,q=$('search').value.trim().toLowerCase();
  shown=analyzed.filter(r=>(!q||[r.id,r.source,r.reference].some(s=>s.toLowerCase().includes(q)))&&
    (f==='all'||f==='attention'&&r.attention||f==='urgent'&&urgent(r)||f==='issues'&&uniqueIssue(r)||f==='review'&&r.reviewDue));
  shown.sort((a,b)=>(Number(b.flags.length>0)-Number(a.flags.length>0))||(a.end||'9999').localeCompare(b.end||'9999')||a.id.localeCompare(b.id));
  $('results').replaceChildren();
  for(const r of shown.slice(0,500)){
    const tr=element('tr'),identity=element('td',r.id||'未識別'),period=element('td',r.start&&r.end?r.start+' ～ '+r.end:'日期待核對');
    identity.append(element('span',[r.source,r.reference].filter(Boolean).join(' · '),'sub'));
    if(!r.start||!r.end)period.append(element('span',(r.original.start||'—')+' ～ '+(r.original.end||'—'),'sub'));
    const state=element('td'),badge=element('span',r.status,'badge '+(r.status==='已過期限'||r.status==='今日截止'?'bad':r.flags.length?'warn':''));
    state.append(badge);if(r.reviewDue)state.append(element('span','核對日已到','sub'));
    tr.append(identity,period,element('td',r.review||'—'),state,element('td',r.flags.length?r.flags.join('；'):'—'));$('results').append(tr);
  }
  $('empty').hidden=shown.length>0;$('tableContainer').hidden=!shown.length;
  $('empty').firstElementChild.textContent=records.length?'目前沒有符合篩選條件的紀錄':'還沒有資料';
  $('empty').lastElementChild.textContent=records.length?'可切換顯示範圍或查詢日期。':'可先載入虛構示範，查看欄位對應及日期核對流程。';
  $('displayCount').textContent=shown.length+' 筆';$('resultSummary').textContent=records.length?'顯示 '+Math.min(shown.length,500)+'／'+shown.length+' 筆'+(shown.length>500?'，下載可取得完整顯示範圍':'')+'，共匯入 '+records.length+' 筆':'尚無匯入紀錄';
  $('download').disabled=!shown.length;
}
for(const i of ['asOf','cutoff','exact','filter','search'])$(i).addEventListener('input',render);
$('download').onclick=()=>{if(shown.length&&confirm('下載的核對清單可能包含來源識別資料。確認只儲存在授權位置？'))download('review-queue.csv',C.exportQueue(shown),'text/csv;charset=utf-8');};
$('clear').onclick=()=>{if(confirm('清除本次全部匯入資料及欄位設定？原始檔不會變更。')){datasets=[];records=[];shown=[];$('search').value='';refreshDatasets();setStatus('已清除本次資料。');render();}};
render();
})();

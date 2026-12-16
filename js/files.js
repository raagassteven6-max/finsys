const FILES_USER='Current session',FILES_STATE={items:[],selected:new Set(),nextId:1,pending:null,datasets:[],activeDatasetId:'sample'},ext=n=>(n.split('.').pop()||'').toLowerCase(),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function formatBytes(n){return(n/1024).toFixed(1)+' KB'}function formatDate(d){return d.toLocaleDateString()}function fileIconSvg(e){return'<b>'+esc(e.toUpperCase())+'</b>'}
function fileRowHtml(i){return'<tr data-id="'+i.id+'"><td><input type="checkbox" data-role="row-check" '+(FILES_STATE.selected.has(i.id)?'checked':'')+'></td><td>'+fileIconSvg(ext(i.name))+' '+esc(i.name)+'</td><td>'+esc(i.size)+'</td><td>'+esc(i.uploadedAt)+'</td><td>'+esc(i.updatedAt)+'</td><td>'+esc(i.uploadedBy)+'</td><td><button data-delete="'+i.id+'">Delete</button></td></tr>'}
function renderFilesTable(){const b=document.getElementById('files-table-body');b.innerHTML=FILES_STATE.items.length?FILES_STATE.items.map(fileRowHtml).join(''):'<tr><td colspan="7">No files in this session.</td></tr>';syncSelectionUi()}
function syncSelectionUi(){const n=FILES_STATE.selected.size,a=document.getElementById('files-select-all');a.checked=FILES_STATE.items.length>0&&n===FILES_STATE.items.length;a.indeterminate=n>0&&n<FILES_STATE.items.length;document.getElementById('files-download-all').textContent=n?'Download ('+n+')':'Download all'}
function triggerDownload(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}function downloadFiles(){FILES_STATE.items.filter(i=>!FILES_STATE.selected.size||FILES_STATE.selected.has(i.id)).forEach(i=>i.file&&triggerDownload(i.file,i.name))}function deleteFile(id){FILES_STATE.items=FILES_STATE.items.filter(i=>i.id!==id);FILES_STATE.selected.delete(id);renderFilesTable()}
function datasetUi(){
 let b=document.getElementById('dataset-workspace');
 if(!b){b=document.createElement('section');b.id='dataset-workspace';b.className='m-4 p-5 rounded-2xl border border-m3-outline space-y-3';document.getElementById('files-table-body').closest('.bg-m3-surface').parentElement.parentElement.appendChild(b);}
 b.innerHTML='<h3>Shared workspace dataset</h3><p>All imported record types in the selected workspace are available to every engine. Sample mode is empty. Data is session-only.</p><select id="dataset-select" class="m3-input"><option value="sample">Sample data (empty)</option>'+FILES_STATE.datasets.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+' · shared workspace · '+d.count+' records</option>').join('')+'</select><span id="dataset-status" role="status"></span>';
 const sel=b.querySelector('select');sel.value=FILES_STATE.activeDatasetId;sel.addEventListener('change',()=>activateDataset(sel.value));
}
function refreshSharedEngines(){
 const jobs=[['Dashboard',renderOverviewTable],['Matcher',runMatchEngine],['Entity resolver',runEntityResolver],['Duplicate inspector',runDuplicateScan],['Calculator',runCalculatorEngine],['Discrepancy solver',runGapFinderEngine]];
 const failures=[];for(const [name,fn] of jobs){try{if(typeof fn==='function')fn();}catch(e){failures.push(name+': '+e.message);}}
 return failures;
}
function activateDataset(id){
 const d=FILES_STATE.datasets.find(x=>x.id===id);FILES_STATE.activeDatasetId=d?d.id:'sample';
 SYSTEM_STATE.ledger=d?d.ledger.slice():[];SYSTEM_STATE.invoices=d?d.invoices.slice():[];
 const failures=refreshSharedEngines(),s=document.getElementById('dataset-status');
 if(s)s.textContent=d?'Active imported '+d.type+' dataset · shared workspace · '+SYSTEM_STATE.ledger.length+' ledger + '+SYSTEM_STATE.invoices.length+' invoice records. '+(failures.length?'Engine refresh issues: '+failures.join('; '):'All engines refreshed.'):'Sample mode: no sample records are active.';
 return failures;
}

function importUi(){let b=document.getElementById('import-workspace');if(b)return b;b=document.createElement('section');b.id='import-workspace';b.className='m-4 p-5 rounded-2xl border border-m3-outline space-y-3';b.innerHTML='<h3>Import mapping and validation preview</h3><p id="import-source">Upload CSV, JSON or XLSX, map columns and review rejections.</p><div class="grid grid-cols-2 gap-3"><label>Dataset type<select id="import-type" class="m3-input"><option value="ledger">Ledger / transactions</option><option value="invoice">Invoices / bills</option></select></label><label>Worksheet<select id="import-sheet" class="m3-input"></select></label></div><div id="import-mapping" class="grid grid-cols-2 sm:grid-cols-3 gap-2"></div><div id="import-preview"></div><button id="import-commit" disabled class="bg-m3-primary text-m3-onPrimary px-5 py-2 rounded-full">Import accepted rows</button><p id="import-result" role="status"></p>';document.getElementById('dataset-workspace').before(b);b.querySelector('#import-type').addEventListener('change',renderImportPreview);b.querySelector('#import-sheet').addEventListener('change',e=>{FILES_STATE.pending.sheetIndex=+e.target.value;FILES_STATE.pending.mapping=null;renderImportPreview()});b.querySelector('#import-commit').addEventListener('click',commitImport);return b;}
async function prepareImport(f){window.lastImportStage='prepare-start';const k=ext(f.name);if(!['csv','xlsx','xls','json'].includes(k))return;if(f.size>25*1024*1024)throw Error('Import exceeds 25 MB.');let sheets=[];if(k==='csv'){window.lastImportStage='reading-csv';const csvText=await f.text();window.lastImportStage='parsing-csv';sheets=[{name:'CSV',...FinanceImport.parseCSV(csvText),firstRow:2}];window.lastImportStage='parsed-csv';}else if(k==='json'){const d=JSON.parse(await f.text()),r=Array.isArray(d)?d:(d.records||d.ledger||d.invoices||[]);if(!Array.isArray(r)||!r.length)throw Error('JSON must contain a non-empty record array.');const h=[...new Set(r.flatMap(Object.keys))];sheets=[{name:'JSON',headers:h,rows:r.map(x=>h.map(y=>x[y]??'')),firstRow:1}];}else{const loaded=await WorkbookProcessor.load(f);sheets=loaded.sheets.map(s=>{if(s.duplicateHeaders.length)throw Error('Duplicate headers in worksheet '+s.name+'.');return{name:s.name,...WorkbookProcessor.rows(s.name)};});}window.lastImportStage='hashing';const digest=await FinanceImport.hash(f);window.lastImportStage='hashed';FILES_STATE.pending={file:f,hash:digest,sheets,sheetIndex:0,mapping:null,type:/invoice/i.test(f.name)?'invoice':'ledger'};document.getElementById('import-type').value=FILES_STATE.pending.type;window.lastImportStage='rendering';renderImportPreview();window.lastImportStage='rendered';}
function renderImportPreview(){const p=FILES_STATE.pending;if(!p)return;const b=document.getElementById('import-workspace'),s=p.sheets[p.sheetIndex];p.type=b.querySelector('#import-type').value;p.mapping=p.mapping||FinanceImport.suggest(s.headers);b.querySelector('#import-sheet').innerHTML=p.sheets.map((x,i)=>'<option value="'+i+'">'+esc(x.name)+'</option>').join('');b.querySelector('#import-sheet').value=String(p.sheetIndex);b.querySelector('#import-source').textContent=p.file.name+' · SHA-256 '+p.hash+' · '+s.rows.length+' source rows · Original retained unchanged.';b.querySelector('#import-mapping').innerHTML=FinanceImport.fields.map(f=>'<label class="text-xs">'+f+'<select data-field="'+f+'" class="m3-input"><option value="">Not mapped</option>'+s.headers.map(h=>'<option value="'+esc(h)+'">'+esc(h)+'</option>').join('')+'</select></label>').join('');b.querySelectorAll('[data-field]').forEach(x=>{x.value=p.mapping[x.dataset.field]||'';x.addEventListener('change',()=>{p.mapping[x.dataset.field]=x.value;renderImportPreview()});});const r=FinanceImport.preview(s.rows,s.headers,p.mapping,p.type,{file:p.file,hash:p.hash,sheetName:s.name,firstRow:s.firstRow});p.result=r;b.querySelector('#import-preview').innerHTML='<p><b>'+r.accepted.length+'</b> accepted · <b>'+r.rejected.length+'</b> rejected.</p><div class="overflow-x-auto"><table class="text-xs w-full"><thead><tr><th>Source row</th><th>Invoice</th><th>Party</th><th>Date</th><th>Currency</th><th>Minor units</th></tr></thead><tbody>'+r.accepted.slice(0,10).map(x=>'<tr><td>'+x.source.rowNumber+'</td><td>'+esc(x.invoice_number)+'</td><td>'+esc(x.party_normalized)+'</td><td>'+esc(x.date)+'</td><td>'+esc(x.currency)+'</td><td>'+x.amount_minor+'</td></tr>').join('')+'</tbody></table></div>'+(r.rejected.length?'<h4>Rejected rows</h4><ul>'+r.rejected.slice(0,50).map(x=>'<li>Row '+x.rowNumber+': '+esc(x.reason)+'</li>').join('')+'</ul>':'');b.querySelector('#import-commit').disabled=!r.accepted.length;b.querySelector('#import-result').textContent='';}
function commitImport(){
 const p=FILES_STATE.pending,button=document.getElementById('import-commit'),status=document.getElementById('import-result');
 if(!p?.result?.accepted?.length){status.textContent='Nothing imported: there are no accepted rows.';return;}
 button.disabled=true;button.textContent='Importing…';
 try{
   const sheet=p.sheets[p.sheetIndex],sourceKey=[p.hash,p.type,sheet.name].join('|');
   let workspace=FILES_STATE.datasets.find(x=>x.id===FILES_STATE.activeDatasetId);
   if(workspace&&workspace.sources.some(x=>x.key===sourceKey)){
     status.textContent='This exact file, record type and worksheet have already been imported into this workspace. No duplicate rows added.';return;
   }
   if(!workspace){
     workspace={id:'w'+Date.now(),name:'Finance workspace',type:'shared',rows:[],ledger:[],invoices:[],sources:[],rejected:[],count:0};
     FILES_STATE.datasets.push(workspace);
   }
   const rows=p.result.accepted.slice();
   if(p.type==='invoice')workspace.invoices.push(...rows);else workspace.ledger.push(...rows);
   workspace.rows=rows;workspace.type=p.type;workspace.rejected.push(...p.result.rejected);
   workspace.sources.push({key:sourceKey,fileName:p.file.name,hash:p.hash,sheetName:sheet.name,type:p.type,accepted:rows.length,rejected:p.result.rejected.length});
   workspace.count=workspace.ledger.length+workspace.invoices.length;
   FILES_STATE.activeDatasetId=workspace.id;datasetUi();
   const failures=activateDataset(workspace.id);
   status.textContent='Successfully imported '+rows.length+' '+p.type+' rows into the shared workspace. Workspace total: '+workspace.count+' ('+workspace.ledger.length+' ledger, '+workspace.invoices.length+' invoices). '+p.result.rejected.length+' rejected. '+(failures.length?'Some engine views need attention: '+failures.join('; '):'All engine views refreshed.');
   status.dataset.imported='true';status.setAttribute('aria-live','polite');
 }catch(e){
   status.textContent='Import failed: '+(e?.message||String(e));console.error('FinSys import commit failed',e);
 }finally{button.textContent='Import accepted rows';button.disabled=!p?.result?.accepted?.length;}
}

function showWorkbook(r){const b=document.getElementById('workbook-status');b.classList.remove('hidden');b.innerHTML='<p>Workbook loaded: '+r.sheets.length+' sheets. Original unchanged.</p><ul>'+r.sheets.map(s=>'<li>'+esc(s.name)+': '+s.headers.map(esc).join(', ')+' · '+s.rowCount+' rows</li>').join('')+'</ul><p>'+r.issues.length+' structural findings.</p>'}
async function addFiles(list){
 window.lastImportStage='add-start';datasetUi();importUi();
 for(const f of list){
  FILES_STATE.items.unshift({id:'f'+FILES_STATE.nextId++,name:f.name,size:formatBytes(f.size),uploadedAt:formatDate(new Date()),updatedAt:formatDate(new Date()),uploadedBy:FILES_USER,file:f});
  try{
   if(['csv','xlsx','xls','json'].includes(ext(f.name))){await prepareImport(f);window.lastImportStage='prepared';}
   else if(ext(f.name)==='pdf')SYSTEM_STATE.importErrors.push(f.name+': retained only; PDF parsing unsupported.');
  }catch(e){
   SYSTEM_STATE.importErrors.push(f.name+': '+e.message);
   const m=document.getElementById('upload-status-msg');m.classList.remove('hidden');m.textContent='Import preparation failed: '+e.message;
   const result=document.getElementById('import-result');if(result)result.textContent='Could not prepare '+f.name+': '+e.message;
  }
 }
 renderFilesTable();datasetUi();window.lastImportStage='complete';
}

function initFileManager(){const input=document.getElementById('files-input');document.getElementById('files-upload-btn').addEventListener('click',()=>input.click());input.addEventListener('change',()=>{const chosen=[...input.files];window.lastImportPromise=addFiles(chosen).finally(()=>{input.value='';});});document.getElementById('files-download-all').addEventListener('click',downloadFiles);document.getElementById('files-select-all').addEventListener('change',e=>{FILES_STATE.selected=e.target.checked?new Set(FILES_STATE.items.map(i=>i.id)):new Set();renderFilesTable()});const b=document.getElementById('files-table-body');b.addEventListener('change',e=>{if(e.target.dataset.role!=='row-check')return;const id=e.target.closest('tr').dataset.id;e.target.checked?FILES_STATE.selected.add(id):FILES_STATE.selected.delete(id);syncSelectionUi()});b.addEventListener('click',e=>{if(e.target.dataset.delete)deleteFile(e.target.dataset.delete)});datasetUi();importUi();document.getElementById('workbook-apply').addEventListener('click',()=>{try{const r=WorkbookProcessor.setCell(document.getElementById('workbook-sheet').value,document.getElementById('workbook-cell').value,document.getElementById('workbook-value').value);document.getElementById('workbook-edit-status').textContent='Staged '+r.sheet+'!'+r.cell+'. Original unchanged.';showWorkbook(WorkbookProcessor.snapshot())}catch(e){document.getElementById('workbook-edit-status').textContent=e.message}});document.getElementById('workbook-download').addEventListener('click',()=>{try{document.getElementById('workbook-edit-status').textContent='Created '+WorkbookProcessor.download()}catch(e){document.getElementById('workbook-edit-status').textContent=e.message}});renderFilesTable();}
window.FILES_STATE=FILES_STATE;

window.addFiles=addFiles;

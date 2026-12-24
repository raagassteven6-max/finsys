const FILES_USER='This browser',FILES_STATE={items:[],selected:new Set(),nextId:1,pending:null,datasets:[],activeDatasetId:'sample',mappingProfiles:{},history:[]},ext=n=>(n.split('.').pop()||'').toLowerCase(),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function formatBytes(n){return(n/1024).toFixed(1)+' KB'}function formatDate(d){return d.toLocaleDateString()}function fileIconSvg(e){return'<b>'+esc(e.toUpperCase())+'</b>'}
function fileRowHtml(i){return'<tr data-id="'+i.id+'"><td><input type="checkbox" data-role="row-check" '+(FILES_STATE.selected.has(i.id)?'checked':'')+'></td><td>'+fileIconSvg(ext(i.name))+' '+esc(i.name)+'</td><td>'+esc(i.size)+'</td><td>'+esc(i.uploadedAt)+'</td><td>'+esc(i.updatedAt)+'</td><td>'+esc(i.uploadedBy)+'</td><td><button data-delete="'+i.id+'">Delete</button></td></tr>'}
function renderFilesTable(){const b=document.getElementById('files-table-body');b.innerHTML=FILES_STATE.items.length?FILES_STATE.items.map(fileRowHtml).join(''):'<tr><td colspan="7">No files saved in this browser.</td></tr>';syncSelectionUi()}
function syncSelectionUi(){const n=FILES_STATE.selected.size,a=document.getElementById('files-select-all');a.checked=FILES_STATE.items.length>0&&n===FILES_STATE.items.length;a.indeterminate=n>0&&n<FILES_STATE.items.length;document.getElementById('files-download-all').textContent=n?'Download ('+n+')':'Download all'}
function triggerDownload(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}function downloadFiles(){FILES_STATE.items.filter(i=>!FILES_STATE.selected.size||FILES_STATE.selected.has(i.id)).forEach(i=>i.file&&triggerDownload(i.file,i.name))}async function deleteFile(id){const file=FILES_STATE.items.find(i=>i.id===id);if(!file)return;try{if(window.FinSysStorage?.deleteAiSource)await FinSysStorage.deleteAiSource(String(id));}catch(error){alert('Could not remove this file’s AI index safely. The file was kept. Retry after resolving the local storage issue.\\n\\n'+(error?.message||String(error)));return;}FILES_STATE.items=FILES_STATE.items.filter(i=>i.id!==id);FILES_STATE.selected.delete(id);recordHistory('file_removed','Removed uploaded file '+file.name,{fileId:id});renderFilesTable();persistClientState();}
function datasetUi(){
 let b=document.getElementById('dataset-workspace');
 if(!b){b=document.createElement('section');b.id='dataset-workspace';b.className='m-4 p-5 rounded-2xl border border-m3-outline space-y-3';document.getElementById('files-table-body').closest('.bg-m3-surface').parentElement.parentElement.appendChild(b);}
 const previousStatus=document.getElementById('finsys-storage-status'),storageMessage=previousStatus?.textContent||'',storageClass=previousStatus?.className||'text-xs mt-2';
 b.innerHTML='<h3>Universal data workspace</h3><p>Industry-neutral workspace for financial datasets, custom tables and linked records. Original source values and import provenance are preserved. Data is saved locally in this browser. It remains on this device until you delete it or clear site data.</p><select id="dataset-select" class="m3-input"><option value="sample">Sample data (empty)</option>'+FILES_STATE.datasets.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+' · '+d.count+' records · '+(d.tables?.length||0)+' tables</option>').join('')+'</select><span id="dataset-status" role="status"></span><div id="dataset-engine-compatibility" class="text-xs"></div><section id="activity-history" class="border-t pt-3"><h4 class="font-medium text-sm">Recent activity</h4><ol id="activity-history-list" class="text-xs space-y-1 mt-2"></ol></section>';
 const sel=b.querySelector('select');sel.value=FILES_STATE.activeDatasetId;sel.addEventListener('change',()=>activateDataset(sel.value));
 if(storageMessage){const status=document.createElement('p');status.id='finsys-storage-status';status.setAttribute('role','status');status.className=storageClass;status.textContent=storageMessage;b.appendChild(status);}renderHistory();
}
function refreshSharedEngines(){
 const jobs=[['Dashboard',renderOverviewTable],['Matcher',runMatchEngine],['Entity resolver',runEntityResolver],['Duplicate inspector',runDuplicateScan],['Calculator',runCalculatorEngine],['Discrepancy solver',runGapFinderEngine]];
 const failures=[];for(const [name,fn] of jobs){try{if(typeof fn==='function')fn();}catch(e){failures.push(name+': '+e.message);}}
 return failures;
}
const ENGINE_CONTRACTS=[
 {name:'Invoice matcher',requires:[{concept:'invoice_number',type:'string'},{anyOf:['transaction_amount','gross_amount','net_amount'],type:'number'},{concept:'transaction_date',type:'date'}]},
 {name:'Bank reconciliation',requires:[{anyOf:['transaction_amount','debit_amount','credit_amount'],type:'number'},{concept:'transaction_date',type:'date'},{concept:'account_id',type:'identifier',optional:true}]},
 {name:'Payroll analysis',requires:[{concept:'person_name',type:'string'},{concept:'salary_amount',type:'number'}]},
 {name:'Property revenue analysis',requires:[{concept:'reservation_id',type:'string'},{anyOf:['transaction_amount','gross_amount','net_amount'],type:'number'}]},
 {name:'Generic data calculator',requires:[]},
 {name:'Generic duplicate inspector',requires:[]}
];
function activateDataset(id){
 const d=FILES_STATE.datasets.find(x=>x.id===id),previous=FILES_STATE.activeDatasetId;FILES_STATE.activeDatasetId=d?d.id:'sample';if(previous!==FILES_STATE.activeDatasetId)recordHistory('workspace_selected',d?'Selected workspace '+d.name:'Selected sample workspace',{workspaceId:FILES_STATE.activeDatasetId});persistClientState();
 SYSTEM_STATE.ledger=d?d.ledger.slice():[];SYSTEM_STATE.invoices=d?d.invoices.slice():[];
 SYSTEM_STATE.datasets=d?(d.tables||[]):[];
 const failures=refreshSharedEngines(),s=document.getElementById('dataset-status');if(window.FinSysWorkspaceEngines)window.FinSysWorkspaceEngines.refresh();
 if(s)s.textContent=d?(d.type==='invoice'?'Active imported invoice dataset · ':d.type==='ledger'?'Active imported ledger dataset · ':'Active imported workspace · '+SYSTEM_STATE.ledger.length+' ledger + '+SYSTEM_STATE.invoices.length+' invoice records · '+SYSTEM_STATE.datasets.length+' dynamic tables. '+(failures.length?'Engine refresh issues: '+failures.join('; '):'Legacy engine views refreshed.')):'Sample mode: no imported records are active.';
 const compat=document.getElementById('dataset-engine-compatibility');
 if(compat&&d){const results=(d.tables||[]).flatMap(t=>ENGINE_CONTRACTS.map(e=>({table:t.name,engine:e.name,...UniversalData.checkRequirements(t.schema,e.requires)})));compat.innerHTML='<b>Engine compatibility by table</b><ul>'+results.map(x=>'<li>'+esc(x.table)+' → '+esc(x.engine)+': '+(x.compatible?'<span class="text-green-700">Compatible</span>':'<span class="text-amber-700">Needs mapping: '+esc([...x.missing,...x.incompatible.map(y=>y.field+' ('+y.expected+' expected)')].join(', '))+'</span>')+'</li>').join('')+'</ul>';}
 return failures;
}
function importUi(){
 let b=document.getElementById('import-workspace');if(b)return b;
 b=document.createElement('section');b.id='import-workspace';b.className='m-4 p-5 rounded-2xl border border-m3-outline space-y-3';
 b.innerHTML='<h3>Universal dataset import</h3><p id="import-source">Import financial data from any industry. Headers and source values are preserved; suggested mappings are editable.</p><div class="grid grid-cols-2 gap-3"><label>Import mode<select id="import-type" class="m3-input"><option value="generic">Any dataset · dynamic schema</option><option value="ledger">Ledger / transactions (legacy adapter)</option><option value="invoice">Invoices / bills (legacy adapter)</option></select></label><label>Worksheet / table<select id="import-sheet" class="m3-input"></select></label></div><div id="import-mapping" class="grid grid-cols-1 gap-2"></div><div class="flex flex-wrap gap-2"><button type="button" id="save-mapping-profile" class="border px-4 py-2 rounded-full text-sm">Save mapping profile</button><span id="mapping-profile-status" role="status" class="text-xs self-center"></span></div><div id="import-preview"></div><button id="import-commit" disabled class="bg-m3-primary text-m3-onPrimary px-5 py-2 rounded-full">Import accepted rows</button><p id="import-result" role="status"></p>';
 document.getElementById('dataset-workspace').before(b);
 b.querySelector('#import-type').addEventListener('change',()=>{FILES_STATE.pending.mapping=null;renderImportPreview()});
 b.querySelector('#import-sheet').addEventListener('change',e=>{FILES_STATE.pending.sheetIndex=+e.target.value;FILES_STATE.pending.mapping=null;renderImportPreview()});
 b.querySelector('#import-commit').addEventListener('click',commitImport);
 b.querySelector('#save-mapping-profile').addEventListener('click',saveMappingProfile);
 return b;
}
function mappingSignature(headers){return headers.map(h=>UniversalData.norm(h)).join('|')}
function defaultGenericMappings(schema){return Object.fromEntries(schema.fields.map(f=>[f.source_header,{name:f.name,label:f.label,type:f.type,semantic_concept:f.semantic_concept,required:f.required,nullable:f.nullable,unique:f.unique}]))}
function saveMappingProfile(){
 const p=FILES_STATE.pending;if(!p?.result?.schema)return;
 const key=mappingSignature(p.sheets[p.sheetIndex].headers);
 FILES_STATE.mappingProfiles[key]={...JSON.parse(JSON.stringify(p.mapping||{})),__industry:p.schema.industry};recordHistory('mapping_profile_saved','Saved mapping profile for '+p.file.name,{signature:key});
 const status=document.getElementById('mapping-profile-status');status.textContent='Saving mapping profile…';persistClientState().then(ok=>{status.textContent=ok?'Mapping profile saved in this browser.':'Mapping profile is in memory only; browser storage save failed.';});
}
function objectRowsSheet(name,records){
 const rows=records.filter(x=>x&&typeof x==='object'&&!Array.isArray(x));if(!rows.length)return null;
 const headers=[...new Set(rows.flatMap(x=>Object.keys(x)))];
 return{name,headers,rows:rows.map(x=>headers.map(h=>x[h]??null)),firstRow:1};
}
function collectJSONSheets(value){
 if(Array.isArray(value)){const one=objectRowsSheet('JSON',value);return one?[one]:[];}
 const out=[];
 function walk(obj,path){
  if(!obj||typeof obj!=='object')return;
  for(const [key,val] of Object.entries(obj)){
   const name=(path?path+'_':'')+key;
   if(Array.isArray(val)){const sheet=objectRowsSheet(name,val);if(sheet)out.push(sheet);}
   else if(val&&typeof val==='object')walk(val,name);
  }
 }
 walk(value,'');return out;
}
function xmlValue(node){
 const attrs=[...node.attributes].reduce((o,a)=>(o['@'+a.name]=a.value,o),{});
 const children=[...node.children];if(!children.length){const t=node.textContent.trim();return Object.keys(attrs).length?{...attrs,value:t}:t;}
 const out={...attrs};for(const child of children){const v=xmlValue(child);if(Object.prototype.hasOwnProperty.call(out,child.tagName)){if(!Array.isArray(out[child.tagName]))out[child.tagName]=[out[child.tagName]];out[child.tagName].push(v);}else out[child.tagName]=v;}return out;
}
function collectXMLSheets(text){
 const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw new Error('XML is malformed.');
 const out=[];
 function walk(node,path){
  const children=[...node.children];if(!children.length)return;
  const same=children.length>1&&children.every(x=>x.tagName===children[0].tagName);
  if(same){const rows=children.map(xmlValue),sheet=objectRowsSheet(path||children[0].tagName,rows);if(sheet)out.push(sheet);return;}
  children.forEach(child=>walk(child,path?path+'_'+child.tagName:child.tagName));
 }
 walk(doc.documentElement,doc.documentElement.tagName);
 if(!out.length){const row=xmlValue(doc.documentElement);const sheet=objectRowsSheet(doc.documentElement.tagName,[row]);if(sheet)out.push(sheet);}
 return out;
}
const PDFJS_WORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
function pdfLines(items){
 const groups=[];
 for(const item of items||[]){const text=String(item.str||'').trim();if(!text)continue;const y=Number(item.transform?.[5]||0);let group=groups.find(x=>Math.abs(x.y-y)<2.5);if(!group){group={y,items:[]};groups.push(group);}group.items.push({x:Number(item.transform?.[4]||0),width:Number(item.width||0),text});}
 return groups.sort((a,b)=>b.y-a.y).map(group=>{const sorted=group.items.sort((a,b)=>a.x-b.x);let cells=[],current='',right=null;for(const item of sorted){const gap=right===null?0:item.x-right;if(current&&gap>22){cells.push(current.trim());current=item.text;}else current+=(current?' ':'')+item.text;right=item.x+item.width;}if(current.trim())cells.push(current.trim());return{text:cells.join(' '),cells,y:group.y};}).filter(x=>x.text);
}
async function loadTesseract(){
 if(window.Tesseract?.createWorker)return;
 if(window.__finsysTesseractLoad)return window.__finsysTesseractLoad;
 window.__finsysTesseractLoad=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';script.async=true;script.onload=resolve;script.onerror=()=>reject(new Error('Could not load the browser OCR engine. Check your connection and retry the PDF import.'));document.head.appendChild(script);});
 return window.__finsysTesseractLoad;
}
async function extractPdfSheets(file){
 if(!window.pdfjsLib)throw new Error('PDF text extraction engine did not load. Refresh FinSys and retry.');
 pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER;
 const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
 const textRows=[],tableSheets=[],imagePages=[];let worker=null;
 try{
  for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n),content=await page.getTextContent(),lines=pdfLines(content.items);
   if(!lines.length){imagePages.push({page,number:n});continue;}
   lines.forEach((line,i)=>textRows.push([n,i+1,line.text]));
   const tabular=lines.filter(x=>x.cells.length>=2);
   if(tabular.length>=3){const width=Math.max(...tabular.map(x=>x.cells.length)),headers=Array.from({length:width},(_,i)=>tabular[0].cells[i]||'Column '+(i+1));const rows=tabular.slice(1).map(x=>Array.from({length:width},(_,i)=>x.cells[i]||''));if(rows.length)tableSheets.push({name:'Page '+n+' table',headers,rows,firstRow:1});}
  }
  if(imagePages.length){
   await loadTesseract();worker=await window.Tesseract.createWorker('eng');
   for(const item of imagePages){
    const viewport=item.page.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const context=canvas.getContext('2d');if(!context)throw new Error('Could not create a canvas for OCR on PDF page '+item.number+'.');
    const msg=document.getElementById('upload-status-msg');if(msg){msg.classList.remove('hidden');msg.textContent='Running local OCR on scanned PDF page '+item.number+' of '+pdf.numPages+'…';}
    await item.page.render({canvasContext:context,viewport}).promise;
    const result=await worker.recognize(canvas),lines=String(result.data?.text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    lines.forEach((line,i)=>textRows.push([item.number,i+1,line]));canvas.width=0;canvas.height=0;
   }
  }
 }finally{if(worker)await worker.terminate();await pdf.destroy();}
 if(!textRows.length)throw new Error('No readable text was found in this PDF, including OCR output.');
 const sheets=[{name:'PDF text',headers:['Page','Line','Text'],rows:textRows,firstRow:1},...tableSheets];
 return sheets;
}
async function prepareImport(f){
 window.lastImportStage='prepare-start';const k=ext(f.name);if(!['csv','tsv','txt','xlsx','xls','json','jsonl','xml','pdf'].includes(k))return;if(f.size>25*1024*1024)throw Error('Import exceeds 25 MB.');
 let sheets=[];
 if(['csv','tsv','txt'].includes(k)){window.lastImportStage='reading-delimited';const text=await f.text(),delimiter=k==='tsv'?'\t':undefined;sheets=[{name:k.toUpperCase(),...UniversalData.parseDelimited(text,delimiter),firstRow:2}];}
 else if(k==='json'||k==='jsonl'){
  const text=await f.text();let data;
  if(k==='jsonl')data=text.split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x));
  else data=JSON.parse(text);
  sheets=collectJSONSheets(data);if(!sheets.length)throw Error('JSON must contain one or more arrays of record objects.');
 }
 else if(k==='xml'){sheets=collectXMLSheets(await f.text());if(!sheets.length)throw Error('XML contains no record table.');}
 else if(k==='pdf'){window.lastImportStage='pdf-text-extraction';sheets=await extractPdfSheets(f);}
 else{const loaded=await WorkbookProcessor.load(f);sheets=loaded.sheets.map(s=>{if(s.duplicateHeaders.length)throw Error('Duplicate headers in worksheet '+s.name+'.');return{name:s.name,...WorkbookProcessor.rows(s.name)};});}
 window.lastImportStage='hashing';const digest=await FinanceImport.hash(f);window.lastImportStage='hashed';
 const autoType=k==='pdf'?'generic':/invoice|bill|ap\\b/i.test(f.name)?'invoice':/\\bledger\\b/i.test(f.name)?'ledger':'generic';
 FILES_STATE.pending={file:f,hash:digest,sheets,sheetIndex:0,mapping:null,type:autoType};document.getElementById('import-type').value=autoType;window.lastImportStage='rendering';renderImportPreview();window.lastImportStage='rendered';
}
function renderGenericPreview(p,s,b){
 const signature=mappingSignature(s.headers),base=UniversalData.profile(s.headers,s.rows,{title:p.file.name});
 p.tableName=p.tableName||(s.name==='CSV'||s.name==='TSV'||s.name==='TXT'||s.name==='JSON'||s.name==='JSONL'?p.file.name.replace(/\\.[^.]+$/,''):s.name);
 const saved=FILES_STATE.mappingProfiles[signature]||{};
 p.industry=p.industry||saved.__industry||base.industry;
 p.mapping=p.mapping||defaultGenericMappings(base);
 const mappings=Object.fromEntries(Object.entries(p.mapping).map(([k,v])=>[k,{...v,...(saved[k]||{})}]));
 const schema=UniversalData.applyFieldMappings(base,mappings);schema.industry=p.industry;const result=UniversalData.mapRows(s.headers,s.rows,schema,{fileName:p.file.name,fileHash:p.hash,fileSize:p.file.size,sheetName:s.name,firstRow:s.firstRow});
 const issues=UniversalData.validate(result.accepted,schema),invalidRows=new Set(issues.filter(x=>x.severity==='error').map(x=>x.row-1));result.rejected=Array.from(invalidRows).map(i=>({rowNumber:result.accepted[i]?.source?.rowNumber,reason:issues.filter(x=>x.row===i+1&&x.severity==='error').map(x=>x.field+': '+x.message).join('; '),raw:result.accepted[i]?.raw_values}));result.accepted=result.accepted.filter((_,i)=>!invalidRows.has(i));result.issues=issues;p.result=result;p.schema=schema;
 b.querySelector('#import-mapping').innerHTML='<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><label class="text-xs">Table name<input id="ud-table-name" class="m3-input w-full" value="'+esc(p.tableName)+'"></label><label class="text-xs">Industry profile<select id="ud-industry" class="m3-input w-full">'+['custom','accounting','banking','property_management','payroll','retail_inventory'].map(t=>'<option value="'+t+'" '+(schema.industry===t?'selected':'')+'>'+t.replace(/_/g,' ')+'</option>').join('')+'</select></label><p class="text-xs self-end">Detected '+schema.fields.length+' fields. All source values remain unchanged.</p></div>'+schema.fields.map(f=>'<div class="grid grid-cols-1 sm:grid-cols-6 gap-2 border rounded-lg p-2"><label class="text-xs">Source<input class="m3-input w-full" disabled value="'+esc(f.source_header)+'"></label><label class="text-xs">Internal name<input class="m3-input w-full" data-ud-name="'+esc(f.source_header)+'" value="'+esc(f.name)+'"></label><label class="text-xs">Data type<select class="m3-input w-full" data-ud-type="'+esc(f.source_header)+'">'+['string','identifier','integer','decimal','boolean','date','datetime','percentage','currency','email','phone','json','array'].map(t=>'<option '+(f.type===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label class="text-xs">Semantic concept<input class="m3-input w-full" data-ud-concept="'+esc(f.source_header)+'" value="'+esc(f.semantic_concept)+'"></label><label class="text-xs flex items-center gap-1"><input type="checkbox" data-ud-required="'+esc(f.source_header)+'" '+(f.required?'checked':'')+'> Required</label><label class="text-xs flex items-center gap-1"><input type="checkbox" data-ud-unique="'+esc(f.source_header)+'" '+(f.unique?'checked':'')+'> Unique</label></div>').join('');
 const readMappings=()=>{const out={};schema.fields.forEach(f=>{const q=sel=>b.querySelector('['+sel+'="'+CSS.escape(f.source_header)+'"]');out[f.source_header]={name:q('data-ud-name').value,type:q('data-ud-type').value,semantic_concept:q('data-ud-concept').value,label:f.label,required:q('data-ud-required').checked,nullable:!q('data-ud-required').checked,unique:q('data-ud-unique').checked};});return out;};
 b.querySelector('#ud-industry').addEventListener('change',e=>{p.mapping=readMappings();p.industry=e.target.value;renderImportPreview();});
 b.querySelector('#ud-table-name').addEventListener('change',e=>{p.tableName=e.target.value.trim()||p.tableName;});
 b.querySelectorAll('[data-ud-name],[data-ud-type],[data-ud-concept],[data-ud-required],[data-ud-unique]').forEach(el=>el.addEventListener('change',()=>{p.mapping=readMappings();renderImportPreview();}));
 p.mapping=readMappings();
 b.querySelector('#import-preview').innerHTML='<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm"><div><b>'+result.summary.total+'</b><br>Rows</div><div><b>'+result.summary.fields+'</b><br>Fields</div><div><b>'+issues.filter(x=>x.severity==='error').length+'</b><br>Errors</div><div><b>'+issues.filter(x=>x.severity==='warning').length+'</b><br>Warnings</div></div><p class="text-xs">Detected profile: <b>'+esc(schema.industry.replace(/_/g,' '))+'</b>. '+result.accepted.length+' records preserved. Type inference is advisory; values remain unchanged.</p><div class="overflow-x-auto"><table class="text-xs w-full"><thead><tr>'+s.headers.map(h=>'<th class="p-1">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+s.rows.slice(0,5).map(row=>'<tr>'+s.headers.map((h,i)=>'<td class="p-1">'+esc(row[i]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(issues.length?'<details><summary>Validation findings ('+issues.length+')</summary><ul>'+issues.slice(0,100).map(x=>'<li>Row '+x.row+', '+esc(x.field)+': '+esc(x.message)+'</li>').join('')+'</ul></details>':'<p>No schema validation findings.</p>');
 b.querySelector('#import-commit').disabled=!result.accepted.length;
}
function renderImportPreview(){
 const p=FILES_STATE.pending;if(!p)return;const b=document.getElementById('import-workspace'),s=p.sheets[p.sheetIndex];p.type=b.querySelector('#import-type').value;
 b.querySelector('#import-sheet').innerHTML=p.sheets.map((x,i)=>'<option value="'+i+'">'+esc(x.name)+'</option>').join('');b.querySelector('#import-sheet').value=String(p.sheetIndex);
 b.querySelector('#import-source').textContent=p.file.name+' · SHA-256 '+p.hash+' · '+s.rows.length+' source rows · Original retained unchanged.';
 if(p.type==='generic'){renderGenericPreview(p,s,b);return;}
 p.mapping=p.mapping||FinanceImport.suggest(s.headers);
 b.querySelector('#import-mapping').innerHTML=FinanceImport.fields.map(f=>'<label class="text-xs">'+f+'<select data-field="'+f+'" class="m3-input"><option value="">Not mapped</option>'+s.headers.map(h=>'<option value="'+esc(h)+'">'+esc(h)+'</option>').join('')+'</select></label>').join('');
 b.querySelectorAll('[data-field]').forEach(x=>{x.value=p.mapping[x.dataset.field]||'';x.addEventListener('change',()=>{p.mapping[x.dataset.field]=x.value;renderImportPreview()});});
 const r=FinanceImport.preview(s.rows,s.headers,p.mapping,p.type,{file:p.file,hash:p.hash,sheetName:s.name,firstRow:s.firstRow});p.result=r;
 b.querySelector('#import-preview').innerHTML='<p><b>'+r.accepted.length+'</b> accepted · <b>'+r.rejected.length+'</b> rejected.</p><div class="overflow-x-auto"><table class="text-xs w-full"><thead><tr><th>Source row</th><th>Invoice</th><th>Party</th><th>Date</th><th>Currency</th><th>Minor units</th></tr></thead><tbody>'+r.accepted.slice(0,10).map(x=>'<tr><td>'+x.source.rowNumber+'</td><td>'+esc(x.invoice_number)+'</td><td>'+esc(x.party_normalized)+'</td><td>'+esc(x.date)+'</td><td>'+esc(x.currency)+'</td><td>'+x.amount_minor+'</td></tr>').join('')+'</tbody></table></div>'+(r.rejected.length?'<h4>Rejected rows</h4><ul>'+r.rejected.slice(0,50).map(x=>'<li>Row '+x.rowNumber+': '+esc(x.reason)+'</li>').join('')+'</ul>':'');
 b.querySelector('#import-commit').disabled=!r.accepted.length;
 b.querySelector('#mapping-profile-status').textContent='';
}
async function commitImport(){
 const p=FILES_STATE.pending,button=document.getElementById('import-commit'),status=document.getElementById('import-result');
 if(!p?.result?.accepted?.length){status.textContent='Nothing imported: there are no accepted rows.';return;}
 button.disabled=true;button.textContent='Importing…';
 try{
   const sheet=p.sheets[p.sheetIndex],sourceKey=[p.hash,p.type,sheet.name].join('|');
   let workspace=FILES_STATE.datasets.find(x=>x.id===FILES_STATE.activeDatasetId);
   if(workspace&&workspace.sources.some(x=>x.key===sourceKey)){status.textContent='This exact file, import mode and worksheet have already been imported into this workspace.';return;}
   if(!workspace){workspace={id:'w'+Date.now(),name:'Financial data workspace',type:'shared',rows:[],ledger:[],invoices:[],tables:[],sources:[],rejected:[],count:0};FILES_STATE.datasets.push(workspace);}
   const rows=p.result.accepted.slice();
   if(p.type==='generic'){
     const table={id:'t'+Date.now(),name:sheet.name||p.file.name.replace(/\.[^.]+$/,''),source:{fileName:p.file.name,fileHash:p.hash,sheetName:sheet.name},schema:p.result.schema,records:rows,validation:p.result.issues||[],rowCount:rows.length};
     workspace.tables=workspace.tables||[];workspace.tables.push(table);workspace.rows=rows;workspace.lastTableId=table.id;
   }else{
     if(p.type==='invoice')workspace.invoices.push(...rows);else workspace.ledger.push(...rows);
     workspace.rows=rows;workspace.type=p.type;workspace.rejected.push(...p.result.rejected);
   }
   workspace.sources.push({key:sourceKey,fileName:p.file.name,hash:p.hash,sheetName:sheet.name,type:p.type,accepted:rows.length,rejected:p.result.rejected?.length||0});recordHistory('dataset_imported','Imported '+rows.length+' rows from '+p.file.name,{workspaceId:workspace.id,accepted:rows.length,rejected:p.result.rejected?.length||0,tableName:sheet.name});
   workspace.count=workspace.ledger.length+workspace.invoices.length+(workspace.tables||[]).reduce((n,t)=>n+t.rowCount,0);
   FILES_STATE.activeDatasetId=workspace.id;datasetUi();const failures=activateDataset(workspace.id);
   status.textContent='Successfully imported '+rows.length+' '+(p.type==='generic'?'dynamic records':p.type+' rows')+' into the shared workspace. Workspace total: '+workspace.count+' records across '+(workspace.tables||[]).length+' dynamic tables, '+workspace.ledger.length+' ledger and '+workspace.invoices.length+' invoice records. '+(p.result.rejected?.length||0)+' rejected. '+(failures.length?'Engine view issues: '+failures.join('; '):'Workspace refreshed.');
   const persisted=await persistClientState();if(!persisted)status.textContent+=' WARNING: browser save failed; keep this tab open and export your data before leaving.';status.dataset.imported='true';status.setAttribute('aria-live','polite');if(window.FinSysWorkspaceEngines)window.FinSysWorkspaceEngines.refresh();
 }catch(e){status.textContent='Import failed: '+(e?.message||String(e));console.error('FinSys import commit failed',e);}
 finally{button.textContent='Import accepted rows';button.disabled=!p?.result?.accepted?.length;}
}
function showWorkbook(r){const b=document.getElementById('workbook-status');b.classList.remove('hidden');b.innerHTML='<p>Workbook loaded: '+r.sheets.length+' sheets. Original unchanged.</p><ul>'+r.sheets.map(s=>'<li>'+esc(s.name)+': '+s.headers.map(esc).join(', ')+' · '+s.rowCount+' rows</li>').join('')+'</ul><p>'+r.issues.length+' structural findings.</p>'}
async function addFiles(list){
 window.lastImportStage='add-start';datasetUi();importUi();
 for(const f of list){
  FILES_STATE.items.unshift({id:'f'+FILES_STATE.nextId++,name:f.name,size:formatBytes(f.size),uploadedAt:formatDate(new Date()),updatedAt:formatDate(new Date()),uploadedBy:FILES_USER,file:f});recordHistory('file_added','Added file '+f.name,{size:f.size});await persistClientState();
  try{if(['csv','tsv','txt','xlsx','xls','json','jsonl','xml','pdf'].includes(ext(f.name))){await prepareImport(f);window.lastImportStage='prepared';}}
  catch(e){SYSTEM_STATE.importErrors.push(f.name+': '+e.message);const m=document.getElementById('upload-status-msg');m.classList.remove('hidden');m.textContent='Import preparation failed: '+e.message;const result=document.getElementById('import-result');if(result)result.textContent='Could not prepare '+f.name+': '+e.message;}
 }
 renderFilesTable();datasetUi();await persistClientState();window.lastImportStage='complete';
}
let historySequence=0;
function recordHistory(action,summary,details={}){FILES_STATE.history=FILES_STATE.history||[];FILES_STATE.history.push({id:'h'+Date.now()+'-'+(++historySequence),at:new Date().toISOString(),action,summary,details});if(FILES_STATE.history.length>500)FILES_STATE.history.splice(0,FILES_STATE.history.length-500);renderHistory();}
function renderHistory(){const list=document.getElementById('activity-history-list');if(!list)return;const events=(FILES_STATE.history||[]).slice(-10).reverse();list.innerHTML=events.length?events.map(e=>'<li class="flex flex-wrap justify-between gap-2"><span>'+esc(e.summary)+'</span><time class="text-m3-onSurfaceVariant">'+esc(new Date(e.at).toLocaleString())+'</time></li>').join(''):'<li>No activity recorded yet.</li>';}
async function persistClientState(){let workbook=null,workbookError=null;try{workbook=WorkbookProcessor.persistable?.();}catch(error){workbookError=error;}try{await FinSysStorage.save(FILES_STATE,workbook);if(workbookError)setStorageStatus('Saved files, datasets and activity. Previous workbook snapshot retained: '+workbookError.message,true);else setStorageStatus('Saved on this device · IndexedDB');return true;}catch(error){console.error('FinSys browser persistence failed',error);setStorageStatus(error.message,true);return false;}}
function setStorageStatus(message,isError=false){let el=document.getElementById('finsys-storage-status');if(!el){el=document.createElement('p');el.id='finsys-storage-status';el.setAttribute('role','status');el.className='text-xs mt-2';document.getElementById('dataset-workspace')?.appendChild(el);}if(el){el.textContent=message;el.className='text-xs mt-2 '+(isError?'text-red-700':'text-green-700');}}
async function restoreClientState(){try{const saved=await FinSysStorage.load(),existingFiles=FILES_STATE.items||[],existingDatasets=FILES_STATE.datasets||[],existingHistory=FILES_STATE.history||[];FILES_STATE.history=[...(saved.history||[]),...existingHistory.filter(x=>!(saved.history||[]).some(y=>y.id===x.id))].slice(-500);FILES_STATE.items=[...(saved.files||[]),...existingFiles.filter(x=>!(saved.files||[]).some(y=>y.id===x.id))];FILES_STATE.datasets=[...(saved.datasets||[]),...existingDatasets.filter(x=>!(saved.datasets||[]).some(y=>y.id===x.id))];FILES_STATE.mappingProfiles={...(saved.mappingProfiles||{}),...(FILES_STATE.mappingProfiles||{})};if(FILES_STATE.activeDatasetId==='sample')FILES_STATE.activeDatasetId=saved.activeDatasetId||'sample';FILES_STATE.nextId=Math.max(saved.nextId||1,FILES_STATE.nextId||1);FILES_STATE.selected=new Set();FILES_STATE.pending=null;SYSTEM_STATE.patchQueue=saved.patchQueue||SYSTEM_STATE.patchQueue||[];let workbookWarning='';if(saved.workbook){try{if(WorkbookProcessor.restore(saved.workbook))showWorkbook(WorkbookProcessor.snapshot());}catch(workbookError){workbookWarning='Workbook recovery failed; imported files, datasets, mappings and history were restored. The saved workbook snapshot was kept for export/recovery. '+(workbookError?.message||String(workbookError));console.error('FinSys workbook restore failed independently',workbookError);}}const active=FILES_STATE.datasets.find(d=>d.id===FILES_STATE.activeDatasetId);SYSTEM_STATE.ledger=active?(active.ledger||[]).slice():[];SYSTEM_STATE.invoices=active?(active.invoices||[]).slice():[];SYSTEM_STATE.datasets=active?(active.tables||[]):[];const recordWarning=saved.invalidCount?'Some malformed saved records were quarantined from engine loading ('+saved.invalidCount+' invalid file/dataset/history records). The rest of your browser data was restored. Check the last-good recovery snapshot before clearing storage.':'';setStorageStatus(workbookWarning||recordWarning||(saved.savedAt?'Restored saved browser data · last saved '+new Date(saved.savedAt).toLocaleString():'Browser storage ready · data will be saved on this device'),!!(workbookWarning||recordWarning));}catch(error){setStorageStatus(error.message,true);console.error('FinSys browser restore failed',error);}}
async function initFileManager(){
 datasetUi();importUi();setStorageStatus('Restoring local browser data…');document.getElementById('files-upload-btn').disabled=true;document.getElementById('dataset-select').disabled=true;
 const input=document.getElementById('files-input');document.getElementById('files-upload-btn').addEventListener('click',()=>input.click());input.addEventListener('change',()=>{const chosen=[...input.files];window.lastImportPromise=addFiles(chosen).finally(()=>{input.value='';});});document.getElementById('files-download-all').addEventListener('click',downloadFiles);document.getElementById('files-select-all').addEventListener('change',e=>{FILES_STATE.selected=e.target.checked?new Set(FILES_STATE.items.map(i=>i.id)):new Set();renderFilesTable()});const b=document.getElementById('files-table-body');b.addEventListener('change',e=>{if(e.target.dataset.role!=='row-check')return;const id=e.target.closest('tr').dataset.id;e.target.checked?FILES_STATE.selected.add(id):FILES_STATE.selected.delete(id);syncSelectionUi()});b.addEventListener('click',e=>{if(e.target.dataset.delete)deleteFile(e.target.dataset.delete)});datasetUi();importUi();document.getElementById('dataset-select').disabled=true;if(window.FinSysWorkspaceEngines)window.FinSysWorkspaceEngines.refresh();document.getElementById('workbook-apply').addEventListener('click',()=>{try{const r=WorkbookProcessor.setCell(document.getElementById('workbook-sheet').value,document.getElementById('workbook-cell').value,document.getElementById('workbook-value').value);document.getElementById('workbook-edit-status').textContent='Staged '+r.sheet+'!'+r.cell+'. Original unchanged.';showWorkbook(WorkbookProcessor.snapshot());recordHistory('workbook_edit_staged','Staged workbook edit '+r.sheet+'!'+r.cell,{sheet:r.sheet,cell:r.cell});persistClientState()}catch(e){document.getElementById('workbook-edit-status').textContent=e.message}});document.getElementById('workbook-download').addEventListener('click',()=>{try{document.getElementById('workbook-edit-status').textContent='Created '+WorkbookProcessor.download()}catch(e){document.getElementById('workbook-edit-status').textContent=e.message}});renderFilesTable();await restoreClientState();datasetUi();importUi();document.getElementById('files-upload-btn').disabled=false;document.getElementById('dataset-select').disabled=false;if(window.FinSysWorkspaceEngines)window.FinSysWorkspaceEngines.refresh();renderFilesTable();
}
window.FILES_STATE=FILES_STATE;window.addFiles=addFiles;window.persistClientState=persistClientState;

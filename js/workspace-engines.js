/* Shared-workspace adapters for individual FinSys engines.
 * Reads imported dynamic tables without rewriting raw_values or source provenance.
 */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const panels=['matcher','resolver','duplicates','calculator','gapfinder'];
const $=id=>document.getElementById(id);
function workspaces(){return(window.FILES_STATE?.datasets||[]).filter(d=>(d.tables||[]).length);}
function tables(){return workspaces().flatMap(d=>(d.tables||[]).map(t=>({dataset:d,table:t}))); }
function fieldOptions(t,concepts){return (t?.schema?.fields||[]).filter(f=>!concepts||concepts.includes(f.semantic_concept)||concepts.includes(f.name));}
function options(items,selected){return items.map((x,i)=>'<option value="'+i+'" '+(String(i)===String(selected)?'selected':'')+'>'+esc(x.label)+'</option>').join('');}
function panelHTML(id){return '<section class="m-4 p-5 rounded-2xl border border-m3-outline bg-m3-surface space-y-4" data-workspace-engine="'+id+'"><div><h3 class="text-lg font-medium">Universal workspace data</h3><p class="text-sm text-m3-onSurfaceVariant">Select imported tables and map the fields this engine should use. Original source values are read-only and remain unchanged.</p></div><div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-sm">Dataset / table<select data-role="table" class="m3-input w-full"></select></label><label class="text-sm" data-role="second-wrap">Compare against<select data-role="second" class="m3-input w-full"></select></label></div><div data-role="mapping" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"></div><div data-role="matcher-settings" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs">Amount tolerance (source units)<input data-match-tolerance type="number" min="0" step="any" value="0" class="m3-input w-full"></label><label class="text-xs">Date window (days)<input data-date-window type="number" min="0" step="1" value="0" class="m3-input w-full"></label></div><div data-role="resolver-settings" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs">Minimum similarity (0.50–1.00)<input data-resolver-threshold type="number" min="0.5" max="1" step="0.05" value="0.70" class="m3-input w-full"></label><p class="text-xs text-m3-onSurfaceVariant self-end">Ranked candidates only. No automatic merge or source edits.</p></div><div data-role="duplicate-settings" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs">Near-duplicate similarity (0.70–1.00)<input data-duplicate-threshold type="number" min="0.7" max="1" step="0.05" value="0.85" class="m3-input w-full"></label><p class="text-xs text-m3-onSurfaceVariant self-end">Near matches are candidate pairs only; review before any cleanup.</p></div><div class="flex flex-wrap gap-2"><button data-role="run" class="bg-m3-primary text-m3-onPrimary rounded-full px-5 py-2 text-sm">Run with selected workspace data</button><button data-role="export" class="border rounded-full px-5 py-2 text-sm">Export results CSV</button></div><p data-role="status" class="text-sm" role="status">No dynamic dataset selected.</p><div data-role="results" class="overflow-x-auto text-sm"></div></section>'; }
function normalizeEntity(value){return String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');}
function editDistance(a,b){if(a.length>b.length)[a,b]=[b,a];let previous=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const current=[i];for(let j=1;j<=b.length;j++)current[j]=Math.min(current[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));previous=current;}return previous[b.length];}
function entitySimilarity(a,b){if(!a||!b)return 0;if(a===b)return 1;const edit=1-editDistance(a,b)/Math.max(a.length,b.length),at=a.split(' '),bt=b.split(' '),as=new Set(at),bs=new Set(bt),intersection=[...as].filter(x=>bs.has(x)).length,union=new Set([...as,...bs]).size,token=union?intersection/union:0,partial=at.some(x=>x.length>=3&&bt.some(y=>y.length>=3&&(x.startsWith(y)||y.startsWith(x))));return Math.min(1,Math.max(edit,token*0.92,partial?0.78:0));}
function fieldSelect(t,key,concepts,optional){const fs=fieldOptions(t,concepts);return '<label class="text-xs">'+key+'<select data-field="'+key+'" class="m3-input w-full"><option value="">'+(optional?'Not mapped':'Select field')+'</option>'+fs.map(f=>'<option value="'+esc(f.name)+'">'+esc(f.label)+' · '+esc(f.semantic_concept)+' ('+esc(f.type)+')</option>').join('')+'</select></label>';}
function initPanel(id){
 const host=document.querySelector('sl-tab-panel[name="'+id+'"]');if(!host)return;
 if(!host.querySelector('[data-workspace-engine]'))host.firstElementChild?.prepend(document.createRange().createContextualFragment(panelHTML(id)));
 const root=host.querySelector('[data-workspace-engine]'),tableSel=root.querySelector('[data-role=table]'),second=root.querySelector('[data-role=second]'),secondWrap=root.querySelector('[data-role=second-wrap]');
 const render=()=>{const all=tables(),selectedTable=tableSel.value||'0',selectedSecond=second.value||String(Math.min(1,all.length-1));tableSel.innerHTML=options(all.map(x=>({label:x.dataset.name+' / '+x.table.name+' ('+x.table.rowCount+' rows)'})),selectedTable);second.innerHTML=options(all.map(x=>({label:x.dataset.name+' / '+x.table.name})),selectedSecond);secondWrap.hidden=id!=='matcher';root.querySelector('[data-role=matcher-settings]').hidden=id!=='matcher';root.querySelector('[data-role=resolver-settings]').hidden=id!=='resolver';root.querySelector('[data-role=duplicate-settings]').hidden=id!=='duplicates';const t=all[Number(tableSel.value)]?.table;let fields='';
 if(id==='matcher')fields=fieldSelect(t,'match key',null,false)+fieldSelect(all[Number(second.value)]?.table,'compare key',null,false)+fieldSelect(t,'amount',null,true)+fieldSelect(all[Number(second.value)]?.table,'compare amount',null,true)+fieldSelect(t,'date',null,true)+fieldSelect(all[Number(second.value)]?.table,'compare date',null,true)+fieldSelect(t,'currency',null,true)+fieldSelect(all[Number(second.value)]?.table,'compare currency',null,true)+fieldSelect(t,'party filter',['person_name','vendor_id','customer_id','property_id','email'],true);
 if(id==='calculator')fields=fieldSelect(t,'amount',['transaction_amount','gross_amount','net_amount','debit_amount','credit_amount','salary_amount','fee_amount','tax_amount'],false)+fieldSelect(t,'group by',null,true)+fieldSelect(t,'currency',['currency'],true);
 if(id==='duplicates')fields=fieldSelect(t,'duplicate key',null,false)+fieldSelect(t,'secondary field',null,true);
 if(id==='resolver')fields=fieldSelect(t,'entity field',['person_name','employee_name','vendor_name','customer_name','property_name','email','phone','vendor_id','customer_id','property_id'],false);
 if(id==='gapfinder')fields=fieldSelect(t,'amount',['transaction_amount','gross_amount','net_amount','debit_amount','credit_amount','salary_amount'],false);
 root.querySelector('[data-role=mapping]').innerHTML=fields;
 };
 const run=()=>{const all=tables(),entry=all[Number(tableSel.value)],t=entry?.table,get=k=>root.querySelector('[data-field="'+k+'"]')?.value;
 if(!t||!(t.records||[]).length){root.querySelector('[data-role=status]').textContent='No imported records available. Import a structured dataset first.';root.querySelector('[data-role=results]').innerHTML='';return;}
 let records=[...(t.records||[])];if(id==='matcher'){const pf=get('party filter'),query=String($('match-input-filter')?.value||'').trim().toLocaleLowerCase();if(pf&&query)records=records.filter(r=>String(r.values?.[pf]??'').toLocaleLowerCase().includes(query));}
 let result=[],summary='';
 const val=(r,k)=>r.values?.[k]??'';
 if(id==='calculator'){const f=get('amount'),g=get('group by'),cf=get('currency'),op=$('calc-op')?.value||'sum',currency=$('calc-curr')?.value.trim().toUpperCase()||'';if(!f){summary='Choose an amount field.';}else{const selected=records.filter(r=>!cf||!currency||String(val(r,cf)||'').trim().toUpperCase()===currency),numeric=selected.map(r=>({r,n:Number(String(val(r,f)).replace(/,/g,''))})).filter(x=>Number.isFinite(x.n)&&val(x.r,f)!=='');if(op==='count'){result=[{Group:'All selected records',Records:numeric.length,Sum:numeric.length,SourceFiles:[...new Set(numeric.map(x=>x.r.source?.fileName).filter(Boolean))].join('; '),SourceRows:numeric.map(x=>x.r.source?.rowNumber??'').join('; ')}];}else if(!numeric.length){summary='No numeric records match the selected amount and currency fields.';}else{const groups=new Map();for(const x of numeric){const key=g?String(val(x.r,g)||'(blank)'):'Total';const entry=groups.get(key)||{sum:0,count:0,records:[]};entry.sum+=x.n;entry.count++;entry.records.push(x.r);groups.set(key,entry);}result=[...groups].map(([k,v])=>({Group:k,Records:v.count,Sum:op==='average'?v.sum/v.count:v.sum,SourceFiles:[...new Set(v.records.map(r=>r.source?.fileName).filter(Boolean))].join('; '),SourceRows:v.records.map(r=>r.source?.rowNumber??'').join('; ')}));}summary='Calculated '+numeric.length+' numeric records using '+op+'. Values remain in source units; currency filtering is applied only when a currency field is mapped. No currency conversion or implicit decimal scaling is applied.';}}
 if(id==='duplicates'){
  const f=get('duplicate key'),s=get('secondary field'),threshold=Number(root.querySelector('[data-duplicate-threshold]')?.value||0.85);
  if(!f)summary='Choose a duplicate key field.';
  else if(!Number.isFinite(threshold)||threshold<0.7||threshold>1)summary='Near-duplicate similarity must be between 0.70 and 1.00.';
  else{
   const normalize=v=>String(v??'').normalize('NFKC').trim().toLocaleLowerCase(),groups=new Map();
   records.forEach(r=>{const primary=normalize(val(r,f)),secondary=s?normalize(val(r,s)):null;if(!primary&&(!s||!secondary))return;const key=JSON.stringify(s?[primary,secondary]:[primary]);groups.set(key,[...(groups.get(key)||[]),r]);});
   const duplicateGroups=[...groups.entries()].filter(([,g])=>g.length>1);
   const exactRows=duplicateGroups.flatMap(([key,g],groupIndex)=>g.map(r=>({Record:r.record_id,CandidateRecord:'',DuplicateType:'Exact duplicate',DuplicateGroup:'DUP-'+String(groupIndex+1).padStart(4,'0'),KeyValue:val(r,f),CandidateKeyValue:'',SecondaryValue:s?val(r,s):'',Similarity:'100.0%',SourceFile:r.source?.fileName||'',Sheet:r.source?.sheetName||'',SourceRow:r.source?.rowNumber??'',CandidateSourceFile:'',CandidateSheet:'',CandidateSourceRow:'',Review:'Exact normalized key'})));
   const indexed=records.map((r,index)=>({r,index,primary:normalize(val(r,f)),secondary:s?normalize(val(r,s)):'',composite:s?(normalize(val(r,f))+' '+normalize(val(r,s))):normalize(val(r,f))}));
   const buckets=new Map(),pairs=new Set();let capped=false;
   for(const item of indexed){if(!item.composite)continue;const grams=new Set();for(let i=0;i<item.composite.length-1;i++)grams.add(item.composite.slice(i,i+2));if(!grams.size)grams.add(item.composite);for(const gram of grams){const bucket=buckets.get(gram)||[];for(const prior of bucket){if(pairs.size>=200000){capped=true;break;}pairs.add(prior+':'+item.index);}bucket.push(item.index);buckets.set(gram,bucket);}if(capped)break;}
   const nearRows=[];for(const pair of pairs){if(nearRows.length>=1000){capped=true;break;}const [aIndex,bIndex]=pair.split(':').map(Number),a=indexed[aIndex],b=indexed[bIndex];if(!a?.composite||!b?.composite||a.composite===b.composite)continue;const score=entitySimilarity(a.composite,b.composite);if(score<threshold)continue;nearRows.push({Record:a.r.record_id,CandidateRecord:b.r.record_id,DuplicateType:'Near duplicate candidate',DuplicateGroup:'NEAR-'+String(nearRows.length+1).padStart(4,'0'),KeyValue:val(a.r,f),CandidateKeyValue:val(b.r,f),SecondaryValue:s?val(a.r,s):'',Similarity:(score*100).toFixed(1)+'%',SourceFile:a.r.source?.fileName||'',Sheet:a.r.source?.sheetName||'',SourceRow:a.r.source?.rowNumber??'',CandidateSourceFile:b.r.source?.fileName||'',CandidateSheet:b.r.source?.sheetName||'',CandidateSourceRow:b.r.source?.rowNumber??'',Review:'Manual review required — no merge performed'});}
   result=exactRows.concat(nearRows);
   summary=exactRows.length+' records belong to '+duplicateGroups.length+' exact duplicate groups; '+nearRows.length+' near-duplicate candidate pairs at or above '+(threshold*100).toFixed(0)+'% similarity. Near candidates are heuristic suggestions only, not proof of identity. '+(capped?'Candidate comparison was capped to protect browser responsiveness. ':'')+'No source records were changed or merged.';
  }
 }
 if(id==='resolver'){const f=get('entity field'),q=normalizeEntity($('resolver-q')?.value||''),threshold=Number(root.querySelector('[data-resolver-threshold]')?.value||0.7);if(!f)summary='Choose an entity field.';else if(!q)summary='Enter an entity query to find exact and similar candidates.';else if(!Number.isFinite(threshold)||threshold<0.5||threshold>1)summary='Minimum similarity must be between 0.50 and 1.00.';else{result=records.map(r=>{const value=String(val(r,f)||''),normalized=normalizeEntity(value),score=entitySimilarity(q,normalized);return{Value:value,Similarity:(score*100).toFixed(1)+'%',MatchType:normalized===q?'Exact normalized match':'Fuzzy candidate',Record:r.record_id,SourceFile:r.source?.fileName||'',Sheet:r.source?.sheetName||'',SourceRow:r.source?.rowNumber??'',Review:'Manual review required — no merge performed',_score:score};}).filter(x=>x._score>=threshold).sort((a,b)=>b._score-a._score||String(a.Value).localeCompare(String(b.Value))).map(({_score,...row})=>row);summary=result.length+' candidate matches at or above '+(threshold*100).toFixed(0)+'% similarity. Scores rank possible identity matches; they are not proof of identity. No source records were changed or merged.';}}
 if(id==='gapfinder'){const f=get('amount'),target=Number(($('gap-target')?.value||'').replace(/,/g,'')),tol=Math.max(0,Number(($('gap-tol')?.value||'0').replace(/,/g,''))),maxItems=Math.max(1,Math.min(8,Number($('gap-maxk')?.value)||4)),maxSolutions=Math.max(1,Math.min(100,Number($('gap-maxsols')?.value)||10));if(!f||!Number.isFinite(target)||target<=0||!Number.isFinite(tol))summary='Choose an amount field and enter a positive target and valid tolerance in source units.';else{const candidates=records.map(r=>({r,n:Number(String(val(r,f)).replace(/,/g,''))})).filter(x=>Number.isFinite(x.n)&&x.n>0).slice(0,100),found=[];function walk(i,sum,path){if(found.length>=maxSolutions||path.length>maxItems)return;if(path.length&&Math.abs(sum-target)<=tol){found.push(path);return;}for(let j=i;j<candidates.length;j++)walk(j+1,sum+candidates[j].n,[...path,candidates[j]]);}walk(0,0,[]);result=found.map(g=>({Records:g.map(x=>x.r.record_id).join(' + '),Sum:g.reduce((n,x)=>n+x.n,0)}));summary=result.length+' bounded subset matches found among at most 100 records (max '+maxItems+' per match; tolerance '+tol+' source units).';}}
 if(id==='matcher'){
  const f=get('match key'),f2=get('compare key'),a=get('amount'),af=get('compare amount'),df=get('date'),df2=get('compare date'),cf=get('currency'),cf2=get('compare currency'),t2=all[Number(second.value)]?.table;
  if(!t2||!f||!f2)summary='Choose a match-key field for each table.';
  else if(t2===t)summary='Choose two different tables to reconcile.';
  else {
   const keyOf=v=>String(v??'').normalize('NFKC').trim().toLocaleLowerCase();
   const countKeys=list=>{const m=new Map();list.forEach(r=>{const k=keyOf(val(r,f2));if(k)m.set(k,(m.get(k)||0)+1);});return m;};
   const compareRecords=t2.records||[],rightCounts=countKeys(compareRecords),leftCounts=new Map();
   records.forEach(r=>{const k=keyOf(val(r,f));if(k)leftCounts.set(k,(leftCounts.get(k)||0)+1);});
   const index=new Map();compareRecords.forEach(r=>{const k=keyOf(val(r,f2));if(k)index.set(k,[...(index.get(k)||[]),r]);});
   const tolerance=Number(root.querySelector('[data-match-tolerance]').value||0),dateWindow=Number(root.querySelector('[data-date-window]').value||0);
   if(!Number.isFinite(tolerance)||tolerance<0||!Number.isInteger(dateWindow)||dateWindow<0)summary='Amount tolerance and date window must be non-negative valid numbers.';
   else {
    const used=new Set();
    result=records.map(r=>{
     const key=keyOf(val(r,f)),candidates=index.get(key)||[],base={Record:r.record_id,SourceFile:r.source?.fileName||'',Sheet:r.source?.sheetName||'',SourceRow:r.source?.rowNumber??'',Match:'',CompareFile:'',CompareSheet:'',CompareRow:'',Amount:null,CompareAmount:null,AmountDifference:null,Status:''};
     if(!key){base.Status='Missing source key';return base;}
     if((leftCounts.get(key)||0)>1){base.Status='Ambiguous source key: repeated in source table';return base;}
     if(!candidates.length){base.Status='Unmatched: no comparison key';return base;}
     if(candidates.length>1||(rightCounts.get(key)||0)>1){base.Status='Ambiguous comparison key: multiple candidates';return base;}
     const hit=candidates[0];base.Match=hit.record_id;base.CompareFile=hit.source?.fileName||'';base.CompareSheet=hit.source?.sheetName||'';base.CompareRow=hit.source?.rowNumber??'';
     if(used.has(hit)){base.Status='Unmatched: comparison record already consumed';return base;}
     if(cf&&cf2){const lc=String(val(r,cf)||'').trim().toUpperCase(),rc=String(val(hit,cf2)||'').trim().toUpperCase();if(lc&&rc&&lc!==rc){base.Status='Rejected: currency mismatch';return base;}}
     if(a&&af){const lv=Number(String(val(r,a)).replace(/,/g,'')),rv=Number(String(val(hit,af)).replace(/,/g,''));base.Amount=Number.isFinite(lv)?lv:null;base.CompareAmount=Number.isFinite(rv)?rv:null;if(!Number.isFinite(lv)||!Number.isFinite(rv)){base.Status='Rejected: invalid mapped amount';return base;}base.AmountDifference=lv-rv;if(Math.abs(lv-rv)>tolerance){base.Status='Rejected: amount outside tolerance';return base;}}
     if(df&&df2){const ld=Date.parse(val(r,df)),rd=Date.parse(val(hit,df2));if(!Number.isFinite(ld)||!Number.isFinite(rd)){base.Status='Rejected: invalid mapped date';return base;}const days=Math.abs(ld-rd)/86400000;if(days>dateWindow){base.Status='Rejected: date outside window';return base;}}
     used.add(hit);base.Status='Matched: unique key and mapped constraints satisfied';return base;
    });
    const matched=result.filter(x=>x.Status.startsWith('Matched:')).length,ambiguous=result.filter(x=>x.Status.startsWith('Ambiguous')).length;
    summary=matched+' matched · '+(result.length-matched)+' exceptions · '+ambiguous+' ambiguous. Exact normalized keys only; comparison records are consumed at most once. Amount/date checks run only when both corresponding fields are mapped. Currency checks run only when both currency fields are mapped. Original records and raw source values are unchanged.';
   }
  }
 }
 root.dataset.results=JSON.stringify(result);root.querySelector('[data-role=status]').textContent=summary+(result.length?' · '+result.length+' result rows':'');root.querySelector('[data-role=results]').innerHTML=result.length?'<table class="w-full text-xs border-collapse"><thead><tr>'+Object.keys(result[0]).map(k=>'<th class="text-left p-2 border">'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+result.map(row=>'<tr>'+Object.values(row).map(v=>'<td class="p-2 border">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':(summary||'No results.');};
 root._runWorkspaceEngine=run;
 if(!root.dataset.bound){tableSel.addEventListener('change',render);second.addEventListener('change',render);root.querySelector('[data-role=run]').addEventListener('click',run);root.querySelector('[data-role=export]').addEventListener('click',()=>{const rows=JSON.parse(root.dataset.results||'[]');if(!rows.length){root.querySelector('[data-role=status]').textContent='Nothing to export: run an engine with results first.';return;}const keys=Object.keys(rows[0]),csv=[keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\n'),blob=new Blob([csv],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='finsys-'+id+'-results.csv';a.click();URL.revokeObjectURL(url);});root.dataset.bound='true';}render();
}
function init(){panels.forEach(initPanel);if(!tables().length)document.querySelectorAll('[data-workspace-engine]').forEach(p=>{p.querySelector('[data-role=status]').textContent='Import structured data in File Manager to make it available here.';});}
window.addEventListener('DOMContentLoaded',()=>{init();document.getElementById('main-tab-group')?.addEventListener('sl-tab-show',()=>setTimeout(init,0));});
function runOriginal(id){
 const root=document.querySelector('[data-workspace-engine="'+id+'"]');
 if(!root||typeof root._runWorkspaceEngine!=='function')return false;
 const available=tables(),selected=root.querySelector('[data-role=table]')?.value||'0';
 if(!(available[Number(selected)]?.table.records||[]).length)return false;
 if(id==='matcher'){
  const tol=Number(($('match-input-tol')?.value||'0').replace(/,/g,'')),days=Number($('match-input-window')?.value||0);
  if(Number.isFinite(tol)&&tol>=0)root.querySelector('[data-match-tolerance]').value=String(tol);
  if(Number.isInteger(days)&&days>=0)root.querySelector('[data-date-window]').value=String(days);
 }
 root._runWorkspaceEngine();
 const status=root.querySelector('[data-role=status]')?.textContent||'';
 const results=root.querySelector('[data-role=results]');
 const targets={matcher:'out-matcher-results',resolver:'out-resolver-results',duplicates:'out-dup-results',calculator:'out-calc-results',gapfinder:'out-gap-results'};
 const target=$(targets[id]);if(target){target.innerHTML=results?.innerHTML||'';if(!results?.innerHTML)target.textContent=status;}
 return true;
}
window.FinSysWorkspaceEngines={refresh:init,tables,runOriginal};
})();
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
function panelHTML(id){return '<section class="m-4 p-5 rounded-2xl border border-m3-outline bg-m3-surface space-y-4" data-workspace-engine="'+id+'"><div><h3 class="text-lg font-medium">Universal workspace data</h3><p class="text-sm text-m3-onSurfaceVariant">Select imported tables and map the fields this engine should use. Original source values are read-only and remain unchanged.</p></div><div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-sm">Dataset / table<select data-role="table" class="m3-input w-full"></select></label><label class="text-sm" data-role="second-wrap">Compare against<select data-role="second" class="m3-input w-full"></select></label></div><div data-role="mapping" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"></div><div data-role="matcher-settings" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs">Amount tolerance (source units)<input data-match-tolerance type="number" min="0" step="any" value="0" class="m3-input w-full"></label><label class="text-xs">Date window (days)<input data-date-window type="number" min="0" step="1" value="0" class="m3-input w-full"></label></div><div data-role="split-settings" class="flex flex-wrap items-center gap-3 border rounded-xl p-3"><label class="flex items-center gap-2 text-xs"><input data-split-enabled type="checkbox">Suggest split / combined / many-to-many matches</label><label class="text-xs">Maximum rows per suggestion<input data-split-max-items type="number" min="2" max="4" step="1" value="4" class="m3-input w-20"></label><span class="text-xs text-m3-onSurfaceVariant">Review-only suggestions; never auto-match or consume records.</span></div><div data-role="resolver-settings" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs">Minimum similarity (0.50–1.00)<input data-resolver-threshold type="number" min="0.5" max="1" step="0.05" value="0.70" class="m3-input w-full"></label><p class="text-xs text-m3-onSurfaceVariant self-end">Ranked candidates only. No automatic merge or source edits.</p></div><div data-role="duplicate-settings" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs">Near-duplicate similarity (0.70–1.00)<input data-duplicate-threshold type="number" min="0.7" max="1" step="0.05" value="0.85" class="m3-input w-full"></label><p class="text-xs text-m3-onSurfaceVariant self-end">Near matches are candidate pairs only; review before any cleanup.</p></div><div class="flex flex-wrap gap-2"><button data-role="run" class="bg-m3-primary text-m3-onPrimary rounded-full px-5 py-2 text-sm">Run with selected workspace data</button><button data-role="export" class="border rounded-full px-5 py-2 text-sm">Export results CSV</button></div><p data-role="status" class="text-sm" role="status">No dynamic dataset selected.</p><div data-role="results" class="overflow-x-auto text-sm"></div></section>'; }
function currencyScale(code){const c=String(code||'').trim().toUpperCase();if(['BHD','IQD','JOD','KWD','LYD','OMR','TND'].includes(c))return 3;if(['BIF','CLP','DJF','GNF','ISK','JPY','KMF','KRW','PYG','RWF','UGX','UYI','VND','VUV','XAF','XOF','XPF'].includes(c))return 0;return 2;}
function toMinorUnits(value,scale){const raw=String(value??'').trim().replace(/,/g,'');if(!raw)return null;const match=raw.match(/^([+-]?)(\d*)(?:\.(\d*))?$/);if(!match||(!match[2]&&!match[3]))return null;const fraction=match[3]||'';if(fraction.length>scale&&/[1-9]/.test(fraction.slice(scale)))return null;const factor=10n**BigInt(scale),whole=BigInt(match[2]||'0'),decimal=fraction.slice(0,scale).padEnd(scale,'0');const minor=whole*factor+BigInt(decimal||'0');return match[1]==='-'?-minor:minor;}
function rateToScaled(value){const raw=String(value??'').trim().replace(/,/g,'');const m=raw.match(/^(\d+)(?:\.(\d{1,8}))?$/);if(!m)return null;const n=BigInt(m[1])*100000000n+BigInt((m[2]||'').padEnd(8,'0')||'0');return n>0n?n:null;}
function roundRatio(n,d){const negative=n<0n,absolute=negative?-n:n,q=absolute/d,r=absolute%d,out=q+(r*2n>=d?1n:0n);return negative?-out:out;}
function convertMinorUnits(amount,sourceScale,targetScale,rate){return roundRatio(amount*rate*(10n**BigInt(targetScale)),(10n**BigInt(sourceScale))*100000000n);}
function formatMinorUnits(value,scale){const negative=value<0n,absolute=negative?-value:value,factor=10n**BigInt(scale),whole=String(absolute/factor);if(!scale)return(negative?'-':'')+whole;return(negative?'-':'')+whole+'.'+String(absolute%factor).padStart(scale,'0');}
function findSubset(target,candidates,tolerance,maxItems){const distance=n=>n>=0n?n:-n,sorted=[...candidates].sort((a,b)=>{const da=distance(a.minor-target),db=distance(b.minor-target);return da<db?-1:da>db?1:0;});let nodes=0,found=null;function visit(start,sum,chosen){if(chosen.length>=2){const diff=distance(sum-target);if(diff<=tolerance){found={items:chosen.slice(),sum,diff};return true;}}if(chosen.length>=maxItems||nodes>=40000)return false;for(let i=start;i<sorted.length;i++){nodes++;if(visit(i+1,sum+sorted[i].minor,[...chosen,sorted[i]]))return true;if(nodes>=40000)break;}return false;}visit(0,0n,[]);return found;}
function normalizeEntity(value){return String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');}
function editDistance(a,b){if(a.length>b.length)[a,b]=[b,a];let previous=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const current=[i];for(let j=1;j<=b.length;j++)current[j]=Math.min(current[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));previous=current;}return previous[b.length];}
function entitySimilarity(a,b){if(!a||!b)return 0;if(a===b)return 1;const edit=1-editDistance(a,b)/Math.max(a.length,b.length),at=a.split(' '),bt=b.split(' '),as=new Set(at),bs=new Set(bt),intersection=[...as].filter(x=>bs.has(x)).length,union=new Set([...as,...bs]).size,token=union?intersection/union:0,partial=at.some(x=>x.length>=3&&bt.some(y=>y.length>=3&&(x.startsWith(y)||y.startsWith(x))));return Math.min(1,Math.max(edit,token*0.92,partial?0.78:0));}
function fieldSelect(t,key,concepts,optional){const fs=fieldOptions(t,concepts);return '<label class="text-xs">'+key+'<select data-field="'+key+'" class="m3-input w-full"><option value="">'+(optional?'Not mapped':'Select field')+'</option>'+fs.map(f=>'<option value="'+esc(f.name)+'">'+esc(f.label)+' · '+esc(f.semantic_concept)+' ('+esc(f.type)+')</option>').join('')+'</select></label>';}
function initPanel(id){
 const host=document.querySelector('sl-tab-panel[name="'+id+'"]');if(!host)return;
 if(!host.querySelector('[data-workspace-engine]'))host.firstElementChild?.prepend(document.createRange().createContextualFragment(panelHTML(id)));
 const root=host.querySelector('[data-workspace-engine]'),tableSel=root.querySelector('[data-role=table]'),second=root.querySelector('[data-role=second]'),secondWrap=root.querySelector('[data-role=second-wrap]');
 const render=()=>{const all=tables(),selectedTable=tableSel.value||'0',selectedSecond=second.value||String(Math.min(1,all.length-1));tableSel.innerHTML=options(all.map(x=>({label:x.dataset.name+' / '+x.table.name+' ('+x.table.rowCount+' rows)'})),selectedTable);second.innerHTML=options(all.map(x=>({label:x.dataset.name+' / '+x.table.name})),selectedSecond);secondWrap.hidden=id!=='matcher';root.querySelector('[data-role=matcher-settings]').hidden=id!=='matcher';root.querySelector('[data-role=split-settings]').hidden=id!=='matcher';root.querySelector('[data-role=resolver-settings]').hidden=id!=='resolver';root.querySelector('[data-role=duplicate-settings]').hidden=id!=='duplicates';const t=all[Number(tableSel.value)]?.table;let fields='';
 if(id==='matcher')fields=fieldSelect(t,'match key',null,false)+fieldSelect(all[Number(second.value)]?.table,'compare key',null,false)+fieldSelect(t,'amount',null,true)+fieldSelect(all[Number(second.value)]?.table,'compare amount',null,true)+fieldSelect(t,'date',null,true)+fieldSelect(all[Number(second.value)]?.table,'compare date',null,true)+fieldSelect(t,'currency',null,true)+fieldSelect(all[Number(second.value)]?.table,'compare currency',null,true)+fieldSelect(t,'party filter',['person_name','vendor_id','customer_id','property_id','email'],true);
 if(id==='calculator')fields=fieldSelect(t,'amount',['transaction_amount','gross_amount','net_amount','debit_amount','credit_amount','salary_amount','fee_amount','tax_amount'],false)+fieldSelect(t,'group by',null,true)+fieldSelect(t,'currency',['currency','currency_code'],true);
 if(id==='duplicates')fields=fieldSelect(t,'duplicate key',null,false)+fieldSelect(t,'secondary field',null,true);
 if(id==='resolver')fields=fieldSelect(t,'entity field',['person_name','employee_name','vendor_name','customer_name','property_name','email','phone','vendor_id','customer_id','property_id'],false);
 if(id==='gapfinder')fields=fieldSelect(t,'amount',['transaction_amount','gross_amount','net_amount','debit_amount','credit_amount','salary_amount'],false)+fieldSelect(t,'currency',null,true);
 root.querySelector('[data-role=mapping]').innerHTML=fields;
 };
 const run=()=>{const all=tables(),entry=all[Number(tableSel.value)],t=entry?.table,get=k=>root.querySelector('[data-field="'+k+'"]')?.value;
 if(!t||!(t.records||[]).length){root.querySelector('[data-role=status]').textContent='No imported records available. Import a structured dataset first.';root.querySelector('[data-role=results]').innerHTML='';return;}
 let records=[...(t.records||[])];if(id==='matcher'){const pf=get('party filter'),query=String($('match-input-filter')?.value||'').trim().toLocaleLowerCase();if(pf&&query)records=records.filter(r=>String(r.values?.[pf]??'').toLocaleLowerCase().includes(query));}
 let result=[],summary='';
 const val=(r,k)=>r.values?.[k]??'';
 if(id==='calculator'){
 const f=get('amount'),g=get('group by'),cf=get('currency'),op=$('calc-op')?.value||'sum',requestedSource=String($('calc-curr')?.value||'').trim().toUpperCase();
 if(!f){summary='Choose an amount field.';}
 else if(op==='convert'){
  const currencies=cf?[...new Set(records.map(r=>String(val(r,cf)||'').trim().toUpperCase()).filter(Boolean))]:[];
  const sourceCurrency=requestedSource||(currencies.length===1?currencies[0]:''),targetCurrency=String($('calc-target-currency')?.value||'').trim().toUpperCase(),rateRaw=String($('calc-fx-rate')?.value||'').trim(),rate=rateToScaled(rateRaw),asOf=String($('calc-fx-date')?.value||'').trim(),rateSource=String($('calc-fx-source')?.value||'').trim();
  if(!sourceCurrency||!targetCurrency||!rate||!asOf||!Number.isFinite(Date.parse(asOf))||!rateSource)summary='FX conversion requires source and target currencies, a positive rate (up to 8 decimals), an as-of date, and a rate source.';
  else{
   const sourceScale=currencyScale(sourceCurrency),targetScale=currencyScale(targetCurrency),selected=records.filter(r=>!cf||String(val(r,cf)||'').trim().toUpperCase()===sourceCurrency),groups=new Map();let invalid=0;
   for(const r of selected){const amount=toMinorUnits(val(r,f),sourceScale);if(amount===null){invalid++;continue;}const key=g?String(val(r,g)||'(blank)'):'Total',entry=groups.get(key)||{sum:0n,count:0,records:[]};entry.sum+=amount;entry.count++;entry.records.push(r);groups.set(key,entry);}
   result=[...groups].map(([key,v])=>({Group:key,Records:v.count,SourceCurrency:sourceCurrency,TargetCurrency:targetCurrency,SourceTotal:formatMinorUnits(v.sum,sourceScale),ConvertedTotal:formatMinorUnits(convertMinorUnits(v.sum,sourceScale,targetScale,rate),targetScale),Rate:rateRaw,RateAsOf:asOf,RateSource:rateSource,SourceFiles:[...new Set(v.records.map(r=>r.source?.fileName).filter(Boolean))].join('; '),SourceRows:v.records.map(r=>r.source?.rowNumber??'').join('; '),Review:'User-supplied rate; validate before posting'}));
   summary='Converted '+[...groups.values()].reduce((n,v)=>n+v.count,0)+' records from '+sourceCurrency+' to '+targetCurrency+' using '+rateRaw+' as of '+asOf+' (source: '+rateSource+'). '+invalid+' invalid amount rows skipped. Conversion is applied to grouped source totals using integer minor units and half-away-from-zero rounding; no live rate feed was used and source values remain unchanged.';
  }
 }else{
  const currency=requestedSource,selected=records.filter(r=>!cf||!currency||String(val(r,cf)||'').trim().toUpperCase()===currency),numeric=selected.map(r=>({r,n:Number(String(val(r,f)).replace(/,/g,''))})).filter(x=>Number.isFinite(x.n)&&val(x.r,f)!=='');
  if(op==='count'){result=[{Group:'All selected records',Records:numeric.length,Sum:numeric.length,SourceFiles:[...new Set(numeric.map(x=>x.r.source?.fileName).filter(Boolean))].join('; '),SourceRows:numeric.map(x=>x.r.source?.rowNumber??'').join('; ')}];}
  else if(!numeric.length){summary='No numeric records match the selected amount and currency fields.';}
  else{const groups=new Map();for(const x of numeric){const key=g?String(val(x.r,g)||'(blank)'):'Total',entry=groups.get(key)||{sum:0,count:0,records:[]};entry.sum+=x.n;entry.count++;entry.records.push(x.r);groups.set(key,entry);}result=[...groups].map(([k,v])=>({Group:k,Records:v.count,Sum:op==='average'?v.sum/v.count:v.sum,SourceFiles:[...new Set(v.records.map(r=>r.source?.fileName).filter(Boolean))].join('; '),SourceRows:v.records.map(r=>r.source?.rowNumber??'').join('; ')}));}
  summary='Calculated '+numeric.length+' numeric records using '+op+'. Values remain in source units; currency filtering is applied only when a currency field is mapped. No currency conversion or implicit decimal scaling is applied.';
 }
}if(id==='duplicates'){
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
 if(id==='gapfinder'){const f=get('amount'),cf=get('currency'),targetRaw=String($('gap-target')?.value||'').trim(),tolRaw=String($('gap-tol')?.value||'0').trim(),requestedCurrency=String($('gap-currency')?.value||'').trim().toUpperCase(),maxItems=Math.max(1,Math.min(8,Number($('gap-maxk')?.value)||4)),maxSolutions=Math.max(1,Math.min(100,Number($('gap-maxsols')?.value)||10));const currencies=cf?[...new Set(records.map(r=>String(val(r,cf)||'').trim().toUpperCase()).filter(Boolean))]:[],currency=requestedCurrency||(currencies.length===1?currencies[0]:'');if(!f||!targetRaw||!Number.isFinite(Number(tolRaw.replace(/,/g,'')))||Number(tolRaw.replace(/,/g,''))<0)summary='Choose an amount field and enter a signed target and non-negative tolerance.';else if(cf&&!currency)summary='Enter the target currency because this table contains multiple or unspecified currencies.';else{const scale=currencyScale(currency),target=toMinorUnits(targetRaw,scale),tolerance=toMinorUnits(tolRaw,scale);if(target===null||tolerance===null)summary='Target or tolerance is not a valid amount for '+(currency||'the default 2-decimal scale')+'.';else{const candidates=records.filter(r=>!cf||String(val(r,cf)||'').trim().toUpperCase()===currency).map(r=>({r,minor:toMinorUnits(val(r,f),scale)})).filter(x=>x.minor!==null&&x.minor!==0n).sort((a,b)=>{const da=a.minor>target?a.minor-target:target-a.minor,db=b.minor>target?b.minor-target:target-b.minor;return da<db?-1:da>db?1:0;}).slice(0,100),found=[];let nodes=0,capped=false;function walk(start,sum,path){if(found.length>=maxSolutions){capped=true;return;}if(path.length&&((sum>target?sum-target:target-sum)<=tolerance)){found.push(path);return;}if(path.length>=maxItems||nodes>=250000){if(nodes>=250000)capped=true;return;}for(let j=start;j<candidates.length;j++){nodes++;walk(j+1,sum+candidates[j].minor,[...path,candidates[j]]);if(found.length>=maxSolutions||nodes>=250000){if(nodes>=250000)capped=true;break;}}}walk(0,0n,[]);result=found.map(group=>{const sum=group.reduce((n,x)=>n+x.minor,0n);return{Records:group.map(x=>x.r.record_id).join(' + '),Amounts:group.map(x=>String(val(x.r,f))).join(' + '),Items:group.length,Sum:formatMinorUnits(sum,scale),Target:formatMinorUnits(target,scale),Difference:formatMinorUnits(target-sum,scale),Currency:currency||'Unspecified',SourceFiles:[...new Set(group.map(x=>x.r.source?.fileName).filter(Boolean))].join('; '),SourceRows:group.map(x=>x.r.source?.rowNumber??'').join('; '),Review:'Candidate only; inspect source transactions before action'};});summary=result.length+' signed subset candidates found among '+candidates.length+' eligible records (max '+maxItems+' items; tolerance '+formatMinorUnits(tolerance,scale)+' '+(currency||'source units')+'). '+nodes+' search nodes visited'+(capped?' (search/solution cap reached)':'')+'. Positive, negative and zero-gap targets are supported; no source records were changed.';}}}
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
     const key=keyOf(val(r,f)),candidates=index.get(key)||[],base={Record:r.record_id,SourceFile:r.source?.fileName||'',Sheet:r.source?.sheetName||'',SourceRow:r.source?.rowNumber??'',Match:'',CompareFile:'',CompareSheet:'',CompareRow:'',Amount:null,CompareAmount:null,AmountDifference:null,Status:'',MatchType:'',Review:''};
     if(!key){base.Status='Missing source key';return base;}
     if((leftCounts.get(key)||0)>1){base.Status='Ambiguous source key: repeated in source table';return base;}
     if(!candidates.length){base.Status='Unmatched: no comparison key';return base;}
     if(candidates.length>1||(rightCounts.get(key)||0)>1){base.Status='Ambiguous comparison key: multiple candidates';return base;}
     const hit=candidates[0];base.Match=hit.record_id;base.CompareFile=hit.source?.fileName||'';base.CompareSheet=hit.source?.sheetName||'';base.CompareRow=hit.source?.rowNumber??'';
     if(used.has(hit)){base.Status='Unmatched: comparison record already consumed';return base;}
     if(cf&&cf2){const lc=String(val(r,cf)||'').trim().toUpperCase(),rc=String(val(hit,cf2)||'').trim().toUpperCase();if(lc&&rc&&lc!==rc){base.Status='Rejected: currency mismatch';return base;}}
     if(a&&af){const lv=Number(String(val(r,a)).replace(/,/g,'')),rv=Number(String(val(hit,af)).replace(/,/g,''));base.Amount=Number.isFinite(lv)?lv:null;base.CompareAmount=Number.isFinite(rv)?rv:null;if(!Number.isFinite(lv)||!Number.isFinite(rv)){base.Status='Rejected: invalid mapped amount';return base;}base.AmountDifference=lv-rv;if(Math.abs(lv-rv)>tolerance){base.Status='Rejected: amount outside tolerance';return base;}}
     if(df&&df2){const ld=Date.parse(val(r,df)),rd=Date.parse(val(hit,df2));if(!Number.isFinite(ld)||!Number.isFinite(rd)){base.Status='Rejected: invalid mapped date';return base;}const days=Math.abs(ld-rd)/86400000;if(days>dateWindow){base.Status='Rejected: date outside window';return base;}}
     used.add(hit);base.Status='Matched: unique key and mapped constraints satisfied';base.MatchType='Exact one-to-one';base.Review='Mapped constraints satisfied';return base;
    });
    const matched=result.filter(x=>x.Status.startsWith('Matched:')).length,ambiguous=result.filter(x=>x.Status.startsWith('Ambiguous')).length,baseRows=result.slice(),splitSuggestions=[],combinedSuggestions=[],manyToManySuggestions=[];
    const splitEnabled=!!root.querySelector('[data-split-enabled]')?.checked,maxItems=Math.max(2,Math.min(4,Number(root.querySelector('[data-split-max-items]')?.value)||4));
    if(splitEnabled&&a&&af){
     const eligible=(target,candidate,tc,cc,td,cd)=>{if(tc&&cc){const x=String(val(target,tc)||'').trim().toUpperCase(),y=String(val(candidate,cc)||'').trim().toUpperCase();if(x&&y&&x!==y)return false;}if(td&&cd){const x=Date.parse(val(target,td)),y=Date.parse(val(candidate,cd));if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x-y)/86400000>dateWindow)return false;}return true;};
     const rightPool=compareRecords.filter(r=>!used.has(r)&&!leftCounts.has(keyOf(val(r,f2))));
     for(let i=0;i<Math.min(baseRows.length,100);i++){
      if(!['Unmatched: no comparison key','Missing source key'].includes(baseRows[i].Status))continue;
      const target=records[i],scale=currencyScale(cf?val(target,cf):''),targetMinor=toMinorUnits(val(target,a),scale),tolMinor=toMinorUnits(String(tolerance),scale);
      if(targetMinor===null||tolMinor===null)continue;
      const candidates=rightPool.filter(r=>eligible(target,r,cf,cf2,df,df2)).map(r=>({r,minor:toMinorUnits(val(r,af),scale)})).filter(x=>x.minor!==null&&x.minor!==0n);
      const found=findSubset(targetMinor,candidates,tolMinor,maxItems);if(!found)continue;
      const rows=found.items.map(x=>x.r).sort((a,b)=>String(a.record_id).localeCompare(String(b.record_id))),difference=targetMinor-found.sum;
      splitSuggestions.push({Record:String(val(target,f)||target.record_id),SourceFile:target.source?.fileName||'',Sheet:target.source?.sheetName||'',SourceRow:target.source?.rowNumber??'',Match:rows.map(r=>String(val(r,f2)||r.record_id)).join(' + '),CompareFile:[...new Set(rows.map(r=>r.source?.fileName).filter(Boolean))].join('; '),CompareSheet:[...new Set(rows.map(r=>r.source?.sheetName).filter(Boolean))].join('; '),CompareRow:rows.map(r=>r.source?.rowNumber??'').join('; '),Amount:val(target,a),CompareAmount:formatMinorUnits(found.sum,scale),AmountDifference:formatMinorUnits(difference,scale),Status:'Suggested split match (review only)',MatchType:'One source row → multiple comparison rows',Review:'Candidate only; no rows were consumed or changed'});
     }
     const leftPool=records.map((r,i)=>({r,i})).filter(x=>['Unmatched: no comparison key','Missing source key'].includes(baseRows[x.i].Status)&&!index.has(keyOf(val(x.r,f))));
     const rightTargets=compareRecords.filter(r=>!used.has(r)&&!leftCounts.has(keyOf(val(r,f2))));
     for(const target of rightTargets.slice(0,100)){
      const scale=currencyScale(cf2?val(target,cf2):''),targetMinor=toMinorUnits(val(target,af),scale),tolMinor=toMinorUnits(String(tolerance),scale);if(targetMinor===null||tolMinor===null)continue;
      const candidates=leftPool.filter(x=>eligible(target,x.r,cf2,cf,df2,df)).map(x=>({r:x.r,minor:toMinorUnits(val(x.r,a),scale)})).filter(x=>x.minor!==null&&x.minor!==0n);
      const found=findSubset(targetMinor,candidates,tolMinor,maxItems);if(!found)continue;
      const rows=found.items.map(x=>x.r).sort((a,b)=>String(a.record_id).localeCompare(String(b.record_id))),difference=found.sum-targetMinor;
      combinedSuggestions.push({Record:rows.map(r=>String(val(r,f)||r.record_id)).join(' + '),SourceFile:[...new Set(rows.map(r=>r.source?.fileName).filter(Boolean))].join('; '),Sheet:[...new Set(rows.map(r=>r.source?.sheetName).filter(Boolean))].join('; '),SourceRow:rows.map(r=>r.source?.rowNumber??'').join('; '),Match:String(val(target,f2)||target.record_id),CompareFile:target.source?.fileName||'',CompareSheet:target.source?.sheetName||'',CompareRow:target.source?.rowNumber??'',Amount:formatMinorUnits(found.sum,scale),CompareAmount:val(target,af),AmountDifference:formatMinorUnits(difference,scale),Status:'Suggested combined match (review only)',MatchType:'Multiple source rows → one comparison row',Review:'Candidate only; no rows were consumed or changed'});
     }
     const makeSubsets=(pool,amountField,currencyField,dateField)=>{
      const out=[],rows=pool.slice(0,20);
      for(let i=0;i<rows.length;i++){
       const anchor=rows[i],currency=currencyField?String(val(anchor,currencyField)||'').trim().toUpperCase():'',scale=currencyScale(currency),anchorDate=dateField?Date.parse(val(anchor,dateField)):null,anchorMinor=toMinorUnits(val(anchor,amountField),scale);
       if(anchorMinor===null||anchorMinor===0n)continue;
       const candidates=[];
       for(let j=i+1;j<rows.length;j++){
        const row=rows[j],candidateCurrency=currencyField?String(val(row,currencyField)||'').trim().toUpperCase():'';
        if(currencyField&&candidateCurrency!==currency)continue;
        if(dateField){const d=Date.parse(val(row,dateField));if(!Number.isFinite(anchorDate)||!Number.isFinite(d)||Math.abs(anchorDate-d)/86400000>dateWindow)continue;}
        const minor=toMinorUnits(val(row,amountField),scale);if(minor!==null&&minor!==0n)candidates.push({r:row,minor});
       }
       const visit=(start,sum,chosen)=>{
        if(chosen.length>=1)out.push({items:[anchor,...chosen.map(x=>x.r)],sum,scale,currency,anchorDate});
        if(chosen.length>=maxItems-1)return;
        for(let k=start;k<candidates.length;k++)visit(k+1,sum+candidates[k].minor,[...chosen,candidates[k]]);
       };
       visit(0,anchorMinor,[]);
      }
      return out;
     };
     const leftSubsets=makeSubsets(leftPool.map(x=>x.r),a,cf,df),rightSubsets=makeSubsets(rightPool,af,cf2,df2),rightGroups=new Map();
     for(const subset of rightSubsets){const key=subset.currency||'';rightGroups.set(key,[...(rightGroups.get(key)||[]),subset]);}
     for(const group of rightGroups.values())group.sort((x,y)=>x.sum<y.sum?-1:x.sum>y.sum?1:0);
     const lowerBound=(items,target)=>{let lo=0,hi=items.length;while(lo<hi){const mid=(lo+hi)>>1;if(items[mid].sum<target)lo=mid+1;else hi=mid;}return lo;},seenMany=new Set();
     for(const leftSubset of leftSubsets){
      if(manyToManySuggestions.length>=50)break;
      const tolMinor=toMinorUnits(String(tolerance),leftSubset.scale);if(tolMinor===null)continue;
      const group=rightGroups.get(leftSubset.currency||'')||[],low=leftSubset.sum-tolMinor,high=leftSubset.sum+tolMinor;
      for(let k=lowerBound(group,low);k<group.length&&group[k].sum<=high;k++){
       const rightSubset=group[k];if(!eligible(leftSubset.items[0],rightSubset.items[0],cf,cf2,df,df2))continue;
       const leftRows=leftSubset.items.slice().sort((x,y)=>String(x.record_id).localeCompare(String(y.record_id))),rightRows=rightSubset.items.slice().sort((x,y)=>String(x.record_id).localeCompare(String(y.record_id))),signature=leftRows.map(x=>x.record_id).join(',')+'|'+rightRows.map(x=>x.record_id).join(',');
       if(seenMany.has(signature))continue;seenMany.add(signature);
       const difference=leftSubset.sum-rightSubset.sum;
       manyToManySuggestions.push({Record:leftRows.map(r=>String(val(r,f)||r.record_id)).join(' + '),SourceFile:[...new Set(leftRows.map(r=>r.source?.fileName).filter(Boolean))].join('; '),Sheet:[...new Set(leftRows.map(r=>r.source?.sheetName).filter(Boolean))].join('; '),SourceRow:leftRows.map(r=>r.source?.rowNumber??'').join('; '),Match:rightRows.map(r=>String(val(r,f2)||r.record_id)).join(' + '),CompareFile:[...new Set(rightRows.map(r=>r.source?.fileName).filter(Boolean))].join('; '),CompareSheet:[...new Set(rightRows.map(r=>r.source?.sheetName).filter(Boolean))].join('; '),CompareRow:rightRows.map(r=>r.source?.rowNumber??'').join('; '),Amount:formatMinorUnits(leftSubset.sum,leftSubset.scale),CompareAmount:formatMinorUnits(rightSubset.sum,leftSubset.scale),AmountDifference:formatMinorUnits(difference,leftSubset.scale),Status:'Suggested many-to-many match (review only)',MatchType:'Multiple source rows → multiple comparison rows',Review:'Candidate only; no rows were consumed or changed'});
       break;
      }
     }
    }
    result=baseRows.concat(splitSuggestions,combinedSuggestions,manyToManySuggestions);
    summary=matched+' matched · '+(baseRows.length-matched)+' exceptions · '+ambiguous+' ambiguous. Exact normalized keys only; comparison records are consumed at most once for confirmed one-to-one matches. '+splitSuggestions.length+' split, '+combinedSuggestions.length+' combined and '+manyToManySuggestions.length+' many-to-many candidate suggestions (review only). '+(splitEnabled?'Candidates use bounded signed integer-minor-unit subset searches and do not consume or modify records.':'Enable split/combined suggestions to search bounded amount subsets.')+' Amount/date/currency controls remain deterministic; original records and raw source values are unchanged.';
   }
  }
 }
 root.dataset.results=JSON.stringify(result);root.querySelector('[data-role=status]').textContent=summary+(result.length?' · '+result.length+' result rows':'');root.querySelector('[data-role=results]').innerHTML=result.length?'<table class="w-full text-xs border-collapse"><thead><tr>'+Object.keys(result[0]).map(k=>'<th class="text-left p-2 border">'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+result.map(row=>'<tr>'+Object.values(row).map(v=>'<td class="p-2 border">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':(summary||'No results.');
 if(root.dataset.userInitiated==='true'&&window.FILES_STATE&&entry?.dataset&&t){
  const runId='run-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  const mappings=Object.fromEntries([...root.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value||null]));
  const hasConfiguration=Object.values(mappings).some(value=>value!==null&&value!=='');
  if(result.length||hasConfiguration){
   const auditResults=result.slice(0,500).map(row=>({...row}));
   recordHistory('engine_run',id+' run on '+(entry.dataset.name||'workspace')+' / '+t.name+': '+(summary||'Completed'),{
    runId,engine:id,datasetId:entry.dataset.id,tableId:t.id,tableName:t.name,
    resultCount:result.length,results:auditResults,resultsTruncated:result.length>500,
    summary,mappings,recordCount:(t.records||[]).length
   });
   if(typeof window.persistClientState==='function')window.lastEngineRunPersistence=window.persistClientState();
  }
 }};
 root._runWorkspaceEngine=run;
 if(!root.dataset.bound){if(id==='calculator'){const op=$('calc-op'),fx=$('calc-fx-settings'),toggleFx=()=>{if(fx)fx.hidden=op?.value!=='convert';};op?.addEventListener('change',toggleFx);toggleFx();}tableSel.addEventListener('change',render);second.addEventListener('change',render);root.querySelector('[data-role=run]').addEventListener('click',()=>{root.dataset.userInitiated='true';try{run();}finally{delete root.dataset.userInitiated;}});root.querySelector('[data-role=export]').addEventListener('click',()=>{const rows=JSON.parse(root.dataset.results||'[]');if(!rows.length){root.querySelector('[data-role=status]').textContent='Nothing to export: run an engine with results first.';return;}const keys=Object.keys(rows[0]),csv=[keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\n'),blob=new Blob([csv],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='finsys-'+id+'-results.csv';a.click();URL.revokeObjectURL(url);});root.dataset.bound='true';}render();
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
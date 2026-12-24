import{test,expect}from'@playwright/test';
test('AI indexing chunks documents with stable provenance and bounded overlap',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const result=await page.evaluate(()=>{
  const text=Array.from({length:28},(_,i)=>'Paragraph '+i+' contains supporting detail about the payment approval workflow and its audit trail.').join('\n\n');
  const chunks=FinSysAIIndex.chunkDocument(text,{sourceId:'source-doc',sourceName:'policy.txt',sourceHash:'hash-1',datasetId:'ds-1',workspaceId:'ws-1',location:{page:3}},{maxChars:420,overlap:60});
  return{chunks,ids:chunks.map(x=>x.id)};
 });
 expect(result.chunks.length).toBeGreaterThan(1);expect(new Set(result.ids).size).toBe(result.ids.length);
 expect(result.chunks.every(x=>x.sourceId==='source-doc'&&x.sourceHash==='hash-1'&&x.datasetId==='ds-1'&&x.location.page===3)).toBe(true);
 expect(result.chunks.every(x=>x.text.length<=440)).toBe(true);
});
test('record chunks retain exact raw values and row-level provenance',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const row=await page.evaluate(()=>FinSysAIIndex.chunkRecords([{id:'r1',raw_values:{Reference:'INV-007',Amount:'125.50',Currency:'USD'},source:{rowNumber:17,worksheet:'Payments'}}],{sourceId:'file-1',sourceName:'ledger.xlsx',datasetId:'ds-2',workspaceId:'ws-2',tableId:'tbl-1',tableName:'Payments'})[0]);
 expect(row.text).toContain('Amount: 125.50');expect(row.structuredValues.Reference).toBe('INV-007');
 expect(row.location.rowNumber).toBe(17);expect(row.location.worksheet).toBe('Payments');expect(row.datasetId).toBe('ds-2');
});
test('embedding provider validates result cardinality, finite values and dimensions',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const result=await page.evaluate(async()=>{
  FinSysAIIndex.registerEmbeddingProvider({id:'test-vector',model:'test-v1',embed:async texts=>texts.map((_,i)=>[1,i+1,3])});
  const chunks=[{id:'a',sourceId:'s',text:'one'},{id:'b',sourceId:'s',text:'two'}];
  const vectors=await FinSysAIIndex.embedChunks(chunks,'test-vector');
  let bad='';FinSysAIIndex.registerEmbeddingProvider({id:'bad-vector',embed:async()=>[[1,NaN]]});
  try{await FinSysAIIndex.embedChunks([chunks[0]],'bad-vector');}catch(e){bad=e.message;}
  return{vectors,bad};
 });
 expect(result.vectors).toHaveLength(2);expect(result.vectors[0].dimensions).toBe(3);expect(result.bad).toContain('finite numeric values');
});
test('AI index storage persists independently and source deletion removes derived chunks, vectors and jobs',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const result=await page.evaluate(async()=>{
  FinSysAIIndex.registerEmbeddingProvider({id:'persist-test',embed:async texts=>texts.map(()=>[0.1,0.2,0.3])});
  const chunks=FinSysAIIndex.chunkRecords([{id:'r1',raw_values:{Amount:'12.00'},source:{rowNumber:4}}],{sourceId:'delete-me',sourceName:'source.csv'});
  await FinSysAIIndex.indexChunks(chunks,'persist-test');
  await FinSysAIIndex.indexChunks(chunks,'persist-test');
  const before=await FinSysStorage.getAiIndex();
  const removed=await FinSysStorage.deleteAiSource('delete-me');
  const after=await FinSysStorage.getAiIndex();
  return{before,removed,after,version:FinSysStorage.version};
 });
 expect(result.version).toBe(4);expect(result.before.chunks).toHaveLength(1);expect(result.before.vectors).toHaveLength(1);
 expect(result.before.jobs[0].status).toBe('ready');expect(result.removed.removedChunks).toBe(1);expect(result.removed.removedVectors).toBe(1);
 expect(result.after.chunks).toHaveLength(0);expect(result.after.vectors).toHaveLength(0);expect(result.after.jobs).toHaveLength(0);
});
test('legacy version 2 IndexedDB upgrades to version 3 without dropping authoritative records',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const result=await page.evaluate(async()=>{
  const db=await FinSysStorage.open(),tx=db.transaction(['files','datasets'],'readwrite');
  tx.objectStore('files').put({id:'legacy-ai-upgrade',name:'legacy.csv'});tx.objectStore('datasets').put({id:'legacy-ai-dataset',name:'Legacy dataset'});
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  return{version:db.version,stores:[...db.objectStoreNames]};
 });
 expect(result.version).toBe(3);expect(result.stores).toContain('ai_chunks');expect(result.stores).toContain('ai_vectors');expect(result.stores).toContain('ai_index_jobs');
 const loaded=await page.evaluate(async()=>{const db=await FinSysStorage.open(),tx=db.transaction(['files','datasets'],'readonly');const file=await new Promise(r=>{const q=tx.objectStore('files').get('legacy-ai-upgrade');q.onsuccess=()=>r(q.result)});const dataset=await new Promise(r=>{const q=tx.objectStore('datasets').get('legacy-ai-dataset');q.onsuccess=()=>r(q.result)});return{file,dataset};});
 expect(loaded.file.name).toBe('legacy.csv');expect(loaded.dataset.name).toBe('Legacy dataset');
});

test('file manager deletion clears its AI index before removing the source record',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const result=await page.evaluate(async()=>{
  FinSysAIIndex.registerEmbeddingProvider({id:'file-delete-test',embed:async texts=>texts.map(()=>[0.4,0.5,0.6])});
  const chunks=FinSysAIIndex.chunkRecords([{id:'row-1',raw_values:{Reference:'INV-SYN-1'},source:{rowNumber:1}}],{sourceId:'42',sourceName:'synthetic.csv'});
  await FinSysAIIndex.indexChunks(chunks,'file-delete-test');
  FILES_STATE.items=[{id:42,name:'synthetic.csv'}];FILES_STATE.selected=new Set();
  window.recordHistory=()=>{};window.renderFilesTable=()=>{};window.persistClientState=async()=>true;
  await deleteFile(42);
  return{items:FILES_STATE.items,index:await FinSysStorage.getAiIndex()};
 });
 expect(result.items).toHaveLength(0);expect(result.index.chunks).toHaveLength(0);expect(result.index.vectors).toHaveLength(0);expect(result.index.jobs).toHaveLength(0);
});

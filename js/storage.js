/* FinSys local-first persistence. IndexedDB stores authoritative app data and rebuildable AI indexes separately. */
(function(root){
 'use strict';
 const DB_NAME='finsys-client-data',DB_VERSION=4;
 const STORES=['files','datasets','profiles','meta','history','ai_chunks','ai_vectors','ai_index_jobs','recovery'];
 let opening;
 function open(){
  if(!root.indexedDB)return Promise.reject(new Error('IndexedDB is unavailable in this browser. FinSys cannot save durable local data.'));
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   const req=root.indexedDB.open(DB_NAME,DB_VERSION);
   req.onupgradeneeded=()=>{
    const db=req.result;
    for(const n of STORES)if(!db.objectStoreNames.contains(n))db.createObjectStore(n,{keyPath:n==='meta'?'key':'id'});
    // Existing stores are retained in place. Do not write migration metadata here:
    // legacy meta stores may use a different keyPath, and a DataError aborts the entire upgrade.
   };
   req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
   req.onerror=()=>{opening=null;reject(req.error||new Error('Could not open local browser storage.'));};
   req.onblocked=()=>{opening=null;reject(new Error('Local storage upgrade is blocked by another open FinSys tab. Close other FinSys tabs and retry.'));};
  });
  return opening;
 }
 const request=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('Local storage request failed.'));});
 const txDone=tx=>new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||new Error('Local storage transaction was aborted.'));tx.onerror=()=>reject(tx.error||new Error('Local storage transaction failed.'));});
 function normalizeError(e){
  if(e?.name==='QuotaExceededError'||e?.name==='NS_ERROR_DOM_QUOTA_REACHED')return new Error('Browser storage is full. Your current in-memory work is still open, but the latest changes were not saved. Export or remove unneeded files, then retry.');
  if(e?.name==='SecurityError')return new Error('Browser storage is blocked by privacy settings. Allow site storage for FinSys, then retry.');
  return new Error('Could not save to this browser: '+(e?.message||String(e)));
 }
 async function save(state,workbook){
  const db=await open(),tx=db.transaction(['files','datasets','profiles','meta','history','recovery'],'readwrite'),done=txDone(tx);
  try{
   // Read the currently committed state inside this same read-write transaction.
   // The previous state is copied to recovery before any authoritative store is cleared.
   const names=['files','datasets','profiles','meta','history'],previous={};
   await new Promise((resolve,reject)=>{
    let remaining=names.length;
    for(const name of names){
     const req=tx.objectStore(name).getAll();
     req.onsuccess=()=>{previous[name]=req.result||[];if(--remaining===0)resolve();};
     req.onerror=()=>reject(req.error||new Error('Could not read the previous state for recovery.'));
    }
   });
   const priorMeta=Object.fromEntries((previous.meta||[]).filter(x=>x&&typeof x.key==='string').map(x=>[x.key,x]));
   const hasPrevious=(previous.files||[]).length||(previous.datasets||[]).length||(previous.history||[]).length||priorMeta.state;
   if(hasPrevious){
    tx.objectStore('recovery').put({
     id:'last-good',schemaVersion:DB_VERSION,files:previous.files||[],datasets:previous.datasets||[],
     profiles:previous.profiles||[],history:previous.history||[],meta:priorMeta,
     savedAt:priorMeta.state?.savedAt||new Date().toISOString()
    });
   }
   for(const n of names)if(n!=='meta')tx.objectStore(n).clear();
   for(const x of state.items||[])tx.objectStore('files').put({...x});
   for(const x of state.datasets||[])tx.objectStore('datasets').put(x);
   for(const [id,mapping] of Object.entries(state.mappingProfiles||{}))tx.objectStore('profiles').put({id,mapping});
   for(const event of state.history||[])tx.objectStore('history').put(event);
   const meta=tx.objectStore('meta');
   meta.put({key:'state',schemaVersion:DB_VERSION,activeDatasetId:state.activeDatasetId||'sample',nextId:state.nextId||1,savedAt:new Date().toISOString(),patchQueue:typeof SYSTEM_STATE!=='undefined'?(SYSTEM_STATE.patchQueue||[]):[]});
   if(workbook)meta.put({key:'workbook',schemaVersion:DB_VERSION,payload:workbook});else meta.delete('workbook');
   await done;
   try{const persistenceRequest=root.navigator?.storage?.persist?.();if(persistenceRequest?.catch)persistenceRequest.catch(()=>{});}catch(_){}
   return{savedAt:new Date().toISOString()};
  }catch(e){try{tx.abort();}catch(_){}try{await done;}catch(_){}throw normalizeError(e);}
 }
 async function load(){
  const db=await open(),tx=db.transaction(['files','datasets','profiles','meta','history','recovery'],'readonly'),done=txDone(tx);
  try{
   const [files,datasets,profiles,metaRows,history,recovery]=await Promise.all([request(tx.objectStore('files').getAll()),request(tx.objectStore('datasets').getAll()),request(tx.objectStore('profiles').getAll()),request(tx.objectStore('meta').getAll()),request(tx.objectStore('history').getAll()),request(tx.objectStore('recovery').get('last-good'))]);
   // Detect structurally damaged rows instead of passing malformed state to app engines.
   const validFiles=files.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'),validDatasets=datasets.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string');
   const invalidCount=(files.length-validFiles.length)+(datasets.length-validDatasets.length);
   await done;const meta=Object.fromEntries(metaRows.map(x=>[x.key,x]));
   return{files:validFiles,datasets:validDatasets,history:history.filter(x=>x&&typeof x.id==='string'),recovery:recovery||null,invalidCount,mappingProfiles:Object.fromEntries(profiles.map(x=>[x.id,x.mapping])),activeDatasetId:meta.state?.activeDatasetId||'sample',nextId:meta.state?.nextId||1,patchQueue:meta.state?.patchQueue||[],workbook:meta.workbook?.payload||null,savedAt:meta.state?.savedAt||null};
  }catch(e){try{tx.abort();}catch(_){}throw normalizeError(e);}
 }
 async function clear(){const db=await open(),tx=db.transaction(STORES,'readwrite'),done=txDone(tx);STORES.forEach(n=>tx.objectStore(n).clear());await done;}
 async function putAiIndexBatch({chunks=[],vectors=[],job,replaceSource=false}={}){
  const db=await open(),tx=db.transaction(['ai_chunks','ai_vectors','ai_index_jobs'],'readwrite'),done=txDone(tx);
  try{
   if(replaceSource){const sourceId=job?.sourceId||chunks[0]?.sourceId;if(!sourceId)throw new Error('A sourceId is required when replacing an AI index.');const [oldChunks,oldVectors,oldJobs]=await Promise.all([request(tx.objectStore('ai_chunks').getAll()),request(tx.objectStore('ai_vectors').getAll()),request(tx.objectStore('ai_index_jobs').getAll())]);for(const x of oldChunks)if(x.sourceId===sourceId)tx.objectStore('ai_chunks').delete(x.id);for(const x of oldVectors)if(x.sourceId===sourceId)tx.objectStore('ai_vectors').delete(x.id);for(const x of oldJobs)if(x.sourceId===sourceId)tx.objectStore('ai_index_jobs').delete(x.id);}
   for(const chunk of chunks)tx.objectStore('ai_chunks').put(chunk);
   for(const vector of vectors)tx.objectStore('ai_vectors').put(vector);
   if(job)tx.objectStore('ai_index_jobs').put(job);
   await done;return{chunks:chunks.length,vectors:vectors.length,jobId:job?.id||null};
  }catch(e){try{tx.abort();}catch(_){}try{await done;}catch(_){}throw normalizeError(e);}
 }
 async function getAiIndex(){
  const db=await open(),tx=db.transaction(['ai_chunks','ai_vectors','ai_index_jobs'],'readonly'),done=txDone(tx);
  try{const [chunks,vectors,jobs]=await Promise.all([request(tx.objectStore('ai_chunks').getAll()),request(tx.objectStore('ai_vectors').getAll()),request(tx.objectStore('ai_index_jobs').getAll())]);await done;return{chunks,vectors,jobs};}
  catch(e){try{tx.abort();}catch(_){}throw normalizeError(e);}
 }
 async function deleteAiSource(sourceId){
  if(!sourceId)throw new Error('A source ID is required to delete its AI index.');
  const db=await open(),tx=db.transaction(['ai_chunks','ai_vectors','ai_index_jobs'],'readwrite'),done=txDone(tx);
  try{
   const [chunks,vectors,jobs]=await Promise.all([request(tx.objectStore('ai_chunks').getAll()),request(tx.objectStore('ai_vectors').getAll()),request(tx.objectStore('ai_index_jobs').getAll())]);
   let removedChunks=0,removedVectors=0;
   for(const x of chunks)if(x.sourceId===sourceId){tx.objectStore('ai_chunks').delete(x.id);removedChunks++;}
   for(const x of vectors)if(x.sourceId===sourceId){tx.objectStore('ai_vectors').delete(x.id);removedVectors++;}
   for(const x of jobs)if(x.sourceId===sourceId)tx.objectStore('ai_index_jobs').delete(x.id);
   await done;return{sourceId,removedChunks,removedVectors};
  }catch(e){try{tx.abort();}catch(_){}throw normalizeError(e);}
 }
 async function clearAiIndex(){const db=await open(),tx=db.transaction(['ai_chunks','ai_vectors','ai_index_jobs'],'readwrite'),done=txDone(tx);['ai_chunks','ai_vectors','ai_index_jobs'].forEach(n=>tx.objectStore(n).clear());await done;}
 root.FinSysStorage={open,save,load,clear,putAiIndexBatch,getAiIndex,deleteAiSource,clearAiIndex,version:DB_VERSION,stores:STORES.slice()};
})(window);

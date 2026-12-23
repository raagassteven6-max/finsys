/* FinSys AI indexing primitives. No network calls or financial mutations are performed here. */
(function(root){
 'use strict';
 const CHUNKER_VERSION='1.0.0';
 const providers=new Map();
 const textValue=v=>v===null||v===undefined?'':typeof v==='object'?JSON.stringify(v):String(v);
 const stableId=(...parts)=>parts.map(x=>encodeURIComponent(String(x??''))).join('::');
 function registerEmbeddingProvider(provider){
  if(!provider||typeof provider.embed!=='function'||!provider.id)throw new Error('Embedding provider requires an id and an embed(texts) function.');
  providers.set(provider.id,provider);return()=>providers.delete(provider.id);
 }
 function getEmbeddingProvider(id){const p=providers.get(id);if(!p)throw new Error('Embedding provider is not registered: '+id);return p;}
 function makeBase({sourceId,sourceName='',sourceHash='',datasetId=null,workspaceId=null,kind='document',location={},extraction={}}){
  if(!sourceId)throw new Error('Every AI chunk must have a stable sourceId.');
  return{sourceId,sourceName,sourceHash,datasetId,workspaceId,kind,location,extraction,chunkerVersion:CHUNKER_VERSION,createdAt:new Date().toISOString()};
 }
 function chunkText(text,options={}){
  const maxChars=Math.max(300,Math.min(6000,Number(options.maxChars)||1400));
  const overlap=Math.max(0,Math.min(Math.floor(maxChars/3),Number(options.overlap)||180));
  const source=String(text??'').replace(/\r\n?/g,'\n').trim();
  if(!source)return[];
  const paragraphs=source.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const chunks=[];let buffer='',start=0;
  const push=()=>{if(!buffer.trim())return;chunks.push({text:buffer.trim(),ordinal:chunks.length,charStart:start,charEnd:start+buffer.length});const tail=overlap?buffer.slice(-overlap):'';start=Math.max(0,start+buffer.length-tail.length);buffer=tail;};
  for(const paragraph of paragraphs){
   let remaining=paragraph;
   while(remaining.length>maxChars){
    let cut=remaining.lastIndexOf(' ',maxChars);if(cut<Math.floor(maxChars*.55))cut=maxChars;
    const part=remaining.slice(0,cut).trim();if(buffer&&buffer.length+part.length+2>maxChars)push();
    if(buffer)buffer+='\n\n';buffer+=part;push();remaining=remaining.slice(cut).trim();
   }
   if(buffer&&buffer.length+remaining.length+2>maxChars)push();
   if(buffer)buffer+='\n\n';buffer+=remaining;
  }
  push();return chunks;
 }
 function rowText(record,fields){
  const values=record?.raw_values||record?.values||record||{};
  const keys=fields?.length?fields:Object.keys(values);
  return keys.filter(k=>Object.prototype.hasOwnProperty.call(values,k)).map(k=>k+': '+textValue(values[k])).join('\n');
 }
 function chunkDocument(text,metadata={},options={}){
  const base=makeBase({...metadata,kind:metadata.kind||'document'}),pieces=chunkText(text,options);
  return pieces.map(p=>({...base,id:stableId(base.sourceId,'doc',p.ordinal),text:p.text,ordinal:p.ordinal,charStart:p.charStart,charEnd:p.charEnd,contentHash:base.sourceHash||null}));
 }
 function chunkRecords(records,metadata={},options={}){
  const base=makeBase({...metadata,kind:'record'});
  return(records||[]).map((record,index)=>{
   const source=record.source||{},location={tableId:metadata.tableId||null,tableName:metadata.tableName||null,rowNumber:source.rowNumber??record.rowNumber??index+1,worksheet:source.worksheet||metadata.worksheet||null,cellRange:source.cellRange||null,recordId:record.id||null};
   const content=rowText(record,options.fields);
   return{...base,id:stableId(base.sourceId,'row',location.rowNumber,record.id||index),text:content,ordinal:index,location,structuredValues:record.raw_values||record.values||record,semanticText:content};
  });
 }
 function validateVector(vector){
  if(!Array.isArray(vector)&&!ArrayBuffer.isView(vector))throw new Error('Embedding provider returned a non-vector result.');
  const values=Array.from(vector,Number);
  if(!values.length||values.some(v=>!Number.isFinite(v)))throw new Error('Embedding vector must contain finite numeric values.');
  return values;
 }
 async function embedChunks(chunks,providerId,{batchSize=16,onProgress}={}){
  const provider=getEmbeddingProvider(providerId),size=Math.max(1,Math.min(64,Number(batchSize)||16)),vectors=[];
  for(let i=0;i<chunks.length;i+=size){
   const batch=chunks.slice(i,i+size),result=await provider.embed(batch.map(x=>x.text));
   if(!Array.isArray(result)||result.length!==batch.length)throw new Error('Embedding provider returned a different number of vectors than input texts.');
   const normalized=result.map((v,j)=>({id:batch[j].id,sourceId:batch[j].sourceId,providerId,model:provider.model||provider.id,dimensions:validateVector(v).length,vector:validateVector(v),createdAt:new Date().toISOString()}));
   if(normalized.some(v=>v.dimensions!==normalized[0].dimensions))throw new Error('Embedding provider returned inconsistent vector dimensions.');
   vectors.push(...normalized);if(onProgress)onProgress({completed:vectors.length,total:chunks.length});
  }
  return vectors;
 }
 function cosineSimilarity(a,b){
  if(!Array.isArray(a)||!Array.isArray(b)||!a.length||a.length!==b.length)return 0;
  let dot=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=Number(a[i]),y=Number(b[i]);if(!Number.isFinite(x)||!Number.isFinite(y))return 0;dot+=x*y;aa+=x*x;bb+=y*y;}
  return aa&&bb?dot/(Math.sqrt(aa)*Math.sqrt(bb)):0;
 }
 async function indexChunks(chunks,providerId,options={}){
  if(!root.FinSysStorage?.putAiIndexBatch)throw new Error('FinSys AI index storage is unavailable.');
  const job={id:stableId('job',chunks[0]?.sourceId||'empty',providerId),sourceId:chunks[0]?.sourceId||null,providerId,status:'indexing',total:chunks.length,completed:0,updatedAt:new Date().toISOString()};
  await root.FinSysStorage.putAiIndexBatch({chunks,job,replaceSource:true});
  try{
   const vectors=await embedChunks(chunks,providerId,{batchSize:options.batchSize,onProgress:p=>{job.completed=p.completed;job.updatedAt=new Date().toISOString();options.onProgress?.(p);}});
   await root.FinSysStorage.putAiIndexBatch({vectors,job:{...job,status:'ready',completed:vectors.length,updatedAt:new Date().toISOString()}});
   return{sourceId:job.sourceId,chunks:chunks.length,vectors:vectors.length,providerId};
  }catch(error){
   await root.FinSysStorage.putAiIndexBatch({job:{...job,status:'failed',error:error.message,updatedAt:new Date().toISOString()}});
   throw error;
  }
 }
 root.FinSysAIIndex={version:CHUNKER_VERSION,chunkText,chunkDocument,chunkRecords,rowText,registerEmbeddingProvider,getEmbeddingProvider,embedChunks,indexChunks,cosineSimilarity,stableId};
})(window);

import{test,expect}from'@playwright/test';import{mkdtempSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';
test('imported files, datasets, mappings and active workspace survive a full reload',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);expect(await page.evaluate(()=>FinSysStorage.version)).toBe(2);await page.locator('button[data-nav="files"]').click();await expect(page.locator('#dataset-workspace')).toBeVisible();
 const csv='Reference,Vendor,Amount,Currency,Date\nINV-LOCAL,Harbor Services,125.50,USD,2026-12-01';
 await page.locator('#files-input').setInputFiles({name:'local-persistence.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await page.evaluate(()=>window.lastImportPromise);
 await page.locator('[data-ud-name="Reference"]').fill('reference_id');await page.locator('[data-ud-name="Reference"]').dispatchEvent('change');await page.locator('#save-mapping-profile').click();await page.locator('#import-commit').click();
 await expect(page.locator('#import-result')).toContainText('Successfully imported 1 dynamic records');await expect(page.locator('#finsys-storage-status')).toContainText('Saved on this device');
 await page.reload();await page.evaluate(()=>window.FinSysReady);await page.locator('button[data-nav="files"]').click();await expect(page.locator('#dataset-select')).toHaveValue(/w/);
 const restored=await page.evaluate(()=>({file:FILES_STATE.items.some(x=>x.name==='local-persistence.csv'&&x.file instanceof File),dataset:FILES_STATE.datasets.find(d=>d.id===FILES_STATE.activeDatasetId),profiles:Object.keys(FILES_STATE.mappingProfiles),history:FILES_STATE.history}));
 expect(restored.file).toBe(true);expect(restored.dataset.tables[0].records[0].raw_values.Vendor).toBe('Harbor Services');expect(restored.dataset.tables[0].records[0].source.fileName).toBe('local-persistence.csv');expect(restored.profiles).toHaveLength(1);expect(restored.history.some(x=>x.action==='dataset_imported')).toBe(true);expect(restored.history.some(x=>x.action==='file_added')).toBe(true);expect(restored.history.some(x=>x.action==='mapping_profile_saved')).toBe(true);await expect(page.locator('#activity-history-list')).toContainText('Imported 1 rows from local-persistence.csv');await expect(page.locator('#finsys-storage-status')).toContainText('Restored saved browser data');
});
test('active workspace selection and source dataset survive reload',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);await page.locator('button[data-nav="files"]').click();await expect(page.locator('#dataset-workspace')).toBeVisible();
 await page.evaluate(async()=>{const h=['Reference','Amount'],rows=[['A-1','10.00']],schema=UniversalData.profile(h,rows),records=UniversalData.mapRows(h,rows,schema,{fileName:'source.csv'}).accepted;FILES_STATE.datasets.push({id:'persist-workspace',name:'Persist workspace',ledger:[],invoices:[],tables:[{id:'table-1',name:'Rows',schema,records,rowCount:1}],sources:[],count:1});FILES_STATE.activeDatasetId='persist-workspace';SYSTEM_STATE.patchQueue=[{id:'persisted-patch',status:'staged',summary:'Test patch'}];await persistClientState();});
 await page.reload();await page.evaluate(()=>window.FinSysReady);await page.locator('button[data-nav="files"]').click();const result=await page.evaluate(()=>({active:FILES_STATE.activeDatasetId,ids:FILES_STATE.datasets.map(d=>d.id),patchIds:SYSTEM_STATE.patchQueue.map(x=>x.id)}));expect(result.patchIds).toContain('persisted-patch');expect(result.active).toBe('persist-workspace');expect(result.ids).toContain('persist-workspace');
});
test('staged workbook edits survive reload and remain exportable',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);const loaded=await page.evaluate(async()=>{const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Reference','Amount'],['WB-1',10]]),'Payments');const file=new File([XLSX.write(book,{bookType:'xlsx',type:'array'})],'persistent-workbook.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});await WorkbookProcessor.load(file);await WorkbookProcessor.setCell('Payments','B2','42.50');await persistClientState();return WorkbookProcessor.snapshot().patches.length;});expect(loaded).toBe(1);await page.reload();await page.evaluate(()=>window.FinSysReady);await expect(page.locator('#finsys-storage-status')).toContainText('Restored saved browser data');
 const restored=await page.evaluate(async()=>{const rows=WorkbookProcessor.rows('Payments'),exported=WorkbookProcessor.exportFile(),parsed=XLSX.read(await exported.arrayBuffer(),{type:'array'});return{source:WorkbookProcessor.snapshot().sourceName,patches:WorkbookProcessor.snapshot().patches.length,value:parsed.Sheets.Payments.B2.v,rows:rows.rows.length};});
 expect(restored.source).toBe('persistent-workbook.xlsx');expect(restored.patches).toBe(1);expect(String(restored.value)).toBe('42.50');expect(restored.rows).toBe(1);
});
test('version 1 browser data upgrades to version 2 without deleting existing records',async({page})=>{
 await page.goto('/tests/fixtures/indexeddb-v1-seed.html');
 await page.evaluate(()=>window.seedReady);
 await page.goto('/');
 await page.evaluate(()=>window.FinSysReady);
 const migrated=await page.evaluate(async()=>{
  const db=await FinSysStorage.open();
  const stores=[...db.objectStoreNames];
  return{version:db.version,historyStore:stores.includes('history'),fileName:FILES_STATE.items.find(x=>x.id==='legacy-file')?.name,fileIsFile:FILES_STATE.items.find(x=>x.id==='legacy-file')?.file instanceof File,dataset:FILES_STATE.datasets.find(x=>x.id==='legacy-dataset'),profile:FILES_STATE.mappingProfiles['legacy-signature']};
 });
 expect(migrated.version).toBe(2);
 expect(migrated.historyStore).toBe(true);
 expect(migrated.fileName).toBe('legacy.csv');
 expect(migrated.fileIsFile).toBe(true);
 expect(migrated.dataset.name).toBe('Legacy workspace');
 expect(migrated.profile.Reference).toBe('reference_id');
});

test('IndexedDB data survives a full browser process restart',async({browser})=>{
 const userDataDir=mkdtempSync(join(tmpdir(),'finsys-browser-restart-')),browserType=browser.browserType();let context=null;
 try{
  context=await browserType.launchPersistentContext(userDataDir,{headless:true});
  let page=context.pages()[0]||await context.newPage();
  await page.goto('http://127.0.0.1:4173/');await page.evaluate(()=>window.FinSysReady);
  await page.evaluate(async()=>{FILES_STATE.datasets.push({id:'browser-restart',name:'Browser restart workspace',type:'shared',rows:[],ledger:[],invoices:[],tables:[],sources:[],count:0});FILES_STATE.activeDatasetId='browser-restart';await persistClientState();});
  await context.close();context=null;
  context=await browserType.launchPersistentContext(userDataDir,{headless:true});
  page=context.pages()[0]||await context.newPage();
  await page.goto('http://127.0.0.1:4173/');await page.evaluate(()=>window.FinSysReady);
  const restored=await page.evaluate(()=>({active:FILES_STATE.activeDatasetId,workspace:FILES_STATE.datasets.find(d=>d.id==='browser-restart')?.name}));
  expect(restored.active).toBe('browser-restart');expect(restored.workspace).toBe('Browser restart workspace');
 }finally{if(context)await context.close();rmSync(userDataDir,{recursive:true,force:true});}
});

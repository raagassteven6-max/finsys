import{test,expect}from'@playwright/test';
import path from'node:path';
test('universal profiler detects property management fields and preserves raw values',async({page})=>{
 await page.goto('/');
 const r=await page.evaluate(()=>{
  const h=['Booking Ref','Guest','Check In','Check Out','Nights','Host Earnings','Currency','Property Code'];
  const rows=[['BK-001','Maria Santos','2026-12-01','2026-12-05',4,12000,'PHP','PROP-01'],['BK-002','John Reyes','2026-12-03','2026-12-06',3,8500,'PHP','PROP-02']];
  const schema=UniversalData.profile(h,rows,{title:'Airbnb Reservations'});
  const result=UniversalData.mapRows(h,rows,schema,{fileName:'airbnb.csv',fileHash:'abc',sheetName:'Bookings',firstRow:2});
  return{schema,result};
 });
 expect(r.schema.industry).toBe('property_management');
 expect(r.schema.fields.find(x=>x.source_header==='Booking Ref').semantic_concept).toBe('reservation_id');
 expect(r.schema.fields.find(x=>x.source_header==='Check In').type).toBe('date');
 expect(r.schema.fields.find(x=>x.source_header==='Nights').type).toBe('integer');
 expect(r.schema.fields.find(x=>x.source_header==='Currency').type).toBe('currency');
 expect(r.result.accepted[0].raw_values['Host Earnings']).toBe(12000);
 expect(r.result.accepted[0].source.rowNumber).toBe(2);
});
test('universal schemas support banking, payroll, retail and unknown industry headers',async({page})=>{
 await page.goto('/');
 const r=await page.evaluate(()=>{
  const cases=[
   {h:['Account Number','Transaction Date','Debit','Credit','Currency'],rows:[['001234','2026-11-01',120.5,0,'USD']],industry:'banking'},
   {h:['Employee ID','Employee Name','Pay Period','Gross Salary','Net Pay'],rows:[['0001','A. Reyes','2026-11','50000','42000']],industry:'payroll'},
   {h:['SKU','Product Name','Qty On Hand','Unit Price'],rows:[['000012','Widget',25,19.95]],industry:'retail_inventory'},
   {h:['Column Zeta','Custom Flag','Reference Token'],rows:[['alpha',true,'00009']],industry:'custom'}
  ];
  return cases.map(x=>({expected:x.industry,s:UniversalData.profile(x.h,x.rows)}));
 });
 for(const x of r){expect(x.s.industry).toBe(x.expected);expect(x.s.fields.length).toBeGreaterThan(0);}
 expect(r[0].s.fields.find(x=>x.source_header==='Account Number').type).toBe('identifier');
 expect(r[1].s.fields.find(x=>x.source_header==='Employee ID').type).toBe('identifier');
 expect(r[2].s.fields.find(x=>x.source_header==='SKU').type).toBe('identifier');
 expect(r[3].s.fields.find(x=>x.source_header==='Reference Token').type).toBe('identifier');
});
test('user mappings are editable, versioned, validated and engine requirements are checked',async({page})=>{
 await page.goto('/');
 const r=await page.evaluate(()=>{
  const h=['Doc Ref','Gross Total','Booked At'],rows=[['INV-1','125.50','2026-10-01']];
  const base=UniversalData.profile(h,rows);
  const schema=UniversalData.applyFieldMappings(base,{
   'Doc Ref':{name:'invoice_number',semantic_concept:'invoice_number',type:'identifier'},
   'Gross Total':{name:'amount',semantic_concept:'transaction_amount',type:'decimal'},
   'Booked At':{name:'invoice_date',semantic_concept:'transaction_date',type:'date'}
  });
  const records=UniversalData.mapRows(h,rows,schema).accepted;
  return{schema,issues:UniversalData.validate(records,schema),compat:UniversalData.checkRequirements(schema,[{concept:'invoice_number',type:'string'},{concept:'transaction_amount',type:'number'},{concept:'transaction_date',type:'date'}])};
 });
 expect(r.schema.version).toBe(1);
 expect(r.issues).toHaveLength(0);
 expect(r.compat.compatible).toBe(true);
});
test('universal CSV import creates dynamic tables without invoice or ledger requirements',async({page})=>{
 await page.goto('/');
 await page.locator('button[data-nav="files"]').click();
 const csv='Booking Ref,Guest,Check In,Check Out,Nights,Host Earnings,Currency,Property Code\nBK-001,Maria Santos,2026-12-01,2026-12-05,4,12000,PHP,PROP-01\nBK-002,John Reyes,2026-12-03,2026-12-06,3,8500,PHP,PROP-02';
 await page.locator('#files-input').setInputFiles({name:'airbnb-reservations.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.evaluate(()=>window.lastImportPromise);
 await expect(page.locator('#import-type')).toHaveValue('generic');
 await expect(page.locator('#import-preview')).toContainText('property management');
 await expect(page.locator('#import-preview')).toContainText('2');
 await page.locator('#import-commit').click();
 await expect(page.locator('#import-result')).toContainText('Successfully imported 2 dynamic records');
 const saved=await page.evaluate(()=>({table:FILES_STATE.datasets[0].tables[0],count:FILES_STATE.datasets[0].count}));
 expect(saved.table.schema.industry).toBe('property_management');
 expect(saved.table.records).toHaveLength(2);
 expect(saved.table.records[0].raw_values['Guest']).toBe('Maria Santos');
 expect(saved.count).toBe(2);
});
test('mapping profiles can be saved and reused for the same source headers',async({page})=>{
 await page.goto('/');
 await page.locator('button[data-nav="files"]').click();
 const csv='Reference,Total,Booked\nR-1,25.00,2026-01-01';
 await page.locator('#files-input').setInputFiles({name:'custom-export.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.evaluate(()=>window.lastImportPromise);
 await page.locator('[data-ud-name="Reference"]').fill('reference_id');
 await page.locator('[data-ud-name="Reference"]').dispatchEvent('change');
 await page.locator('#save-mapping-profile').click();
 expect(await page.evaluate(()=>Object.keys(FILES_STATE.mappingProfiles).length)).toBe(1);
});

test('schema evolution, relationships and engine adapters remain explicit and deterministic',async({page})=>{await page.goto('/');const result=await page.evaluate(()=>{const ph=['Property ID','Property Name'],pr=[['P-1','Harbor'],['P-2','Garden']],rh=['Reservation ID','Property ID','Gross Earnings'],rr=[['R-1','P-1',100],['R-2','P-X',200]],ps=UniversalData.profile(ph,pr,{title:'Properties'}),rs=UniversalData.profile(rh,rr,{title:'Reservations'}),p=UniversalData.mapRows(ph,pr,ps),r=UniversalData.mapRows(rh,rr,rs),e=UniversalData.evolveSchema(ps,[...ps.fields,{field_id:'f_3',source_header:'Region',name:'region',label:'Region',type:'string',semantic_concept:'custom:region'}],{changeSummary:'Add region'}),v=UniversalData.validateRelationships([{name:'Reservations',schema:rs,records:r.accepted},{name:'Properties',schema:ps,records:p.accepted}],[{relationship_id:'reservation_property',from:{dataset:'Reservations',field:'property_id'},to:{dataset:'Properties',field:'property_id'},type:'many_to_one'}]),a=UniversalData.adaptRecords(r.accepted,rs,[{concept:'reservation_id',type:'string'},{concept:'gross_amount',type:'number'}]);return{oldVersion:ps.version,newVersion:e.version,fieldCount:e.fields.length,relations:v,adapted:a};});expect(result.oldVersion).toBe(1);expect(result.newVersion).toBe(2);expect(result.fieldCount).toBe(3);expect(result.relations.some(x=>x.code==='orphan_reference')).toBe(true);expect(result.adapted.compatible).toBe(true);expect(result.adapted.records[0].values.reservation_id).toBe('R-1');});

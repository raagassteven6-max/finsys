import {test,expect} from '@playwright/test';

async function openEngine(page, id) {
 await page.getByRole('button', {name:'Toggle Navigation Drawer'}).click();
 await page.locator('#nav-' + id).click();
 const drawer = page.locator('#engine-drawer');
 const closeButton = page.getByRole('button', {name:'Close Drawer'});
 await closeButton.click();
 await expect.poll(() => drawer.evaluate(element => element.classList.contains('-translate-x-full'))).toBe(true);
 await expect(page.locator('#drawer-overlay')).toHaveClass(/hidden/);
}
test('workspace calculator consumes dynamic imported records and preserves source provenance',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Txn Ref','Gross Earnings','Currency'],rows=[['T-1','120.50','USD'],['T-2','79.50','USD'],['T-3','120.50','USD']];
  const schema=UniversalData.profile(h,rows,{title:'Banking export'});
  const records=UniversalData.mapRows(h,rows,schema,{fileName:'bank.csv',firstRow:2}).accepted;
  FILES_STATE.datasets.push({id:'test-bank',name:'Bank workspace',count:3,tables:[{id:'bank-table',name:'Transactions',schema,records,rowCount:3}]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page, 'calculator');
 await page.locator('sl-tab-panel[name="calculator"] [data-role="table"]').selectOption('0');
 await page.locator('sl-tab-panel[name="calculator"] [data-field="amount"]').selectOption('gross_earnings');
 await page.locator('sl-tab-panel[name="calculator"] [data-role="run"]').click();
 await expect(page.locator('sl-tab-panel[name="calculator"] [data-role="status"]')).toContainText('Calculated 3 numeric records');
 await expect(page.locator('sl-tab-panel[name="calculator"] [data-role="results"]')).toContainText('320.5');
 const raw=await page.evaluate(()=>FILES_STATE.datasets[0].tables[0].records[0].raw_values['Gross Earnings']);
 expect(raw).toBe('120.50');
});
test('duplicate inspector scans a selected dynamic table and exports only actual results',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Payment Ref','Amount'],rows=[['P-1','25.00'],['P-1','25.00'],['P-2','10.00']];
  const schema=UniversalData.profile(h,rows),records=UniversalData.mapRows(h,rows,schema,{fileName:'payments.csv'}).accepted;
  FILES_STATE.datasets.push({id:'test-duplicates',name:'Payments',count:3,tables:[{id:'p',name:'Payments',schema,records,rowCount:3}]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page, 'duplicates');
 const p=page.locator('sl-tab-panel[name="duplicates"]');
 await p.locator('[data-field="duplicate key"]').selectOption('payment_ref');
 await p.locator('[data-role="run"]').click();
 await expect(p.locator('[data-role="status"]')).toContainText('2 records belong to 1 exact duplicate groups');
 await expect(p.locator('[data-role="results"]')).toContainText('rec_');
});
test('engine workspace refuses to fabricate output when no dynamic table is available',async({page})=>{
 await page.goto('/');
 await openEngine(page, 'gapfinder');
 const p=page.locator('sl-tab-panel[name="gapfinder"]');
 await expect(p.locator('[data-role="status"]')).toContainText('Import structured data');
 await p.locator('[data-role="run"]').click();
 await expect(p.locator('[data-role="status"]')).toContainText('No imported records available');
 await expect(p.locator('[data-role="results"]')).toBeEmpty();
});

test('Required and Unique constraints reject invalid rows without changing raw source values',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const headers=['Payment ID','Amount'],rows=[['P-1','10.00'],['P-1','20.00'],['','30.00']];
  const schema=UniversalData.applyFieldMappings(UniversalData.profile(headers,rows),{'Payment ID':{required:true,unique:true}});
  const mapped=UniversalData.mapRows(headers,rows,schema,{fileName:'constraints.csv',firstRow:2});
  const issues=UniversalData.validate(mapped.accepted,schema);
  return {issues,raw:mapped.accepted.map(r=>r.raw_values['Payment ID']),sourceRows:mapped.accepted.map(r=>r.source.rowNumber),uniqueDefault:UniversalData.profile(headers,rows).fields[0].unique};
 });
 expect(result.issues.filter(x=>x.severity==='error').length).toBe(2);
 expect(result.raw).toEqual(['P-1','P-1','']);
 expect(result.sourceRows).toEqual([2,3,4]);
 expect(result.uniqueDefault).toBe(false);
});

test('reconciliation matcher enforces one-to-one keys, mapped constraints, and source provenance',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const leftHeaders=['Invoice Number','Amount','Date','Currency'];
  const leftRows=[['INV-1','100.00','2026-01-10','USD'],['INV-2','200.00','2026-01-10','USD'],['INV-3','50.00','2026-01-10','USD']];
  const rightHeaders=['Invoice Number','Amount','Date','Currency'];
  const rightRows=[['INV-1','100.00','2026-01-10','USD'],['INV-2','250.00','2026-01-10','USD'],['INV-3','50.00','2026-01-10','USD'],['INV-3','50.00','2026-01-10','USD']];
  const leftSchema=UniversalData.profile(leftHeaders,leftRows,{title:'Invoice register'});
  const rightSchema=UniversalData.profile(rightHeaders,rightRows,{title:'Ledger export'});
  const left=UniversalData.mapRows(leftHeaders,leftRows,leftSchema,{fileName:'invoices.csv',sheetName:'Invoices',firstRow:2}).accepted;
  const right=UniversalData.mapRows(rightHeaders,rightRows,rightSchema,{fileName:'ledger.csv',sheetName:'Transactions',firstRow:2}).accepted;
  FILES_STATE.datasets.push({id:'matcher-case',name:'Matcher case',count:7,tables:[
   {id:'invoices',name:'Invoices',schema:leftSchema,records:left,rowCount:left.length},
   {id:'ledger',name:'Ledger',schema:rightSchema,records:right,rowCount:right.length}
  ]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'matcher');
 const p=page.locator('sl-tab-panel[name="matcher"]');
 await p.locator('[data-field="match key"]').selectOption('invoice_number');
 await p.locator('[data-field="compare key"]').selectOption('invoice_number');
 await p.locator('[data-field="amount"]').selectOption('amount');
 await p.locator('[data-field="compare amount"]').selectOption('amount');
 await p.locator('[data-field="date"]').selectOption('date');
 await p.locator('[data-field="compare date"]').selectOption('date');
 await p.locator('[data-field="currency"]').selectOption('currency');
 await p.locator('[data-field="compare currency"]').selectOption('currency');
 await p.locator('[data-role="run"]').click();
 await expect(p.locator('[data-role="status"]')).toContainText('1 matched');
 await expect(p.locator('[data-role="status"]')).toContainText('2 exceptions');
 await expect(p.locator('[data-role="results"]')).toContainText('Matched: unique key');
 await expect(p.locator('[data-role="results"]')).toContainText('Rejected: amount outside tolerance');
 await expect(p.locator('[data-role="results"]')).toContainText('Ambiguous comparison key');
 await expect(p.locator('[data-role="results"]')).toContainText('invoices.csv');
 await expect(p.locator('[data-role="results"]')).toContainText('ledger.csv');
 const integrity=await page.evaluate(()=>({
  left:FILES_STATE.datasets[0].tables[0].records[0],
  right:FILES_STATE.datasets[0].tables[1].records[0]
 }));
 expect(integrity.left.raw_values['Amount']).toBe('100.00');
 expect(integrity.left.source.fileName).toBe('invoices.csv');
 expect(integrity.right.raw_values['Amount']).toBe('100.00');
 expect(integrity.right.source.fileName).toBe('ledger.csv');
});

test('duplicate inspector normalizes composite keys, excludes blank keys, and preserves provenance',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Reference','Vendor'],rows=[
   [' INV-7 ',' Acme '],['inv-7','acme'],['INV-7|ACME','Other'],['',''],['','']
  ];
  const schema=UniversalData.profile(h,rows);
  const records=UniversalData.mapRows(h,rows,schema,{fileName:'vendor-bills.csv',sheetName:'Bills',firstRow:2}).accepted;
  FILES_STATE.datasets.push({id:'composite-duplicates',name:'Composite duplicate case',count:records.length,tables:[{id:'bills',name:'Bills',schema,records,rowCount:records.length}]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'duplicates');
 const p=page.locator('sl-tab-panel[name="duplicates"]');
 await p.locator('[data-field="duplicate key"]').selectOption('reference');
 await p.locator('[data-field="secondary field"]').selectOption('vendor');
 await p.locator('[data-role="run"]').click();
 await expect(p.locator('[data-role="status"]')).toContainText('2 records belong to 1 exact duplicate groups');
 await expect(p.locator('[data-role="results"]')).toContainText('DUP-0001');
 await expect(p.locator('[data-role="results"]')).toContainText('vendor-bills.csv');
 await expect(p.locator('[data-role="results"]')).toContainText('SourceRow');
 const raw=await page.evaluate(()=>FILES_STATE.datasets[0].tables[0].records.map(r=>r.raw_values));
 expect(raw[0].Reference).toBe(' INV-7 ');
 expect(raw[1].Reference).toBe('inv-7');
});


test('original engine buttons execute the selected workspace adapter instead of legacy empty state',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Invoice Number','Amount','Currency'],rows=[['INV-1','100.00','USD'],['INV-2','25.50','USD']];
  const schema=UniversalData.profile(h,rows,{title:'Original button integration'});
  const records=UniversalData.mapRows(h,rows,schema,{fileName:'original-button.csv',firstRow:2}).accepted;
  FILES_STATE.datasets.push({id:'original-button',name:'Original button dataset',count:2,tables:[{id:'original-table',name:'Invoices',schema,records,rowCount:2}]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'calculator');
 const p=page.locator('sl-tab-panel[name="calculator"]');
 await p.locator('[data-field="amount"]').selectOption('amount');
 await p.locator('[data-field="currency"]').selectOption('currency');
 await p.locator('#calc-op').selectOption('average');
 await p.locator('#calc-curr').fill('USD');
 await p.getByRole('button',{name:'Calculate Metrics'}).click();
 await expect(p.locator('[data-role="status"]')).toContainText('using average');
 await expect(p.locator('#out-calc-results')).toContainText('62.75');
 await expect(p.locator('#out-calc-results')).toContainText('original-button.csv');
 const untouched=await page.evaluate(()=>FILES_STATE.datasets[0].tables[0].records.map(r=>r.raw_values.Amount));
 expect(untouched).toEqual(['100.00','25.50']);
});
test('original reconciliation button shares the mapped two-table matcher and its legacy tolerances',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Reference','Amount'],a=[['A-1','10.00'],['A-2','20.00']],b=[['A-1','10.50'],['A-2','20.00']];
  const sa=UniversalData.profile(h,a),sb=UniversalData.profile(h,b);
  const ra=UniversalData.mapRows(h,a,sa,{fileName:'source.csv'}).accepted,rb=UniversalData.mapRows(h,b,sb,{fileName:'compare.csv'}).accepted;
  FILES_STATE.datasets.push({id:'left',name:'Left',tables:[{id:'left-table',name:'Source',schema:sa,records:ra,rowCount:2}]},{id:'right',name:'Right',tables:[{id:'right-table',name:'Compare',schema:sb,records:rb,rowCount:2}]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'matcher');
 const p=page.locator('sl-tab-panel[name="matcher"]');
 await p.locator('[data-role="table"]').selectOption('0');
 await p.locator('[data-role="second"]').selectOption('1');
 await p.locator('[data-field="match key"]').selectOption('reference');
 await p.locator('[data-field="compare key"]').selectOption('reference');
 await p.locator('[data-field="amount"]').selectOption('amount');
 await p.locator('[data-field="compare amount"]').selectOption('amount');
 await p.locator('[data-match-tolerance]').fill('0.50');
 await p.locator('[data-date-window]').fill('0');
 await p.locator('#match-input-tol').fill('0.50');
 await p.locator('#match-input-window').fill('0');
 await p.getByRole('button',{name:'Execute Match Engine'}).click();
 await expect(p.locator('[data-role="status"]')).toContainText('2 matched');
 await expect(p.locator('#out-matcher-results')).toContainText('compare.csv');
});


test('original duplicate, resolver and discrepancy buttons use their mapped workspace records',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Reference','Vendor','Amount'],rows=[['R-1','Acme Services','10.00'],['R-1','Acme Services','10.00'],['R-2','Acme Group','20.00']];
  const schema=UniversalData.profile(h,rows),records=UniversalData.mapRows(h,rows,schema,{fileName:'multi-engine.csv',firstRow:2}).accepted;
  FILES_STATE.datasets.push({id:'multi-engine',name:'Multi engine',tables:[{id:'multi-table',name:'Payments',schema,records,rowCount:3}]});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'duplicates');
 let p=page.locator('sl-tab-panel[name="duplicates"]');
 await p.locator('[data-field="duplicate key"]').selectOption('reference');
 await p.getByRole('button',{name:'Execute Duplicate Scan'}).click();
 await expect(p.locator('#out-dup-results')).toContainText('DUP-0001');
 await openEngine(page,'resolver');
 p=page.locator('sl-tab-panel[name="resolver"]');
 await p.locator('[data-field="entity field"]').selectOption('vendor');
 await p.locator('#resolver-q').fill('Acme');
 await p.getByRole('button',{name:'Search Entities'}).click();
 await expect(p.locator('#out-resolver-results')).toContainText('Acme Services');
 await openEngine(page,'gapfinder');
 p=page.locator('sl-tab-panel[name="gapfinder"]');
 await p.locator('[data-field="amount"]').selectOption('amount');
 await p.locator('#gap-target').fill('30');
 await p.locator('#gap-tol').fill('0');
 await p.locator('#gap-maxk').fill('2');
 await p.getByRole('button',{name:'Run Solver'}).click();
 await expect(p.locator('#out-gap-results')).toContainText('rec_');
 await expect(p.locator('#out-gap-results')).toContainText('30');
 const raw=await page.evaluate(()=>FILES_STATE.datasets[0].tables[0].records.map(r=>r.raw_values));
 expect(raw[0].Amount).toBe('10.00');
 expect(raw[0].source).toBeUndefined();
});

test('entity resolver ranks fuzzy identity candidates without merging source records',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 await page.evaluate(()=>{
  const headers=['Vendor Name'],rows=[['Acme Incorporated'],['Acme Logistics'],['Beta Holdings']],schema=UniversalData.profile(headers,rows),records=UniversalData.mapRows(headers,rows,schema,{fileName:'entities.csv'}).accepted;
  FILES_STATE.datasets.push({id:'fuzzy-entities',name:'Fuzzy entities',tables:[{id:'entities',name:'Entities',schema,records,rowCount:records.length}],sources:[],count:records.length});
  FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'resolver');
 const panel=page.locator('[data-workspace-engine="resolver"]');
 await panel.locator('[data-role="table"]').selectOption('0');
 await panel.locator('[data-field="entity field"]').selectOption('vendor_name');
 await page.locator('#resolver-q').fill('Acme Incorporatd');
 await panel.locator('[data-resolver-threshold]').fill('0.70');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('Acme Incorporated');
 await expect(panel.locator('[data-role="results"]')).toContainText('Fuzzy candidate');
 await expect(panel.locator('[data-role="status"]')).toContainText(/no source records were changed or merged/i);
 const count=await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='fuzzy-entities').tables[0].records.length);
 expect(count).toBe(3);
});

test('duplicate inspector ranks near-duplicate candidates without merging source records',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 await page.evaluate(()=>{const headers=['Vendor Name'],rows=[['Acme Incorporated'],['Acme Incorporatd'],['Beta Holdings']],schema=UniversalData.profile(headers,rows),records=UniversalData.mapRows(headers,rows,schema,{fileName:'vendors.csv'}).accepted;FILES_STATE.datasets.push({id:'near-duplicates',name:'Near duplicates',tables:[{id:'vendors',name:'Vendors',schema,records,rowCount:records.length}],sources:[],count:records.length});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'duplicates');
 const panel=page.locator('[data-workspace-engine="duplicates"]');
 await panel.locator('[data-role="table"]').selectOption('0');
 await panel.locator('[data-field="duplicate key"]').selectOption('vendor_name');
 await panel.locator('[data-duplicate-threshold]').fill('0.85');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('Near duplicate candidate');
 await expect(panel.locator('[data-role="results"]')).toContainText('Acme Incorporated');
 await expect(panel.locator('[data-role="results"]')).toContainText('Acme Incorporatd');
 await expect(panel.locator('[data-role="status"]')).toContainText(/no source records were changed or merged/i);
 expect(await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='near-duplicates').tables[0].records.length)).toBe(3);
});

test('reconciliation suggests one-to-many split matches using signed integer minor units without consuming records',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const fields=await page.evaluate(()=>{const headers=['Reference','Amount','Currency','Date'],rows=[['INV-100','100.00','USD','2026-12-01']],schema=UniversalData.profile(headers,rows);return schema.fields.map(x=>x.name);});
 const amount=fields.find(x=>x.includes('amount')),reference=fields.find(x=>x.includes('reference')||x.includes('invoice')),currency=fields.find(x=>x.includes('currency')),date=fields.find(x=>x.includes('date'));
 await page.evaluate(()=>{const headers=['Reference','Amount','Currency','Date'],leftRows=[['INV-100','100.00','USD','2026-12-01']],rightRows=[['PAY-1','40.00','USD','2026-12-01'],['PAY-2','60.00','USD','2026-12-01']],leftSchema=UniversalData.profile(headers,leftRows),rightSchema=UniversalData.profile(headers,rightRows),left=UniversalData.mapRows(headers,leftRows,leftSchema,{fileName:'invoice.csv'}).accepted,right=UniversalData.mapRows(headers,rightRows,rightSchema,{fileName:'payments.csv'}).accepted;FILES_STATE.datasets.push({id:'split-reconcile',name:'Split reconciliation',tables:[{id:'invoices',name:'Invoices',schema:leftSchema,records:left,rowCount:left.length},{id:'payments',name:'Payments',schema:rightSchema,records:right,rowCount:right.length}],sources:[],count:3});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'matcher');const panel=page.locator('[data-workspace-engine="matcher"]');
 await panel.locator('[data-role="table"]').selectOption('0');await panel.locator('[data-role="second"]').selectOption('1');
 await panel.locator('[data-field="match key"]').selectOption(reference);await panel.locator('[data-field="compare key"]').selectOption(reference);
 await panel.locator('[data-field="amount"]').selectOption(amount);await panel.locator('[data-field="compare amount"]').selectOption(amount);
 await panel.locator('[data-field="currency"]').selectOption(currency);await panel.locator('[data-field="compare currency"]').selectOption(currency);
 await panel.locator('[data-field="date"]').selectOption(date);await panel.locator('[data-field="compare date"]').selectOption(date);
 await panel.locator('[data-split-enabled]').check();await panel.locator('[data-match-tolerance]').fill('0');await panel.locator('[data-date-window]').fill('0');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('Suggested split match (review only)');
 await expect(panel.locator('[data-role="results"]')).toContainText('PAY-1 + PAY-2');
 expect(await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='split-reconcile').tables[1].records.length)).toBe(2);
});
test('reconciliation suggests many-to-one combined matches for negative amounts without changing source rows',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const fields=await page.evaluate(()=>{const headers=['Reference','Amount','Currency','Date'],rows=[['REF-1','-40.00','USD','2026-12-01']],schema=UniversalData.profile(headers,rows);return schema.fields.map(x=>x.name);});
 const amount=fields.find(x=>x.includes('amount')),reference=fields.find(x=>x.includes('reference')||x.includes('invoice')),currency=fields.find(x=>x.includes('currency')),date=fields.find(x=>x.includes('date'));
 await page.evaluate(()=>{const headers=['Reference','Amount','Currency','Date'],leftRows=[['REF-1','-40.00','USD','2026-12-01'],['REF-2','-60.00','USD','2026-12-01']],rightRows=[['CREDIT-100','-100.00','USD','2026-12-01']],leftSchema=UniversalData.profile(headers,leftRows),rightSchema=UniversalData.profile(headers,rightRows),left=UniversalData.mapRows(headers,leftRows,leftSchema,{fileName:'credits.csv'}).accepted,right=UniversalData.mapRows(headers,rightRows,rightSchema,{fileName:'credit-total.csv'}).accepted;FILES_STATE.datasets.push({id:'combined-reconcile',name:'Combined reconciliation',tables:[{id:'credits',name:'Credits',schema:leftSchema,records:left,rowCount:left.length},{id:'total',name:'Total',schema:rightSchema,records:right,rowCount:right.length}],sources:[],count:3});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'matcher');const panel=page.locator('[data-workspace-engine="matcher"]');
 await panel.locator('[data-role="table"]').selectOption('0');await panel.locator('[data-role="second"]').selectOption('1');
 await panel.locator('[data-field="match key"]').selectOption(reference);await panel.locator('[data-field="compare key"]').selectOption(reference);
 await panel.locator('[data-field="amount"]').selectOption(amount);await panel.locator('[data-field="compare amount"]').selectOption(amount);
 await panel.locator('[data-field="currency"]').selectOption(currency);await panel.locator('[data-field="compare currency"]').selectOption(currency);
 await panel.locator('[data-field="date"]').selectOption(date);await panel.locator('[data-field="compare date"]').selectOption(date);
 await panel.locator('[data-split-enabled]').check();await panel.locator('[data-match-tolerance]').fill('0');await panel.locator('[data-date-window]').fill('0');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('Suggested combined match (review only)');
 await expect(panel.locator('[data-role="results"]')).toContainText('REF-1 + REF-2');
 expect(await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='combined-reconcile').tables[0].records.length)).toBe(2);
});

test('reconciliation suggests many-to-many subset matches without consuming or changing either table',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 const fields=await page.evaluate(()=>{const headers=['Reference','Amount','Currency','Date'],rows=[['L1','40.00','USD','2026-12-01']],schema=UniversalData.profile(headers,rows);return schema.fields.map(x=>x.name);});
 const amount=fields.find(x=>x.includes('amount')),reference=fields.find(x=>x.includes('reference')||x.includes('invoice')),currency=fields.find(x=>x.includes('currency')),date=fields.find(x=>x.includes('date'));
 await page.evaluate(()=>{const headers=['Reference','Amount','Currency','Date'],leftRows=[['L1','40.00','USD','2026-12-01'],['L2','60.00','USD','2026-12-01']],rightRows=[['R1','30.00','USD','2026-12-01'],['R2','70.00','USD','2026-12-01']],leftSchema=UniversalData.profile(headers,leftRows),rightSchema=UniversalData.profile(headers,rightRows),left=UniversalData.mapRows(headers,leftRows,leftSchema,{fileName:'left.csv'}).accepted,right=UniversalData.mapRows(headers,rightRows,rightSchema,{fileName:'right.csv'}).accepted;FILES_STATE.datasets.push({id:'many-to-many-reconcile',name:'Many-to-many reconciliation',tables:[{id:'left',name:'Left',schema:leftSchema,records:left,rowCount:left.length},{id:'right',name:'Right',schema:rightSchema,records:right,rowCount:right.length}],sources:[],count:4});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'matcher');const panel=page.locator('[data-workspace-engine="matcher"]');
 await panel.locator('[data-role="table"]').selectOption('0');await panel.locator('[data-role="second"]').selectOption('1');
 await panel.locator('[data-field="match key"]').selectOption(reference);await panel.locator('[data-field="compare key"]').selectOption(reference);
 await panel.locator('[data-field="amount"]').selectOption(amount);await panel.locator('[data-field="compare amount"]').selectOption(amount);
 await panel.locator('[data-field="currency"]').selectOption(currency);await panel.locator('[data-field="compare currency"]').selectOption(currency);
 await panel.locator('[data-field="date"]').selectOption(date);await panel.locator('[data-field="compare date"]').selectOption(date);
 await panel.locator('[data-split-enabled]').check();await panel.locator('[data-match-tolerance]').fill('0');await panel.locator('[data-date-window]').fill('0');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('Suggested many-to-many match (review only)');
 await expect(panel.locator('[data-role="results"]')).toContainText('L1 + L2');await expect(panel.locator('[data-role="results"]')).toContainText('R1 + R2');
 const counts=await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='many-to-many-reconcile').tables.map(t=>t.records.length));expect(counts).toEqual([2,2]);
});

test('discrepancy solver finds signed amount subsets with currency scale and source provenance',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 await page.evaluate(()=>{const headers=['Reference','Amount','Currency'],rows=[['TX-1','150.00','USD'],['TX-2','-50.00','USD'],['TX-3','25.00','USD']],schema=UniversalData.profile(headers,rows),records=UniversalData.mapRows(headers,rows,schema,{fileName:'signed-ledger.csv'}).accepted;FILES_STATE.datasets.push({id:'signed-gap',name:'Signed gap',tables:[{id:'signed-ledger',name:'Signed ledger',schema,records,rowCount:records.length}],sources:[],count:records.length});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'gapfinder');const panel=page.locator('[data-workspace-engine="gapfinder"]');
 const fields=await page.evaluate(()=>{const schema=UniversalData.profile(['Reference','Amount','Currency'],[['TX-1','150.00','USD']]);return schema.fields.map(x=>x.name);});
 await panel.locator('[data-field="amount"]').selectOption(fields.find(x=>x.includes('amount')));
 await panel.locator('[data-field="currency"]').selectOption(fields.find(x=>x.includes('currency')));
 await page.locator('#gap-target').fill('100.00');await page.locator('#gap-tol').fill('0');await page.locator('#gap-currency').fill('USD');await page.locator('#gap-maxk').fill('2');await page.locator('#gap-maxsols').fill('10');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('150.00 + -50.00');
 await expect(panel.locator('[data-role="results"]')).toContainText('100.00');
 await expect(panel.locator('[data-role="results"]')).toContainText('signed-ledger.csv');
 expect(await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='signed-gap').tables[0].records.length)).toBe(3);
});

test('calculator performs auditable FX conversion with user-supplied rate and currency precision',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 await page.evaluate(()=>{const headers=['Reference','Amount','Currency'],rows=[['INV-1','100.00','USD'],['INV-2','50.00','USD']],schema=UniversalData.profile(headers,rows),records=UniversalData.mapRows(headers,rows,schema,{fileName:'usd-invoices.csv'}).accepted;FILES_STATE.datasets.push({id:'fx-calculator',name:'FX calculator',tables:[{id:'invoices',name:'Invoices',schema,records,rowCount:records.length}],sources:[],count:2});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'calculator');const panel=page.locator('[data-workspace-engine="calculator"]');
 const fields=await page.evaluate(()=>{const schema=UniversalData.profile(['Reference','Amount','Currency'],[['INV-1','100.00','USD']]);return schema.fields.map(x=>x.name);});
 await panel.locator('[data-field="amount"]').selectOption(fields.find(x=>x.includes('amount')));await panel.locator('[data-field="currency"]').selectOption(fields.find(x=>x.includes('currency')));
 await page.locator('#calc-curr').fill('USD');await page.locator('#calc-op').selectOption('convert');await page.locator('#calc-target-currency').fill('PHP');await page.locator('#calc-fx-rate').fill('56.25');await page.locator('#calc-fx-date').fill('2026-12-23');await page.locator('#calc-fx-source').fill('User-supplied bank rate');
 await expect(page.locator('#calc-fx-settings')).toBeVisible();await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('8437.50');await expect(panel.locator('[data-role="results"]')).toContainText('PHP');await expect(panel.locator('[data-role="results"]')).toContainText('User-supplied bank rate');
 expect(await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='fx-calculator').tables[0].records.length)).toBe(2);
});

test('FX conversion respects three-decimal currencies and rounds negative half values away from zero',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 await page.evaluate(()=>{const headers=['Reference','Amount','Currency'],rows=[['REFUND-1','-1.00','USD']],schema=UniversalData.profile(headers,rows),records=UniversalData.mapRows(headers,rows,schema,{fileName:'refund.csv'}).accepted;FILES_STATE.datasets.push({id:'fx-kwd',name:'KWD conversion',tables:[{id:'refunds',name:'Refunds',schema,records,rowCount:records.length}],sources:[],count:1});FinSysWorkspaceEngines.refresh();});
 await openEngine(page,'calculator');const panel=page.locator('[data-workspace-engine="calculator"]');
 const fields=await page.evaluate(()=>{const schema=UniversalData.profile(['Reference','Amount','Currency'],[['REFUND-1','-1.00','USD']]);return schema.fields.map(x=>x.name);});
 await panel.locator('[data-field="amount"]').selectOption(fields.find(x=>x.includes('amount')));await panel.locator('[data-field="currency"]').selectOption(fields.find(x=>x.includes('currency')));
 await page.locator('#calc-curr').fill('USD');await page.locator('#calc-op').selectOption('convert');await page.locator('#calc-target-currency').fill('KWD');await page.locator('#calc-fx-rate').fill('1.2345');await page.locator('#calc-fx-date').fill('2026-12-23');await page.locator('#calc-fx-source').fill('Manual bank quote');
 await panel.locator('[data-role="run"]').click();
 await expect(panel.locator('[data-role="results"]')).toContainText('-1.235');await expect(panel.locator('[data-role="results"]')).toContainText('KWD');
 expect(await page.evaluate(()=>FILES_STATE.datasets.find(d=>d.id==='fx-kwd').tables[0].records.length)).toBe(1);
});

test('engine run results, mappings and source context are durably recorded across reloads',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);
 await page.evaluate(async()=>{
  const headers=['Reference','Amount','Currency'],rows=[['AUDIT-1','125.50','USD'],['AUDIT-2','74.50','USD']],schema=UniversalData.profile(headers,rows),records=UniversalData.mapRows(headers,rows,schema,{fileName:'audit-ledger.csv'}).accepted;
  FILES_STATE.datasets.push({id:'audit-workspace',name:'Audit workspace',tables:[{id:'audit-table',name:'Audit ledger',schema,records,rowCount:records.length}],sources:[],count:records.length});
  FILES_STATE.activeDatasetId='audit-workspace';await persistClientState();FinSysWorkspaceEngines.refresh();
 });
 await openEngine(page,'calculator');const panel=page.locator('[data-workspace-engine="calculator"]');
 const fields=await page.evaluate(()=>{const schema=UniversalData.profile(['Reference','Amount','Currency'],[['AUDIT-1','125.50','USD']]);return schema.fields.map(x=>x.name);});
 await panel.locator('[data-field="amount"]').selectOption(fields.find(x=>x.includes('amount')));
 await panel.locator('[data-field="currency"]').selectOption(fields.find(x=>x.includes('currency')));
 await page.locator('#calc-curr').fill('USD');await panel.locator('[data-role="run"]').click();
 await expect(page.locator('#activity-history-list')).toContainText('calculator run on Audit workspace / Audit ledger');
 await page.evaluate(()=>window.lastEngineRunPersistence);
 await page.reload();await page.evaluate(()=>window.FinSysReady);
 const saved=await page.evaluate(()=>FILES_STATE.history.filter(x=>x.action==='engine_run').at(-1));
 expect(saved.details.engine).toBe('calculator');expect(saved.details.datasetId).toBe('audit-workspace');expect(saved.details.tableId).toBe('audit-table');
 expect(saved.details.resultCount).toBe(1);expect(saved.details.results[0].Sum).toBe(200);
 expect(saved.details.mappings.amount).toBeTruthy();expect(saved.details.recordCount).toBe(2);expect(saved.details.resultsTruncated).toBe(false);
});

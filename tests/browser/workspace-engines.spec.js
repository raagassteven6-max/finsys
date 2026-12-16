import {test,expect} from '@playwright/test';
test('workspace calculator consumes dynamic imported records and preserves source provenance',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const h=['Txn Ref','Gross Earnings','Currency'],rows=[['T-1','120.50','USD'],['T-2','79.50','USD'],['T-3','120.50','USD']];
  const schema=UniversalData.profile(h,rows,{title:'Banking export'});
  const records=UniversalData.mapRows(h,rows,schema,{fileName:'bank.csv',firstRow:2}).accepted;
  FILES_STATE.datasets.push({id:'test-bank',name:'Bank workspace',count:3,tables:[{id:'bank-table',name:'Transactions',schema,records,rowCount:3}]});
  FinSysWorkspaceEngines.refresh();
 });
 await page.locator('#nav-calculator').click();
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
 await page.locator('#nav-duplicates').click();
 const p=page.locator('sl-tab-panel[name="duplicates"]');
 await p.locator('[data-field="duplicate key"]').selectOption('payment_ref');
 await p.locator('[data-role="run"]').click();
 await expect(p.locator('[data-role="status"]')).toContainText('2 records belong to exact duplicate groups');
 await expect(p.locator('[data-role="results"]')).toContainText('rec_');
});
test('engine workspace refuses to fabricate output when no dynamic table is available',async({page})=>{
 await page.goto('/');
 await page.locator('#nav-gapfinder').click();
 const p=page.locator('sl-tab-panel[name="gapfinder"]');
 await expect(p.locator('[data-role="status"]')).toContainText('Import structured data');
 await p.locator('[data-role="run"]').click();
 await expect(p.locator('[data-role="status"]')).toContainText('No imported records available');
 await expect(p.locator('[data-role="results"]')).toBeEmpty();
});

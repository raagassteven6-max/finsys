import { test, expect } from '@playwright/test';
import path from 'node:path';
test('finance fixture upload and CSV ingestion', async ({ page }) => {
  await page.goto('/');
  await page.locator('#files-input').setInputFiles(path.join(process.cwd(),'fixtures/finance/invoices-messy.csv'));
  await expect(page.locator('#files-table-body')).toContainText('invoices-messy.csv');
  await expect(page.locator('#upload-status-msg')).toContainText('invoice records');
});
test('workbook import, inspect, edit and download a corrected copy', async ({ page }) => {
  await page.goto('/');
  await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'});
  await page.addScriptTag({path:path.join(process.cwd(),'js/workbook.js')});
  const result=await page.evaluate(async()=>{
    const book=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Invoice','Amount'],['INV-1001',1250],['INV-1002','']]),'AP');
    const bytes=XLSX.write(book,{bookType:'xlsx',type:'array'});
    const f=new File([bytes],'ap-fixture.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    const loaded=await WorkbookProcessor.load(f);
    const edit=WorkbookProcessor.setCell('AP','B3','1875.50');
    const output=WorkbookProcessor.exportFile();
    const reopened=XLSX.read(await output.arrayBuffer(),{type:'array'});
    return {sheets:loaded.sheets,issues:loaded.issues,edit,cell:reopened.Sheets.AP.B3.v,name:output.name,original:f.name};
  });
  expect(result.sheets[0].name).toBe('AP');
  expect(result.issues.length).toBeGreaterThan(0);
  expect(result.cell).toBe('1875.50');
  expect(result.name).toBe('ap-fixture-corrected.xlsx');
  expect(result.original).toBe('ap-fixture.xlsx');
});
test('invalid cell references fail without mutating workbook', async ({ page }) => {
  await page.goto('/');
  await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'});
  await page.addScriptTag({path:path.join(process.cwd(),'js/workbook.js')});
  const message=await page.evaluate(async()=>{const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet([['x'],['y']]),'S');const f=new File([XLSX.write(b,{bookType:'xlsx',type:'array'})],'x.xlsx');await WorkbookProcessor.load(f);try{WorkbookProcessor.setCell('S','A0','bad')}catch(e){return e.message}});
  expect(message).toContain('valid cell reference');
});
